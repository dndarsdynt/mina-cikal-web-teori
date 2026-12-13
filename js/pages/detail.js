(function (globalWindow) {
  'use strict';

  const MinaCikal = globalWindow.MinaCikal;
  const format = MinaCikal.format;
  const escapeHtml = format.esc;

  function getIcon(name) {
    if (MinaCikal.icons && MinaCikal.icons.svg) {
      return MinaCikal.icons.svg(name);
    }
    return '';
  }

  const appState = MinaCikal.repo.loadState(true);
  appState.products = appState.products || [];

  const notFoundEl = document.getElementById('detail-not-found');
  const contentWrapEl = document.getElementById('detail-content-wrap');
  const breadcrumbCurrentEl = document.getElementById('breadcrumb-current-product');

  const mainImgEl = document.getElementById('detail-main-img');
  const stockBadgeEl = document.getElementById('detail-stock-badge');
  const certBoxEl = document.getElementById('detail-cert-box');
  const certNumEl = document.getElementById('detail-cert-num');
  const certImgEl = document.getElementById('detail-cert-img');

  const titleEl = document.getElementById('detail-title');
  const subtitleEl = document.getElementById('detail-subtitle');
  const priceEl = document.getElementById('detail-price');
  const stockCountEl = document.getElementById('detail-stock-count');
  const descEl = document.getElementById('detail-desc');
  const advBoxEl = document.getElementById('detail-adv-box');
  const advListEl = document.getElementById('detail-adv-list');

  const qtyInput = document.getElementById('qty');
  const qtyMinusBtn = document.getElementById('btn-qty-minus');
  const qtyPlusBtn = document.getElementById('btn-qty-plus');
  const qtyErrorEl = document.getElementById('qty-err');
  const subtotalEl = document.getElementById('sub');
  const addToCartBtn = document.getElementById('add');
  const feedbackEl = document.getElementById('ok');

  const productId = new URLSearchParams(location.search).get('id');
  const product = appState.products.find(item => item.id === productId && item.active);

  if (!product) {
    if (contentWrapEl) contentWrapEl.hidden = true;
    if (notFoundEl) notFoundEl.hidden = false;
    if (breadcrumbCurrentEl) breadcrumbCurrentEl.textContent = 'Tidak Ditemukan';
    return;
  }

  if (contentWrapEl) contentWrapEl.hidden = false;
  if (notFoundEl) notFoundEl.hidden = true;

  const lowThreshold = (appState.settings && appState.settings.lowStockThreshold) || 1000;
  const stockInfo = format.stock(product, lowThreshold);
  const minQty = (MinaCikal.cart && MinaCikal.cart.MIN_QTY) || 500;
  const fullLabel = `${format.jenis(product.type)} · Bak ${product.bakNumber}`;

  function parseAdvantages(rawAdvantages) {
    if (Array.isArray(rawAdvantages)) return rawAdvantages;
    if (!rawAdvantages) return [];
    return String(rawAdvantages)
      .split(',')
      .map(item => item.trim())
      .filter(Boolean);
  }

  function renderProductDetails() {
    if (breadcrumbCurrentEl) breadcrumbCurrentEl.textContent = fullLabel;
    if (titleEl) titleEl.textContent = format.jenis(product.type);
    if (subtitleEl) subtitleEl.textContent = `Bak ${product.bakNumber} · Ukuran ${format.size(product)}`;

    if (mainImgEl) {
      mainImgEl.src = format.productImage(product, '../');
      mainImgEl.alt = fullLabel;
    }

    if (stockBadgeEl) {
      let badgeClass = 'badge--ok';
      let badgeLabel = 'Tersedia';
      if (stockInfo.cls === 'low') {
        badgeClass = 'badge--warn';
        badgeLabel = 'Stok Menipis';
      } else if (stockInfo.cls === 'out') {
        badgeClass = 'badge--out';
        badgeLabel = 'Habis';
      }
      stockBadgeEl.className = `badge ${badgeClass}`;
      stockBadgeEl.textContent = badgeLabel;
    }

    const hasCert =
      product.type === 'masamo' && (product.certificateNumber || product.certificatePhoto);
    if (hasCert && certBoxEl) {
      certBoxEl.hidden = false;
      if (certNumEl && product.certificateNumber) {
        certNumEl.innerHTML = `Nomor Sertifikat: <strong>${escapeHtml(product.certificateNumber)}</strong>`;
        certNumEl.hidden = false;
      }
      if (certImgEl && product.certificatePhoto) {
        certImgEl.src = product.certificatePhoto;
        certImgEl.hidden = false;
      }
    }

    if (priceEl) priceEl.textContent = format.rupiah(product.pricePerFish);
    if (stockCountEl) stockCountEl.textContent = `${format.num(product.stockCount)} ekor`;
    if (descEl) {
      descEl.textContent =
        product.description ||
        `Bibit ikan lele unggul jenis ${format.jenis(product.type)} ukuran ${format.size(product)} hasil seleksi kolam Mina Cikal. Sehat, lincah, dan memiliki laju pertumbuhan optimal.`;
    }

    const advantages = parseAdvantages(product.advantages);
    if (advBoxEl && advListEl) {
      if (advantages.length) {
        advBoxEl.hidden = false;
        advListEl.innerHTML = advantages
          .map(
            item => `
            <li>
              <span>${getIcon('check')}</span>
              <span>${escapeHtml(item)}</span>
            </li>`
          )
          .join('');
      } else {
        advBoxEl.hidden = true;
      }
    }
  }

  function updateSubtotal() {
    if (!qtyInput || !subtotalEl) return;
    const qtyVal = Number(qtyInput.value);
    subtotalEl.textContent =
      Number.isInteger(qtyVal) && qtyVal > 0 ? format.rupiah(product.pricePerFish * qtyVal) : '-';
  }

  function hideQtyError() {
    if (qtyErrorEl) qtyErrorEl.hidden = true;
  }

  if (qtyInput) {
    qtyInput.min = minQty;
    qtyInput.value = minQty;
    qtyInput.addEventListener('input', () => {
      hideQtyError();
      updateSubtotal();
    });
  }

  if (qtyMinusBtn) {
    qtyMinusBtn.addEventListener('click', () => {
      if (!qtyInput) return;
      const currentVal = Number(qtyInput.value) || minQty;
      qtyInput.value = Math.max(minQty, currentVal - 100);
      hideQtyError();
      updateSubtotal();
    });
  }

  if (qtyPlusBtn) {
    qtyPlusBtn.addEventListener('click', () => {
      if (!qtyInput) return;
      const currentVal = Number(qtyInput.value) || minQty;
      qtyInput.value = Math.min(product.stockCount, currentVal + 100);
      hideQtyError();
      updateSubtotal();
    });
  }

  if (addToCartBtn) {
    if (stockInfo.cls === 'out') {
      addToCartBtn.disabled = true;
      addToCartBtn.textContent = 'Stok Habis';
    } else {
      addToCartBtn.addEventListener('click', () => {
        if (!qtyInput) return;
        const qtyVal = Number(qtyInput.value);
        const validation = MinaCikal.cart.validate(product, qtyVal);

        if (!validation.ok) {
          if (qtyErrorEl) {
            qtyErrorEl.textContent = validation.reason;
            qtyErrorEl.hidden = false;
          }
          return;
        }

        hideQtyError();
        MinaCikal.cart.addItem(appState, product.id, qtyVal);
        MinaCikal.repo.saveState(appState);

        if (MinaCikal.layout && typeof MinaCikal.layout.updateHeaderBadges === 'function') {
          MinaCikal.layout.updateHeaderBadges();
        }

        if (feedbackEl) {
          feedbackEl.innerHTML = `
            <div class="notice notice--ok">
              <span><strong>${format.num(qtyVal)} ekor</strong> bibit berhasil ditambahkan ke keranjang!</span>
              <a href="keranjang.html" class="btn btn--primary btn--sm">Lihat Keranjang</a>
            </div>`;
        }
      });
    }
  }

  renderProductDetails();
  updateSubtotal();
})(window);
