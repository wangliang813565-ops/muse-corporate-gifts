(() => {
  'use strict';
  const root = document.getElementById('kit-planner');
  if (!root) return;
  const ar = document.documentElement.lang === 'ar';
  const find = selector => root.querySelector(selector);
  const batches = find('[data-batches]');
  const example = find('[data-example]');
  const note = find('[data-example-note]');
  const summary = [...root.querySelectorAll('.wk-totals strong')];
  const error = find('[data-error]');
  const download = find('[data-export]');
  const contact = find('[data-kits-contact]');
  const fields = ar ?
    ['الدفعة','الإمارة','تاريخ المباشرة','الموظفون الجدد','أسماء قيد الاعتماد','الاحتياطي','الأطقم','بطاقات بالاسم','بطاقات فارغة'] :
    ['Batch','Emirate','Start date','Starters','Names pending','Spares','Kits','Named cards','Blank cards'];
  const totalLabel = ar ? 'الإجمالي' : 'Total';
  const numbers = input => input.value.trim().replace(/[٠-٩۰-۹]/g, ch => String(ch.charCodeAt(0) & 15));
  let csv = '';
  let demo = false;
  function addRow(area=0, initial=[]) {
    const row = find('template').content.firstElementChild.cloneNode(true);
    row.querySelector('select').selectedIndex = area;
    row.querySelectorAll('[data-count]').forEach((el,i) => el.value = initial[i] ?? '');
    batches.append(row);
    return row;
  }
  function update() {
    const rows = [];
    const totals = [0,0,0,0,0,0];
    let invalid = false;
    let dirty = false;
    for (const [index,row] of [...batches.children].entries()) {
      row.querySelector('legend span').textContent = index+1;
      row.querySelector('[data-remove]').hidden = batches.children.length === 1;
      const output = row.querySelector('output');
      const inputs = [...row.querySelectorAll('[data-count]')];
      const date = row.querySelector('[data-date]');
      const values = inputs.map(numbers);
      dirty ||= values.some(Boolean) || date.value !== '' || row.querySelector('select').selectedIndex !== 0;
      const [starters,pending,spares] = values.map(Number);
      const valid = values.map((n,i) => /^\d{0,5}$/.test(n) && (i !== 1 || pending <= starters));
      inputs.forEach((el,i) => el.setAttribute('aria-invalid', String(!valid[i])));
      const dateOK = date.validity.valid && (!date.value || /^\d{4}-\d{2}-\d{2}$/.test(date.value));
      date.setAttribute('aria-invalid', String(!dateOK));
      if (!dateOK || valid.includes(false)) {
        invalid = true;
        output.textContent = !dateOK ? (ar ? 'تحقّق من تاريخ المباشرة.' : 'Check the start date.') :
          pending > starters ? (ar ? 'عدد الأسماء قيد الاعتماد يتجاوز عدد الموظفين.' : 'Pending names exceed starter count.') :
          (ar ? 'أدخل عدداً صحيحاً بين ٠ و٩٩٩٩٩.' : 'Enter whole numbers from 0 to 99999.');
        continue;
      }
      const counts = [starters,pending,spares,starters+spares,starters-pending,pending+spares];
      output.textContent = counts.slice(3).map((n,i) => fields[i+6]+' '+n).join(' · ');
      if (counts[3]) {
        rows.push([index+1,row.querySelector('select').value,date.value,...counts]);
        counts.forEach((n,i) => totals[i]+=n);
      }
    }
    const ready = !invalid && totals[3] > 0;
    summary.forEach((node,i) => node.textContent = invalid ? '—' : totals[3+i]);
    example.hidden = dirty || batches.children.length !== 1;
    note.hidden = !demo;
    error.textContent = invalid ? (ar ? 'صحّح الحقول المحدّدة لحساب الإجمالي.' : 'Correct the highlighted fields to see totals.') : '';
    download.disabled = !ready;
    contact.hidden = !ready || demo;
    contact.removeAttribute('href');
    csv = '';
    if (!ready) return;
    // Only fixed labels, enumerated emirates, ISO dates and validated integers.
    csv = [fields,...rows,[totalLabel,'','',...totals]].map(row => row.join(',')).join('\r\n') + '\r\n';
    if (demo) return;
    const lines = [ar ? 'مرحباً ميوز، أودّ تسعير أطقم ترحيب بالموظفين الجدد.' : 'Hello MUSE, please quote employee welcome kits.',
      ...totals.slice(3).map((n,i) => fields[i+6]+' '+n),
      fields[0]+' × '+rows.length];
    const groups = rows.map(row => [row[1],row[2],fields[6]+' × '+row[6]].filter(Boolean).join(' · '));
    const end = [ar ? 'الهدية __، الشعار __، موعد التسليم __.' : 'Gift __, branding __, delivery date __.',root.dataset.source];
    const ref = document.documentElement.dataset.enquiryReference;
    if (ref) end.push('Ref: '+ref);
    const target = new URL(document.querySelector('.vg-whatsapp-float').href);
    target.searchParams.set('text',[...lines,...groups,...end].join('\n'));
    if (target.href.length > 1900) target.searchParams.set('text',[...lines,...end].join('\n'));
    contact.href = target.href;
  }
  find('[data-add]').addEventListener('click', () => {
    const row = addRow(); update(); row.querySelector('select').focus();
  });
  batches.addEventListener('click', event => {
    const remove = event.target.closest('[data-remove]');
    if (!remove || batches.children.length < 2) return;
    remove.closest('fieldset').remove();
    update();
    find('[data-add]').focus();
  });
  example.addEventListener('click', () => {
    batches.replaceChildren();
    addRow(0,[18,2,2]); addRow(1,[12,1,1]); demo = true;
    update();
  });
  find('[data-reset]').addEventListener('click', () => {
    batches.replaceChildren();
    demo = false;
    const row = addRow(); update(); row.querySelector('select').focus();
  });
  batches.addEventListener('input', () => { demo=false; update(); });
  batches.addEventListener('change', update);
  document.addEventListener('gift-enquiry-reference-changed',update);
  download.addEventListener('click', () => {
    if (!csv) return;
    const url = URL.createObjectURL(new Blob(['\uFEFF',csv], {type:'text/csv;charset=utf-8'}));
    const link = document.createElement('a');
    link.download = 'MUSE-'+(demo?'example-':'')+'welcome-kits-'+(ar?'ar':'en')+'.csv';
    link.href=url; document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url),30000);
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      document.body.classList.toggle('using-kit-planner',entry.isIntersecting);
    }).observe(root);
  }
  const copy = find('[data-copy-plan]');
  copy.hidden = false;
  copy.addEventListener('click',async () => {
    const fallback = find('[data-copy-fallback]');
    fallback.hidden = true;
    try {
      await navigator.clipboard.writeText(root.dataset.source);
      find('[data-link-note]').textContent = ar ? 'تم نسخ رابط الحاسبة الفارغة.' : 'Blank planner link copied.';
    } catch {
      fallback.hidden = false;
      fallback.value = root.dataset.source;
      fallback.focus();
      fallback.select();
      find('[data-link-note]').textContent = ar ? 'انسخ الرابط المحدّد.' : 'Copy the selected link.';
    }
  });
  addRow();
  update();
  find('[data-kit-tool]').hidden = false;
})();
