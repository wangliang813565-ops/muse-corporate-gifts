const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const script = read('static/js/ramadan-pack-count.js');
const html = read('layouts/partials/ramadan-pack-count.html');

function mount(lang = 'en') {
  const handlers = {};
  const listen = (event, handle) => { handlers[event] = handle; };
  const input = key => ({
    value: html.match(new RegExp('data-' + key + '[^>]+value="(\\d+)"'))[1],
    disabled: true,
    setAttribute(name, value) { this[name] = value; }
  });
  const boxes = input('boxes'), each = input('each'), dates = {}, pouches = {}, error = {};
  const link = { href: 'https://wa.me/123?text=example', removeAttribute(key) { delete this[key]; } };
  const shared = {}, extra = {};
  const nodes = { '[data-shared]': shared, '[data-extra]': extra,
    '[data-boxes]': boxes, '[data-each]': each, '[data-dates]': dates,
    '[data-pouches]': pouches, '#rpc-error': error, '[data-send-link]': link };
  const source = 'https://gifts.aimuse.ae/blog/example/';
  const template = [...html.matchAll(/\$draft :?= (".*?") }}/g)][lang === 'ar' ? 1 : 0];
  const root = { querySelector: s => nodes[s], addEventListener: listen,
    dataset: { draft: JSON.parse(template[1]), source } };
  const documentElement = { lang, dataset: {} };
  vm.runInNewContext(script, { URL, document: { getElementById: () => root, documentElement, addEventListener: listen } });
  return { boxes, each, dates, pouches, shared, extra, link, error, source,
    draft: () => new URL(link.href).searchParams.get('text'),
    set(a, b) { boxes.value = a; each.value = b; handlers.input(); },
    ref(code) { documentElement.dataset.enquiryReference = code; handlers['gift-enquiry-reference-changed'](); } };
}

test('default counts, editable draft, static fallback and consent updates', () => {
  const ui = mount();
  assert.equal(ui.boxes.disabled || ui.each.disabled, false);
  assert.equal(ui.dates.textContent, '22,500');
  assert.equal(ui.pouches.textContent, '22,500');
  assert.match(html, /data-send-link href="{{ \$contact }}"/);
  assert.match(html, /\.Site.Params.whatsapp/);
  assert.match(ui.draft(), /7500\nDates per box: 3\nTotal dates: 22500\nIndividual pouches: 22500/);
  assert.match(ui.draft(), /city: ___\nRequired delivery date: ___/);
  assert.ok(ui.draft().endsWith(ui.source));
  ui.ref('CG-GIFTS');
  ui.set('1', '1');
  assert.match(ui.draft(), /Total dates: 1\nIndividual pouches: 1 /);
  assert.equal(ui.draft().split('Ref: CG-GIFTS').length, 2);
  ui.ref('');
  assert.ok(!ui.draft().includes('Ref:'));
  assert.equal(new URL(ui.link.href).pathname, '/123');
});

test('one shared bag per box is a comparison only, never the order quantity', () => {
  const ui = mount();
  assert.equal(ui.shared.textContent, '7,500');
  assert.equal(ui.extra.textContent, '15,000');
  ui.set('120', '4');
  assert.equal(ui.extra.textContent, '360');
  assert.match(ui.draft(), /Individual pouches: 480/);
  ui.set('120', '1');
  assert.equal(ui.extra.textContent, '0');
  ui.set('', '3');
  assert.equal(ui.shared.textContent, '—');
  assert.equal(ui.extra.textContent, '—');
});

test('Arabic and Persian digits, grouping and inclusive upper limits', () => {
  const ui = mount('ar');
  ui.set('٧٬٥٠٠', '۴');
  assert.equal(ui.dates.textContent, '٣٠٬٠٠٠');
  assert.equal(ui.extra.textContent, '٢٢٬٥٠٠');
  assert.match(ui.draft(), /الأكياس الفردية: 30000/);
  ui.set('9,999,999', '999');
  assert.match(ui.draft(), /9989999001/);
});

test('invalid edits clear both totals and the draft until corrected', () => {
  const ui = mount();
  for (const value of ['', '0', '-1', '1.2', '1e2', '7,50', '١٫٥', '10000000', '4\nphone']) {
    ui.set(value, '3');
    assert.equal(ui.boxes['aria-invalid'], 'true');
    assert.ok(ui.error.textContent && ui.link.hidden);
    assert.equal(ui.link.href, undefined);
    assert.equal(ui.dates.textContent, '—');
    assert.equal(ui.pouches.textContent, '—');
  }
  ui.set('10', '1000');
  assert.equal(ui.each['aria-invalid'], 'true');
  ui.set('10', '2');
  assert.equal(ui.error.textContent, '');
  assert.equal(ui.link.hidden, false);
  assert.equal(ui.pouches.textContent, '20');
});
