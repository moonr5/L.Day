const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

function moneyFormatter(settings) {
  let fmt;
  try {
    fmt = new Intl.NumberFormat(settings.locale || "en-US", {
      style: "currency",
      currency: settings.currency || "USD",
      maximumFractionDigits: settings.currency === "IDR" ? 0 : 2,
    });
  } catch {
    fmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
  }
  return (n) => fmt.format(Number(n) || 0);
}

function paragraphs(text) {
  return String(text || "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

function productUrl(p) {
  return `/product/${encodeURIComponent(p.slug)}`;
}

function categoryUrl(category) {
  return `/shop?category=${encodeURIComponent(category)}`;
}

function isPurchasable(p) {
  return p.status === "available" && p.stock > 0;
}

function isSold(p) {
  return p.status === "sold" || p.stock === 0;
}

function whatsappLink(settings, text) {
  if (!settings.whatsappNumber) return "";
  return `https://wa.me/${settings.whatsappNumber}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

module.exports = { esc, moneyFormatter, paragraphs, productUrl, categoryUrl, isPurchasable, isSold, whatsappLink };
