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
  const bankOptionsEl = document.getElementById('pay-bank-options');
  const bankNameEl = document.getElementById('pay-bank-name');
  const bankAccEl = document.getElementById('pay-bank-acc');
  const bankHolderEl = document.getElementById('pay-bank-holder');
  const copyAccBtn = document.getElementById('btn-copy-acc');
  const rejectAlertEl = document.getElementById('pay-reject-alert');
  const proofFileEl = document.getElementById('pay-proof-file');
  const proofFilenameEl = document.getElementById('pay-proof-filename');
  const proofPreviewWrapEl = document.getElementById('pay-proof-preview-wrap');
  const proofPreviewEl = document.getElementById('pay-proof-preview');
  const proofErrEl = document.getElementById('pay-proof-err');
  const submitProofBtn = document.getElementById('btn-submit-proof');
  const successViewOrderBtn = document.getElementById('btn-success-view-order');

  let selectedBank = null;
  let uploadedProofDataUrl = '';
  let uploadedProofName = '';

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
    const isAwaitingVerification = currentOrder.paymentStatus === 'awaiting_verification';
    const isRejected = currentOrder.paymentStatus === 'rejected';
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
      let badgeCls = 'badge--pill-brand';
      let badgeText = 'Menunggu Pembayaran';
      if (isCancelled) {
        badgeCls = 'badge--out';
        badgeText = 'Kedaluwarsa / Dibatalkan';
      } else if (isAwaitingVerification) {
        badgeCls = 'badge--warn';
        badgeText = 'Menunggu Verifikasi Admin';
      } else if (isRejected) {
        badgeCls = 'badge--out';
        badgeText = 'Bukti Transfer Ditolak';
      }
      statusBadgeEl.className = `badge ${badgeCls}`;
      statusBadgeEl.textContent = badgeText;
    }

    if (rejectAlertEl) {
      if (isRejected && currentOrder.paymentRejectionReason) {
        rejectAlertEl.textContent = `Bukti transfer ditolak: ${currentOrder.paymentRejectionReason}. Silakan unggah ulang bukti transfer yang valid.`;
        rejectAlertEl.hidden = false;
      } else if (isAwaitingVerification) {
        rejectAlertEl.textContent = 'Bukti transfer Anda sudah terkirim dan sedang menunggu verifikasi dari admin.';
        rejectAlertEl.hidden = false;
      } else {
        rejectAlertEl.hidden = true;
      }
    }

    if (currentOrder.paymentProof && currentOrder.paymentProof.imageDataUrl) {
      uploadedProofDataUrl = currentOrder.paymentProof.imageDataUrl;
      uploadedProofName = currentOrder.paymentProof.fileName || 'bukti-transfer.jpg';
      if (proofPreviewEl) proofPreviewEl.src = uploadedProofDataUrl;
      if (proofPreviewWrapEl) proofPreviewWrapEl.hidden = false;
      if (proofFilenameEl) proofFilenameEl.textContent = `Terunggah: ${uploadedProofName}`;
    }

    const bankSettings = appState.settings || {};
    const bankAccounts =
      Array.isArray(bankSettings.bankAccounts) && bankSettings.bankAccounts.length
        ? bankSettings.bankAccounts
        : [
            {
              id: 'bank-1',
              bankName: bankSettings.bankName || 'BCA',
              bankAccountNumber: bankSettings.bankAccountNumber || '1234 5678 9012',
              bankAccountHolder: bankSettings.bankAccountHolder || 'Suhadi'
            }
          ];

    if (!selectedBank) {
      selectedBank = currentOrder.selectedBank && currentOrder.selectedBank.bankName
        ? currentOrder.selectedBank
        : bankAccounts[0];
    }

    function applySelectedBank(bank) {
      selectedBank = bank;
      if (bankNameEl) bankNameEl.textContent = bank.bankName;
      if (bankAccEl) bankAccEl.textContent = bank.bankAccountNumber;
      if (bankHolderEl) bankHolderEl.textContent = `a.n. ${bank.bankAccountHolder || 'Suhadi'}`;
    }

    if (bankOptionsEl) {
      bankOptionsEl.innerHTML = bankAccounts
        .map((bank, idx) => {
          const isChecked =
            selectedBank &&
            selectedBank.bankName === bank.bankName &&
            selectedBank.bankAccountNumber === bank.bankAccountNumber;
          return `
            <label class="pay-bank-option ${isChecked ? 'is-selected' : ''}">
              <input type="radio" name="selectedBank" value="${idx}" ${isChecked ? 'checked' : ''} />
              <div>
                <strong>${format.esc(bank.bankName)}</strong>
                <span class="muted small" style="display:block;">${format.esc(bank.bankAccountNumber)} · a.n. ${format.esc(bank.bankAccountHolder)}</span>
              </div>
            </label>`;
        })
        .join('');

      bankOptionsEl.querySelectorAll('input[name="selectedBank"]').forEach(radio => {
        radio.addEventListener('change', () => {
          const picked = bankAccounts[Number(radio.value)];
          if (picked) {
            applySelectedBank(picked);
            bankOptionsEl.querySelectorAll('.pay-bank-option').forEach(el => el.classList.remove('is-selected'));
            radio.closest('.pay-bank-option')?.classList.add('is-selected');
          }
        });
      });
    }

    applySelectedBank(selectedBank);

    if (submitProofBtn) {
      submitProofBtn.disabled = isCancelled;
      submitProofBtn.textContent = isAwaitingVerification
        ? 'Perbarui Bukti Transfer'
        : 'Kirim Bukti Transfer';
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
      const accountNumber =
        (selectedBank && selectedBank.bankAccountNumber) ||
        (appState.settings && appState.settings.bankAccountNumber) ||
        '1234 5678 9012';
      if (navigator.clipboard) {
        navigator.clipboard.writeText(accountNumber.replace(/\s+/g, ''));
      }
      copyAccBtn.textContent = 'Tersalin!';
      setTimeout(() => {
        copyAccBtn.textContent = 'Salin Rekening';
      }, 2000);
    });
  }

  function compressImageFile(file, callback) {
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        const maxW = 900;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        callback(canvas.toDataURL('image/jpeg', 0.75));
      };
      img.onerror = () => callback(ev.target.result);
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  if (proofFileEl) {
    proofFileEl.addEventListener('change', () => {
      const file = proofFileEl.files && proofFileEl.files[0];
      if (!file) return;
      if (proofErrEl) proofErrEl.hidden = true;
      uploadedProofName = file.name;
      if (proofFilenameEl) proofFilenameEl.textContent = file.name;
      compressImageFile(file, dataUrl => {
        uploadedProofDataUrl = dataUrl;
        if (proofPreviewEl) proofPreviewEl.src = dataUrl;
        if (proofPreviewWrapEl) proofPreviewWrapEl.hidden = false;
      });
    });
  }

  if (submitProofBtn) {
    submitProofBtn.addEventListener('click', () => {
      if (!uploadedProofDataUrl) {
        const msg = 'Pilih foto bukti transfer terlebih dahulu.';
        if (proofErrEl) {
          proofErrEl.textContent = msg;
          proofErrEl.hidden = false;
        }
        alert(msg);
        return;
      }

      const currentOrder = (appState.orders || []).find(item => item.id === activeOrder.id) || activeOrder;
      const result = MinaCikal.orders.uploadPaymentProof(appState, currentOrder.id, {
        bankId: selectedBank ? selectedBank.id : '',
        bankName: selectedBank ? selectedBank.bankName : 'BCA',
        bankAccountNumber: selectedBank ? selectedBank.bankAccountNumber : '1234 5678 9012',
        bankAccountHolder: selectedBank ? selectedBank.bankAccountHolder : 'Suhadi',
        imageDataUrl: uploadedProofDataUrl,
        fileName: uploadedProofName
      });

      if (result.ok) {
        MinaCikal.repo.saveState(appState);
        activeOrder = (appState.orders || []).find(item => item.id === currentOrder.id) || currentOrder;
        updateView();
      } else {
        if (proofErrEl) {
          proofErrEl.textContent = result.reason || 'Gagal mengunggah bukti transfer.';
          proofErrEl.hidden = false;
        }
        alert(result.reason || 'Gagal mengunggah bukti transfer.');
      }
    });
  }

  updateView();
})(window);
