(async function () {
  "use strict";
  const { api, esc, ready, productCard, skeletons } = window.LDAY;

  const grid = document.getElementById("new-in");
  grid.innerHTML = skeletons(4);

  const { settings, money } = await ready;

  document.querySelector("[data-tagline]").textContent = settings.tagline || "";
  if (settings.instagramUrl) document.querySelector("[data-ig-link]").href = settings.instagramUrl;
  if (settings.instagramHandle) document.querySelector("[data-ig-handle]").textContent = settings.instagramHandle;

  if (settings.heroImage) {
    const img = document.createElement("img");
    img.className = "hero__media";
    img.src = settings.heroImage;
    img.alt = "";
    document.getElementById("hero").prepend(img);
  }

  document.getElementById("categories").innerHTML = (settings.categories || [])
    .map((c) => `
      <a class="category-tile" href="/shop?category=${encodeURIComponent(c)}">
        <span><span class="eyebrow">Shop</span><h3>${esc(c)}</h3></span>
      </a>`)
    .join("");

  try {
    let products = await api("/api/products?featured=true&limit=8");
    if (products.length < 4) products = await api("/api/products?limit=8");
    grid.innerHTML = products.length
      ? products.map((p) => productCard(p, money)).join("")
      : `<p class="empty">New pieces are coming soon.</p>`;
  } catch {
    grid.innerHTML = `<p class="empty">The collection could not be loaded. Please refresh the page.</p>`;
  }
})();
