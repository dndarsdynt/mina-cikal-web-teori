(function (globalWindow) {
  'use strict';

  const MinaCikal = (globalWindow.MinaCikal = globalWindow.MinaCikal || {});
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;

  function startOfDay(dateObj) {
    return new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()).getTime();
  }

  function range(preset, nowMs, fromStr, toStr) {
    const referenceDate = new Date(nowMs);
    const todayStart = startOfDay(referenceDate);

    if (preset === 'today') return [todayStart, todayStart + ONE_DAY_MS];
    if (preset === '7d') return [todayStart - 6 * ONE_DAY_MS, todayStart + ONE_DAY_MS];
    if (preset === '30d') return [todayStart - 29 * ONE_DAY_MS, todayStart + ONE_DAY_MS];
    if (preset === 'month') {
      const monthStart = new Date(
        referenceDate.getFullYear(),
        referenceDate.getMonth(),
        1
      ).getTime();
      const monthEnd = new Date(
        referenceDate.getFullYear(),
        referenceDate.getMonth() + 1,
        1
      ).getTime();
      return [monthStart, monthEnd];
    }
    if (preset === 'custom') {
      const customStart = fromStr ? new Date(fromStr + 'T00:00:00').getTime() : 0;
      const customEnd = toStr ? new Date(toStr + 'T00:00:00').getTime() + ONE_DAY_MS : Infinity;
      return [customStart, customEnd];
    }
    return [0, Infinity];
  }

  function build(appState, fromMs, toMs) {
    const ordersInRange = (appState.orders || []).filter(order => {
      const createdTime = Date.parse(order.createdAt);
      return createdTime >= fromMs && createdTime < toMs;
    });

    const revenueOrders = ordersInRange.filter(
      order => order.paymentStatus === 'paid' && order.orderStatus !== 'cancelled'
    );
    const cancelledOrders = ordersInRange.filter(order => order.orderStatus === 'cancelled');

    const topProductMap = {};
    revenueOrders.forEach(order => {
      (order.items || []).forEach(item => {
        const key = `${item.type}|${item.bakNumber}`;
        if (!topProductMap[key]) {
          topProductMap[key] = {
            type: item.type,
            bakNumber: item.bakNumber,
            quantity: 0,
            revenue: 0
          };
        }
        topProductMap[key].quantity += item.quantity;
        topProductMap[key].revenue += item.subtotal;
      });
    });

    const reasonsMap = {};
    cancelledOrders.forEach(order => {
      const reason = order.cancellationReason || 'Tanpa alasan';
      reasonsMap[reason] = (reasonsMap[reason] || 0) + 1;
    });

    const revenue = revenueOrders.reduce((sum, order) => sum + order.total, 0);
    const completedCount = ordersInRange.filter(order => order.orderStatus === 'completed').length;
    const topProducts = Object.values(topProductMap).sort((a, b) => b.quantity - a.quantity);
    const reasons = Object.entries(reasonsMap).sort((a, b) => b[1] - a[1]);
    const stockList = [...(appState.products || [])].sort((a, b) => a.bakNumber - b.bakNumber);

    return {
      orders: ordersInRange,
      count: ordersInRange.length,
      revenue,
      completed: completedCount,
      cancelled: cancelledOrders,
      cancelledCount: cancelledOrders.length,
      top: topProducts,
      topProducts,
      reasons,
      stock: stockList
    };
  }

  MinaCikal.reports = {
    range,
    build
  };
})(window);
