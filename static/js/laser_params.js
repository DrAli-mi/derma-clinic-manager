// =====================================================================
// باراميترات الليزر: كل جهاز له Indications، وكل Indication له خانات خاصة بيه (بالإنجليزي).
// الخانات فاضية لحد ما تكتب (مفيش أرقام جاهزة مفروضة)، وبعد أول مرة النظام بيفتكر آخر قيم استخدمتها لنفس (الجهاز + الـ indication).
// تقدر تغيّر أي قيمة، وتضيف باراميتر مخصص من زرار «+ Add parameter».
// =====================================================================
(function () {
  "use strict";

  const F = {
    fluence:   { l: "Fluence", u: "J/cm²", legacy: "energy_fluence" },
    pulse:     { l: "Pulse duration", u: "ms", legacy: "pulse_duration" },
    spot:      { l: "Spot size", u: "mm", legacy: "spot_size" },
    cooling:   { l: "Cooling", legacy: "cooling_system", text: true, ph: "e.g. contact / air / DCD" },
    dcd:       { l: "DCD spray", u: "ms" },
    delay:     { l: "DCD delay", u: "ms" },
    passes:    { l: "Passes" },
    pulses:    { l: "Pulses per spot" },
    freq:      { l: "Frequency", u: "Hz" },
    overlap:   { l: "Overlap", u: "%" },
    wave:      { l: "Wavelength", u: "nm", options: ["1064", "532", "755", "585", "595", "694"] },
    endpoint:  { l: "Clinical endpoint", text: true, ph: "e.g. purpura / erythema / whitening" },
    mode:      { l: "Mode", options: ["Fractional", "Ablative"] },
    power:     { l: "Power", u: "W" },
    energy:    { l: "Energy", u: "mJ", legacy: "energy_fluence" },
    density:   { l: "Density", u: "%" },
    pattern:   { l: "Pattern / scan size", text: true },
    dose:      { l: "Dose", u: "mJ/cm²", legacy: "energy_fluence" },
    handpiece: { l: "Handpiece / lens", text: true },
    interval:  { l: "Interval from last session", u: "weeks" },
  };

  const VASCULAR_PDL = ["fluence", "pulse", "spot", "dcd", "delay", "passes", "endpoint"];
  const LP_FIELDS = ["fluence", "pulse", "spot", "cooling", "passes", "endpoint"];
  const QS_FIELDS = ["wave", "fluence", "spot", "freq", "passes", "endpoint"];

  const DEVICES = [
    { name: "PDL", match: ["pdl"], ind: [
      ["Port-wine stain", VASCULAR_PDL], ["Warts", VASCULAR_PDL], ["Rosacea / Telangiectasia", VASCULAR_PDL],
      ["Hemangioma", VASCULAR_PDL], ["Scar / Keloid", VASCULAR_PDL], ["Striae", VASCULAR_PDL], ["Other", VASCULAR_PDL]] },
    { name: "Q-Switched Nd:YAG", match: ["q-switched", "switched", "q-sw", "qswitch"], ind: [
      ["Tattoo removal", QS_FIELDS], ["Warts", QS_FIELDS], ["Toning (melasma)", ["wave", "fluence", "spot", "freq", "passes"]],
      ["Pigmented lesions", QS_FIELDS], ["Other", QS_FIELDS]] },
    { name: "PICO 1064/532", match: ["pico"], ind: [
      ["Tattoo removal", ["wave", "fluence", "spot", "freq", "passes", "handpiece", "endpoint"]],
      ["Pigmented lesions", ["wave", "fluence", "spot", "freq", "passes", "handpiece"]],
      ["Toning (melasma)", ["wave", "fluence", "spot", "freq", "passes", "handpiece"]],
      ["Acne scars", ["wave", "fluence", "spot", "freq", "passes", "handpiece"]], ["Other", ["wave", "fluence", "spot", "freq", "passes", "handpiece"]]] },
    { name: "CO2", match: ["co2"], ind: [
      ["Acne scars", ["mode", "power", "energy", "density", "pattern", "passes"]],
      ["Resurfacing / Rejuvenation", ["mode", "power", "energy", "density", "pattern", "passes"]],
      ["Warts", ["mode", "power", "pulse", "passes", "endpoint"]],
      ["Small lesions (xanthelasma, syringoma, ...)", ["mode", "power", "pulse", "passes", "endpoint"]],
      ["Other", ["mode", "power", "energy", "density", "pattern", "pulse", "passes"]]] },
    { name: "Long-pulse Nd:YAG", match: ["long-pulse nd", "long pulse nd", "nd:yag"], ind: [
      ["Vascular / Leg veins", LP_FIELDS], ["Hair removal", LP_FIELDS], ["Warts", LP_FIELDS], ["Onychomycosis", LP_FIELDS], ["Other", LP_FIELDS]] },
    { name: "KTP 532", match: ["ktp"], ind: [
      ["Vascular / Telangiectasia", LP_FIELDS], ["Rosacea", LP_FIELDS], ["Lentigines", LP_FIELDS], ["Other", LP_FIELDS]] },
    { name: "585 Yellow", match: ["585", "yellow"], ind: [
      ["Vascular", VASCULAR_PDL], ["Rosacea", VASCULAR_PDL], ["Other", VASCULAR_PDL]] },
    { name: "Alexandrite 755", match: ["alex"], ind: [["Hair removal", LP_FIELDS], ["Other", LP_FIELDS]] },
    { name: "Diode 808", match: ["diode"], ind: [["Hair removal", LP_FIELDS], ["Other", LP_FIELDS]] },
    { name: "Excimer 308", match: ["excimer"], ind: [
      ["Vitiligo", ["dose", "spot", "interval", "endpoint"]], ["Psoriasis", ["dose", "spot", "interval", "endpoint"]],
      ["Alopecia areata", ["dose", "spot", "interval"]], ["Other", ["dose", "spot", "interval"]]] },
    { name: "Other device", match: [], ind: [["Other", ["fluence", "pulse", "spot", "cooling", "passes"]]] },
  ];

  const norm = (v) => String(v || "").trim().toLowerCase();
  const keyOf = (f) => F[f].l + (F[f].u ? ` (${F[f].u})` : "");

  // جلسات قديمة بأسماء الأجهزة القديمة (عربي/مختلفة) → الجهاز الجديد + الـ indication
  function normalize(device, indication) {
    const d = norm(device);
    let dev = DEVICES.find((x) => norm(x.name) === d);
    let ind = indication || "";
    if (!dev && d) {
      dev = DEVICES.find((x) => x.match.some((m) => d.includes(m)));
      if (dev && !ind) {
        if (/وشم|tattoo/.test(d)) ind = "Tattoo removal";
        else if (/ثآليل|سنط|wart/.test(d)) ind = "Warts";
        else if (/تونينج|كلف|toning/.test(d)) ind = "Toning (melasma)";
      }
    }
    return { device: dev ? dev.name : (device || ""), indication: ind, known: !!dev };
  }
  const deviceCfg = (name) => DEVICES.find((x) => x.name === name);
  const fieldsFor = (device, indication) => {
    const dv = deviceCfg(device);
    if (!dv) return ["fluence", "pulse", "spot", "cooling", "passes"];
    const it = dv.ind.find((i) => i[0] === indication);
    return it ? it[1] : dv.ind[0][1];
  };

  function paramsOf(s) {
    let p = {};
    try { p = JSON.parse((s && s.params_json) || "{}") || {}; } catch (_) { p = {}; }
    if (!Object.keys(p).length && s) {
      if (s.energy_fluence) p["Energy / Fluence"] = s.energy_fluence;
      if (s.pulse_duration) p["Pulse duration"] = s.pulse_duration;
      if (s.spot_size) p["Spot size"] = s.spot_size;
      if (s.cooling_system) p["Cooling"] = s.cooling_system;
    }
    return p;
  }
  const label = (s) => [s.device, s.indication].filter(Boolean).join(" · ");
  function chipsText(s) {
    return Object.entries(paramsOf(s)).filter(([, v]) => String(v).trim()).map(([k, v]) => `${k}: ${v}`);
  }

  // ---------------------------------------------------------------- الفورم
  function mount(form) {
    const devSel = form.elements.device;
    const indSel = form.elements.indication;
    const grid = form.querySelector(".js-lp-grid");
    const hidden = form.elements.params_json;
    const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    let presets = {};
    let extraDevice = "";

    function fillDevices(extra) {
      devSel.innerHTML = `<option value="">Select device…</option>` + DEVICES.map((d) => `<option>${esc(d.name)}</option>`).join("") +
        (extra ? `<option>${esc(extra)}</option>` : "");
    }
    fillDevices();

    function fillInds(dev, keep) {
      const dv = deviceCfg(dev);
      indSel.innerHTML = `<option value="">Select indication…</option>` + (dv ? dv.ind.map((i) => `<option>${esc(i[0])}</option>`).join("") : "");
      if (keep) indSel.value = keep;
    }

    function readValues() {
      const out = {};
      grid.querySelectorAll("[data-lp]").forEach((el) => { if (el.value.trim()) out[el.dataset.lp] = el.value.trim(); });
      grid.querySelectorAll(".lp-custom").forEach((row) => {
        const k = row.querySelector(".lp-ck").value.trim(), v = row.querySelector(".lp-cv").value.trim();
        if (k && v) out[k] = v;
      });
      return out;
    }

    function commit() {
      const vals = readValues();
      hidden.value = JSON.stringify(vals);
      const legacy = { energy_fluence: "", pulse_duration: "", spot_size: "", cooling_system: "" };
      fieldsFor(devSel.value, indSel.value).forEach((f) => {
        const def = F[f];
        if (!def.legacy) return;
        const v = vals[keyOf(f)];
        if (v && !legacy[def.legacy]) legacy[def.legacy] = def.u && !def.options ? `${v} ${def.u}` : v;
      });
      Object.entries(vals).forEach(([k, v]) => {
        if (/^Energy \/ Fluence$/.test(k) && !legacy.energy_fluence) legacy.energy_fluence = v;
      });
      Object.keys(legacy).forEach((k) => { if (form.elements[k]) form.elements[k].value = legacy[k]; });
    }

    function customRow(k, v) {
      const row = document.createElement("div");
      row.className = "lp-custom lp-field lp-wide";
      row.innerHTML = `<input class="form-control lp-ck" placeholder="Parameter name" value="${esc(k || "")}"><input class="form-control lp-cv" placeholder="Value" value="${esc(v || "")}"><button type="button" class="btn btn-sm btn-link text-danger lp-x" aria-label="Remove"><i class="bi bi-x-lg"></i></button>`;
      row.querySelector(".lp-x").addEventListener("click", () => { row.remove(); commit(); });
      return row;
    }

    function render(values) {
      values = values || {};
      grid.innerHTML = "";
      const used = new Set();
      fieldsFor(devSel.value, indSel.value).forEach((f) => {
        const def = F[f], key = keyOf(f);
        used.add(key);
        const wrap = document.createElement("div");
        wrap.className = "lp-field";
        const lab = `<label class="form-label">${esc(def.l)}${def.u ? ` <span class="lp-unit">${esc(def.u)}</span>` : ""}</label>`;
        if (def.options) {
          wrap.innerHTML = lab + `<select class="form-select" data-lp="${esc(key)}"><option value=""></option>${def.options.map((o) => `<option>${esc(o)}</option>`).join("")}</select>`;
        } else {
          wrap.innerHTML = lab + `<input type="text" class="form-control" data-lp="${esc(key)}" ${def.text ? "" : 'inputmode="decimal"'} placeholder="${esc(def.ph || "")}" autocomplete="off">`;
        }
        grid.appendChild(wrap);
        if (values[key] !== undefined) wrap.querySelector("[data-lp]").value = values[key];
      });
      // قيم محفوظة مش ضمن الخانات الحالية → تتحول لباراميترات مخصصة (مفيش حاجة بتضيع)
      Object.entries(values).forEach(([k, v]) => { if (!used.has(k) && String(v).trim()) grid.appendChild(customRow(k, v)); });
      commit();
    }

    function applyPreset(overwrite) {
      const p = presets[norm(devSel.value) + "|" + norm(indSel.value)];
      if (!p) return false;
      const cur = overwrite ? {} : readValues();
      render({ ...p, ...cur });
      return true;
    }

    devSel.addEventListener("change", () => { fillInds(devSel.value); render({}); });
    indSel.addEventListener("change", () => { const cur = readValues(); render(cur); if (!Object.keys(cur).length) applyPreset(false); });
    grid.addEventListener("input", commit);
    grid.addEventListener("change", commit);
    form.querySelector(".js-lp-add").addEventListener("click", () => { const r = customRow("", ""); grid.appendChild(r); r.querySelector(".lp-ck").focus(); });
    const lastBtn = form.querySelector(".js-lp-last");
    if (lastBtn) lastBtn.addEventListener("click", () => { if (!applyPreset(true)) { lastBtn.textContent = "No saved settings yet"; setTimeout(() => (lastBtn.textContent = "Use last settings"), 1800); } });
    fillInds("");
    render({});

    return {
      setPresets(p) { presets = p || {}; },
      set(device, indication, params) {
        const n = normalize(device, indication);
        if (!n.known && n.device) { extraDevice = n.device; fillDevices(extraDevice); }
        devSel.value = n.device || "";
        fillInds(devSel.value, n.indication);
        if (n.indication && !indSel.value) { const o = document.createElement("option"); o.textContent = n.indication; indSel.appendChild(o); indSel.value = n.indication; }
        render(params || {});
      },
      reset() { devSel.value = ""; fillInds(""); render({}); },
      applyPreset,
      readValues,
    };
  }

  window.LaserParams = { DEVICES, normalize, paramsOf, label, chipsText, mount };
})();
