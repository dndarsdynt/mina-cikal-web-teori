(function (globalWindow) {
  'use strict';

  const MinaCikal = globalWindow.MinaCikal;
  const appState = MinaCikal.repo.loadState(true);
  appState.products = appState.products || [];

  const lowStockThreshold =
    appState.settings && appState.settings.lowStockThreshold != null
      ? Number(appState.settings.lowStockThreshold)
      : 1000;
  const activeProducts = appState.products
    .filter(product => product.active)
    .sort((a, b) => (Number(a.bakNumber) || 0) - (Number(b.bakNumber) || 0));

  const urlParams = new URLSearchParams(location.search);
  let activeTab = urlParams.get('tab') === 'favorit' ? 'favorit' : 'all';

  const filters = {
    jenis: urlParams.get('jenis') || 'all',
    bak: urlParams.get('bak') || 'all',
    searchText: ''
  };
  if (!['mutiara', 'masamo'].includes(filters.jenis)) {
    filters.jenis = 'all';
  }

  const gridEl = document.getElementById('grid');
  const searchInput = document.getElementById('catalog-search');
  const jenisSelect = document.getElementById('jenis');
  const bakSelect = document.getElementById('bak');
  const tabAllBtn = document.getElementById('tab-all-btn');
  const tabFavBtn = document.getElementById('tab-fav-btn');
  const favBadgeCountEl = document.getElementById('fav-badge-count');

  function getIcon(name) {
    if (MinaCikal.icons && MinaCikal.icons.svg) {
      return MinaCikal.icons.svg(name);
    }
    return '';
  }

  function populateBakOptions() {
    if (!bakSelect) return;
    const availableBaks = [...new Set(activeProducts.map(product => Number(product.bakNumber)))].sort(
      (a, b) => a - b
    );
    bakSelect.innerHTML =
      '<option value="all">Semua bak</option>' +
      availableBaks.map(bakNum => `<option value="${bakNum}">Bak ${bakNum}</option>`).join('');

    if (!availableBaks.includes(Number(filters.bak))) {
      filters.bak = 'all';
    }
    bakSelect.value = filters.bak;
  }

  function updateTabButtons() {
    if (tabAllBtn) tabAllBtn.classList.toggle('active', activeTab === 'all');
    if (tabFavBtn) tabFavBtn.classList.toggle('active', activeTab === 'favorit');

    const favoriteIds = MinaCikal.favorites ? MinaCikal.favorites.get() : [];
    if (favBadgeCountEl) {
      favBadgeCountEl.textContent = `(${favoriteIds.length})`;
    }
  }

  function getFilteredProducts(favoriteIds) {
    const keyword = filters.searchText.trim().toLowerCase();
    const favSet = favoriteIds.map(String);

    return activeProducts.filter(product => {
      if (activeTab === 'favorit' && !favSet.includes(String(product.id))) {
        return false;
      }

      const matchJenis = filters.jenis === 'all' || product.type === filters.jenis;
      const matchBak = filters.bak === 'all' || Number(product.bakNumber) === Number(filters.bak);
      const sizeText =
        product.sizeMinCm != null && product.sizeMaxCm != null
          ? `${product.sizeMinCm}-${product.sizeMaxCm} cm`.toLowerCase()
          : '';
      const matchSearch =
        !keyword ||
        String(product.type || '').toLowerCase().includes(keyword) ||
        `bak ${product.bakNumber}`.toLowerCase().includes(keyword) ||
        sizeText.includes(keyword);

      return matchJenis && matchBak && matchSearch;
    });
  }

  function render() {
    updateTabButtons();
    const favoriteIds = MinaCikal.favorites ? MinaCikal.favorites.get() : [];
    const filteredList = getFilteredProducts(favoriteIds);

    if (!gridEl) return;

    if (!activeProducts.length) {
      gridEl.innerHTML = `
        <div class="catalog-empty-card" id="catalog-empty-initial">
          <div class="catalog-empty-icon">${getIcon('fish')}</div>
          <h3 class="catalog-empty-title">Belum ada bibit yang ditampilkan</h3>
          <p class="catalog-empty-sub">Katalog bibit sedang disiapkan oleh pengelola Mina Cikal.</p>
        </div>`;
      return;
    }

    if (activeTab === 'favorit' && !favoriteIds.length) {
      gridEl.innerHTML = `
        <div class="catalog-empty-card" id="catalog-empty-fav">
          <div class="catalog-empty-icon catalog-empty-icon--fav">${getIcon('heart')}</div>
          <h3 class="catalog-empty-title">Belum Ada Bibit Favorit</h3>
          <p class="catalog-empty-sub">
            Klik ikon hati pada kartu bibit lele untuk menyimpannya ke daftar favorit Anda.
          </p>
          <button type="button" class="btn btn--primary" id="btn-browse-all">Lihat Semua Bibit</button>
        </div>`;

      const browseBtn = document.getElementById('btn-browse-all');
      if (browseBtn) {
        browseBtn.addEventListener('click', () => {
          activeTab = 'all';
          render();
        });
      }
      return;
    }

    if (!filteredList.length) {
      gridEl.innerHTML = `
        <div class="catalog-empty-card" id="catalog-empty-filter">
          <div class="catalog-empty-icon">${getIcon('search')}</div>
          <h3 class="catalog-empty-title">Tidak ada bibit yang cocok</h3>
          <p class="catalog-empty-sub">Coba ubah filter jenis lele, ukuran bak, atau kata pencarian Anda.</p>
        </div>`;
      return;
    }

    gridEl.innerHTML = filteredList
      .map(product => MinaCikal.ui.productCard(product, lowStockThreshold))
      .join('');
  }

  if (jenisSelect) {
    jenisSelect.value = filters.jenis;
    jenisSelect.addEventListener('change', event => {
      filters.jenis = event.target.value;
      render();
    });
  }

  if (bakSelect) {
    bakSelect.addEventListener('change', event => {
      filters.bak = event.target.value;
      render();
    });
  }

  if (tabAllBtn) {
    tabAllBtn.addEventListener('click', () => {
      activeTab = 'all';
      render();
    });
  }

  if (tabFavBtn) {
    tabFavBtn.addEventListener('click', () => {
      activeTab = 'favorit';
      render();
    });
  }

  if (gridEl) {
    gridEl.addEventListener('click', event => {
      const favBtn = event.target.closest('[data-fav-id]');
      if (!favBtn) return;

      event.preventDefault();
      event.stopPropagation();

      const productId = favBtn.getAttribute('data-fav-id');
      if (MinaCikal.favorites && MinaCikal.favorites.toggle) {
        const result = MinaCikal.favorites.toggle(productId);
        favBtn.classList.toggle('is-active', result.isFavorite);
        favBtn.title = result.isFavorite ? 'Hapus dari favorit' : 'Tambah ke favorit';
        updateTabButtons();
        if (activeTab === 'favorit') {
          render();
        }
      }
    });
  }

  if (searchInput) {
    searchInput.addEventListener('input', event => {
      filters.searchText = event.target.value;
      render();
    });
  }

  populateBakOptions();
  render();
})(window);
