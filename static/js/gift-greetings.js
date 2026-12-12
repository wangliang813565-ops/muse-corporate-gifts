(() => {
  'use strict';
  const root = document.getElementById('greetings');
  if (!root) return;
  const ar = document.documentElement.lang === 'ar';
  if ('IntersectionObserver' in window) {
    // The fixed chat button covers card controls on narrow screens.
    new IntersectionObserver(([entry]) => {
      document.body.classList.toggle('reading-greetings', entry.isIntersecting);
    }).observe(root);
  }
  // Retain only known public destinations when switching language.
  const switches = [...document.querySelectorAll('#site-navigation a[lang], .gc-jumps a[hreflang]')];
  const original = switches.map(a => a.getAttribute('href'));
  function syncLanguage() {
    const target = document.getElementById(location.hash.slice(1));
    const keep = target && root.contains(target) && target.matches('.gc-card,.gc-group,#greetings');
    switches.forEach((a, i) => {
      a.setAttribute('href', keep ? original[i].split('#')[0] + '#' + target.id : original[i]);
    });
  }
  syncLanguage();
  window.addEventListener('hashchange', syncLanguage);
  let sheet;
  function clean() {
    document.body.classList.remove('gc-printing');
    if (sheet) sheet.remove();
    sheet = null;
  }
  window.addEventListener('afterprint', clean);
  function printCard(insert) {
    clean();
    sheet = document.createElement('div');
    sheet.className = 'gc-sheet';
    sheet.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 4; i++) sheet.append(insert.cloneNode(true));
    document.body.append(sheet);
    document.body.classList.add('gc-printing');
    try { window.print(); } catch (error) { clean(); throw error; }
  }
  const printAvailable = typeof window.print === 'function';
  for (const controls of root.querySelectorAll('.gc-controls')) {
    controls.querySelector('[data-gc="print"]').hidden = !printAvailable;
    controls.querySelector('[data-gc="share"]').hidden = typeof navigator.share !== 'function';
    controls.hidden = false;
  }
  root.addEventListener('click', async event => {
    const button = event.target.closest('[data-gc]');
    if (!button) return;
    const card = button.closest('.gc-card');
    const insert = card.querySelector('.gc-insert');
    const status = card.querySelector('.gc-status');
    status.replaceChildren();
    if (button.dataset.gc === 'print') {
      try { printCard(insert); }
      catch (_) { status.textContent = ar ? 'تعذّرت الطباعة. انسخ النصين للطباعة من مستند.' : 'Printing unavailable. Copy the text into a document to print.'; }
      return;
    }
    const url = location.origin + location.pathname + '#' + card.id;
    const sharing = button.dataset.gc === 'share';
    if (sharing) {
      try {
        await navigator.share({title: card.querySelector('h4').textContent.trim(), url});
        document.dispatchEvent(new CustomEvent('gift-card-handoff'));
        return;
      } catch (error) {
        if (error?.name === 'AbortError') return;
        // Leave the clipboard untouched when the system blocks a share.
      }
    }
    const link = button.dataset.gc === 'link' || sharing;
    const text = link ? url :
      [...insert.querySelectorAll('p')].map(p => p.textContent.trim()).join('\n\n');
    if (!sharing) {
      try {
        await navigator.clipboard.writeText(text);
        if (link) document.dispatchEvent(new CustomEvent('gift-card-link-copied'));
        status.textContent = link ? (ar ? 'تم نسخ رابط البطاقة.' : 'Card link copied.') :
          (ar ? 'تم نسخ النصين.' : 'Both greetings copied.');
        return;
      } catch (_) { /* Keep the selection available for manual copying. */ }
    }
    const box = document.createElement('textarea');
    box.value = text;
    box.readOnly = true;
    box.dir = link ? 'ltr' : 'auto';
    const label = ar ? 'حدّد النص وانسخه يدوياً.' : 'Select and copy manually.';
    box.setAttribute('aria-label', label);
    status.append(label, box);
    box.select();
  });
})();
