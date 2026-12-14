(function (globalWindow) {
  'use strict';

  const MinaCikal = globalWindow.MinaCikal;
  const rootPath = document.body.dataset.root || '';

  const FLOW_STEPS = [
    { num: 1, label: 'Keranjang' },
    { num: 2, label: 'Penerimaan' },
    { num: 3, label: 'Konfirmasi' }
  ];

  function escapeHtml(text) {
    if (text == null) return '';
    return String(text).replace(
      /[&<>"]/g,
      ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]
    );
  }

  function getPageFlags() {
    const pathLower = location.pathname.toLowerCase();
    const isKatalog = pathLower.includes('katalog');
    const isPesanan = pathLower.includes('pesanan');
    const isAkun = pathLower.includes('akun') || pathLower.includes('masuk');
    const isHome =
      !isKatalog &&
      !isPesanan &&
      !isAkun &&
      (pathLower.endsWith('index.html') ||
        pathLower.endsWith('/') ||
        !pathLower.includes('.html'));
    return { isKatalog, isPesanan, isAkun, isHome };
  }

  function buildAccountMenuHtml(currentUser, isAkunPage) {
    const svg = MinaCikal.icons.svg;

    if (!currentUser) {
      return `
        <a class="nav-pill nav-pill--account ${isAkunPage ? 'active' : ''}" href="${rootPath}pages/masuk.html">
          ${svg('user')}
          <span>Masuk</span>
        </a>`;
    }

    if (currentUser.role === 'admin') {
      return `
        <div class="user-dropdown-wrap">
          <button type="button" class="nav-pill nav-pill--account nav-pill--admin" id="user-menu-btn" aria-expanded="false" aria-haspopup="true">
            ${svg('user')}
            <span>Admin</span>
            ${svg('chevron')}
          </button>
          <div class="user-dropdown-menu" id="user-menu-dropdown">
            <div class="user-dropdown-header">
              <strong class="user-dropdown-name">${escapeHtml(currentUser.name || 'Administrator')}</strong>
              <span class="user-dropdown-email">${escapeHtml(currentUser.email || 'admin@minacikal.local')}</span>
            </div>
            <a class="user-dropdown-item" href="${rootPath}pages/admin/ringkasan.html">
              ${svg('list')}
              <span>Dashboard Admin</span>
            </a>
            <div class="user-dropdown-divider"></div>
            <button type="button" class="user-dropdown-item user-dropdown-item--logout" data-logout>
              ${svg('logout')}
              <span>Keluar</span>
            </button>
          </div>
        </div>`;
    }

    const firstName = currentUser.name ? currentUser.name.split(' ')[0] : 'Akun';
    return `
      <div class="user-dropdown-wrap">
        <button type="button" class="nav-pill nav-pill--account ${isAkunPage ? 'active' : ''}" id="user-menu-btn" aria-expanded="false" aria-haspopup="true">
          ${svg('user')}
          <span>${escapeHtml(firstName)}</span>
          ${svg('chevron')}
        </button>
        <div class="user-dropdown-menu" id="user-menu-dropdown">
          <div class="user-dropdown-header">
            <strong class="user-dropdown-name">${escapeHtml(currentUser.name || 'Pelanggan')}</strong>
            <span class="user-dropdown-email">${escapeHtml(currentUser.email || '')}</span>
          </div>
          <a class="user-dropdown-item ${isAkunPage ? 'active' : ''}" href="${rootPath}pages/akun.html">
            ${svg('user')}
            <span>Profil</span>
          </a>
          <a class="user-dropdown-item" href="${rootPath}pages/pesanan.html">
            ${svg('cart')}
            <span>Pesanan Saya</span>
          </a>
          <a class="user-dropdown-item" href="${rootPath}pages/katalog.html?tab=favorit">
            ${svg('heart')}
            <span>Favorit</span>
          </a>
          <div class="user-dropdown-divider"></div>
          <button type="button" class="user-dropdown-item user-dropdown-item--logout" data-logout>
            ${svg('logout')}
            <span>Keluar</span>
          </button>
        </div>
      </div>`;
  }

  function closeUserDropdown() {
    const dropdown = document.getElementById('user-menu-dropdown');
    const menuBtn = document.getElementById('user-menu-btn');
    if (dropdown && dropdown.classList.contains('show')) {
      dropdown.classList.remove('show');
      if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
    }
  }

  function renderHeader(state, currentUser, flags) {
    const headerEl = document.getElementById('site-header');
    if (!headerEl) return;

    const settings = state.settings;
    const cartCount = (state.cart || []).length;
    const pesananUrl = currentUser
      ? `${rootPath}pages/pesanan.html`
      : `${rootPath}pages/masuk.html?next=pesanan.html`;
    const keranjangUrl = currentUser
      ? `${rootPath}pages/keranjang.html`
      : `${rootPath}pages/masuk.html?next=keranjang.html`;

    headerEl.innerHTML = `
      <div class="container">
        <div class="nav-shell">
          <a class="nav-brand" href="${rootPath}index.html">
            <span class="nav-brand-text">
              <strong class="nav-brand-title">${escapeHtml(settings.name || 'Mina Cikal')}</strong>
              <span class="nav-brand-sub">Bibit lele lokal</span>
            </span>
          </a>
          <nav class="nav-links" aria-label="Navigasi utama">
            <a class="nav-pill ${flags.isHome ? 'active' : ''}" href="${rootPath}index.html">Beranda</a>
            <a class="nav-pill ${flags.isKatalog ? 'active' : ''}" href="${rootPath}pages/katalog.html">Katalog</a>
            <a class="nav-pill ${flags.isPesanan ? 'active' : ''}" href="${pesananUrl}">Pesanan</a>
          </nav>
          <div class="nav-actions">
            <a class="nav-cart" href="${keranjangUrl}" aria-label="Keranjang, ${cartCount} item">
              ${MinaCikal.icons.svg('cart')}
              <span class="nav-cart-badge ${cartCount > 0 ? 'show' : ''}">${cartCount}</span>
            </a>
            ${buildAccountMenuHtml(currentUser, flags.isAkun)}
          </div>
        </div>
      </div>`;

    headerEl.onclick = event => {
      const logoutTrigger = event.target.closest('[data-logout]');
      if (logoutTrigger) {
        MinaCikal.auth.logout();
        location.reload();
        return;
      }

      const menuBtn = event.target.closest('#user-menu-btn');
      const dropdown = document.getElementById('user-menu-dropdown');
      if (menuBtn && dropdown) {
        const isExpanded = dropdown.classList.toggle('show');
        menuBtn.setAttribute('aria-expanded', String(isExpanded));
        return;
      }

      if (dropdown && !event.target.closest('.user-dropdown-wrap')) {
        closeUserDropdown();
      }
    };
  }

  function renderFooter(settings) {
    const footerEl = document.getElementById('site-footer');
    if (!footerEl) return;

    const svg = MinaCikal.icons.svg;
    const waNumber = settings.whatsappNumber
      ? escapeHtml(settings.whatsappNumber)
      : 'Nomor segera tersedia';

    footerEl.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div class="footer-col-brand">
            <a class="nav-brand nav-brand--footer" href="${rootPath}index.html">
              <strong class="nav-brand-title">${escapeHtml(settings.name || 'Mina Cikal')}</strong>
            </a>
            <p class="muted small footer-desc">Katalog bibit lele Mutiara dan Masamo untuk kebutuhan kolam di wilayah Kuningan hingga Cirebon.</p>
          </div>
          <div>
            <strong class="footer-title">Kontak</strong>
            <ul class="flist">
              <li>
                ${svg('chat')}
                <div>
                  <strong>WhatsApp</strong>
                  <div class="muted small">${waNumber}</div>
                </div>
              </li>
              <li>
                ${svg('cart')}
                <div>
                  <strong>Pesan online</strong>
                  <div class="muted small">Melalui katalog Mina Cikal</div>
                </div>
              </li>
            </ul>
          </div>
          <div>
            <strong class="footer-title">Lokasi &amp; Layanan</strong>
            <ul class="flist">
              <li>
                ${svg('pin')}
                <div>
                  <strong>Kabupaten Kuningan—Cirebon</strong>
                  <div class="muted small">Titik pengambilan dikonfirmasi saat pemesanan</div>
                </div>
              </li>
              <li>
                ${svg('truck')}
                <div>
                  <strong>Diantar atau ambil di lokasi</strong>
                  <div class="muted small">Sesuai jadwal yang disepakati</div>
                </div>
              </li>
            </ul>
          </div>
          <div>
            <strong class="footer-title">Jelajahi</strong>
            <ul class="flist flist--links">
              <li><a href="${rootPath}index.html">Beranda</a></li>
              <li><a href="${rootPath}pages/katalog.html">Katalog</a></li>
              <li><a href="${rootPath}index.html#cara-pesan">Cara pesan</a></li>
              <li><a href="${rootPath}index.html#area-layanan">Area layanan</a></li>
            </ul>
          </div>
        </div>
        <div class="footnote">
          <span>&copy; 2026 ${escapeHtml(settings.name || 'Mina Cikal')}. Seluruh hak dilindungi.</span>
          <span>Akun dan transaksi pada situs ini masih berupa demonstrasi.</span>
        </div>
      </div>`;
  }

  function bindWhatsAppLinks(settings) {
    document.querySelectorAll('[data-wa]').forEach(link => {
      if (settings.whatsappNumber) {
        link.href = 'https://wa.me/' + settings.whatsappNumber.replace(/\D/g, '');
        link.target = '_blank';
        link.rel = 'noopener';
      } else {
        link.setAttribute('aria-disabled', 'true');
        link.href = '#';
        link.addEventListener('click', event => {
          event.preventDefault();
          const noteEl = document.getElementById('wa-note');
          if (noteEl) noteEl.textContent = 'Nomor WhatsApp belum diatur oleh admin.';
        });
      }
    });
  }

  function renderFlowSteps() {
    const flowEl = document.getElementById('flow');
    if (!flowEl) return;

    const activeStep = Number(flowEl.dataset.step);
    const itemsHtml = FLOW_STEPS.map(step => {
      const stateClass =
        step.num < activeStep ? 'done' : step.num === activeStep ? 'active' : '';
      const ariaAttr = step.num === activeStep ? 'aria-current="step"' : '';
      const badgeContent = step.num < activeStep ? MinaCikal.icons.svg('check') : step.num;
      return `
        <li class="${stateClass}" ${ariaAttr}>
          <span>${badgeContent}</span>
          <strong>${step.label}</strong>
        </li>`;
    }).join('');

    flowEl.innerHTML = `<ol class="flow" aria-label="Tahapan pembelian">${itemsHtml}</ol>`;
  }

  function renderIcons() {
    document.querySelectorAll('[data-i]').forEach(el => {
      el.innerHTML = MinaCikal.icons.svg(el.dataset.i);
    });
  }

  function updateHeaderBadges() {
    const state = MinaCikal.repo.loadState();
    const cartCount = (state.cart || []).length;
    const cartLink = document.querySelector('.nav-cart');
    const badgeEl = document.querySelector('.nav-cart-badge');

    if (cartLink) {
      cartLink.setAttribute('aria-label', `Keranjang, ${cartCount} item`);
    }
    if (badgeEl) {
      badgeEl.textContent = String(cartCount);
      badgeEl.classList.toggle('show', cartCount > 0);
    }
  }

  function renderAll() {
    const state = MinaCikal.repo.loadState();
    const currentUser = MinaCikal.auth.current();
    const flags = getPageFlags();

    renderHeader(state, currentUser, flags);
    renderFooter(state.settings);
    bindWhatsAppLinks(state.settings);
    renderFlowSteps();
    renderIcons();
  }

  document.addEventListener('click', event => {
    if (!event.target.closest('.user-dropdown-wrap')) {
      closeUserDropdown();
    }
  });

  globalWindow.addEventListener('storage', event => {
    if (event.key === 'mina_cikal_demo_v3') {
      const activeEl = document.activeElement;
      if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')) {
        return;
      }
      location.reload();
    }
  });

  MinaCikal.layout = {
    render: renderAll,
    updateHeaderBadges
  };

  document.addEventListener('DOMContentLoaded', renderAll);
})(window);
