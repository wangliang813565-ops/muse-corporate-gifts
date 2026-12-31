// The room: baked geometry and textures, ten zones, product markers, dimensions.
import * as T from './lib/three.js';
const { OrbitControls } = T;

const $ = s => document.querySelector(s), small = matchMedia('(max-width:820px)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const bar = $('#load i');

// ---------- files, with real progress
const conf = await (await fetch('room.json')).json(), zones = await (await fetch('zones.json')).json();
const total = conf.bytes; let got = 0;
const tick = n => { got += n; bar.style.width = Math.min(100, got / total * 100) + '%'; };
async function bytes(url) {
  const r = await fetch(url); if (!r.ok) throw Error(url);
  if (!r.body) { const b = await r.arrayBuffer(); tick(b.byteLength); return b; }
  const rd = r.body.getReader(), out = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; out.push(value); n += value.length; tick(value.length); }
  const a = new Uint8Array(n); let o = 0; for (const c of out) { a.set(c, o); o += c.length; } return a.buffer;
}
async function texture(url, srgb = true, flip = true) {
  const b = await createImageBitmap(new Blob([await bytes(url)]), { imageOrientation: flip ? 'flipY' : 'from-image', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).catch(() => null);
  if (!b) throw Error(url);
  const t = new T.Texture(b); t.flipY = false; if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (!flip) { t.generateMipmaps = false; t.minFilter = T.LinearFilter; } t.needsUpdate = true; return t;
}

// ---------- stage
const R = new T.WebGLRenderer({ canvas: $('#c'), antialias: true, powerPreference: 'high-performance' });
R.setPixelRatio(Math.min(devicePixelRatio, small ? 2 : 2)); R.toneMapping = T.NoToneMapping;
const S = new T.Scene(), haze = new T.Color('#ead6bb'); S.background = haze; S.fog = new T.Fog(haze, 62, 118);
{ const g = new T.SphereGeometry(150, 32, 24), p = g.attributes.position, c = new Float32Array(p.count * 3), a = new T.Color('#ead6bb'), b = new T.Color('#a9d3da'), q = new T.Color(); // sky for the eye-level views
  for (let i = 0; i < p.count; i++) { q.copy(a).lerp(b, Math.min(1, Math.max(0, p.getY(i) / 150 - .02) * 1.9)); q.toArray(c, i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false })); m.renderOrder = -2; S.add(m); }
const cam = new T.PerspectiveCamera(26, 1, .1, 260), C = new OrbitControls(cam, R.domElement);
Object.assign(C, { enableDamping: true, dampingFactor: .07, minPolarAngle: .12, maxPolarAngle: 1.36, minDistance: 2.6, maxDistance: 66, rotateSpeed: .62, zoomSpeed: .8, panSpeed: .7, screenSpacePanning: false });

const size = small ? 's' : 'l', file = n => `tex/${n}-${size}.${n === "ground" ? "jpg" : "webp"}`;
const jobs = [bytes('room.dat').then(b => new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), texture(file('ground')), conf.shadow ? texture('tex/shadow.png', false) : null, ...conf.maps.map(n => texture(file(n), true, false))];
const [buf, ground, shadow, ...maps] = await Promise.all(jobs); const map = Object.fromEntries(conf.maps.map((n, i) => [n, maps[i]]));

// ground: a photograph of the oasis from straight above, mirrored outward into haze
{ const G = conf.ground, g = new T.PlaneGeometry(G.size * 5, G.size * 5); ground.wrapS = ground.wrapT = T.MirroredRepeatWrapping; ground.repeat.set(5, 5); ground.offset.set(-2 + 0, -2 + 0);
  const m = new T.MeshBasicMaterial({ map: ground });
  if (shadow) { shadow.colorSpace = T.NoColorSpace; const s = conf.shadow;
    m.onBeforeCompile = q => { q.uniforms.sh = { value: shadow }; q.uniforms.bx = { value: new T.Vector4(s[0], s[1], s[2], s[3]) };
      q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 wxz;').replace('#include <project_vertex>', '#include <project_vertex>\nwxz=(modelMatrix*vec4(position,1.)).xz;');
      q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 wxz;uniform sampler2D sh;uniform vec4 bx;')
        .replace('#include <map_fragment>', '#include <map_fragment>\nvec2 st=(wxz-bx.xy)/(bx.zw-bx.xy);if(st.x>0.&&st.x<1.&&st.y>0.&&st.y<1.){float k=texture2D(sh,vec2(st.x,1.-st.y)).r;diffuseColor.rgb*=mix(vec3(.50,.43,.42),vec3(1.),k);}'); }; }
  const p = new T.Mesh(g, m); p.rotation.set(-Math.PI / 2, 0, G.turn); p.position.set(G.x, G.y, G.z); p.renderOrder = -1; S.add(p); }

// room pieces. Outer faces of the walls are dropped so the interior stays open from every side.
const L = conf.outline, inside = (x, z) => { let k = false; for (let i = 0, j = L.length - 1; i < L.length; j = i++) if ((L[i][1] > z) !== (L[j][1] > z) && x < (L[j][0] - L[i][0]) * (z - L[i][1]) / (L[j][1] - L[i][1]) + L[i][0]) k = !k; return k; };
for (const d of conf.parts) {
  const q = new Uint16Array(buf, d.pos, d.nv * 4), v = new Float32Array(d.nv * 3); for (let i = 0; i < d.nv; i++) for (let k = 0; k < 3; k++) v[i * 3 + k] = q[i * 4 + k] / 65535 * d.span[k] + d.lo[k];
  let ix = d.w === 2 ? new Uint16Array(buf, d.idx, d.ni) : new Uint32Array(buf, d.idx, d.ni);
  if (d.cut) { const keep = [], a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3();
    for (let i = 0; i < d.ni; i += 3) { a.fromArray(v, ix[i] * 3); b.fromArray(v, ix[i + 1] * 3); c.fromArray(v, ix[i + 2] * 3); n.subVectors(b, a).cross(c.clone().sub(a)).normalize(); a.add(b).add(c).divideScalar(3);
      if (Math.abs(n.y) < .5 && a.y > .02 && !inside(a.x + n.x * .3, a.z + n.z * .3)) continue; keep.push(ix[i], ix[i + 1], ix[i + 2]); }
    ix = new (d.nv < 65536 ? Uint16Array : Uint32Array)(keep); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(v, 3)); g.setIndex(new T.BufferAttribute(ix, 1));
  let m;
  if (d.glass) m = new T.MeshBasicMaterial({ color: '#dff1ee', transparent: true, opacity: .16, depthWrite: false, side: T.DoubleSide, fog: false });
  else if (d.uv !== undefined && map[d.map]) { g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(buf, d.uv, d.nv * 2), 2, true)); m = new T.MeshBasicMaterial({ map: map[d.map], side: d.cut ? T.FrontSide : T.DoubleSide, fog: false }); }
  else { g.computeVertexNormals(); m = new T.MeshLambertMaterial({ color: new T.Color(...d.col), flatShading: true, fog: false }); if (!S.userData.lit) { S.add(new T.HemisphereLight('#fff', '#d8c3a4', 2.2)); const s = new T.DirectionalLight('#fff3df', 2.4); s.position.set(20, 17, -3); S.add(s); S.userData.lit = 1; } }
  if (/^shell_floor/.test(d.name)) { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -4; }
  const o = new T.Mesh(g, m); if (d.glass) o.renderOrder = 5; S.add(o);
}

// ---------- camera: turn it from above, or walk through at eye level
const V = (x, y, z) => new T.Vector3(x, y, z), sph = (az, pol, r) => V(Math.sin(az) * Math.sin(pol), Math.cos(pol), Math.cos(az) * Math.sin(pol)).multiplyScalar(r);
const port = () => innerWidth / innerHeight, tall = () => port() < .8, narrow = () => innerWidth <= 820, flat = () => tall() ? 34 : 26, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wide = () => { const p = port(); return tall() ? { to: V(0, 0, 0), az: -1.2, pol: .8, r: 29.5 / p } : { to: V(0, 0, .6), az: conf.home[0], pol: conf.home[1], r: Math.min(41 / Math.min(1, p / 1.7), 66) }; };
const zoneView = z => { const v = conf.views[z.n - 1], p = port(); return { to: V(v.x, v.y ?? .5, v.z), az: v.az, pol: v.pol, r: v.r * (p > 1.2 ? 1 : Math.min(1.9, 1.15 / p)) }; };
const eyeFov = h => tall() ? 64 : clamp(2 * Math.atan(18 / h / Math.max(1.25, port())) * 180 / Math.PI, 40, 58);
let fov = 26, walk = false, fly = null, now = null, sway = !calm, t0 = performance.now(), ox = 0, oy = 0;
const me = { x: 0, y: 1.3, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0 }, keys = new Set(), stick = { x: 0, y: 0 };
const free = () => walk ? [0, tall() ? innerHeight * .04 : 0] : tall() || narrow() ? [0, now ? innerHeight * .17 : innerHeight * (tall() ? -.055 : .02)] : [now ? 34 : -innerWidth * .088, now ? 0 : -innerHeight * .105]; // keep the subject centred between the panels
function shift() { const [a, b] = free(); ox += (a - ox) * .09; oy += (b - oy) * .09; cam.setViewOffset(innerWidth, innerHeight, ox, oy, innerWidth, innerHeight); }
function place(v) { cam.position.copy(v.to).add(sph(v.az, v.pol, v.r)); C.target.copy(v.to); cam.lookAt(v.to); }
const look = (yaw, pitch) => new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, 0, 'YXZ'));
function start(b, n = 1500) { sway = false; C.enabled = false; keys.clear(); stick.x = stick.y = 0; fly = { t: performance.now(), n: calm ? 1 : n, a: { p: cam.position.clone(), q: cam.quaternion.clone(), to: C.target.clone(), fov }, b }; }
function go(v) { // to a view from above
  const wasWalk = walk; walk = false; mode(); const f = cam.position.clone().sub(C.target), r = f.length(), az = Math.atan2(f.x, f.z), pol = Math.acos(clamp(f.y / r, -1, 1)); let d = v.az - az; d = Math.atan2(Math.sin(d), Math.cos(d));
  const p = v.to.clone().add(sph(v.az, v.pol, v.r)); start({ ...v, p, fov: flat(), arc: wasWalk ? null : { az, pol, r, d } }, wasWalk ? 1800 : 1500);
}
function enter(e) { // to a standing point
  const d = V(...e.t).sub(V(...e.p)).normalize(); walk = true; mode(); Object.assign(me, { x: e.p[0], y: e.p[1], z: e.p[2], yaw: Math.atan2(-d.x, -d.z), pitch: Math.asin(d.y), vx: 0, vz: 0 });
  start({ p: V(...e.p), fov: eyeFov(e.h), q: look(me.yaw, me.pitch), walk: true }, 1900);
}
function mode() { document.body.classList.toggle('walk', walk); $('#walk').ariaPressed = String(walk); $('#walk span').textContent = walk ? 'See from above' : 'Walk inside'; }

// floor map: 10 cm cells, 1 where furniture or a wall stands
const F = conf.floor, cells = Uint8Array.from(atob(F.map), c => c.charCodeAt(0)), solid = (x, z) => { const i = Math.floor((x - F.x) / F.s), j = Math.floor((z - F.z) / F.s); if (i < 0 || j < 0 || i >= F.w || j >= F.h) return true; const k = j * F.w + i; return !!(cells[k >> 3] >> (7 - (k & 7)) & 1); };
const blocked = (x, z) => solid(x, z) || solid(x + .17, z) || solid(x - .17, z) || solid(x, z + .17) || solid(x, z - .17);
const on = (...k) => k.some(q => keys.has(q)) ? 1 : 0;
function drive(dt) {
  const fw = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') - stick.y, sd = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + stick.x, m = Math.hypot(fw, sd), k = m > 1 ? 1 / m : 1, run = on('ShiftLeft', 'ShiftRight') ? 1.9 : 1, soft = 1 - Math.exp(-dt * 9);
  if (walk) {
    const s = Math.sin(me.yaw), c = Math.cos(me.yaw), v = 1.9 * run * k; me.vx += ((-s * fw + c * sd) * v - me.vx) * soft; me.vz += ((-c * fw - s * sd) * v - me.vz) * soft;
    const free0 = !blocked(me.x, me.z), nx = me.x + me.vx * dt, nz = me.z + me.vz * dt; if (!free0 || !blocked(nx, me.z)) me.x = clamp(nx, F.x, F.x + F.w * F.s); else me.vx = 0; if (!free0 || !blocked(me.x, nz)) me.z = clamp(nz, F.z, F.z + F.h * F.s); else me.vz = 0;
    if (m > .05) me.y += (1.32 - me.y) * soft * .25; cam.position.set(me.x, me.y, me.z); cam.quaternion.copy(look(me.yaw, me.pitch));
  } else {
    if (m > .02) { sway = false; const a = Math.atan2(cam.position.x - C.target.x, cam.position.z - C.target.z), s = Math.sin(a), c = Math.cos(a), v = cam.position.distanceTo(C.target) * .42 * run * k * dt, x = clamp(C.target.x + (-s * fw + c * sd) * v, -13, 13), z = clamp(C.target.z + (-c * fw - s * sd) * v, -9, 9);
      cam.position.x += x - C.target.x; cam.position.z += z - C.target.z; C.target.x = x; C.target.z = z; }
    C.target.y = clamp(C.target.y, 0, 2.2); C.update();
  }
  return m;
}
const ease = x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2, mix = (a, b, k) => a + (b - a) * k;
function step(t) { const { a, b } = fly, k = ease(Math.min(1, (t - fly.t) / fly.n)); fov = mix(a.fov, b.fov, k);
  if (b.walk) { cam.position.lerpVectors(a.p, b.p, k); cam.position.y += Math.sin(Math.PI * k) * .6; cam.quaternion.slerpQuaternions(a.q, b.q, ease(k)); }
  else if (b.arc) { const c = b.arc; C.target.lerpVectors(a.to, b.to, k); place({ to: C.target.clone(), az: c.az + c.d * k, pol: mix(c.pol, b.pol, k), r: mix(c.r, b.r, k) + Math.sin(Math.PI * k) * Math.min(6, a.to.distanceTo(b.to) * .45) }); }
  else { cam.position.lerpVectors(a.p, b.p, k); const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(b.p, b.to, V(0, 1, 0))); cam.quaternion.slerpQuaternions(a.q, q, k); C.target.copy(b.to); }
  if (t - fly.t >= fly.n) { fly = null; C.enabled = !walk; if (!walk) C.update(); } }

// input
const typing = e => e.target.closest?.('input,textarea,select') || e.metaKey || e.ctrlKey || e.altKey, MOVE = /^(Key[WASD]|Arrow(Up|Down|Left|Right)|Shift(Left|Right))$/;
addEventListener('keydown', e => { if (typing(e)) return; if (e.key === 'Escape') return walk ? $('#walk').click() : whole(); if (!MOVE.test(e.code)) return; if (!e.code.startsWith('Shift')) e.preventDefault(); if (document.activeElement !== document.body) document.activeElement?.blur?.(); keys.add(e.code); cap(e.code, true); });
addEventListener('keyup', e => { keys.delete(e.code); cap(e.code, false); }); addEventListener('blur', () => { keys.clear(); document.querySelectorAll('#keys kbd').forEach(k => k.classList.remove('on')); });
const capOf = { ArrowUp: 'KeyW', ArrowLeft: 'KeyA', ArrowDown: 'KeyS', ArrowRight: 'KeyD' }, cap = (c, v) => document.querySelector(`#keys kbd[data-k=${capOf[c] || c}]`)?.classList.toggle('on', v);
for (const k of document.querySelectorAll('#keys kbd')) { const c = k.dataset.k, up = () => { keys.delete(c); cap(c, false); }; k.addEventListener('pointerdown', e => { e.preventDefault(); k.setPointerCapture(e.pointerId); keys.add(c); cap(c, true); }); k.addEventListener('pointerup', up); k.addEventListener('pointercancel', up); }
const cv = R.domElement, drag = new Map(); let spread = 0;
cv.addEventListener('pointerdown', e => { sway = false; if (!walk) return; drag.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => { const p = drag.get(e.pointerId); if (!p || !walk || fly) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (drag.size > 1) return; const k = fov * Math.PI / 180 / innerHeight * 1.15; me.yaw += dx * k; me.pitch = clamp(me.pitch + dy * k, -1.1, .8); });
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => drag.delete(e.pointerId));
cv.addEventListener('wheel', e => { sway = false; if (!walk) return; e.preventDefault(); fov = clamp(fov + e.deltaY * .02, 26, 70); }, { passive: false });
{ const j = $('#stick'), n = j.firstElementChild; let id = null; const mv = e => { const r = j.getBoundingClientRect(), q = r.width / 2; let x = (e.clientX - r.left - q) / (q * .62), y = (e.clientY - r.top - q) / (q * .62); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; n.style.transform = `translate(${x * q * .5}px,${y * q * .5}px)`; }, up = () => { id = null; stick.x = stick.y = 0; n.style.transform = ''; };
  j.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; j.setPointerCapture(id); mv(e); }); j.addEventListener('pointermove', e => e.pointerId === id && mv(e)); j.addEventListener('pointerup', up); j.addEventListener('pointercancel', up); }

// ---------- zones, card, markers
const list = $('#zones'), card = $('#card'), pins = $('#pins'), marks = [];
for (const z of zones) {
  const li = document.createElement('li'), b = document.createElement('button'), i = document.createElement('i'); i.textContent = z.n; b.append(i, z.name); b.onclick = () => open(z); li.append(b); list.append(li); z.btn = b;
  for (const it of z.items) it.at.forEach((p, k) => { if (k) return; const e = document.createElement('button'), s = document.createElement('span'); e.className = 'pin'; s.textContent = it.code; e.append(s); e.title = it.name; e.ariaLabel = it.code + ' ' + it.name; e.onclick = () => pick(z, it); pins.append(e); marks.push({ z, it, e, p: V(p[0], p[1] + .06, p[2]) }); });
}
function open(z, move = true) {
  now = z; sway = false; document.body.classList.add('in'); for (const q of zones) q.btn.setAttribute('aria-current', q === z); z.btn.scrollIntoView?.({ inline: 'center', block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  card.querySelector('h2').textContent = z.name; card.querySelector('p').textContent = z.line; const ul = card.querySelector('ul'); ul.replaceChildren();
  for (const it of z.items) { const li = document.createElement('li'), b = document.createElement('button'), c = document.createElement('b'), n = document.createElement('span'), q = document.createElement('span'); c.textContent = it.code; n.textContent = it.name; q.textContent = it.at.length > 1 ? '× ' + it.at.length : ''; b.append(c, n, q);
    if (it.size) { const s = document.createElement('small'); s.textContent = it.size; b.append(s); } b.onclick = () => pick(z, it); b.dataset.c = it.code; b.ariaPressed = 'false'; li.append(b); ul.append(li); }
  card.scrollTop = 0; card.classList.add('on'); document.body.classList.add('in'); marks.forEach(m => m.e.classList.remove('sel')); if (move) walk ? enter(conf.eyes[z.n]) : go(zoneView(z)); if (location.hash !== '#zone-' + z.n) history.replaceState(null, '', '#zone-' + z.n);
}
function pick(z, it) {
  if (walk) { if (now !== z) open(z, false); mark(it); return; }
  if (now !== z) open(z, false); mark(it); const v = zoneView(z), p = it.at[0]; go({ to: V(p[0], Math.max(.25, p[1] * .55), p[2]), az: v.az, pol: Math.min(v.pol + .12, 1.2), r: Math.max(small ? 5.2 : 4.6, v.r * .5) * (tall() ? 1.5 : 1) });
}
function mark(it) { for (const b of card.querySelectorAll('li button')) { const k = +b.dataset.c === it.code; b.ariaPressed = String(k); if (k) b.scrollIntoView({ block: 'nearest' }); } marks.forEach(m => m.e.classList.toggle('sel', m.it === it)); }
function whole() { now = null; card.classList.remove('on'); document.body.classList.remove('in'); for (const q of zones) q.btn.removeAttribute('aria-current'); go(wide()); history.replaceState(null, '', location.pathname + location.search); }
$('#walk').onclick = () => walk ? now ? go(zoneView(now)) : whole() : enter(now ? conf.eyes[now.n] : conf.door);
$('#all').onclick = $('#x').onclick = whole; 

// ---------- dimensions
const dims = new T.Group(); dims.visible = false; S.add(dims); const labels = [];
for (const [a, b, t] of conf.dims) { const A = V(...a), B = V(...b), d = B.clone().sub(A).normalize(), s = V(-d.z, 0, d.x).multiplyScalar(.32), mt = new T.MeshBasicMaterial({ color: '#8c3711' });
  for (const [p, q] of [[A, B], [A.clone().add(s), A.clone().sub(s)], [B.clone().add(s), B.clone().sub(s)]]) { const l = p.distanceTo(q), m = new T.Mesh(new T.BoxGeometry(.07, .02, l), mt); m.position.copy(p).lerp(q, .5); m.lookAt(q); dims.add(m); }
  const e = document.createElement('div'); e.className = 'dim'; e.textContent = t; pins.append(e); labels.push({ e, p: A.clone().lerp(B, .5) }); }
$('#dims').onclick = e => { const v = dims.visible = !dims.visible; e.currentTarget.ariaPressed = String(v); if (v && (now || walk)) whole(); };

// ---------- loop
const resize = () => { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; if (!walk) fov = flat(); if (!now && !fly && !walk) place(wide()); cam.updateProjectionMatrix(); };
addEventListener('resize', resize);
let boxes = []; const hidden = (x, y) => boxes.some(b => x > b.left - 10 && x < b.right + 10 && y > b.top - 4 && y < b.bottom + 22), measure = () => { boxes = narrow() ? [] : [list, card.classList.contains('on') ? card : null].filter(Boolean).map(e => e.getBoundingClientRect()); }; setInterval(measure, 400);
const P = V(); function put(e, p, vis) { P.copy(p).project(cam); vis = vis && P.z < 1 && Math.abs(P.x) < 1.05 && Math.abs(P.y) < 1.05 && !hidden((P.x + 1) / 2 * innerWidth, (1 - P.y) / 2 * innerHeight); e.classList.toggle('on', vis); e.classList.toggle('far', !vis); if (vis) e.style.transform = `translate(${((P.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - P.y) / 2 * innerHeight).toFixed(1)}px)`; }
const near = () => { let best = null, d = 1e9; for (const m of marks) { const q = Math.hypot(m.p.x - me.x + Math.sin(me.yaw) * 1.6, m.p.z - me.z + Math.cos(me.yaw) * 1.6); if (q < d) { d = q; best = m.z; } } return d < 3 ? best : null; };
let last = performance.now(), since = 0;
function frame(t) {
  const dt = Math.min(.05, (t - last) / 1000); last = t; let m = 0;
  if (fly) step(t); else if (sway && !now && !walk) { const w = wide(); w.az += Math.sin((t - t0) / 9000) * (tall() ? .14 : .30); place(w); m = drive(dt); } else m = drive(dt);
  if (m) document.body.classList.add('moved');
  if (walk && !fly && m && t - since > 350) { since = t; const z = near(); if (z && z !== now) open(z, false); }
  { const n = walk ? 9 : 62, f = walk ? 42 : 118; S.fog.near += (n - S.fog.near) * .06; S.fog.far += (f - S.fog.far) * .06; }
  { const r = walk || fly?.b.walk ? .3 : cam.position.distanceTo(C.target); cam.near = walk ? .06 : Math.max(.06, r * .16); cam.far = walk ? 170 : r + 190; }
  cam.fov = fov; shift(); R.render(S, cam);
  for (const k of marks) put(k.e, k.p, walk ? !fly && Math.hypot(k.p.x - me.x, k.p.z - me.z) < 4.6 && k.z === now : now === k.z && !(fly && t - fly.t < 700));
  for (const l of labels) put(l.e, l.p, dims.visible && !walk);
}
resize(); place(wide()); R.setAnimationLoop(frame); requestAnimationFrame(() => requestAnimationFrame(() => { t0 = performance.now(); $('#load').classList.add('off'); setTimeout(() => $('#load').remove(), 1000);
  const h = /^#zone-(\d+)$/.exec(location.hash); if (h && zones[h[1] - 1]) open(zones[h[1] - 1]); }));
window.room = { cam, C, conf, zones, open, whole, enter, me, keys, S, R, place, stop: () => { sway = false; } };
