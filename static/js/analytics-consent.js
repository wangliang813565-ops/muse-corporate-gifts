/* Load each measurement service only after the visitor selects its purpose. */
(function () {
  'use strict';
  var panel = document.getElementById('analytics-notice');
  if (!panel || location.hostname !== 'gifts.aimuse.ae') return;
  var id = panel.dataset.measurementId;
  if (!/^G-[A-Z0-9]+$/.test(id)) return;
  var key = 'muse-gifts-analytics-consent-v1';
  var duration = 180 * 24 * 60 * 60 * 1000;
  var loaded = false;
  var adsEnabled = false;
  var pixelInitialized = false;
  var sharedViewReported = false;
  // Static public labels only. Do not forward query strings or user-supplied values.
  function campaignLabels() {
    if (location.search === '?muse_qa=access-check') {
      return {debug_mode:true, traffic_type:'muse_qa', campaign_source:'muse_qa',
        campaign_medium:'qa', campaign_name:'access_check', page_title:'MUSE QA | Gifts'};
    }
    var query = new URLSearchParams(location.search);
    var fields = ['utm_source', 'utm_medium', 'utm_campaign'];
    var allowed = [
      ['linkedin', 'social', 'tech_approval'],
      ['instagram', 'social', 'gift_selection'],
      ['facebook', 'social', 'gift_selection'],
      ['youtube', 'video', 'tech_approval'],
      ['partner', 'referral', 'gift_brief'],
      ['chatgpt', 'paid', 'corporate_employee_gifts'],
      ['chatgpt', 'paid', 'gcc_cafe_cups'],
      ['chatgpt', 'paid', 'gcc_china_sourcing']
    ];
    var row = allowed.find(function (values) {
      return fields.every(function (field, i) {
        return query.getAll(field).length === 1 && query.get(field) === values[i];
      });
    });
    if (!row) return {};
    var labels = {campaign_source:row[0], campaign_medium:row[1], campaign_name:row[2]};
    // Match only the published public link. Never pass through arbitrary UTM values.
    if (row[0] === 'facebook' && row[1] === 'social' && row[2] === 'gift_selection' &&
        /^\/(?:ar\/)?guides\/corporate-gift-sets-dubai\/$/.test(location.pathname) &&
        query.getAll('utm_content').length === 1 && query.get('utm_content') === 'uae_gifts_sets') {
      labels.campaign_content = 'uae_gifts_sets';
    }
    return labels;
  }
  function catalogueEvent(name) {
    if (!loaded || window['ga-disable-' + id]) return;
    try {
      window.gtag('event', name, {send_to:id, page_location:location.origin + location.pathname});
    } catch (_) { /* A missing tag must not affect sharing. */ }
  }
  // A card entry is a document load at a valid card, not a unique recipient.
  // Never relay the fragment. Exclude same-site language switches and internal navigation.
  function externalEntry() {
    try { return !document.referrer || new URL(document.referrer).origin !== location.origin; }
    catch (_) { return false; }
  }
  function atCardEntry() {
    if (!location.hash.startsWith('#card-')) return false;
    var card = document.getElementById(location.hash.slice(1));
    if (!card || !card.matches('#greetings .gc-card')) return false;
    return externalEntry();
  }
  // The static link is identical for every reader. An opening is not a unique visitor.
  var teamShare = document.querySelector('[data-team-url]');
  var teamEntry = teamShare && ['#team-guide','#example-80','#packing-list'].includes(location.hash) &&
    teamShare.dataset.teamUrl === location.origin + location.pathname + location.hash &&
    externalEntry() ? location.hash : null;
  if (teamShare) {
    document.addEventListener('gift-team-copy', function () { catalogueEvent('gift_guide_link_copy'); });
    document.addEventListener('gift-team-handoff', function () { catalogueEvent('gift_guide_handoff'); });
  }
  var cardEntry = atCardEntry() ? location.hash : null;
  document.addEventListener('gift-card-link-copied', function () { catalogueEvent('gift_card_link_copy'); });
  document.addEventListener('gift-card-handoff', function () { catalogueEvent('gift_card_handoff'); });
  function sharedView() {
    if (!loaded || sharedViewReported || !document.querySelector('[data-shared-items] [data-shared-pick]')) return;
    if (document.querySelector('[data-shared-board][data-internal-comparison]')) return;
    sharedViewReported = true;
    catalogueEvent('gift_shortlist_view');
  }
  document.addEventListener('gift-shortlist-viewed', sharedView);
  document.addEventListener('gift-shortlist-copied', function () { catalogueEvent('gift_shortlist_copy'); });
  document.addEventListener('gift-item-link-copied', function () { catalogueEvent('gift_item_link_copy'); });
  document.addEventListener('gift-share-handoff', function () { catalogueEvent('gift_share_handoff'); });
  document.addEventListener('gift-shared-pick-added', function () { catalogueEvent('gift_shared_add'); });
  // Report the action only. Never pass clipboard text, sample state or a URL fragment.
  document.addEventListener('gift-review-start', function () { catalogueEvent('gift_review_start'); });
  document.addEventListener('gift-review-link', function () { catalogueEvent('gift_review_link_copy'); });
  document.addEventListener('gift-review-open', function () { catalogueEvent('gift_review_items_copy'); });
  var settings = document.querySelector('[data-analytics-settings]');
  function readChoice() {
    try {
      var item = JSON.parse(localStorage.getItem(key));
      return item && Date.now() - item.at < duration && ['granted', 'analytics_and_ads', 'denied'].includes(item.value) ? item.value : null;
    } catch (_) { return null; }
  }
  function clearAnalyticsCookies() {
    document.cookie.split(';').forEach(function (part) {
      var name = part.trim().split('=')[0];
      if (name !== '_ga' && name.indexOf('_ga_') !== 0) return;
      document.cookie = name + '=; Max-Age=0; Path=/; SameSite=Lax; Secure';
      document.cookie = name + '=; Max-Age=0; Path=/; Domain=gifts.aimuse.ae; SameSite=Lax; Secure';
    });
  }
  function start() {
    if (loaded) return;
    loaded = true;
    window['ga-disable-' + id] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', {analytics_storage:'denied', ad_storage:'denied', ad_user_data:'denied', ad_personalization:'denied'});
    window.gtag('consent', 'update', {analytics_storage:'granted'});
    window.gtag('js', new Date());
    var referrer = '';
    try { referrer = document.referrer ? new URL(document.referrer).origin + '/' : ''; } catch (_) {}
    window.gtag('config', id, Object.assign({
      page_location: location.origin + location.pathname,
      page_referrer: referrer,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_domain: 'gifts.aimuse.ae',
      cookie_expires: 15552000,
      cookie_update: false
    }, campaignLabels()));
    sharedView();
    if (cardEntry && location.hash === cardEntry && atCardEntry()) catalogueEvent('gift_card_entry');
    if (teamEntry && location.hash === teamEntry) catalogueEvent('gift_guide_entry');
    var script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
    document.head.appendChild(script);
  }
  function setAdsConsent(allow) {
    if (adsEnabled === allow || !panel.dataset.adsPixelId) return;
    adsEnabled = allow;
    if (!allow) {
      window.oaiq('consent', false);
      return;
    }
    if (!window.oaiq) {
      var queue = function () { queue.q.push(arguments); };
      queue.q = [];
      window.oaiq = queue;
      var script = document.createElement('script');
      script.async = true;
      script.src = 'https://bzrcdn.openai.com/sdk/oaiq.min.js';
      document.head.appendChild(script);
    }
    window.oaiq('consent', true);
    if (!pixelInitialized) {
      window.oaiq('init', {pixelId: panel.dataset.adsPixelId});
      pixelInitialized = true;
    }
  }
  // Only these public campaign labels can appear in a visitor's WhatsApp draft.
  function updateEnquiryReference(allow) {
    var campaigns = {corporate_employee_gifts: 'CG-GIFTS', gcc_cafe_cups: 'CG-CUPS', gcc_china_sourcing: 'CG-SOURCING'};
    var query = new URLSearchParams(location.search);
    var incoming = query.get('utm_campaign');
    var source = '';
    var sourceKey = 'muse-gifts-enquiry-campaign';
    if (allow && campaignLabels().campaign_medium === 'paid' && Object.hasOwn(campaigns, incoming)) {
      source = campaigns[incoming];
      try { sessionStorage.setItem(sourceKey, source); } catch (_) {}
    } else {
      try {
        if (allow && !query.has('utm_source')) source = sessionStorage.getItem(sourceKey) || '';
        else sessionStorage.removeItem(sourceKey);
      } catch (_) {}
    }
    if (!Object.values(campaigns).includes(source)) source = '';
    var root = document.documentElement;
    if ((root.dataset.enquiryReference || '') === source) return;
    root.dataset.enquiryReference = source;
    document.querySelectorAll('a[href^="https://wa.me/971525682660"]:not([data-send-link])').forEach(function (link) {
      var original = link.dataset.originalWhatsappHref || link.href;
      var target = new URL(original);
      if (target.pathname !== '/971525682660') return;
      link.dataset.originalWhatsappHref = original;
      if (source) {
        var intro = root.lang === 'ar' ? 'مرحباً ميوز، أود طلب عرض سعر لشركتنا.' : "Hello MUSE, I'd like a quote for our company.";
        target.searchParams.set('text', (target.searchParams.get('text') || intro) + '\n\nRef: ' + source);
      }
      link.href = source ? target.href : original;
    });
    document.dispatchEvent(new CustomEvent('gift-enquiry-reference-changed'));
  }
  var openedFromSettings = false;
  function applyChoice(value) {
    openedFromSettings = false;
    panel.hidden = value !== null;
    updateEnquiryReference(value === 'analytics_and_ads');
    setAdsConsent(value === 'analytics_and_ads');
    if (value === 'granted' || value === 'analytics_and_ads') { start(); }
    else {
      window['ga-disable-' + id] = true;
      clearAnalyticsCookies();
      // A reload also stops already-loaded analytics listeners and timers.
      if (loaded) { location.reload(); return; }
    }
  }
  function choose(value) {
    try { localStorage.setItem(key, JSON.stringify({value:value, at:Date.now()})); } catch (_) {}
    // Only return to the footer when it opened the notice. The automatic
    // prompt can appear over a shared selection or a guide deep link.
    var resume = openedFromSettings ? settings :
      document.querySelector('main :target[tabindex="-1"], [data-shared-board]:not([hidden]) #shared-heading');
    applyChoice(value);
    var rect = resume && resume.getBoundingClientRect();
    if (rect && rect.bottom > 0 && rect.top < window.innerHeight) {
      resume.focus({preventScroll:true});
    }
  }
  // Delegation also covers the reviewed brief after its link is populated.
  // Never collect the outbound URL: its query can contain a private brief.
  function whatsappClick(event) {
    if ((!adsEnabled && (!loaded || window['ga-disable-' + id])) || event.defaultPrevented) return;
    if (event.type === 'auxclick' ? event.button !== 1 : event.button !== 0) return;
    var link = event.target.closest && event.target.closest('a[href]');
    if (!link) return;
    var target;
    try { target = new URL(link.href); } catch (_) { return; }
    if (target.protocol !== 'https:' || target.hostname !== 'wa.me' || target.pathname !== '/971525682660') return;
    if (adsEnabled) {
      try {
        window.oaiq('measure', 'custom', {type: 'custom'}, {custom_event_name: 'whatsapp_click', opt_out: true});
      } catch (_) { /* The contact link must still open when a tag is blocked. */ }
    }
    if (!loaded || window['ga-disable-' + id]) return;
    var placement = link.matches('[data-review-contact]') ? 'sample_checklist' :
      link.matches('[data-send-link]') ? 'reviewed_brief' :
      link.matches('.vg-whatsapp-float') ? 'floating' :
      link.matches('.gk-chat') ? 'guide_article' :
      link.closest('.cg-contact') ? 'home_contact' :
      link.closest('footer') ? 'footer' : 'other';
    try {
      window.gtag('event', 'whatsapp_click', {
        send_to: id,
        cta_placement: placement,
        page_location: location.origin + location.pathname
      });
    } catch (_) { /* Analytics must never interrupt the consultation link. */ }
  }
  document.addEventListener('click', whatsappClick);
  document.addEventListener('auxclick', whatsappClick);
  document.addEventListener('gift-detail-opened', function (event) {
    if (!adsEnabled) return;
    try {
      window.oaiq('measure', 'contents_viewed', {
        type: 'contents', contents: [{id: event.detail.productId, content_type: 'product'}]
      }, {opt_out: true});
    } catch (_) { /* Product browsing must remain available. */ }
  });
  panel.querySelectorAll('[data-analytics-choice]').forEach(function (button) {
    button.addEventListener('click', function () { choose(button.dataset.analyticsChoice); });
  });
  if (settings) {
    settings.hidden = false;
    settings.addEventListener('click', function () {
      openedFromSettings = true;
      panel.hidden = false;
      panel.querySelector('[data-analytics-choice]').focus();
    });
  }
  window.addEventListener('storage', function (event) {
    if (event.key === key || event.key === null) applyChoice(readChoice());
  });
  applyChoice(readChoice());
}());
