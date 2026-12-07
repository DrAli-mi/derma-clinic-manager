// =====================================================================
// استشارة Claude: زرار عايم في كل الصفحات + نسخ ملف العيان (نص + صور) بضغطة واحدة.
// مفيش API ولا تكلفة: بنجهّز النص والصور وبنفتح محادثة Claude الخاصة بالحالات.
// =====================================================================
(function () {
  "use strict";
  const consultUrl = () => document.body.dataset.claudeUrl || "https://claude.ai/new"; // جلسة جديدة كل مرة (الرابط من الإعدادات)
  const KIND = { case: "صورة حالة", laser_sheet: "ورقة جلسات ليزر" };
  const toast = (m, t) => { if (window.showToast) window.showToast(m, t); };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------- صور العيان كلها في صورة واحدة (شبكة بنوع وتاريخ كل صورة)
  async function buildCollage(photos) {
    const list = (photos || []).slice(-12);
    const imgs = [];
    for (const ph of list) {
      const r = await fetch(`/api/photos/${ph.photo_id}`);
      if (!r.ok) continue;
      imgs.push({ ph, bmp: await createImageBitmap(await r.blob()) });
    }
    if (!imgs.length) throw new Error("مفيش صور اتحمّلت");
    const cols = imgs.length === 1 ? 1 : imgs.length <= 4 ? 2 : 3;
    const cellW = cols === 1 ? 1400 : cols === 2 ? 900 : 640, bar = 46, pad = 8;
    const heights = imgs.map(({ bmp }) => Math.min(Math.round(bmp.height * (cellW / bmp.width)), Math.round(cellW * 1.3)));
    const rows = Math.ceil(imgs.length / cols);
    const rowH = [];
    for (let r = 0; r < rows; r++) rowH.push(Math.max(...heights.slice(r * cols, r * cols + cols)) + bar);
    const cv = document.createElement("canvas");
    cv.width = cols * (cellW + pad) + pad;
    cv.height = rowH.reduce((a, b) => a + b + pad, pad);
    const ctx = cv.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.direction = "rtl"; ctx.textAlign = "right";
    let y = pad;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c; if (i >= imgs.length) break;
        const { ph, bmp } = imgs[i];
        const x = pad + c * (cellW + pad);
        const h = heights[i], w = Math.round(bmp.width * (h / bmp.height));
        const dw = Math.min(w, cellW), dh = w > cellW ? Math.round(bmp.height * (cellW / bmp.width)) : h;
        ctx.drawImage(bmp, x + Math.round((cellW - dw) / 2), y, dw, dh);
        ctx.fillStyle = "#222"; ctx.font = "bold 22px Cairo, Tahoma, sans-serif";
        ctx.fillText(`${KIND[ph.kind] || "صورة"} | ${(ph.created_at || "").slice(0, 10)}${ph.caption ? " | " + ph.caption : ""}`.slice(0, 70), x + cellW - 6, y + h + 30);
      }
      y += rowH[r] + pad;
    }
    return await new Promise((res) => cv.toBlob(res, "image/png"));
  }

  async function copyTextFallback(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (_) { /* تحت */ }
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (_) { ok = false; }
    ta.remove();
    return ok;
  }

  // mode: "all" (نص + صور مع بعض) | "text" | "photos".   open: يفتح محادثة Claude بعد النسخ
  async function copyForPatient({ patientId, hasPhotos, mode = "all", open = true }) {
    // التبويب بيتفتح فورًا جوه الضغطة عشان Safari ما يمنعوش
    let win = null;
    if (open) { try { win = window.open("about:blank", "_blank"); } catch (_) { win = null; } }
    const finish = () => { if (open) { if (win) win.location.href = consultUrl(); else window.open(consultUrl(), "_blank"); } };
    const briefP = fetch(`/api/patients/${encodeURIComponent(patientId)}/ai-brief`).then(async (r) => {
      if (!r.ok) throw new Error("معرفتش أجيب ملف العيان");
      return r.json();
    });
    briefP.catch(() => {});
    const wantText = mode !== "photos", wantPhotos = mode !== "text" && hasPhotos;
    const items = {};
    if (wantText) items["text/plain"] = briefP.then((b) => new Blob([b.text], { type: "text/plain" }));
    if (wantPhotos) items["image/png"] = briefP.then((b) => buildCollage(b.photos));
    try {
      if (!window.ClipboardItem || !navigator.clipboard || !navigator.clipboard.write || !Object.keys(items).length) throw new Error("no-clipboard");
      await navigator.clipboard.write([new ClipboardItem(items)]);
      toast(wantText && wantPhotos ? "اتنسخ الملف والصور ✓ — الصق في Claude" : wantPhotos ? "اتنسخت الصور ✓ — الصقها في Claude" : "اتنسخ الملف ✓ — الصقه في Claude");
      finish();
      return { ok: true, combined: wantText && wantPhotos };
    } catch (err) {
      // المتصفح مارضيش نسخ النص والصورة مع بعض → بنجرب كل واحد لوحده
      try {
        const b = await briefP;
        if (wantText && wantPhotos) {
          const okText = await copyTextFallback(b.text);
          toast(okText ? "اتنسخ النص ✓ — الصقه، وبعدها دوس «نسخ الصور» والصقها" : "معرفتش أنسخ تلقائي", okText ? undefined : "error");
          finish();
          return { ok: okText, combined: false };
        }
        if (wantText) {
          const okText = await copyTextFallback(b.text);
          toast(okText ? "اتنسخ الملف ✓ — الصقه في Claude" : "معرفتش أنسخ تلقائي", okText ? undefined : "error");
          finish();
          return { ok: okText, combined: false };
        }
        // صور بس: مشاركة (آيباد/موبايل) أو تنزيل ملف
        const blob = await buildCollage(b.photos);
        const file = new File([blob], "patient-photos.png", { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return { ok: true }; }
        const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "patient-photos.png";
        document.body.appendChild(a); a.click(); a.remove();
        toast("نزّلت الصور كملف — ارفعه في Claude");
        finish();
        return { ok: true };
      } catch (e2) {
        if (win) win.close();
        toast(e2.message || "حصلت مشكلة في النسخ", "error");
        return { ok: false };
      }
    }
  }

  // ---------- الزرار العايم + النافذة
  function mount() {
    if (document.getElementById("aiFab") || !document.body.dataset.aiFab) return;
    const fab = document.createElement("button");
    fab.id = "aiFab"; fab.type = "button"; fab.className = "ai-fab no-print";
    fab.setAttribute("aria-label", "استشر Claude");
    fab.innerHTML = '<i class="bi bi-stars"></i><span>Claude</span>';
    const panel = document.createElement("div");
    panel.id = "aiPanel"; panel.className = "ai-panel no-print"; panel.hidden = true;
    panel.innerHTML = `
      <div class="ai-panel-head"><strong><i class="bi bi-stars ms-1"></i> استشارة Claude</strong><button type="button" class="btn-close js-ai-x" aria-label="إغلاق"></button></div>
      <div class="ai-tabs"><button type="button" class="ai-tab is-on" data-t="q">سؤال سريع</button><button type="button" class="ai-tab" data-t="p">عن عيان</button></div>
      <div class="ai-body" data-b="q">
        <textarea class="form-control js-ai-q" rows="4" placeholder="اكتب سؤالك هنا (من غير بيانات العيان)…"></textarea>
        <div class="d-flex gap-2 mt-2"><button type="button" class="btn btn-ai btn-sm js-ai-ask"><i class="bi bi-box-arrow-up-left ms-1"></i> انسخ وافتح Claude</button><button type="button" class="btn btn-outline-secondary btn-sm js-ai-open">افتح المحادثة بس</button></div>
      </div>
      <div class="ai-body" data-b="p" hidden>
        <input type="search" class="form-control js-ai-s" placeholder="ابحث بالاسم أو الموبايل أو رقم الملف">
        <div class="ai-results js-ai-res"></div>
        <div class="ai-picked js-ai-picked" hidden></div>
      </div>
      <div class="small text-muted mt-2">النسخ بيتم من غير الاسم ولا التليفون. محادثة Claude بتتفتح في تبويب جديد.</div>`;
    document.body.append(fab, panel);
    const $ = (s) => panel.querySelector(s);
    const toggle = (on) => { panel.hidden = on === undefined ? !panel.hidden : !on; if (!panel.hidden) setTimeout(() => ($(".ai-tab.is-on").dataset.t === "q" ? $(".js-ai-q") : $(".js-ai-s")).focus(), 50); };
    fab.addEventListener("click", () => toggle());
    $(".js-ai-x").addEventListener("click", () => toggle(false));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) toggle(false); });
    panel.querySelectorAll(".ai-tab").forEach((b) => b.addEventListener("click", () => {
      panel.querySelectorAll(".ai-tab").forEach((x) => x.classList.toggle("is-on", x === b));
      panel.querySelectorAll(".ai-body").forEach((x) => { x.hidden = x.dataset.b !== b.dataset.t; });
    }));
    // سؤال سريع
    $(".js-ai-open").addEventListener("click", () => window.open(consultUrl(), "_blank"));
    $(".js-ai-ask").addEventListener("click", async () => {
      const q = $(".js-ai-q").value.trim();
      let win = null; try { win = window.open("about:blank", "_blank"); } catch (_) { /* ignore */ }
      const ok = q ? await copyTextFallback(q) : true;
      toast(q ? (ok ? "اتنسخ سؤالك ✓ — الصقه في Claude" : "معرفتش أنسخ تلقائي") : "اتفتحت المحادثة", ok ? undefined : "error");
      if (win) win.location.href = consultUrl(); else window.open(consultUrl(), "_blank");
    });
    // عن عيان
    let timer = null, lastQ = "\u0000";
    const search = async () => {
      const q = $(".js-ai-s").value.trim();
      if (q === lastQ) return; lastQ = q;
      try {
        const r = await fetch("/api/patients/search?q=" + encodeURIComponent(q));
        const d = await r.json();
        const rows = (d.results || []).slice(0, 8);
        $(".js-ai-res").innerHTML = rows.length ? rows.map((p) => `<button type="button" class="ai-res-item" data-id="${esc(p.id)}"><strong>${esc(p.name)}</strong><span>${esc(p.id)} · ${esc(p.phone || "")}</span></button>`).join("") : '<div class="text-muted small p-2">مفيش نتايج.</div>';
      } catch (_) { /* ignore */ }
    };
    $(".js-ai-s").addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(search, 250); });
    panel.querySelector('.ai-tab[data-t="p"]').addEventListener("click", () => { lastQ = "\u0000"; search(); });
    $(".js-ai-res").addEventListener("click", async (e) => {
      const it = e.target.closest(".ai-res-item"); if (!it) return;
      const id = it.dataset.id, name = it.querySelector("strong").textContent;
      const box = $(".js-ai-picked");
      box.hidden = false; box.innerHTML = '<div class="small text-muted">بجهّز الملف…</div>';
      try {
        const r = await fetch(`/api/patients/${encodeURIComponent(id)}`); const d = await r.json();
        const n = (d.photos || []).length;
        box.innerHTML = `<div class="mb-2"><strong>${esc(name)}</strong> <span class="text-muted small">— ${n ? n + " صورة" : "من غير صور"}</span></div>
          <div class="d-flex flex-wrap gap-2">
            <button type="button" class="btn btn-ai btn-sm js-ai-all"><i class="bi bi-clipboard2-pulse ms-1"></i> انسخ ${n ? "الملف والصور" : "الملف"} وافتح Claude</button>
            <button type="button" class="btn btn-outline-secondary btn-sm js-ai-t">نص بس</button>
            ${n ? '<button type="button" class="btn btn-outline-secondary btn-sm js-ai-ph">صور بس</button>' : ""}
          </div>`;
        box.querySelector(".js-ai-all").addEventListener("click", () => copyForPatient({ patientId: id, hasPhotos: n > 0, mode: "all" }));
        box.querySelector(".js-ai-t").addEventListener("click", () => copyForPatient({ patientId: id, hasPhotos: n > 0, mode: "text", open: false }));
        const ph = box.querySelector(".js-ai-ph");
        if (ph) ph.addEventListener("click", () => copyForPatient({ patientId: id, hasPhotos: true, mode: "photos", open: false }));
      } catch (_) { box.innerHTML = '<div class="text-danger small">معرفتش أفتح الملف.</div>'; }
    });
  }

  window.AiConsult = { copyForPatient, buildCollage, consultUrl };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
