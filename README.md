# Derma Clinic Manager

**A free, open-source patient records and follow-up system for small dermatology, laser and aesthetic clinics.**

[العربية ↓](#بالعربي)

Most small clinics, especially in low- and middle-income countries, can't afford commercial practice-management software, so patient history lives on paper, in WhatsApp chats, or in the doctor's memory. This app gives a single doctor a "living file" for every patient, with as little data entry as possible.

It was built by a practising dermatologist for his own clinic, in Arabic first with a full English interface, and is designed to run on a free hosting tier.

> ⚠️ **You are responsible for your patients' data.** This is not a certified electronic medical record system. Before using it with real patients, check your country's rules on health data, use a strong password, keep regular backups, and host it somewhere you trust.

## Features

**Patients fill in their own data**
- One fixed public link (share it on WhatsApp or as a printed QR code) where patients complete a two-step intake form: medical history, then their previous laser experience.
- Draft autosave, Arabic/English interface, and the patient sees their file ID when they finish.
- Safety-relevant fields for aesthetic work: skin type, keloid tendency, pregnancy/breastfeeding, isotretinoin, photosensitising drugs, allergies, current skincare.

**The doctor's dashboard** (password-protected)
- Every patient's full timeline of visits and procedures, colour-coded.
- A dedicated **laser module**: device, fluence and device-specific parameters, area, session number, Fitzpatrick type, reactions and side effects, with several laser courses per patient at once.
- Today's patients with an "arrived" button, overdue patients, and upcoming laser sessions.
- One-tap WhatsApp messages: follow-up reminders, booking confirmations, and detailed **aftercare instructions** generated per procedure, in Arabic or English.
- Birthday reminders, quick stats, search by name, ID or phone.
- Photo uploads (case photos, old laser sheets).
- Formatted Excel export, printable patient summary, and a downloadable database backup.
- Optional "AI consult": send a de-identified case summary to Claude for a second opinion (needs an Anthropic API key and a host that allows outbound requests).

## Quick start (on your own computer)

Requires Python 3.9+.

```bash
pip install -r requirements.txt
cp .env.example .env        # then set APP_PASSWORD and SECRET_KEY inside it
python app.py
```

Open http://localhost:5000 for the dashboard and http://localhost:5000/intake for the patient form.

## Hosting for free

The app runs on [PythonAnywhere](https://www.pythonanywhere.com)'s free tier:

1. Upload this folder to `/home/<your-username>/derma-clinic-manager`.
2. Create `.env` from `.env.example` and set `APP_PASSWORD` and a long random `SECRET_KEY`.
3. Open a Bash console and run `pip install --user -r requirements.txt`.
4. In the **Web** tab, add a new web app (Manual configuration, Python 3), and replace the WSGI file contents with:
   ```python
   import sys
   path = '/home/<your-username>/derma-clinic-manager'
   if path not in sys.path:
       sys.path.insert(0, path)
   from app import app as application
   ```
5. Reload the web app.

The free tier blocks outbound requests to most sites, so the built-in AI consult won't work there. Everything else does.

## Customising

- **Doctor name in aftercare messages:** set `window.CLINIC_DOCTOR_AR` and `window.CLINIC_DOCTOR_EN` in a script tag, or edit the defaults at the top of `static/js/aftercare.js`.
- **Logo:** replace `static/img/logo.png` (square PNG).
- **Cities:** edit `CITIES` in `app.py` and the matching `<option>` lists in the templates.
- **Laser devices and parameters:** `static/js/laser_params.js`.
- **Aftercare content:** `static/js/aftercare.js` (Arabic) and `static/js/aftercare_en.js` (English). Review these against your own clinical protocols before sending them to patients.
- **Translations:** `static/js/i18n.js`.

## Stack

Flask, SQLite and Bootstrap 5 (RTL). No build step, no external database.

## Contributing

Issues and pull requests are welcome, especially translations, support for more specialties, and accessibility improvements.

## License

[MIT](LICENSE). `static/js/qrcode.js` is © Kazuhiko Arase, also under the MIT license.

---

## بالعربي

**نظام مجاني ومفتوح المصدر لإدارة ملفات المرضى ومتابعتهم، معمول للعيادات الصغيرة: جلدية وليزر وتجميل.**

أغلب العيادات الصغيرة مش قادرة تدفع في برامج إدارة العيادات التجارية، فتاريخ المريض بيتوه بين الورق والواتساب وذاكرة الدكتور. البرنامج ده بيعمل لكل مريض "ملف حي" فيه تاريخه كله، بأقل مجهود إدخال بيانات ممكن.

البرنامج عمله دكتور جلدية لعيادته، بالعربي أولًا ومعاه واجهة إنجليزي كاملة، ويشتغل على استضافة مجانية.

**أهم المميزات:**
- **رابط واحد للمرضى**: يتبعت على الواتساب أو يتطبع QR. المريض بيملأ منه تاريخه الطبي وتاريخ الليزر بنفسه.
- **لوحة تحكم للدكتور بباسورد**: فيها تايم لاين كامل لكل مريض.
- **قسم مخصوص لجلسات الليزر**: الجهاز والإعدادات والمنطقة ورقم الجلسة ونوع البشرة والآثار الجانبية.
- **قوايم جاهزة**: مرضى النهارده، والمتأخرين عن متابعتهم، والجلسات الجاية.
- **رسايل واتساب بضغطة واحدة**: للمتابعة، ولتأكيد الحجز، وتعليمات ما بعد الإجراء بالعربي أو بالإنجليزي.
- **حاجات تانية**: تذكير بأعياد الميلاد، ورفع صور، وتصدير Excel، وملخص للطباعة، ونسخة احتياطية.

> ⚠️ **إنت المسؤول عن بيانات مرضاك.** ده مش نظام سجلات طبية معتمد. قبل ما تستخدمه مع مرضى حقيقيين، راجع قوانين بلدك الخاصة بالبيانات الصحية، واستخدم باسورد قوي، واعمل نسخ احتياطية بانتظام.
