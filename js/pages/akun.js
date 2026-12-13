(function (globalWindow) {
  'use strict';

  const MinaCikal = globalWindow.MinaCikal;
  const Auth = MinaCikal.auth;
  const searchParams = new URLSearchParams(location.search);
  const nextUrl = Auth.safeNext(searchParams.get('next'), null);

  function escapeHtml(text) {
    if (MinaCikal.format && MinaCikal.format.esc) {
      return MinaCikal.format.esc(text);
    }
    if (text == null) return '';
    return String(text).replace(
      /[&<>"]/g,
      ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]
    );
  }

  function getDestinationUrl(userSession) {
    if (nextUrl) {
      if (userSession.role === 'admin' && nextUrl.startsWith('admin/')) {
        return nextUrl;
      }
      if (userSession.role !== 'admin' && !nextUrl.startsWith('admin/')) {
        return nextUrl;
      }
    }
    return userSession.role === 'admin' ? 'admin/ringkasan.html' : 'akun.html';
  }

  function initAccountPage(currentUser) {
    if (!currentUser) {
      location.replace('masuk.html?next=akun.html');
      return;
    }

    function loadCustomerData() {
      const appState = MinaCikal.repo.loadState(true);
      if (Auth.currentCustomer) return Auth.currentCustomer();
      return (
        (appState.customers || []).find(item => item.id === currentUser.customerId) || currentUser
      );
    }

    let customer = loadCustomerData();

    const greetingEl = document.getElementById('page-user-greeting');
    const sidebarNameEl = document.getElementById('sidebar-user-name');
    const sidebarEmailEl = document.getElementById('sidebar-user-email');

    const addressListContainer = document.getElementById('address-list-container');
    const addressModal = document.getElementById('address-modal');
    const addressForm = document.getElementById('address-form');
    const modalAddressTitle = document.getElementById('modal-address-title');

    function switchAccountTab(tabKey) {
      document.querySelectorAll('[data-tab-target]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tabTarget === tabKey);
      });
      ['profil', 'alamat', 'password'].forEach(key => {
        const panel = document.getElementById(`panel-${key}`);
        if (panel) panel.hidden = key !== tabKey;
      });
    }

    function refreshProfileUI() {
      customer = loadCustomerData();
      const firstName = (customer.name || 'Pelanggan').split(' ')[0];

      if (greetingEl) greetingEl.textContent = `Halo, ${firstName}.`;
      if (sidebarNameEl) sidebarNameEl.textContent = customer.name || 'Pelanggan';
      if (sidebarEmailEl) sidebarEmailEl.textContent = customer.email || '-';

      const profileNameEl = document.getElementById('profile-name');
      const profileEmailEl = document.getElementById('profile-email');
      const profilePhoneEl = document.getElementById('profile-phone');

      if (profileNameEl) profileNameEl.textContent = customer.name || '-';
      if (profileEmailEl) profileEmailEl.textContent = customer.email || '-';
      if (profilePhoneEl) profilePhoneEl.textContent = customer.phone || 'Belum diisi';
    }

    function updateMainProfileAddress() {
      customer = loadCustomerData();
      const addresses = customer.addresses || [];
      const defaultAddr = addresses.find(addr => addr.isDefault) || addresses[0];
      const profileAddressEl = document.getElementById('profile-address');
      const profileNoticeEl = document.getElementById('profile-address-notice');

      if (!profileAddressEl) return;

      if (defaultAddr && defaultAddr.street) {
        profileAddressEl.textContent = MinaCikal.format.address(defaultAddr);
        if (profileNoticeEl) profileNoticeEl.hidden = true;
      } else {
        profileAddressEl.innerHTML = `
          <span class="badge badge--warn badge--inline-sm">Belum dilengkapi</span>
          <a href="#alamat" id="link-fill-address" class="link-inline-action">+ Lengkapi Buku Alamat</a>`;
        const fillLink = document.getElementById('link-fill-address');
        if (fillLink) {
          fillLink.addEventListener('click', event => {
            event.preventDefault();
            switchAccountTab('alamat');
          });
        }
        if (profileNoticeEl) profileNoticeEl.hidden = false;
      }
    }

    function populateRegencySelect(selectedRegency) {
      const regSelect = document.getElementById('form-address-regency');
      if (!regSelect) return;

      const state = MinaCikal.repo.loadState();
      const regencies =
        state.settings && state.settings.supportedRegencies
          ? state.settings.supportedRegencies
          : ['Kabupaten Kuningan', 'Kabupaten Cirebon'];

      regSelect.innerHTML = regencies
        .map(
          reg =>
            `<option value="${escapeHtml(reg)}" ${reg === selectedRegency ? 'selected' : ''}>${escapeHtml(reg)}</option>`
        )
        .join('');
    }

    function openAddAddressModal() {
      if (!addressModal) return;
      modalAddressTitle.textContent = 'Tambah Alamat Pengiriman';
      document.getElementById('form-address-id').value = '';
      document.getElementById('form-address-label').value = 'Rumah';
      document.getElementById('form-address-recipient').value = customer.name || '';
      document.getElementById('form-address-phone').value = customer.phone || '';
      document.getElementById('form-address-street').value = '';
      document.getElementById('form-address-village').value = '';
      document.getElementById('form-address-district').value = '';
      populateRegencySelect('Kabupaten Kuningan');
      document.getElementById('form-address-default').checked = !(
        customer.addresses && customer.addresses.length
      );
      addressModal.hidden = false;
    }

    function openEditAddressModal(addressId) {
      if (!addressModal) return;
      const addr = (customer.addresses || []).find(item => item.id === addressId);
      if (!addr) return;

      modalAddressTitle.textContent = 'Ubah Alamat Pengiriman';
      document.getElementById('form-address-id').value = addr.id;
      document.getElementById('form-address-label').value = addr.label || 'Rumah';
      document.getElementById('form-address-recipient').value = addr.recipientName || '';
      document.getElementById('form-address-phone').value = addr.phone || '';
      document.getElementById('form-address-street').value = addr.street || '';
      document.getElementById('form-address-village').value = addr.village || '';
      document.getElementById('form-address-district').value = addr.district || '';
      populateRegencySelect(addr.regency || 'Kabupaten Kuningan');
      document.getElementById('form-address-default').checked = Boolean(addr.isDefault);
      addressModal.hidden = false;
    }

    function closeAddressModal() {
      if (addressModal) addressModal.hidden = true;
    }

    function buildAddressCardHtml(addr) {
      const defaultBadge = addr.isDefault
        ? '<span class="badge badge--ok badge--inline-sm">Utama</span>'
        : '';

      return `
        <div class="address-card ${addr.isDefault ? 'is-default' : ''}">
          <div>
            <div class="address-card-header">
              <span class="address-card-label">${escapeHtml(addr.label || 'Alamat')}</span>
              ${defaultBadge}
            </div>
            <div class="address-card-body">
              <strong class="address-card-recipient">${escapeHtml(addr.recipientName)}</strong>
              <span class="muted address-card-phone">${escapeHtml(addr.phone)}</span>
              <p class="address-card-line">${escapeHtml(addr.street)}</p>
              <p class="muted address-card-region">Desa ${escapeHtml(addr.village)}, Kec. ${escapeHtml(addr.district)}, ${escapeHtml(addr.regency)}</p>
            </div>
          </div>
          <div class="address-card-actions">
            <button type="button" class="btn btn--outline btn--sm" data-edit-addr="${escapeHtml(addr.id)}">Ubah</button>
            <button type="button" class="btn btn--danger btn--sm" data-del-addr="${escapeHtml(addr.id)}" title="Hapus Alamat">Hapus</button>
          </div>
        </div>`;
    }

    function renderAddressList() {
      if (!addressListContainer) return;
      customer = loadCustomerData();
      const addresses = customer.addresses || [];

      if (!addresses.length) {
        addressListContainer.innerHTML = `
          <div class="address-empty-box">
            <p class="muted address-empty-text">Belum ada alamat pengiriman tersimpan.</p>
            <button type="button" class="btn btn--outline btn--sm" id="btn-add-address-empty">+ Tambah Alamat Sekarang</button>
          </div>`;
        const emptyAddBtn = document.getElementById('btn-add-address-empty');
        if (emptyAddBtn) emptyAddBtn.addEventListener('click', openAddAddressModal);
        return;
      }

      addressListContainer.innerHTML = `<div class="address-grid">${addresses.map(buildAddressCardHtml).join('')}</div>`;
    }

    function initProfileModal() {
      const profileModal = document.getElementById('profile-modal');
      const btnEditProfile = document.getElementById('btn-edit-profile');
      const btnCloseProfileModal = document.getElementById('btn-close-profile-modal');
      const btnCancelProfile = document.getElementById('btn-cancel-profile');
      const profileForm = document.getElementById('profile-form');
      const profileFormError = document.getElementById('profile-form-error');

      function openProfileModal() {
        if (!profileModal) return;
        document.getElementById('form-profile-name').value = customer.name || '';
        document.getElementById('form-profile-email').value = customer.email || '';
        document.getElementById('form-profile-phone').value = customer.phone || '';
        if (profileFormError) profileFormError.hidden = true;
        profileModal.hidden = false;
      }

      function closeProfileModal() {
        if (profileModal) profileModal.hidden = true;
      }

      if (btnEditProfile) btnEditProfile.addEventListener('click', openProfileModal);
      if (btnCloseProfileModal) btnCloseProfileModal.addEventListener('click', closeProfileModal);
      if (btnCancelProfile) btnCancelProfile.addEventListener('click', closeProfileModal);

      if (profileForm) {
        profileForm.addEventListener('submit', event => {
          event.preventDefault();
          const updatedName = document.getElementById('form-profile-name').value.trim();
          const updatedEmail = document.getElementById('form-profile-email').value.trim();
          const updatedPhone = document.getElementById('form-profile-phone').value.trim();

          if (!updatedName || !updatedEmail) {
            if (profileFormError) {
              profileFormError.textContent = 'Nama dan email wajib diisi.';
              profileFormError.hidden = false;
            }
            return;
          }

          const result = Auth.updateProfile(currentUser.customerId, {
            name: updatedName,
            email: updatedEmail,
            phone: updatedPhone
          });

          if (result.ok) {
            closeProfileModal();
            refreshProfileUI();
            if (MinaCikal.layout && MinaCikal.layout.render) MinaCikal.layout.render();
          } else if (profileFormError) {
            profileFormError.textContent = result.error || 'Gagal memperbarui profil.';
            profileFormError.hidden = false;
          }
        });
      }
    }

    function initAddressSection() {
      const btnGotoAddAddress = document.getElementById('btn-goto-add-address');
      if (btnGotoAddAddress) {
        btnGotoAddAddress.addEventListener('click', () => {
          switchAccountTab('alamat');
          openAddAddressModal();
        });
      }

      const btnAddAddress = document.getElementById('btn-add-address');
      const btnCloseModal = document.getElementById('btn-close-modal');
      const btnCancelAddress = document.getElementById('btn-cancel-address');

      if (btnAddAddress) btnAddAddress.addEventListener('click', openAddAddressModal);
      if (btnCloseModal) btnCloseModal.addEventListener('click', closeAddressModal);
      if (btnCancelAddress) btnCancelAddress.addEventListener('click', closeAddressModal);

      if (addressForm) {
        addressForm.addEventListener('submit', event => {
          event.preventDefault();
          const addressId = document.getElementById('form-address-id').value;
          const payload = {
            id: addressId || undefined,
            label: document.getElementById('form-address-label').value.trim() || 'Alamat',
            recipientName: document.getElementById('form-address-recipient').value.trim(),
            phone: document.getElementById('form-address-phone').value.trim(),
            street: document.getElementById('form-address-street').value.trim(),
            village: document.getElementById('form-address-village').value.trim(),
            district: document.getElementById('form-address-district').value.trim(),
            regency:
              document.getElementById('form-address-regency').value.trim() || 'Kabupaten Kuningan',
            isDefault: document.getElementById('form-address-default').checked
          };

          if (!payload.recipientName || !payload.phone || !payload.street || !payload.village) {
            alert('Mohon lengkapi seluruh kolom alamat.');
            return;
          }

          Auth.saveAddress(currentUser.customerId, payload);
          closeAddressModal();
          renderAddressList();
          updateMainProfileAddress();
        });
      }

      if (addressListContainer) {
        addressListContainer.addEventListener('click', event => {
          const editBtn = event.target.closest('[data-edit-addr]');
          if (editBtn) {
            openEditAddressModal(editBtn.getAttribute('data-edit-addr'));
            return;
          }

          const delBtn = event.target.closest('[data-del-addr]');
          if (delBtn) {
            const addrId = delBtn.getAttribute('data-del-addr');
            if (confirm('Yakin ingin menghapus alamat ini?')) {
              Auth.deleteAddress(currentUser.customerId, addrId);
              renderAddressList();
              updateMainProfileAddress();
            }
          }
        });
      }
    }

    function initPasswordForm() {
      const changePasswordForm = document.getElementById('change-password-form');
      const passwordAlert = document.getElementById('password-alert');

      function showPasswordFeedback(message, type) {
        if (!passwordAlert) return;
        passwordAlert.hidden = false;
        passwordAlert.className = type === 'success' ? 'notice notice--ok' : 'notice notice--warn';
        passwordAlert.textContent = message;
      }

      if (changePasswordForm) {
        changePasswordForm.addEventListener('submit', event => {
          event.preventDefault();
          const oldPass = document.getElementById('old-password').value;
          const newPass = document.getElementById('new-password').value;
          const confirmPass = document.getElementById('confirm-password').value;

          if (newPass.length < 6) {
            showPasswordFeedback('Password baru minimal 6 karakter.', 'error');
            return;
          }
          if (newPass !== confirmPass) {
            showPasswordFeedback('Konfirmasi password tidak cocok.', 'error');
            return;
          }

          const result = Auth.changePassword(currentUser.customerId, oldPass, newPass);
          if (result.ok) {
            showPasswordFeedback(
              'Password berhasil diperbarui! Gunakan password baru saat login berikutnya.',
              'success'
            );
            changePasswordForm.reset();
          } else {
            showPasswordFeedback(result.error || 'Gagal mengubah password.', 'error');
          }
        });
      }
    }

    function initAccountTabs() {
      document.querySelectorAll('[data-tab-target]').forEach(btn => {
        btn.addEventListener('click', () => switchAccountTab(btn.dataset.tabTarget));
      });

      const initialHash = (location.hash || '').replace('#', '').toLowerCase();
      if (initialHash === 'alamat' || initialHash === 'section-alamat') {
        switchAccountTab('alamat');
      } else if (initialHash === 'password' || initialHash === 'section-keamanan') {
        switchAccountTab('password');
      } else {
        switchAccountTab('profil');
      }
    }

    const logoutBtn =
      document.getElementById('logout-btn') || document.getElementById('logout-demo-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        Auth.logout();
        location.href = 'masuk.html';
      });
    }

    refreshProfileUI();
    updateMainProfileAddress();
    initAccountTabs();
    initProfileModal();
    initAddressSection();
    renderAddressList();
    initPasswordForm();
  }

  function initAuthFormPage(currentUser) {
    if (currentUser) {
      location.replace(getDestinationUrl(currentUser));
      return;
    }

    const formElement = document.querySelector('form');
    if (!formElement) return;

    function getInputValue(fieldName) {
      const inputField = formElement.elements[fieldName];
      return inputField ? inputField.value : '';
    }

    function showValidationErrors(errorMap) {
      formElement.querySelectorAll('[data-err]').forEach(errorField => {
        const errorKey = errorField.dataset.err;
        errorField.textContent = errorMap[errorKey] || '';
      });
    }

    formElement.addEventListener('submit', event => {
      event.preventDefault();

      if (formElement.id === 'login') {
        const loginResult = Auth.login(getInputValue('email'), getInputValue('password'));
        if (loginResult.ok) {
          location.href = getDestinationUrl(loginResult.user);
        } else {
          showValidationErrors({ form: loginResult.error });
        }
      } else if (formElement.id === 'register') {
        const registrationResult = Auth.register({
          name: getInputValue('name'),
          email: getInputValue('email'),
          phone: getInputValue('phone'),
          password: getInputValue('password')
        });
        if (registrationResult.ok) {
          location.href = getDestinationUrl(registrationResult.user);
        } else {
          showValidationErrors(
            registrationResult.errors || { form: 'Gagal mendaftar. Periksa isian form.' }
          );
        }
      }
    });

    const googleDemoBtn = document.getElementById('google');
    if (googleDemoBtn) {
      googleDemoBtn.addEventListener('click', () => {
        const demoResult = Auth.loginGoogleDemo();
        location.href = getDestinationUrl(demoResult.user);
      });
    }

    const switchAuthLink = document.getElementById('switch');
    if (switchAuthLink && nextUrl) {
      switchAuthLink.href += '?next=' + encodeURIComponent(nextUrl);
    }
  }

  const currentUser = Auth.current();
  if (location.pathname.toLowerCase().includes('akun.html')) {
    initAccountPage(currentUser);
  } else {
    initAuthFormPage(currentUser);
  }
})(window);
