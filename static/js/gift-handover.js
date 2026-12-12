(() => {
  const root = document.getElementById('handover');
  if (!root) return;
  const batch = root.querySelector('[data-batch]');
  const count = root.querySelector('[data-count]');
  const rows = [...root.querySelectorAll('tbody tr')];
  const draw = () => {
    const prefix = batch.value;
    const total = Number(count.value);
    rows.forEach((row, i) => {
      row.hidden = i >= total;
      row.querySelectorAll('[data-code]').forEach(cell => {
        cell.textContent = prefix + String(i + 1).padStart(2, '0');
      });
    });
    root.querySelector('[data-range]').textContent = prefix + '01' + (total > 1 ? ' – ' + prefix + '0' + total : '');
  };
  [batch, count].forEach(control => control.addEventListener('change', draw));
  window.addEventListener('pageshow', draw);
  root.querySelector('[data-print]').addEventListener('click', () => { draw(); window.print(); });
  draw();
  root.querySelector('.vh-controls').hidden = false;
})();
