(function (globalWindow) {
  'use strict';

  const MinaCikal = globalWindow.MinaCikal;
  if (!MinaCikal.adminLayout.render('ringkasan.html')) return;

  const format = MinaCikal.format;
  const escapeHtml = format.esc;
  const ordersApi = MinaCikal.orders;
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;

  const appState = MinaCikal.repo.loadState(true);
  const settings = appState.settings || {};

  function getIcon(name) {
    if (MinaCikal.icons && MinaCikal.icons.svg) {
      return MinaCikal.icons.svg(name);
    }
    return '';
  }

  function renderSetupWarnings() {
    const warnings = [];
    const hasCoords =
      Number.isFinite(settings.latitude) && Number.isFinite(settings.longitude);
    const hasRegencies =
      settings.regencyDeliveryFees && Object.keys(settings.regencyDeliveryFees).length > 0;

    if (!hasCoords || !hasRegencies) {
      const missingParts = [
        !hasCoords && 'koordinat usaha',
        !hasRegencies && 'tarif wilayah pengiriman'
      ].filter(Boolean);
      warnings.push(`Pengiriman belum aktif: ${missingParts.join(' dan ')} belum diatur.`);
    }
    if (!settings.whatsappNumber) warnings.push('Nomor WhatsApp belum diatur.');
    if (!appState.products || !appState.products.length) {
      warnings.push('Belum ada produk di katalog.');
    }

    const warnEl = document.getElementById('warn');
    if (!warnEl) return;

    warnEl.innerHTML = warnings
      .map(message => {
        const targetHref = message.includes('Belum ada produk')
          ? 'produk-stok.html'
          : 'pengaturan.html';
        return `<p class="notice notice--warn">${escapeHtml(message)} <a href="${targetHref}">Atur sekarang</a></p>`;
      })
      .join('');
  }

  function renderKpiCards(todayReport, waitingOrders, lowStockProducts) {
    const kpiEl = document.getElementById('kpi-cards');
    if (!kpiEl) return;

    const waitTrendClass = waitingOrders.length > 0 ? 'trend-warn' : 'trend-neutral';
    const waitTrendText =
      waitingOrders.length > 0 ? 'Perlu tindakan segera' : 'Semua telah diproses';
    const stockTrendClass = lowStockProducts.length > 0 ? 'trend-warn' : 'trend-neutral';
    const stockTrendText =
      lowStockProducts.length > 0 ? 'Perlu pengisian bibit' : 'Semua stok cukup';

    kpiEl.innerHTML = `
      <article class="admin-kpi-card">
        <div class="kpi-card-info">
          <span class="kpi-card-label">Pesanan hari ini</span>
          <strong class="kpi-card-val">${todayReport.count}</strong>
          <span class="kpi-card-trend trend-up">${(appState.orders || []).length} total pesanan</span>
        </div>
        <span class="kpi-card-icon">${getIcon('cart')}</span>
      </article>

      <article class="admin-kpi-card">
        <div class="kpi-card-info">
          <span class="kpi-card-label">Menunggu konfirmasi</span>
          <strong class="kpi-card-val">${waitingOrders.length}</strong>
          <span class="kpi-card-trend ${waitTrendClass}">${waitTrendText}</span>
        </div>
        <span class="kpi-card-icon">${getIcon('alert')}</span>
      </article>

      <article class="admin-kpi-card">
        <div class="kpi-card-info">
          <span class="kpi-card-label">Pendapatan hari ini</span>
          <strong class="kpi-card-val">${format.rupiah(todayReport.revenue)}</strong>
          <span class="kpi-card-trend trend-up">${todayReport.completed} pesanan selesai</span>
        </div>
        <span class="kpi-card-icon">${getIcon('wallet')}</span>
      </article>

      <article class="admin-kpi-card">
        <div class="kpi-card-info">
          <span class="kpi-card-label">Stok menipis</span>
          <strong class="kpi-card-val">${lowStockProducts.length}</strong>
          <span class="kpi-card-trend ${stockTrendClass}">${stockTrendText}</span>
        </div>
        <span class="kpi-card-icon">${getIcon('fish')}</span>
      </article>`;
  }

  function renderActivityChart() {
    const chartEl = document.getElementById('activity-chart');
    if (!chartEl) return;

    const dayLabels = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const now = new Date();
    const last7Days = [];

    for (let offset = 6; offset >= 0; offset--) {
      const targetDate = new Date(now);
      targetDate.setDate(targetDate.getDate() - offset);
      const dayStart = new Date(
        targetDate.getFullYear(),
        targetDate.getMonth(),
        targetDate.getDate()
      ).getTime();
      const dayEnd = dayStart + ONE_DAY_MS;

      const dailyCount = (appState.orders || []).filter(order => {
        const createdMs = new Date(order.createdAt).getTime();
        return createdMs >= dayStart && createdMs < dayEnd;
      }).length;

      last7Days.push({
        label: dayLabels[targetDate.getDay()],
        count: dailyCount
      });
    }

    const totalOrders = last7Days.reduce((sum, item) => sum + item.count, 0);
    const badgeEl = document.getElementById('activity-chart-badge');
    if (badgeEl) badgeEl.textContent = `${totalOrders} pesanan`;

    const maxCount = Math.max(...last7Days.map(item => item.count), 5);
    chartEl.innerHTML = last7Days
      .map(item => {
        const barHeightPct = Math.max(Math.round((item.count / maxCount) * 100), 8);
        return `
          <div class="chart-col">
            <span class="bar-val">${item.count}</span>
            <div class="bar-track"><div class="bar-fill" style="height: ${barHeightPct}%"></div></div>
            <span class="bar-label">${item.label}</span>
          </div>`;
      })
      .join('');
  }

  function renderActionItems(waitingOrders, followUpOrders, lowStockProducts, pendingSchedules, lowThreshold) {
    const actionListEl = document.getElementById('action-items-list');
    if (!actionListEl) return;

    const actionItems = [];
    if (waitingOrders.length > 0) {
      actionItems.push({
        title: `${waitingOrders.length} pesanan baru`,
        desc: 'Telah dibayar & menunggu konfirmasi jadwal',
        link: 'pesanan.html?g=tindakan'
      });
    }
    if (followUpOrders.length > 0) {
      actionItems.push({
        title: `${followUpOrders.length} tindak lanjut WhatsApp`,
        desc: 'Perlu koordinasi langsung via chat',
        link: 'pesanan.html?g=tindakan'
      });
    }
    if (lowStockProducts.length > 0) {
      actionItems.push({
        title: `${lowStockProducts.length} produk menipis`,
        desc: `Stok berada di bawah batas ${format.num(lowThreshold)} ekor`,
        link: 'produk-stok.html'
      });
    }
    if (pendingSchedules.length > 0) {
      actionItems.push({
        title: `${pendingSchedules.length} pengantaran / usulan jadwal`,
        desc: 'Pantau kesiapan bibit & rute kurir',
        link: 'jadwal-pengiriman.html'
      });
    }

    if (!actionItems.length) {
      actionListEl.innerHTML = `
        <div class="admin-action-empty">
          <span class="admin-action-empty-icon">${getIcon('check')}</span>
          <strong class="stock-item-name pay-label-block">Semua Operasional Lancar</strong>
          <p class="muted small">Tidak ada pesanan tertunda atau stok menipis saat ini.</p>
        </div>`;
      return;
    }

    actionListEl.innerHTML = actionItems
      .map(
        (item, index) => `
        <a class="action-item-row" href="${item.link}">
          <span class="action-item-badge">${index + 1}</span>
          <div class="action-item-text">
            <strong class="action-item-title">${escapeHtml(item.title)}</strong>
            <span class="muted small">${escapeHtml(item.desc)}</span>
          </div>
          <span class="btn-arrow">${getIcon('arrow')}</span>
        </a>`
      )
      .join('');
  }

  function renderRecentOrders() {
    const recentTableWrap = document.getElementById('recent-table-wrap');
    if (!recentTableWrap) return;

    const recentOrders = [...(appState.orders || [])]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5);

    if (!recentOrders.length) {
      recentTableWrap.innerHTML = `
        <div class="table-empty-cell">
          <p class="muted">Belum ada transaksi pesanan yang masuk.</p>
        </div>`;
      return;
    }

    const rowsHtml = recentOrders
      .map(order => {
        const customer = (appState.customers || []).find(c => c.id === order.customerId) || {};
        const payBadgeClass = ordersApi.getPaymentBadgeClass(order.paymentStatus);
        const statusBadgeClass = ordersApi.getStatusBadgeClass(order.orderStatus);
        const timeText = order.createdAt
          ? new Date(order.createdAt).toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit'
            })
          : '-';
        const methodText = order.deliveryMethod === 'delivery' ? 'Diantar' : 'Ambil di lokasi';

        return `
          <tr>
            <td>
              <div class="table-id-cell">
                <a class="table-order-link" href="pesanan.html?id=${encodeURIComponent(order.id)}">${escapeHtml(order.id)}</a>
                <span class="muted small">${timeText}</span>
              </div>
            </td>
            <td><span class="font-medium">${escapeHtml(customer.name || 'Pembeli')}</span></td>
            <td><span class="muted small">${methodText}</span></td>
            <td><span class="badge ${payBadgeClass}">${ordersApi.PAY_LABEL[order.paymentStatus] || order.paymentStatus}</span></td>
            <td><span class="badge ${statusBadgeClass}">${ordersApi.ORDER_LABEL[order.orderStatus] || order.orderStatus}</span></td>
            <td><strong class="table-price">${format.rupiah(order.total)}</strong></td>
            <td class="text-right">
              <a class="table-action-link" href="pesanan.html?id=${encodeURIComponent(order.id)}" aria-label="Detail pesanan ${escapeHtml(order.id)}">
                ${getIcon('arrow')}
              </a>
            </td>
          </tr>`;
      })
      .join('');

    recentTableWrap.innerHTML = `
      <table class="admin-table">
        <thead>
          <tr>
            <th>Pesanan</th>
            <th>Pelanggan</th>
            <th>Penerimaan</th>
            <th>Pembayaran</th>
            <th>Status</th>
            <th>Total</th>
            <th></th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>`;
  }

  function renderStockMonitor(lowThreshold) {
    const stockListEl = document.getElementById('stock-monitor-list');
    if (!stockListEl) return;

    const lowestProducts = [...(appState.products || [])]
      .filter(product => product.active)
      .sort((a, b) => a.stockCount - b.stockCount)
      .slice(0, 4);

    if (!lowestProducts.length) {
      stockListEl.innerHTML = '<p class="muted small">Belum ada produk aktif.</p>';
      return;
    }

    stockListEl.innerHTML = lowestProducts
      .map(product => {
        const maxCapacity = 5000;
        const barWidthPct = Math.min(Math.round((product.stockCount / maxCapacity) * 100), 100);
        let barClass = 'bar-ok';
        if (product.stockCount === 0) barClass = 'bar-danger';
        else if (product.stockCount <= lowThreshold) barClass = 'bar-warn';

        return `
          <div class="stock-monitor-item">
            <div class="stock-item-head">
              <strong class="stock-item-name">${escapeHtml(format.jenis(product.type))} · Bak ${product.bakNumber}</strong>
              <span class="muted small">${format.num(product.stockCount)} ekor</span>
            </div>
            <div class="stock-progress-track">
              <div class="stock-progress-bar ${barClass}" style="width: ${barWidthPct}%"></div>
            </div>
          </div>`;
      })
      .join('');
  }

  function renderUpcomingSchedules() {
    const scheduleListEl = document.getElementById('schedule-today-list');
    if (!scheduleListEl) return;

    const activeOrders = (appState.orders || [])
      .filter(order => !['completed', 'cancelled'].includes(order.orderStatus))
      .sort((a, b) =>
        (a.requestedDate + a.requestedTime).localeCompare(b.requestedDate + b.requestedTime)
      )
      .slice(0, 4);

    if (!activeOrders.length) {
      scheduleListEl.innerHTML =
        '<p class="muted small">Tidak ada jadwal pengiriman atau pengambilan aktif.</p>';
      return;
    }

    scheduleListEl.innerHTML = activeOrders
      .map(order => {
        const badgeClass = ordersApi.getStatusBadgeClass(order.orderStatus);
        let locationText = 'Ambil di lokasi';
        if (order.deliveryMethod === 'delivery') {
          let areaLabel = 'Kuningan';
          if (typeof order.deliveryAddress === 'string') {
            areaLabel = order.deliveryAddress;
          } else if (order.deliveryAddress) {
            areaLabel = order.deliveryAddress.village || order.deliveryAddress.regency || 'Kuningan';
          }
          locationText = `Antar · ${areaLabel}`;
        }

        const timeStr = escapeHtml(order.requestedTime || '08.00 WIB');
        const dateStr = order.requestedDate
          ? new Date(order.requestedDate).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short'
            })
          : '';

        return `
          <div class="schedule-today-row">
            <div class="schedule-time-box">
              <span class="schedule-time-val">${timeStr}</span>
              ${dateStr ? `<span class="schedule-date-val">${escapeHtml(dateStr)}</span>` : ''}
            </div>
            <div class="schedule-info">
              <a class="schedule-order-id" href="pesanan.html?id=${encodeURIComponent(order.id)}">${escapeHtml(order.id)}</a>
              <span class="schedule-loc-desc">${escapeHtml(locationText)}</span>
            </div>
            <div class="schedule-badge-wrap">
              <span class="badge ${badgeClass}">${ordersApi.ORDER_LABEL[order.orderStatus] || 'Dikonfirmasi'}</span>
            </div>
          </div>`;
      })
      .join('');
  }

  const [todayStartMs, todayEndMs] = MinaCikal.reports.range('today', Date.now());
  const todayReport = MinaCikal.reports.build(appState, todayStartMs, todayEndMs);
  const lowThreshold = settings.lowStockThreshold || 1000;

  const waitingOrders = (appState.orders || []).filter(
    order =>
      order.orderStatus === 'awaiting_confirmation' &&
      order.paymentStatus === 'paid' &&
      !ordersApi.proposalPending(order)
  );
  const followUpOrders = (appState.orders || []).filter(order => order.needsFollowUp);
  const lowStockProducts = (appState.products || []).filter(
    product => product.active && product.stockCount <= lowThreshold
  );
  const pendingSchedules = (appState.orders || []).filter(
    order =>
      ordersApi.proposalPending(order) ||
      (order.orderStatus === 'confirmed' && order.deliveryMethod === 'delivery')
  );

  renderSetupWarnings();
  renderKpiCards(todayReport, waitingOrders, lowStockProducts);
  renderActivityChart();
  renderActionItems(
    waitingOrders,
    followUpOrders,
    lowStockProducts,
    pendingSchedules,
    lowThreshold
  );
  renderRecentOrders();
  renderStockMonitor(lowThreshold);
  renderUpcomingSchedules();
})(window);
