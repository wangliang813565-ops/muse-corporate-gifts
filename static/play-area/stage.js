// loads the room and keeps the fur, light and reflections in step with the camera
import * as T from './lib/three.js';
import { geometry, luts, curls, maker } from './lit.js';
export async function room({ base = '', small = false, conf, buf, picture, scene, eyes, aniso = 8 }) {
  const b = new Uint8Array(buf), sz = small ? 's' : 'l', file = n => `${base}tex/${n}-${sz}.webp`;
  const need = [...new Set([...conf.light, ...conf.parts.map(d => d.tex).filter(Boolean)])];
  const [det, ...rest] = await Promise.all([picture(file('detail'), 'raw'), ...conf.env.map(i => picture(`${base}tex/env${i}.webp`, 'env')), ...need.map(n => picture(file(n), n.endsWith('_l') ? 'flip' : 'map'))]);
  const env = Object.fromEntries(conf.env.map((n, i) => [n, rest[i]])), map = Object.fromEntries(need.map((n, i) => [n, rest[conf.env.length + i]]));
  const w = det.width, L = conf.layers, px = det.data, detail = new T.DataArrayTexture(px, w, w, L); detail.wrapS = detail.wrapT = T.RepeatWrapping; detail.magFilter = T.LinearFilter; detail.minFilter = T.LinearMipmapLinearFilter; detail.generateMipmaps = true; detail.anisotropy = aniso; detail.needsUpdate = true;
  const pal = new Uint8Array(8 * Math.max(1, conf.palette.length) * 4); conf.palette.forEach((p, j) => { for (let i = 0; i < 8; i++) { const h = p[Math.min(i, p.length - 1)].slice(1), o = (j * 8 + i) * 4; for (let k = 0; k < 3; k++) pal[o + k] = parseInt(h.slice(k * 2, k * 2 + 2), 16); pal[o + 3] = p.length; } });
  const palette = new T.DataTexture(pal, 8, Math.max(1, conf.palette.length), T.RGBAFormat); palette.needsUpdate = true; const [curl, hair] = curls(), M = maker({ lut: luts(b, conf.lut), detail, palette, curl, hair }), fur = [];
  const near = d => { const m = /^zone(\d+)/.exec(d.zone); if (m && env[+m[1]]) return env[+m[1]]; let c = [0, 1, 2].map(k => d.lo[k] + d.span[k] / 2), q = null, s = 1e9; for (const n of conf.env) { const e = eyes[n]; if (!e) continue; const l = Math.hypot(e.p[0] - c[0], e.p[2] - c[2]); if (l < s) { s = l; q = env[n]; } } return q || env[conf.env[0]]; };
  // the outer faces of the walls are dropped so the interior stays open from every side
  const L2 = conf.outline, inside = (x, z) => { let k = false; for (let i = 0, j = L2.length - 1; i < L2.length; j = i++) if ((L2[i][1] > z) !== (L2[j][1] > z) && x < (L2[j][0] - L2[i][0]) * (z - L2[i][1]) / (L2[j][1] - L2[i][1]) + L2[i][0]) k = !k; return k; };
  const open = (g, d) => { const q = g.attributes.position.array, ix = g.index.array, keep = [], P = i => new T.Vector3(q[i * 4] / 65535 * d.span[0] + d.lo[0], q[i * 4 + 1] / 65535 * d.span[1] + d.lo[1], q[i * 4 + 2] / 65535 * d.span[2] + d.lo[2]);
    for (let i = 0; i < ix.length; i += 3) { const a = P(ix[i]), e = P(ix[i + 1]), c = P(ix[i + 2]), n = e.clone().sub(a).cross(c.clone().sub(a)).normalize(), top = Math.max(a.y, e.y, c.y); a.add(e).add(c).divideScalar(3); if (Math.abs(n.y) < .5 && top > .3 && !inside(a.x + n.x * .3, a.z + n.z * .3)) continue; keep.push(ix[i], ix[i + 1], ix[i + 2]); }
    g.setIndex(new T.BufferAttribute(new ix.constructor(keep), 1)); };
  for (const d of conf.parts) {
    const g = geometry(b, d), m = M.make(d, { lm: map[d.zone + '_l'], env: near(d), art: map[d.tex] });
    if (conf.outline && /^shell/.test(d.zone) && d.kind !== 'fur') { open(g, d); m.side = T.FrontSide; } if (d.zone === 'shell_floor') { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -4; }
    if (d.kind === 'fur') for (const [s, n, x, y, z, r] of d.chunks) { const q = new T.InstancedBufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); q.setDrawRange(s, n); q.instanceCount = 1; q.boundingSphere = new T.Sphere(new T.Vector3(x, y, z), r + .03); const mm = m.clone(); mm.uniforms = { ...m.uniforms, layers: { value: 1 } }; const o = new T.Mesh(q, mm); o.userData.zone = d.zone; scene.add(o); fur.push(o); }
    else { const o = new T.Mesh(g, m); o.userData.zone = d.zone; if (d.kind === 'clear') o.renderOrder = 4; scene.add(o); }
  }
  const p = new T.Vector3();
  return { fur, base: M.base, tick(cam, h, rich = 1) { // more pile the larger a product stands on the screen
    const k = h / (2 * Math.tan(cam.fov * Math.PI / 360)); for (const o of fur) { const s = o.geometry.boundingSphere, dist = Math.max(.3, p.copy(s.center).distanceTo(cam.position) - s.radius * .6), px = .008 * k / dist, n = Math.max(1, Math.min(18, Math.round(px * 1.25 * rich + 1))); o.geometry.instanceCount = n; o.material.uniforms.layers.value = n; } } };
}
export async function picture(url, kind, bytes) {
  const blob = new Blob([await bytes(url)]), b = await createImageBitmap(blob, { imageOrientation: kind === 'flip' ? 'flipY' : 'from-image', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  if (kind === 'raw') { const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); return x.getImageData(0, 0, b.width, b.height); }
  const t = new T.Texture(b); t.flipY = false; t.colorSpace = T.NoColorSpace; if (kind === 'env') { t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.wrapS = T.RepeatWrapping; } else { t.anisotropy = 8; if (kind === 'map') t.wrapS = t.wrapT = T.RepeatWrapping; } t.needsUpdate = true; return t;
}
