const { listProducts, SORTS } = require("../catalog");
const { esc, moneyFormatter, paragraphs, categoryUrl, isPurchasable, isSold, whatsappLink } = require("./html");
const { ICONS } = require("./icons");
const { renderLayout } = require("./layout");
const S = require("./sections");

function context(store) {
  const settings = store.settings;
  return { settings, money: moneyFormatter(settings), products: store.products };
}

function categoryTiles(settings, products) {
  return (settings.categories || []).map((category) => {
    const withImage = listProducts(products, { category }).find((p) => p.images && p.images.length);
    return { category, image: withImage ? withImage.images[0] : "" };
  });
}

/** The nth available "second" product photo (usually a detail or styled shot), falling back to any photo. */
function editorialImage(products, n = 0) {
  const visible = listProducts(products);
  const details = visible.map((p) => (p.images || [])[1]).filter(Boolean);
  const any = visible.map((p) => (p.images || [])[0]).filter(Boolean);
  const pool = details.length ? details : any;
  return pool.length ? pool[n % pool.length] : "";
}

function home(store) {
  const { settings, money, products } = context(store);
  let featured = listProducts(products, { featured: true, limit: 12 });
  if (featured.length < 4) featured = listProducts(products, { limit: 12 });
  const newest = listProducts(products, { limit: 12 }).filter((p) => !featured.includes(p) && !isSold(p));
  const heroImage = settings.heroImage || "";
  const storyImage = (featured.find((p) => p.images && p.images[1]) || {}).images?.[1] || editorialImage(products);
  const about = String(settings.aboutText || "").split(/\n\s*\n/)[0] || settings.tagline;

  const main = [
    S.hero(settings, heroImage),
    S.productSlider({
      id: "Collection--featured",
      title: "THE EDIT",
      products: featured,
      money,
      action: { label: "SHOP ALL", href: "/shop" },
    }),
    S.richText(settings.tagline, { pt: "40px", pb: "10px" }),
    S.collectionsList(categoryTiles(settings, products)),
    S.productSlider({
      id: "Collection--new",
      title: "JUST IN",
      products: newest,
      money,
      action: { label: "VIEW NEW PIECES", href: "/shop?sort=newest" },
      scheme: "color-scheme-1",
    }),
    S.brick({
      image: storyImage,
      heading: "OUR STORY",
      text: `<p>${esc(about)}</p>`,
      button: { label: "Learn more", href: "/about" },
      scheme: "color-scheme-2",
    }),
    S.columns([
      { icon: "check", heading: "HAND-SELECTED", text: "<p>Every piece is chosen, inspected and photographed by us.</p>" },
      { icon: "tag", heading: "HONESTLY DESCRIBED", text: "<p>Condition, size and details are listed clearly on every product.</p>" },
      { icon: "whatsapp", heading: "ORDER ON WHATSAPP", text: "<p>Send your bag to us and we reply personally to confirm.</p>" },
    ]),
    instagramBlock(settings),
  ].join("");

  return renderLayout({ settings, template: "index", current: "/", main });
}

function instagramBlock(settings) {
  if (!settings.instagramUrl) return "";
  return `
<div class="shopify-section">
<section class="index-rte-columns section-padding color-scheme-5" data-section-type="rich-text" style="--PT: 40px; --PB: 30px; --rte-column-width-left: 50%; --rte-column-width-right: 50%; --rte-column-divider-width: 0%;">
  <div class="rich-text-columns__wrapper wrapper--full-padded">
    <div class="rich-text-columns__left text-left--mobile">
      <div class="rte-columns-block" style="--block-padding-bottom: 16px;"><h2 class="hero__title heading-medium block-padding">${esc(String(settings.instagramHandle || "").toUpperCase())}</h2></div>
    </div>
    <div class="rich-text-columns__divider"></div>
    <div class="rich-text-columns__right text-left text-left--mobile">
      <div class="rte-columns-block" style="--block-padding-bottom: 16px;"><div class="hero__rte body-medium block-padding"><p>Follow us on Instagram for new drops, styling and the first look at every preloved find.</p></div></div>
      <div class="rte-columns-block" style="--block-padding-bottom: 16px;"><div class="hero__button block-padding">
        <a href="${esc(settings.instagramUrl)}" class="btn btn--text btn--black" target="_blank" rel="noopener"><span>FOLLOW US</span></a>
      </div></div>
    </div>
  </div>
</section>
</div>`;
}

function shop(store, query) {
  const { settings, money, products } = context(store);
  const category = (settings.categories || []).includes(query.category) ? query.category : "";
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 80) : "";
  const sort = SORTS.includes(query.sort) ? query.sort : "newest";
  const items = listProducts(products, { category, q, sort });
  const title = q ? `Search: “${q}”` : category || "Shop all";

  const filterLink = (label, value) => {
    const params = new URLSearchParams();
    if (value) params.set("category", value);
    if (q) params.set("q", q);
    if (sort !== "newest") params.set("sort", sort);
    const href = `/shop${params.toString() ? `?${params}` : ""}`;
    const active = value === category;
    return `<a class="btn btn--small ${active ? "btn--solid" : "btn--outline"} btn--primary" href="${esc(href)}"${active ? ' aria-current="page"' : ""}><span>${esc(label)}</span></a>`;
  };

  const sortOptions = [["newest", "Newest"], ["price-asc", "Price: low to high"], ["price-desc", "Price: high to low"]]
    .map(([value, label]) => `<option value="${value}"${value === sort ? " selected" : ""}>${label}</option>`).join("");

  const results = items.length
    ? S.productGrid(items, money)
    : `<div class="lday-empty wrapper--full-padded">
        <h3 class="heading-small">Nothing here yet</h3>
        <p class="body-medium">${q ? "No pieces match your search." : "New pieces are added regularly – check back soon or follow us on Instagram."}</p>
        <a class="btn btn--outline btn--primary" href="/shop"><span>View all pieces</span></a>
      </div>`;

  const main = `
<div class="shopify-section">
<section class="index-products collection-products section-padding color-scheme-1" style="--PT: 40px; --PB: 60px;">
  <div class="grid-container">
    <div class="grid__heading-holder wrapper--full-padded lday-collection-head">
      <div class="grid__heading-text">
        <nav class="breadcrumbs body-x-small" aria-label="Breadcrumbs"><a href="/">Home</a> / <a href="/shop">Shop</a>${category ? ` / <span>${esc(category)}</span>` : ""}</nav>
        <h1 class="grid__heading heading-medium">${esc(title)}</h1>
        <p class="body-small lday-count">${items.length} ${items.length === 1 ? "piece" : "pieces"}</p>
      </div>
    </div>
    <div class="wrapper--full-padded lday-filters">
      <div class="lday-filters__categories">
        ${filterLink("All", "")}
        ${(settings.categories || []).map((c) => filterLink(c, c)).join("")}
      </div>
      <form class="lday-filters__sort" action="/shop" method="get">
        ${category ? `<input type="hidden" name="category" value="${esc(category)}">` : ""}
        ${q ? `<input type="hidden" name="q" value="${esc(q)}">` : ""}
        <label class="body-x-small" for="sort-by">Sort</label>
        <select id="sort-by" name="sort" data-auto-submit>${sortOptions}</select>
        <noscript><button class="btn btn--small btn--solid btn--primary" type="submit">Apply</button></noscript>
      </form>
    </div>
    <div class="grid__items-holder">${results}</div>
  </div>
</section>
</div>`;

  return renderLayout({
    settings,
    title,
    description: `${title} – preloved luxury pieces from ${settings.shopName}.`,
    template: "collection",
    current: "/shop",
    main,
  });
}

function productStatus(p) {
  if (isSold(p)) return { text: "Sold", out: true };
  if (p.status === "reserved") return { text: "Reserved", out: true };
  return { text: p.stock === 1 ? "One of a kind – only 1 available" : `${p.stock} available`, out: false };
}

function product(store, slug) {
  const { settings, money, products } = context(store);
  const p = listProducts(products, {}).find((x) => x.slug === slug);
  if (!p) return null;

  const images = p.images || [];
  const purchasable = isPurchasable(p);
  const status = productStatus(p);
  const ask = whatsappLink(settings, `Hi ${settings.shopName}, I'm interested in "${p.name}".`) || settings.instagramUrl;

  const slides = images.length
    ? images.map((src, i) => `
      <div class="product__slide ${i === 0 ? "media--active" : "media--hidden"}" data-slide data-index="${i}">
        <div class="product__photo" style="--aspect-ratio: ${S.CARD_RATIO}">
          ${S.figure(src, i === 0 ? p.name : "", S.CARD_RATIO, { eager: i === 0 })}
        </div>
      </div>`).join("")
    : `<div class="product__slide media--active"><div class="product__photo" style="--aspect-ratio: ${S.CARD_RATIO}">${S.placeholder("L.DAY", S.CARD_RATIO)}</div></div>`;

  const thumbs = images.length > 1
    ? `
    <div class="product__thumbs">
      <div class="product__thumbs__holder">
        ${images.map((src, i) => `
        <div class="product__thumb${i === 0 ? " is-active" : ""}">
          <a class="product__thumb__link" href="${esc(src)}" data-thumb="${i}" aria-current="${i === 0}" aria-label="View image ${i + 1} of ${images.length}">
            <figure class="image-wrapper lazy-image lazy-image--backfill" style="--aspect-ratio: 1;"><img src="${esc(src)}" alt="" loading="lazy" class="fit-cover"></figure>
          </a>
        </div>`).join("")}
      </div>
    </div>`
    : "";

  const specs = [["Brand", p.brand], ["Category", p.category], ["Condition", p.condition], ["Size", p.size], ["Colour", p.color]]
    .filter(([, v]) => v);

  const price = p.compareAtPrice
    ? `<div class="price product__price price--large body-medium price--on-sale">
        <div class="price__container">
          <div class="price__sale">
            <span class="visually-hidden">Sale price</span><span class="price-item price-item--sale">${esc(money(p.price))}</span>
            <span class="visually-hidden">Regular price</span><s class="price-item price-item--regular">${esc(money(p.compareAtPrice))}</s>
          </div>
        </div>
      </div>`
    : `<div class="price product__price price--large body-medium${status.out ? " price--sold-out" : ""}">
        <div class="price__container"><div class="price__regular"><span class="visually-hidden">Regular price</span><span class="price-item price-item--regular">${esc(money(p.price))}</span></div></div>
      </div>`;

  const buyButton = purchasable
    ? `<button type="button" class="btn btn--large btn--solid btn--primary" data-add-to-bag="${esc(p.id)}" data-stock="${p.stock}" data-name="${esc(p.name)}"><span class="btn__text">Add to bag</span></button>`
    : `<button type="button" class="btn btn--large btn--solid btn--primary" disabled><span class="btn__text">${esc(status.text)}</span></button>`;

  const tabs = [
    ["Description", paragraphs(p.description) || "<p>Ask us for more details and photos of this piece.</p>"],
    ["Details", specs.length ? `<ul>${specs.map(([k, v]) => `<li><strong>${k}:</strong> ${esc(v)}</li>`).join("")}</ul>` : "<p>Ask us for measurements and details.</p>"],
    ["Shipping & Returns", `
      <p class="ship-heading"><span class="icon__animated" style="--icon-size: 22px;">${ICONS.whatsapp}</span><strong>Ordering</strong></p>
      <p>Add the piece to your bag and send your order on WhatsApp. We confirm availability, shipping cost and payment with you personally.</p>
      <p class="ship-heading"><span class="icon__animated" style="--icon-size: 22px;">${ICONS.box}</span><strong>Shipping</strong></p>
      <p>Every piece is packed with care and dispatched once payment is confirmed. We share tracking as soon as it ships.</p>
      <p><a href="/shipping-returns">LEARN MORE</a></p>`],
  ];

  const related = listProducts(products, { category: p.category, limit: 9 }).filter((x) => x.id !== p.id).slice(0, 8);

  const main = `
<div class="shopify-section section-overlay-header">
<div class="index-product section-padding color-scheme-1" data-product-id="${esc(p.id)}" style="--PT: 0px; --PB: 30px;">
  <div class="product__wrapper product__wrapper--grid-1">
    <div class="product__wrapper__inner">
      <div class="product__page">
        <div class="product__images product__images--no-thumbs product__images--mobile-slider" data-gallery>
          <div class="product__slides product-single__photos" style="--featured-media-aspect-ratio: ${S.CARD_RATIO};">${slides}</div>
          ${thumbs}
        </div>

        <div class="product__content">
          <div class="form__wrapper form__wrapper--modern${status.out ? " variant--soldout" : ""}">
            <div class="form__width">
              <nav class="breadcrumbs body-x-small" aria-label="Breadcrumbs"><a href="/">Home</a> / <a href="/shop">Shop</a> / <a href="${categoryUrl(p.category)}">${esc(p.category)}</a></nav>
              <div class="product__block product__head block-padding" style="--block-padding-bottom: 8px;">
                ${p.brand ? `<p class="product__brand body-x-small">${esc(p.brand)}</p>` : ""}
                <div class="product__title__wrapper"><h1 class="product__title h4 heading-medium"><span>${esc(p.name)}</span></h1></div>
              </div>
              <div class="product__block block-padding" style="--block-padding-bottom: 16px;">
                <div class="product__price__wrap">${price}</div>
              </div>
              <div class="product__block variant__countdown block-padding" style="--block-padding-bottom: 16px; --icon-size: 20px;">
                <span class="${status.out ? "variant__countdown--out" : "variant__countdown--low"}">
                  <span class="variant__countdown-text">${esc(status.text)}</span>
                </span>
              </div>
              <div class="product__block product__block--buttons block-padding color-scheme-1" style="--block-padding-bottom: 20px;">
                <div class="product-form">
                  <div class="product__submit">
                    <div class="product__submit__buttons">
                      <div class="product__submit__item">${buyButton}</div>
                      <div class="product__submit__item" data-view-bag hidden><a class="btn btn--large btn--outline btn--primary" href="/cart"><span>View bag &amp; order</span></a></div>
                      ${ask ? `<div class="product__submit__item"><a class="btn btn--large btn--outline btn--primary" href="${esc(ask)}" target="_blank" rel="noopener"><span>${settings.whatsappNumber ? "Ask on WhatsApp" : "Message us"}</span></a></div>` : ""}
                    </div>
                  </div>
                </div>
              </div>
              <div class="product__block product__block--tabs tabs-wrapper block-padding" style="--block-padding-bottom: 0px;">
                <div class="product-tabs" data-tabs>
                  <div class="tabs__head product-tabs__head">
                    <ul class="tabs product-tabs-title" role="tablist">
                      ${tabs.map(([label], i) => `<li class="tab-link tab-link-${i}${i === 0 ? " current" : ""}" data-tab="${i}" tabindex="0" role="tab" aria-selected="${i === 0}"><span>${esc(label)}</span></li>`).join("")}
                    </ul>
                  </div>
                  ${tabs.map(([, html], i) => `<div class="tab-content tab-content-${i}${i === 0 ? " current" : ""} rte" role="tabpanel">${html}</div>`).join("")}
                </div>
              </div>
              ${specs.length ? `
              <div class="product__block block__icon__row">
                ${specs.map(([k, v]) => `
                <div class="product__block block__icon__container block__icon__container--full block-padding" style="--block-padding-bottom: 12px;">
                  <div class="block__icon__text"><div class="body-medium"><p>${k}: ${esc(v)}</p></div></div>
                </div>`).join("")}
              </div>` : ""}
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>
</div>
${S.productSlider({ id: "Related--products", title: "YOU MAY ALSO LIKE", products: related, money, action: { label: `SHOP ${String(p.category).toUpperCase()}`, href: categoryUrl(p.category) } })}`;

  return renderLayout({
    settings,
    title: p.name,
    description: String(p.description || p.name).replace(/\s+/g, " ").slice(0, 160),
    template: "product",
    current: "/shop",
    main,
  });
}

function cart(store) {
  const { settings } = context(store);
  const main = `
<div class="shopify-section">
<div class="cart-holder color-scheme-1">
  <div class="cart cart--no-overflow section-padding" style="--PT: 40px; --PB: 60px;" data-bag>
    <div class="cart__empty" data-bag-empty hidden>
      <h1 class="cart__title body-medium h6">Bag</h1>
      <p>Your bag is empty</p>
      <div class="cart__empty__buttons">
        <div class="cart__empty__item"><a class="btn btn--outline btn--primary" href="/shop">Shop all</a></div>
        ${(settings.categories || []).slice(0, 2).map((c) => `<div class="cart__empty__item"><a class="btn btn--outline btn--primary" href="${categoryUrl(c)}">${esc(c)}</a></div>`).join("")}
      </div>
    </div>
    <div class="cart__form" data-bag-filled hidden>
      <div class="cart__inner">
        <div class="cart__content">
          <h1 class="cart__title body-medium h6">Bag<cart-count class="cart__items-count" data-cart-count="0">0</cart-count></h1>
          <div class="cart__button-continue"><a class="btn btn--outline btn--primary" href="/shop"><span>Continue shopping</span></a></div>
          <div class="cart__items body-medium" data-bag-items></div>
        </div>
        <div class="cart__aside">
          <div class="cart-block">
            <div class="cart__price__holder">
              <div class="cart__total">
                <span class="cart__total__label">Subtotal</span>
                <span class="cart__total__price" data-bag-total></span>
              </div>
            </div>
          </div>
          <div class="cart-block body-medium">
            <details class="cart__widget accordion" open>
              <summary class="cart__widget__title">Your details${ICONS.arrowDown}</summary>
              <div class="cart__widget__content"><div class="cart__widget__content__inner">
                <label for="order-name">Name (optional)</label>
                <input id="order-name" class="cart__field" maxlength="80" autocomplete="name">
                <label for="order-note">Note (optional)</label>
                <textarea id="order-note" class="cart__field cart__field--textarea" rows="3" maxlength="500" placeholder="City for shipping, questions…"></textarea>
              </div></div>
            </details>
          </div>
          <div class="cart-block">
            <div class="cart__foot__inner">
              <div class="cart__buttons-wrapper"><div class="cart__buttons" data-bag-actions></div></div>
              <em class="cart__note" data-bag-note></em>
            </div>
          </div>
        </div>
      </div>
    </div>
    <p class="cart__loading body-medium" data-bag-loading>Loading your bag…</p>
  </div>
</div>
</div>`;
  return renderLayout({ settings, title: "Your bag", template: "cart", current: "/cart", main });
}

function about(store) {
  const { settings, products } = context(store);
  const main = [
    S.brick({
      image: editorialImage(products, 3),
      heading: "CHOSEN WITH CARE",
      text: `<p>${esc(settings.tagline)}</p>`,
      scheme: "color-scheme-2",
    }),
    S.pageContent("Our story", `
      ${paragraphs(settings.aboutText) || `<p>${esc(settings.tagline)}</p>`}
      <h2>How we choose</h2>
      <p>We only list pieces we would wear ourselves. Each item is checked by hand and photographed honestly, with its condition, size and details described clearly on the product page.</p>
      <h2>How to order</h2>
      <p>Add the pieces you love to your bag and send your order to us on WhatsApp. We reply personally to confirm availability, shipping and payment – no accounts, no fuss.</p>
      <h2>Why preloved</h2>
      <p>Choosing preloved keeps exceptional craftsmanship in circulation and gives you access to timeless pieces in a more considered way.</p>`),
    S.columns([
      { icon: "check", heading: "HAND-SELECTED", text: "<p>Chosen for design, quality and character.</p>" },
      { icon: "tag", heading: "HONESTLY DESCRIBED", text: "<p>Every mark and detail is noted and photographed.</p>" },
      { icon: "box", heading: "PACKED WITH CARE", text: "<p>Wrapped and shipped carefully, with tracking.</p>" },
    ]),
    S.richText("Find your next piece", { button: { label: "Shop the collection", href: "/shop" } }),
  ].join("");
  return renderLayout({ settings, title: "Our story", description: `The story behind ${settings.shopName}.`, template: "page", current: "/about", main });
}

function contact(store) {
  const { settings, products } = context(store);
  const cards = [];
  const wa = whatsappLink(settings);
  if (wa) {
    cards.push({ icon: "whatsapp", heading: "WHATSAPP", text: `<p>The fastest way to reach us and to place an order.</p><p>+${esc(settings.whatsappNumber)}</p>`, button: { label: "Chat on WhatsApp", href: wa, external: true } });
  }
  if (settings.instagramUrl) {
    cards.push({ icon: "instagram", heading: "INSTAGRAM", text: `<p>New arrivals, styling and direct messages.</p><p>${esc(settings.instagramHandle)}</p>`, button: { label: "Follow us", href: settings.instagramUrl, external: true } });
  }
  if (settings.email) {
    cards.push({ icon: "email", heading: "EMAIL", text: `<p>For anything that needs a longer conversation.</p><p>${esc(settings.email)}</p>`, button: { label: "Send an email", href: `mailto:${settings.email}` } });
  }

  const main = [
    S.pageContent("Contact us", "<p>Questions about a piece, sizing or shipping? Message us – we reply personally.</p>"),
    S.brick({
      image: editorialImage(products, 0),
      heading: "WE'RE HERE TO HELP",
      text: "<p>Ask for extra photos, measurements or a second opinion on sizing. Reach out on the channel you prefer.</p>",
      scheme: "color-scheme-2",
    }),
    cards.length ? S.columns(cards, { scheme: "color-scheme-2" }) : "",
    S.accordion("FAQ", [
      ["How do I order?", "<p>Add pieces to your bag and tap “Order via WhatsApp”. Your order opens as a ready-to-send message, and we reply to confirm availability, shipping and payment.</p>"],
      ["Are the items authentic?", "<p>We hand-select and check every piece before listing it. Ask us anytime for extra photos or details.</p>"],
      ["Can I return an item?", '<p>Preloved pieces are sold as described. If an item arrives significantly different from its description, contact us within 48 hours of delivery. See <a href="/shipping-returns">Shipping &amp; Returns</a>.</p>'],
      ["Do you ship?", "<p>Yes. Shipping costs depend on your location and courier, and we confirm them with you before payment.</p>"],
    ]),
  ].join("");
  return renderLayout({ settings, title: "Contact", description: `Contact ${settings.shopName}.`, template: "page", current: "/contact", main });
}

function shipping(store) {
  const { settings } = context(store);
  const main = S.pageContent("Shipping & returns", `
    <h2>Ordering</h2>
    <p>Orders are placed through WhatsApp. When you send your bag, we confirm that the pieces are still available and share the total including shipping. Your order is confirmed once payment is received.</p>
    <h2>Payment</h2>
    <p>We share payment options with you directly on WhatsApp. Items are reserved for a limited time after we confirm your order, so please complete payment promptly.</p>
    <h2>Shipping</h2>
    <ul>
      <li>Every piece is packed with care and dispatched after payment is confirmed.</li>
      <li>Shipping costs depend on your location and the courier you choose, and are confirmed before you pay.</li>
      <li>We share a tracking number as soon as your parcel is on its way.</li>
    </ul>
    <h2>Returns</h2>
    <p>Because every piece is preloved, one of a kind and described in detail, sales are final. If an item arrives significantly different from its description, contact us within 48 hours of delivery with photos and we will make it right.</p>
    <h2>Condition</h2>
    <p>Preloved items may show gentle signs of wear. We describe and photograph any notable marks so you know exactly what you are receiving. Ask us for extra photos at any time.</p>
    <h2>Questions</h2>
    <p>Message us on <a href="/contact">WhatsApp or Instagram</a> – we're happy to help.</p>`);
  return renderLayout({ settings, title: "Shipping & returns", description: `Shipping, payment and returns at ${settings.shopName}.`, current: "/shipping-returns", main });
}

function privacy(store) {
  const { settings } = context(store);
  const main = S.pageContent("Privacy policy", `
    <h2>What we collect</h2>
    <p>This website does not require an account and does not collect payment details. Your bag is stored only in your own browser until you send it to us.</p>
    <p>When you message us on WhatsApp, Instagram or email, we receive the details you choose to share, such as your name, phone number, shipping address and the items you want to order.</p>
    <h2>How we use it</h2>
    <p>We use your details only to answer your questions, process and ship your order, and keep a record of the sale. We do not sell your information.</p>
    <h2>Third parties</h2>
    <p>Messages are handled by the platform you choose (WhatsApp, Instagram or your email provider) under their own privacy policies. Couriers receive the details needed to deliver your parcel. This site loads fonts from Google Fonts.</p>
    <h2>Your choices</h2>
    <p>You can ask us at any time to see, correct or delete the information we hold about you. <a href="/contact">Contact us</a> and we will help.</p>`);
  return renderLayout({ settings, title: "Privacy policy", description: `How ${settings.shopName} handles your information.`, current: "/privacy", main });
}

function notFound(store) {
  const { settings, money, products } = context(store);
  const picks = listProducts(products, { limit: 8 }).filter((p) => !isSold(p));
  const main = [
    S.richText("Page not found", {
      text: "<p>The page you're looking for may have moved, or the piece has found a new home.</p>",
      button: { label: "Continue shopping", href: "/shop" },
      pt: "80px",
    }),
    S.productSlider({ id: "Collection--404", title: "YOU MAY LIKE", products: picks, money, action: { label: "SHOP ALL", href: "/shop" } }),
  ].join("");
  return renderLayout({ settings, title: "Page not found", template: "404", main });
}

module.exports = { home, shop, product, cart, about, contact, shipping, privacy, notFound };
