(function (globalWindow) {
  'use strict';

  const MinaCikal = globalWindow.MinaCikal;
  if (!MinaCikal.adminLayout.render('pesanan.html')) return;

  const format = MinaCikal.format;
  const escapeHtml = format.esc;
  const ordersApi = MinaCikal.orders;

  let appState = MinaCikal.repo.loadState(true);
  const searchParams = new URLSearchParams(location.search);
  const selectedOrderId = searchParams.get('id');
  let searchQuery = (searchParams.get('q') || '').trim().toLowerCase();

  const listViewEl = document.getElementById('order-list-view');
  const detailViewEl = document.getElementById('order-detail-view');
  const pageHeadingEl = document.getElementById('page-heading');
  const pageSubheadingEl = document.getElementById('page-subheading');

  const groupChipsContainer = document.getElementById('order-group-chips');
  const searchInputEl = document.getElementById('order-search-input');
  const clearSearchBtn = document.getElementById('btn-clear-search');
  const emptyResetBtn = document.getElementById('btn-empty-reset');
  const tableCardEl = document.getElementById('order-table-card');
  const tableBodyEl = document.getElementById('order-tbody');
  const emptyStateEl = document.getElementById('order-empty');

  const detailActionsContainer = document.getElementById('detail-actions-container');
  const detailMsgEl = document.getElementById('detail-msg');

  const cancelDialog = document.getElementById('d-cancel');
  const reasonInput = document.getElementById('reason');
  const reasonErrEl = document.getElementById('reason-err');
  const cancelYesBtn = document.getElementById('cancel-yes');
  const cancelNoBtn = document.getElementById('cancel-no');

  const proposeDialog = document.getElementById('d-prop');
  const propDateInput = document.getElementById('pd');
  const propTimeInput = document.getElementById('pt');
  const propNoteInput = document.getElementById('pn');
  const propErrEl = document.getElementById('prop-err');
  const propYesBtn = document.getElementById('prop-yes');
  const propNoBtn = document.getElementById('prop-no');

  function getIcon(name) {
    if (MinaCikal.icons && MinaCikal.icons.svg) {
      return MinaCikal.icons.svg(name);
    }
    return '';
  }

  function findCustomer(order) {
    return (appState.customers || []).find(c => c.id === order.customerId) || {};
  }

  function needsAction(order) {
    const waitingPaymentVerify = order.paymentStatus === 'awaiting_verification';
    const readyToConfirm =
      order.orderStatus === 'awaiting_confirmation' &&
      order.paymentStatus === 'paid' &&
      !ordersApi.proposalPending(order);
    return waitingPaymentVerify || readyToConfirm || order.needsFollowUp;
  }

  const ORDER_GROUPS = {
    semua: ['Semua', () => true],
    tindakan: ['Perlu tindakan', needsAction],
    berjalan: [
      'Sedang Diproses',
      order =>
        ['confirmed', 'preparing', 'on_the_way', 'arrived', 'ready_for_pickup'].includes(
          order.orderStatus
        )
    ],
    belum: [
      'Belum dibayar',
      order =>
        order.orderStatus === 'awaiting_confirmation' &&
        ['pending', 'awaiting_verification', 'rejected'].includes(order.paymentStatus)
    ],
    selesai: ['Selesai', order => order.orderStatus === 'completed'],
    batal: ['Dibatalkan', order => order.orderStatus === 'cancelled']
  };

  let activeGroup = searchParams.get('g') || (appState.orders.some(needsAction) ? 'tindakan' : 'semua');
  if (!ORDER_GROUPS[activeGroup]) activeGroup = 'semua';
  let activeOrder = null;

  function renderGroupChips() {
    if (!groupChipsContainer) return;
    groupChipsContainer.querySelectorAll('[data-g]').forEach(btn => {
      const groupKey = btn.dataset.g;
      if (!ORDER_GROUPS[groupKey]) return;

      const count = appState.orders.filter(ORDER_GROUPS[groupKey][1]).length;
      const isActive = groupKey === activeGroup;
      btn.textContent = `${ORDER_GROUPS[groupKey][0]} (${count})`;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });
  }

  function renderOrderRowHtml(order) {
    const customer = findCustomer(order);
    const statusBadgeClass = ordersApi.getStatusBadgeClass(order.orderStatus);
    const payBadgeClass = ordersApi.getPaymentBadgeClass(order.paymentStatus);
    const totalFish = (order.items || []).reduce((sum, item) => sum + (item.quantity || 0), 0);
    const methodText = order.deliveryMethod === 'delivery' ? 'Diantar Kurir' : 'Ambil di Kolam';

    return `
      <tr>
        <td>
          <div class="table-id-cell">
            <a class="table-order-link" href="pesanan.html?id=${encodeURIComponent(order.id)}">${escapeHtml(order.id)}</a>
            <span class="muted small">${format.dateTime(order.createdAt)}</span>
          </div>
        </td>
        <td>
          <strong class="pay-label-block">${escapeHtml(customer.name || 'Pelanggan')}</strong>
          <span class="muted small">${escapeHtml(customer.phone || '-')}</span>
        </td>
        <td>
          <strong>${methodText}</strong>
          <span class="muted small pay-label-block">${escapeHtml(order.requestedDate || '-')} · ${escapeHtml(order.requestedTime || '-')}</span>
        </td>
        <td>
          <strong class="table-price">${format.rupiah(order.total)}</strong>
          <span class="muted small pay-label-block">${format.num(totalFish)} ekor</span>
        </td>
        <td>
          <div class="table-status-stack">
            <span class="badge ${statusBadgeClass}">${ordersApi.ORDER_LABEL[order.orderStatus] || order.orderStatus}</span>
            <span class="badge ${payBadgeClass}">${ordersApi.PAY_LABEL[order.paymentStatus] || order.paymentStatus}</span>
          </div>
        </td>
        <td class="text-right">
          <a class="btn btn--outline btn--sm" href="pesanan.html?id=${encodeURIComponent(order.id)}">
            Kelola
          </a>
        </td>
      </tr>`;
  }

  function renderList() {
    appState = MinaCikal.repo.loadState(true);
    if (pageHeadingEl) pageHeadingEl.textContent = 'Manajemen Pesanan';
    if (pageSubheadingEl) {
      pageSubheadingEl.textContent =
        'Pantau pembayaran, konfirmasi pesanan, atur jadwal kirim, dan perbarui status operasional bibit lele.';
    }

    if (listViewEl) listViewEl.hidden = false;
    if (detailViewEl) detailViewEl.hidden = true;

    renderGroupChips();

    let filteredOrders = [...(appState.orders || [])].filter(ORDER_GROUPS[activeGroup][1]);
    if (searchQuery) {
      filteredOrders = filteredOrders.filter(order => {
        const customer = findCustomer(order);
        const matchId = (order.id || '').toLowerCase().includes(searchQuery);
        const matchName = (customer.name || '').toLowerCase().includes(searchQuery);
        const matchPhone = (customer.phone || '').includes(searchQuery);
        return matchId || matchName || matchPhone;
      });
      if (clearSearchBtn) clearSearchBtn.hidden = false;
    } else if (clearSearchBtn) {
      clearSearchBtn.hidden = true;
    }

    filteredOrders.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    if (!tableBodyEl) return;
    if (!filteredOrders.length) {
      tableBodyEl.innerHTML = '';
      if (tableCardEl) tableCardEl.hidden = true;
      if (emptyStateEl) emptyStateEl.hidden = false;
      return;
    }

    if (tableCardEl) tableCardEl.hidden = false;
    if (emptyStateEl) emptyStateEl.hidden = true;
    tableBodyEl.innerHTML = filteredOrders.map(renderOrderRowHtml).join('');
  }

  function renderDetailCustomerInfo(order, customer) {
    const custNameEl = document.getElementById('detail-cust-name');
    const custEmailEl = document.getElementById('detail-cust-email');
    const custPhoneEl = document.getElementById('detail-cust-phone');
    const waBtnEl = document.getElementById('detail-wa-btn');

    if (custNameEl) custNameEl.textContent = customer.name || 'Pelanggan';
    if (custEmailEl) custEmailEl.textContent = customer.email || '-';
    if (custPhoneEl) custPhoneEl.textContent = customer.phone || '-';

    if (waBtnEl) {
      if (customer.phone) {
        const greeting = `Halo ${customer.name || 'Bpk/Ibu'}, kami dari Mina Cikal ingin mengonfirmasi terkait pesanan bibit lele Anda (${order.id}).`;
        waBtnEl.hidden = false;
        waBtnEl.href = format.whatsappUrl(customer.phone, greeting);
      } else {
        waBtnEl.hidden = true;
      }
    }
  }

  function renderDetailDeliveryInfo(order) {
    const methodEl = document.getElementById('detail-delivery-method');
    const scheduleEl = document.getElementById('detail-delivery-schedule');
    const rescheduleBoxEl = document.getElementById('detail-reschedule-box');
    const addressSectionEl = document.getElementById('detail-address-section');
    const addressTextEl = document.getElementById('detail-address-text');
    const addressLandmarkEl = document.getElementById('detail-address-landmark');
    const addressRegencyEl = document.getElementById('detail-address-regency');

    if (methodEl) {
      methodEl.textContent =
        order.deliveryMethod === 'delivery' ? 'Pengantaran ke Alamat' : 'Ambil di Kolam';
    }
    if (scheduleEl) {
      scheduleEl.textContent = `${order.requestedDate || '-'} pukul ${order.requestedTime || '-'}`;
    }

    if (rescheduleBoxEl) {
      const proposal = order.rescheduleProposal;
      if (proposal) {
        let proposalStatusText = 'ditolak pembeli';
        if (proposal.status === 'pending') proposalStatusText = 'menunggu jawaban pembeli';
        else if (proposal.status === 'accepted') proposalStatusText = 'disetujui pembeli';

        const noteHtml = proposal.note ? `<br>Catatan: ${escapeHtml(proposal.note)}` : '';
        rescheduleBoxEl.innerHTML = `
          <div class="notice notice--warn error-msg-pill">
            Usulan jadwal baru: <strong>${escapeHtml(proposal.date)} ${escapeHtml(proposal.time)}</strong>
            (${proposalStatusText})${noteHtml}
          </div>`;
      } else {
        rescheduleBoxEl.innerHTML = '';
      }
    }

    if (addressSectionEl) {
      if (order.deliveryMethod === 'delivery') {
        addressSectionEl.hidden = false;
        if (addressTextEl) addressTextEl.textContent = format.address(order.deliveryAddress);
        if (addressLandmarkEl) {
          addressLandmarkEl.textContent =
            order.deliveryAddress && order.deliveryAddress.landmark
              ? `Patokan: ${order.deliveryAddress.landmark}`
              : '';
        }
        if (addressRegencyEl) {
          const regencyName =
            order.regency ||
            (order.deliveryAddress && order.deliveryAddress.regency) ||
            'Kabupaten Kuningan';
          addressRegencyEl.textContent = `Wilayah: ${regencyName} · Ongkir: ${format.rupiah(order.shippingFee || 0)}`;
        }
      } else {
        addressSectionEl.hidden = true;
      }
    }

    const proofSectionEl = document.getElementById('detail-payment-proof-section');
    const bankSelectedEl = document.getElementById('detail-bank-selected');
    const proofImgWrapEl = document.getElementById('detail-proof-img-wrap');
    const proofImgEl = document.getElementById('detail-proof-img');
    const proofLinkEl = document.getElementById('detail-proof-link');
    const proofStatusNoteEl = document.getElementById('detail-proof-status-note');

    if (proofSectionEl) {
      const hasBank = order.selectedBank && order.selectedBank.bankName;
      const hasProof = order.paymentProof && (order.paymentProof.imageDataUrl || order.paymentProof.url);
      if (hasBank || hasProof || order.paymentRejectionReason) {
        proofSectionEl.hidden = false;
        if (bankSelectedEl) {
          bankSelectedEl.textContent = hasBank
            ? `Bank tujuan: ${order.selectedBank.bankName} (${order.selectedBank.bankAccountNumber}) a.n. ${order.selectedBank.bankAccountHolder || 'Suhadi'}`
            : 'Bank tujuan belum dipilih.';
        }
        if (hasProof && proofImgWrapEl && proofImgEl) {
          const src = order.paymentProof.imageDataUrl || order.paymentProof.url;
          proofImgEl.src = src;
          if (proofLinkEl) proofLinkEl.href = src;
          proofImgWrapEl.hidden = false;
        } else if (proofImgWrapEl) {
          proofImgWrapEl.hidden = true;
        }
        if (proofStatusNoteEl) {
          proofStatusNoteEl.textContent = order.paymentRejectionReason
            ? `Ditolak: ${order.paymentRejectionReason}`
            : order.paymentStatus === 'paid'
              ? 'Pembayaran telah diverifikasi.'
              : 'Menunggu verifikasi admin.';
        }
      } else {
        proofSectionEl.hidden = true;
      }
    }
  }

  function renderDetailTimeline(order) {
    const timelineListEl = document.getElementById('detail-timeline-list');
    if (!timelineListEl) return;

    timelineListEl.className = 'vertical-timeline';
    const stages = ordersApi.buildTimelineStages(order, format.dateTime);

    timelineListEl.innerHTML = stages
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
  }

  function renderDetailItemsAndTotals(order) {
    const itemsListEl = document.getElementById('detail-items-list');
    const subtotalEl = document.getElementById('detail-subtotal');
    const shippingEl = document.getElementById('detail-shipping');
    const totalEl = document.getElementById('detail-total');

    if (itemsListEl) {
      itemsListEl.innerHTML = (order.items || [])
        .map(
          item => `
          <div class="sum">
            <div>
              <strong>${escapeHtml(format.jenis(item.type))} · Bak ${item.bakNumber}</strong>
              <span class="muted small pay-label-block">${format.num(item.quantity)} ekor</span>
            </div>
            <strong>${format.rupiah(item.subtotal)}</strong>
          </div>`
        )
        .join('');
    }

    if (subtotalEl) subtotalEl.textContent = format.rupiah(order.subtotal || 0);
    if (shippingEl) shippingEl.textContent = format.rupiah(order.shippingFee || 0);
    if (totalEl) totalEl.textContent = format.rupiah(order.total || 0);
  }

  function renderDetailActions(order) {
    if (!detailActionsContainer) return;

    const currentStatus = order.orderStatus;
    const nextStatus = ordersApi.nextStatus(order);
    const isPaid = order.paymentStatus === 'paid';
    const hasPendingProposal = ordersApi.proposalPending(order);
    const actionBlocks = [];

    if (currentStatus === 'awaiting_confirmation') {
      if (order.paymentStatus === 'awaiting_verification') {
        actionBlocks.push(
          '<p class="notice notice--warn">Pembeli telah mengunggah bukti transfer. Periksa bukti lalu verifikasi atau tolak.</p>'
        );
        actionBlocks.push(
          '<button type="button" class="btn btn--primary btn--full" id="btn-verify-pay">Verifikasi Pembayaran (Terima)</button>'
        );
        actionBlocks.push(
          '<button type="button" class="btn btn--danger btn--full" id="btn-reject-pay">Tolak Bukti Transfer</button>'
        );
      } else if (!isPaid) {
        actionBlocks.push(
          '<p class="notice notice--warn">Pesanan belum dibayar. Pesanan baru dapat dikonfirmasi setelah pembeli mengunggah bukti transfer dan diverifikasi.</p>'
        );
      } else if (hasPendingProposal) {
        actionBlocks.push(
          '<p class="notice notice--warn">Menunggu jawaban pembeli terkait tawaran perubahan jadwal.</p>'
        );
      } else {
        if (order.needsFollowUp) {
          actionBlocks.push(`
            <div class="field">
              <label for="fu">Catatan Hasil Pembicaraan WhatsApp</label>
              <textarea id="fu" rows="2" placeholder="Tuliskan catatan hasil koordinasi...">${escapeHtml(order.followUpNote || '')}</textarea>
              <span class="error" id="fu-err" role="alert"></span>
            </div>
            <div>
              <button type="button" class="btn btn--secondary btn--sm" id="fu-save">Simpan Catatan</button>
            </div>
            <div class="form-grid">
              <div class="field"><label for="cd">Jadwal Disepakati</label><input id="cd" type="date" value="${escapeHtml(order.requestedDate || '')}"></div>
              <div class="field"><label for="ct">Jam</label><input id="ct" type="time" value="${escapeHtml(order.requestedTime || '')}"></div>
            </div>`);
        }
        actionBlocks.push(
          '<button type="button" class="btn btn--primary btn--full" id="confirm">Konfirmasi Pesanan</button>'
        );
      }

      if (isPaid && !hasPendingProposal && !order.needsFollowUp) {
        actionBlocks.push(
          '<button type="button" class="btn btn--secondary btn--full" id="propose">Tawarkan Jadwal Baru</button>'
        );
      }
    } else if (nextStatus && isPaid && currentStatus !== 'cancelled') {
      actionBlocks.push(
        `<button type="button" class="btn btn--primary btn--full" id="advance">Perbarui Status: ${ordersApi.ORDER_LABEL[nextStatus]}</button>`
      );
    }

    if (['awaiting_confirmation', 'confirmed', 'preparing'].includes(currentStatus)) {
      actionBlocks.push(
        '<button type="button" class="btn btn--danger btn--full" id="cancel">Batalkan Pesanan</button>'
      );
    }

    detailActionsContainer.innerHTML =
      actionBlocks.join('') ||
      '<p class="muted small">Tidak ada aksi lebih lanjut untuk status pesanan ini.</p>';
  }

  function renderDetail(order) {
    activeOrder = order;
    appState = MinaCikal.repo.loadState(true);
    const currentOrder = appState.orders.find(item => item.id === order.id) || order;
    const customer = findCustomer(currentOrder);

    if (listViewEl) listViewEl.hidden = true;
    if (detailViewEl) detailViewEl.hidden = false;
    if (detailMsgEl) detailMsgEl.hidden = true;

    if (pageHeadingEl) pageHeadingEl.textContent = `Pesanan ${currentOrder.id}`;
    if (pageSubheadingEl) {
      pageSubheadingEl.textContent = `Kelola status operasional dan rincian transaksi pesanan ${currentOrder.id}.`;
    }

    const detailIdEl = document.getElementById('detail-id');
    const detailCreatedAtEl = document.getElementById('detail-created-at');
    const detailBadgesEl = document.getElementById('detail-badges');
    const detailTagsEl = document.getElementById('detail-tags');
    const detailCancelAlertEl = document.getElementById('detail-cancel-alert');

    if (detailIdEl) detailIdEl.textContent = currentOrder.id;
    if (detailCreatedAtEl) {
      detailCreatedAtEl.textContent = `Dibuat pada ${format.dateTime(currentOrder.createdAt)}`;
    }

    if (detailBadgesEl) {
      const statusBadgeClass = ordersApi.getStatusBadgeClass(currentOrder.orderStatus);
      const payBadgeClass = ordersApi.getPaymentBadgeClass(currentOrder.paymentStatus);
      detailBadgesEl.innerHTML = `
        <span class="badge ${statusBadgeClass}">${ordersApi.ORDER_LABEL[currentOrder.orderStatus] || currentOrder.orderStatus}</span>
        <span class="badge ${payBadgeClass}">${ordersApi.PAY_LABEL[currentOrder.paymentStatus] || currentOrder.paymentStatus}</span>`;
    }

    if (detailTagsEl) {
      const followUpBadge = currentOrder.needsFollowUp
        ? '<span class="badge badge--warn badge--inline">Perlu WhatsApp</span>'
        : '';
      const scheduleBadge = ordersApi.proposalPending(currentOrder)
        ? '<span class="badge badge--warn badge--inline">Menunggu Respon Jadwal</span>'
        : '';
      detailTagsEl.innerHTML = followUpBadge + scheduleBadge;
    }

    if (detailCancelAlertEl) {
      if (currentOrder.orderStatus === 'cancelled') {
        detailCancelAlertEl.innerHTML = `
          <div class="notice notice--warn error-msg-pill">
            <strong>Pesanan Dibatalkan:</strong> ${escapeHtml(currentOrder.cancellationReason || 'Tidak ada alasan yang dicantumkan.')}
          </div>`;
      } else {
        detailCancelAlertEl.innerHTML = '';
      }
    }

    renderDetailCustomerInfo(currentOrder, customer);
    renderDetailDeliveryInfo(currentOrder);
    renderDetailTimeline(currentOrder);
    renderDetailItemsAndTotals(currentOrder);
    renderDetailActions(currentOrder);
  }

  if (groupChipsContainer) {
    groupChipsContainer.addEventListener('click', event => {
      const btn = event.target.closest('[data-g]');
      if (!btn) return;
      activeGroup = btn.dataset.g;
      renderList();
    });
  }

  if (searchInputEl) {
    searchInputEl.addEventListener('input', event => {
      searchQuery = event.target.value.trim().toLowerCase();
      renderList();
    });
  }

  if (clearSearchBtn) {
    clearSearchBtn.addEventListener('click', () => {
      searchQuery = '';
      if (searchInputEl) searchInputEl.value = '';
      renderList();
    });
  }

  if (emptyResetBtn) {
    emptyResetBtn.addEventListener('click', () => {
      searchQuery = '';
      activeGroup = 'semua';
      if (searchInputEl) searchInputEl.value = '';
      renderList();
    });
  }

  if (detailActionsContainer) {
    detailActionsContainer.addEventListener('click', event => {
      if (!activeOrder) return;
      const targetId = event.target.id;

      if (targetId === 'btn-verify-pay') {
        const result = ordersApi.adminVerifyPayment(appState, activeOrder.id);
        if (result.ok) {
          MinaCikal.repo.saveState(appState);
          renderDetail(activeOrder);
        } else if (detailMsgEl) {
          detailMsgEl.textContent = result.reason;
          detailMsgEl.hidden = false;
        }
        return;
      }

      if (targetId === 'btn-reject-pay') {
        const reasonText = prompt('Masukkan alasan penolakan bukti transfer:', 'Bukti transfer tidak jelas atau nominal tidak sesuai.');
        if (reasonText === null) return;
        const result = ordersApi.adminRejectPayment(appState, activeOrder.id, reasonText);
        if (result.ok) {
          MinaCikal.repo.saveState(appState);
          renderDetail(activeOrder);
        } else if (detailMsgEl) {
          detailMsgEl.textContent = result.reason;
          detailMsgEl.hidden = false;
        }
        return;
      }

      if (targetId === 'confirm') {
        const confirmDateEl = document.getElementById('cd');
        const confirmTimeEl = document.getElementById('ct');
        const followUpEl = document.getElementById('fu');
        const result =
          confirmDateEl && confirmTimeEl
            ? ordersApi.adminConfirmWithSchedule(
                appState,
                activeOrder.id,
                confirmDateEl.value,
                confirmTimeEl.value,
                followUpEl ? followUpEl.value : ''
              )
            : ordersApi.adminConfirm(appState, activeOrder.id);

        if (result.ok) {
          MinaCikal.repo.saveState(appState);
          renderDetail(activeOrder);
        } else if (detailMsgEl) {
          detailMsgEl.textContent = result.reason;
          detailMsgEl.hidden = false;
        }
        return;
      }

      if (targetId === 'advance') {
        const result = ordersApi.advance(appState, activeOrder.id);
        if (result.ok) {
          MinaCikal.repo.saveState(appState);
          renderDetail(activeOrder);
        } else if (detailMsgEl) {
          detailMsgEl.textContent = result.reason;
          detailMsgEl.hidden = false;
        }
        return;
      }

      if (targetId === 'propose') {
        if (propDateInput) propDateInput.value = activeOrder.requestedDate || '';
        if (propTimeInput) propTimeInput.value = activeOrder.requestedTime || '08:00';
        if (propNoteInput) propNoteInput.value = '';
        if (propErrEl) propErrEl.textContent = '';
        if (proposeDialog && typeof proposeDialog.showModal === 'function') {
          proposeDialog.showModal();
        }
        return;
      }

      if (targetId === 'cancel') {
        if (reasonInput) reasonInput.value = '';
        if (reasonErrEl) reasonErrEl.textContent = '';
        if (cancelDialog && typeof cancelDialog.showModal === 'function') {
          cancelDialog.showModal();
        }
        return;
      }

      if (targetId === 'fu-save') {
        const followUpEl = document.getElementById('fu');
        const note = followUpEl ? followUpEl.value.trim() : '';
        const result = ordersApi.adminRecordFollowUp(appState, activeOrder.id, note);
        if (result.ok) {
          MinaCikal.repo.saveState(appState);
          renderDetail(activeOrder);
        } else {
          const fuErrEl = document.getElementById('fu-err');
          if (fuErrEl) fuErrEl.textContent = result.reason;
        }
      }
    });
  }

  if (cancelYesBtn && cancelDialog) {
    cancelYesBtn.addEventListener('click', () => {
      if (!activeOrder) return;
      const reasonVal = reasonInput ? reasonInput.value.trim() : '';
      if (!reasonVal) {
        if (reasonErrEl) reasonErrEl.textContent = 'Alasan pembatalan harus diisi.';
        return;
      }
      const result = ordersApi.adminCancel(appState, activeOrder.id, reasonVal);
      if (result.ok) {
        MinaCikal.repo.saveState(appState);
        cancelDialog.close();
        renderDetail(activeOrder);
      } else if (reasonErrEl) {
        reasonErrEl.textContent = result.reason;
      }
    });
  }

  if (cancelNoBtn && cancelDialog) {
    cancelNoBtn.addEventListener('click', () => cancelDialog.close());
  }

  if (propYesBtn && proposeDialog) {
    propYesBtn.addEventListener('click', () => {
      if (!activeOrder) return;
      const dateVal = propDateInput ? propDateInput.value : '';
      const timeVal = propTimeInput ? propTimeInput.value : '';
      const noteVal = propNoteInput ? propNoteInput.value.trim() : '';
      const result = ordersApi.proposeReschedule(
        appState,
        activeOrder.id,
        dateVal,
        timeVal,
        noteVal
      );

      if (result.ok) {
        MinaCikal.repo.saveState(appState);
        proposeDialog.close();
        renderDetail(activeOrder);
      } else if (propErrEl) {
        propErrEl.textContent = result.reason;
      }
    });
  }

  if (propNoBtn && proposeDialog) {
    propNoBtn.addEventListener('click', () => proposeDialog.close());
  }

  const foundOrder =
    selectedOrderId && (appState.orders || []).find(order => order.id === selectedOrderId);
  if (foundOrder) {
    renderDetail(foundOrder);
  } else {
    renderList();
  }
})(window);
