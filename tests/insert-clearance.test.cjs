const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const script = read('static/js/insert-clearance.js');
const html = read('layouts/partials/insert-clearance.html');

function mount(lang = 'en') {
  const handlers = {};
  const listen = (type, fn) => { handlers[type] = fn; };
  const defaults = { boxL: 240, boxW: 160, boxH: 60, itemL: 108, itemW: 142, itemH: 52, edge: 8, divider: 4, base: 6, top: 3 };
  const fields = Object.entries(defaults).map(([mm, value]) => ({
    dataset: { mm }, value: String(value), disabled: true,
    setAttribute(key, value) { this[key] = value; }
  }));
  const link = { href: 'https://wa.me/123?text=example', removeAttribute(key) { delete this[key]; } };
  const fit = { dataset: {} };
  const nodes = { '[data-fit]': fit, '[data-send-link]': link };
  const outputs = name => ['L', 'W', 'H'].map(key => nodes['[data-' + name + '="' + key + '"]'] = {});
  const clear = outputs('clear'), gap = outputs('gap');
  const source = 'https://gifts.aimuse.ae/blog/example/';
  const draft = JSON.parse([...html.matchAll(/\$draft :?= (".*?") }}/g)][lang === 'ar' ? 1 : 0][1]);
  const root = {
    dataset: { draft, source }, addEventListener: listen, querySelector: key => nodes[key],
    querySelectorAll: key => key === '[data-mm]' ? fields : []
  };
  const documentElement = { lang, dataset: {} };
  const document = { documentElement, getElementById: id => id === 'insert-clearance' ? root : null, addEventListener: listen };
  vm.runInNewContext(script, { URL, document });
  return {
    link, fit, source, fields,
    clear: () => clear.map(node => node.textContent),
    gap: () => gap.map(node => node.textContent),
    draft: () => new URL(link.href).searchParams.get('text'),
    set(key, value) {
      const field = fields.find(f => f.dataset.mm === key);
      field.value = String(value);
      handlers.input();
      return field;
    },
    ref(value) { documentElement.dataset.enquiryReference = value; handlers['gift-enquiry-reference-changed'](); }
  };
}

test('closed-lid example, signed total clearance and static fallback', () => {
  const ui = mount();
  assert.ok(ui.fields.every(field => !field.disabled));
  assert.deepEqual(ui.clear(), ['110', '144', '51']);
  assert.deepEqual(ui.gap(), ['+2', '+2', '−1']);
  assert.equal(ui.fit.dataset.state, 'negative');
  assert.match(ui.fit.textContent, /Height.*1 mm/);
  assert.match(ui.draft(), /240 × 160 × 60[\s\S]*108 × 142 × 52[\s\S]*110 × 144 × 51[\s\S]*\+2 \/ \+2 \/ −1/);
  assert.ok(ui.draft().endsWith(ui.source));
  assert.match(html, /data-send-link href="{{ \$contact }}"/);
  assert.match(html, /\.Site.Params.whatsapp/);
  const pairs = [...html.matchAll(/"(box|item|edge|divider|base|top|clear|gap)" "([\d+−][^"]*)"/g)];
  assert.equal(pairs.length, 8);
  for (const [, , value] of pairs) assert.ok(ui.draft().includes(value));
});

test('zero is distinct from interference and positive space, without an assumed tolerance', () => {
  const ui = mount();
  ui.set('itemH', 51);
  assert.equal(ui.fit.dataset.state, 'zero');
  assert.equal(ui.gap()[2], '0');
  ui.set('itemH', 50);
  assert.equal(ui.fit.dataset.state, 'positive');
  assert.equal(ui.gap()[2], '+1');
  ui.set('itemL', 111);
  ui.set('itemW', 146);
  assert.deepEqual(ui.gap(), ['−1', '−2', '+1']);
  assert.match(ui.fit.textContent, /Length.*Width/);
  assert.ok(!ui.link.hidden);
});

test('Arabic and Persian decimals preserve half hundredths and exact zero', () => {
  const ui = mount('ar');
  ui.set('divider', '٤٫٠١');
  ui.set('top', '۳٫۲');
  ui.set('itemH', '٥٠٫٨');
  assert.deepEqual(ui.clear(), ['١٠٩٫٩٩٥', '١٤٤', '٥٠٫٨']);
  assert.deepEqual(ui.gap(), ['+١٫٩٩٥', '+٢', '٠']);
  assert.match(ui.draft(), /المنتج المغلّف.*108 × 142 × 50.8/);
  assert.match(ui.draft(), /109\.995 × 144 × 50\.8/);
});

test('invalid input and non-positive usable space clear stale results and link, then recover', () => {
  const ui = mount();
  for (const bad of ['', '0', '-1', '1.001', '12abc', '2e1', '10000', '1,000', '4\nRef: X']) {
    assert.equal(ui.set('itemW', bad)['aria-invalid'], 'true');
    assert.equal(ui.link.href, undefined);
    assert.ok(ui.link.hidden);
    assert.deepEqual(ui.gap(), ['—', '—', '—']);
  }
  ui.set('itemW', '9999.99');
  assert.equal(ui.fit.dataset.state, 'negative');
  ui.set('itemW', 142);
  for (const [key, value] of [['top', 54], ['edge', 81], ['divider', 240]]) {
    ui.set(key, value);
    assert.equal(ui.fit.dataset.state, 'error');
    assert.deepEqual(ui.clear(), ['—', '—', '—']);
    assert.equal(ui.link.href, undefined);
    ui.set(key, 0);
    assert.ok(!ui.link.hidden);
  }
  assert.deepEqual(ui.clear(), ['120', '160', '54']);
});

test('consent changes preserve the measurements and canonical source, without duplicating tags', () => {
  const ui = mount();
  ui.ref('CG-GIFTS');
  ui.set('edge', '7.5');
  assert.equal(ui.draft().split('Ref: CG-GIFTS').length, 2);
  ui.ref('');
  assert.ok(ui.draft().endsWith(ui.source));
  assert.doesNotMatch(ui.draft(), /Ref:|\{[a-z]+\}/);
  assert.match(ui.draft(), /110\.5 × 145 × 51/);
  assert.equal(new URL(ui.link.href).pathname, '/123');
});
