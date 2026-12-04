(async function () {
  "use strict";
  const { ready } = window.LDAY;
  const { settings } = await ready;

  document.querySelectorAll("[data-setting]").forEach((el) => {
    const value = settings[el.dataset.setting];
    if (value) el.textContent = value;
  });

  const about = document.getElementById("about-text");
  if (about && settings.aboutText) {
    about.replaceChildren(...settings.aboutText.split(/\n\s*\n/).map((para) => {
      const p = document.createElement("p");
      p.textContent = para.trim();
      return p;
    }));
  }

  const links = {
    whatsapp: settings.whatsappNumber ? `https://wa.me/${settings.whatsappNumber}` : "",
    instagram: settings.instagramUrl || "",
    email: settings.email ? `mailto:${settings.email}` : "",
  };
  const labels = {
    whatsapp: settings.whatsappNumber ? `+${settings.whatsappNumber}` : "",
    instagram: settings.instagramHandle || "",
    email: settings.email || "",
  };

  document.querySelectorAll("[data-contact]").forEach((card) => {
    const kind = card.dataset.contact;
    if (!links[kind]) {
      card.hidden = true;
      return;
    }
    const a = card.querySelector("a");
    a.href = links[kind];
    const label = card.querySelector("[data-contact-label]");
    if (label) label.textContent = labels[kind];
  });

  const grid = document.querySelector(".contact-grid");
  if (grid) {
    const visible = grid.querySelectorAll("[data-contact]:not([hidden])").length;
    grid.dataset.count = String(visible);
  }
})();
