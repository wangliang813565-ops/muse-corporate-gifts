(() => {
  'use strict';
  const sheet = document.getElementById('sample-checklist');
  if (!sheet) return;
  const ar = document.documentElement.lang === 'ar';
  const find = key => sheet.querySelector(key);
  const checks = Array.from(sheet.querySelectorAll('input[type=checkbox]'));
  const open = () => checks.filter(input => !input.checked);
  const text = find('textarea');
  const feedback = find('.sample-feedback');
  const clear = find('[data-clear]');
  const emit = name => document.dispatchEvent(new Event('gift-review-' + name));
  let started = false;
  let generation = 0;
  function update() {
    ++generation;
    const left = open().length;
    const done = checks.length - left;
    find('progress').value = done;
    find('[data-summary]').textContent = ar
      ? 'المستوفى ' + done + ' من ' + checks.length + ' · المتبقي ' + left
      : done + ' of ' + checks.length + ' checked · ' + left + ' open';
    find('[data-copy=items]').disabled = !left;
    clear.disabled = !done;
    feedback.textContent = '';
    text.hidden = true;
    text.value = '';
  }
  checks.forEach(input => input.addEventListener('change', () => {
    update();
    if (!started) { started = true; emit('start'); }
  }));
  clear.addEventListener('click', () => {
    checks.forEach(input => { input.checked = false; });
    update();
    checks[0].focus();
  });
  // Keep the floating link away from mobile checks. The in-section contact remains available.
  if ('IntersectionObserver' in window) {
    const watch = new IntersectionObserver(entries => {
      document.body.classList.toggle('review-in-view', entries[0].isIntersecting);
    });
    watch.observe(sheet);
  } else {
    document.body.classList.add('review-in-view');
  }
  window.addEventListener('afterprint', () => document.body.classList.remove('print-sample'));
  find('[data-print]').addEventListener('click', () => {
    document.body.classList.add('print-sample');
    window.print();
  });
  for (const button of sheet.querySelectorAll('[data-copy]')) {
    button.addEventListener('click', async () => {
      const link = button.dataset.copy === 'link';
      const version = ++generation;
      const lines = [find('h2').textContent, ar ? 'بنود تحتاج إلى مراجعة' : 'Open checks'];
      for (const input of open()) {
        const row = input.closest('label');
        lines.push('• ' + row.querySelector('strong').textContent + ' — ' + row.querySelector('[data-detail]').textContent);
      }
      lines.push(sheet.dataset.url);
      const output = link ? sheet.dataset.url : lines.join('\n');
      text.hidden = true;
      text.value = '';
      try {
        await navigator.clipboard.writeText(output);
        emit(link ? 'link' : 'open');
        if (version !== generation) return;
        feedback.textContent = link
          ? (ar ? 'نُسخ رابط القائمة الفارغة.' : 'Blank checklist link copied.')
          : (ar ? 'نُسخت البنود المعلّقة لمشاركتها مع الفريق.' : 'Open items copied for your team.');
      } catch {
        if (version !== generation) return;
        feedback.textContent = ar ? 'انسخ النص المحدّد أدناه.' : 'Copy the selected text below.';
        text.hidden = false;
        text.value = output;
        text.focus();
        text.select();
      }
    });
  }
  update();
  window.addEventListener('pageshow', update);
  find('.sample-tools').hidden = false;
  find('.sample-meter').hidden = false;
})();
