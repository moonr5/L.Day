const { esc, productUrl, categoryUrl, isSold } = require("./html");
const { ICONS } = require("./icons");

const CARD_RATIO = 0.6667;

function figure(src, alt, ratio, { eager = false, cover = true } = {}) {
  return `<figure class="image-wrapper${cover ? " image-wrapper--cover" : ""} lazy-image lazy-image--backfill" style="--aspect-ratio: ${ratio};"><img src="${esc(src)}" alt="${esc(alt)}" loading="${eager ? "eager" : "lazy"}" class="fit-cover"></figure>`;
}

function placeholder(label, ratio, { cover = true } = {}) {
  return `<figure class="image-wrapper${cover ? " image-wrapper--cover" : ""} lazy-image lday-placeholder" style="--aspect-ratio: ${ratio};" aria-hidden="true"><span>${esc(label)}</span></figure>`;
}

function badge(p) {
  if (isSold(p)) return `<span class="badge-box sold-box">Sold</span>`;
  if (p.status === "reserved") return `<span class="badge-box custom-box">Reserved</span>`;
  if (p.compareAtPrice) return `<span class="badge-box sale-box">Sale</span>`;
  if (p.condition) return `<span class="badge-box custom-box">${esc(p.condition)}</span>`;
  return "";
}

function cardPrice(p, money) {
  if (isSold(p)) {
    return `<span class="price"><span class="sold-out">Sold</span> <span class="old-price lday-sold-price">${esc(money(p.price))}</span></span>`;
  }
  if (p.compareAtPrice) {
    return `<span class="price sale"><span class="new-price">${esc(money(p.price))}</span> <span class="old-price">${esc(money(p.compareAtPrice))}</span></span>`;
  }
  return `<span class="price"><span class="new-price">${esc(money(p.price))}</span></span>`;
}

function productCard(p, money, { eager = false } = {}) {
  const url = productUrl(p);
  const images = p.images || [];
  const main = images[0]
    ? figure(images[0], p.name, CARD_RATIO, { eager })
    : placeholder("L.DAY", CARD_RATIO);
  const hover = images[1]
    ? `<hover-images class="product-item__bg__under">
              <div class="product-item__bg__slider" data-hover-slider><div class="product-item__bg__slide" data-hover-slide data-hover-slide-touch>${figure(images[1], "", CARD_RATIO)}</div></div>
            </hover-images>`
    : "";
  const b = badge(p);
  return `
<grid-item class="grid-item product-item product-item--left product-item--outer-text${isSold(p) ? " lday-is-sold" : ""}" data-grid-item>
  <div class="product-item__image${images[1] ? " double__image" : ""}" data-product-image>
    <a class="product-link" href="${url}" aria-label="${esc(p.name)}"><div class="product-item__bg" data-product-image-default>${main}</div>${hover}</a>
    ${b ? `<div class="badge-box-container align--top-left body-medium">${b}</div>` : ""}
  </div>
  <div class="product-information" data-product-information>
    <div class="product-item__info body-medium">
      <a class="product-link" href="${url}" aria-label="${esc(p.name)}">
        <h6 class="product-item__title">${esc(p.name)}</h6>
        <div class="product-item__price__holder"><div class="product-item__price" data-product-price>${cardPrice(p, money)}</div></div>
      </a>
    </div>
  </div>
</grid-item>`;
}

function gridHeading(title, action) {
  return `
<div class="grid__heading-holder grid__heading-holder--inline wrapper--full-padded">
  <div class="grid__heading-text"><h2 class="grid__heading heading-small">${esc(title)}</h2></div>
  ${action ? `<div class="grid__heading-actions"><a class="btn btn--solid btn--primary" href="${action.href}"><span>${esc(action.label)}</span></a></div>` : ""}
</div>`;
}

function productSlider({ id, title, products, money, action, scheme = "color-scheme-2" }) {
  if (!products.length) return "";
  return `
<div class="shopify-section">
<section id="${id}" class="index-products section-padding ${scheme}" data-section-type="product-grid" style="--PT: 50px; --PB: 50px; --PT-MOBILE: max(50px, calc(var(--gutter) * 2)); --COLUMNS: 4; --COLUMNS-MEDIUM: 2; --COLUMNS-SMALL: 2; --COLUMNS-MOBILE: 0;">
  <div class="grid-container">
    ${gridHeading(title, action)}
    <div class="grid__items-holder">
      <div class="grid-outer">
        <grid-slider align-arrows>
          <div class="grid grid--slider grid--mobile-slider" data-grid-slider>
            ${products.map((p, i) => productCard(p, money, { eager: i < 4 })).join("")}
          </div>
        </grid-slider>
      </div>
    </div>
  </div>
</section>
</div>`;
}

function productGrid(products, money) {
  return `
<div class="grid-outer">
  <div class="grid lday-product-grid" style="--COLUMNS: 4; --COLUMNS-MEDIUM: 3; --COLUMNS-SMALL: 2; --COLUMNS-MOBILE: 2;">
    ${products.map((p, i) => productCard(p, money, { eager: i < 8 })).join("")}
  </div>
</div>`;
}

function hero(settings, image) {
  const align = image ? "align--middle-right-desktop" : "align--bottom-left-desktop";
  const content = `
    <div class="hero__content__wrapper frame__item ${align} align--bottom-center-mobile">
      <div class="hero__content hero__content--transparent">
        <h2 class="hero__title heading-large">${esc(settings.shopName)}</h2>
        <h5 class="hero__description body-x-small">${esc(settings.tagline)}</h5>
        <div class="hero__button-group"><div class="hero__button">
          <a class="btn btn--solid btn--primary" href="/shop"><span>Shop the collection</span></a>
        </div></div>
      </div>
    </div>`;

  if (!image) {
    return `
<div class="shopify-section section-overlay-header">
<div class="index-hero slideshow section-padding color-scheme-1 lday-band lday-hero--plain" data-section-type="slideshow" style="--PT: 0px; --PB: 0px; --hero-content-width: 100%;">
  <div class="wrapper--full">
    <div class="slideshow__slider">
      <div class="slideshow__slide frame is-selected" style="--text: var(--lday-ink);">
        <div class="frame__item lday-hero__mark" aria-hidden="true"><img src="/images/brand/lday-logo-black.png" alt="" width="902" height="384"></div>
        ${content}
      </div>
    </div>
  </div>
</div>
</div>`;
  }

  return `
<div class="shopify-section section-overlay-header">
<div class="index-hero slideshow image-height four-fifty-height-hero--mobile section-padding color-scheme-6" data-section-type="slideshow" style="--PT: 0px; --PB: 0px; --hero-content-width: 100%;">
  <div class="wrapper--full">
    <div class="slideshow__slider slideshow__slider--slide">
      <div class="slideshow__slide frame image-height four-fifty-height-hero--mobile is-selected" style="--text: var(--lday-ink);">
        <a class="hero__image frame__item" href="/shop" aria-label="Shop the collection">
          <div class="image__hero__frame image-height four-fifty-height-hero--mobile" style="--aspect-ratio: 1.85; --aspect-ratio-mobile: 0.8;">
            <div class="image__hero__pane">
              <div class="image__hero__scale image__fill lazy-image lazy-image--backfill">
                <img src="${esc(image)}" alt="${esc(settings.shopName)}" loading="eager" fetchpriority="high" style="object-position: center;">
              </div>
            </div>
          </div>
        </a>
        ${content}
      </div>
    </div>
  </div>
</div>
</div>`;
}

function richText(title, { text = "", scheme = "color-scheme-1", button, pt = "50px", pb = "50px" } = {}) {
  return `
<div class="shopify-section">
<section class="index-rte section-padding ${scheme}" data-section-type="rich-text" style="--PT: ${pt}; --PB: ${pb};">
  <div class="hero__content__wrapper text-center wrapper--full-padded">
    <div class="hero__content hero__content--compact hero__content--transparent">
      <h2 class="hero__title heading-medium block-padding" style="--block-padding-bottom: 16px;">${esc(title)}</h2>
      ${text ? `<div class="hero__rte body-medium block-padding" style="--block-padding-bottom: 16px;">${text}</div>` : ""}
      ${button ? `<div class="hero__button block-padding" style="--block-padding-bottom: 16px;"><a class="btn btn--solid btn--primary" href="${button.href}"><span>${esc(button.label)}</span></a></div>` : ""}
    </div>
  </div>
</section>
</div>`;
}

function collectionsList(tiles) {
  if (!tiles.length) return "";
  return `
<div class="shopify-section">
<section class="index-collections-list section-padding color-scheme-1" style="--PT: 50px; --PB: 50px; --COLUMNS: ${Math.min(tiles.length, 4)}; --COLUMNS-MEDIUM: 2; --COLUMNS-SMALL: 2; --COLUMNS-MOBILE: 0;">
  ${gridHeading("Shop by category")}
  <div class="grid-container wrapper--full-padded">
    <div class="grid__items-holder">
      <div class="grid-outer">
        <grid-slider>
          <div class="collection-list grid grid--slider" data-grid-slider>
            ${tiles.map((t) => `
            <div class="grid-item collection-item">
              <a class="collection-item__content" href="${categoryUrl(t.category)}">
                <div class="collection-item__image">
                  <div class="collection-item__bg"><div class="collection-item__bg-inner">
                    ${t.image ? figure(t.image, t.category, 1, { cover: false }) : placeholder(t.category, 1, { cover: false })}
                  </div></div>
                </div>
                <div class="collection-item__info"><span>${esc(t.category)}</span></div>
              </a>
            </div>`).join("")}
          </div>
        </grid-slider>
      </div>
    </div>
  </div>
</section>
</div>`;
}

function brick({ image, heading, text, button, scheme = "color-scheme-1" }) {
  return `
<div class="shopify-section">
<section class="index-image-text section-padding text-center ${scheme}" style="--PT: 0px; --PB: 0px;">
  <div class="brick__section wrapper--full${image ? " screen-height-three-quarters screen-height-one-half--mobile" : ""}">
    ${image ? `
    <div class="brick__block brick__block--images">
      <div class="brick__block__image">
        <div class="image__hero__frame screen-height-three-quarters screen-height-one-half--mobile">
          <div class="image__hero__pane"><div class="image__hero__scale image__fill lazy-image lazy-image--backfill"><img src="${esc(image)}" alt="" loading="lazy"></div></div>
        </div>
      </div>
    </div>` : ""}
    <div class="brick__block brick__block--text" style="--PT: 0px; --PB: 0px;">
      <div class="brick__block__text">
        <div class="hero__content hero__content--compact hero__content--no-padding">
          <h2 class="hero__subheading block-padding" style="--block-padding-bottom: 16px;">${esc(heading)}</h2>
          <div class="hero__rte body-medium block-padding" style="--block-padding-bottom: 16px;">${text}</div>
          ${button ? `<div class="hero__button block-padding" style="--block-padding-bottom: 16px;"><a class="btn btn--solid btn--black" href="${button.href}"><span>${esc(button.label)}</span></a></div>` : ""}
        </div>
      </div>
    </div>
  </div>
</section>
</div>`;
}

function columns(items, { scheme = "color-scheme-11" } = {}) {
  return `
<div class="shopify-section index-section">
<div class="section-columns section-padding ${scheme}" data-section-type="columns" style="--PT: 50px; --PB: 50px; --COLUMNS: ${items.length}; --COLUMNS-MEDIUM: ${items.length}; --COLUMNS-SMALL: 2; --COLUMNS-MOBILE: 1;">
  <div class="wrapper">
    <div class="grid grid--mobile-vertical flex-align-center text-center">
      ${items.map((c) => `
      <div class="grid-item" style="--icons: currentColor;">
        <div class="column__inner">
          ${c.icon ? `<div class="column__icon icon--top lday-column-icon" style="--icon-size: 30px;">${ICONS[c.icon] || ""}</div>` : ""}
          <div class="column__content">
            <h4 class="column__heading heading-small">${esc(c.heading)}</h4>
            <div class="column__text rte body-medium">${c.text}</div>
            ${c.button ? `<div class="lday-column-button"><a class="btn btn--small btn--outline btn--primary" href="${esc(c.button.href)}"${c.button.external ? ' target="_blank" rel="noopener"' : ""}><span>${esc(c.button.label)}</span></a></div>` : ""}
          </div>
        </div>
      </div>`).join("")}
    </div>
  </div>
</div>
</div>`;
}

function pageContent(title, html, { scheme = "color-scheme-1" } = {}) {
  return `
<div class="shopify-section">
<section class="index-page section-padding ${scheme}" style="--PT: 50px; --PB: 50px;">
  <div class="hero__content__wrapper text-left wrapper">
    <div class="hero__content hero__content--compact">
      <h1 class="hero__title heading-medium">${esc(title)}</h1>
      <div class="hero__rte body-medium"><div class="rte">${html}</div></div>
    </div>
  </div>
</section>
</div>`;
}

function accordion(title, items) {
  return `
<div class="shopify-section">
<div class="accordion-group section-padding color-scheme-1" style="--PT: 50px; --PB: 50px; --accordion-columns: 1;">
  <div class="faq wrapper--narrow" data-section-type="faq">
    <collapsible-elements single="true">
      <div class="accordion-group__items">
        <h3 class="accordion__heading heading-medium">${esc(title)}</h3>
        ${items.map(([q, a]) => `
        <details class="accordion" data-collapsible>
          <summary class="accordion__title font-heading heading-small" data-collapsible-trigger>${esc(q)}${ICONS.arrowDown}</summary>
          <div class="accordion__body rte" data-collapsible-body><div class="accordion__content" data-collapsible-content>${a}</div></div>
        </details>`).join("")}
      </div>
    </collapsible-elements>
  </div>
</div>
</div>`;
}

function textPromo(text) {
  return `
<div class="shopify-section">
<section class="text-promo section-padding wrapper--full-padded" data-section-type="promo" style="--PT: 50px; --PB: 50px; --inner: 50px;">
  <div class="text-promo-inner text-center text-promo-inner--border">
    <div class="hero__content hero__content--transparent"><h2 class="hero__title heading-size-1">${esc(text)}</h2></div>
  </div>
</section>
</div>`;
}

module.exports = {
  CARD_RATIO, figure, placeholder, productCard, productSlider, productGrid, gridHeading,
  hero, richText, collectionsList, brick, columns, pageContent, accordion, textPromo,
};
