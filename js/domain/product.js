(function (globalWindow) {
  'use strict';

  const MinaCikal = (globalWindow.MinaCikal = globalWindow.MinaCikal || {});

  function validate(formData, existingProducts, editProductId) {
    const errors = {};

    if (!['mutiara', 'masamo'].includes(formData.type)) {
      errors.type = 'Pilih jenis bibit.';
    }

    if (
      !Number.isInteger(formData.bakNumber) ||
      formData.bakNumber < 1 ||
      formData.bakNumber > 10
    ) {
      errors.bakNumber = 'Nomor bak harus 1 sampai 10.';
    } else {
      const occupied = existingProducts.find(
        product => product.bakNumber === formData.bakNumber && product.id !== editProductId
      );
      if (occupied) {
        const typeLabel = MinaCikal.format ? MinaCikal.format.jenis(occupied.type) : occupied.type;
        errors.bakNumber = `Bak ${formData.bakNumber} sudah dipakai ${typeLabel}. Satu bak hanya berisi satu jenis dan satu ukuran.`;
      }
    }

    if (!(formData.sizeMinCm > 0)) {
      errors.sizeMinCm = 'Isi ukuran minimum (cm).';
    }
    if (!(formData.sizeMaxCm > 0)) {
      errors.sizeMaxCm = 'Isi ukuran maksimum (cm).';
    } else if (formData.sizeMinCm > 0 && formData.sizeMaxCm <= formData.sizeMinCm) {
      errors.sizeMaxCm = 'Ukuran maksimum harus lebih besar dari minimum.';
    }

    if (!Number.isInteger(formData.pricePerFish) || formData.pricePerFish <= 0) {
      errors.pricePerFish = 'Isi harga per ekor dengan angka bulat lebih dari 0.';
    }

    if (!Number.isInteger(formData.stockCount) || formData.stockCount < 0) {
      errors.stockCount = 'Isi stok dengan angka bulat, minimal 0.';
    }

    return errors;
  }

  MinaCikal.product = {
    validate
  };
})(window);
