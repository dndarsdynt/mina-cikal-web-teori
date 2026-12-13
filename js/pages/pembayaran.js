(function (globalWindow) {
  'use strict';

  const MinaCikal = globalWindow.MinaCikal;
  const format = MinaCikal.format;
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;

  let appState = MinaCikal.repo.loadState();
  const currentUser = MinaCikal.auth.current();

  const pendingViewEl = document.getElementById('pay-pending-view');
  const successViewEl = document.getElementById('pay-success-view');
  const orderIdEl = document.getElementById('pay-order-id');
  const statusBadgeEl = document.getElementById('pay-status-badge');
  const totalAmountEl = document.getElementById('pay-total-amount');
  const timerClockEl = document.getElementById('pay-timer-clock');
  const bankNameEl = document.getElementById('pay-bank-name');
  const bankAccEl = document.getElementById('pay-bank-acc');
  const bankHolderEl = document.getElementById('pay-bank-holder');
  const copyAccBtn = document.getElementById('btn-copy-acc');
  const simulatePayBtn = document.getElementById('btn-simulate-pay');
  const successViewOrderBtn = document.getElementById('btn-success-view-order');

  const orderId = new URLSearchParams(location.search).get('id') || 'MC-24001';
  let activeOrder = (appState.orders || []).find(item => item.id === orderId);

  if (!activeOrder) {
    activeOrder = {
      id: orderId,
      customerId: currentUser ? currentUser.customerId : 'c-1',
      total: 300000,
      paymentStatus: 'pending',
      orderStatus: 'awaiting_confirmation',
      paymentDeadline: new Date(Date.now() + ONE_DAY_MS).toISOString()
    };
  }

  let countdownInterval = null;

  function formatCountdown(remainingMs) {
    const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor(totalSeconds / 60) % 60;
    const seconds = totalSeconds % 60;
    return [hours, minutes, seconds].map(num => String(num).padStart(2, '0')).join(' : ');
  }

  function updateView() {
    clearInterval(countdownInterval);
    appState = MinaCikal.repo.loadState();

    if (MinaCikal.orders && MinaCikal.orders.sweep) {
      if (MinaCikal.orders.sweep(appState)) {
        MinaCikal.repo.saveState(appState);
      }
    }

    const currentOrder = (appState.orders || []).find(item => item.id === activeOrder.id) || activeOrder;
    const isPaid = currentOrder.paymentStatus === 'paid';
    const isCancelled = currentOrder.orderStatus === 'cancelled';

    if (isPaid) {
      if (pendingViewEl) pendingViewEl.hidden = true;
      if (successViewEl) successViewEl.hidden = false;
      if (successViewOrderBtn) {
        successViewOrderBtn.href = `pesanan.html?id=${encodeURIComponent(currentOrder.id)}`;
      }
      return;
    }

    if (pendingViewEl) pendingViewEl.hidden = false;
    if (successViewEl) successViewEl.hidden = true;

    if (orderIdEl) orderIdEl.textContent = currentOrder.id;
    if (totalAmountEl) totalAmountEl.textContent = format.rupiah(currentOrder.total);

    if (statusBadgeEl) {
      statusBadgeEl.className = `badge ${isCancelled ? 'badge--out' : 'badge--pill-brand'}`;
      statusBadgeEl.textContent = isCancelled ? 'Kedaluwarsa / Dibatalkan' : 'Menunggu Pembayaran';
    }

    const bankSettings = appState.settings || {};
    if (bankNameEl) bankNameEl.textContent = bankSettings.bankName || 'Bank Central Asia (BCA)';
    if (bankAccEl) bankAccEl.textContent = bankSettings.bankAccountNumber || '1234 5678 9012';
    if (bankHolderEl) {
      bankHolderEl.textContent = `a.n. ${bankSettings.bankAccountHolder || 'Mina Cikal'}`;
    }

    function updateTimerDisplay() {
      const msLeft = currentOrder.paymentDeadline
        ? Date.parse(currentOrder.paymentDeadline) - Date.now()
        : 85000000;
      if (timerClockEl) {
        timerClockEl.textContent = msLeft > 0 ? formatCountdown(msLeft) : '00 : 00 : 00';
      }
    }

    updateTimerDisplay();
    countdownInterval = setInterval(updateTimerDisplay, 1000);
  }

  if (copyAccBtn) {
    copyAccBtn.addEventListener('click', () => {
      const bankSettings = appState.settings || {};
      const accountNumber = bankSettings.bankAccountNumber || '1234 5678 9012';
      if (navigator.clipboard) {
        navigator.clipboard.writeText(accountNumber.replace(/\s+/g, ''));
      }
      copyAccBtn.textContent = 'Tersalin!';
      setTimeout(() => {
        copyAccBtn.textContent = 'Salin Rekening';
      }, 2000);
    });
  }

  if (simulatePayBtn) {
    simulatePayBtn.addEventListener('click', () => {
      const currentOrder = (appState.orders || []).find(item => item.id === activeOrder.id) || activeOrder;
      const result = MinaCikal.orders.pay(appState, currentOrder.id);

      if (result.ok) {
        MinaCikal.repo.saveState(appState);
        activeOrder = (appState.orders || []).find(item => item.id === currentOrder.id) || currentOrder;
        updateView();
      } else {
        alert(result.reason || 'Pembayaran gagal.');
      }
    });
  }

  updateView();
})(window);
