<script setup lang="ts">
/**
 * Scène 3D festive du Grand Jeu de Noël, sans aucune dépendance.
 *
 * Moteur procédural en Canvas 2D : géométrie en espace monde, rotation
 * modèle + caméra, projection perspective, élimination des faces arrière,
 * ombrage de Lambert par face et tri de profondeur (algorithme du peintre).
 * Particules en 3D : neige cristalline, braises montantes, anneau d'étoiles,
 * étincelles et confettis lors d'une explosion.
 *
 * - `stage` : élément de la page qui délimite où se pose le coffret.
 * - `burstTrigger` : chaque augmentation déclenche une explosion festive.
 */

interface Props {
  stage?: HTMLElement | null
  burstTrigger?: number
}

const props = withDefaults(defineProps<Props>(), {
  stage: null,
  burstTrigger: 0,
})

const emit = defineEmits<{ ready: [] }>()

type Vec3 = [number, number, number]
type Rgb = [number, number, number]

interface Poly {
  pts: Vec3[]
  normal: Vec3
  color: Rgb
  kind: 'shell' | 'ribbon' | 'bow' | 'inner' | 'glow'
  bias: number
  doubleSided?: boolean
}

interface Snow { p: Vec3, v: number, phase: number, size: number }
interface Ember { p: Vec3, v: Vec3, life: number, max: number, hue: number }
interface Spark { p: Vec3, prev: Vec3, v: Vec3, life: number, max: number }
interface Confetti { p: Vec3, v: Vec3, life: number, max: number, spin: number, spinV: number, color: string, w: number }

const host = ref<HTMLDivElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)

// Palette « Nuit d'Or & Feu de Bois »
const OBSIDIAN: Rgb = [22, 20, 24]
const RUBY: Rgb = [185, 28, 28]
const GOLD: Rgb = [229, 185, 100]
const OVEN: Rgb = [245, 158, 11]
const CONFETTI_COLORS = ['#b91c1c', '#f4b942', '#e5b964', '#fcf7ee', '#10b981', '#ea580c']

// Caméra
const CAM_DIST = 7.5
const FOCAL = 4.6
const LIGHT: Vec3 = normalize([-0.45, 0.8, -0.55])

let ctx: CanvasRenderingContext2D | null = null
let width = 0
let height = 0
let dpr = 1
let cx = 0
let cy = 0
let scale = 100
let raf = 0
let running = false
let visible = true
let reduceMotion = false
let lastTime = 0
let time = 0

// Mouvements du coffret
let yaw = 0.6
let yawVel = 0.35
let pitchOffset = 0
let parallaxX = 0
let parallaxY = 0
let targetParallaxX = 0
let targetParallaxY = 0
let dragging = false
let dragStartX = 0
let dragStartY = 0
let dragLastX = 0
let dragLastY = 0
let dragMoved = 0
let boxBounds = { x0: 0, y0: 0, x1: 0, y1: 0 }
let lidPulse = 0
let seededSmall: boolean | null = null

const snow: Snow[] = []
const embers: Ember[] = []
const sparks: Spark[] = []
const confetti: Confetti[] = []

let resizeObserver: ResizeObserver | null = null
let intersectionObserver: IntersectionObserver | null = null
let motionQuery: MediaQueryList | null = null

// ---------------------------------------------------------------------------
// Mathématiques 3D
// ---------------------------------------------------------------------------

function normalize(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

function rotX(p: Vec3, a: number): Vec3 {
  const c = Math.cos(a)
  const s = Math.sin(a)
  return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]
}

function rotY(p: Vec3, a: number): Vec3 {
  const c = Math.cos(a)
  const s = Math.sin(a)
  return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]
}

function rotZ(p: Vec3, a: number): Vec3 {
  const c = Math.cos(a)
  const s = Math.sin(a)
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]
}

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

/** Vue caméra : parallaxe au survol + légère plongée */
function view(p: Vec3): Vec3 {
  return rotX(rotY(p, parallaxX * 0.35), -(0.22 + parallaxY * 0.16))
}

function project(p: Vec3): { x: number, y: number, k: number, z: number } | null {
  const z = p[2] + CAM_DIST
  if (z < 0.6) return null
  const k = FOCAL / z
  return { x: cx + p[0] * k * scale, y: cy - p[1] * k * scale, k, z }
}

// ---------------------------------------------------------------------------
// Géométrie du coffret
// ---------------------------------------------------------------------------

const A = 1.05 // demi-largeur du coffret
const Y0 = -0.75 // bas
const Y1 = 0.35 // haut de la base
const B = 1.13 // demi-largeur du couvercle
const T = 0.26 // épaisseur du couvercle
const R = 0.17 // demi-largeur du ruban
const E = 0.012 // décalage du ruban hors des faces

function quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, normal: Vec3, color: Rgb, kind: Poly['kind'], bias = 0): Poly {
  return { pts: [a, b, c, d], normal, color, kind, bias }
}

/** Les 6 faces d'un pavé aligné sur les axes (repère local) */
function cuboid(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: Rgb, kind: Poly['kind']): Poly[] {
  return [
    quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], color, kind),
    quad([x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [0, 0, 1], color, kind),
    quad([x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [-1, 0, 0], color, kind),
    quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], color, kind),
    quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], color, kind),
    quad([x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0], [0, -1, 0], color, kind),
  ]
}

/** Bandes de ruban croisées sur les 4 côtés (et le dessus si `top`) */
function ribbonBands(h: number, y0: number, y1: number, top: boolean): Poly[] {
  const o = h + E
  const out: Poly[] = [
    quad([-R, y0, -o], [R, y0, -o], [R, y1, -o], [-R, y1, -o], [0, 0, -1], RUBY, 'ribbon', 0.04),
    quad([R, y0, o], [-R, y0, o], [-R, y1, o], [R, y1, o], [0, 0, 1], RUBY, 'ribbon', 0.04),
    quad([-o, y0, R], [-o, y0, -R], [-o, y1, -R], [-o, y1, R], [-1, 0, 0], RUBY, 'ribbon', 0.04),
    quad([o, y0, -R], [o, y0, R], [o, y1, R], [o, y1, -R], [1, 0, 0], RUBY, 'ribbon', 0.04),
  ]
  if (top) {
    const yt = y1 + E
    out.push(
      quad([-R, yt, -o], [R, yt, -o], [R, yt, o], [-R, yt, o], [0, 1, 0], RUBY, 'ribbon', 0.04),
      quad([-o, yt, -R], [o, yt, -R], [o, yt, R], [-o, yt, R], [0, 1, 0], RUBY, 'ribbon', 0.05),
    )
  }
  return out
}

/** Une boucle de nœud : pétale aplati, incliné, visible des deux côtés */
function bowLoop(dir: 1 | -1, yBase: number): Poly[] {
  const polys: Poly[] = []
  const segs = 9
  const len = 0.62
  const wid = 0.26
  const lift = 0.42
  const ring: Vec3[] = []
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI
    const along = Math.sin(a) * len
    ring.push([dir * along, yBase + Math.sin(a) * lift * 0.9, Math.cos(a) * wid])
  }
  // Ruban de la boucle : bande entre le contour haut et le contour décalé
  for (let i = 0; i < segs; i++) {
    const p0 = ring[i]!
    const p1 = ring[i + 1]!
    const q0: Vec3 = [p0[0] * 0.82, p0[1] + 0.13, p0[2] * 0.82]
    const q1: Vec3 = [p1[0] * 0.82, p1[1] + 0.13, p1[2] * 0.82]
    const n = normalize([dir * 0.35, 0.8, (p0[2] + p1[2]) * 0.8])
    polys.push({ pts: [p0, p1, q1, q0], normal: n, color: RUBY, kind: 'bow', bias: 0.12, doubleSided: true })
  }
  return polys
}

function bowTail(dir: 1 | -1, yBase: number): Poly {
  const n = normalize([dir * 0.2, 1, -0.5])
  return {
    pts: [
      [dir * 0.04, yBase, -0.06],
      [dir * 0.14, yBase, -0.12],
      [dir * 0.42, yBase - 0.02, -0.72],
      [dir * 0.26, yBase - 0.02, -0.76],
    ],
    normal: n,
    color: RUBY,
    kind: 'bow',
    bias: 0.1,
    doubleSided: true,
  }
}

/** Transforme un polygone du repère « couvercle » vers le repère coffret (charnière arrière) */
function lidToBox(p: Vec3, open: number): Vec3 {
  // Charnière sur l'arête arrière haute du couvercle
  const hx = p[0]
  const hy = p[1]
  const hz = p[2] - B
  const r = rotX([hx, hy, hz], open)
  return [r[0], r[1] + Y1, r[2] + B]
}

function buildBox(open: number): Poly[] {
  const polys: Poly[] = []

  // Base : coque obsidienne + intérieur incandescent (face du haut)
  for (const f of cuboid(-A, A, Y0, Y1, -A, A, OBSIDIAN, 'shell')) {
    if (f.normal[1] > 0.5) {
      polys.push({ ...f, color: OVEN, kind: 'inner', bias: -0.02 })
    }
    else {
      polys.push(f)
    }
  }
  polys.push(...ribbonBands(A, Y0, Y1, false))

  // Couvercle (repère local : y ∈ [0, T])
  const lidLocal: Poly[] = [
    ...cuboid(-B, B, 0, T, -B, B, OBSIDIAN, 'shell'),
    ...ribbonBands(B, 0, T, true),
    ...bowLoop(1, T + E),
    ...bowLoop(-1, T + E),
    bowTail(1, T + E * 2),
    bowTail(-1, T + E * 2),
    ...cuboid(-0.13, 0.13, T, T + 0.2, -0.13, 0.13, RUBY, 'bow').map(f => ({ ...f, bias: 0.16 })),
  ]
  for (const f of lidLocal) {
    const pts = f.pts.map(p => lidToBox(p, open))
    const normal = rotX(f.normal, open)
    // Dessous du couvercle : éclairé par la lueur du four
    if (f.kind === 'shell' && f.normal[1] < -0.5) {
      polys.push({ ...f, pts, normal, color: [120, 52, 14], kind: 'inner' })
    }
    else {
      polys.push({ ...f, pts, normal })
    }
  }
  return polys
}

// ---------------------------------------------------------------------------
// Particules
// ---------------------------------------------------------------------------

function isSmall(): boolean {
  return width < 640
}

function seedParticles() {
  snow.length = 0
  embers.length = 0
  const nSnow = isSmall() ? 70 : 130
  for (let i = 0; i < nSnow; i++) {
    snow.push({
      p: [rand(-7, 7), rand(-4.5, 4.5), rand(-3, 9)],
      v: rand(0.25, 0.65),
      phase: rand(0, Math.PI * 2),
      size: rand(0.6, 1.4),
    })
  }
  const nEmbers = isSmall() ? 28 : 46
  for (let i = 0; i < nEmbers; i++) embers.push(spawnEmber(true))
}

function spawnEmber(anywhere = false): Ember {
  const max = rand(2.5, 5)
  return {
    p: [rand(-2.4, 2.4), anywhere ? rand(-3, 3) : rand(-3.4, -2.2), rand(-2, 2.5)],
    v: [rand(-0.08, 0.08), rand(0.35, 0.9), rand(-0.05, 0.05)],
    life: anywhere ? rand(0, max) : 0,
    max,
    hue: rand(22, 46),
  }
}

function burst(origin?: Vec3) {
  if (reduceMotion) return
  const o: Vec3 = origin ?? [0, Y1 + 0.6 + bob(), 0]
  const nSparks = isSmall() ? 80 : 140
  const nConfetti = isSmall() ? 50 : 90
  for (let i = 0; i < nSparks; i++) {
    const dir = normalize([rand(-1, 1), rand(-0.2, 1.4), rand(-1, 1)])
    const sp = rand(2.2, 5.5)
    const max = rand(0.9, 1.8)
    sparks.push({ p: [...o], prev: [...o], v: [dir[0] * sp, dir[1] * sp, dir[2] * sp], life: 0, max })
  }
  for (let i = 0; i < nConfetti; i++) {
    const dir = normalize([rand(-1, 1), rand(0.3, 1.6), rand(-1, 1)])
    const sp = rand(2.5, 5)
    confetti.push({
      p: [...o],
      v: [dir[0] * sp, dir[1] * sp, dir[2] * sp],
      life: 0,
      max: rand(2.2, 3.6),
      spin: rand(0, Math.PI * 2),
      spinV: rand(6, 14),
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)] ?? '#f4b942',
      w: rand(0.06, 0.11),
    })
  }
  lidPulse = 1
  yawVel += 2.2
  if (!running) start()
}

function bob(): number {
  return reduceMotion ? 0 : Math.sin(time * 1.3) * 0.14
}

function update(dt: number) {
  time += dt

  // Rotation continue + inertie du glisser
  if (!dragging) {
    yawVel += (0.35 - yawVel) * Math.min(1, dt * 1.4)
    yaw += yawVel * dt
    pitchOffset *= 1 - Math.min(1, dt * 2)
  }
  parallaxX += (targetParallaxX - parallaxX) * Math.min(1, dt * 4)
  parallaxY += (targetParallaxY - parallaxY) * Math.min(1, dt * 4)
  lidPulse = Math.max(0, lidPulse - dt * 0.9)

  for (const s of snow) {
    s.p[1] -= s.v * dt
    s.p[0] += Math.sin(time * 0.8 + s.phase) * 0.12 * dt
    if (s.p[1] < -4.8) {
      s.p[1] = 4.8
      s.p[0] = rand(-7, 7)
    }
  }

  for (let i = 0; i < embers.length; i++) {
    const e = embers[i]!
    e.life += dt
    e.p[0] += (e.v[0] + Math.sin(time * 2 + i) * 0.1) * dt
    e.p[1] += e.v[1] * dt
    e.p[2] += e.v[2] * dt
    if (e.life > e.max) embers[i] = spawnEmber()
  }

  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i]!
    s.life += dt
    if (s.life > s.max) {
      sparks.splice(i, 1)
      continue
    }
    s.prev = [...s.p]
    s.v[1] -= 3.2 * dt
    const drag = 1 - Math.min(1, dt * 1.6)
    s.v = [s.v[0] * drag, s.v[1] * drag, s.v[2] * drag]
    s.p = [s.p[0] + s.v[0] * dt, s.p[1] + s.v[1] * dt, s.p[2] + s.v[2] * dt]
  }

  for (let i = confetti.length - 1; i >= 0; i--) {
    const c = confetti[i]!
    c.life += dt
    if (c.life > c.max) {
      confetti.splice(i, 1)
      continue
    }
    c.v[1] -= 2.4 * dt
    const drag = 1 - Math.min(1, dt * 2.2)
    c.v = [c.v[0] * drag, Math.max(c.v[1] * drag, -0.9), c.v[2] * drag]
    c.p = [c.p[0] + c.v[0] * dt + Math.sin(time * 3 + c.spin) * 0.25 * dt, c.p[1] + c.v[1] * dt, c.p[2] + c.v[2] * dt]
    c.spin += c.spinV * dt
  }
}

// ---------------------------------------------------------------------------
// Rendu
// ---------------------------------------------------------------------------

function rgb(c: Rgb, f: number, a = 1): string {
  return `rgba(${Math.min(255, Math.round(c[0] * f))},${Math.min(255, Math.round(c[1] * f))},${Math.min(255, Math.round(c[2] * f))},${a})`
}

function drawBackdrop(g: CanvasRenderingContext2D) {
  g.clearRect(0, 0, width, height)
  // Halo sapin nuit
  const r = Math.max(width, height)
  const forest = g.createRadialGradient(cx, cy, 0, cx, cy, r * 0.75)
  forest.addColorStop(0, 'rgba(18,52,38,0.75)')
  forest.addColorStop(0.45, 'rgba(12,33,24,0.55)')
  forest.addColorStop(1, 'rgba(12,33,24,0)')
  g.fillStyle = forest
  g.fillRect(0, 0, width, height)
  // Braise chaude sous le coffret
  const glowR = scale * (2.2 + lidPulse * 1.2 + Math.sin(time * 2.1) * 0.08)
  const ember = g.createRadialGradient(cx, cy + scale * 0.2, 0, cx, cy + scale * 0.2, glowR)
  ember.addColorStop(0, `rgba(245,158,11,${0.34 + lidPulse * 0.25})`)
  ember.addColorStop(0.4, 'rgba(234,88,12,0.14)')
  ember.addColorStop(1, 'rgba(234,88,12,0)')
  g.globalCompositeOperation = 'lighter'
  g.fillStyle = ember
  g.fillRect(0, 0, width, height)
  g.globalCompositeOperation = 'source-over'
}

function drawSnow(g: CanvasRenderingContext2D, behind: boolean) {
  for (const s of snow) {
    const v = view(s.p)
    if ((v[2] > 0) !== behind) continue
    const pr = project(v)
    if (!pr) continue
    const rad = s.size * pr.k * scale * 0.028
    const alpha = Math.min(0.85, 0.25 + pr.k * 0.55)
    if (rad > 2.4) {
      // Flocon cristallin à 6 branches
      g.strokeStyle = `rgba(240,248,255,${alpha})`
      g.lineWidth = Math.max(0.8, rad * 0.22)
      g.beginPath()
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3 + s.phase + time * 0.3
        g.moveTo(pr.x - Math.cos(a) * rad, pr.y - Math.sin(a) * rad)
        g.lineTo(pr.x + Math.cos(a) * rad, pr.y + Math.sin(a) * rad)
      }
      g.stroke()
    }
    else {
      g.fillStyle = `rgba(240,248,255,${alpha})`
      g.beginPath()
      g.arc(pr.x, pr.y, Math.max(0.6, rad), 0, Math.PI * 2)
      g.fill()
    }
  }
}

function drawEmbers(g: CanvasRenderingContext2D) {
  g.globalCompositeOperation = 'lighter'
  for (const e of embers) {
    const pr = project(view(e.p))
    if (!pr) continue
    const t = e.life / e.max
    const a = Math.sin(t * Math.PI) * (0.6 + Math.sin(time * 9 + e.hue) * 0.25)
    const rad = Math.max(0.8, pr.k * scale * 0.022)
    const grd = g.createRadialGradient(pr.x, pr.y, 0, pr.x, pr.y, rad * 3)
    grd.addColorStop(0, `hsla(${e.hue},100%,70%,${a})`)
    grd.addColorStop(1, `hsla(${e.hue},100%,50%,0)`)
    g.fillStyle = grd
    g.beginPath()
    g.arc(pr.x, pr.y, rad * 3, 0, Math.PI * 2)
    g.fill()
  }
  g.globalCompositeOperation = 'source-over'
}

function sparkle(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  g.fillStyle = color
  g.beginPath()
  g.moveTo(x, y - r)
  g.quadraticCurveTo(x, y, x + r, y)
  g.quadraticCurveTo(x, y, x, y + r)
  g.quadraticCurveTo(x, y, x - r, y)
  g.quadraticCurveTo(x, y, x, y - r)
  g.fill()
}

function drawRing(g: CanvasRenderingContext2D, behind: boolean) {
  const n = isSmall() ? 22 : 32
  const radius = 2.15
  g.globalCompositeOperation = 'lighter'
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + time * 0.28
    let p: Vec3 = [Math.cos(a) * radius, 0.05 + Math.sin(a * 3 + time) * 0.05, Math.sin(a) * radius]
    p = rotZ(rotX(p, 0.32), -0.12)
    p[1] += bob() * 0.6
    const v = view(p)
    if ((v[2] > 0) !== behind) continue
    const pr = project(v)
    if (!pr) continue
    const tw = 0.55 + Math.sin(time * 4 + i * 1.7) * 0.45
    const r = pr.k * scale * (i % 4 === 0 ? 0.11 : 0.06) * (0.7 + tw * 0.5)
    sparkle(g, pr.x, pr.y, r, `rgba(244,185,66,${0.45 + tw * 0.5})`)
  }
  g.globalCompositeOperation = 'source-over'
}

/** Orientation du coffret : rotation continue, glisser vertical, roulis */
function boxRotate(p: Vec3, tilt: number): Vec3 {
  return rotZ(rotX(rotY(p, yaw), pitchOffset), tilt)
}

function boxToView(p: Vec3, b: number, tilt: number): Vec3 {
  const r = boxRotate(p, tilt)
  return view([r[0], r[1] + b, r[2]])
}

function drawBox(g: CanvasRenderingContext2D) {
  const open = 0.2 + Math.sin(time * 1.1) * 0.03 + lidPulse * 0.35
  const b = bob()
  const tilt = Math.sin(time * 0.9) * 0.05
  const polys = buildBox(open)

  const items: { pts: { x: number, y: number }[], depth: number, shade: number, poly: Poly, facing: number }[] = []
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity

  for (const poly of polys) {
    const world = poly.pts.map(p => boxToView(p, b, tilt))
    const n = view(boxRotate(poly.normal, tilt))
    // Élimination des faces arrière : caméra en (0, 0, -CAM_DIST)
    const c = world.reduce<Vec3>((acc, p) => [acc[0] + p[0] / world.length, acc[1] + p[1] / world.length, acc[2] + p[2] / world.length], [0, 0, 0])
    const toCam = normalize([-c[0], -c[1], -CAM_DIST - c[2]])
    let facing = dot(n, toCam)
    if (facing <= 0 && !poly.doubleSided) continue
    facing = Math.abs(facing)
    const pts2: { x: number, y: number }[] = []
    let ok = true
    for (const p of world) {
      const pr = project(p)
      if (!pr) {
        ok = false
        break
      }
      pts2.push({ x: pr.x, y: pr.y })
      x0 = Math.min(x0, pr.x)
      y0 = Math.min(y0, pr.y)
      x1 = Math.max(x1, pr.x)
      y1 = Math.max(y1, pr.y)
    }
    if (!ok) continue
    const nn = poly.doubleSided && dot(n, toCam) < 0 ? [-n[0], -n[1], -n[2]] as Vec3 : n
    const diffuse = Math.max(0, dot(nn, LIGHT))
    items.push({ pts: pts2, depth: c[2] - poly.bias, shade: 0.32 + diffuse * 0.85, poly, facing })
  }

  boxBounds = { x0, y0, x1, y1 }
  items.sort((p, q) => q.depth - p.depth)

  // Lueur du four qui s'échappe du couvercle entrouvert
  const mouth = project(view([0, Y1 + 0.25 + b, 0]))
  if (mouth) {
    const rr = scale * (1.5 + lidPulse)
    const grd = g.createRadialGradient(mouth.x, mouth.y, 0, mouth.x, mouth.y, rr)
    grd.addColorStop(0, `rgba(255,190,80,${0.5 + lidPulse * 0.4})`)
    grd.addColorStop(0.35, 'rgba(234,88,12,0.25)')
    grd.addColorStop(1, 'rgba(234,88,12,0)')
    g.globalCompositeOperation = 'lighter'
    g.fillStyle = grd
    g.beginPath()
    g.arc(mouth.x, mouth.y, rr, 0, Math.PI * 2)
    g.fill()
    g.globalCompositeOperation = 'source-over'
  }

  g.lineJoin = 'round'
  for (const it of items) {
    const { poly, pts } = it
    g.beginPath()
    g.moveTo(pts[0]!.x, pts[0]!.y)
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i]!.x, pts[i]!.y)
    g.closePath()

    if (poly.kind === 'inner') {
      const flick = 0.85 + Math.sin(time * 11) * 0.06 + Math.sin(time * 17.3) * 0.05 + lidPulse * 0.3
      g.fillStyle = rgb(poly.color, flick * (poly.color === OVEN ? 1.1 : 1.4))
      g.fill()
      continue
    }

    if (poly.kind === 'shell') {
      // Obsidienne : léger reflet chaud en fonction de l'orientation
      const sheen = Math.pow(it.facing, 6) * 0.9
      g.fillStyle = rgb([OBSIDIAN[0] + 40 * sheen, OBSIDIAN[1] + 28 * sheen, OBSIDIAN[2] + 14 * sheen], it.shade * 1.6)
      g.fill()
      g.strokeStyle = rgb(GOLD, 0.75 + it.shade * 0.35, 0.95)
      g.lineWidth = Math.max(1, scale * 0.012)
      g.stroke()
      continue
    }

    // Ruban satin et nœud : rubis + reflet satiné
    const satin = Math.pow(it.facing, 3)
    g.fillStyle = rgb(poly.color, it.shade * (0.85 + satin * 0.55))
    g.fill()
    if (poly.kind === 'bow') {
      g.strokeStyle = 'rgba(255,120,110,0.35)'
      g.lineWidth = 0.8
      g.stroke()
    }
  }

  // Nœud lumineux
  const knot = project(boxToView(lidToBox([0, T + 0.12, 0], open), b, tilt))
  if (knot) {
    const kr = scale * (0.45 + Math.sin(time * 3) * 0.04 + lidPulse * 0.4)
    const grd = g.createRadialGradient(knot.x, knot.y, 0, knot.x, knot.y, kr)
    grd.addColorStop(0, 'rgba(255,220,160,0.55)')
    grd.addColorStop(0.5, 'rgba(244,185,66,0.15)')
    grd.addColorStop(1, 'rgba(244,185,66,0)')
    g.globalCompositeOperation = 'lighter'
    g.fillStyle = grd
    g.beginPath()
    g.arc(knot.x, knot.y, kr, 0, Math.PI * 2)
    g.fill()
    g.globalCompositeOperation = 'source-over'
  }
}

function drawBurst(g: CanvasRenderingContext2D) {
  if (!sparks.length && !confetti.length) return
  for (const c of confetti) {
    const pr = project(view(c.p))
    if (!pr) continue
    const a = 1 - Math.max(0, (c.life - c.max * 0.7) / (c.max * 0.3))
    const s = c.w * pr.k * scale
    // Faux 3D : le confetti « tourne » sur lui-même (largeur ∝ cos)
    g.save()
    g.translate(pr.x, pr.y)
    g.rotate(c.spin * 0.4)
    g.scale(Math.cos(c.spin), 1)
    g.globalAlpha = a
    g.fillStyle = c.color
    g.fillRect(-s / 2, -s * 0.3, s, s * 0.6)
    g.restore()
  }
  g.globalAlpha = 1
  g.globalCompositeOperation = 'lighter'
  g.lineCap = 'round'
  for (const s of sparks) {
    const p = project(view(s.p))
    const q = project(view(s.prev))
    if (!p || !q) continue
    const a = 1 - s.life / s.max
    g.strokeStyle = `rgba(255,${Math.round(200 + a * 40)},${Math.round(90 + a * 60)},${a})`
    g.lineWidth = Math.max(1, p.k * scale * 0.02)
    g.beginPath()
    g.moveTo(q.x, q.y)
    g.lineTo(p.x + (p.x - q.x) * 0.6, p.y + (p.y - q.y) * 0.6)
    g.stroke()
  }
  g.globalCompositeOperation = 'source-over'
}

function render() {
  const g = ctx
  if (!g) return
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  drawBackdrop(g)
  drawSnow(g, true)
  drawRing(g, true)
  drawEmbers(g)
  drawBox(g)
  drawRing(g, false)
  drawBurst(g)
  drawSnow(g, false)
}

// ---------------------------------------------------------------------------
// Boucle, taille, visibilité
// ---------------------------------------------------------------------------

function frame(now: number) {
  if (!running) return
  const dt = Math.min(0.05, (now - lastTime) / 1000 || 0)
  lastTime = now
  update(dt)
  render()
  raf = requestAnimationFrame(frame)
}

function start() {
  if (running || reduceMotion || !visible || !ctx) return
  running = true
  lastTime = performance.now()
  raf = requestAnimationFrame(frame)
}

function stop() {
  running = false
  cancelAnimationFrame(raf)
}

function layout() {
  const el = host.value
  const cv = canvas.value
  if (!el || !cv) return
  const rect = el.getBoundingClientRect()
  width = Math.max(1, rect.width)
  height = Math.max(1, rect.height)
  dpr = Math.min(2, window.devicePixelRatio || 1)
  cv.width = Math.round(width * dpr)
  cv.height = Math.round(height * dpr)

  const st = props.stage?.getBoundingClientRect()
  if (st && st.width > 0 && st.height > 0) {
    cx = st.left - rect.left + st.width / 2
    cy = st.top - rect.top + st.height / 2
    scale = Math.min(st.width, st.height) * 0.3
  }
  else {
    cx = width / 2
    cy = height / 2
    scale = Math.min(width, height) * 0.22
  }
  if (seededSmall !== isSmall()) {
    seededSmall = isSmall()
    seedParticles()
  }
  if (!running) render()
}

function onVisibility() {
  if (document.hidden) stop()
  else start()
}

function applyMotionPref() {
  reduceMotion = motionQuery?.matches ?? false
  if (reduceMotion) {
    stop()
    sparks.length = 0
    confetti.length = 0
    time = 1.2
    render()
  }
  else {
    start()
  }
}

// ---------------------------------------------------------------------------
// Interactions : parallaxe, glisser pour tourner, clic pour l'explosion
// ---------------------------------------------------------------------------

function localPoint(e: PointerEvent): { x: number, y: number } {
  const r = canvas.value?.getBoundingClientRect()
  return { x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) }
}

function onPointerMove(e: PointerEvent) {
  const p = localPoint(e)
  if (dragging) {
    const dx = p.x - dragLastX
    const dy = p.y - dragLastY
    dragMoved += Math.abs(dx) + Math.abs(dy)
    yaw += dx * 0.012
    yawVel = dx * 0.6
    pitchOffset = Math.max(-0.5, Math.min(0.5, pitchOffset + dy * 0.006))
    dragLastX = p.x
    dragLastY = p.y
    if (reduceMotion) render()
    return
  }
  if (e.pointerType === 'mouse') {
    targetParallaxX = Math.max(-1, Math.min(1, (p.x - cx) / (width / 2)))
    targetParallaxY = Math.max(-1, Math.min(1, (p.y - cy) / (height / 2)))
  }
}

function onPointerDown(e: PointerEvent) {
  const p = localPoint(e)
  dragging = true
  dragMoved = 0
  dragStartX = p.x
  dragStartY = p.y
  dragLastX = p.x
  dragLastY = p.y
  canvas.value?.setPointerCapture?.(e.pointerId)
}

function onPointerUp(e: PointerEvent) {
  if (!dragging) return
  dragging = false
  canvas.value?.releasePointerCapture?.(e.pointerId)
  const pad = scale * 0.25
  const onBox = dragStartX >= boxBounds.x0 - pad && dragStartX <= boxBounds.x1 + pad
    && dragStartY >= boxBounds.y0 - pad && dragStartY <= boxBounds.y1 + pad
  if (dragMoved < 8 && onBox) burst()
}

/** Défilement tactile ou perte du pointeur : on relâche sans explosion */
function onPointerCancel() {
  dragging = false
}

function onPointerLeave() {
  targetParallaxX = 0
  targetParallaxY = 0
}

watch(() => props.burstTrigger, (next, prev) => {
  if (next > (prev ?? 0)) burst()
})

watch(() => props.stage, () => layout())

onMounted(() => {
  const cv = canvas.value
  const el = host.value
  if (!cv || !el) return
  ctx = cv.getContext('2d')
  if (!ctx) return

  motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  reduceMotion = motionQuery.matches
  motionQuery.addEventListener('change', applyMotionPref)

  layout()
  if (reduceMotion) applyMotionPref()

  resizeObserver = new ResizeObserver(() => layout())
  resizeObserver.observe(el)
  if (props.stage) resizeObserver.observe(props.stage)

  intersectionObserver = new IntersectionObserver((entries) => {
    visible = entries.some(en => en.isIntersecting)
    if (visible) start()
    else stop()
  }, { rootMargin: '80px' })
  intersectionObserver.observe(el)

  document.addEventListener('visibilitychange', onVisibility)
  start()
  emit('ready')
})

onBeforeUnmount(() => {
  stop()
  resizeObserver?.disconnect()
  intersectionObserver?.disconnect()
  motionQuery?.removeEventListener('change', applyMotionPref)
  document.removeEventListener('visibilitychange', onVisibility)
  ctx = null
})
</script>

<template>
  <div
    ref="host"
    class="absolute inset-0 overflow-hidden"
  >
    <canvas
      ref="canvas"
      class="block size-full cursor-grab touch-pan-y select-none active:cursor-grabbing"
      role="img"
      aria-label="Coffret cadeau de Noël Sestini en 3D : faites-le tourner, touchez-le pour une pluie d’étincelles"
      @pointermove="onPointerMove"
      @pointerdown="onPointerDown"
      @pointerup="onPointerUp"
      @pointercancel="onPointerCancel"
      @pointerleave="onPointerLeave"
    />
  </div>
</template>
