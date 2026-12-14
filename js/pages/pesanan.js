(function (globalWindow) {
  'use strict';

  const MinaCikal = globalWindow.MinaCikal;
  const currentUser = MinaCikal.auth.current();
  if (!currentUser) {
    location.replace('masuk.html?next=pesanan.html');
    return;
  }

  const format = MinaCikal.format;
  const escapeHtml = format.esc;
  const ordersApi = MinaCikal.orders;

  let appState = MinaCikal.repo.loadState();
  const listViewEl = document.getElementById('orders-list-view');
  const detailViewEl = document.getElementById('orders-detail-view');
  const ordersContainerEl = document.getElementById('orders-container');
  const ordersEmptyEl = document.getElementById('orders-empty');
  const tabsContainerEl = document.getElementById('order-tabs');
  const detailContentEl = document.getElementById('order-detail-content');
  const pageTitleEl = document.getElementById('orders-page-title');
  const pageSubtitleEl = document.getElementById('orders-page-subtitle');

  const selectedOrderId = new URLSearchParams(location.search).get('id');

  function getIcon(name) {
    if (MinaCikal.icons && MinaCikal.icons.svg) {
      return MinaCikal.icons.svg(name);
    }
    return '';
  }

  function getCustomerOrders() {
    return (appState.orders || []).filter(order => order.customerId === currentUser.customerId);
  }

  function getStatusLabel(order) {
    if (order.orderStatus === 'completed') return 'Selesai';
    if (order.orderStatus === 'cancelled') return 'Dibatalkan';
    return ordersApi.ORDER_LABEL[order.orderStatus] || 'Dikonfirmasi';
  }

  function getPaymentSummaryLabel(paymentStatus) {
    if (paymentStatus === 'paid') return 'Berhasil';
    if (paymentStatus === 'awaiting_verification') return 'Menunggu Verifikasi';
    if (paymentStatus === 'rejected') return 'Bukti Ditolak';
    if (paymentStatus === 'expired') return 'Kedaluwarsa';
    return 'Menunggu';
  }

  function formatTimelineTime(isoString) {
    const datePart = new Date(isoString).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short'
    });
    const timePart = new Date(isoString).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit'
    });
    return `${datePart} · ${timePart}`;
  }

  function renderOrderListCard(order) {
    const variationCount = order.items ? order.items.length : 1;
    const totalFish = order.items
      ? order.items.reduce((sum, item) => sum + (item.quantity || 0), 0)
      : 0;
    const createdDateStr = format.dateLong(order.createdAt);
    const statusBadgeClass = ordersApi.getStatusBadgeClass(order.orderStatus);
    const statusLabel = getStatusLabel(order);
    const payBadgeClass = ordersApi.getPaymentBadgeClass(order.paymentStatus);
    const payLabel = getPaymentSummaryLabel(order.paymentStatus);

    return `
      <article class="order-card-row card">
        <div class="order-card-icon-col">
          <div class="order-icon-box">${getIcon('fish')}</div>
        </div>
        <div class="order-card-info-col">
          <div class="order-card-title-row">
            <h2 class="order-card-id">${escapeHtml(order.id)}</h2>
            <span class="badge ${statusBadgeClass}">${statusLabel}</span>
          </div>
          <p class="order-card-meta">${createdDateStr} · ${variationCount} variasi · ${format.num(totalFish)} ekor</p>
        </div>
        <div class="order-card-pay-col">
          <span class="ctrl-label">Pembayaran</span>
          <span class="badge ${payBadgeClass}">${payLabel}</span>
        </div>
        <div class="order-card-total-col">
          <span class="ctrl-label">Total</span>
          <strong class="order-card-total">${format.rupiah(order.total)}</strong>
        </div>
        <div class="order-card-action-col">
          <a class="btn btn--outline btn--sm" href="pesanan.html?id=${encodeURIComponent(order.id)}">
            <span>Lihat Detail</span>
            <span class="btn-arrow">${getIcon('arrow')}</span>
          </a>
        </div>
      </article>`;
  }

  function updateTabCounts(allOrders, activeTab) {
    if (!tabsContainerEl) return;

    const counts = {
      all: allOrders.length,
      unpaid: allOrders.filter(
        o =>
          ['pending', 'awaiting_verification', 'rejected'].includes(o.paymentStatus) &&
          o.orderStatus !== 'cancelled'
      ).length,
      processing: allOrders.filter(
        o => o.paymentStatus === 'paid' && !['completed', 'cancelled'].includes(o.orderStatus)
      ).length,
      done: allOrders.filter(o => o.orderStatus === 'completed').length,
      cancelled: allOrders.filter(
        o => o.orderStatus === 'cancelled' || o.paymentStatus === 'expired'
      ).length
    };

    const labels = {
      all: 'Semua',
      unpaid: 'Belum Dibayar',
      processing: 'Diproses',
      done: 'Selesai',
      cancelled: 'Dibatalkan'
    };

    tabsContainerEl.querySelectorAll('[data-tab]').forEach(btn => {
      const tabKey = btn.dataset.tab;
      btn.classList.toggle('active', tabKey === activeTab);
      if (labels[tabKey]) {
        btn.textContent = `${labels[tabKey]} (${counts[tabKey]})`;
      }
    });
  }

  function filterOrdersByTab(allOrders, activeTab) {
    if (activeTab === 'unpaid') {
      return allOrders.filter(
        o =>
          ['pending', 'awaiting_verification', 'rejected'].includes(o.paymentStatus) &&
          o.orderStatus !== 'cancelled'
      );
    }
    if (activeTab === 'processing') {
      return allOrders.filter(
        o => o.paymentStatus === 'paid' && !['completed', 'cancelled'].includes(o.orderStatus)
      );
    }
    if (activeTab === 'done') {
      return allOrders.filter(o => o.orderStatus === 'completed');
    }
    if (activeTab === 'cancelled') {
      return allOrders.filter(o => o.orderStatus === 'cancelled' || o.paymentStatus === 'expired');
    }
    return allOrders;
  }

  function renderList(activeTab = 'all') {
    appState = MinaCikal.repo.loadState(true);
    if (listViewEl) listViewEl.hidden = false;
    if (detailViewEl) detailViewEl.hidden = true;
    if (pageTitleEl) pageTitleEl.textContent = 'Pesanan Saya';
    if (pageSubtitleEl) {
      pageSubtitleEl.textContent =
        'Pantau status pembayaran, jadwal terima bibit, dan progres pemenuhan kolam lele Anda.';
    }

    const allOrders = getCustomerOrders();
    updateTabCounts(allOrders, activeTab);
    const filteredOrders = filterOrdersByTab(allOrders, activeTab);

    if (!ordersContainerEl) return;

    if (!filteredOrders.length) {
      ordersContainerEl.innerHTML = '';
      if (ordersEmptyEl) ordersEmptyEl.hidden = false;
      return;
    }

    if (ordersEmptyEl) ordersEmptyEl.hidden = true;
    ordersContainerEl.innerHTML = filteredOrders.map(renderOrderListCard).join('');
  }

  function buildRescheduleBannerHtml(order) {
    if (!ordersApi.proposalPending(order)) return '';

    const proposal = order.rescheduleProposal;
    const timeSuffix = proposal.time && proposal.time.includes('WIB') ? '' : ' WIB';
    const noteHtml = proposal.note
      ? `<p class="muted small text-italic">Catatan pengelola: "${escapeHtml(proposal.note)}"</p>`
      : '';

    return `
      <div class="card notice notice--warn notice--accent-warn stack">
        <div>
          <strong class="notice-title">Pengelola Mengusulkan Perubahan Jadwal</strong>
          <p class="notice-desc">
            Karena kapasitas panen/sortir kolam, pengelola mengusulkan waktu pengantaran/pengambilan baru:
            <strong class="text-primary-strong">${escapeHtml(proposal.date)} pukul ${escapeHtml(proposal.time)}${timeSuffix}</strong>.
          </p>
          ${noteHtml}
        </div>
        <div class="row-actions">
          <button type="button" class="btn btn--primary btn--sm" id="btn-accept-reschedule">
            ${getIcon('check')} Setujui Jadwal Baru
          </button>
          <button type="button" class="btn btn--outline btn--sm" id="btn-reject-reschedule">
            Tolak Usulan Ini
          </button>
        </div>
      </div>`;
  }

  function buildTimelineSectionHtml(order) {
    const isDone = order.orderStatus === 'completed';
    const isCancelled = order.orderStatus === 'cancelled';
    const stages = ordersApi.buildTimelineStages(order, formatTimelineTime);

    let overallBadgeClass = 'badge--pill-brand';
    let overallBadgeText = 'Dalam Proses';
    if (isDone) {
      overallBadgeClass = 'badge--ok';
      overallBadgeText = 'Pesanan Selesai';
    } else if (isCancelled) {
      overallBadgeClass = 'badge--out';
      overallBadgeText = 'Pesanan Dibatalkan';
    }

    const stepsHtml = stages
      .map((stage, idx) => {
        const stateClasses = [
          stage.isPast ? 'is-done' : '',
          stage.isCurrent ? 'is-current' : '',
          stage.isPending ? 'is-pending' : ''
        ]
          .filter(Boolean)
          .join(' ');

        let bulletHtml = '<span class="bullet-dot"></span>';
        if (stage.isPast) bulletHtml = getIcon('check');
        else if (stage.isCurrent) bulletHtml = getIcon(stage.icon);

        const connectorHtml =
          idx < stages.length - 1 ? '<div class="timeline-line"></div>' : '';
        const stageBadgeHtml = stage.isCurrent
          ? '<span class="badge badge--pill-brand timeline-badge">Tahap Saat Ini</span>'
          : stage.isPast
            ? '<span class="badge badge--ok timeline-badge">Selesai</span>'
            : '';

        return `
          <div class="timeline-step-row ${stateClasses}">
            <div class="timeline-node-col">
              <div class="timeline-bullet">${bulletHtml}</div>
              ${connectorHtml}
            </div>
            <div>
              <div class="flex-row">
                <strong class="timeline-stage-title">${escapeHtml(stage.label)}</strong>
                ${stageBadgeHtml}
              </div>
              <span class="muted small timeline-stage-sub">${escapeHtml(stage.sub)}</span>
            </div>
            <div class="text-right">
              <span class="muted small timeline-time">${stage.time}</span>
            </div>
          </div>`;
      })
      .join('');

    return `
      <div class="order-timeline-section">
        <div class="order-timeline-head">
          <div>
            <h3 class="order-section-heading">Tahapan Pemenuhan Bibit</h3>
            <p class="muted small order-section-sub">
              Pantau perjalanan dan penanganan pesanan bibit Anda secara langsung.
            </p>
          </div>
          <span class="badge ${overallBadgeClass}">${overallBadgeText}</span>
        </div>
        <div class="vertical-timeline">${stepsHtml}</div>
      </div>`;
  }

  function buildReviewSectionHtml(order) {
    if (order.orderStatus !== 'completed') return '';

    const existingReview = MinaCikal.reviews ? MinaCikal.reviews.forOrder(appState, order.id) : null;
    if (existingReview) {
      const replyHtml = existingReview.adminReply
        ? `<div class="review-reply-box">
             <strong class="review-reply-title">Respon Toko:</strong>
             <p class="review-reply-body">${escapeHtml(existingReview.adminReply)}</p>
           </div>`
        : '';

      return `
        <section class="card card--padded stack">
          <strong class="order-section-heading">Ulasan Anda</strong>
          <div>
            <div class="rating-text-color">${MinaCikal.reviews.stars(existingReview.rating)}</div>
            <p class="review-quote">"${escapeHtml(existingReview.comment || 'Puas dengan bibit lele Mina Cikal.')}"</p>
            ${replyHtml}
          </div>
        </section>`;
    }

    return `
      <section class="card card--padded stack text-center">
        <strong class="order-section-heading">Pesanan Selesai</strong>
        <p class="muted small">
          Bagikan ulasan dan rating kepuasan Anda terhadap kualitas bibit Mina Cikal.
        </p>
        <div>
          <button type="button" class="btn btn--primary" id="btn-open-review">
            &#9733; Beri Penilaian &amp; Ulasan
          </button>
        </div>
      </section>`;
  }

  function buildOrderItemsHtml(order) {
    return (order.items || [])
      .map(
        item => `
        <div class="order-item-line">
          <div>
            <strong>${escapeHtml(format.jenis(item.type))} · Bak ${item.bakNumber}</strong>
            <span class="muted small pay-label-block">
              ${format.num(item.quantity)} ekor (${format.rupiah(item.pricePerFish)}/ekor)
            </span>
          </div>
          <strong class="text-primary-strong">${format.rupiah(item.subtotal)}</strong>
        </div>`
      )
      .join('');
  }

  function buildDetailLayoutHtml(order) {
    const isDelivery = order.deliveryMethod === 'delivery';
    const isCancelled = order.orderStatus === 'cancelled';
    const statusBadgeClass = ordersApi.getStatusBadgeClass(order.orderStatus);
    const statusLabel = getStatusLabel(order);
    const payBadgeClass = ordersApi.getPaymentBadgeClass(order.paymentStatus);
    const payLabel =
      order.paymentStatus === 'paid'
        ? 'Sudah Dibayar'
        : order.paymentStatus === 'awaiting_verification'
          ? 'Menunggu Verifikasi Admin'
          : order.paymentStatus === 'rejected'
            ? 'Bukti Ditolak'
            : 'Belum Dibayar';

    const addressText = isDelivery
      ? format.address(order.deliveryAddress) || 'Alamat tujuan pengantaran'
      : order.pickupLocation ||
        (appState.settings && appState.settings.address) ||
        'Desa Nanggela, Kec. Cidahu, Kabupaten Kuningan';

    const requestedDateStr = order.requestedDate
      ? new Date(order.requestedDate + 'T00:00:00').toLocaleDateString('id-ID', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric'
        })
      : 'Jadwal belum ditentukan';

    let requestedTimeStr = 'Jam operasional';
    if (order.requestedTime) {
      requestedTimeStr = order.requestedTime.includes('WIB')
        ? order.requestedTime
        : `${order.requestedTime} WIB`;
    }

    const payButtonHtml =
      ['pending', 'rejected', 'awaiting_verification'].includes(order.paymentStatus) && !isCancelled
        ? `<div class="order-pay-action">
             <a class="btn btn--primary btn--full" href="pembayaran.html?id=${encodeURIComponent(order.id)}">
               ${order.paymentStatus === 'rejected' ? 'Unggah Ulang Bukti Transfer' : order.paymentStatus === 'awaiting_verification' ? 'Lihat / Perbarui Bukti Transfer' : 'Bayar Sekarang'}
             </a>
           </div>`
        : '';

    return `
      ${buildRescheduleBannerHtml(order)}

      <div class="cart-split-layout">
        <div class="stack">
          <section class="card card--padded stack">
            <div class="flex-between-start">
              <div>
                <span class="muted small">Nomor Pesanan</span>
                <h2 class="pay-order-id">${escapeHtml(order.id)}</h2>
              </div>
              <div class="flex-row">
                <span class="badge ${statusBadgeClass}">${statusLabel}</span>
                <span class="badge ${payBadgeClass}">${payLabel}</span>
              </div>
            </div>
            ${buildTimelineSectionHtml(order)}
          </section>

          <section class="card card--padded stack">
            <h3 class="order-section-heading">Bibit yang Dipesan</h3>
            <div class="stack">${buildOrderItemsHtml(order)}</div>
          </section>

          ${buildReviewSectionHtml(order)}
        </div>

        <aside class="stack">
          <section class="card card--padded stack">
            <h3 class="order-section-heading">Jadwal &amp; Pengambilan</h3>
            <div class="order-info-list">
              <p>Metode: <strong>${isDelivery ? 'Diantar Kurir' : 'Ambil di Kolam'}</strong></p>
              <p>Waktu: <strong>${escapeHtml(requestedDateStr)}, ${escapeHtml(requestedTimeStr)}</strong></p>
              <p>Lokasi: <strong>${escapeHtml(addressText)}</strong></p>
            </div>
          </section>

          <section class="card card--padded stack">
            <h3 class="order-section-heading">Ringkasan Biaya</h3>
            <div class="order-fee-rows">
              <div class="flex-between">
                <span class="muted">Subtotal Bibit</span>
                <span>${format.rupiah(order.subtotal || 0)}</span>
              </div>
              <div class="flex-between">
                <span class="muted">Biaya Ongkir</span>
                <span>${format.rupiah(order.shippingFee || 0)}</span>
              </div>
              <div class="flex-between order-total-divider">
                <span>Total Tagihan</span>
                <span class="text-primary-strong">${format.rupiah(order.total)}</span>
              </div>
            </div>
            ${payButtonHtml}
          </section>
        </aside>
      </div>`;
  }

  function bindDetailEvents(order) {
    const acceptBtn = document.getElementById('btn-accept-reschedule');
    if (acceptBtn) {
      acceptBtn.addEventListener('click', () => {
        const result = ordersApi.respondReschedule(appState, order.id, true);
        if (result.ok) {
          MinaCikal.repo.saveState(appState);
          renderDetail(order);
        } else {
          alert(result.error || 'Gagal menyetujui jadwal.');
        }
      });
    }

    const rejectBtn = document.getElementById('btn-reject-reschedule');
    if (rejectBtn) {
      rejectBtn.addEventListener('click', () => {
        const result = ordersApi.respondReschedule(appState, order.id, false);
        if (result.ok) {
          MinaCikal.repo.saveState(appState);
          renderDetail(order);
        } else {
          alert(result.error || 'Gagal menolak usulan jadwal.');
        }
      });
    }

    const openReviewBtn = document.getElementById('btn-open-review');
    const reviewDialog = document.getElementById('d-review');
    const reviewRatingSelect = document.getElementById('review-rating');
    const reviewCommentInput = document.getElementById('review-comment');
    const reviewSubmitBtn = document.getElementById('btn-review-submit');
    const reviewCancelBtn = document.getElementById('btn-review-cancel');
    const reviewErrEl = document.getElementById('review-err');

    if (openReviewBtn && reviewDialog) {
      openReviewBtn.addEventListener('click', () => {
        if (reviewCommentInput) reviewCommentInput.value = '';
        if (reviewErrEl) reviewErrEl.hidden = true;
        reviewDialog.showModal();
      });
    }

    if (reviewCancelBtn && reviewDialog) {
      reviewCancelBtn.addEventListener('click', () => reviewDialog.close());
    }

    if (reviewSubmitBtn && reviewDialog) {
      reviewSubmitBtn.addEventListener('click', () => {
        const rating = Number(reviewRatingSelect ? reviewRatingSelect.value : 5);
        const comment = reviewCommentInput ? reviewCommentInput.value.trim() : '';
        const result = MinaCikal.reviews.create(
          appState,
          order.id,
          currentUser.customerId,
          rating,
          comment
        );

        if (result.ok) {
          MinaCikal.repo.saveState(appState);
          reviewDialog.close();
          renderDetail(order);
        } else if (reviewErrEl) {
          reviewErrEl.textContent = result.reason || result.error || 'Gagal menyimpan ulasan.';
          reviewErrEl.hidden = false;
        }
      });
    }
  }

  function renderDetail(order) {
    if (listViewEl) listViewEl.hidden = true;
    if (detailViewEl) detailViewEl.hidden = false;
    if (pageTitleEl) pageTitleEl.textContent = `Detail Pesanan ${order.id}`;
    if (pageSubtitleEl) {
      pageSubtitleEl.textContent =
        'Pantau tahapan operasional sortir, pengantaran, hingga penyelesaian pesanan.';
    }

    if (detailContentEl) {
      detailContentEl.innerHTML = buildDetailLayoutHtml(order);
    }
    bindDetailEvents(order);
  }

  if (tabsContainerEl) {
    tabsContainerEl.addEventListener('click', event => {
      const btn = event.target.closest('[data-tab]');
      if (!btn) return;
      renderList(btn.dataset.tab);
    });
  }

  const matchedOrder = selectedOrderId && getCustomerOrders().find(o => o.id === selectedOrderId);
  if (matchedOrder) {
    renderDetail(matchedOrder);
  } else {
    renderList('all');
  }
})(window);
