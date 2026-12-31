// Source of static/js/product-design.js. Labels and copy live in the page; this file only drives the 3D stage.
import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js'
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js'

const stage = document.querySelector('[data-design-stage]')
const canvas = stage.querySelector('canvas')
const frame = canvas.parentElement
const status = stage.querySelector('[data-stage-status]')
const base = stage.dataset.models
const rtl = document.documentElement.dir === 'rtl'
const still = matchMedia('(prefers-reduced-motion:reduce)').matches
const rgb = a => new T.Color(...a)
const FINISH = {
  pearl: {metal: [.80, .815, .835], ring: [.20, .43, .70], leather: '#243b64', stitch: '#6888b8', coat: .10},
  sand: {metal: [.665, .565, .425], ring: [.66, .48, .27], leather: '#16625f', stitch: '#c4ac80', coat: .28},
  rose: {metal: [.80, .545, .445], ring: [.70, .37, .255], leather: '#641721', stitch: '#b25c5c', coat: .24}
}
const polished = a => a.map(x => Math.min(.95, x * .72 + .27))
const view = (az, el, d, z, x = 0, y = 0) => ({az: az * Math.PI / 180, el: el * Math.PI / 180, d, t: new T.Vector3(x * .001, z * .001, -y * .001)})
const VIEW = {
  front: view(-14, 15, .66, 80), leather: view(-8, 10, .30, 74, 31, -3), button: view(-45, 8, .32, 80, 22, -22),
  top: view(-24, 46, .42, 142), back: view(130, 13, .66, 80), hinge: view(116, 16, .27, 126, -22, 22), open: view(-30, 34, .86, 106, -9, 9),
  size: view(-14, 3, .74, 78), bowl: view(-30, 40, .64, 128, -4, 4), start: view(-40, 7, .34, 76, 20, -20), smoke: view(-24, 7, 1.12, 146), clean: view(-30, 26, .98, 126, -9, 9), show: view(-14, 13, .70, 82)
}

// A plain wheel scrolls the page. Trackpad pinch and ctrl + wheel zoom the model.
canvas.addEventListener('wheel', e => { if (!e.ctrlKey) e.stopImmediatePropagation() }, {capture: true})

const renderer = new T.WebGLRenderer({canvas, antialias: true})
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.toneMapping = T.NeutralToneMapping
const scene = new T.Scene()
scene.background = new T.Color(stage.dataset.background)
const camera = new T.PerspectiveCamera(17, 1, .05, 8)
const controls = new OrbitControls(camera, canvas)
Object.assign(controls, {enableDamping: true, dampingFactor: .07, enablePan: false, minDistance: .17, maxDistance: 1.5, minPolarAngle: .25, maxPolarAngle: 1.6, rotateSpeed: .75})
canvas.style.touchAction = 'pan-y'

const material = {}, texture = {}, maps = {}
let lid, floor, props, fly = null, idle = true, dirty = 2, open = 0, openTo = 0, finish = stage.dataset.finish, visible = true, running = false, last = 0

function place(q) {
  const c = Math.cos(q.el)
  camera.position.set(q.t.x + q.d * c * Math.cos(q.az), q.t.y + q.d * Math.sin(q.el), q.t.z - q.d * c * Math.sin(q.az))
  controls.target.copy(q.t)
}
function current() {
  const o = camera.position.clone().sub(controls.target), d = o.length()
  return {az: Math.atan2(-o.z, o.x), el: Math.asin(o.y / d), d, t: controls.target.clone()}
}
// Narrow frames step back so the whole object stays in view.
function fit(q) {
  const ratio = frame.clientWidth / frame.clientHeight
  const narrow = (q.d > .5 ? .66 : .80) / ratio
  // The demo keeps its caption and buttons clear on phones, and stays close for the button.
  if (demo.on && ratio < 1) return {...q, d: q.d * (q.d < .4 ? Math.min(Math.max(1, narrow), 1.3) : Math.max(1.06, narrow) * 1.14)}
  return {...q, d: q.d * Math.max(1, narrow)}
}
function go(b, ms = 1100) {
  const a = current()
  b = {...b}
  while (b.az - a.az > Math.PI) b.az -= 2 * Math.PI
  while (b.az - a.az < -Math.PI) b.az += 2 * Math.PI
  fly = {a, b, ms, start: performance.now()}
  idle = false
}
const press = (name, value) => stage.querySelectorAll(`[data-${name}]`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset[name] === value)))

function size() {
  const w = frame.clientWidth, h = frame.clientHeight
  if (!w || !h) return
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  // The copy sits beside the object on wide screens; CSS owns the amount of shift.
  const shift = parseFloat(getComputedStyle(stage).getPropertyValue('--stage-shift')) || 0
  if (shift) camera.setViewOffset(w, h, (rtl ? 1 : -1) * shift * w, 0, w, h)
  else camera.clearViewOffset()
  camera.updateProjectionMatrix()
  dirty = 2
}

const load = (name, color) => texture[name] ??= new T.TextureLoader().loadAsync(base + name).then(t => {
  t.flipY = false
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 8
  if (color) t.colorSpace = T.SRGBColorSpace
  return t
})
const leather = id => Promise.all([load(`leather-normal-${id}.jpg`), load(`leather-surface-${id}.jpg`)])

async function dress(id) {
  finish = id
  press('finish', id)
  stage.querySelectorAll('[data-finish-name]').forEach(n => { n.hidden = n.dataset.finishName !== id })
  const [normal, surface] = await leather(id)
  if (finish !== id) return
  const s = FINISH[id], l = material.leather
  material.metal.color.copy(rgb(s.metal))
  material.edge.color.copy(rgb(polished(s.metal)))
  material.ring.color.copy(rgb(s.ring))
  material.stitch.color.set(s.stitch)
  l.color.set(s.leather)
  l.normalMap = l.clearcoatNormalMap = normal
  l.roughnessMap = l.metalnessMap = l.aoMap = surface
  l.clearcoat = s.coat
  l.needsUpdate = true
  dirty = 2
}

const lidButton = stage.querySelector('[data-lid]')
function setLid(up) {
  openTo = up ? 1 : 0
  lidButton.textContent = up ? lidButton.dataset.close : lidButton.dataset.open
  lidButton.setAttribute('aria-pressed', String(up))
}

async function model() {
  const response = await fetch(base + 'wind-crown.glb')
  if (!response.ok) throw new Error(`model ${response.status}`)
  const total = +stage.dataset.bytes, reader = response.body.getReader(), parts = []
  let got = 0
  for (;;) {
    const {done, value} = await reader.read()
    if (done) break
    parts.push(value)
    got += value.length
    status.style.setProperty('--progress', Math.min(1, got / total))
  }
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await new Blob(parts).arrayBuffer(), '')
}

async function start() {
  const environment = new HDRLoader().loadAsync(base + 'studio.hdr')
  const [gltf, hdr, grain, ground] = await Promise.all([model(), environment, load('metal-normal.jpg'), load('floor.jpg', true), leather(finish)])
  hdr.mapping = T.EquirectangularReflectionMapping
  const pmrem = new T.PMREMGenerator(renderer)
  scene.environment = pmrem.fromEquirectangular(hdr).texture
  hdr.dispose()
  pmrem.dispose()
  scene.add(gltf.scene)
  lid = gltf.scene.getObjectByName('lid')
  gltf.scene.traverse(o => {
    if (!o.isMesh) return
    const m = o.material
    if (m.name === 'light') {
      o.material = material.light = new T.MeshBasicMaterial({color: LIT, toneMapped: false, side: T.DoubleSide, name: m.name})
      return
    }
    material[m.name] = m
    if (m.name === 'metal' || m.name === 'ring') { m.normalMap = grain; m.normalScale.set(.5, .5) }
  })
  ground.flipY = true
  ground.wrapS = ground.wrapT = T.ClampToEdgeWrapping
  ground.needsUpdate = true
  floor = new T.Mesh(new T.CircleGeometry(.445, 96), new T.MeshBasicMaterial({map: ground, toneMapped: false}))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -.0003
  scene.add(floor)
  props = buildProps(gltf.scene)
  await dress(finish)
  size()
  place(fit(VIEW.front))
  controls.update()
  new ResizeObserver(size).observe(frame)
  run()
  requestAnimationFrame(() => requestAnimationFrame(() => {
    stage.classList.add('is-live')
    canvas.tabIndex = 0
  }))
  const rest = () => Object.keys(FINISH).forEach(leather)
  if (!navigator.connection?.saveData) (window.requestIdleCallback ?? (f => setTimeout(f, 1500)))(rest)
}

// Animated extras for the guided demo. Every value rests at its everyday state.
const LIT = '#fff6e6'
const REST = {oud: 1, bowl: 0, fade: 1, dusk: 0, glow: 1, pulse: 0, smoke: 0, air: 0, burn: 0, size: 0}
const S = {...REST}, tweens = {}
function to(name, value, seconds = .9) {
  if (S[name] === value && !tweens[name]) return
  tweens[name] = {a: S[name], b: value, ms: still ? 1 : seconds * 1000, start: performance.now()}
}

const NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+17.1;a*=.5;}return s;}`

function buildProps(root) {
  const holder = name => {
    const o = root.getObjectByName(name), g = new T.Group()
    o.parent.add(g)
    g.add(o)
    return {g, m: material[name.split('-')[1]]}
  }
  const oud = holder('body-oud'), bowl = holder('body-bowl')
  const day = new T.Color(stage.dataset.background), night = new T.Color('#1a1311'), k = new T.Color(), one = new T.Color(1, 1, 1)
  const ratio = new T.Color(night.r / day.r, night.g / day.g, night.b / day.b), off = new T.Color('#6f6350'), lit = new T.Color(LIT)

  const smoke = new T.Mesh(new T.PlaneGeometry(.17, .25).translate(0, .125, 0), new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: {t: {value: 0}, a: {value: 0}, c: {value: new T.Color()}},
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform float t,a;uniform vec3 c;${NOISE}
void main(){
  float y=v.y,x=(v.x-.5)*2.,d=0.;
  for(int i=0;i<4;i++){
    float k=float(i),s=y*(1.5+.2*k)-t*(.17+.015*k);
    float wander=smoothstep(.03,.85,y);
    vec2 f=vec2(s*1.5+k*7.3,t*.05+k*3.1);
    float m=(noise(f)*.72+noise(f*2.1+9.)*.28-.5)*1.7*wander+(k-1.5)*.10*wander*wander;
    m+=(noise(vec2(s*4.+k*5.,k+t*.1))-.5)*.10*wander;
    float w=mix(.030,.20,pow(y,1.25))*(.55+.9*noise(vec2(s*3.+k*11.,k*2.)));
    float q=(x-m)/w;
    d+=(exp(-q*q)*.38+exp(-pow((q-.95)/.22,2.))*.42*wander)*mix(1.,.42,y);
  }
  d*=.55+.9*fbm(vec2(x*2.6+3.,y*4.2-t*.42));
  d*=smoothstep(0.,.02,y)*(1.-smoothstep(.45,.98,y))*(1.-smoothstep(.72,1.,abs(x)));
  gl_FragColor=vec4(c,clamp(d*a,0.,.9));
}`}))
  smoke.position.y = .147
  smoke.renderOrder = 5
  scene.add(smoke)

  // Air drawn in at the base seam and at the slots beside each rib.
  const air = new T.Group(), flow = new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: {t: {value: 0}, a: {value: 0}},
    vertexShader: 'attribute float shift;varying float u,s;void main(){u=uv.x;s=shift;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying float u,s;uniform float t,a;void main(){float p=fract(t*.34+s)*1.3-u;gl_FragColor=vec4(.74,.86,.93,a*.85*smoothstep(.0,.015,p)*(1.-smoothstep(.015,.17,p))*smoothstep(0.,.35,u)*(1.-smoothstep(.96,1.,u)));}'
  })
  const at = (deg, r, y) => new T.Vector3(r * Math.cos(deg * Math.PI / 180), y, r * Math.sin(deg * Math.PI / 180))
  const stream = (deg, bend, y0, y1, r1, shift) => {
    const g = new T.TubeGeometry(new T.CatmullRomCurve3([at(deg + bend, .082, y0), at(deg + bend * .55, .060, y0 + (y1 - y0) * .45), at(deg + bend * .12, .043, y1 - .001), at(deg, r1, y1)]), 48, .00026, 5)
    g.setAttribute('shift', new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(shift), 1))
    air.add(new T.Mesh(g, flow))
  }
  for (let i = 0; i < 4; i++) for (const side of [-1, 1]) for (const [j, y] of [.080, .088, .096, .104].entries()) stream(45 + i * 90 + side * 6, side * (20 + j * 3), y - .016, y, .0315, i * .23 + side * .13 + j * .29)
  for (let i = 0; i < 40; i++) stream(i * 9 + 4, 9, .0045, .0094, .034, i * .37)
  scene.add(air)

  const dot = document.createElement('canvas'), pen = dot.getContext('2d')
  dot.width = dot.height = 64
  const g = pen.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,240,214,1)')
  g.addColorStop(.18, 'rgba(255,226,180,.55)')
  g.addColorStop(1, 'rgba(255,214,160,0)')
  pen.fillStyle = g
  pen.fillRect(0, 0, 64, 64)
  const halo = new T.SpriteMaterial({map: new T.CanvasTexture(dot), blending: T.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false})
  const halos = [.0725, .0705, .0685].map(y => {
    const s = new T.Sprite(halo)
    s.position.set(.0243, y, .0243)
    s.scale.setScalar(.0042)
    scene.add(s)
    return s
  })

  return {apply(t) {
    oud.g.position.y = (1 - S.oud) * .085 + S.bowl * .078
    bowl.g.position.y = S.bowl * .078
    // Rising straight up would brush the raised lid, so the bowl also comes forward.
    const ahead = .011 * T.MathUtils.smoothstep(S.bowl, .25, 1)
    for (const g of [oud.g, bowl.g]) { g.position.x = ahead; g.position.z = ahead }
    const showOud = S.oud > .001 && S.fade > .001
    oud.g.visible = showOud
    bowl.g.visible = S.fade > .001
    for (const [m, v] of [[oud.m, S.fade * Math.min(1, S.oud * 3)], [bowl.m, S.fade]]) {
      const clear = v < .999
      if (m.transparent !== clear) { m.transparent = clear; m.needsUpdate = true }
      m.opacity = v
    }
    k.copy(one).lerp(ratio, S.dusk)
    scene.background.copy(day).multiply(k)
    floor.material.color.copy(k)
    scene.environmentIntensity = 1 - .66 * S.dusk
    if (demo.on) stage.style.setProperty('--pd-ground', '#' + scene.background.getHexString())
    stage.classList.toggle('is-dusk', S.dusk > .5)
    const level = S.glow * (1 - S.pulse * (.5 + .5 * Math.sin(t * 2.6)) * .85)
    material.light.color.copy(off).lerp(lit, level)
    halo.opacity = level * S.dusk
    halos.forEach(s => { s.visible = halo.opacity > .01 })
    smoke.visible = S.smoke > .001
    smoke.material.uniforms.t.value = t
    smoke.material.uniforms.a.value = S.smoke * (.62 + .5 * S.dusk)
    smoke.material.uniforms.c.value.set('#857b74').lerp(new T.Color('#f6ecdf'), S.dusk)
    smoke.rotation.y = Math.atan2(camera.position.x, camera.position.z)
    air.visible = S.air > .001
    flow.uniforms.t.value = t
    flow.uniforms.a.value = S.air
  }}
}

const axis = new T.Vector3(-Math.SQRT1_2, 0, Math.SQRT1_2)
const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
// The chamber is dark while closed and brightens as the lid lifts.
const CHAMBER = [['inner-steel', [.60, .585, .565], .10], ['inner-satin', [.55, .54, .525], .05], ['oud', [1, 1, 1], .12], ['bowl', [.60, .60, .605], .12]]

function run() {
  if (running || !visible || !lid) return
  running = true
  last = performance.now()
  requestAnimationFrame(tick)
}
function tick(now) {
  if (!visible) { running = false; return }
  requestAnimationFrame(tick)
  const dt = Math.min(.05, (now - last) / 1000)
  last = now
  if (fly) {
    const k = Math.min(1, (now - fly.start) / (still ? 1 : fly.ms)), e = ease(k), mix = (a, b) => a + (b - a) * e, {a, b} = fly
    place({az: mix(a.az, b.az), el: mix(a.el, b.el), d: mix(a.d, b.d), t: a.t.clone().lerp(b.t, e)})
    if (k >= 1) fly = null
    dirty = 2
  } else if (idle && !still) {
    const q = current()
    q.az += dt * .16
    place(q)
    dirty = 2
  }
  if (Math.abs(openTo - open) > .0005) { open = still ? openTo : open + (openTo - open) * Math.min(1, dt * 5); dirty = 2 } else open = openTo
  if (controls.update()) dirty = 2
  runDemo(now, dt)
  if (!dirty) return
  dirty--
  for (const [name, c, floorLevel] of CHAMBER) material[name]?.color.setRGB(...c.map(x => x * (floorLevel + (1 - floorLevel) * Math.min(1, open * 1.6)) * (name === 'oud' ? 1 - .78 * S.burn : 1)))
  props.apply(now / 1000)
  lid.quaternion.setFromAxisAngle(axis, open * 104 * Math.PI / 180)
  const az = current().az
  scene.environmentRotation.set(0, az, 0)
  floor.rotation.z = az
  renderer.render(scene, camera)
  measure()
}

controls.addEventListener('start', () => { fly = null; idle = false; press('view', ''); if (demo.on) playing(false) })
// Guided demo. Each chapter states where everything should be, so any chapter can start on its own.
const panel = stage.querySelector('[data-demo-panel]')
const rows = [...panel.querySelectorAll('[data-chapter]')]
const toggle = panel.querySelector('[data-demo=toggle]')
const NIGHT = {dusk: 1, pulse: 1}
const CHAPTERS = [
  {id: 'form', seconds: 5.5, view: 'show', drift: .22, state: {oud: 0, glow: 0}},
  {id: 'size', seconds: 5, view: 'size', drift: 0, state: {oud: 0, glow: 0}, steps: [[.9, () => to('size', 1, .5)]]},
  {id: 'open', seconds: 4.8, view: 'open', state: {oud: 0, glow: 0}, steps: [[.6, () => setLid(true)]]},
  {id: 'oud', seconds: 5.2, view: 'bowl', lid: true, state: {oud: 0, glow: 0}, steps: [[.9, () => to('oud', 1, 1.7)]]},
  {id: 'start', seconds: 7, view: 'start', ms: 1900, drift: .03, state: {glow: 0}, steps: [[.4, () => to('dusk', 1, 1.8)], [2.4, () => { S.pulse = 1; to('glow', 1, .6) }]]},
  {id: 'smoke', seconds: 10.5, view: 'smoke', ms: 2200, drift: .09, state: {...NIGHT}, steps: [[.3, () => to('smoke', 1, 3)], [2, () => to('air', 1, 1.2)], [6, () => to('pulse', 0, .8)]]},
  {id: 'clean', seconds: 8.6, view: 'clean', ms: 1500, state: {burn: 1, glow: 0}, steps: [[.7, () => setLid(true)], [2.2, () => to('bowl', 1, 1.5)], [4.4, () => to('fade', 0, .6)], [5.2, () => { S.oud = 0; to('fade', 1, .5) }], [5.8, () => to('bowl', 0, 1.3)]]},
  {id: 'finish', seconds: 8.5, view: 'show', ms: 1500, drift: .30, state: {oud: 0, glow: 0}, steps: [[1.6, () => dress('pearl')], [3.9, () => dress('rose')], [6.2, () => dress('sand')]]}
]
const demo = {on: false, playing: false, index: 0, clock: 0, step: 0}
const base0 = getComputedStyle(stage).backgroundColor

function playing(on) {
  demo.playing = on
  toggle.textContent = on ? toggle.dataset.pause : demo.ended ? toggle.dataset.replay : toggle.dataset.play
}
function chapter(i) {
  const c = CHAPTERS[i], b = rows[i]
  Object.assign(demo, {index: i, clock: 0, step: 0, ended: false})
  panel.querySelector('[data-demo-number]').textContent = `${i + 1} / ${CHAPTERS.length}`
  panel.querySelector('[data-demo-title]').textContent = b.dataset.title
  panel.querySelector('[data-demo-text]').textContent = b.dataset.text
  rows.forEach((r, n) => {
    if (n === i) r.setAttribute('aria-current', 'step')
    else r.removeAttribute('aria-current')
    r.style.setProperty('--done', n < i ? 1 : 0)
  })
  const state = {...REST, ...c.state}
  // The new bowl arrives empty, so nothing should travel back into it on screen.
  for (const [name, value] of Object.entries(state)) name === 'oud' && open < .3 ? (delete tweens.oud, S.oud = value) : to(name, value, .8)
  setLid(!!c.lid)
  if (c.id !== 'finish' && finish !== stage.dataset.finish) dress(stage.dataset.finish)
  go(fit(VIEW[c.view]), c.ms ?? 1300)
  playing(true)
}
function runDemo(now, dt) {
  for (const [name, w] of Object.entries(tweens)) {
    const p = Math.min(1, (now - w.start) / w.ms)
    S[name] = w.a + (w.b - w.a) * ease(Math.max(0, p))
    if (p >= 1) delete tweens[name]
    dirty = 2
  }
  if (S.smoke > .001 || S.air > .001 || S.pulse > .001) dirty = 2
  if (!demo.on || !demo.playing) return
  dirty = 2
  const c = CHAPTERS[demo.index]
  demo.clock += dt
  while (c.steps?.[demo.step]?.[0] <= demo.clock) c.steps[demo.step++][1]()
  if (!fly && c.drift !== 0 && !still) { const q = current(); q.az += dt * (c.drift ?? .06); place(q) }
  rows[demo.index].style.setProperty('--done', Math.min(1, demo.clock / c.seconds))
  if (demo.clock < c.seconds) return
  if (demo.index < CHAPTERS.length - 1) chapter(demo.index + 1)
  else { demo.ended = true; playing(false) }
}
const small = matchMedia('(max-width:1100px)')
function expand(on) {
  stage.classList.toggle('is-expanded', on)
  document.documentElement.classList.toggle('pd-lock', on)
  size()
}
const DEMO = {
  play() {
    say()
    demo.on = true
    stage.style.setProperty('--pd-ground', stage.dataset.background)
    stage.classList.add('is-demo')
    panel.hidden = false
    if (small.matches) expand(true)
    size()
    chapter(0)
    toggle.focus({preventScroll: true})
  },
  toggle() {
    if (demo.ended) return chapter(0)
    if (!demo.playing) go(fit(VIEW[CHAPTERS[demo.index].view]), 700)
    playing(!demo.playing)
  },
  full() {
    if (document.fullscreenElement) document.exitFullscreen()
    else if (stage.classList.contains('is-expanded')) expand(false)
    else if (stage.requestFullscreen) stage.requestFullscreen().catch(() => expand(true))
    else expand(true)
  },
  close() {
    if (document.fullscreenElement) document.exitFullscreen()
    demo.on = false
    playing(false)
    for (const [name, value] of Object.entries(REST)) to(name, value, .6)
    setLid(false)
    dress(stage.dataset.finish)
    stage.classList.remove('is-demo')
    stage.style.removeProperty('--pd-ground')
    panel.hidden = true
    expand(false)
    if (location.hash === '#demo') history.replaceState(null, '', location.pathname + location.search)
    press('view', 'front')
    go(fit(VIEW.front))
    stage.querySelector('[data-demo=play]').focus({preventScroll: true})
  }
}
document.addEventListener('keydown', e => {
  if (!demo.on || e.altKey || e.ctrlKey || e.metaKey) return
  const step = {ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1}[e.key]
  if (step) chapter(Math.min(CHAPTERS.length - 1, Math.max(0, demo.index + step)))
  else if (e.key === ' ' && !e.target.closest?.('button')) DEMO.toggle()
  else if (e.key === 'Escape' && !document.fullscreenElement) DEMO.close()
  else return
  e.preventDefault()
  e.stopPropagation()
}, true)
document.addEventListener('fullscreenchange', () => {
  const b = panel.querySelector('[data-demo=full]')
  b.textContent = document.fullscreenElement ? b.dataset.exit : b.dataset.enter
})
addEventListener('hashchange', () => { if (location.hash === '#demo' && lid && !demo.on) DEMO.play() })

// Height and width marks follow the object in screen space.
const marks = stage.querySelector('[data-marks]'), tall = marks.querySelector('[data-tall]'), wide = marks.querySelector('[data-wide]'), point = new T.Vector3(), side = new T.Vector3()
function measure() {
  marks.style.opacity = S.size
  if (S.size < .01) return
  const w = frame.clientWidth, h = frame.clientHeight
  const put = (x, y, z) => { point.set(x, y, z).project(camera); return [(point.x + 1) / 2 * w, (1 - point.y) / 2 * h] }
  side.set(1, 0, 0).applyQuaternion(camera.quaternion).multiplyScalar(.036)
  const [left, base] = put(-side.x, 0, -side.z), [right] = put(side.x, 0, side.z), [, top] = put(0, .16, 0)
  Object.assign(tall.style, {left: `${right + 26}px`, top: `${top}px`, height: `${base - top}px`})
  Object.assign(wide.style, {left: `${left}px`, top: `${base + 26}px`, width: `${right - left}px`})
}
const zoom = k => { const q = current(); go({...q, d: Math.min(1.4, Math.max(.18, q.d * k))}); press('view', '') }
stage.addEventListener('click', e => {
  const b = e.target.closest('button')
  if (!b || !lid) return
  if (b.dataset.demo) DEMO[b.dataset.demo]()
  else if (b.dataset.chapter) chapter(CHAPTERS.findIndex(c => c.id === b.dataset.chapter))
  else if (b.dataset.view) {
    if (openTo && b.dataset.view !== 'top') setLid(false)
    press('view', b.dataset.view)
    go(fit(VIEW[b.dataset.view]))
  } else if (b.dataset.finish) dress(b.dataset.finish)
  else if (b.dataset.zoom) zoom(b.dataset.zoom === 'in' ? .8 : 1.25)
  else if (b === lidButton) {
    setLid(!openTo)
    press('view', openTo ? '' : 'front')
    go(fit(openTo ? VIEW.open : VIEW.front))
  }
})
document.querySelectorAll('[data-show-finish]').forEach(a => a.addEventListener('click', () => {
  if (!lid) return
  dress(a.dataset.showFinish)
  setLid(false)
  press('view', 'front')
  go(fit(VIEW.front))
}))
canvas.addEventListener('keydown', e => {
  const q = current(), step = {ArrowLeft: [-.3, 0], ArrowRight: [.3, 0], ArrowUp: [0, .15], ArrowDown: [0, -.15]}[e.key]
  if (step) { q.az += step[0]; q.el = Math.min(1.3, Math.max(0, q.el + step[1])); go(q); press('view', '') }
  else if (e.key === '+' || e.key === '=') zoom(.8)
  else if (e.key === '-') zoom(1.25)
  else return
  e.preventDefault()
})
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run() }).observe(canvas)

const say = (state, text) => {
  stage.classList.remove('is-loading', 'is-failed', 'is-new')
  if (state) { stage.classList.add(state); status.textContent = text }
}
controls.addEventListener('start', () => { if (stage.classList.contains('is-new')) say() })
say('is-loading', status.dataset.loading)
start().then(() => {
  if (location.hash === '#demo') return DEMO.play()
  say('is-new', status.dataset.hint)
  setTimeout(() => { if (stage.classList.contains('is-new')) say() }, 5000)
}, error => {
  console.error('3D stage:', error)
  say('is-failed', status.dataset.failed)
})
