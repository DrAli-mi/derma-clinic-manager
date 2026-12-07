"""
تطبيق عيادة الجلدية والتجميل والليزر
Flask backend + SQLite database + Claude (Anthropic) API integration
"""
import csv
import io
import json
import os
import re
import secrets
import sqlite3
from datetime import datetime, date, timedelta

import requests
from dotenv import load_dotenv
from flask import Flask, render_template, request, jsonify, g, session, redirect, url_for, Response, send_from_directory
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
# بنحدد مكان ملف .env بشكل صريح (بدل ما نسيب load_dotenv() تدور من الـ working
# directory الحالي) عشان يشتغل صح سواء التطبيق شغال من داخل Colab أو من خلال
# WSGI على استضافة زي PythonAnywhere، واللي مش بالضرورة نفس مجلد المشروع.
load_dotenv(os.path.join(BASE_DIR, ".env"))

app = Flask(__name__)

# SECRET_KEY comes from .env if set (cell 10 generates one), otherwise a random
# one is created per run. Needed to sign the login session cookie below.
app.secret_key = os.getenv("SECRET_KEY") or secrets.token_hex(32)
# لو DB_PATH متسجل في .env (بيتسجل تلقائي لو ربطت جوجل درايف في خلية الإعداد)
# قاعدة البيانات بتتحفظ هناك بدل القرص المؤقت بتاع Colab، عشان بيانات المرضى
# متروحش لما الجلسة تنقطع. لو مفيش DB_PATH، بترجع للسلوك القديم (ملف محلي).
DB_PATH = os.getenv("DB_PATH") or os.path.join(BASE_DIR, "clinic.db")
os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
# صور العيانين بتتحفظ جنب قاعدة البيانات (نفس الفولدر)، بره الـ static عشان مفيش حد يوصلها من غير تسجيل دخول.
UPLOAD_DIR = os.path.join(os.path.dirname(DB_PATH), "patient_uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)
MAX_PHOTO_BYTES = 12 * 1024 * 1024
BACKUP_STAMP = os.path.join(os.path.dirname(DB_PATH), "last_backup.txt")
PHOTO_KINDS = {"case": "صورة حالة", "laser_sheet": "ورقة جلسات ليزر"}

ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY")
CLAUDE_MODEL = os.getenv("CLAUDE_MODEL", "claude-sonnet-5-5")
ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages"
ANTHROPIC_VERSION = "2023-06-01"

# كلمة مرور فتح التطبيق. الرابط اللي بيطلع من Colab رابط عام (public)، فلازم
# حماية بسيطة تمنع أي حد غير الطبيب من فتح بيانات المرضى لو حصل عليه الرابط.
APP_PASSWORD = os.getenv("APP_PASSWORD", "")

def canon_city(value):
    """بيقبل الكتابة بأي همزة (الاسماعيلية / الإسماعيلية) ويرجّع الاسم الرسمي، أو None لو مش مدينة معروفة."""
    norm = lambda t: (t or "").strip().replace("إ", "ا").replace("أ", "ا").replace("آ", "ا").replace("ى", "ي").replace("ة", "ه")
    for c in CITIES:
        if norm(c) == norm(value):
            return c
    return None


CITIES = ["القاهرة", "الإسماعيلية"]  # المدن المتاحة حاليًا (لإضافة مدينة: زوّدها هنا وفي القايمتين في templates)

PATIENT_FIELDS = [
    "name", "dob", "gender", "weight", "phone", "city", "lang", "source",
    "chief_complaint", "skin_type",
    "known_skin_diseases", "allergies", "current_medications",
    "chronic_diseases", "pregnancy_status", "smoking",
    "family_history", "keloid_tendency",
    "sun_exposure", "sunscreen_use",
    "previous_skin_surgeries",
    "isotretinoin_use", "isotretinoin_last_date",
    "photosensitizing_meds", "skincare_routine",
    # التاريخ المرضي الموسّع (أضيفت بعد مراجعة 2026-08-23)
    "blood_type", "local_anesthesia_allergy", "herpes_history",
    "skin_cancer_history", "prior_cosmetic_procedures_elsewhere",
    "strong_skincare_current_use",
    # خبرة الليزر السابقة (بيجاوب عليها المريض نفسه — تفاصيل تقنية الجلسة
    # الفعلية موجودة في جدول laser_sessions المنفصل، ده بس تاريخ عام)
    "prior_laser_experience", "prior_laser_area", "prior_laser_side_effects",
]

# تفاصيل جلسة الليزر التقنية — دي بيدخلها الطبيب بس (مش المريض)، وبتتسجل في
# جدول منفصل تمامًا عن جدول الزيارات العادي visits، عشان تفضل قابلة للتوسع
# ومتجمعتش مع باقي أنواع الإجراءات.
LASER_FIELDS = [
    "session_date", "device", "treated_area", "energy_fluence",
    "session_number", "skin_type_fitzpatrick", "pulse_duration",
    "spot_size", "cooling_system", "skin_reaction", "pain_level",
    "side_effects", "next_session_date", "notes",
    "indication", "params_json",
]


# ---------------------------------------------------------------------------
# Login / access control
# ---------------------------------------------------------------------------
@app.before_request
def require_login():
    if not APP_PASSWORD:
        # لو الطبيب سابها فاضية (مفيش APP_PASSWORD في .env) سيب التطبيق شغال
        # من غير حماية زي الأول، بس ده مش الوضع المفضل لبيانات مرضى حقيقية.
        return None
    if request.endpoint in ("login", "static", "patient_intake_page", "public_create_patient", "public_links"):
        return None
    if not session.get("authed"):
        return redirect(url_for("login", next=request.path))


@app.route("/login", methods=["GET", "POST"])
def login():
    error = None
    if request.method == "POST":
        submitted = request.form.get("password", "")
        if APP_PASSWORD and secrets.compare_digest(submitted, APP_PASSWORD):
            session["authed"] = True
            session.permanent = True
            return redirect(request.args.get("next") or url_for("index"))
        error = "كلمة المرور غير صحيحة"
    return render_template("login.html", error=error)


@app.route("/logout")
def logout():
    session.pop("authed", None)
    return redirect(url_for("login"))


# ---------------------------------------------------------------------------
# Patient self-intake (public — no password needed).
# هي صفحة منفصلة تمامًا عن لوحة تحكم الطبيب: مفتوحة للمريض عشان يملأ بياناته
# هو بنفسه ويبعتها، لكنها مش بتسمح له يشوف أو يدوّر على أي مريض تاني أو أي
# بيانات موجودة أصلاً — بس "إضافة" ملف جديد، زي أي فورم عام عادي.
# ---------------------------------------------------------------------------
@app.route("/intake")
def patient_intake_page():
    return render_template("intake.html")


# ---------------------------------------------------------------------------
# Database helpers
# ---------------------------------------------------------------------------
def get_db():
    db = getattr(g, "_database", None)
    if db is None:
        db = g._database = sqlite3.connect(DB_PATH)
        db.row_factory = sqlite3.Row
    return db


@app.teardown_appcontext
def close_db(_exception):
    db = getattr(g, "_database", None)
    if db is not None:
        db.close()


def init_db():
    db = sqlite3.connect(DB_PATH)
    db.execute(
        f"""
        CREATE TABLE IF NOT EXISTS patients (
            id TEXT PRIMARY KEY,
            {" TEXT, ".join(PATIENT_FIELDS)} TEXT,
            created_at TEXT
        )
        """
    )
    # ترقية قاعدة بيانات قديمة: أي عمود جديد في PATIENT_FIELDS (زي city) بيتضاف لوحده من غير ما نمسح حاجة
    existing_cols = {r[1] for r in db.execute("PRAGMA table_info(patients)").fetchall()}
    for col in PATIENT_FIELDS:
        if col not in existing_cols:
            db.execute(f"ALTER TABLE patients ADD COLUMN {col} TEXT")
    db.execute(
        """
        CREATE TABLE IF NOT EXISTS visits (
            visit_id INTEGER PRIMARY KEY AUTOINCREMENT,
            patient_id TEXT NOT NULL,
            visit_date TEXT,
            visit_type TEXT,
            area TEXT,
            concentration_or_dose TEXT,
            sessions_count TEXT,
            complications TEXT,
            notes TEXT,
            created_at TEXT,
            FOREIGN KEY (patient_id) REFERENCES patients (id)
        )
        """
    )
    db.execute(
        f"""
        CREATE TABLE IF NOT EXISTS laser_sessions (
            laser_session_id INTEGER PRIMARY KEY AUTOINCREMENT,
            patient_id TEXT NOT NULL,
            {" TEXT, ".join(LASER_FIELDS)} TEXT,
            created_at TEXT,
            FOREIGN KEY (patient_id) REFERENCES patients (id)
        )
        """
    )
    db.execute(
        """
        CREATE TABLE IF NOT EXISTS patient_photos (
            photo_id INTEGER PRIMARY KEY AUTOINCREMENT,
            patient_id TEXT NOT NULL,
            kind TEXT,
            caption TEXT,
            filename TEXT NOT NULL,
            created_at TEXT,
            FOREIGN KEY (patient_id) REFERENCES patients (id)
        )
        """
    )
    db.execute(
        """
        CREATE TABLE IF NOT EXISTS medications (
            med_id INTEGER PRIMARY KEY AUTOINCREMENT,
            patient_id TEXT NOT NULL,
            name TEXT NOT NULL,
            kind TEXT,
            dose TEXT,
            start_date TEXT,
            stop_date TEXT,
            status TEXT DEFAULT 'active',
            notes TEXT,
            created_at TEXT
        )
        """
    )
    laser_cols = {r[1] for r in db.execute("PRAGMA table_info(laser_sessions)").fetchall()}
    for col in LASER_FIELDS:
        if col not in laser_cols:
            db.execute(f"ALTER TABLE laser_sessions ADD COLUMN {col} TEXT")
    med_cols = {r[1] for r in db.execute("PRAGMA table_info(medications)").fetchall()}
    for col in ("course_months", "last_followup_date"):
        if col not in med_cols:
            db.execute(f"ALTER TABLE medications ADD COLUMN {col} TEXT")
    db.execute(
        """
        CREATE TABLE IF NOT EXISTS followups (
            followup_id INTEGER PRIMARY KEY AUTOINCREMENT,
            patient_id TEXT NOT NULL,
            due_date TEXT NOT NULL,
            title TEXT NOT NULL,
            note TEXT,
            source TEXT,
            status TEXT DEFAULT 'open',
            created_at TEXT
        )
        """
    )
    db.execute(
        """
        CREATE TABLE IF NOT EXISTS arrivals (
            arrival_id INTEGER PRIMARY KEY AUTOINCREMENT,
            patient_id TEXT NOT NULL,
            arrival_date TEXT NOT NULL,
            created_at TEXT,
            UNIQUE (patient_id, arrival_date)
        )
        """
    )
    if "status" not in {r[1] for r in db.execute("PRAGMA table_info(arrivals)").fetchall()}:
        db.execute("ALTER TABLE arrivals ADD COLUMN status TEXT DEFAULT 'arrived'")
    db.execute(
        """
        CREATE TABLE IF NOT EXISTS message_log (
            log_id INTEGER PRIMARY KEY AUTOINCREMENT,
            patient_id TEXT,
            kind TEXT NOT NULL,
            ref TEXT NOT NULL,
            sent_at TEXT,
            UNIQUE (kind, ref)
        )
        """
    )
    db.execute("CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT)")
    # روابط الدكتور الافتراضية (تتعدّل من لوحة المتابعة). بتتحط مرة واحدة بس لو الإعداد لسه مش موجود.
    for k, v in (("instagram_url", ""),):
        db.execute("INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)", (k, v))
    # لينك جروب الواتساب اتشال من النظام
    db.execute("DELETE FROM app_settings WHERE key = 'whatsapp_group_url'")
    db.commit()
    db.close()


def local_time_str(iso):
    """وقت التسجيل بتوقيت القاهرة (بنخزّنه UTC). بيرجع نص زي 2026-10-27 14:46 أو فاضي."""
    if not iso:
        return ""
    try:
        dt = datetime.fromisoformat(str(iso)[:19])
    except ValueError:
        return ""
    try:
        from zoneinfo import ZoneInfo
        from datetime import timezone
        dt = dt.replace(tzinfo=timezone.utc).astimezone(ZoneInfo("Africa/Cairo"))
    except Exception:
        dt = dt + timedelta(hours=3)
    return dt.strftime("%Y-%m-%d %H:%M")


def get_setting(db, key, env_name=None):
    row = db.execute("SELECT value FROM app_settings WHERE key = ?", (key,)).fetchone()
    if row and (row["value"] or "").strip():
        return row["value"].strip()
    return (os.getenv(env_name) or "").strip() if env_name else ""


def generate_patient_id(db):
    """يولّد رقم ملف تلقائي بصيغة PT-0001 لو الطبيب سابها فاضية."""
    cur = db.execute("SELECT id FROM patients WHERE id LIKE 'PT-%'")
    max_num = 0
    for row in cur.fetchall():
        try:
            num = int(row["id"].split("-")[1])
            max_num = max(max_num, num)
        except (IndexError, ValueError):
            continue
    return f"PT-{max_num + 1:04d}"


def calculate_age(dob_str):
    if not dob_str:
        return None
    try:
        dob = datetime.strptime(dob_str, "%Y-%m-%d").date()
    except ValueError:
        return None
    today = date.today()
    return today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))


def days_until_next_birthday(dob_str, today=None):
    """عدد الأيام المتبقية لأقرب عيد ميلاد قادم (0 لو النهاردة بالظبط)."""
    if not dob_str:
        return None
    try:
        dob = datetime.strptime(dob_str, "%Y-%m-%d").date()
    except ValueError:
        return None
    today = today or date.today()
    try:
        next_bday = dob.replace(year=today.year)
    except ValueError:
        # 29 فبراير في سنة مش كبيسة
        next_bday = dob.replace(year=today.year, day=28)
    if next_bday < today:
        try:
            next_bday = dob.replace(year=today.year + 1)
        except ValueError:
            next_bday = dob.replace(year=today.year + 1, day=28)
    return (next_bday - today).days


# ---------------------------------------------------------------------------
# Pages
# ---------------------------------------------------------------------------
@app.route("/")
def index():
    db = get_db()
    return render_template("index.html", claude_url=get_setting(db, "claude_url") or "https://claude.ai/new")


@app.route("/qr")
def qr_page():
    """صفحة QR جاهزة للطباعة + رسالة واتساب جاهزة (لوحة الطبيب فقط — محمية بالباسورد).

    الكود نفسه بيتولّد في المتصفح (static/js/qrcode.js) ويشاور على /intake،
    فمفيش حاجة تتثبّت على السيرفر.
    """
    return render_template("qr.html")


@app.context_processor
def inject_asset_version():
    """بيضيف ?v=<وقت آخر تعديل> لروابط الـ CSS/JS، عشان Safari على iPad/iPhone
    ما يفضلش شايل نسخة قديمة بعد كل تحديث للتطبيق."""

    def asset_v(rel_path):
        try:
            return int(os.path.getmtime(os.path.join(BASE_DIR, "static", rel_path)))
        except OSError:
            return 0

    return {"asset_v": asset_v}


# ---------------------------------------------------------------------------
# Patients API
# ---------------------------------------------------------------------------
def insert_patient_record(data, db, allow_custom_id=True):
    """منطق حفظ مريض جديد المشترك بين فورم الطبيب وفورم المريض العام.

    بيرجع (patient_id, None) لو نجح، أو (None, (رسالة الخطأ, HTTP status)) لو فشل.
    allow_custom_id=False بتتجاهل أي رقم ملف مبعوت من الفورم العام وتولّد رقم
    تلقائي دايمًا — عشان مريض من برة ميقدرش "يحجز" أو يجرب أرقام ملفات موجودة.
    """
    if not (data.get("name") or "").strip():
        return None, ("اسم المريض مطلوب", 400)
    if not (data.get("dob") or "").strip():
        return None, ("تاريخ ميلاد المريض مطلوب", 400)
    phone_digits = re.sub(r"\D", "", (data.get("phone") or "").translate(
        str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789")))
    if not (8 <= len(phone_digits) <= 15):
        return None, ("رقم الموبايل مطلوب (أرقام صحيحة، مثال: 01012345678)", 400)
    city = canon_city(data.get("city"))
    if not city:
        return None, ("اختار المدينة (" + " أو ".join(CITIES) + ")", 400)
    data = dict(data)
    data["city"] = city
    data["source"] = "doctor" if allow_custom_id else "intake"
    data["lang"] = "en" if str(data.get("lang") or "").lower() == "en" else "ar"
    # بنخزّن الرقم بأرقام إنجليزي عشان البحث والواتساب يشتغلوا مظبوط
    data["phone"] = (data.get("phone") or "").strip().translate(
        str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789"))

    patient_id = (data.get("id") or "").strip() if allow_custom_id else ""
    if patient_id:
        exists = db.execute("SELECT id FROM patients WHERE id = ?", (patient_id,)).fetchone()
        if exists:
            return None, (f"رقم الملف {patient_id} مستخدم قبل كده. جرّب رقم تاني أو سيب الخانة فاضية.", 409)
    else:
        patient_id = generate_patient_id(db)

    values = [data.get(f, "") or "" for f in PATIENT_FIELDS]
    columns_sql = ", ".join(PATIENT_FIELDS)
    placeholders = ", ".join(["?"] * len(PATIENT_FIELDS))

    db.execute(
        f"INSERT INTO patients (id, {columns_sql}, created_at) VALUES (?, {placeholders}, ?)",
        [patient_id, *values, datetime.utcnow().isoformat()],
    )
    db.commit()
    return patient_id, None


@app.route("/api/patients", methods=["POST"])
def create_patient():
    data = request.get_json(force=True, silent=True) or {}
    db = get_db()

    patient_id, error = insert_patient_record(data, db, allow_custom_id=True)
    if error:
        message, status = error
        return jsonify({"error": message}), status

    return jsonify({"message": "تم حفظ ملف المريض بنجاح", "id": patient_id}), 201


@app.route("/api/public/intake", methods=["POST"])
def public_create_patient():
    """استقبال بيانات المريض من فورم /intake العام (من غير باسورد).

    بتستخدم نفس منطق حفظ المريض العادي، لكن من غير ما تسمح للمريض يحدد رقم
    ملف بنفسه، ومن غير ما ترجع أي بيانات لمريض تاني في الرد.
    """
    data = request.get_json(force=True, silent=True) or {}
    db = get_db()

    patient_id, error = insert_patient_record(data, db, allow_custom_id=False)
    if error:
        message, status = error
        return jsonify({"error": message}), status

    return jsonify({
        "message": "تم إرسال بياناتك بنجاح، شكرًا ليك. هنشوفها في موعد الكشف.",
        "id": patient_id,
    }), 201


@app.route("/api/patients/search", methods=["GET"])
def search_patients():
    query = (request.args.get("q") or "").strip()
    db = get_db()
    if query:
        # بحث بالرقم: بنقارن الأرقام بس (من غير مسافات/شرطات/+) وبنحوّل الأرقام العربي
        qd = re.sub(r"\D", "", query.translate(str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789")))
        if len(qd) >= 3:
            if qd.startswith("0020"):
                qd = qd[4:]
            elif qd.startswith("20") and len(qd) > 10:
                qd = qd[2:]
            qd = qd.lstrip("0")
        phone_sql = "REPLACE(REPLACE(REPLACE(REPLACE(phone,' ',''),'-',''),'+',''),'(','')"
        rows = db.execute(
            f"""SELECT id, name, dob, gender, phone, lang, created_at FROM patients
               WHERE id LIKE ? OR name LIKE ?
                  OR (? != '' AND {phone_sql} LIKE ?)
               ORDER BY created_at DESC LIMIT 30""",
            (f"%{query}%", f"%{query}%", qd if len(qd) >= 3 else "", f"%{qd}%"),
        ).fetchall()
    else:
        rows = db.execute(
            "SELECT id, name, dob, gender, phone, lang, created_at FROM patients ORDER BY created_at DESC LIMIT 30"
        ).fetchall()

    results = []
    for r in rows:
        d = dict(r)
        d["age"] = calculate_age(d.get("dob"))
        d["created_local"] = local_time_str(d.pop("created_at", None))
        results.append(d)
    return jsonify({"results": results})


@app.route("/api/patients/<patient_id>", methods=["GET"])
def get_patient(patient_id):
    db = get_db()
    patient = db.execute("SELECT * FROM patients WHERE id = ?", (patient_id,)).fetchone()
    if not patient:
        return jsonify({"error": "مفيش عيان مسجل بالرقم ده"}), 404

    visits = db.execute(
        "SELECT * FROM visits WHERE patient_id = ? ORDER BY visit_date DESC, visit_id DESC",
        (patient_id,),
    ).fetchall()

    laser_sessions = db.execute(
        "SELECT * FROM laser_sessions WHERE patient_id = ? ORDER BY session_date DESC, laser_session_id DESC",
        (patient_id,),
    ).fetchall()

    patient_dict = dict(patient)
    patient_dict["age"] = calculate_age(patient_dict.get("dob"))
    patient_dict["created_local"] = local_time_str(patient_dict.get("created_at"))
    sent = db.execute("SELECT kind, ref FROM message_log WHERE patient_id = ?", (patient_id,)).fetchall()

    photos = db.execute(
        "SELECT photo_id, kind, caption, created_at FROM patient_photos WHERE patient_id = ? ORDER BY photo_id DESC",
        (patient_id,),
    ).fetchall()

    meds = db.execute(
        "SELECT * FROM medications WHERE patient_id = ? ORDER BY (status = 'active') DESC, med_id DESC",
        (patient_id,),
    ).fetchall()

    fups = db.execute(
        "SELECT * FROM followups WHERE patient_id = ? ORDER BY (status = 'open') DESC, due_date ASC LIMIT 60",
        (patient_id,),
    ).fetchall()

    return jsonify({
        "patient": patient_dict,
        "followups": [dict(f) for f in fups],
        "visits": [dict(v) for v in visits],
        "laser_sessions": [dict(s) for s in laser_sessions],
        "photos": [dict(p) for p in photos],
        "medications": [dict(m) for m in meds],
        "sent_messages": [dict(x) for x in sent],
        "ai_api_enabled": bool(ANTHROPIC_API_KEY),
    })


# ---------------------------------------------------------------------------
# صور العيانين (صور حالة / ورق جلسات ليزر قديم) — محمية بالباسورد
# ---------------------------------------------------------------------------
def sniff_image_ext(head):
    if head[:3] == b"\xff\xd8\xff":
        return "jpg"
    if head[:8] == b"\x89PNG\r\n\x1a\n":
        return "png"
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "webp"
    return None


@app.route("/api/patients/<patient_id>/photos", methods=["POST"])
def upload_photo(patient_id):
    db = get_db()
    if not db.execute("SELECT id FROM patients WHERE id = ?", (patient_id,)).fetchone():
        return jsonify({"error": "مفيش عيان مسجل بالرقم ده"}), 404
    f = request.files.get("file")
    if not f:
        return jsonify({"error": "اختار صورة الأول"}), 400
    blob = f.read(MAX_PHOTO_BYTES + 1)
    if len(blob) > MAX_PHOTO_BYTES:
        return jsonify({"error": "الصورة كبيرة قوي (أكتر من 12 ميجا)"}), 413
    ext = sniff_image_ext(blob[:16])
    if not ext:
        return jsonify({"error": "الملف مش صورة مدعومة (JPG / PNG / WEBP)"}), 400
    kind = request.form.get("kind") if request.form.get("kind") in PHOTO_KINDS else "case"
    caption = (request.form.get("caption") or "").strip()[:500]
    filename = f"{secrets.token_hex(12)}.{ext}"
    with open(os.path.join(UPLOAD_DIR, filename), "wb") as out:
        out.write(blob)
    db.execute(
        "INSERT INTO patient_photos (patient_id, kind, caption, filename, created_at) VALUES (?, ?, ?, ?, ?)",
        (patient_id, kind, caption, filename, datetime.utcnow().isoformat()),
    )
    db.commit()
    return jsonify({"message": "تم رفع الصورة"}), 201


@app.after_request
def no_cache_html(resp):
    # الصفحات نفسها ما تتخزنش في المتصفح، عشان التحديثات تظهر فورًا من غير ملفات قديمة
    if resp.mimetype == "text/html":
        resp.headers["Cache-Control"] = "no-store"
    return resp


@app.route("/api/photos/<int:photo_id>", methods=["GET"])
def get_photo(photo_id):
    row = get_db().execute("SELECT filename FROM patient_photos WHERE photo_id = ?", (photo_id,)).fetchone()
    if not row:
        return jsonify({"error": "الصورة مش موجودة"}), 404
    resp = send_from_directory(UPLOAD_DIR, row["filename"])
    resp.headers["Cache-Control"] = "private, max-age=3600"
    return resp


@app.route("/api/photos/<int:photo_id>", methods=["DELETE"])
def delete_photo(photo_id):
    db = get_db()
    row = db.execute("SELECT filename FROM patient_photos WHERE photo_id = ?", (photo_id,)).fetchone()
    if not row:
        return jsonify({"error": "الصورة مش موجودة"}), 404
    db.execute("DELETE FROM patient_photos WHERE photo_id = ?", (photo_id,))
    db.commit()
    try:
        os.remove(os.path.join(UPLOAD_DIR, row["filename"]))
    except OSError:
        pass
    return jsonify({"message": "تم حذف الصورة"})


@app.route("/api/patients/<patient_id>/city", methods=["PATCH"])
def set_patient_city(patient_id):
    """لتحديد المدينة للعيانين القدام اللي اتسجلوا قبل ما الخانة دي تتضاف."""
    data = request.get_json(force=True, silent=True) or {}
    city = canon_city(data.get("city"))
    if not city:
        return jsonify({"error": "مدينة غير مدعومة"}), 400
    db = get_db()
    cur = db.execute("UPDATE patients SET city = ? WHERE id = ?", (city, patient_id))
    db.commit()
    if cur.rowcount == 0:
        return jsonify({"error": "مفيش عيان مسجل بالرقم ده"}), 404
    return jsonify({"city": city})


@app.route("/api/messages/sent", methods=["POST", "DELETE"])
def mark_message_sent():
    """تعليم رسالة (تعليمات / تهنئة / تذكير / متأخر) إنها اتبعتت، عشان تختفي من اللوحة. DELETE = تراجع."""
    data = request.get_json(force=True, silent=True) or {}
    kind = str(data.get("kind") or "").strip()[:30]
    ref = str(data.get("ref") or "").strip()[:120]
    if kind not in ("aftercare", "appt", "reminder", "overdue", "birthday", "noshow", "med", "followup", "isofu") or not ref:
        return jsonify({"error": "بيانات الرسالة ناقصة"}), 400
    db = get_db()
    if request.method == "DELETE":
        db.execute("DELETE FROM message_log WHERE kind = ? AND ref = ?", (kind, ref))
    else:
        db.execute(
            "INSERT OR IGNORE INTO message_log (patient_id, kind, ref, sent_at) VALUES (?, ?, ?, ?)",
            (str(data.get("patient_id") or ""), kind, ref, datetime.utcnow().isoformat()),
        )
    db.commit()
    return jsonify({"ok": True})


@app.route("/api/public/links", methods=["GET"])
def public_links():
    """رابط إنستجرام اللي بيظهر للعيان بعد ما يسجل (عامة، من غير باسورد)."""
    db = get_db()
    return jsonify({
        "instagram": get_setting(db, "instagram_url", "INSTAGRAM_URL"),
    })


def clean_url(u):
    u = (u or "").strip()
    if not u:
        return ""
    if not re.match(r"^https?://", u, re.I):
        u = "https://" + u
    return u[:300]


@app.route("/api/settings/links", methods=["POST"])
def save_links():
    data = request.get_json(force=True, silent=True) or {}
    db = get_db()
    for key, field in (("instagram_url", "instagram"), ("claude_url", "claude")):
        if field not in data:
            continue
        db.execute("INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                   (key, clean_url(data.get(field))))
    db.commit()
    return jsonify({"instagram": get_setting(db, "instagram_url"), "claude": get_setting(db, "claude_url")})


@app.route("/api/patients/<patient_id>/lang", methods=["PATCH"])
def set_patient_lang(patient_id):
    """لغة رسائل العيان (ar أو en)."""
    data = request.get_json(force=True, silent=True) or {}
    lang = "en" if str(data.get("lang") or "").lower() == "en" else "ar"
    db = get_db()
    cur = db.execute("UPDATE patients SET lang = ? WHERE id = ?", (lang, patient_id))
    db.commit()
    if cur.rowcount == 0:
        return jsonify({"error": "مفيش عيان مسجل بالرقم ده"}), 404
    return jsonify({"lang": lang})


@app.route("/api/patients/<patient_id>", methods=["DELETE"])
def delete_patient(patient_id):
    """حذف نهائي للعيان بكل زياراته وجلسات الليزر والصور والحضور. مفيش رجعة — خد نسخة احتياطية قبلها."""
    db = get_db()
    if not db.execute("SELECT id FROM patients WHERE id = ?", (patient_id,)).fetchone():
        return jsonify({"error": "مفيش عيان مسجل بالرقم ده"}), 404
    files = [r["filename"] for r in db.execute(
        "SELECT filename FROM patient_photos WHERE patient_id = ?", (patient_id,)).fetchall()]
    for table in ("visits", "laser_sessions", "patient_photos", "arrivals", "medications", "message_log"):
        db.execute(f"DELETE FROM {table} WHERE patient_id = ?", (patient_id,))
    db.execute("DELETE FROM patients WHERE id = ?", (patient_id,))
    db.commit()
    for fn in files:
        try:
            os.remove(os.path.join(UPLOAD_DIR, fn))
        except OSError:
            pass
    return jsonify({"message": "تم حذف العيان وكل بياناته"})


@app.route("/api/visits/<int:visit_id>", methods=["DELETE"])
def delete_visit(visit_id):
    db = get_db()
    cur = db.execute("DELETE FROM visits WHERE visit_id = ?", (visit_id,))
    db.commit()
    if cur.rowcount == 0:
        return jsonify({"error": "الإجراء مش موجود"}), 404
    return jsonify({"message": "تم حذف الإجراء"})


@app.route("/api/laser-sessions/<int:session_id>", methods=["DELETE"])
def delete_laser_session(session_id):
    db = get_db()
    cur = db.execute("DELETE FROM laser_sessions WHERE laser_session_id = ?", (session_id,))
    db.commit()
    if cur.rowcount == 0:
        return jsonify({"error": "الجلسة مش موجودة"}), 404
    return jsonify({"message": "تم حذف الجلسة"})


@app.route("/api/patients/<patient_id>/visits", methods=["POST"])
def add_visit(patient_id):
    db = get_db()
    patient = db.execute("SELECT id FROM patients WHERE id = ?", (patient_id,)).fetchone()
    if not patient:
        return jsonify({"error": "مفيش عيان مسجل بالرقم ده"}), 404

    data = request.get_json(force=True, silent=True) or {}
    if not (data.get("visit_type") or "").strip() or not (data.get("visit_date") or "").strip():
        return jsonify({"error": "تاريخ الزيارة ونوع الإجراء مطلوبين"}), 400

    cur = db.execute(
        """INSERT INTO visits
           (patient_id, visit_date, visit_type, area, concentration_or_dose,
            sessions_count, complications, notes, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            patient_id,
            data.get("visit_date"),
            data.get("visit_type"),
            data.get("area", ""),
            data.get("concentration_or_dose", ""),
            data.get("sessions_count", ""),
            data.get("complications", ""),
            data.get("notes", ""),
            datetime.utcnow().isoformat(),
        ),
    )
    nd = (data.get("next_date") or "").strip()
    if nd:
        db.execute(
            "INSERT INTO followups (patient_id, due_date, title, note, source, status, created_at) VALUES (?, ?, ?, ?, ?, 'open', ?)",
            (patient_id, nd, (data.get("visit_type") or "").strip()[:200], (data.get("area") or "").strip()[:200],
             f"visit:{cur.lastrowid}", datetime.utcnow().isoformat()),
        )
    db.commit()
    return jsonify({"message": "تم تسجيل الزيارة/الإجراء بنجاح", "visit_id": cur.lastrowid}), 201


# ---------------------------------------------------------------------------
# متابعات وحجوزات (أي إجراء: تقشير، بوتوكس، كشف متابعة... أو تذكير حر)
# ---------------------------------------------------------------------------
@app.route("/api/patients/<patient_id>/followups", methods=["POST"])
def add_followup(patient_id):
    db = get_db()
    if not db.execute("SELECT id FROM patients WHERE id = ?", (patient_id,)).fetchone():
        return jsonify({"error": "مفيش عيان مسجل بالرقم ده"}), 404
    data = request.get_json(force=True, silent=True) or {}
    due = (data.get("due_date") or "").strip()
    title = (data.get("title") or "").strip()
    try:
        datetime.strptime(due, "%Y-%m-%d")
    except ValueError:
        return jsonify({"error": "اختار تاريخ الميعاد"}), 400
    if not title:
        return jsonify({"error": "اكتب إيه المطلوب (مثلاً: تقشير، متابعة...)"}), 400
    cur = db.execute(
        "INSERT INTO followups (patient_id, due_date, title, note, source, status, created_at) VALUES (?, ?, ?, ?, 'manual', 'open', ?)",
        (patient_id, due, title[:200], (data.get("note") or "").strip()[:300], datetime.utcnow().isoformat()),
    )
    db.commit()
    return jsonify({"message": "تم حفظ الميعاد", "followup_id": cur.lastrowid}), 201


@app.route("/api/followups/<int:fid>", methods=["PATCH"])
def update_followup(fid):
    data = request.get_json(force=True, silent=True) or {}
    db = get_db()
    row = db.execute("SELECT * FROM followups WHERE followup_id = ?", (fid,)).fetchone()
    if not row:
        return jsonify({"error": "الميعاد مش موجود"}), 404
    status = data.get("status", row["status"])
    due = (data.get("due_date") or row["due_date"]).strip()
    if status not in ("open", "done"):
        return jsonify({"error": "حالة غير صحيحة"}), 400
    try:
        datetime.strptime(due, "%Y-%m-%d")
    except ValueError:
        return jsonify({"error": "تاريخ غير صحيح"}), 400
    db.execute("UPDATE followups SET status = ?, due_date = ? WHERE followup_id = ?", (status, due, fid))
    db.commit()
    return jsonify({"status": status, "due_date": due})


@app.route("/api/followups/<int:fid>", methods=["DELETE"])
def delete_followup(fid):
    db = get_db()
    cur = db.execute("DELETE FROM followups WHERE followup_id = ?", (fid,))
    db.commit()
    if cur.rowcount == 0:
        return jsonify({"error": "الميعاد مش موجود"}), 404
    return jsonify({"message": "تم الحذف"})


# ---------------------------------------------------------------------------
# Laser sessions API — قسم منفصل تمامًا عن الزيارات العادية. الإندبوينتس دي
# كلها محمية بالباسورد زي باقي لوحة التحكم (مش في قائمة الاستثناءات في
# require_login فوق)، يعني المريض معندوش أي وصول ليها خالص.
# ---------------------------------------------------------------------------
@app.route("/api/patients/<patient_id>/laser-sessions", methods=["POST"])
def add_laser_session(patient_id):
    db = get_db()
    patient = db.execute("SELECT id FROM patients WHERE id = ?", (patient_id,)).fetchone()
    if not patient:
        return jsonify({"error": "مفيش عيان مسجل بالرقم ده"}), 404

    data = request.get_json(force=True, silent=True) or {}
    if not (data.get("session_date") or "").strip():
        return jsonify({"error": "تاريخ الجلسة مطلوب"}), 400

    values = [data.get(f, "") or "" for f in LASER_FIELDS]
    columns_sql = ", ".join(LASER_FIELDS)
    placeholders = ", ".join(["?"] * len(LASER_FIELDS))

    cur = db.execute(
        f"""INSERT INTO laser_sessions (patient_id, {columns_sql}, created_at)
            VALUES (?, {placeholders}, ?)""",
        [patient_id, *values, datetime.utcnow().isoformat()],
    )
    db.commit()
    return jsonify({"message": "تم تسجيل جلسة الليزر بنجاح", "laser_session_id": cur.lastrowid}), 201


@app.route("/api/laser-sessions/<int:session_id>/next-date", methods=["PATCH"])
def set_next_session_date(session_id):
    """حجز الميعاد القادم لجلسة اتسجلت (بيتنده من زرار «احجز بعد ٤ أسابيع» بعد الحفظ)."""
    data = request.get_json(force=True, silent=True) or {}
    nd = (data.get("next_session_date") or "").strip()
    try:
        datetime.strptime(nd, "%Y-%m-%d")
    except ValueError:
        return jsonify({"error": "تاريخ غير صحيح"}), 400
    db = get_db()
    cur = db.execute("UPDATE laser_sessions SET next_session_date = ? WHERE laser_session_id = ?", (nd, session_id))
    db.commit()
    if cur.rowcount == 0:
        return jsonify({"error": "الجلسة مش موجودة"}), 404
    return jsonify({"message": "تم حجز الميعاد", "next_session_date": nd})


MED_KINDS = ["موضعي", "بالفم", "حقن", "أخرى"]


@app.route("/api/patients/<patient_id>/medications", methods=["POST"])
def add_medication(patient_id):
    db = get_db()
    if not db.execute("SELECT id FROM patients WHERE id = ?", (patient_id,)).fetchone():
        return jsonify({"error": "مفيش عيان مسجل بالرقم ده"}), 404
    data = request.get_json(force=True, silent=True) or {}
    name = (data.get("name") or "").strip()
    if not name:
        return jsonify({"error": "اكتب اسم الدواء أو الكريم"}), 400
    kind = data.get("kind") if data.get("kind") in MED_KINDS else "أخرى"
    start = (data.get("start_date") or "").strip() or date.today().isoformat()
    months = re.sub(r"[^0-9]", "", str(data.get("course_months") or ""))[:2]
    db.execute(
        """INSERT INTO medications (patient_id, name, kind, dose, start_date, status, notes, created_at, course_months)
           VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?)""",
        (patient_id, name[:200], kind, (data.get("dose") or "").strip()[:300], start,
         (data.get("notes") or "").strip()[:500], datetime.utcnow().isoformat(), months),
    )
    db.commit()
    return jsonify({"message": "تم إضافة الدواء"}), 201


@app.route("/api/medications/<int:med_id>", methods=["PATCH"])
def update_medication(med_id):
    """إيقاف دواء (بيتسجل تاريخ الإيقاف النهاردة) أو إعادة تشغيله."""
    data = request.get_json(force=True, silent=True) or {}
    db = get_db()
    if "course_months" in data or "last_followup_date" in data:
        sets, vals = [], []
        if "course_months" in data:
            sets.append("course_months = ?"); vals.append(re.sub(r"[^0-9]", "", str(data.get("course_months") or ""))[:2])
        if "last_followup_date" in data:
            lf = str(data.get("last_followup_date") or "").strip()
            if lf:
                try:
                    datetime.strptime(lf, "%Y-%m-%d")
                except ValueError:
                    return jsonify({"error": "تاريخ غير صحيح"}), 400
            sets.append("last_followup_date = ?"); vals.append(lf)
        cur = db.execute(f"UPDATE medications SET {', '.join(sets)} WHERE med_id = ?", (*vals, med_id))
        db.commit()
        if cur.rowcount == 0:
            return jsonify({"error": "الدواء مش موجود"}), 404
        return jsonify({"ok": True})
    status = data.get("status")
    if status not in ("active", "stopped"):
        return jsonify({"error": "حالة غير صحيحة"}), 400
    stop = date.today().isoformat() if status == "stopped" else ""
    cur = db.execute("UPDATE medications SET status = ?, stop_date = ? WHERE med_id = ?", (status, stop, med_id))
    db.commit()
    if cur.rowcount == 0:
        return jsonify({"error": "الدواء مش موجود"}), 404
    return jsonify({"status": status})


@app.route("/api/medications/<int:med_id>", methods=["DELETE"])
def delete_medication(med_id):
    db = get_db()
    cur = db.execute("DELETE FROM medications WHERE med_id = ?", (med_id,))
    db.commit()
    if cur.rowcount == 0:
        return jsonify({"error": "الدواء مش موجود"}), 404
    return jsonify({"message": "تم حذف الدواء"})


@app.route("/api/medications/names", methods=["GET"])
def medication_names():
    """أسماء الأدوية اللي اتكتبت قبل كده (الأكتر استخدامًا أولًا) — بتظهر كاقتراحات تلقائية."""
    rows = get_db().execute(
        "SELECT name, COUNT(*) AS c FROM medications GROUP BY LOWER(name) ORDER BY c DESC, name LIMIT 300"
    ).fetchall()
    return jsonify({"names": [r["name"] for r in rows]})


@app.route("/api/laser-presets", methods=["GET"])
def laser_presets():
    """آخر إعدادات اتستخدمت لكل جهاز (ولكل جهاز+منطقة) — بتملا الطاقة والـ spot لوحدها في أول جلسة."""
    rows = get_db().execute(
        """SELECT device, treated_area, energy_fluence, pulse_duration, spot_size, cooling_system
           FROM laser_sessions
           WHERE COALESCE(device, '') != ''
           ORDER BY session_date DESC, laser_session_id DESC"""
    ).fetchall()
    fields = ("energy_fluence", "pulse_duration", "spot_size", "cooling_system")
    by_area, by_device = {}, {}
    by_ind = {}
    for r in get_db().execute(
        """SELECT device, indication, params_json FROM laser_sessions
           WHERE COALESCE(device,'') != '' AND COALESCE(indication,'') != '' AND COALESCE(params_json,'') NOT IN ('', '{}')
           ORDER BY session_date DESC, laser_session_id DESC"""
    ).fetchall():
        try:
            pj = json.loads(r["params_json"])
        except (ValueError, TypeError):
            continue
        by_ind.setdefault(f"{r['device'].strip().lower()}|{r['indication'].strip().lower()}", pj)
    for r in rows:
        vals = {f: (r[f] or "") for f in fields}
        if not any(vals.values()):
            continue
        dev = r["device"].strip().lower()
        area = (r["treated_area"] or "").strip().lower()
        by_device.setdefault(dev, vals)
        if area:
            by_area.setdefault(f"{dev}|{area}", vals)
    return jsonify({"by_area": by_area, "by_device": by_device, "by_indication": by_ind})


@app.route("/api/patients/<patient_id>/arrival", methods=["POST"])
def toggle_arrival(patient_id):
    """زرار «حضر»: بيعلّم إن العيان وصل النهاردة (ضغطة تانية بتلغي)."""
    db = get_db()
    if not db.execute("SELECT id FROM patients WHERE id = ?", (patient_id,)).fetchone():
        return jsonify({"error": "مفيش عيان مسجل بالرقم ده"}), 404
    today_s = date.today().isoformat()
    body = request.get_json(force=True, silent=True) or {}
    status = "absent" if body.get("status") == "absent" else "arrived"
    existing = db.execute(
        "SELECT arrival_id, status FROM arrivals WHERE patient_id = ? AND arrival_date = ?", (patient_id, today_s)
    ).fetchone()
    if existing and (existing["status"] or "arrived") == status:
        db.execute("DELETE FROM arrivals WHERE arrival_id = ?", (existing["arrival_id"],))
        current = None
    elif existing:
        db.execute("UPDATE arrivals SET status = ? WHERE arrival_id = ?", (status, existing["arrival_id"]))
        current = status
    else:
        db.execute(
            "INSERT INTO arrivals (patient_id, arrival_date, created_at, status) VALUES (?, ?, ?, ?)",
            (patient_id, today_s, datetime.utcnow().isoformat(), status),
        )
        current = status
    db.commit()
    return jsonify({"arrived": current == "arrived", "absent": current == "absent", "status": current})


@app.route("/api/patients/<patient_id>/laser-sessions/import", methods=["POST"])
def import_laser_sessions(patient_id):
    """استيراد كذا جلسة ليزر مرة واحدة (من ملف JSON اتجهز من صورة ورقة قديمة)."""
    db = get_db()
    if not db.execute("SELECT id FROM patients WHERE id = ?", (patient_id,)).fetchone():
        return jsonify({"error": "مفيش عيان مسجل بالرقم ده"}), 404
    data = request.get_json(force=True, silent=True) or {}
    sessions = data.get("sessions") if isinstance(data, dict) else data
    if not isinstance(sessions, list) or not sessions:
        return jsonify({"error": "الملف مفيهوش جلسات (لازم قايمة اسمها sessions)"}), 400
    if len(sessions) > 200:
        return jsonify({"error": "عدد الجلسات كبير قوي"}), 400
    columns_sql = ", ".join(LASER_FIELDS)
    placeholders = ", ".join(["?"] * len(LASER_FIELDS))
    rows = []
    for i, s in enumerate(sessions, start=1):
        if not isinstance(s, dict) or not str(s.get("session_date") or "").strip():
            return jsonify({"error": f"الجلسة رقم {i} ناقصها تاريخ الجلسة (session_date)"}), 400
        rows.append([patient_id, *[str(s.get(f) or "") for f in LASER_FIELDS], datetime.utcnow().isoformat()])
    db.executemany(
        f"INSERT INTO laser_sessions (patient_id, {columns_sql}, created_at) VALUES (?, {placeholders}, ?)", rows
    )
    db.commit()
    return jsonify({"message": f"تم استيراد {len(rows)} جلسة ليزر", "count": len(rows)}), 201


@app.route("/api/laser-sessions", methods=["GET"])
def list_all_laser_sessions():
    """كل جلسات الليزر لكل المرضى في مكان واحد — للتبويب العام في لوحة التحكم."""
    db = get_db()
    rows = db.execute(
        """SELECT ls.*, p.name AS patient_name
           FROM laser_sessions ls
           JOIN patients p ON p.id = ls.patient_id
           ORDER BY ls.session_date DESC, ls.laser_session_id DESC
           LIMIT 500"""
    ).fetchall()
    return jsonify({"results": [dict(r) for r in rows]})


@app.route("/api/laser-sessions/export.csv", methods=["GET"])
def export_laser_sessions_csv():
    """تصدير كل جلسات الليزر كملف CSV يتفتح في Excel."""
    db = get_db()
    rows = db.execute(
        """SELECT p.id AS patient_id, p.name AS patient_name, ls.*
           FROM laser_sessions ls
           JOIN patients p ON p.id = ls.patient_id
           ORDER BY ls.session_date DESC, ls.laser_session_id DESC"""
    ).fetchall()

    columns = ["patient_id", "patient_name"] + LASER_FIELDS
    output = io.StringIO()
    output.write("﻿")  # BOM عشان Excel يفتح العربي صح
    writer = csv.writer(output)
    writer.writerow(columns)
    for r in rows:
        d = dict(r)
        writer.writerow([d.get(c, "") for c in columns])

    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=laser_sessions.csv"},
    )


# ---------------------------------------------------------------------------
# Dashboard: quick stats + birthday reminders + upcoming laser sessions
# ---------------------------------------------------------------------------
@app.route("/api/backup.zip", methods=["GET"])
def download_backup():
    """نسخة احتياطية كاملة: قاعدة البيانات + كل الصور + ملف Excel لكل العيانين."""
    import tempfile
    import zipfile
    stamp = datetime.now().strftime("%Y-%m-%d_%H%M")
    snap = os.path.join(tempfile.gettempdir(), f"clinic_snapshot_{secrets.token_hex(4)}.db")
    src = sqlite3.connect(DB_PATH)
    dst = sqlite3.connect(snap)
    try:
        src.backup(dst)  # نسخة متسقة حتى لو فيه حد بيكتب في نفس اللحظة
    finally:
        dst.close()
        src.close()
    buf = io.BytesIO()
    try:
        with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
            z.write(snap, "clinic.db")
            try:
                z.writestr("patients_export.xlsx", export_patients_xlsx().get_data())
            except Exception:  # الإكسل إضافة؛ مفيش داعي نوقف النسخة الاحتياطية لو فشل
                pass
            for name in sorted(os.listdir(UPLOAD_DIR)):
                z.write(os.path.join(UPLOAD_DIR, name), f"patient_uploads/{name}")
            z.writestr("README.txt", "Backup of the clinic app. Restore: put clinic.db and the patient_uploads folder next to the app (same folder as DB_PATH).\n")
    finally:
        try:
            os.remove(snap)
        except OSError:
            pass
    try:
        with open(BACKUP_STAMP, "w", encoding="utf-8") as fh:
            fh.write(date.today().isoformat())
    except OSError:
        pass
    buf.seek(0)
    return Response(
        buf.getvalue(),
        mimetype="application/zip",
        headers={"Content-Disposition": f"attachment; filename=clinic_backup_{stamp}.zip"},
    )


@app.route("/api/dashboard/stats", methods=["GET"])
def dashboard_stats():
    db = get_db()
    today = date.today()

    total_patients = db.execute("SELECT COUNT(*) AS c FROM patients").fetchone()["c"]

    month_prefix = today.strftime("%Y-%m")
    laser_this_month = db.execute(
        "SELECT COUNT(*) AS c FROM laser_sessions WHERE session_date LIKE ?",
        (f"{month_prefix}%",),
    ).fetchone()["c"]

    patients = db.execute("SELECT id, name, dob, phone, gender, lang FROM patients").fetchall()
    birthdays = []
    for p in patients:
        d = dict(p)
        days = days_until_next_birthday(d.get("dob"), today)
        if days is not None and 0 <= days <= 30:
            age_now = calculate_age(d.get("dob"))
            d["days_until"] = days
            d["age_turning"] = (age_now + 1) if (age_now is not None and days > 0) else age_now
            birthdays.append(d)
    birthdays.sort(key=lambda x: x["days_until"])

    # بناخد آخر جلسة بس من كل كورس (عيان + جهاز + منطقة)، وميعادها القادم هو اللي يتحسب.
    # كده عيان كمّل جلسته بعد الميعاد القديم مبيفضلش يظهر "متأخر".
    laser_rows = db.execute(
        """SELECT ls.laser_session_id, ls.session_date, ls.next_session_date, ls.device, ls.indication,
                  ls.treated_area, ls.energy_fluence, ls.session_number, ls.notes,
                  p.id AS patient_id, p.name AS patient_name, p.phone, p.gender, p.lang
           FROM laser_sessions ls
           JOIN patients p ON p.id = ls.patient_id
           ORDER BY ls.session_date DESC, ls.laser_session_id DESC"""
    ).fetchall()
    arr_rows = db.execute("SELECT patient_id, status FROM arrivals WHERE arrival_date = ?", (today.isoformat(),)).fetchall()
    arrived_ids = {r["patient_id"] for r in arr_rows if (r["status"] or "arrived") == "arrived"}
    absent_ids = {r["patient_id"] for r in arr_rows if r["status"] == "absent"}
    seen_courses = set()
    upcoming_laser, today_laser, overdue_laser = [], [], []
    for r in laser_rows:
        d = dict(r)
        key = (d["patient_id"], (d["device"] or "").strip().lower(), (d["indication"] or "").strip().lower(), (d["treated_area"] or "").strip().lower())
        if key in seen_courses:
            continue
        seen_courses.add(key)
        try:
            nd = datetime.strptime(d["next_session_date"], "%Y-%m-%d").date()
        except (ValueError, TypeError):
            continue
        days = (nd - today).days
        d["days_until"] = days
        d["arrived"] = d["patient_id"] in arrived_ids
        d["absent"] = d["patient_id"] in absent_ids
        if days == 0:
            today_laser.append(d)
        if 0 <= days <= 30:
            upcoming_laser.append(d)
        elif -120 <= days < 0:
            d["days_late"] = -days
            overdue_laser.append(d)
    upcoming_laser.sort(key=lambda x: x["days_until"])
    overdue_laser.sort(key=lambda x: x["days_late"])
    today_laser.sort(key=lambda x: not x["arrived"])  # اللي وصلوا فوق

    # ---- الرسائل اللي اتعلّمت "تم الإرسال": بنحدد كل بند اتبعت ولا لأ
    sent_set = {(r["kind"], r["ref"]) for r in db.execute("SELECT kind, ref FROM message_log").fetchall()}
    for d in today_laser:
        d["noshow_sent"] = ("noshow", f"{d['laser_session_id']}:{d['next_session_date']}") in sent_set
    for d in upcoming_laser:
        d["sent"] = ("reminder", f"{d['laser_session_id']}:{d['next_session_date']}") in sent_set
    for d in overdue_laser:
        d["sent"] = ("overdue", f"{d['laser_session_id']}:{d['next_session_date']}") in sent_set
    for b in birthdays:
        b["sent"] = ("birthday", f"{b['id']}:{today.year}") in sent_set

    # ---- آخر المسجلين (بتاريخ وساعة التسجيل)
    recent_rows = db.execute(
        "SELECT id, name, phone, gender, lang, source, created_at FROM patients "
        "WHERE created_at IS NOT NULL ORDER BY created_at DESC LIMIT 8").fetchall()
    recent_patients = []
    for r in recent_rows:
        d = dict(r)
        d["created_local"] = local_time_str(d.pop("created_at", None))
        recent_patients.append(d)

    # ---- تعليمات ما بعد الإجراء/الجلسة اللي لسه ما اتبعتتش (آخر 3 أيام)
    since = (today - timedelta(days=3)).isoformat()
    pend = {}
    for v in db.execute(
            """SELECT v.visit_id, v.visit_date AS dt, v.visit_type, v.area, v.concentration_or_dose, v.notes,
                      p.id AS pid, p.name, p.phone, p.gender, p.lang
               FROM visits v JOIN patients p ON p.id = v.patient_id WHERE v.visit_date >= ?""", (since,)).fetchall():
        key = (v["pid"], v["dt"])
        e = pend.setdefault(key, {"patient_id": v["pid"], "name": v["name"], "phone": v["phone"], "gender": v["gender"],
                                  "lang": v["lang"], "date": v["dt"], "items": []})
        e["items"].append({"kind": "visit", "visitType": v["visit_type"], "area": v["area"],
                           "detail": " ".join(x for x in (v["concentration_or_dose"], v["notes"]) if x)})
    for ls in db.execute(
            """SELECT ls.laser_session_id, ls.session_date AS dt, ls.device, ls.indication, ls.treated_area, ls.notes,
                      p.id AS pid, p.name, p.phone, p.gender, p.lang
               FROM laser_sessions ls JOIN patients p ON p.id = ls.patient_id WHERE ls.session_date >= ?""", (since,)).fetchall():
        key = (ls["pid"], ls["dt"])
        e = pend.setdefault(key, {"patient_id": ls["pid"], "name": ls["name"], "phone": ls["phone"], "gender": ls["gender"],
                                  "lang": ls["lang"], "date": ls["dt"], "items": []})
        e["items"].append({"kind": "laser", "device": ls["device"], "indication": ls["indication"] or "", "area": ls["treated_area"], "detail": " ".join(x for x in (ls["indication"], ls["notes"]) if x)})
    ISO_WORDS = ("isotretinoin", "roaccutane", "accutane", "ايزوتريتينوين", "آيزوتريتينوين", "ايزوتريتنوين", "روكتان", "رواكتان", "روأكتان",
                 "رواكيوتين", "روأكيوتين", "اكنوتين", "أكنوتين", "acnotin", "isotane", "sotret", "isotret", "اسوتان", "سوتريت",
                 "نيتلوك", "نيتلك", "نيولوك", "neolook", "netlook", "nitlook", "نيوتريتين", "neotretin", "نيتريتين")
    iso_pids = set()
    for m in db.execute("SELECT patient_id, name FROM medications WHERE status = 'active'").fetchall():
        if any(w in (m["name"] or "").lower() for w in ISO_WORDS):
            iso_pids.add(m["patient_id"])
    for r in db.execute("SELECT id FROM patients WHERE isotretinoin_use = 'نعم'").fetchall():
        iso_pids.add(r["id"])
    for e in pend.values():
        e["iso"] = e["patient_id"] in iso_pids
    pending_aftercare = []
    for (pid, dt), e in pend.items():
        e["ref"] = f"day:{pid}:{dt}"
        if ("aftercare", e["ref"]) not in sent_set:
            pending_aftercare.append(e)
    pending_aftercare.sort(key=lambda x: x["date"], reverse=True)

    # ---- متابعات وحجوزات (أي إجراء) — متأخر 120 يوم لحد 30 يوم قدام
    followups = []
    for f in db.execute(
            """SELECT f.followup_id, f.due_date, f.title, f.note, f.patient_id, p.name AS patient_name, p.phone, p.gender, p.lang
               FROM followups f JOIN patients p ON p.id = f.patient_id
               WHERE f.status = 'open' ORDER BY f.due_date""").fetchall():
        d = dict(f)
        try:
            dd = datetime.strptime(d["due_date"], "%Y-%m-%d").date()
        except (ValueError, TypeError):
            continue
        d["days_until"] = (dd - today).days
        if -120 <= d["days_until"] <= 30:
            d["sent"] = ("followup", f"{d['followup_id']}:{d['due_date']}") in sent_set
            followups.append(d)

    # ---- العيانين اللي ماشيين على إيزوتريتينوين (روكتان / نيتلوك ...) + ميعاد المتابعة الدورية والإيقاف المتوقع
    iso_patients = []
    for m in db.execute(
            """SELECT m.med_id, m.name AS med_name, m.start_date, m.course_months, m.last_followup_date, m.dose,
                      p.id AS patient_id, p.name AS patient_name, p.phone, p.gender, p.lang
               FROM medications m JOIN patients p ON p.id = m.patient_id
               WHERE m.status = 'active'""").fetchall():
        if not any(w in (m["med_name"] or "").lower() for w in ISO_WORDS):
            continue
        d = dict(m)
        try:
            start = datetime.strptime(d["start_date"], "%Y-%m-%d").date()
        except (ValueError, TypeError):
            start = today
        last = None
        try:
            last = datetime.strptime(d["last_followup_date"], "%Y-%m-%d").date() if d["last_followup_date"] else None
        except ValueError:
            pass
        base = max(start, last) if last else start
        nxt = base + timedelta(days=30)
        d["month_no"] = (today - start).days // 30 + 1
        d["next_followup"] = nxt.isoformat()
        d["days_to_followup"] = (nxt - today).days
        months = int(d["course_months"]) if str(d.get("course_months") or "").isdigit() and int(d["course_months"]) > 0 else None
        if months:
            end = start + timedelta(days=30 * months)
            d["expected_end"] = end.isoformat()
            d["days_to_end"] = (end - today).days
        else:
            d["expected_end"] = ""
            d["days_to_end"] = None
        d["sent"] = ("isofu", f"{d['med_id']}:{d['next_followup']}") in sent_set
        iso_patients.append(d)
    iso_patients.sort(key=lambda x: x["days_to_followup"])

    backup_age_days = None
    try:
        with open(BACKUP_STAMP, encoding="utf-8") as fh:
            backup_age_days = (today - datetime.strptime(fh.read().strip(), "%Y-%m-%d").date()).days
    except (OSError, ValueError):
        pass

    return jsonify({
        "total_patients": total_patients,
        "laser_sessions_this_month": laser_this_month,
        "birthdays": birthdays,
        "upcoming_laser_sessions": upcoming_laser,
        "today_laser_sessions": today_laser,
        "overdue_laser_sessions": overdue_laser,
        "backup_age_days": backup_age_days,
        "recent_patients": recent_patients,
        "pending_aftercare": pending_aftercare,
        "followups": followups,
        "iso_patients": iso_patients,
    })


# ---------------------------------------------------------------------------
# Professional Excel export — كل بيانات المرضى في ملف واحد منسّق
# ---------------------------------------------------------------------------
PATIENT_FIELD_LABELS = {
    "id": "رقم الملف",
    "name": "الاسم",
    "age": "السن",
    "dob": "تاريخ الميلاد",
    "gender": "النوع",
    "weight": "الوزن (كجم)",
    "phone": "رقم الموبايل",
    "city": "المدينة",
    "chief_complaint": "سبب الزيارة الأساسي",
    "skin_type": "نوع البشرة",
    "known_skin_diseases": "أمراض جلدية معروفة",
    "allergies": "الحساسية من أدوية/منتجات",
    "current_medications": "الأدوية الحالية",
    "chronic_diseases": "أمراض مزمنة",
    "pregnancy_status": "الحمل/الرضاعة",
    "smoking": "التدخين",
    "family_history": "تاريخ العائلة المرضي",
    "keloid_tendency": "الميل لتكوين الكيلويد",
    "sun_exposure": "التعرض للشمس",
    "sunscreen_use": "استخدام واقي شمس",
    "previous_skin_surgeries": "عمليات/جروح جلدية سابقة",
    "isotretinoin_use": "استخدام Isotretinoin",
    "isotretinoin_last_date": "تاريخ آخر استخدام Isotretinoin",
    "photosensitizing_meds": "أدوية بتحسس من الشمس",
    "skincare_routine": "روتين العناية بالبشرة",
    "blood_type": "فصيلة الدم",
    "local_anesthesia_allergy": "حساسية من التخدير الموضعي",
    "herpes_history": "تاريخ إصابة بهربس",
    "skin_cancer_history": "تاريخ سرطان جلد",
    "prior_cosmetic_procedures_elsewhere": "عمليات تجميل سابقة في مكان تاني",
    "strong_skincare_current_use": "استخدام مستحضرات تفتيح/تقشير قوية",
    "prior_laser_experience": "خبرة ليزر سابقة",
    "prior_laser_area": "منطقة الليزر السابق",
    "prior_laser_side_effects": "أعراض جانبية من ليزر سابق",
    "created_at": "تاريخ التسجيل",
}
EXPORT_COLUMNS = (
    ["id", "name", "age"]
    + [f for f in PATIENT_FIELDS if f not in ("name",)]
    + ["created_at"]
)


@app.route("/api/patients/export.xlsx", methods=["GET"])
def export_patients_xlsx():
    """تصدير كل بيانات المرضى في ملف Excel واحد منسّق بشكل احترافي."""
    db = get_db()
    rows = db.execute("SELECT * FROM patients ORDER BY created_at DESC").fetchall()

    wb = Workbook()
    ws = wb.active
    ws.title = "المرضى"
    ws.sheet_view.rightToLeft = True

    header_fill = PatternFill("solid", fgColor="C8102E")
    header_font = Font(name="Calibri", bold=True, color="FFFFFF", size=11)
    header_align = Alignment(horizontal="center", vertical="center", wrap_text=True)
    body_align = Alignment(horizontal="right", vertical="center", wrap_text=True)
    stripe_fill = PatternFill("solid", fgColor="FBE7EA")
    thin = Side(style="thin", color="E7DEDB")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)

    headers = [PATIENT_FIELD_LABELS.get(c, c) for c in EXPORT_COLUMNS]
    ws.append(headers)
    for col_idx in range(1, len(headers) + 1):
        cell = ws.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = header_align
        cell.border = border
    ws.freeze_panes = "A2"
    ws.row_dimensions[1].height = 30

    max_lens = [len(h) for h in headers]
    for r_idx, row in enumerate(rows, start=2):
        d = dict(row)
        d["age"] = calculate_age(d.get("dob"))
        for c_idx, col in enumerate(EXPORT_COLUMNS, start=1):
            val = d.get(col, "")
            if val is None:
                val = ""
            cell = ws.cell(row=r_idx, column=c_idx, value=val)
            cell.border = border
            cell.alignment = body_align
            max_lens[c_idx - 1] = max(max_lens[c_idx - 1], len(str(val)))
        if r_idx % 2 == 0:
            for c_idx in range(1, len(EXPORT_COLUMNS) + 1):
                ws.cell(row=r_idx, column=c_idx).fill = stripe_fill

    for c_idx, length in enumerate(max_lens, start=1):
        ws.column_dimensions[get_column_letter(c_idx)].width = min(max(length + 4, 10), 45)

    if rows:
        ws.auto_filter.ref = ws.dimensions

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    filename = f"patients_export_{date.today().isoformat()}.xlsx"
    return Response(
        buf.getvalue(),
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


# ---------------------------------------------------------------------------
# AI consultation
# ---------------------------------------------------------------------------
def fmt_params(pj):
    try:
        d = json.loads(pj or "{}")
    except (ValueError, TypeError):
        return ""
    return "; ".join(f"{k}: {v}" for k, v in d.items() if str(v).strip())


def build_patient_summary_text(patient, visits, laser_sessions=None, medications=None, photos=None):
    laser_sessions = laser_sessions or []
    medications = medications or []
    age = calculate_age(patient.get("dob"))
    lines = [
        # خصوصية: مبنبعتش الاسم ولا رقم الملف ولا تاريخ الميلاد ولا التليفون للـ AI، السن بس.
        f"السن: {age if age is not None else 'غير محدد'}",
        f"النوع: {patient.get('gender')}",
        f"الوزن: {patient.get('weight')} كجم",
        f"سبب الزيارة الأساسي: {patient.get('chief_complaint')}",
        f"نوع البشرة: {patient.get('skin_type')}",
        f"أمراض جلدية معروفة: {patient.get('known_skin_diseases')}",
        f"الحساسية (أدوية/منتجات): {patient.get('allergies')}",
        f"الأدوية الحالية: {patient.get('current_medications')}",
        f"أمراض مزمنة: {patient.get('chronic_diseases')}",
        f"الحمل/الرضاعة: {patient.get('pregnancy_status')}",
        f"التدخين: {patient.get('smoking')}",
        f"تاريخ العائلة المرضي: {patient.get('family_history')}",
        f"الميل لتكوين الكيلويد (Keloid): {patient.get('keloid_tendency')}",
        f"التعرض للشمس: {patient.get('sun_exposure')} | استخدام واقي شمس: {patient.get('sunscreen_use')}",
        f"عمليات/جروح جلدية سابقة: {patient.get('previous_skin_surgeries')}",
        f"استخدام Isotretinoin (Accutane): {patient.get('isotretinoin_use')} "
        f"(آخر استخدام: {patient.get('isotretinoin_last_date')})",
        f"أدوية بتحسس من الشمس: {patient.get('photosensitizing_meds')}",
        f"روتين العناية بالبشرة الحالي: {patient.get('skincare_routine')}",
        f"فصيلة الدم: {patient.get('blood_type') or 'غير معروفة'}",
        f"حساسية من التخدير الموضعي: {patient.get('local_anesthesia_allergy') or 'لا يوجد'}",
        f"تاريخ إصابة بهربس: {patient.get('herpes_history') or 'لا'}",
        f"تاريخ شخصي/عائلي لسرطان الجلد: {patient.get('skin_cancer_history') or 'لا يوجد'}",
        f"عمليات تجميل سابقة في مكان تاني: {patient.get('prior_cosmetic_procedures_elsewhere') or 'لا يوجد'}",
        f"استخدام حالي لمستحضرات تفتيح/تقشير قوية: {patient.get('strong_skincare_current_use') or 'لا يوجد'}",
        f"خبرة ليزر سابقة (قبل هذه العيادة): {patient.get('prior_laser_experience') or 'لا'} "
        f"| المنطقة: {patient.get('prior_laser_area') or '-'} "
        f"| أعراض جانبية سابقة: {patient.get('prior_laser_side_effects') or 'لا يوجد'}",
        "",
        "سجل الزيارات والإجراءات العامة (من الأقدم للأحدث):",
    ]
    if not visits:
        lines.append("- لا يوجد أي زيارات أو إجراءات مسجلة بعد.")
    else:
        for v in visits:
            lines.append(
                f"- {v.get('visit_date')}: {v.get('visit_type')} "
                f"| المنطقة: {v.get('area') or '-'} "
                f"| التركيز/الجرعة: {v.get('concentration_or_dose') or '-'} "
                f"| عدد الجلسات: {v.get('sessions_count') or '-'} "
                f"| مضاعفات: {v.get('complications') or 'لا يوجد'} "
                f"| ملاحظات: {v.get('notes') or '-'}"
            )

    lines.append("")
    lines.append("سجل جلسات الليزر في هذه العيادة (من الأقدم للأحدث):")
    if not laser_sessions:
        lines.append("- لا يوجد أي جلسات ليزر مسجلة بعد في هذه العيادة.")
    else:
        for s in laser_sessions:
            lines.append(
                f"- {s.get('session_date')}: جهاز {s.get('device') or '-'} "
                f"| Indication: {s.get('indication') or '-'} "
                f"| Parameters: {fmt_params(s.get('params_json')) or '-'} "
                f"| المنطقة: {s.get('treated_area') or '-'} "
                f"| الطاقة/الفلوانس: {s.get('energy_fluence') or '-'} "
                f"| رقم الجلسة: {s.get('session_number') or '-'} "
                f"| نوع البشرة: {s.get('skin_type_fitzpatrick') or '-'} "
                f"| رد الفعل: {s.get('skin_reaction') or '-'} "
                f"| مدة النبضة: {s.get('pulse_duration') or '-'} "
                f"| حجم البقعة: {s.get('spot_size') or '-'} "
                f"| التبريد: {s.get('cooling_system') or '-'} "
                f"| درجة الألم: {s.get('pain_level') or '-'} "
                f"| أعراض جانبية: {s.get('side_effects') or 'لا يوجد'} "
                f"| الجلسة الجاية: {s.get('next_session_date') or '-'} "
                f"| ملاحظات: {s.get('notes') or '-'}"
            )
    if medications:
        lines.append("")
        lines.append("الأدوية والكريمات المسجلة (من الدكتور):")
        for m in medications:
            state = "شغال" if m.get("status") == "active" else f"موقوف بتاريخ {m.get('stop_date') or '-'}"
            lines.append(
                f"- {m.get('name')} ({m.get('kind') or '-'}) | الجرعة/الاستخدام: {m.get('dose') or '-'} "
                f"| من: {m.get('start_date') or '-'} | {state}"
                + (f" | مدة الكورس المتوقعة: {m.get('course_months')} شهور" if m.get("course_months") else "")
                + (f" | آخر متابعة: {m.get('last_followup_date')}" if m.get("last_followup_date") else "")
            )
    if photos:
        lines.append("")
        lines.append(f"الصور المرفقة في الملف ({len(photos)}) — هلصقها لك في رسالة تانية بعد النص ده:")
        for ph in photos:
            lines.append(f"- {PHOTO_KINDS.get(ph.get('kind'), 'صورة')} | {(ph.get('created_at') or '')[:10]} | {ph.get('caption') or '-'}")
    return "\n".join(lines)


@app.route("/api/patients/<patient_id>/ai-brief", methods=["GET"])
def ai_brief(patient_id):
    """نص جاهز (من غير اسم/تليفون/رقم ملف/تاريخ ميلاد) تنسخه وتلصقه في شات Claude بتاعك — من غير API ولا تكلفة."""
    db = get_db()
    patient = db.execute("SELECT * FROM patients WHERE id = ?", (patient_id,)).fetchone()
    if not patient:
        return jsonify({"error": "مفيش عيان مسجل بالرقم ده"}), 404
    visits = db.execute(
        "SELECT * FROM visits WHERE patient_id = ? ORDER BY visit_date ASC, visit_id ASC", (patient_id,)).fetchall()
    sessions = db.execute(
        "SELECT * FROM laser_sessions WHERE patient_id = ? ORDER BY session_date ASC, laser_session_id ASC",
        (patient_id,)).fetchall()
    meds = db.execute("SELECT * FROM medications WHERE patient_id = ? ORDER BY med_id", (patient_id,)).fetchall()
    photos = db.execute(
        "SELECT photo_id, kind, caption, created_at FROM patient_photos WHERE patient_id = ? ORDER BY photo_id ASC", (patient_id,)).fetchall()
    summary = build_patient_summary_text(dict(patient), [dict(v) for v in visits], [dict(s) for s in sessions], [dict(m) for m in meds], [dict(x) for x in photos])
    text = (
        "أنا طبيب جلدية وتجميل وليزر. راجع معايا الملف ده (بيانات من غير هوية). نبّهني لأي تعارضات أو مخاطر "
        "مهمة (كيلويد، حمل، أدوية بتحسس من الشمس، استخدام حديث لـ Isotretinoin، حساسية، هربس، تاريخ سرطان جلد، "
        "مضاعفات سابقة…) واقترح نقاط أراجعها قبل أي خطة علاج أو جلسة جاية. اكتب بالعربي في نقاط منظمة.\n\n"
        "سؤالي المحدد (لو فيه): \n\n"
        f"--- ملف المريض ---\n{summary}"
    )
    return jsonify({"text": text, "photos": [dict(x) for x in photos]})


@app.route("/api/patients/<patient_id>/consult", methods=["POST"])
def consult_ai(patient_id):
    if not ANTHROPIC_API_KEY:
        return jsonify({"error": "مفتاح Claude API (ANTHROPIC_API_KEY) مش مكتوب في ملف .env على السيرفر."}), 500

    db = get_db()
    patient = db.execute("SELECT * FROM patients WHERE id = ?", (patient_id,)).fetchone()
    if not patient:
        return jsonify({"error": "مفيش عيان مسجل بالرقم ده"}), 404

    visits = db.execute(
        "SELECT * FROM visits WHERE patient_id = ? ORDER BY visit_date ASC, visit_id ASC",
        (patient_id,),
    ).fetchall()

    laser_sessions = db.execute(
        "SELECT * FROM laser_sessions WHERE patient_id = ? ORDER BY session_date ASC, laser_session_id ASC",
        (patient_id,),
    ).fetchall()

    data = request.get_json(silent=True) or {}
    doctor_question = (data.get("question") or "").strip()

    meds = db.execute("SELECT * FROM medications WHERE patient_id = ? ORDER BY med_id", (patient_id,)).fetchall()
    summary = build_patient_summary_text(
        dict(patient), [dict(v) for v in visits], [dict(s) for s in laser_sessions], [dict(m) for m in meds]
    )

    system_prompt = (
        "أنت مساعد استشاري لطبيب جلدية وتجميل وليزر متخصص، ومهمتك مساعدة الطبيب نفسه "
        "(مش المريض) في مراجعة الملف الطبي الكامل لعيان معين. راجع التاريخ المرضي وكل "
        "الإجراءات التجميلية والليزر اللي اتعملت له قبل كده، ونبّه الطبيب لأي تعارضات أو "
        "مخاطر مهمة (زي: الكيلويد، الحمل، أدوية بتحسس من الشمس، استخدام حديث لـ "
        "Isotretinoin، حساسية معروفة، حساسية من التخدير الموضعي، تاريخ هربس، تاريخ "
        "سرطان جلد، مضاعفات أو أعراض جانبية سابقة من ليزر أو إجراءات تانية...)، "
        "واقترح نقاط عملية يراجعها قبل "
        "أي قرار أو خطة علاج جديدة. اكتب ردك بالعربية، بصيغة نقاط واضحة ومنظمة بعناوين "
        "فرعية، واختم دايمًا بجملة توضح إن الرأي ده استشاري لمساعدة الطبيب فقط ولا يغني "
        "عن تقييمه الإكلينيكي المباشر للمريض."
    )

    user_message = f"بيانات وتاريخ المريض بالكامل:\n\n{summary}\n\n"
    if doctor_question:
        user_message += f"سؤال الطبيب المحدد: {doctor_question}"
    else:
        user_message += (
            "من فضلك راجع الملف بالكامل، ونبهني لأي مخاطر أو تعارضات مهمة، واقترح نقاط "
            "ينبغي مراعاتها في خطة العلاج أو الإجراء القادم."
        )

    try:
        response = requests.post(
            ANTHROPIC_API_URL,
            headers={
                "x-api-key": ANTHROPIC_API_KEY,
                "anthropic-version": ANTHROPIC_VERSION,
                "content-type": "application/json",
            },
            json={
                "model": CLAUDE_MODEL,
                "max_tokens": 1400,
                "system": system_prompt,
                "messages": [{"role": "user", "content": user_message}],
            },
            timeout=60,
        )
        response.raise_for_status()
        result = response.json()
        ai_text = "".join(
            block.get("text", "") for block in result.get("content", []) if block.get("type") == "text"
        )
        if not ai_text:
            return jsonify({"error": "الرد من الـ AI جه فاضي، حاول تاني."}), 502
        return jsonify({"advice": ai_text})
    except requests.exceptions.HTTPError as e:
        detail = ""
        try:
            detail = e.response.json().get("error", {}).get("message", "")
        except Exception:
            pass
        return jsonify({"error": f"خطأ من Claude API: {detail or str(e)}"}), 502
    except requests.exceptions.RequestException as e:
        return jsonify({"error": f"حصل خطأ في الاتصال بالـ AI: {str(e)}"}), 502


init_db()

if __name__ == "__main__":
    # debug=False + use_reloader=False: تشغيل debug=True مع رابط عام كان بيفتح
    # كونسول بايثون تفاعلي لأي حد يوصله خطأ في الصفحة (تنفيذ أكواد عن بعد على
    # جهازك)، وبيسبب أحيانًا تعارض بورت لما السيرفر شغال جوه Thread زي هنا.
    app.run(host="127.0.0.1", port=5000, debug=False, use_reloader=False, threaded=True)
