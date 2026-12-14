(function (globalWindow) {
  'use strict';

  const MinaCikal = (globalWindow.MinaCikal = globalWindow.MinaCikal || {});
  const STORAGE_KEY = 'mina_cikal_demo_v2';
  const CURRENT_SCHEMA_VERSION = 1;
  const CURRENT_CATALOG_SYNC_VERSION = 3;
  const CURRENT_SETTINGS_SYNC_VERSION = 4;
  let memoryCache = null;

  function syncDefaultCatalog(state) {
    if (!state || state.catalogSyncVersion === CURRENT_CATALOG_SYNC_VERSION) {
      return false;
    }

    const defaultProducts = MinaCikal.BAK_CATALOG
      ? JSON.parse(JSON.stringify(MinaCikal.BAK_CATALOG))
      : [];

    state.products = defaultProducts;
    delete state.catalogSynced;
    state.catalogSyncVersion = CURRENT_CATALOG_SYNC_VERSION;

    try {
      const favKey = 'mina_cikal_favorites_v1';
      const rawFavs = localStorage.getItem(favKey);
      if (rawFavs) {
        const parsedFavs = JSON.parse(rawFavs);
        if (Array.isArray(parsedFavs)) {
          const validIds = new Set(defaultProducts.map(item => String(item.id)));
          const cleanedFavs = parsedFavs.filter(id => validIds.has(String(id)));
          localStorage.setItem(favKey, JSON.stringify(cleanedFavs));
        }
      }
    } catch (error) {}

    return true;
  }

  function syncDefaultSettings(state) {
    if (!state || state.settingsSyncVersion === CURRENT_SETTINGS_SYNC_VERSION) {
      return false;
    }

    const defaultSettings = MinaCikal.createDefaultSettings ? MinaCikal.createDefaultSettings() : {};
    const defaultZones = MinaCikal.createDefaultShippingZones
      ? MinaCikal.createDefaultShippingZones()
      : [];

    state.settings = Object.assign({}, defaultSettings, {
      banners:
        (state.settings && state.settings.banners) || defaultSettings.banners
    });
    state.shippingZones = defaultZones;
    if ((!state.orders || !state.orders.length) && MinaCikal.createDemoPreset) {
      const preset = MinaCikal.createDemoPreset();
      state.customers = preset.customers;
      state.orders = preset.orders;
      state.reviews = preset.reviews;
    }
    state.settingsSyncVersion = CURRENT_SETTINGS_SYNC_VERSION;
    return true;
  }

  function loadState(forceReload) {
    if (memoryCache && !forceReload) return memoryCache;

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && parsed.schemaVersion === CURRENT_SCHEMA_VERSION) {
        memoryCache = parsed;
        const catalogUpdated = syncDefaultCatalog(memoryCache);
        const settingsUpdated = syncDefaultSettings(memoryCache);
        if (catalogUpdated || settingsUpdated) {
          saveState(memoryCache);
        }
      } else {
        memoryCache = MinaCikal.createSeed();
        saveState(memoryCache);
      }
    } catch (error) {
      memoryCache = MinaCikal.createSeed();
      saveState(memoryCache);
    }

    return memoryCache;
  }

  function saveState(updatedState) {
    memoryCache = updatedState || memoryCache;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryCache));
      return true;
    } catch (error) {
      return false;
    }
  }

  function resetDemoData() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {}
    memoryCache = MinaCikal.createSeed();
    if (MinaCikal.createEmptySettings) {
      memoryCache.settings = MinaCikal.createEmptySettings();
    }
    memoryCache.shippingZones = [];
    memoryCache.products = [];
    memoryCache.catalogSyncVersion = CURRENT_CATALOG_SYNC_VERSION;
    memoryCache.settingsSyncVersion = CURRENT_SETTINGS_SYNC_VERSION;
    saveState(memoryCache);
    return memoryCache;
  }

  function loadDemoPreset() {
    memoryCache = MinaCikal.createDemoPreset
      ? MinaCikal.createDemoPreset()
      : MinaCikal.createSeed();
    saveState(memoryCache);
    return memoryCache;
  }

  MinaCikal.repo = {
    loadState,
    saveState,
    resetDemoData,
    loadDemoPreset
  };
})(window);
