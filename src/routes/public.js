const express = require("express");

const PUBLIC_SETTINGS = [
  "shopName", "tagline", "announcement", "whatsappNumber", "instagramUrl",
  "instagramHandle", "email", "currency", "locale", "categories", "heroImage", "aboutText",
];

function publicProduct(p) {
  const { createdAt, updatedAt, ...rest } = p;
  return { ...rest, createdAt };
}

function isVisible(p) {
  return p.status !== "draft";
}

function publicRoutes(store) {
  const router = express.Router();

  router.get("/settings", (req, res) => {
    const out = {};
    for (const key of PUBLIC_SETTINGS) out[key] = store.settings[key];
    res.json(out);
  });

  router.get("/products", (req, res) => {
    const { category, q, featured, ids, sort, limit } = req.query;
    let items = store.products.filter(isVisible);

    if (typeof ids === "string" && ids) {
      const wanted = new Set(ids.split(",").slice(0, 100));
      items = items.filter((p) => wanted.has(p.id));
    }
    if (typeof category === "string" && category) items = items.filter((p) => p.category === category);
    if (featured === "true") items = items.filter((p) => p.featured);
    if (typeof q === "string" && q.trim()) {
      const needle = q.trim().toLowerCase().slice(0, 80);
      items = items.filter((p) =>
        [p.name, p.brand, p.category, p.color, p.description].some((f) => f && f.toLowerCase().includes(needle)));
    }

    const sorters = {
      "price-asc": (a, b) => a.price - b.price,
      "price-desc": (a, b) => b.price - a.price,
      newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    };
    items = [...items].sort(sorters[sort] || sorters.newest);
    if (sort !== "price-asc" && sort !== "price-desc") {
      items.sort((a, b) => (a.status === "sold") - (b.status === "sold"));
    }

    const max = Math.min(Number(limit) || 200, 200);
    res.json(items.slice(0, max).map(publicProduct));
  });

  router.get("/products/:slug", (req, res) => {
    const product = store.products.find((p) => p.slug === req.params.slug && isVisible(p));
    if (!product) return res.status(404).json({ error: "Product not found" });
    res.json(publicProduct(product));
  });

  return router;
}

module.exports = { publicRoutes };
