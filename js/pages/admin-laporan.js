(function (globalWindow) {
  'use strict';

  const MinaCikal = globalWindow.MinaCikal;
  if (!MinaCikal.adminLayout.render('laporan.html')) return;

  const format = MinaCikal.format;
  const escapeHtml = format.esc;
  const ordersApi = MinaCikal.orders;

  const presetSelect = document.getElementById('preset');
  const customRangeBox = document.getElementById('cust');
  const fromInput = document.getElementById('from');
  const toInput = document.getElementById('to');
  const reportContainer = document.getElementById('rep');

  let appState = MinaCikal.repo.loadState(true);
  let currentReportData = null;

  function createReportTable(headers, rows, emptyMessage) {
    if (!rows.length) {
      return `
        <div class="card card--padded text-center">
          <p class="muted">${emptyMessage}</p>
        </div>`;
    }

    const headCells = headers.map(header => `<th>${header}</th>`).join('');
    const bodyRows = rows
      .map(row => `<tr>${row.map(cell => `<td>${cell}</td>`).join('')}</tr>`)
      .join('');

    return `
      <div class="card table-wrap table-wrap--flush">
        <table class="admin-table">
          <thead><tr>${headCells}</tr></thead>
          <tbody>${bodyRows}</tbody>
        </table>
      </div>`;
  }

  function createReportSection(title, contentHtml) {
    return `
      <section class="stack">
        <h2 class="admin-card-title">${title}</h2>
        ${contentHtml}
      </section>`;
  }

  function createKpiCard(label, value, trendText) {
    const trendHtml = trendText
      ? `<span class="kpi-card-trend trend-neutral">${trendText}</span>`
      : '';

    return `
      <article class="admin-kpi-card">
        <div class="kpi-card-info">
          <span class="kpi-card-label">${label}</span>
          <strong class="kpi-card-val">${value}</strong>
          ${trendHtml}
        </div>
      </article>`;
  }

  function renderReport() {
    appState = MinaCikal.repo.loadState(true);
    const preset = presetSelect.value;
    customRangeBox.hidden = preset !== 'custom';

    const [fromMs, toMs] = MinaCikal.reports.range(
      preset,
      Date.now(),
      fromInput.value,
      toInput.value
    );
    const report = MinaCikal.reports.build(appState, fromMs, toMs);
    currentReportData = report;

    const kpiHtml = `
      <div class="admin-kpi-grid">
        ${createKpiCard('Total Transaksi', report.count, 'Pesanan masuk')}
        ${createKpiCard('Total Pendapatan', format.rupiah(report.revenue), 'Pesanan terbayar')}
        ${createKpiCard('Pesanan Selesai', report.completed, 'Bibit berhasil diterima')}
        ${createKpiCard('Dibatalkan', report.cancelledCount, 'Pesanan tidak diproses')}
      </div>`;

    const transactionRows = [...report.orders]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(order => {
        const customer = (appState.customers || []).find(c => c.id === order.customerId) || {};
        const payBadgeClass = ordersApi.getPaymentBadgeClass(order.paymentStatus);
        const statusBadgeClass = ordersApi.getStatusBadgeClass(order.orderStatus);

        return [
          format.date(order.createdAt),
          `<a class="table-order-link" href="pesanan.html?id=${encodeURIComponent(order.id)}">${escapeHtml(order.id)}</a>`,
          escapeHtml(customer.name || '-'),
          `<strong class="table-price">${format.rupiah(order.total)}</strong>`,
          `<span class="badge ${payBadgeClass}">${ordersApi.PAY_LABEL[order.paymentStatus] || order.paymentStatus}</span>`,
          `<span class="badge ${statusBadgeClass}">${ordersApi.ORDER_LABEL[order.orderStatus] || order.orderStatus}</span>`
        ];
      });

    const topProductRows = report.top.map(item => [
      `<strong>${escapeHtml(format.jenis(item.type))}</strong>`,
      `Bak ${item.bakNumber}`,
      `<strong>${format.num(item.quantity)}</strong> ekor`,
      `<strong class="table-price">${format.rupiah(item.revenue)}</strong>`
    ]);

    const stockRows = report.stock.map(product => [
      `Bak ${product.bakNumber}`,
      escapeHtml(format.jenis(product.type)),
      escapeHtml(format.size(product)),
      `<strong>${format.num(product.stockCount)}</strong> ekor`,
      `<span class="badge ${product.active ? 'badge--ok' : 'badge--neutral'}">${product.active ? 'Aktif' : 'Nonaktif'}</span>`
    ]);

    const reasonSectionContent = report.reasons.length
      ? createReportTable(
          ['Alasan Pembatalan', 'Frekuensi Kasus'],
          report.reasons.map(([reason, count]) => [
            escapeHtml(reason),
            `<strong>${count}</strong> pesanan`
          ]),
          ''
        )
      : '<div class="card card--padded text-center"><p class="muted">Tidak ada pembatalan pesanan pada periode ini.</p></div>';

    reportContainer.innerHTML =
      kpiHtml +
      createReportSection(
        'Rincian Transaksi',
        createReportTable(
          ['Tanggal', 'Pesanan', 'Pembeli', 'Total', 'Pembayaran', 'Status'],
          transactionRows,
          'Belum ada transaksi pada periode ini.'
        )
      ) +
      createReportSection(
        'Variasi Bibit Terlaris',
        createReportTable(
          ['Jenis Bibit', 'Nomor Bak', 'Volume Terjual', 'Nilai Penjualan'],
          topProductRows,
          'Belum ada penjualan pada periode ini.'
        )
      ) +
      createReportSection(
        'Sisa Stok per Bak (Saat Ini)',
        createReportTable(
          ['Nomor Bak', 'Jenis Bibit', 'Ukuran', 'Stok Tersedia', 'Status'],
          stockRows,
          'Belum ada produk di kolam.'
        )
      ) +
      createReportSection('Rekap Alasan Pembatalan', reasonSectionContent);
  }

  function exportReportCsv() {
    if (!currentReportData || !currentReportData.orders.length) {
      alert('Tidak ada data transaksi untuk diekspor pada periode ini.');
      return;
    }

    const headers = [
      'ID Pesanan',
      'Tanggal',
      'Nama Pelanggan',
      'Metode',
      'Total Belanja (Rp)',
      'Status Bayar',
      'Status Pesanan'
    ];

    const rows = currentReportData.orders.map(order => {
      const customer = (appState.customers || []).find(c => c.id === order.customerId) || {};
      const safeName = (customer.name || 'Pelanggan').replace(/"/g, '""');
      const methodLabel = order.deliveryMethod === 'delivery' ? 'Diantar' : 'Ambil di Kolam';
      return [
        `"${order.id}"`,
        `"${order.createdAt ? order.createdAt.slice(0, 10) : ''}"`,
        `"${safeName}"`,
        `"${methodLabel}"`,
        order.total,
        `"${ordersApi.PAY_LABEL[order.paymentStatus] || order.paymentStatus}"`,
        `"${ordersApi.ORDER_LABEL[order.orderStatus] || order.orderStatus}"`
      ];
    });

    const csvContent =
      '\uFEFF' + [headers.join(','), ...rows.map(row => row.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan_penjualan_minacikal_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const printBtn = document.getElementById('btn-print-report');
  if (printBtn) {
    printBtn.addEventListener('click', () => globalWindow.print());
  }

  const exportBtn = document.getElementById('btn-export-csv');
  if (exportBtn) {
    exportBtn.addEventListener('click', exportReportCsv);
  }

  [presetSelect, fromInput, toInput].forEach(input => {
    if (input) input.addEventListener('change', renderReport);
  });

  renderReport();
})(window);
