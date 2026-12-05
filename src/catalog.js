const SORTERS = {
  "price-asc": (a, b) => a.price - b.price,
  "price-desc": (a, b) => b.price - a.price,
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
};

function isVisible(p) {
  return p.status !== "draft";
}

function listProducts(products, { category, q, featured, ids, sort, limit } = {}) {
  let items = products.filter(isVisible);

  if (typeof ids === "string" && ids) {
    const wanted = new Set(ids.split(",").slice(0, 100));
    items = items.filter((p) => wanted.has(p.id));
  }
  if (typeof category === "string" && category) items = items.filter((p) => p.category === category);
  if (featured === "true" || featured === true) items = items.filter((p) => p.featured);
  if (typeof q === "string" && q.trim()) {
    const needle = q.trim().toLowerCase().slice(0, 80);
    items = items.filter((p) =>
      [p.name, p.brand, p.category, p.color, p.description].some((f) => f && f.toLowerCase().includes(needle)));
  }

  items = [...items].sort(SORTERS[sort] || SORTERS.newest);
  if (sort !== "price-asc" && sort !== "price-desc") {
    items.sort((a, b) => (a.status === "sold") - (b.status === "sold"));
  }

  const max = Math.min(Number(limit) || 200, 200);
  return items.slice(0, max);
}

function findProduct(products, slug) {
  return products.find((p) => p.slug === slug && isVisible(p)) || null;
}

module.exports = { listProducts, findProduct, isVisible, SORTS: Object.keys(SORTERS) };
