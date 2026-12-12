(() => {
  'use strict';
  const box = document.querySelector('[data-team-url]');
  if (!box) return;
  const ar = document.documentElement.lang === 'ar';
  const native = box.querySelector('[data-team-native]');
  const copy = box.querySelector('[data-team-copy]');
  const manual = box.querySelector('input');
  const status = box.querySelector('[role=status]');
  // Hugo supplies only the public page address, title and fixed example.
  const url = box.dataset.teamUrl;
  const data = {title: box.dataset.teamTitle, text: box.querySelector('[data-team-message]').textContent.trim(), url};
  let canShare = typeof navigator.share === 'function';
  try { if (canShare && navigator.canShare) canShare = navigator.canShare(data); }
  catch (_) { canShare = false; }
  native.hidden = !canShare;
  box.hidden = false;
  function reset() {
    manual.hidden = true;
    status.textContent = '';
  }
  function fallback() {
    manual.value = url;
    manual.hidden = false;
    manual.focus();
    manual.select();
    status.textContent = ar ? 'انسخ الرابط المحدّد.' : 'Copy the selected link.';
  }
  native.addEventListener('click', async () => {
    reset();
    try {
      await navigator.share(data);
    } catch (error) {
      if (error?.name !== 'AbortError') fallback();
      return;
    }
    document.dispatchEvent(new CustomEvent('gift-team-handoff'));
  });
  copy.addEventListener('click', async () => {
    reset();
    try { await navigator.clipboard.writeText(url); }
    catch (_) { fallback(); return; }
    status.textContent = ar ? 'تم نسخ الرابط.' : 'Link copied.';
    document.dispatchEvent(new CustomEvent('gift-team-copy'));
  });
})();
