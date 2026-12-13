(function (globalWindow) {
  'use strict';

  const MinaCikal = (globalWindow.MinaCikal = globalWindow.MinaCikal || {});

  function calculateDemoHash(text) {
    let hash1 = 0xdeadbeef;
    let hash2 = 0x41c6ce57;
    for (let i = 0; i < text.length; i++) {
      const charCode = text.charCodeAt(i);
      hash1 = Math.imul(hash1 ^ charCode, 2654435761);
      hash2 = Math.imul(hash2 ^ charCode, 1597334677);
    }
    hash1 =
      Math.imul(hash1 ^ (hash1 >>> 16), 2246822507) ^
      Math.imul(hash2 ^ (hash2 >>> 13), 3266489909);
    hash2 =
      Math.imul(hash2 ^ (hash2 >>> 16), 2246822507) ^
      Math.imul(hash1 ^ (hash1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & hash2) + (hash1 >>> 0)).toString(16);
  }

  function hashPassword(password) {
    return calculateDemoHash('mina-cikal-demo|' + password);
  }

  const ADMIN_CREDENTIALS = {
    email: 'admin@minacikal.demo',
    password: 'admin123',
    name: 'Admin Mina Cikal'
  };

  function getAppState() {
    return MinaCikal.repo.loadState();
  }

  function normalizeEmail(text) {
    return String(text || '').trim().toLowerCase();
  }

  function setSession(appState, userSession) {
    appState.session = userSession;
    MinaCikal.repo.saveState(appState);
    return userSession;
  }

  function validateRegistration(formData, existingCustomers) {
    const errors = {};
    const email = normalizeEmail(formData.email);
    const phone = String(formData.phone || '').replace(/[\s-]/g, '');

    if (!String(formData.name || '').trim()) {
      errors.name = 'Isi nama lengkap.';
    }

    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (!validEmail) {
      errors.email = 'Isi email dengan format yang benar, misalnya nama@contoh.com.';
    } else {
      const emailExists =
        email === ADMIN_CREDENTIALS.email ||
        (existingCustomers || []).some(customer => customer.email === email);
      if (emailExists) {
        errors.email = 'Email ini sudah terdaftar. Silakan masuk.';
      }
    }

    if (!/^\+?\d{9,15}$/.test(phone)) {
      errors.phone = 'Isi nomor telepon dengan angka, 9 sampai 15 digit.';
    }
    if (String(formData.password || '').length < 6) {
      errors.password = 'Password minimal 6 karakter.';
    }

    return errors;
  }

  function register(formData) {
    const appState = getAppState();
    const errors = validateRegistration(formData, appState.customers);
    if (Object.keys(errors).length > 0) {
      return { ok: false, errors };
    }

    const newCustomer = {
      id: 'c-' + Date.now(),
      name: formData.name.trim(),
      email: normalizeEmail(formData.email),
      phone: String(formData.phone || '').replace(/[\s-]/g, ''),
      passwordHash: hashPassword(formData.password),
      demoAuthProvider: 'email',
      createdAt: new Date().toISOString()
    };

    appState.customers = appState.customers || [];
    appState.customers.push(newCustomer);

    const userSession = {
      role: 'customer',
      customerId: newCustomer.id,
      name: newCustomer.name,
      email: newCustomer.email
    };

    return {
      ok: true,
      user: setSession(appState, userSession)
    };
  }

  function login(email, password) {
    const appState = getAppState();
    const cleanEmail = normalizeEmail(email);

    if (cleanEmail === ADMIN_CREDENTIALS.email && password === ADMIN_CREDENTIALS.password) {
      const adminSession = {
        role: 'admin',
        name: ADMIN_CREDENTIALS.name,
        email: ADMIN_CREDENTIALS.email
      };
      return { ok: true, user: setSession(appState, adminSession) };
    }

    const matched = (appState.customers || []).find(customer => {
      return (
        customer.email === cleanEmail &&
        customer.passwordHash &&
        customer.passwordHash === hashPassword(password)
      );
    });

    if (!matched) {
      return {
        ok: false,
        error: 'Email atau password salah. Periksa lagi atau daftar akun baru.'
      };
    }

    const customerSession = {
      role: 'customer',
      customerId: matched.id,
      name: matched.name,
      email: matched.email
    };

    return { ok: true, user: setSession(appState, customerSession) };
  }

  function loginGoogleDemo() {
    const appState = getAppState();
    let demoCustomer = (appState.customers || []).find(c => c.id === 'c-google-demo');

    if (!demoCustomer) {
      demoCustomer = {
        id: 'c-google-demo',
        name: 'Pengguna Google (demo)',
        email: 'google-demo@example.invalid',
        phone: '',
        demoAuthProvider: 'google',
        createdAt: new Date().toISOString()
      };
      appState.customers = appState.customers || [];
      appState.customers.push(demoCustomer);
    }

    const googleSession = {
      role: 'customer',
      customerId: demoCustomer.id,
      name: demoCustomer.name,
      email: demoCustomer.email
    };

    return { ok: true, user: setSession(appState, googleSession) };
  }

  function logout() {
    const appState = getAppState();
    appState.session = null;
    MinaCikal.repo.saveState(appState);
  }

  function current() {
    return getAppState().session || null;
  }

  function currentCustomer() {
    const session = current();
    if (!session || session.role !== 'customer') return null;

    const appState = getAppState();
    const customer = (appState.customers || []).find(c => c.id === session.customerId);
    return (
      customer || {
        id: session.customerId,
        name: session.name,
        email: session.email,
        phone: ''
      }
    );
  }

  function changePassword(customerId, oldPassword, newPassword) {
    const appState = getAppState();
    const customer = (appState.customers || []).find(c => c.id === customerId);
    if (!customer) return { ok: false, error: 'Pengguna tidak ditemukan.' };
    if (customer.passwordHash && customer.passwordHash !== hashPassword(oldPassword)) {
      return { ok: false, error: 'Password saat ini salah.' };
    }
    if (String(newPassword || '').length < 6) {
      return { ok: false, error: 'Password baru minimal 6 karakter.' };
    }
    customer.passwordHash = hashPassword(newPassword);
    MinaCikal.repo.saveState(appState);
    return { ok: true };
  }

  function saveAddress(customerId, addressData) {
    const appState = getAppState();
    const customer = (appState.customers || []).find(c => c.id === customerId);
    if (!customer) return { ok: false, error: 'Pengguna tidak ditemukan.' };

    customer.addresses = customer.addresses || [];
    if (addressData.isDefault) {
      customer.addresses.forEach(addr => {
        addr.isDefault = false;
      });
    }

    if (addressData.id) {
      const idx = customer.addresses.findIndex(addr => addr.id === addressData.id);
      if (idx !== -1) {
        customer.addresses[idx] = { ...customer.addresses[idx], ...addressData };
      }
    } else {
      const newAddress = {
        ...addressData,
        id: 'addr-' + Date.now(),
        isDefault: customer.addresses.length === 0 ? true : Boolean(addressData.isDefault)
      };
      customer.addresses.push(newAddress);
    }

    MinaCikal.repo.saveState(appState);
    return { ok: true, addresses: customer.addresses };
  }

  function deleteAddress(customerId, addressId) {
    const appState = getAppState();
    const customer = (appState.customers || []).find(c => c.id === customerId);
    if (!customer || !customer.addresses) {
      return { ok: false, error: 'Pengguna tidak ditemukan.' };
    }

    customer.addresses = customer.addresses.filter(addr => addr.id !== addressId);
    if (customer.addresses.length > 0 && !customer.addresses.some(addr => addr.isDefault)) {
      customer.addresses[0].isDefault = true;
    }

    MinaCikal.repo.saveState(appState);
    return { ok: true, addresses: customer.addresses };
  }

  function updateProfile(customerId, profileData) {
    const appState = getAppState();
    const customer = (appState.customers || []).find(c => c.id === customerId);
    if (!customer) return { ok: false, error: 'Pengguna tidak ditemukan.' };

    if (profileData.name) customer.name = profileData.name.trim();
    if (profileData.phone !== undefined) {
      customer.phone = String(profileData.phone || '').replace(/[\s-]/g, '');
    }
    if (profileData.email) {
      const clean = normalizeEmail(profileData.email);
      const duplicate = (appState.customers || []).some(
        c => c.id !== customerId && c.email === clean
      );
      if (duplicate) return { ok: false, error: 'Email sudah digunakan oleh akun lain.' };
      customer.email = clean;
    }

    const session = current();
    if (session && session.customerId === customerId) {
      session.name = customer.name;
      session.email = customer.email;
      setSession(appState, session);
    }

    MinaCikal.repo.saveState(appState);
    return { ok: true, customer };
  }

  function isAdmin() {
    const session = current();
    return Boolean(session && session.role === 'admin');
  }

  function safeNext(candidate, fallback) {
    const isSafe =
      typeof candidate === 'string' &&
      /^[a-z0-9\-\/]+\.html$/i.test(candidate) &&
      !candidate.includes('..') &&
      !candidate.startsWith('/');
    return isSafe ? candidate : fallback;
  }

  const FAV_STORAGE_KEY = 'mina_cikal_favorites_v1';

  function getFavorites() {
    try {
      const raw = localStorage.getItem(FAV_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (error) {
      return [];
    }
  }

  function saveFavorites(list) {
    try {
      localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(list));
    } catch (error) {}
  }

  function hasFavorite(productId) {
    return getFavorites().includes(productId);
  }

  function toggleFavorite(productId) {
    const list = getFavorites();
    const idx = list.indexOf(productId);
    let isFavorite = false;
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.push(productId);
      isFavorite = true;
    }
    saveFavorites(list);
    return { ok: true, isFavorite, list };
  }

  MinaCikal.favorites = {
    get: getFavorites,
    has: hasFavorite,
    toggle: toggleFavorite
  };

  MinaCikal.auth = {
    ADMIN_HINT: { email: ADMIN_CREDENTIALS.email, password: ADMIN_CREDENTIALS.password },
    validateRegistration,
    register,
    login,
    loginGoogleDemo,
    logout,
    current,
    currentCustomer,
    updateProfile,
    changePassword,
    saveAddress,
    deleteAddress,
    isAdmin,
    safeNext
  };
})(window);
