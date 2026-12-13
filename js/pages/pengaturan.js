(function (globalWindow) {
  'use strict';

  const MinaCikal = globalWindow.MinaCikal;
  if (!MinaCikal.adminLayout.render('pengaturan.html')) return;

  const appState = MinaCikal.repo.loadState();
  const settings = appState.settings;
  const businessForm = document.getElementById('biz');
  const businessMsgEl = document.getElementById('biz-msg');
  const previewIframe = document.getElementById('admin-map-preview');
  const previewStatusEl = document.getElementById('admin-map-status');

  if (
    /cidahu|nanggela/i.test(settings.address || '') &&
    Math.abs(Number(settings.latitude) - -6.9765) < 0.005
  ) {
    settings.latitude = -6.9812;
    settings.longitude = 108.641;
    MinaCikal.repo.saveState(appState);
  }

  function showStatusMessage(element, text, isSuccess) {
    if (!element) return;
    element.textContent = text;
    element.className = `status-msg ${isSuccess ? 'status-msg--ok' : 'status-msg--err'}`;
  }

  function setFormError(formElement, fieldKey, message) {
    const errorEl = formElement.querySelector(`[data-err=${fieldKey}]`);
    if (errorEl) errorEl.textContent = message || '';
    return Boolean(message);
  }

  function isValidCoordinatePair(latValue, lngValue) {
    return (
      typeof latValue === 'number' &&
      typeof lngValue === 'number' &&
      !isNaN(latValue) &&
      !isNaN(lngValue) &&
      latValue >= -90 &&
      latValue <= 90 &&
      lngValue >= -180 &&
      lngValue <= 180
    );
  }

  function updateAdminMapPreview() {
    if (!previewIframe || !businessForm) return;

    const latRaw = businessForm.elements.latitude.value.trim().replace(',', '.');
    const lngRaw = businessForm.elements.longitude.value.trim().replace(',', '.');
    const addressVal = businessForm.elements.address.value.trim();
    const latNum = Number(latRaw);
    const lngNum = Number(lngRaw);
    const hasCoords =
      latRaw !== '' && lngRaw !== '' && Number.isFinite(latNum) && Number.isFinite(lngNum);

    let mapQuery = '-6.9812,108.6410';
    if (hasCoords) {
      mapQuery = `${latNum},${lngNum}`;
      if (previewStatusEl) previewStatusEl.textContent = `Koordinat aktif: ${latNum}, ${lngNum}`;
    } else if (addressVal) {
      mapQuery = encodeURIComponent(addressVal);
      if (previewStatusEl) {
        previewStatusEl.textContent = `Peta menggunakan pencarian alamat: "${addressVal}"`;
      }
    } else if (previewStatusEl) {
      previewStatusEl.textContent = 'Menampilkan titik default Nanggela, Cidahu, Kuningan';
    }

    previewIframe.src = `https://maps.google.com/maps?q=${mapQuery}&hl=id&z=15&output=embed`;
  }

  function initBusinessForm() {
    if (!businessForm) return;

    const businessFields = [
      'name',
      'address',
      'operatingHours',
      'whatsappNumber',
      'latitude',
      'longitude',
      'lowStockThreshold'
    ];
    businessFields.forEach(key => {
      if (businessForm.elements[key]) {
        businessForm.elements[key].value = settings[key] == null ? '' : settings[key];
      }
    });

    businessForm.addEventListener('submit', event => {
      event.preventDefault();
      const getFieldValue = key => businessForm.elements[key].value.trim();

      let hasErrors = false;
      let warningNote = '';

      if (setFormError(businessForm, 'name', getFieldValue('name') ? '' : 'Isi nama usaha.')) {
        hasErrors = true;
      }

      let whatsappNumber = getFieldValue('whatsappNumber').replace(/[\s-]/g, '');
      if (whatsappNumber.startsWith('0')) {
        whatsappNumber = '62' + whatsappNumber.slice(1);
      }

      const whatsappInvalid = whatsappNumber && !/^\d{9,15}$/.test(whatsappNumber);
      if (
        setFormError(
          businessForm,
          'whatsappNumber',
          whatsappInvalid
            ? 'Gunakan angka saja, 9 sampai 15 digit (contoh: 0812... atau 628...).'
            : ''
        )
      ) {
        hasErrors = true;
      }

      const latText = getFieldValue('latitude');
      const lngText = getFieldValue('longitude');
      let parsedLat = null;
      let parsedLng = null;

      if (latText || lngText) {
        parsedLat = Number(latText.replace(',', '.'));
        parsedLng = Number(lngText.replace(',', '.'));
        if (!latText || !lngText || !isValidCoordinatePair(parsedLat, parsedLng)) {
          setFormError(
            businessForm,
            'latitude',
            'Isi latitude (−90 sampai 90) dan longitude (−180 sampai 180) dengan angka.'
          );
          hasErrors = true;
        } else {
          setFormError(businessForm, 'latitude', '');
          setFormError(businessForm, 'longitude', '');
          if (parsedLat < -11 || parsedLat > 6 || parsedLng < 95 || parsedLng > 141) {
            warningNote =
              'Koordinat berada di luar wilayah Indonesia. Pastikan latitude dan longitude tidak tertukar.';
          }
        }
      } else {
        setFormError(businessForm, 'latitude', '');
        setFormError(businessForm, 'longitude', '');
      }

      const thresholdText = getFieldValue('lowStockThreshold');
      const thresholdInvalid =
        thresholdText && !(Number.isInteger(Number(thresholdText)) && Number(thresholdText) >= 0);
      if (
        setFormError(
          businessForm,
          'lowStockThreshold',
          thresholdInvalid ? 'Isi dengan angka bulat, minimal 0.' : ''
        )
      ) {
        hasErrors = true;
      }

      if (hasErrors) {
        if (businessMsgEl) {
          businessMsgEl.textContent = 'Periksa kolom yang bertanda salah.';
          businessMsgEl.className = 'status-msg status-msg--err';
        }
        return;
      }

      Object.assign(settings, {
        name: getFieldValue('name'),
        address: getFieldValue('address'),
        operatingHours: getFieldValue('operatingHours'),
        whatsappNumber,
        latitude: parsedLat,
        longitude: parsedLng,
        lowStockThreshold: thresholdText ? Number(thresholdText) : null
      });

      const saved = MinaCikal.repo.saveState(appState);
      const statusText = saved
        ? 'Pengaturan berhasil disimpan. '
        : 'Gagal menyimpan ke browser. ';
      showStatusMessage(businessMsgEl, statusText + warningNote, saved);
      updateAdminMapPreview();
    });

    ['latitude', 'longitude', 'address'].forEach(key => {
      if (businessForm.elements[key]) {
        businessForm.elements[key].addEventListener('change', updateAdminMapPreview);
      }
    });
  }

  function initGeocodeButton() {
    const geocodeBtn = document.getElementById('btn-geocode');
    if (!geocodeBtn || !businessForm) return;

    geocodeBtn.addEventListener('click', async () => {
      const addressQuery = businessForm.elements.address.value.trim();
      if (!addressQuery) {
        alert('Tuliskan alamat lengkap usaha terlebih dahulu.');
        businessForm.elements.address.focus();
        return;
      }

      geocodeBtn.disabled = true;
      geocodeBtn.textContent = 'Mencari lokasi...';

      try {
        if (/cidahu|nanggela/i.test(addressQuery)) {
          businessForm.elements.latitude.value = -6.9812;
          businessForm.elements.longitude.value = 108.641;
          updateAdminMapPreview();
          alert(
            'Koordinat ditemukan (Nanggela, Cidahu, Kuningan)!\nLatitude: -6.9812\nLongitude: 108.6410'
          );
          return;
        }

        if (MinaCikal.geocoding && MinaCikal.geocoding.search) {
          const response = await MinaCikal.geocoding.search(addressQuery);
          if (response.ok && response.result) {
            businessForm.elements.latitude.value = response.result.lat;
            businessForm.elements.longitude.value = response.result.lng;
            updateAdminMapPreview();
            alert(
              `Koordinat ditemukan!\nLatitude: ${response.result.lat}\nLongitude: ${response.result.lng}`
            );
          } else {
            alert(response.message || 'Alamat tidak ditemukan di layanan peta.');
          }
        }
      } catch (err) {
        alert('Gagal mendeteksi koordinat: ' + err.message);
      } finally {
        geocodeBtn.disabled = false;
        geocodeBtn.innerHTML = '&#128205; Deteksi Koordinat dari Alamat';
      }
    });
  }

  function initRegencyFeesForm() {
    const feeKuninganInput = document.getElementById('fee-kuningan');
    const feeCirebonInput = document.getElementById('fee-cirebon');
    const regencyFeesForm = document.getElementById('regency-fees-form');
    const regencyMsgEl = document.getElementById('regency-msg');

    settings.supportedRegencies = ['Kabupaten Kuningan', 'Kabupaten Cirebon'];
    settings.regencyDeliveryFees = settings.regencyDeliveryFees || {
      'Kabupaten Kuningan': 50000,
      'Kabupaten Cirebon': 75000
    };

    if (feeKuninganInput) {
      const kuninganFee = settings.regencyDeliveryFees['Kabupaten Kuningan'];
      feeKuninganInput.value = kuninganFee !== undefined ? kuninganFee : 50000;
    }
    if (feeCirebonInput) {
      const cirebonFee = settings.regencyDeliveryFees['Kabupaten Cirebon'];
      feeCirebonInput.value = cirebonFee !== undefined ? cirebonFee : 75000;
    }

    if (!regencyFeesForm) return;

    regencyFeesForm.addEventListener('submit', event => {
      event.preventDefault();
      const feeKuningan = Number(feeKuninganInput ? feeKuninganInput.value : 50000);
      const feeCirebon = Number(feeCirebonInput ? feeCirebonInput.value : 75000);

      if (isNaN(feeKuningan) || feeKuningan < 0) {
        showStatusMessage(
          regencyMsgEl,
          'Tarif ongkir Kabupaten Kuningan harus angka valid (minimal Rp0).',
          false
        );
        return;
      }
      if (isNaN(feeCirebon) || feeCirebon < 0) {
        showStatusMessage(
          regencyMsgEl,
          'Tarif ongkir Kabupaten Cirebon harus angka valid (minimal Rp0).',
          false
        );
        return;
      }

      settings.supportedRegencies = ['Kabupaten Kuningan', 'Kabupaten Cirebon'];
      settings.regencyDeliveryFees = {
        'Kabupaten Kuningan': feeKuningan,
        'Kabupaten Cirebon': feeCirebon
      };

      if (MinaCikal.repo.saveState()) {
        showStatusMessage(
          regencyMsgEl,
          'Tarif pengantaran Kabupaten Kuningan dan Cirebon berhasil disimpan.',
          true
        );
      } else {
        showStatusMessage(regencyMsgEl, 'Gagal menyimpan ke browser.', false);
      }
    });
  }

  function initBankForm() {
    const bankForm = document.getElementById('bank-form');
    const bankListEl = document.getElementById('bank-list');
    const bankMsgEl = document.getElementById('bank-msg');
    if (!bankForm) return;

    const bankNameInput = document.getElementById('bankName');
    const bankAccNumInput = document.getElementById('bankAccountNumber');
    const bankAccHolderInput = document.getElementById('bankAccountHolder');

    if (!Array.isArray(settings.bankAccounts) || !settings.bankAccounts.length) {
      settings.bankAccounts = [
        {
          id: 'bank-1',
          bankName: settings.bankName || 'BCA',
          bankAccountNumber: settings.bankAccountNumber || '1234 5678 9012',
          bankAccountHolder: settings.bankAccountHolder || 'Suhadi'
        }
      ];
    }

    function syncPrimaryBank() {
      const first = settings.bankAccounts[0];
      if (first) {
        settings.bankName = first.bankName;
        settings.bankAccountNumber = first.bankAccountNumber;
        settings.bankAccountHolder = first.bankAccountHolder;
      }
    }

    function renderBankList() {
      if (!bankListEl) return;
      bankListEl.innerHTML = settings.bankAccounts
        .map(
          b => `
          <div class="bank-list-item">
            <div>
              <strong>${escapeHtml(b.bankName)}</strong> · <code>${escapeHtml(b.bankAccountNumber)}</code>
              <span class="muted small" style="display:block;">a.n. ${escapeHtml(b.bankAccountHolder)}</span>
            </div>
            ${
              settings.bankAccounts.length > 1
                ? `<button type="button" class="btn btn--outline btn--sm" data-del-bank="${escapeHtml(b.id)}">Hapus</button>`
                : '<span class="badge badge--neutral">Utama</span>'
            }
          </div>`
        )
        .join('');
    }

    if (bankListEl) {
      bankListEl.addEventListener('click', event => {
        const btn = event.target.closest('[data-del-bank]');
        if (!btn) return;
        const id = btn.dataset.delBank;
        if (settings.bankAccounts.length <= 1) {
          showStatusMessage(bankMsgEl, 'Minimal harus tersedia 1 rekening bank.', false);
          return;
        }
        settings.bankAccounts = settings.bankAccounts.filter(b => b.id !== id);
        syncPrimaryBank();
        if (MinaCikal.repo.saveState()) {
          renderBankList();
          showStatusMessage(bankMsgEl, 'Rekening bank berhasil dihapus.', true);
        }
      });
    }

    if (bankAccHolderInput && !bankAccHolderInput.value) {
      bankAccHolderInput.value = settings.bankAccountHolder || 'Suhadi';
    }

    renderBankList();

    bankForm.addEventListener('submit', event => {
      event.preventDefault();
      const bankName = bankNameInput ? bankNameInput.value.trim() : '';
      const bankAccountNumber = bankAccNumInput ? bankAccNumInput.value.trim() : '';
      const bankAccountHolder = bankAccHolderInput ? bankAccHolderInput.value.trim() : '';

      let hasErrors = false;
      if (setFormError(bankForm, 'bankName', bankName ? '' : 'Isi nama bank.')) hasErrors = true;
      if (
        setFormError(
          bankForm,
          'bankAccountNumber',
          bankAccountNumber ? '' : 'Isi nomor rekening bank.'
        )
      ) {
        hasErrors = true;
      }
      if (
        setFormError(
          bankForm,
          'bankAccountHolder',
          bankAccountHolder ? '' : 'Isi nama pemilik rekening.'
        )
      ) {
        hasErrors = true;
      }

      if (hasErrors) {
        showStatusMessage(bankMsgEl, 'Periksa kolom yang bertanda salah.', false);
        return;
      }

      settings.bankAccounts.push({
        id: 'bank-' + Date.now(),
        bankName,
        bankAccountNumber,
        bankAccountHolder
      });
      syncPrimaryBank();

      if (MinaCikal.repo.saveState()) {
        if (bankNameInput) bankNameInput.value = '';
        if (bankAccNumInput) bankAccNumInput.value = '';
        renderBankList();
        showStatusMessage(bankMsgEl, 'Rekening bank baru berhasil ditambahkan.', true);
      } else {
        showStatusMessage(bankMsgEl, 'Gagal menyimpan ke browser.', false);
      }
    });
  }

  function initDemoDataDialogs() {
    const resetDialog = document.getElementById('reset-dlg');
    const resetBtn = document.getElementById('reset');
    const resetNoBtn = document.getElementById('reset-no');
    const resetYesBtn = document.getElementById('reset-yes');

    if (resetBtn && resetDialog) {
      resetBtn.addEventListener('click', () => resetDialog.showModal());
      if (resetNoBtn) resetNoBtn.addEventListener('click', () => resetDialog.close());
      if (resetYesBtn) {
        resetYesBtn.addEventListener('click', () => {
          MinaCikal.repo.resetDemoData();
          location.reload();
        });
      }
    }

    const presetDialog = document.getElementById('preset-dlg');
    const presetBtn = document.getElementById('load-preset');
    const presetNoBtn = document.getElementById('preset-no');
    const presetYesBtn = document.getElementById('preset-yes');

    if (presetBtn && presetDialog) {
      presetBtn.addEventListener('click', () => presetDialog.showModal());
      if (presetNoBtn) presetNoBtn.addEventListener('click', () => presetDialog.close());
      if (presetYesBtn) {
        presetYesBtn.addEventListener('click', () => {
          MinaCikal.repo.loadDemoPreset();
          location.reload();
        });
      }
    }
  }

  initBusinessForm();
  initGeocodeButton();
  updateAdminMapPreview();
  initRegencyFeesForm();
  initBankForm();
  initDemoDataDialogs();
})(window);
