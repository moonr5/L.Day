const { esc, categoryUrl, whatsappLink } = require("./html");
const { ICONS } = require("./icons");

const LOGO = "/images/brand/lday-logo-black.png";

function navItems(settings) {
  const categories = (settings.categories || []).map((c) => [c, categoryUrl(c)]);
  return [
    { label: "Shop", href: "/shop", children: [["All pieces", "/shop"], ...categories] },
    { label: "Our Story", href: "/about" },
    { label: "Shipping & Returns", href: "/shipping-returns" },
    { label: "Contact", href: "/contact" },
  ];
}

function announcement(settings) {
  const messages = String(settings.announcement || "").split(/\s+·\s+/).filter(Boolean);
  if (!messages.length) return "";
  return `
<div class="shopify-section shopify-section-group-group-header page-announcement">
  <div class="announcement__wrapper announcement__wrapper--top color-scheme-1 lday-band lday-band--announcement" style="--PT: 0px; --PB: 0px; --text-size: var(--font-body-small); --text-align: center; --justify-content: center;">
    <div class="announcement__bar-outer section-padding" style="--padding-scrolling: 10px;">
      <div class="announcement__bar-holder">
        <div class="announcement__slide announcement__bar lday-announcement">
          ${messages.map((m) => `
          <div class="announcement__message"><div class="announcement__scale"><div class="announcement__text"><div class="body-small"><p>${esc(m)}</p></div></div></div></div>`).join("")}
        </div>
      </div>
    </div>
  </div>
</div>`;
}

function logo(settings, eager = true) {
  return `
  <div class="header__logo header__logo--image">
    <a class="header__logo__link" href="/" aria-label="${esc(settings.shopName)}"><figure class="logo__img logo__img--color image-wrapper lazy-image" style="--aspect-ratio: 2.3490;"><img src="${LOGO}" alt="${esc(settings.shopName)} logo" width="902" height="384" loading="${eager ? "eager" : "lazy"}"></figure></a>
  </div>`;
}

function searchPopdown(id) {
  return `
        <header-search-popdown>
          <details>
            <summary class="navlink navlink--search" aria-haspopup="dialog" title="Search">${ICONS.search}${ICONS.cancel}<span class="visually-hidden">Search</span></summary>
            <div class="search-popdown" aria-label="Search" data-popdown>
              <div class="wrapper">
                <div class="search-popdown__main">
                  <form class="search-form" action="/shop" method="get" role="search">
                    <button class="search-popdown__submit" type="submit" aria-label="Search">${ICONS.search}</button>
                    <div class="input-holder">
                      <label for="SearchInput--${id}" class="visually-hidden">Search</label>
                      <input type="search" id="SearchInput--${id}" name="q" value="" placeholder="Search" aria-label="Search our store" autocomplete="off" autocapitalize="off" spellcheck="false">
                    </div>
                  </form>
                  <div class="search-popdown__close">
                    <button type="button" class="search-popdown__close__button" title="Close" data-popdown-close>${ICONS.cancel}</button>
                  </div>
                </div>
              </div>
            </div>
            <span class="underlay" data-popdown-underlay></span>
          </details>
        </header-search-popdown>`;
}

function cartLink(extraClass = "") {
  return `
      <a href="/cart" class="navlink navlink--cart navlink--cart--icon ${extraClass}" title="Bag">
        <div class="navlink__cart__content">
          <span class="visually-hidden">Bag</span>
          <span class="header__cart__status__holder" role="status">
            <cart-count class="header__cart__status" data-cart-count="0" data-limit="10" aria-live="polite" aria-atomic="true">0</cart-count>
            ${ICONS.bag}
          </span>
        </div>
      </a>`;
}

function desktopMenu(items, current) {
  return items.map((item, i) => {
    const active = current === item.href ? " is-active" : "";
    if (!item.children) {
      return `
<div class="menu__item child${active}">
  <a href="${item.href}" data-top-link class="navlink navlink--toplevel"><span class="navtext">${esc(item.label)}</span></a>
</div>`;
    }
    return `
<hover-disclosure class="menu__item parent${active}" aria-haspopup="true" aria-expanded="false" aria-controls="dropdown-${i}" role="button">
  <a href="${item.href}" data-top-link class="navlink navlink--toplevel"><span class="navtext">${esc(item.label)}</span></a>
  <div class="header__dropdown" id="dropdown-${i}">
    <div class="header__dropdown__wrapper">
      <div class="header__dropdown__inner">
        ${item.children.map(([label, href], j) => `
        <a href="${href}" data-stagger class="navlink navlink--child" style="transition-delay: ${10 + j * 45}ms;"><span class="navtext">${esc(label)}</span></a>`).join("")}
      </div>
    </div>
  </div>
</hover-disclosure>`;
  }).join("");
}

function header(settings, current) {
  const items = navItems(settings);
  return `
<div class="shopify-section shopify-section-group-group-header page-header">
<style>:root { --HEADER-HEIGHT: 140px; --HEADER-HEIGHT-MEDIUM: 134px; --HEADER-HEIGHT-MOBILE: 89px; --icon-add-cart: var(--ICON-ADD-BAG); }
  .theme__header { --PT: 15px; --PB: 15px; }
  .header__logo__link { --logo-padding: 42.5721%; --logo-width-desktop: 185px; --logo-width-mobile: 120px; }</style>
<header-component class="header__wrapper js__show__mobile" data-header-wrapper data-header-style="logo_beside" data-section-type="header">
  <header class="theme__header" role="banner" data-header-height>
    <div class="section-padding">
      <div class="header__mobile">
        <div class="header__mobile__left">
          <div class="header__mobile__button">
            <button class="header__mobile__hamburger" data-drawer-toggle="hamburger" aria-label="Show menu" aria-haspopup="true" aria-expanded="false" aria-controls="header-menu">${ICONS.menu}</button>
          </div>
          <div class="header__mobile__button">${searchPopdown("mobile")}</div>
        </div>
        ${logo(settings)}
        <div class="header__mobile__right">
          <div class="header__mobile__button">${cartLink()}</div>
        </div>
      </div>

      <div class="header__desktop" data-header-desktop>
        <div class="header__desktop__upper" data-takes-space-wrapper>
          <div data-child-takes-space class="header__desktop__bar__l">${logo(settings)}</div>
          <div data-child-takes-space class="header__desktop__bar__c">
            <nav class="header__menu" aria-label="Main">
              ${desktopMenu(items, current)}
              <div class="hover__bar"></div>
              <div class="hover__bg"></div>
            </nav>
          </div>
          <div data-child-takes-space class="header__desktop__bar__r">
            <div class="header__desktop__buttons header__desktop__buttons--icons">
              <div class="header__desktop__button">${searchPopdown("desktop")}</div>
              <div class="header__desktop__button">${cartLink()}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </header>
</header-component>
<div class="header__backfill" data-header-backfill></div>
</div>`;
}

function mobileMenu(settings) {
  const items = navItems(settings);
  const rows = items.map((item, i) => {
    if (!item.children) {
      return `
<div class="sliderule__wrapper">
  <div class="sliderow"><a class="sliderow__title" href="${item.href}"><span>${esc(item.label)}</span></a></div>
</div>`;
    }
    const id = `sliderule-${i}`;
    return `
<div class="sliderule__wrapper"><mobile-sliderule id="${id}">
  <button class="sliderow" type="button" data-sliderule-open="${id}" aria-haspopup="true" aria-expanded="false" aria-controls="${id}">
    <span class="sliderow__title"><span>${esc(item.label)}</span>
      <span class="sliderule__chevron sliderule__chevron--right">${ICONS.arrowRight}<span class="visually-hidden">Show menu</span></span>
    </span>
  </button>
  <div class="mobile__menu__dropdown sliderule__panel" data-sliderule="1" data-scroll-lock-scrollable>
    <div class="sliderow sliderow--back">
      <button class="sliderow__back-button" type="button" data-sliderule-close="${id}">
        <span class="sliderule__chevron sliderule__chevron--left">${ICONS.arrowLeft}<span class="visually-hidden">Exit menu</span></span>
      </button>
      <a class="sliderow__title" href="${item.href}"><span>${esc(item.label)}</span></a>
    </div>
    <div class="sliderow__links" data-links>
      ${item.children.map(([label, href]) => `
      <div class="sliderule__wrapper"><div class="sliderow" role="button"><a class="sliderow__title" href="${href}"><span>${esc(label)}</span></a></div></div>`).join("")}
    </div>
  </div>
</mobile-sliderule></div>`;
  }).join("");

  const instagram = settings.instagramUrl
    ? `
<div class="sliderule__wrapper">
  <div class="sliderow"><a class="sliderow__title" href="${esc(settings.instagramUrl)}" target="_blank" rel="noopener"><span>Instagram ${esc(settings.instagramHandle)}</span></a></div>
</div>`
    : "";

  return `
<div class="shopify-section shopify-section-group-group-header">
<mobile-menu class="mobile-menu color-scheme-1" data-section-type="mobile-menu">
  <header-drawer class="drawer drawer--header" data-drawer aria-label="Menu" id="mobile-menu">
    <div class="drawer__inner" data-drawer-inner>
      <header class="drawer__head">
        <button class="drawer__close" data-drawer-close aria-label="Close menu" aria-haspopup="true" aria-expanded="true" aria-controls="mobile-menu">${ICONS.cancel}</button>
      </header>
      <div class="drawer__body">
        <div class="drawer__content" data-drawer-content>
          <div class="drawer__content__scroll" data-scroll-lock-scrollable>
            <div class="mobile-menu__block mobile-menu__block--menu block-padding" data-mobile-menu-block style="--bg: transparent; --block-padding-bottom: 14px;">
              <div class="mobile-menu__block-inner">
                <nav class="drawer__menu" data-sliderule-pane="0" data-scroll-lock-scrollable style="--icon-size: calc(var(--font-body-large) * 1.5);">
                  <div class="drawer__main-menu body-large">${rows}${instagram}</div>
                </nav>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <span class="underlay drawer__underlay" data-drawer-underlay></span>
  </header-drawer>
</mobile-menu>
</div>`;
}

function footer(settings) {
  const categories = (settings.categories || [])
    .map((c) => `<li><a href="${categoryUrl(c)}">${esc(c)}</a></li>`).join("");
  const wa = whatsappLink(settings);
  const year = new Date().getFullYear();
  const block = (title, width, body) => `
<details class="footer__block footer__block--menu" style="--desktop-width: ${width};" data-collapsible desktop="false" mobile="true" disabled open="true">
  <summary class="h3 footer__block__title heading-medium" data-collapsible-trigger tabindex="-1">${title}${ICONS.arrowDown}</summary>
  <div data-collapsible-body>${body}</div>
</details>`;

  const contactCta = wa
    ? `<a class="btn btn--full btn--primary btn--solid" href="${esc(wa)}" target="_blank" rel="noopener"><span>Chat on WhatsApp</span></a>`
    : settings.instagramUrl
      ? `<a class="btn btn--full btn--primary btn--solid" href="${esc(settings.instagramUrl)}" target="_blank" rel="noopener"><span>Message on Instagram</span></a>`
      : "";

  return `
<div class="shopify-section shopify-section-group-group-footer">
<style>.site-footer-wrapper { --PT: 75px; --PB: 30px; --item-count: 4; }
  .shopify-section-group-group-footer { --border: #212121; }</style>
<footer class="site-footer-wrapper section-padding color-scheme-1 lday-band lday-band--footer">
  <div class="site-footer wrapper--full-padded">
    <collapsible-elements>
      <div class="footer__blocks">
        <details class="footer__block footer__block--text" style="--desktop-width: 30%;" data-collapsible desktop="false" mobile="false" disabled open="true">
          <summary class="h3 footer__block__title heading-medium" data-collapsible-trigger tabindex="-1">${esc(settings.shopName)}${ICONS.arrowDown}</summary>
          <div data-collapsible-body>
            <div data-collapsible-content><div class="rte"><p>${esc(settings.tagline)}</p><p>Every piece is hand-selected, checked and described honestly by us, so beautiful things can be loved again.</p></div></div>
          </div>
          ${settings.instagramUrl ? `
          <ul class="socials socials--thin"><li>
            <a href="${esc(settings.instagramUrl)}" title="${esc(settings.shopName)} on Instagram" rel="noopener" target="_blank" class="social-link">${ICONS.instagram}<span class="icon-fallback-text">Instagram</span></a>
          </li></ul>` : ""}
        </details>
        ${block("SHOP", "15%", `<ul class="footer__quicklinks unstyled" data-collapsible-content><li><a href="/shop">All pieces</a></li>${categories}</ul>`)}
        ${block("INFORMATION", "20%", `<ul class="footer__quicklinks unstyled" data-collapsible-content>
          <li><a href="/about">Our Story</a></li>
          <li><a href="/shipping-returns">Shipping &amp; Returns</a></li>
          <li><a href="/privacy">Privacy Policy</a></li>
          <li><a href="/contact">Contact Us</a></li>
          <li><a href="/cart">Your Bag</a></li>
        </ul>`)}
        <div class="footer__block footer__block--newsletter" style="--desktop-width: 35%;">
          <div class="footer__newsletter__wrapper">
            <h2 class="footer__block__title heading-medium">ORDER &amp; QUESTIONS</h2>
            <div class="rte footer__newsletter__text"><p>Add your favourite pieces to the bag and send your order to us directly. We reply personally to confirm availability, shipping and payment.</p></div>
            ${contactCta ? `<div class="input-row">${contactCta}</div>` : ""}
          </div>
        </div>
      </div>
    </collapsible-elements>
  </div>
</footer>
</div>
<div class="shopify-section shopify-section-group-group-footer">
<section class="anchor-logo section-padding color-scheme-1 lday-band" style="--PT: 60px; --PB: 30px;">
  <div class="wrapper--full-padded">
    <a href="/" class="anchor-logo__link" aria-label="${esc(settings.shopName)}"><figure class="image-wrapper lazy-image" style="--aspect-ratio: 2.3490;"><img src="${LOGO}" alt="${esc(settings.shopName)} logo" width="902" height="384" loading="lazy"></figure></a>
  </div>
</section>
<div class="lday-footer-bottom color-scheme-1 lday-band">
  <div class="wrapper--full-padded body-x-small">
    <span>&copy; ${year} ${esc(settings.shopName)}</span>
    <span>${esc(settings.tagline)}</span>
  </div>
</div>
</div>`;
}

function clientConfig(settings) {
  const config = {
    shopName: settings.shopName,
    currency: settings.currency,
    locale: settings.locale,
    whatsappNumber: settings.whatsappNumber,
    instagramUrl: settings.instagramUrl,
  };
  return JSON.stringify(config).replace(/</g, "\\u003c");
}

function renderLayout({ settings, title, description, template = "page", current = "", main }) {
  const pageTitle = title ? `${title} | ${settings.shopName}` : `${settings.shopName} | ${settings.tagline}`;
  return `<!doctype html>
<html class="no-js no-touch supports-cookies" lang="en">
<head>
  <meta charset="utf-8">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(pageTitle)}</title>
  <meta name="description" content="${esc(description || settings.tagline)}">
  <meta property="og:site_name" content="${esc(settings.shopName)}">
  <meta property="og:title" content="${esc(pageTitle)}">
  <link rel="icon" type="image/png" href="/images/brand/lday-favicon.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400&family=Jost:wght@300;400;500&display=swap">
  <link rel="stylesheet" href="/theme/theme.css">
  <link rel="stylesheet" href="/theme/custom.css">
  <link rel="stylesheet" href="/theme/swatches.css">
  <link rel="stylesheet" href="/theme/settings.css">
  <link rel="stylesheet" href="/theme/brand.css">
  <link rel="stylesheet" href="/theme/store.css">
  <script src="/theme/config.js"></script>
  <script src="/theme/vendor.js" defer></script>
  <script src="/theme/theme.js" defer></script>
  <script src="/theme/store.js" defer></script>
</head>
<body id="l-day" class="template-${template} grid-classic" data-animations="false">
  <a class="in-page-link visually-hidden skip-link" href="#MainContent">Skip to content</a>
  <div class="container" data-site-container>
    <div class="header-sections">
      ${announcement(settings)}
      ${header(settings, current)}
      ${mobileMenu(settings)}
    </div>
    <main role="main" id="MainContent" class="main-content">
      ${main}
    </main>
    ${footer(settings)}
  </div>
  <script type="application/json" id="lday-config">${clientConfig(settings)}</script>
</body>
</html>`;
}

module.exports = { renderLayout };
