(() => {
  'use strict';
  const root = document.getElementById('quantities');
  if (!root) return;
  const ar = document.documentElement.lang === 'ar';
  const find = s => root.querySelector(s);
  const all = s => [...root.querySelectorAll(s)];
  const people = find('[data-people]');
  const spares = find('[data-spares]');
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e])=>document.body.classList.toggle('gb-in-view',e.isIntersecting)).observe(root);
  }
  const sides = ['0','1'].map(i => ({
    fields: all('[data-quote="'+i+'"]'),
    results: all('[data-result="'+i+'"]')
  }));
  const fields = [people, spares, ...sides.flatMap(q => q.fields)];
  const example = find('[data-example]');
  const save = find('[data-export]');
  const notice = find('[data-diff]');
  const format = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');
  function read(input, minimum) {
    const text = input.value.trim().replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15)).replaceAll('٬',',');
    input.removeAttribute('aria-invalid');
    if (!text) return null;
    const valid = /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(text);
    const n = Number(text.replaceAll(',',''));
    if (!valid || n<minimum || n>999999) {
      input.setAttribute('aria-invalid','true');
      return null;
    }
    return n;
  }
  let csv = '';
  function render() {
    csv = '';
    save.disabled = true;
    example.disabled = fields.some(el=>el.value.trim());
    const n = read(people,1);
    const reserve = read(spares,0);
    const totals = sides.map(side => {
      const [minimum,pack] = side.fields.map(field=>read(field,1));
      const total = n && reserve!==null && minimum && pack ? Math.ceil(Math.max(n+reserve,minimum)/pack)*pack : null;
      const results = total ? [total,total-n-reserve,total-n] : [];
      side.results.forEach((cell,i)=>cell.textContent = total ? format(results[i]) : '—');
      return total ? {total,values:[minimum,pack,...results]} : null;
    });
    if (find('[aria-invalid=true]')) {
      notice.textContent = ar ? 'أدخل أعداداً صحيحة من 1 إلى 999999. يمكن أن يكون الاحتياطي صفراً.' :
        'Use whole numbers from 1 to 999,999. Planned spares may be zero.';
      return;
    }
    if (totals.includes(null)) {
      notice.textContent = ar ? 'أكمل الحقول لمقارنة الكميات وتنزيلها.' : 'Complete all fields to compare and download quantities.';
      return;
    }
    const larger = totals[0].total>totals[1].total ? 0 : 1;
    const high = totals[larger].total;
    const diff = high-totals[1-larger].total;
    // Round up so the displayed two-decimal discount is sufficient to break even.
    const pct = (Math.ceil(diff*10000/high)/100).toFixed(2)+'%';
    const name = find('#gb-q'+larger).textContent;
    notice.textContent = diff===0 ? (ar ? 'الكمية المطلوبة متساوية في العرضين.' : 'Both quotes require the same quantity.') :
      ar ? name+' يتطلّب '+format(diff)+' قطعة إضافية. لمعادلة إجمالي العرض الأصغر يجب أن تقل تكلفة الهدية المغلّفة بنسبة '+pct+' على الأقل بعد التقريب لأعلى.' :
      name+' requires '+format(diff)+' more pieces. To match or beat the smaller order, its packed gift must cost at least '+pct+' less per piece (rounded up).';
    if (diff && pct==='100.00%') notice.textContent = ar ? 'تتجاوز نسبة التخفيض المطلوبة 99.99%.' : 'The required reduction exceeds 99.99%.';
    const labels = all('tbody th,tfoot th');
    const rows = [
      all('thead th').map(h=>h.textContent),
      [find('[data-people-label]').textContent,n,n],
      [find('[data-spares-label]').textContent,reserve,reserve],
      ...labels.map((h,i)=>[h.textContent,totals[0].values[i],totals[1].values[i]]),
      [ar?'فرق الكمية':'Quantity difference',diff,''],
      [notice.textContent,'',''],
      [find('.gb-note').textContent,'',''],
      [ar?'الحاسبة':'Calculator',root.dataset.blank,'']
    ];
    if (!find('[data-demo]').hidden) rows.unshift([ar?'مثال حسابي':'Worked example','','']);
    csv = rows.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n';
    save.disabled = false;
  }
  const switchLink = find('a[lang]');
  function showExample() {
    if (fields.some(el=>el.value.trim())) return;
    [80,0,100,10,80,8].forEach((v,i)=>fields[i].value=String(v));
    find('[data-demo]').hidden=false;
    switchLink.hash = 'example-80';
    render();
  }
  function exitExample() {
    find('[data-demo]').hidden=true;
    switchLink.hash = 'quantities';
    if (location.hash === '#example-80') {
      try { history.replaceState(history.state, '', '#quantities'); } catch (_) {}
    }
  }
  example.addEventListener('click',showExample);
  find('[data-clear]').addEventListener('click',()=>{
    fields.forEach(el=>el.value='');
    exitExample();
    render();
    people.focus();
  });
  root.addEventListener('input',event=>{
    if (!fields.includes(event.target)) return;
    exitExample();
    render();
  });
  save.addEventListener('click',()=>{
    render();
    if (!csv) return;
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
    link.download='MUSE-gift-quantities-'+(ar?'ar':'en')+'.csv';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  });
  find('[data-copy-blank]').addEventListener('click',async()=>{
    const box=find('[data-fallback]');
    const status=find('[data-copy-status]');
    box.hidden=true;
    try {
      await navigator.clipboard.writeText(root.dataset.blank);
      status.textContent=ar?'تم نسخ رابط الحاسبة الفارغة.':'Blank calculator link copied.';
    } catch (_) {
      box.value=root.dataset.blank;
      box.hidden=false;
      box.select();
      status.textContent=ar?'انسخ الرابط المحدد.':'Copy the selected link.';
    }
  });
  find('[data-calculator]').hidden=false;
  if (location.hash === '#example-80' && !fields.some(el=>el.value.trim())) showExample();
  else render();
  window.addEventListener('hashchange', () => {
    if (location.hash === '#example-80') showExample();
  });
})();
