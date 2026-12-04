(function () {
  "use strict";

  const STATUSES = [
    ["available", "Available"],
    ["reserved", "Reserved"],
    ["sold", "Sold"],
    ["draft", "Draft (hidden)"],
  ];
  const MAX_IMAGES = 12;

  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  const view = $("#view");
  let settings = null;
  let money = (n) => String(n);
  let dirty = false;

  class ApiError extends Error {
    constructor(message, status, fields) {
      super(message);
      this.status = status;
      this.fields = fields || {};
    }
  }

  async function api(path, { method = "GET", body, form } = {}) {
    const headers = { "X-LDAY-Admin": "1" };
    let payload;
    if (form) payload = form;
    else if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      payload = JSON.stringify(body);
    }
    const res = await fetch(`/api/admin${path}`, { method, headers, body: payload, credentials: "same-origin" });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && path !== "/login") {
      showLogin();
      throw new ApiError("Your session has ended. Please sign in again.", 401);
    }
    if (!res.ok) throw new ApiError(data.error || `Request failed (${res.status})`, res.status, data.fields);
    return data;
  }

  let toastTimer;
  function toast(message, isError = false) {
    const el = $("#toast");
    el.textContent = message;
    el.classList.toggle("toast--error", isError);
    el.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-visible"), 3200);
  }

  function setMoneyFormatter() {
    try {
      const fmt = new Intl.NumberFormat(settings.locale, {
        style: "currency",
        currency: settings.currency,
        maximumFractionDigits: settings.currency === "IDR" ? 0 : 2,
      });
      money = (n) => fmt.format(Number(n) || 0);
    } catch {
      money = (n) => String(n);
    }
  }

  /* ---------- auth ---------- */

  function showLogin(message) {
    $("#app-view").hidden = true;
    $("#login-view").hidden = false;
    $("#login-error").textContent = message || "";
    $("#password").focus();
  }

  async function showApp() {
    $("#login-view").hidden = true;
    $("#app-view").hidden = false;
    settings = await api("/settings");
    setMoneyFormatter();
    route();
  }

  $("#login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const button = e.submitter || $("#login-form button");
    button.disabled = true;
    try {
      await api("/login", { method: "POST", body: { password: $("#password").value } });
      $("#password").value = "";
      await showApp();
    } catch (err) {
      $("#login-error").textContent = err.message;
    } finally {
      button.disabled = false;
    }
  });

  $("#logout").addEventListener("click", async () => {
    if (dirty && !confirm("You have unsaved changes. Sign out anyway?")) return;
    dirty = false;
    await api("/logout", { method: "POST" }).catch(() => {});
    showLogin();
  });

  /* ---------- routing ---------- */

  let currentHash = location.hash;
  window.addEventListener("hashchange", () => {
    if (dirty && !confirm("You have unsaved changes. Leave this page?")) {
      history.replaceState(null, "", currentHash || "#/products");
      return;
    }
    dirty = false;
    route();
  });
  window.addEventListener("beforeunload", (e) => {
    if (dirty) e.preventDefault();
  });

  function route() {
    currentHash = location.hash || "#/products";
    const parts = currentHash.replace(/^#\/?/, "").split("/");
    let nav = "products";
    if (parts[0] === "settings") {
      nav = "settings";
      renderSettings();
    } else if (parts[0] === "products" && parts[1] === "new") {
      nav = "new";
      renderEditor(null);
    } else if (parts[0] === "products" && parts[1]) {
      renderEditor(decodeURIComponent(parts[1]));
    } else {
      renderList();
    }
    document.querySelectorAll("[data-nav]").forEach((a) => {
      if (a.dataset.nav === nav) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    view.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  /* ---------- product list ---------- */

  const listState = { q: "", status: "", category: "" };

  async function renderList() {
    view.innerHTML = `<div class="admin-head"><h1>Products</h1></div><div class="skeleton admin-skeleton"></div>`;
    let products;
    try {
      products = await api("/products");
    } catch (err) {
      view.innerHTML = `<p class="admin-error">${esc(err.message)}</p>`;
      return;
    }

    const counts = Object.fromEntries(STATUSES.map(([s]) => [s, products.filter((p) => p.status === s).length]));

    view.innerHTML = `
      <div class="admin-head">
        <div>
          <h1>Products</h1>
          <p class="admin-sub">${products.length} total · ${counts.available} available · ${counts.reserved} reserved · ${counts.sold} sold · ${counts.draft} drafts</p>
        </div>
        <a class="btn" href="#/products/new">+ Add product</a>
      </div>
      <div class="admin-filters">
        <input class="admin-input" type="search" id="filter-q" placeholder="Search name or brand…" value="${esc(listState.q)}">
        <select class="admin-input" id="filter-status">
          <option value="">All statuses</option>
          ${STATUSES.map(([v, l]) => `<option value="${v}" ${listState.status === v ? "selected" : ""}>${l}</option>`).join("")}
        </select>
        <select class="admin-input" id="filter-category">
          <option value="">All categories</option>
          ${settings.categories.map((c) => `<option ${listState.category === c ? "selected" : ""}>${esc(c)}</option>`).join("")}
        </select>
      </div>
      <div id="product-table"></div>`;

    const table = $("#product-table");

    function draw() {
      const needle = listState.q.trim().toLowerCase();
      const rows = products.filter((p) =>
        (!listState.status || p.status === listState.status) &&
        (!listState.category || p.category === listState.category) &&
        (!needle || `${p.name} ${p.brand}`.toLowerCase().includes(needle)));

      if (!products.length) {
        table.innerHTML = `<div class="admin-empty"><h2>No products yet</h2><p>Add your first piece to start selling.</p><a class="btn" href="#/products/new">Add product</a></div>`;
        return;
      }
      if (!rows.length) {
        table.innerHTML = `<div class="admin-empty"><p>No products match these filters.</p></div>`;
        return;
      }

      table.innerHTML = `
        <table class="admin-table">
          <thead><tr><th></th><th>Product</th><th>Price</th><th>Status</th><th>Stock</th><th></th></tr></thead>
          <tbody>
            ${rows.map((p) => `
              <tr>
                <td class="admin-table__thumb">${p.images[0] ? `<img src="${esc(p.images[0])}" alt="">` : `<span>L.DAY</span>`}</td>
                <td>
                  <a class="admin-table__name" href="#/products/${encodeURIComponent(p.id)}">${esc(p.name)}</a>
                  <div class="admin-table__meta">${esc([p.brand, p.category].filter(Boolean).join(" · "))}${p.featured ? ' · <span class="pill pill--featured">Featured</span>' : ""}</div>
                </td>
                <td>${esc(money(p.price))}</td>
                <td>
                  <select class="admin-input admin-input--small" data-status="${esc(p.id)}" aria-label="Status of ${esc(p.name)}">
                    ${STATUSES.map(([v, l]) => `<option value="${v}" ${p.status === v ? "selected" : ""}>${l}</option>`).join("")}
                  </select>
                </td>
                <td><span class="admin-table__label">In stock: </span>${p.stock}</td>
                <td class="admin-table__actions">
                  <a class="text-link" href="#/products/${encodeURIComponent(p.id)}">Edit</a>
                  ${p.status !== "draft" ? `<a class="text-link" href="/product/${encodeURIComponent(p.slug)}" target="_blank" rel="noopener">View</a>` : ""}
                  <button class="text-link text-link--danger" type="button" data-delete="${esc(p.id)}">Delete</button>
                </td>
              </tr>`).join("")}
          </tbody>
        </table>`;
    }

    $("#filter-q").addEventListener("input", (e) => { listState.q = e.target.value; draw(); });
    $("#filter-status").addEventListener("change", (e) => { listState.status = e.target.value; draw(); });
    $("#filter-category").addEventListener("change", (e) => { listState.category = e.target.value; draw(); });

    table.addEventListener("change", async (e) => {
      const id = e.target.dataset.status;
      if (!id) return;
      const product = products.find((p) => p.id === id);
      const previous = product.status;
      try {
        const updated = await api(`/products/${encodeURIComponent(id)}`, {
          method: "PUT",
          body: { ...product, status: e.target.value },
        });
        Object.assign(product, updated);
        toast(`“${product.name}” is now ${e.target.selectedOptions[0].textContent.toLowerCase()}`);
      } catch (err) {
        e.target.value = previous;
        toast(err.fields && Object.keys(err.fields).length ? `${err.message} Open the product to fix it.` : err.message, true);
      }
    });

    table.addEventListener("click", async (e) => {
      const id = e.target.dataset.delete;
      if (!id) return;
      const product = products.find((p) => p.id === id);
      if (!confirm(`Delete “${product.name}”? This cannot be undone.`)) return;
      try {
        await api(`/products/${encodeURIComponent(id)}`, { method: "DELETE" });
        products = products.filter((p) => p.id !== id);
        toast("Product deleted");
        draw();
      } catch (err) {
        toast(err.message, true);
      }
    });

    draw();
  }

  /* ---------- image manager ---------- */

  function imageManager(root, initial, { max, onChange }) {
    let images = [...initial];

    function draw() {
      root.innerHTML = `
        <div class="img-grid">
          ${images.map((src, i) => `
            <figure class="img-tile">
              <img src="${esc(src)}" alt="">
              ${i === 0 && max > 1 ? `<span class="pill">Cover</span>` : ""}
              <div class="img-tile__tools">
                ${max > 1 ? `<button type="button" data-move="${i}" data-dir="-1" ${i === 0 ? "disabled" : ""} aria-label="Move left">←</button>
                <button type="button" data-move="${i}" data-dir="1" ${i === images.length - 1 ? "disabled" : ""} aria-label="Move right">→</button>` : ""}
                <button type="button" data-remove="${i}" aria-label="Remove image">✕</button>
              </div>
            </figure>`).join("")}
          ${images.length < max ? `
            <label class="img-drop">
              <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" ${max > 1 ? "multiple" : ""} hidden>
              <span class="img-drop__label">+ Upload</span>
              <span class="img-drop__hint">JPG, PNG, WEBP · max 8 MB</span>
            </label>` : ""}
        </div>`;
    }

    async function upload(files) {
      const room = max - images.length;
      const chosen = [...files].slice(0, room);
      if (!chosen.length) return;
      if (files.length > room) toast(`Only ${room} more image${room === 1 ? "" : "s"} can be added.`, true);
      const form = new FormData();
      chosen.forEach((f) => form.append("images", f));
      const label = $(".img-drop__label", root);
      if (label) label.textContent = "Uploading…";
      try {
        const { urls } = await api("/uploads", { method: "POST", form });
        images = [...images, ...urls].slice(0, max);
        onChange(images);
      } catch (err) {
        toast(err.message, true);
      }
      draw();
    }

    root.addEventListener("change", (e) => {
      if (e.target.type === "file") upload(e.target.files);
    });
    root.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      if (btn.dataset.remove !== undefined) {
        images.splice(Number(btn.dataset.remove), 1);
      } else if (btn.dataset.move !== undefined) {
        const i = Number(btn.dataset.move);
        const j = i + Number(btn.dataset.dir);
        [images[i], images[j]] = [images[j], images[i]];
      }
      onChange(images);
      draw();
    });
    root.addEventListener("dragover", (e) => {
      e.preventDefault();
      root.classList.add("is-dragging");
    });
    root.addEventListener("dragleave", () => root.classList.remove("is-dragging"));
    root.addEventListener("drop", (e) => {
      e.preventDefault();
      root.classList.remove("is-dragging");
      if (e.dataTransfer.files.length) upload(e.dataTransfer.files);
    });

    draw();
  }

  /* ---------- form helpers ---------- */

  function showFieldErrors(form, fields) {
    form.querySelectorAll(".field-error").forEach((el) => el.remove());
    form.querySelectorAll(".has-error").forEach((el) => el.classList.remove("has-error"));
    let first = null;
    for (const [name, message] of Object.entries(fields || {})) {
      const wrapper = form.querySelector(`[data-field="${name}"]`);
      if (!wrapper) continue;
      wrapper.classList.add("has-error");
      const p = document.createElement("p");
      p.className = "field-error";
      p.textContent = message;
      wrapper.appendChild(p);
      first = first || wrapper;
    }
    if (first) first.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function field(name, label, control, hint = "") {
    return `<div class="field" data-field="${name}"><label for="f-${name}">${label}</label>${control}${hint ? `<p class="field-hint">${hint}</p>` : ""}</div>`;
  }

  /* ---------- product editor ---------- */

  async function renderEditor(id) {
    view.innerHTML = `<div class="skeleton admin-skeleton"></div>`;
    let product = {
      name: "", brand: "", category: settings.categories[0] || "", price: "", compareAtPrice: null,
      condition: "", size: "", color: "", description: "", images: [], status: "available", stock: 1, featured: false, slug: "",
    };
    if (id) {
      try {
        const all = await api("/products");
        const found = all.find((p) => p.id === id);
        if (!found) {
          view.innerHTML = `<div class="admin-empty"><h2>Product not found</h2><a class="btn" href="#/products">Back to products</a></div>`;
          return;
        }
        product = found;
      } catch (err) {
        view.innerHTML = `<p class="admin-error">${esc(err.message)}</p>`;
        return;
      }
    }

    const categories = settings.categories.includes(product.category) || !product.category
      ? settings.categories
      : [product.category, ...settings.categories];
    let images = [...product.images];

    view.innerHTML = `
      <div class="admin-head">
        <div>
          <a class="text-link" href="#/products">← All products</a>
          <h1>${id ? "Edit product" : "Add product"}</h1>
        </div>
        ${id && product.status !== "draft" ? `<a class="btn btn--ghost" href="/product/${encodeURIComponent(product.slug)}" target="_blank" rel="noopener">View in shop ↗</a>` : ""}
      </div>

      <form class="admin-form" id="product-form" novalidate>
        <div class="admin-form__main">
          <section class="admin-card">
            <h2>Details</h2>
            ${field("name", "Name *", `<input id="f-name" name="name" maxlength="120" required value="${esc(product.name)}">`)}
            <div class="admin-row">
              ${field("brand", "Brand", `<input id="f-brand" name="brand" maxlength="80" value="${esc(product.brand)}">`)}
              ${field("category", "Category *", `<select id="f-category" name="category">${categories.map((c) => `<option ${c === product.category ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>`,
                `Manage categories in <a href="#/settings">Shop settings</a>.`)}
            </div>
            ${field("description", "Description", `<textarea id="f-description" name="description" rows="7" maxlength="4000">${esc(product.description)}</textarea>`,
              "Condition notes, measurements, what's included (box, dust bag, receipt)…")}
          </section>

          <section class="admin-card">
            <h2>Photos</h2>
            <p class="field-hint">The first photo is the cover. Drag files here or click upload. Up to ${MAX_IMAGES} photos.</p>
            <div data-field="images"><div id="image-manager"></div></div>
          </section>

          <section class="admin-card">
            <h2>Attributes</h2>
            <div class="admin-row admin-row--3">
              ${field("condition", "Condition", `<input id="f-condition" name="condition" maxlength="60" list="conditions" value="${esc(product.condition)}">`)}
              ${field("size", "Size", `<input id="f-size" name="size" maxlength="40" value="${esc(product.size)}">`)}
              ${field("color", "Colour", `<input id="f-color" name="color" maxlength="40" value="${esc(product.color)}">`)}
            </div>
            <datalist id="conditions">
              <option>New with tags</option><option>Like new</option><option>Excellent</option><option>Very good</option><option>Good</option>
            </datalist>
          </section>
        </div>

        <aside class="admin-form__side">
          <section class="admin-card">
            <h2>Status</h2>
            ${field("status", "Visibility", `<select id="f-status" name="status">${STATUSES.map(([v, l]) => `<option value="${v}" ${product.status === v ? "selected" : ""}>${l}</option>`).join("")}</select>`,
              "Drafts are hidden from the shop. Sold and reserved pieces stay visible but cannot be ordered.")}
            ${field("stock", "Quantity in stock", `<input id="f-stock" name="stock" type="number" min="0" max="9999" step="1" value="${esc(product.stock)}">`)}
            <label class="admin-check"><input type="checkbox" name="featured" ${product.featured ? "checked" : ""}> Feature on the home page</label>
          </section>

          <section class="admin-card">
            <h2>Pricing (${esc(settings.currency)})</h2>
            ${field("price", "Price *", `<input id="f-price" name="price" type="number" min="0" step="any" inputmode="decimal" required value="${esc(product.price)}">`)}
            ${field("compareAtPrice", "Original price", `<input id="f-compareAtPrice" name="compareAtPrice" type="number" min="0" step="any" inputmode="decimal" value="${esc(product.compareAtPrice ?? "")}">`,
              "Optional. Shown crossed out next to the price.")}
          </section>

          <section class="admin-card">
            <h2>Link</h2>
            ${field("slug", "URL name", `<input id="f-slug" name="slug" maxlength="80" placeholder="made from the name" value="${esc(product.slug)}">`,
              "The product address: /product/<em>url-name</em>")}
          </section>

          <div class="admin-actions">
            <button class="btn btn--block" type="submit">${id ? "Save changes" : "Create product"}</button>
            ${id ? `<button class="btn btn--ghost btn--block" type="button" id="duplicate">Duplicate</button>
                    <button class="text-link text-link--danger" type="button" id="delete">Delete product</button>` : ""}
          </div>
        </aside>
      </form>`;

    const form = $("#product-form");
    imageManager($("#image-manager"), images, {
      max: MAX_IMAGES,
      onChange: (next) => { images = next; dirty = true; },
    });
    form.addEventListener("input", () => { dirty = true; });

    function collect() {
      const data = Object.fromEntries(new FormData(form));
      return {
        ...data,
        featured: form.elements.featured.checked,
        stock: data.stock === "" ? 1 : Number(data.stock),
        compareAtPrice: data.compareAtPrice === "" ? null : data.compareAtPrice,
        images,
      };
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      try {
        const saved = id
          ? await api(`/products/${encodeURIComponent(id)}`, { method: "PUT", body: collect() })
          : await api("/products", { method: "POST", body: collect() });
        dirty = false;
        toast(id ? "Changes saved" : "Product created");
        if (id) renderEditor(saved.id);
        else location.hash = `#/products/${encodeURIComponent(saved.id)}`;
      } catch (err) {
        showFieldErrors(form, err.fields);
        toast(err.message, true);
      } finally {
        button.disabled = false;
      }
    });

    const dup = $("#duplicate");
    if (dup) {
      dup.addEventListener("click", async () => {
        try {
          const copy = await api("/products", {
            method: "POST",
            body: { ...collect(), name: `${form.elements.name.value} (copy)`, slug: "", status: "draft", images: [] },
          });
          dirty = false;
          toast("Copy created as a draft – add its photos");
          location.hash = `#/products/${encodeURIComponent(copy.id)}`;
        } catch (err) {
          toast(err.message, true);
        }
      });
    }

    const del = $("#delete");
    if (del) {
      del.addEventListener("click", async () => {
        if (!confirm(`Delete “${product.name}”? This cannot be undone.`)) return;
        try {
          await api(`/products/${encodeURIComponent(id)}`, { method: "DELETE" });
          dirty = false;
          toast("Product deleted");
          location.hash = "#/products";
        } catch (err) {
          toast(err.message, true);
        }
      });
    }
  }

  /* ---------- settings ---------- */

  async function renderSettings() {
    view.innerHTML = `<div class="skeleton admin-skeleton"></div>`;
    try {
      settings = await api("/settings");
    } catch (err) {
      view.innerHTML = `<p class="admin-error">${esc(err.message)}</p>`;
      return;
    }
    let heroImage = settings.heroImage ? [settings.heroImage] : [];
    const s = settings;

    view.innerHTML = `
      <div class="admin-head"><h1>Shop settings</h1></div>
      <form class="admin-form" id="settings-form" novalidate>
        <div class="admin-form__main">
          <section class="admin-card">
            <h2>Ordering</h2>
            ${field("whatsappNumber", "WhatsApp number", `<input id="f-whatsappNumber" name="whatsappNumber" inputmode="tel" placeholder="6281234567890" value="${esc(s.whatsappNumber)}">`,
              "Full international number without + or spaces. Orders from the bag are sent here. Leave empty to show an Instagram link instead.")}
            <div class="admin-row">
              ${field("currency", "Currency", `<input id="f-currency" name="currency" maxlength="3" value="${esc(s.currency)}">`, "3-letter code, e.g. IDR, USD, AED")}
              ${field("locale", "Number format", `<input id="f-locale" name="locale" maxlength="20" value="${esc(s.locale)}">`, "e.g. id-ID, en-US, en-GB")}
            </div>
          </section>

          <section class="admin-card">
            <h2>Shop text</h2>
            ${field("shopName", "Shop name *", `<input id="f-shopName" name="shopName" maxlength="60" value="${esc(s.shopName)}">`)}
            ${field("tagline", "Tagline", `<input id="f-tagline" name="tagline" maxlength="120" value="${esc(s.tagline)}">`)}
            ${field("announcement", "Announcement bar", `<input id="f-announcement" name="announcement" maxlength="160" value="${esc(s.announcement)}">`, "Shown at the top of every page. Leave empty to hide.")}
            ${field("aboutText", "Our story", `<textarea id="f-aboutText" name="aboutText" rows="7" maxlength="4000">${esc(s.aboutText)}</textarea>`, "Shown on the Our story page. Leave a blank line between paragraphs.")}
          </section>

          <section class="admin-card">
            <h2>Home page image</h2>
            <p class="field-hint">Optional wide photo behind the logo on the home page. Without one, the hero stays black.</p>
            <div data-field="heroImage"><div id="hero-manager"></div></div>
          </section>
        </div>

        <aside class="admin-form__side">
          <section class="admin-card">
            <h2>Categories</h2>
            ${field("categories", "One per line", `<textarea id="f-categories" name="categories" rows="8">${esc(s.categories.join("\n"))}</textarea>`,
              "Used for shop filters and the home page tiles.")}
          </section>

          <section class="admin-card">
            <h2>Social &amp; contact</h2>
            ${field("instagramUrl", "Instagram link", `<input id="f-instagramUrl" name="instagramUrl" value="${esc(s.instagramUrl)}">`)}
            ${field("instagramHandle", "Instagram handle", `<input id="f-instagramHandle" name="instagramHandle" maxlength="60" value="${esc(s.instagramHandle)}">`)}
            ${field("email", "Email", `<input id="f-email" name="email" type="email" maxlength="120" value="${esc(s.email)}">`)}
          </section>

          <div class="admin-actions">
            <button class="btn btn--block" type="submit">Save settings</button>
          </div>
        </aside>
      </form>`;

    const form = $("#settings-form");
    imageManager($("#hero-manager"), heroImage, {
      max: 1,
      onChange: (next) => { heroImage = next; dirty = true; },
    });
    form.addEventListener("input", () => { dirty = true; });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      try {
        settings = await api("/settings", {
          method: "PUT",
          body: {
            ...data,
            categories: data.categories.split("\n").map((c) => c.trim()).filter(Boolean),
            heroImage: heroImage[0] || "",
          },
        });
        setMoneyFormatter();
        dirty = false;
        showFieldErrors(form, {});
        toast("Settings saved");
      } catch (err) {
        showFieldErrors(form, err.fields);
        toast(err.message, true);
      } finally {
        button.disabled = false;
      }
    });
  }

  /* ---------- start ---------- */

  fetch("/api/admin/session", { credentials: "same-origin" })
    .then((r) => r.json())
    .then((s) => {
      if (!s.enabled) showLogin("Admin is disabled until ADMIN_PASSWORD is set on the server.");
      else if (s.authenticated) showApp();
      else showLogin();
    })
    .catch(() => showLogin("Could not reach the server."));
})();
