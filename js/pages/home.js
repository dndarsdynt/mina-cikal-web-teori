(function (globalWindow) {
  'use strict';

  const MinaCikal = globalWindow.MinaCikal;
  const getEl = id => document.getElementById(id);

  let appState = MinaCikal.repo.loadState(true);
  appState.products = appState.products || [];

  function updateCatalog() {
    const activeProducts = (appState.products || []).filter(product => product.active);

    ['mutiara', 'masamo'].forEach(fishType => {
      const typeList = activeProducts.filter(product => product.type === fishType);
      const metaEl = getEl('meta-' + fishType);
      const imageEl = getEl('type-img-' + fishType);

      if (typeList.length > 0) {
        const minSize = Math.min(...typeList.map(product => product.sizeMinCm));
        const maxSize = Math.max(...typeList.map(product => product.sizeMaxCm));
        if (metaEl) {
          metaEl.textContent = `${typeList.length} variasi ukuran, sekitar ${minSize}–${maxSize} cm.`;
        }

        const itemWithPhoto = typeList.find(product => product.photo);
        if (imageEl && itemWithPhoto && itemWithPhoto.photo) {
          imageEl.src = itemWithPhoto.photo;
        }
      } else if (metaEl) {
        metaEl.textContent = 'Ukuran dan stok tampil setelah katalog diisi pemilik.';
      }
    });

    const featuredProducts = activeProducts
      .filter(product => product.stockCount > 0)
      .sort((a, b) => a.bakNumber - b.bakNumber)
      .slice(0, 3);

    const featuredSection = getEl('featured');
    const featuredGrid = getEl('featured-grid');
    if (featuredSection && featuredGrid) {
      if (featuredProducts.length && MinaCikal.ui && MinaCikal.ui.productCard) {
        const threshold = appState.settings ? appState.settings.lowStockThreshold : 1000;
        featuredSection.hidden = false;
        featuredGrid.innerHTML = featuredProducts
          .map(product => MinaCikal.ui.productCard(product, threshold, 'pages/'))
          .join('');
      } else {
        featuredSection.hidden = true;
      }
    }
  }

  function updateLocationAndMap() {
    const settings = appState.settings || {};
    let rawLat = parseFloat(settings.latitude);
    let rawLng = parseFloat(settings.longitude);
    const address = (settings.address || '').trim();

    const isOldCigugur =
      Math.abs(rawLat - -6.9765) < 0.005 && Math.abs(rawLng - 108.483) < 0.005;
    const isCidahuAddress = /cidahu|nanggela/i.test(address);

    if ((!Number.isFinite(rawLat) || isOldCigugur) && (isCidahuAddress || !address)) {
      rawLat = -6.9812;
      rawLng = 108.641;
      if (settings.latitude !== rawLat || settings.longitude !== rawLng) {
        settings.latitude = rawLat;
        settings.longitude = rawLng;
        MinaCikal.repo.saveState(appState);
      }
    }

    const hasCoord = Number.isFinite(rawLat) && Number.isFinite(rawLng);
    const lat = hasCoord ? rawLat : -6.9812;
    const lng = hasCoord ? rawLng : 108.641;
    const locationName = address ? address.split(',')[0].trim() : 'Nanggela, Cidahu, Kuningan';

    let mapQuery = `${lat},${lng}`;
    if (!hasCoord && address) {
      mapQuery = encodeURIComponent(address);
    }

    const frameWrap = document.querySelector('.map-embed-frame-wrap');
    if (frameWrap) {
      frameWrap.innerHTML = `
        <iframe
          id="map-iframe"
          class="map-embed-iframe"
          title="Peta Lokasi Kolam Mina Cikal"
          src="https://maps.google.com/maps?q=${mapQuery}&hl=id&z=15&output=embed"
          loading="lazy"
          referrerpolicy="no-referrer-when-downgrade"
        ></iframe>`;
    }

    const mapExternalLink = getEl('map-external-link');
    if (mapExternalLink) {
      mapExternalLink.href = `https://www.google.com/maps?q=${mapQuery}`;
    }

    const mapCoordLabel = getEl('map-coord-label');
    if (mapCoordLabel) {
      mapCoordLabel.textContent = hasCoord
        ? `Koordinat: ${lat}, ${lng} · ${locationName}`
        : address || locationName;
    }

    const serviceAddressEl = getEl('service-address-text');
    if (serviceAddressEl) {
      const parts = [
        address || 'Desa Nanggela, Cidahu, Kabupaten Kuningan',
        settings.operatingHours ? `Jam: ${settings.operatingHours}` : ''
      ].filter(Boolean);
      serviceAddressEl.textContent = parts.join(' · ');
    }

    const placeEl = getEl('place');
    if (placeEl) {
      placeEl.textContent = [
        address,
        settings.operatingHours && 'Jam operasional: ' + settings.operatingHours
      ]
        .filter(Boolean)
        .join('. ');
    }
  }

  function updateBanners() {
    const settings = appState.settings || {};
    const banners = settings.banners || {};

    const hero = banners.hero || {};
    if (getEl('hero-bg-img') && hero.imageUrl) getEl('hero-bg-img').src = hero.imageUrl;
    if (getEl('hero-badge-text') && hero.badgeText) {
      getEl('hero-badge-text').textContent = hero.badgeText;
    }
    if (getEl('hero-title') && hero.title) getEl('hero-title').textContent = hero.title;
    if (getEl('hero-lead') && hero.subtitle) getEl('hero-lead').textContent = hero.subtitle;
    if (getEl('hero-btn-text') && hero.buttonText) {
      getEl('hero-btn-text').textContent = hero.buttonText;
    }
    if (getEl('hero-btn') && hero.buttonLink) getEl('hero-btn').href = hero.buttonLink;

    const heroOverlayEl = getEl('hero-bg-overlay');
    if (heroOverlayEl && typeof hero.overlayOpacity === 'number') {
      const opacity = hero.overlayOpacity;
      const midOpacity = Math.min(1, opacity * 0.9);
      const endOpacity = Math.max(0.2, opacity * 0.5);
      heroOverlayEl.style.background = `linear-gradient(90deg, rgba(16, 59, 130, ${opacity}) 0%, rgba(16, 59, 130, ${midOpacity}) 55%, rgba(16, 59, 130, ${endOpacity}) 100%)`;
    }

    const promo = banners.promo || {};
    const promoEl = getEl('landing-promo-bar');
    if (promoEl) {
      if (promo.active && promo.text) {
        promoEl.hidden = false;
        if (getEl('promo-bar-badge')) getEl('promo-bar-badge').textContent = promo.badge || 'INFO';
        if (getEl('promo-bar-text')) getEl('promo-bar-text').textContent = promo.text;
        if (getEl('promo-bar-link-text')) {
          getEl('promo-bar-link-text').textContent = promo.linkText || 'Lihat';
        }
        if (getEl('promo-bar-link')) {
          getEl('promo-bar-link').href = promo.linkUrl || 'pages/katalog.html';
        }
      } else {
        promoEl.hidden = true;
      }
    }

    const consultation = banners.consultation || {};
    if (getEl('consultation-kicker') && consultation.kicker) {
      getEl('consultation-kicker').textContent = consultation.kicker;
    }
    if (getEl('consultation-title') && consultation.title) {
      getEl('consultation-title').textContent = consultation.title;
    }
    if (getEl('consultation-sub') && consultation.subtitle) {
      getEl('consultation-sub').textContent = consultation.subtitle;
    }
    if (getEl('consultation-btn-text') && consultation.buttonText) {
      getEl('consultation-btn-text').textContent = consultation.buttonText;
    }
  }

  function initHomePage() {
    updateCatalog();
    updateLocationAndMap();
    updateBanners();

    globalWindow.addEventListener('storage', event => {
      if (event.key === 'mina_cikal_demo_v2') {
        appState = MinaCikal.repo.loadState(true);
        updateCatalog();
        updateLocationAndMap();
        updateBanners();
      }
    });
  }

  initHomePage();
})(window);
