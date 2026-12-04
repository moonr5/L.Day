const crypto = require("node:crypto");

const COOKIE = "lday_admin";
const MAX_ATTEMPTS = 8;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

function parseCookies(header = "") {
  const out = {};
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i <= 0) continue;
    const raw = part.slice(i + 1).trim();
    try {
      out[part.slice(0, i).trim()] = decodeURIComponent(raw);
    } catch {
      out[part.slice(0, i).trim()] = raw;
    }
  }
  return out;
}

function safeEqual(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function createAuth({ adminPassword, isProduction, sessionTtlMs }) {
  const sessions = new Map();
  const attempts = new Map();

  function cookie(value, maxAgeSec) {
    const parts = [`${COOKIE}=${value}`, "Path=/", "HttpOnly", "SameSite=Strict", `Max-Age=${maxAgeSec}`];
    if (isProduction) parts.push("Secure");
    return parts.join("; ");
  }

  function currentSession(req) {
    const token = parseCookies(req.headers.cookie)[COOKIE];
    if (!token) return null;
    const session = sessions.get(token);
    if (!session) return null;
    if (session.expiresAt < Date.now()) {
      sessions.delete(token);
      return null;
    }
    return { token, ...session };
  }

  function tooManyAttempts(ip) {
    const now = Date.now();
    const recent = (attempts.get(ip) || []).filter((t) => now - t < ATTEMPT_WINDOW_MS);
    attempts.set(ip, recent);
    return recent.length >= MAX_ATTEMPTS;
  }

  return {
    enabled: Boolean(adminPassword),

    login(req, res) {
      if (!adminPassword) {
        return res.status(503).json({ error: "Admin is disabled: set ADMIN_PASSWORD on the server." });
      }
      const ip = req.ip || "unknown";
      if (tooManyAttempts(ip)) {
        return res.status(429).json({ error: "Too many attempts. Try again in 15 minutes." });
      }
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      if (!safeEqual(password, adminPassword)) {
        attempts.get(ip).push(Date.now());
        return res.status(401).json({ error: "Incorrect password." });
      }
      attempts.delete(ip);
      const token = crypto.randomBytes(32).toString("hex");
      sessions.set(token, { expiresAt: Date.now() + sessionTtlMs });
      res.setHeader("Set-Cookie", cookie(token, Math.floor(sessionTtlMs / 1000)));
      return res.json({ ok: true });
    },

    logout(req, res) {
      const session = currentSession(req);
      if (session) sessions.delete(session.token);
      res.setHeader("Set-Cookie", cookie("", 0));
      res.json({ ok: true });
    },

    status(req, res) {
      res.json({ authenticated: Boolean(currentSession(req)), enabled: Boolean(adminPassword) });
    },

    /** Requires a session, and a custom header on writes so cross-site forms cannot submit (CSRF). */
    requireAdmin(req, res, next) {
      if (!currentSession(req)) return res.status(401).json({ error: "Please sign in." });
      if (req.method !== "GET" && req.get("X-LDAY-Admin") !== "1") {
        return res.status(403).json({ error: "Missing admin request header." });
      }
      next();
    },
  };
}

module.exports = { createAuth };
