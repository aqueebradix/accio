(function () {
  'use strict';

  /* =====================================================================
     Pricing — same rules as the paid flow: the first .store domain is free
     for year one, everything else is paid at the partner-sheet prices.
  ===================================================================== */
  const HERO = { tld: '.store', freeRenew: 55 };
  const TLDS = [
    { tld: '.com', price: 15, renewPrice: 16 },
    { tld: '.online', price: 35, renewPrice: 35 },
  ];
  const ALL_TLDS = [HERO.tld, ...TLDS.map((t) => t.tld)];

  const state = {
    hasRegisteredFirstDomain: false,
    isPaidPlan: false,
    lastBase: 'alex',
    domains: [],
    busy: false,
    savedCard: { brand: 'Visa', last4: '4242', expiry: '12/27' },
    profile: {
      first: 'Alex', last: 'Carter', email: 'alex.carter@example.com', phone: '+1 (512) 555-0142',
      address: '482 Maple Grove Drive', city: 'Austin', state: 'TX', postal: '78701', country: 'United States',
    },
  };

  /* ---------- Helpers ---------- */
  const $ = (id) => document.getElementById(id);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fmtMoney = (n) => '$' + (Math.round(n * 100) / 100).toString();
  const fmtDate = (d) => d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const isoDate = (d) => d.toISOString().slice(0, 10);
  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function h(tag, cls, html) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  const ICON_GLOBE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><line x1="3" y1="12" x2="21" y2="12"></line><path d="M12 3a13.5 13.5 0 0 1 0 18"></path><path d="M12 3a13.5 13.5 0 0 0 0 18"></path></svg>';
  const ICON_PLUG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22v-5"></path><path d="M9 8V2"></path><path d="M15 8V2"></path><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"></path></svg>';
  const ICON_CHEV = '<svg class="mcp-tool-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>';
  const ICON_SPARK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 9.2 8.6 2 9.3l5.5 4.7L5.8 21 12 17.3 18.2 21l-1.7-7 5.5-4.7-7.2-.7Z"></path></svg>';
  const ICON_CHECK ='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';

  /* ---------- Elements ---------- */
  const threadEl = $('mcp-thread');
  const scrollEl = $('mcp-scroll');
  const formEl = $('mcp-form');
  const inputEl = $('mcp-input');
  const sendBtn = $('mcp-send');

  /* ---------- Thread primitives ---------- */
  function scrollToBottom() { scrollEl.scrollTop = scrollEl.scrollHeight; }

  function setBusy(v) {
    state.busy = v;
    threadEl.classList.toggle('is-busy', v);
    sendBtn.disabled = v;
  }

  function hideChips() {
    document.querySelectorAll('.mcp-chips').forEach((c) => c.classList.add('is-used'));
  }

  function addUser(text) {
    const n = h('div', 'mcp-user mcp-in');
    n.textContent = text;
    threadEl.appendChild(n);
    hideChips();
    scrollToBottom();
  }

  function startAssistant() {
    const root = h('div', 'mcp-assistant mcp-in',
      '<div class="chat-agent-row"><span class="agent-avatar chat-agent-avatar">A</span><span class="chat-agent-name">Accio Assistant</span></div>' +
      '<div class="chat-body mcp-body"><div class="mcp-typing"><span></span><span></span><span></span></div></div>');
    threadEl.appendChild(root);
    scrollToBottom();
    return root.querySelector('.mcp-body');
  }

  function put(body, node) {
    const typing = body.querySelector('.mcp-typing');
    if (typing) typing.remove();
    node.classList.add('mcp-in');
    body.appendChild(node);
    scrollToBottom();
    return node;
  }

  const say = (body, html) => put(body, h('p', null, html));

  function chipsRow(body, labels) {
    const row = h('div', 'mcp-chips');
    labels.forEach((l) => {
      const b = h('button', 'mcp-chip');
      b.type = 'button';
      b.textContent = l;
      row.appendChild(b);
    });
    return put(body, row);
  }

  async function toolCall(body, { tool, args, request, response, status, ms }) {
    const wrap = h('div', 'mcp-tool');
    wrap.innerHTML =
      '<button type="button" class="mcp-tool-head" aria-expanded="false">' +
      ICON_PLUG +
      '<span class="mcp-tool-name">domains.' + tool + '</span>' +
      '<span class="mcp-tool-args">' + escapeHtml(args) + '</span>' +
      '<span class="mcp-tool-status"><span class="mcp-spinner"></span><span>Running…</span></span>' +
      ICON_CHEV +
      '</button>' +
      '<pre class="mcp-tool-detail">' + escapeHtml('// request\n' + request + '\n\n// response\n' + response) + '</pre>';
    put(body, wrap);
    const head = wrap.querySelector('.mcp-tool-head');
    head.addEventListener('click', () => {
      const open = wrap.classList.toggle('open');
      head.setAttribute('aria-expanded', String(open));
    });
    await sleep(ms);
    wrap.classList.add('done');
    wrap.querySelector('.mcp-tool-status').innerHTML = ICON_CHECK + '<span>' + escapeHtml(status) + '</span>';
  }

  /* ---------- Intent parsing ---------- */
  const STOP = new Set(('find search look looking for me a an the my domain domains name names please check register get want need i to buy store shop is are available ' +
    'availability can you could help with on of and new custom site website about called named like another different other more some').split(' '));
  const SEARCH_RE = /\b(find|search|look|check|register|buy|domain|domains|name|available|availability)\b|\.(store|com|online)\b/;
  const CONNECT_RE = /\b(connect|dns|point|link)\b/;
  const MORE_RE = /\b(another|different|other|more)\b/;
  const UPGRADE_RE = /\b(pro|upgrade|subscribe|paid plan|claim free)\b/;
  const CHATTER = new Set(['hi', 'hello', 'hey', 'thanks', 'thank', 'ok', 'okay', 'yes', 'no', 'sure', 'cool', 'great']);
  // A lone brand-like word ("milkfrother") is treated as a name to search; other chatter isn't.
  const isBareName = (t) => /^[a-z0-9-]{2,30}$/.test(t.trim()) && !CHATTER.has(t.trim());

  function parseQuery(raw) {
    const text = raw.toLowerCase();
    const dotted = text.match(/([a-z0-9][a-z0-9-]*)\.(store|com|online)\b/);
    if (dotted) return { base: dotted[1].slice(0, 30), typedTld: '.' + dotted[2], explicit: true };
    const words = text.replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter((w) => w && !STOP.has(w));
    const base = words.slice(0, 3).join('').replace(/^-+|-+$/g, '').slice(0, 30);
    return { base: base || 'alex', typedTld: null, explicit: !!base };
  }

  /* ---------- Domain options ---------- */
  // The free .store only unlocks once the user is on a paid plan, and only for their first domain.
  const freeEligible = () => state.isPaidPlan && !state.hasRegisteredFirstDomain;

  function buildOptions(base, typedTld) {
    const first = freeEligible();
    const storeOpt = (domain, extra) => Object.assign({
      domain, free: first, price: first ? 0 : HERO.freeRenew, renewPrice: HERO.freeRenew,
    }, extra);

    const hero = storeOpt(base + HERO.tld, { hero: true });

    const list = TLDS.map((t) => Object.assign({}, t));
    if (typedTld && typedTld !== HERO.tld && typedTld !== '.com') {
      const idx = list.findIndex((t) => t.tld === typedTld);
      if (idx > 0) list.unshift(list.splice(idx, 1)[0]);
    }
    const others = list.map((t) => ({ domain: base + t.tld, free: false, price: t.price, renewPrice: t.renewPrice }));
    ['get' + base, base + 'hq'].forEach((v) => others.push(storeOpt(v + HERO.tld)));
    return { hero, others };
  }

  const priceLabel = (o) => (o.free ? 'Free' : fmtMoney(o.price) + '/yr');

  function optionHtml(o) {
    const badge = o.free ? '<span class="free-badge">1<sup>st</sup> Year Free</span>' : '';
    const sub = o.free ? '<span class="price-sub">then ' + fmtMoney(o.renewPrice) + '/yr</span>' : '';
    return '<span class="mcp-radio"></span>' +
      '<span class="mcp-opt-main"><span class="mcp-opt-domain">' + o.domain + '</span>' + badge +
      (o.hero ? '<span class="mcp-opt-sub">Recommended</span>' : '') + '</span>' +
      '<span class="mcp-opt-price"><span class="price-main">' + priceLabel(o) + '</span>' + sub + '</span>';
  }

  /* ---------- Results card (select a domain) ---------- */
  function renderResults(base, typedTld) {
    const { hero, others } = buildOptions(base, typedTld);
    const all = [hero].concat(others);
    const card = h('div', 'mcp-card mcp-results');
    card.innerHTML =
      '<div class="mcp-card-head"><span class="mcp-card-icon">' + ICON_GLOBE + '</span>' +
      '<div><p class="mcp-card-title">Domain results for “' + base + '”</p>' +
      '<p class="mcp-card-sub">' + all.length + ' available · prices are per year</p></div></div>' +
      '<div class="mcp-options" role="radiogroup" aria-label="Domain options"></div>' +
      '<div class="mcp-card-foot"><p class="mcp-foot-text">Select a domain to continue</p>' +
      '<div class="mcp-card-actions"><button type="button" class="btn-black" disabled>Register</button></div></div>';

    const optsEl = card.querySelector('.mcp-options');
    const footText = card.querySelector('.mcp-foot-text');
    const registerBtn = card.querySelector('.btn-black');
    let selected = null;

    all.forEach((o) => {
      const btn = h('button', 'mcp-opt' + (o.hero ? ' hero' : ''), optionHtml(o));
      btn.type = 'button';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', 'false');
      btn.addEventListener('click', () => {
        selected = o;
        optsEl.querySelectorAll('.mcp-opt').forEach((b) => {
          b.classList.remove('selected');
          b.setAttribute('aria-checked', 'false');
        });
        btn.classList.add('selected');
        btn.setAttribute('aria-checked', 'true');
        footText.innerHTML = 'Selected: <strong>' + o.domain + '</strong> · ' + priceLabel(o);
        registerBtn.disabled = false;
        registerBtn.textContent = 'Register ' + o.domain;
      });
      optsEl.appendChild(btn);
      if (o.hero && !state.isPaidPlan) optsEl.appendChild(renderUpsell(base));
    });

    registerBtn.addEventListener('click', () => {
      if (!selected || state.busy) return;
      startRegistration(card, selected);
    });
    return card;
  }

  // Shown under the recommended .store while the user is still on the free plan.
  function renderUpsell(base) {
    const n = h('div', 'mcp-upsell',
      '<span class="mcp-upsell-icon">' + ICON_SPARK + '</span>' +
      '<p class="mcp-upsell-text"><strong>' + base + '.store is free with any paid plan.</strong> Claim it at no cost for your first year.</p>' +
      '<button type="button" class="btn-green">Claim free with Pro</button>');
    n.querySelector('.btn-green').addEventListener('click', () => {
      if (state.busy) return;
      startUpgrade(base, null);
    });
    return n;
  }

  function lockResults(card, text) {
    card.classList.add('is-locked');
    const foot = card.querySelector('.mcp-card-foot');
    if (foot) foot.innerHTML = '<p class="mcp-foot-text">' + text + '</p>';
  }

  function lockAllResults() {
    document.querySelectorAll('.mcp-results:not(.is-locked)').forEach((c) => {
      c.classList.add('is-stale');
      lockResults(c, 'Pricing has changed since this search — ask me to search again for current prices.');
    });
  }

  /* ---------- Search flow ---------- */
  async function runSearch(parsed) {
    const { base, typedTld } = parsed;
    const first = freeEligible();
    state.lastBase = base;
    const body = startAssistant();
    await sleep(450);
    await toolCall(body, {
      tool: 'search_domains',
      args: '"' + base + '"',
      request: 'search_domains({\n  query: "' + base + '",\n  tlds: [".store", ".com", ".online"],\n  variations: true\n})',
      response: '{\n  available: 5,\n  recommended: "' + base + '.store",\n  first_year_free: ' + first + '\n}',
      status: 'Found 5 options',
      ms: 1000,
    });
    if (first) {
      say(body, 'Good news — <strong>' + base + '.store</strong> is available, and with your Pro plan your first domain is <strong>free for the first year</strong>. Here are all 5 options:');
    } else if (!state.isPaidPlan) {
      say(body, '<strong>' + base + '.store</strong> is available. Here are 5 options for <strong>' + base + '</strong> — and the first <code>.store</code> is free with any paid plan:');
    } else {
      say(body, '<strong>' + base + '.store</strong> is available. Here are 5 options for <strong>' + base + '</strong>:');
    }
    put(body, renderResults(base, typedTld));
    say(body, 'Pick the one you like and I\'ll take it from there.');
    chipsRow(body, ['Search a different name']);
  }

  /* ---------- Registration flow ---------- */
  async function startRegistration(card, opt, userText) {
    state.busy = true; // reserve synchronously so a double click can't start two flows
    if (card) lockResults(card, 'Selected: <strong>' + opt.domain + '</strong> · ' + priceLabel(opt));
    setBusy(true);
    addUser(userText || 'Register ' + opt.domain);
    const body = startAssistant();
    await sleep(450);
    await toolCall(body, {
      tool: 'prepare_registration',
      args: '"' + opt.domain + '"',
      request: 'prepare_registration({ domain: "' + opt.domain + '" })',
      response: '{\n  registrant: "' + state.profile.first + ' ' + state.profile.last + '",\n  source: "accio_profile",\n  whois_privacy: true,\n  total_due: ' + opt.price + '\n}',
      status: 'Profile loaded',
      ms: 800,
    });
    say(body, 'I\'ve pre-filled the registrant details from your Accio profile. Check them over, then confirm to register <strong>' + opt.domain + '</strong>.');
    put(body, renderRegistrantCard(opt));
    setBusy(false);
  }

  function renderRegistrantCard(opt) {
    const p = Object.assign({}, state.profile);
    const card = h('div', 'mcp-card mcp-reg-card');
    const chip = opt.free
      ? '<span class="price-chip">1<sup>st</sup> Year Free</span>'
      : '<span class="price-chip paid">' + fmtMoney(opt.price) + '/yr</span>';
    const confirmLabel = opt.free ? 'Register domain' : 'Pay & Register — ' + fmtMoney(opt.price);
    const footNote = opt.free ? 'No charge today — first year is on us' : 'Total due today: <strong>' + fmtMoney(opt.price) + '</strong>';

    card.innerHTML =
      '<div class="mcp-reg-top"><div><p class="mcp-reg-label">Registering</p><p class="mcp-reg-domain">' + opt.domain + '</p></div>' + chip + '</div>' +
      '<div class="mcp-reg-sec"><span class="mcp-reg-label">Registrant details</span><button type="button" class="mcp-link-btn">Edit</button></div>' +
      '<div class="mcp-reg-summary"></div>' +
      '<div class="mcp-reg-edit">' +
        field('first', 'First name', p.first) + field('last', 'Last name', p.last) +
        field('email', 'Email', p.email) + field('phone', 'Phone', p.phone) +
        field('address', 'Address', p.address, true) +
        field('city', 'City', p.city) + field('state', 'State / Region', p.state) +
        field('postal', 'Postal code', p.postal) +
        '<label>Country<select data-f="country">' +
        ['United States', 'Canada', 'United Kingdom', 'Australia', 'Other'].map((c) => '<option' + (c === p.country ? ' selected' : '') + '>' + c + '</option>').join('') +
        '</select></label>' +
      '</div>' +
      '<label class="mcp-consent"><input type="checkbox" checked><span>I agree to create a domain account with Accio and accept their <a href="#" target="_blank" rel="noopener">legal terms</a>.</span></label>' +
      '<div class="mcp-card-foot"><p class="mcp-foot-text">' + footNote + '</p>' +
      '<div class="mcp-card-actions"><button type="button" class="btn-ghost" data-act="cancel">Cancel</button>' +
      '<button type="button" class="btn-black" data-act="confirm">' + confirmLabel + '</button></div></div>';

    const summaryEl = card.querySelector('.mcp-reg-summary');
    const editBtn = card.querySelector('.mcp-link-btn');
    const consent = card.querySelector('.mcp-consent input');
    const confirmBtn = card.querySelector('[data-act="confirm"]');

    function renderSummary() {
      summaryEl.innerHTML =
        row('Name', p.first + ' ' + p.last) + row('Email', p.email) + row('Phone', p.phone) +
        row('Address', p.address + ', ' + p.city + ', ' + p.state + ' ' + p.postal + ', ' + p.country);
    }
    renderSummary();

    editBtn.addEventListener('click', () => {
      const editing = card.classList.toggle('editing');
      if (!editing) {
        card.querySelectorAll('[data-f]').forEach((el) => { p[el.dataset.f] = el.value.trim() || p[el.dataset.f]; });
        Object.assign(state.profile, p);
        renderSummary();
      }
      editBtn.textContent = editing ? 'Done' : 'Edit';
    });

    consent.addEventListener('change', () => { confirmBtn.disabled = !consent.checked; });

    card.querySelector('[data-act="cancel"]').addEventListener('click', () => {
      if (state.busy) return;
      lockRegistrant(card, 'Cancelled — nothing was charged.');
      addUser('Cancel');
      respondCancelled();
    });

    confirmBtn.addEventListener('click', () => {
      if (state.busy || !consent.checked) return;
      if (card.classList.contains('editing')) editBtn.click();
      if (opt.free) {
        lockRegistrant(card, 'Confirmed — registering…');
        finishRegistration(opt, false);
      } else {
        openPayment({
          amount: opt.price,
          description: 'Domain registration for ' + opt.domain,
          onPay: () => {
            const cardInfo = currentCard();
            lockRegistrant(card, 'Paid ' + fmtMoney(opt.price) + ' — registering…');
            finishRegistration(opt, true, cardInfo);
          },
        });
      }
    });
    return card;
  }

  function field(key, label, value, wide) {
    return '<label' + (wide ? ' class="wide"' : '') + '>' + label + '<input type="text" data-f="' + key + '" value="' + escapeHtml(value) + '"></label>';
  }
  function row(label, value) {
    return '<div class="mcp-reg-row"><span>' + label + '</span><span>' + escapeHtml(value) + '</span></div>';
  }

  function lockRegistrant(card, text) {
    card.classList.add('is-locked');
    card.querySelector('.mcp-card-foot').innerHTML = '<p class="mcp-foot-text">' + text + '</p>';
  }

  async function respondCancelled() {
    setBusy(true);
    const body = startAssistant();
    await sleep(450);
    say(body, 'No problem — nothing was charged. Want to try a different name?');
    chipsRow(body, ['Search a different name']);
    setBusy(false);
  }

  async function finishRegistration(opt, paid, cardInfo) {
    setBusy(true);
    addUser(paid ? 'Confirm and pay ' + fmtMoney(opt.price) : 'Confirm registration');
    const body = startAssistant();
    await sleep(450);

    const expiry = new Date();
    expiry.setFullYear(expiry.getFullYear() + 1);
    await toolCall(body, {
      tool: 'register_domain',
      args: '"' + opt.domain + '", years: 1',
      request: 'register_domain({\n  domain: "' + opt.domain + '",\n  years: 1,\n  payment: "' + (paid ? 'card_' + cardInfo.last4 : 'first_year_free') + '"\n})',
      response: '{\n  status: "registered",\n  domain: "' + opt.domain + '",\n  expires: "' + isoDate(expiry) + '"\n}',
      status: 'Registered',
      ms: 1300,
    });

    const rec = {
      domain: opt.domain, expiry, renewPrice: opt.renewPrice,
      primary: state.domains.length === 0, connected: false,
    };
    state.domains.push(rec);
    state.hasRegisteredFirstDomain = true;
    lockAllResults();

    say(body, 'Done — <strong>' + opt.domain + '</strong> is yours for the next year' + (paid ? ' (paid ' + fmtMoney(opt.price) + ' with ' + cardInfo.brand + ' •••• ' + cardInfo.last4 + ')' : '') + '.');
    put(body, renderDomainCard(rec));
    say(body, 'It\'s registered but not pointing anywhere yet. Want me to connect it to your Shopify store?');
    chipsRow(body, ['Connect it to my Shopify store', 'Find another domain']);
    setBusy(false);
  }

  function renderDomainCard(rec) {
    const card = h('div', 'mcp-card mcp-domain-card');
    card.innerHTML =
      '<div class="mcp-domain-row"><span class="mcp-card-icon">' + ICON_GLOBE + '</span><div>' +
      '<p class="mcp-domain-name">' + rec.domain + ' <span class="status-badge active">Active</span>' + (rec.primary ? ' <span class="status-badge">Primary</span>' : '') + '</p>' +
      '<p class="mcp-domain-meta">Expires ' + fmtDate(rec.expiry) + ' · Renews at ' + fmtMoney(rec.renewPrice) + '/yr · Auto-renew on</p></div></div>';
    return card;
  }

  /* ---------- Upgrade flow (free plan -> paid plan) ---------- */
  // Caller has already set busy and posted the user's message.
  async function upgradeFlow(base) {
    const body = startAssistant();
    await sleep(550);
    say(body, 'Free domains come with any paid Accio plan. Pick a plan and I\'ll pick up right where we left off — <strong>' + base + '.store</strong> will be waiting.');
    await sleep(900);
    window.openPricingModal(() => onUpgraded(base), () => onUpgradeDismissed(base));
  }

  // Button entry point (nudge card / results callout).
  function startUpgrade(base, nudgeEl) {
    if (state.busy) return;
    setBusy(true);
    if (nudgeEl) nudgeEl.classList.add('is-used');
    addUser('Claim ' + base + '.store free with Pro');
    upgradeFlow(base).finally(() => setBusy(false));
  }

  async function onUpgraded(base) {
    setBusy(true);
    state.isPaidPlan = true;
    lockAllResults();
    const body = startAssistant();
    await sleep(700);
    say(body, 'You\'re on <strong>Pro</strong> now — your first <code>.store</code> domain is free for the first year, and your card is saved for anything else. Here are your options for <strong>' + base + '</strong>:');
    put(body, renderResults(base, null));
    chipsRow(body, ['Search a different name']);
    setBusy(false);
  }

  async function onUpgradeDismissed(base) {
    const nudge = $('mcp-nudge');
    if (nudge) nudge.classList.remove('is-used');
    setBusy(true);
    const body = startAssistant();
    await sleep(500);
    say(body, 'No problem — <strong>' + base + '.store</strong> stays available. Want to give it another go?');
    chipsRow(body, ['Claim free with Pro', 'Search other domains']);
    setBusy(false);
  }

  /* ---------- Connect-to-store flow ---------- */
  function lastDomain() { return state.domains[state.domains.length - 1] || null; }

  async function connectFlow(rec) {
    setBusy(true);
    const body = startAssistant();
    await sleep(450);

    if (rec.connected) {
      say(body, '<strong>' + rec.domain + '</strong> is already connected — the DNS records are in place. Verifying in Shopify can take up to 48 hours.');
      chipsRow(body, ['Find another domain']);
      setBusy(false);
      return;
    }

    await toolCall(body, {
      tool: 'get_dns_records',
      args: '"' + rec.domain + '", target: "shopify"',
      request: 'get_dns_records({\n  domain: "' + rec.domain + '",\n  target: "shopify"\n})',
      response: '{ records: 3 }',
      status: '3 records',
      ms: 900,
    });
    say(body, 'To point <strong>' + rec.domain + '</strong> at <strong>reeieh-11.myshopify.com</strong> you need these three DNS records. I can add them for you:');
    put(body, renderDnsCard(rec));
    setBusy(false);
  }

  function renderDnsCard(rec) {
    const token = 'accio-verify=' + Math.random().toString(36).slice(2, 10);
    const records = [
      ['A', '@', '192.0.2.1'],
      ['CNAME', 'www', 'connect.acciowork.com'],
      ['TXT', '_accio-verify', token],
    ];
    const card = h('div', 'mcp-card mcp-dns-card');
    card.innerHTML =
      '<div class="mcp-card-head"><span class="mcp-card-icon">' + ICON_GLOBE + '</span><div><p class="mcp-card-title">DNS records for ' + rec.domain + '</p>' +
      '<p class="mcp-card-sub">Starting point — Shopify may ask for slightly different values</p></div></div>' +
      '<div class="mcp-dns-head"><span>Type</span><span>Name</span><span>Value</span><span></span></div>' +
      records.map((r) => '<div class="mcp-dns-row"><strong>' + r[0] + '</strong><span>' + r[1] + '</span><span class="mono" title="' + escapeHtml(r[2]) + '">' + escapeHtml(r[2]) + '</span><span class="mcp-dns-state">Not added</span></div>').join('') +
      '<div class="mcp-card-foot"><p class="mcp-foot-text">3 records to add</p><div class="mcp-card-actions"><button type="button" class="btn-black">Add records for me</button></div></div>';

    card.querySelector('.btn-black').addEventListener('click', () => {
      if (state.busy) return;
      applyDns(card, rec);
    });
    return card;
  }

  async function applyDns(card, rec) {
    setBusy(true);
    card.querySelector('.mcp-card-foot').innerHTML = '<p class="mcp-foot-text">Adding records…</p>';
    addUser('Add the records for me');
    const body = startAssistant();
    await sleep(450);
    await toolCall(body, {
      tool: 'update_dns_records',
      args: '"' + rec.domain + '", records: 3',
      request: 'update_dns_records({\n  domain: "' + rec.domain + '",\n  records: 3\n})',
      response: '{\n  applied: 3,\n  propagation: "up to 48h"\n}',
      status: '3 records added',
      ms: 1100,
    });
    rec.connected = true;
    card.classList.add('applied');
    card.querySelectorAll('.mcp-dns-state').forEach((s) => { s.textContent = 'Added'; });
    card.querySelector('.mcp-card-foot').innerHTML = '<p class="mcp-foot-text">All 3 records are live on your DNS.</p>';

    say(body, 'All three records are live. One last step on the Shopify side — propagation can take up to 48 hours:');
    put(body, h('ol', 'mcp-steps',
      '<li>In your Shopify admin, go to <strong>Settings → Domains</strong>.</li>' +
      '<li>Click <strong>Connect existing domain</strong> and enter <code>' + rec.domain + '</code>.</li>' +
      '<li>Click <strong>Verify connection</strong>.</li>'));
    chipsRow(body, ['Find another domain']);
    setBusy(false);
  }

  /* ---------- Conversation router ---------- */
  async function respond(text) {
    setBusy(true);
    try {
      const t = text.toLowerCase();
      const parsed = parseQuery(text);
      if (UPGRADE_RE.test(t)) {
        if (state.isPaidPlan) await alreadyPaid();
        else await upgradeFlow(state.lastBase);
      } else if (CONNECT_RE.test(t) && lastDomain()) {
        await connectFlow(lastDomain());
      } else if (MORE_RE.test(t) && !parsed.explicit) {
        await askName();
      } else if (SEARCH_RE.test(t) || isBareName(t)) {
        await runSearch(parsed);
      } else {
        await fallback();
      }
    } finally {
      setBusy(false);
    }
  }

  async function alreadyPaid() {
    const body = startAssistant();
    await sleep(450);
    say(body, 'You\'re already on a paid plan, so your first <code>.store</code> domain is free. Want me to search for a name?');
    chipsRow(body, ['Search other domains']);
  }

  async function askName() {
    const body = startAssistant();
    await sleep(450);
    say(body, 'Sure — what name or keyword should I search for? You can also type a full address like <code>mybrand.store</code>.');
  }

  async function fallback() {
    const body = startAssistant();
    await sleep(450);
    say(body, 'I can search, register and connect domains for you right here. Try one of these, or tell me a name you have in mind:');
    chipsRow(body, ['Find a domain for my store', 'Check alex.store']);
  }

  function send(text) {
    text = text.trim();
    if (!text || state.busy) return;
    addUser(text);
    respond(text);
  }

  /* ---------- Composer ---------- */
  function autosize() {
    inputEl.style.height = 'auto';
    inputEl.style.height = Math.min(inputEl.scrollHeight, 140) + 'px';
  }
  inputEl.addEventListener('input', autosize);
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      formEl.requestSubmit();
    }
  });
  formEl.addEventListener('submit', (e) => {
    e.preventDefault();
    if (state.busy || !inputEl.value.trim()) return;
    const text = inputEl.value;
    inputEl.value = '';
    autosize();
    send(text);
  });

  threadEl.addEventListener('click', (e) => {
    const chip = e.target.closest('.mcp-chip');
    if (chip) send(chip.textContent);
    const nudge = e.target.closest('[data-nudge]');
    if (nudge) handleNudge(nudge);
  });

  function handleNudge(btn) {
    if (state.busy) return;
    if (btn.dataset.nudge === 'claim') {
      startUpgrade('alex', btn.closest('.mcp-nudge'));
    } else {
      send('Search other domains');
    }
  }

  /* ---------- Payment popup ---------- */
  const modalEl = $('payment-modal');
  const payBtn = $('invoice-pay');
  let pendingPay = null;
  let processing = false;

  function currentCard() {
    if (state.isPaidPlan) return { brand: state.savedCard.brand, last4: state.savedCard.last4 };
    const digits = $('invoice-card-number').value.replace(/\D/g, '');
    const brand = digits.startsWith('4') ? 'Visa' : digits.startsWith('5') ? 'Mastercard' : 'Card';
    return { brand, last4: digits.slice(-4) || '0000' };
  }

  function openPayment({ amount, description, onPay }) {
    pendingPay = onPay;
    processing = false;
    payBtn.className = 'btn-black';
    payBtn.disabled = false;
    payBtn.textContent = 'Pay now';
    $('invoice-amount').textContent = fmtMoney(amount);
    $('invoice-desc').textContent = description;
    $('invoice-number').textContent = 'ORD-' + Math.floor(100000 + Math.random() * 900000);
    // Free-plan users have no card on file yet, so they enter one; subscribers see their saved card.
    const hasSavedCard = state.isPaidPlan;
    $('invoice-pm-saved').hidden = !hasSavedCard;
    $('invoice-pm-form').hidden = hasSavedCard;
    $('invoice-pm-label').textContent = hasSavedCard ? 'Paying with' : 'Add a card to pay with';
    if (hasSavedCard) {
      $('invoice-pm-brand').textContent = state.savedCard.brand;
      $('invoice-pm-number').textContent = '•••• ' + state.savedCard.last4;
      $('invoice-pm-expiry').textContent = 'Expires ' + state.savedCard.expiry;
    }
    modalEl.classList.remove('closing');
    modalEl.hidden = false;
  }

  function closePayment(after) {
    if (modalEl.hidden) return;
    modalEl.classList.add('closing');
    window.setTimeout(() => {
      modalEl.hidden = true;
      modalEl.classList.remove('closing');
      if (after) after();
    }, 200);
  }

  payBtn.addEventListener('click', async () => {
    if (processing || !pendingPay) return;
    processing = true;
    const fn = pendingPay;
    payBtn.classList.add('is-processing');
    payBtn.innerHTML = '<span class="btn-spin"></span>Processing payment…';
    await sleep(2000);
    payBtn.classList.remove('is-processing');
    payBtn.classList.add('is-success');
    payBtn.innerHTML = ICON_CHECK + 'Payment successful';
    await sleep(800);
    pendingPay = null;
    closePayment(() => { processing = false; fn(); });
  });
  $('payment-close').addEventListener('click', () => {
    if (processing) return;
    pendingPay = null;
    closePayment();
  });

  /* ---------- Sidebar navigation (placeholder tabs, like the other flows) ---------- */
  const navItems = document.querySelectorAll('.nav-item');
  const taskItem = $('task-shopify-setup');
  const chatView = $('chat-view');
  const genericView = $('generic-view');
  const topbarTitleEl = $('topbar-title');
  const TITLES = {
    'new-task': 'New task', agents: 'Agents', plugins: 'Plugins', scheduled: 'Scheduled Tasks',
    channels: 'Channels', mobile: 'Mobile', knowledge: 'Knowledge Base',
  };

  function showTab(tab) {
    navItems.forEach((el) => el.classList.remove('active'));
    taskItem.classList.remove('active');
    chatView.hidden = tab !== 'chat';
    genericView.hidden = tab === 'chat';
    topbarTitleEl.hidden = tab !== 'chat';
    if (tab === 'chat') {
      taskItem.classList.add('active');
      topbarTitleEl.textContent = 'Shopify store setup';
      scrollToBottom();
    } else {
      navItems.forEach((el) => { if (el.dataset.tab === tab) el.classList.add('active'); });
      $('generic-title').textContent = TITLES[tab] || '';
    }
  }
  navItems.forEach((item) => item.addEventListener('click', () => showTab(item.dataset.tab)));
  taskItem.addEventListener('click', () => showTab('chat'));

  showTab('chat');
  scrollEl.style.scrollBehavior = 'auto';
  scrollToBottom();
  scrollEl.style.scrollBehavior = '';
})();
