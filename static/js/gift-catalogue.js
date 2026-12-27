(() => {
  'use strict';
  const root = document.querySelector('[data-gift-catalogue]');
  if (!root || root.classList.contains('is-ready')) return;
  const find = selector => root.querySelector(selector);
  const viewer = find('[data-viewer]');
  const enquiry = find('[data-enquiry]');
  if (!viewer?.showModal || !enquiry?.showModal) return;

  const ar = document.documentElement.lang.startsWith('ar');
  const cards = [...root.querySelectorAll('article[data-item]')];
  const catalogue = new Map(cards.map(card => [card.dataset.item, card]));
  const filters = root.querySelectorAll('button[data-filter]');
  const groups = root.querySelectorAll('section[data-group]');
  const review = find('[data-review]');
  const lines = find('[data-lines]');
  const preview = find('[data-preview]');
  const send = find('[data-send-link]');
  const copy = find('[data-copy]');
  const feedback = find('[data-feedback]');
  const selected = new Map();
  const storageKey = 'muse-gift-catalogue-v1';
  let visible = cards;
  let current;
  let opener;
  let pasteRequired = false;

  function itemName(card) {
    if (card.dataset.concept !== 'true') return card.dataset.name;
    return card.dataset.name + (ar ? ' (تصميم مقترح)' : ' (Design concept)');
  }

  filters.forEach(button => button.addEventListener('click', () => {
    const filter = button.dataset.filter;
    filters.forEach(other => other.setAttribute('aria-pressed', String(other === button)));
    groups.forEach(group => { group.hidden = filter !== 'all' && filter !== group.dataset.group; });
    visible = cards.filter(card => !card.closest('section[data-group]').hidden);
    const target = document.getElementById(location.hash.slice(1));
    if (cards.includes(target) && !visible.includes(target)) {
      history.replaceState(history.state, '', location.pathname + location.search);
    }
  }));

  function openDialog(dialog, trigger) {
    opener = trigger;
    dialog.showModal();
    document.body.classList.add('gift-dialog-open');
  }
  [viewer, enquiry].forEach(dialog => {
    dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => {
      if (viewer.open || enquiry.open) return;
      document.body.classList.remove('gift-dialog-open');
      opener?.focus({preventScroll: true});
    });
  });

  function paintPick(button, card) {
    const active = selected.has(card.dataset.item);
    button.setAttribute('aria-pressed', String(active));
    button.querySelector('[data-pick-label]').textContent = ar
      ? (active ? 'تمت الإضافة' : 'أضف إلى الاستفسار')
      : (active ? 'Added' : 'Add to enquiry');
  }

  const large = find('[data-large]');
  const zoom = find('[data-zoom]');
  const scroll = find('[data-scroll]');
  const viewerPick = viewer.querySelector('[data-pick]');
  function setZoom(active) {
    viewer.classList.toggle('is-zoomed', active);
    zoom.setAttribute('aria-pressed', String(active));
    scroll.scrollLeft = (ar ? -1 : 1) * (scroll.scrollWidth - scroll.clientWidth) / 2;
    scroll.scrollTop = (scroll.scrollHeight - scroll.clientHeight) / 2;
  }
  function show(card) {
    current = card;
    const link = card.querySelector('a[data-view]');
    large.src = link.href;
    large.alt = link.querySelector('img').alt || card.dataset.name;
    find('[data-view-name]').textContent = itemName(card);
    find('[data-position]').textContent = (visible.indexOf(card) + 1) + ' / ' + visible.length;
    find('[data-prev]').disabled = find('[data-next]').disabled = visible.length < 2;
    setZoom(false);
    paintPick(viewerPick, card);
    if (!viewer.open) openDialog(viewer, link);
    document.dispatchEvent(new CustomEvent('gift-detail-opened', {detail: {productId: card.dataset.item}}));
  }
  function step(direction) {
    if (visible.length > 1) show(visible[(visible.indexOf(current) + direction + visible.length) % visible.length]);
  }
  find('[data-prev]').addEventListener('click', () => step(-1));
  find('[data-next]').addEventListener('click', () => step(1));
  zoom.addEventListener('click', () => setZoom(!viewer.classList.contains('is-zoomed')));
  viewer.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    if (event.target === scroll && viewer.classList.contains('is-zoomed')) return;
    event.preventDefault();
    step((event.key === 'ArrowRight') !== ar ? 1 : -1);
  });
  cards.forEach(card => {
    card.querySelector('a[data-view]').addEventListener('click', event => {
      if (event.ctrlKey || event.shiftKey || event.altKey || event.metaKey || event.button) return;
      event.preventDefault();
      show(card);
    });
    card.querySelector('[data-pick]').addEventListener('click', () => toggle(card));
  });
  viewerPick.addEventListener('click', () => toggle(current));

  function createLine(card) {
    const row = document.createElement('div');
    row.className = 'mc-line';
    const name = document.createElement('span');
    name.textContent = itemName(card);
    const qty = document.createElement('input');
    qty.type = 'text';
    qty.inputMode = 'numeric';
    qty.placeholder = ar ? 'الكمية' : 'Qty';
    qty.autocomplete = 'off';
    qty.setAttribute('aria-label', (ar ? 'الكمية المطلوبة من ' : 'Quantity for ') + card.dataset.name);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '×';
    remove.setAttribute('aria-label', (ar ? 'حذف ' : 'Remove ') + card.dataset.name);
    remove.addEventListener('click', () => {
      const adjacent = row.nextElementSibling || row.previousElementSibling;
      if (!adjacent) opener = card.closest('[hidden]') ? find('[data-filter="all"]') : card.querySelector('[data-pick]');
      toggle(card);
      adjacent?.querySelector('button').focus();
    });
    row.append(name, qty, remove);
    lines.append(row);
    return qty;
  }
  function toggle(card) {
    const id = card.dataset.item;
    if (selected.has(id)) {
      selected.get(id).parentElement.remove();
      selected.delete(id);
    } else selected.set(id, createLine(card));
    sync();
  }
  function sync() {
    cards.forEach(card => paintPick(card.querySelector('[data-pick]'), card));
    if (current) paintPick(viewerPick, current);
    root.querySelectorAll('[data-count]').forEach(node => { node.textContent = selected.size; });
    find('[data-tray]').hidden = !selected.size;
    document.body.classList.toggle('has-gift-selection', !!selected.size);
    // Only public IDs survive a language change. Quantities and delivery details stay in the DOM.
    try { sessionStorage.setItem(storageKey, JSON.stringify([...selected.keys()])); } catch (_) {}
    if (enquiry.open) {
      draft();
      if (!selected.size) enquiry.close();
    }
  }
  function restore() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || '[]');
      if (Array.isArray(saved)) {
        const ids = new Set(saved.filter(id => catalogue.has(id)));
        for (const [id, qty] of selected) {
          if (!ids.has(id)) {
            qty.parentElement.remove();
            selected.delete(id);
          }
        }
        ids.forEach(id => { if (!selected.has(id)) selected.set(id, createLine(catalogue.get(id))); });
      }
    } catch (_) { /* Storage may be disabled. */ }
    sync();
  }

  function draft() {
    const text = [ar ? 'مرحباً ميوز، أودّ الحصول على عرض سعر للهدايا التالية.' :
      'Hello MUSE, please send me a quote for the following gifts.', ''];
    let invalid = false;
    let hasConcept = false;
    selected.forEach((qty, id) => {
      const value = qty.value.trim().replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15));
      const valid = !value || /^[1-9][0-9]{0,5}$/.test(value);
      qty.setAttribute('aria-invalid', String(!valid));
      if (!valid) invalid = true;
      const card = catalogue.get(id);
      if (card.dataset.concept === 'true') hasConcept = true;
      text.push('• ' + itemName(card) + (value ? ' × ' + value : ''));
    });
    if (hasConcept) text.push('', ar
      ? 'للتصاميم المقترحة، يُرجى تأكيد إمكانية إعداد عينات وتوريد المنتجات.'
      : 'For design concepts, please confirm whether you can make samples and supply the items.');
    const city = find('[data-city]').value.trim();
    const when = find('[data-when]').value.trim();
    if (city) text.push((ar ? 'مدينة التسليم: ' : 'Delivery city: ') + city);
    if (when) text.push((ar ? 'موعد التسليم المطلوب: ' : 'Requested delivery: ') + when);
    const ref = document.documentElement.dataset.enquiryReference;
    if (ref) text.push('Ref: ' + ref);
    text.push('', root.dataset.source);
    preview.value = invalid || !selected.size ? '' : text.join('\n');
    copy.disabled = !preview.value;
    const url = new URL('https://wa.me/' + root.dataset.phone);
    url.searchParams.set('text', preview.value);
    // Long encoded links can be truncated. Keep the full draft for a manual paste into a blank chat.
    pasteRequired = url.href.length > 2000;
    if (pasteRequired) url.search = '';
    send.hidden = copy.disabled;
    if (send.hidden) send.removeAttribute('href');
    else send.href = url.href;
    feedback.textContent = '';
    if (invalid) feedback.textContent = ar
      ? 'أدخل عدداً صحيحاً من 1 إلى 999999 أو اترك خانة الكمية فارغة.'
      : 'Enter a whole number from 1 to 999999 or leave the quantity blank.';
    else if (pasteRequired) feedback.textContent = ar
      ? 'انسخ الرسالة أولاً، ثم افتح واتساب والصقها في المحادثة. لن تظهر القائمة الطويلة تلقائياً.'
      : 'Copy the full message first, then open WhatsApp and paste it. Long lists won’t fill in automatically.';
  }
  preview.readOnly = true;
  review.addEventListener('click', () => {
    draft();
    openDialog(enquiry, review);
  });
  enquiry.addEventListener('input', draft);
  document.addEventListener('gift-enquiry-reference-changed', draft);
  copy.addEventListener('click', async () => {
    const message = preview.value;
    try {
      await navigator.clipboard.writeText(message);
      if (preview.value !== message) return;
      feedback.textContent = ar ? 'تم نسخ الرسالة.' : 'Message copied.';
    } catch (_) {
      if (preview.value !== message) return;
      preview.focus();
      preview.select();
      feedback.textContent = ar ? 'انسخ النص المحدد يدوياً.' : 'Copy the selected text manually.';
    }
    if (pasteRequired) feedback.textContent += ar
      ? ' افتح واتساب والصقها في المحادثة.'
      : ' Open WhatsApp and paste it into the chat.';
  });

  root.querySelectorAll('[data-enhance]').forEach(node => node.removeAttribute('hidden'));
  restore();
  window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
  root.classList.add('is-ready');
})();
