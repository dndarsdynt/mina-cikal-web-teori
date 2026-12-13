(function (globalWindow) {
  'use strict';

  const MinaCikal = (globalWindow.MinaCikal = globalWindow.MinaCikal || {});

  function failResult(message) {
    return { ok: false, error: message, reason: message };
  }

  function forOrder(appState, orderId) {
    return (appState.reviews || []).find(review => review.orderId === orderId) || null;
  }

  function create(appState, orderId, customerId, rating, commentText, nowMs = Date.now()) {
    const order = (appState.orders || []).find(
      item => item.id === orderId && item.customerId === customerId
    );
    if (!order) return failResult('Pesanan tidak ditemukan.');
    if (order.orderStatus !== 'completed') {
      return failResult('Ulasan hanya bisa diberikan setelah pesanan selesai.');
    }
    if (forOrder(appState, orderId)) {
      return failResult('Pesanan ini sudah diulas.');
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return failResult('Pilih jumlah bintang 1 sampai 5.');
    }

    const cleanComment = String(commentText || '').trim();
    if (cleanComment.length > 500) {
      return failResult('Komentar maksimal 500 karakter.');
    }

    const newReview = {
      id: 'r-' + nowMs.toString(36),
      orderId,
      customerId,
      rating,
      comment: cleanComment,
      createdAt: new Date(nowMs).toISOString()
    };

    appState.reviews = appState.reviews || [];
    appState.reviews.push(newReview);
    return { ok: true, review: newReview };
  }

  function stars(ratingCount) {
    const html = [1, 2, 3, 4, 5]
      .map(starNum => {
        const activeClass = starNum <= ratingCount ? 'on' : '';
        const starIcon = MinaCikal.icons ? MinaCikal.icons.svg('star') : '★';
        return `<span class="${activeClass}">${starIcon}</span>`;
      })
      .join('');
    return `<span class="stars" role="img" aria-label="${ratingCount} dari 5 bintang">${html}</span>`;
  }

  function average(appState) {
    if (!appState.reviews || !appState.reviews.length) return 0;
    const totalStars = appState.reviews.reduce((sum, review) => sum + review.rating, 0);
    return totalStars / appState.reviews.length;
  }

  MinaCikal.reviews = {
    forOrder,
    create,
    stars,
    average
  };
})(window);
