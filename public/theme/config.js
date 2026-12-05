/* Settings that the Broadcast theme script expects from its Shopify layout. */
(function () {
  "use strict";
  const root = document.documentElement;
  root.classList.remove("no-js");
  root.classList.add("js");

  const outer = document.createElement("div");
  outer.style.cssText = "visibility:hidden;overflow:scroll;position:absolute;top:-9999px";
  root.appendChild(outer);
  root.style.setProperty("--scrollbar-width", `${outer.offsetWidth - outer.clientWidth}px`);
  outer.remove();

  const setHeights = () => {
    const h = window.innerHeight;
    root.style.setProperty("--full-height", `${h}px`);
    root.style.setProperty("--three-quarters", `${h * 0.75}px`);
    root.style.setProperty("--two-thirds", `${h * 0.66}px`);
    root.style.setProperty("--one-half", `${h * 0.5}px`);
    root.style.setProperty("--one-third", `${h * 0.33}px`);
    root.style.setProperty("--one-fifth", `${h * 0.2}px`);
  };
  setHeights();

  window.Shopify = window.Shopify || { designMode: false, routes: { root: "/" } };
  window.theme = {
    routes: {
      root: "/",
      cart_url: "/cart",
      cart_add_url: "/cart",
      cart_change_url: "/cart",
      cart_update_url: "/cart",
      product_recommendations_url: "/shop",
      predictive_search_url: "/shop",
    },
    assets: { photoswipe: "", rellax: "", smoothscroll: "" },
    strings: {
      addToCart: "Add to bag",
      sale: "Sale",
      soldOut: "Sold",
      unavailable: "Unavailable",
      free: "Free",
    },
    settings: {
      cartType: "page",
      enableQuickAdd: false,
      enableAnimations: false,
      collectionSwatchStyle: "limited",
      productPageSticky: false,
    },
    sliderArrows: {
      prev: '<button type="button" class="slider__button slider__button--prev" data-button-arrow data-button-prev>Previous</button>',
      next: '<button type="button" class="slider__button slider__button--next" data-button-arrow data-button-next>Next</button>',
    },
    moneyFormat: "{{amount}}",
    subtotal: 0,
    info: { name: "broadcast" },
  };
})();
