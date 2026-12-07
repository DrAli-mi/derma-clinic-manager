// تاريخ الميلاد: يوم + شهر + سنة (أسهل بكتير من خانة التاريخ بتاعة المتصفح على الموبايل).
// الخانة الأصلية type=date بتفضل موجودة ومخفية وهي اللي بتشيل القيمة (YYYY-MM-DD)، فباقي الكود شغال زي ما هو.
(function () {
  "use strict";
  var MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function toWestern(s) {
    return String(s || "").replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 1632; })
      .replace(/[۰-۹]/g, function (d) { return d.charCodeAt(0) - 1776; });
  }

  function init(input) {
    var form = input.form;
    var wasRequired = input.required;
    input.required = false;
    input.tabIndex = -1;
    input.setAttribute("aria-hidden", "true");
    input.classList.add("dob-real");

    var group = document.createElement("div");
    group.className = "dob-group";
    group.innerHTML =
      '<select class="form-select dob-d" aria-label="اليوم" autocomplete="bday-day"><option value="">اليوم</option></select>' +
      '<select class="form-select dob-m" aria-label="الشهر" autocomplete="bday-month"><option value="">الشهر</option></select>' +
      '<input class="form-control dob-y" type="text" inputmode="numeric" maxlength="4" autocomplete="bday-year" placeholder="السنة (مثال 1990)" aria-label="السنة">' +
      '<div class="dob-hint" aria-live="polite"></div>';
    input.parentNode.insertBefore(group, input);

    var d = group.querySelector(".dob-d"), m = group.querySelector(".dob-m"), y = group.querySelector(".dob-y"), hint = group.querySelector(".dob-hint");
    for (var i = 1; i <= 31; i++) d.insertAdjacentHTML("beforeend", '<option value="' + i + '">' + i + "</option>");
    MONTHS.forEach(function (name, k) { m.insertAdjacentHTML("beforeend", '<option value="' + (k + 1) + '">' + pad(k + 1) + " — " + name + "</option>"); });

    var proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
    function setReal(v) {
      if (proto.get.call(input) === v) return false;
      proto.set.call(input, v);
      return true;
    }
    function fireChange() {
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }

    // من الخانات الثلاثة لقيمة واحدة
    function compose() {
      var dd = parseInt(d.value, 10), mm = parseInt(m.value, 10), yy = parseInt(toWestern(y.value), 10);
      var yTxt = toWestern(y.value).trim();
      group.classList.remove("is-invalid"); hint.textContent = "";
      if (!dd || !mm || yTxt.length < 4 || !yy) { if (setReal("")) fireChange(); return; }
      var dt = new Date(yy, mm - 1, dd);
      var valid = dt.getFullYear() === yy && dt.getMonth() === mm - 1 && dt.getDate() === dd;
      var now = new Date();
      if (!valid || yy < 1900 || dt > now) {
        group.classList.add("is-invalid");
        hint.textContent = "التاريخ ده مش صح — راجع اليوم والشهر والسنة";
        if (setReal("")) fireChange();
        return;
      }
      if (setReal(yy + "-" + pad(mm) + "-" + pad(dd))) fireChange();
    }
    // من القيمة (مسودة محفوظة / تفريغ الفورم) للخانات الثلاثة
    function sync() {
      var v = proto.get.call(input);
      var mt = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || "");
      if (mt) { y.value = mt[1]; m.value = String(parseInt(mt[2], 10)); d.value = String(parseInt(mt[3], 10)); group.classList.remove("is-invalid"); hint.textContent = ""; }
      else if (!v) { d.value = ""; m.value = ""; y.value = ""; group.classList.remove("is-invalid"); hint.textContent = ""; }
    }
    Object.defineProperty(input, "value", {
      configurable: true,
      get: function () { return proto.get.call(this); },
      set: function (v) { proto.set.call(this, v); sync(); },
    });

    d.addEventListener("change", compose);
    m.addEventListener("change", compose);
    y.addEventListener("input", function () {
      var t = toWestern(y.value).replace(/\D/g, "").slice(0, 4);
      if (t !== y.value) y.value = t;
      compose();
    });
    if (form) {
      form.addEventListener("reset", function () { setTimeout(sync, 0); });
      // لو التاريخ ناقص أو غلط: نوقف الإرسال ونوضّح (الخانة الأصلية مخفية فالمتصفح مش هيوضّح)
      if (wasRequired) {
        form.addEventListener("submit", function (e) {
          if (proto.get.call(input)) return;
          e.preventDefault(); e.stopImmediatePropagation();
          group.classList.add("is-invalid");
          if (!hint.textContent) hint.textContent = "اكتب تاريخ الميلاد (اليوم / الشهر / السنة)";
          d.focus();
          group.scrollIntoView({ block: "center", behavior: "smooth" });
        }, true);
      }
    }
    sync();
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('input[type="date"][name="dob"]').forEach(init);
  });
})();
