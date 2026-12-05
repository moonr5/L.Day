const express = require("express");
const { listProducts, findProduct } = require("../catalog");

const PUBLIC_SETTINGS = [
  "shopName", "tagline", "announcement", "whatsappNumber", "instagramUrl",
  "instagramHandle", "email", "currency", "locale", "categories", "heroImage", "aboutText",
];

function publicProduct(p) {
  const { createdAt, updatedAt, ...rest } = p;
  return { ...rest, createdAt };
}

function publicRoutes(store) {
  const router = express.Router();

  router.get("/settings", (req, res) => {
    const out = {};
    for (const key of PUBLIC_SETTINGS) out[key] = store.settings[key];
    res.json(out);
  });

  router.get("/products", (req, res) => {
    res.json(listProducts(store.products, req.query).map(publicProduct));
  });

  router.get("/products/:slug", (req, res) => {
    const product = findProduct(store.products, req.params.slug);
    if (!product) return res.status(404).json({ error: "Product not found" });
    res.json(publicProduct(product));
  });

  return router;
}

module.exports = { publicRoutes };
