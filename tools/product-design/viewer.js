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
  top: view(-24, 46, .42, 142), back: view(130, 13, .66, 80), hinge: view(116, 16, .27, 126, -22, 22), open: view(-30, 34, .86, 106, -9, 9)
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
let lid, floor, fly = null, idle = true, dirty = 2, open = 0, openTo = 0, finish = stage.dataset.finish, visible = true, running = false, last = 0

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
  return {...q, d: q.d * Math.max(1, (q.d > .5 ? .66 : .80) / ratio)}
}
function go(b) {
  const a = current()
  b = {...b}
  while (b.az - a.az > Math.PI) b.az -= 2 * Math.PI
  while (b.az - a.az < -Math.PI) b.az += 2 * Math.PI
  fly = {a, b, start: performance.now()}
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
      o.material = material.light = new T.MeshBasicMaterial({color: '#fff6e6', toneMapped: false, side: T.DoubleSide, name: m.name})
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
    const k = Math.min(1, (now - fly.start) / (still ? 1 : 1100)), e = ease(k), mix = (a, b) => a + (b - a) * e, {a, b} = fly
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
  if (!dirty) return
  dirty--
  for (const [name, c, floorLevel] of CHAMBER) material[name]?.color.setRGB(...c.map(x => x * (floorLevel + (1 - floorLevel) * Math.min(1, open * 1.6))))
  lid.quaternion.setFromAxisAngle(axis, open * 104 * Math.PI / 180)
  const az = current().az
  scene.environmentRotation.set(0, az, 0)
  floor.rotation.z = az
  renderer.render(scene, camera)
}

controls.addEventListener('start', () => { fly = null; idle = false; press('view', '') })
const zoom = k => { const q = current(); go({...q, d: Math.min(1.4, Math.max(.18, q.d * k))}); press('view', '') }
stage.addEventListener('click', e => {
  const b = e.target.closest('button')
  if (!b || !lid) return
  if (b.dataset.view) {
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
  say('is-new', status.dataset.hint)
  setTimeout(() => { if (stage.classList.contains('is-new')) say() }, 5000)
}, error => {
  console.error('3D stage:', error)
  say('is-failed', status.dataset.failed)
})
