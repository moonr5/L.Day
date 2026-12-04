const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const express = require("express");
const multer = require("multer");
const { ValidationError, validateProduct, validateSettings, slugify } = require("../validate");

const IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

function uniqueSlug(base, products, ownId) {
  const root = base || "item";
  let slug = root;
  for (let n = 2; products.some((p) => p.slug === slug && p.id !== ownId); n += 1) slug = `${root}-${n}`;
  return slug;
}

function adminRoutes({ store, auth, uploadDir, maxUploadBytes, maxUploadFiles }) {
  const router = express.Router();
  fs.mkdirSync(uploadDir, { recursive: true });

  const upload = multer({
    storage: multer.diskStorage({
      destination: uploadDir,
      filename: (req, file, cb) => cb(null, `${crypto.randomBytes(16).toString("hex")}.${IMAGE_TYPES[file.mimetype]}`),
    }),
    limits: { fileSize: maxUploadBytes, files: maxUploadFiles },
    fileFilter: (req, file, cb) => cb(null, Boolean(IMAGE_TYPES[file.mimetype])),
  });

  function removeUnusedUploads(urls, data) {
    const inUse = new Set([data.settings.heroImage, ...data.products.flatMap((p) => p.images)]);
    for (const url of urls) {
      if (inUse.has(url)) continue;
      fs.promises.unlink(path.join(uploadDir, path.basename(url))).catch(() => {});
    }
  }

  router.post("/login", express.json({ limit: "10kb" }), auth.login);
  router.post("/logout", auth.logout);
  router.get("/session", auth.status);

  router.use(auth.requireAdmin);
  router.use(express.json({ limit: "200kb" }));

  router.get("/products", (req, res) => {
    res.json([...store.products].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
  });

  router.post("/products", async (req, res, next) => {
    try {
      const fields = validateProduct(req.body || {}, store.settings);
      const product = await store.update((data) => {
        const now = new Date().toISOString();
        const created = {
          id: crypto.randomUUID(),
          slug: uniqueSlug(slugify(req.body.slug || fields.name), data.products),
          ...fields,
          createdAt: now,
          updatedAt: now,
        };
        data.products.push(created);
        return created;
      });
      res.status(201).json(product);
    } catch (err) {
      next(err);
    }
  });

  router.put("/products/:id", async (req, res, next) => {
    try {
      const fields = validateProduct(req.body || {}, store.settings);
      let previousImages = [];
      const product = await store.update((data) => {
        const existing = data.products.find((p) => p.id === req.params.id);
        if (!existing) return null;
        previousImages = existing.images;
        const slug = req.body.slug ? uniqueSlug(slugify(req.body.slug), data.products, existing.id) : existing.slug;
        Object.assign(existing, fields, { slug, updatedAt: new Date().toISOString() });
        return existing;
      });
      if (!product) return res.status(404).json({ error: "Product not found" });
      removeUnusedUploads(previousImages, store.data);
      res.json(product);
    } catch (err) {
      next(err);
    }
  });

  router.delete("/products/:id", async (req, res, next) => {
    try {
      const removed = await store.update((data) => {
        const i = data.products.findIndex((p) => p.id === req.params.id);
        return i === -1 ? null : data.products.splice(i, 1)[0];
      });
      if (!removed) return res.status(404).json({ error: "Product not found" });
      removeUnusedUploads(removed.images, store.data);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.post("/uploads", (req, res, next) => {
    upload.array("images", maxUploadFiles)(req, res, (err) => {
      if (err) return next(err);
      const files = req.files || [];
      if (!files.length) return res.status(400).json({ error: "Upload JPG, PNG, WEBP or AVIF images." });
      res.status(201).json({ urls: files.map((f) => `/uploads/${f.filename}`) });
    });
  });

  router.get("/settings", (req, res) => res.json(store.settings));

  router.put("/settings", async (req, res, next) => {
    try {
      const settings = validateSettings(req.body || {});
      const previousHero = store.settings.heroImage;
      await store.update((data) => {
        data.settings = settings;
      });
      if (previousHero) removeUnusedUploads([previousHero], store.data);
      res.json(settings);
    } catch (err) {
      next(err);
    }
  });

  router.use((err, req, res, next) => {
    if (err instanceof ValidationError) return res.status(400).json({ error: "Please fix the highlighted fields.", fields: err.errors });
    if (err instanceof multer.MulterError) {
      const message = err.code === "LIMIT_FILE_SIZE" ? "Each image must be under 8 MB." : err.message;
      return res.status(400).json({ error: message });
    }
    next(err);
  });

  return router;
}

module.exports = { adminRoutes };
