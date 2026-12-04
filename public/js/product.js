(async function () {
  "use strict";
  const { api, esc, cart, ready, productCard, priceHtml, isPurchasable, toast } = window.LDAY;

  const root = document.getElementById("product-root");
  const slug = decodeURIComponent(location.pathname.split("/").filter(Boolean)[1] || "");
  const { settings, money } = await ready;

  let product;
  try {
    product = await api(`/api/products/${encodeURIComponent(slug)}`);
  } catch (err) {
    root.innerHTML = `
      <div class="empty">
        <h2>${err.status === 404 ? "This piece is no longer available" : "Something went wrong"}</h2>
        <p>${err.status === 404 ? "It may have found a new home. Explore the rest of the collection." : "Please refresh the page and try again."}</p>
        <a class="btn btn--ghost" href="/shop">Back to shop</a>
      </div>`;
    return;
  }

  document.title = `${product.name} | ${settings.shopName}`;
  const meta = document.querySelector('meta[name="description"]');
  if (meta) meta.content = (product.description || product.name).slice(0, 160);

  document.getElementById("breadcrumbs").innerHTML = `
    <a href="/">Home</a> / <a href="/shop">Shop</a> /
    <a href="/shop?category=${encodeURIComponent(product.category)}">${esc(product.category)}</a>`;

  const images = product.images || [];
  const specs = [
    ["Brand", product.brand],
    ["Category", product.category],
    ["Condition", product.condition],
    ["Size", product.size],
    ["Colour", product.color],
  ].filter(([, v]) => v);

  root.innerHTML = `
    <div class="pdp">
      <div class="gallery">
        <div class="gallery__main" id="gallery-main">
          ${images.length ? `<img src="${esc(images[0])}" alt="${esc(product.name)}">` : `<div class="placeholder" aria-hidden="true">L.DAY</div>`}
        </div>
        ${images.length > 1 ? `
          <div class="gallery__thumbs" id="gallery-thumbs">
            ${images.map((src, i) => `
              <button type="button" data-index="${i}" aria-current="${i === 0}" aria-label="Show image ${i + 1}">
                <img src="${esc(src)}" alt="" loading="lazy">
              </button>`).join("")}
          </div>` : ""}
      </div>

      <div class="pdp__info">
        ${product.brand ? `<p class="pdp__brand">${esc(product.brand)}</p>` : ""}
        <h1 class="pdp__name">${esc(product.name)}</h1>
        <div class="pdp__price">${priceHtml(product, money)}</div>
        ${specs.length ? `<dl class="specs">${specs.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>` : ""}
        <div class="pdp__actions" id="pdp-actions"></div>
        ${product.description ? `<p class="pdp__desc">${esc(product.description)}</p>` : ""}
      </div>
    </div>`;

  const thumbs = document.getElementById("gallery-thumbs");
  if (thumbs) {
    thumbs.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-index]");
      if (!btn) return;
      const i = Number(btn.dataset.index);
      document.querySelector("#gallery-main img").src = images[i];
      thumbs.querySelectorAll("button").forEach((b) => b.setAttribute("aria-current", String(b === btn)));
    });
  }

  const actions = document.getElementById("pdp-actions");
  const askHref = settings.whatsappNumber
    ? `https://wa.me/${settings.whatsappNumber}?text=${encodeURIComponent(`Hi ${settings.shopName}, I'm interested in "${product.name}" – ${location.href}`)}`
    : settings.instagramUrl;

  function renderActions() {
    const inCart = cart.read().find((i) => i.id === product.id);
    if (isPurchasable(product)) {
      const full = inCart && inCart.qty >= product.stock;
      actions.innerHTML = `
        <button class="btn btn--block" type="button" id="add-to-cart" ${full ? "disabled" : ""}>
          ${full ? "In your bag" : "Add to bag"}
        </button>
        ${inCart ? `<a class="btn btn--ghost btn--block" href="/cart">View bag &amp; order</a>` : ""}
        ${askHref ? `<a class="link-underline" href="${esc(askHref)}" target="_blank" rel="noopener">Ask us about this piece</a>` : ""}`;
      const add = document.getElementById("add-to-cart");
      if (add && !full) {
        add.addEventListener("click", () => {
          cart.add(product.id, product.stock);
          toast(`${product.name} was added to your bag`);
          renderActions();
        });
      }
    } else {
      const label = product.status === "reserved" ? "Reserved" : "Sold";
      const message = product.status === "reserved"
        ? "This piece is currently reserved for another client. Message us to join the waiting list."
        : "This piece has found a new home. Follow us to see new arrivals first.";
      actions.innerHTML = `
        <button class="btn btn--block" type="button" disabled>${label}</button>
        <p class="notice">${message}</p>
        ${askHref ? `<a class="btn btn--ghost btn--block" href="${esc(askHref)}" target="_blank" rel="noopener">Message us</a>` : ""}`;
    }
  }
  renderActions();
  document.addEventListener("cart:change", renderActions);

  try {
    const others = (await api(`/api/products?category=${encodeURIComponent(product.category)}&limit=5`))
      .filter((p) => p.id !== product.id)
      .slice(0, 4);
    if (others.length) {
      document.getElementById("related").innerHTML = others.map((p) => productCard(p, money)).join("");
      document.getElementById("related-link").href = `/shop?category=${encodeURIComponent(product.category)}`;
      document.getElementById("related-section").hidden = false;
    }
  } catch {
    /* related products are optional */
  }
})();
