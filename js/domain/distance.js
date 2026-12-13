(function (globalWindow) {
  'use strict';

  const MinaCikal = (globalWindow.MinaCikal = globalWindow.MinaCikal || {});
  const MAX_DELIVERY_KM = 35;
  const EARTH_RADIUS_KM = 6371;

  function toRadians(degrees) {
    return (degrees * Math.PI) / 180;
  }

  function validCoord(lat, lng) {
    return (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lng) <= 180
    );
  }

  function haversineKm(origin, destination) {
    const deltaLat = toRadians(destination.lat - origin.lat);
    const deltaLng = toRadians(destination.lng - origin.lng);
    const halfChordSq =
      Math.sin(deltaLat / 2) ** 2 +
      Math.cos(toRadians(origin.lat)) *
        Math.cos(toRadians(destination.lat)) *
        Math.sin(deltaLng / 2) ** 2;
    return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(halfChordSq), Math.sqrt(1 - halfChordSq));
  }

  function roundKm(km) {
    return Math.round(km * 10) / 10;
  }

  function findZone(zones, km) {
    if (!Array.isArray(zones)) return null;
    const matchedZone = zones.find(zone => {
      if (!zone.active) return false;
      const meetsMin = km > zone.minDistanceKm || (zone.minDistanceKm === 0 && km === 0);
      return meetsMin && km <= zone.maxDistanceKm;
    });
    return matchedZone || null;
  }

  function evaluateDelivery(settings, zones, target) {
    const origin = { lat: settings.latitude, lng: settings.longitude };
    if (!validCoord(origin.lat, origin.lng)) return { available: false, reason: 'no_origin' };
    if (!target || !validCoord(target.lat, target.lng)) {
      return { available: false, reason: 'no_target' };
    }

    const km = roundKm(haversineKm(origin, target));
    if (km > MAX_DELIVERY_KM) {
      return { available: false, reason: 'too_far', distanceKm: km };
    }

    const zone = findZone(zones, km);
    if (!zone) {
      return { available: false, reason: 'no_zone', distanceKm: km };
    }

    return {
      available: true,
      distanceKm: km,
      zoneId: zone.id,
      fee: zone.fee
    };
  }

  MinaCikal.distance = {
    MAX_DELIVERY_KM,
    haversineKm,
    roundKm,
    findZone,
    evaluateDelivery,
    validCoord
  };
})(window);
