(function (globalWindow) {
  'use strict';

  const MinaCikal = globalWindow.MinaCikal;
  const format = MinaCikal.format;
  const escapeHtml = format.esc;

  let appState = MinaCikal.repo.loadState(true);
  MinaCikal.adminLayout.render('produk-stok.html');

  const tableBodyEl = document.getElementById('rows');
  const productDialog = document.getElementById('dlg');
  const productForm = document.getElementById('form');
  const statusMsgEl = document.getElementById('msg');
  const quickStockDialog = document.getElementById('dlg-quick-stock');
  const quickStockInput = document.getElementById('quick-stock-val');
  const quickStockTitleEl = document.getElementById('quick-stock-title');

  const dlgPhotoPreview = document.getElementById('dlg-photo-preview');
  const dlgPhotoEmpty = document.getElementById('dlg-photo-empty');
  const photoUrlInput = document.getElementById('photoUrl');
  const photoFileInput = document.getElementById('photo');

  let editingProductId = null;
  let quickStockTarget = null;
  let activeFilter = 'all';
  let searchQuery = '';

  function getField(fieldName) {
    return productForm.elements[fieldName];
  }

  function showFeedbackMessage(text, typeClass = 'notice', durationMs = 4000) {
    if (!statusMsgEl) return;
    statusMsgEl.textContent = text;
    statusMsgEl.className = `status-msg ${typeClass}`;
    if (durationMs > 0) {
      setTimeout(() => {
        statusMsgEl.textContent = '';
        statusMsgEl.className = 'status-msg';
      }, durationMs);
    }
  }

  function getFilteredProducts() {
    const lowThreshold = (appState.settings && appState.settings.lowStockThreshold) || 1000;

    return (appState.products || []).filter(product => {
      if (activeFilter === 'mutiara' && product.type !== 'mutiara') return false;
      if (activeFilter === 'masamo' && product.type !== 'masamo') return false;
      if (activeFilter === 'low' && (product.stockCount > lowThreshold || !product.active)) {
        return false;
      }

      if (searchQuery) {
        const jenisStr = format.jenis(product.type).toLowerCase();
        const bakStr = `bak ${product.bakNumber}`.toLowerCase();
        const sizeStr = format.size(product).toLowerCase();
        if (
          !jenisStr.includes(searchQuery) &&
          !bakStr.includes(searchQuery) &&
          !sizeStr.includes(searchQuery)
        ) {
          return false;
        }
      }
      return true;
    });
  }

  function getProductStatusBadgeHtml(product, lowThreshold) {
    if (!product.active) {
      return '<span class="badge badge--neutral">Nonaktif</span>';
    }
    if (product.stockCount === 0) {
      return '<span class="badge badge--out">Habis</span>';
    }
    if (product.stockCount <= lowThreshold) {
      return '<span class="badge badge--warn">Stok Menipis</span>';
    }
    return '<span class="badge badge--ok">Tersedia</span>';
  }

  function buildProductRowHtml(product, lowThreshold) {
    const photoSrc = format.productImage(product, '../../');
    const statusBadge = getProductStatusBadgeHtml(product, lowThreshold);
    const productId = escapeHtml(product.id);

    return `
      <tr>
        <td>
          <div class="table-product-cell">
            <img src="${escapeHtml(photoSrc)}" alt="Bak ${product.bakNumber}" class="table-thumb" />
            <div>
              <strong class="stock-item-name pay-label-block">${escapeHtml(format.jenis(product.type))}</strong>
              <span class="muted small">Kolam Bak ${product.bakNumber}</span>
            </div>
          </div>
        </td>
        <td><span>${escapeHtml(format.size(product))}</span></td>
        <td><strong>${format.rupiah(product.pricePerFish)}</strong></td>
        <td>
          <div class="flex-row">
            <strong>${format.num(product.stockCount)} ekor</strong>
            <button type="button" class="btn btn--outline btn--xs" data-quick="${productId}" title="Sesuaikan stok cepat">
              Ubah Stok
            </button>
          </div>
        </td>
        <td>${statusBadge}</td>
        <td class="text-right">
          <div class="table-actions">
            <button type="button" class="btn btn--outline btn--sm" data-edit="${productId}">Edit</button>
            <button type="button" class="btn btn--outline btn--sm" data-toggle="${productId}">
              ${product.active ? 'Sembunyikan' : 'Aktifkan'}
            </button>
            <button type="button" class="btn btn--danger-outline btn--sm" data-delete="${productId}" title="Hapus variasi bibit">
              Hapus
            </button>
          </div>
        </td>
      </tr>`;
  }

  function render() {
    appState = MinaCikal.repo.loadState(true);
    const lowThreshold = (appState.settings && appState.settings.lowStockThreshold) || 1000;
    const list = getFilteredProducts().sort((a, b) => a.bakNumber - b.bakNumber);

    if (!list.length) {
      const resetButtonHtml =
        searchQuery || activeFilter !== 'all'
          ? '<button type="button" class="btn btn--outline btn--sm" id="btn-reset-filter">Reset Filter</button>'
          : '';

      tableBodyEl.innerHTML = `
        <tr>
          <td colspan="6" class="table-empty-cell">
            <p class="muted pay-sim-desc">Tidak ada variasi bibit yang sesuai.</p>
            ${resetButtonHtml}
          </td>
        </tr>`;

      const resetBtn = document.getElementById('btn-reset-filter');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          activeFilter = 'all';
          searchQuery = '';
          document
            .querySelectorAll('#product-tabs .chip')
            .forEach(chip => chip.classList.toggle('active', chip.dataset.type === 'all'));
          const searchInputEl = document.getElementById('product-search');
          if (searchInputEl) searchInputEl.value = '';
          render();
        });
      }
      return;
    }

    tableBodyEl.innerHTML = list.map(product => buildProductRowHtml(product, lowThreshold)).join('');
  }

  function updateCertSectionVisibility() {
    const certEl = document.getElementById('cert');
    if (certEl) {
      certEl.hidden = getField('type').value !== 'masamo';
    }
  }

  function setDialogPhotoPreview(src) {
    if (!dlgPhotoPreview) return;
    if (src) {
      dlgPhotoPreview.src = src;
      dlgPhotoPreview.hidden = false;
      if (dlgPhotoEmpty) dlgPhotoEmpty.hidden = true;
    } else {
      dlgPhotoPreview.src = '';
      dlgPhotoPreview.hidden = true;
      if (dlgPhotoEmpty) dlgPhotoEmpty.hidden = false;
    }
  }

  function formatAdvantagesForTextarea(rawAdvantages) {
    if (Array.isArray(rawAdvantages)) return rawAdvantages.join('\n');
    return String(rawAdvantages || '')
      .split(',')
      .map(item => item.trim())
      .filter(Boolean)
      .join('\n');
  }

  function openProductModal(product) {
    editingProductId = product ? product.id : null;
    productForm.reset();
    productForm.querySelectorAll('[data-err]').forEach(el => {
      el.textContent = '';
    });

    const dlgTitleEl = document.getElementById('dlg-title');
    if (dlgTitleEl) {
      dlgTitleEl.textContent = product
        ? `Edit Variasi Bibit (Bak ${product.bakNumber})`
        : 'Tambah Variasi Bibit Baru';
    }

    if (product) {
      [
        'type',
        'bakNumber',
        'sizeMinCm',
        'sizeMaxCm',
        'pricePerFish',
        'stockCount',
        'description',
        'certificateNumber'
      ].forEach(fieldName => {
        if (getField(fieldName)) {
          getField(fieldName).value = product[fieldName] == null ? '' : product[fieldName];
        }
      });
      getField('advantages').value = formatAdvantagesForTextarea(product.advantages);
      getField('active').checked = product.active;
      if (photoUrlInput) photoUrlInput.value = product.photo || '';
      setDialogPhotoPreview(product.photo || '');
    } else {
      const usedBaks = (appState.products || []).map(item => item.bakNumber);
      let nextBak = 1;
      while (usedBaks.includes(nextBak) && nextBak <= 10) nextBak++;
      if (nextBak <= 10) getField('bakNumber').value = nextBak;
      getField('active').checked = true;
      if (photoUrlInput) photoUrlInput.value = '';
      setDialogPhotoPreview('');
    }

    if (photoFileInput) photoFileInput.value = '';
    updateCertSectionVisibility();
    productDialog.showModal();
  }

  async function handleSaveProduct(event) {
    event.preventDefault();

    const values = {
      type: getField('type').value,
      bakNumber: Number(getField('bakNumber').value),
      sizeMinCm: Number(getField('sizeMinCm').value),
      sizeMaxCm: Number(getField('sizeMaxCm').value),
      pricePerFish: Number(getField('pricePerFish').value),
      stockCount: Number(getField('stockCount').value)
    };
    if (getField('bakNumber').value === '') values.bakNumber = NaN;
    if (getField('stockCount').value === '') values.stockCount = NaN;
    if (getField('pricePerFish').value === '') values.pricePerFish = NaN;

    const errors = MinaCikal.product.validate(values, appState.products, editingProductId);
    productForm.querySelectorAll('[data-err]').forEach(el => {
      el.textContent = errors[el.dataset.err] || '';
    });

    const existingProduct = appState.products.find(p => p.id === editingProductId) || {};
    let chosenPhoto = photoUrlInput ? photoUrlInput.value.trim() : '';

    if (getField('photo').files[0]) {
      try {
        chosenPhoto = await MinaCikal.readImage(getField('photo').files[0]);
      } catch (err) {
        errors.photo = err.message;
        const photoErrEl = productForm.querySelector('[data-err=photo]');
        if (photoErrEl) photoErrEl.textContent = err.message;
      }
    }

    if (!chosenPhoto && existingProduct.photo) {
      chosenPhoto = existingProduct.photo;
    }
    values.photo = chosenPhoto;

    try {
      values.certificatePhoto = getField('certificatePhoto').files[0]
        ? await MinaCikal.readImage(getField('certificatePhoto').files[0])
        : existingProduct.certificatePhoto || '';
    } catch (err) {}

    if (Object.keys(errors).length > 0) return;

    Object.assign(values, {
      description: getField('description').value.trim(),
      advantages: getField('advantages')
        .value.split('\n')
        .map(line => line.trim())
        .filter(Boolean),
      certificateNumber:
        values.type === 'masamo' ? getField('certificateNumber').value.trim() : '',
      active: getField('active').checked
    });

    if (values.type !== 'masamo') values.certificatePhoto = '';

    const backupProducts = JSON.stringify(appState.products);
    if (editingProductId) {
      Object.assign(existingProduct, values);
    } else {
      appState.products.push(Object.assign({ id: 'p-' + Date.now() }, values));
    }

    if (!MinaCikal.repo.saveState(appState)) {
      appState.products = JSON.parse(backupProducts);
      showFeedbackMessage(
        'Gagal menyimpan: memori browser penuh. Gunakan URL foto internet atau foto yang lebih kecil.',
        'error',
        0
      );
      return;
    }

    productDialog.close();
    showFeedbackMessage('Data variasi bibit berhasil disimpan!', 'notice notice--ok');
    render();
    if (MinaCikal.adminLayout && MinaCikal.adminLayout.render) {
      MinaCikal.adminLayout.render('produk-stok.html');
    }
  }

  function openQuickStockModal(product) {
    quickStockTarget = product;
    if (quickStockTitleEl) {
      quickStockTitleEl.textContent = `${format.jenis(product.type)} · Kolam Bak ${product.bakNumber}`;
    }
    if (quickStockInput) quickStockInput.value = product.stockCount;
    if (quickStockDialog) quickStockDialog.showModal();
  }

  if (photoUrlInput) {
    photoUrlInput.addEventListener('input', () => {
      setDialogPhotoPreview(photoUrlInput.value.trim());
    });
  }

  if (photoFileInput) {
    photoFileInput.addEventListener('change', async () => {
      const file = photoFileInput.files[0];
      if (!file) return;
      try {
        const dataUrl = await MinaCikal.readImage(file);
        setDialogPhotoPreview(dataUrl);
        if (photoUrlInput) photoUrlInput.value = dataUrl;
      } catch (err) {
        alert('Gagal memproses gambar: ' + err.message);
      }
    });
  }

  document.querySelectorAll('[data-quick-add]').forEach(btn => {
    btn.addEventListener('click', () => {
      const increment = Number(btn.dataset.quickAdd) || 0;
      quickStockInput.value = Math.max(0, (Number(quickStockInput.value) || 0) + increment);
    });
  });

  const saveQuickStockBtn = document.getElementById('btn-save-quick-stock');
  if (saveQuickStockBtn) {
    saveQuickStockBtn.addEventListener('click', () => {
      if (!quickStockTarget) return;
      const newStockCount = Math.max(0, Number(quickStockInput.value) || 0);
      quickStockTarget.stockCount = newStockCount;
      MinaCikal.repo.saveState();
      quickStockDialog.close();
      showFeedbackMessage(
        `Stok Bak ${quickStockTarget.bakNumber} diperbarui menjadi ${format.num(newStockCount)} ekor!`,
        'notice notice--ok'
      );
      render();
      if (MinaCikal.adminLayout && MinaCikal.adminLayout.render) {
        MinaCikal.adminLayout.render('produk-stok.html');
      }
    });
  }

  const cancelQuickStockBtn = document.getElementById('btn-cancel-quick-stock');
  if (cancelQuickStockBtn) {
    cancelQuickStockBtn.addEventListener('click', () => quickStockDialog.close());
  }

  document.getElementById('add').addEventListener('click', () => openProductModal(null));
  document.getElementById('cancel').addEventListener('click', () => productDialog.close());
  getField('type').addEventListener('change', updateCertSectionVisibility);
  productForm.addEventListener('submit', handleSaveProduct);

  const tabContainer = document.getElementById('product-tabs');
  if (tabContainer) {
    tabContainer.addEventListener('click', event => {
      const chip = event.target.closest('.chip');
      if (!chip) return;
      activeFilter = chip.dataset.type;
      tabContainer.querySelectorAll('.chip').forEach(item => item.classList.remove('active'));
      chip.classList.add('active');
      render();
    });
  }

  const searchInputEl = document.getElementById('product-search');
  if (searchInputEl) {
    searchInputEl.addEventListener('input', event => {
      searchQuery = event.target.value.trim().toLowerCase();
      render();
    });
  }

  tableBodyEl.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;

    if (button.dataset.quick) {
      const product = appState.products.find(item => item.id === button.dataset.quick);
      if (product) openQuickStockModal(product);
      return;
    }

    if (button.dataset.edit) {
      const product = appState.products.find(item => item.id === button.dataset.edit);
      if (product) openProductModal(product);
      return;
    }

    if (button.dataset.toggle) {
      const product = appState.products.find(item => item.id === button.dataset.toggle);
      if (!product) return;
      product.active = !product.active;
      MinaCikal.repo.saveState();
      showFeedbackMessage(
        product.active
          ? `Variasi Bak ${product.bakNumber} diaktifkan ke katalog.`
          : `Variasi Bak ${product.bakNumber} dinonaktifkan dari katalog.`
      );
      render();
      if (MinaCikal.adminLayout && MinaCikal.adminLayout.render) {
        MinaCikal.adminLayout.render('produk-stok.html');
      }
      return;
    }

    if (button.dataset.delete) {
      const product = appState.products.find(item => item.id === button.dataset.delete);
      if (!product) return;

      const confirmText = `Yakin ingin menghapus variasi ${format.jenis(product.type)} Bak ${product.bakNumber}? Tindakan ini akan mengosongkan nomor bak tersebut.`;
      if (confirm(confirmText)) {
        appState.products = appState.products.filter(item => item.id !== product.id);
        MinaCikal.repo.saveState();
        showFeedbackMessage(`Produk Bak ${product.bakNumber} berhasil dihapus.`);
        render();
        if (MinaCikal.adminLayout && MinaCikal.adminLayout.render) {
          MinaCikal.adminLayout.render('produk-stok.html');
        }
      }
    }
  });

  const clearCatalogBtn = document.getElementById('btn-clear-catalog');
  if (clearCatalogBtn) {
    clearCatalogBtn.addEventListener('click', () => {
      const confirmText =
        'Yakin ingin mengosongkan seluruh produk di katalog? Semua variasi bibit bawaan akan dihapus agar Anda dapat mengisi katalog secara manual.';
      if (confirm(confirmText)) {
        appState.products = [];
        MinaCikal.repo.saveState(appState);
        showFeedbackMessage(
          'Seluruh produk katalog berhasil dikosongkan. Silakan tambahkan produk baru secara manual.',
          'notice notice--ok',
          5000
        );
        render();
        if (MinaCikal.adminLayout && MinaCikal.adminLayout.render) {
          MinaCikal.adminLayout.render('produk-stok.html');
        }
      }
    });
  }

  render();
})(window);
