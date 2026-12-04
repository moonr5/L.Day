const path = require("node:path");

const root = path.resolve(__dirname, "..");

function resolveDir(value, fallback) {
  return path.resolve(root, value || fallback);
}

module.exports = {
  root,
  port: Number(process.env.PORT) || 3000,
  isProduction: process.env.NODE_ENV === "production",
  adminPassword: process.env.ADMIN_PASSWORD || "",
  dataDir: resolveDir(process.env.DATA_DIR, "data"),
  uploadDir: resolveDir(process.env.UPLOAD_DIR, "uploads"),
  publicDir: path.join(root, "public"),
  seedFile: path.join(root, "data", "seed.json"),
  sessionTtlMs: 1000 * 60 * 60 * 12,
  maxUploadBytes: 8 * 1024 * 1024,
  maxUploadFiles: 10,
};
