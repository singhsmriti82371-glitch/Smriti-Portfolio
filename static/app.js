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

function renderAll() {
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

async function uploadImageFile(fileInput, targetInputId, previewImgId) {
  const file = fileInput.files && fileInput.files[0];
  if (!file) return;
  const fd = new FormData();
  fd.append("file", file);
  try {
    toast("Uploading photo…");
    const res = await api("/api/admin/upload", { method: "POST", body: fd });
    document.getElementById(targetInputId).value = res.url;
    const pv = previewImgId && document.getElementById(previewImgId);
    if (pv) pv.src = res.url;
    toast("Uploaded! Click Save to keep.");
  } catch (err) {
    toast(err.message);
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
      <form id="prof-form">
        <div style="display:flex;align-items:center;gap:14px;margin-bottom:16px;padding:12px;border-radius:12px;background:var(--bg);border:1px solid var(--border)">
          <img id="pv-prof-photo" src="${esc(p.photo_url || '/static/images/desk.jpg')}" style="width:72px;height:72px;border-radius:9999px;object-fit:cover;border:2px solid var(--accent)" alt="Profile preview" />
          <div style="flex:1">
            <div style="font-size:13px;font-weight:700;margin-bottom:6px">Upload Your Profile Photo</div>
            <input type="file" id="prof-file" accept="image/*" style="font-size:12px" />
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
    document.getElementById("prof-file").addEventListener("change", function () {
      uploadImageFile(this, "pf-photo", "pv-prof-photo");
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
    title: "", subtitle: "", badge: "", date_label: "2026",
    description: "", image_url: "/static/images/desk.jpg",
    live_url: "", code_url: "", tags: [], sort_order: items.length + 1,
  };

  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;gap:10px;flex-wrap:wrap">
      <h4 style="margin:0;font-size:15px;font-weight:800">${esc(SECTION_LABELS[sec])} (${items.length})</h4>
      ${editing ? `<button id="btn-cancel-edit" class="btn btn-outline btn-sm">+ Add New</button>` : ""}
    </div>
    <form id="item-form" style="padding:16px;border-radius:14px;background:var(--bg);border:1px solid var(--border);margin-bottom:18px">
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">
        <img id="pv-item-img" src="${esc(cur.image_url || '/static/images/desk.jpg')}" class="admin-thumb" style="width:92px;height:60px" alt="Preview" />
        <div>
          <label style="display:block;font-size:12px;font-weight:700;margin-bottom:4px">Upload Real Photo</label>
          <input type="file" id="item-file" accept="image/*" style="font-size:12px" />
        </div>
      </div>
      <div class="form-grid">
        <div class="field"><label>Title *</label><input id="it-title" value="${esc(cur.title)}" required /></div>
        <div class="field"><label>Subtitle</label><input id="it-sub" value="${esc(cur.subtitle)}" /></div>
        <div class="field"><label>Badge</label><input id="it-badge" value="${esc(cur.badge)}" /></div>
        <div class="field"><label>Date</label><input id="it-date" value="${esc(cur.date_label)}" /></div>
        <div class="field"><label>Image URL</label><input id="it-img" value="${esc(cur.image_url)}" /></div>
        <div class="field"><label>Order</label><input id="it-order" type="number" value="${esc(cur.sort_order)}" /></div>
        <div class="field"><label>Live URL</label><input id="it-live" value="${esc(cur.live_url)}" /></div>
        <div class="field"><label>Code URL</label><input id="it-code" value="${esc(cur.code_url)}" /></div>
      </div>
      <div class="field"><label>Description</label><textarea id="it-desc" rows="2">${esc(cur.description)}</textarea></div>
      <div class="field"><label>Tags (comma-separated)</label><input id="it-tags" value="${esc((cur.tags || []).join(", "))}" /></div>
      <button type="submit" class="btn btn-primary">${editing ? "Save Changes" : "Add Card"}</button>
    </form>
    <div>
      ${items.map((it) => `
        <div class="admin-item-row">
          <img src="${esc(it.image_url || '/static/images/desk.jpg')}" class="admin-thumb" alt="" />
          <div style="flex:1;min-width:0">
            <div style="font-size:13.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(it.title)}</div>
            <div style="font-size:12px;color:var(--muted)">${esc(it.badge || it.subtitle)} · #${it.sort_order}</div>
          </div>
          <button class="btn btn-outline btn-sm" data-edit="${it.id}">Edit</button>
          <button class="btn btn-danger btn-sm" data-del="${it.id}">Delete</button>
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
  document.getElementById("item-file").addEventListener("change", function () {
    uploadImageFile(this, "it-img", "pv-item-img");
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
        toast("Card added!");
      }
      EDITING_ITEM_ID = null;
      await loadPortfolio();
      renderAdminTab();
    } catch (err) { toast(err.message); }
  });

  box.querySelectorAll("[data-edit]").forEach((b) => {
    b.addEventListener("click", () => {
      EDITING_ITEM_ID = Number(b.dataset.edit);
      renderAdminTab();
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
    m.addEventListener("click", (e) => { if (e.target === m) closeModals(); });
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModals(); });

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
      toast("Signed in.");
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

  document.getElementById("btn-admin-logout").addEventListener("click", async () => {
    try { await api("/api/admin/logout", { method: "POST" }); } catch {}
    ADMIN_TOKEN = "";
    localStorage.removeItem("sp_admin_token");
    DATA.is_admin = false;
    closeModals();
    toast("Logged out.");
  });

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
