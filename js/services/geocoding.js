(function (globalWindow) {
  'use strict';

  const MinaCikal = (globalWindow.MinaCikal = globalWindow.MinaCikal || {});
  const config = {
    endpoint: 'https://nominatim.openstreetmap.org/search',
    minIntervalMs: 1100,
    timeoutMs: 8000,
    cacheMax: 50
  };

  let lastRequestMs = 0;
  let isBusy = false;

  const COARSE_TYPES = new Set([
    'country',
    'state',
    'region',
    'province',
    'state_district',
    'county',
    'city',
    'municipality'
  ]);

  const PRECISE_TYPES = new Set([
    'house',
    'building',
    'road',
    'residential',
    'amenity',
    'shop',
    'tourism',
    'office'
  ]);

  function fail(code, message) {
    return { ok: false, code, message };
  }

  function getPrecision(record) {
    if (COARSE_TYPES.has(record.addresstype) || COARSE_TYPES.has(record.type)) {
      return 'coarse';
    }
    if (
      PRECISE_TYPES.has(record.addresstype) ||
      PRECISE_TYPES.has(record.type) ||
      record.category === 'highway' ||
      record.category === 'building'
    ) {
      return 'precise';
    }
    return 'approximate';
  }

  function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async function search(query, options) {
    const cleanQuery = String(query || '')
      .trim()
      .replace(/\s+/g, ' ');
    if (cleanQuery.length < 5) {
      return fail('empty', 'Isi alamat dengan lengkap sebelum mengecek jarak.');
    }

    const appState = MinaCikal.repo.loadState();
    const cacheKey = cleanQuery.toLowerCase();
    const cachedHit = appState.geocodeCache[cacheKey];
    if (cachedHit) {
      return { ok: true, result: cachedHit.result, cached: true };
    }

    if (isBusy) {
      return fail('busy', 'Pencarian sebelumnya masih berjalan. Tunggu sebentar.');
    }

    isBusy = true;
    try {
      const waitGap = lastRequestMs + config.minIntervalMs - Date.now();
      if (waitGap > 0) await wait(waitGap);

      const params = new URLSearchParams({
        format: 'jsonv2',
        limit: '1',
        addressdetails: '1',
        countrycodes: 'id',
        'accept-language': 'id',
        q: cleanQuery
      });

      const nearCoord = options && options.near;
      if (nearCoord && MinaCikal.distance.validCoord(nearCoord.lat, nearCoord.lng)) {
        const viewbox = [
          nearCoord.lng - 1,
          nearCoord.lat + 1,
          nearCoord.lng + 1,
          nearCoord.lat - 1
        ].join(',');
        params.set('viewbox', viewbox);
      }

      const controller = new AbortController();
      const timerId = setTimeout(() => controller.abort(), config.timeoutMs);
      let response;
      lastRequestMs = Date.now();

      try {
        response = await fetch(config.endpoint + '?' + params, { signal: controller.signal });
      } catch (err) {
        if (err && err.name === 'AbortError') {
          return fail('timeout', 'Layanan lokasi terlalu lama merespons.');
        }
        return fail('network', 'Tidak dapat menghubungi layanan lokasi. Periksa koneksi internet.');
      } finally {
        clearTimeout(timerId);
      }

      if (response.status === 429 || response.status === 403) {
        return fail(
          'blocked',
          'Layanan lokasi sedang membatasi permintaan. Coba lagi beberapa saat.'
        );
      }
      if (!response.ok) {
        return fail('http', 'Layanan lokasi mengalami gangguan.');
      }

      let data;
      try {
        data = await response.json();
      } catch (err) {
        return fail('parse', 'Respons layanan lokasi tidak dapat dibaca.');
      }

      if (!Array.isArray(data) || !data.length) {
        return fail(
          'not_found',
          'Alamat tidak ditemukan. Periksa penulisan, atau tambahkan desa dan kecamatan.'
        );
      }

      const topMatch = data[0];
      const lat = Number(topMatch.lat);
      const lng = Number(topMatch.lon);
      if (!MinaCikal.distance.validCoord(lat, lng)) {
        return fail('parse', 'Respons layanan lokasi tidak valid.');
      }

      const precision = getPrecision(topMatch);
      if (precision === 'coarse') {
        return fail(
          'too_coarse',
          'Alamat kurang spesifik (hanya ditemukan setingkat kabupaten atau lebih luas). Tambahkan nama jalan, dusun, atau desa.'
        );
      }

      const result = {
        lat,
        lng,
        label: topMatch.display_name || cleanQuery,
        precision,
        source: 'geocoder',
        geocodedAt: new Date().toISOString()
      };

      appState.geocodeCache[cacheKey] = { result, cachedAt: Date.now() };
      const cacheKeys = Object.keys(appState.geocodeCache);
      if (cacheKeys.length > config.cacheMax) {
        const oldestKey = cacheKeys.sort(
          (a, b) => appState.geocodeCache[a].cachedAt - appState.geocodeCache[b].cachedAt
        )[0];
        delete appState.geocodeCache[oldestKey];
      }

      MinaCikal.repo.saveState();
      return { ok: true, result };
    } finally {
      isBusy = false;
    }
  }

  MinaCikal.geocoding = {
    config,
    search
  };
})(window);
