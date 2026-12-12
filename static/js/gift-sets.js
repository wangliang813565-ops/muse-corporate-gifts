(() => {
  const root = document.getElementById('sets');
  if (!root) return;
  const ar = document.documentElement.lang.startsWith('ar');
  const inputs = [...root.querySelectorAll('input')];
  const parts = [...root.querySelectorAll('[data-piece]')];
  const result = root.querySelector('#set-result');
  const error = root.querySelector('#set-error');
  const button = result.querySelector('button');
  const link = result.querySelector('a');
  const label = row => row.querySelector('dt').textContent.trim();
  const total = result.querySelector('.set-total');
  const groups = inputs.map(field => field.closest('.set-option').querySelector('h3').textContent.trim());
  const number = value => {
    const digits = value.trim().replace(/[٠-٩۰-۹]/g, d => String(d.charCodeAt(0) & 15));
    return /^[0-9]{1,5}$/.test(digits) ? Number(digits) : NaN;
  };
  function update() {
    const qty = inputs.map(field => number(field.value));
    inputs.forEach((field, i) => field.setAttribute('aria-invalid', String(Number.isNaN(qty[i]))));
    const sum = qty.reduce((a, b) => a + b, 0);
    result.hidden = !sum;
    if (!sum) {
      error.textContent = Number.isNaN(sum)
        ? (ar ? 'أدخل عدداً صحيحاً من 0 إلى 99999 في كل خانة.' : 'Enter a whole number from 0 to 99999 in every box.')
        : (ar ? 'اختر طقماً واحداً على الأقل.' : 'Choose at least one set.');
      link.removeAttribute('href');
      return;
    }
    error.textContent = '';
    total.querySelector('dd').textContent = sum;
    const lines = groups.map((name, i) => [name, qty[i]]);
    lines.push([label(total), sum]);
    const rows = parts.map(row => {
      const id = row.dataset.piece;
      const counts = inputs.map((field, i) => id === 'cards' || field.dataset.items.split(' ').includes(id) ? qty[i] : 0);
      const count = counts.reduce((a, b) => a + b, 0);
      row.querySelector('dd').textContent = count;
      if (count) lines.push([label(row), count]);
      return [label(row), ...counts, count];
    });
    const message = [
      ar ? 'مرحباً ميوز، أودّ عرض سعر لأطقم هدايا الشركات.' : 'Hello MUSE, please quote these corporate gift sets.',
      ...lines.filter(([, n]) => n).map(([name, n]) => name + ' × ' + n),
      ar ? 'موضع الشعار، مدينة التسليم والموعد المطلوب:' : 'Logo position, delivery city and required date:',
      root.dataset.source
    ];
    const ref = document.documentElement.dataset.enquiryReference;
    if (ref) message.push('', 'Ref: ' + ref);
    link.href = root.dataset.contact + '?text=' + encodeURIComponent(message.join('\n'));
    button.hidden = link.hidden = false;
    return [[ar ? 'القطعة' : 'Item', ...groups, ar ? 'المجموع' : 'Total'], [label(total), ...qty, sum], ...rows];
  }
  button.addEventListener('click', () => {
    const rows = update();
    if (!rows) return;
    const csv = rows.map(row => row.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\r\n');
    const download = document.createElement('a');
    download.href = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
    download.download = 'MUSE-gift-sets-' + (ar ? 'ar' : 'en') + '.csv';
    download.click();
    setTimeout(() => URL.revokeObjectURL(download.href), 30000);
  });
  inputs.forEach(field => {
    field.disabled = false;
    field.addEventListener('input', update);
  });
  window.addEventListener('pageshow', update);
  document.addEventListener('gift-enquiry-reference-changed', update);
  // Keep the generic contact button clear of the quantities and the prepared enquiry.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      document.body.classList.toggle('sets-visible', entry.isIntersecting);
    }).observe(root);
  }
  update();
})();
