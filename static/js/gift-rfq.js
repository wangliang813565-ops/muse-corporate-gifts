(() => {
  const root = document.getElementById('rfq');
  if (!root) return;
  const lang = document.documentElement.lang.startsWith('ar') ? 'ar' : 'en';
  const tools = root.querySelector('[data-rfq-tools]');
  const status = tools.querySelector('[role=status]');
  const field = tools.querySelector('textarea');
  const headings = [...document.querySelectorAll('.gk-body h2')];
  const rows = [...tools.querySelectorAll('[data-email]')];
  // Read the two complete messages from the same paragraphs available without scripts.
  const messages = headings.slice(0, 2).map(h => {
    const lines = [];
    for (let p = h.nextElementSibling; p?.tagName === 'P'; p = p.nextElementSibling)
      lines.push(p.textContent.trim());
    return lines.join('\n\n');
  });
  if (messages.length !== rows.length || messages.some((s,i) => !headings[i].id ||
      !s.startsWith(lang === 'ar' ? 'الموضوع:' : 'Subject:') || !s.endsWith(lang === 'ar' ? 'وشكراً لكم.' : 'Thank you.'))) return;
  rows.forEach((row, i) => {
    const message = messages[i];
    const read = row.querySelector('[data-read]');
    read.href = '#' + headings[i].id;
    const button = row.querySelector('button');
    const save = row.querySelector('[data-file]');
    [button, save].forEach(el => el.setAttribute('aria-label', el.textContent + ' · ' + headings[i].textContent));
    save.href = 'data:text/plain;charset=utf-8,' + encodeURIComponent('\uFEFF' + message.replace(/\n/g, '\r\n'));
    button.addEventListener('click', async () => {
      field.hidden = true;
      status.textContent = '';
      try {
        await navigator.clipboard.writeText(message);
        status.textContent = (lang === 'ar' ? 'تم النسخ · ' : 'Copied · ') + headings[i].textContent;
      } catch {
        field.value = message;
        field.hidden = false;
        field.focus();
        field.select();
        status.textContent = lang === 'ar' ? 'انسخ النص المحدّد.' : 'Copy the selected text.';
      }
    });
  });
  tools.hidden = false;
})();
