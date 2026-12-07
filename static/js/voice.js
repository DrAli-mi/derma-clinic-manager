// =====================================================================
// الإملاء الصوتي (Web Speech API) + رسالة تأكيد صغيرة (toast) مشتركة
//
// أي خانة عليها data-voice بيتضاف جنبها زرار مايك. بتشتغل على المتصفحات اللي
// بتدعم SpeechRecognition (Safari على iPad/iPhone و Chrome). لو المتصفح مش
// بيدعمها مبنضيفش حاجة والخانات بتفضل عادية — وتقدر دايمًا تستخدم زرار المايك
// اللي في كيبورد الـ iPad نفسه.
// =====================================================================
(function () {
  "use strict";

  // ---------- Toast ----------
  let toastTimer = null;
  window.showToast = function (message, type) {
    let el = document.getElementById("appToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "appToast";
      el.className = "app-toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.className = "app-toast show" + (type === "error" ? " is-error" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.className = "app-toast";
    }, type === "error" ? 6500 : 2600);
  };

  // ---------- Speech recognition ----------
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const IS_IOS =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const LANGS = { ar: "ar-EG", en: "en-US" };

  let langKey = "ar";
  try {
    const saved = localStorage.getItem("voiceLang");
    if (saved === "ar" || saved === "en") langKey = saved;
  } catch (e) {
    /* التخزين مش متاح — مفيش مشكلة */
  }

  let current = null; // { rec, btn, field, retryLang }

  function joinText(a, b) {
    if (!a) return (b || "").trim();
    if (!b) return a;
    return a.replace(/\s+$/, "") + " " + b.replace(/^\s+/, "");
  }

  function setListening(btn, on) {
    btn.classList.toggle("is-listening", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.innerHTML = on ? '<i class="bi bi-stop-fill"></i>' : '<i class="bi bi-mic-fill"></i>';
  }

  function stop() {
    if (current) {
      try {
        current.rec.stop();
      } catch (e) {
        /* already stopped */
      }
    }
  }

  function start(field, btn, langOverride) {
    stop();
    const rec = new SR();
    rec.lang = langOverride || LANGS[langKey];
    rec.interimResults = true;
    rec.continuous = !IS_IOS; // على iOS الأفضل جملة جملة، دوس المايك تاني لو عايز تكمّل
    rec.maxAlternatives = 1;

    const base = field.value;
    const sep = base && !/\s$/.test(base) ? " " : "";
    let finalText = "";
    const state = { rec: rec, btn: btn, field: field, retryLang: null };

    rec.onstart = function () {
      current = state;
      setListening(btn, true);
    };

    rec.onresult = function (e) {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText = joinText(finalText, r[0].transcript);
        else interim = joinText(interim, r[0].transcript);
      }
      field.value = base + sep + joinText(finalText, interim);
      field.dispatchEvent(new Event("input", { bubbles: true }));
    };

    rec.onerror = function (e) {
      switch (e.error) {
        case "language-not-supported":
          // بعض الأجهزة مفيهاش لهجة مصر — نجرب العربي العام مرة واحدة
          if (!langOverride && langKey === "ar") state.retryLang = "ar-SA";
          else window.showToast("اللغة دي مش متاحة للإملاء على الجهاز ده.", "error");
          break;
        case "not-allowed":
        case "service-not-allowed":
          window.showToast(
            "المتصفح مش مدّي الإذن للمايك. اسمح بالمايك للموقع، وتأكد إن Dictation (الإملاء) شغال من إعدادات الجهاز > عام > لوحة المفاتيح.",
            "error"
          );
          break;
        case "audio-capture":
          window.showToast("مفيش مايك متاح على الجهاز.", "error");
          break;
        case "network":
          window.showToast("الإملاء الصوتي محتاج اتصال بالإنترنت.", "error");
          break;
        default:
          break; // no-speech / aborted: مفيش داعي لرسالة
      }
    };

    rec.onend = function () {
      setListening(btn, false);
      if (current === state) current = null;
      if (state.retryLang) {
        start(field, btn, state.retryLang);
      } else {
        field.dispatchEvent(new Event("change", { bubbles: true }));
      }
    };

    try {
      rec.start();
    } catch (err) {
      window.showToast("معرفتش أشغّل المايك، جرّب تاني.", "error");
    }
  }

  function toggle(field, btn) {
    if (current && current.btn === btn) {
      stop();
      return;
    }
    start(field, btn);
  }

  function paintLangButton(b) {
    b.textContent = langKey === "ar" ? "ع" : "EN";
    b.title = langKey === "ar" ? "الإملاء بالعربي — دوس للتحويل للإنجليزي" : "الإملاء بالإنجليزي — دوس للتحويل للعربي";
  }

  function refreshLangButtons() {
    document.querySelectorAll(".voice-lang").forEach(paintLangButton);
  }

  function enhance(root) {
    if (!SR) return;
    (root || document).querySelectorAll("[data-voice]").forEach(function (field) {
      if (field.dataset.voiceReady) return;
      field.dataset.voiceReady = "1";

      const wrap = document.createElement("div");
      wrap.className = "voice-wrap";
      field.parentNode.insertBefore(wrap, field);
      wrap.appendChild(field);

      const langBtn = document.createElement("button");
      langBtn.type = "button";
      langBtn.className = "voice-lang";
      paintLangButton(langBtn);
      langBtn.addEventListener("click", function () {
        langKey = langKey === "ar" ? "en" : "ar";
        try {
          localStorage.setItem("voiceLang", langKey);
        } catch (e) {
          /* ignore */
        }
        stop();
        refreshLangButtons();
      });

      const micBtn = document.createElement("button");
      micBtn.type = "button";
      micBtn.className = "voice-btn";
      micBtn.setAttribute("aria-label", "إملاء صوتي");
      micBtn.setAttribute("aria-pressed", "false");
      micBtn.innerHTML = '<i class="bi bi-mic-fill"></i>';
      micBtn.addEventListener("click", function () {
        toggle(field, micBtn);
      });

      wrap.appendChild(langBtn);
      wrap.appendChild(micBtn);
    });
    refreshLangButtons();
  }

  window.enhanceVoice = enhance;
  window.voiceSupported = !!SR;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      enhance(document);
    });
  } else {
    enhance(document);
  }
})();
