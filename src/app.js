const path = require("node:path");
const express = require("express");
const { Store } = require("./store");
const { createAuth } = require("./auth");
const { publicRoutes } = require("./routes/public");
const { adminRoutes } = require("./routes/admin");

const PAGES = {
  "/": "index.html",
  "/shop": "shop.html",
  "/product/:slug": "product.html",
  "/cart": "cart.html",
  "/about": "about.html",
  "/contact": "contact.html",
  "/shipping-returns": "shipping-returns.html",
  "/privacy": "privacy.html",
  "/admin": "admin/index.html",
};

const CSP = [
  "default-src 'self'",
  "img-src 'self' data:",
  "style-src 'self' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "script-src 'self'",
  "connect-src 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

function createApp(config) {
  const store = new Store(config);
  const auth = createAuth(config);
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  app.use((req, res, next) => {
    res.setHeader("Content-Security-Policy", CSP);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("X-Frame-Options", "DENY");
    next();
  });

  app.use("/api", publicRoutes(store));
  app.use("/api/admin", adminRoutes({ store, auth, ...config }));
  app.use("/api", (req, res) => res.status(404).json({ error: "Not found" }));

  app.use("/uploads", express.static(config.uploadDir, { maxAge: "30d", immutable: true, index: false }));
  app.use(express.static(config.publicDir, { index: false, redirect: false }));

  for (const [route, file] of Object.entries(PAGES)) {
    app.get(route, (req, res) => {
      if (route.startsWith("/admin")) res.setHeader("Cache-Control", "no-store");
      res.sendFile(path.join(config.publicDir, file));
    });
  }

  app.use((req, res) => res.status(404).sendFile(path.join(config.publicDir, "404.html")));

  app.use((err, req, res, next) => {
    console.error(err);
    if (res.headersSent) return next(err);
    res.status(500).json({ error: "Something went wrong." });
  });

  return { app, store };
}

module.exports = { createApp };
