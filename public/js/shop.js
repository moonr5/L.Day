(async function () {
  "use strict";
  const { api, esc, ready, productCard, skeletons } = window.LDAY;

  const grid = document.getElementById("products");
  const chips = document.getElementById("category-chips");
  const sortSelect = document.getElementById("sort");
  const title = document.getElementById("shop-title");

  const { settings, money } = await ready;
  const params = new URLSearchParams(location.search);
  const state = {
    category: params.get("category") || "",
    q: params.get("q") || "",
    sort: params.get("sort") || "newest",
  };
  sortSelect.value = state.sort;

  function renderChips() {
    const all = ["", ...(settings.categories || [])];
    chips.innerHTML = all
      .map((c) => `<button class="chip" type="button" data-category="${esc(c)}" aria-pressed="${c === state.category}">${esc(c || "All")}</button>`)
      .join("");
  }

  function syncUrl() {
    const next = new URLSearchParams();
    if (state.category) next.set("category", state.category);
    if (state.q) next.set("q", state.q);
    if (state.sort !== "newest") next.set("sort", state.sort);
    const qs = next.toString();
    history.replaceState(null, "", qs ? `/shop?${qs}` : "/shop");
  }

  async function load() {
    title.textContent = state.q ? `Results for “${state.q}”` : state.category || "Shop all";
    document.title = `${state.category || "Shop"} | ${settings.shopName}`;
    grid.innerHTML = skeletons(8);
    const query = new URLSearchParams({ sort: state.sort });
    if (state.category) query.set("category", state.category);
    if (state.q) query.set("q", state.q);
    try {
      const products = await api(`/api/products?${query}`);
      grid.innerHTML = products.length
        ? products.map((p) => productCard(p, money)).join("")
        : `<div class="empty"><h2>Nothing here yet</h2><p>New pieces arrive regularly – check back soon or browse all pieces.</p><a class="btn btn--ghost" href="/shop">View all pieces</a></div>`;
    } catch {
      grid.innerHTML = `<p class="empty">The collection could not be loaded. Please refresh the page.</p>`;
    }
  }

  chips.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-category]");
    if (!btn) return;
    state.category = btn.dataset.category;
    state.q = "";
    renderChips();
    syncUrl();
    load();
  });

  sortSelect.addEventListener("change", () => {
    state.sort = sortSelect.value;
    syncUrl();
    load();
  });

  renderChips();
  load();
})();
