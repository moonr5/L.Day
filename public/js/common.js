(function () {
  "use strict";

  const CART_KEY = "lday_cart_v1";

  const esc = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  async function api(path, options) {
    const res = await fetch(path, options);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(body.error || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return body;
  }

  let settingsPromise;
  function getSettings() {
    settingsPromise = settingsPromise || api("/api/settings");
    return settingsPromise;
  }

  function moneyFormatter(settings) {
    let fmt;
    try {
      fmt = new Intl.NumberFormat(settings.locale || "en-US", {
        style: "currency",
        currency: settings.currency || "USD",
        maximumFractionDigits: settings.currency === "IDR" ? 0 : 2,
      });
    } catch {
      fmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
    }
    return (n) => fmt.format(Number(n) || 0);
  }

  const cart = {
    read() {
      try {
        const items = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
        return Array.isArray(items) ? items.filter((i) => i && typeof i.id === "string" && i.qty > 0) : [];
      } catch {
        return [];
      }
    },
    write(items) {
      localStorage.setItem(CART_KEY, JSON.stringify(items));
      document.dispatchEvent(new CustomEvent("cart:change"));
    },
    count() {
      return this.read().reduce((n, i) => n + i.qty, 0);
    },
    add(id, max) {
      const items = this.read();
      const line = items.find((i) => i.id === id);
      if (line) line.qty = Math.min(line.qty + 1, max || 99);
      else items.push({ id, qty: 1 });
      this.write(items);
    },
    setQty(id, qty, max) {
      const items = this.read()
        .map((i) => (i.id === id ? { ...i, qty: Math.max(0, Math.min(qty, max || 99)) } : i))
        .filter((i) => i.qty > 0);
      this.write(items);
    },
    remove(id) {
      this.write(this.read().filter((i) => i.id !== id));
    },
    clear() {
      this.write([]);
    },
  };

  function isPurchasable(p) {
    return p.status === "available" && p.stock > 0;
  }

  function priceHtml(p, money) {
    const compare = p.compareAtPrice ? ` <s>${esc(money(p.compareAtPrice))}</s>` : "";
    return `<span class="price">${esc(money(p.price))}${compare}</span>`;
  }

  function mediaHtml(p, { both = true } = {}) {
    if (!p.images || !p.images.length) return `<div class="placeholder" aria-hidden="true">L.DAY</div>`;
    const first = `<img src="${esc(p.images[0])}" alt="${esc(p.name)}" loading="lazy">`;
    const second = both && p.images[1] ? `<img src="${esc(p.images[1])}" alt="" loading="lazy">` : "";
    return first + second;
  }

  function productCard(p, money) {
    let badge = "";
    if (p.status === "sold" || p.stock === 0) badge = `<span class="badge badge--ink">Sold</span>`;
    else if (p.status === "reserved") badge = `<span class="badge">Reserved</span>`;
    else if (p.compareAtPrice) badge = `<span class="badge">Special price</span>`;
    const sold = p.status === "sold" || p.stock === 0 ? " is-sold" : "";
    return `
      <a class="product-card${sold}" href="/product/${encodeURIComponent(p.slug)}">
        <div class="product-card__media">${mediaHtml(p)}${badge}</div>
        <div class="product-card__body">
          ${p.brand ? `<span class="product-card__brand">${esc(p.brand)}</span>` : ""}
          <h3 class="product-card__name">${esc(p.name)}</h3>
          ${priceHtml(p, money)}
        </div>
      </a>`;
  }

  function skeletons(n) {
    return Array.from({ length: n }, () => `<div><div class="skeleton"></div></div>`).join("");
  }

  let toastTimer;
  function toast(message) {
    let el = document.querySelector(".toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "toast";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = message;
    requestAnimationFrame(() => el.classList.add("is-visible"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-visible"), 2600);
  }

  const ICONS = {
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    bag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 13H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
    menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h18M3 12h18M3 17h18"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg>',
  };

  const NAV = [
    ["/", "Home"],
    ["/shop", "Shop"],
    ["/about", "Our Story"],
    ["/contact", "Contact"],
  ];

  function renderHeader(settings) {
    const mount = document.getElementById("site-header");
    if (!mount) return;
    const here = location.pathname.replace(/\/$/, "") || "/";
    const nav = NAV.map(([href, label]) =>
      `<a href="${href}"${here === href ? ' aria-current="page"' : ""}>${label}</a>`).join("");

    mount.innerHTML = `
      ${settings.announcement ? `<div class="announcement">${esc(settings.announcement)}</div>` : ""}
      <header class="site-header">
        <div class="site-header__inner">
          <div class="site-header__left">
            <button class="icon-btn menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav">${ICONS.menu}<span class="visually-hidden">Menu</span></button>
            <nav class="site-nav" id="site-nav" aria-label="Main">${nav}</nav>
          </div>
          <a class="site-header__logo" href="/" aria-label="${esc(settings.shopName)} home">
            <img src="/images/brand/lday-logo-white.png" alt="${esc(settings.shopName)}" width="902" height="384">
          </a>
          <div class="site-header__actions">
            <button class="icon-btn" type="button" data-search-open>${ICONS.search}<span class="label">Search</span></button>
            <a class="icon-btn" href="/cart">${ICONS.bag}<span class="label">Bag</span><span class="cart-count" data-cart-count>0</span></a>
          </div>
        </div>
      </header>
      <div class="search-panel" role="dialog" aria-modal="true" aria-label="Search">
        <button class="icon-btn search-panel__close" type="button" data-search-close>${ICONS.close}<span class="visually-hidden">Close search</span></button>
        <form action="/shop" method="get" role="search">
          <label class="eyebrow" for="search-q">Search the collection</label>
          <input id="search-q" name="q" type="search" placeholder="Bags, silk, black…" autocomplete="off">
        </form>
      </div>`;

    const toggle = mount.querySelector(".menu-toggle");
    const navEl = mount.querySelector(".site-nav");
    toggle.addEventListener("click", () => {
      const open = navEl.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(open));
    });

    const panel = mount.querySelector(".search-panel");
    mount.querySelector("[data-search-open]").addEventListener("click", () => {
      panel.classList.add("is-open");
      panel.querySelector("input").focus();
    });
    const closeSearch = () => panel.classList.remove("is-open");
    mount.querySelector("[data-search-close]").addEventListener("click", closeSearch);
    document.addEventListener("keydown", (e) => e.key === "Escape" && closeSearch());

    updateCartCount();
  }

  function renderFooter(settings) {
    const mount = document.getElementById("site-footer");
    if (!mount) return;
    const categories = (settings.categories || [])
      .map((c) => `<li><a href="/shop?category=${encodeURIComponent(c)}">${esc(c)}</a></li>`).join("");
    const contact = [
      settings.instagramUrl ? `<li><a href="${esc(settings.instagramUrl)}" target="_blank" rel="noopener">Instagram ${esc(settings.instagramHandle)}</a></li>` : "",
      settings.whatsappNumber ? `<li><a href="https://wa.me/${esc(settings.whatsappNumber)}" target="_blank" rel="noopener">WhatsApp</a></li>` : "",
      settings.email ? `<li><a href="mailto:${esc(settings.email)}">${esc(settings.email)}</a></li>` : "",
      `<li><a href="/contact">Contact page</a></li>`,
    ].join("");

    mount.innerHTML = `
      <footer class="site-footer">
        <div class="wrap">
          <div class="site-footer__top">
            <div class="site-footer__about">
              <img src="/images/brand/lday-logo-white.png" alt="${esc(settings.shopName)}" width="902" height="384" loading="lazy">
              <p>${esc(settings.tagline)}</p>
            </div>
            <div><h4>Shop</h4><ul><li><a href="/shop">All pieces</a></li>${categories}</ul></div>
            <div><h4>Information</h4><ul>
              <li><a href="/about">Our story</a></li>
              <li><a href="/shipping-returns">Shipping &amp; returns</a></li>
              <li><a href="/privacy">Privacy policy</a></li>
            </ul></div>
            <div><h4>Connect</h4><ul>${contact}</ul></div>
          </div>
          <div class="site-footer__bottom">
            <span>© ${new Date().getFullYear()} ${esc(settings.shopName)}</span>
            <span>${esc(settings.tagline)}</span>
          </div>
        </div>
      </footer>`;
  }

  function updateCartCount() {
    const n = cart.count();
    document.querySelectorAll("[data-cart-count]").forEach((el) => {
      el.textContent = String(n);
    });
  }

  async function pruneCart() {
    const items = cart.read();
    if (!items.length) return;
    try {
      const found = await api(`/api/products?ids=${items.map((i) => encodeURIComponent(i.id)).join(",")}`);
      const known = new Set(found.map((p) => p.id));
      const kept = items.filter((i) => known.has(i.id));
      if (kept.length !== items.length) cart.write(kept);
    } catch {
      /* keep the bag as is when offline */
    }
  }

  document.addEventListener("cart:change", updateCartCount);
  pruneCart();
  window.addEventListener("storage", (e) => e.key === CART_KEY && updateCartCount());

  const ready = getSettings()
    .catch(() => ({ shopName: "L.DAY", tagline: "", categories: [], currency: "IDR", locale: "id-ID" }))
    .then((settings) => {
      renderHeader(settings);
      renderFooter(settings);
      return { settings, money: moneyFormatter(settings) };
    });

  window.LDAY = { api, esc, cart, ready, productCard, priceHtml, mediaHtml, skeletons, toast, isPurchasable };
})();
