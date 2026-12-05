const path = require("node:path");
const express = require("express");
const { Store } = require("./store");
const { createAuth } = require("./auth");
const { publicRoutes } = require("./routes/public");
const { adminRoutes } = require("./routes/admin");
const views = require("./views/pages");

const PAGES = {
  "/": (store) => views.home(store),
  "/shop": (store, req) => views.shop(store, req.query),
  "/product/:slug": (store, req) => views.product(store, req.params.slug),
  "/cart": (store) => views.cart(store),
  "/about": (store) => views.about(store),
  "/contact": (store) => views.contact(store),
  "/shipping-returns": (store) => views.shipping(store),
  "/privacy": (store) => views.privacy(store),
};

// The storefront theme relies on inline style attributes, so styles allow 'unsafe-inline'; scripts stay 'self' only.
const CSP = [
  "default-src 'self'",
  "img-src 'self' data:",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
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

  app.get("/admin", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.sendFile(path.join(config.publicDir, "admin", "index.html"));
  });

  for (const [route, render] of Object.entries(PAGES)) {
    app.get(route, (req, res) => {
      const html = render(store, req);
      if (html === null) return res.status(404).type("html").send(views.notFound(store));
      res.type("html").send(html);
    });
  }

  app.use((req, res) => res.status(404).type("html").send(views.notFound(store)));

  app.use((err, req, res, next) => {
    console.error(err);
    if (res.headersSent) return next(err);
    res.status(500).json({ error: "Something went wrong." });
  });

  return { app, store };
}

module.exports = { createApp };
