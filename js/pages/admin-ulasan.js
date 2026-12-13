(function (globalWindow) {
  'use strict';

  const MinaCikal = globalWindow.MinaCikal;
  if (!MinaCikal.adminLayout.render('ulasan.html')) return;

  const format = MinaCikal.format;
  const escapeHtml = format.esc;

  const avgNumEl = document.getElementById('rating-avg-num');
  const starsVisualEl = document.getElementById('rating-stars-visual');
  const totalLabelEl = document.getElementById('rating-total-label');
  const barsContainerEl = document.getElementById('rating-bars-container');
  const tabsContainerEl = document.getElementById('review-tabs');
  const reviewCardsListEl = document.getElementById('review-cards-list');
  const reviewEmptyStateEl = document.getElementById('review-empty');

  let appState = MinaCikal.repo.loadState(true);
  let activeFilter = 'all';

  function getFilteredReviews(reviews) {
    const sorted = [...reviews].sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    );

    if (activeFilter === '5') return sorted.filter(review => review.rating === 5);
    if (activeFilter === '4') return sorted.filter(review => review.rating === 4);
    if (activeFilter === '3') return sorted.filter(review => review.rating === 3);
    if (activeFilter === 'low') return sorted.filter(review => review.rating <= 2);
    return sorted;
  }

  function renderRatingSummary(reviews) {
    const totalCount = reviews.length;
    const avgRating = totalCount ? MinaCikal.reviews.average(appState) : 0;

    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    reviews.forEach(review => {
      const star = Math.min(Math.max(Math.round(review.rating || 5), 1), 5);
      counts[star] = (counts[star] || 0) + 1;
    });

    if (avgNumEl) avgNumEl.textContent = avgRating.toFixed(1).replace('.', ',');
    if (starsVisualEl) starsVisualEl.innerHTML = MinaCikal.reviews.stars(Math.round(avgRating));
    if (totalLabelEl) totalLabelEl.textContent = `Dari total ${totalCount} ulasan pembeli`;

    if (barsContainerEl) {
      barsContainerEl.innerHTML = [5, 4, 3, 2, 1]
        .map(star => {
          const count = counts[star] || 0;
          const pct = totalCount ? Math.round((count / totalCount) * 100) : 0;
          return `
            <div class="review-bar-row">
              <span class="review-bar-label">${star} Bintang</span>
              <div class="review-bar-track">
                <div class="review-bar-fill" style="width: ${pct}%"></div>
              </div>
              <span class="muted review-bar-count">${count}</span>
            </div>`;
        })
        .join('');
    }

    if (tabsContainerEl) {
      const tabLabels = {
        all: `Semua (${totalCount})`,
        5: `5 Bintang (${counts[5]})`,
        4: `4 Bintang (${counts[4]})`,
        3: `3 Bintang (${counts[3]})`,
        low: `1-2 Bintang (${counts[2] + counts[1]})`
      };

      tabsContainerEl.querySelectorAll('[data-filter]').forEach(btn => {
        const filterKey = btn.dataset.filter;
        btn.classList.toggle('active', filterKey === activeFilter);
        if (tabLabels[filterKey]) {
          btn.textContent = tabLabels[filterKey];
        }
      });
    }
  }

  function buildReviewCardHtml(review, index) {
    const customer = (appState.customers || []).find(c => c.id === review.customerId) || {};
    const dateStr = format.dateLong(review.createdAt);
    const commentHtml = review.comment
      ? escapeHtml(review.comment)
      : '<span class="muted">Pelanggan tidak menyertakan komentar teks.</span>';

    const replySectionHtml = review.adminReply
      ? `<div class="admin-reply-box">
           <div class="flex-between">
             <strong class="admin-reply-author">Respon Resmi Mina Cikal</strong>
             <button type="button" class="btn btn--outline btn--xs" data-edit-reply="${index}">Edit</button>
           </div>
           <p class="admin-reply-text">${escapeHtml(review.adminReply)}</p>
         </div>`
      : `<div>
           <button type="button" class="btn btn--outline btn--sm" data-reply="${index}">
             + Berikan Respon Balasan
           </button>
         </div>`;

    return `
      <article class="card card--padded stack">
        <div class="admin-card-header-split">
          <div>
            <div class="rating-text-color">${MinaCikal.reviews.stars(review.rating)}</div>
            <strong class="stock-item-name">${escapeHtml(customer.name || 'Pelanggan')}</strong>
            <span class="muted small">
              Pesanan <a class="table-order-link" href="pesanan.html?id=${encodeURIComponent(review.orderId)}">${escapeHtml(review.orderId)}</a>
            </span>
          </div>
          <span class="muted small">${dateStr}</span>
        </div>

        <p class="review-card-comment">${commentHtml}</p>

        ${replySectionHtml}

        <div id="reply-form-${index}" class="reply-form-box stack" hidden>
          <div class="field">
            <label for="reply-text-${index}">Balasan dari Penjual</label>
            <textarea id="reply-text-${index}" rows="2" placeholder="Tuliskan apresiasi atau tanggapan untuk pembeli...">${escapeHtml(review.adminReply || '')}</textarea>
          </div>
          <div class="row-actions">
            <button type="button" class="btn btn--primary btn--sm" data-save-reply="${index}">Simpan Balasan</button>
            <button type="button" class="btn btn--secondary btn--sm" data-cancel-reply="${index}">Batal</button>
          </div>
        </div>
      </article>`;
  }

  function render() {
    appState = MinaCikal.repo.loadState(true);
    const reviews = appState.reviews || [];

    renderRatingSummary(reviews);
    const filtered = getFilteredReviews(reviews);

    if (!reviewCardsListEl) return;
    if (!filtered.length) {
      reviewCardsListEl.innerHTML = '';
      if (reviewEmptyStateEl) reviewEmptyStateEl.hidden = false;
      return;
    }

    if (reviewEmptyStateEl) reviewEmptyStateEl.hidden = true;
    reviewCardsListEl.innerHTML = filtered
      .map((review, index) => buildReviewCardHtml(review, index))
      .join('');
  }

  if (tabsContainerEl) {
    tabsContainerEl.addEventListener('click', event => {
      const btn = event.target.closest('[data-filter]');
      if (!btn) return;
      activeFilter = btn.dataset.filter;
      render();
    });
  }

  if (reviewCardsListEl) {
    reviewCardsListEl.addEventListener('click', event => {
      const targetBtn = event.target.closest('button');
      if (!targetBtn) return;

      const replyIdx = targetBtn.dataset.reply;
      const editIdx = targetBtn.dataset.editReply;
      const saveIdx = targetBtn.dataset.saveReply;
      const cancelIdx = targetBtn.dataset.cancelReply;

      if (replyIdx !== undefined || editIdx !== undefined) {
        const idx = replyIdx !== undefined ? replyIdx : editIdx;
        const replyForm = document.getElementById(`reply-form-${idx}`);
        if (replyForm) replyForm.hidden = false;
        return;
      }

      if (cancelIdx !== undefined) {
        const replyForm = document.getElementById(`reply-form-${cancelIdx}`);
        if (replyForm) replyForm.hidden = true;
        return;
      }

      if (saveIdx !== undefined) {
        const textarea = document.getElementById(`reply-text-${saveIdx}`);
        const replyText = textarea ? textarea.value.trim() : '';
        const filtered = getFilteredReviews(appState.reviews || []);
        const targetReview = filtered[Number(saveIdx)];

        if (targetReview) {
          const original = (appState.reviews || []).find(
            review =>
              review.orderId === targetReview.orderId &&
              review.customerId === targetReview.customerId
          );
          if (original) {
            original.adminReply = replyText;
            original.repliedAt = new Date().toISOString();
            MinaCikal.repo.saveState(appState);
            render();
          }
        }
      }
    });
  }

  render();
})(window);
