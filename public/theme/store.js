/* L.DAY storefront behaviour: bag in localStorage, product gallery and tabs, and WhatsApp ordering. */
(function () {
  "use strict";

  const CART_KEY = "lday_cart_v1";
  const configEl = document.getElementById("lday-config");
  const config = configEl ? JSON.parse(configEl.textContent) : {};

  const esc = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  let fmt;
  try {
    fmt = new Intl.NumberFormat(config.locale || "en-US", {
      style: "currency",
      currency: config.currency || "USD",
      maximumFractionDigits: config.currency === "IDR" ? 0 : 2,
    });
  } catch {
    fmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
  }
  const money = (n) => fmt.format(Number(n) || 0);

  async function api(path) {
    const res = await fetch(path, { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`Request failed (${res.status})`);
    return res.json();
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
      document.dispatchEvent(new CustomEvent("lday:cart:change"));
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
      this.write(this.read()
        .map((i) => (i.id === id ? { ...i, qty: Math.max(0, Math.min(qty, max || 99)) } : i))
        .filter((i) => i.qty > 0));
    },
    remove(id) {
      this.write(this.read().filter((i) => i.id !== id));
    },
  };

  const isPurchasable = (p) => p.status === "available" && p.stock > 0;

  function updateCount() {
    const n = cart.count();
    document.querySelectorAll("cart-count").forEach((el) => {
      el.setAttribute("data-cart-count", String(n));
      el.textContent = n >= 10 ? "9+" : String(n);
    });
    document.dispatchEvent(new CustomEvent("theme:cart:change", { detail: { cartCount: n }, bubbles: true }));
  }

  let toastTimer;
  function toast(message) {
    let el = document.querySelector(".lday-toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "lday-toast body-small";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = message;
    requestAnimationFrame(() => el.classList.add("is-visible"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-visible"), 2600);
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

  function initProduct() {
    const button = document.querySelector("[data-add-to-bag]");
    const viewBag = document.querySelector("[data-view-bag]");
    if (!button) return;
    const id = button.dataset.addToBag;
    const stock = Number(button.dataset.stock) || 1;
    const label = button.querySelector(".btn__text");

    const render = () => {
      const line = cart.read().find((i) => i.id === id);
      const full = Boolean(line && line.qty >= stock);
      button.disabled = full;
      label.textContent = full ? "In your bag" : "Add to bag";
      if (viewBag) viewBag.hidden = !line;
    };
    button.addEventListener("click", () => {
      cart.add(id, stock);
      toast(`${button.dataset.name} was added to your bag`);
    });
    document.addEventListener("lday:cart:change", render);
    render();
  }

  function initGallery() {
    const gallery = document.querySelector("[data-gallery]");
    if (!gallery) return;
    const slides = [...gallery.querySelectorAll("[data-slide]")];
    const thumbs = [...gallery.querySelectorAll("[data-thumb]")];
    thumbs.forEach((thumb) => {
      thumb.addEventListener("click", (e) => {
        e.preventDefault();
        const index = Number(thumb.dataset.thumb);
        slides.forEach((s, i) => {
          s.classList.toggle("media--active", i === index);
          s.classList.toggle("media--hidden", i !== index);
        });
        thumbs.forEach((t, i) => {
          t.setAttribute("aria-current", String(i === index));
          t.parentElement.classList.toggle("is-active", i === index);
        });
        const slide = slides[index];
        if (slide) slide.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
      });
    });
  }

  function initTabs() {
    document.querySelectorAll("[data-tabs]").forEach((tabs) => {
      const links = [...tabs.querySelectorAll(".tab-link")];
      const panels = [...tabs.querySelectorAll(".tab-content")];
      const select = (index) => {
        links.forEach((l, i) => {
          l.classList.toggle("current", i === index);
          l.setAttribute("aria-selected", String(i === index));
        });
        panels.forEach((p, i) => p.classList.toggle("current", i === index));
      };
      links.forEach((link, i) => {
        link.addEventListener("click", () => select(i));
        link.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            select(i);
          }
        });
      });
    });
  }

  // theme.js measures the header once, before the logo and web fonts settle.
  function initHeaderHeight() {
    const header = document.querySelector("[data-header-height]");
    if (!header || !("ResizeObserver" in window)) return;
    new ResizeObserver(() => {
      document.documentElement.style.setProperty("--header-height", `${header.offsetHeight}px`);
    }).observe(header);
  }

  function initAutoSubmit() {
    document.querySelectorAll("[data-auto-submit]").forEach((el) => {
      el.addEventListener("change", () => el.form && el.form.submit());
    });
  }

  function initBag() {
    const root = document.querySelector("[data-bag]");
    if (!root) return;
    const els = {
      empty: root.querySelector("[data-bag-empty]"),
      filled: root.querySelector("[data-bag-filled]"),
      loading: root.querySelector("[data-bag-loading]"),
      items: root.querySelector("[data-bag-items]"),
      total: root.querySelector("[data-bag-total]"),
      actions: root.querySelector("[data-bag-actions]"),
      note: root.querySelector("[data-bag-note]"),
      name: root.querySelector("#order-name"),
      message: root.querySelector("#order-note"),
    };
    let products = new Map();

    async function load() {
      const ids = cart.read().map((i) => i.id);
      if (!ids.length) {
        products = new Map();
        return;
      }
      const list = await api(`/api/products?ids=${ids.map(encodeURIComponent).join(",")}`);
      products = new Map(list.map((p) => [p.id, p]));
    }

    function lines() {
      return cart.read().map((l) => ({ ...l, product: products.get(l.id) })).filter((l) => l.product);
    }

    function orderMessage(orderable, total) {
      const rows = orderable.map((l, i) => {
        const p = l.product;
        const brand = p.brand ? `${p.brand} – ` : "";
        return `${i + 1}. ${brand}${p.name}\n   Qty ${l.qty} × ${money(p.price)}\n   ${location.origin}/product/${p.slug}`;
      });
      const name = els.name.value.trim();
      const note = els.message.value.trim();
      return [
        `Hello ${config.shopName}, I would like to order:`,
        "",
        ...rows,
        "",
        `Total: ${money(total)}`,
        name ? `Name: ${name}` : "",
        note ? `Note: ${note}` : "",
        "",
        "Please confirm availability, shipping and payment details. Thank you!",
      ].filter((line, i, arr) => line !== "" || arr[i - 1] !== "").join("\n");
    }

    function itemHtml(l) {
      const p = l.product;
      const ok = isPurchasable(p);
      const qty = Math.min(l.qty, Math.max(p.stock, 1));
      const url = `/product/${encodeURIComponent(p.slug)}`;
      const image = p.images && p.images[0]
        ? `<figure class="image-wrapper image-wrapper--cover lazy-image"><img src="${esc(p.images[0])}" alt="${esc(p.name)}" loading="lazy" class="fit-cover"></figure>`
        : `<figure class="image-wrapper image-wrapper--cover lazy-image lday-placeholder" aria-hidden="true"><span>L.DAY</span></figure>`;
      const options = [["Brand", p.brand], ["Size", p.size], ["Condition", p.condition]]
        .filter(([, v]) => v)
        .map(([k, v]) => `<p class="cart__item__selected-options"><strong>${k}:</strong> <span>${esc(v)}</span></p>`).join("");
      const quantity = ok && p.stock > 1
        ? `<div class="lday-qty" role="group" aria-label="Quantity">
             <button type="button" data-dec="${esc(p.id)}" aria-label="Decrease quantity">−</button>
             <span>${qty}</span>
             <button type="button" data-inc="${esc(p.id)}" aria-label="Increase quantity"${qty >= p.stock ? " disabled" : ""}>+</button>
           </div>`
        : "";
      return `
        <div class="cart__item${ok ? "" : " lday-is-sold"}">
          <div class="cart__item__image"><a href="${url}">${image}</a></div>
          <div class="cart__item__content">
            <div class="cart__item__content-inner">
              <p class="cart__item__title"><a href="${url}">${esc(p.name)}</a></p>
              <div class="cart__item__meta">${options}</div>
              ${ok ? "" : `<p class="lday-notice body-small">This piece is ${p.status === "reserved" ? "reserved" : "sold"} and won't be included in your order.</p>`}
              ${quantity}
              <button type="button" class="cart__item__remove lday-link-btn" data-remove="${esc(p.id)}">Remove</button>
            </div>
            <div class="cart__item__price">${ok ? esc(money(p.price * qty)) : ""}</div>
          </div>
        </div>`;
    }

    function render() {
      els.loading.hidden = true;
      const all = lines();
      if (!all.length) {
        els.empty.hidden = false;
        els.filled.hidden = true;
        return;
      }
      els.empty.hidden = true;
      els.filled.hidden = false;

      const orderable = all.filter((l) => isPurchasable(l.product))
        .map((l) => ({ ...l, qty: Math.min(l.qty, l.product.stock) }));
      const total = orderable.reduce((sum, l) => sum + l.product.price * l.qty, 0);

      els.items.innerHTML = all.map(itemHtml).join("");
      els.total.textContent = money(total);

      if (config.whatsappNumber) {
        els.actions.innerHTML = `
          <fieldset class="cart__buttons__fieldset">
            <button type="button" class="btn btn--full btn--primary btn--solid cart__checkout" data-order${orderable.length ? "" : " disabled"}>Order via WhatsApp</button>
          </fieldset>`;
        els.note.textContent = "WhatsApp opens with your order ready to send. We reply to confirm availability, shipping cost and payment.";
      } else {
        els.actions.innerHTML = config.instagramUrl
          ? `<fieldset class="cart__buttons__fieldset"><a class="btn btn--full btn--primary btn--solid cart__checkout" href="${esc(config.instagramUrl)}" target="_blank" rel="noopener">Message us on Instagram</a></fieldset>`
          : "";
        els.note.textContent = "Online ordering is being set up. Please message us with the pieces you'd like.";
      }
      if (orderable.length < all.length) els.note.textContent += " Sold or reserved pieces are left out of the order.";

      const orderBtn = els.actions.querySelector("[data-order]");
      if (orderBtn) {
        orderBtn.addEventListener("click", () => {
          const text = orderMessage(orderable, total);
          window.open(`https://wa.me/${config.whatsappNumber}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
        });
      }
    }

    root.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      const { inc, dec, remove } = btn.dataset;
      if (remove) cart.remove(remove);
      const id = inc || dec;
      if (id) {
        const line = cart.read().find((i) => i.id === id);
        const p = products.get(id);
        if (line && p) cart.setQty(id, line.qty + (inc ? 1 : -1), p.stock);
      }
    });
    document.addEventListener("lday:cart:change", render);

    load()
      .then(() => {
        const known = cart.read().filter((i) => products.has(i.id));
        if (known.length !== cart.read().length) cart.write(known);
        render();
      })
      .catch(() => {
        els.loading.textContent = "Your bag could not be loaded. Please refresh the page.";
      });
  }

  document.addEventListener("lday:cart:change", updateCount);
  window.addEventListener("storage", (e) => e.key === CART_KEY && updateCount());

  const start = () => {
    updateCount();
    initHeaderHeight();
    initProduct();
    initGallery();
    initTabs();
    initAutoSubmit();
    initBag();
    if (!document.querySelector("[data-bag]")) pruneCart();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
