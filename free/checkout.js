(function () {
  'use strict';

  const PLAN_DATA = {
    Pro: {
      priceMonthly: 19.9,
      priceAnnually: 16.9,
      details: [
        'Membership credits 4000/month',
        'Advanced model 50 uses/3 hrs',
        'Daily credits 30',
        'Free .store domain for 1 year',
      ],
    },
    Elite: {
      priceMonthly: 99,
      priceAnnually: 84.2,
      details: [
        'Membership credits 20000/month',
        'Advanced model 150 uses/3 hrs',
        'Daily credits 50',
        'Free .store domain for 1 year',
      ],
    },
    Ultra: {
      priceMonthly: 199,
      priceAnnually: 169.2,
      details: [
        'Membership credits 40000/month',
        'Unlimited use of high-quality models',
        'Daily credits 100',
        'Free .store domain for 1 year',
      ],
    },
  };

  const modalEl = document.getElementById('checkout-modal');
  const backBtn = document.getElementById('checkout-back');
  const planTitleEl = document.getElementById('checkout-plan-title');
  const billedEl = document.getElementById('checkout-billed');
  const billingDateEl = document.getElementById('checkout-billing-date');
  const billingPriceEl = document.getElementById('checkout-billing-price');
  const detailsToggle = document.getElementById('checkout-plan-details-toggle');
  const detailsList = document.getElementById('checkout-plan-details-list');
  const totalEl = document.getElementById('checkout-total');
  const subscribeBtn = document.getElementById('checkout-subscribe-btn');
  const successOverlay = document.getElementById('checkout-success-overlay');
  const successTitleEl = document.getElementById('checkout-success-title');

  const sparkleSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c0 4.5-2.5 7-7 7 4.5 0 7 2.5 7 7 0-4.5 2.5-7 7-7-4.5 0-7-2.5-7-7Z"></path></svg>';

  function fmtDate(d) {
    return d.toLocaleDateString('en-US', { year: 'numeric', month: '2-digit', day: '2-digit' }).split('/').reverse().join('-');
  }

  const subscribeHtml = subscribeBtn.innerHTML;
  let pendingOnSuccess = null;
  let pendingOnDismiss = null;
  let subscribing = false;

  function openCheckoutModal(planName, cycle, onSuccess, onDismiss) {
    const plan = PLAN_DATA[planName];
    if (!plan) return;

    pendingOnSuccess = onSuccess || null;
    pendingOnDismiss = onDismiss || null;
    subscribing = false;
    subscribeBtn.innerHTML = subscribeHtml;
    subscribeBtn.disabled = false;

    const price = cycle === 'annually' ? plan.priceAnnually : plan.priceMonthly;

    planTitleEl.textContent = 'Accio ' + planName + ' plan';
    billedEl.textContent = cycle === 'annually' ? 'Billed annually' : 'Billed monthly';
    billingDateEl.textContent = fmtDate(new Date());
    billingPriceEl.textContent = 'USD ' + price;
    totalEl.textContent = 'USD ' + price.toFixed(2);

    detailsList.innerHTML = plan.details.map((d) => '<li>' + sparkleSvg + ' ' + d + '</li>').join('');
    detailsList.hidden = true;
    detailsToggle.classList.remove('open');

    successOverlay.hidden = true;
    successTitleEl.textContent = "You're now on the " + planName + ' plan!';

    subscribeBtn.dataset.plan = planName;

    modalEl.classList.remove('closing');
    modalEl.hidden = false;
  }
  window.openCheckoutModal = openCheckoutModal;

  function closeCheckoutModal() {
    if (modalEl.hidden) return;
    modalEl.classList.add('closing');
    window.setTimeout(() => {
      modalEl.hidden = true;
      modalEl.classList.remove('closing');
    }, 180);
  }

  backBtn.addEventListener('click', () => {
    if (subscribing) return;
    const onDismiss = pendingOnDismiss;
    pendingOnSuccess = null;
    pendingOnDismiss = null;
    closeCheckoutModal();
    if (onDismiss) window.setTimeout(onDismiss, 200);
  });

  detailsToggle.addEventListener('click', () => {
    const willOpen = detailsList.hidden;
    detailsList.hidden = !willOpen;
    detailsToggle.classList.toggle('open', willOpen);
  });

  subscribeBtn.addEventListener('click', () => {
    if (subscribing) return;
    subscribing = true;
    const onSuccess = pendingOnSuccess;
    pendingOnSuccess = null;
    pendingOnDismiss = null;
    subscribeBtn.disabled = true;
    subscribeBtn.innerHTML = '<span class="btn-spin"></span>Processing…';

    // Authorise the card first, then celebrate.
    window.setTimeout(() => {
      successOverlay.hidden = false;
      window.setTimeout(() => {
        closeCheckoutModal();
        window.setTimeout(() => {
          if (typeof onSuccess === 'function') {
            onSuccess();
          } else if (typeof window.goToDomains === 'function') {
            window.goToDomains();
          }
        }, 200);
      }, 1600);
    }, 2000);
  });
})();
