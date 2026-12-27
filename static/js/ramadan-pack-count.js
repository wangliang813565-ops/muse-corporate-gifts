(() => {
  'use strict';
  const root = document.getElementById('ramadan-pack-count');
  if (!root) return;
  const find = selector => root.querySelector(selector);
  const boxes = find('[data-boxes]');
  const each = find('[data-each]');
  const link = find('[data-send-link]');
  const contact = new URL(link.href);
  const ar = document.documentElement.lang === 'ar';
  const format = new Intl.NumberFormat(ar ? 'ar-AE-u-nu-arab' : 'en-AE');

  function count(input, max) {
    const digits = input.value.trim().replace(/[٠-٩۰-۹]/g, ch => String(ch.charCodeAt(0) & 15));
    const value = /^([0-9]+|[0-9]{1,3}([,٬][0-9]{3})+)$/.test(digits)
      ? Number(digits.replace(/[,٬]/g, '')) : 0;
    const valid = value >= 1 && value <= max;
    input.setAttribute('aria-invalid', String(!valid));
    return valid ? value : 0;
  }

  function update() {
    const outer = count(boxes, 9999999);
    const perBox = count(each, 999);
    const total = outer * perBox;
    const display = total ? format.format(total) : '—';
    find('[data-dates]').textContent = display;
    find('[data-pouches]').textContent = display;
    find('[data-shared]').textContent = total ? format.format(outer) : '—';
    find('[data-extra]').textContent = total ? format.format(total - outer) : '—';
    find('#rpc-error').textContent = total ? '' : ar
      ? 'أدخل أعداداً صحيحة من ١ إلى ٩٬٩٩٩٬٩٩٩ للعلب ومن ١ إلى ٩٩٩ للتمرات في العلبة.'
      : 'Enter whole numbers from 1 to 9,999,999 for boxes and 1 to 999 for dates per box.';
    link.hidden = !total;
    if (!total) {
      link.removeAttribute('href');
      return;
    }
    const values = { boxes: outer, each: perBox, total };
    const draft = root.dataset.draft.replace(/\{(boxes|each|total)\}/g, (_, key) => values[key]);
    const lines = [draft, root.dataset.source];
    // analytics-consent owns the allowlist and clears the reference on withdrawal.
    const ref = document.documentElement.dataset.enquiryReference;
    if (ref) lines.push('Ref: ' + ref);
    contact.searchParams.set('text', lines.join('\n'));
    link.href = contact.href;
  }

  root.addEventListener('input', update);
  document.addEventListener('gift-enquiry-reference-changed', update);
  update();
  boxes.disabled = each.disabled = false;
})();
