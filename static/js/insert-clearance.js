(() => {
  'use strict';
  const root = document.getElementById('insert-clearance');
  if (!root) return;
  const ar = document.documentElement.lang === 'ar';
  const fields = [...root.querySelectorAll('[data-mm]')];
  const axes = ['L', 'W', 'H'];
  const clear = axes.map(axis => root.querySelector('[data-clear="' + axis + '"]'));
  const gap = axes.map(axis => root.querySelector('[data-gap="' + axis + '"]'));
  const fit = root.querySelector('[data-fit]');
  const link = root.querySelector('[data-send-link]');
  const contact = new URL(link.href);
  const format = new Intl.NumberFormat(ar ? 'ar-AE-u-nu-arab' : 'en-AE', {
    useGrouping: false, maximumFractionDigits: 3
  });

  // Keep hundredths of a millimetre until display. Halving the length can add a third decimal.
  function read(field) {
    const text = field.value.trim().replace(/[٠-٩۰-۹]/g, ch => String(ch.charCodeAt(0) & 15)).replace('٫', '.');
    const value = /^(?:\d{1,4}(?:\.\d{1,2})?|\.\d{1,2})$/.test(text) ? Math.round(Number(text) * 100) : -1;
    const positive = /^(box|item)/.test(field.dataset.mm);
    const valid = value >= (positive ? 1 : 0);
    field.setAttribute('aria-invalid', String(!valid));
    return valid ? value : null;
  }

  function error(message) {
    [...clear, ...gap].forEach(node => { node.textContent = '—'; });
    fit.dataset.state = 'error';
    fit.textContent = message;
    link.hidden = true;
    link.removeAttribute('href');
  }

  const display = n => format.format(n / 100);
  const plain = n => String(n / 100);
  const signed = (n, render) => (n < 0 ? '−' : n > 0 ? '+' : '') + render(Math.abs(n));
  function update() {
    const v = Object.fromEntries(fields.map(field => [field.dataset.mm, read(field)]));
    if (Object.values(v).includes(null)) {
      return error(ar
        ? 'أدخل قياسات حتى ٩٩٩٩٫٩٩ مم بمنزلتين عشريتين كحد أقصى. يجب أن تكون أبعاد العلبة والمنتج موجبة، والسماكات صفراً أو أكثر.'
        : 'Use up to two decimal places and a maximum of 9999.99 mm. Box and item dimensions must be positive. Thicknesses can be zero.');
    }
    const box = axes.map(axis => v['box' + axis]);
    const item = axes.map(axis => v['item' + axis]);
    const space = [(v.boxL - 2 * v.edge - v.divider) / 2, v.boxW - 2 * v.edge, v.boxH - v.base - v.top];
    const names = ar ? ['الطول', 'العرض', 'الارتفاع'] : ['Length', 'Width', 'Height'];
    const blocked = names.filter((_, i) => space[i] <= 0);
    if (blocked.length) {
      return error(ar ? 'لا توجد مساحة متاحة. راجع السماكات والأبعاد التالية: ' + blocked.join('، ')
        : 'No usable space. Check the thicknesses and box dimensions for ' + blocked.join(', ').toLowerCase() + '.');
    }

    const remaining = space.map((n, i) => n - item[i]);
    const issues = [];
    remaining.forEach((n, i) => {
      clear[i].textContent = display(space[i]);
      gap[i].textContent = signed(n, display);
      if (n < 0) issues.push(ar ? names[i] + ' يتجاوز المتاح بمقدار ' + display(-n) + ' مم.'
        : names[i] + ' exceeds available space by ' + display(-n) + ' mm.');
      if (n === 0) issues.push(ar ? 'لا يوجد خلوص في ' + names[i] + '.' : 'Zero clearance along the ' + names[i].toLowerCase() + '.');
    });
    fit.dataset.state = remaining.some(n => n < 0) ? 'negative' : issues.length ? 'zero' : 'positive';
    fit.textContent = issues.length ? issues.join(' ') : ar
      ? 'يوجد خلوص في الأبعاد الثلاثة. تحقّق من الملاءمة بعيّنة.'
      : 'All three dimensions have clearance. Confirm the fit with a sample.';

    const dimensions = values => values.map(plain).join(' × ');
    const values = { box: dimensions(box), item: dimensions(item), clear: dimensions(space),
      gap: remaining.map(n => signed(n, plain)).join(' / '), edge: plain(v.edge),
      divider: plain(v.divider), base: plain(v.base), top: plain(v.top) };
    const draft = root.dataset.draft.replace(/\{(\w+)\}/g, (_, key) => values[key]);
    const lines = [draft, root.dataset.source];
    const ref = document.documentElement.dataset.enquiryReference;
    if (ref) lines.push('Ref: ' + ref);
    contact.searchParams.set('text', lines.join('\n'));
    link.href = contact.href;
    link.hidden = false;
  }

  root.addEventListener('input', update);
  document.addEventListener('gift-enquiry-reference-changed', update);
  update();
  fields.forEach(field => { field.disabled = false; });
})();
