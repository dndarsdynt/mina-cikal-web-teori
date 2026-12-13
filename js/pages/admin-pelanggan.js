(function (globalWindow) {
  'use strict';

  const MinaCikal = globalWindow.MinaCikal;
  if (!MinaCikal.adminLayout.render('pelanggan.html')) return;

  const format = MinaCikal.format;
  const escapeHtml = format.esc;
  const ordersApi = MinaCikal.orders;

  const statTotalEl = document.getElementById('cust-stat-total');
  const statActiveEl = document.getElementById('cust-stat-active');
  const statSpentEl = document.getElementById('cust-stat-spent');
  const countLabelEl = document.getElementById('cust-count-label');
  const searchInputEl = document.getElementById('cust-search');
  const tableCardEl = document.getElementById('cust-table-card');
  const tbodyEl = document.getElementById('cust-tbody');
  const emptyStateEl = document.getElementById('cust-empty');

  let appState = MinaCikal.repo.loadState(true);
  let searchQuery = '';

  function getPrimaryAddress(customer) {
    if (customer.addresses && customer.addresses.length) {
      const defaultAddr =
        customer.addresses.find(addr => addr.isDefault) || customer.addresses[0];
      return format.address(defaultAddr);
    }

    const customerOrders = (appState.orders || []).filter(
      order => order.customerId === customer.id
    );
    const lastDelivery = customerOrders.find(order => order.deliveryAddress);
    if (lastDelivery && lastDelivery.deliveryAddress) {
      return format.address(lastDelivery.deliveryAddress);
    }
    return '-';
  }

  function buildCustomerRowHtml(customer) {
    const customerOrders = (appState.orders || []).filter(
      order => order.customerId === customer.id
    );
    const totalSpent = customerOrders
      .filter(order => order.paymentStatus === 'paid' && order.orderStatus !== 'cancelled')
      .reduce((sum, order) => sum + order.total, 0);

    const authBadge =
      customer.demoAuthProvider === 'google'
        ? '<span class="badge badge--pill-brand badge--tag">Google</span>'
        : '<span class="badge badge--neutral badge--tag">Email</span>';

    const addressText = getPrimaryAddress(customer);
    const waMessage = `Halo ${customer.name || 'Bpk/Ibu'}, kami dari Mina Cikal ingin mengonfirmasi terkait pembelian bibit lele Anda.`;
    const phoneHtml = customer.phone
      ? `<div class="phone-wa-row">
           <span class="muted small">${escapeHtml(customer.phone)}</span>
           <a class="btn btn--outline btn--wa-xs" href="${format.whatsappUrl(customer.phone, waMessage)}" target="_blank" rel="noopener">WA</a>
         </div>`
      : '<span class="muted small">Belum ada no. telp</span>';

    const ordersSummaryHtml = customerOrders.length
      ? `<details>
           <summary class="cust-orders-summary">Lihat (${customerOrders.length})</summary>
           <ul class="cust-orders-list">
             ${customerOrders
               .map(
                 order => `
                 <li>
                   <a class="table-order-link" href="pesanan.html?id=${encodeURIComponent(order.id)}">${escapeHtml(order.id)}</a>:
                   ${format.rupiah(order.total)} · <span class="muted">${ordersApi.ORDER_LABEL[order.orderStatus] || order.orderStatus}</span>
                 </li>`
               )
               .join('')}
           </ul>
         </details>`
      : '<span class="muted small">-</span>';

    return `
      <tr>
        <td>
          <div class="flex-row">
            <strong class="stock-item-name">${escapeHtml(customer.name || 'Pelanggan')}</strong>
            ${authBadge}
          </div>
        </td>
        <td>
          <span class="small pay-label-block">${escapeHtml(customer.email || '-')}</span>
          ${phoneHtml}
        </td>
        <td class="cell-address">
          <span class="muted small">${escapeHtml(addressText)}</span>
        </td>
        <td><strong>${customerOrders.length}</strong> pesanan</td>
        <td><strong class="table-price">${format.rupiah(totalSpent)}</strong></td>
        <td class="text-right">${ordersSummaryHtml}</td>
      </tr>`;
  }

  function render() {
    appState = MinaCikal.repo.loadState(true);
    const customers = appState.customers || [];

    const totalCustomers = customers.length;
    let totalSpentAll = 0;
    let activeBuyersCount = 0;

    customers.forEach(customer => {
      const customerOrders = (appState.orders || []).filter(
        order => order.customerId === customer.id
      );
      const spent = customerOrders
        .filter(order => order.paymentStatus === 'paid' && order.orderStatus !== 'cancelled')
        .reduce((sum, order) => sum + order.total, 0);
      totalSpentAll += spent;
      if (spent > 0) activeBuyersCount++;
    });

    if (statTotalEl) statTotalEl.textContent = totalCustomers;
    if (statActiveEl) statActiveEl.textContent = activeBuyersCount;
    if (statSpentEl) statSpentEl.textContent = format.rupiah(totalSpentAll);

    let filtered = customers;
    if (searchQuery) {
      filtered = customers.filter(customer => {
        const matchName = (customer.name || '').toLowerCase().includes(searchQuery);
        const matchEmail = (customer.email || '').toLowerCase().includes(searchQuery);
        const matchPhone = (customer.phone || '').includes(searchQuery);
        return matchName || matchEmail || matchPhone;
      });
    }

    if (countLabelEl) {
      countLabelEl.textContent = `Menampilkan ${filtered.length} dari ${totalCustomers} pelanggan`;
    }

    if (!tbodyEl) return;
    if (!filtered.length) {
      tbodyEl.innerHTML = '';
      if (tableCardEl) tableCardEl.hidden = true;
      if (emptyStateEl) emptyStateEl.hidden = false;
      return;
    }

    if (tableCardEl) tableCardEl.hidden = false;
    if (emptyStateEl) emptyStateEl.hidden = true;
    tbodyEl.innerHTML = filtered.map(buildCustomerRowHtml).join('');
  }

  if (searchInputEl) {
    searchInputEl.addEventListener('input', event => {
      searchQuery = event.target.value.trim().toLowerCase();
      render();
    });
  }

  render();
})(window);
