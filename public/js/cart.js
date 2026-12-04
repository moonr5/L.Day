(async function () {
  "use strict";
  const { api, esc, cart, ready, mediaHtml, isPurchasable } = window.LDAY;

  const root = document.getElementById("cart-root");
  const { settings, money } = await ready;

  let products = new Map();
  const form = { name: "", note: "" };

  async function fetchProducts() {
    const ids = cart.read().map((i) => i.id);
    if (!ids.length) {
      products = new Map();
      return;
    }
    const list = await api(`/api/products?ids=${ids.map(encodeURIComponent).join(",")}`);
    products = new Map(list.map((p) => [p.id, p]));
  }

  function linesWithProducts() {
    return cart.read()
      .map((line) => ({ ...line, product: products.get(line.id) }))
      .filter((l) => l.product);
  }

  function buildMessage(lines, total) {
    const rows = lines.map((l, i) => {
      const p = l.product;
      const brand = p.brand ? `${p.brand} – ` : "";
      return `${i + 1}. ${brand}${p.name}\n   Qty ${l.qty} × ${money(p.price)}\n   ${location.origin}/product/${p.slug}`;
    });
    return [
      `Hello ${settings.shopName}, I would like to order:`,
      "",
      ...rows,
      "",
      `Total: ${money(total)}`,
      form.name ? `Name: ${form.name}` : "",
      form.note ? `Note: ${form.note}` : "",
      "",
      "Please confirm availability, shipping and payment details. Thank you!",
    ].filter((line, i, arr) => line !== "" || arr[i - 1] !== "").join("\n");
  }

  function render() {
    const lines = linesWithProducts();
    const unavailable = lines.filter((l) => !isPurchasable(l.product));
    const orderable = lines.filter((l) => isPurchasable(l.product));

    if (!lines.length) {
      root.innerHTML = `
        <div class="empty">
          <h2>Your bag is empty</h2>
          <p>Discover hand-selected preloved pieces in our collection.</p>
          <a class="btn" href="/shop">Shop the collection</a>
        </div>`;
      return;
    }

    const total = orderable.reduce((sum, l) => sum + l.product.price * Math.min(l.qty, l.product.stock), 0);
    const count = orderable.reduce((n, l) => n + Math.min(l.qty, l.product.stock), 0);
    const whatsapp = settings.whatsappNumber;

    root.innerHTML = `
      <div class="cart">
        <div>
          ${lines.map((l) => {
            const p = l.product;
            const ok = isPurchasable(p);
            const qty = Math.min(l.qty, Math.max(p.stock, 1));
            const details = [p.brand, p.size, p.condition].filter(Boolean).map(esc).join(" · ");
            return `
              <div class="cart-line${ok ? "" : " is-sold"}">
                <a class="cart-line__media" href="/product/${encodeURIComponent(p.slug)}">${mediaHtml(p, { both: false })}</a>
                <div>
                  <h3><a href="/product/${encodeURIComponent(p.slug)}">${esc(p.name)}</a></h3>
                  <div class="cart-line__meta">${details}</div>
                  ${ok ? `
                    <div class="qty" role="group" aria-label="Quantity">
                      <button type="button" data-dec="${esc(p.id)}" aria-label="Decrease quantity">−</button>
                      <span>${qty}</span>
                      <button type="button" data-inc="${esc(p.id)}" aria-label="Increase quantity" ${qty >= p.stock ? "disabled" : ""}>+</button>
                    </div>` : `<p class="notice">This piece is ${p.status === "reserved" ? "reserved" : "sold"} and won't be included in your order.</p>`}
                  <button class="text-btn" type="button" data-remove="${esc(p.id)}">Remove</button>
                </div>
                <div class="cart-line__price">${ok ? esc(money(p.price * qty)) : ""}</div>
              </div>`;
          }).join("")}
        </div>

        <aside class="summary" aria-label="Order summary">
          <h2>Summary</h2>
          <div class="summary__row"><span>Items</span><span>${count}</span></div>
          <div class="summary__row"><span>Shipping</span><span>Confirmed on WhatsApp</span></div>
          <div class="summary__row summary__row--total"><span>Total</span><span>${esc(money(total))}</span></div>

          <div class="field">
            <label for="order-name">Your name (optional)</label>
            <input id="order-name" maxlength="80" autocomplete="name" value="${esc(form.name)}">
          </div>
          <div class="field">
            <label for="order-note">Note (optional)</label>
            <textarea id="order-note" rows="3" maxlength="500" placeholder="City for shipping, questions…">${esc(form.note)}</textarea>
          </div>

          ${whatsapp
            ? `<button class="btn btn--block" type="button" id="order-btn" ${orderable.length ? "" : "disabled"}>Order via WhatsApp</button>
               <p class="fine-print">WhatsApp opens with your order ready to send. We will reply to confirm availability, shipping cost and payment.</p>`
            : `<p class="notice">Online ordering is being set up. Please message us on Instagram with the pieces you'd like.</p>
               ${settings.instagramUrl ? `<a class="btn btn--block" href="${esc(settings.instagramUrl)}" target="_blank" rel="noopener">Message on Instagram</a>` : ""}`}
          ${unavailable.length ? `<p class="fine-print">Sold or reserved pieces are left out of the order.</p>` : ""}
        </aside>
      </div>`;

    root.querySelector("#order-name").addEventListener("input", (e) => { form.name = e.target.value; });
    root.querySelector("#order-note").addEventListener("input", (e) => { form.note = e.target.value; });

    const orderBtn = root.querySelector("#order-btn");
    if (orderBtn) {
      orderBtn.addEventListener("click", () => {
        const text = buildMessage(orderable.map((l) => ({ ...l, qty: Math.min(l.qty, l.product.stock) })), total);
        window.open(`https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
      });
    }
  }

  root.addEventListener("click", (e) => {
    const target = e.target.closest("button");
    if (!target) return;
    const { inc, dec, remove } = target.dataset;
    if (remove) cart.remove(remove);
    const id = inc || dec;
    if (id) {
      const line = cart.read().find((i) => i.id === id);
      const p = products.get(id);
      if (line && p) cart.setQty(id, line.qty + (inc ? 1 : -1), p.stock);
    }
  });

  document.addEventListener("cart:change", render);

  try {
    await fetchProducts();
    const known = cart.read().filter((i) => products.has(i.id));
    if (known.length !== cart.read().length) cart.write(known);
    render();
  } catch {
    root.innerHTML = `<p class="empty">Your bag could not be loaded. Please refresh the page.</p>`;
  }
})();
