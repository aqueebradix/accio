(function () {
  'use strict';

  const modalEl = document.getElementById('pricing-modal');
  const closeBtn = document.getElementById('pricing-close');
  const cycleToggle = document.getElementById('pricing-cycle-toggle');
  const priceEls = document.querySelectorAll('.pricing-plan-amount[data-price-monthly]');
  const planBtns = document.querySelectorAll('.pricing-plan-cta[data-plan]');

  function getActiveCycle() {
    const activeBtn = cycleToggle.querySelector('.pricing-segment-btn.active');
    return activeBtn ? activeBtn.getAttribute('data-cycle') : 'monthly';
  }

  let pendingOnSuccess = null;
  let pendingOnDismiss = null;

  function openPricingModal(onSuccess, onDismiss) {
    pendingOnSuccess = onSuccess || null;
    pendingOnDismiss = onDismiss || null;
    modalEl.classList.remove('closing');
    modalEl.hidden = false;
  }
  window.openPricingModal = openPricingModal;

  function closePricingModal() {
    if (modalEl.hidden) return;
    modalEl.classList.add('closing');
    window.setTimeout(() => {
      modalEl.hidden = true;
      modalEl.classList.remove('closing');
    }, 180);
  }

  closeBtn.addEventListener('click', () => {
    const onDismiss = pendingOnDismiss;
    pendingOnSuccess = null;
    pendingOnDismiss = null;
    closePricingModal();
    if (onDismiss) window.setTimeout(onDismiss, 200);
  });

  cycleToggle.addEventListener('click', (e) => {
    const btn = e.target.closest('.pricing-segment-btn');
    if (!btn) return;
    cycleToggle.querySelectorAll('.pricing-segment-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const cycle = btn.getAttribute('data-cycle');
    priceEls.forEach((el) => {
      const price = el.getAttribute(cycle === 'annually' ? 'data-price-annually' : 'data-price-monthly');
      el.textContent = '$' + price;
    });
  });

  planBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const planName = btn.getAttribute('data-plan');
      const cycle = getActiveCycle();
      const onSuccess = pendingOnSuccess;
      const onDismiss = pendingOnDismiss;
      pendingOnSuccess = null;
      pendingOnDismiss = null;
      closePricingModal();
      if (typeof window.openCheckoutModal === 'function') window.openCheckoutModal(planName, cycle, onSuccess, onDismiss);
    });
  });
})();
