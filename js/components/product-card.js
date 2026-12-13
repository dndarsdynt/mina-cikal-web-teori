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

  function getStockBadgeInfo(product, lowStockThreshold) {
    const stockCount = Number(product.stockCount) || 0;
    const threshold = lowStockThreshold == null ? 1000 : Number(lowStockThreshold);
    if (stockCount <= 0) {
      return { badgeClass: 'badge--out', label: 'Habis' };
    }
    if (threshold > 0 && stockCount < threshold) {
      return { badgeClass: 'badge--warn', label: 'Stok menipis' };
    }
    return { badgeClass: 'badge--ok', label: 'Tersedia' };
  }

  function photo(product) {
    const rootPath = document.body.dataset.root || '';
    const src = format.productImage(product, rootPath);
    const altText = `${escapeHtml(format.jenis(product.type))} Bak ${product.bakNumber}`;
    return `<img class="photo" src="${escapeHtml(src)}" alt="${altText}" loading="lazy">`;
  }

  function productCard(product, lowStockThreshold, basePath) {
    const badgeInfo = getStockBadgeInfo(product, lowStockThreshold);
    const detailHref = `${basePath || ''}detail-produk.html?id=${encodeURIComponent(product.id)}`;
    const isFav = MinaCikal.favorites && MinaCikal.favorites.has ? MinaCikal.favorites.has(product.id) : false;
    const favTitle = isFav ? 'Hapus dari favorit' : 'Tambah ke favorit';
    const typeLabel = escapeHtml(format.jenis(product.type));
    const sizeAttr = `${product.sizeMinCm ?? 0}-${product.sizeMaxCm ?? 0} cm`;

    return `
      <article
        class="pcard"
        data-product-id="${escapeHtml(product.id)}"
        data-product-type="${escapeHtml(product.type)}"
        data-product-bak="${escapeHtml(product.bakNumber)}"
        data-product-size="${escapeHtml(sizeAttr)}"
      >
        <a class="pcard__media" href="${detailHref}" aria-label="${typeLabel} Bak ${product.bakNumber}">
          ${photo(product)}
          <span class="pcard__badges">
            <span class="badge ${badgeInfo.badgeClass}">${badgeInfo.label}</span>
          </span>
          <button type="button" class="pcard__fav-btn ${isFav ? 'is-active' : ''}" data-fav-id="${escapeHtml(product.id)}" title="${favTitle}" aria-label="Favorit">
            ${getIcon('heart')}
          </button>
        </a>
        <div class="pcard__body">
          <div class="pcard__info">
            <h3 class="pcard__title">${typeLabel}</h3>
            <p class="pcard__size">Bak ${product.bakNumber} · ${escapeHtml(format.size(product))}</p>
          </div>
          <div class="pcard__footer">
            <div class="pcard__price-stock">
              <p class="pcard__price"><strong>${format.rupiah(product.pricePerFish)}</strong> <span class="muted">/ ekor</span></p>
              <p class="pcard__stock">Stok ${format.num(product.stockCount)} ekor</p>
            </div>
            <a class="pcard__action-btn" href="${detailHref}" title="Lihat Detail ${typeLabel} Bak ${product.bakNumber}" aria-label="Lihat Detail ${typeLabel} Bak ${product.bakNumber}">
              ${getIcon('arrow')}
            </a>
          </div>
        </div>
      </article>`;
  }

  MinaCikal.ui = Object.assign(MinaCikal.ui || {}, { productCard, photo });
})(window);
