const svg = (name, body) =>
  `<svg aria-hidden="true" focusable="false" role="presentation" class="icon icon-${name}" viewBox="0 0 24 24">${body}</svg>`;

const ICONS = {
  menu: svg("menu", '<path d="M3 5h18M3 12h18M3 19h18" stroke="#000" stroke-linecap="round" stroke-linejoin="round"></path>'),
  search: svg("search", '<g stroke="currentColor"><path d="M10.85 2c2.444 0 4.657.99 6.258 2.592A8.85 8.85 0 1 1 10.85 2ZM17.122 17.122 22 22"></path></g>'),
  cancel: svg("cancel", '<path d="M6.758 17.243 12.001 12m5.243-5.243L12 12m0 0L6.758 6.757M12.001 12l5.243 5.243" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"></path>'),
  bag: svg("bag", '<path d="m19.26 9.696 1.385 9A2 2 0 0 1 18.67 21H5.33a2 2 0 0 1-1.977-2.304l1.385-9A2 2 0 0 1 6.716 8h10.568a2 2 0 0 1 1.977 1.696zM14 5a2 2 0 1 0-4 0" stroke="#000" stroke-linecap="round" stroke-linejoin="round"></path>'),
  arrowRight: svg("nav-arrow-right", '<path d="m9 6 6 6-6 6" stroke="#000" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"></path>'),
  arrowLeft: svg("nav-arrow-left", '<path d="m15 6-6 6 6 6" stroke="#000" stroke-linecap="round" stroke-linejoin="round"></path>'),
  arrowDown: svg("nav-arrow-down", '<path d="m6 9 6 6 6-6" stroke="#000" stroke-linecap="round" stroke-linejoin="round"></path>'),
  instagram: svg("instagram", '<path d="M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" stroke="#000" stroke-linecap="round" stroke-linejoin="round"></path><path d="M3 16V8a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z" stroke="#000"></path><path d="m17.5 6.51.01-.011" stroke="#000" stroke-linecap="round" stroke-linejoin="round"></path>'),
  whatsapp: svg("whatsapp", '<path d="M3.5 20.5 4.8 16A8.5 8.5 0 1 1 8 19.2l-4.5 1.3z" stroke="#000" stroke-linecap="round" stroke-linejoin="round"></path><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.5-2-1-1 .8c-1-.4-2.4-1.8-2.8-2.8l.8-1-1-2L9 8.5z" stroke="#000" stroke-linejoin="round"></path>'),
  email: svg("email", '<path d="M3 6h18v12H3z" stroke="#000" stroke-linejoin="round"></path><path d="m3 6 9 7 9-7" stroke="#000" stroke-linecap="round" stroke-linejoin="round"></path>'),
  box: svg("box", '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5v-9z" stroke="#000" stroke-linejoin="round"></path><path d="m3 7.5 9 4.5 9-4.5M12 12v9" stroke="#000" stroke-linejoin="round"></path>'),
  check: svg("check", '<path d="m5 12.5 4.5 4.5L19 7.5" stroke="#000" stroke-linecap="round" stroke-linejoin="round"></path>'),
  tag: svg("tag", '<path d="M3 12V3h9l9 9-9 9-9-9z" stroke="#000" stroke-linejoin="round"></path><circle cx="7.5" cy="7.5" r="1.5" stroke="#000"></circle>'),
};

module.exports = { ICONS };
