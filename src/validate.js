const STATUSES = ["available", "reserved", "sold", "draft"];
const UPLOAD_URL = /^\/uploads\/[a-f0-9]{32}\.(?:jpg|png|webp|avif)$/;

class ValidationError extends Error {
  constructor(errors) {
    super("Validation failed");
    this.errors = errors;
  }
}

function text(value, { max = 200 } = {}) {
  if (value === undefined || value === null) return "";
  return String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max);
}

function slugify(value) {
  return text(value, { max: 120 })
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function money(value, field, errors, { required = false } = {}) {
  if (value === "" || value === undefined || value === null) {
    if (required) errors[field] = "Required";
    return null;
  }
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 1e12) {
    errors[field] = "Must be a positive number";
    return null;
  }
  return Math.round(n * 100) / 100;
}

function validateProduct(input, { categories }) {
  const errors = {};
  const name = text(input.name, { max: 120 });
  if (!name) errors.name = "Required";

  const category = text(input.category, { max: 60 });
  if (!category) errors.category = "Required";
  else if (!categories.includes(category)) errors.category = "Unknown category";

  const status = STATUSES.includes(input.status) ? input.status : "available";

  const stock = input.stock === undefined || input.stock === "" ? 1 : Number(input.stock);
  if (!Number.isInteger(stock) || stock < 0 || stock > 9999) errors.stock = "Must be a whole number";

  const price = money(input.price, "price", errors, { required: true });
  const compareAtPrice = money(input.compareAtPrice, "compareAtPrice", errors);
  if (price !== null && compareAtPrice !== null && compareAtPrice <= price) {
    errors.compareAtPrice = "Must be higher than the price";
  }

  const images = Array.isArray(input.images) ? input.images.map((u) => text(u, { max: 200 })) : [];
  if (images.some((u) => !UPLOAD_URL.test(u))) errors.images = "Invalid image reference";
  if (images.length > 12) errors.images = "At most 12 images";

  if (Object.keys(errors).length) throw new ValidationError(errors);

  return {
    name,
    brand: text(input.brand, { max: 80 }),
    category,
    price,
    compareAtPrice,
    condition: text(input.condition, { max: 60 }),
    size: text(input.size, { max: 40 }),
    color: text(input.color, { max: 40 }),
    description: text(input.description, { max: 4000 }),
    images,
    status,
    stock,
    featured: input.featured === true || input.featured === "true",
  };
}

function validateSettings(input) {
  const errors = {};
  const shopName = text(input.shopName, { max: 60 });
  if (!shopName) errors.shopName = "Required";

  const whatsappNumber = text(input.whatsappNumber, { max: 20 }).replace(/[^\d]/g, "");
  if (whatsappNumber && (whatsappNumber.length < 8 || whatsappNumber.length > 15)) {
    errors.whatsappNumber = "Use the full international number, e.g. 6281234567890";
  }

  const instagramUrl = text(input.instagramUrl, { max: 200 });
  if (instagramUrl && !/^https:\/\/(www\.)?instagram\.com\/[A-Za-z0-9._]+\/?$/.test(instagramUrl)) {
    errors.instagramUrl = "Must be an https://instagram.com/... profile link";
  }

  const email = text(input.email, { max: 120 });
  if (email && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) errors.email = "Invalid email";

  const currency = text(input.currency, { max: 3 }).toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) errors.currency = "Use a 3-letter code such as IDR or USD";

  const locale = text(input.locale, { max: 20 }) || "en-US";
  try {
    new Intl.NumberFormat(locale, { style: "currency", currency: currency || "USD" });
  } catch {
    errors.locale = "Unsupported locale or currency";
  }

  const categories = Array.isArray(input.categories)
    ? [...new Set(input.categories.map((c) => text(c, { max: 60 })).filter(Boolean))]
    : [];
  if (!categories.length) errors.categories = "Add at least one category";
  if (categories.length > 30) errors.categories = "At most 30 categories";

  const heroImage = text(input.heroImage, { max: 200 });
  if (heroImage && !UPLOAD_URL.test(heroImage)) errors.heroImage = "Invalid image reference";

  if (Object.keys(errors).length) throw new ValidationError(errors);

  return {
    shopName,
    tagline: text(input.tagline, { max: 120 }),
    announcement: text(input.announcement, { max: 160 }),
    whatsappNumber,
    instagramUrl,
    instagramHandle: text(input.instagramHandle, { max: 60 }),
    email,
    currency,
    locale,
    categories,
    heroImage,
    aboutText: text(input.aboutText, { max: 4000 }),
  };
}

module.exports = { ValidationError, validateProduct, validateSettings, slugify, STATUSES };
