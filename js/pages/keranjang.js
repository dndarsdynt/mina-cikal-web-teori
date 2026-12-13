(function (globalWindow) {
  'use strict';

  const MinaCikal = globalWindow.MinaCikal;
  const currentUser = MinaCikal.auth.current();
  if (!currentUser) {
    location.replace('masuk.html?next=keranjang.html');
    return;
  }

  const format = MinaCikal.format;
  const escapeHtml = format.esc;
  const rootPath = document.body.dataset.root || '';

  const emptyCardEl = document.getElementById('cart-empty');
  const cartLayoutEl = document.getElementById('cart-layout');
  const itemsContainerEl = document.getElementById('cart-items-container');
  const linesFishTextEl = document.getElementById('cart-lines-fish');
  const subtotalTextEl = document.getElementById('cart-subtotal-text');
  const totalValTextEl = document.getElementById('cart-total-val');

  let appState = MinaCikal.repo.loadState();
  const itemErrors = {};

  function getIcon(name) {
    if (MinaCikal.icons && MinaCikal.icons.svg) {
      return MinaCikal.icons.svg(name);
    }
    return '';
  }

  function findProduct(productId) {
    return (appState.products || []).find(product => product.id === productId);
  }

  function renderCartItemCard(cartItem) {
    const product = findProduct(cartItem.productId);
    if (!product || !product.active) {
      return `
        <article class="cart-item-card card">
          <p class="muted">Produk ini tidak lagi aktif di katalog.</p>
          <div>
            <button type="button" class="btn btn--danger btn--sm" data-del="${escapeHtml(cartItem.productId)}">
              ${getIcon('trash')} Hapus
            </button>
          </div>
        </article>`;
    }

    const stockCheck = MinaCikal.cart.checkQuantity(product, cartItem.quantity);
    const errorMessage = itemErrors[product.id] || (stockCheck.ok ? '' : stockCheck.error);
    const productId = escapeHtml(product.id);
    const imgSrc = format.productImage(product, rootPath);
    const title = escapeHtml(format.jenis(product.type));

    return `
      <article class="cart-item-card card">
        <div class="cart-item-main">
          <div class="cart-item-thumb">
            <img src="${escapeHtml(imgSrc)}" alt="${title} Bak ${product.bakNumber}">
          </div>
          <div class="cart-item-details">
            <div class="cart-item-head">
              <div>
                <h3 class="cart-item-title">${title}</h3>
                <p class="cart-item-sub">Bak ${product.bakNumber} · ukuran ${escapeHtml(format.size(product))}</p>
                <p class="cart-item-unit-price">${format.rupiah(product.pricePerFish)} / ekor</p>
              </div>
              <button type="button" class="btn-icon-del btn btn--outline btn--sm" data-del="${productId}" title="Hapus dari keranjang" aria-label="Hapus dari keranjang">
                ${getIcon('trash')}
              </button>
            </div>

            <div class="cart-item-ctrls">
              <div class="cart-qty-block">
                <span class="ctrl-label">Jumlah:</span>
                <div class="stepper-pill">
                  <button type="button" class="stepper-btn" data-adj="-100" data-id="${productId}" aria-label="Kurangi 100 ekor">-</button>
                  <span class="stepper-val">${format.num(cartItem.quantity)}</span>
                  <button type="button" class="stepper-btn" data-adj="100" data-id="${productId}" aria-label="Tambah 100 ekor">+</button>
                </div>
              </div>

              <div class="cart-subtotal-block">
                <span class="ctrl-label">Subtotal</span>
                <strong class="cart-subtotal-val">${format.rupiah(product.pricePerFish * cartItem.quantity)}</strong>
              </div>
            </div>
            ${errorMessage ? `<p class="error-msg-pill notice notice--warn" role="alert">${escapeHtml(errorMessage)}</p>` : ''}
          </div>
        </div>
        <div class="cart-item-notice">
          <span>Minimal pemesanan: <strong>500 ekor</strong> per variasi bak lele.</span>
        </div>
      </article>`;
  }

  function render() {
    appState = MinaCikal.repo.loadState();
    const cartItems = appState.cart || [];

    if (!cartItems.length) {
      if (emptyCardEl) emptyCardEl.hidden = false;
      if (cartLayoutEl) cartLayoutEl.hidden = true;
      return;
    }

    if (emptyCardEl) emptyCardEl.hidden = true;
    if (cartLayoutEl) cartLayoutEl.hidden = false;

    if (itemsContainerEl) {
      itemsContainerEl.innerHTML = cartItems.map(renderCartItemCard).join('');
    }

    const cartSummary = MinaCikal.cart.summary(appState);
    if (linesFishTextEl) {
      linesFishTextEl.textContent = `${cartSummary.lines} variasi · ${format.num(cartSummary.fish)} ekor`;
    }
    if (subtotalTextEl) subtotalTextEl.textContent = format.rupiah(cartSummary.subtotal);
    if (totalValTextEl) totalValTextEl.textContent = format.rupiah(cartSummary.subtotal);
  }

  function syncBadgesAndRender() {
    if (MinaCikal.layout && typeof MinaCikal.layout.updateHeaderBadges === 'function') {
      MinaCikal.layout.updateHeaderBadges();
    }
    render();
  }

  if (itemsContainerEl) {
    itemsContainerEl.addEventListener('click', event => {
      const delBtn = event.target.closest('[data-del]');
      if (delBtn) {
        const productId = delBtn.dataset.del;
        MinaCikal.cart.removeItem(appState, productId);
        delete itemErrors[productId];
        MinaCikal.repo.saveState(appState);
        syncBadgesAndRender();
        return;
      }

      const adjBtn = event.target.closest('[data-adj]');
      if (adjBtn) {
        const productId = adjBtn.dataset.id;
        const delta = Number(adjBtn.dataset.adj);
        const cartItem = (appState.cart || []).find(item => item.productId === productId);
        const product = findProduct(productId);
        if (!cartItem || !product) return;

        const nextQuantity = cartItem.quantity + delta;
        const validation = MinaCikal.cart.validate(product, nextQuantity);
        if (!validation.ok) {
          itemErrors[productId] = validation.reason;
          render();
          return;
        }

        delete itemErrors[productId];
        MinaCikal.cart.updateQuantity(appState, productId, nextQuantity);
        MinaCikal.repo.saveState(appState);
        syncBadgesAndRender();
      }
    });
  }

  render();
})(window);
