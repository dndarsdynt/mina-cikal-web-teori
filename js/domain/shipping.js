(function (globalWindow) {
  'use strict';

  const MinaCikal = (globalWindow.MinaCikal = globalWindow.MinaCikal || {});
  const MAX_SHIPPING_DISTANCE_KM = 35;
  const MIN_RECOMMENDED_FEE = 50000;
  const MAX_RECOMMENDED_FEE = 100000;

  function validateZones(shippingZones) {
    const errorList = [];
    const warningList = [];
    const activeZones = [];

    shippingZones.forEach((zone, index) => {
      const label = `Zona ${index + 1}`;
      const areNumbersValid = [zone.minDistanceKm, zone.maxDistanceKm, zone.fee].every(
        Number.isFinite
      );

      if (!areNumbersValid) {
        errorList.push(`${label}: isi jarak dan ongkir dengan angka.`);
        return;
      }
      if (zone.minDistanceKm < 0) {
        errorList.push(`${label}: jarak awal tidak boleh negatif.`);
      }
      if (zone.maxDistanceKm <= zone.minDistanceKm) {
        errorList.push(`${label}: jarak akhir harus lebih besar dari jarak awal.`);
      }
      if (zone.maxDistanceKm > MAX_SHIPPING_DISTANCE_KM) {
        errorList.push(`${label}: jarak akhir maksimal ${MAX_SHIPPING_DISTANCE_KM} km.`);
      }
      if (zone.fee < 0) {
        errorList.push(`${label}: ongkir tidak boleh negatif.`);
      } else if (zone.fee < MIN_RECOMMENDED_FEE || zone.fee > MAX_RECOMMENDED_FEE) {
        warningList.push(`${label}: ongkir di luar rentang rencana Rp50.000 sampai Rp100.000.`);
      }

      if (zone.active) activeZones.push(zone);
    });

    activeZones.sort((a, b) => a.minDistanceKm - b.minDistanceKm);

    for (let i = 1; i < activeZones.length; i++) {
      const previous = activeZones[i - 1];
      const current = activeZones[i];

      if (current.minDistanceKm < previous.maxDistanceKm) {
        errorList.push('Ada zona aktif yang tumpang tindih.');
      } else if (current.minDistanceKm > previous.maxDistanceKm) {
        warningList.push(
          `Ada celah jarak ${previous.maxDistanceKm} sampai ${current.minDistanceKm} km tanpa zona. Pengantaran tidak tersedia di jarak itu.`
        );
      }
    }

    if (activeZones.length && activeZones[0].minDistanceKm > 0) {
      warningList.push('Zona pertama tidak mulai dari 0 km.');
    }
    if (
      activeZones.length &&
      activeZones[activeZones.length - 1].maxDistanceKm < MAX_SHIPPING_DISTANCE_KM
    ) {
      warningList.push(`Zona terakhir berakhir sebelum ${MAX_SHIPPING_DISTANCE_KM} km.`);
    }

    return {
      errors: [...new Set(errorList)],
      warnings: warningList
    };
  }

  MinaCikal.shipping = {
    validateZones
  };
})(window);
