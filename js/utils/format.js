(function (globalWindow) {
  'use strict';

  const MinaCikal = (globalWindow.MinaCikal = globalWindow.MinaCikal || {});

  function escapeHtml(text) {
    if (text == null) return '';
    const htmlMap = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    };
    return String(text).replace(/[&<>"']/g, ch => htmlMap[ch] || ch);
  }

  function formatNumber(num) {
    return Number(num).toLocaleString('id-ID');
  }

  function formatRupiah(amount) {
    return 'Rp' + formatNumber(amount);
  }

  function formatJenisLele(type) {
    return type === 'masamo' ? 'Lele Masamo' : 'Lele Mutiara';
  }

  function formatUkuranCm(product) {
    return `${product.sizeMinCm}–${product.sizeMaxCm} cm`;
  }

  function formatStockStatus(product, lowStockThreshold) {
    if (product.stockCount <= 0) {
      return { cls: 'out', text: 'Stok habis' };
    }
    if (lowStockThreshold && product.stockCount <= lowStockThreshold) {
      return { cls: 'low', text: `Stok tersisa ${formatNumber(product.stockCount)} ekor` };
    }
    return { cls: 'ok', text: `Stok tersedia ${formatNumber(product.stockCount)} ekor` };
  }

  function formatDate(isoString) {
    if (!isoString) return '-';
    return new Date(isoString).toLocaleDateString('id-ID', { dateStyle: 'medium' });
  }

  function formatDateLong(isoString) {
    if (!isoString) return '-';
    return new Date(isoString).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }

  function formatDateTime(isoString) {
    if (!isoString) return '-';
    return new Date(isoString).toLocaleString('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short'
    });
  }

  function formatAddress(addressData) {
    if (!addressData) return '-';
    if (typeof addressData === 'string') return addressData;
    const parts = [
      addressData.street,
      addressData.village ? 'Desa ' + addressData.village : '',
      addressData.district ? 'Kec. ' + addressData.district : '',
      addressData.regency
    ].filter(Boolean);
    return parts.join(', ') || '-';
  }

  function buildWhatsappUrl(phone, message) {
    const cleanPhone = String(phone || '')
      .replace(/\D/g, '')
      .replace(/^0/, '62');
    const baseUrl = 'https://wa.me/' + cleanPhone;
    if (message) {
      return baseUrl + '?text=' + encodeURIComponent(message);
    }
    return baseUrl;
  }

  function getProductImage(product, rootPath) {
    const prefix = rootPath || '';
    if (product && product.photo) {
      const photo = String(product.photo).trim();
      if (/^(https?:|data:|blob:|\.\.?\/)/i.test(photo)) {
        return photo;
      }
      return prefix + photo.replace(/^\/+/, '');
    }
    if (product && product.type === 'masamo') {
      return prefix + 'assets/images/lele-masamo.jpg';
    }
    return prefix + 'assets/images/lele-mutiara.jpg';
  }

  MinaCikal.format = {
    esc: escapeHtml,
    num: formatNumber,
    rupiah: formatRupiah,
    jenis: formatJenisLele,
    size: formatUkuranCm,
    stock: formatStockStatus,
    date: formatDate,
    dateLong: formatDateLong,
    dateTime: formatDateTime,
    address: formatAddress,
    whatsappUrl: buildWhatsappUrl,
    productImage: getProductImage
  };
})(window);
