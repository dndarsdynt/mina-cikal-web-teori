(function (globalWindow) {
  'use strict';

  const MinaCikal = (globalWindow.MinaCikal = globalWindow.MinaCikal || {});
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;

  const ORDER_LABEL = {
    awaiting_confirmation: 'Menunggu Konfirmasi',
    confirmed: 'Dikonfirmasi',
    preparing: 'Persiapan',
    on_the_way: 'Berangkat',
    arrived: 'Tiba',
    ready_for_pickup: 'Siap Diambil',
    completed: 'Selesai',
    cancelled: 'Dibatalkan'
  };

  const PAY_LABEL = {
    pending: 'Menunggu Pembayaran',
    awaiting_verification: 'Menunggu Verifikasi',
    rejected: 'Bukti Ditolak',
    paid: 'Berhasil',
    expired: 'Kedaluwarsa'
  };

  const HIST_LABEL = Object.assign({}, ORDER_LABEL, {
    payment_proof_uploaded: 'Bukti transfer diunggah pembeli',
    payment_rejected: 'Bukti transfer ditolak admin',
    paid: 'Pembayaran diverifikasi',
    reschedule_proposed: 'Usulan jadwal baru dari admin',
    reschedule_accepted: 'Jadwal baru disetujui pembeli',
    reschedule_rejected: 'Jadwal baru ditolak pembeli',
    schedule_changed_by_buyer: 'Jadwal diubah oleh pembeli',
    followup_noted: 'Catatan tindak lanjut WhatsApp'
  });

  const STAGE_DETAILS = {
    awaiting_confirmation: {
      icon: 'clock',
      label: 'Menunggu konfirmasi',
      sub: 'Menunggu peninjauan pengelola'
    },
    confirmed: {
      icon: 'check',
      label: 'Dikonfirmasi',
      sub: 'Jadwal telah disetujui'
    },
    preparing: {
      icon: 'fish',
      label: 'Persiapan',
      sub: 'Bibit disortir dan dipuasakan di kolam'
    },
    on_the_way: {
      icon: 'truck',
      label: 'Berangkat',
      sub: 'Bibit dalam perjalanan diantar'
    },
    ready_for_pickup: {
      icon: 'store',
      label: 'Siap Diambil',
      sub: 'Bibit siap diambil di kolam Mina Cikal'
    },
    arrived: {
      icon: 'pin',
      label: 'Tiba',
      sub: 'Bibit telah sampai di lokasi tujuan'
    },
    completed: {
      icon: 'done',
      label: 'Selesai',
      sub: 'Pesanan telah selesai'
    }
  };

  function toIso(ms) {
    return new Date(ms).toISOString();
  }

  function logHistory(order, status, ms) {
    order.statusHistory = order.statusHistory || [];
    order.statusHistory.push({ status, at: toIso(ms) });
  }

  function findOrder(appState, orderId) {
    return (appState.orders || []).find(order => order.id === orderId);
  }

  function fail(message) {
    return { ok: false, error: message, reason: message };
  }

  function isValidSchedule(dateStr, timeStr, nowMs) {
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(dateStr || '');
    const validTime = /^\d{2}:\d{2}$/.test(timeStr || '');
    const today = toIso(nowMs).slice(0, 10);
    return validDate && validTime && dateStr >= today;
  }

  function proposalPending(order) {
    return Boolean(order.rescheduleProposal && order.rescheduleProposal.status === 'pending');
  }

  function timeline(order) {
    if (order.deliveryMethod === 'delivery') {
      return [
        'awaiting_confirmation',
        'confirmed',
        'preparing',
        'on_the_way',
        'arrived',
        'completed'
      ];
    }
    return ['awaiting_confirmation', 'confirmed', 'preparing', 'ready_for_pickup', 'completed'];
  }

  function getStatusBadgeClass(orderStatus) {
    if (orderStatus === 'completed') return 'badge--ok';
    if (orderStatus === 'cancelled') return 'badge--out';
    return 'badge--pill-brand';
  }

  function getPaymentBadgeClass(paymentStatus) {
    if (paymentStatus === 'paid') return 'badge--ok';
    if (paymentStatus === 'expired' || paymentStatus === 'rejected') return 'badge--out';
    return 'badge--warn';
  }

  function buildTimelineStages(order, formatTimeFn) {
    const activeKeys = timeline(order);
    const historyMap = {};
    (order.statusHistory || []).forEach(entry => {
      historyMap[entry.status] = entry.at;
    });

    const isDone = order.orderStatus === 'completed';
    const isCancelled = order.orderStatus === 'cancelled';

    let currentStageIndex = activeKeys.indexOf(order.orderStatus);
    if (isCancelled) {
      currentStageIndex = -1;
    } else if (isDone) {
      currentStageIndex = activeKeys.length;
    }

    return activeKeys.map((key, index) => {
      const isPast = !isCancelled && (isDone || index < currentStageIndex);
      const isCurrent = !isCancelled && !isDone && index === currentStageIndex;
      const isPending = isCancelled || (!isDone && index > currentStageIndex);
      const info = STAGE_DETAILS[key] || {};
      const timeIso = historyMap[key];

      let subtitleText = 'Menunggu tahap sebelumnya';
      if (isPast) {
        subtitleText = info.sub || 'Selesai';
      } else if (isCurrent) {
        subtitleText = info.sub || 'Sedang berlangsung';
      }

      let timeText = '—';
      if (timeIso) {
        if (typeof formatTimeFn === 'function') {
          timeText = formatTimeFn(timeIso);
        } else if (MinaCikal.format && MinaCikal.format.dateTime) {
          timeText = MinaCikal.format.dateTime(timeIso);
        } else {
          timeText = timeIso;
        }
      }

      return {
        key,
        icon: info.icon || 'check',
        label: info.label || key,
        sub: subtitleText,
        time: timeText,
        isPast,
        isCurrent,
        isPending
      };
    });
  }

  function create(appState, input, nowMs = Date.now()) {
    if (!appState.cart || !appState.cart.length) {
      return fail('Keranjang kosong.');
    }

    const validatedItems = [];
    for (const cartItem of appState.cart) {
      const product = (appState.products || []).find(p => p.id === cartItem.productId);
      const check = MinaCikal.cart.checkQuantity(product, cartItem.quantity);
      if (!check.ok) return fail(check.error);
      validatedItems.push({ product, quantity: cartItem.quantity });
    }

    let shippingFee = 0;
    let shippingDetails = {};

    if (input.deliveryMethod === 'delivery') {
      const addr = input.address || input.deliveryAddress;
      const regencyName = (addr && addr.regency) || input.regency || 'Kabupaten Kuningan';
      const fees = (appState.settings && appState.settings.regencyDeliveryFees) || {
        'Kabupaten Kuningan': 50000,
        'Kabupaten Cirebon': 75000
      };

      if (addr || input.regency) {
        shippingFee = fees[regencyName] !== undefined ? fees[regencyName] : 50000;
        shippingDetails = { deliveryAddress: addr, regency: regencyName, shippingFee };
      } else if (input.location && MinaCikal.distance && MinaCikal.distance.evaluateDelivery) {
        const evalRes = MinaCikal.distance.evaluateDelivery(
          appState.settings,
          appState.shippingZones,
          input.location
        );
        if (!evalRes.available) {
          return fail('Pengantaran tidak tersedia untuk alamat ini. Pilih Ambil di Lokasi.');
        }
        shippingFee = evalRes.fee;
        shippingDetails = {
          deliveryAddress: addr,
          regency: regencyName,
          shippingFee,
          distanceKm: evalRes.distanceKm,
          distanceMethod: 'straight_line'
        };
      } else {
        shippingFee = fees[regencyName] !== undefined ? fees[regencyName] : 50000;
        shippingDetails = { deliveryAddress: addr, regency: regencyName, shippingFee };
      }
    } else if (input.deliveryMethod === 'pickup') {
      shippingFee = 0;
      shippingDetails = {
        pickupLocation:
          (appState.settings && appState.settings.address) ||
          'Desa Nanggela, Kec. Cidahu, Kabupaten Kuningan'
      };
    } else {
      return fail('Pilih cara menerima bibit.');
    }

    const orderItems = validatedItems.map(({ product, quantity }) => ({
      productId: product.id,
      type: product.type,
      bakNumber: product.bakNumber,
      sizeMinCm: product.sizeMinCm,
      sizeMaxCm: product.sizeMaxCm,
      pricePerFish: product.pricePerFish,
      quantity,
      subtotal: product.pricePerFish * quantity
    }));

    const subtotal = orderItems.reduce((sum, item) => sum + item.subtotal, 0);

    validatedItems.forEach(({ product, quantity }) => {
      product.stockCount -= quantity;
    });

    const orderSequence = (appState.orders ? appState.orders.length : 0) + 1;
    const sequenceSuffix = orderSequence > 1 ? String(orderSequence) : '';
    const generatedId = 'MC-' + nowMs.toString(36).toUpperCase() + sequenceSuffix;

    const newOrder = Object.assign(
      {
        id: generatedId,
        customerId: input.customerId,
        items: orderItems,
        subtotal,
        deliveryMethod: input.deliveryMethod,
        shippingFee,
        total: subtotal + shippingFee,
        requestedDate: input.requestedDate,
        requestedTime: input.requestedTime,
        paymentStatus: 'pending',
        orderStatus: 'awaiting_confirmation',
        createdAt: toIso(nowMs),
        paymentDeadline: toIso(nowMs + ONE_DAY_MS),
        statusHistory: [{ status: 'awaiting_confirmation', at: toIso(nowMs) }],
        stockRestored: false
      },
      shippingDetails
    );

    appState.orders = appState.orders || [];
    appState.orders.push(newOrder);
    appState.cart = [];

    return { ok: true, order: newOrder };
  }

  function restoreStock(appState, order) {
    if (order.stockRestored) return false;

    (order.items || []).forEach(item => {
      const product = (appState.products || []).find(p => p.id === item.productId);
      if (product) product.stockCount += item.quantity;
    });

    order.stockRestored = true;
    return true;
  }

  function cancelOrder(appState, order, reason, nowMs) {
    order.orderStatus = 'cancelled';
    order.cancellationReason = reason;
    order.cancelledAt = toIso(nowMs);
    logHistory(order, 'cancelled', nowMs);
    restoreStock(appState, order);
  }

  function pay(appState, orderId, nowMs = Date.now()) {
    const order = findOrder(appState, orderId);
    if (!order) return fail('Pesanan tidak ditemukan.');

    sweep(appState, nowMs);

    if (order.orderStatus === 'cancelled') {
      return fail('Pesanan sudah dibatalkan, jadi tidak bisa dibayar.');
    }
    if (order.paymentStatus === 'paid') {
      return fail('Pesanan ini sudah dibayar.');
    }

    order.paymentStatus = 'paid';
    order.paidAt = toIso(nowMs);
    logHistory(order, 'paid', nowMs);
    return { ok: true, order };
  }

  function uploadPaymentProof(appState, orderId, proofData, nowMs = Date.now()) {
    const order = findOrder(appState, orderId);
    if (!order) return fail('Pesanan tidak ditemukan.');

    sweep(appState, nowMs);

    if (order.orderStatus === 'cancelled') {
      return fail('Pesanan sudah dibatalkan, jadi tidak bisa mengunggah bukti transfer.');
    }
    if (order.paymentStatus === 'paid') {
      return fail('Pembayaran pesanan ini sudah diverifikasi.');
    }
    if (!proofData || !proofData.imageDataUrl) {
      return fail('Pilih foto bukti transfer terlebih dahulu.');
    }
    if (!proofData.bankName || !proofData.bankAccountNumber) {
      return fail('Pilih bank tujuan transfer terlebih dahulu.');
    }

    order.selectedBank = {
      id: proofData.bankId || '',
      bankName: proofData.bankName,
      bankAccountNumber: proofData.bankAccountNumber,
      bankAccountHolder: proofData.bankAccountHolder || ''
    };
    order.paymentProof = {
      imageDataUrl: proofData.imageDataUrl,
      fileName: proofData.fileName || 'bukti-transfer.jpg',
      uploadedAt: toIso(nowMs)
    };
    order.paymentRejectionReason = null;
    order.paymentStatus = 'awaiting_verification';
    logHistory(order, 'payment_proof_uploaded', nowMs);
    return { ok: true, order };
  }

  function adminVerifyPayment(appState, orderId, nowMs = Date.now()) {
    const order = findOrder(appState, orderId);
    if (!order) return fail('Pesanan tidak ditemukan.');
    if (order.orderStatus === 'cancelled') {
      return fail('Pesanan yang sudah dibatalkan tidak bisa diverifikasi.');
    }
    if (order.paymentStatus === 'paid') {
      return fail('Pembayaran pesanan ini sudah diverifikasi.');
    }

    order.paymentStatus = 'paid';
    order.paidAt = toIso(nowMs);
    order.paymentVerifiedAt = toIso(nowMs);
    order.paymentRejectionReason = null;
    logHistory(order, 'paid', nowMs);
    return { ok: true, order };
  }

  function adminRejectPayment(appState, orderId, reason, nowMs = Date.now()) {
    const order = findOrder(appState, orderId);
    if (!order) return fail('Pesanan tidak ditemukan.');
    if (order.orderStatus === 'cancelled') {
      return fail('Pesanan sudah dibatalkan.');
    }
    if (order.paymentStatus === 'paid') {
      return fail('Pembayaran yang sudah terverifikasi tidak bisa ditolak.');
    }

    const cleanReason = String(reason || '').trim();
    if (!cleanReason) {
      return fail('Isi alasan penolakan bukti transfer.');
    }

    order.paymentStatus = 'rejected';
    order.paymentRejectionReason = cleanReason;
    logHistory(order, 'payment_rejected', nowMs);
    return { ok: true, order };
  }

  function cancelByBuyer(appState, orderId, nowMs = Date.now()) {
    const order = findOrder(appState, orderId);
    if (!order) return fail('Pesanan tidak ditemukan.');

    if (!['awaiting_confirmation', 'confirmed'].includes(order.orderStatus)) {
      return fail(
        'Pesanan tidak bisa dibatalkan lagi karena sudah masuk tahap persiapan atau selesai.'
      );
    }

    cancelOrder(appState, order, 'Dibatalkan oleh pembeli', nowMs);
    return { ok: true, order };
  }

  function sweep(appState, nowMs = Date.now()) {
    let changed = false;

    (appState.orders || []).forEach(order => {
      const isExpired =
        order.orderStatus !== 'cancelled' &&
        order.paymentStatus === 'pending' &&
        nowMs >= Date.parse(order.paymentDeadline);

      if (isExpired) {
        order.paymentStatus = 'expired';
        cancelOrder(appState, order, 'Pembayaran melewati batas 24 jam', nowMs);
        changed = true;
      }

      if (['arrived', 'ready_for_pickup'].includes(order.orderStatus)) {
        const lastArrival = [...(order.statusHistory || [])]
          .reverse()
          .find(entry => entry.status === order.orderStatus);

        const dueMs = lastArrival ? Date.parse(lastArrival.at) + ONE_DAY_MS : NaN;
        if (dueMs <= nowMs) {
          order.orderStatus = 'completed';
          order.completedAt = toIso(dueMs);
          logHistory(order, 'completed', dueMs);
          changed = true;
        }
      }
    });

    return changed;
  }

  function adminConfirm(appState, orderId, optionsOrTimestamp, maybeTimestamp) {
    const order = findOrder(appState, orderId);
    if (!order) return fail('Pesanan tidak ditemukan.');

    let nowMs = Date.now();
    if (typeof optionsOrTimestamp === 'number') {
      nowMs = optionsOrTimestamp;
    } else if (typeof maybeTimestamp === 'number') {
      nowMs = maybeTimestamp;
    }

    const opts =
      typeof optionsOrTimestamp === 'object' && optionsOrTimestamp ? optionsOrTimestamp : {};

    sweep(appState, nowMs);

    if (order.orderStatus !== 'awaiting_confirmation') {
      return fail('Pesanan ini tidak sedang menunggu konfirmasi.');
    }
    if (order.paymentStatus !== 'paid') {
      return fail('Pesanan belum dibayar, jadi belum bisa dikonfirmasi.');
    }
    if (proposalPending(order)) {
      return fail('Masih menunggu persetujuan pembeli atas jadwal baru.');
    }

    if (opts.date) {
      if (!isValidSchedule(opts.date, opts.time, nowMs)) {
        return fail('Isi tanggal (mulai hari ini) dan jam dengan benar.');
      }
      order.requestedDate = opts.date;
      order.requestedTime = opts.time;
    }

    order.needsFollowUp = false;
    order.orderStatus = 'confirmed';
    logHistory(order, 'confirmed', nowMs);

    return { ok: true, order };
  }

  function adminConfirmWithSchedule(appState, orderId, date, time, note, nowMs = Date.now()) {
    return adminConfirm(appState, orderId, { date, time, note }, nowMs);
  }

  function adminCancel(appState, orderId, reason, nowMs = Date.now()) {
    const order = findOrder(appState, orderId);
    if (!order) return fail('Pesanan tidak ditemukan.');

    const cleanReason = String(reason || '').trim();
    if (!cleanReason) return fail('Isi alasan pembatalan.');

    if (!['awaiting_confirmation', 'confirmed', 'preparing'].includes(order.orderStatus)) {
      return fail('Pesanan ini tidak bisa dibatalkan lagi.');
    }

    order.cancelledBy = 'admin';
    order.needsFollowUp = false;
    cancelOrder(appState, order, cleanReason, nowMs);

    return { ok: true, order };
  }

  function proposeReschedule(appState, orderId, newDate, newTime, note, nowMs = Date.now()) {
    const order = findOrder(appState, orderId);
    if (!order) return fail('Pesanan tidak ditemukan.');

    if (order.orderStatus !== 'awaiting_confirmation') {
      return fail('Jadwal baru hanya bisa ditawarkan sebelum pesanan dikonfirmasi.');
    }
    if (proposalPending(order)) {
      return fail('Masih ada usulan jadwal yang menunggu jawaban pembeli.');
    }
    if (!isValidSchedule(newDate, newTime, nowMs)) {
      return fail('Isi tanggal (mulai hari ini) dan jam dengan benar.');
    }

    order.rescheduleProposal = {
      date: newDate,
      time: newTime,
      note: String(note || '').trim(),
      status: 'pending',
      proposedAt: toIso(nowMs)
    };
    order.needsFollowUp = false;
    logHistory(order, 'reschedule_proposed', nowMs);

    return { ok: true, order };
  }

  function respondReschedule(appState, orderId, accepted, nowMs = Date.now()) {
    const order = findOrder(appState, orderId);
    if (!order || !proposalPending(order)) {
      return fail('Tidak ada usulan jadwal yang menunggu jawaban.');
    }

    const isAccepted = accepted === true || accepted === 'accept' || accepted === 'yes';
    const proposal = order.rescheduleProposal;

    if (isAccepted) {
      proposal.status = 'accepted';
      order.requestedDate = proposal.date;
      order.requestedTime = proposal.time;
      logHistory(order, 'reschedule_accepted', nowMs);

      if (order.paymentStatus === 'paid' && order.orderStatus === 'awaiting_confirmation') {
        order.orderStatus = 'confirmed';
        logHistory(order, 'confirmed', nowMs);
      }
    } else {
      proposal.status = 'rejected';
      order.needsFollowUp = true;
      logHistory(order, 'reschedule_rejected', nowMs);
    }

    return { ok: true, order };
  }

  function rescheduleByBuyer(appState, orderId, customerId, newDate, newTime, nowMs = Date.now()) {
    const order = findOrder(appState, orderId);
    if (!order) return fail('Pesanan tidak ditemukan.');
    if (customerId && order.customerId !== customerId) return fail('Akses ditolak.');
    if (!['awaiting_confirmation', 'confirmed', 'preparing'].includes(order.orderStatus)) {
      return fail('Jadwal hanya bisa diubah selagi pesanan masih disiapkan.');
    }

    const today = toIso(nowMs).slice(0, 10);
    if (!newDate || newDate < today) return fail('Pilih tanggal mulai hari ini.');
    if (!newTime) return fail('Pilih jam penerimaan.');

    order.requestedDate = newDate;
    order.requestedTime = newTime;
    logHistory(order, 'schedule_changed_by_buyer', nowMs);
    return { ok: true, order };
  }

  function recordFollowUp(appState, orderId, note, nowMs = Date.now()) {
    const order = findOrder(appState, orderId);
    if (!order || !order.needsFollowUp) {
      return fail('Pesanan ini tidak memerlukan tindak lanjut.');
    }

    const cleanNote = String(note || '').trim();
    if (!cleanNote) return fail('Isi catatan hasil pembicaraan.');

    order.followUpNote = cleanNote;
    logHistory(order, 'followup_noted', nowMs);
    return { ok: true, order };
  }

  function nextStatus(order) {
    const steps = timeline(order);
    const currentIndex = steps.indexOf(order.orderStatus);
    if (currentIndex >= 1 && currentIndex < steps.length - 1) {
      return steps[currentIndex + 1];
    }
    return null;
  }

  function adminAdvance(appState, orderId, nowMs = Date.now()) {
    const order = findOrder(appState, orderId);
    if (!order) return fail('Pesanan tidak ditemukan.');
    if (order.paymentStatus !== 'paid') return fail('Pesanan belum dibayar.');

    const next = nextStatus(order);
    if (!next) return fail('Tidak ada tahap berikutnya.');

    order.orderStatus = next;
    if (next === 'completed') order.completedAt = toIso(nowMs);
    logHistory(order, next, nowMs);

    return { ok: true, order };
  }

  MinaCikal.orders = {
    create,
    pay,
    uploadPaymentProof,
    adminVerifyPayment,
    adminRejectPayment,
    cancelByBuyer,
    sweep,
    restoreStock,
    timeline,
    getStatusBadgeClass,
    getPaymentBadgeClass,
    buildTimelineStages,
    ORDER_LABEL,
    PAY_LABEL,
    HIST_LABEL,
    adminConfirm,
    adminConfirmWithSchedule,
    adminCancel,
    proposeReschedule,
    respondReschedule,
    rescheduleByBuyer,
    recordFollowUp,
    adminRecordFollowUp: recordFollowUp,
    adminAdvance,
    advance: adminAdvance,
    nextStatus,
    proposalPending
  };

  if (MinaCikal.repo && MinaCikal.createSeed) {
    const initialState = MinaCikal.repo.loadState();
    if (sweep(initialState)) {
      MinaCikal.repo.saveState(initialState);
    }
  }
})(window);
