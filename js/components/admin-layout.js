(function (globalWindow) {
  'use strict';

  const MinaCikal = globalWindow.MinaCikal;

  function getIcon(name) {
    if (MinaCikal.icons && MinaCikal.icons.svg) {
      return MinaCikal.icons.svg(name);
    }
    return '';
  }

  function getAdminMenuItems(state) {
    const lowStockThreshold = (state.settings && state.settings.lowStockThreshold) || 1000;
    const lowStockCount = (state.products || []).filter(
      product => product.active && product.stockCount <= lowStockThreshold
    ).length;

    const pendingOrdersCount = (state.orders || []).filter(
      order =>
        (order.orderStatus === 'awaiting_confirmation' && order.paymentStatus === 'paid') ||
        order.needsFollowUp
    ).length;

    const reviewsCount = (state.reviews || []).length;

    return [
      { title: 'Ringkasan', file: 'ringkasan.html', icon: 'dashboard', badge: null },
      {
        title: 'Produk & Stok',
        file: 'produk-stok.html',
        icon: 'fish',
        badge: lowStockCount > 0 ? String(lowStockCount) : null
      },
      {
        title: 'Pesanan',
        file: 'pesanan.html',
        icon: 'cart',
        badge: pendingOrdersCount > 0 ? String(pendingOrdersCount) : null
      },
      {
        title: 'Jadwal & Pengiriman',
        file: 'jadwal-pengiriman.html',
        icon: 'calendar',
        badge: null
      },
      { title: 'Pelanggan', file: 'pelanggan.html', icon: 'user', badge: null },
      {
        title: 'Ulasan',
        file: 'ulasan.html',
        icon: 'star',
        badge: reviewsCount > 0 ? String(reviewsCount) : null
      },
      { title: 'Laporan', file: 'laporan.html', icon: 'chart', badge: null },
      { title: 'Pengaturan', file: 'pengaturan.html', icon: 'gear', badge: null }
    ];
  }

  function renderSidebar(activeFile, menuItems) {
    const sideEl = document.getElementById('admin-side');
    if (!sideEl) return;

    const navHtml = menuItems
      .map(item => {
        const isCurrent = item.file === activeFile;
        const activeClass = isCurrent ? 'active' : '';
        const ariaCurrent = isCurrent ? 'aria-current="page"' : '';
        const badgeHtml = item.badge ? `<span class="admin-nav-badge">${item.badge}</span>` : '';

        return `
          <a class="admin-nav-item ${activeClass}" href="${item.file}" ${ariaCurrent}>
            <span class="admin-nav-icon">${getIcon(item.icon)}</span>
            <span class="admin-nav-label">${item.title}</span>
            ${badgeHtml}
          </a>`;
      })
      .join('');

    sideEl.className = 'admin-sidebar-shell';
    sideEl.innerHTML = `
      <div class="admin-side-brand">
        <div class="admin-brand-text">
          <strong class="admin-brand-name">Mina Cikal</strong>
          <span class="admin-brand-role">Admin dashboard</span>
        </div>
      </div>

      <nav aria-label="Menu dashboard" class="admin-side-nav">
        ${navHtml}
      </nav>

      <div class="admin-side-footer">
        <div class="admin-side-user">
          <span class="admin-user-avatar">${getIcon('user')}</span>
          <div class="admin-user-info">
            <strong class="admin-user-title">Pemilik Mina Cikal</strong>
            <span class="admin-user-sub">Administrator</span>
          </div>
        </div>
        <button type="button" class="admin-logout-btn" data-logout title="Keluar dari admin">
          ${getIcon('arrow')}
        </button>
      </div>`;

    sideEl.onclick = event => {
      if (event.target.closest('[data-logout]')) {
        MinaCikal.auth.logout();
        location.href = '../../index.html';
      }
    };
  }

  function renderTopHeader() {
    const topHeaderEl = document.getElementById('admin-top-header');
    if (!topHeaderEl) return;

    const todayStr = new Date().toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    const currentQuery = new URLSearchParams(location.search).get('q') || '';
    const escapedQuery =
      MinaCikal.format && MinaCikal.format.esc ? MinaCikal.format.esc(currentQuery) : currentQuery;

    topHeaderEl.className = 'admin-top-header-bar';
    topHeaderEl.innerHTML = `
      <div class="admin-top-greeting">
        <span class="admin-date-text">${todayStr}</span>
        <h2 class="admin-greeting-title">Selamat datang, Admin Mina Cikal</h2>
      </div>

      <div class="admin-top-actions">
        <form class="admin-search-wrap" id="admin-global-search-form" action="pesanan.html" method="get">
          <span class="admin-search-icon">${getIcon('search')}</span>
          <input type="text" name="q" class="admin-search-input" placeholder="Cari pesanan atau pelanggan..." value="${escapedQuery}">
        </form>

        <a class="admin-view-site-btn" href="../../index.html" target="_blank" rel="noopener">
          <span>Lihat situs</span>
          <span class="btn-arrow">${getIcon('arrow')}</span>
        </a>
      </div>`;
  }

  function render(activeFile) {
    if (!MinaCikal.auth.isAdmin()) {
      document.body.hidden = true;
      location.replace('../masuk.html?next=admin/' + activeFile);
      return false;
    }

    const state = MinaCikal.repo ? MinaCikal.repo.loadState() : { orders: [], products: [], reviews: [] };
    const menuItems = getAdminMenuItems(state);

    renderSidebar(activeFile, menuItems);
    renderTopHeader();
    document.querySelectorAll('[data-i]').forEach(el => {
      el.innerHTML = getIcon(el.dataset.i);
    });
    return true;
  }

  MinaCikal.adminLayout = {
    render
  };
})(window);
