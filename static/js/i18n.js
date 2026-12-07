// عربي / English — واجهة الدكتور وصفحة العيان. القيم المخزّنة في الداتا (value) بتفضل بالعربي؛ بنغيّر الشكل بس.
(function () {
  "use strict";
  var KEY = "uiLang";
  var DICT = {
"اليوم":"Day",
"الشهر":"Month",
"السنة":"Year",
"السنة (مثال 1990)":"Year (e.g. 1990)",
"التاريخ ده مش صح — راجع اليوم والشهر والسنة":"That date isn't valid — check the day, month and year",
"اكتب تاريخ الميلاد (اليوم / الشهر / السنة)":"Enter your date of birth (day / month / year)",
"01 — يناير":"01 — January",
"02 — فبراير":"02 — February",
"03 — مارس":"03 — March",
"04 — أبريل":"04 — April",
"05 — مايو":"05 — May",
"06 — يونيو":"06 — June",
"07 — يوليو":"07 — July",
"08 — أغسطس":"08 — August",
"09 — سبتمبر":"09 — September",
"10 — أكتوبر":"10 — October",
"11 — نوفمبر":"11 — November",
"12 — ديسمبر":"12 — December",
"إظهار الرسائل اللي اتبعتت":"Show sent messages",
"تعليمات لسه ما اتبعتتش":"Instructions not sent yet",
"(آخر ٣ أيام — دوس «تم الإرسال» بعد ما تبعتها وهتختفي)":"(last 3 days — tap “Sent” after you send them and they disappear)",
"آخر المسجلين":"Recently registered",
"(بتاريخ وساعة التسجيل)":"(with registration date and time)",
"روابط بتظهر للعيان بعد ما يسجّل":"Links shown to the patient after registering",
"رابط حساب إنستجرام":"Instagram account link",
"رابط جروب الواتساب":"WhatsApp group link",
"حفظ":"Save",
"سيب أي خانة فاضية لو مش عايز الزرار ده يظهر.":"Leave a field empty if you don't want that button to appear.",
"سجّل في":"Registered at",
"من الاستمارة":"From the form",
"تم الإرسال":"Sent",
"تم الإرسال ✓":"Sent ✓",
"تراجع":"Undo",
"كل الرسائل اتبعتت ✓":"All messages sent ✓",
"مفيش تعليمات مستنية الإرسال ✓":"No instructions waiting to be sent ✓",
"لسه مفيش حد اتسجل.":"Nobody registered yet.",
"اتعلّمت إنها اتبعتت ✓":"Marked as sent ✓",
"اتشالت العلامة":"Mark removed",
"تم حفظ الروابط ✓":"Links saved ✓",
"لسه ما اتبعتتش (تراجع)":"Not sent yet (undo)",
"خليك على تواصل معانا 💬":"Stay in touch with us 💬",
"تابعنا على إنستجرام":"Follow us on Instagram",
"انضم لجروب الواتساب":"Join our WhatsApp group",
"تعليمات ما بعد الإجراء":"After-procedure instructions",
"(اتبعتت ✓)":"(sent ✓)",
"لغة رسائل العيان":"Patient message language",
"لغة رسائل العيان (واتساب)":"Patient message language (WhatsApp)",
"استمارة بيانات المريض | عيادة الجلدية والتجميل والليزر": "Patient Information Form | Dermatology, Aesthetics & Laser Clinic",
"عيادة الجلدية والتجميل والليزر": "Dermatology, Aesthetics & Laser Clinic",
"استمارة بيانات المريض — من فضلك املأها قبل الكشف": "Patient information form — please fill it in before your visit",
"بياناتك دي بتوصل مباشرة لملفك الطبي عند الدكتور، وبتتستخدم بس لمتابعة حالتك. من فضلك اكتب بياناتك صح عشان تساعد الدكتور يقيّم حالتك بدقة.": "Your information goes directly to your medical file with the doctor and is used only to follow your care. Please enter it accurately so the doctor can assess your condition properly.",
"الخطوة 1 — بياناتك الأساسية": "Step 1 — Your basic information",
"الاسم بالكامل": "Full name",
"رقم الموبايل (واتساب)": "Mobile number (WhatsApp)",
"المدينة": "City",
"اختار المدينة...": "Choose city...",
"القاهرة": "Cairo",
"الإسماعيلية": "Ismailia",
"تاريخ الميلاد": "Date of birth",
"السن": "Age",
"النوع": "Gender",
"ذكر": "Male",
"أنثى": "Female",
"الوزن (كجم)": "Weight (kg)",
"الخطوة 2 — التاريخ المرضي (الجلدي والعام)": "Step 2 — Medical history (skin and general)",
"سبب الزيارة": "Reason for visit",
"مثال: حبوب في الوش، بقع داكنة، رغبة في إزالة الشعر بالليزر...": "Example: acne on the face, dark spots, laser hair removal...",
"التدخين": "Smoking",
"لا": "No",
"نعم": "Yes",
"الحمل / الرضاعة": "Pregnancy / breastfeeding",
"لا يوجد": "None",
"حامل": "Pregnant",
"مرضعة": "Breastfeeding",
"لا ينطبق": "Not applicable",
"نوع البشرة (لو عارف)": "Skin type (if you know)",
"مش عارف": "Not sure",
"عادية": "Normal",
"دهنية": "Oily",
"جافة": "Dry",
"مختلطة": "Combination",
"حساسة": "Sensitive",
"هل عندك أي من الأمراض الجلدية دي؟": "Do you have any of these skin conditions?",
"حب شباب": "Acne",
"أكزيما": "Eczema",
"صدفية": "Psoriasis",
"بهاق": "Vitiligo",
"وردية (Rosacea)": "Rosacea",
"كلف (Melasma)": "Melasma",
"حساسية جلد": "Skin allergy",
"حاجة تانية مش موجودة فوق؟": "Anything else not listed above?",
"حساسية من أدوية أو منتجات معينة": "Allergy to certain medicines or products",
"مثال: حساسية من البنسلين، أو من كريم معين...": "Example: allergy to penicillin or a specific cream...",
"أدوية بتاخدها بشكل مستمر دلوقتي": "Medicines you take regularly now",
"هل عندك أي من الأمراض المزمنة دي؟": "Do you have any of these chronic conditions?",
"سكر": "Diabetes",
"ضغط": "High blood pressure",
"الغدة الدرقية": "Thyroid",
"أمراض مناعية": "Autoimmune diseases",
"مشاكل تجلط الدم": "Blood clotting problems",
"في حد في عيلتك عنده نفس المشكلة أو أمراض جلدية وراثية؟": "Does anyone in your family have the same problem or inherited skin diseases?",
"بتعمل ندبة بارزة (كيلويد) لو اتجرحت؟": "Do you form raised scars (keloid) when injured?",
"مش متأكد": "Not sure",
"بتستخدم واقي شمس؟": "Do you use sunscreen?",
"أحيانًا": "Sometimes",
"بانتظام": "Regularly",
"بتتعرض للشمس كتير بسبب شغلك أو حياتك اليومية؟": "Are you exposed to a lot of sun because of your work or daily life?",
"مثال: تعرض يومي طويل بسبب طبيعة الشغل": "Example: long daily exposure because of my job",
"عملت عمليات أو اتعرضت لجروح جلدية قبل كده؟": "Have you had surgeries or skin wounds before?",
"استخدمت دواء Isotretinoin (Accutane) قبل كده؟": "Have you used Isotretinoin (Accutane) before?",
"آخر مرة استخدمته فيها (تقريبًا)": "When did you last use it (approximately)?",
"بتاخد أدوية بتحسسك من الشمس؟": "Do you take medicines that make you sensitive to the sun?",
"روتين العناية ببشرتك دلوقتي (لو عندك)": "Your current skincare routine (if any)",
"مثال: بتستخدم Retinoid بالليل، أو أحماض تقشير...": "Example: I use a retinoid at night, or exfoliating acids...",
"فصيلة الدم (لو عارفها)": "Blood type (if you know it)",
"حساسية من التخدير الموضعي (بنج موضعي)؟": "Allergy to local anesthesia?",
"لو حصلت قبل كده، اكتب التفاصيل": "If it happened before, write the details",
"سبق وطلعتلك حبوب/تقرحات فيروسية حوالين الفم (هربس)؟": "Have you had viral blisters or sores around the mouth (herpes) before?",
"تاريخ شخصي أو عائلي لسرطان الجلد؟": "Personal or family history of skin cancer?",
"لا / نعم — تفاصيل لو حابب": "No / Yes — details if you wish",
"عملت عمليات تجميل أو حقن (بوتوكس/فيلر/ليزر) عند دكتور تاني قبل كده؟": "Have you had cosmetic procedures or injections (Botox/filler/laser) with another doctor before?",
"بتستخدم دلوقتي مستحضرات تفتيح أو تقشير قوية؟": "Are you currently using strong lightening or peeling products?",
"مثال: هيدروكينون، أحماض تقشير قوية": "Example: hydroquinone, strong peeling acids",
"الخطوة 3 — خبرة سابقة بالليزر": "Step 3 — Previous laser experience",
"هل سبق وعملت جلسات ليزر قبل كده؟": "Have you had laser sessions before?",
"لو نعم، في أي منطقة؟": "If yes, which area?",
"مثال: تحت الإبط، الوش...": "Example: underarms, face...",
"حصل معاك أي أعراض أو مشاكل بعد الجلسات؟": "Did you have any symptoms or problems after the sessions?",
"مثال: احمرار طويل، تصبغات...": "Example: long-lasting redness, pigmentation...",
"إرسال البيانات": "Submit",
"بياناتك محفوظة وبتتشاف من الدكتور بس.": "Your information is saved and seen only by the doctor.",
"عيادة الجلدية والتجميل والليزر | الملف الطبي": "Dermatology, Aesthetics & Laser Clinic | Medical File",
"الملف الطبي الموحّد للمريض — تاريخ كامل، ما ينسيش تاني": "Unified patient medical file — a complete history, nothing forgotten",
"نسخ رابط استمارة المريض عشان تبعتهولهم": "Copy the patient form link to send to them",
"رابط للمريض": "Patient link",
"صفحة QR جاهزة للطباعة ورسالة واتساب": "Printable QR page and WhatsApp message",
"QR للعيادة": "Clinic QR",
"تسجيل خروج": "Log out",
"خروج": "Logout",
"لوحة المتابعة": "Dashboard",
"تسجيل مريض جديد": "New patient",
"ملف مريض (بحث ومتابعة)": "Patient file (search & follow-up)",
"كل جلسات الليزر": "All laser sessions",
"نظرة سريعة على العيادة": "Clinic at a glance",
"تحديث": "Refresh",
"تصدير (Excel)": "Export (Excel)",
"نسخة احتياطية": "Backup",
"عيانين النهاردة": "Today's patients",
"(اللي ميعاد جلستهم النهاردة — دوس «ابدأ الجلسة» والفورم يتجهز لوحده)": "(sessions due today — tap \"Start session\" and the form prepares itself)",
"جاري التحميل...": "Loading...",
"إجمالي المرضى": "Total patients",
"جلسات ليزر هذا الشهر": "Laser sessions this month",
"أعياد ميلاد خلال شهر": "Birthdays within a month",
"جلسات ليزر قادمة (٣٠ يوم)": "Upcoming laser sessions (30 days)",
"اتأخروا عن ميعادهم": "Overdue patients",
"(ميعاد جلستهم عدّى ومرجعوش — آخر ٤ شهور)": "(their session date passed and they haven't returned — last 4 months)",
"أعياد ميلاد قريبة (خلال ٣٠ يوم)": "Upcoming birthdays (next 30 days)",
"جلسات ليزر قادمة (خلال ٣٠ يوم)": "Upcoming laser sessions (next 30 days)",
"بيانات المريض الأساسية": "Basic patient information",
"رقم الملف (ID)": "File number (ID)",
"— اختياري": "— optional",
"سيبها فاضية ليتولّد رقم تلقائي": "Leave empty to auto-generate a number",
"لو عندك رقم ملف قديم اكتبه هنا، أو سيبها فاضية وهيتولد أوتوماتيك.": "If you have an old file number, enter it here, or leave it empty and it will be generated automatically.",
"اسم المريض": "Patient name",
"رقم الموبايل": "Mobile number",
"التاريخ المرضي الجلدي والعام": "Skin and general medical history",
"سبب الزيارة الأساسي": "Main reason for visit",
"نوع البشرة": "Skin type",
"غير محدد": "Not specified",
"أمراض جلدية معروفة": "Known skin diseases",
"أمراض جلدية تانية (لو موجودة)": "Other skin diseases (if any)",
"الحساسية من أدوية أو منتجات": "Allergy to medicines or products",
"الأدوية الحالية المستمرة": "Current regular medications",
"أمراض مزمنة": "Chronic diseases",
"أمراض مزمنة تانية (لو موجودة)": "Other chronic diseases (if any)",
"تاريخ العائلة المرضي": "Family medical history",
"هل في حد في العيلة عنده نفس المشكلة أو أمراض جلدية وراثية؟": "Does anyone in the family have the same problem or inherited skin diseases?",
"الميل لتكوين الكيلويد (Keloid)": "Tendency to form keloids",
"استخدام واقي شمس": "Sunscreen use",
"التعرض للشمس (طبيعة العمل/الحياة)": "Sun exposure (work/lifestyle)",
"عمليات أو جروح جلدية سابقة": "Previous surgeries or skin wounds",
"استخدام Isotretinoin (Accutane) من قبل؟": "Previous Isotretinoin (Accutane) use?",
"تاريخ آخر استخدام": "Date of last use",
"أدوية بتحسس من الشمس": "Photosensitizing medications",
"روتين العناية بالبشرة الحالي": "Current skincare routine",
"مثال: بيستخدم Retinoid بالليل، أو أحماض تقشير...": "Example: uses a retinoid at night, or peeling acids...",
"فصيلة الدم": "Blood type",
"غير معروفة": "Unknown",
"حساسية من التخدير الموضعي (Local Anesthesia)": "Local anesthesia allergy",
"مهم قبل أي إجراء بيستخدم بنج موضعي": "Important before any procedure using local anesthesia",
"تاريخ إصابة بهربس / حبوب فيروسية حوالين الفم": "History of herpes / viral blisters around the mouth",
"تاريخ شخصي أو عائلي لسرطان الجلد": "Personal or family history of skin cancer",
"لا / نعم — تفاصيل لو موجودة": "No / Yes — details if any",
"عمليات تجميل أو حقن سابقة في مكان تاني": "Previous cosmetic procedures or injections elsewhere",
"بوتوكس / فيلر / ليزر عند دكتور تاني قبل كده؟": "Botox / filler / laser with another doctor before?",
"استخدام حالي لمستحضرات تفتيح أو تقشير قوية": "Current use of strong lightening or peeling products",
"خبرة سابقة بالليزر": "Previous laser experience",
"هل سبق وعمل جلسات ليزر قبل كده؟": "Has the patient had laser sessions before?",
"حصل أي أعراض أو مشاكل بعد الجلسات؟": "Any symptoms or problems after the sessions?",
"مسح الفورم": "Clear form",
"حفظ ملف المريض": "Save patient file",
"ابحث عن مريض": "Find a patient",
"رقم الملف (ID) أو اسم المريض": "File number (ID) or patient name",
"الاسم أو رقم الملف أو رقم الموبايل": "Name, file number or mobile number",
"بحث": "Search",
"كل جلسات الليزر (كل المرضى)": "All laser sessions (all patients)",
"تصدير Excel (CSV)": "Export Excel (CSV)",
"جاري تحميل الجلسات...": "Loading sessions...",
"أداة مساعدة للطبيب — أي رأي أو تحليل من الذكاء الاصطناعي استشاري فقط ولا يغني عن التقييم الإكلينيكي المباشر.": "A support tool for the doctor — any AI opinion or analysis is advisory only and does not replace direct clinical assessment.",
"إضافة زيارة/إجراء": "Add visit/procedure",
"إضافة جلسة ليزر": "Add laser session",
"بينسخ ملخص الملف (من غير الاسم) وبيفتح Claude، تلصقه وتسأل": "Copies the file summary (without the name) and opens Claude — paste it and ask",
"استشر Claude (نسخ)": "Consult Claude (copy)",
"استشر الـ AI": "Consult the AI",
"حذف العيان": "Delete patient",
"طباعة / PDF": "Print / PDF",
"بيانات العيان والتاريخ المرضي": "Patient data and medical history",
"الوزن": "Weight",
"الموبايل": "Mobile",
"عرض كل التاريخ المرضي": "Show full medical history",
"الأدوية والكريمات": "Medications & creams",
"إضافة دواء": "Add medication",
"اسم الدواء / الكريم": "Medication / cream name",
"ابدأ اكتب واختار من الاقتراحات": "Start typing and pick from suggestions",
"موضعي": "Topical",
"كريم / موضعي": "Cream / topical",
"بالفم": "Oral",
"حقن": "Injection",
"أخرى": "Other",
"الجرعة / طريقة الاستخدام": "Dose / how to use",
"مثال: مرة يوميًا بالليل": "Example: once daily at night",
"مرة يوميًا بالليل": "Once daily at night",
"مرتين يوميًا": "Twice daily",
"مرة يوميًا بعد الأكل": "Once daily after food",
"3 مرات يوميًا": "3 times daily",
"عند اللزوم": "As needed",
"بدأ من": "Started on",
"ملاحظات (اختياري)": "Notes (optional)",
"حفظ الدواء": "Save medication",
"تسجيل زيارة / إجراء جديد": "Record a new visit / procedure",
"تقدر تملا الخانات بصوتك: دوس زرار المايك جنب الخانة، أو استخدم زرار المايك اللي في كيبورد الـ iPad.": "You can fill the fields by voice: tap the mic button beside the field, or use the mic on the iPad keyboard.",
"نوع الإجراء": "Procedure type",
"(تقدر تختار أكتر من إجراء في نفس الزيارة)": "(you can choose more than one procedure in the same visit)",
"كشف": "Consultation",
"ليزر": "Laser",
"بوتوكس": "Botox",
"فيلر": "Filler",
"تقشير كيميائي": "Chemical peel",
"ميزوثيرابي / Skin Booster": "Mesotherapy / Skin Booster",
"خيوط PDO": "PDO threads",
"حقن داخل الآفة": "Intralesional injection",
"كي / تجميد": "Cautery / cryotherapy",
"التاريخ": "Date",
"المنطقة": "Area",
"مثال: الوش، الإبط...": "Example: face, underarms...",
"عدد الجلسات": "Number of sessions",
"مثال: جلسة 3 من 6": "Example: session 3 of 6",
"التركيز / الجرعة": "Concentration / dose",
"مثال: 20 يونيت بوتوكس": "Example: 20 units Botox",
"مضاعفات (لو حصلت)": "Complications (if any)",
"مثال: احمرار بسيط زال خلال يومين": "Example: mild redness that cleared in two days",
"ملاحظات": "Notes",
"حفظ الزيارة": "Save visit",
"تسجيل جلسة ليزر جديدة": "Record a new laser session",
"تاريخ الجلسة": "Session date",
"رقم الجلسة في الكورس": "Session number in the course",
"مثال: 3 من 6": "Example: 3 of 6",
"درجة الألم أثناء الجلسة": "Pain level during the session",
"اختر...": "Choose...",
"نوع البشرة حسب مقياس Fitzpatrick": "Skin type (Fitzpatrick scale)",
"نوع جهاز الليزر": "Laser device",
"المنطقة المعالجة": "Treated area",
"مثال: الوش، تحت الإبط...": "Example: face, underarms...",
"الطاقة / الفلوانس": "Energy / fluence",
"مثال: 12 J/cm²": "Example: 12 J/cm²",
"تفاصيل فنية إضافية (اختياري)": "Additional technical details (optional)",
"مدة النبضة": "Pulse duration",
"حجم البقعة Spot size": "Spot size",
"نظام التبريد": "Cooling system",
"رد فعل الجلد وقت الجلسة": "Skin reaction during the session",
"مثال: احمرار خفيف متوقع": "Example: mild expected redness",
"احمرار خفيف": "Mild redness",
"احمرار وتورم خفيف": "Redness and mild swelling",
"الأعراض الجانبية بعد الجلسة": "Side effects after the session",
"مثال: ورم بسيط زال خلال يوم": "Example: slight swelling that cleared within a day",
"الجلسة القادمة المتوقعة": "Expected next session",
"+ أسبوعين": "+ 2 weeks",
"+ ٤ أسابيع": "+ 4 weeks",
"+ ٦ أسابيع": "+ 6 weeks",
"+ ٨ أسابيع": "+ 8 weeks",
"ملاحظات حرة": "Free notes",
"حفظ جلسة الليزر": "Save laser session",
"استشارة الذكاء الاصطناعي": "AI consultation",
"اسأل سؤال محدد (اختياري) — مثلاً: هل آمن أعمل ليزر دلوقتي؟": "Ask a specific question (optional) — e.g. is it safe to do laser now?",
"إرسال": "Send",
"جلسات الليزر": "Laser sessions",
"استيراد جلسات من ملف": "Import sessions from a file",
"الإجراءات والزيارات": "Procedures & visits",
"الصور والمستندات": "Photos & documents",
"نوع الصورة": "Photo type",
"صورة حالة (قبل / بعد)": "Case photo (before / after)",
"ورقة جلسات ليزر": "Laser sessions sheet",
"تعليق (اختياري)": "Caption (optional)",
"مثال: قبل الجلسة الأولى": "Example: before the first session",
"الصورة": "Photo",
"رفع": "Upload",
"ورقة جلسات ليزر: ابعت نفس الصورة لـ Claude في الشات، وهيطلعلك ملف جلسات تستورده بزرار «استيراد جلسات» تحت.": "Laser sessions sheet: send the same photo to Claude in the chat and it will produce a sessions file that you import with the \"Import sessions\" button below.",
"تسجيل الدخول | عيادة الجلدية والتجميل والليزر": "Login | Dermatology, Aesthetics & Laser Clinic",
"الرجاء إدخال كلمة المرور لفتح الملفات الطبية": "Please enter the password to open the medical files",
"كلمة المرور": "Password",
"دخول": "Log in",
"QR العيادة | رابط استمارة المريض": "Clinic QR | Patient form link",
"QR العيادة": "Clinic QR",
"الكود اللي العيان يمسحه ويملا بياناته بنفسه قبل الكشف": "The code patients scan to fill in their details before the visit",
"رجوع للوحة": "Back to dashboard",
"إنت فاتح الصفحة دي من عنوان محلي (localhost)، فالكود مش هيفتح عند العيان. افتح الصفحة من رابط الموقع الحقيقي بتاعك على PythonAnywhere وبعدين اطبعها.": "You opened this page from a local address (localhost), so the code won't open for patients. Open the page from your real website link on PythonAnywhere and then print it.",
"املا بياناتك الطبية قبل ما تدخل الكشف": "Fill in your medical information before your visit",
"QR code لاستمارة بيانات المريض": "QR code for the patient information form",
"١) افتح كاميرا موبايلك": "1) Open your phone camera",
"٢) وجّهها على الكود": "2) Point it at the code",
"٣) املا الاستمارة (دقيقتين بس)": "3) Fill in the form (just two minutes)",
"للاستقبال": "For reception",
"اطبع الورقة وعلّقها على باب الاستقبال أو على المكتب، عشان أي عيان لسه ما ملاش بياناته يمسح الكود وهو مستني.": "Print the sheet and hang it at the reception door or desk so any patient who hasn't filled in their details can scan the code while waiting.",
"طباعة الورقة": "Print sheet",
"تحميل صورة QR": "Download QR image",
"نسخ الرابط": "Copy link",
"رسالة واتساب جاهزة (مع تأكيد الميعاد)": "Ready WhatsApp message (with appointment confirmation)",
"ابعتها للعيان مع رسالة تأكيد الميعاد، فيملا بياناته في البيت قبل ما يجي. تقدر تعدّل النص زي ما تحب.": "Send it to the patient with the appointment confirmation so they fill in their details at home before coming. You can edit the text as you like.",
"نسخ الرسالة": "Copy message",
"فتح واتساب": "Open WhatsApp",
"العيان اللي بيملا الاستمارة بيظهر في قايمة المرضى عندك أوتوماتيك، ومحتاج بس تفتح ملفه وتكمل جلسته.": "A patient who fills in the form appears in your patient list automatically — you just open their file and continue their session.",
"اتنسخ!": "Copied!",
"اتنسخ ✓": "Copied ✓",
"حصل خطأ غير متوقع": "An unexpected error occurred",
"جاري البحث...": "Searching...",
"مفيش نتائج مطابقة.": "No matching results.",
"جاري تحميل الملف...": "Loading file...",
"كجم": "kg",
"واتساب": "WhatsApp",
"إخفاء التاريخ المرضي": "Hide full medical history",
"اختار نوع الإجراء (واحد على الأقل)": "Choose a procedure type (at least one)",
"تم حفظ الزيارة ✓": "Visit saved ✓",
"تم حفظ جلسة الليزر ✓": "Laser session saved ✓",
"لا يوجد أي جلسات ليزر مسجلة بعد لهذا المريض.": "No laser sessions recorded yet for this patient.",
"لا يوجد أي زيارات أو إجراءات مسجلة بعد لهذا المريض.": "No visits or procedures recorded yet for this patient.",
"اتنسخ ✓ — الصقه في Claude واسأل": "Copied ✓ — paste it into Claude and ask",
"معرفتش أنسخ تلقائي": "Could not copy automatically",
"جاري مراجعة ملف المريض بالكامل عن طريق الذكاء الاصطناعي...": "Reviewing the full patient file with AI...",
"لا يوجد أي جلسات ليزر مسجلة بعد.": "No laser sessions recorded yet.",
"المريض": "Patient",
"رقم الملف": "File no.",
"الجهاز": "Device",
"الجلسة": "Session",
"رد الفعل": "Reaction",
"الجلسة القادمة": "Next session",
"مفيش رقم": "No number",
"معاينة الرسالة (تقدر تعدّل فيها)": "Message preview (you can edit it)",
"افتح واتساب": "Open WhatsApp",
"نسخ النص": "Copy text",
"إغلاق": "Close",
"لو واتساب ما فتحش بالرسالة كاملة، دوس «نسخ النص» والصقه في المحادثة.": "If WhatsApp doesn't open with the full message, tap “Copy text” and paste it into the chat.",
"مرطب (Cetaphil / Eucerin)": "Moisturiser (Cetaphil / Eucerin)",
"واقي شمس SPF 50": "SPF 50 sunscreen",
"لسه ما اتسجلش أي دواء أو كريم للعيان ده. دوس «إضافة دواء» بعد الكشف.": "No medication or cream recorded for this patient yet. Tap “Add medication” after the consultation.",
"شغّال دلوقتي": "Active now",
"موقوف / قديم": "Stopped / old",
"تم حفظ الدواء ✓": "Medication saved ✓",
"حدّد...": "Select...",
"تم حفظ المدينة ✓": "City saved ✓",
"تم حفظ لغة الرسائل ✓": "Message language saved ✓",
"للتأكيد اكتب كلمة: حذف": "To confirm, type the word: حذف",
"حذف": "Delete",
"تم حذف ملف العيان.": "Patient file deleted.",
"تم حذف العيان ✓": "Patient deleted ✓",
"تم الحذف ✓": "Deleted ✓",
"تعليمات": "Instructions",
"ابعت الميعاد للعيان": "Send appointment to patient",
"تم حجز الميعاد ✓": "Appointment booked ✓",
"رجوع لعيانين النهاردة": "Back to today's patients",
"العيان التالي:": "Next patient:",
"معرفتش أجهز الصورة": "Could not prepare the image",
"الصورة دي مش مقروءة، جرّب صورة تانية": "This image is unreadable, try another one",
"صورة حالة": "Case photo",
"ورقة ليزر": "Laser sheet",
"مفيش صور مرفوعة لسه.": "No photos uploaded yet.",
"تم رفع الصورة ✓": "Photo uploaded ✓",
"مفيش جلسات ليزر ميعادها النهاردة. أي عيان تاني تقدر تدوّر عليه من «ملف عيان».": "No laser sessions are due today. You can look up any other patient from “Patient file”.",
"ابدأ الجلسة": "Start session",
"مفيش حد متأخر عن ميعاده 👌": "Nobody is overdue 👌",
"حضر": "Arrived",
"ما حضرش": "No-show",
"استشارة Claude": "Claude consultation",
"سؤال سريع": "Quick question",
"عن عيان": "About a patient",
"مختصر": "Short",
"مفصّل": "Detailed",
"انسخ وافتح Claude": "Copy & open Claude",
"افتح المحادثة بس": "Just open the chat",
"نسخ الصور": "Copy photos",
"خطوة أخيرة قبل الإرسال": "One last step before sending",
"تابع حساب الدكتور على إنستجرام عشان توصلك عروضنا ونصايح العناية بالبشرة، وبعدها زرار الإرسال هيشتغل.": "Follow the doctor's Instagram account to get our offers and skin-care tips — then the Send button will unlock.",
"دوس على الزرار، وبعد ما تتابعنا ارجع هنا وكمّل.": "Tap the button, follow us, then come back here and continue.",
"تمام، تقدر تبعت البيانات دلوقتي.": "Done — you can send your details now.",
"من فضلك دوس على «تابعنا على إنستجرام» الأول وبعدها ابعت البيانات.": "Please tap “Follow us on Instagram” first, then send your details.",
"Q-Switched Nd:YAG - ثآليل (سنط)": "Q-Switched Nd:YAG - Warts",
"نطمّن عليه": "Check on patient",
"تعليمات الدواء": "Medication instructions",
"تعليمات الدواء 1/2": "Medication instructions 1/2",
"تعليمات الدواء 2/2": "Medication instructions 2/2",
"Q-Switched Nd:YAG - وشم (Tattoo)": "Q-Switched Nd:YAG - Tattoo",
"Q-Switched Nd:YAG - تونينج (كلف)": "Q-Switched Nd:YAG - Toning (melasma)",
"وصل ✓": "Arrived ✓",
"لسه ما عملتش نسخة احتياطية. دوس «نسخة احتياطية» فوق واحفظ الملف في مكان آمن.": "You haven't made a backup yet. Tap “Backup” above and keep the file somewhere safe.",
"لا يوجد أعياد ميلاد قريبة خلال ٣٠ يوم.": "No upcoming birthdays in the next 30 days.",
"لا يوجد جلسات ليزر قادمة خلال ٣٠ يوم.": "No upcoming laser sessions in the next 30 days.",
"جهاز غير محدد": "Device not specified",
"كرر من جلسة سابقة (بضغطة واحدة):": "Repeat from a previous session (one tap):",
"كرر من زيارة سابقة (بضغطة واحدة):": "Repeat from a previous visit (one tap):",
"انسخ الرابط ده وابعته للمريض:": "Copy this link and send it to the patient:",
"الحساسية من أدوية/منتجات": "Allergy to medicines/products",
"الأدوية الحالية": "Current medications",
"الحمل/الرضاعة": "Pregnancy/breastfeeding",
"الميل لتكوين الكيلويد": "Keloid tendency",
"التعرض للشمس": "Sun exposure",
"عمليات/جروح جلدية سابقة": "Previous surgeries/skin wounds",
"استخدام Isotretinoin": "Isotretinoin use",
"تاريخ آخر استخدام Isotretinoin": "Last Isotretinoin use",
"حساسية من التخدير الموضعي": "Local anesthesia allergy",
"تاريخ إصابة بهربس": "History of herpes",
"تاريخ شخصي/عائلي لسرطان الجلد": "Personal/family history of skin cancer",
"عمليات تجميل سابقة في مكان تاني": "Previous cosmetic procedures elsewhere",
"استخدام حالي لمستحضرات تفتيح/تقشير قوية": "Current strong lightening/peeling products",
"هل عمل ليزر قبل كده": "Previous laser",
"منطقة الليزر السابق": "Previous laser area",
"أعراض جانبية من ليزر سابق": "Side effects from previous laser",
"⚠️ عنده ميل لتكوين الكيلويد": "⚠️ Tends to form keloids",
"⚠️ تاريخ إصابة بهربس — احتياط قبل ليزر/تقشير": "⚠️ History of herpes — take precautions before laser/peel",
"⚠️ حساسية من التخدير الموضعي": "⚠️ Local anesthesia allergy",
"إيقاف": "Stop",
"إعادة تشغيل": "Restart",
"بوتوكس + فيلر": "Botox + Filler",
"Microneedling / PRP": "Microneedling / PRP"
};
  var RULES = [["^(ذكر|أنثى)?\\s*·?\\s*(\\d+)\\s*سنة$", "__AGE__"], ["^(\\d+)\\s*سنة$", "$1 yrs"], ["^(\\d+)\\s*كجم$", "$1 kg"], ["^متأخر\\s*(\\d+)\\s*يوم$", "$1 days late"], ["^بعد\\s*(\\d+)\\s*أسابيع$", "In $1 weeks"], ["^جلسة\\s*(\\d+)\\s*من\\s*(\\d+)$", "Session $1 of $2"], ["^جلسة\\s*(\\d+)$", "Session $1"], ["^تاريخ الطباعة:\\s*(.*)$", "Print date: $1"], ["^الجلسة الجاية:\\s*(.*)$", "Next session: $1"], ["^من\\s+(.+)$", "From $1"], ["^اتوقف\\s*(.*)$", "Stopped $1"], ["^العيان التالي:\\s*(.*)$", "Next patient: $1"], ["^تعليمات ما بعد الإجراء$", "After-procedure instructions"], ["^تعليمات ما بعد الجلسة$", "After-session instructions"], ["^تم حفظ الإجراء ✓.*$", "Procedure saved ✓ — what's next?"], ["^تم حفظ الجلسة ✓.*$", "Session saved ✓ — what's next?"], ["^العيان بياخد Isotretinoin(.*)$", "Patient is taking Isotretinoin$1"], ["^اتأخر عن الميعاد\\s*(\\d+)?.*$", "Overdue $1"], ["^آخر نسخة احتياطية كانت من\\s*(\\d+)\\s*يوم.*$", "Last backup was $1 days ago. Time for a new one (tap “Backup” above)."], ["^آخر جلسة \\((.*?)\\):\\s*(.*)$", "Last session ($1): $2"], ["^بدأ من\\s*(.*)$", "Started $1"], ["^الجلسة القادمة:\\s*(.*)$", "Next session: $1"]];
  var TOKENS = {"سنة": "yrs", "ذكر": "Male", "أنثى": "Female", "كجم": "kg", "جلسات": "sessions", "أسابيع": "weeks", "يوم": "days", "متأخر": "late", "جلسة": "session"};
  var AGE_PREFIX = { "ذكر": "Male · ", "أنثى": "Female · " };

  function getLang() { try { return localStorage.getItem(KEY) === "en" ? "en" : "ar"; } catch (e) { return "ar"; } }
  var lang = getLang();
  var AR_RE = /[\u0600-\u06FF]/;
  var EN_TO_AR = null;

  // ---- اتجاه الصفحة وملف Bootstrap (يتنفّذ بدري قبل الرسم عشان ما يبقاش في وميض)
  function applyDir() {
    var rtl = lang === "ar";
    var de = document.documentElement;
    de.lang = rtl ? "ar" : "en";
    de.dir = rtl ? "rtl" : "ltr";
    de.classList.toggle("lang-en", !rtl);
    var link = document.querySelector('link[href*="bootstrap@5.3.3/dist/css/bootstrap"]');
    if (link) {
      var want = rtl ? "bootstrap.rtl.min.css" : "bootstrap.min.css";
      if (link.href.indexOf(want) === -1) link.href = link.href.replace(/bootstrap(\.rtl)?\.min\.css/, want);
    }
  }
  applyDir();

  function trText(raw) {
    var t = raw.replace(/\s+/g, " ").trim();
    if (!t || !AR_RE.test(t)) return null;
    if (DICT[t] !== undefined) return DICT[t];
    // "بوتوكس + فيلر" وما شابه
    if (t.indexOf(" + ") > -1) {
      var parts = t.split(" + "), out = [], ok = true;
      for (var i = 0; i < parts.length; i++) { var p = DICT[parts[i].trim()]; if (p === undefined) { ok = false; break; } out.push(p); }
      if (ok) return out.join(" + ");
    }
    // "الشفايف · الوش"
    if (t.indexOf(" · ") > -1) {
      var ps = t.split(" · "), o2 = [], any = false;
      ps.forEach(function (x) { var d = DICT[x.trim()]; if (d !== undefined) { o2.push(d); any = true; } else o2.push(x); });
      if (any) return o2.join(" · ");
    }
    for (var r = 0; r < RULES.length; r++) {
      var m = new RegExp(RULES[r][0]).exec(t);
      if (m) {
        if (RULES[r][1] === "__AGE__") return (m[1] ? AGE_PREFIX[m[1]] : "") + m[2] + " yrs";
        return t.replace(new RegExp(RULES[r][0]), RULES[r][1]).replace(/\s+/g, " ").trim();
      }
    }
    // كلمات قليلة آمنة داخل نصوص قصيرة فيها أرقام (مثلاً "آخر جلسة ... 5 جلسة")
    if (t.length < 90 && /\d/.test(t)) {
      var changed = false;
      var res = t.replace(/(^|[\s(·:،])([\u0600-\u06FF]+)(?=$|[\s)·:،])/g, function (all, pre, w) {
        if (TOKENS[w] !== undefined) { changed = true; return pre + TOKENS[w]; }
        return all;
      });
      if (changed) return res;
    }
    return null;
  }

  var orig = new WeakMap();      // node -> الأصل بالعربي
  var attrs = ["placeholder", "title", "aria-label", "alt", "label"];
  var skipSel = "[translate=no],script,style,textarea,.js-name,.js-wa-text,.js-ai-output";

  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) return textNode(root);
    if (root.nodeType !== 1) return;
    if (root.closest && root.closest("[translate=no]")) return;
    var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    var n, list = [];
    while ((n = tw.nextNode())) list.push(n);
    list.forEach(textNode);
    var els = root.querySelectorAll ? root.querySelectorAll("[placeholder],[title],[aria-label],[alt],option[label]") : [];
    attrNode(root);
    els.forEach(attrNode);
  }
  function textNode(n) {
    var p = n.parentNode;
    if (!p || (p.closest && p.closest(skipSel))) return;
    var raw = n.nodeValue;
    if (lang === "en") {
      var t = trText(raw);
      if (t !== null && t !== undefined) {
        if (!orig.has(n)) orig.set(n, raw);
        var lead = /^\s/.test(raw) ? " " : "", trail = /\s$/.test(raw) ? " " : "";
        busy = true; n.nodeValue = lead + t + trail; busy = false;
      }
    } else if (orig.has(n)) {
      busy = true; n.nodeValue = orig.get(n); busy = false; orig.delete(n);
    }
  }
  var origAttr = new WeakMap();
  function attrNode(el) {
    if (!el.getAttribute) return;
    attrs.forEach(function (a) {
      if (!el.hasAttribute(a)) return;
      var v = el.getAttribute(a);
      var store = origAttr.get(el) || {};
      if (lang === "en") {
        var base = store[a] !== undefined ? store[a] : v;
        var t = trText(base);
        if (t !== null && t !== undefined) { store[a] = base; origAttr.set(el, store); busy = true; el.setAttribute(a, t); busy = false; }
      } else if (store[a] !== undefined) { busy = true; el.setAttribute(a, store[a]); busy = false; delete store[a]; }
    });
  }

  var busy = false, mo = null;
  function startObserver() {
    if (mo || !window.MutationObserver) return;
    mo = new MutationObserver(function (muts) {
      if (busy || lang !== "en") return;
      muts.forEach(function (m) {
        if (m.type === "childList") m.addedNodes.forEach(function (x) { walk(x); });
        else if (m.type === "characterData") textNode(m.target);
      });
    });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  function tr(text) { return lang === "en" ? (trText(String(text)) || text) : text; }

  function setLang(l) {
    lang = l === "en" ? "en" : "ar";
    try { localStorage.setItem(KEY, lang); } catch (e) {}
    applyDir();
    document.title = lang === "en" ? (trText(document.title) || document.title) : (origTitle || document.title);
    document.querySelectorAll('input[type=hidden][name=lang]').forEach(function (i) { i.value = lang; });
    walk(document.body);
    updateBtn();
    document.dispatchEvent(new CustomEvent("langchange", { detail: lang }));
  }

  var origTitle = null, btn = null;
  function updateBtn() {
    if (!btn) return;
    btn.innerHTML = '<i class="bi bi-translate"></i> <span translate="no">' + (lang === "en" ? "العربية" : "English") + "</span>";
    btn.setAttribute("aria-label", lang === "en" ? "Switch to Arabic" : "Switch to English");
  }
  function makeBtn() {
    btn = document.createElement("button");
    btn.type = "button";
    btn.className = "lang-toggle";
    btn.addEventListener("click", function () { setLang(lang === "en" ? "ar" : "en"); });
    var slot = document.querySelector(".header-actions");
    if (slot) { btn.className = "btn btn-sm btn-outline-light lang-toggle"; slot.insertBefore(btn, slot.firstChild); }
    else { btn.className += " is-floating"; document.body.appendChild(btn); document.body.classList.add("has-float-lang"); }
    updateBtn();
  }

  document.addEventListener("DOMContentLoaded", function () {
    origTitle = document.title;
    makeBtn();
    startObserver();
    document.querySelectorAll('input[type=hidden][name=lang]').forEach(function (i) { i.value = lang; });
    if (lang === "en") { document.title = trText(document.title) || document.title; walk(document.body); }
  });

  window.I18N = { tr: tr, setLang: setLang, getLang: function () { return lang; } };
})();
