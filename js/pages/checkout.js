(function (globalWindow) {
  'use strict';

  const MinaCikal = globalWindow.MinaCikal;
  const format = MinaCikal.format;
  const escapeHtml = format.esc;
  const getEl = id => document.getElementById(id);
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;

  const currentUser = MinaCikal.auth.current();
  if (!currentUser) {
    location.replace('masuk.html?next=checkout.html');
    return;
  }

  const appState = MinaCikal.repo.loadState();
  const settings = appState.settings || {};

  function showBlockingMessage(html) {
    const checkoutEl = getEl('co');
    const emptyEl = getEl('empty');
    if (checkoutEl) checkoutEl.hidden = true;
    if (emptyEl) {
      emptyEl.hidden = false;
      emptyEl.innerHTML = html;
    }
  }

  if (currentUser.role === 'admin') {
    showBlockingMessage(
      '<h2>Akun admin tidak dapat memesan</h2><p class="muted">Masuk dengan akun pembeli untuk mencoba checkout.</p>'
    );
    return;
  }

  const cartEntries = (appState.cart || []).map(item => ({
    item,
    product: (appState.products || []).find(p => p.id === item.productId)
  }));

  const hasInvalidItem = cartEntries.some(
    entry => !MinaCikal.cart.checkQuantity(entry.product, entry.item.quantity).ok
  );
  if (!cartEntries.length || hasInvalidItem) {
    showBlockingMessage(
      '<h2>Keranjang perlu diperiksa</h2><p class="muted">Keranjang kosong atau ada jumlah yang belum sesuai stok dan minimum.</p><a class="btn btn--primary" href="keranjang.html">Ke keranjang</a>'
    );
    return;
  }

  const customer = (appState.customers || []).find(c => c.id === currentUser.customerId) || {};
  const supportedRegencies =
    settings.supportedRegencies && settings.supportedRegencies.length
      ? settings.supportedRegencies
      : ['Kabupaten Kuningan', 'Kabupaten Cirebon'];

  function getRegencyFee(regencyName) {
    const regencyFees = settings.regencyDeliveryFees || {
      'Kabupaten Kuningan': 50000,
      'Kabupaten Cirebon': 75000
    };
    return regencyFees[regencyName] !== undefined ? regencyFees[regencyName] : 50000;
  }

  function getSelectedMethod() {
    const checked = document.querySelector('[name=method]:checked');
    return checked ? checked.value : 'delivery';
  }

  function readAddressForm() {
    const streetEl = getEl('street');
    const villageEl = getEl('village');
    const districtEl = getEl('district');
    const regencyEl = getEl('regency');
    const landmarkEl = getEl('landmark');

    return {
      street: streetEl ? streetEl.value.trim() : '',
      village: villageEl ? villageEl.value.trim() : '',
      district: districtEl ? districtEl.value.trim() : '',
      regency: regencyEl ? regencyEl.value.trim() : supportedRegencies[0],
      landmark: landmarkEl ? landmarkEl.value.trim() : ''
    };
  }

  function fillAddressInputs(addressObj) {
    if (getEl('street')) getEl('street').value = addressObj ? addressObj.street || '' : '';
    if (getEl('village')) getEl('village').value = addressObj ? addressObj.village || '' : '';
    if (getEl('district')) getEl('district').value = addressObj ? addressObj.district || '' : '';
    if (getEl('regency')) {
      getEl('regency').value =
        addressObj && addressObj.regency ? addressObj.regency : supportedRegencies[0];
    }
    if (getEl('phone') && addressObj && addressObj.phone) {
      getEl('phone').value = addressObj.phone;
    }
  }

  function getDeliveryCost() {
    if (getSelectedMethod() !== 'delivery') return 0;
    const regencyName = getEl('regency') ? getEl('regency').value : supportedRegencies[0];
    return getRegencyFee(regencyName);
  }

  function renderSummary() {
    const subtotal = cartEntries.reduce(
      (sum, entry) => sum + entry.product.pricePerFish * entry.item.quantity,
      0
    );

    const linesEl = getEl('lines');
    if (linesEl) {
      linesEl.innerHTML = cartEntries
        .map(
          entry => `
          <div class="checkout-item-line">
            <div>
              <strong>${escapeHtml(format.jenis(entry.product.type))} · Bak ${entry.product.bakNumber}</strong>
              <div class="muted small">${format.num(entry.item.quantity)} ekor × ${format.rupiah(entry.product.pricePerFish)}</div>
            </div>
            <strong>${format.rupiah(entry.product.pricePerFish * entry.item.quantity)}</strong>
          </div>`
        )
        .join('');
    }

    const deliveryFee = getDeliveryCost();
    if (getEl('sub')) getEl('sub').textContent = format.rupiah(subtotal);
    if (getEl('fee')) {
      getEl('fee').textContent =
        getSelectedMethod() === 'delivery' ? format.rupiah(deliveryFee) : 'Gratis (Rp0)';
    }
    if (getEl('total')) getEl('total').textContent = format.rupiah(subtotal + deliveryFee);
  }

  function updateRegencyDelivery() {
    const regencyName = getEl('regency') ? getEl('regency').value : supportedRegencies[0];
    const cost = getRegencyFee(regencyName);
    const feeInfoEl = getEl('regency-fee-text');
    if (feeInfoEl) {
      feeInfoEl.innerHTML = `Ongkir wilayah ${escapeHtml(regencyName)}: <strong>${format.rupiah(cost)}</strong>`;
    }
    renderSummary();
  }

  function updateMethodUI() {
    const isDelivery = getSelectedMethod() === 'delivery';
    const addrSection = getEl('addr');
    if (addrSection) addrSection.hidden = !isDelivery;

    const methodErrEl = document.querySelector('[data-err=method]');
    if (methodErrEl) methodErrEl.textContent = '';

    if (isDelivery) {
      updateRegencyDelivery();
    } else {
      renderSummary();
    }
  }

  function initRegencyOptions() {
    const regencySelect = getEl('regency');
    if (!regencySelect) return;

    const existingVal = regencySelect.value;
    regencySelect.innerHTML = supportedRegencies
      .map(
        reg => `<option value="${escapeHtml(reg)}" ${reg === existingVal ? 'selected' : ''}>${escapeHtml(reg)}</option>`
      )
      .join('');

    if (!existingVal || !supportedRegencies.includes(existingVal)) {
      regencySelect.value = supportedRegencies[0];
    }

    regencySelect.addEventListener('change', updateRegencyDelivery);
  }

  function initSavedAddresses() {
    if (getEl('name')) getEl('name').value = customer.name || currentUser.name || 'Budi Santoso';
    if (getEl('phone')) getEl('phone').value = customer.phone || '081234567890';

    const savedWrap = getEl('saved-address-wrap');
    const savedSelect = getEl('saved-address-select');
    const emptyWarning = getEl('address-empty-warning');
    const addresses = customer.addresses || [];

    if (savedWrap && savedSelect && addresses.length > 0) {
      savedWrap.hidden = false;
      if (emptyWarning) emptyWarning.hidden = true;

      savedSelect.innerHTML = `
        <option value="">-- Pilih dari Alamat Tersimpan --</option>
        ${addresses
          .map(
            addr =>
              `<option value="${escapeHtml(addr.id)}" ${addr.isDefault ? 'selected' : ''}>${escapeHtml(addr.label || 'Alamat')} - ${escapeHtml(addr.street)}, Desa ${escapeHtml(addr.village)}</option>`
          )
          .join('')}
        <option value="new">+ Tulis Alamat Baru</option>`;

      const defaultAddr = addresses.find(addr => addr.isDefault) || addresses[0];
      if (defaultAddr) fillAddressInputs(defaultAddr);

      savedSelect.addEventListener('change', () => {
        const selectedId = savedSelect.value;
        if (selectedId === 'new') {
          fillAddressInputs(null);
        } else if (selectedId) {
          const matchedAddr = addresses.find(addr => addr.id === selectedId);
          if (matchedAddr) fillAddressInputs(matchedAddr);
        }
        updateRegencyDelivery();
      });
    } else {
      if (savedWrap) savedWrap.hidden = true;
      if (emptyWarning) emptyWarning.hidden = false;
      fillAddressInputs(null);
    }
  }

  function formatIsoDate(dateObj) {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function initScheduleFields() {
    const timeOptions = [
      '08.00–10.00 WIB',
      '10.00–12.00 WIB',
      '13.00–15.00 WIB',
      '15.00–17.00 WIB'
    ];
    const timeSelect = getEl('time');
    if (timeSelect) {
      timeSelect.innerHTML =
        '<option value="">Pilih jam penerimaan</option>' +
        timeOptions.map(slot => `<option value="${slot}">${slot}</option>`).join('');
      timeSelect.value = timeOptions[0];
    }

    const tomorrow = new Date(Date.now() + ONE_DAY_MS);
    const tomorrowStr = formatIsoDate(tomorrow);
    const dateInput = getEl('date');
    if (dateInput) {
      dateInput.min = tomorrowStr;
      dateInput.value = tomorrowStr;
    }
  }

  function validateOrderForm() {
    const errors = {};
    const phone = getEl('phone').value.replace(/[\s-]/g, '');
    if (!/^\+?\d{9,15}$/.test(phone)) {
      errors.phone = 'Isi nomor telepon dengan angka, 9 sampai 15 digit.';
    }
    if (!getSelectedMethod()) {
      errors.method = 'Pilih cara menerima bibit.';
    }

    if (getSelectedMethod() === 'delivery') {
      const address = readAddressForm();
      if (!address.street) {
        errors.street = 'Alamat belum dilengkapi. Isi nama jalan / patokan penerima.';
      }
      if (!address.village) errors.village = 'Isi desa/kelurahan penerima.';
      if (!address.district) errors.district = 'Isi kecamatan penerima.';
      if (!address.regency) errors.regency = 'Pilih kabupaten/kota.';
    }

    const dateInput = getEl('date');
    const timeInput = getEl('time');
    if (!dateInput.value || dateInput.value < dateInput.min) {
      errors.date = 'Pilih tanggal mulai besok.';
    }
    if (!timeInput.value) {
      errors.time = 'Pilih jam.';
    }

    const errorFields = [
      'phone',
      'method',
      'street',
      'village',
      'district',
      'regency',
      'date',
      'time'
    ];
    document.querySelectorAll('[data-err]').forEach(el => {
      if (errorFields.includes(el.dataset.err)) {
        el.textContent = errors[el.dataset.err] || '';
      }
    });

    if (Object.keys(errors).length > 0) {
      if (errors.street || errors.village || errors.district) {
        alert(
          'Alamat pengiriman belum dilengkapi. Anda belum bisa checkout (CO) sebelum melengkapi alamat pengantaran.'
        );
        if (getEl('street')) getEl('street').focus();
      }
      return { valid: false };
    }

    return { valid: true, phone };
  }

  function handleOrderSubmit() {
    const validation = validateOrderForm();
    if (!validation.valid) return;

    const selectedMethod = getSelectedMethod();
    const orderAddress = readAddressForm();

    const result = MinaCikal.orders.create(appState, {
      customerId: currentUser.customerId,
      deliveryMethod: selectedMethod,
      address: orderAddress,
      requestedDate: getEl('date').value,
      requestedTime: getEl('time').value
    });

    if (!result.ok) {
      alert(result.error);
      return;
    }

    customer.phone = validation.phone;
    if (getEl('name')) customer.name = getEl('name').value.trim();

    if (selectedMethod === 'delivery') {
      customer.addresses = customer.addresses || [];
      if (!customer.addresses.length) {
        customer.addresses.push({
          id: 'addr-' + Date.now(),
          label: 'Alamat Utama',
          recipientName: customer.name || 'Penerima',
          phone: validation.phone,
          street: orderAddress.street,
          village: orderAddress.village,
          district: orderAddress.district,
          regency: orderAddress.regency,
          isDefault: true
        });
      }
    }

    if (!MinaCikal.repo.saveState()) {
      alert('Gagal menyimpan pesanan.');
      return;
    }

    location.href = `pembayaran.html?id=${encodeURIComponent(result.order.id)}`;
  }

  initRegencyOptions();
  initSavedAddresses();
  initScheduleFields();

  document.querySelectorAll('[name=method]').forEach(radio => {
    radio.addEventListener('change', updateMethodUI);
  });

  document.querySelectorAll('.method-card').forEach(card => {
    card.addEventListener('click', () => {
      const radio = card.querySelector('input[type=radio]');
      if (radio && !radio.disabled && !radio.checked) {
        radio.checked = true;
        updateMethodUI();
      }
    });
  });

  const submitBtn = getEl('submit');
  if (submitBtn) {
    submitBtn.addEventListener('click', handleOrderSubmit);
  }

  updateMethodUI();
})(window);
