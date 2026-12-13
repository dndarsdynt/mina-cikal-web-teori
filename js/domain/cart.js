(function (globalWindow) {
  'use strict';

  const MinaCikal = (globalWindow.MinaCikal = globalWindow.MinaCikal || {});
  const MIN_QTY = 500;

  function formatCount(num) {
    return Number(num).toLocaleString('id-ID');
  }

  function failResult(message) {
    return { ok: false, error: message, reason: message };
  }

  function checkQuantity(product, quantity) {
    if (!product || !product.active) {
      return failResult('Produk ini tidak tersedia.');
    }
    if (!Number.isInteger(quantity)) {
      return failResult('Masukkan jumlah dengan angka bulat.');
    }
    if (product.stockCount < MIN_QTY) {
      return failResult(
        `Stok (${formatCount(product.stockCount)} ekor) belum cukup untuk pembelian minimum ${formatCount(MIN_QTY)} ekor.`
      );
    }
    if (quantity < MIN_QTY) {
      return failResult(`Minimal pembelian ${formatCount(MIN_QTY)} ekor per item.`);
    }
    if (quantity % 100 !== 0) {
      return failResult('Jumlah pesanan harus kelipatan 100 ekor (contoh: 500, 600, 700).');
    }
    if (quantity > product.stockCount) {
      return failResult(`Jumlah melebihi stok. Stok tersedia ${formatCount(product.stockCount)} ekor.`);
    }
    return { ok: true };
  }

  function findProduct(appState, productId) {
    return (appState.products || []).find(product => product.id === productId);
  }

  function addItem(appState, productId, quantity) {
    const existing = (appState.cart || []).find(item => item.productId === productId);
    const totalQty = (existing ? existing.quantity : 0) + quantity;
    const product = findProduct(appState, productId);
    const valid = checkQuantity(product, totalQty);

    if (!valid.ok) return valid;

    if (existing) {
      existing.quantity = totalQty;
    } else {
      appState.cart.push({ productId, quantity });
    }
    return valid;
  }

  function setQuantity(appState, productId, quantity) {
    const product = findProduct(appState, productId);
    const valid = checkQuantity(product, quantity);

    if (valid.ok) {
      const existing = (appState.cart || []).find(item => item.productId === productId);
      if (existing) existing.quantity = quantity;
    }
    return valid;
  }

  function removeItem(appState, productId) {
    appState.cart = (appState.cart || []).filter(item => item.productId !== productId);
  }

  function summary(appState) {
    let subtotal = 0;
    let fish = 0;

    (appState.cart || []).forEach(item => {
      const product = findProduct(appState, item.productId);
      if (product) {
        subtotal += product.pricePerFish * item.quantity;
        fish += item.quantity;
      }
    });

    return {
      subtotal,
      fish,
      lines: (appState.cart || []).length
    };
  }

  MinaCikal.cart = {
    MIN_QTY,
    checkQuantity,
    validate: checkQuantity,
    addItem,
    setQuantity,
    updateQuantity: setQuantity,
    removeItem,
    summary
  };
})(window);
