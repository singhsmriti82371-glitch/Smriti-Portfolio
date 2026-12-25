let DATA = null;
let ADMIN_TOKEN = localStorage.getItem("sp_admin_token") || "";
let ACTIVE_TAB = "profile";
let EDITING_ITEM_ID = null;

const SECTION_LABELS = {
  projects: "Projects",
  journey: "Experience & Education",
  wins: "Hackathon Wins",
  participated: "Hackathons Participated",
  school: "School Achievements",
  certificates: "Certificates & Photos",
};

function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));
}

function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(window._t);
  window._t = setTimeout(() => el.classList.remove("show"), 2600);
}

function authHeaders(extra = {}) {
  const h = { ...extra };
  if (ADMIN_TOKEN) h["Authorization"] = `Bearer ${ADMIN_TOKEN}`;
  return h;
}

async function api(url, opts = {}) {
  const headers = authHeaders(opts.headers || {});
  if (!(opts.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(url, { ...opts, headers });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const d = await res.json();
      msg = d.detail || msg;
    } catch {}
    throw new Error(msg);
  }
  return res.json();
}

function applyTheme(theme) {
  const t = ["bright", "peach", "lavender", "sage"].includes(theme) ? theme : "bright";
  document.documentElement.setAttribute("data-theme", t);
}

function renderProfile() {
  const p = DATA.profile;
  applyTheme(p.theme);
  document.title = `${p.name} — Portfolio`;

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };
  setText("nav-name", p.name);
  setText("hero-role", p.greeting || "Full Stack Engineer at Ashbourne Intelligence");
  setText("hero-name", p.name);
  setText("hero-headline", p.headline);
  setText("hero-bio", p.bio);
  setText("hero-location", p.location);
  setText("meta-college", p.college);
  setText("contact-email-text", p.email);
  setText("footer-copy", `© 2026 ${p.name}`);

  const photo = document.getElementById("hero-photo");
  if (photo) photo.src = p.photo_url || "/static/images/smriti-portrait.jpg";

  const setLink = (id, url) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (url) { el.href = url; el.classList.remove("hidden"); }
    else { el.classList.add("hidden"); }
  };
  setLink("hero-linkedin", p.linkedin);
  setLink("hero-github", p.github);
  setLink("hero-resume", p.resume_url);
  setLink("contact-linkedin", p.linkedin);
  setLink("contact-github", p.github);
  setLink("link-hr", p.hackerrank);
  setLink("link-lc", p.leetcode);

  const phEl = document.getElementById("contact-phone");
  if (phEl) {
    if (p.show_phone && p.phone) {
      phEl.textContent = p.phone;
      phEl.href = `tel:${p.phone.replace(/\s+/g, "")}`;
      phEl.classList.remove("hidden");
    } else {
      phEl.classList.add("hidden");
    }
  }

  document.getElementById("skills-cloud").innerHTML = (p.skills || [])
    .map((s) => `<span class="skill-chip">${esc(s)}</span>`).join("");
  document.getElementById("certs-list").innerHTML = (p.certs || [])
    .map((c) => `<li>${esc(c)}</li>`).join("");
}

function renderCarousel(sectionKey) {
  const track = document.getElementById(`track-${sectionKey}`);
  if (!track) return;
  let items = DATA.sections[sectionKey] || [];
  if (sectionKey === "projects") {
    const q = (document.getElementById("search-projects").value || "").trim().toLowerCase();
    if (q) {
      items = items.filter((it) =>
        it.title.toLowerCase().includes(q) ||
        it.description.toLowerCase().includes(q) ||
        (it.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    }
  }
  if (!items.length) {
    track.innerHTML = `<div class="panel" style="flex:0 0 100%;text-align:center;color:var(--muted)">No matching items found.</div>`;
    return;
  }
  track.innerHTML = items.map((it) => {
    const img = it.image_url || "/static/images/desk.jpg";
    return `
      <article class="shop-card" data-item-id="${it.id}" data-section="${sectionKey}" tabindex="0">
        <div class="card-media">
          <img src="${esc(img)}" alt="${esc(it.title)}" loading="lazy" />
          ${it.badge ? `<span class="card-badge">${esc(it.badge)}</span>` : ""}
          <button type="button" class="admin-only card-edit-btn" data-card-edit="${it.id}" data-card-sec="${sectionKey}" data-stop="1" title="Edit card & photo">✎ Edit</button>
          ${it.date_label ? `<span class="card-date mono">${esc(it.date_label)}</span>` : ""}
        </div>
        <div class="card-body">
          ${it.subtitle ? `<p class="card-sub">${esc(it.subtitle)}</p>` : ""}
          <h3 class="card-title">${esc(it.title)}</h3>
          <p class="card-desc">${esc(it.description)}</p>
          <div class="card-foot">
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              ${it.live_url ? `<a href="${esc(it.live_url)}" target="_blank" rel="noreferrer" class="btn btn-primary btn-sm" data-stop="1">Live ↗</a>` : ""}
              ${it.code_url ? `<a href="${esc(it.code_url)}" target="_blank" rel="noreferrer" class="btn btn-outline btn-sm" data-stop="1">Code ↗</a>` : ""}
            </div>
            <span style="font-size:12px;font-weight:700;color:var(--accent)">Details →</span>
          </div>
        </div>
      </article>
    `;
  }).join("");

  track.querySelectorAll(".card-edit-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      openAdminSection(btn.dataset.cardSec, Number(btn.dataset.cardEdit));
    });
  });

  track.querySelectorAll(".shop-card").forEach((card) => {
    card.addEventListener("click", (e) => {
      if (e.target.closest("[data-stop='1']")) return;
      openDetail(card.dataset.section, Number(card.dataset.itemId));
    });
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter") openDetail(card.dataset.section, Number(card.dataset.itemId));
    });
  });
}

function syncAdminMode() {
  document.body.classList.toggle("admin-mode", Boolean(DATA && DATA.is_admin && ADMIN_TOKEN));
}

function openAdminSection(tab, itemId = null) {
  ACTIVE_TAB = tab;
  EDITING_ITEM_ID = itemId;
  openAdminEntry();
}

function renderAll() {
  syncAdminMode();
  renderProfile();
  ["projects", "journey", "wins", "participated", "school", "certificates"].forEach(renderCarousel);
}

async function loadPortfolio() {
  DATA = await api("/api/portfolio");
  if (!DATA.is_admin && ADMIN_TOKEN) {
    ADMIN_TOKEN = "";
    localStorage.removeItem("sp_admin_token");
  }
  renderAll();
}

function openDetail(sectionKey, id) {
  const it = (DATA.sections[sectionKey] || []).find((x) => x.id === id);
  if (!it) return;
  document.getElementById("d-img").src = it.image_url || "/static/images/desk.jpg";
  document.getElementById("d-badge").textContent = it.badge || SECTION_LABELS[sectionKey];
  document.getElementById("d-title").textContent = it.title;
  document.getElementById("d-sub").textContent = [it.subtitle, it.date_label].filter(Boolean).join(" · ");
  document.getElementById("d-desc").textContent = it.description;
  document.getElementById("d-tags").innerHTML = (it.tags || []).map((t) => `<span class="skill-chip">${esc(t)}</span>`).join("");
  document.getElementById("d-actions").innerHTML =
    (it.live_url ? `<a href="${esc(it.live_url)}" target="_blank" rel="noreferrer" class="btn btn-primary">Open Live Site ↗</a>` : "") +
    (it.code_url ? `<a href="${esc(it.code_url)}" target="_blank" rel="noreferrer" class="btn btn-outline">View Code ↗</a>` : "");
  document.getElementById("detail-modal").classList.add("open");
}

function closeModals() {
  document.querySelectorAll(".modal-backdrop").forEach((m) => m.classList.remove("open"));
}

function openAdminEntry() {
  if (ADMIN_TOKEN && DATA && DATA.is_admin) {
    document.getElementById("admin-modal").classList.add("open");
    renderAdminTab();
  } else {
    document.getElementById("login-err").classList.add("hidden");
    document.getElementById("admin-pw").value = "";
    document.getElementById("login-modal").classList.add("open");
  }
}

// ---- Photo Editor (Canvas: Rotate, Flip, Zoom, Crop & Upload) ----
const PE_STATE = {
  img: null,
  objUrl: null,
  rot: 0,
  flipX: false,
  zoom: 1,
  panX: 0,
  panY: 0,
  aspect: "original",
  targetInputId: "",
  previewImgId: "",
  fileName: "photo.jpg",
};

function drawPhotoEditor() {
  const canvas = document.getElementById("pe-canvas");
  if (!canvas || !PE_STATE.img) return;
  const img = PE_STATE.img;
  const rad = (PE_STATE.rot * Math.PI) / 180;
  const swapped = Math.abs(PE_STATE.rot) % 180 === 90;
  const natW = swapped ? img.naturalHeight : img.naturalWidth;
  const natH = swapped ? img.naturalWidth : img.naturalHeight;

  let outW, outH;
  if (PE_STATE.aspect === "circle") {
    outW = 720; outH = 720;
    canvas.classList.add("circle-mask");
  } else if (PE_STATE.aspect === "card") {
    outW = 960; outH = 600;
    canvas.classList.remove("circle-mask");
  } else {
    const scale = Math.min(1, 1400 / Math.max(natW, natH));
    outW = Math.max(1, Math.round(natW * scale));
    outH = Math.max(1, Math.round(natH * scale));
    canvas.classList.remove("circle-mask");
  }

  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0F172A";
  ctx.fillRect(0, 0, outW, outH);

  let baseScale;
  if (PE_STATE.aspect === "original") {
    baseScale = Math.min(outW / natW, outH / natH);
  } else {
    baseScale = Math.max(outW / natW, outH / natH);
  }
  const s = baseScale * PE_STATE.zoom;
  const maxShiftX = Math.max(0, (natW * s - outW) / 2);
  const maxShiftY = Math.max(0, (natH * s - outH) / 2);
  const dx = (PE_STATE.panX / 100) * Math.max(maxShiftX, outW * 0.15);
  const dy = (PE_STATE.panY / 100) * Math.max(maxShiftY, outH * 0.15);

  ctx.save();
  ctx.translate(outW / 2 + dx, outH / 2 + dy);
  ctx.rotate(rad);
  if (PE_STATE.flipX) ctx.scale(-1, 1);
  ctx.scale(s, s);
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  ctx.restore();

  document.querySelectorAll(".pe-aspect").forEach((b) => {
    b.classList.toggle("active", b.dataset.aspect === PE_STATE.aspect);
  });
  const zv = document.getElementById("pe-zoom-val");
  if (zv) zv.textContent = `${PE_STATE.zoom.toFixed(1)}×`;
}

function resetPhotoEditorControls(keepAspect = true) {
  PE_STATE.rot = 0;
  PE_STATE.flipX = false;
  PE_STATE.zoom = 1;
  PE_STATE.panX = 0;
  PE_STATE.panY = 0;
  if (!keepAspect) PE_STATE.aspect = "original";
  document.getElementById("pe-zoom").value = "1";
  document.getElementById("pe-pan-x").value = "0";
  document.getElementById("pe-pan-y").value = "0";
  drawPhotoEditor();
}

function openPhotoEditor({ file = null, url = "", defaultAspect = "original", targetInputId, previewImgId }) {
  if (PE_STATE.objUrl) {
    URL.revokeObjectURL(PE_STATE.objUrl);
    PE_STATE.objUrl = null;
  }
  const src = file ? (PE_STATE.objUrl = URL.createObjectURL(file)) : url;
  if (!src) { toast("No image selected yet."); return; }

  PE_STATE.targetInputId = targetInputId;
  PE_STATE.previewImgId = previewImgId;
  PE_STATE.aspect = defaultAspect;
  PE_STATE.fileName = (file && file.name ? file.name.replace(/\.[^.]+$/, "") : "edited_photo") + ".jpg";

  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    PE_STATE.img = img;
    resetPhotoEditorControls(true);
    document.getElementById("photo-editor-modal").classList.add("open");
  };
  img.onerror = () => toast("Could not open this image for editing.");
  img.src = src;
}

function closePhotoEditor() {
  document.getElementById("photo-editor-modal").classList.remove("open");
  if (PE_STATE.objUrl) {
    URL.revokeObjectURL(PE_STATE.objUrl);
    PE_STATE.objUrl = null;
  }
}

async function applyPhotoEditorUpload() {
  const canvas = document.getElementById("pe-canvas");
  if (!canvas || !PE_STATE.img) return;
  const btn = document.getElementById("pe-apply");
  btn.disabled = true;
  btn.textContent = "Uploading…";
  try {
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not encode image"))), "image/jpeg", 0.9);
    });
    const fd = new FormData();
    fd.append("file", new File([blob], PE_STATE.fileName, { type: "image/jpeg" }));
    const res = await api("/api/admin/upload", { method: "POST", body: fd });
    const targetInput = document.getElementById(PE_STATE.targetInputId);
    if (targetInput) targetInput.value = res.url;
    const pv = PE_STATE.previewImgId && document.getElementById(PE_STATE.previewImgId);
    if (pv) pv.src = res.url;
    closePhotoEditor();
    toast("Photo uploaded! Tap Save to update portfolio.");
  } catch (err) {
    toast(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "Apply & Upload";
  }
}

// ---- Portfolio Folder Picker ----
let FP_CTX = { targetInputId: "", previewImgId: "", fileInputId: "" };

async function openFolderPicker({ targetInputId, previewImgId, fileInputId }) {
  FP_CTX = { targetInputId, previewImgId, fileInputId };
  const grid = document.getElementById("fp-grid");
  grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:var(--muted);padding:20px">Loading portfolio folder…</div>`;
  document.getElementById("folder-picker-modal").classList.add("open");
  try {
    const data = await api("/api/admin/images");
    const imgs = data.images || [];
    if (!imgs.length) {
      grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:var(--muted);padding:20px">No photos yet. Upload one from your phone!</div>`;
      return;
    }
    grid.innerHTML = imgs.map((im) => `
      <button type="button" class="fp-item" data-fp-url="${esc(im.url)}">
        <img src="${esc(im.url)}" alt="${esc(im.name)}" loading="lazy" />
        <div class="fp-meta">
          <div class="fp-name" title="${esc(im.name)}">${esc(im.name)}</div>
          <div class="fp-tag">${im.source === "uploads" ? "Uploaded" : "Portfolio Folder"}</div>
        </div>
      </button>
    `).join("");
    grid.querySelectorAll(".fp-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        const url = btn.dataset.fpUrl;
        const inp = document.getElementById(FP_CTX.targetInputId);
        if (inp) inp.value = url;
        const pv = FP_CTX.previewImgId && document.getElementById(FP_CTX.previewImgId);
        if (pv) pv.src = url;
        document.getElementById("folder-picker-modal").classList.remove("open");
        toast("Photo selected! Tap Save to keep.");
      });
    });
  } catch (err) {
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:#dc2626;padding:20px">${esc(err.message)}</div>`;
  }
}

function wirePhotoControls({ fileInputId, folderBtnId, editBtnId, urlInputId, previewImgId, defaultAspect }) {
  const fileEl = document.getElementById(fileInputId);
  if (fileEl) {
    fileEl.addEventListener("change", function () {
      const f = this.files && this.files[0];
      if (!f) return;
      openPhotoEditor({ file: f, defaultAspect, targetInputId: urlInputId, previewImgId });
      this.value = "";
    });
  }
  const folderBtn = document.getElementById(folderBtnId);
  if (folderBtn) {
    folderBtn.addEventListener("click", () => {
      openFolderPicker({ targetInputId: urlInputId, previewImgId, fileInputId });
    });
  }
  const editBtn = document.getElementById(editBtnId);
  if (editBtn) {
    editBtn.addEventListener("click", () => {
      const curUrl = (document.getElementById(urlInputId)?.value || "").trim();
      if (!curUrl) { toast("Pick or upload a photo first."); return; }
      openPhotoEditor({ url: curUrl, defaultAspect, targetInputId: urlInputId, previewImgId });
    });
  }
  const urlEl = document.getElementById(urlInputId);
  if (urlEl) {
    urlEl.addEventListener("input", () => {
      const pv = document.getElementById(previewImgId);
      if (pv && urlEl.value.trim()) pv.src = urlEl.value.trim();
    });
  }
}

function renderAdminTab() {
  document.querySelectorAll(".tab-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === ACTIVE_TAB);
  });
  const box = document.getElementById("admin-content");

  if (ACTIVE_TAB === "profile") {
    const p = DATA.profile;
    box.innerHTML = `
      <div class="admin-note">Tip: Tap <strong>Choose from Phone</strong> to pick any photo from your gallery &amp; rotate/crop it. Use <strong>Export Backup</strong> after big changes.</div>
      <form id="prof-form">
        <div class="photo-action-box">
          <img id="pv-prof-photo" src="${esc(p.photo_url || '/static/images/smriti-portrait.jpg')}" style="width:80px;height:80px;border-radius:9999px;object-fit:cover;object-position:center 15%;border:2.5px solid var(--accent);flex-shrink:0" alt="Profile preview" />
          <div style="flex:1;min-width:200px">
            <div style="font-size:13.5px;font-weight:800">Profile Photo</div>
            <div class="photo-action-btns">
              <label class="btn btn-primary btn-sm file-btn">
                📱 Choose from Phone
                <input type="file" id="prof-file" accept="image/*" />
              </label>
              <button type="button" id="prof-folder-btn" class="btn btn-outline btn-sm">📁 Portfolio Folder</button>
              <button type="button" id="prof-edit-btn" class="btn btn-outline btn-sm">↻ Rotate / Crop</button>
            </div>
          </div>
        </div>
        <div class="form-grid">
          <div class="field"><label>Full Name</label><input id="pf-name" value="${esc(p.name)}" required /></div>
          <div class="field"><label>Role Badge (above name)</label><input id="pf-greet" value="${esc(p.greeting)}" /></div>
          <div class="field"><label>Location</label><input id="pf-loc" value="${esc(p.location)}" /></div>
          <div class="field"><label>College</label><input id="pf-col" value="${esc(p.college)}" /></div>
          <div class="field"><label>Email</label><input id="pf-email" type="email" value="${esc(p.email)}" /></div>
          <div class="field"><label>Bright Theme Color</label>
            <select id="pf-theme">
              <option value="bright" ${p.theme === "bright" ? "selected" : ""}>Bright Blue (Default)</option>
              <option value="peach" ${p.theme === "peach" ? "selected" : ""}>Warm Peach</option>
              <option value="lavender" ${p.theme === "lavender" ? "selected" : ""}>Soft Lavender</option>
              <option value="sage" ${p.theme === "sage" ? "selected" : ""}>Soft Sage</option>
            </select>
          </div>
          <div class="field"><label>Phone (Optional)</label><input id="pf-phone" value="${esc(p.phone)}" /></div>
          <div class="field"><label>Show Phone Publicly?</label>
            <select id="pf-show-phone">
              <option value="0" ${!p.show_phone ? "selected" : ""}>No — Keep Private</option>
              <option value="1" ${p.show_phone ? "selected" : ""}>Yes — Show in Contact</option>
            </select>
          </div>
          <div class="field"><label>LinkedIn URL</label><input id="pf-li" value="${esc(p.linkedin)}" /></div>
          <div class="field"><label>GitHub URL</label><input id="pf-gh" value="${esc(p.github)}" /></div>
          <div class="field"><label>HackerRank URL</label><input id="pf-hr" value="${esc(p.hackerrank)}" /></div>
          <div class="field"><label>LeetCode URL</label><input id="pf-lc" value="${esc(p.leetcode)}" /></div>
          <div class="field"><label>Photo URL</label><input id="pf-photo" value="${esc(p.photo_url)}" /></div>
          <div class="field"><label>Resume PDF Link (optional)</label><input id="pf-resume" value="${esc(p.resume_url)}" /></div>
        </div>
        <div class="field"><label>Subtitle (under name)</label><input id="pf-head" value="${esc(p.headline)}" /></div>
        <div class="field"><label>About Summary</label><textarea id="pf-bio" rows="3">${esc(p.bio)}</textarea></div>
        <div class="field"><label>Skills (comma-separated)</label><textarea id="pf-skills" rows="2">${esc((p.skills || []).join(", "))}</textarea></div>
        <div class="field"><label>Certifications (one per line)</label><textarea id="pf-certs" rows="3">${esc((p.certs || []).join("\n"))}</textarea></div>
        <button type="submit" class="btn btn-primary">Save Profile</button>
      </form>
    `;
    wirePhotoControls({
      fileInputId: "prof-file",
      folderBtnId: "prof-folder-btn",
      editBtnId: "prof-edit-btn",
      urlInputId: "pf-photo",
      previewImgId: "pv-prof-photo",
      defaultAspect: "circle",
    });
    document.getElementById("prof-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await api("/api/admin/profile", {
          method: "PUT",
          body: JSON.stringify({
            name: document.getElementById("pf-name").value,
            greeting: document.getElementById("pf-greet").value,
            headline: document.getElementById("pf-head").value,
            bio: document.getElementById("pf-bio").value,
            location: document.getElementById("pf-loc").value,
            college: document.getElementById("pf-col").value,
            email: document.getElementById("pf-email").value,
            phone: document.getElementById("pf-phone").value,
            show_phone: document.getElementById("pf-show-phone").value === "1",
            linkedin: document.getElementById("pf-li").value,
            github: document.getElementById("pf-gh").value,
            hackerrank: document.getElementById("pf-hr").value,
            leetcode: document.getElementById("pf-lc").value,
            photo_url: document.getElementById("pf-photo").value,
            resume_url: document.getElementById("pf-resume").value,
            theme: document.getElementById("pf-theme").value,
            skills: document.getElementById("pf-skills").value.split(",").map((x) => x.trim()).filter(Boolean),
            certs: document.getElementById("pf-certs").value.split("\n").map((x) => x.trim()).filter(Boolean),
          }),
        });
        await loadPortfolio();
        toast("Profile saved!");
      } catch (err) { toast(err.message); }
    });
    return;
  }

  if (ACTIVE_TAB === "settings") {
    box.innerHTML = `
      <form id="pw-form" style="max-width:420px">
        <h4 style="margin:0 0 12px;font-size:15px;font-weight:800">Change Admin Password</h4>
        <div class="field"><label>Current Password</label><input id="old-pw" type="password" required /></div>
        <div class="field"><label>New Password (min 4 chars)</label><input id="new-pw" type="password" required minlength="4" /></div>
        <button type="submit" class="btn btn-primary">Update Password</button>
      </form>
    `;
    document.getElementById("pw-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await api("/api/admin/password", {
          method: "POST",
          body: JSON.stringify({
            old_password: document.getElementById("old-pw").value,
            new_password: document.getElementById("new-pw").value,
          }),
        });
        e.target.reset();
        toast("Password updated!");
      } catch (err) { toast(err.message); }
    });
    return;
  }

  const sec = ACTIVE_TAB;
  const items = DATA.sections[sec] || [];
  const editing = EDITING_ITEM_ID ? items.find((x) => x.id === EDITING_ITEM_ID) : null;
  const cur = editing || {
    title: "", subtitle: "", badge: sec === "certificates" ? "Photo" : "", date_label: "2026",
    description: "", image_url: "/static/images/smriti-portrait.jpg",
    live_url: "", code_url: "", tags: [], sort_order: items.length + 1,
  };

  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;gap:10px;flex-wrap:wrap">
      <h4 style="margin:0;font-size:15px;font-weight:800">${esc(SECTION_LABELS[sec])} (${items.length})</h4>
      ${editing ? `<button type="button" id="btn-cancel-edit" class="btn btn-outline btn-sm">+ Add New</button>` : ""}
    </div>
    <form id="item-form" style="padding:16px;border-radius:14px;background:var(--bg);border:1px solid var(--border);margin-bottom:18px">
      <div class="photo-action-box">
        <img id="pv-item-img" src="${esc(cur.image_url || '/static/images/smriti-portrait.jpg')}" class="admin-thumb" style="width:104px;height:68px;object-fit:contain;background:#0F172A" alt="Preview" />
        <div style="flex:1;min-width:200px">
          <div style="font-size:13px;font-weight:800">${editing ? "Change Photo" : "Add Photo"}</div>
          <div class="photo-action-btns">
            <label class="btn btn-primary btn-sm file-btn">
              📱 Choose from Phone
              <input type="file" id="item-file" accept="image/*" />
            </label>
            <button type="button" id="item-folder-btn" class="btn btn-outline btn-sm">📁 Portfolio Folder</button>
            <button type="button" id="item-edit-btn" class="btn btn-outline btn-sm">↻ Rotate / Crop</button>
          </div>
        </div>
      </div>
      <div class="form-grid">
        <div class="field"><label>Title *</label><input id="it-title" value="${esc(cur.title)}" placeholder="e.g. NASA Certificate" required /></div>
        <div class="field"><label>Subtitle</label><input id="it-sub" value="${esc(cur.subtitle)}" placeholder="e.g. Event / Role" /></div>
        <div class="field"><label>Badge</label><input id="it-badge" value="${esc(cur.badge)}" placeholder="e.g. Certificate / Winner" /></div>
        <div class="field"><label>Date</label><input id="it-date" value="${esc(cur.date_label)}" /></div>
        <div class="field"><label>Image URL</label><input id="it-img" value="${esc(cur.image_url)}" /></div>
        <div class="field"><label>Order</label><input id="it-order" type="number" value="${esc(cur.sort_order)}" /></div>
        <div class="field"><label>Live URL</label><input id="it-live" value="${esc(cur.live_url)}" /></div>
        <div class="field"><label>Code URL</label><input id="it-code" value="${esc(cur.code_url)}" /></div>
      </div>
      <div class="field"><label>Description</label><textarea id="it-desc" rows="2">${esc(cur.description)}</textarea></div>
      <div class="field"><label>Tags (comma-separated)</label><input id="it-tags" value="${esc((cur.tags || []).join(", "))}" /></div>
      <div style="display:flex;flex-wrap:wrap;gap:10px">
        <button type="submit" class="btn btn-primary" data-next="0">${editing ? "Save Changes" : "Add Card"}</button>
        ${!editing ? `<button type="submit" class="btn btn-outline" data-next="1">Save &amp; Add Next Photo</button>` : ""}
      </div>
    </form>
    <div>
      ${items.map((it) => `
        <div class="admin-item-row">
          <img src="${esc(it.image_url || '/static/images/smriti-portrait.jpg')}" class="admin-thumb" alt="" />
          <div style="flex:1;min-width:0">
            <div style="font-size:13.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(it.title)}</div>
            <div style="font-size:12px;color:var(--muted)">${esc(it.badge || it.subtitle)} · #${it.sort_order}</div>
          </div>
          <button type="button" class="btn btn-outline btn-sm" data-quick-photo="${it.id}" title="Change or rotate photo">📷</button>
          <button type="button" class="btn btn-outline btn-sm" data-edit="${it.id}">Edit</button>
          <button type="button" class="btn btn-danger btn-sm" data-del="${it.id}">Delete</button>
        </div>
      `).join("")}
    </div>
  `;

  if (editing) {
    document.getElementById("btn-cancel-edit").addEventListener("click", () => {
      EDITING_ITEM_ID = null;
      renderAdminTab();
    });
  }
  wirePhotoControls({
    fileInputId: "item-file",
    folderBtnId: "item-folder-btn",
    editBtnId: "item-edit-btn",
    urlInputId: "it-img",
    previewImgId: "pv-item-img",
    defaultAspect: sec === "certificates" ? "original" : "card",
  });

  let saveAndAddNext = false;
  document.querySelectorAll("#item-form button[type='submit']").forEach((btn) => {
    btn.addEventListener("click", () => { saveAndAddNext = btn.dataset.next === "1"; });
  });

  document.getElementById("item-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      section: sec,
      title: document.getElementById("it-title").value,
      subtitle: document.getElementById("it-sub").value,
      badge: document.getElementById("it-badge").value,
      date_label: document.getElementById("it-date").value,
      description: document.getElementById("it-desc").value,
      image_url: document.getElementById("it-img").value,
      live_url: document.getElementById("it-live").value,
      code_url: document.getElementById("it-code").value,
      tags: document.getElementById("it-tags").value.split(",").map((x) => x.trim()).filter(Boolean),
      sort_order: Number(document.getElementById("it-order").value) || 0,
    };
    try {
      if (editing) {
        await api(`/api/admin/items/${editing.id}`, { method: "PUT", body: JSON.stringify(payload) });
        toast("Card updated!");
      } else {
        await api("/api/admin/items", { method: "POST", body: JSON.stringify(payload) });
        toast(saveAndAddNext ? "Saved! Ready for next photo." : "Card added!");
      }
      EDITING_ITEM_ID = null;
      await loadPortfolio();
      renderAdminTab();
      if (saveAndAddNext) {
        document.getElementById("item-form")?.scrollIntoView({ behavior: "smooth" });
      }
    } catch (err) { toast(err.message); }
  });

  box.querySelectorAll("[data-edit]").forEach((b) => {
    b.addEventListener("click", () => {
      EDITING_ITEM_ID = Number(b.dataset.edit);
      renderAdminTab();
      document.getElementById("item-form")?.scrollIntoView({ behavior: "smooth" });
    });
  });
  box.querySelectorAll("[data-quick-photo]").forEach((b) => {
    b.addEventListener("click", () => {
      EDITING_ITEM_ID = Number(b.dataset.quickPhoto);
      renderAdminTab();
      const target = items.find((x) => x.id === EDITING_ITEM_ID);
      if (target && target.image_url) {
        openPhotoEditor({
          url: target.image_url,
          defaultAspect: sec === "certificates" ? "original" : "card",
          targetInputId: "it-img",
          previewImgId: "pv-item-img",
        });
      }
    });
  });
  box.querySelectorAll("[data-del]").forEach((b) => {
    b.addEventListener("click", async () => {
      if (!confirm("Delete this card?")) return;
      try {
        await api(`/api/admin/items/${b.dataset.del}`, { method: "DELETE" });
        if (EDITING_ITEM_ID === Number(b.dataset.del)) EDITING_ITEM_ID = null;
        await loadPortfolio();
        renderAdminTab();
        toast("Deleted.");
      } catch (err) { toast(err.message); }
    });
  });
}

function wireEvents() {
  document.querySelectorAll("[data-slide]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const track = document.getElementById(btn.dataset.slide);
      if (track) track.scrollBy({ left: Number(btn.dataset.dir) * 316, behavior: "smooth" });
    });
  });

  document.getElementById("search-projects").addEventListener("input", () => renderCarousel("projects"));

  document.getElementById("btn-copy-email").addEventListener("click", () => {
    const email = (DATA && DATA.profile && DATA.profile.email) || "singhsmriti82371@gmail.com";
    navigator.clipboard?.writeText(email).then(() => toast(`Copied: ${email}`)).catch(() => toast(email));
  });

  ["d-close", "login-close", "admin-close"].forEach((id) => {
    document.getElementById(id).addEventListener("click", closeModals);
  });
  document.querySelectorAll(".modal-backdrop").forEach((m) => {
    m.addEventListener("click", (e) => {
      if (e.target !== m) return;
      if (m.id === "photo-editor-modal") closePhotoEditor();
      else m.classList.remove("open");
    });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const pe = document.getElementById("photo-editor-modal");
    const fp = document.getElementById("folder-picker-modal");
    if (pe.classList.contains("open")) closePhotoEditor();
    else if (fp.classList.contains("open")) fp.classList.remove("open");
    else closeModals();
  });

  // Photo editor modal controls
  document.getElementById("pe-close").addEventListener("click", closePhotoEditor);
  document.getElementById("pe-cancel").addEventListener("click", closePhotoEditor);
  document.getElementById("pe-apply").addEventListener("click", applyPhotoEditorUpload);
  document.getElementById("pe-rot-left").addEventListener("click", () => {
    PE_STATE.rot = (PE_STATE.rot - 90) % 360;
    drawPhotoEditor();
  });
  document.getElementById("pe-rot-right").addEventListener("click", () => {
    PE_STATE.rot = (PE_STATE.rot + 90) % 360;
    drawPhotoEditor();
  });
  document.getElementById("pe-flip").addEventListener("click", () => {
    PE_STATE.flipX = !PE_STATE.flipX;
    drawPhotoEditor();
  });
  document.getElementById("pe-reset").addEventListener("click", () => resetPhotoEditorControls(true));
  document.getElementById("pe-zoom").addEventListener("input", function () {
    PE_STATE.zoom = Number(this.value) || 1;
    drawPhotoEditor();
  });
  document.getElementById("pe-pan-x").addEventListener("input", function () {
    PE_STATE.panX = Number(this.value) || 0;
    drawPhotoEditor();
  });
  document.getElementById("pe-pan-y").addEventListener("input", function () {
    PE_STATE.panY = Number(this.value) || 0;
    drawPhotoEditor();
  });
  document.querySelectorAll(".pe-aspect").forEach((btn) => {
    btn.addEventListener("click", () => {
      PE_STATE.aspect = btn.dataset.aspect;
      drawPhotoEditor();
    });
  });

  // Folder picker controls
  document.getElementById("fp-close").addEventListener("click", () => {
    document.getElementById("folder-picker-modal").classList.remove("open");
  });
  document.getElementById("fp-upload-phone").addEventListener("click", () => {
    document.getElementById("folder-picker-modal").classList.remove("open");
    const fileEl = FP_CTX.fileInputId && document.getElementById(FP_CTX.fileInputId);
    if (fileEl) fileEl.click();
  });

  // In-page admin quick edit controls
  document.getElementById("btn-edit-hero-photo")?.addEventListener("click", () => {
    openAdminSection("profile", null);
  });
  document.getElementById("btn-quick-add-cert")?.addEventListener("click", () => {
    openAdminSection("certificates", null);
  });
  document.getElementById("ab-add-photo")?.addEventListener("click", () => {
    openAdminSection("certificates", null);
  });
  document.getElementById("ab-open")?.addEventListener("click", () => {
    openAdminEntry();
  });

  async function doLogout() {
    try { await api("/api/admin/logout", { method: "POST" }); } catch {}
    ADMIN_TOKEN = "";
    localStorage.removeItem("sp_admin_token");
    if (DATA) DATA.is_admin = false;
    syncAdminMode();
    closeModals();
    toast("Logged out.");
  }

  document.getElementById("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("login-err");
    errEl.classList.add("hidden");
    try {
      const res = await api("/api/admin/login", {
        method: "POST",
        body: JSON.stringify({ password: document.getElementById("admin-pw").value }),
      });
      ADMIN_TOKEN = res.token;
      localStorage.setItem("sp_admin_token", ADMIN_TOKEN);
      await loadPortfolio();
      document.getElementById("login-modal").classList.remove("open");
      document.getElementById("admin-modal").classList.add("open");
      renderAdminTab();
      toast("Edit Mode ON — tap any photo to change or rotate it.");
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove("hidden");
    }
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      ACTIVE_TAB = btn.dataset.tab;
      EDITING_ITEM_ID = null;
      renderAdminTab();
    });
  });

  document.getElementById("btn-admin-logout").addEventListener("click", doLogout);
  document.getElementById("ab-logout")?.addEventListener("click", doLogout);

  document.getElementById("btn-export-json").addEventListener("click", async () => {
    try {
      const res = await fetch("/api/admin/export", { headers: authHeaders() });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "smriti_portfolio_backup.json";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) { toast(err.message); }
  });

  document.getElementById("btn-import-json").addEventListener("click", () => {
    document.getElementById("import-json-file").click();
  });
  document.getElementById("import-json-file").addEventListener("change", async function () {
    const f = this.files && this.files[0];
    this.value = "";
    if (!f) return;
    if (!confirm("Restore portfolio from this backup JSON? Current cards will be replaced.")) return;
    try {
      const parsed = JSON.parse(await f.text());
      await api("/api/admin/import", { method: "POST", body: JSON.stringify(parsed) });
      await loadPortfolio();
      renderAdminTab();
      toast("Backup restored!");
    } catch (err) { toast(err.message || "Invalid backup JSON"); }
  });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/static/sw.js").catch(() => {});
  }
}

wireEvents();
loadPortfolio()
  .then(() => {
    if (window.location.pathname === "/admin" || window.location.hash === "#admin") {
      openAdminEntry();
    }
  })
  .catch(() => toast("Could not load portfolio."));
