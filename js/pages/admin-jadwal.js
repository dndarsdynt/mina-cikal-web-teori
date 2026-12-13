(function (globalWindow) {
  'use strict';

  const MinaCikal = globalWindow.MinaCikal;
  if (!MinaCikal.adminLayout.render('jadwal-pengiriman.html')) return;

  const format = MinaCikal.format;
  const escapeHtml = format.esc;
  const ordersApi = MinaCikal.orders;

  const tbodyEl = document.getElementById('jadwal-tbody');
  const tableCardEl = document.getElementById('jadwal-table-card');
  const emptyStateEl = document.getElementById('jadwal-empty');
  const chipsContainer = document.getElementById('jadwal-chips');
  const searchInputEl = document.getElementById('jadwal-search');

  const statTotalEl = document.getElementById('stat-total');
  const statTodayEl = document.getElementById('stat-today');
  const statDeliveryEl = document.getElementById('stat-delivery');
  const statPickupEl = document.getElementById('stat-pickup');

  let appState = MinaCikal.repo.loadState(true);
  let activeFilter = 'all';
  let searchQuery = '';

  function findCustomer(order) {
    return (appState.customers || []).find(customer => customer.id === order.customerId) || {};
  }

  function getTodayIsoDate() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function updateKpis(allOrders, todayStr) {
    if (!statTotalEl) return;
    const activeOrders = allOrders.filter(
      order => !['cancelled', 'completed'].includes(order.orderStatus)
    );
    statTotalEl.textContent = activeOrders.length;
    statTodayEl.textContent = activeOrders.filter(o => o.requestedDate === todayStr).length;
    statDeliveryEl.textContent = activeOrders.filter(o => o.deliveryMethod === 'delivery').length;
    statPickupEl.textContent = activeOrders.filter(o => o.deliveryMethod === 'pickup').length;
  }

  function buildScheduleRowHtml(order) {
    const customer = findCustomer(order);
    const isDelivery = order.deliveryMethod === 'delivery';
    const addressText = format.address(order.deliveryAddress);
    const statusBadgeClass = ordersApi.getStatusBadgeClass(order.orderStatus);

    const proposalTag = ordersApi.proposalPending(order)
      ? '<span class="badge badge--warn badge--inline">Usulan Jadwal</span>'
      : '';
    const followUpTag = order.needsFollowUp
      ? '<span class="badge badge--warn badge--inline">Perlu WhatsApp</span>'
      : '';

    const regencyName =
      order.regency || (order.deliveryAddress && order.deliveryAddress.regency) || '';
    const destinationHtml = isDelivery
      ? `<span>${escapeHtml(addressText)}</span>
         <span class="muted small pay-label-block">${escapeHtml(regencyName)}</span>`
      : '<span class="muted">Kolam Budidaya Mina Cikal</span>';

    const waMessage = `Halo ${customer.name || 'Bpk/Ibu'}, kami dari Mina Cikal ingin mengonfirmasi jadwal pengiriman bibit pesanan Anda (${order.id}) pada ${order.requestedDate} pukul ${order.requestedTime}.`;
    const waBtnHtml = customer.phone
      ? `<a class="btn btn--outline btn--sm" href="${format.whatsappUrl(customer.phone, waMessage)}" target="_blank" rel="noopener" title="Koordinasi via WhatsApp">WA</a>`
      : '';

    return `
      <tr>
        <td class="cell-top cell-nowrap">
          <strong class="stock-item-name pay-label-block">${escapeHtml(order.requestedTime || '08.00')}</strong>
          <span class="muted small">${escapeHtml(order.requestedDate || '-')}</span>
          ${proposalTag}
          ${followUpTag}
        </td>
        <td class="cell-top cell-nowrap">
          <a class="table-order-link" href="pesanan.html?id=${encodeURIComponent(order.id)}">${escapeHtml(order.id)}</a>
          <span class="muted small pay-label-block">${escapeHtml(customer.name || 'Pelanggan')}</span>
        </td>
        <td class="cell-top cell-nowrap">
          <strong class="font-medium">${isDelivery ? 'Diantar Kurir' : 'Ambil di Kolam'}</strong>
        </td>
        <td class="cell-top cell-address">${destinationHtml}</td>
        <td class="cell-top cell-nowrap">
          <strong>${isDelivery ? format.rupiah(order.shippingFee) : 'Gratis'}</strong>
        </td>
        <td class="cell-top cell-nowrap">
          <span class="badge ${statusBadgeClass}">${ordersApi.ORDER_LABEL[order.orderStatus] || order.orderStatus}</span>
        </td>
        <td class="text-right cell-top cell-nowrap">
          <div class="table-actions">
            ${waBtnHtml}
            <a class="btn btn--outline btn--sm" href="pesanan.html?id=${encodeURIComponent(order.id)}">Detail</a>
          </div>
        </td>
      </tr>`;
  }

  function renderRows() {
    appState = MinaCikal.repo.loadState(true);
    const todayStr = getTodayIsoDate();
    const allOrders = appState.orders || [];

    updateKpis(allOrders, todayStr);

    let list = allOrders.filter(
      order => !['cancelled', 'completed'].includes(order.orderStatus)
    );

    if (activeFilter === 'delivery') {
      list = list.filter(order => order.deliveryMethod === 'delivery');
    } else if (activeFilter === 'pickup') {
      list = list.filter(order => order.deliveryMethod === 'pickup');
    } else if (activeFilter === 'today') {
      list = list.filter(order => order.requestedDate === todayStr);
    }

    if (searchQuery) {
      list = list.filter(order => {
        const customer = findCustomer(order);
        const matchId = (order.id || '').toLowerCase().includes(searchQuery);
        const matchName = (customer.name || '').toLowerCase().includes(searchQuery);
        const matchAddr = format.address(order.deliveryAddress).toLowerCase().includes(searchQuery);
        return matchId || matchName || matchAddr;
      });
    }

    list.sort((a, b) =>
      (a.requestedDate + a.requestedTime).localeCompare(b.requestedDate + b.requestedTime)
    );

    if (!tbodyEl) return;
    if (!list.length) {
      tbodyEl.innerHTML = '';
      if (tableCardEl) tableCardEl.hidden = true;
      if (emptyStateEl) emptyStateEl.hidden = false;
      return;
    }

    if (tableCardEl) tableCardEl.hidden = false;
    if (emptyStateEl) emptyStateEl.hidden = true;
    tbodyEl.innerHTML = list.map(buildScheduleRowHtml).join('');
  }

  if (chipsContainer) {
    chipsContainer.addEventListener('click', event => {
      const btn = event.target.closest('[data-f]');
      if (!btn) return;
      activeFilter = btn.dataset.f;

      chipsContainer.querySelectorAll('[data-f]').forEach(chip => {
        const isActive = chip === btn;
        chip.classList.toggle('active', isActive);
        chip.setAttribute('aria-pressed', String(isActive));
      });

      renderRows();
    });
  }

  if (searchInputEl) {
    searchInputEl.addEventListener('input', event => {
      searchQuery = event.target.value.trim().toLowerCase();
      renderRows();
    });
  }

  renderRows();
})(window);
