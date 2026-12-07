// =====================================================================
// أدوات مساعدة عامة
// =====================================================================
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str == null ? "" : String(str);
  return div.innerHTML;
}

function showAlert(container, message, type = "danger") {
  container.innerHTML = `
    <div class="alert alert-${type} d-flex align-items-center gap-2" role="alert">
      <i class="bi ${type === "danger" ? "bi-exclamation-triangle-fill" : "bi-check-circle-fill"}"></i>
      <div>${message}</div>
    </div>`;
}

function clearAlert(container) {
  container.innerHTML = "";
}

// =====================================================================
// أدوات التسجيل السريع: تاريخ النهارده، ترقيم الجلسات، كرر آخر جلسة
// =====================================================================
function fmtDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function todayStr() {
  return fmtDate(new Date());
}

function toWesternDigits(str) {
  return String(str).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
}

// "3 من 6" → "4 من 6" | "جلسة 2" → "جلسة 3" | فاضي أو من غير رقم → ""
function bumpNumber(str) {
  if (!str) return "";
  const t = toWesternDigits(str);
  if (!/\d+/.test(t)) return "";
  return t.replace(/\d+/, (n) => String(parseInt(n, 10) + 1));
}

function normKey(v) {
  return String(v || "").trim().toLowerCase();
}

// items لازم تكون مرتبة من الأحدث للأقدم؛ بنرجّع أحدث عنصر من كل مجموعة
function latestPerGroup(items, keyFn) {
  const seen = new Map();
  items.forEach((it) => {
    const k = keyFn(it);
    if (!seen.has(k)) seen.set(k, it);
  });
  return Array.from(seen.values());
}

function markCopied(el) {
  el.classList.add("is-copied");
  const clear = () => el.classList.remove("is-copied");
  el.addEventListener("input", clear, { once: true });
  el.addEventListener("change", clear, { once: true });
}

function setField(form, name, value, copied) {
  const el = form.elements[name];
  if (!el) return;
  el.value = value || "";
  el.classList.remove("is-copied");
  if (copied && value) markCopied(el);
}

// بيرسم أزرار "كرر من..." — واحد لكل كورس/إجراء مختلف — وبيرجّع عنصر الملاحظة
function buildRepeatBar(bar, groups, titleText, labelFn, subFn, onPick) {
  bar.innerHTML = "";
  if (!groups.length) {
    bar.style.display = "none";
    return null;
  }
  bar.style.display = "block";

  const title = document.createElement("div");
  title.className = "repeat-title";
  title.innerHTML = '<i class="bi bi-arrow-repeat ms-1"></i> ';
  title.appendChild(document.createTextNode(titleText));
  bar.appendChild(title);

  const row = document.createElement("div");
  row.className = "repeat-chips";
  groups.slice(0, 6).forEach((g) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "repeat-chip";
    const main = document.createElement("span");
    main.className = "repeat-chip-main";
    main.textContent = labelFn(g);
    const sub = document.createElement("span");
    sub.className = "repeat-chip-sub";
    sub.textContent = subFn(g);
    b.appendChild(main);
    b.appendChild(sub);
    b.addEventListener("click", () => onPick(g));
    row.appendChild(b);
  });
  bar.appendChild(row);

  const note = document.createElement("div");
  note.className = "repeat-note";
  note.style.display = "none";
  bar.appendChild(note);
  return note;
}

function setupQuickEntry(card, visits, laserSessions) {
  const visitForm = card.querySelector(".js-visit-form");
  const laserForm = card.querySelector(".js-laser-form");

  // تاريخ النهارده جاهز في الفورمين (تقدر تغيّره لو بتسجل حاجة قديمة)
  setField(visitForm, "visit_date", todayStr());
  setField(laserForm, "session_date", todayStr());

  // باراميترات الليزر (بالإنجليزي، لكل جهاز وكل indication) — بتتملا من آخر مرة اتستخدمت لنفس الجهاز والـ indication
  const lp = window.LaserParams.mount(laserForm);
  lp.setPresets(laserPresets.by_indication || {});
  laserForm._lp = lp;

  // ---- كرر آخر جلسة ليزر (أحدث جلسة من كل جهاز+منطقة) ----
  const laserGroups = latestPerGroup(
    laserSessions,
    (s) => normKey(s.device) + "|" + normKey(s.indication) + "|" + normKey(s.treated_area)
  );
  const laserNote = buildRepeatBar(
    card.querySelector(".js-laser-repeat"),
    laserGroups,
    "كرر من جلسة سابقة (بضغطة واحدة):",
    (s) => [window.LaserParams.label(s) || "جهاز غير محدد", s.treated_area].filter(Boolean).join(" · "),
    (s) => [s.session_number ? "جلسة " + s.session_number : "", s.session_date || ""].filter(Boolean).join(" — "),
    (s) => {
      setField(laserForm, "session_date", todayStr());
      setField(laserForm, "session_number", bumpNumber(s.session_number), true);
      laserForm._lp.set(s.device, s.indication, window.LaserParams.paramsOf(s));
      setField(laserForm, "treated_area", s.treated_area, true);
      laserForm.querySelectorAll('input[name="skin_type_fitzpatrick"]').forEach((r) => {
        r.checked = r.value === (s.skin_type_fitzpatrick || "");
      });
      // اللي بيتغير كل جلسة بيتفضّى عشان تدخله من جديد
      ["pain_level", "skin_reaction", "side_effects", "notes", "next_session_date"].forEach((n) =>
        setField(laserForm, n, "")
      );
      if (laserNote) {
        laserNote.textContent = `اتنسخت بيانات جلسة ${s.session_date || ""} (الخانات المظلّلة). راجع الطاقة وغيّر اللي اتغير بس، وبعدين احفظ.`;
        laserNote.style.display = "block";
      }
      laserForm.querySelector(".js-lp-grid").scrollIntoView({ behavior: "smooth", block: "center" });
    }
  );

  // ---- كرر آخر زيارة/إجراء (أحدث واحد من كل نوع+منطقة) ----
  const visitGroups = latestPerGroup(
    visits,
    (v) => normKey(v.visit_type) + "|" + normKey(v.area)
  );
  const visitNote = buildRepeatBar(
    card.querySelector(".js-visit-repeat"),
    visitGroups,
    "كرر من زيارة سابقة (بضغطة واحدة):",
    (v) => [v.visit_type, v.area].filter(Boolean).join(" · "),
    (v) => [v.sessions_count || "", v.visit_date || ""].filter(Boolean).join(" — "),
    (v) => {
      setField(visitForm, "visit_date", todayStr());
      const chosen = String(v.visit_type || "").split("+").map((t) => t.trim());
      visitForm.querySelectorAll('input[name="visit_type_opt"]').forEach((r) => {
        r.checked = chosen.includes(r.value);
      });
      setField(visitForm, "area", v.area, true);
      setField(visitForm, "concentration_or_dose", v.concentration_or_dose, true);
      setField(visitForm, "sessions_count", bumpNumber(v.sessions_count) || v.sessions_count, true);
      ["complications", "notes"].forEach((n) => setField(visitForm, n, ""));
      if (visitNote) {
        visitNote.textContent = `اتنسخت بيانات زيارة ${v.visit_date || ""} (الخانات المظلّلة). غيّر اللي اتغير بس، وبعدين احفظ.`;
        visitNote.style.display = "block";
      }
    }
  );

  // ---- أزرار جاهزة: نص سريع + "الجلسة القادمة بعد كام أسبوع" ----
  card.addEventListener("click", (e) => {
    const fillBtn = e.target.closest(".chip-btn[data-fill]");
    if (fillBtn) {
      const form = fillBtn.closest("form");
      const name = fillBtn.closest(".quick-chips").dataset.target;
      const el = form && form.elements[name];
      if (!el) return;
      const text = fillBtn.dataset.fill;
      const cur = el.value.trim();
      if (fillBtn.dataset.mode === "replace" || !cur) el.value = text;
      else if (!cur.includes(text)) el.value = cur + "، " + text;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    const weeksBtn = e.target.closest(".chip-btn[data-weeks]");
    if (weeksBtn) {
      const form = weeksBtn.closest("form");
      if (!form) return;
      const baseEl = form.elements.session_date || form.elements.visit_date;
      const base = (baseEl && baseEl.value) || todayStr();
      const d = new Date(base + "T00:00:00");
      d.setDate(d.getDate() + parseInt(weeksBtn.dataset.weeks, 10) * 7);
      const tname = weeksBtn.parentElement.dataset.weeksTarget || "next_session_date";
      form.elements[tname].value = fmtDate(d);
      weeksBtn.parentElement.querySelectorAll(".chip-btn").forEach((b) => b.classList.remove("is-active"));
      weeksBtn.classList.add("is-active");
    }
  });

  // ---- إملاء صوتي على الخانات المعلّمة data-voice ----
  if (window.enhanceVoice) window.enhanceVoice(card);
}

// =====================================================================
// نسخ رابط استمارة المريض (الصفحة العامة اللي المريض بيملأها بنفسه)
// =====================================================================
const copyIntakeLinkBtn = document.getElementById("copyIntakeLinkBtn");
if (copyIntakeLinkBtn) {
  copyIntakeLinkBtn.addEventListener("click", async () => {
    const link = `${window.location.origin}/intake`;
    const original = copyIntakeLinkBtn.innerHTML;
    try {
      await navigator.clipboard.writeText(link);
      copyIntakeLinkBtn.innerHTML = '<i class="bi bi-check-lg ms-1"></i> اتنسخ!';
    } catch (e) {
      window.prompt("انسخ الرابط ده وابعته للمريض:", link);
    }
    setTimeout(() => {
      copyIntakeLinkBtn.innerHTML = original;
    }, 2000);
  });
}

async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "حصل خطأ غير متوقع");
  }
  return data;
}

function daysUntilNextBirthday(dobStr) {
  if (!dobStr) return null;
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let next = new Date(today.getFullYear(), dob.getMonth(), dob.getDate());
  next.setHours(0, 0, 0, 0);
  if (next < today) next.setFullYear(today.getFullYear() + 1);
  return Math.round((next - today) / 86400000);
}

function collectCheckboxGroup(root, groupName) {
  const boxes = root.querySelectorAll(`.checkbox-grid[data-group="${groupName}"] input[type=checkbox]:checked`);
  const values = Array.from(boxes).map((b) => b.value);
  const otherInput = root.querySelector(`[data-group-other="${groupName}"]`);
  if (otherInput && otherInput.value.trim()) {
    values.push(otherInput.value.trim());
  }
  return values.join("، ");
}

// =====================================================================
// حساب السن أوتوماتيك من تاريخ الميلاد
// =====================================================================
const dobInput = document.getElementById("dobInput");
const ageDisplay = document.getElementById("ageDisplay");

function calcAgeFromDob(dobStr) {
  if (!dobStr) return "";
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return "";
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
  return age >= 0 ? `${age} سنة` : "";
}

if (dobInput) {
  dobInput.addEventListener("change", () => {
    ageDisplay.value = calcAgeFromDob(dobInput.value) || "—";
  });
}

// إظهار خانة تاريخ آخر استخدام Isotretinoin فقط لو "نعم"
const isotretinoinSelect = document.getElementById("isotretinoinSelect");
const isotretinoinDateWrap = document.getElementById("isotretinoinDateWrap");
if (isotretinoinSelect) {
  isotretinoinSelect.addEventListener("change", () => {
    isotretinoinDateWrap.style.display = isotretinoinSelect.value === "نعم" ? "block" : "none";
  });
}

// =====================================================================
// فورم تسجيل مريض جديد
// =====================================================================
const newPatientForm = document.getElementById("newPatientForm");
const newPatientAlert = document.getElementById("newPatientAlert");

if (newPatientForm) {
  newPatientForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert(newPatientAlert);

    const formData = new FormData(newPatientForm);
    const payload = Object.fromEntries(formData.entries());

    payload.known_skin_diseases = collectCheckboxGroup(newPatientForm, "known_skin_diseases");
    payload.chronic_diseases = collectCheckboxGroup(newPatientForm, "chronic_diseases");

    const submitBtn = newPatientForm.querySelector('button[type="submit"]');
    submitBtn.disabled = true;

    try {
      const data = await apiFetch("/api/patients", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      showAlert(
        newPatientAlert,
        `تم حفظ ملف المريض بنجاح. رقم الملف: <strong>${escapeHtml(data.id)}</strong>`,
        "success"
      );
      newPatientForm.reset();
      ageDisplay.value = "—";
      isotretinoinDateWrap.style.display = "none";
    } catch (err) {
      showAlert(newPatientAlert, escapeHtml(err.message));
    } finally {
      submitBtn.disabled = false;
    }
  });
}

// =====================================================================
// البحث عن مريض
// =====================================================================
const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const searchResults = document.getElementById("searchResults");
const patientFileArea = document.getElementById("patientFileArea");

async function runSearch() {
  const q = searchInput.value.trim();
  searchResults.innerHTML = `<div class="text-muted small">جاري البحث...</div>`;
  try {
    const data = await apiFetch(`/api/patients/search?q=${encodeURIComponent(q)}`);
    if (!data.results.length) {
      searchResults.innerHTML = `<div class="text-muted small">مفيش نتائج مطابقة.</div>`;
      return;
    }
    searchResults.innerHTML = "";
    data.results.forEach((p) => {
      const item = document.createElement("div");
      item.className = "search-result-item d-flex justify-content-between align-items-center";
      item.innerHTML = `
        <div>
          <strong>${escapeHtml(p.name)}</strong>
          <span class="badge id-badge ms-2">${escapeHtml(p.id)}</span>
          ${p.phone ? `<div class="small text-muted"><i class="bi bi-telephone"></i> ${escapeHtml(p.phone)}</div>` : ""}
          ${p.created_local ? `<div class="small text-muted"><i class="bi bi-clock"></i> سجّل ${escapeHtml(p.created_local)}</div>` : ""}
        </div>
        <div class="text-muted small">${escapeHtml(p.gender || "")} ${p.age !== null ? "· " + escapeHtml(p.age) + " سنة" : ""}</div>
      `;
      item.addEventListener("click", () => loadPatientFile(p.id));
      searchResults.appendChild(item);
    });
  } catch (err) {
    searchResults.innerHTML = `<div class="text-danger small">${escapeHtml(err.message)}</div>`;
  }
}

if (searchBtn) {
  searchBtn.addEventListener("click", runSearch);
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      runSearch();
    }
  });
  // أول ما يفتح تاب "ملف مريض" نجيب آخر العيانين تلقائي
  document.getElementById("patient-file-tab").addEventListener("shown.bs.tab", () => {
    if (!searchResults.dataset.loaded) {
      runSearch();
      searchResults.dataset.loaded = "1";
    }
  });
}

// =====================================================================
// عرض ملف المريض الكامل
// =====================================================================
const HISTORY_FIELD_LABELS = {
  chief_complaint: "سبب الزيارة الأساسي",
  skin_type: "نوع البشرة",
  known_skin_diseases: "أمراض جلدية معروفة",
  allergies: "الحساسية من أدوية/منتجات",
  current_medications: "الأدوية الحالية",
  chronic_diseases: "أمراض مزمنة",
  pregnancy_status: "الحمل/الرضاعة",
  smoking: "التدخين",
  family_history: "تاريخ العائلة المرضي",
  keloid_tendency: "الميل لتكوين الكيلويد",
  sun_exposure: "التعرض للشمس",
  sunscreen_use: "استخدام واقي شمس",
  previous_skin_surgeries: "عمليات/جروح جلدية سابقة",
  isotretinoin_use: "استخدام Isotretinoin",
  isotretinoin_last_date: "تاريخ آخر استخدام Isotretinoin",
  photosensitizing_meds: "أدوية بتحسس من الشمس",
  skincare_routine: "روتين العناية بالبشرة الحالي",
  blood_type: "فصيلة الدم",
  local_anesthesia_allergy: "حساسية من التخدير الموضعي",
  herpes_history: "تاريخ إصابة بهربس",
  skin_cancer_history: "تاريخ شخصي/عائلي لسرطان الجلد",
  prior_cosmetic_procedures_elsewhere: "عمليات تجميل سابقة في مكان تاني",
  strong_skincare_current_use: "استخدام حالي لمستحضرات تفتيح/تقشير قوية",
  prior_laser_experience: "هل عمل ليزر قبل كده",
  prior_laser_area: "منطقة الليزر السابق",
  prior_laser_side_effects: "أعراض جانبية من ليزر سابق",
};

function buildFlags(patient) {
  const flags = [];
  if (patient.pregnancy_status && patient.pregnancy_status !== "لا يوجد" && patient.pregnancy_status !== "لا ينطبق") {
    flags.push(`⚠️ المريضة: ${escapeHtml(patient.pregnancy_status)}`);
  }
  if (patient.keloid_tendency === "نعم") {
    flags.push("⚠️ عنده ميل لتكوين الكيلويد");
  }
  if (patient.isotretinoin_use === "نعم") {
    flags.push(`⚠️ استخدم Isotretinoin من قبل (${escapeHtml(patient.isotretinoin_last_date || "تاريخ غير محدد")})`);
  }
  if (patient.allergies && patient.allergies.trim()) {
    flags.push(`⚠️ عنده حساسية: ${escapeHtml(patient.allergies)}`);
  }
  if (patient.local_anesthesia_allergy && patient.local_anesthesia_allergy.trim()) {
    flags.push(`⚠️ حساسية من التخدير الموضعي: ${escapeHtml(patient.local_anesthesia_allergy)}`);
  }
  if (patient.herpes_history === "نعم") {
    flags.push("⚠️ تاريخ إصابة بهربس — احتياط قبل ليزر/تقشير");
  }
  if (patient.skin_cancer_history && patient.skin_cancer_history.trim() && patient.skin_cancer_history.trim() !== "لا") {
    flags.push(`⚠️ تاريخ سرطان جلد: ${escapeHtml(patient.skin_cancer_history)}`);
  }
  return flags;
}

async function loadPatientFile(patientId) {
  patientFileArea.innerHTML = `<div class="text-muted small py-3">جاري تحميل الملف...</div>`;
  try {
    const data = await apiFetch(`/api/patients/${encodeURIComponent(patientId)}`);
    aiApiEnabled = !!data.ai_api_enabled;
    (data.sent_messages || []).forEach((m) => sentSet.add(sentKey(m.kind, m.ref)));
    renderPatientCard(data.patient, data.visits, data.laser_sessions || [], data.photos || [], data.medications || [], data.followups || []);
  } catch (err) {
    patientFileArea.innerHTML = `<div class="alert alert-danger">${escapeHtml(err.message)}</div>`;
  }
}

let aiApiEnabled = false;
function renderPatientCard(patient, visits, laserSessions, photos, medications, followups) {
  medications = medications || [];
  laserSessions = laserSessions || [];
  photos = photos || [];
  const tpl = document.getElementById("patientCardTemplate");
  const node = tpl.content.cloneNode(true);
  const card = node.querySelector(".patient-card");

  card.querySelector(".js-name").textContent = patient.name;
  card.querySelector(".js-id").textContent = patient.id;
  card.querySelector(".js-age").textContent = patient.age !== null && patient.age !== undefined ? `${patient.age} سنة` : "—";
  card.querySelector(".js-gender").textContent = patient.gender || "—";
  card.querySelector(".js-weight").textContent = patient.weight ? `${patient.weight} كجم` : "—";
  const createdEl = card.querySelector(".js-created");
  if (createdEl) createdEl.textContent = patient.created_local ? `${patient.created_local}${patient.source === "intake" ? " (من الاستمارة)" : ""}` : "—";
  const langPick = card.querySelector(".js-lang-pick");
  if (langPick) {
    langPick.value = patient.lang === "en" ? "en" : "ar";
    langPick.addEventListener("change", async () => {
      try {
        await apiFetch(`/api/patients/${encodeURIComponent(patient.id)}/lang`, { method: "PATCH", body: JSON.stringify({ lang: langPick.value }) });
        if (window.showToast) window.showToast("تم حفظ لغة الرسائل ✓");
        loadPatientFile(patient.id);
      } catch (err) { alert(err.message); }
    });
  }
  const phoneEl = card.querySelector(".js-phone");
  phoneEl.textContent = patient.phone || "—";
  if (patient.phone) {
    phoneEl.insertAdjacentHTML("beforeend", " " + waButtonHtml(patient.phone, window.ClinicMsg.greet(patient), "واتساب"));
  }

  const printDateEl = card.querySelector(".js-print-date");
  if (printDateEl) printDateEl.textContent = `تاريخ الطباعة: ${new Date().toLocaleDateString("ar-EG")}`;

  const bdayDays = daysUntilNextBirthday(patient.dob);
  if (bdayDays !== null && bdayDays <= 30) {
    const badge = document.createElement("span");
    badge.className = "badge bday-badge ms-2";
    badge.innerHTML = `🎂 ${bdayDays === 0 ? "عيد ميلاده النهاردة!" : "عيد ميلاده بعد " + bdayDays + " يوم"}`;
    card.querySelector(".js-id").insertAdjacentElement("afterend", badge);
  }

  // Flags
  const flags = buildFlags(patient);
  const flagsBox = card.querySelector(".js-flags");
  if (flags.length) {
    flagsBox.style.display = "block";
    flagsBox.innerHTML = flags.map((f) => `<div>${f}</div>`).join("");
  }

  // Full history details (dl list) — values are user-entered free text, so
  // they're escaped before going into innerHTML (avoids a stored-XSS path if
  // a patient name/complaint/allergy field ever contains HTML/script).
  const detailsBox = card.querySelector(".js-details");
  let dlHtml = "<dl class='row mb-0'>";
  Object.entries(HISTORY_FIELD_LABELS).forEach(([key, label]) => {
    const val = patient[key];
    if (val && val.trim && val.trim()) {
      dlHtml += `<dt class="col-md-4">${label}</dt><dd class="col-md-8">${escapeHtml(val)}</dd>`;
    }
  });
  dlHtml += "</dl>";
  detailsBox.innerHTML = dlHtml;

  card.querySelector(".js-toggle-details").addEventListener("click", (e) => {
    const btn = e.currentTarget;
    const visible = detailsBox.style.display !== "none";
    detailsBox.style.display = visible ? "none" : "block";
    btn.innerHTML = visible
      ? 'عرض كل التاريخ المرضي <i class="bi bi-chevron-down"></i>'
      : 'إخفاء التاريخ المرضي <i class="bi bi-chevron-up"></i>';
  });

  // Toggle add-visit box
  const addVisitBox = card.querySelector(".js-add-visit-box");
  card.querySelector(".js-toggle-visit").addEventListener("click", () => {
    const opening = addVisitBox.style.display === "none";
    addVisitBox.style.display = opening ? "block" : "none";
    if (opening) addVisitBox.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  // Add visit form submit
  const visitForm = card.querySelector(".js-visit-form");
  visitForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const alertBox = document.getElementById("addVisitAlert");
    const formData = new FormData(visitForm);
    const payload = Object.fromEntries(formData.entries());
    const types = formData.getAll("visit_type_opt");
    delete payload.visit_type_opt;
    if (!types.length) {
      showAlert(alertBox, "اختار نوع الإجراء (واحد على الأقل)");
      return;
    }
    payload.visit_type = types.join(" + ");
    clearAlert(alertBox);
    const btn = visitForm.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      await apiFetch(`/api/patients/${encodeURIComponent(patient.id)}/visits`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      pendingAfterSave = { patientId: patient.id, kind: "visit", session: { visit_type: payload.visit_type, area: payload.area, visit_date: payload.visit_date, concentration_or_dose: payload.concentration_or_dose, notes: payload.notes, next_date: payload.next_date || "" } };
      await loadPatientFile(patient.id); // إعادة تحميل الملف كامل بعد الإضافة
      if (window.showToast) window.showToast("تم حفظ الزيارة ✓");
    } catch (err) {
      showAlert(alertBox, escapeHtml(err.message));
      btn.disabled = false;
    }
  });

  // Toggle add-laser-session box
  const addLaserBox = card.querySelector(".js-laser-box");
  card.querySelector(".js-toggle-laser").addEventListener("click", () => {
    const opening = addLaserBox.style.display === "none";
    addLaserBox.style.display = opening ? "block" : "none";
    if (opening) addLaserBox.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  // Add laser session form submit
  const laserForm = card.querySelector(".js-laser-form");
  laserForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const alertBox = document.getElementById("addLaserAlert");
    const formData = new FormData(laserForm);
    const payload = Object.fromEntries(formData.entries());
    const btn = laserForm.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      const saved = await apiFetch(`/api/patients/${encodeURIComponent(patient.id)}/laser-sessions`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      pendingAfterSave = { patientId: patient.id, session: { ...payload, laser_session_id: saved.laser_session_id } };
      loadLaserPresets(); // الإعدادات الجديدة تبقى متاحة لأي عيان بعده
      await loadPatientFile(patient.id); // إعادة تحميل الملف كامل بعد الإضافة
      if (window.showToast) window.showToast("تم حفظ جلسة الليزر ✓");
    } catch (err) {
      showAlert(alertBox, escapeHtml(err.message));
      btn.disabled = false;
    }
  });

  setupPhotos(card, patient, photos);
  renderAfterSave(card, patient, visits, laserSessions);

  // Laser sessions list (قسم منفصل عن باقي الزيارات)
  const laserListBox = card.querySelector(".js-laser-list");
  if (!laserSessions.length) {
    laserListBox.innerHTML = `<div class="text-muted small">لا يوجد أي جلسات ليزر مسجلة بعد لهذا المريض.</div>`;
  } else {
    laserListBox.innerHTML = "";
    laserSessions.forEach((s) => {
      const item = document.createElement("div");
      item.className = "laser-box mb-2";
      item.dataset.laserId = s.laser_session_id;
      item.innerHTML = `
        <div class="d-flex justify-content-between flex-wrap gap-2">
          <span class="timeline-type" dir="ltr">${escapeHtml(window.LaserParams.label(s) || "جهاز غير محدد")}</span>
          <span class="timeline-date"><i class="bi bi-calendar3"></i> ${escapeHtml(s.session_date || "-")}</span>
        </div>
        <div class="small mt-1">
          ${s.treated_area ? `<span class="me-3"><i class="bi bi-geo-alt"></i> ${escapeHtml(s.treated_area)}</span>` : ""}
          ${s.session_number ? `<span><i class="bi bi-collection"></i> جلسة ${escapeHtml(s.session_number)}</span>` : ""}
        </div>
        ${window.LaserParams.chipsText(s).length ? `<div class="lp-chips" dir="ltr">${window.LaserParams.chipsText(s).map((t) => `<span class="lp-chip">${escapeHtml(t)}</span>`).join("")}</div>` : ""}
        <div class="small mt-1">
          ${s.skin_type_fitzpatrick ? `<span class="me-3">نوع البشرة: ${escapeHtml(s.skin_type_fitzpatrick)}</span>` : ""}
          ${s.pain_level ? `<span>درجة الألم: ${escapeHtml(s.pain_level)}/10</span>` : ""}
        </div>
        ${s.skin_reaction ? `<div class="small mt-1">رد الفعل: ${escapeHtml(s.skin_reaction)}</div>` : ""}
        ${s.side_effects ? `<div class="timeline-complication small mt-1"><i class="bi bi-exclamation-circle"></i> أعراض جانبية: ${escapeHtml(s.side_effects)}</div>` : ""}
        ${s.next_session_date ? `<div class="small mt-1"><i class="bi bi-bell"></i> الجلسة القادمة المتوقعة: ${escapeHtml(s.next_session_date)}</div>` : ""}
        ${s.notes ? `<div class="small mt-1 pre-wrap">${escapeHtml(s.notes)}</div>` : ""}
      `;
      laserListBox.appendChild(item);
    });
  }

  // Timeline
  const timelineBox = card.querySelector(".js-timeline");
  if (!visits.length) {
    timelineBox.innerHTML = `<div class="text-muted small">لا يوجد أي زيارات أو إجراءات مسجلة بعد لهذا المريض.</div>`;
  } else {
    timelineBox.innerHTML = "";
    visits.forEach((v) => {
      const item = document.createElement("div");
      item.className = "timeline-item";
      item.dataset.type = String(v.visit_type || "").split("+")[0].trim();
      item.dataset.visitId = v.visit_id;
      item.innerHTML = `
        <div class="timeline-card">
          <div class="d-flex justify-content-between flex-wrap gap-2">
            <span class="timeline-type">${escapeHtml(v.visit_type)}</span>
            <span class="timeline-date"><i class="bi bi-calendar3"></i> ${escapeHtml(v.visit_date)}</span>
          </div>
          <div class="small mt-1">
            ${v.area ? `<span class="me-3"><i class="bi bi-geo-alt"></i> ${escapeHtml(v.area)}</span>` : ""}
            ${v.concentration_or_dose ? `<span class="me-3"><i class="bi bi-droplet-half"></i> ${escapeHtml(v.concentration_or_dose)}</span>` : ""}
            ${v.sessions_count ? `<span><i class="bi bi-collection"></i> ${escapeHtml(v.sessions_count)}</span>` : ""}
          </div>
          ${v.notes ? `<div class="small mt-1">${escapeHtml(v.notes)}</div>` : ""}
          ${v.complications ? `<div class="timeline-complication mt-1"><i class="bi bi-exclamation-circle"></i> مضاعفات: ${escapeHtml(v.complications)}</div>` : ""}
        </div>
      `;
      timelineBox.appendChild(item);
    });
  }

  setupDeletes(card, patient, laserSessions, visits); // بعد ما القوايم اتبنت
  setupMeds(card, patient, medications);
  setupFollowups(card, patient, followups || []);

  // AI consultation
  const aiBox = card.querySelector(".js-ai-box");
  const askBtn = card.querySelector(".js-ask-ai");
  if (!aiApiEnabled) askBtn.style.display = "none"; // مفيش API key: نستخدم النسخ واللصق المجاني بس
  const photoList = (photos || []).slice().sort((a, b) => a.photo_id - b.photo_id);
  // بضغطة واحدة: النص + الصور بينسخوا مع بعض وتتفتح محادثة Claude
  card.querySelector(".js-copy-ai").addEventListener("click", () =>
    window.AiConsult.copyForPatient({ patientId: patient.id, hasPhotos: photoList.length > 0, mode: "all" }));
  const photosBtn = card.querySelector(".js-copy-photos");
  if (photosBtn && photoList.length) {
    photosBtn.style.display = "";
    photosBtn.addEventListener("click", () =>
      window.AiConsult.copyForPatient({ patientId: patient.id, hasPhotos: true, mode: "photos", open: false }));
  }
  askBtn.addEventListener("click", () => {
    aiBox.style.display = aiBox.style.display === "none" ? "block" : "none";
  });

  const aiResultBox = card.querySelector(".js-ai-result");
  const aiSendBtn = card.querySelector(".js-ai-send");
  aiSendBtn.addEventListener("click", async () => {
    const question = card.querySelector(".js-ai-question").value.trim();
    aiSendBtn.disabled = true;
    aiResultBox.innerHTML = `
      <div class="d-flex align-items-center gap-2 text-muted small py-2">
        <div class="spinner-border spinner-border-sm" role="status"></div>
        جاري مراجعة ملف المريض بالكامل عن طريق الذكاء الاصطناعي...
      </div>`;
    try {
      const data = await apiFetch(`/api/patients/${encodeURIComponent(patient.id)}/consult`, {
        method: "POST",
        body: JSON.stringify({ question }),
      });
      aiResultBox.innerHTML = `<div class="ai-result-content">${escapeHtml(data.advice)}</div>`;
    } catch (err) {
      aiResultBox.innerHTML = `<div class="alert alert-danger">${escapeHtml(err.message)}</div>`;
    } finally {
      aiSendBtn.disabled = false;
    }
  });

  // تسجيل سريع: تاريخ النهارده + كرر آخر جلسة + أزرار جاهزة + إملاء صوتي
  setupQuickEntry(card, visits, laserSessions);

  // Print / Save as PDF (browser-native — no server-side PDF dependency)
  const printBtn = card.querySelector(".js-print-patient");
  if (printBtn) {
    printBtn.addEventListener("click", () => window.print());
  }

  patientFileArea.innerHTML = "";
  patientFileArea.appendChild(node);
  card.scrollIntoView({ behavior: "smooth", block: "start" });
}

// =====================================================================
// تبويب "كل جلسات الليزر" — كل المرضى في مكان واحد
// =====================================================================
const laserOverviewTab = document.getElementById("laser-overview-tab");
const laserOverviewArea = document.getElementById("laserOverviewArea");
const refreshLaserOverviewBtn = document.getElementById("refreshLaserOverviewBtn");

async function loadLaserOverview() {
  if (!laserOverviewArea) return;
  laserOverviewArea.innerHTML = `<div class="text-muted small py-3">جاري تحميل الجلسات...</div>`;
  try {
    const data = await apiFetch("/api/laser-sessions");
    const rows = data.results || [];
    if (!rows.length) {
      laserOverviewArea.innerHTML = `<div class="text-muted small">لا يوجد أي جلسات ليزر مسجلة بعد.</div>`;
      return;
    }
    let html = `<div style="overflow-x:auto;"><table class="laser-table">
      <thead><tr>
        <th>المريض</th><th>رقم الملف</th><th>التاريخ</th><th>الجهاز</th>
        <th>المنطقة</th><th>الجلسة</th><th>رد الفعل</th><th>الجلسة القادمة</th><th class="no-print"></th>
      </tr></thead><tbody>`;
    rows.forEach((r) => {
      html += `<tr>
        <td>${escapeHtml(r.patient_name)}</td>
        <td><span class="badge id-badge">${escapeHtml(r.patient_id)}</span></td>
        <td>${escapeHtml(r.session_date || "-")}</td>
        <td dir="ltr">${escapeHtml(window.LaserParams.label(r) || "-")}</td>
        <td>${escapeHtml(r.treated_area || "-")}</td>
        <td>${escapeHtml(r.session_number || "-")}</td>
        <td>${escapeHtml(r.skin_reaction || "-")}</td>
        <td>${escapeHtml(r.next_session_date || "-")}</td>
        <td class="no-print"><button type="button" class="btn btn-link btn-sm text-danger p-0 js-del-overview" data-id="${escapeHtml(r.laser_session_id)}" data-name="${escapeHtml(r.patient_name)}" data-date="${escapeHtml(r.session_date || "")}" aria-label="حذف"><i class="bi bi-trash3"></i> حذف</button></td>
      </tr>`;
    });
    html += "</tbody></table></div>";
    laserOverviewArea.innerHTML = html;
    // أي صف في الجدول: دوس عليه يفتح ملف العيان فورًا
    laserOverviewArea.querySelectorAll(".js-del-overview").forEach((b) => {
      b.addEventListener("click", async (e) => {
        e.stopPropagation();
        if (!confirm(`حذف جلسة الليزر (${b.dataset.name} — ${b.dataset.date}) نهائيًا؟`)) return;
        try {
          await apiFetch(`/api/laser-sessions/${b.dataset.id}`, { method: "DELETE" });
          if (window.showToast) window.showToast("تم الحذف ✓");
          loadLaserOverview();
          loadDashboard();
        } catch (err) { alert(err.message); }
      });
    });
    laserOverviewArea.querySelectorAll("tbody tr").forEach((tr) => {
      const id = tr.querySelector(".id-badge")?.textContent.trim();
      if (!id) return;
      tr.classList.add("row-link");
      tr.addEventListener("click", () => goToPatientFile(id));
    });
  } catch (err) {
    laserOverviewArea.innerHTML = `<div class="alert alert-danger">${escapeHtml(err.message)}</div>`;
  }
}

if (laserOverviewTab) {
  laserOverviewTab.addEventListener("shown.bs.tab", loadLaserOverview);
}
if (refreshLaserOverviewBtn) {
  refreshLaserOverviewBtn.addEventListener("click", loadLaserOverview);
}

// =====================================================================
// لوحة المتابعة السريعة (Dashboard) — إحصائيات + أعياد ميلاد + جلسات ليزر قادمة
// =====================================================================
const dashboardTab = document.getElementById("dashboard-tab");
const refreshDashboardBtn = document.getElementById("refreshDashboardBtn");

// ---------- WhatsApp ----------
function waNumber(phone) {
  let d = toWesternDigits(String(phone || "")).replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("00")) d = d.slice(2);
  else if (d.startsWith("01") && d.length === 11) d = "20" + d.slice(1); // موبايل مصري
  else if (d.startsWith("1") && d.length === 10) d = "20" + d;
  return d;
}
function waUrl(phone, text) {
  const n = waNumber(phone);
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : "";
}
function waButtonHtml(phone, text, label) {
  const url = waUrl(phone, text);
  if (!url) return `<span class="small text-muted">مفيش رقم</span>`;
  return `<a class="wa-btn" href="${url}" target="_blank" rel="noopener" title="افتح واتساب" aria-label="واتساب"><i class="bi bi-whatsapp"></i>${label ? " " + label : ""}</a>`;
}
function firstName(n) { return String(n || "").trim().split(/\s+/)[0] || ""; }
function laserReminderText(s) {
  return window.ClinicMsg.reminder({ name: s.patient_name, gender: s.gender, lang: s.lang }, s.next_session_date, s.days_until, s.treated_area);
}
function bdayText(b) {
  return window.ClinicMsg.birthday({ name: b.name, gender: b.gender, lang: b.lang });
}

// ---------- نافذة معاينة رسالة واتساب (تعدّل النص قبل الإرسال، أو تنسخه) ----------
const waTexts = new Map();
let waCounter = 0;

// ---------- "تم الإرسال": رسائل اتبعتت ما بتفضلش ظاهرة ----------
const sentSet = new Set();
const sentKey = (kind, ref) => kind + "|" + ref;
const isSent = (kind, ref) => sentSet.has(sentKey(kind, ref));
async function setSent(kind, ref, patientId, on) {
  await apiFetch("/api/messages/sent", {
    method: on ? "POST" : "DELETE",
    body: JSON.stringify({ kind, ref, patient_id: patientId }),
  });
  if (on) sentSet.add(sentKey(kind, ref)); else sentSet.delete(sentKey(kind, ref));
}
function waComposeButtonHtml(phone, textOrFn, label, small, lang, mark) {
  if (!waNumber(phone)) return `<span class="small text-muted">مفيش رقم</span>`;
  const id = ++waCounter;
  const gen = typeof textOrFn === "function" ? textOrFn : null;
  waTexts.set(id, { phone, gen, lang: lang || "ar", text: gen ? gen(lang || "ar") : textOrFn, mark: mark || null });
  const sent = mark && isSent(mark.kind, mark.ref);
  return `<button type="button" class="wa-btn js-wa-compose ${small ? "wa-small" : ""} ${sent ? "is-sent" : ""}" data-wa="${id}" title="معاينة وإرسال على واتساب"><i class="bi ${sent ? "bi-check2-circle" : "bi-whatsapp"}"></i> ${label || ""}${sent ? " (اتبعتت ✓)" : ""}</button>`;
}
function openWaComposer(phone, text, gen, lang, mark, onChange) {
  const wrap = document.createElement("div");
  wrap.className = "wa-composer";
  wrap.innerHTML = `
    <div class="wa-composer-card" role="dialog" aria-modal="true">
      <div class="d-flex justify-content-between align-items-center mb-2">
        <strong><i class="bi bi-whatsapp ms-1"></i> معاينة الرسالة (تقدر تعدّل فيها)</strong>
        <button type="button" class="btn-close js-wa-close" aria-label="إغلاق"></button>
      </div>
      ${gen ? `<div class="d-flex flex-wrap gap-2 align-items-center mb-2"><div class="wa-langs" dir="ltr"><button type="button" class="chip-btn js-wa-lang" data-lang="ar">العربية</button><button type="button" class="chip-btn js-wa-lang" data-lang="en">English</button></div>
        ${mark && mark.kind === "aftercare" ? `<div class="wa-langs" title="مختصر = رسالة قصيرة بأسلوب شخصي. مفصّل = كل التعليمات."><button type="button" class="chip-btn js-wa-style" data-style="short">مختصر</button><button type="button" class="chip-btn js-wa-style" data-style="full">مفصّل</button></div>` : ""}</div>` : ""}
      <textarea class="form-control js-wa-text" rows="14"></textarea>
      <div class="d-flex flex-wrap gap-2 mt-2">
        <button type="button" class="btn btn-success js-wa-open"><i class="bi bi-whatsapp ms-1"></i> افتح واتساب</button>
        <button type="button" class="btn btn-outline-brand js-wa-copy"><i class="bi bi-clipboard ms-1"></i> نسخ النص</button>
        ${mark ? `<button type="button" class="btn btn-outline-success js-wa-sent"></button>` : ""}
        <button type="button" class="btn btn-outline-secondary js-wa-close">إغلاق</button>
      </div>
      <div class="small text-muted mt-2">لو واتساب ما فتحش بالرسالة كاملة، دوس «نسخ النص» والصقه في المحادثة.</div>
    </div>`;
  const ta = wrap.querySelector(".js-wa-text");
  ta.value = text;
  const setLangBtns = (l) => wrap.querySelectorAll(".js-wa-lang").forEach((b) => b.classList.toggle("is-on", b.dataset.lang === l));
  setLangBtns(lang || "ar");
  wrap.querySelectorAll(".js-wa-lang").forEach((b) => b.addEventListener("click", () => {
    ta.value = gen(b.dataset.lang);
    ta.style.direction = b.dataset.lang === "en" ? "ltr" : "rtl";
    setLangBtns(b.dataset.lang);
  }));
  if (lang === "en") ta.style.direction = "ltr";
  let curLang = lang || "ar";
  wrap.querySelectorAll(".js-wa-lang").forEach((b) => b.addEventListener("click", () => { curLang = b.dataset.lang; }));
  const setStyleBtns = () => wrap.querySelectorAll(".js-wa-style").forEach((b) => b.classList.toggle("is-on", b.dataset.style === (window.ClinicMsg.style || "short")));
  setStyleBtns();
  wrap.querySelectorAll(".js-wa-style").forEach((b) => b.addEventListener("click", () => {
    window.ClinicMsg.style = b.dataset.style;
    try { localStorage.setItem("msgStyle", b.dataset.style); } catch (_) { /* ignore */ }
    ta.value = gen(curLang);
    setStyleBtns();
  }));
  const close = () => wrap.remove();
  wrap.querySelectorAll(".js-wa-close").forEach((b) => b.addEventListener("click", close));
  wrap.addEventListener("click", (e) => { if (e.target === wrap) close(); });
  wrap.querySelector(".js-wa-open").addEventListener("click", () => {
    window.open(waUrl(phone, ta.value), "_blank", "noopener");
    const sb = wrap.querySelector(".js-wa-sent");
    if (sb && !isSent(mark.kind, mark.ref)) sb.classList.add("is-nudge");
  });
  const sentBtn = wrap.querySelector(".js-wa-sent");
  if (sentBtn) {
    const paint = () => {
      const s = isSent(mark.kind, mark.ref);
      sentBtn.innerHTML = s ? '<i class="bi bi-arrow-counterclockwise ms-1"></i> لسه ما اتبعتتش (تراجع)' : '<i class="bi bi-check2-circle ms-1"></i> تم الإرسال ✓';
      sentBtn.classList.toggle("btn-success", !s);
      sentBtn.classList.toggle("btn-outline-success", s);
    };
    paint();
    sentBtn.addEventListener("click", async () => {
      try {
        const now = !isSent(mark.kind, mark.ref);
        await setSent(mark.kind, mark.ref, mark.patient_id, now);
        if (window.showToast) window.showToast(now ? "اتعلّمت إنها اتبعتت ✓" : "اتشالت العلامة");
        paint();
        if (onChange) onChange();
        loadDashboard();
        if (now) close();
      } catch (err) { alert(err.message); }
    });
  }
  wrap.querySelector(".js-wa-copy").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(ta.value); } catch (_) { ta.select(); document.execCommand("copy"); }
    if (window.showToast) window.showToast("اتنسخ ✓");
  });
  document.body.appendChild(wrap);
}
document.addEventListener("click", (e) => {
  const btn = e.target.closest(".js-wa-compose");
  if (!btn) return;
  e.stopPropagation();
  const item = waTexts.get(Number(btn.dataset.wa));
  if (item) openWaComposer(item.phone, item.text, item.gen, item.lang, item.mark, () => {
    btn.classList.toggle("is-sent", !!item.mark && isSent(item.mark.kind, item.mark.ref));
  });
});

// ---------- الأدوية والكريمات ----------
const MED_CATALOG = [
  ["موضعي", "كريمات وجل موضعي", [
    "Adapalene gel (Differin)", "Adapalene + Benzoyl peroxide (Epiduo)", "Tretinoin cream", "Benzoyl peroxide gel (Benzac)",
    "Clindamycin gel (Dalacin T)", "Clindamycin + Benzoyl peroxide (Duac)", "Azelaic acid 15–20%", "Metronidazole gel",
    "Ivermectin cream (Soolantra)", "Fusidic acid cream (Fucidin)", "Fusidic acid + Betamethasone (Fucicort)", "Mupirocin (Bactroban)",
    "Hydroquinone cream", "Tacrolimus ointment (Protopic)", "Pimecrolimus cream (Elidel)", "Mometasone (Elocon)",
    "Betamethasone (Betnovate)", "Clobetasol (Dermovate)", "Hydrocortisone 1%", "Ketoconazole cream/shampoo (Nizoral)",
    "Clotrimazole cream", "Terbinafine cream (Lamisil)", "Minoxidil 5%", "Permethrin 5%", "Salicylic acid", "Urea cream",
    "مرطب (Cetaphil / Eucerin)", "واقي شمس SPF 50"]],
  ["بالفم", "أدوية بالفم", [
    "Isotretinoin (Roaccutane)", "Isotretinoin (Neolook / نيتلوك)", "Doxycycline (Vibramycin)", "Azithromycin (Zithromax)", "Minocycline", "Spironolactone (Aldactone)",
    "Cetirizine (Zyrtec)", "Levocetirizine (Xyzal)", "Fexofenadine (Telfast)", "Hydroxyzine (Atarax)", "Prednisolone",
    "Methotrexate", "Dapsone", "Fluconazole (Diflucan)", "Itraconazole (Sporanox)", "Terbinafine tablets (Lamisil)",
    "Valacyclovir (Valtrex)", "Acyclovir (Zovirax)", "Finasteride", "Zinc", "Vitamin D", "Biotin", "Iron"]],
];
const MED_SUGGESTIONS = MED_CATALOG.flatMap((g) => g[2]);
const ISOTRETINOIN_WORDS = ["isotretinoin", "roaccutane", "accutane", "ايزوتريتينوين", "آيزوتريتينوين", "ايزوتريتنوين", "روكتان", "رواكتان", "روأكتان", "رواكيوتين", "روأكيوتين", "اكنوتين", "أكنوتين", "acnotin", "isotane", "sotret", "isotret", "اسوتان", "سوتريت", "نيتلوك", "نيتلك", "نيولوك", "neolook", "netlook", "nitlook", "نيوتريتين", "neotretin", "نيتريتين"];
const isIsotretinoin = (name) => { const n = String(name || "").toLowerCase(); return ISOTRETINOIN_WORDS.some((w) => n.includes(w)); };

async function refreshMedNames() {
  const dl = document.getElementById("medNames");
  if (!dl) return;
  let learned = [];
  try { learned = (await apiFetch("/api/medications/names")).names || []; } catch (_) { /* مش مشكلة */ }
  window.__medLearned = learned;
  const all = [...learned, ...MED_SUGGESTIONS.filter((x) => !learned.some((l) => l.toLowerCase() === x.toLowerCase()))];
  dl.innerHTML = all.map((n) => `<option value="${escapeHtml(n)}"></option>`).join("");
}

function setupMeds(card, patient, meds) {
  const list = card.querySelector(".js-med-list");
  const form = card.querySelector(".js-med-form");
  const alertBox = card.querySelector(".js-med-alert");
  const kindClass = { "موضعي": "k-topical", "بالفم": "k-oral", "حقن": "k-inj", "أخرى": "k-other" };

  // تحذير Isotretinoin: ظاهر في ملف العيان وفي فورمات الإجراء والليزر
  const activeIso = meds.filter((m) => m.status === "active" && isIsotretinoin(m.name));
  const patientFlag = patient.isotretinoin_use === "نعم";
  patient.iso = !!(activeIso.length || patientFlag);
  const warnHtml = (activeIso.length || patientFlag)
    ? `<div class="med-warn"><i class="bi bi-exclamation-triangle-fill ms-1"></i> <strong>العيان بياخد Isotretinoin${activeIso.length ? " (" + escapeHtml(activeIso[0].name) + ")" : ""}</strong> — راجع قبل الليزر والتقشير والميكرونيدلنج والشمع.</div>`
    : "";
  card.querySelectorAll(".js-med-warn-slot").forEach((slot) => { slot.innerHTML = warnHtml; });

  if (!meds.length) {
    list.innerHTML = `<div class="text-muted small">لسه ما اتسجلش أي دواء أو كريم للعيان ده. دوس «إضافة دواء» بعد الكشف.</div>`;
  } else {
    list.innerHTML = "";
    const active = meds.filter((m) => m.status === "active");
    const stopped = meds.filter((m) => m.status !== "active");
    const row = (m) => {
      const el = document.createElement("div");
      el.className = "med-item" + (m.status === "active" ? "" : " is-stopped");
      el.innerHTML = `
        <div class="med-main">
          <span class="med-kind ${kindClass[m.kind] || "k-other"}">${escapeHtml(m.kind || "أخرى")}</span>
          <strong>${escapeHtml(m.name)}</strong>
          ${m.dose ? `<span class="small text-muted"> — ${escapeHtml(m.dose)}</span>` : ""}
          <div class="small text-muted">من ${escapeHtml(m.start_date || "-")}${m.status !== "active" ? " · اتوقف " + escapeHtml(m.stop_date || "") : ""}${m.notes ? " · " + escapeHtml(m.notes) : ""}</div>
          ${m.status === "active" && isIsotretinoin(m.name) ? isoLine(m) : ""}
        </div>
        <div class="med-actions no-print">
          ${m.status === "active" && patient.phone ? (isIsotretinoin(m.name)
            ? [1, 2].map((n) => waComposeButtonHtml(patient.phone, (l) => window.ClinicMsg.medication({ name: patient.name, gender: patient.gender, lang: l }, m, n), `تعليمات الدواء ${n}/2`, true, patient.lang, { kind: "med", ref: `${m.med_id}:${n}`, patient_id: patient.id })).join("")
            : waComposeButtonHtml(patient.phone, (l) => window.ClinicMsg.medication({ name: patient.name, gender: patient.gender, lang: l }, m), "تعليمات الدواء", true, patient.lang, { kind: "med", ref: String(m.med_id), patient_id: patient.id })) : ""}
          ${m.status === "active" && isIsotretinoin(m.name) ? `<button type="button" class="btn btn-sm btn-outline-brand js-med-fu"><i class="bi bi-check2-square ms-1"></i> تمت المتابعة النهاردة</button>` : ""}
          <button type="button" class="btn btn-sm btn-outline-secondary js-med-toggle">${m.status === "active" ? "إيقاف" : "إعادة تشغيل"}</button>
          <button type="button" class="btn btn-sm btn-link text-danger p-0 js-med-del" aria-label="حذف"><i class="bi bi-trash3"></i></button>
        </div>`;
      const fuBtn = el.querySelector(".js-med-fu");
      if (fuBtn) fuBtn.addEventListener("click", async () => {
        try { await apiFetch(`/api/medications/${m.med_id}`, { method: "PATCH", body: JSON.stringify({ last_followup_date: todayStr() }) }); if (window.showToast) window.showToast("اتسجلت المتابعة ✓"); loadPatientFile(patient.id); loadDashboard(); } catch (err) { alert(err.message); }
      });
      const courseSel = el.querySelector(".js-med-course");
      if (courseSel) courseSel.addEventListener("change", async () => {
        try { await apiFetch(`/api/medications/${m.med_id}`, { method: "PATCH", body: JSON.stringify({ course_months: courseSel.value }) }); loadPatientFile(patient.id); loadDashboard(); } catch (err) { alert(err.message); }
      });
      el.querySelector(".js-med-toggle").addEventListener("click", async () => {
        try {
          await apiFetch(`/api/medications/${m.med_id}`, { method: "PATCH", body: JSON.stringify({ status: m.status === "active" ? "stopped" : "active" }) });
          loadPatientFile(patient.id);
        } catch (err) { alert(err.message); }
      });
      el.querySelector(".js-med-del").addEventListener("click", async () => {
        if (!confirm(`حذف «${m.name}» من القايمة؟`)) return;
        try { await apiFetch(`/api/medications/${m.med_id}`, { method: "DELETE" }); loadPatientFile(patient.id); } catch (err) { alert(err.message); }
      });
      return el;
    };
    if (active.length) {
      const h = document.createElement("div"); h.className = "med-group-title"; h.textContent = "شغّال دلوقتي"; list.appendChild(h);
      active.forEach((m) => list.appendChild(row(m)));
    }
    if (stopped.length) {
      const h = document.createElement("div"); h.className = "med-group-title"; h.textContent = "موقوف / قديم"; list.appendChild(h);
      stopped.forEach((m) => list.appendChild(row(m)));
    }
  }

  const pick = form.querySelector(".js-med-pick");
  const custom = form.querySelector(".js-med-custom");
  const learnedNames = (window.__medLearned || []).filter((n) => !MED_SUGGESTIONS.some((s) => s.toLowerCase() === n.toLowerCase()));
  pick.innerHTML = `<option value="">— اختار الدواء —</option>` +
    (learnedNames.length ? `<optgroup label="اتستخدم قبل كده">${learnedNames.map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join("")}</optgroup>` : "") +
    MED_CATALOG.map(([k, label, items]) => `<optgroup label="${label}">${items.map((n) => `<option value="${escapeHtml(n)}" data-kind="${k}">${escapeHtml(n)}</option>`).join("")}</optgroup>`).join("") +
    `<option value="__other">أخرى (اكتب الاسم)</option>`;
  const courseWrap = form.querySelector(".js-course-wrap");
  const syncCourse = () => { if (courseWrap) courseWrap.style.display = isIsotretinoin(custom.value) ? "" : "none"; };
  custom.addEventListener("input", syncCourse);
  pick.addEventListener("change", () => {
    const v = pick.value;
    if (v === "__other") { custom.style.display = ""; custom.value = ""; custom.focus(); syncCourse(); return; }
    custom.style.display = "none"; custom.value = v; syncCourse();
    const k = pick.selectedOptions[0] && pick.selectedOptions[0].dataset.kind;
    if (k) { const r = form.querySelector(`input[name=kind][value="${k}"]`); if (r) r.checked = true; }
  });

  card.querySelector(".js-toggle-med-form").addEventListener("click", () => {
    const open = form.style.display === "none";
    form.style.display = open ? "block" : "none";
    if (open) {
      setField(form, "start_date", todayStr());
      if (window.enhanceVoice) window.enhanceVoice(form);
      pick.focus();
    }
  });
  form.addEventListener("click", (e) => {
    const b = e.target.closest(".chip-btn[data-fill]");
    if (b) { form.elements[b.dataset.fill].value = b.dataset.value; }
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert(alertBox);
    const payload = Object.fromEntries(new FormData(form).entries());
    if (!String(payload.name || "").trim()) { showAlert(alertBox, "اختار الدواء من القايمة الأول"); return; }
    try {
      await apiFetch(`/api/patients/${encodeURIComponent(patient.id)}/medications`, { method: "POST", body: JSON.stringify(payload) });
      if (window.showToast) window.showToast("تم حفظ الدواء ✓");
      refreshMedNames();
      loadPatientFile(patient.id);
    } catch (err) {
      showAlert(alertBox, escapeHtml(err.message));
    }
  });
}

function addDaysStr(str, n) {
  const d = new Date(str + "T00:00:00");
  d.setDate(d.getDate() + n);
  return fmtDate(d);
}
function daysFromToday(str) { return Math.round((new Date(str + "T00:00:00") - new Date(todayStr() + "T00:00:00")) / 864e5); }
function relDays(n) { return n === 0 ? "النهاردة" : n > 0 ? `بعد ${n} يوم` : `متأخر ${-n} يوم`; }

// سطر متابعة الإيزوتريتينوين جوه صف الدواء: الشهر الحالي + المتابعة الجاية + الإيقاف المتوقع + اختيار مدة الكورس
function isoLine(m) {
  const start = m.start_date || todayStr();
  const monthNo = Math.floor(-daysFromToday(start) / 30) + 1;
  const base = m.last_followup_date && m.last_followup_date > start ? m.last_followup_date : start;
  const next = addDaysStr(base, 30);
  const months = Number(m.course_months) || 0;
  const end = months ? addDaysStr(start, months * 30) : "";
  const opts = ["", 3, 4, 5, 6, 7, 8, 9, 10, 12].map((x) => `<option value="${x}" ${String(x) === String(m.course_months || "") ? "selected" : ""}>${x ? x + " شهور" : "مدة الكورس؟"}</option>`).join("");
  return `<div class="iso-line small mt-1">
    <span class="iso-chip">الشهر ${monthNo}${months ? " من " + months : ""}</span>
    <span class="iso-chip ${daysFromToday(next) < 0 ? "is-late" : ""}">المتابعة الجاية: ${escapeHtml(next)} (${relDays(daysFromToday(next))})</span>
    ${end ? `<span class="iso-chip ${daysFromToday(end) <= 14 ? "is-late" : ""}">الإيقاف المتوقع: ${escapeHtml(end)}</span>` : ""}
    <select class="form-select form-select-sm d-inline-block w-auto js-med-course no-print">${opts}</select>
  </div>`;
}

// ---------- مواعيد ومتابعات (أي إجراء) ----------
function setupFollowups(card, patient, followups) {
  const form = card.querySelector(".js-fu-form");
  const list = card.querySelector(".js-fu-list");
  const alertBox = card.querySelector(".js-fu-alert");
  if (!form || !list) return;
  form.addEventListener("click", (e) => {
    const b = e.target.closest(".chip-btn[data-title]");
    if (b) form.elements.title.value = b.dataset.title;
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert(alertBox);
    const payload = Object.fromEntries(new FormData(form).entries());
    try {
      await apiFetch(`/api/patients/${encodeURIComponent(patient.id)}/followups`, { method: "POST", body: JSON.stringify(payload) });
      if (window.showToast) window.showToast("تم حجز الميعاد ✓");
      await loadPatientFile(patient.id);
      loadDashboard();
    } catch (err) { showAlert(alertBox, escapeHtml(err.message)); }
  });
  const open = followups.filter((f) => f.status === "open");
  const done = followups.filter((f) => f.status !== "open").slice(0, 5);
  if (!open.length && !done.length) { list.innerHTML = `<div class="text-muted small">مفيش مواعيد محجوزة للعيان ده.</div>`; return; }
  list.innerHTML = "";
  const row = (f) => {
    const el = document.createElement("div");
    const days = daysFromToday(f.due_date);
    el.className = "med-item" + (f.status === "open" ? "" : " is-stopped");
    el.innerHTML = `
      <div class="med-main">
        <strong>${escapeHtml(f.title)}</strong>${f.note ? `<span class="small text-muted"> — ${escapeHtml(f.note)}</span>` : ""}
        <div class="small ${f.status === "open" && days < 0 ? "text-danger" : "text-muted"}"><i class="bi bi-calendar-event"></i> ${escapeHtml(f.due_date)}${f.status === "open" ? " (" + relDays(days) + ")" : " · تم"}</div>
      </div>
      <div class="med-actions no-print">
        ${f.status === "open" && patient.phone ? waComposeButtonHtml(patient.phone, (l) => window.ClinicMsg.followup({ ...patient, lang: l }, f.title, f.due_date, daysFromToday(f.due_date)), "تذكير", true, patient.lang, { kind: "followup", ref: `${f.followup_id}:${f.due_date}`, patient_id: patient.id }) : ""}
        ${f.status === "open" ? `<button type="button" class="btn btn-sm btn-outline-success js-fu-done">تم</button>` : ""}
        <button type="button" class="btn btn-sm btn-link text-danger p-0 js-fu-del" aria-label="حذف"><i class="bi bi-trash3"></i></button>
      </div>`;
    const done_ = el.querySelector(".js-fu-done");
    if (done_) done_.addEventListener("click", async () => {
      try { await apiFetch(`/api/followups/${f.followup_id}`, { method: "PATCH", body: JSON.stringify({ status: "done" }) }); await loadPatientFile(patient.id); loadDashboard(); } catch (err) { alert(err.message); }
    });
    el.querySelector(".js-fu-del").addEventListener("click", async () => {
      if (!confirm(`حذف ميعاد «${f.title}»؟`)) return;
      try { await apiFetch(`/api/followups/${f.followup_id}`, { method: "DELETE" }); await loadPatientFile(patient.id); loadDashboard(); } catch (err) { alert(err.message); }
    });
    return el;
  };
  open.forEach((f) => list.appendChild(row(f)));
  if (done.length) { const h = document.createElement("div"); h.className = "med-group-title"; h.textContent = "اتعملت"; list.appendChild(h); done.forEach((f) => list.appendChild(row(f))); }
}

// ---------- أكتر من إجراء في نفس اليوم: رسالة واحدة تجمع كل التعليمات ----------
function ldetail(s) { return [s.indication, s.notes].filter(Boolean).join(" "); }
function optsFromVisit(v) {
  return String(v.visit_type || "").split("+").map((t) => t.trim()).filter(Boolean).map((t) => ({
    visitType: t, area: v.area, detail: [v.concentration_or_dose, v.notes].filter(Boolean).join(" "),
  }));
}
function dayBundle(date, visits, lasers) {
  const out = [];
  const dayLasers = (lasers || []).filter((s) => s.session_date === date);
  (visits || []).filter((v) => v.visit_date === date).forEach((v) => {
    optsFromVisit(v).forEach((o) => {
      // لو الزيارة فيها "ليزر" وفي جلسة ليزر فعلية في نفس اليوم، نستخدم الجلسة (فيها الجهاز)
      if (dayLasers.length && /ليزر/.test(o.visitType)) return;
      out.push(o);
    });
  });
  dayLasers.forEach((s) => out.push({ device: s.device, area: s.treated_area, detail: ldetail(s) }));
  return out;
}

// ---------- المدينة + الحذف (عيان / جلسة ليزر / إجراء) ----------
function setupDeletes(card, patient, laserSessions, visits) {
  const bundleFor = (date, fallback) => { const b = dayBundle(date, visits, laserSessions); return b.length ? b : [fallback]; };
  const laserById = new Map((laserSessions || []).map((x) => [String(x.laser_session_id), x]));
  const visitById = new Map((visits || []).map((x) => [String(x.visit_id), x]));
  const cityEl = card.querySelector(".js-city");
  if (!cityEl) {
    /* صفحة قديمة في الكاش: مفيش خانة مدينة */
  } else if (patient.city) {
    cityEl.textContent = patient.city;
  } else {
    cityEl.innerHTML = `<select class="form-select form-select-sm js-city-pick no-print" style="max-width:9rem;">
      <option value="">حدّد...</option><option>القاهرة</option><option>الإسماعيلية</option></select>`;
    cityEl.querySelector(".js-city-pick").addEventListener("change", async (e) => {
      if (!e.target.value) return;
      try {
        await apiFetch(`/api/patients/${encodeURIComponent(patient.id)}/city`, { method: "PATCH", body: JSON.stringify({ city: e.target.value }) });
        cityEl.textContent = e.target.value;
        if (window.showToast) window.showToast("تم حفظ المدينة ✓");
      } catch (err) { alert(err.message); }
    });
  }

  card.querySelector(".js-delete-patient").addEventListener("click", async () => {
    if (!confirm(`هتحذف ملف «${patient.name}» نهائيًا بكل زياراته وجلسات الليزر والصور. مفيش رجعة.\nلو مش متأكد خد نسخة احتياطية الأول.\n\nتكمل؟`)) return;
    const word = prompt("للتأكيد اكتب كلمة: حذف");
    if (!word || word.trim() !== "حذف") return;
    try {
      await apiFetch(`/api/patients/${encodeURIComponent(patient.id)}`, { method: "DELETE" });
      patientFileArea.innerHTML = `<div class="alert alert-success">تم حذف ملف العيان.</div>`;
      if (window.showToast) window.showToast("تم حذف العيان ✓");
      loadDashboard();
    } catch (err) { alert(err.message); }
  });

  const addDelete = (el, label, url) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-link btn-sm text-danger p-0 mt-1 no-print js-del-item";
    b.innerHTML = '<i class="bi bi-trash3"></i> حذف';
    b.addEventListener("click", async (e) => {
      e.stopPropagation();
      if (!confirm(`حذف ${label} نهائيًا؟`)) return;
      try {
        await apiFetch(url, { method: "DELETE" });
        if (window.showToast) window.showToast("تم الحذف ✓");
        loadPatientFile(patient.id);
      } catch (err) { alert(err.message); }
    });
    el.appendChild(b);
  };
  const addInstr = (el, opts, date) => {
    const holder = document.createElement("span");
    holder.className = "no-print me-3";
    holder.innerHTML = waComposeButtonHtml(patient.phone, (l) => window.ClinicMsg.aftercare({ ...patient, lang: l }, opts), "تعليمات", true, patient.lang,
      { kind: "aftercare", ref: `day:${patient.id}:${date}`, patient_id: patient.id });
    el.appendChild(holder);
  };
  card.querySelectorAll(".laser-box[data-laser-id]").forEach((el) => {
    const s = laserById.get(el.dataset.laserId) || {};
    addInstr(el, bundleFor(s.session_date, { device: s.device, area: s.treated_area, detail: ldetail(s) }), s.session_date);
    addDelete(el, "جلسة الليزر دي", `/api/laser-sessions/${el.dataset.laserId}`);
  });
  card.querySelectorAll(".timeline-item[data-visit-id]").forEach((el) => {
    const v = visitById.get(el.dataset.visitId) || {};
    const holder = el.querySelector(".timeline-card");
    addInstr(holder, bundleFor(v.visit_date, { visitType: v.visit_type, area: v.area }), v.visit_date);
    addDelete(holder, "الإجراء ده", `/api/visits/${el.dataset.visitId}`);
  });
}

// ---------- بعد حفظ جلسة الليزر: ميعاد قادم + تعليمات + العيان التالي ----------
let pendingAfterSave = null;

function renderAfterSave(card, patient, visits, laserSessions) {
  if (!pendingAfterSave || pendingAfterSave.patientId !== patient.id) return;
  const st = pendingAfterSave;
  const s = st.session;
  const body = card.querySelector(".card-body");
  let panel = card.querySelector(".js-after-save");
  if (!panel) {
    panel = document.createElement("div");
    panel.className = "after-save js-after-save no-print";
    body.insertBefore(panel, body.firstChild);
  }
  const isVisit = st.kind === "visit";
  const hasNext = !isVisit && !!s.next_session_date;
  const own = isVisit ? optsFromVisit(s) : [{ device: s.device, area: s.treated_area, detail: ldetail(s) }];
  const day = dayBundle(isVisit ? s.visit_date : s.session_date, visits, laserSessions);
  const opts = day.length ? day : own;
  panel.innerHTML = `
    <div class="d-flex justify-content-between align-items-start gap-2">
      <div class="fw-bold"><i class="bi bi-check-circle-fill ms-1"></i> ${isVisit ? "تم حفظ الإجراء" : "تم حفظ الجلسة"} ✓ — إيه الخطوة الجاية؟</div>
      <button type="button" class="btn-close js-after-close" aria-label="إغلاق"></button>
    </div>
    <div class="after-actions mt-2">
      ${waComposeButtonHtml(patient.phone, (l) => window.ClinicMsg.aftercare({ ...patient, lang: l }, opts), "تعليمات ما بعد " + (isVisit ? "الإجراء" : "الجلسة"), false, patient.lang,
        { kind: "aftercare", ref: `day:${patient.id}:${isVisit ? s.visit_date : s.session_date}`, patient_id: patient.id })}
      ${isVisit ? (s.next_date
        ? `<span class="small ms-1">الميعاد الجاي: <strong>${escapeHtml(s.next_date)}</strong></span>
           ${waComposeButtonHtml(patient.phone, (l) => window.ClinicMsg.followup({ ...patient, lang: l }, s.visit_type, s.next_date, Math.round((new Date(s.next_date + "T00:00:00") - new Date(todayStr() + "T00:00:00")) / 864e5)), "ابعت الميعاد للعيان", false, patient.lang,
             { kind: "appt", ref: `${patient.id}:${s.next_date}`, patient_id: patient.id })}`
        : `<span class="small ms-1">احجز الميعاد الجاي (هيظهر في لوحة المتابعة):</span>
           ${[[2, "أسبوعين"], [3, "٣ أسابيع"], [4, "شهر"], [12, "٣ شهور"]].map(([w, t]) => `<button type="button" class="chip-btn js-book-visit" data-weeks="${w}">بعد ${t}</button>`).join("")}`) : hasNext
        ? `<span class="small ms-1">الجلسة الجاية: <strong>${escapeHtml(s.next_session_date)}</strong></span>
           ${waComposeButtonHtml(patient.phone, (l) => window.ClinicMsg.appointment({ ...patient, lang: l }, s.next_session_date, opts), "ابعت الميعاد للعيان", false, patient.lang,
             { kind: "appt", ref: `${patient.id}:${s.next_session_date}`, patient_id: patient.id })}`
        : `<span class="small ms-1">احجز الجلسة الجاية:</span>
           ${[2, 4, 6, 8].map((w) => `<button type="button" class="chip-btn js-book" data-weeks="${w}">بعد ${w} أسابيع</button>`).join("")}`}
    </div>
    <div class="after-actions mt-2 js-next-patient"></div>`;
  panel.querySelector(".js-after-close").addEventListener("click", () => { pendingAfterSave = null; panel.remove(); });
  panel.querySelectorAll(".js-book-visit").forEach((b) => {
    b.addEventListener("click", async () => {
      const d = new Date();
      d.setDate(d.getDate() + Number(b.dataset.weeks) * 7);
      const nd = fmtDate(d);
      try {
        await apiFetch(`/api/patients/${encodeURIComponent(patient.id)}/followups`, { method: "POST", body: JSON.stringify({ due_date: nd, title: s.visit_type, note: s.area || "" }) });
        s.next_date = nd;
        if (window.showToast) window.showToast("تم حجز الميعاد ✓");
        await loadPatientFile(patient.id);
        loadDashboard();
      } catch (err) { alert(err.message); }
    });
  });
  panel.querySelectorAll(".js-book").forEach((b) => {
    b.addEventListener("click", async () => {
      const d = new Date();
      d.setDate(d.getDate() + Number(b.dataset.weeks) * 7);
      const nd = fmtDate(d);
      try {
        await apiFetch(`/api/laser-sessions/${s.laser_session_id}/next-date`, { method: "PATCH", body: JSON.stringify({ next_session_date: nd }) });
        s.next_session_date = nd;
        if (window.showToast) window.showToast("تم حجز الميعاد ✓");
        renderAfterSave(card, patient, visits, laserSessions);
        loadDashboard();
      } catch (err) {
        alert(err.message);
      }
    });
  });
  // العيان التالي (اللي ميعاده النهاردة ولسه ما خلّصش) + رجوع للقايمة
  const nextBox = panel.querySelector(".js-next-patient");
  nextBox.innerHTML = `<button type="button" class="btn btn-sm btn-outline-brand js-back-today"><i class="bi bi-people ms-1"></i> رجوع لعيانين النهاردة</button>`;
  nextBox.querySelector(".js-back-today").addEventListener("click", () => {
    const tab = document.getElementById("dashboard-tab");
    if (tab) tab.click();
    loadDashboard();
  });
  apiFetch("/api/dashboard/stats").then((data) => {
    const rest = (data.today_laser_sessions || []).filter((x) => x.patient_id !== patient.id);
    if (!rest.length || !document.body.contains(nextBox)) return;
    const n = rest[0];
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-sm btn-brand js-next-btn";
    b.innerHTML = `<i class="bi bi-arrow-left-circle ms-1"></i> العيان التالي: ${escapeHtml(n.patient_name)}${n.arrived ? " ✓ وصل" : ""}`;
    b.addEventListener("click", () => { pendingAfterSave = null; goToPatientFile(n.patient_id, { startLaser: true, device: window.LaserParams.normalize(n.device, n.indication).device, indication: window.LaserParams.normalize(n.device, n.indication).indication, area: n.treated_area }); });
    nextBox.insertBefore(b, nextBox.firstChild);
  }).catch(() => {});
}

// ---------- إعدادات الأجهزة الجاهزة (من آخر استخدام) ----------
let laserPresets = { by_area: {}, by_device: {} };
async function loadLaserPresets() {
  try { laserPresets = await apiFetch("/api/laser-presets"); } catch (_) { /* مش مشكلة */ }
  const f = document.querySelector(".patient-card .js-laser-form");
  if (f && f._lp) f._lp.setPresets(laserPresets.by_indication || {});
}

// ---------- الصور + استيراد جلسات الليزر ----------
// بنصغّر الصورة في المتصفح (حد أقصى 1800px, JPEG) قبل الرفع: أسرع بكتير على الموبايل ومش بيملّا الاستضافة.
function shrinkImage(file, maxSide = 1800, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("معرفتش أجهز الصورة"))), "image/jpeg", quality);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("الصورة دي مش مقروءة، جرّب صورة تانية"));
    };
    img.src = url;
  });
}

function setupPhotos(card, patient, photos) {
  const form = card.querySelector(".js-photo-form");
  const grid = card.querySelector(".js-photo-grid");
  const alertBox = card.querySelector(".js-photo-alert");
  const hint = card.querySelector(".js-photo-hint");
  if (!form) return;

  form.elements.kind.addEventListener("change", () => {
    hint.style.display = form.elements.kind.value === "laser_sheet" ? "block" : "none";
  });

  const kindLabel = { case: "صورة حالة", laser_sheet: "ورقة ليزر" };
  if (!photos.length) {
    grid.innerHTML = `<div class="text-muted small mt-2">مفيش صور مرفوعة لسه.</div>`;
  } else {
    grid.innerHTML = "";
    photos.forEach((ph) => {
      const cell = document.createElement("figure");
      cell.className = "photo-cell";
      cell.innerHTML = `
        <a href="/api/photos/${ph.photo_id}" target="_blank" rel="noopener"><img loading="lazy" src="/api/photos/${ph.photo_id}" alt=""></a>
        <figcaption>
          <span class="badge photo-kind ${ph.kind === "laser_sheet" ? "is-sheet" : ""}">${kindLabel[ph.kind] || "صورة"}</span>
          <div class="small">${escapeHtml(ph.caption || "")}</div>
          <div class="small text-muted">${escapeHtml((ph.created_at || "").slice(0, 10))}</div>
          <button type="button" class="btn btn-sm btn-link text-danger p-0 js-del-photo">حذف</button>
        </figcaption>`;
      cell.querySelector(".js-del-photo").addEventListener("click", async () => {
        if (!confirm("متأكد إنك عايز تمسح الصورة دي؟")) return;
        try {
          await apiFetch(`/api/photos/${ph.photo_id}`, { method: "DELETE" });
          loadPatientFile(patient.id);
        } catch (err) {
          showAlert(alertBox, escapeHtml(err.message));
        }
      });
      grid.appendChild(cell);
    });
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert(alertBox);
    const file = form.elements.file.files[0];
    if (!file) return;
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      const blob = await shrinkImage(file);
      const fd = new FormData();
      fd.append("file", blob, "photo.jpg");
      fd.append("kind", form.elements.kind.value);
      fd.append("caption", form.elements.caption.value);
      const res = await fetch(`/api/patients/${encodeURIComponent(patient.id)}/photos`, { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "حصل خطأ غير متوقع");
      if (window.showToast) window.showToast("تم رفع الصورة ✓");
      loadPatientFile(patient.id);
    } catch (err) {
      showAlert(alertBox, escapeHtml(err.message));
      btn.disabled = false;
    }
  });

  const importInput = card.querySelector(".js-laser-import");
  if (importInput) {
    importInput.addEventListener("change", async () => {
      const f = importInput.files[0];
      if (!f) return;
      try {
        const payload = JSON.parse(await f.text());
        const data = await apiFetch(`/api/patients/${encodeURIComponent(patient.id)}/laser-sessions/import`, {
          method: "POST",
          body: JSON.stringify(payload),
        });
        if (window.showToast) window.showToast(data.message + " ✓");
        loadPatientFile(patient.id);
      } catch (err) {
        alert("مقدرتش أستورد الملف: " + err.message);
        importInput.value = "";
      }
    });
  }
}

async function goToPatientFile(patientId, opts) {
  const fileTab = document.getElementById("patient-file-tab");
  if (fileTab) fileTab.click();
  await loadPatientFile(patientId);
  if (opts && opts.startLaser) startLaserFromDashboard(opts);
}

// "ابدأ الجلسة": نفتح فورم الليزر ونضغط تلقائي على كورس العيان ده (نفس الجهاز والمنطقة)
function startLaserFromDashboard(opts) {
  const card = document.querySelector(".patient-card");
  if (!card) return;
  const toggle = card.querySelector(".js-toggle-laser");
  const box = card.querySelector(".js-laser-box");
  if (toggle && (!box || box.style.display === "none")) toggle.click();
  const chips = Array.from(card.querySelectorAll(".js-laser-repeat .repeat-chip"));
  const want = (opts.device || "").trim().toLowerCase();
  const area = (opts.area || "").trim().toLowerCase();
  const ind = (opts.indication || "").trim().toLowerCase();
  const hit = chips.find((c) => {
    const t = c.textContent.toLowerCase();
    return (!want || t.includes(want)) && (!ind || t.includes(ind)) && (!area || t.includes(area));
  }) || chips.find((c) => {
    const t = c.textContent.toLowerCase();
    return (!want || t.includes(want)) && (!area || t.includes(area));
  }) || chips[0];
  if (hit) hit.click();
}

function overdueText(s) {
  return window.ClinicMsg.overdue({ name: s.patient_name, gender: s.gender, lang: s.lang }, s.treated_area);
}

function courseLine(s) {
  const bits = [window.LaserParams.label(s), s.treated_area, s.energy_fluence, s.session_number ? "جلسة " + s.session_number : ""].filter(Boolean);
  return bits.map(escapeHtml).join(" · ") || "-";
}

// ---------- لوحة المتابعة: "تم الإرسال" + آخر المسجلين + تعليمات لسه ما اتبعتتش ----------
let showSent = false;
function sentCtl(kind, ref, pid, sent) {
  return `<button type="button" class="btn-sent js-mark-sent ${sent ? "is-on" : ""}" data-kind="${escapeHtml(kind)}" data-ref="${escapeHtml(ref)}" data-pid="${escapeHtml(pid)}" data-on="${sent ? "0" : "1"}" title="${sent ? "تراجع" : "علّمها إنها اتبعتت"}"><i class="bi ${sent ? "bi-arrow-counterclockwise" : "bi-check2-circle"}"></i><span class="d-none d-md-inline"> ${sent ? "تراجع" : "تم الإرسال"}</span></button>`;
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest(".js-mark-sent");
  if (!b) return;
  e.stopPropagation();
  try {
    await setSent(b.dataset.kind, b.dataset.ref, b.dataset.pid, b.dataset.on === "1");
    if (window.showToast) window.showToast(b.dataset.on === "1" ? "اتعلّمت إنها اتبعتت ✓" : "اتشالت العلامة");
    loadDashboard();
  } catch (err) { alert(err.message); }
});
const showSentToggle = document.getElementById("showSentToggle");
if (showSentToggle) showSentToggle.addEventListener("change", () => { showSent = showSentToggle.checked; loadDashboard(); });
function visibleSent(list) { return showSent ? list : list.filter((x) => !x.sent); }
const ALL_SENT_MSG = `<div class="text-muted small py-2">كل الرسائل اتبعتت ✓</div>`;

function fmtCreated(s) { return s ? s.replace(" ", " · ") : ""; }
function renderRecent(data) {
  const box = document.getElementById("recentList");
  if (!box) return;
  const rows = data.recent_patients || [];
  if (!rows.length) { box.innerHTML = `<div class="text-muted small py-2">لسه مفيش حد اتسجل.</div>`; return; }
  box.innerHTML = "";
  rows.forEach((p) => {
    const item = document.createElement("div");
    item.className = "reminder-item";
    item.innerHTML = `
      <div>
        <strong>${escapeHtml(p.name)}</strong>
        <span class="badge id-badge ms-2">${escapeHtml(p.id)}</span>
        ${p.source === "intake" ? `<span class="src-badge">من الاستمارة</span>` : ""}
        ${p.phone ? `<div class="small text-muted"><i class="bi bi-telephone"></i> ${escapeHtml(p.phone)}</div>` : ""}
      </div>
      <span class="reminder-badge"><i class="bi bi-clock"></i> ${escapeHtml(fmtCreated(p.created_local) || "-")}</span>`;
    item.addEventListener("click", () => goToPatientFile(p.id));
    box.appendChild(item);
  });
}
function renderPendingAftercare(data) {
  const box = document.getElementById("pendingAfterList");
  if (!box) return;
  const rows = data.pending_aftercare || [];
  if (!rows.length) { box.innerHTML = `<div class="text-muted small py-2">مفيش تعليمات مستنية الإرسال ✓</div>`; return; }
  box.innerHTML = "";
  rows.forEach((r) => {
    const opts = r.items.map((i) => (i.kind === "laser" ? { device: i.device, area: i.area, detail: i.detail } : { visitType: i.visitType, area: i.area, detail: i.detail }));
    const label = r.items.map((i) => (i.kind === "laser" ? ("ليزر " + (i.device || "")).trim() : i.visitType)).join(" + ");
    const mark = { kind: "aftercare", ref: r.ref, patient_id: r.patient_id };
    const item = document.createElement("div");
    item.className = "reminder-item";
    item.innerHTML = `
      <div>
        <strong>${escapeHtml(r.name)}</strong>
        <span class="badge id-badge ms-2">${escapeHtml(r.patient_id)}</span>
        <div class="small text-muted mt-1">${escapeHtml(label)} · ${escapeHtml(r.date)}</div>
      </div>
      <div class="d-flex align-items-center gap-2">
        ${waComposeButtonHtml(r.phone, (l) => window.ClinicMsg.aftercare({ name: r.name, gender: r.gender, lang: l, iso: r.iso }, opts), "تعليمات", true, r.lang, mark)}
        ${sentCtl("aftercare", r.ref, r.patient_id, false)}
      </div>`;
    item.addEventListener("click", (e) => { if (e.target.closest(".wa-btn,.btn-sent")) return; goToPatientFile(r.patient_id); });
    box.appendChild(item);
  });
}

function renderFollowups(data) {
  const box = document.getElementById("followupsList");
  if (!box) return;
  const all = data.followups || [];
  const rows = visibleSent(all);
  if (!all.length) { box.innerHTML = `<div class="text-muted small py-2">مفيش مواعيد محجوزة. احجز من «ملف مريض ← مواعيد ومتابعات» أو من فورم الإجراء.</div>`; return; }
  if (!rows.length) { box.innerHTML = ALL_SENT_MSG; return; }
  box.innerHTML = "";
  rows.forEach((f) => {
    const mark = { kind: "followup", ref: `${f.followup_id}:${f.due_date}`, patient_id: f.patient_id };
    const item = document.createElement("div");
    item.className = "reminder-item" + (f.sent ? " is-sentrow" : "");
    item.innerHTML = `
      <div>
        <strong>${escapeHtml(f.patient_name)}</strong>
        <span class="badge id-badge ms-2">${escapeHtml(f.patient_id)}</span>
        <div class="small mt-1">${escapeHtml(f.title)}${f.note ? `<span class="text-muted"> — ${escapeHtml(f.note)}</span>` : ""}</div>
      </div>
      <div class="d-flex align-items-center gap-2 flex-wrap">
        <span class="reminder-badge ${f.days_until < 0 ? "is-late" : ""}"><i class="bi bi-calendar2-check"></i> ${escapeHtml(f.due_date)} (${relDays(f.days_until)})</span>
        ${waComposeButtonHtml(f.phone, (l) => window.ClinicMsg.followup({ name: f.patient_name, gender: f.gender, lang: l }, f.title, f.due_date, f.days_until), "تذكير", true, f.lang, mark)}
        ${sentCtl("followup", mark.ref, f.patient_id, f.sent)}
        <button type="button" class="btn btn-sm btn-outline-success js-fu-done-dash">تم</button>
      </div>`;
    item.querySelector(".js-fu-done-dash").addEventListener("click", async (e) => {
      e.stopPropagation();
      try { await apiFetch(`/api/followups/${f.followup_id}`, { method: "PATCH", body: JSON.stringify({ status: "done" }) }); loadDashboard(); } catch (err) { alert(err.message); }
    });
    item.addEventListener("click", (e) => { if (e.target.closest(".wa-btn,.btn-sent,.js-fu-done-dash")) return; goToPatientFile(f.patient_id); });
    box.appendChild(item);
  });
}

function renderIso(data) {
  const box = document.getElementById("isoList");
  if (!box) return;
  const rows = data.iso_patients || [];
  if (!rows.length) { box.innerHTML = `<div class="text-muted small py-2">مفيش حد ماشي على إيزوتريتينوين دلوقتي. أي عيان تضيفله «Isotretinoin» في الأدوية هيظهر هنا لوحده.</div>`; return; }
  box.innerHTML = "";
  rows.forEach((r) => {
    const mark = { kind: "isofu", ref: `${r.med_id}:${r.next_followup}`, patient_id: r.patient_id };
    const endLate = typeof r.days_to_end === "number" && r.days_to_end <= 14;
    const item = document.createElement("div");
    item.className = "reminder-item iso-item" + (r.sent ? " is-sentrow" : "");
    item.innerHTML = `
      <div>
        <strong>${escapeHtml(r.patient_name)}</strong>
        <span class="badge id-badge ms-2">${escapeHtml(r.patient_id)}</span>
        <div class="small text-muted mt-1">${escapeHtml(r.med_name)} · الشهر ${r.month_no}${r.course_months ? " من " + escapeHtml(r.course_months) : ""}</div>
        <div class="iso-line small mt-1">
          <span class="iso-chip ${r.days_to_followup < 0 ? "is-late" : ""}">المتابعة: ${escapeHtml(r.next_followup)} (${relDays(r.days_to_followup)})</span>
          ${r.expected_end ? `<span class="iso-chip ${endLate ? "is-late" : ""}">الإيقاف المتوقع: ${escapeHtml(r.expected_end)}${r.days_to_end < 0 ? " (عدّى)" : ""}</span>` : `<span class="iso-chip">مدة الكورس مش محددة</span>`}
        </div>
      </div>
      <div class="d-flex align-items-center gap-2 flex-wrap">
        ${waComposeButtonHtml(r.phone, (l) => window.ClinicMsg.isoFollowup({ name: r.patient_name, gender: r.gender, lang: l }, { name: r.med_name, monthNo: r.month_no, daysToEnd: r.days_to_end }), "متابعة", true, r.lang, mark)}
        ${sentCtl("isofu", mark.ref, r.patient_id, r.sent)}
        <button type="button" class="btn btn-sm btn-outline-success js-iso-done">تمت المتابعة</button>
      </div>`;
    item.querySelector(".js-iso-done").addEventListener("click", async (e) => {
      e.stopPropagation();
      try { await apiFetch(`/api/medications/${r.med_id}`, { method: "PATCH", body: JSON.stringify({ last_followup_date: todayStr() }) }); if (window.showToast) window.showToast("اتسجلت المتابعة ✓"); loadDashboard(); } catch (err) { alert(err.message); }
    });
    item.addEventListener("click", (e) => { if (e.target.closest(".wa-btn,.btn-sent,.js-iso-done")) return; goToPatientFile(r.patient_id); });
    box.appendChild(item);
  });
}

function renderTodayAndOverdue(data) {
  const todayBox = document.getElementById("todayList");
  const todays = data.today_laser_sessions || [];
  if (!todays.length) {
    todayBox.innerHTML = `<div class="text-muted small py-2">مفيش جلسات ليزر ميعادها النهاردة. أي عيان تاني تقدر تدوّر عليه من «ملف عيان».</div>`;
  } else {
    todayBox.innerHTML = "";
    todays.forEach((s) => {
      const item = document.createElement("div");
      item.className = "reminder-item today-item";
      item.innerHTML = `
        <div>
          <strong>${escapeHtml(s.patient_name)}</strong>
          <span class="badge id-badge ms-2">${escapeHtml(s.patient_id)}</span>
          <div class="small text-muted mt-1">آخر جلسة (${escapeHtml(s.session_date || "-")}): ${courseLine(s)}</div>
        </div>
        <div class="d-flex align-items-center gap-2">
          <button type="button" class="btn btn-sm js-arrive ${s.arrived ? "btn-success" : "btn-outline-success"}">${s.arrived ? '<i class="bi bi-check-circle-fill ms-1"></i> حضر' : '<i class="bi bi-door-open ms-1"></i> حضر'}</button>
          <button type="button" class="btn btn-sm js-absent ${s.absent ? "btn-danger" : "btn-outline-danger"}">${s.absent ? '<i class="bi bi-x-circle-fill ms-1"></i> ما حضرش' : '<i class="bi bi-person-x ms-1"></i> ما حضرش'}</button>
          ${s.absent ? waComposeButtonHtml(s.phone, (l) => window.ClinicMsg.noshow({ name: s.patient_name, gender: s.gender, lang: l }, s.treated_area), "نطمّن عليه", true, s.lang, { kind: "noshow", ref: `${s.laser_session_id}:${s.next_session_date}`, patient_id: s.patient_id }) + sentCtl("noshow", `${s.laser_session_id}:${s.next_session_date}`, s.patient_id, s.noshow_sent) : ""}
          <button type="button" class="btn btn-brand btn-sm js-start-session"><i class="bi bi-play-fill ms-1"></i> ابدأ الجلسة</button>
        </div>`;
      if (s.arrived) item.classList.add("is-arrived");
      if (s.absent) item.classList.add("is-absent");
      item.querySelector(".js-arrive").addEventListener("click", async (e) => {
        e.stopPropagation();
        try {
          await apiFetch(`/api/patients/${encodeURIComponent(s.patient_id)}/arrival`, { method: "POST", body: JSON.stringify({ status: "arrived" }) });
          loadDashboard();
        } catch (err) { alert(err.message); }
      });
      item.querySelector(".js-absent").addEventListener("click", async (e) => {
        e.stopPropagation();
        try {
          const r = await apiFetch(`/api/patients/${encodeURIComponent(s.patient_id)}/arrival`, { method: "POST", body: JSON.stringify({ status: "absent" }) });
          await loadDashboard();
          // أول ما يتعلّم «ما حضرش» تتفتح رسالة الاطمئنان على طول
          if (r && r.absent && s.phone) {
            const mark = { kind: "noshow", ref: `${s.laser_session_id}:${s.next_session_date}`, patient_id: s.patient_id };
            const gen = (l) => window.ClinicMsg.noshow({ name: s.patient_name, gender: s.gender, lang: l }, s.treated_area);
            openWaComposer(s.phone, gen(s.lang || "ar"), gen, s.lang || "ar", mark, () => loadDashboard());
          }
        } catch (err) { alert(err.message); }
      });
      const start = () => goToPatientFile(s.patient_id, { startLaser: true, device: window.LaserParams.normalize(s.device, s.indication).device, indication: window.LaserParams.normalize(s.device, s.indication).indication, area: s.treated_area });
      item.querySelector(".js-start-session").addEventListener("click", (e) => { e.stopPropagation(); start(); });
      item.addEventListener("click", () => goToPatientFile(s.patient_id));
      todayBox.appendChild(item);
    });
  }

  const overBox = document.getElementById("overdueList");
  const oversAll = data.overdue_laser_sessions || [];
  const overs = visibleSent(oversAll);
  if (!oversAll.length) {
    overBox.innerHTML = `<div class="text-muted small py-2">مفيش حد متأخر عن ميعاده 👌</div>`;
  } else if (!overs.length) {
    overBox.innerHTML = ALL_SENT_MSG;
  } else {
    overBox.innerHTML = "";
    overs.forEach((s) => {
      const item = document.createElement("div");
      item.className = "reminder-item" + (s.sent ? " is-sentrow" : "");
      item.innerHTML = `
        <div>
          <strong>${escapeHtml(s.patient_name)}</strong>
          <span class="badge id-badge ms-2">${escapeHtml(s.patient_id)}</span>
          <div class="small text-muted mt-1">${courseLine(s)}</div>
        </div>
        <div class="d-flex align-items-center gap-2">
          <span class="reminder-badge is-late"><i class="bi bi-exclamation-circle"></i> متأخر ${escapeHtml(s.days_late)} يوم</span>
          ${waButtonHtml(s.phone, overdueText(s), "")}
          ${sentCtl("overdue", `${s.laser_session_id}:${s.next_session_date}`, s.patient_id, s.sent)}
        </div>`;
      item.addEventListener("click", (e) => { if (e.target.closest(".wa-btn,.btn-sent")) return; goToPatientFile(s.patient_id); });
      overBox.appendChild(item);
    });
  }

  const warn = document.getElementById("backupWarning");
  if (warn) {
    const age = data.backup_age_days;
    if (age === null || age === undefined) {
      warn.innerHTML = `<div class="alert alert-warning py-2"><i class="bi bi-shield-exclamation ms-1"></i> لسه ما عملتش نسخة احتياطية. دوس «نسخة احتياطية» فوق واحفظ الملف في مكان آمن.</div>`;
    } else if (age >= 7) {
      warn.innerHTML = `<div class="alert alert-warning py-2"><i class="bi bi-shield-exclamation ms-1"></i> آخر نسخة احتياطية كانت من ${escapeHtml(age)} يوم. حان وقت نسخة جديدة (زرار «نسخة احتياطية» فوق).</div>`;
    } else {
      warn.innerHTML = "";
    }
  }
}

document.addEventListener("click", (e) => {
  if (e.target.closest(".js-backup-btn")) setTimeout(() => { try { loadDashboard(); } catch (_) {} }, 2500);
});

// أرقام لوحة المتابعة بتعدّ لحد القيمة (حركة بسيطة، وبتتلغي لو الجهاز مظبوط على تقليل الحركة)
function countUp(el, target) {
  const n = Number(target);
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!el || !Number.isFinite(n) || n <= 0 || reduce) { if (el) el.textContent = target; return; }
  const t0 = performance.now(), dur = 650;
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    el.textContent = Math.round(n * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(step); else el.textContent = n;
  };
  requestAnimationFrame(step);
}

async function loadDashboard() {
  const totalEl = document.getElementById("statTotalPatients");
  if (!totalEl) return;
  try {
    const data = await apiFetch("/api/dashboard/stats");

    countUp(totalEl, data.total_patients);
    countUp(document.getElementById("statLaserThisMonth"), data.laser_sessions_this_month);
    countUp(document.getElementById("statBirthdays"), data.birthdays.length);
    countUp(document.getElementById("statUpcomingLaser"), data.upcoming_laser_sessions.length);

    const bList = document.getElementById("birthdaysList");
    const bdays = visibleSent(data.birthdays);
    if (!data.birthdays.length) {
      bList.innerHTML = `<div class="text-muted small py-2">لا يوجد أعياد ميلاد قريبة خلال ٣٠ يوم.</div>`;
    } else if (!bdays.length) {
      bList.innerHTML = ALL_SENT_MSG;
    } else {
      bList.innerHTML = "";
      bdays.forEach((b) => {
        const item = document.createElement("div");
        item.className = "reminder-item" + (b.sent ? " is-sentrow" : "");
        item.innerHTML = `
          <div>
            <strong>${escapeHtml(b.name)}</strong>
            <span class="badge id-badge ms-2">${escapeHtml(b.id)}</span>
            ${b.age_turning !== null && b.age_turning !== undefined ? `<div class="small text-muted mt-1">هيكمل ${escapeHtml(b.age_turning)} سنة</div>` : ""}
            ${b.phone ? `<div class="small text-muted"><i class="bi bi-telephone"></i> ${escapeHtml(b.phone)}</div>` : ""}
          </div>
          <div class="d-flex align-items-center gap-2">
            <span class="reminder-badge">🎂 ${b.days_until === 0 ? "النهاردة!" : "بعد " + escapeHtml(b.days_until) + " يوم"}</span>
            ${waButtonHtml(b.phone, bdayText(b), "")}
            ${sentCtl("birthday", `${b.id}:${new Date().getFullYear()}`, b.id, b.sent)}
          </div>
        `;
        item.addEventListener("click", (e) => { if (e.target.closest(".wa-btn,.btn-sent")) return; goToPatientFile(b.id); });
        bList.appendChild(item);
      });
    }

    const lList = document.getElementById("upcomingLaserList");
    const ups = visibleSent(data.upcoming_laser_sessions);
    if (!data.upcoming_laser_sessions.length) {
      lList.innerHTML = `<div class="text-muted small py-2">لا يوجد جلسات ليزر قادمة خلال ٣٠ يوم.</div>`;
    } else if (!ups.length) {
      lList.innerHTML = ALL_SENT_MSG;
    } else {
      lList.innerHTML = "";
      ups.forEach((s) => {
        const item = document.createElement("div");
        item.className = "reminder-item" + (s.sent ? " is-sentrow" : "");
        item.innerHTML = `
          <div>
            <strong>${escapeHtml(s.patient_name)}</strong>
            <span class="badge id-badge ms-2">${escapeHtml(s.patient_id)}</span>
            <div class="small text-muted mt-1">${escapeHtml(window.LaserParams.label(s) || "-")}${s.treated_area ? " · " + escapeHtml(s.treated_area) : ""}</div>
            ${s.phone ? `<div class="small text-muted"><i class="bi bi-telephone"></i> ${escapeHtml(s.phone)}</div>` : ""}
          </div>
          <div class="d-flex align-items-center gap-2">
            <span class="reminder-badge"><i class="bi bi-calendar2-check"></i> ${escapeHtml(s.next_session_date)} (${s.days_until === 0 ? "النهاردة" : "بعد " + escapeHtml(s.days_until) + " يوم"})</span>
            ${waButtonHtml(s.phone, laserReminderText(s), "")}
            ${sentCtl("reminder", `${s.laser_session_id}:${s.next_session_date}`, s.patient_id, s.sent)}
          </div>
        `;
        item.addEventListener("click", (e) => { if (e.target.closest(".wa-btn,.btn-sent")) return; goToPatientFile(s.patient_id); });
        lList.appendChild(item);
      });
    }

    renderTodayAndOverdue(data);
    renderFollowups(data);
    renderIso(data);
    renderPendingAftercare(data);
    renderRecent(data);
  } catch (err) {
    document.getElementById("birthdaysList").innerHTML = `<div class="alert alert-danger">${escapeHtml(err.message)}</div>`;
  }
}

if (dashboardTab) {
  dashboardTab.addEventListener("shown.bs.tab", loadDashboard);
  loadDashboard(); // اللوحة دي التاب الافتراضي وقت فتح الصفحة
}
if (refreshDashboardBtn) {
  refreshDashboardBtn.addEventListener("click", loadDashboard);
}

loadLaserPresets();

refreshMedNames();


// ---------- رابط إنستجرام (خطوة المتابعة في الاستمارة + صفحة الشكر) ----------
(async function setupLinks() {
  const ig = document.getElementById("linkInstagram"), btn = document.getElementById("saveLinksBtn");
  const cl = document.getElementById("linkClaude");
  if (cl) cl.value = document.body.dataset.claudeUrl || "";
  if (!ig || !btn) return;
  try {
    const cur = await (await fetch("/api/public/links")).json();
    ig.value = cur.instagram || "";
  } catch (_) {}
  btn.addEventListener("click", async () => {
    try {
      const res = await apiFetch("/api/settings/links", { method: "POST", body: JSON.stringify({ instagram: ig.value, claude: cl ? cl.value : undefined }) });
      ig.value = res.instagram || "";
      if (cl) { cl.value = res.claude || ""; document.body.dataset.claudeUrl = res.claude || "https://claude.ai/new"; }
      if (window.showToast) window.showToast("تم حفظ الروابط ✓");
    } catch (err) { alert(err.message); }
  });
})();
