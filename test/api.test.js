const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createApp } = require("../src/app");

const root = path.join(__dirname, "..");
const PASSWORD = "test-password-123";
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

let server;
let base;
let tmp;
let cookie = "";

async function call(method, url, { body, headers = {}, admin = false, form } = {}) {
  const h = { ...headers };
  if (admin) {
    h.cookie = cookie;
    h["X-LDAY-Admin"] = "1";
  }
  let payload = form;
  if (body !== undefined) {
    h["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(base + url, { method, headers: h, body: payload });
  const type = res.headers.get("content-type") || "";
  const data = type.includes("json") ? await res.json() : await res.text();
  return { status: res.status, data, headers: res.headers };
}

before(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lday-test-"));
  const { app } = createApp({
    adminPassword: PASSWORD,
    isProduction: false,
    sessionTtlMs: 60_000,
    dataDir: path.join(tmp, "data"),
    uploadDir: path.join(tmp, "uploads"),
    publicDir: path.join(root, "public"),
    seedFile: path.join(root, "data", "seed.json"),
    maxUploadBytes: 1024 * 1024,
    maxUploadFiles: 5,
  });
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});

test("public settings and products come from the seed", async () => {
  const settings = await call("GET", "/api/settings");
  assert.equal(settings.status, 200);
  assert.equal(settings.data.shopName, "L.DAY");
  assert.ok(Array.isArray(settings.data.categories));

  const products = await call("GET", "/api/products");
  assert.equal(products.status, 200);
  assert.ok(products.data.length > 0);
  assert.ok(products.data.every((p) => p.status !== "draft"));
  assert.equal(products.data.at(-1).status, "sold", "sold pieces are listed last");
});

test("every storefront page is served with security headers", async () => {
  for (const url of ["/", "/shop", "/product/sample-silk-scarf", "/cart", "/about", "/contact", "/shipping-returns", "/privacy", "/admin"]) {
    const res = await call("GET", url);
    assert.equal(res.status, 200, url);
    assert.match(res.data, /<!doctype html>/i, url);
    assert.match(res.headers.get("content-security-policy"), /script-src 'self'/);
    assert.equal(res.headers.get("x-frame-options"), "DENY");
  }
  for (const url of ["/no-such-page", "/product/no-such-piece"]) {
    const missing = await call("GET", url);
    assert.equal(missing.status, 404, url);
    assert.match(missing.data, /Page not found/, url);
  }
  const api404 = await call("GET", "/api/nothing");
  assert.equal(api404.status, 404);
  assert.equal(api404.data.error, "Not found");
});

test("admin endpoints require a session", async () => {
  assert.equal((await call("GET", "/api/admin/products")).status, 401);
  assert.equal((await call("POST", "/api/admin/products", { body: {} })).status, 401);
  const session = await call("GET", "/api/admin/session");
  assert.deepEqual(session.data, { authenticated: false, enabled: true });
});

test("wrong password is rejected, correct password signs in", async () => {
  const wrong = await call("POST", "/api/admin/login", { body: { password: "nope" } });
  assert.equal(wrong.status, 401);

  const ok = await call("POST", "/api/admin/login", { body: { password: PASSWORD } });
  assert.equal(ok.status, 200);
  const setCookie = ok.headers.get("set-cookie");
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Strict/);
  cookie = setCookie.split(";")[0];

  const session = await call("GET", "/api/admin/session", { headers: { cookie } });
  assert.equal(session.data.authenticated, true);

  const withJunk = await call("GET", "/api/admin/session", { headers: { cookie: `other=%E0%A4%A; ${cookie}` } });
  assert.equal(withJunk.data.authenticated, true, "malformed cookies from other apps are tolerated");
});

test("writes without the admin header are refused", async () => {
  const res = await call("POST", "/api/admin/products", { body: { name: "x" }, headers: { cookie } });
  assert.equal(res.status, 403);
});

test("product create, update, status change and delete", async () => {
  const { data: settings } = await call("GET", "/api/settings");

  const invalid = await call("POST", "/api/admin/products", { admin: true, body: { name: "", price: -1, category: "Nope" } });
  assert.equal(invalid.status, 400);
  assert.ok(invalid.data.fields.name && invalid.data.fields.price && invalid.data.fields.category);

  const upload = new FormData();
  upload.append("images", new Blob([PNG], { type: "image/png" }), "a.png");
  const up = await call("POST", "/api/admin/uploads", { admin: true, form: upload });
  assert.equal(up.status, 201);
  const [imageUrl] = up.data.urls;
  assert.match(imageUrl, /^\/uploads\/[a-f0-9]{32}\.png$/);
  assert.equal((await fetch(base + imageUrl)).status, 200);

  const created = await call("POST", "/api/admin/products", {
    admin: true,
    body: {
      name: "Test Silk Scarf",
      brand: "Test",
      category: settings.categories[0],
      price: 1500000,
      compareAtPrice: 2000000,
      images: [imageUrl],
      stock: 1,
      featured: true,
    },
  });
  assert.equal(created.status, 201);
  const product = created.data;
  assert.equal(product.slug, "test-silk-scarf");
  assert.equal(product.status, "available");

  const again = await call("POST", "/api/admin/products", {
    admin: true,
    body: { name: "Test Silk Scarf", category: settings.categories[0], price: 1 },
  });
  assert.equal(again.data.slug, "test-silk-scarf-2", "slugs stay unique");

  const pub = await call("GET", "/api/products/test-silk-scarf");
  assert.equal(pub.status, 200);
  assert.equal(pub.data.updatedAt, undefined, "internal fields are not public");

  const page = await call("GET", "/product/test-silk-scarf");
  assert.equal(page.status, 200);
  assert.match(page.data, /class="product__title[^"]*"><span>Test Silk Scarf<\/span>/);
  assert.match(page.data, new RegExp(`data-add-to-bag="${product.id}"`));
  assert.ok(page.data.includes(imageUrl), "product page shows the uploaded image");

  const home = await call("GET", "/");
  assert.match(home.data, /<grid-item class="grid-item product-item[^"]*"[^>]*>[\s\S]*?href="\/product\/test-silk-scarf"/);

  const shop = await call("GET", `/shop?category=${encodeURIComponent(settings.categories[0])}`);
  assert.ok(shop.data.includes('href="/product/test-silk-scarf"'), "shop lists the new product in its category");

  const featured = await call("GET", "/api/products?featured=true");
  assert.ok(featured.data.some((p) => p.id === product.id));

  const byIds = await call("GET", `/api/products?ids=${product.id},${again.data.id}`);
  assert.equal(byIds.data.length, 2);

  const updated = await call("PUT", `/api/admin/products/${product.id}`, {
    admin: true,
    body: { ...product, status: "draft", images: [] },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.data.status, "draft");
  assert.equal((await call("GET", "/api/products/test-silk-scarf")).status, 404, "drafts are hidden");
  assert.equal((await call("GET", "/product/test-silk-scarf")).status, 404, "draft product pages are hidden");

  await new Promise((r) => setTimeout(r, 50));
  assert.equal((await fetch(base + imageUrl)).status, 404, "unused uploads are deleted");

  for (const id of [product.id, again.data.id]) {
    assert.equal((await call("DELETE", `/api/admin/products/${id}`, { admin: true })).status, 200);
  }
  assert.equal((await call("DELETE", `/api/admin/products/${product.id}`, { admin: true })).status, 404);
});

test("uploads reject non-images", async () => {
  const form = new FormData();
  form.append("images", new Blob(["<script>"], { type: "text/html" }), "x.html");
  const res = await call("POST", "/api/admin/uploads", { admin: true, form });
  assert.equal(res.status, 400);
});

test("settings are validated and saved", async () => {
  const { data: current } = await call("GET", "/api/admin/settings", { admin: true });

  const bad = await call("PUT", "/api/admin/settings", {
    admin: true,
    body: { ...current, whatsappNumber: "12", instagramUrl: "javascript:alert(1)", categories: [] },
  });
  assert.equal(bad.status, 400);
  assert.ok(bad.data.fields.whatsappNumber && bad.data.fields.instagramUrl && bad.data.fields.categories);

  const ok = await call("PUT", "/api/admin/settings", {
    admin: true,
    body: { ...current, whatsappNumber: "+62 812-3456-7890" },
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.whatsappNumber, "6281234567890");
  assert.equal((await call("GET", "/api/settings")).data.whatsappNumber, "6281234567890");
});

test("shop search text is escaped in the page", async () => {
  const res = await call("GET", `/shop?q=${encodeURIComponent('<script>alert(1)</script>')}`);
  assert.equal(res.status, 200);
  assert.ok(!res.data.includes("<script>alert(1)</script>"));
  assert.ok(res.data.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
});

test("logout ends the session", async () => {
  await call("POST", "/api/admin/logout", { admin: true });
  assert.equal((await call("GET", "/api/admin/products", { admin: true })).status, 401);
});
