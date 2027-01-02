// Convierte los datos editables en listas de cosas para dibujar.

// Isla de una rotonda según la época (ro.era): cordón + piso + lo del medio
function roundIsland(L, ro, y, r) {
  const { x, z } = ro
  const era = ro.era || 'actual'
  const top = y + 0.26
  const C = (dx, dz, by, rr, h, color) => L.cyls.push({ x: x + dx, y: by, z: z + dz, r: rr, h, color })
  const B = (dx, dz, by, w, d, h, color, ry = 0) => L.boxes.push({ x: x + dx, y: by, z: z + dz, w, d, h, ry, color, keep: true })
  const ring = (n, rr, f) => {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + 0.3
      f(Math.cos(a) * rr, Math.sin(a) * rr, a, k)
    }
  }
  const curb = era === 'medieval' ? '#7d776c' : era === 'ochenta' ? '#9a9790' : '#cfcabd'
  if (ro.through) {
    // Con vía por el medio: isla baja (la vía pasa por arriba) y árboles a los costados de la vía
    C(0, 0, y - 0.3, r + 0.35, 0.33, curb)
    C(0, 0, y - 0.3, r, 0.34, '#5f8f4a')
    const dirs = (ro.throughDirs || []).map((a) => [Math.cos(a), Math.sin(a)])
    ring(8, r * 0.62, (dx, dz) => {
      const l = Math.hypot(dx, dz)
      if (dirs.some(([ux, uz]) => Math.abs(dx * uz - dz * ux) < 4.5 && dx * ux + dz * uz > -l)) return
      L.trees.push({ x: x + dx, y: y + 0.05, z: z + dz, s: 0.6, kind: era === 'noventa' ? 'palmera' : era === 'actual' ? 'abedul' : 'redondo' })
    })
    return
  }
  C(0, 0, y - 0.2, r + 0.35, 0.42, curb)
  const lawn = era === 'medieval' ? '#6b665e' : era === 'actual' ? '#6f8f4a' : '#5f8f4a'
  C(0, 0, y - 0.2, r, era === 'ochenta' ? 0.9 : 0.46, era === 'ochenta' ? '#9a9790' : lawn)
  if (era === 'ochenta') C(0, 0, y - 0.2, r - 0.4, 0.94, '#5f8f4a')
  const flowers = (n, rr) => ring(n, rr, (dx, dz, a, k) => C(dx, dz, top - 0.1, 0.5, 0.6, ['#d94a64', '#f2c14e', '#e8e3f0', '#c45bd1'][k % 4]))
  if (era === 'medieval') {
    // Pozo de piedra con techito y mojones
    C(0, 0, top, 1.5, 0.9, '#8d877b')
    C(0, 0, top + 0.02, 1.15, 0.9, '#2a2826')
    for (const s of [-1, 1]) B(s * 1.3, 0, top + 0.9, 0.2, 0.2, 2, '#5b3a22')
    B(0, 0, top + 2.8, 3.2, 0.2, 0.2, '#5b3a22')
    B(0, 0, top + 2.95, 3.4, 1.6, 0.12, '#6e4a2c')
    ring(6, r - 1, (dx, dz) => C(dx, dz, top - 0.1, 0.3, 0.8, '#8d877b'))
  } else if (era === 'austro') {
    // Fuente imperial de dos tazas, flores y faroles
    C(0, 0, top, Math.min(4, r * 0.4), 0.6, '#cfc6b0')
    C(0, 0, top + 0.05, Math.min(3.7, r * 0.37), 0.6, '#5d8fa8')
    C(0, 0, top, 0.45, 2.6, '#cfc6b0')
    C(0, 0, top + 2.6, 1.3, 0.35, '#cfc6b0')
    C(0, 0, top + 2.95, 0.25, 1, '#cfc6b0')
    C(0, 0, top + 3.95, 0.55, 0.25, '#c9a83a')
    flowers(10, r - 1.2)
    ring(4, r - 2.2, (dx, dz) => L.lamps.push({ x: x + dx, y: top, z: z + dz }))
  } else if (era === 'paris') {
    // Estatua ecuestre de bronce sobre pedestal
    B(0, 0, top, 3.2, 4.4, 3, '#d9d2c3')
    B(0, 0, top + 3, 3.6, 4.8, 0.3, '#cdc5b3')
    B(0, 0, top + 4.1, 0.9, 2.6, 1.1, '#4d5a4b')
    for (const sx of [-0.3, 0.3]) for (const sz of [-0.9, 0.9]) B(sx, sz, top + 3.3, 0.2, 0.2, 0.9, '#4d5a4b')
    B(0, 1.2, top + 4.7, 0.5, 0.7, 0.9, '#4d5a4b')
    B(0, -0.2, top + 5.1, 0.5, 0.5, 1.2, '#4d5a4b')
    C(0, -0.2, top + 6.3, 0.25, 0.4, '#4d5a4b')
    flowers(12, r - 1.2)
    ring(4, r - 2.5, (dx, dz) => L.lamps.push({ x: x + dx, y: top, z: z + dz }))
  } else if (era === 'ochenta') {
    // Escultura de hormigón: bloques apilados y girados
    for (let k = 0; k < 4; k++) B(0, 0, top + 0.7 + k * 1.3, 2.4 - k * 0.35, 2.4 - k * 0.35, 1.3, k % 2 ? '#b5b1a8' : '#a39f96', k * 0.4)
    ring(5, r - 1.5, (dx, dz) => L.trees.push({ x: x + dx, y: top + 0.5, z: z + dz, s: 0.6, kind: 'conifera' }))
  } else if (era === 'noventa') {
    // Flores de colores y palmeras
    flowers(14, r - 1)
    flowers(8, r * 0.5)
    L.trees.push({ x, y: top, z, s: 1, kind: 'palmera' })
    if (r > 6) ring(3, r * 0.55, (dx, dz) => L.trees.push({ x: x + dx, y: top, z: z + dz, s: 0.8, kind: 'palmera' }))
  } else if (era === 'dosmil') {
    // Escultura de acero alta y fina, con focos
    for (let k = 0; k < 6; k++) B(0, 0, top + k * 1.6, 0.5, 2.2 - k * 0.25, 1.6, '#c9ced3', k * 0.35)
    ring(4, 2.2, (dx, dz) => B(dx, dz, top, 0.3, 0.3, 0.2, '#2b2e31'))
    ring(8, r - 0.9, (dx, dz) => C(dx, dz, top - 0.1, 0.35, 0.3, '#6f8f4a'))
  } else {
    // 2026: pradera de pastos nativos, abedules y balizas solares
    ring(18, r * 0.75, (dx, dz, a, k) => C(dx * (0.6 + (k % 3) * 0.2), dz * (0.6 + (k % 3) * 0.2), top - 0.1, 0.5, 0.5 + (k % 2) * 0.3, k % 3 ? '#9aa85a' : '#c7b46a'))
    L.trees.push({ x, y: top, z, s: 0.9, kind: 'abedul' })
    if (r > 8) ring(3, r * 0.5, (dx, dz) => L.trees.push({ x: x + dx, y: top, z: z + dz, s: 0.7, kind: 'abedul' }))
    ring(8, r - 0.5, (dx, dz) => B(dx, dz, top, 0.15, 0.15, 0.7, '#3a3d40'))
  }
}
import { mulberry32, pick, range } from './random'
import { ROUNDABOUT, deriveEdges, edgeKey, heightAt, nodeY, platformTail, sampleEdge, streetLines } from './model'
import { nameStyle } from './streetNames'
import { buildSubte, subteAccesses } from './subte'
import { lineColor } from './transit'
import { ERA_USES, FLOOR_CHOICES, PLACES, SIDEWALK_H, SIDEWALK_W, PATH_W, COSTA_W, WALL_TOWER, WALL_W, WATER_Y, eraBase } from './constants'

const TOWER_COLORS = ['#8fa3b8', '#6f8296', '#a9b4bf', '#5d6b7a', '#b8c2cc', '#7c8fa6', '#9aa6a0', '#c9c3b6']
const MID_COLORS = ['#c9a27e', '#b5866a', '#d8c3a5', '#a3a3a3', '#c2b8a3', '#9e7b65', '#d6cfc4', '#b9a48c']
const HOUSE_COLORS = ['#f2e4c9', '#e8d5b5', '#f5efe6', '#dfe8e1', '#efd9d0', '#e6e0f0', '#f3e7b9']
const ROOF_COLORS = ['#8c3b2e', '#6e3b2a', '#4a4a4a', '#7a4b3a', '#5b3a30']
const SHOP_COLORS = ['#e9c46a', '#f4a261', '#e76f51', '#9fd8cb', '#f1faee', '#ffd6a5', '#cdb4db', '#bde0fe']
const SIGN_COLORS = ['#e63946', '#2a9d8f', '#f77f00', '#3a86ff', '#ffbe0b', '#8338ec']
const TREE_COLORS = ['#3f7d3a', '#4d8a3f', '#356b34', '#5a9442', '#2f6230', '#6a9a3c', '#7da046', '#3b6e4a', '#4f8a3a', '#447a36', '#5e8f3e', '#3a7041', '#b8a03a']

export const PATCH_COLORS = {
  vacio: '#a89f7f',
  casas: '#7ea65c',
  parque: '#5f9a4a',
  colegio: '#7ea65c',
  universidad: '#6b9f55',
  hospital: '#7ea65c',
}

const GLASS_COLORS = ['#5b7c99', '#4a6a85', '#7fa3bf', '#3d5a73', '#88a9c3', '#6c8aa3']
const PASTEL_COLORS = ['#e8d8b0', '#d9b8a0', '#cfd8c0', '#e6c9c9', '#d8d0e8', '#f0e0c0', '#c8d8e0', '#e9cfa8']
const MODERN_COLORS = ['#f4f4f2', '#e6e6e3', '#cfd2d4', '#3c4044', '#b9a690', '#8a8f94']
const OFFICE_COLORS = ['#8e9aa6', '#6e7c8a', '#a7b1ba', '#55606b', '#9aa7a3']
const RED_ROOFS = ['#a0482e', '#8c3b2e', '#b5553a', '#94442f']
// Variedad: autos de todos los tamaños, camiones, motos y algún patrullero o ambulancia
function carKind(k, parked) {
  const kind = k < 0.02 && !parked ? 'taxi' : k < 0.26 ? 'sedan' : k < 0.44 ? 'hatch' : k < 0.57 ? 'suv' : k < 0.66 ? 'mini' : k < 0.74 ? 'van' : k < 0.81 ? 'camion' : k < 0.92 ? (parked ? 'hatch' : 'moto') : k < 0.95 ? 'policia' : k < 0.975 ? 'ambulancia' : parked ? 'policia' : 'bomberos'
  const fixed = { taxi: '#f2c400', policia: '#f2f4f7', ambulancia: '#f4f4f2', bomberos: '#c4161c', camion: ['#e9ecef', '#d4d8dc', '#1d5c96', '#b3261e'][Math.floor(k * 1000) % 4] }[kind]
  return fixed ? { kind, color: fixed } : { kind }
}
// Colores de autos como en la calle: casi todos blanco, negro, gris y plata; pocos de color
const CAR_COLORS = ['#eef0f1', '#eef0f1', '#e4e6e3', '#141518', '#141518', '#1c1e22', '#9aa0a6', '#9aa0a6', '#b9bdc1', '#5d6268', '#4a4f55', '#1f2f4a', '#2b3f5e', '#8e1c1c', '#6b2230', '#3d4a3a', '#a08f76', '#6a5a4a']

const len = (a, b) => Math.hypot(b.x - a.x, b.z - a.z)

function signedArea(p) {
  let s = 0
  for (let i = 0; i < p.length; i++) {
    const a = p[i]
    const b = p[(i + 1) % p.length]
    s += a.x * b.z - b.x * a.z
  }
  return s / 2
}

// Achica un polígono hacia adentro una distancia d (el polígono debe venir en sentido antihorario)
// extra[i] = cuánto más hay que entrar en el tramo i → i+1 (lado sobre una avenida: es más ancha que la calle)
function inset(pts, d, extra) {
  const n = pts.length
  if (extra) {
    const out = []
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n]
      const p1 = pts[i]
      const p2 = pts[(i + 1) % n]
      const l1 = Math.hypot(p1.x - p0.x, p1.z - p0.z) || 1
      const l2 = Math.hypot(p2.x - p1.x, p2.z - p1.z) || 1
      const e1 = { x: (p1.x - p0.x) / l1, z: (p1.z - p0.z) / l1 }
      const e2 = { x: (p2.x - p1.x) / l2, z: (p2.z - p1.z) / l2 }
      const n1 = { x: -e1.z, z: e1.x }
      const n2 = { x: -e2.z, z: e2.x }
      const d1 = d + (extra[(i - 1 + n) % n] || 0)
      const d2 = d + (extra[i] || 0)
      const cr = e1.x * e2.z - e1.z * e2.x
      if (Math.abs(cr) < 0.05) {
        const dm = Math.max(d1, d2)
        out.push({ x: p1.x + n2.x * dm, y: p1.y, z: p1.z + n2.z * dm })
        continue
      }
      // Cruce de las dos rectas corridas: n1·d1 + t·e1 = n2·d2 + u·e2
      const wx = n2.x * d2 - n1.x * d1
      const wz = n2.z * d2 - n1.z * d1
      const t = Math.max(-3 * Math.max(d1, d2), Math.min(3 * Math.max(d1, d2), (wx * e2.z - wz * e2.x) / cr))
      out.push({ x: p1.x + n1.x * d1 + e1.x * t, y: p1.y, z: p1.z + n1.z * d1 + e1.z * t })
    }
    return out
  }
  const out = []
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n]
    const p1 = pts[i]
    const p2 = pts[(i + 1) % n]
    let e1x = p1.x - p0.x
    let e1z = p1.z - p0.z
    let e2x = p2.x - p1.x
    let e2z = p2.z - p1.z
    const l1 = Math.hypot(e1x, e1z) || 1
    const l2 = Math.hypot(e2x, e2z) || 1
    e1x /= l1
    e1z /= l1
    e2x /= l2
    e2z /= l2
    const n1x = -e1z
    const n1z = e1x
    let mx = n1x - e2z
    let mz = n1z + e2x
    const ml = Math.hypot(mx, mz) || 1
    mx /= ml
    mz /= ml
    const cos = Math.max(mx * n1x + mz * n1z, 0.35)
    out.push({ x: p1.x + (mx * d) / cos, y: p1.y, z: p1.z + (mz * d) / cos })
  }
  return out
}

// Recorre el borde de la manzana y devuelve el anillo de puntos y dónde cae cada esquina
function blockRing(doc, block) {
  let ring = []
  let corners = []
  for (let i = 0; i < 4; i++) {
    const pts = sampleEdge(doc, block.n[i], block.n[(i + 1) % 4])
    corners.push(ring.length)
    ring.push(...pts.slice(0, -1))
  }
  if (signedArea(ring) < 0) {
    const n = ring.length
    ring = ring.reverse()
    corners = corners.map((c) => (n - 1 - c + n) % n).reverse()
  }
  return { ring, corners }
}

// Rieles que pasan por una plaza/explanada empedrada (L.paved): el empedrado quedaba encima y los tapaba. Los rieles
// (cajas finas del color de riel) se suben hasta asomar 2 cm sobre el piso empedrado que tienen debajo
const RAIL_COLORS = new Set(['#c9ced3', '#6f7276'])
function railsOverPaved(L) {
  const covers = [...(L.paved || []), ...(L.__railCover || [])]
  if (!covers.length) return
  const G = 32
  const grid = new Map()
  for (const p of covers) {
    const r = Math.hypot(p.w || 0, p.d || 0) / 2
    for (let i = Math.floor((p.x - r) / G); i <= Math.floor((p.x + r) / G); i++)
      for (let j = Math.floor((p.z - r) / G); j <= Math.floor((p.z + r) / G); j++) {
        const k = i + ',' + j
        if (!grid.has(k)) grid.set(k, [])
        grid.get(k).push(p)
      }
  }
  // Rieles sobre la calzada de una calle: la calle se dibuja encima del empedrado de abajo (costanera, plaza que
  // llega al cordón) → esos no se suben (28/12 captura 23:21: rieles 0,3 m en el aire sobre el asfalto)
  const inRoad = makeInRoad(L)
  const railCover = new Set(L.__railCover || [])
  for (const b of L.boxes) {
    if (!RAIL_COLORS.has(b.color) || b.w > 0.2 || b.h > 0.1) continue
    let top = -Infinity
    const onRoad = inRoad(b.x, b.z, b.y, null, -0.2)
    for (const p of grid.get(Math.floor(b.x / G) + ',' + Math.floor(b.z / G)) || []) {
      if (onRoad && !railCover.has(p)) continue
      const c = Math.cos(p.ry || 0)
      const sn = Math.sin(p.ry || 0)
      const dx = b.x - p.x
      const dz = b.z - p.z
      if (Math.abs(dx * c - dz * sn) > p.w / 2 || Math.abs(dx * sn + dz * c) > p.d / 2) continue
      const t = p.y + p.h
      if (t > b.y + b.h - 0.01 && t < b.y + 2.5) top = Math.max(top, t)
    }
    if (top > -Infinity) b.y = top - b.h + 0.02
  }
}

// Locales en manzana que quedan sobre una calle (29/12 "los Malá grandes quedan sobre la calle"): al ponerlos el
// margen de las esquinas se mide con la calle común (doc.road) y con el ancho de antes de estirarse (Malá grande: local
// de 16 m + estacionamiento hasta 28 m). Acá se usa el medio ancho REAL de las calles de cada esquina (avenida,
// bulevar, con tranvía…) y el ancho dibujado: el local se corre a lo largo de su lado y, si no entra, se angosta.
// Vale para los ya puestos y para los nuevos.
function fitGrownPlaces(doc) {
  let places = null
  const half = doc.road / 2
  const E = new Map()
  for (const e of deriveEdges(doc).values()) E.set(edgeKey(e.a, e.b), e)
  const hwAt = (a, b) => {
    const e = E.get(edgeKey(a, b))
    return !e ? half : e.hw ? e.hw : ROAD_W[e.kind] ? ROAD_W[e.kind] / 2 : AVE_W[e.kind] ? AVE_W[e.kind] / 2 : half
  }
  for (const [id, p] of Object.entries(doc.places || {})) {
    if (p.sx == null || p.sz == null || p.maxW == null) continue
    const W = sizeOf(p).w
    let best = null
    for (const b of Object.values(doc.blocks || {})) {
      if (b.loose) continue
      for (let i = 0; i < 4; i++) {
        const A = doc.nodes[b.n[i]]
        const B2 = doc.nodes[b.n[(i + 1) % 4]]
        if (!A || !B2) continue
        const len = Math.hypot(B2.x - A.x, B2.z - A.z) || 1
        const tx = (B2.x - A.x) / len
        const tz = (B2.z - A.z) / len
        const s = (p.sx - A.x) * tx + (p.sz - A.z) * tz
        const lat = Math.abs((p.sx - A.x) * -tz + (p.sz - A.z) * tx)
        if (s < -1 || s > len + 1 || lat > 1.5) continue
        if (!best || lat < best.lat) best = { lat, s, len, tx, tz, mA: hwAt(b.n[(i + 3) % 4], b.n[i]), mB: hwAt(b.n[(i + 1) % 4], b.n[(i + 2) % 4]), mF: hwAt(b.n[i], b.n[(i + 1) % 4]) }
      }
    }
    if (!best) continue
    const lo0 = best.mA + SIDEWALK_W + 0.4
    const hi0 = best.len - best.mB - SIDEWALK_W - 0.4
    const room = hi0 - lo0
    let Wn = W
    if (room < W) Wn = Math.max(3, room)
    const lo = lo0 + Wn / 2
    const hi = hi0 - Wn / 2
    const s1 = lo > hi ? (lo0 + hi0) / 2 : Math.max(lo, Math.min(hi, best.s))
    const ds = s1 - best.s
    // Fondo: el frente queda detrás de la vereda de la calle REAL de adelante (avenida: más lejos del eje)
    const D = sizeOf(p).d
    const ox = p.x - p.sx
    const oz = p.z - p.sz
    const off = Math.hypot(ox, oz)
    const want = best.mF + SIDEWALK_W + 0.4 + D / 2
    const push = off > 0.5 && off < want - 0.01 && !PLACES[p.type]?.walk ? want - off : 0
    if (Math.abs(ds) < 0.01 && Wn === W && !push) continue
    places ||= { ...doc.places }
    const ux = off > 0.5 ? ox / off : 0
    const uz = off > 0.5 ? oz / off : 0
    const q = { ...p, x: p.x + best.tx * ds + ux * push, z: p.z + best.tz * ds + uz * push, sx: p.sx + best.tx * ds, sz: p.sz + best.tz * ds }
    if (push && p.maxD != null) {
      const Dn = Math.max(3, p.maxD - (best.mF - half))
      if (Dn < D) (q.d = Dn), (q.x -= (ux * (D - Dn)) / 2), (q.z -= (uz * (D - Dn)) / 2)
    }
    if (Wn < W) (q.w = Math.min(q.w ?? Wn, Wn)), (q.maxW = Wn)
    places[id] = q
  }
  return places ? { ...doc, places } : doc
}

export function buildLayout(doc) {
  doc = fitGrownPlaces(doc)
  const L = {
    __doc: doc,
    trafficSigns: [],
    lightNodes: {},
    lightSpots: [],
    uplights: [],
    music: [],
    slabs: [],
    towers: [],
    shops: [],
    houses: [],
    roofs: [],
    boxes: [],
    trees: [],
    lamps: [],
    dashes: [],
    discs: [],
    cyls: [],
    roads: [],
    paved: [],
    signs: [],
    flags: [],
    ports: [],
    roundRings: [],
    hits: [],
    labels: [],
    cars: [],
    signals: [],
    streetSigns: [],
  }
  L.__terrain = doc.terrain
  L.__sold = new Set((doc.myCars || []).map((c) => c.from).filter(Boolean))

  const half = doc.road / 2

  // Calles (de manzanas y sueltas) y puentes
  const ends = []
  const roadNodes = new Set()
  const plainNodes = new Set()
  const nodeR = {}
  L.cuts = []
  const hwOf = (e) => (e.hw ? e.hw : e.kind === 'peatonal' ? 3 : ROAD_W[e.kind] ? ROAD_W[e.kind] / 2 : AVE_W[e.kind] ? AVE_W[e.kind] / 2 : e.rail === 'tren' ? 5.25 : e.rail === 'tranvia' ? 3.5 : half)
  // Primero: el ancho de cada esquina (la calle más ancha que llega), para no meter faroles ni autos adentro del cruce
  for (const e of deriveEdges(doc).values()) for (const n of [e.a, e.b]) nodeR[n] = Math.max(nodeR[n] || 0, hwOf(e))
  L.nodeR = nodeR
  // Donde dos calles llegan a una esquina en ángulo cerrado (un bulevar que se junta con otro) se pisan mucho más allá
  // del radio de la esquina: endR[clave@esquina] = desde dónde cada una ya va sola (ahí empiezan canteros, líneas y sendas)
  const endR = {}
  // Calles que llegan a cada esquina (rumbo y ancho): sirve también para las esquinas elevadas / bajo nivel
  // Cuántas manzanas usan cada borde (1 = borde del barrio) y el centro de esa manzana
  const blockUse = {}
  const blockCenter = {}
  for (const b of Object.values(doc.blocks)) {
    if (b.loose) continue
    const c = { x: b.n.reduce((s, n) => s + doc.nodes[n].x, 0) / 4, z: b.n.reduce((s, n) => s + doc.nodes[n].z, 0) / 4 }
    for (let i = 0; i < 4; i++) {
      const k = edgeKey(b.n[i], b.n[(i + 1) % 4])
      blockUse[k] = (blockUse[k] || 0) + 1
      blockCenter[k] = c
    }
  }
  const deriveEdgesCache = deriveEdges(doc)
  // Puentes por esquina: en la unión de dos tramos de puente el tablero sigue arriba (no baja al suelo)
  const bridgeAt = {}
  for (const e of deriveEdgesCache.values()) if (e.bridge) for (const n of [e.a, e.b]) bridgeAt[n] = (bridgeAt[n] || 0) + 1
  // Rotondas: nodos del anillo (sin sendas ni semáforos) e isla verde en el medio
  const roundNode = new Set()
  // Anillos de autos a nivel: la calzada la dibuja la corona (L.roundRings), no cada tramo curvo
  const carRingNode = new Set()
  const throughKey = new Set(Object.values(doc.roundabouts || {}).flatMap((r) => r.through || []))
  // De qué rotonda es cada nodo: un tramo es del anillo solo si sus dos puntas son de la MISMA (una autopista entre
  // dos rotondas no es anillo)
  const ringOf = {}
  for (const [rid, ro] of Object.entries(doc.roundabouts || {})) {
    if (!ro.ring?.every((n) => doc.nodes[n])) continue
    for (const n of ro.ring) (roundNode.add(n), (ringOf[n] = rid))
    if ((ro.variant === 'calle' || ro.variant === 'avenida') && !ro.ring.some((n) => doc.nodes[n].lv)) for (const n of ro.ring) carRingNode.add(n)
    const V = { calle: 4.5 + 0.4, avenida: 7.5 + 0.4, tranvia: 3.5 + 1, tren: 5.25 + 1 }[ro.variant] || 5
    const r = ro.R - V
    if (r < 2) continue
    const y = Math.max(0, heightAt(doc.terrain, ro.x, ro.z))
    if (ro.variant === 'calle' || ro.variant === 'avenida') {
      // Rumbos de las vías que cruzan por el medio (para no poner árboles encima)
      const throughDirs = (ro.through || []).flatMap((k) => {
        const s = doc.streets[k]
        if (!s) return []
        return [s.a, s.b].filter((n) => doc.nodes[n] && Math.hypot(doc.nodes[n].x - ro.x, doc.nodes[n].z - ro.z) > 1).map((n) => Math.atan2(doc.nodes[n].z - ro.z, doc.nodes[n].x - ro.x))
      })
      roundIsland(L, { ...ro, throughDirs }, y, r)
    }
    // Bucle de vías: sin isla (adentro queda el terreno como está)
  }
  const atNode = {}
  const EDGE_KIND = new Map([...deriveEdges(doc).values()].map((e) => [e.key, e.kind]))
  {
    const at = atNode
    for (const e of deriveEdges(doc).values()) {
      if (e.bridge) continue
      const P = sampleEdge(doc, e.a, e.b)
      const tot = pathLen(P)
      if (tot < 1) continue
      const dirAt = (n) => {
        const Q = n === e.a ? P : [...P].reverse()
        // Rumbo de la calle saliendo de la esquina (mirando ~12 m, por si es curva)
        let acc = 0
        let i = 1
        while (i < Q.length - 1 && acc + len(Q[i - 1], Q[i]) < 12) acc += len(Q[i - 1], Q[i++])
        const l = len(Q[0], Q[i]) || 1
        return { x: (Q[i].x - Q[0].x) / l, z: (Q[i].z - Q[0].z) / l }
      }
      // near = primeros ~60 m del recorrido real desde la esquina (curvas: para no meter muros en la otra)
      const nearOf = (n) => {
        const Q = n === e.a ? P : [...P].reverse()
        const out = [Q[0]]
        let acc = 0
        for (let i = 1; i < Q.length && acc < 60; i++) (acc += len(Q[i - 1], Q[i])), out.push(Q[i])
        return out
      }
      for (const n of [e.a, e.b]) (at[n] ||= []).push({ key: e.key, d: dirAt(n), hw: hwOf(e), tot, fwd: n === e.a ? 1 : -1, near: nearOf(n) })
    }
    for (const [n, list] of Object.entries(at)) {
      for (const A of list) {
        const near = []
        for (const B of list) {
          if (A === B) continue
          const dot = Math.max(-1, Math.min(1, A.d.x * B.d.x + A.d.z * B.d.z))
          const th = Math.acos(dot)
          if (th > 1.05) continue // más de 60°: alcanza con el radio de la esquina
          // De qué lado queda la otra, en el sentido de las franjas (offset (tz, −tx) con t = sentido a→b)
          const tx = A.d.x * A.fwd
          const tz = A.d.z * A.fwd
          const sg = B.d.x * tz - B.d.z * tx > 0 ? 1 : -1
          near.push({ sinT: Math.max(0.06, Math.sin(th)), sg, hwB: B.hw, cap: A.tot * 0.45 })
        }
        if (near.length) endR[A.key + '@' + n] = near
      }
    }
  }
  // Esquina donde solo se juntan dos cuadras de la misma calle (mismo tipo, sin cruces): las líneas siguen de una
  // a la otra cortadas en inglete en vez de cortarse antes de la esquina como en un cruce
  const cont = {}
  const throughNode = new Set()
  {
    const same = (e, f) => !e.rail && !f.rail && !e.bridge && !f.bridge && !e.inBlock && !f.inBlock && (e.kind || '') === (f.kind || '') && (e.lane || '') === (f.lane || '') && (e.pave || '') === (f.pave || '') && !ROAD_W[e.kind]
    const E = deriveEdges(doc)
    for (const [n, list] of Object.entries(atNode)) {
      if (list.length !== 2 || doc.nodes[n].lv) continue
      const [A, B] = list
      if (!same(E.get(A.key), E.get(B.key))) continue
      const dot = A.d.x * B.d.x + A.d.z * B.d.z
      if (dot > -0.5) continue // dobla más de 60°: queda como esquina
      const N = doc.nodes[n]
      const frame = (o) => {
        const t = { x: o.d.x * o.fwd, z: o.d.z * o.fwd }
        return { u: o.d, nrm: { x: t.z, z: -t.x } }
      }
      const fA = frame(A)
      const fB = frame(B)
      for (const [X, fX, fY] of [[A, fA, fB], [B, fB, fA]]) {
        cont[X.key + '@' + n] = miterFn(N, X, fX, fY)
        cont[X.key + '@' + n].full = true
      }
    }
    // Cruce en T o Y donde dos avenidas/bulevares siguen derecho (aunque una tenga tranvía): del lado donde no entra
    // ninguna otra calle, las líneas pasan de corrido; del lado de la que entra se cortan como en un cruce
    const big = (e) => e && !e.rail && !e.bridge && !e.inBlock && AVE_W[e.kind]
    for (const [n, list] of Object.entries(atNode)) {
      if (list.length < 3 || doc.nodes[n].lv) continue
      let pair = null
      for (let i = 0; i < list.length; i++)
        for (let j = i + 1; j < list.length; j++) {
          const A = list[i]
          const B = list[j]
          const dot = A.d.x * B.d.x + A.d.z * B.d.z
          if (dot < -0.9 && big(E.get(A.key)) && big(E.get(B.key)) && E.get(A.key).kind === E.get(B.key).kind && (!pair || dot < pair.dot)) pair = { A, B, dot }
        }
      if (!pair) continue
      const N = doc.nodes[n]
      const frame = (o) => {
        const t = { x: o.d.x * o.fwd, z: o.d.z * o.fwd }
        return { u: o.d, nrm: { x: t.z, z: -t.x } }
      }
      const fA = frame(pair.A)
      const fB = frame(pair.B)
      const branches = list.filter((o) => o !== pair.A && o !== pair.B)
      for (const [X, fX, fY] of [[pair.A, fA, fB], [pair.B, fB, fA]]) {
        const sides = new Set(branches.map((o) => Math.sign(o.d.x * fX.nrm.x + o.d.z * fX.nrm.z)))
        const m = miterFn(N, X, fX, fY)
        cont[X.key + '@' + n] = (off) => (Math.abs(off) < 2 || sides.has(Math.sign(off)) ? null : m(off))
        throughNode.add(n)
      }
    }
  }
  function miterFn(N, X, fX, fY) {
    const cr = (a, b) => a.x * b.z - a.z * b.x
    {
      {
        return (off) => {
          // El mismo lado físico en la otra cuadra
          const v1 = { x: -fX.u.x, z: -fX.u.z }
          const v2 = fY.u
          const lam = off * (fX.nrm.x * -v1.z + fX.nrm.z * v1.x)
          const offY = lam / (fY.nrm.x * -v2.z + fY.nrm.z * v2.x || 1)
          const P1 = { x: N.x + fX.nrm.x * off, z: N.z + fX.nrm.z * off }
          const P2 = { x: N.x + fY.nrm.x * offY, z: N.z + fY.nrm.z * offY }
          const den = cr(fX.u, fY.u)
          if (Math.abs(den) < 1e-3) return 0
          const s = cr({ x: P2.x - P1.x, z: P2.z - P1.z }, fY.u) / den
          return Math.max(-15, Math.min(X.tot * 0.45, s))
        }
      }
    }
  }
  L.cont = cont
  // Esquinas donde las líneas siguen de corrido: ahí las puntas de las calles no bajan (si no, una tapaba a la otra)
  const liftNode = new Set([...Object.keys(cont).filter((k) => cont[k].full).map((k) => k.split('@')[1]), ...throughNode])
  // Punta a nivel de una cuadra que sube o baja: queda al ras hasta salir del cruce (ancho de las otras calles + 4 m)
  const rampFlat = (e, n, lvHere, lvThere) => {
    if (lvHere || !lvThere) return 0
    const others = (atNode[n] || []).filter((o) => o.key !== e.key)
    return others.length ? Math.max(...others.map((o) => o.hw)) + 4 : 0
  }
  // Desde dónde una línea a "off" metros del eje ya no está encima de la otra calle (la de afuera llega a la esquina)
  const clearAt = (key, n, off, base) => {
    if (cont[key + '@' + n]) {
      const r = cont[key + '@' + n](off)
      if (r !== null) return r
    }
    let r = base
    for (const q of endR[key + '@' + n] || []) r = Math.max(r, Math.min(q.cap, (q.hwB + off * q.sg) / q.sinT + 1))
    return r
  }
  const rEnd = (e, n, base, off) => (cont[e.key + '@' + n]?.full ? (off === undefined ? 4.5 : cont[e.key + '@' + n](off)) : off === undefined ? Math.max(base, ...[-1, 1].map((sd) => clearAt(e.key, n, sd * hwOf(e), base))) : clearAt(e.key, n, off, base))
  L.endR = endR
  // Vías de tranvía que llegan a cada esquina (para unirlas con curvas)
  const isTram = (e) => e.rail === 'tranvia' || (!e.rail && e.lane === 'tranvia')
  const tramDeg = {}
  for (const e of deriveEdges(doc).values()) if (isTram(e)) for (const n of [e.a, e.b]) tramDeg[n] = (tramDeg[n] || 0) + 1
  // Radio de la plataforma de una esquina elevada solo de vías de tranvía (las curvas salen a 6 m de la esquina)
  const railCornerR = (n) => {
    const N = doc.nodes[n]
    if (!(N?.lv > 0) || (tramDeg[n] || 0) < 2) return 0
    const list = atNode[n] || []
    if (list.length < 2 || !list.every((o) => deriveEdgesCache.get(o.key)?.rail)) return 0
    return Math.max(...list.map((o) => o.hw)) + 2.5
  }
  // Vías de tren por esquina (punta con una sola = fin de vía: lleva paragolpes)
  const trainDeg = {}
  for (const e of deriveEdges(doc).values()) if (e.rail === 'tren') for (const n of [e.a, e.b]) trainDeg[n] = (trainDeg[n] || 0) + 1
  L.tramNet = { tracks: [], links: [] }
  // Calles y vías a nivel (para que las elevadas les dejen lugar por abajo)
  const gradeGrid = new Map()
  const GC = 32
  // Bajo nivel (trinchera): grilla aparte; encima de una, las elevadas/rampas van con tablero abierto (no relleno)
  const lowGrid = new Map()
  // Rampas/elevadas de calles (no vías) con la altura sobre el suelo en cada punto: una vía elevada que las cruza pasa
  // 5,6 m por ENCIMA de la calle en ese punto, no del suelo (2/1/2027, captura x34: el retorno subía al puente y cruzaba
  // la rampa del viaducto del tren a la misma altura)
  const rampGrid = new Map()
  for (const e of deriveEdges(doc).values()) {
    const la = doc.nodes[e.a].lv || 0
    const lb = doc.nodes[e.b].lv || 0
    const hp = doc.streets?.[e.key]?.lv || 0
    if (e.bridge || e.rail || e.lane === 'tren' || e.lane === 'tranvia' || !(la > 0 || lb > 0 || hp > 0)) continue
    const P = sampleEdge(doc, e.a, e.b)
    const w = hwOf(e)
    const n = P.length - 1
    const off = (t) => la + (lb - la) * t + (hp > 0 ? hp * Math.min(1, 6 * t * (1 - t)) : 0)
    for (let i = 0; i < n; i++) {
      const sg = { ax: P[i].x, az: P[i].z, bx: P[i + 1].x, bz: P[i + 1].z, w, a: e.a, b: e.b, oa: off(i / n), ob: off((i + 1) / n) }
      const x0 = Math.floor((Math.min(sg.ax, sg.bx) - w - 4) / GC)
      const x1 = Math.floor((Math.max(sg.ax, sg.bx) + w + 4) / GC)
      const z0 = Math.floor((Math.min(sg.az, sg.bz) - w - 4) / GC)
      const z1 = Math.floor((Math.max(sg.az, sg.bz) + w + 4) / GC)
      for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
        const k = gx * 100003 + gz
        if (!rampGrid.has(k)) rampGrid.set(k, [])
        rampGrid.get(k).push(sg)
      }
    }
  }
  // Altura (sobre el suelo) de la rampa de calle que pasa por (x, z), o null
  const rampAt = (x, z, e, margin = 1.5) => {
    let best = null
    for (const sg of rampGrid.get(Math.floor(x / GC) * 100003 + Math.floor(z / GC)) || []) {
      if (sg.a === e.a || sg.a === e.b || sg.b === e.a || sg.b === e.b) continue
      const dx = sg.bx - sg.ax
      const dz = sg.bz - sg.az
      const t = Math.max(0, Math.min(1, ((x - sg.ax) * dx + (z - sg.az) * dz) / (dx * dx + dz * dz || 1)))
      if (Math.hypot(sg.ax + dx * t - x, sg.az + dz * t - z) < sg.w + margin) best = Math.max(best ?? -Infinity, sg.oa + (sg.ob - sg.oa) * t)
    }
    return best
  }
  for (const e of deriveEdges(doc).values()) {
    const low = !e.bridge && ((doc.nodes[e.a].lv || 0) < 0 || (doc.nodes[e.b].lv || 0) < 0 || (doc.streets?.[e.key]?.lv || 0) < 0)
    if (!low && (e.bridge || doc.nodes[e.a].lv || doc.nodes[e.b].lv || doc.streets?.[e.key]?.lv)) continue
    const grid = low ? lowGrid : gradeGrid
    const P = sampleEdge(doc, e.a, e.b)
    const w = hwOf(e)
    for (let i = 0; i < P.length - 1; i++) {
      const s = { ax: P[i].x, az: P[i].z, bx: P[i + 1].x, bz: P[i + 1].z, w, a: e.a, b: e.b, fast: !!(e.rail || e.lane === 'tren' || ROAD_W[e.kind]) }
      const x0 = Math.floor((Math.min(s.ax, s.bx) - w - 4) / GC)
      const x1 = Math.floor((Math.max(s.ax, s.bx) + w + 4) / GC)
      const z0 = Math.floor((Math.min(s.az, s.bz) - w - 4) / GC)
      const z1 = Math.floor((Math.max(s.az, s.bz) + w + 4) / GC)
      for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
        const k = gx * 100003 + gz
        if (!grid.has(k)) grid.set(k, [])
        grid.get(k).push(s)
      }
    }
  }
  // Senderos también (29/12, "el paso peatonal abajo de las vías sigue tapado con paredes"): una vía o calle elevada
  // que pasa por encima de un sendero deja el paso abierto (tablero, sin relleno ni muros) y no pone pilares encima
  for (const [pid, q] of Object.entries(doc.places || {})) {
    if (q.type !== 'sendero' || !(q.pts?.length > 1) || q.lv) continue
    const w = (PATH_W[q.variant] || 3.5) / 2
    for (let i = 0; i < q.pts.length - 1; i++) {
      const s = { ax: q.pts[i].x, az: q.pts[i].z, bx: q.pts[i + 1].x, bz: q.pts[i + 1].z, w, a: 'path:' + pid, b: 'path:' + pid, path: true }
      const x0 = Math.floor((Math.min(s.ax, s.bx) - w - 4) / GC)
      const x1 = Math.floor((Math.max(s.ax, s.bx) + w + 4) / GC)
      const z0 = Math.floor((Math.min(s.az, s.bz) - w - 4) / GC)
      const z1 = Math.floor((Math.max(s.az, s.bz) + w + 4) / GC)
      for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
        const k = gx * 100003 + gz
        if (!gradeGrid.has(k)) gradeGrid.set(k, [])
        gradeGrid.get(k).push(s)
      }
    }
  }
  // Huella de las elevadas (para no poner faroles de la calle de abajo que atraviesen el tablero)
  const elevGrid = new Map()
  for (const e of deriveEdges(doc).values()) {
    if (e.bridge || !((doc.nodes[e.a].lv || 0) > 0 || (doc.nodes[e.b].lv || 0) > 0 || (doc.streets?.[e.key]?.lv || 0) > 0)) continue
    const P = sampleEdge(doc, e.a, e.b)
    const w = hwOf(e)
    for (let i = 0; i < P.length - 1; i++) {
      const s = { ax: P[i].x, az: P[i].z, bx: P[i + 1].x, bz: P[i + 1].z, w, key: e.key }
      const x0 = Math.floor((Math.min(s.ax, s.bx) - w - 4) / GC)
      const x1 = Math.floor((Math.max(s.ax, s.bx) + w + 4) / GC)
      const z0 = Math.floor((Math.min(s.az, s.bz) - w - 4) / GC)
      const z1 = Math.floor((Math.max(s.az, s.bz) + w + 4) / GC)
      for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
        const k = gx * 100003 + gz
        if (!elevGrid.has(k)) elevGrid.set(k, [])
        elevGrid.get(k).push(s)
      }
    }
  }
  const underElevated = (x, z, key) => {
    for (const s of elevGrid.get(Math.floor(x / GC) * 100003 + Math.floor(z / GC)) || []) {
      if (s.key === key) continue
      const dx = s.bx - s.ax
      const dz = s.bz - s.az
      const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1)))
      if (Math.hypot(s.ax + dx * t - x, s.az + dz * t - z) < s.w + 2.5) return true
    }
    return false
  }
  // ¿Pasa una calle a nivel por (x, z)? (sin contar las que salen de las puntas de esta)
  const lowAt = (x, z, e, margin) => {
    for (const s of lowGrid.get(Math.floor(x / GC) * 100003 + Math.floor(z / GC)) || []) {
      if (s.a === e.a || s.a === e.b || s.b === e.a || s.b === e.b) continue
      const dx = s.bx - s.ax
      const dz = s.bz - s.az
      const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1)))
      if (Math.hypot(s.ax + dx * t - x, s.az + dz * t - z) < s.w + margin) return true
    }
    return false
  }
  const underAt = (x, z, e, margin = 1.5, seg = false) => {
    for (const s of gradeGrid.get(Math.floor(x / GC) * 100003 + Math.floor(z / GC)) || []) {
      if (seg && s.path) continue
      if (s.a === e.a || s.a === e.b || s.b === e.a || s.b === e.b) continue
      const dx = s.bx - s.ax
      const dz = s.bz - s.az
      const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1)))
      if (Math.hypot(s.ax + dx * t - x, s.az + dz * t - z) < s.w + margin) return seg ? s : true
    }
    return seg ? null : false
  }
  // Pasarelas peatonales a nivel: por grupo de tramos unidos (todo el grupo a nivel o todo puente, sin escalones)
  const pedGround = new Set()
  {
    const ped = [...deriveEdges(doc).values()].filter((e) => e.bridge && e.kind === 'peatonal' && !e.foot)
    const par = {}
    const f = (x) => (par[x] === undefined || par[x] === x ? (par[x] = x) : (par[x] = f(par[x])))
    for (const e of ped) par[f(e.a)] = f(e.b)
    const bad = new Set()
    for (const e of ped) {
      const lv = doc.nodes[e.a].lv || doc.nodes[e.b].lv
      const dense = densify(sampleEdge(doc, e.a, e.b), 2)
      const dryAll = dense.every((q) => heightAt(doc.terrain, q.x, q.z) > WATER_Y + 0.2)
      if (lv || !dryAll || dense.some((q) => underAt(q.x, q.z, e, 0.5, true)?.fast)) bad.add(f(e.a))
    }
    for (const e of ped) if (!bad.has(f(e.a))) pedGround.add(e.key)
  }
  // Predios de aeropuerto (para pasar a playa de estacionamiento las calles que quedan adentro)
  const airLots = Object.values(doc.places || {}).filter((p) => p.type === 'aeropuerto').map((p) => {
    const kind = p.variant === 'internacional' || p.variant === 'central' ? 'central' : p.variant === 'regional' ? 'regional' : 'chico'
    const W = p.w || (kind === 'central' ? 1200 : kind === 'regional' ? 700 : 320)
    const D = p.d || (kind === 'central' ? 520 : kind === 'regional' ? 300 : 150)
    const c = Math.cos(p.ry || 0)
    const sn = Math.sin(p.ry || 0)
    return { inside: (n) => n && Math.abs((n.x - p.x) * c - (n.z - p.z) * sn) < W / 2 - 2 && Math.abs((n.x - p.x) * sn + (n.z - p.z) * c) < D / 2 - 2 }
  })
  const degOf = {}
  for (const e of deriveEdges(doc).values()) (degOf[e.a] = (degOf[e.a] || 0) + 1), (degOf[e.b] = (degOf[e.b] || 0) + 1)
  for (const e of deriveEdges(doc).values()) {
    CAT_KEY = e.key
    let groundPed = null
    let lvA = doc.nodes[e.a].lv || 0
    let lvB = doc.nodes[e.b].lv || 0
    let humpE = doc.streets?.[e.key]?.lv || 0
    // Bajo nivel con la punta suelta (no sigue ninguna calle): rampa hasta el suelo (antes era un pozo sin salida)
    const looseA = lvA < 0 && degOf[e.a] === 1
    const looseB = lvB < 0 && degOf[e.b] === 1
    const lvMin = Math.min(lvA, lvB)
    if (looseA) lvA = 0
    if (looseB) lvB = 0
    // Quedó a nivel en las dos puntas: baja por el medio (rampa en cada punta)
    if ((looseA || looseB) && !lvA && !lvB) humpE = Math.min(humpE, lvMin)
    if (e.bridge === 'medieval' && !e.rail) e.pave ||= 'adoquin'
    const hw = e.hw ? e.hw : e.kind === 'peatonal' ? 3 : ROAD_W[e.kind] ? ROAD_W[e.kind] / 2 : AVE_W[e.kind] ? AVE_W[e.kind] / 2 : e.rail === 'tren' ? 5.25 : e.rail === 'tranvia' ? 3.5 : half
    let pts = sampleEdge(doc, e.a, e.b)
    // Borde de barrio hecho avenida: si del otro lado no hay manzana, se corre hacia afuera lo que tiene de más ancho
    // (la vereda y los edificios quedan donde estaban); si hay manzanas de los dos lados, cada una se achica la mitad
    if (e.inBlock && (AVE_W[e.kind] || ROAD_W[e.kind]) && blockUse[e.key] === 1) {
      const sh = Math.max(0, hw - half)
      const c = blockCenter[e.key]
      const P0 = pts[0]
      const P1 = pts[pts.length - 1]
      const l = Math.hypot(P1.x - P0.x, P1.z - P0.z) || 1
      let nx = -(P1.z - P0.z) / l
      let nz = (P1.x - P0.x) / l
      if ((c.x - P0.x) * nx + (c.z - P0.z) * nz > 0) (nx = -nx), (nz = -nz)
      pts = pts.map((p) => ({ ...p, x: p.x + nx * sh, z: p.z + nz * sh }))
    }
    if (looseA || looseB) {
      const n = pts.length - 1
      pts = pts.map((p, i) => ({ ...p, y: p.y - (looseA ? (doc.nodes[e.a].lv || 0) * (1 - i / n) : 0) - (looseB ? (doc.nodes[e.b].lv || 0) * (i / n) : 0) }))
    }
    const humpSlope = e.kind === 'autopista' || e.kind === 'autovia' ? 0.05 : e.kind === 'avenida' || e.kind === 'bulevar' ? 0.08 : e.rail ? 0.04 : 0.12
    if (!e.inBlock && !e.bridge) pts = followTerrain(pts, doc.terrain, lvA, lvB, humpE, liftNode.has(e.a), liftNode.has(e.b), rampFlat(e, e.a, lvA, lvB), rampFlat(e, e.b, lvB, lvA), humpSlope)
    // Elevada que cruza por arriba de una calle a nivel: ahí sube al menos 5,6 m (gálibo de 4,5 m bajo el tablero)
    // y la rampa se ajusta a ≤ 14 % para llegar
    const leveledE = !e.inBlock && !e.bridge && (lvA > 0 || lvB > 0 || (doc.streets?.[e.key]?.lv || 0) > 0)
    if (leveledE && doc.terrain) {
      const gs = pts.map((p) => Math.max(WATER_Y, heightAt(doc.terrain, p.x, p.z)))
      const railE = e.rail || e.lane === 'tren' || e.lane === 'tranvia'
      const need = pts.map((p, i) => {
        let v = underAt(p.x, p.z, e) ? gs[i] + 5.6 : -Infinity
        const ro = railE ? rampAt(p.x, p.z, e) : null
        if (ro != null) v = Math.max(v, gs[i] + ro + 5.6)
        return v
      })
      if (need.some((v) => v > -Infinity)) {
        const S = [0]
        for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + len(pts[i - 1], pts[i]))
        pts = pts.map((p, i) => {
          if ((i === 0 && !lvA) || (i === pts.length - 1 && !lvB)) return p
          let req = -Infinity
          // vías: pendiente suave (3 %, tope 6 % desde la punta a nivel); calles 14 % (tope 22 %)
          const kS = railE ? 0.03 : 0.14
          for (let j = 0; j < pts.length; j++) if (need[j] > -Infinity) req = Math.max(req, need[j] - kS * Math.abs(S[i] - S[j]))
          // Nunca más empinada que 22 % desde una punta a nivel (si no, saltaba de 0 a 4 m en el primer tramo)
          const tot = S[S.length - 1]
          const kC = railE ? 0.06 : 0.22
          if (!lvA) req = Math.min(req, pts[0].y + kC * S[i])
          if (!lvB) req = Math.min(req, pts[pts.length - 1].y + kC * (tot - S[i]))
          return req > p.y ? { ...p, y: req } : p
        })
        // Vías: sin pozos entre dos cruces (un tren no sube y baja): cada punto al menos el menor de los máximos a
        // cada lado (relleno de valles)
        if (railE && pts.length > 2) {
          const n = pts.length
          const L1 = new Array(n)
          const R1 = new Array(n)
          for (let i = 0; i < n; i++) L1[i] = Math.max(i ? L1[i - 1] : -Infinity, pts[i].y)
          for (let i = n - 1; i >= 0; i--) R1[i] = Math.max(i < n - 1 ? R1[i + 1] : -Infinity, pts[i].y)
          pts = pts.map((p, i) => {
            const f = Math.min(L1[i], R1[i])
            return f > p.y ? { ...p, y: f } : p
          })
        }
      }
    }
    if (e.bridge) {
      // Las puntas del puente bajan (o suben) hasta el suelo real que hay ahí, así se puede subir caminando o en auto
      const gA = heightAt(doc.terrain, pts[0].x, pts[0].z)
      const gB = heightAt(doc.terrain, pts[pts.length - 1].x, pts[pts.length - 1].z)
      const dA = !lvA && gA > WATER_Y + 0.2 ? Math.max(0, gA) - pts[0].y : 0
      const dB = !lvB && gB > WATER_Y + 0.2 ? Math.max(0, gB) - pts[pts.length - 1].y : 0
      if (Math.abs(dA) > 0.05 || Math.abs(dB) > 0.05) {
        const tot = pathLen(pts) || 1
        let run = 0
        pts = pts.map((q, i) => {
          if (i) run += len(pts[i - 1], q)
          const t = run / tot
          return { ...q, y: q.y + dA * (1 - t) + dB * t }
        })
      }
      let dryLift = false
      let stairPts = false
      // Pasarela peatonal sobre tierra que solo cruza calles comunes/avenidas: va A NIVEL, con senda peatonal pintada
      // en cada calle que cruza (sobre autopistas, autovías y vías de tren sigue siendo puente)
      if (pedGround.has(e.key)) {
        const dense = densify(pts, 2)
        const gs = dense.map((q) => heightAt(doc.terrain, q.x, q.z))
        groundPed = { dense: dense.map((q, i) => ({ ...q, y: gs[i] })), hits: dense.map((q) => underAt(q.x, q.z, e, 0.5, true)) }
      }
      // Puente sobre tierra firme (pasarela peatonal o paso alto sobre calles/vías): sin agua abajo quedaba aplastado en
      // el pasto. Sube a 5,6 m sobre el suelo (gálibo de 4,5 m) con rampas de ≤ 14 % desde cada punta
      {
        const dense = densify(pts, 4)
        const gs = dense.map((q) => heightAt(doc.terrain, q.x, q.z))
        const dry = gs.filter((g) => g > WATER_Y + 0.2).length / gs.length
        const over = dense.some((q) => underAt(q.x, q.z, e))
        if (!groundPed && dry > 0.8 && (over || e.kind === 'peatonal' || dry === 1)) {
          const S = [0]
          for (let i = 1; i < dense.length; i++) S.push(S[i - 1] + len(dense[i - 1], dense[i]))
          const tot = S[S.length - 1]
          const y0 = dense[0].y
          const y1 = dense[dense.length - 1].y
          const holdA = lvA || bridgeAt[e.a] > 1
          const holdB = lvB || bridgeAt[e.b] > 1
          dryLift = true
          // Tramito corto que baja de un puente: rampa hasta 20 % para llegar arriba sin escalón
          // Pasarela peatonal: escaleras en las puntas (≈ 35°) → llega derecho a la altura de paso; con rampa de 14 % un
          // puente corto no llegaba nunca arriba y el tablero quedaba como un arco bajo sobre la calle o la vía
          const stairs = e.kind === 'peatonal' && !e.foot
          const slope = stairs ? 0.7 : holdA !== holdB ? Math.min(0.2, Math.max(0.14, 5.7 / (tot || 1))) : 0.14
          if (stairs) stairPts = true
          pts = dense.map((q, i) => {
            const want = Math.max(WATER_Y, gs[i]) + 5.6
            const ramp = Math.min(holdA ? Infinity : y0 + slope * S[i], holdB ? Infinity : y1 + slope * (tot - S[i]))
            const y = Math.min(want, ramp)
            return y > q.y ? { ...q, y } : q
          })
        }
      }
      // Lo que arma el puente no lo borra una plaza o un local que lo toque (si no, el puente quedaba cortado en el aire)
      const before = LISTS.map((k) => L[k].length)
      // Con peatones: el tablero es más ancho y lleva una vereda de cada lado (la calzada o las vías quedan en el medio)
      const pedI0 = L.boxes.length
      if (groundPed) {
        // Camino de baldosas a nivel (fuera de las calles) + senda de cebra sobre cada calle que cruza
        const D = groundPed.dense
        pts = D
        for (let i = 0; i < D.length - 1; i++) {
          const A = D[i]
          const B = D[i + 1]
          const l = len(A, B)
          if (l < 0.05) continue
          const ry = Math.atan2(B.x - A.x, B.z - A.z)
          const x = (A.x + B.x) / 2
          const z = (A.z + B.z) / 2
          const y = (A.y + B.y) / 2
          const h = groundPed.hits[i] || groundPed.hits[i + 1]
          if (h) {
            // Cebra: franjas a lo largo del paso, repartidas a lo ancho
            const cx = Math.cos(ry)
            const cz = -Math.sin(ry)
            for (let o = -hw + 0.4; o <= hw - 0.4; o += 1.1) L.boxes.push({ x: x + cx * o, y: y + 0.1, z: z + cz * o, w: 0.55, d: l + 0.05, h: 0.03, ry, color: '#f2f2ee', keep: true })
            continue
          }
          L.boxes.push({ x, y: y - 0.45, z, w: 2 * hw, d: l + 0.08, h: 0.58, ry, color: '#c9c3b8', keep: true })
          for (const sd of [-1, 1]) L.boxes.push({ x: x + Math.cos(ry) * hw * sd, y: y - 0.3, z: z - Math.sin(ry) * hw * sd, w: 0.25, d: l + 0.08, h: 0.6, ry, color: '#9a958c', keep: true })
        }
        ;(L.zebras ||= []).push(...groundPed.hits.map((h, i) => (h ? D[i] : null)).filter(Boolean))
        // Cartel de paso de peatones a cada lado de cada calle que cruza (como en las sendas de las esquinas)
        const done = new Set()
        groundPed.hits.forEach((h) => {
          if (!h || done.has(h)) return
          done.add(h)
          const run = D.filter((q, i) => groundPed.hits[i] === h)
          const cx = run.reduce((t, q) => t + q.x, 0) / run.length
          const cz = run.reduce((t, q) => t + q.z, 0) / run.length
          const ex = h.bx - h.ax
          const ez = h.bz - h.az
          const l = Math.hypot(ex, ez) || 1
          const t = ((cx - h.ax) * ex + (cz - h.az) * ez) / (l * l)
          const px = h.ax + ex * t
          const pz = h.az + ez * t
          pedSigns(L, px, run[0].y, pz, ex / l, ez / l, h.w)
        })
      } else
      // Puente de tren: sin lomo (rampa pareja; un tren no sube una joroba medieval del 17 %)
      pts = bridgeProfile(pts, L, hw + (e.foot ? 2.6 : 0), e.bridge === true ? 'arco' : e.bridge, dryLift || e.rail === 'tren' || e.lane === 'tren' ? 0 : 1)
      if (stairPts) {
        // Escalones (pedada 30 cm) donde el tablero sube empinado + zanca de hormigón debajo
        const P = densify(pts, 0.5)
        for (let i = 0; i < P.length - 1; i++) {
          const A = P[i]
          const B = P[i + 1]
          const l = len(A, B)
          if (l < 0.05 || Math.abs(B.y - A.y) / l < 0.3) continue
          const ry = Math.atan2(B.x - A.x, B.z - A.z)
          const top = Math.max(A.y, B.y)
          const g = Math.max(WATER_Y, heightAt(doc.terrain, (A.x + B.x) / 2, (A.z + B.z) / 2))
          L.boxes.push({ x: (A.x + B.x) / 2, y: top - 0.2, z: (A.z + B.z) / 2, w: hw * 2 - 0.2, d: l * 0.62, h: 0.2, ry, color: '#bdb7ab', keep: true })
          L.boxes.push({ x: (A.x + B.x) / 2, y: g - 0.3, z: (A.z + B.z) / 2, w: hw * 2 - 0.6, d: l + 0.02, h: Math.max(0.3, Math.min(A.y, B.y) - g - 0.05), ry, color: '#8f8a80', keep: true })
        }
      }
      if (e.foot)
        for (const sp of spans(pts, 0, pathLen(pts)).out)
          for (const sd of [-1, 1]) {
            strip(L, sp, sd * (hw + 1.3), 2.5, 0.02, 0.16, '#bdb8ad')
            strip(L, sp, sd * (hw + 0.1), 0.25, 0.02, 0.2, '#8f8b84')
          }
      const roofEra = doc.streets?.[e.key]?.roof
      if (roofEra && roofEra !== 'sin' && (e.kind === 'peatonal' || e.foot)) coveredWalk(L, pts, e.foot ? hw + 2.6 : hw, roofEra)
      if (groundPed) (L.pedRanges ||= []).push({ key: e.key, i0: pedI0, i1: L.boxes.length, pts, hw })
      // Punta del puente en una esquina con otras calles: barandas, muros, torres y faroles del puente no se meten
      // en el cruce (terminan en el borde de la calle más ancha que llega ahí)
      const trims = []
      for (const n of [e.a, e.b]) {
        const os = (atNode[n] || []).filter((o) => o.key !== e.key)
        if (os.length) trims.push({ x: doc.nodes[n].x, z: doc.nodes[n].z, r: Math.max(...os.map((o) => o.hw || half)) + 1.5 })
      }
      LISTS.forEach((k, i) => {
        if (trims.length) {
          const tail = L[k].slice(before[i]).filter((it) => it.x === undefined || !trims.some((t) => Math.hypot(it.x - t.x, it.z - t.z) < t.r))
          L[k].length = before[i]
          L[k].push(...tail)
        }
        for (let j = before[i]; j < L[k].length; j++) L[k][j].keep = true
      })
    }
    // Trinchera (bajo tierra) o viaducto (en el aire) según la altura de cada tramo
    // En una esquina elevada o bajo nivel, el muro de una calle no se mete en la otra que llega ahí
    const others = []
    // (30/12) También en esquinas a nivel si la cuadra tiene rampa propia (lv / hump): el muro de la rampa se metía en
    // la calle de al lado; y si la esquina es de una rotonda, nada dentro de la corona del anillo
    const ownLv = !!(doc.streets?.[e.key]?.lv || e.lv)
    const rings = []
    for (const n of [e.a, e.b]) {
      if (!doc.nodes[n].lv && !ownLv) continue
      for (const o of atNode[n] || []) if (o.key !== e.key) others.push({ n: doc.nodes[n], d: o.d, hw: o.hw, near: o.near })
      for (const ro of Object.values(doc.roundabouts || {}))
        if (ro.ring?.includes(n)) rings.push({ x: ro.x, z: ro.z, r: ro.R + Math.max(4.5, ...(atNode[n] || []).filter((o) => o.key !== e.key).map((o) => o.hw || 0)) + 0.4 })
    }
    // Esquina elevada solo de vías: las curvas del tranvía/tren cortan el codo, así que los muros de cada tramo
    // terminan en el borde de la plataforma redonda de la esquina (si no, cruzaban por encima de las vías)
    const rounds = []
    for (const n of [e.a, e.b]) {
      const R = railCornerR(n)
      if (R) rounds.push({ n: doc.nodes[n], R })
    }
    const inOther = others.length || rounds.length || rings.length
      ? (x, z) =>
          rounds.some((o) => Math.hypot(x - o.n.x, z - o.n.z) < o.R - 0.2) ||
          rings.some((o) => Math.hypot(x - o.x, z - o.z) < o.r) ||
          others.some((o) => {
            const dx = x - o.n.x
            const dz = z - o.n.z
            const along = dx * o.d.x + dz * o.d.z
            if (along < -0.3) return false
            // Recorrido real de la otra (curva o recta): adentro de su ancho = no va muro
            const Q = o.near
            if (Q && Q.length > 1) {
              for (let i = 1; i < Q.length; i++) {
                const A = Q[i - 1]
                const ex = Q[i].x - A.x
                const ez = Q[i].z - A.z
                const l2 = ex * ex + ez * ez || 1
                const u = Math.max(0, Math.min(1, ((x - A.x) * ex + (z - A.z) * ez) / l2))
                if (Math.hypot(A.x + ex * u - x, A.z + ez * u - z) < o.hw + 0.1) return true
              }
              return false
            }
            return along < 40 && Math.abs(dx * o.d.z - dz * o.d.x) < o.hw + 0.1
          })
      : null
    const sameRing = ringOf[e.a] !== undefined && ringOf[e.a] === ringOf[e.b]
    const flatRing = !e.rail && !e.bridge && sameRing && carRingNode.has(e.a) && carRingNode.has(e.b)
    // Vía que cruza una rotonda por el medio: apenas encima de la corona de asfalto
    if (throughKey.has(e.key)) for (const p of pts) p.y += 0.12
    const elevated = !e.bridge && levelWork(L, pts, hw, doc.terrain, inOther, !!(lvA || lvB || doc.streets?.[e.key]?.lv), (x, z, m) => underAt(x, z, e, m) || lowAt(x, z, e, m + hw + 1) || ((e.rail || e.lane === 'tren' || e.lane === 'tranvia') && rampAt(x, z, e, m) != null))
    L.roads.push({ key: e.key, pts, bridge: (!!e.bridge && !groundPed) || elevated, rail: e.rail, kind: e.kind, half: hw, pave: e.pave, lane: e.lane, oneway: e.oneway, foot: e.foot, ring: sameRing, hidden: flatRing || !!e.hidden || !!groundPed, a: e.a, b: e.b, off: e.off, station: e.station })
    if (!e.rail && !e.pave) for (const n of [e.a, e.b]) plainNodes.add(n)
    for (const n of [e.a, e.b]) nodeR[n] = Math.max(nodeR[n] || 0, hw)
    if (isTram(e)) {
      // Dónde terminan los rieles en cada punta (desde ahí salen las curvas a las otras vías) y a qué distancia del eje va cada carril
      const ave = AVE[e.kind]
      const cuts = e.rail ? [e.a, e.b].map((n) => (tramDeg[n] > 1 ? 6 : 0)) : e.kind === 'bulevar' ? [e.a, e.b].map((n) => Math.max(nodeR[n] || 0, hw) + 1) : ave ? [5, 5] : [half + 1, half + 1]
      // Tramo corto (ej. del anillo al centro de una rotonda chica): cortes más cortos para que no quede afuera de la red
      const tl0 = pathLen(pts)
      for (let k = 0; k < 2; k++) cuts[k] = Math.min(cuts[k], Math.max(0, tl0 * 0.3))
      const off = e.rail || e.kind === 'bulevar' ? 1.6 : ave ? 2 : half / 2
      L.tramNet.tracks.push({ key: e.key, a: e.a, b: e.b, pts, cuts, off, lane: !e.rail })
    }
    if (e.rail === 'tren')
      for (const [n, P, Q] of [[e.a, pts[0], pts[1]], [e.b, pts[pts.length - 1], pts[pts.length - 2]]]) {
        if (trainDeg[n] !== 1 || !Q) continue
        const l = len(P, Q) || 1
        const u = { x: (P.x - Q.x) / l, z: (P.z - Q.z) / l }
        const bo = e.off || 2.2
        for (const o of [-bo, bo]) bufferStop(L, { x: P.x - u.x * 1.2 - u.z * o, y: P.y, z: P.z - u.z * 1.2 + u.x * o }, u, 'tren')
      }
    // Vía de andén dentro de una estación central: se dibuja la MISMA vía por donde anda el tren (antes eran rieles de
    // adorno de la estación y no coincidían: trenes sobre el pasto y paragolpes corridos)
    if (e.rail && e.hidden && !e.station) continue
    if (e.rail) {
      const tr = L.tramNet.tracks[L.tramNet.tracks.length - 1]
      addRailTrack(L, pts, e.rail, ...(e.rail === 'tranvia' && tr?.key === e.key ? tr.cuts : [0, 0]), e.off || 0, !!e.station)
      // Puente de vías con veredas para peatones: faroles en el borde de afuera de cada vereda
      if (e.bridge && e.foot) addStreetLamps(L.lamps, pts, hw + 2.6 + 0.25, 6, 6)
      if (e.bridge) bridgeFlood(L, pts, hw + (e.foot ? 2.6 : 0), doc.terrain)
      continue
    }
    // Calle del usuario entera dentro del predio de un aeropuerto: se dibuja como playa de estacionamiento (pasillo con
    // cocheras a los dos lados y autos); se sigue pudiendo manejar (la calle queda oculta en L.roads)
    if (!e.rail && !e.kind && !e.bridge && !e.inBlock && !lvA && !lvB && airLots.some((F) => F.inside(doc.nodes[e.a]) && F.inside(doc.nodes[e.b]))) {
      const r = L.roads.findLast((q) => q.key === e.key)
      if (r) (r.hidden = true), (r.airLot = true)
      const aisle = Math.max(hw, 3.5)
      for (let i = 0; i < pts.length - 1; i++) {
        const A = pts[i]
        const Bq = pts[i + 1]
        const l = len(A, Bq)
        if (l < 0.5) continue
        const ry = Math.atan2(Bq.x - A.x, Bq.z - A.z)
        const tx = (Bq.x - A.x) / l
        const tz = (Bq.z - A.z) / l
        const mx = (A.x + Bq.x) / 2
        const mz = (A.z + Bq.z) / 2
        const yy = Math.max(A.y, Bq.y)
        L.boxes.push({ x: mx, y: yy - 0.2, z: mz, w: aisle * 2 + 11, d: l + 0.3, h: 0.32, ry, color: '#4a4c50', keep: true })
        for (let s = 1.3; s < l; s += 2.6)
          for (const sd of [-1, 1]) {
            const cx = A.x + tx * s + tz * sd * (aisle + 2.75)
            const cz = A.z + tz * s - tx * sd * (aisle + 2.75)
            L.boxes.push({ x: A.x + tx * (s - 1.3) + tz * sd * (aisle + 2.75), y: yy + 0.13, z: A.z + tz * (s - 1.3) - tx * sd * (aisle + 2.75), w: 5, d: 0.15, h: 0.02, ry, color: '#f2f2ee', keep: true })
            const h = Math.abs(Math.sin(cx * 12.9898 + cz * 78.233) * 43758.5453) % 1
            if (h < 0.72 && s > 3 && s < l - 3) L.cars.push({ x: cx, y: yy + 0.2, z: cz, ry: ry + Math.PI / 2 * sd, color: CAR_COLORS[Math.floor(h * 97) % CAR_COLORS.length], kind: h < 0.3 ? 'sedan' : h < 0.55 ? 'hatch' : 'suv', parked: true, air: true })
          }
        // Faroles a los dos lados (pasando las cocheras), alternados cada 24 m
        for (let s = 10, k = 0; s < l - 4; s += 24, k++) {
          const sd = k % 2 ? 1 : -1
          L.lamps.push({ x: A.x + tx * s + tz * sd * (aisle + 6), y: yy, z: A.z + tz * s - tx * sd * (aisle + 6) })
        }
      }
      // Cartel "P" en la punta de la playa
      if (pts.length > 1) {
        const A = pts[0]
        const Bq = pts[1]
        const l = len(A, Bq) || 1
        const tx = (Bq.x - A.x) / l
        const tz = (Bq.z - A.z) / l
        const sx = A.x + tx * 4 + tz * (aisle + 6.5)
        const sz = A.z + tz * 4 - tx * (aisle + 6.5)
        const ry = Math.atan2(-tx, -tz)
        L.boxes.push({ x: sx + tx * 0.12, y: A.y, z: sz + tz * 0.12, w: 0.14, d: 0.14, h: 3.4, ry, color: '#7d8186' })
        L.signs.push({ x: sx - tx * 0.02, y: A.y + 3.9, z: sz - tz * 0.02, ry, w: 1.3, h: 1.3, text: 'P', bg: '#1565c0', fg: '#ffffff' })
      }
      continue
    }
    if (e.kind !== 'peatonal') roadNodes.add(e.a).add(e.b)
    const tl = pathLen(pts)
    if (ROAD_W[e.kind]) {
      // En un cruce con otras calles, separador, barandas y líneas terminan antes (no cruzan la intersección)
      // Acceso a la autopista (28/12 "las calles tienen la barrera y no se puede entrar o salir"): si la autopista sigue
      // derecho por la esquina y lo demás son calles comunes, el separador del medio sigue entero y la baranda/borde se
      // corta solo del lado por donde llega cada calle (entrar y salir por la derecha, sin cruzar la mano de enfrente)
      const trimAt = (n) => {
        const os = (atNode[n] || []).filter((o) => o.key !== e.key)
        if (!os.length) return 2
        const all = Math.max(...os.map((o) => o.hw || half)) + 2
        const me = (atNode[n] || []).find((o) => o.key === e.key)
        const hwyO = os.filter((o) => ROAD_W[EDGE_KIND.get(o.key)])
        // La autopista solo sigue (tramo partido en una esquina sin otras calles, 30/12 captura 14:20 "tramos sin carriles
        // ni barrera del medio"): de corrido, sin cortar nada (antes se cortaban 15 m a cada lado)
        if (me && os.length === 1 && hwyO.length === 1 && EDGE_KIND.get(os[0].key) === e.kind && me.d.x * os[0].d.x + me.d.z * os[0].d.z < -0.5) return 0
        if (!me || hwyO.length !== 1 || me.d.x * hwyO[0].d.x + me.d.z * hwyO[0].d.z > -0.85 || os.length < 2) return all
        // rumbo de los puntos (de a hacia b) en esta punta y su derecha (rx = tz, rz = −tx, como spans)
        const t = n === e.a ? me.d : { x: -me.d.x, z: -me.d.z }
        const side = { '-1': 2, 1: 2 }
        const acc = {}
        for (const o of os) {
          if (o === hwyO[0]) continue
          const sd = o.d.x * t.z - o.d.z * t.x > 0 ? 1 : -1
          // Calle en diagonal (30/12 captura 15:12): su boca corta el borde de la autopista lejos de la esquina
          // (hw·cot θ si va para el lado de este tramo) y ocupa hw_calle / sin θ → la baranda se abre hasta ahí
          const c = o.d.x * me.d.x + o.d.z * me.d.z
          const sn = Math.max(0.25, Math.abs(o.d.x * me.d.z - o.d.z * me.d.x))
          const hc = o.hw || half
          side[sd] = Math.max(side[sd], Math.min(70, (c > 0 ? (hw * c) / sn : 0) + hc / sn + 2))
          acc[sd] = true
          // Boca del acceso (2/1/2027, captura x24 "el carril adicional no se termina de unir con la calle que sale"):
          // asfalto que une el borde de la autopista en la esquina, el principio del carril auxiliar (hw + AUX_W, donde
          // se abre el borde) y la boca de la calle (sus dos bordes hasta que se separa del carril) → sin cuña de pasto
          if (tl >= 90) {
            const P0 = n === e.a ? pts[0] : pts[pts.length - 1]
            const R = { x: t.z, z: -t.x }
            // (a lo largo desde la esquina hacia adentro del tramo = me.d; el costado sd es respecto de t = de a hacia b)
            const H = (d, lat) => [P0.x + me.d.x * d + R.x * sd * lat, P0.z + me.d.z * d + R.z * sd * lat]
            const q = { x: o.d.z, z: -o.d.x }
            const s1 = Math.min(60, (hc + AUX_W) / sn + 2)
            const S = (s, l) => [P0.x + o.d.x * s + q.x * l, P0.z + o.d.z * s + q.z * l]
            // (solo el borde de la calle que da al carril: la esquina de afuera queda de pasto)
            const lE = q.x * me.d.x + q.z * me.d.z > 0 ? hc : -hc
            const hull = convexHull2([[P0.x, P0.z], H(0, hw - 0.3), H(side[sd], hw - 0.3), H(side[sd], hw + AUX_W), S(0, lE), S(s1, lE)])
            if (hull.length >= 3) (L.joinPolys ||= []).push({ pts: hull, y: P0.y })
          }
          // Señales del acceso (una vez por calle): giro obligatorio a la derecha en la boca y "→ AUTOPISTA" antes
          const sk = n + '>' + o.key
          if (!(L.__accSigns ||= new Set()).has(sk)) {
            L.__accSigns.add(sk)
            const P0 = n === e.a ? pts[0] : pts[pts.length - 1]
            const rt = { x: o.d.z, z: -o.d.x } // derecha de quien llega por la calle
            const fy = Math.atan2(o.d.x, o.d.z)
            const put = (dist, h, sg) => {
              const x = P0.x + o.d.x * dist + rt.x * (hc + 1.4)
              const z = P0.z + o.d.z * dist + rt.z * (hc + 1.4)
              const y = Math.max(P0.y - 0.3, heightAt(doc.terrain, x, z))
              L.boxes.push({ x, y, z, w: 0.09, d: 0.09, h: h + 0.4, ry: fy, color: '#7a7f85' })
              L.signs.push({ x: x + o.d.x * 0.07, z: z + o.d.z * 0.07, y: y + h, ry: fy, ...sg })
            }
            const back = Math.min(70, hw / sn + 5)
            put(back, 2.1, { w: 0.75, h: 0.75, euro: 'derecha', text: '' })
            put(back + 25, 2.4, { w: 2.6, h: 0.75, text: (sd > 0 ? '' : '') + '→ AUTOPISTA', bg: '#1f6b3a', fg: '#ffffff' })
          }
        }
        return { med: 0, side, all, acc }
      }
      addHighway(L, pts, hw, e.kind, trimAt(e.a), trimAt(e.b))
      continue
    }
    e.endA = endR[e.key + '@' + e.a] ? rEnd(e, e.a, 0) : 0
    e.endB = endR[e.key + '@' + e.b] ? rEnd(e, e.b, 0) : 0
    const contAB = cont[e.key + '@' + e.a] || cont[e.key + '@' + e.b]
    e.clr = (off, r0, r1) => [clearAt(e.key, e.a, off, r0), clearAt(e.key, e.b, off, r1)]
    if (AVE[e.kind]) {
      addAvenue(L, pts, hw, e.kind, e.lane, nodeR, e)
    } else {
      if (e.lane) addLane(L, pts, half, e.lane)
      // Empedradas: sin líneas pintadas (como en el centro de Praga)
      if (!e.pave && !flatRing) {
        for (const sd of [-1, 1]) {
          const [s0, s1] = e.clr(sd * (half - 0.55), half + 1, half + 1)
          if (!e.bridge && tl > Math.max(0, s0) + Math.max(0, s1) + 2) for (const sp of spans(pts, s0, tl - s1).out) strip(L, sp, sd * (half - 0.55), 0.14, 0.045, 0.012, '#e6e3da')
        }
        if (!e.endA && !e.endB && !contAB) addDashes(L.dashes, pts, half + 5.5)
        else {
          const [d0, d1] = e.clr(0.6, half + 5.5, half + 5.5)
          dashedAt(L, pts, 0, d0, 5, d1)
        }
      }
    }
    // En una junta cerrada no van sendas peatonales cruzando (la calle se está juntando con otra)
    // En el anillo de una rotonda no van sendas ni semáforos
    // Puente de autos (no vía ni peatonal): también cuenta en el cruce (senda en su boca si ahí está a nivel, semáforos)
    const plen = pts.reduce((s0, P, i) => (i ? s0 + Math.hypot(P.x - pts[i - 1].x, P.z - pts[i - 1].z) : 0), 0)
    if (e.bridge && !e.rail && e.kind !== 'peatonal' && !lvA && !lvB)
      ends.push({ node: e.a, p: pts[0], q: pts[1], hw, merge: !!e.endA || roundNode.has(e.a), bridge: pts, len: plen }, { node: e.b, p: pts[pts.length - 1], q: pts[pts.length - 2], hw, merge: !!e.endB || roundNode.has(e.b), bridge: [...pts].reverse(), len: plen })
    if (!e.bridge && !lvA && !lvB) ends.push({ node: e.a, p: pts[0], q: pts[1], hw, merge: !!e.endA || roundNode.has(e.a), len: plen, path: pts }, { node: e.b, p: pts[pts.length - 1], q: pts[pts.length - 2], hw, merge: !!e.endB || roundNode.has(e.b), len: plen, path: [...pts].reverse() })
    if (!e.inBlock && !e.bridge) {
      const l0 = L.lamps.length
      // Avenidas, bulevares (no el empedrado), autopistas y autovías: columnas modernas con brazo y LED
      const modernLamps = ['avenida', 'bulevar', 'autopista', 'autovia'].includes(e.kind) && !e.pave
      addStreetLamps(L.lamps, pts, hw + 0.8, rEnd(e, e.a, (nodeR[e.a] || hw) + SIDEWALK_W), rEnd(e, e.b, (nodeR[e.b] || hw) + SIDEWALK_W), modernLamps)
      // Faroles de una calle que pasa por debajo de una elevada: ahí no (atravesaban el tablero); la luz la ponen las luces de abajo de la elevada
      if (elevGrid.size) {
        const keep = L.lamps.slice(l0).filter((m) => !underElevated(m.x, m.z, e.key))
        L.lamps.length = l0
        L.lamps.push(...keep)
      }
    }
    // Puentes: faroles sobre el borde, junto a la baranda (cada 24 m, siguiendo el arco)
    else if (e.bridge) {
      const sk = (n) => {
        const os = (atNode[n] || []).filter((o) => o.key !== e.key)
        return os.length ? Math.max(...os.map((o) => o.hw || half)) + 3 : 4
      }
      // Con veredas (foot): en el borde de afuera de la vereda, no en la calzada
      addStreetLamps(L.lamps, pts, hw + (e.foot ? 2.6 : 0) + 0.25, sk(e.a), sk(e.b), ['avenida', 'bulevar', 'autopista', 'autovia'].includes(e.kind) && !e.pave)
      bridgeFlood(L, pts, hw + (e.foot ? 2.6 : 0), doc.terrain)
    }
  }
  // Esquinas elevadas o bajo nivel: piso propio y muro alrededor donde no llega ninguna calle (si no, en las curvas
  // quedaba un hueco en el codo y los muros de cada tramo se cruzaban)
  for (const [k, n] of Object.entries(doc.nodes)) {
    if (!n.lv || !atNode[k] || atNode[k].length < 2) continue
    const y = nodeY(n)
    const g = Math.max(WATER_Y, heightAt(doc.terrain, n.x, n.z))
    const list = atNode[k]
    let Rr = Math.max(...list.map((o) => o.hw))
    const covered = (x, z, pad) =>
      list.some((o) => {
        const dx = x - n.x
        const dz = z - n.z
        const along = dx * o.d.x + dz * o.d.z
        return along > 0 && Math.abs(dx * o.d.z - dz * o.d.x) < o.hw + pad
      })
    const up = y > g + 2.2
    const down = y < g - 0.4
    if (!up && !down) continue
    if (up) {
      // Esquina solo de vías: piso de adoquín como las curvas del tranvía (no asfalto)
      const railOnly = list.every((o) => deriveEdgesCache.get(o.key)?.rail || deriveEdgesCache.get(o.key)?.lane === 'tranvia')
      const RC = railCornerR(k)
      if (RC) Rr = RC
      // Codo de viaducto de vías (2 tramos): tablero, pasto y barandas siguiendo la curva del tranvía
      // (antes: plataforma redonda con muro en anillo = se veía una torta con pedazos de muro sueltos)
      if (RC && list.length === 2) {
        const [o1, o2] = list
        const R = RC
        const A = { x: n.x + o1.d.x * R, z: n.z + o1.d.z * R }
        const B = { x: n.x + o2.d.x * R, z: n.z + o2.d.z * R }
        const hw = Math.max(o1.hw, o2.hw)
        // Altura real de cada tramo a R de la esquina (si uno ya baja en rampa, el codo baja con él: sin escalón)
        const roadY = (key) => {
          const r = L.roads.find((q) => q.key === key)
          if (!r) return y
          const pp = key.split('|')[0] === k ? r.pts : [...r.pts].reverse()
          let acc = 0
          for (let i = 1; i < pp.length; i++) {
            const l = len(pp[i - 1], pp[i])
            if (acc + l >= R) return pp[i - 1].y + (pp[i].y - pp[i - 1].y) * ((R - acc) / (l || 1))
            acc += l
          }
          return pp[pp.length - 1].y
        }
        const yA = roadY(o1.key)
        const yB = roadY(o2.key)
        const yM = (yA + yB) / 2
        const P = (t) => ({
          x: (1 - t) * (1 - t) * A.x + 2 * t * (1 - t) * n.x + t * t * B.x,
          z: (1 - t) * (1 - t) * A.z + 2 * t * (1 - t) * n.z + t * t * B.z,
          y: (1 - t) * (1 - t) * yA + 2 * t * (1 - t) * yM + t * t * yB,
        })
        const M = 12
        for (let i = 0; i < M; i++) {
          const a = P(i / M)
          const b = P((i + 1) / M)
          const dx = b.x - a.x
          const dz = b.z - a.z
          const l = Math.hypot(dx, dz) || 1
          const ry = Math.atan2(dx, dz)
          const cx = (a.x + b.x) / 2
          const cz = (a.z + b.z) / 2
          const yy = (a.y + b.y) / 2
          const dyl = (b.y - a.y) / l
          const rx = Math.abs(dyl) > 0.004 ? { rx: -Math.atan(dyl) } : {}
          const dd = l * Math.sqrt(1 + dyl * dyl)
          L.boxes.push({ x: cx, y: yy - 1.2, z: cz, w: hw * 2 + 0.6, d: dd + 0.6, h: 1.17, ry, ...rx, color: CONCRETE_W, keep: true })
          L.boxes.push({ x: cx, y: yy - 0.04, z: cz, w: hw * 2, d: dd + 0.6, h: 0.03, ry, ...rx, color: '#6f8f4a', keep: true })
          for (const sd of [-1, 1]) L.boxes.push({ x: cx + (dz / l) * sd * (hw + 0.1), y: yy - 0.05, z: cz - (dx / l) * sd * (hw + 0.1), w: 0.4, d: dd + 0.5, h: 1.1, ry, ...rx, color: CONCRETE_W, keep: true })
        }
        // Pilar debajo del codo
        const c = P(0.5)
        L.boxes.push({ x: c.x, y: g, z: c.z, w: Math.min(hw * 1.6, 7), d: Math.min(hw * 1.6, 7), h: c.y - 1.2 - g, ry: 0, color: '#b7b3aa', keep: true })
        continue
      }
      // Cuerpo de hormigón (el adoquín solo arriba, finito: de costado se veía una torta de adoquines)
      L.cyls.push({ x: n.x, y: y - 1.2, z: n.z, r: Rr + 0.1, h: RC ? 1.17 : 1.04, color: CONCRETE_W })
      // Esquina de vías: pasto como el resto de la vía (los rieles de las curvas van encima)
      if (RC) L.cyls.push({ x: n.x, y: y - 0.03, z: n.z, r: Rr, h: 0.02, color: '#6f8f4a' })
      else L.discs.push({ x: n.x, y: y - 0.1, z: n.z, r: Rr + 0.05, pave: railOnly, top: 0.08 })
      // Pilar debajo de la esquina
      L.boxes.push({ x: n.x, y: g, z: n.z, w: Math.min(Rr * 1.2, 9), d: Math.min(Rr * 1.2, 9), h: y - 1.2 - g, ry: 0, color: '#b7b3aa', keep: true })
    } else L.cuts.push({ x: n.x, z: n.z, w: Rr * 2 + 1.6, d: Rr * 2 + 1.6, ry: 0 })
    const ro = Rr + (up ? 0.15 : 0.5)
    const nearRoads = L.roads.filter((r) => !r.rail && r.pts.some((q) => Math.hypot(q.x - n.x, q.z - n.z) < ro + 40))
    const N = Math.max(16, Math.ceil((2 * Math.PI * ro) / 1.5))
    for (let i = 0; i < N; i++) {
      const a = ((i + 0.5) / N) * Math.PI * 2
      const x = n.x + Math.sin(a) * ro
      const z = n.z + Math.cos(a) * ro
      if (covered(x, z, 0.3)) continue
      // Tampoco sobre la calzada de cualquier calle que pase por ahí (rampa que sale de costado, uniones ocultas)
      if (nearRoads.some((r) => segDist(x, z, r.pts) < (r.half || 4) + 0.4)) continue
      const piece = { x, z, ry: a, d: 0.4, w: ((2 * Math.PI * ro) / N) * 1.08, keep: true }
      if (up) L.boxes.push({ ...piece, y: y - 1.2, h: 2.2, color: CONCRETE_W })
      else {
        L.boxes.push({ ...piece, y: y - 0.5, h: g - y + 1.4, d: 0.8, color: CONCRETE_W })
        L.boxes.push({ ...piece, y: g + 0.9, h: 0.15, d: 0.9, color: '#7d7a73' })
      }
    }
  }
  addTramDepots(L, doc)
  addTramJunctions(L)
  // En un codo de la misma calle el disco queda apenas por debajo de las líneas pintadas (si no, las tapaba)
  // Rotondas de autos: el anillo se dibuja como UNA corona de asfalto redonda (CityView RoundRings) apenas encima de
  // las calles: tapa las cuñas entre tramos curvos y lo que la calle que llega mete adentro. Líneas propias: borde de
  // adentro entero, borde de afuera cortado en cada entrada y discontinua al medio.
  for (const ro of Object.values(doc.roundabouts || {})) {
    if (!(ro.variant === 'calle' || ro.variant === 'avenida') || !ro.ring?.every((n) => doc.nodes[n])) continue
    if (ro.ring.some((n) => doc.nodes[n].lv)) continue
    const inRing = new Set(ro.ring)
    let rw = 0
    const entries = []
    for (let i = 0; i < ro.ring.length; i++) {
      const k = ro.ring[i]
      const nb = ro.ring[(i + 1) % ro.ring.length]
      rw = Math.max(rw, (doc.streets?.[edgeKey(k, nb)] || {}).hw || 0)
      for (const st of Object.values(doc.streets || {})) {
        if (st.a !== k && st.b !== k) continue
        if (inRing.has(st.a) && inRing.has(st.b)) continue
        const n = doc.nodes[k]
        entries.push({ a: Math.atan2(n.z - ro.z, n.x - ro.x), half: st.hw || AVE_W[st.kind] / 2 || ROAD_W[st.kind] / 2 || half })
      }
    }
    rw ||= ro.variant === 'avenida' ? 7.5 : 4.5
    const ys = ro.ring.map((k) => nodeY(doc.nodes[k]))
    // Nunca bajo el terreno real (28/12, captura 21:53: al achicar el agua la tierra quedó apenas más alta que las
    // esquinas guardadas y tapó el anillo): el anillo va al más alto del terreno en su corona
    let ty = -Infinity
    for (let i = 0; i < 48; i++) {
      const an = (i / 48) * Math.PI * 2
      for (const rr of [ro.R - rw, ro.R, ro.R + rw]) ty = Math.max(ty, heightAt(doc.terrain, ro.x + Math.cos(an) * rr, ro.z + Math.sin(an) * rr))
    }
    L.roundRings.push({ x: ro.x, z: ro.z, y: Math.max(ys.reduce((a, b) => a + b, 0) / ys.length, ty), rIn: ro.R - rw, rOut: ro.R + rw, entries, lanes: ro.lanes || (rw > 9 ? 6 : rw > 6 ? 4 : 2) })
  }
  // Esquina: disco del ancho de la calle más ancha. Si llegan calles de anchos muy distintos (autopista que termina
  // en una calle) o alguna sube/baja de nivel, en vez del disco va el contorno convexo de las bocas de las calles
  // (si no quedaba una "lengua" de asfalto del lado donde no llega nada, o colgando sobre la rampa).
  L.joinPolys ||= []
  for (const [k, n] of Object.entries(doc.nodes)) {
    if (!roadNodes.has(k) || n.lv > 0 || roundNode.has(k)) continue
    const y = nodeY(n) + (liftNode.has(k) ? 0.25 - 0.035 : 0)
    const R = nodeR[k] || half
    const list = (atNode[k] || []).filter((o) => o.hw > 0.5)
    const hws = list.map((o) => o.hw).sort((a, b) => b - a)
    const ramp = list.some((o) => {
      const st = doc.streets?.[o.key]
      const [a, b] = o.key.split('|')
      const other = doc.nodes[a === k ? b : a]
      return (st?.lv || 0) !== 0 || (other && (other.lv || 0) !== (n.lv || 0))
    })
    if (list.length >= 2 && (hws[0] > hws[1] * 1.45 || ramp)) {
      const P = []
      for (const o of list) {
        const st = doc.streets?.[o.key]
        const [a, b] = o.key.split('|')
        const other = doc.nodes[a === k ? b : a]
        const tilt = (st?.lv || 0) !== 0 || (other && (other.lv || 0) !== (n.lv || 0))
        let ext = Math.min(R, o.tot * 0.45)
        if (tilt) {
          // Rampa: la esquina llega hasta donde la calle ya bajó bajo el suelo (ahí empieza el hueco de la trinchera)
          // o hasta donde sube 0,15 m; si no, quedaba una franja de pasto tapando el principio de la rampa
          ext = 0.4
          const rr = L.roads.find((r) => r.key === o.key)
          if (rr) {
            const Q = rr.a === k || (rr.b !== k && Math.hypot(rr.pts[0].x - n.x, rr.pts[0].z - n.z) < 1) ? rr.pts : [...rr.pts].reverse()
            const y0 = Q[0].y ?? 0
            let acc = 0
            for (let i = 1; i < Q.length && acc < R * 2; i++) {
              acc += Math.hypot(Q[i].x - Q[i - 1].x, Q[i].z - Q[i - 1].z)
              const yy = Q[i].y ?? 0
              if (yy < heightAt(doc.terrain, Q[i].x, Q[i].z) - 0.08 || Math.abs(yy - y0) > 0.15) {
                ext = Math.max(0.4, acc)
                break
              }
            }
          }
        }
        const px = -o.d.z
        const pz = o.d.x
        for (const s2 of [-1, 1]) {
          P.push([n.x + px * o.hw * s2, n.z + pz * o.hw * s2])
          P.push([n.x + o.d.x * ext + px * o.hw * s2, n.z + o.d.z * ext + pz * o.hw * s2])
        }
      }
      const hull = convexHull2(P)
      if (hull.length >= 3) {
        L.joinPolys.push({ pts: hull, y, pave: !plainNodes.has(k) })
        continue
      }
    }
    L.discs.push({ x: n.x, y, z: n.z, r: R, pave: !plainNodes.has(k) })
  }
  addStreetSigns(L, doc, half)
  // Época de cada esquina según las manzanas que la tocan (para los semáforos)
  const nodeEra = {}
  for (const b of Object.values(doc.blocks)) if (!b.loose && TL[eraBase(b.era)]) for (const n of b.n) nodeEra[n] ||= eraBase(b.era)
  // Semáforos puestos a mano: su esquina lleva sendas en todas las calles (y si están en el medio de una cuadra, senda ahí)
  const userLights = Object.values(doc.places || {}).filter((q) => q.type === 'semaforo')
  {
    // Todo lo que pone addCrossings (sendas, semáforos, postes, carteles) queda marcado xg: las plazas cerradas lo sacan
    const n0 = { boxes: L.boxes.length, cyls: L.cyls.length, signals: L.signals.length, pedSigns: (L.pedSigns || []).length, dashes: L.dashes.length }
    addCrossings(L, ends, half, nodeEra, nodeR, userLights)
    for (const k of Object.keys(n0)) for (let i = n0[k]; i < (L[k] || []).length; i++) if (L[k][i]) L[k][i].xg = true
  }

  // Manzanas
  // Lotes (para que los caminos de acceso de las industrias no crucen otro lote)
  L.__lotQuads = Object.values(doc.blocks).map((b) => b.n.map((n) => doc.nodes[n]).filter(Boolean)).filter((q) => q.length === 4)
  for (const [id, block] of Object.entries(doc.blocks)) {
    const { ring, corners } = blockRing(doc, block)
    const top = block.n.reduce((s, n) => s + doc.nodes[n].y, 0) / 4 + SIDEWALK_H
    // Lado del barrio que es avenida (o autopista): la manzana se achica de ese lado
    let ext = null
    if (!block.loose) {
      const sides = block.n.map((a, i) => {
        const b = block.n[(i + 1) % 4]
        const k = doc.streets?.[edgeKey(a, b)]?.kind
        const w = AVE_W[k] || ROAD_W[k]
        // Si del otro lado no hay barrio, la avenida se corre hacia afuera (la manzana queda igual)
        return { A: doc.nodes[a], B: doc.nodes[b], x: w && blockUse[edgeKey(a, b)] > 1 ? Math.max(0, w / 2 - half) : 0 }
      })
      if (sides.some((s) => s.x > 0)) {
        ext = ring.map((p, i) => {
          const q = ring[(i + 1) % ring.length]
          const mx = (p.x + q.x) / 2
          const mz = (p.z + q.z) / 2
          let best = 0
          let bd = Infinity
          for (const s of sides) {
            const ex = s.B.x - s.A.x
            const ez = s.B.z - s.A.z
            const l2 = ex * ex + ez * ez || 1
            const t = Math.max(0, Math.min(1, ((mx - s.A.x) * ex + (mz - s.A.z) * ez) / l2))
            const dd = Math.hypot(s.A.x + ex * t - mx, s.A.z + ez * t - mz)
            if (dd < bd) (bd = dd), (best = s.x)
          }
          return best
        })
      }
    }
    // Lote suelto: sin calle alrededor, el terreno entero es el lote (con un borde chico)
    const slab = block.loose ? ring : inset(ring, half, ext)
    const innerRing = block.loose ? inset(ring, 0.6) : inset(ring, half + SIDEWALK_W, ext)
    const C = corners.map((i) => innerRing[i])
    L.slabs.push({
      id,
      top,
      ring: slab,
      patch: PATCH_COLORS[block.use] ? { ring: innerRing, color: PATCH_COLORS[block.use] } : null,
      sig: `${block.use}|${top.toFixed(2)}|${slab.map((p) => `${p.x.toFixed(1)},${p.z.toFixed(1)}`).join(';')}`,
    })
    if (!block.loose) addLamps(L.lamps, inset(ring, half + 0.8, ext), top)
    if (!block.loose && SIDEWALK_LIFE[block.use]) addSidewalkLife(L, inset(ring, half + 2.1, ext), corners, top, block, mulberry32(block.seed + 21))
    const rnd = mulberry32(block.seed)
    const F = makeFrame(C, top)
    const mark = LISTS.map((k) => L[k].length)
    GENERATORS[block.use]?.(rnd, F, L, block)
    if (block.floors && FLOOR_CHOICES[block.use]) applyFloors(L, mark, block)
    if (block.era && block.era !== 'original' && ERA_USES.includes(block.use)) applyEra(L, mark, block, mulberry32(block.seed + 7))
    if (ERA_USES.includes(block.use)) detailBlock(L, mark, F.P(0.5, 0.5), block, mulberry32(block.seed + 13))
    if (block.name) {
      let y = top
      LISTS.forEach((k, i) => {
        for (let j = mark[i]; j < L[k].length; j++) y = Math.max(y, L[k][j].y + L[k][j].h)
      })
      L.labels.push({ id, text: block.name, x: (C[0].x + C[2].x) / 2, y: y + 6, z: (C[0].z + C[2].z) / 2 })
    }
  }

  // Lugares sueltos: primero se saca lo que había en ese lugar, después se construyen
  const places = Object.entries(doc.places || {})
  const prints = places.map(([, p]) => footprint(p)).filter(Boolean)
  if (prints.length) {
    // Rieles y carriles (keep) siguen de largo: una parada en el medio de la calle no los corta
    // Puertas y portones (soft) se pasan por debajo: solo sacan árboles, faroles y carteles; calles, veredas y puentes siguen enteros
    const hard = prints.filter((f) => !f.soft)
    const SOFT_LISTS = new Set(['trees', 'lamps', 'streetSigns', 'signs'])
    for (const k of [...LISTS, 'trees', 'streetSigns']) {
      const P = SOFT_LISTS.has(k) ? prints : hard
      if (!P.length) continue
      // Grilla de 64 m con las huellas que tocan cada celda (antes: cada pieza × todas las huellas = 2 s por rearmado)
      const G = 64
      const grid = new Map()
      for (const f of P) {
        const r = Math.hypot(f.w, f.d) / 2
        for (let gx = Math.floor((f.x - r) / G); gx <= Math.floor((f.x + r) / G); gx++)
          for (let gz = Math.floor((f.z - r) / G); gz <= Math.floor((f.z + r) / G); gz++) {
            const c = gx * 100003 + gz
            const l = grid.get(c)
            if (l) l.push(f)
            else grid.set(c, [f])
          }
      }
      L[k] = L[k].filter((it) => {
        if (it.keep) return true
        const l = grid.get(Math.floor(it.x / G) * 100003 + Math.floor(it.z / G))
        return !l || !l.some((f) => inRect(f, it.x, it.z))
      })
    }
  }
  // Plazas Praga pegadas (≤ 6 m) = UNA plaza: un solo amoblamiento coherente para el grupo, calles que la cruzan
  // marcadas y peatonales, y nada encima de calles ni vías (pedido 28/12)
  const PLAZA = plazaGroups(places)
  L.plazaGroups = PLAZA.groups
  const blockedAt = PLAZA.groups.length ? makeBlockedAt(L) : null
  for (let [id, p0] of places) {
    // Objetos sueltos dentro de una plaza que caen sobre una calle o vía: no se dibujan (queda el hit para elegirlos)
    if (blockedAt && PLAZA_STUFF.has(p0.type) && PLAZA.at(p0.x, p0.z)) {
      const sz = PLACES[p0.type] ? sizeOf(p0) : { w: 2, d: 2 }
      // …o adentro de un local puesto en la plaza (huella sin la vereda)
      if (blockedAt(p0.x, p0.z, Math.min(4, Math.max(sz.w || 1, sz.d || 1) / 2), p0.y) || PLAZA.solidAt(p0.x, p0.z, -1.8)) {
        L.hits.push({ id, x: p0.x, y: p0.y || 0, z: p0.z, w: 2, d: 2, h: 3, ry: p0.ry || 0 })
        continue
      }
    }
    // Local puesto dentro de una plaza: se apoya sobre el empedrado (si no, su estacionamiento quedaba tapado)
    if (!PLAZA_STUFF.has(p0.type) && p0.type !== 'parque' && PLAZA.groups.length && PLAZA.solidAt(p0.x, p0.z, -1.8)) {
      const top = PLAZA.topAt(p0.x, p0.z)
      if (top != null && top > (p0.y || 0) + 0.05) p0 = { ...p0, y: top }
    }
    // Épocas nuevas: el local se arma con la arquitectura de su familia (los colores salen de la época real)
    const p = p0.era || MONUMENTS[p0.type] ? { ...p0, era: eraBase(p0.era), era0: p0.era, variant: MONUMENTS[p0.type] ? eraBase(p0.variant) : p0.variant } : p0
    const rnd = mulberry32(p.seed)
    const pmark = p.era && p.era !== 'original' ? [L.towers.length, L.shops.length, L.houses.length, L.roofs.length, L.boxes.length] : null
    if (p.type === 'parque') freePark(rnd, p, L, id)
    else if (p.type === 'bosque' || p.type === 'selva') forest(rnd, p, L, id, doc.terrain)
    else if (p.type === 'supermercado') supermarket(rnd, p, L, id)
    else if (p.type === 'shopping') shoppingMall(rnd, p, L, id)
    else if (p.type === 'subte' && p.variant === 'estacion') addPlaceMeta(L, id, p, placeFrame(p), 13, 3, 2.6)
    else if (STATIONS[p.type]) station(rnd, p, L, id)
    else if (p.type === 'comisaria') police(rnd, p, L, id)
    else if (p.type === 'salud') health(rnd, p, L, id)
    else if (p.type === 'hotel') hotel(rnd, p, L, id)
    else if (p.type === 'estadio' || p.type === 'club') sportsVenue(rnd, p, L, id, doc)
    else if (p.type === 'tallerTren') railDepot(rnd, p, L, id)
    // (el de subte va bajo tierra: lo dibuja después de buildSubte, a la altura de sus vías)
    else if (p.type === 'tallerSubte') (L.__subDepotPend ||= []).push([id, p])
    else if (p.type === 'servicio') fuelStation(rnd, p, L, id)
    else if (p.type === 'taxi') (L.__taxiPend ||= []).push([id, p])
    else if (p.type === 'estacionamiento') parkingLot(rnd, p, L, id, doc)
    else if (p.type === 'bomberos') fireStation(rnd, p, L, id)
    else if (p.type === 'carruaje') carriage(rnd, p, L, id)
    else if (p.type === 'puesto') {
      stall(rnd, p, L, id)
      // Luz del puesto bajo el alero (de noche)
      const q = placeFrame(p).W(0, 0.9)
      L.lamps.push({ x: q.x, y: p.y + 2.15 - 5.85, z: q.z, bare: true })
    }
    else if (p.type === 'barco') boat(rnd, { ...p, y: Math.max(p.y, WATER_Y) }, L, id)
    else if (p.type === 'arbol') {
      // Árbol suelto: tamaño y tono un poco distintos cada vez
      const kind = p.variant || 'redondo'
      L.trees.push({ x: p.x, y: p.y, z: p.z, s: range(rnd, 0.9, 1.15), color: pick(rnd, ['#4f7f38', '#5a8a3c', '#467535', '#63913f']), kind })
      L.hits.push({ id, x: p.x, y: p.y, z: p.z, w: 2.5, d: 2.5, h: 8, ry: 0 })
    } else if (p.type === 'sendero') {
      const J = joinsFor(doc, id)
      if ((p.lv || 0) < 0) lowPath(p, L, id, doc.terrain, J)
      else footPath(p, L, id, doc.terrain, J)
      if (p.roof && p.roof !== 'sin' && !((p.lv || 0) < 0)) {
        // Techo sobre el sendero (época del sendero o la elegida)
        const raw = J.idx >= 0 ? J.all[J.idx].pts : p.pts || []
        const dense = []
        for (let i = 0; i < raw.length; i++) {
          if (i) {
            const A = raw[i - 1]
            const B = raw[i]
            const n = Math.max(1, Math.ceil(Math.hypot(B.x - A.x, B.z - A.z) / 4))
            for (let k = 1; k < n; k++) dense.push({ x: A.x + ((B.x - A.x) * k) / n, z: A.z + ((B.z - A.z) * k) / n })
          }
          dense.push({ x: raw[i].x, z: raw[i].z })
        }
        const P3 = dense.map((c) => ({ x: c.x, z: c.z, y: Math.max(WATER_Y + 0.1, heightAt(doc.terrain, c.x, c.z)) + 0.08 }))
        if (P3.length > 1) coveredWalk(L, P3, (PATH_W[p.variant || 'austro'] || 3) / 2, p.roof === true ? p.variant || 'austro' : p.roof)
      }
    }
    else if (p.type === 'costanera') waterfront(p, L, doc.terrain)
    else if (p.type === 'muralla') cityWall(p, L, id, doc.terrain, gateRects(places))
    else if (p.type === 'baranda') {
      GATE_RECTS = gateRects(places)
      ROADWORKS.baranda(rnd, p, L, id)
      GATE_RECTS = []
    }
    else if (p.type === 'semaforo') {
      // Piezas marcadas con su id: si queda dentro de una plaza cerrada se saca entero (poste, brazo y cabezas)
      const n0 = { boxes: L.boxes.length, cyls: L.cyls.length, signals: L.signals.length, signs: L.signs.length }
      ROADWORKS.semaforo(rnd, p, L, id)
      for (const k of Object.keys(n0)) for (let i = n0[k]; i < L[k].length; i++) if (L[k][i]) L[k][i].xg = 'sem:' + id
      ;(L.__sems ||= []).push({ id: 'sem:' + id, x: p.x, z: p.z })
    } else if (ROADWORKS[p.type]) ROADWORKS[p.type](rnd, p, L, id)
    else if (MONUMENTS[p.type]) {
      MONUMENTS[p.type](rnd, p, L, id)
      if (LIT_MONUMENTS.has(p.type)) monumentLight(p, L)
    }
    else if (p.type === 'castillo') {
      const mark = { towers: L.towers.length, houses: L.houses.length, shops: L.shops.length, boxes: L.boxes.length }
      castle(rnd, p, L, id)
      // Palacio (praga / palacio): iluminación de monumento en todas sus fachadas
      if (p.variant === 'praga' || p.variant === 'palacio') floodlight(L, ['towers', 'houses', 'shops', 'boxes'].flatMap((k) => L[k].slice(mark[k])))
    }
    else if (p.type === 'aeropuerto') airport(rnd, p, L, id)
    else if (p.type === 'banco') bank(rnd, p, L, id)
    else if (p.type === 'teatro') theatre(rnd, p, L, id)
    else if (p.type === 'mastil') flagPole(rnd, p, L, id)
    else if (p.type === 'barrio') districtZone(p, L, id, doc)
    else if (p.type === 'puerto') port(rnd, p, L, id, doc)
    else if (p.type === 'cine') cinema(rnd, p, L, id)
    else if (p.type === 'cajero') atm(rnd, p, L, id)
    else if (p.type === 'disco') disco(rnd, p, L, id)
    else if (p.type === 'bar' && p.variant === 'chiringuito') chiringuito(rnd, p, L, id)
    else if (p.type === 'mala') malaShop(rnd, p, L, id)
    else if (p.type === 'concesionaria') dealership(rnd, p, L, id)
    else shopPlace(rnd, p, L, id)
    if (pmark) applyPlaceEra(L, pmark, p, mulberry32(p.seed + 5))
  }
  removeInsideBuildings(L)
  if (PLAZA.groups.length) for (const G of PLAZA.groups) plazaStreets(G, L, blockedAt)
  clearPolesFromRoads(L, doc)
  clipLinesOnHighways(L)
  streetUtilities(L)
  piersOffRoads(L, doc.terrain)
  tramBedRuns(L, doc.terrain)
  clearStationPlatforms(L, doc)
  trimUnderElevPlats(L)
  looseSidewalks(L, doc)
  addForecourts(L, doc)
  joinFootBridges(L, doc)
  joinAirports(L, doc)
  joinParkings(L, doc)
  // (2/1/2027: las paradas de taxis ya no son automáticas; las pone el usuario con Transporte › Taxis)
  for (const [id, p] of L.__taxiPend || []) taxiStand(L, id, p)
  connectDriveAreas(L, doc)
  joinEndsToAreas(L, doc)
  // Faroles junto a avenidas, bulevares (no empedrados), autopistas y autovías → columnas modernas con brazo hacia la
  // calle (los de borde de manzana salen de addLamps sin saber de qué calle son)
  {
    const C = 32
    const G = new Map()
    for (const r of L.roads) {
      if (r.hidden || r.pave || !['avenida', 'bulevar', 'autopista', 'autovia'].includes(r.kind)) continue
      for (let i = 0; i < r.pts.length - 1; i++) {
        const A = r.pts[i]
        const Bq = r.pts[i + 1]
        const n = Math.ceil(len(A, Bq) / 16) + 1
        const seen = new Set()
        for (let k = 0; k <= n; k++) {
          const x = A.x + ((Bq.x - A.x) * k) / n
          const z = A.z + ((Bq.z - A.z) * k) / n
          const key = Math.floor(x / C) + ',' + Math.floor(z / C)
          if (seen.has(key)) continue
          seen.add(key)
          if (!G.has(key)) G.set(key, [])
          G.get(key).push({ A, B: Bq, half: r.half })
        }
      }
    }
    if (G.size)
      for (const l of L.lamps) {
        if (l.bare || l.modern) continue
        let best = null
        const gx = Math.floor(l.x / C)
        const gz = Math.floor(l.z / C)
        for (let i = -1; i <= 1; i++)
          for (let j = -1; j <= 1; j++)
            for (const sg of G.get(gx + i + ',' + (gz + j)) || []) {
              const dx = sg.B.x - sg.A.x
              const dz = sg.B.z - sg.A.z
              const t = Math.max(0, Math.min(1, ((l.x - sg.A.x) * dx + (l.z - sg.A.z) * dz) / (dx * dx + dz * dz || 1)))
              const qx = sg.A.x + dx * t
              const qz = sg.A.z + dz * t
              const dd = Math.hypot(l.x - qx, l.z - qz)
              if (dd < sg.half + 3.5 && dd > sg.half - 0.5 && (!best || dd < best.dd)) best = { dd, qx, qz }
            }
        if (best && !l.plaza) (l.modern = true), (l.ry = Math.atan2(best.qx - l.x, best.qz - l.z))
      }
  }
  // Faroles en trinchera (29/12 pedido del usuario): los faroles automáticos de las calles (comunes, modernos y
  // cabezas LED de autopista) que quedan abajo, en el bajo nivel, se SACAN; alumbran solo las luces de las paredes
  if (L.cuts?.length) {
    const cutAt = (x, z) => L.cuts.some((c) => {
      const dx = x - c.x
      const dz = z - c.z
      const co = Math.cos(c.ry)
      const si = Math.sin(c.ry)
      return Math.abs(dx * co - dz * si) < c.w / 2 + 2 && Math.abs(dx * si + dz * co) < c.d / 2 + 2
    })
    L.lamps = L.lamps.filter((l) => {
      if ((l.bare && !l.led) || l.plaza || l.y > heightAt(doc.terrain, l.x, l.z) - 0.8 || !cutAt(l.x, l.z)) return true
      const rn = roadNear(L, l.x, l.z, true, 15)
      return !rn || Math.abs(rn.yAt(l.x, l.z) - l.y) > 1.5
    })
    // Luces de túnel en las paredes de la trinchera (cada 14 m, los dos lados, a 4,5 m sobre la calzada): el bajo nivel
    // de autopista quedaba oscuro (los mástiles del medio no entran bajo los cruces)
    for (const r of L.roads) {
      // (también vías de tranvía en bajo nivel)
      if ((r.rail && r.rail !== 'tranvia') || r.hidden || r.bridge || r.kind === 'peatonal' || r.pts.length < 2) continue
      let acc = 7
      for (let i = 1; i < r.pts.length; i++) {
        const A = r.pts[i - 1]
        const B = r.pts[i]
        const l = Math.hypot(B.x - A.x, B.z - A.z)
        if (l < 0.01) continue
        let d = acc
        while (d < l) {
          const t = d / l
          const x = A.x + (B.x - A.x) * t
          const z = A.z + (B.z - A.z) * t
          const y = A.y + (B.y - A.y) * t
          if (y < heightAt(doc.terrain, x, z) - 2.5 && cutAt(x, z)) {
            const nx = -(B.z - A.z) / l
            const nz = (B.x - A.x) / l
            const ry = Math.atan2(B.x - A.x, B.z - A.z)
            for (const sd of [-1, 1]) {
              const o = (r.half || 5) + 0.15
              L.boxes.push({ x: x + nx * o * sd, y: y + 4.3, z: z + nz * o * sd, w: 0.35, d: 1.4, h: 0.18, ry, color: '#3a3f44', keep: true })
              L.lamps.push({ x: x + nx * (o - 0.3) * sd, y: y + 4.25 - 5.85, z: z + nz * (o - 0.3) * sd, bare: true })
            }
          }
          d += 14
        }
        acc = d - l
      }
    }
  }
  // Estaciones de servicio: la calle de adelante se parte donde llegan la entrada y la salida (nodo nuevo) → el tránsito
  // puede doblar y entrar (antes de addCars: los índices de L.roads todavía no se usan)
  for (const gl of L.gasLinks || [])
    for (const [P, key, nk] of gl.at) {
      let best = null
      L.roads.forEach((r, ri) => {
        if (r.key !== key && !r.key.startsWith(key + '~')) return
        for (let i = 0; i < r.pts.length - 1; i++) {
          const A = r.pts[i]
          const Bq = r.pts[i + 1]
          const dx = Bq.x - A.x
          const dz = Bq.z - A.z
          const t = Math.max(0, Math.min(1, ((P.x - A.x) * dx + (P.z - A.z) * dz) / (dx * dx + dz * dz || 1)))
          const dd = Math.hypot(A.x + dx * t - P.x, A.z + dz * t - P.z)
          if (!best || dd < best.dd) best = { dd, ri, i, t, Q: { x: A.x + dx * t, y: (A.y ?? 0) + ((Bq.y ?? 0) - (A.y ?? 0)) * t, z: A.z + dz * t } }
        }
      })
      if (!best || best.dd > 2) continue
      const r = L.roads[best.ri]
      const head = [...r.pts.slice(0, best.i + 1), best.Q]
      const tail = [best.Q, ...r.pts.slice(best.i + 1)]
      if (head.length < 2 || tail.length < 2) continue
      L.roads.push({ ...r, key: key + '~' + nk, pts: tail, a: nk, b: r.b })
      r.pts = head
      r.b = nk
    }
  // Pasarela a nivel o sendero que cruza una trinchera (bajo nivel): el muro con baranda le cerraba el paso. Ahí el muro
  // baja hasta el piso (sin la parte que sobresale) y el piso del cruce lleva barandas a los dos lados (puentecito)
  {
    const walks = []
    for (const R of L.pedRanges || []) walks.push({ pts: R.pts, hw: R.hw })
    for (const o of doc.__joins || []) if (!o.road && !o.plaza && o.pts?.length > 1) walks.push({ pts: o.pts, hw: o.hw || 1.5 })
    // Calles a nivel (también las uniones ocultas: aeropuerto, playas, estaciones de servicio) que cruzan el muro
    const grade = L.roads.filter((r) => !r.rail && r.kind !== 'peatonal' && !r.bridge && r.pts.length > 1)
    // Índice por celdas de 48 m de calles y uniones (29/12 edición lenta: antes cada muro × todas las calles)
    const segGrid = (list, padOf) => {
      const g = new Map()
      for (const r of list) {
        const pad = padOf(r)
        for (let i = 0; i < r.pts.length - 1; i++) {
          const A = r.pts[i]
          const B2 = r.pts[i + 1]
          for (let a = Math.floor((Math.min(A.x, B2.x) - pad) / 48); a <= Math.floor((Math.max(A.x, B2.x) + pad) / 48); a++)
            for (let b = Math.floor((Math.min(A.z, B2.z) - pad) / 48); b <= Math.floor((Math.max(A.z, B2.z) + pad) / 48); b++) {
              const k = a * 100000 + b
              const c = g.get(k)
              if (!c) g.set(k, [r])
              else if (c[c.length - 1] !== r) c.push(r)
            }
        }
      }
      return (x, z) => g.get(Math.floor(x / 48) * 100000 + Math.floor(z / 48)) || []
    }
    const gradeAt = segGrid(grade, (r) => (r.half || 4) + 1)
    const walksAt = segGrid(walks, (w) => w.hw + 1)
    const onGradeRoad = (b) => gradeAt(b.x, b.z).some((r) => {
      if (segDist(b.x, b.z, r.pts) >= (r.half || 4)) return false
      const rn = r.pts.reduce((m, q) => (Math.hypot(q.x - b.x, q.z - b.z) < m.d ? { d: Math.hypot(q.x - b.x, q.z - b.z), y: q.y } : m), { d: 1e9, y: 0 })
      return Math.abs(rn.y - b.trench) < 0.8
    })
    if (L.boxes.some((b) => b.trench !== undefined)) {
      const CG = new Map()
      for (const c of L.cuts || []) {
        const r = Math.hypot(c.w, c.d) / 2
        for (let a = Math.floor((c.x - r) / 48); a <= Math.floor((c.x + r) / 48); a++)
          for (let b = Math.floor((c.z - r) / 48); b <= Math.floor((c.z + r) / 48); b++) {
            const k = a * 100000 + b
            if (!CG.has(k)) CG.set(k, [])
            CG.get(k).push(c)
          }
      }
      const cutAt = (x, z) => (CG.get(Math.floor(x / 48) * 100000 + Math.floor(z / 48)) || []).some((c) => {
        const dx = x - c.x
        const dz = z - c.z
        const co = Math.cos(c.ry)
        const si = Math.sin(c.ry)
        return Math.abs(dx * co - dz * si) < c.w / 2 && Math.abs(dx * si + dz * co) < c.d / 2
      })
      for (const b of L.boxes) {
        if (b.trench === undefined) continue
        if (!walksAt(b.x, b.z).some((w) => segDist(b.x, b.z, w.pts) < w.hw + 0.6) && !onGradeRoad(b)) continue
        // El muro llega solo hasta el piso; la tapa de arriba se saca
        if (b.h < 0.3) b.h = 0
        else b.h = Math.max(0.1, b.trench - 0.05 - b.y)
      }
      // Calle a nivel que cruza por encima del hueco: esos puntos son losa (deck), sin faldón hasta el fondo; se
      // densifica a 2 m para que la losa empiece justo en el borde del hueco
      for (const r of grade) {
        if (r.hidden) continue
        // ¿Toca el hueco en algún lado? (eje y bordes cada 4 m; antes solo el medio de cada tramo y las esquinas en
        // inglete de dos avenidas sobre la trinchera quedaban con faldón hasta el fondo)
        {
          const h0 = (r.half || 4) + 0.5
          const Q = densify(r.pts, 4)
          let touch = false
          for (let i = 0; i < Q.length - 1 && !touch; i++) {
            const l = Math.hypot(Q[i + 1].x - Q[i].x, Q[i + 1].z - Q[i].z) || 1
            const nx = -(Q[i + 1].z - Q[i].z) / l
            const nz = (Q[i + 1].x - Q[i].x) / l
            for (const q of [Q[i], Q[i + 1]]) if (cutAt(q.x, q.z) || cutAt(q.x + nx * h0, q.z + nz * h0) || cutAt(q.x - nx * h0, q.z - nz * h0)) touch = true
          }
          if (!touch) continue
        }
        const P = densify(r.pts, 2)
        let any = false
        const hh = (r.half || 4) + 0.5
        P.forEach((q, i) => {
          const A = P[Math.max(0, i - 1)]
          const Bq = P[Math.min(P.length - 1, i + 1)]
          const l = Math.hypot(Bq.x - A.x, Bq.z - A.z) || 1
          q.nx = -(Bq.z - A.z) / l
          q.nz = (Bq.x - A.x) / l
        })
        // Losa si el eje o cualquiera de los dos bordes queda sobre el hueco (cruces en diagonal)
        const over = (q) => cutAt(q.x, q.z) || cutAt(q.x + q.nx * hh, q.z + q.nz * hh) || cutAt(q.x - q.nx * hh, q.z - q.nz * hh)
        for (const q of P) {
          if (!over(q) || Math.abs((q.y ?? 0) - heightAt(doc.terrain, q.x, q.z)) > 1.2) continue
          q.deck = true
          any = true
        }
        const sunkRoad = r.pts.some((q) => (q.y ?? 0) < heightAt(doc.terrain, q.x, q.z) - 2.5)
        // Cielorraso de hormigón claro debajo de la losa + luces (29/12, captura: debajo de la autopista se veía un
        // techo negro = la cara de abajo del asfalto en sombra)
        for (let i = 0; i < P.length - 1; i++) {
          const A = P[i]
          const Bq = P[i + 1]
          if (!A.deck || !Bq.deck || sunkRoad) continue
          const l = Math.hypot(Bq.x - A.x, Bq.z - A.z)
          if (l < 0.05) continue
          const yy = ((A.y ?? 0) + (Bq.y ?? 0)) / 2
          L.boxes.push({ x: (A.x + Bq.x) / 2, y: yy - 1.24, z: (A.z + Bq.z) / 2, w: 2 * (r.half || 4) + 0.4, d: l + 0.05, h: 0.06, ry: Math.atan2(Bq.x - A.x, Bq.z - A.z), color: '#c9c5bc', keep: true })
          if (i % 5 === 0) for (const sd of [-0.5, 0.5]) L.lamps.push({ x: (A.x + Bq.x) / 2 + A.nx * sd * (r.half || 4), y: yy - 1.35 - 5.85, z: (A.z + Bq.z) / 2 + A.nz * sd * (r.half || 4), bare: true })
        }
        for (const q of P) delete q.nx, delete q.nz
        if (any) r.pts = P
      }
      // Esquinas sobre el hueco (28/12, captura 22:38): disco y contorno de la esquina eran prismas hasta el fondo =
      // pared en medio de la trinchera. Ahora losa de 1,2 m. Y todo borde de losa (calle, disco, contorno) que da al
      // hueco lleva baranda de hormigón (si no, la esquina terminaba en un corte a pique).
      {
        const ring8 = [[1, 0], [0.71, 0.71], [0, 1], [-0.71, 0.71], [-1, 0], [-0.71, -0.71], [0, -1], [0.71, -0.71], [0, 0]]
        const deckDiscs = []
        for (const dc of L.discs || []) {
          if (dc.top) continue
          // Solo esquinas a nivel (un disco de una esquina de bajo nivel no es losa: le ponía barandas en el fondo)
          if (dc.y < heightAt(doc.terrain, dc.x, dc.z) - 1.2) continue
          if (!ring8.some(([a, b]) => cutAt(dc.x + a * dc.r * 0.95, dc.z + b * dc.r * 0.95))) continue
          dc.top = 1.2
          deckDiscs.push(dc)
        }
        const deckPolys = []
        for (const jp of L.joinPolys || []) {
          const Q = jp.pts
          const cx = Q.reduce((a, q) => a + q[0], 0) / Q.length
          const cz = Q.reduce((a, q) => a + q[1], 0) / Q.length
          const probe = [[cx, cz], ...Q.map((q) => [q[0] * 0.95 + cx * 0.05, q[1] * 0.95 + cz * 0.05]), ...Q.map((q, i) => [(q[0] + Q[(i + 1) % Q.length][0]) / 2, (q[1] + Q[(i + 1) % Q.length][1]) / 2])]
          if (!probe.some(([x, z]) => cutAt(x, z))) continue
          if (jp.y < heightAt(doc.terrain, cx, cz) - 1.2) continue
          jp.deck = true
          jp.cx = cx
          jp.cz = cz
          deckPolys.push(jp)
        }
        const inPoly = (Q, x, z) => {
          let c = false
          for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) if ((Q[i][1] > z) !== (Q[j][1] > z) && x < ((Q[j][0] - Q[i][0]) * (z - Q[i][1])) / (Q[j][1] - Q[i][1] || 1e-9) + Q[i][0]) c = !c
          return c
        }
        const inRoad = makeInRoad(L)
        const inSurf = (x, z, y) =>
          inRoad(x, z, y, null, 0, true) ||
          (L.discs || []).some((dc) => Math.abs(dc.y - y) < 3 && Math.hypot(x - dc.x, z - dc.z) < dc.r) ||
          (L.joinPolys || []).some((jp) => Math.abs(jp.y - y) < 3 && inPoly(jp.pts, x, z))
        // Borde A→B con normal hacia afuera o: baranda en los tramitos que dan al hueco
        const rail = (A, B, y, ox, oz) => {
          const l = Math.hypot(B.x - A.x, B.z - A.z)
          const n = Math.max(1, Math.ceil(l / 2))
          for (let i = 0; i < n; i++) {
            const t0 = i / n
            const t1 = (i + 1) / n
            const mx = A.x + (B.x - A.x) * (t0 + t1) / 2
            const mz = A.z + (B.z - A.z) * (t0 + t1) / 2
            const tx = mx + ox * 0.8
            const tz = mz + oz * 0.8
            if (!cutAt(tx, tz) || inSurf(tx, tz, y)) continue
            const ry = Math.atan2(B.x - A.x, B.z - A.z)
            const sl = l / n + 0.04
            L.boxes.push({ x: mx - ox * 0.18, y: y, z: mz - oz * 0.18, w: 0.32, d: sl, h: 0.95, ry, color: '#a9a59c', keep: true })
            L.boxes.push({ x: mx - ox * 0.18, y: y + 0.95, z: mz - oz * 0.18, w: 0.42, d: sl, h: 0.08, ry, color: '#c4c0b6', keep: true })
          }
        }
        for (const r of grade) {
          const P = r.pts
          const h = r.half || 4
          for (let i = 0; i < P.length - 1; i++) {
            if (!P[i].deck || !P[i + 1].deck) continue
            const l = Math.hypot(P[i + 1].x - P[i].x, P[i + 1].z - P[i].z) || 1
            const nx = -(P[i + 1].z - P[i].z) / l
            const nz = (P[i + 1].x - P[i].x) / l
            const y = ((P[i].y ?? 0) + (P[i + 1].y ?? 0)) / 2 + 0.05
            for (const sg of [1, -1]) rail({ x: P[i].x + nx * h * sg, z: P[i].z + nz * h * sg }, { x: P[i + 1].x + nx * h * sg, z: P[i + 1].z + nz * h * sg }, y, nx * sg, nz * sg)
          }
        }
        for (const dc of deckDiscs) {
          const n = Math.max(12, Math.ceil((2 * Math.PI * dc.r) / 2))
          for (let i = 0; i < n; i++) {
            const a0 = (i / n) * 2 * Math.PI
            const a1 = ((i + 1) / n) * 2 * Math.PI
            const am = (a0 + a1) / 2
            rail({ x: dc.x + Math.cos(a0) * dc.r, z: dc.z + Math.sin(a0) * dc.r }, { x: dc.x + Math.cos(a1) * dc.r, z: dc.z + Math.sin(a1) * dc.r }, dc.y + 0.05, Math.cos(am), Math.sin(am))
          }
        }
        for (const jp of deckPolys) {
          const Q = jp.pts
          for (let i = 0; i < Q.length; i++) {
            const A = { x: Q[i][0], z: Q[i][1] }
            const B = { x: Q[(i + 1) % Q.length][0], z: Q[(i + 1) % Q.length][1] }
            const l = Math.hypot(B.x - A.x, B.z - A.z) || 1
            let ox = (B.z - A.z) / l
            let oz = -(B.x - A.x) / l
            if (ox * ((A.x + B.x) / 2 - jp.cx) + oz * ((A.z + B.z) / 2 - jp.cz) < 0) (ox = -ox), (oz = -oz)
            rail(A, B, jp.y + 0.05, ox, oz)
          }
        }
      }
      // Catenaria en el bajo nivel (29/12 captura 00:11 "cables del bajo nivel salidos"): postes de 6,6 m y cable a
      // 6,1 m sobre el riel asomaban por la losa de la calle de arriba. Dentro del hueco y con el riel hondo, todo queda
      // bajo el piso (como en un túnel): cable a suelo − 1,5, brazos debajo, postes recortados.
      {
        const TOP = 1.5
        const deepCat = new Set()
        for (const b of L.boxes) {
          if (!b.catW && !b.cat) continue
          if (!cutAt(b.x, b.z)) continue
          const g = heightAt(doc.terrain, b.x, b.z)
          if (b.catW) {
            const rail = b.y - 6.1
            if (rail > g - 3 || b.y + b.h <= g - TOP) continue
            b.y = Math.max(rail + 4.2, g - TOP - b.h)
          } else if (b.catPole) {
            // Postes al costado caían dentro del muro y su brazo lo atravesaba: en el hondo no van (el cable se toma
            // de las paredes, como en un túnel)
            if (b.y > g - 3) continue
            deepCat.add(b.cat)
          }
        }
        for (const b of L.boxes) if (b.cat && deepCat.has(b.cat)) b.h = 0
      }
      // Postes del techo de la pasarela que caían en el hueco: se sacan (el techo sigue arriba)
      for (const b of L.boxes) if (b.cover && b.w < 0.7 && b.d < 0.7 && b.h > 1.5 && cutAt(b.x, b.z)) b.h = 0
      L.boxes = L.boxes.filter((b) => b.h > 0)
      for (const w of walks) {
        const P = densify(w.pts.map((q) => ({ x: q.x, y: q.y ?? 0, z: q.z })), 1)
        for (let i = 0; i < P.length - 1; i++) {
          const A = P[i]
          const Bq = P[i + 1]
          const mx = (A.x + Bq.x) / 2
          const mz = (A.z + Bq.z) / 2
          if (!cutAt(mx, mz)) continue
          const l = len(A, Bq)
          const ry = Math.atan2(Bq.x - A.x, Bq.z - A.z)
          const g = heightAt(doc.terrain, mx, mz)
          L.boxes.push({ x: mx, y: g - 0.6, z: mz, w: w.hw * 2, d: l + 0.05, h: 0.75, ry, color: '#b9b4a9', keep: true })
          for (const sd of [-1, 1]) {
            const ox = Math.cos(ry) * (w.hw - 0.1) * sd
            const oz = -Math.sin(ry) * (w.hw - 0.1) * sd
            L.boxes.push({ x: mx + ox, y: g + 0.15, z: mz + oz, w: 0.08, d: l + 0.05, h: 1.0, ry, color: '#5f6368', keep: true })
            L.boxes.push({ x: mx + ox, y: g + 1.1, z: mz + oz, w: 0.14, d: l + 0.05, h: 0.08, ry, color: '#3f4347', keep: true })
          }
        }
      }
    }
  }
  // Pasarela a nivel que cruza la calle de acceso o la de ascenso del aeropuerto: ahí senda de cebra, sin baldosas,
  // cordones ni postes del techo sobre el asfalto (el techo sigue arriba)
  for (const F of L.airFronts || []) {
    const c = Math.cos(F.p.ry || 0)
    const sn = Math.sin(F.p.ry || 0)
    const loc = (q) => ({ lx: (q.x - F.p.x) * c - (q.z - F.p.z) * sn, lz: (q.x - F.p.x) * sn + (q.z - F.p.z) * c })
    const onAirRoad = (q) => {
      const l = loc(q)
      return (Math.abs(l.lx) < 7.2 && l.lz > F.roadZ - 8 && l.lz < F.D / 2 + 3) || (Math.abs(l.lx) < F.tw / 2 + 20 && Math.abs(l.lz - F.roadZ) < 8.2)
    }
    for (const R of L.pedRanges || []) {
      const drop = new Set()
      for (let i = R.i0; i < R.i1; i++) {
        const b = L.boxes[i]
        if (!b || !onAirRoad(b)) continue
        if (b.h <= 0.7 || (b.w < 0.7 && b.d < 0.7)) drop.add(i)
      }
      // Punta de la pasarela en el predio, del lado de la terminal: sigue derecho hasta la vereda del frente con senda
      for (const E of [R.pts[0], R.pts[R.pts.length - 1]]) {
        const l = loc(E)
        if (Math.abs(l.lx) > F.tw / 2 + 20 || l.lz < F.roadZ - 8 || l.lz > F.roadZ + 90) continue
        const T = placeFrame(F.p)
        const Sw = T.W(l.lx, F.fz + F.sw)
        const dx = Sw.x - E.x
        const dz = Sw.z - E.z
        const len = Math.hypot(dx, dz)
        if (len < 1) continue
        const ry = Math.atan2(dx, dz)
        const yy = F.y + 0.13
        const k = Math.ceil(len / 2)
        for (let i = 0; i < k; i++) {
          const t = (i + 0.5) / k
          const x = E.x + dx * t
          const z = E.z + dz * t
          const onR = Math.abs(loc({ x, z }).lz - F.roadZ) < 7.2
          if (onR) for (let o = -R.hw + 0.4; o <= R.hw - 0.4; o += 1.1) L.boxes.push({ x: x + Math.cos(ry) * o, y: F.y + 0.24, z: z - Math.sin(ry) * o, w: 0.55, d: len / k + 0.05, h: 0.03, ry, color: '#f2f2ee', keep: true })
          else L.boxes.push({ x, y: yy, z, w: R.hw * 2, d: len / k + 0.05, h: 0.12, ry, color: '#c9c3b8', keep: true })
        }
        L.walkLinks.push([{ x: E.x, y: F.y + 0.3, z: E.z }, { x: Sw.x, y: F.y + 0.3, z: Sw.z }])
        // Carteles de peatones en el cruce de la calle de ascenso (corre a lo largo de local x)
        {
          const lE = loc(E)
          const lS = loc(Sw)
          const tt = (F.roadZ - lE.lz) / ((lS.lz - lE.lz) || 1)
          if (tt > 0 && tt < 1) {
            const C = T.W(lE.lx + (lS.lx - lE.lx) * tt, F.roadZ)
            const A0 = T.W(0, 0)
            const A1 = T.W(1, 0)
            pedSigns(L, C.x, F.y + 0.13, C.z, A1.x - A0.x, A1.z - A0.z, 7.2)
          }
        }
        L.cars = L.cars.filter((c) => !c.air || segDist(c.x, c.z, [E, Sw]) > R.hw + 4)
      }
      if (!drop.size) continue
      for (const i of drop) L.boxes[i] = null
      L.airZebra = (L.airZebra || 0) + drop.size
      const onAcc = []
      const onAsc = []
      for (let i = 0; i < R.pts.length - 1; i++) {
        const A = R.pts[i]
        const B = R.pts[i + 1]
        const m = { x: (A.x + B.x) / 2, z: (A.z + B.z) / 2 }
        if (!onAirRoad(m)) continue
        ;(Math.abs(loc(m).lx) < 7.2 ? onAcc : onAsc).push(m)
        const l = Math.hypot(B.x - A.x, B.z - A.z)
        const ry = Math.atan2(B.x - A.x, B.z - A.z)
        for (let o = -R.hw + 0.4; o <= R.hw - 0.4; o += 1.1)
          L.boxes.push({ x: m.x + Math.cos(ry) * o, y: F.p.y + 0.24, z: m.z - Math.sin(ry) * o, w: 0.55, d: l + 0.05, h: 0.03, ry, color: '#f2f2ee', keep: true })
      }
      // Carteles de peatones a los dos lados de cada calle del aeropuerto que cruza la pasarela
      {
        const T = placeFrame(F.p)
        const A0 = T.W(0, 0)
        for (const [ms, ax, half] of [[onAcc, [0, 1], 7.2], [onAsc, [1, 0], 8.2]]) {
          if (!ms.length) continue
          const cx = ms.reduce((t, q) => t + q.x, 0) / ms.length
          const cz = ms.reduce((t, q) => t + q.z, 0) / ms.length
          const A1 = T.W(ax[0], ax[1])
          pedSigns(L, cx, F.p.y + 0.13, cz, A1.x - A0.x, A1.z - A0.z, half)
        }
      }
    }
  }
  L.boxes = L.boxes.filter(Boolean)
  // Autos estacionados del aeropuerto que quedan debajo de una calle o pasarela del usuario: se sacan
  if (L.airFronts?.length || L.parkLots?.length) {
    const rs = L.roads.filter((r) => !r.air && !r.airLot && !r.lot && !r.lotJoin && !r.airJoin && !r.rail && r.pts.length > 1)
    const rsSet = new Set(rs)
    L.cars = L.cars.filter((c) => !(c.air || c.lotCar) || !roadsAround(L, c.x, c.z, 20).some((r) => rsSet.has(r) && segDist(c.x, c.z, r.pts) < (r.half || 6) + (r.kind === 'peatonal' ? 4.5 : 2.5)))
    // Cerco del aeropuerto: hueco donde pasa una calle, vía o pasarela (con vereda)
    const G = 40
    const grid = new Map()
    for (const r of L.roads) {
      if (r.air || r.airJoin) continue
      const h = (r.half || 6) + (r.rail ? 1 : 3)
      for (let i = 0; i < r.pts.length - 1; i++) {
        const A = r.pts[i]
        const Bq = r.pts[i + 1]
        for (let gx = Math.floor((Math.min(A.x, Bq.x) - h) / G); gx <= Math.floor((Math.max(A.x, Bq.x) + h) / G); gx++)
          for (let gz = Math.floor((Math.min(A.z, Bq.z) - h) / G); gz <= Math.floor((Math.max(A.z, Bq.z) + h) / G); gz++) {
            const k = gx + ',' + gz
            if (!grid.has(k)) grid.set(k, [])
            grid.get(k).push({ seg: [A, Bq], h })
          }
      }
    }
    L.boxes = L.boxes.filter((b) => !b.fence || !(grid.get(Math.floor(b.x / G) + ',' + Math.floor(b.z / G)) || []).some((q) => segDist(b.x, b.z, q.seg) < q.h + 2))
  }
  railsOverPaved(L)
  addDirectionSigns(L, doc)
  addRouteSigns(L, doc)
  addFuelSigns(L, doc)
  // Faroles de calle/sendero debajo o al costado de un techo de pasarela/sendero: se sacan (la luz va colgada adentro)
  if (L.coverSegs?.length) {
    const G = 32
    const grid = new Map()
    for (const c of L.coverSegs)
      for (const P of [c.a, c.b, { x: (c.a.x + c.b.x) / 2, z: (c.a.z + c.b.z) / 2 }]) {
        const k = Math.floor(P.x / G) + ',' + Math.floor(P.z / G)
        if (!grid.has(k)) grid.set(k, new Set())
        grid.get(k).add(c)
      }
    const under = (x, z, y) => {
      const cx = Math.floor(x / G)
      const cz = Math.floor(z / G)
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++)
          for (const c of grid.get(cx + i + ',' + (cz + j)) || []) {
            const ex = c.b.x - c.a.x
            const ez = c.b.z - c.a.z
            const l2 = ex * ex + ez * ez || 1
            const t = ((x - c.a.x) * ex + (z - c.a.z) * ez) / l2
            if (t < -0.02 || t > 1.02) continue
            const py = c.a.y + (c.b.y - c.a.y) * t
            if (Math.hypot(x - c.a.x - ex * t, z - c.a.z - ez * t) < c.half + 2.4 && Math.abs(y - py) < 3) return true
          }
      return false
    }
    L.lamps = L.lamps.filter((l) => l.placed || l.bare || l.plaza || !under(l.x, l.z, l.y))
  }
  lampsUnderRoofs(L)
  L.trainNet = buildTrainNet(L)
  clearTreesOnRails(L, doc)
  buildSubte(doc, L, { roadNear, placeFrame })
  for (const [id, p] of L.__subDepotPend || []) {
    const sd = (L.subDepots || []).find((q) => q.id === id)
    railDepot(mulberry32(p.seed), p, L, id, { under: true, y: sd ? sd.y : (p.y || 0) - 14 })
  }
  L.railX = findRailCrossings(L, doc)
  L.densAt = makeDensity(L)
  for (const t of L.tramNet.tracks) {
    const m = t.pts[Math.floor(t.pts.length / 2)]
    t.dens = m ? L.densAt(m.x, m.z) : 0
  }
  addCars(L, doc, prints)
  // Plazas peatonales: sin autos adentro (estacionados ni andando)
  if (PLAZA.groups.length) L.cars = L.cars.filter((c) => !PLAZA.at(c.x, c.z, 1) || PLAZA.solidAt(c.x, c.z))  // los del estacionamiento de un local quedan
  // Agua de fuentes: los estanques y chorros (por su color, solo los de fuentes) se dibujan aparte con agua en
  // movimiento (CityView materials.fountainPool / fountainJet)
  {
    const POOL = new Set(['#5fa8d3', '#5d8fa8', '#4f8fa0', '#4f7f9a'])
    const JET = new Set(['#d4ebf4', '#cfe8f7', '#d6ecf8', '#e8f4f8'])
    L.fxPoolBoxes = L.boxes.filter((b) => POOL.has(b.color))
    L.boxes = L.boxes.filter((b) => !POOL.has(b.color))
    L.fxPoolCyls = L.cyls.filter((c) => POOL.has(c.color))
    L.fxJets = L.cyls.filter((c) => JET.has(c.color))
    // Cortinas que caen hechas con cajas (cascada): el celeste claro de vidriera '#cfe8f7' en cajas no es agua
    L.fxFallBoxes = L.boxes.filter((b) => JET.has(b.color) && b.color !== '#cfe8f7')
    L.boxes = L.boxes.filter((b) => !(JET.has(b.color) && b.color !== '#cfe8f7'))
    L.cyls = L.cyls.filter((c) => !POOL.has(c.color) && !JET.has(c.color))
  }
  // Vehículos comprados (concesionarias): estacionados donde los dejaste
  ;(doc.myCars || []).forEach((c, k) => {
    if (c.x != null) L.cars.push({ x: c.x, y: c.y ?? 0, z: c.z, ry: c.ry || 0, kind: c.kind || 'sedan', color: c.color, parked: true, mine: true, mineIdx: k })
  })
  // Al final de todo (2/1/2027, "casi todos los carteles siguen tapados por los palos"): cualquier cartel de cualquier
  // parte (también subte, estacionamientos, estaciones de servicio) con un poste o caja asomando delante se adelanta
  unhideSigns(L)
  clearFrontOnRoad(L)
  supportSigns(L, doc)
  supportLamps(L, doc)
  shapeBenches(L, doc)
  return L
}

// Mobiliario de vereda de edificios (front: true) que cae sobre la calzada de una calle: se saca entero (una pieza
// larga como la marquesina, si alguna punta o el medio pisa la calle)
function clearFrontOnRoad(L) {
  if (!L.boxes.some((b) => b.front)) return
  const inRoad = L.__inRoad || (L.__inRoad = makeInRoad(L))
  const hit = (b) => {
    const c = Math.cos(b.ry || 0)
    const sn = Math.sin(b.ry || 0)
    for (const [u, v] of [[0, 0], [-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5], [-0.5, 0], [0.5, 0], [0, 0.5], [0, -0.5]]) {
      const lx = u * b.w
      const lz = v * b.d
      if (inRoad(b.x + lx * c + lz * sn, b.z - lx * sn + lz * c, b.fy0, null, -0.2)) return true
    }
    return false
  }
  L.boxes = L.boxes.filter((b) => !b.front || !hit(b))
  L.lamps = L.lamps.filter((l) => !l.front || !inRoad(l.x, l.z, l.y + 5.85 - 5, null, -0.2))
}

// Ningún farol colgante en el aire (2/1/2027 "la estación sigue teniendo cosas flotando"; regla como los carteles):
// cada farol suelto (bare, no LED/moderno) que no toca nada arriba, abajo ni al costado se cuelga de un techo a ≤ 4 m
// con una varilla; si no hay techo, con un brazo a una pared a ≤ 1,2 m; si no, lleva poste hasta el piso
function supportLamps(L, doc) {
  const t0 = Date.now()
  const G = 16
  const grid = new Map()
  const want = new Set()
  const ok = (l) => l.bare && !l.modern && !l.led && !l.hung
  for (const l of L.lamps) if (ok(l)) for (let i = Math.floor((l.x - 2) / G); i <= Math.floor((l.x + 2) / G); i++) for (let j = Math.floor((l.z - 2) / G); j <= Math.floor((l.z + 2) / G); j++) want.add(i * 100003 + j)
  if (!want.size) return
  const cylBox = (L.cyls || []).map((c) => ({ x: c.x, y: c.y, z: c.z, w: c.r * 2, d: c.r * 2, h: c.h, ry: 0 }))
  for (const list of [L.boxes, L.subBoxes, L.towers, L.shops, L.houses, L.glass, L.paved, L.lightBoxes, cylBox])
    for (const b of list || []) {
      if (!b || !(b.w > 0) || !(b.d > 0) || !(b.h > 0)) continue
      const r = Math.hypot(b.w, b.d) / 2
      if (r > 300) continue
      for (let i = Math.floor((b.x - r) / G); i <= Math.floor((b.x + r) / G); i++)
        for (let j = Math.floor((b.z - r) / G); j <= Math.floor((b.z + r) / G); j++) {
          const k = i * 100003 + j
          if (!want.has(k)) continue
          let c = grid.get(k)
          if (!c) grid.set(k, (c = []))
          c.push(b)
        }
    }
  const near = (x, z) => grid.get(Math.floor(x / G) * 100003 + Math.floor(z / G)) || []
  const inside = (b, x, y, z, m = 0.06) => {
    if (y < b.y - m || y > b.y + b.h + m) return false
    const dx = x - b.x
    const dz = z - b.z
    const c = Math.cos(b.ry || 0)
    const sn = Math.sin(b.ry || 0)
    return Math.abs(dx * c - dz * sn) <= b.w / 2 + m && Math.abs(dx * sn + dz * c) <= b.d / 2 + m
  }
  // Postes de faroles comunes y columnas modernas (los dibuja CityView, no son cajas): sostienen con un brazo
  const PG = new Map()
  for (const q of L.lamps)
    if (!q.bare) {
      const k = Math.floor(q.x / G) * 100003 + Math.floor(q.z / G)
      if (!want.has(k)) continue
      if (!PG.has(k)) PG.set(k, [])
      PG.get(k).push({ x: q.x, z: q.z, y0: q.y, top: q.y + (q.modern ? 9 : 5.6) })
    }
  let rods = 0
  let arms = 0
  let poles = 0
  for (const l of L.lamps) {
    if (!ok(l)) continue
    const cy = l.y + 5.85
    const top = cy + 0.3
    const bot = cy - 0.3
    const cand = near(l.x, l.z)
    const pts = [[l.x, top + 0.12, l.z], [l.x, bot - 0.12, l.z]]
    for (const [dx, dz] of [[0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]]) pts.push([l.x + dx, cy, l.z + dz])
    if (pts.some(([x, y, z]) => cand.some((b) => inside(b, x, y, z)))) continue
    let ceil = Infinity
    for (const b of cand) if (b.y >= top - 0.05 && b.y <= top + 4 && inside(b, l.x, b.y + b.h / 2, l.z, 0)) ceil = Math.min(ceil, b.y)
    if (ceil < Infinity) {
      L.boxes.push({ x: l.x, y: top - 0.02, z: l.z, w: 0.04, d: 0.04, h: ceil - top + 0.06, ry: 0, color: '#2b2f33' })
      L.cyls.push({ x: l.x, y: ceil - 0.06, z: l.z, r: 0.12, h: 0.06, color: '#2b2f33' })
      rods++
      continue
    }
    let pole = null
    for (let i = Math.floor(l.x / G) - 1; i <= Math.floor(l.x / G) + 1; i++)
      for (let j = Math.floor(l.z / G) - 1; j <= Math.floor(l.z / G) + 1; j++)
        for (const q of PG.get(i * 100003 + j) || []) {
          const dd = Math.hypot(q.x - l.x, q.z - l.z)
          if (dd < 2.6 && q.top > cy - 0.6 && q.y0 < cy && (!pole || dd < pole.dd)) pole = { ...q, dd }
        }
    if (pole) {
      if (pole.dd > 0.35) {
        const ay = Math.min(pole.top, top + 0.05)
        L.boxes.push({ x: (l.x + pole.x) / 2, y: ay - 0.03, z: (l.z + pole.z) / 2, w: 0.06, d: pole.dd, h: 0.06, ry: Math.atan2(pole.x - l.x, pole.z - l.z), color: '#2b2f33' })
        if (ay > top) L.boxes.push({ x: l.x, y: top - 0.02, z: l.z, w: 0.04, d: 0.04, h: ay - top + 0.05, ry: 0, color: '#2b2f33' })
      }
      arms++
      continue
    }
    let wall = null
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
      for (let r = 0.5; r <= 1.2 && !wall; r += 0.1) if (cand.some((b) => b.h > 2 && inside(b, l.x + dx * r, cy + 0.35, l.z + dz * r, 0))) wall = { dx, dz, r }
    if (wall) {
      const { dx, dz, r } = wall
      L.boxes.push({ x: l.x + (dx * r) / 2, y: top, z: l.z + (dz * r) / 2, w: dx ? r : 0.05, d: dz ? r : 0.05, h: 0.05, ry: 0, color: '#2b2f33' })
      L.boxes.push({ x: l.x, y: top - 0.02, z: l.z, w: 0.04, d: 0.04, h: 0.08, ry: 0, color: '#2b2f33' })
      arms++
      continue
    }
    let fl = -Infinity
    for (const b of cand) if (b.y + b.h <= bot + 0.05 && b.y + b.h > bot - 12 && inside(b, l.x, b.y + b.h / 2, l.z, 0)) fl = Math.max(fl, b.y + b.h)
    const g = doc?.terrain ? heightAt(doc.terrain, l.x, l.z) : 0
    if (g <= bot && g > fl) fl = g
    if (fl === -Infinity || bot - fl > 12) continue
    L.boxes.push({ x: l.x, y: fl, z: l.z, w: 0.1, d: 0.1, h: bot - fl + 0.05, ry: 0, color: '#2f3a45' })
    poles++
    if (import.meta.env.DEV) (L.__lampPoles ||= []).push([Math.round(l.x), Math.round(cy - fl), Math.round(l.z)])
  }
  L.__lampFix = { rods, arms, poles, ms: Date.now() - t0 }
}

// Bancos de verdad (2/1/2027, captura x36 "los asientos en las estaciones están flotando"): toda caja marrón de banco
// (#7a5a3a, 0,4–0,55 m de alto, 0,4–0,65 × 1,4–4,5 m) pasa a banco con tablas y patas, apoyado en el piso real de
// abajo (la caja más alta que lo contiene con techo hasta 1,6 m abajo / 0,35 arriba, o el terreno). L.seats =
// lugares para sentarse {x, y (asiento), z, ax (rumbo del largo), len}
function shapeBenches(L, doc) {
  const G = new Map()
  const key = (x, z) => Math.floor(x / 16) * 100003 + Math.floor(z / 16)
  const floors = []
  for (const list of [L.boxes, L.paved || [], L.subBoxes || []])
    for (const b of list) {
      if (Math.min(b.w, b.d) < 1 || b.rx) continue
      floors.push(b)
      const r = Math.hypot(b.w, b.d) / 2
      for (let gx = Math.floor((b.x - r) / 16); gx <= Math.floor((b.x + r) / 16); gx++)
        for (let gz = Math.floor((b.z - r) / 16); gz <= Math.floor((b.z + r) / 16); gz++) {
          const k = gx * 100003 + gz
          if (!G.has(k)) G.set(k, [])
          G.get(k).push(b)
        }
    }
  const out = []
  const seats = []
  for (const b of L.boxes) {
    const lo = Math.min(b.w, b.d)
    const hi = Math.max(b.w, b.d)
    if (b.color !== '#7a5a3a' || b.h < 0.4 || b.h > 0.55 || lo < 0.4 || lo > 0.65 || hi < 1.4 || hi > 4.5 || b.rx) {
      out.push(b)
      continue
    }
    let fl = -Infinity
    for (const f of G.get(key(b.x, b.z)) || []) {
      if (f === b) continue
      const top = f.y + f.h
      if (top > b.y + 0.35 || top < b.y - 1.6) continue
      if (inRect({ ...f, ry: f.ry || 0 }, b.x, b.z)) fl = Math.max(fl, top)
    }
    if (fl === -Infinity) {
      const g = heightAt(doc.terrain, b.x, b.z)
      fl = Math.abs(g - b.y) < 1.6 ? g : b.y
    }
    const ry = b.ry || 0
    const c = Math.cos(ry)
    const sn = Math.sin(ry)
    const alongX = b.w >= b.d
    const dir = alongX ? { x: c, z: -sn } : { x: sn, z: c }
    const nrm = { x: dir.z, z: -dir.x }
    const at = (u, v) => ({ x: b.x + dir.x * u + nrm.x * v, z: b.z + dir.z * u + nrm.z * v })
    const bx = (u, v, len, wid, y, h, color) => out.push({ ...at(u, v), y, w: alongX ? len : wid, d: alongX ? wid : len, h, ry, color })
    const sy = fl + 0.42
    // 3 tablas del asiento con luz entre medio, patas de hierro en las puntas con travesaño
    for (const v of [-lo / 3, 0, lo / 3]) bx(0, v, hi, lo / 3 - 0.03, sy, 0.045, '#7a5a3a')
    for (const e of [-1, 1]) {
      const u = e * (hi / 2 - 0.18)
      for (const v of [-lo / 2 + 0.06, lo / 2 - 0.06]) bx(u, v, 0.06, 0.05, fl, 0.42, '#3a3d42')
      bx(u, 0, 0.05, lo - 0.08, sy - 0.05, 0.05, '#3a3d42')
    }
    seats.push({ x: b.x, y: sy + 0.045, z: b.z, ax: Math.atan2(dir.x, dir.z), len: hi, wid: lo })
  }
  L.boxes = out
  L.seats = [...(L.seats0 || []), ...seats]
}

// Ningún cartel en el aire (2/1/2027, captura x27 "otra vez carteles en el aire", regla para siempre): cada cartel
// (no señales europeas) que no toca nada —pared detrás, poste, marquesina abajo, viga o techo arriba— se cuelga del
// techo con 2 varillas si hay uno a ≤ 3,5 m arriba; si no, lleva poste(s) hasta el piso de abajo (caja o terreno).
function supportSigns(L, doc) {
  const t0 = Date.now()
  const G = 16
  const grid = new Map()
  const want = new Set()
  const ok = (sg) => !sg.euro && sg.w > 0 && sg.h > 0 && !sg.free
  for (const sg of L.signs) {
    if (!ok(sg)) continue
    const r = sg.w / 2 + 1
    for (let i = Math.floor((sg.x - r) / G); i <= Math.floor((sg.x + r) / G); i++) for (let j = Math.floor((sg.z - r) / G); j <= Math.floor((sg.z + r) / G); j++) want.add(i * 100003 + j)
  }
  if (!want.size) return
  const cylBox = (L.cyls || []).map((c) => ({ x: c.x, y: c.y, z: c.z, w: c.r * 2, d: c.r * 2, h: c.h, ry: 0 }))
  for (const list of [L.boxes, L.subBoxes, L.towers, L.shops, L.houses, L.glass, L.paved, L.lightBoxes, cylBox])
    for (const b of list || []) {
      if (!b || !(b.w > 0) || !(b.d > 0) || !(b.h > 0)) continue
      const r = Math.hypot(b.w, b.d) / 2
      if (r > 300) continue
      for (let i = Math.floor((b.x - r) / G); i <= Math.floor((b.x + r) / G); i++)
        for (let j = Math.floor((b.z - r) / G); j <= Math.floor((b.z + r) / G); j++) {
          const k = i * 100003 + j
          if (!want.has(k)) continue
          let c = grid.get(k)
          if (!c) grid.set(k, (c = []))
          c.push(b)
        }
    }
  const near = (x, z) => grid.get(Math.floor(x / G) * 100003 + Math.floor(z / G)) || []
  const inside = (b, x, y, z, m = 0.06) => {
    if (y < b.y - m || y > b.y + b.h + m) return false
    const dx = x - b.x
    const dz = z - b.z
    const c = Math.cos(b.ry || 0)
    const sn = Math.sin(b.ry || 0)
    return Math.abs(dx * c - dz * sn) <= b.w / 2 + m && Math.abs(dx * sn + dz * c) <= b.d / 2 + m
  }
  const inXZ = (b, x, z) => inside(b, x, b.y + b.h / 2, z, 0)
  const added = []
  let rods = 0
  let poles = 0
  for (const sg of L.signs) {
    if (!ok(sg)) continue
    const nx = Math.sin(sg.ry || 0)
    const nz = Math.cos(sg.ry || 0)
    const tx = nz
    const tz = -nx
    const hw = sg.w / 2
    const hh = sg.h / 2
    const P = (u, v, o) => [sg.x + tx * u + nx * o, sg.y + v, sg.z + tz * u + nz * o]
    const pts = []
    for (const u of [-hw, 0, hw]) for (const v of [-hh, 0, hh]) for (const o of [-0.16, 0.16]) pts.push(P(u, v, o))
    for (const u of [-hw * 0.6, 0, hw * 0.6]) for (const v of [hh + 0.16, -hh - 0.16]) pts.push(P(u, v, 0))
    for (const u of [-hw - 0.16, hw + 0.16]) pts.push(P(u, 0, 0))
    const cand = near(sg.x, sg.z)
    if (pts.some(([x, y, z]) => cand.some((b) => inside(b, x, y, z)) || added.some((b) => inside(b, x, y, z)))) continue
    // Pared detrás a ≤ 0,7 m (cartel de fachada despegado): se corre hasta apoyarse
    let back = 0
    for (let o = -0.25; o >= -0.75 && !back; o -= 0.1) {
      const [x, y, z] = P(0, 0, o)
      if (cand.some((b) => inside(b, x, y, z, 0))) back = o
    }
    if (back) {
      const d = -back - 0.12
      sg.x -= nx * d
      sg.z -= nz * d
      sg.sup = 'wall'
      continue
    }
    const top = sg.y + hh
    const bot = sg.y - hh
    // Techo arriba (≤ 3,5 m): varillas
    let ceil = Infinity
    for (const b of cand) if (b.y >= top - 0.05 && b.y <= top + 3.5 && inXZ(b, sg.x, sg.z)) ceil = Math.min(ceil, b.y)
    const xs = sg.w > 1.2 ? [-hw * 0.7, hw * 0.7] : [0]
    if (ceil < Infinity) {
      for (const u of xs) {
        const [x, , z] = P(u, 0, -0.02)
        const bx = { x, y: top - 0.02, z, w: 0.035, d: 0.035, h: ceil - top + 0.06, ry: sg.ry || 0, color: '#2b2f33' }
        L.boxes.push(bx)
        added.push(bx)
      }
      rods++
      sg.sup = 'rod'
      continue
    }
    // Piso abajo: la caja más alta debajo o el terreno
    const polesX = sg.w > 1.8 ? [-hw * 0.6, hw * 0.6] : [0]
    for (const u of polesX) {
      const [x, , z] = P(u, 0, -0.07)
      let fl = -Infinity
      for (const b of near(x, z)) if (b.y + b.h <= bot + 0.05 && b.y + b.h > bot - 15 && inXZ(b, x, z)) fl = Math.max(fl, b.y + b.h)
      const g = doc?.terrain ? heightAt(doc.terrain, x, z) : 0
      if (g <= bot && g > fl) fl = g
      if (fl === -Infinity || bot - fl > 15) continue
      const bx = { x, y: fl, z, w: 0.09, d: 0.09, h: bot - fl + Math.min(sg.h, 0.4), ry: sg.ry || 0, color: '#5f6368' }
      L.boxes.push(bx)
      added.push(bx)
    }
    poles++
    sg.sup = 'pole'
  }
  L.__signFix = { rods, poles, ms: Date.now() - t0 }
}

// Ningún árbol ni farol adentro de un edificio (los generadores a veces se pisan)
// Sin árboles sobre las vías ni dentro de los talleres (30/12: el bosque atravesaba el techo del taller de trenes):
// árboles sin keep a < 3,6 m del eje de una vía de tren (a nivel, ±3 m de altura) o dentro de un taller (+ 2 m)
function clearTreesOnRails(L, doc) {
  const C = 24
  const G = new Map()
  const put = (x, z, v) => {
    const k = Math.floor(x / C) * 100003 + Math.floor(z / C)
    if (!G.has(k)) G.set(k, [])
    G.get(k).push(v)
  }
  for (const t of L.trainNet?.tracks || []) {
    if (t.subte) continue
    const P = t.pts
    for (let i = 0; i < P.length - 1; i++) {
      const A = P[i], B = P[i + 1]
      const l = Math.hypot(B.x - A.x, B.z - A.z)
      for (let u = 0; u <= l; u += C / 2) put(A.x + ((B.x - A.x) * u) / (l || 1), A.z + ((B.z - A.z) * u) / (l || 1), { A, B, off: (t.off || 0) + 3.6 })
    }
  }
  const yards = Object.entries(doc.places || {}).filter(([, p]) => p.type === 'tallerTren')
  const nearRail = (x, z, y) => {
    for (const s of G.get(Math.floor(x / C) * 100003 + Math.floor(z / C)) || []) {
      const dx = s.B.x - s.A.x, dz = s.B.z - s.A.z
      const l2 = dx * dx + dz * dz || 1
      const u = Math.max(0, Math.min(1, ((x - s.A.x) * dx + (z - s.A.z) * dz) / l2))
      if (Math.hypot(s.A.x + dx * u - x, s.A.z + dz * u - z) < s.off && Math.abs(s.A.y + (s.B.y - s.A.y) * u - y) < 3) return true
    }
    return false
  }
  const inYard = (x, z) =>
    yards.some(([, p]) => {
      const { w, d } = sizeOf(p)
      const c = Math.cos(p.ry || 0), sn = Math.sin(p.ry || 0)
      const dx = x - p.x, dz = z - p.z
      return Math.abs(dx * c - dz * sn) < w / 2 + 2 && Math.abs(dx * sn + dz * c) < d / 2 + 8
    })
  L.trees = L.trees.filter((t) => t.keep || !(nearRail(t.x, t.z, t.y ?? 0) || inYard(t.x, t.z)))
}

function removeInsideBuildings(L) {
  const C = 16
  const grid = new Map()
  for (const b of [...L.towers, ...L.shops, ...L.houses]) {
    if (b.w < 2 || b.d < 2) continue
    const r = Math.hypot(b.w, b.d) / 2
    for (let i = Math.floor((b.x - r) / C); i <= Math.floor((b.x + r) / C); i++)
      for (let j = Math.floor((b.z - r) / C); j <= Math.floor((b.z + r) / C); j++) {
        const k = i + ',' + j
        if (!grid.has(k)) grid.set(k, [])
        grid.get(k).push(b)
      }
  }
  const inside = (o) => {
    for (const b of grid.get(Math.floor(o.x / C) + ',' + Math.floor(o.z / C)) || []) {
      if (o.y < b.y - 1 || o.y > b.y + b.h - 0.5) continue
      const c = Math.cos(b.ry || 0)
      const s = Math.sin(b.ry || 0)
      const dx = o.x - b.x
      const dz = o.z - b.z
      if (Math.abs(dx * c - dz * s) < b.w / 2 - 0.3 && Math.abs(dx * s + dz * c) < b.d / 2 - 0.3) return true
    }
    return false
  }
  L.trees = L.trees.filter((t) => !inside(t))
  L.lamps = L.lamps.filter((l) => l.placed || !inside(l))
}

const LISTS = ['towers', 'shops', 'houses', 'roofs', 'boxes', 'cyls', 'paved']

// ---------- Puentes y calles sueltas ----------
function densify(pts, step) {
  const out = [pts[0]]
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]
    const b = pts[i + 1]
    const n = Math.max(1, Math.ceil(len(a, b) / step))
    for (let k = 1; k <= n; k++) {
      const t = k / n
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t })
    }
  }
  return out
}

// Barra entre dos puntos (cables, tensores), armada con cajitas
function rod(L, a, b, t, color) {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const dy = b.y - a.y
  const hl = Math.hypot(dx, dz)
  if (hl < 0.05) {
    L.boxes.push({ x: a.x, y: Math.min(a.y, b.y), z: a.z, w: t, d: t, h: Math.abs(dy), ry: 0, color })
    return
  }
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dy) / (t * 2), hl / 3)))
  const ry = Math.atan2(dx, dz)
  for (let k = 0; k < n; k++) {
    const y0 = a.y + (dy * k) / n
    const y1 = a.y + (dy * (k + 1)) / n
    L.boxes.push({ x: a.x + (dx * (k + 0.5)) / n, y: Math.min(y0, y1) - t / 2, z: a.z + (dz * (k + 0.5)) / n, w: t, d: hl / n + t * 0.5, h: Math.abs(y1 - y0) + t, ry, color })
  }
}

const BRIDGE = {
  arco: { rise: (T) => Math.min(12, Math.max(3, T * 0.07)), pier: 22, pierW: 2.2, color: '#9a958c', rail: '#d9d4c7' },
  plano: { rise: (T) => Math.min(1.5, T * 0.02), pier: 14, pierW: 1.6, color: '#a9a9a9', rail: '#c8c8c8' },
  colgante: { rise: (T) => Math.min(3, T * 0.025), pier: 0, color: '#b03a2e', rail: '#b03a2e' },
  atirantado: { rise: (T) => Math.min(3, T * 0.025), pier: 0, color: '#e9e9e9', rail: '#d0d0d0' },
  piedra: { rise: (T) => Math.min(6, Math.max(2, T * 0.05)), pier: 18, pierW: 3.5, color: '#9c8f78', rail: '#a89a80' },
  medieval: { rise: (T) => Math.min(9, Math.max(3, T * 0.09)), pier: 14, pierW: 4, color: '#7d7568', rail: '#857d70' },
}

// Pilares de puente que caen sobre la calzada de otra calle (28/12, captura 22:54: columnas en la autopista): se
// corren a lo largo del puente (±1…14 m) hasta que su huella quede libre; si no hay lugar, se sacan (el tramo es
// un poco más largo). Corre al final, con todas las calles ya puestas.
function piersOffRoads(L, terrain) {
  const piers = L.boxes.filter((b) => b.pier)
  if (!piers.length) return
  const inRoad = makeInRoad(L)
  const hits = (b, x, z) => {
    const c = Math.cos(b.ry || 0)
    const s = Math.sin(b.ry || 0)
    for (const [u, v] of [[0, 0], [0.5, 0.5], [0.5, -0.5], [-0.5, 0.5], [-0.5, -0.5]]) {
      const lx = u * (b.w + 1.2)
      const lz = v * (b.d + 1.2)
      const px = x + lx * c + lz * s
      const pz = z - lx * s + lz * c
      const g = Math.max(0, heightAt(terrain, px, pz))
      if (inRoad(px, pz, g, null, 0.3)) return true
    }
    return false
  }
  const drop = new Set()
  for (const b of piers) {
    if (!hits(b, b.x, b.z)) continue
    const tx = Math.sin(b.ry || 0)
    const tz = Math.cos(b.ry || 0)
    let ok = false
    for (let k = 1; k <= 14 && !ok; k++)
      for (const sg of [1, -1]) {
        const x = b.x + tx * k * sg
        const z = b.z + tz * k * sg
        if (hits(b, x, z)) continue
        b.x = x
        b.z = z
        ok = true
        break
      }
    if (!ok) drop.add(b)
  }
  if (drop.size) L.boxes = L.boxes.filter((b) => !drop.has(b))
}

function bridgeProfile(pts, L, half, style, riseK = 1) {
  const S = BRIDGE[style] || BRIDGE.arco
  const p = densify(pts, 3)
  const acc = [0]
  for (let i = 1; i < p.length; i++) acc.push(acc[i - 1] + len(p[i - 1], p[i]))
  const total = acc[acc.length - 1] || 1
  // Sobre tierra (ya levantado como pasarela) sin lomo: si no, un arco subía a 17 m
  const rise = S.rise(total) * riseK
  const out = p.map((q, i) => ({ ...q, y: q.y + rise * Math.sin((Math.PI * acc[i]) / total) }))
  // Punto, dirección y normal a una distancia d del inicio
  const at = (d) => {
    const i = Math.max(1, acc.findIndex((a) => a >= d))
    const a = out[i - 1]
    const b = out[i]
    const l = len(a, b) || 1
    const t = Math.min(1, Math.max(0, (d - acc[i - 1]) / l))
    const tx = (b.x - a.x) / l
    const tz = (b.z - a.z) / l
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, tx, tz, nx: -tz, nz: tx, ry: Math.atan2(tx, tz) }
  }
  const side = (q, s, off, y) => ({ x: q.x + q.nx * off * s, y, z: q.z + q.nz * off * s })

  if (S.pier) {
    for (let d = S.pier * 0.7; d < total - 8; d += S.pier) {
      const q = at(d)
      const w = style === 'piedra' || style === 'medieval' ? half * 2 + 1.5 : S.pierW
      L.boxes.push({ x: q.x, y: -14, z: q.z, w, d: S.pierW, h: q.y - 1.2 + 14, ry: q.ry, color: S.color, pier: true })
    }
  }
  if (style === 'plano') {
    // Viga debajo de la calzada
    for (let i = 0; i < out.length - 1; i++) {
      const q = at((acc[i] + acc[i + 1]) / 2)
      L.boxes.push({ x: q.x, y: q.y - 2.4, z: q.z, w: half * 1.6, d: acc[i + 1] - acc[i] + 0.1, h: 1.3, ry: q.ry, color: '#8f8f8f' })
    }
  }
  if (style === 'piedra') {
    // Arcos: muro debajo de la calzada, más grueso junto a los pilares
    for (let d = 1; d < total; d += 1.5) {
      const u = ((d - S.pier * 0.7) / S.pier) % 1
      const k = u < 0 ? u + 1 : u
      const q = at(d)
      const th = 1 + 5 * Math.pow(2 * Math.abs(k - 0.5), 2)
      L.boxes.push({ x: q.x, y: q.y - 1.2 - th, z: q.z, w: half * 2 + 1, d: 1.6, h: th, ry: q.ry, color: S.color })
    }
    // Estatuas y torres de entrada
    for (let d = 8; d < total - 6; d += 12) {
      const q = at(d)
      for (const s of [-1, 1]) L.boxes.push({ ...side(q, s, half + 0.3, q.y + 1.1), w: 0.8, d: 0.8, h: 2.6, ry: q.ry, color: '#3b3631' })
    }
    for (const d of [1.5, total - 1.5]) {
      const q = at(d)
      for (const s of [-1, 1]) L.boxes.push({ ...side(q, s, half + 1, q.y), w: 2, d: 5, h: 19, ry: q.ry, color: '#4a4038' })
      L.boxes.push({ x: q.x, y: q.y + 7, z: q.z, w: half * 2 + 4, d: 5, h: 12, ry: q.ry, color: '#4a4038' })
      L.roofs.push({ x: q.x, y: q.y + 19, z: q.z, w: half * 2 + 4.5, d: 5.5, h: 6, ry: q.ry, color: '#2f2a26' })
    }
  }
  if (style === 'medieval') {
    // Lomo de burro sobre arcos ojivales cortos, tajamares en punta, almenas, torre fortificada en el medio
    const ST = S.color
    for (let d = 1; d < total; d += 1.4) {
      const u = ((d - S.pier * 0.7) / S.pier) % 1
      const k = u < 0 ? u + 1 : u
      const q = at(d)
      const th = 1.2 + 6.5 * Math.pow(2 * Math.abs(k - 0.5), 1.35)
      L.boxes.push({ x: q.x, y: q.y - 1.2 - th, z: q.z, w: half * 2 + 1, d: 1.5, h: th, ry: q.ry, color: ST })
    }
    for (let d = S.pier * 0.7; d < total - 8; d += S.pier) {
      const q = at(d)
      for (const s of [-1, 1]) {
        const c = side(q, s, half + 1.6, -14)
        L.boxes.push({ ...c, w: 2.9, d: 2.9, h: q.y - 0.4 + 14, ry: q.ry + Math.PI / 4, color: shade(ST, 0.93) })
        L.roofs.push({ ...side(q, s, half + 1.6, q.y - 0.4), w: 3, d: 3, h: 1.6, ry: q.ry + Math.PI / 4, color: shade(ST, 0.85) })
        // Descanso para peatones sobre el tajamar (con almenas)
        L.boxes.push({ ...side(q, s, half + 1.2, q.y - 0.3), w: 2.2, d: 3.4, h: 1.5, ry: q.ry, color: S.rail })
      }
    }
    // Almenas sobre los pretiles
    for (let d = 1.2; d < total - 1; d += 2.2) {
      const q = at(d)
      for (const s of [-1, 1]) L.boxes.push({ ...side(q, s, half + 0.15, q.y + 1.15), w: 0.6, d: 1, h: 0.75, ry: q.ry, color: S.rail })
    }
    // Torre fortificada en el medio (los autos pasan por el arco) y torrecita en la entrada
    const towers = total > 40 ? [total / 2, 2.5] : [total / 2]
    towers.forEach((d, i) => {
      const q = at(d)
      const big = i === 0
      const H = big ? 17 : 11
      for (const s of [-1, 1]) L.boxes.push({ ...side(q, s, half + 1.1, q.y - 1), w: 2.2, d: big ? 7 : 5, h: H + 1, ry: q.ry, color: shade(ST, 1.05) })
      L.boxes.push({ x: q.x, y: q.y + 5.6, z: q.z, w: half * 2 + 4.4, d: big ? 7 : 5, h: H - 5.6, ry: q.ry, color: shade(ST, 1.05) })
      L.boxes.push({ x: q.x, y: q.y + 5.2, z: q.z, w: half * 2, d: (big ? 7 : 5) + 0.1, h: 0.4, ry: q.ry, color: '#3a2f28' })
      L.roofs.push({ x: q.x, y: q.y + H, z: q.z, w: half * 2 + 5, d: (big ? 7 : 5) + 0.6, h: big ? 10 : 6, ry: q.ry, color: '#4a3b30' })
      if (big) for (const s of [-1, 1]) for (const e2 of [-1, 1]) L.roofs.push({ ...side({ ...q, x: q.x + q.tx * e2 * 3.2, z: q.z + q.tz * e2 * 3.2 }, s, half + 2, q.y + H), w: 1.6, d: 1.6, h: 4, ry: q.ry, color: '#4a3b30' })
    })
  }
  if (style === 'colgante') {
    const H = Math.min(45, total * 0.22) + 10
    const t1 = total * 0.22
    const t2 = total * 0.78
    const tops = {}
    for (const d of [t1, t2]) {
      const q = at(d)
      for (const s of [-1, 1]) {
        L.boxes.push({ ...side(q, s, half + 1, -14), w: 1.8, d: 2.4, h: q.y + H + 14, ry: q.ry, color: S.color })
        tops[`${d}${s}`] = side(q, s, half + 1, q.y + H)
      }
      for (const yy of [q.y + H * 0.45, q.y + H - 2]) L.boxes.push({ x: q.x, y: yy, z: q.z, w: half * 2 + 3.5, d: 1.6, h: 1.6, ry: q.ry, color: S.color })
    }
    // Cable principal: baja hasta la calzada en el medio y en las puntas
    const cableY = (d) => {
      const q = at(d)
      if (d <= t1) return q.y + 1 + (H - 1) * (d / t1) ** 2
      if (d >= t2) return q.y + 1 + (H - 1) * ((total - d) / (total - t2)) ** 2
      const u = (d - t1) / (t2 - t1)
      return q.y + 2 + (H - 2) * (2 * u - 1) ** 2
    }
    for (const s of [-1, 1]) {
      let prev = null
      for (let d = 0; d <= total + 0.01; d += 3) {
        const q = at(Math.min(d, total))
        const c = side(q, s, half + 1, cableY(Math.min(d, total)))
        if (prev) rod(L, prev, c, 0.45, S.color)
        if (d > 2 && d < total - 2 && Math.abs(d - t1) > 2 && Math.abs(d - t2) > 2) rod(L, side(q, s, half + 1, q.y), c, 0.15, '#7a2a22')
        prev = c
      }
    }
  }
  if (style === 'atirantado') {
    const H = Math.min(50, total * 0.3) + 8
    const mid = total / 2
    const q = at(mid)
    for (const s of [-1, 1]) L.boxes.push({ ...side(q, s, half + 1, -14), w: 1.6, d: 2.6, h: q.y + H + 14, ry: q.ry, color: S.color })
    L.boxes.push({ x: q.x, y: q.y + H - 2, z: q.z, w: half * 2 + 3.4, d: 2, h: 2, ry: q.ry, color: S.color })
    for (const s of [-1, 1]) {
      const top = side(q, s, half + 1, q.y + H - 1)
      for (let d = 6; d < mid - 3; d += 5) {
        for (const dd of [mid - d, mid + d]) {
          const r = at(dd)
          rod(L, top, side(r, s, half + 1, r.y), 0.18, '#dcdcdc')
        }
      }
    }
  }
  // Barandas
  const rh = style === 'piedra' || style === 'medieval' ? 1.2 : 1.1
  const rw = style === 'piedra' ? 0.6 : style === 'medieval' ? 0.8 : 0.3
  for (let i = 0; i < out.length - 1; i++) {
    const a = out[i]
    const b = out[i + 1]
    const dx = b.x - a.x
    const dz = b.z - a.z
    const l = Math.hypot(dx, dz) || 1
    // Inclinada con el lomo del puente (antes cajas planas = serrucho)
    const dy = b.y - a.y
    for (const s of [-1, 1]) {
      L.boxes.push({
        x: (a.x + b.x) / 2 + (-dz / l) * (half + 0.15) * s,
        y: (a.y + b.y) / 2 - 0.25,
        z: (a.z + b.z) / 2 + (dx / l) * (half + 0.15) * s,
        w: rw,
        d: Math.hypot(l, dy) + 0.08,
        h: rh + 0.29,
        ry: Math.atan2(dx, dz),
        ...(Math.abs(dy) > 0.01 ? { rx: -Math.atan2(dy, l) } : {}),
        color: S.rail,
      })
    }
  }
  return out
}

// Recorre una línea y devuelve tramos entre las distancias d0 y d1
function spans(pts, d0, d1) {
  const out = []
  let acc = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]
    const b = pts[i + 1]
    const l = len(a, b)
    // Antes del principio o pasado el final (hasta 20 m) sigue derecho: así una línea llega al inglete de un codo
    const s0 = Math.max(d0, i === 0 ? -20 : acc)
    const s1 = Math.min(d1, i === pts.length - 2 ? acc + l + 20 : acc + l)
    if (s1 > s0 && l > 0) {
      const t0 = (s0 - acc) / l
      const t1 = (s1 - acc) / l
      const P = (t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t })
      const tx = (b.x - a.x) / l
      const tz = (b.z - a.z) / l
      out.push({ a: P(t0), b: P(t1), l: s1 - s0, tx, tz, rx: tz, rz: -tx, ry: Math.atan2(tx, tz) })
    }
    acc += l
  }
  return { out, total: acc }
}
// Techo de pasarela o sendero por época: postes a los dos lados y cubierta (pts con y = piso)
const COVER = {
  medieval: { post: '#5b4030', pw: 0.32, H: 3.1, every: 4, roof: ['#6b4a35', '#5e412e', '#523726'], beam: '#4a3324' },
  austro: { post: '#2f3f36', pw: 0.2, H: 3.4, every: 6, roof: ['#6f9a86', '#7aa892'], beam: '#2f3f36', gold: true },
  paris: { post: '#2a2a2a', pw: 0.16, H: 3.6, every: 5, roof: ['#a8c3cc'], beam: '#2a2a2a', ribs: 2.5 },
  ochenta: { post: '#9c9a94', pw: 0.5, H: 3, every: 8, roof: ['#a5a39c'], thick: 0.45, beam: '#8f8d86' },
  noventa: { post: '#2f5d9a', pw: 0.22, H: 3.2, every: 6, roof: ['#3b6fb0', '#4a7fc0', '#5a8fcc'], beam: '#244a7c' },
  dosmil: { post: '#c0c4c8', pw: 0.14, H: 3.2, every: 4, roof: ['#9fc0cc'], beam: '#c0c4c8', walls: '#a9c8d2' },
  actual: { post: '#ecebe6', pw: 0.18, H: 3.4, every: 5, roof: ['#b0875a'], beam: '#ecebe6', slats: 1.2 },
}
function coveredWalk(L, pts, half, era) {
  const S = COVER[era] || COVER.actual
  const { out, total } = spans(pts, 0, pathLen(pts))
  if (!out.length) return
  // Postes de este techo (si después caen en el hueco de una trinchera se sacan)
  const i0 = L.boxes.length
  // 28/12 "da la sensación de ser muy petizo": 1,2 m más alto que antes (4,2–4,8 m)
  const H = S.H + 1.2
  for (const sp of out) (L.coverSegs ||= []).push({ a: sp.a, b: sp.b, half })
  // Cubierta: capas que se angostan (a dos aguas / bóveda) por tramo
  for (const sp of out) {
    S.roof.forEach((c, i) => {
      const w = (2 * half + 1) * (1 - i * 0.3)
      strip(L, sp, 0, w, H + i * 0.22, S.thick || 0.16, c)
    })
    for (const sd of [-1, 1]) strip(L, sp, sd * (half + 0.3), 0.18, H - 0.3, 0.3, S.beam)
    if (S.walls) for (const sd of [-1, 1]) strip(L, sp, sd * (half + 0.3), 0.06, 1.1, H - 1.2, S.walls)
  }
  // Postes, cerchas, nervios
  const at = (s) => {
    let acc = 0
    for (const sp of out) {
      if (s <= acc + sp.l) {
        const t = (s - acc) / (sp.l || 1)
        return { sp, x: sp.a.x + (sp.b.x - sp.a.x) * t, y: sp.a.y + (sp.b.y - sp.a.y) * t, z: sp.a.z + (sp.b.z - sp.a.z) * t }
      }
      acc += sp.l
    }
    return null
  }
  for (let s = 0.5; s <= total - 0.4; s += S.every) {
    const q = at(s)
    if (!q) continue
    for (const sd of [-1, 1]) {
      L.boxes.push({ x: q.x + q.sp.rx * sd * (half + 0.3), y: q.y, z: q.z + q.sp.rz * sd * (half + 0.3), w: S.pw, d: S.pw, h: H, ry: q.sp.ry, color: S.post, keep: true })
      if (S.gold) L.boxes.push({ x: q.x + q.sp.rx * sd * (half + 0.3), y: q.y + H - 0.5, z: q.z + q.sp.rz * sd * (half + 0.3), w: S.pw + 0.1, d: S.pw + 0.1, h: 0.12, ry: q.sp.ry, color: '#c9a440', keep: true })
    }
    L.boxes.push({ x: q.x, y: q.y + H - 0.25, z: q.z, w: 2 * half + 0.8, d: S.pw, h: 0.22, ry: q.sp.ry, color: S.beam, keep: true })
  }
  // Luminarias colgadas bajo el techo (caja + foco que se prende de noche), una cada ~6 m por el medio; en los
  // anchos (≥ 5 m) dos filas
  const rows = half >= 2.5 ? [-half * 0.45, half * 0.45] : [0]
  for (let s = 3; s <= total - 2; s += 6) {
    const q = at(s)
    if (!q) continue
    for (const o of rows) {
      const x = q.x + q.sp.rx * o
      const z = q.z + q.sp.rz * o
      L.boxes.push({ x, y: q.y + H - 0.62, z, w: 0.05, d: 0.05, h: 0.4, ry: q.sp.ry, color: '#2a2c2e', keep: true })
      L.boxes.push({ x, y: q.y + H - 0.74, z, w: 0.5, d: 1.1, h: 0.12, ry: q.sp.ry, color: '#3a3d40', keep: true })
      // (faltaba restar 5,85: el foco quedaba 5,85 m arriba del techo, flotando)
      L.lamps.push({ x, y: q.y + H - 0.95 - 5.85, z, bare: true, hung: true })
    }
  }
  const rib = S.ribs || S.slats
  if (rib)
    for (let s = 0.3; s <= total - 0.3; s += rib) {
      const q = at(s)
      if (q) L.boxes.push({ x: q.x, y: q.y + H + 0.16, z: q.z, w: 2 * half + 1, d: S.slats ? 0.5 : 0.08, h: 0.06, ry: q.sp.ry, color: S.slats ? '#9a7248' : S.beam, keep: true })
    }
  for (let i = i0; i < L.boxes.length; i++) L.boxes[i].cover = true
}
const pathLen = (pts) => pts.reduce((s, p, i) => (i ? s + len(pts[i - 1], p) : 0), 0)

// Calles y vías sueltas siguen el relieve (lomas y bajadas) en vez de ir en línea recta
// hump = cuadra elevada (o bajo nivel) con las dos puntas a nivel: sube por el medio como un puente, con rampa en cada punta
function followTerrain(pts, terrain, lvA = 0, lvB = 0, hump = 0, liftA = false, liftB = false, flatA = 0, flatB = 0, humpSlope = 0.18) {
  if (!terrain) return pts
  const out = []
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]
    const b = pts[i + 1]
    const n = Math.max(1, Math.ceil(len(a, b) / 6))
    for (let k = 0; k < n; k++) {
      const t = k / n
      out.push({ x: a.x + (b.x - a.x) * t, y: 0, z: a.z + (b.z - a.z) * t })
    }
  }
  out.push({ ...pts[pts.length - 1] })
  if (out.length < 4) return pts
  // Altura más alta a lo ancho (en una ladera el costado de arriba no tapa la calle)
  const raw = out.map((p, i) => {
    const q = out[Math.min(out.length - 1, i + 1)]
    const r = out[Math.max(0, i - 1)]
    const l = Math.hypot(q.x - r.x, q.z - r.z) || 1
    const nx = (q.z - r.z) / l
    const nz = -(q.x - r.x) / l
    let h = 0
    for (const o of [-6, -3, 0, 3, 6]) h = Math.max(h, heightAt(terrain, p.x + nx * o, p.z + nz * o))
    return h
  })
  const add = raw.map(() => 0)
  // Bajo nivel / elevada: el nivel se reparte a lo largo (eso arma la rampa)
  // La rampa arranca recién pasando el cruce (flatA/B = metros al ras en cada punta)
  if (lvA !== lvB) {
    const acc = [0]
    for (let i = 1; i < out.length; i++) acc.push(acc[i - 1] + len(out[i - 1], out[i]))
    const tot = acc[acc.length - 1] || 1
    const fa = Math.min(flatA, tot * 0.35)
    const fb = Math.min(flatB, tot * 0.35)
    for (let i = 1; i < raw.length - 1; i++) add[i] += lvA + (lvB - lvA) * Math.max(0, Math.min(1, (acc[i] - fa) / Math.max(1, tot - fa - fb)))
  } else for (let i = 1; i < raw.length - 1; i++) add[i] += lvA
  if (hump) {
    const acc = [0]
    for (let i = 1; i < out.length; i++) acc.push(acc[i - 1] + len(out[i - 1], out[i]))
    const tot = acc[acc.length - 1]
    // Largo de rampa según la pendiente que admite la calle (autopista 5 %, avenida 8 %, calle 12 %, vías 4 %),
    // sin pasar del 42 % del tramo; rampa pareja con las puntas suavizadas (antes smoothstep de 35 m = 27 % en el medio)
    const Rr = Math.max(8, Math.min(tot * 0.42, Math.abs(hump) / humpSlope))
    const E = 0.25
    const ss = (x) => {
      if (x <= 0) return 0
      if (x >= 1) return 1
      const v = 1 / (1 - E)
      if (x < E) return (v * x * x) / (2 * E)
      if (x > 1 - E) return 1 - (v * (1 - x) * (1 - x)) / (2 * E)
      return v * (x - E / 2)
    }
    for (let i = 1; i < raw.length - 1; i++) add[i] += hump * ss(acc[i] / Rr) * ss((tot - acc[i]) / Rr)
  }
  // Puntas: la altura de la esquina (terreno de ahí = esa altura menos su nivel)
  raw[0] = pts[0].y - lvA
  raw[raw.length - 1] = pts[pts.length - 1].y - lvB
  // Suavizado para que no salte; nunca queda debajo del pasto
  const sm = raw.map((_, i) => {
    let sum = 0
    let c = 0
    for (let j = Math.max(0, i - 3); j <= Math.min(raw.length - 1, i + 3); j++) sum += raw[j], c++
    return sum / c
  })
  sm[0] = raw[0]
  sm[sm.length - 1] = raw[raw.length - 1]
  if (lvA || lvB || hump) return out.map((p, i) => ({ ...p, y: i === 0 ? pts[0].y : i === out.length - 1 ? pts[pts.length - 1].y : sm[i] + add[i] }))
  raw[0] = pts[0].y
  raw[raw.length - 1] = pts[pts.length - 1].y
  sm[0] = raw[0]
  sm[sm.length - 1] = raw[raw.length - 1]
  // Las puntas quedan a la altura de la esquina, salvo en un codo de la misma calle (liftA/B): ahí siguen al ras
  return out.map((p, i) => ({ ...p, y: Math.max(sm[i], raw[i]) + ((i && i < out.length - 1) || (i === 0 ? liftA : liftB) ? 0.25 : 0) }))
}

// ¿(x, z) cae sobre la calzada de alguna calle (a nivel parecido)? Devuelve la clave o null. skip = clave propia
// Vía de tranvía suelta: el lecho de pasto (tramBed) solo donde NO pasa por encima de una calle (pedido 28/12: las
// vías trazadas sobre calles o que las cruzan se veían verdes). r.bed = tramos de pts fuera del asfalto (null = toda).
// En bajo nivel (28/12 "que el bajo nivel del tram sea de piedra, no verde"): donde la vía va > 0,8 m bajo el suelo
// no lleva lecho de pasto sino piso de piedra (L.paved, de muro a muro)
function tramBedRuns(L, terrain) {
  const inRoad = makeInRoad(L)
  for (const r of L.roads) {
    if (r.rail !== 'tranvia' || r.hidden || r.bridge) continue
    const P = []
    for (let i = 0; i < r.pts.length; i++) {
      const a = r.pts[i]
      if (i) {
        const b = r.pts[i - 1]
        const n = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) / 2.5)
        for (let k = 1; k < n; k++) P.push({ x: b.x + ((a.x - b.x) * k) / n, y: b.y + ((a.y - b.y) * k) / n, z: b.z + ((a.z - b.z) * k) / n })
      }
      P.push(a)
    }
    const low = P.map((p) => !!terrain && p.y < heightAt(terrain, p.x, p.z) - 0.8)
    for (let i = 1; i < P.length; i++) {
      if (!low[i] && !low[i - 1]) continue
      const A = P[i - 1]
      const B = P[i]
      const l = Math.hypot(B.x - A.x, B.z - A.z)
      if (l < 0.05) continue
      const dy = B.y - A.y
      L.paved.push({ x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 - 0.12, z: (A.z + B.z) / 2, w: (r.half || 3.5) * 2, d: Math.hypot(l, dy) + 0.15, h: 0.12, ry: Math.atan2(B.x - A.x, B.z - A.z), rx: -Math.atan2(dy, l), keep: true, tunnel: true, color: '#8a8378' })
    }
    const on = P.map((p, i) => low[i] || !!inRoad(p.x, p.z, p.y, r.key, -0.6))
    if (!on.some(Boolean)) continue
    const runs = []
    let cur = null
    for (let i = 0; i < P.length; i++) {
      if (!on[i]) (cur ||= []).push(P[i])
      else if (cur) {
        cur.push(P[i])
        runs.push(cur)
        cur = null
      }
      if (on[i] && i + 1 < P.length && !on[i + 1]) cur = [P[i]]
    }
    if (cur) runs.push(cur)
    r.bed = runs.filter((q) => q.length >= 2)
  }
}

function makeInRoad(L) {
  const G = new Map()
  const C = 24
  L.roads.forEach((r, ri) => {
    if (r.kind === 'peatonal') return
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i]
      const b = r.pts[i + 1]
      const h = (r.half || 4) + 0.3
      for (let gx = Math.floor((Math.min(a.x, b.x) - h) / C); gx <= Math.floor((Math.max(a.x, b.x) + h) / C); gx++)
        for (let gz = Math.floor((Math.min(a.z, b.z) - h) / C); gz <= Math.floor((Math.max(a.z, b.z) + h) / C); gz++) {
          const k = gx + ',' + gz
          if (!G.has(k)) G.set(k, [])
          G.get(k).push([ri, i])
        }
    }
  })
  // flat: la calle termina recta en sus puntas (sin la media luna de la distancia al segmento)
  return (x, z, y, skip, pad = 0.3, flat = false) => {
    for (const [ri, i] of G.get(Math.floor(x / C) + ',' + Math.floor(z / C)) || []) {
      const r = L.roads[ri]
      if (r.key === skip || (r.rail && !r.lane)) continue
      const a = r.pts[i]
      const b = r.pts[i + 1]
      const dx = b.x - a.x
      const dz = b.z - a.z
      const t0 = ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)
      if (flat && (t0 < -0.001 || t0 > 1.001)) continue
      const t = Math.max(0, Math.min(1, t0))
      const ry = (a.y ?? 0) + ((b.y ?? 0) - (a.y ?? 0)) * t
      if (y != null && Math.abs(ry - y) > 3) continue
      if (Math.hypot(a.x + dx * t - x, a.z + dz * t - z) < (r.half || 4) + pad) return r.key
    }
    return null
  }
}

// Postes de la catenaria (y su brazo) que quedan en un cruce o sobre la calzada de otra calle: se sacan
// (los autos pasaban por ahí). En el cruce = a menos del radio de la esquina + 1 m de una esquina con 3+ calles.
// Acceso peatonal: todo edificio/lugar suelto que mira a una calle pero quedó separado de la vereda por pasto
// (ej. la estación central frente a la avenida) lleva una explanada de baldosas desde su frente hasta la vereda,
// y la gente la usa (walkLinks)
const NO_FORECOURT = new Set(['arbol', 'barco', 'carruaje', 'puesto', 'mastil', 'senal', 'semaforo', 'luminaria', 'barrera', 'pasoBajo', 'rotonda', 'parque', 'bosque', 'agua', 'montana', 'aeropuerto', 'puerto', 'barrio', 'obelisco', 'estatua', 'fuente', 'torre', 'puerta', 'castillo', 'muralla', 'sendero', 'costanera', 'baranda', 'tallerSubte'])
// Veredas automáticas (28/12, captura 13:24 "cuando construyo así sin cuadrados sumale veredas"): calles comunes sin
// manzana al costado donde hay edificios/locales sueltos → vereda continua de baldosas con cordón del lado de los
// edificios, desde el cordón hasta el frente (mín. SIDEWALK_W, máx. 14 m), estirada 8 m antes y después de la fila.
// No en autopistas, vías, puentes ni calles ocultas; no dentro de una manzana ni encima de otra calle.
function looseSidewalks(L, doc) {
  const rects = []
  for (const p of Object.values(doc.places || {})) {
    if (p.pts || p.mid || p.x == null || p.sx != null || NO_FORECOURT.has(p.type)) continue
    const def = PLACES[p.type]
    if (!def || def.line || def.zone) continue
    const { w, d } = sizeOf(p)
    if (!w || !d) continue
    rects.push({ x: p.x, z: p.z, ry: p.ry || 0, w, d, y: p.y || 0 })
  }
  if (!rects.length) return
  const G = 48
  const grid = new Map()
  for (const f of rects) {
    const r = Math.hypot(f.w, f.d) / 2 + 20
    for (let gx = Math.floor((f.x - r) / G); gx <= Math.floor((f.x + r) / G); gx++)
      for (let gz = Math.floor((f.z - r) / G); gz <= Math.floor((f.z + r) / G); gz++) {
        const k = gx * 100003 + gz
        if (!grid.has(k)) grid.set(k, [])
        grid.get(k).push(f)
      }
  }
  const N = doc.nodes || {}
  const blocks = Object.values(doc.blocks || {}).map((b) => (b.n || []).map((k) => N[k]).filter(Boolean)).filter((P) => P.length >= 3)
  const inPoly = (P, x, z) => {
    let c = false
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i].z > z !== P[j].z > z && x < ((P[j].x - P[i].x) * (z - P[i].z)) / (P[j].z - P[i].z) + P[i].x) c = !c
    return c
  }
  const inBlock = (x, z) => blocks.some((P) => inPoly(P, x, z))
  const blocked = makeBlockedAt(L)
  // Distancia desde (x, z) en la dirección (nx, nz) hasta la cara de un edificio (rayo contra el rectángulo), o null
  const hitDepth = (x, z, nx, nz, maxD) => {
    let best = null
    for (const f of grid.get(Math.floor(x / G) * 100003 + Math.floor(z / G)) || []) {
      for (let t = 0.5; t <= maxD; t += 0.5) {
        if (inRect({ ...f, w: f.w + 0.2, d: f.d + 0.2 }, x + nx * t, z + nz * t)) {
          if (best == null || t < best) best = t
          break
        }
      }
    }
    return best
  }
  const SKIP = new Set(['autopista', 'autovia', 'peatonal'])
  for (const r of L.roads) {
    if (r.rail || r.hidden || r.lot || r.gas || r.air || r.bridge || SKIP.has(r.kind) || r.pts.length < 2 || r.closed) continue
    const half = r.half || 4
    const P = densify(r.pts, 2)
    for (const sd of [-1, 1]) {
      const S = []
      for (let i = 0; i < P.length - 1; i++) {
        const A = P[i]
        const B = P[i + 1]
        const l = Math.hypot(B.x - A.x, B.z - A.z)
        if (l < 0.05) continue
        const nx = (-(B.z - A.z) / l) * sd
        const nz = ((B.x - A.x) / l) * sd
        const mx = (A.x + B.x) / 2
        const mz = (A.z + B.z) / 2
        const cx = mx + nx * (half + 0.2)
        const cz = mz + nz * (half + 0.2)
        const dep = hitDepth(cx, cz, nx, nz, 14)
        S.push({ A, B, l, nx, nz, cx, cz, dep, y: ((A.y ?? 0) + (B.y ?? 0)) / 2 })
      }
      // Muestras con edificio detrás → se estiran 8 m (4 muestras) a cada lado
      const want = S.map((q) => q.dep != null)
      const on = want.map((_, i) => want.slice(Math.max(0, i - 4), i + 5).some(Boolean))
      // Entre dos edificios (hueco de ≤ 8 m) la vereda llega hasta la línea de los frentes (sin muescas de pasto)
      const fill = S.map((q, i) => {
        if (q.dep != null) return q.dep
        let lo = null
        let hi = null
        for (let j = 1; j <= 4; j++) {
          if (lo == null && S[i - j]?.dep != null) lo = S[i - j].dep
          if (hi == null && S[i + j]?.dep != null) hi = S[i + j].dep
        }
        return lo != null && hi != null ? Math.min(lo, hi) : null
      })
      S.forEach((q, i) => {
        if (!on[i]) return
        const depth = Math.max(SIDEWALK_W, Math.min(14, fill[i] ?? SIDEWALK_W))
        const px = q.cx + q.nx * (depth / 2)
        const pz = q.cz + q.nz * (depth / 2)
        if (inBlock(px, pz) || blocked(px, pz, 0.2, q.y)) return
        // Acceso de autos (bajada de una estación de servicio): la vereda se corta ahí
        if ((L.driveCuts || []).some((c) => Math.abs(c.y - q.y) < 3 && segDist(px, pz, c.pts) < c.half + q.l / 2)) return
        const ry = Math.atan2(q.B.x - q.A.x, q.B.z - q.A.z)
        const gy = Math.max(q.y, heightAt(doc.terrain, px, pz))
        L.boxes.push({ x: px, y: gy - 0.45, z: pz, w: depth, d: q.l + 0.06, h: 0.6, ry, color: '#c9c3b8', keep: true })
        // Cordón y junta cada 2 m
        L.boxes.push({ x: q.cx + q.nx * 0.12, y: gy - 0.3, z: q.cz + q.nz * 0.12, w: 0.25, d: q.l + 0.06, h: 0.6, ry, color: '#9a958c', keep: true })
        if (i % 2 === 0) L.boxes.push({ x: px, y: gy + 0.15, z: pz, w: depth, d: 0.06, h: 0.02, ry, color: '#a9a296', keep: true })
      })
      // Sin árboles encima
      const covered = S.filter((_, i) => on[i])
      let bx0 = Infinity, bx1 = -Infinity, bz0 = Infinity, bz1 = -Infinity
      for (const q of covered) (bx0 = Math.min(bx0, q.cx)), (bx1 = Math.max(bx1, q.cx)), (bz0 = Math.min(bz0, q.cz)), (bz1 = Math.max(bz1, q.cz))
      const out = (t) => t.x < bx0 - 16 || t.x > bx1 + 16 || t.z < bz0 - 16 || t.z > bz1 + 16
      if (covered.length) L.trees = L.trees.filter((t) => t.keep || out(t) || !covered.some((q) => Math.hypot(t.x - q.cx, t.z - q.cz) < Math.max(SIDEWALK_W, Math.min(14, q.dep ?? SIDEWALK_W + 8)) + 1 && (t.x - q.cx) * q.nx + (t.z - q.cz) * q.nz > -0.5))
    }
  }
}

function addForecourts(L, doc) {
  // Lotes sueltos (colegio, industria, hospital, casas… puestos en el pasto, 28/12 "puse varios colegios y quedan
  // aislados"): rectángulo del lote como si fuera un edificio suelto; el frente = el lado que mira a la calle más cercana
  const quads = []
  const items = []
  for (const b of Object.values(doc.blocks || {})) {
    if (!b.loose || b.n?.length !== 4) continue
    const P = b.n.map((n) => doc.nodes[n])
    if (P.some((q) => !q)) continue
    quads.push(P)
    const cx = P.reduce((a, q) => a + q.x, 0) / 4
    const cz = P.reduce((a, q) => a + q.z, 0) / 4
    const w = Math.hypot(P[1].x - P[0].x, P[1].z - P[0].z)
    const d = Math.hypot(P[2].x - P[1].x, P[2].z - P[1].z)
    const ux = (P[1].x - P[0].x) / (w || 1)
    const uz = (P[1].z - P[0].z) / (w || 1)
    const y = P.reduce((a, q) => a + (q.y || 0), 0) / 4 + SIDEWALK_H
    // 4 giros posibles: queda el que tiene la calle más cerca adelante
    let best = null
    for (let k = 0; k < 4; k++) {
      const ry = Math.atan2(-uz, ux) + (k * Math.PI) / 2
      const ww = k % 2 ? d : w
      const dd = k % 2 ? w : d
      const F = { x: cx + Math.sin(ry) * (dd / 2), z: cz + Math.cos(ry) * (dd / 2) }
      const r = roadNear(L, F.x, F.z, true, 90)
      if (!r) continue
      const ox = r.closest.x - F.x
      const oz = r.closest.z - F.z
      const ol = Math.hypot(ox, oz) || 1
      if ((ox * Math.sin(ry) + oz * Math.cos(ry)) / ol < 0.6) continue
      if (!best || r.dist < best.dist) best = { dist: r.dist, p: { x: cx, z: cz, y, ry, w: ww, d: dd, lot: true } }
    }
    items.push(best ? best.p : { x: cx, z: cz, y, ry: Math.atan2(-uz, ux), w, d, lot: true })
  }
  const inQuad = (x, z) => quads.some((Q) => {
    let inside = false
    for (let i = 0, j = 3; i < 4; j = i++) if ((Q[i].z > z) !== (Q[j].z > z) && x < ((Q[j].x - Q[i].x) * (z - Q[i].z)) / (Q[j].z - Q[i].z || 1e-9) + Q[i].x) inside = !inside
    return inside
  })
  for (const p of Object.values(doc.places || {})) {
    if (p.pts || p.mid || p.x == null || NO_FORECOURT.has(p.type) || p.variant === 'centro' || p.variant === 'walk') continue
    const def = PLACES[p.type]
    if (!def || def.line || def.zone) continue
    const { w, d } = sizeOf(p)
    if (!w || !d) continue
    items.push({ ...p, w, d, place: true })
  }
  for (const p of items) {
    const { w, d } = p
    const T = placeFrame(p)
    const y = p.y || 0
    // Edificio suelto (no metido en una manzana mirando a la calle): vereda de 2,5 m alrededor
    if (p.sx == null && w * d > 150) {
      const R = 2.5
      for (const [lx, lz, bw, bd] of [
        [0, d / 2 + R / 2, w + 2 * R, R],
        [0, -d / 2 - R / 2, w + 2 * R, R],
        [w / 2 + R / 2, 0, R, d],
        [-w / 2 - R / 2, 0, R, d],
      ]) {
        // Lotes en hilera: el lado pegado a otro lote no lleva vereda (quedaba encima del vecino)
        if (p.lot) {
          const q = T.W(lx, lz)
          if (inQuad(q.x, q.z)) continue
        }
        L.boxes.push({ ...T.box(lx, lz, bw, bd, y - 0.45, 0.6, '#c9c3b8'), keep: true })
      }
    }
    const F = T.W(0, d / 2)
    const r = roadNear(L, F.x, F.z)
    if (!r) continue
    // Punto de la calle más cercano y si está realmente adelante del frente
    let best = null
    for (let i = 0; i < r.pts.length - 1; i++) {
      const A = r.pts[i]
      const B = r.pts[i + 1]
      const dx = B.x - A.x
      const dz = B.z - A.z
      const t = Math.max(0, Math.min(1, ((F.x - A.x) * dx + (F.z - A.z) * dz) / (dx * dx + dz * dz || 1)))
      const x = A.x + dx * t
      const z = A.z + dz * t
      const dd = Math.hypot(x - F.x, z - F.z)
      if (!best || dd < best.dd) best = { x, z, dd }
    }
    const O = T.W(0, 0)
    const N1 = T.W(0, 1)
    const nx = N1.x - O.x
    const nz = N1.z - O.z
    if (((best.x - F.x) * nx + (best.z - F.z) * nz) / (best.dd || 1) < 0.6) continue
    const gap = best.dd - r.half - SIDEWALK_W - (p.lot ? 2.5 : 0)
    if (gap < 0.2 || gap > (p.lot ? 80 : 40)) continue
    // Lote suelto: camino de baldosas de 4 m (no una explanada del ancho del lote), desde su vereda
    const bw = p.lot ? 4 : Math.max(6, Math.min(w * 0.8, 40))
    const d0 = p.lot ? d / 2 + 2.5 : d / 2
    if (p.lot) {
      L.boxes.push({ ...T.box(0, d0 + gap / 2 + 0.1, bw, gap + 0.6, y - 0.45, 0.6, '#c9c3b8'), keep: true })
      for (let k = 1; k * 3 < gap; k++) L.boxes.push({ ...T.box(0, d0 + k * 3, bw, 0.08, y + 0.15, 0.02, '#a9a296'), keep: true })
      for (const sx of [-1, 1]) L.boxes.push({ ...T.box((sx * bw) / 2, d0 + gap / 2 + 0.1, 0.25, gap + 0.6, y - 0.3, 0.6, '#9a958c'), keep: true })
      const D0 = T.W(0, d / 2 - 1)
      const D1 = T.W(0, d0 + gap + 1.2)
      ;(L.walkLinks ||= []).push([{ x: D0.x, y: y + 0.2, z: D0.z }, { x: D1.x, y: r.yAt(D1.x, D1.z) + 0.15, z: D1.z }])
      const c0 = Math.cos(p.ry || 0)
      const s0 = Math.sin(p.ry || 0)
      L.trees = L.trees.filter((t) => {
        if (t.keep) return true
        const dx = t.x - p.x
        const dz = t.z - p.z
        const lx = dx * c0 - dz * s0
        const lz = dx * s0 + dz * c0
        return !(Math.abs(lx) < bw / 2 + 0.5 && lz > d0 - 0.2 && lz < d0 + gap + 0.5)
      })
      continue
    }
    L.boxes.push({ ...T.box(0, d / 2 + gap / 2 + 0.1, bw, gap + 0.6, y - 0.45, 0.6, '#c9c3b8'), keep: true })
    // Juntas de las baldosas y cordón a los costados
    for (let k = 1; k * 3 < gap; k++) L.boxes.push({ ...T.box(0, d / 2 + k * 3, bw, 0.08, y + 0.15, 0.02, '#a9a296'), keep: true })
    for (const sx of [-1, 1]) L.boxes.push({ ...T.box((sx * bw) / 2, d / 2 + gap / 2 + 0.1, 0.25, gap + 0.6, y - 0.3, 0.6, '#9a958c'), keep: true })
    const D0 = T.W(0, d / 2 + 0.3)
    const D1 = T.W(0, d / 2 + gap + 1.2)
    ;(L.walkLinks ||= []).push([
      { x: D0.x, y: y + 0.2, z: D0.z },
      { x: D1.x, y: r.yAt(D1.x, D1.z) + 0.15, z: D1.z },
    ])
    // Sin árboles ni faroles arriba de la explanada
    const c = Math.cos(p.ry || 0)
    const sn = Math.sin(p.ry || 0)
    const on = (o) => {
      const dx = o.x - p.x
      const dz = o.z - p.z
      const lx = dx * c - dz * sn
      const lz = dx * sn + dz * c
      return Math.abs(lx) < bw / 2 + 0.5 && lz > d / 2 - 0.2 && lz < d / 2 + gap + 0.5
    }
    L.trees = L.trees.filter((t) => t.keep || !on(t))
  }
}

// Calles que llegan al aeropuerto: una punta suelta a ≤ 150 m delante del frente (o dentro del predio) se une con
// asfalto (del ancho de la calle, con cordones) al portón; ahí sigue la calle de acceso hasta la de ascenso
function joinAirports(L, doc) {
  if (!L.airFronts?.length) return
  // Acceso peatonal: del portón a la vereda de la calle más cercana (≤ 200 m)
  for (const F of L.airFronts) {
    const T0 = placeFrame(F.p)
    for (const sx of [-1, 1]) {
      const G = T0.W(sx * 8.6, F.D / 2 + 1)
      let best = null
      for (const r of L.roads) {
        if (r.rail || r.hidden || r.air || r.kind === 'autopista' || r.kind === 'autovia') continue
        for (let i = 0; i < r.pts.length - 1; i++) {
          const A = r.pts[i]
          const B = r.pts[i + 1]
          const dx = B.x - A.x
          const dz = B.z - A.z
          const t = Math.max(0, Math.min(1, ((G.x - A.x) * dx + (G.z - A.z) * dz) / (dx * dx + dz * dz || 1)))
          const x = A.x + dx * t
          const z = A.z + dz * t
          const dd = Math.hypot(x - G.x, z - G.z)
          if (dd < 200 && (!best || dd < best.dd)) best = { dd, x, z, y: (A.y ?? 0) + ((B.y ?? 0) - (A.y ?? 0)) * t, half: r.half || 6 }
        }
      }
      if (!best || best.dd < best.half + 2) continue
      const u = (best.half + 1.4) / best.dd
      const S = { x: best.x + (G.x - best.x) * u, z: best.z + (G.z - best.z) * u }
      const gy = (x, z) => Math.max(WATER_Y + 0.1, heightAt(doc.terrain, x, z))
      const dx = S.x - G.x
      const dz = S.z - G.z
      const l = Math.hypot(dx, dz)
      if (l > 1) {
        const ry = Math.atan2(dx, dz)
        const k = Math.ceil(l / 3)
        for (let i = 0; i < k; i++) {
          const t = (i + 0.5) / k
          const x = G.x + dx * t
          const z = G.z + dz * t
          L.boxes.push({ x, y: gy(x, z) - 0.45, z, w: 3, d: l / k + 0.1, h: 0.6, ry, color: '#c9c3b8', keep: true })
        }
      }
      L.walkLinks.push([{ x: G.x, y: gy(G.x, G.z) + 0.2, z: G.z }, { x: S.x, y: best.y + 0.2, z: S.z }])
    }
  }
  const deg = {}
  for (const r of L.roads) if (r.a) for (const n of [r.a, r.b]) deg[n] = (deg[n] || 0) + 1
  for (const F of L.airFronts) {
    const { p, W, D, roadZ, tw } = F
    const T = placeFrame(p)
    const c = Math.cos(p.ry || 0)
    const sn = Math.sin(p.ry || 0)
    const loc = (q) => ({ lx: (q.x - p.x) * c - (q.z - p.z) * sn, lz: (q.x - p.x) * sn + (q.z - p.z) * c })
    for (const r of L.roads) {
      // Autopistas/autovías no (salía una diagonal de 190 m al portón)
      if (r.rail || r.hidden || r.kind === 'peatonal' || r.kind === 'autopista' || r.kind === 'autovia' || !r.a || r.bridge) continue
      for (const end of [0, 1]) {
        if (deg[end ? r.b : r.a] > 1) continue
        const E = end ? r.pts[r.pts.length - 1] : r.pts[0]
        const q = loc(E)
        if (Math.abs(q.lx) > W / 2 + 60 || q.lz < roadZ - 10 || q.lz > D / 2 + 150) continue
        // Dentro del predio: hasta la calle de ascenso (frente a la terminal); afuera: hasta el portón
        const G = q.lz < D / 2 ? T.W(Math.max(-tw / 2 - 20, Math.min(tw / 2 + 20, q.lx)), roadZ) : T.W(Math.max(-30, Math.min(30, q.lx)), D / 2 - 4)
        const dx = G.x - E.x
        const dz = G.z - E.z
        const l = Math.hypot(dx, dz)
        if (l < 1 || l > 90) continue
        const ry = Math.atan2(dx, dz)
        const half = r.half || 6
        const k = Math.max(1, Math.ceil(l / 4))
        for (let i = 0; i < k; i++) {
          const t = (i + 0.5) / k
          const x = E.x + dx * t
          const z = E.z + dz * t
          const g = Math.max(WATER_Y + 0.1, heightAt(doc.terrain, x, z))
          L.boxes.push({ x, y: g - 0.4, z, w: 2 * half, d: l / k + 0.15, h: 0.46, ry, color: '#3a3c40', keep: true })
          if (i % 2 === 0) L.boxes.push({ x, y: g + 0.06, z, w: 0.2, d: Math.min(3, l / k), h: 0.02, ry, color: '#f2f2f2', keep: true })
        }
        L.trees = L.trees.filter((t) => t.keep || segDist(t.x, t.z, [E, G]) > half + 1)
        L.airJoins = (L.airJoins || 0) + 1
        // Para manejar: la calle sigue (oculta) hasta el nodo del aeropuerto más cercano
        const nd = F.nodes.reduce((b, n) => (Math.hypot(n.x - G.x, n.z - G.z) < Math.hypot(b.x - G.x, b.z - G.z) ? n : b))
        const gy = Math.max(WATER_Y + 0.1, heightAt(doc.terrain, G.x, G.z)) + 0.05
        L.roads.push({ key: (end ? r.b : r.a) + '|' + nd.k, pts: [{ x: E.x, y: E.y, z: E.z }, { x: G.x, y: gy, z: G.z }, { x: nd.x, y: nd.y, z: nd.z }], half, hidden: true, a: end ? r.b : r.a, b: nd.k, airJoin: true })
        ;(F.joined ||= new Set()).add(nd.k)
        // Esquina redonda de asfalto donde se juntan (si no, quedaba el corte de las dos calles a la vista)
        for (const Q of [E, G]) L.discs.push({ x: Q.x, y: (E.y ?? 0) + 0.17, z: Q.z, r: Math.max(half, 7) + 0.5, pave: false })
      }
    }
    // Puntas de las calles del aeropuerto (portón y los dos extremos de la de ascenso) sin unión: calle hasta la
    // esquina de una calle del usuario más cercana (≤ 150 m; no autopistas, vías, peatonales ni pasarelas)
    const ends = [F.nodes[0], F.nodes[1], F.nodes[3]]
    for (const nd of ends) {
      if (F.joined?.has(nd.k)) continue
      let best = null
      for (const r of L.roads) {
        if (r.rail || r.air || r.airJoin || r.airLot || r.ring || r.bridge || !r.a || r.kind === 'peatonal' || r.kind === 'autopista' || r.kind === 'autovia') continue
        for (const [n, P] of [[r.a, r.pts[0]], [r.b, r.pts[r.pts.length - 1]]]) {
          if (Math.abs((P.y ?? 0) - nd.y) > 2.5) continue
          const dd = Math.hypot(P.x - nd.x, P.z - nd.z)
          if (dd < 150 && (!best || dd < best.dd)) best = { dd, n, P, half: Math.min(r.half || 6, 7) }
        }
      }
      if (!best || best.dd < 2) continue
      const { P, half } = best
      const dx = P.x - nd.x
      const dz = P.z - nd.z
      const l = best.dd
      const ry = Math.atan2(dx, dz)
      const k = Math.max(1, Math.ceil(l / 4))
      for (let i = 0; i < k; i++) {
        const t = (i + 0.5) / k
        const x = nd.x + dx * t
        const z = nd.z + dz * t
        const g = Math.max(WATER_Y + 0.1, heightAt(doc.terrain, x, z))
        L.boxes.push({ x, y: g - 0.4, z, w: 2 * half, d: l / k + 0.15, h: 0.46, ry, color: '#3a3c40', keep: true })
        if (i % 2 === 0) L.boxes.push({ x, y: g + 0.06, z, w: 0.2, d: Math.min(3, l / k), h: 0.02, ry, color: '#f2f2f2', keep: true })
      }
      L.trees = L.trees.filter((t) => t.keep || segDist(t.x, t.z, [nd, P]) > half + 1)
      L.roads.push({ key: best.n + '|' + nd.k, pts: [{ x: P.x, y: P.y, z: P.z }, { x: nd.x, y: nd.y, z: nd.z }], half, hidden: true, a: best.n, b: nd.k, airJoin: true })
      L.airJoins = (L.airJoins || 0) + 1
    }
  }
}

// Punta suelta de una pasarela/calle peatonal: camino de baldosas hasta lo más cercano donde se camina (vereda de una
// calle, sendero, otra pasarela o la vereda de un edificio suelto), a ≤ 80 m; si no quedaba en el pasto
function joinFootBridges(L, doc) {
  const deg = {}
  for (const r of L.roads) if (r.a) for (const n of [r.a, r.b]) deg[n] = (deg[n] || 0) + 1
  const near = (pts, x, z) => {
    let b = null
    for (let i = 0; i < pts.length - 1; i++) {
      const A = pts[i]
      const B = pts[i + 1]
      const dx = B.x - A.x
      const dz = B.z - A.z
      const t = Math.max(0, Math.min(1, ((x - A.x) * dx + (z - A.z) * dz) / (dx * dx + dz * dz || 1)))
      const px = A.x + dx * t
      const pz = A.z + dz * t
      const dd = Math.hypot(px - x, pz - z)
      if (!b || dd < b.dd) b = { x: px, z: pz, dd, y: (A.y ?? 0) + ((B.y ?? 0) - (A.y ?? 0)) * t }
    }
    return b
  }
  for (const r of L.roads) {
    if (r.kind !== 'peatonal' || r.rail || !r.a) continue
    for (const end of [0, 1]) {
      const n = end ? r.b : r.a
      if (deg[n] > 1) continue
      const E = end ? r.pts[r.pts.length - 1] : r.pts[0]
      const ey = heightAt(doc.terrain, E.x, E.z)
      let best = null
      const take = (x, z, dd, y, why) => {
        if (dd < 80 && (!best || dd < best.dd)) best = { x, z, dd, y, why }
      }
      for (const o of L.roads) {
        if (o === r || o.rail || o.hidden || !o.pts?.length) continue
        const q = near(o.pts, E.x, E.z)
        if (!q || Math.abs(q.y - ey) > 3) continue
        const side = o.kind === 'peatonal' ? 0 : (o.half || 6) + (o.foot ? 2.6 : 1.4)
        const dd = Math.max(0, q.dd - side)
        const u = q.dd > 0.01 ? side / q.dd : 0
        take(q.x + (E.x - q.x) * u, q.z + (E.z - q.z) * u, dd, q.y, 'road')
      }
      for (const p of Object.values(doc.places || {})) {
        if (p.type === 'sendero' && p.pts?.length > 1) {
          const q = near(p.pts, E.x, E.z)
          const hw = (PATH_W[p.variant || 'austro'] || 3) / 2
          if (q) take(q.x + ((E.x - q.x) * Math.min(1, hw / (q.dd || 1))), q.z + ((E.z - q.z) * Math.min(1, hw / (q.dd || 1))), Math.max(0, q.dd - hw), ey, 'path')
        } else if (!p.pts && p.x != null && p.sx == null && !NO_FORECOURT.has(p.type)) {
          const { w, d } = sizeOf(p)
          if (!w || !d || w * d <= 150) continue
          // Borde de la vereda de 2,5 m del edificio
          const c = Math.cos(p.ry || 0)
          const sn = Math.sin(p.ry || 0)
          const dx = E.x - p.x
          const dz = E.z - p.z
          const lx = dx * c - dz * sn
          const lz = dx * sn + dz * c
          const cx = Math.max(-w / 2 - 2.5, Math.min(w / 2 + 2.5, lx))
          const cz = Math.max(-d / 2 - 2.5, Math.min(d / 2 + 2.5, lz))
          const dd = Math.hypot(lx - cx, lz - cz)
          take(p.x + cx * c + cz * sn, p.z - cx * sn + cz * c, dd, p.y || ey, 'place')
        }
      }
      if (!best || best.dd < 0.6) continue
      // Camino de baldosas de 4 m (pedazos de ≤ 3 m apoyados en el suelo) con cordones
      const dx = best.x - E.x
      const dz = best.z - E.z
      const l = Math.hypot(dx, dz)
      const ry = Math.atan2(dx, dz)
      const k = Math.max(1, Math.ceil(l / 3))
      for (let i = 0; i < k; i++) {
        const t = (i + 0.5) / k
        const x = E.x + dx * t
        const z = E.z + dz * t
        const g = Math.max(WATER_Y + 0.1, heightAt(doc.terrain, x, z))
        L.boxes.push({ x, y: g - 0.45, z, w: 4, d: l / k + 0.1, h: 0.6, ry, color: '#c9c3b8', keep: true })
        for (const sd of [-1, 1]) L.boxes.push({ x: x + Math.cos(ry) * 2 * sd, y: g - 0.3, z: z - Math.sin(ry) * 2 * sd, w: 0.25, d: l / k + 0.1, h: 0.6, ry, color: '#9a958c', keep: true })
      }
      ;(L.walkLinks ||= []).push([
        { x: E.x, y: (E.y ?? ey) + 0.15, z: E.z },
        { x: best.x, y: best.y + 0.15, z: best.z },
      ])
      L.trees = L.trees.filter((t) => t.keep || segDist(t.x, t.z, [E, best]) > 2.5)
    }
  }
}

// Andenes de paradas en el medio de la calle (tranvía/colectivo variante centro): ningún farol de la calle, poste de
// catenaria ni árbol queda parado arriba del andén (margen 1,5 m a lo largo y 1,6 m a lo ancho)
// Andenes en altura (L.elevPlats): los muros/barandas del terraplén o viaducto que quedan debajo del andén se cortan
// a la altura del andén (si no, asomaban a través del piso del andén)
function trimUnderElevPlats(L) {
  if (!L.elevPlats?.length) return
  for (const ep of L.elevPlats) {
    const a = pointOn(ep.pts, ep.lo - 2)
    const b = pointOn(ep.pts, ep.hi + 2)
    if (!a || !b) continue
    const x0 = Math.min(a.x, b.x) - 30, x1 = Math.max(a.x, b.x) + 30
    const z0 = Math.min(a.z, b.z) - 30, z1 = Math.max(a.z, b.z) + 30
    const lo = Math.min(Math.abs(ep.lat) - 2.2, 4.5)
    const hi = Math.abs(ep.lat) + 2.2
    const sg = Math.sign(ep.lat) || 1
    L.boxes = L.boxes.filter((bx) => {
      if (bx.x < x0 || bx.x > x1 || bx.z < z0 || bx.z > z1 || !(bx.w <= 0.95) || !bx.keep) return true
      if (bx.y + bx.h < ep.y + 0.2 || bx.y > ep.y + 1.2) return true
      const q = projectOn(ep.pts, bx.x, bx.z)
      if (q.s < ep.lo - 1 || q.s > ep.hi + 1 || q.lat * sg < lo || q.lat * sg > hi) return true
      const nh = ep.y - bx.y
      if (nh < 0.05) return false
      bx.h = nh
      return true
    })
  }
}

function clearStationPlatforms(L, doc) {
  const rects = []
  for (const p of Object.values(doc.places || {})) {
    if (!STATIONS[p.type] || p.variant !== 'centro') continue
    const { w, d } = sizeOf(p)
    rects.push({ x: p.x, z: p.z, c: Math.cos(p.ry || 0), s: Math.sin(p.ry || 0), hw: w / 2 + 1.5, hd: d / 2 + 1.6, y: p.y || 0 })
  }
  if (!rects.length) return
  const inside = (o) =>
    rects.some((r) => {
      const dx = o.x - r.x
      const dz = o.z - r.z
      const lx = dx * r.c - dz * r.s
      const lz = dx * r.s + dz * r.c
      return Math.abs(lx) < r.hw && Math.abs(lz) < r.hd && Math.abs((o.y ?? r.y) - r.y) < 8
    })
  L.lamps = L.lamps.filter((l) => l.placed || l.bare || !inside(l))
  const bad = new Set()
  for (const b of L.boxes) if (b.catPole && inside(b)) bad.add(b.cat)
  if (bad.size) L.boxes = L.boxes.filter((b) => !b.cat || !bad.has(b.cat))
  L.trees = L.trees.filter((t) => t.keep || !inside(t))
}

function clearPolesFromRoads(L, doc) {
  const inRoad = makeInRoad(L)
  const deg = {}
  for (const r of L.roads) for (const n of r.key.split('|')) deg[n] = (deg[n] || 0) + 1
  const hubs = Object.keys(deg).filter((n) => deg[n] >= 3 && doc.nodes[n]).map((n) => ({ n: doc.nodes[n], r: (L.nodeR?.[n] || 4) + 1 }))
  const bad = new Set()
  for (const b of L.boxes) {
    if (!b.catPole) continue
    if (hubs.some((h) => Math.hypot(h.n.x - b.x, h.n.z - b.z) < h.r) || inRoad(b.x, b.z, b.y, b.catKey, 0.2)) bad.add(b.cat)
  }
  if (bad.size) L.boxes = L.boxes.filter((b) => !b.cat || !bad.has(b.cat))
}

// ---------- Carteles con el nombre de la calle ----------
// En cada cruce de dos calles distintas: un poste en la esquina con una placa por calle
function addStreetSigns(L, doc, half) {
  const { lines, byKey } = streetLines(doc)
  L.streetLines = lines
  const inRoad = makeInRoad(L)
  const N = doc.nodes
  const at = {}
  for (const e of deriveEdges(doc).values()) {
    if (e.rail || e.bridge || ROAD_W[e.kind] || byKey[e.key] === undefined) continue
    ;(at[e.a] ||= []).push(e)
    ;(at[e.b] ||= []).push(e)
  }
  for (const [n, es] of Object.entries(at)) {
    if (es.length < 3 || N[n].lv) continue
    const P = N[n]
    const dirOf = (e) => {
      const Q = N[e.a === n ? e.b : e.a]
      const l = Math.hypot(Q.x - P.x, Q.z - P.z) || 1
      return [(Q.x - P.x) / l, (Q.z - P.z) / l]
    }
    const e1 = es[0]
    const e2 = es.find((f) => byKey[f.key] !== byKey[e1.key])
    if (!e2) continue
    const [ax, az] = dirOf(e1)
    const [bx, bz] = dirOf(e2)
    const hwOf = (e) => e.hw || (ROAD_W[e.kind] ? ROAD_W[e.kind] / 2 : AVE_W[e.kind] ? AVE_W[e.kind] / 2 : half)
    const w1 = hwOf(e1) + SIDEWALK_W * 0.55
    const w2 = hwOf(e2) + SIDEWALK_W * 0.55
    let x = P.x + ax * w2 + bx * w1
    let z = P.z + az * w2 + bz * w1
    const y = nodeY(P) + SIDEWALK_H
    // Nunca sobre la calzada de ninguna calle (cruces anchos, en ángulo o con rotonda): se corre hasta la vereda
    let k = 0
    while (inRoad(x, z, nodeY(P), null, 0.6) && k < 16) {
      k++
      x = P.x + ax * (w2 + k * 0.7) + bx * (w1 + k * 0.7)
      z = P.z + az * (w2 + k * 0.7) + bz * (w1 + k * 0.7)
    }
    if (k >= 16) continue
    L.boxes.push({ x, y, z, w: 0.1, d: 0.1, h: 3.2, ry: 0, color: '#2b2e33' })
    ;[e1, e2].forEach((e, i) => {
      const name = lines[byKey[e.key]].name
      const [dx, dz] = dirOf(e)
      const ry = Math.atan2(dx, dz) + Math.PI / 2
      const w = Math.min(3.4, 0.8 + name.length * 0.13)
      // La placa sobresale del poste hacia su calle
      const sx = x + dx * (w / 2 - 0.1)
      const sz = z + dz * (w / 2 - 0.1)
      for (const flip of [0, Math.PI]) L.streetSigns.push({ x: sx, y: y + 2.75 + i * 0.36, z: sz, ry: ry + flip, w, h: 0.3, text: name, style: nameStyle(name) })
    })
  }
}

// ---------- Niveles: trinchera, viaducto y autopistas ----------
const ROAD_W = { autopista: 27, autovia: 21 }
// Avenidas (calles de ciudad, con cruces, veredas y carteles): 2 carriles por lado + estacionamiento;
// el bulevar además tiene un cantero verde en el medio (donde puede ir el tranvía)
export const AVE_W = { avenida: 20, bulevar: 28 }
const AVE = { avenida: { med: 0.25, park: 2.5 }, bulevar: { med: 4, park: 2.5 } }
const CONCRETE_W = '#a9a59c'

// Recorre la calle: donde va bajo tierra abre la trinchera (muros + hueco en el terreno);
// donde va en el aire pone pilares y barandas. Devuelve true si algún tramo quedó elevado.
// leveled = la cuadra sube o baja de nivel a propósito (elevada / bajo nivel): solo ahí van terraplén y muros de rampa
// Contorno convexo (monotone chain) de puntos [x, z]
function convexHull2(P) {
  const p = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  if (p.length < 3) return p
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lo = []
  for (const q of p) {
    while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop()
    lo.push(q)
  }
  const up = []
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i]
    while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop()
    up.push(q)
  }
  lo.pop()
  up.pop()
  return lo.concat(up)
}

function levelWork(L, pts, hw, terrain, inOther = null, leveled = false, under = null) {
  if (!terrain) return false
  let up = false
  let acc = 0
  // Luces debajo del tablero cada ~12 m (se prenden de noche con los faroles; iluminan la calle de abajo)
  let lastLight = -99
  const underLight = (x, z, my, sl, k) => {
    const s = acc + sl * (k + 0.5)
    if (s - lastLight < 12) return
    lastLight = s
    // Colgado del tablero con una varilla (el tablero lo dibuja Roads: supportLamps no lo ve)
    L.lamps.push({ x, y: my - 1.35 - 5.85, z, bare: true, hung: true })
    L.boxes.push({ x, y: my - 1.05, z, w: 0.04, d: 0.04, h: 0.85, ry: 0, color: '#2b2f33' })
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]
    const b = pts[i + 1]
    const l = len(a, b)
    if (l < 0.01) continue
    const tx = (b.x - a.x) / l
    const tz = (b.z - a.z) / l
    const ry = Math.atan2(tx, tz)
    // Inclinación del tramo: todas las piezas (tablero, relleno, muros, barandas) siguen la pendiente
    // (si no, en las rampas se veían escalones)
    const dyl = (b.y - a.y) / l
    const rx = Math.abs(dyl) > 0.004 ? -Math.atan(dyl) : 0
    const tl = Math.sqrt(1 + dyl * dyl)
    const push = (o) => L.boxes.push(rx ? { ...o, d: o.d * tl + 0.1, rx } : o)
    // En las rampas, piezas cortas (si no, el relleno y los muros quedan en escalones)
    const n = Math.max(1, Math.ceil(l / (Math.abs(b.y - a.y) > l * 0.02 ? 2 : 6)))
    for (let k = 0; k < n; k++) {
      const t0 = k / n
      const t1 = (k + 1) / n
      const mx = a.x + (b.x - a.x) * (t0 + t1) / 2
      const mz = a.z + (b.z - a.z) * (t0 + t1) / 2
      const my = a.y + (b.y - a.y) * (t0 + t1) / 2
      const sl = l / n
      const g = Math.max(WATER_Y, heightAt(terrain, mx, mz))
      if (my < g - 0.08) {
        // Trinchera: hueco en el terreno y muros de contención con baranda arriba (desde que la calle queda apenas
        // bajo el suelo: si no, al empezar la rampa el pasto tapaba unos metros de calle)
        L.cuts.push({ x: mx, z: mz, w: hw * 2 + 1.6, d: sl + 0.6, ry })
        for (const sd of [-1, 1]) {
          // Cara de adentro al ras del borde de la calzada (con 0,1 m de hueco se veía el corte del terreno en serrucho)
          const ox = tz * (hw + 0.4) * sd
          const oz = -tx * (hw + 0.4) * sd
          if (inOther?.(mx + ox, mz + oz)) continue
          // Sin inclinar (29/12 "le falta mejora arriba"): la cima del muro va con el TERRENO, no con la rampa; inclinados,
          // la tapa de cada pieza asomaba en escalones sobre el pasto. El pie queda bajo la calzada (0,5 m)
          L.boxes.push({ x: mx + ox, y: my - 0.5 - Math.abs(b.y - a.y) / n, z: mz + oz, w: 0.8, d: sl + 0.05, h: g - my + 1.4 + Math.abs(b.y - a.y) / n, ry, color: CONCRETE_W, keep: true, trench: g })
          L.boxes.push({ x: mx + ox, y: g + 0.9, z: mz + oz, w: 0.9, d: sl + 0.05, h: 0.15, ry, color: '#7d7a73', keep: true, trench: g })
        }
      } else if (under && my > g + 2.5 && under(mx, mz, 2.5)) {
        // Por arriba de una calle: tablero abierto (sin relleno ni muros), con barandas
        up = true
        push({ x: mx, y: my - 1.15, z: mz, w: hw * 2 + 0.6, d: sl + 0.05, h: 1.05, ry, color: '#a39f96', keep: true })
        underLight(mx, mz, my, sl, k)
        for (const sd of [-1, 1]) {
          const ox = tz * (hw + 0.15) * sd
          const oz = -tx * (hw + 0.15) * sd
          push({ x: mx + ox, y: my - 0.1, z: mz + oz, w: 0.4, d: sl + 0.05, h: 1.1, ry, color: CONCRETE_W, keep: true })
        }
      } else if (leveled && my > g + 0.3 && my < g + 6.5) {
        // Rampa baja: terraplén lleno con muros de contención (si no, se veía por debajo y quedaban barandas en el aire)
        if (my > g + 2.2) up = true
        push({ x: mx, y: g - 0.9, z: mz, w: hw * 2 + 0.2, d: sl + 0.05, h: Math.max(0.2, my - g + 0.75), ry, color: CONCRETE_W, keep: true })
        for (const sd of [-1, 1]) {
          const ox = tz * (hw + 0.15) * sd
          const oz = -tx * (hw + 0.15) * sd
          if (inOther?.(mx + ox, mz + oz)) continue
          push({ x: mx + ox, y: g - 0.9, z: mz + oz, w: 0.4, d: sl + 0.05, h: my - g + 1.9, ry, color: CONCRETE_W, keep: true })
        }
      } else if (my >= g + (leveled ? 6.5 : 2.2)) {
        up = true
        for (const sd of [-1, 1]) {
          const ox = tz * (hw + 0.15) * sd
          const oz = -tx * (hw + 0.15) * sd
          if (inOther?.(mx + ox, mz + oz)) continue
          push({ x: mx + ox, y: my - 1.2, z: mz + oz, w: 0.4, d: sl + 0.05, h: 2.2, ry, color: CONCRETE_W, keep: true })
        }
        underLight(mx, mz, my, sl, k)
        // Pilares cada ~24 m
        if (Math.floor((acc + sl * (k + 0.5)) / 24) !== Math.floor((acc + sl * (k - 0.5)) / 24) && !under?.(mx, mz, 2.5)) {
          const ph = my - 1.2 - g
          L.boxes.push({ x: mx, y: g, z: mz, w: Math.min(hw * 1.2, 9), d: 2, h: ph, ry, color: '#b7b3aa', keep: true })
          L.boxes.push({ x: mx, y: my - 2, z: mz, w: hw * 2 + 0.6, d: 2.4, h: 0.8, ry, color: '#a39f96', keep: true })
        }
      }
    }
    acc += l
  }
  return up
}

// Línea punteada corrida a un costado del eje
function dashedAt(L, pts, off, skip, every = 9, skip1 = skip) {
  const total = pathLen(pts)
  if (total < skip + skip1 + 1) return
  for (const sp of spans(pts, skip, total - skip1).out) {
    for (let d = 0; d < sp.l; d += every) {
      const t = d / sp.l
      L.dashes.push({ x: sp.a.x + (sp.b.x - sp.a.x) * t + sp.rx * off, y: sp.a.y + (sp.b.y - sp.a.y) * t + 0.07, z: sp.a.z + (sp.b.z - sp.a.z) * t + sp.rz * off, ry: sp.ry })
    }
  }
}

// Avenida y bulevar: estacionamiento junto al cordón (con marcas), 2 carriles por lado,
// doble línea amarilla (avenida) o cantero verde con árboles y faroles (bulevar).
// Con tranvía: en la avenida va por los carriles del medio; en el bulevar, por el cantero.
function addAvenue(L, pts, hw, kind, lane, nodeR, e) {
  const A = AVE[kind]
  const total = pathLen(pts)
  const b0 = Math.max(nodeR[e.a] || 0, hw) + 1
  const b1 = Math.max(nodeR[e.b] || 0, hw) + 1
  if (total < b0 + b1 + 4) return
  // Cada línea termina donde se mete en la otra calle (junta en ángulo cerrado): las de afuera llegan a la esquina,
  // el cantero y las de adentro terminan en punta
  const clr = e.clr || (() => [b0, b1])
  const lineSp = (off, w = 0) => {
    const [a0, a1] = clr(off + Math.sign(off || 1) * w, b0, b1)
    const [c0, c1] = w ? clr(off - Math.sign(off || 1) * w, b0, b1) : [a0, a1]
    const r0 = Math.max(a0, c0)
    const r1 = Math.max(a1, c1)
    return total > Math.max(0, r0) + Math.max(0, r1) + 1 ? spans(pts, r0, total - r1).out : []
  }
  const tramMed = kind === 'bulevar' && lane === 'tranvia'
  const medSp = lineSp(0, A.med)
  const out = medSp
  for (const sd of [-1, 1]) {
    if (!e.pave) for (const sp of lineSp(sd * (hw - A.park))) strip(L, sp, sd * (hw - A.park), 0.14, 0.045, 0.012, '#e6e3da')
    if (!e.pave) for (const sp of lineSp(sd * (hw - 0.4))) strip(L, sp, sd * (hw - 0.4), 0.14, 0.045, 0.012, '#e6e3da')
    if (kind === 'avenida') for (const sp of lineSp(sd * 0.15)) strip(L, sp, sd * 0.15, 0.12, 0.045, 0.012, '#f1d25a')
    // Cordón del cantero
    else for (const sp of medSp) strip(L, sp, sd * (A.med - 0.15), 0.3, 0.04, 0.2, '#cfcabd')
  }
  for (const sp of medSp) {
    if (kind === 'bulevar') strip(L, sp, 0, A.med * 2 - 0.6, 0.04, 0.18, tramMed ? '#9b968c' : '#5f8f4a')
    if (tramMed) for (const o of [-1.6, 1.6]) for (const r of [-0.72, 0.72]) strip(L, sp, o + r, 0.16, 0.24, 0.05, '#c9ced3')
  }
  // Líneas de carril y marcas de estacionamiento
  for (const sd of [-1, 1]) {
    const off = sd * (A.med + (hw - A.park - A.med) / 2)
    const [r0, r1] = clr(off + sd * 0.3, b0, b1)
    if (!e.pave) dashedAt(L, pts, off, r0, 9, r1)
  }
  let acc = 0
  for (const sd of [-1, 1]) {
    acc = 0
    const po = sd * (hw - A.park / 2 - 0.2)
    for (const sp of lineSp(po, A.park / 2)) {
      for (let d = (5.5 - (acc % 5.5)) % 5.5; d < sp.l && !e.pave; d += 5.5) {
        const t = d / sp.l
        const x = sp.a.x + (sp.b.x - sp.a.x) * t
        const z = sp.a.z + (sp.b.z - sp.a.z) * t
        const y = sp.a.y + (sp.b.y - sp.a.y) * t + 0.05
        L.boxes.push({ x: x + sp.rx * po, y, z: z + sp.rz * po, w: A.park - 0.4, d: 0.12, h: 0.012, ry: sp.ry, color: '#e6e3da', keep: true })
      }
      acc += sp.l
    }
  }
  if (tramMed) catenary(L, out, [0.01], [-1.6, 1.6], 35)
  else if (kind === 'avenida' && lane === 'tranvia') addLane(L, pts, 4, 'tranvia', true)
  else if (lane) addLane(L, pts, hw - A.park, lane)
  // Bulevar: árboles y faroles en el cantero
  if (kind === 'bulevar' && !tramMed) {
    let next = 6
    acc = 0
    for (const sp of out) {
      while (next < acc + sp.l) {
        const t = (next - acc) / sp.l
        const x = sp.a.x + (sp.b.x - sp.a.x) * t
        const z = sp.a.z + (sp.b.z - sp.a.z) * t
        const y = sp.a.y + (sp.b.y - sp.a.y) * t + 0.22
        const k = Math.round(next / 9)
        if (e.pave ? k % 2 === 0 : k % 3 === 0) {
          // Empedrado: farol clásico; si no, columna moderna con dos brazos (uno hacia cada mano)
          if (e.pave) L.lamps.push({ x, y, z })
          else for (const sd of [-1, 1]) L.lamps.push({ x, y, z, modern: true, ry: Math.atan2(sp.rx * sd, sp.rz * sd) })
          // Empedrado: farol de dos brazos (uno hacia cada mano)
          if (e.pave) {
            const tx = sp.b.x - sp.a.x
            const tz = sp.b.z - sp.a.z
            const tl = Math.hypot(tx, tz) || 1
            for (const sd of [-1, 1]) L.lamps.push({ x: x + (tz / tl) * sd * 1.3, y, z: z - (tx / tl) * sd * 1.3, bare: true })
          }
        }
        else L.trees.push({ x, y, z, s: 0.8, color: STREET_TREE[k % STREET_TREE.length], kind: 'redondo' })
        next += 9
      }
      acc += sp.l
    }
  }
}

// Barandas donde la calle da al agua (costanera): se buscan hacia afuera del cordón
function addWaterRails(L, pts, hw, terrain) {
  if (!terrain) return
  const { out } = spans(pts, 0, pathLen(pts))
  for (const sp of out) {
    const n = Math.max(1, Math.round(sp.l / 2.2))
    for (const sd of [-1, 1]) {
      let run = null
      const flush = () => {
        if (!run || run.cnt < 1) return (run = null)
        const t0 = run.t0
        const t1 = run.t1
        const tm = (t0 + t1) / 2
        const x = sp.a.x + (sp.b.x - sp.a.x) * tm + sp.rx * sd * run.o
        const z = sp.a.z + (sp.b.z - sp.a.z) * tm + sp.rz * sd * run.o
        const y = sp.a.y + (sp.b.y - sp.a.y) * tm + SIDEWALK_H
        const lg = (t1 - t0) * sp.l + 0.1
        L.boxes.push({ x, y: y + 1.0, z, w: 0.07, d: lg, h: 0.07, ry: sp.ry, color: '#2f3338', keep: true })
        L.boxes.push({ x, y: y + 0.5, z, w: 0.04, d: lg, h: 0.04, ry: sp.ry, color: '#2f3338', keep: true })
        run = null
      }
      for (let i = 0; i <= n; i++) {
        const t = i / n
        const bx = sp.a.x + (sp.b.x - sp.a.x) * t
        const bz = sp.a.z + (sp.b.z - sp.a.z) * t
        let found = null
        for (let o = hw + 1; o <= hw + 9; o += 1) {
          if (heightAt(terrain, bx + sp.rx * sd * o, bz + sp.rz * sd * o) < WATER_Y + 0.2) {
            found = Math.max(hw + 0.35, Math.min(hw + SIDEWALK_W - 0.25, o - 1.2))
            break
          }
        }
        if (found === null) {
          flush()
          continue
        }
        const y = sp.a.y + (sp.b.y - sp.a.y) * t + SIDEWALK_H
        L.boxes.push({ x: bx + sp.rx * sd * found, y, z: bz + sp.rz * sd * found, w: 0.08, d: 0.08, h: 1.05, ry: sp.ry, color: '#2f3338', keep: true })
        if (!run) run = { t0: t, t1: t, o: found, cnt: 0 }
        else (run.t1 = t), run.cnt++
      }
      flush()
    }
  }
}

// Autopista: barrera New Jersey en el medio, 3 carriles por lado, guardarraíl y columnas de luz.
// Autovía: cantero verde con árboles, 2 carriles por lado.
const HW = { autopista: { med: 0.9, n: 3 }, autovia: { med: 2.2, n: 2 } }
export const AUX_W = 3.6
export const AUX_TAPER = 45
export const auxLen = (total) => Math.min(150, total * 0.45)
// Carril auxiliar de un acceso: asfalto (joinPolys) de hw − 0,3 a hw + AUX_W que en la punta se angosta a 0, línea
// discontinua que lo separa, borde y baranda de afuera siguiéndolo. from0 = arranca en la punta a de pts
function auxLane(L, pts, total, hw, sd, from0, open, aL) {
  const d0 = from0 ? 0.3 : total - aL
  const d1 = from0 ? aL : total - 0.3
  const wAt = (d) => {
    const u = from0 ? d : total - d // distancia desde la boca
    return u > aL - AUX_TAPER ? Math.max(0, (AUX_W * (aL - u)) / AUX_TAPER) : AUX_W
  }
  for (const sp of spans(pts, d0, d1).out) {
    const n = Math.max(1, Math.ceil(sp.l / 4))
    let acc0 = null
    for (let i = 0; i < n; i++) {
      const P = (t) => ({ x: sp.a.x + (sp.b.x - sp.a.x) * t, y: sp.a.y + (sp.b.y - sp.a.y) * t, z: sp.a.z + (sp.b.z - sp.a.z) * t })
      const A = P(i / n), B = P((i + 1) / n)
      // distancia a lo largo de este pedacito (aprox: por la proyección sobre el tramo)
      if (acc0 === null) acc0 = distAlong(pts, sp.a)
      const dA = acc0 + (sp.l * i) / n, dB = acc0 + (sp.l * (i + 1)) / n
      const wA = wAt(dA), wB = wAt(dB)
      if (wA < 0.05 && wB < 0.05) continue
      const o = (Q, off) => [Q.x + sp.rx * sd * off, Q.z + sp.rz * sd * off]
      const hull = convexHull2([o(A, hw - 0.3), o(B, hw - 0.3), o(B, hw + wB), o(A, hw + wA)])
      if (hull.length >= 3) (L.joinPolys ||= []).push({ pts: hull, y: (A.y + B.y) / 2 })
      const piece = { ...sp, a: A, b: B, l: sp.l / n }
      const wm = (wA + wB) / 2
      // borde de afuera y baranda corridos con el carril
      const u = from0 ? (dA + dB) / 2 : total - (dA + dB) / 2
      // (el borde de afuera arranca pasada la boca de la calle, si no la cruzaba)
      if (u > open) strip(L, piece, sd * (hw + wm - 0.6), 0.16, 0.045, 0.012, '#e6e3da')
      if (u > open) {
        strip(L, piece, sd * (hw + wm - 0.15), 0.12, 0.55, 0.3, '#b8bec4')
        L.boxes[L.boxes.length - 1].grd = true
      }
      // separación con la autopista: discontinua corta (cada 4 m) hasta que empieza la punta
      if (u < aL - AUX_TAPER && i % 1 === 0 && Math.floor(dA / 4) !== Math.floor(dB / 4))
        L.dashes.push({ x: A.x + sp.rx * sd * (hw - 0.6), y: A.y + 0.07, z: A.z + sp.rz * sd * (hw - 0.6), ry: sp.ry })
    }
  }
}
function distAlong(pts, Q) {
  let acc = 0, best = Infinity, bd = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1]
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1e-6
    const t = Math.max(0, Math.min(1, ((Q.x - a.x) * (b.x - a.x) + (Q.z - a.z) * (b.z - a.z)) / (l * l)))
    const dd = Math.hypot(a.x + (b.x - a.x) * t - Q.x, a.z + (b.z - a.z) * t - Q.z)
    if (dd < best) (best = dd), (bd = acc + t * l)
    acc += l
  }
  return bd
}
// Líneas pintadas de calles que se meten en el asfalto de una autopista/autovía (30/12: en los accesos en diagonal
// el borde y el eje de la calle seguían hasta la esquina y cruzaban los carriles): se sacan los tramos que caen
// dentro (hasta el carril auxiliar, half + AUX_W) y no van paralelos a la autopista
// Tapas y sumideros (30/12, realismo): en cada calle visible (no vías sueltas, peatonales ni ocultas), lejos de las
// esquinas: tapa de inspección redonda de hierro cada ~45 m en el medio de un carril (alternando), y sumidero (rejilla)
// junto al cordón cada ~28 m de los dos lados. Piezas chicas: Chunked las dibuja solo de cerca.
function streetUtilities(L) {
  for (const r of L.roads) {
    if (r.hidden || r.closed || (r.rail && !r.kind) || r.kind === 'peatonal' || !r.half || r.half < 3) continue
    const P = r.pts
    const acc = [0]
    for (let i = 1; i < P.length; i++) acc.push(acc[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z))
    const tot = acc[acc.length - 1]
    if (tot < 30) continue
    let i = 1
    const at = (s) => {
      while (i < P.length - 1 && acc[i] < s) i++
      while (i > 1 && acc[i - 1] > s) i--
      const A = P[i - 1], B = P[i]
      const l = acc[i] - acc[i - 1] || 1
      const u = (s - acc[i - 1]) / l
      const tx = (B.x - A.x) / l, tz = (B.z - A.z) / l
      return { x: A.x + (B.x - A.x) * u, y: A.y + (B.y - A.y) * u, z: A.z + (B.z - A.z) * u, rx: -tz, rz: tx, ry: Math.atan2(tx, tz) }
    }
    const h = (r.key.length * 7 + Math.floor(Math.abs(P[0].x) * 3)) % 13
    const lane = r.half > 7 ? r.half * 0.35 : r.half * 0.5
    let k = 0
    for (let s = 14 + h; s < tot - 14; s += 45, k++) {
      const Q = at(s)
      const off = (k % 2 ? 1 : -1) * lane
      L.cyls.push({ x: Q.x + Q.rx * off, y: Q.y + 0.055, z: Q.z + Q.rz * off, r: 0.34, h: 0.022, color: '#3a3936' })
      L.cyls.push({ x: Q.x + Q.rx * off, y: Q.y + 0.06, z: Q.z + Q.rz * off, r: 0.3, h: 0.02, color: '#4d4b47' })
    }
    for (let s = 9 + (h % 7); s < tot - 9; s += 28)
      for (const sd of [-1, 1]) {
        if (r.oneway && sd < 0 && r.half < 4) continue
        const Q = at(s + sd * 3)
        const o = sd * (r.half - 0.32)
        L.boxes.push({ x: Q.x + Q.rx * o, y: Q.y + 0.055, z: Q.z + Q.rz * o, w: 0.42, d: 0.85, h: 0.02, ry: Q.ry, color: '#2c2b29', keep: true })
        L.boxes.push({ x: Q.x + Q.rx * o, y: Q.y + 0.06, z: Q.z + Q.rz * o, w: 0.32, d: 0.74, h: 0.02, ry: Q.ry, color: '#121212', keep: true })
      }
  }
}

function clipLinesOnHighways(L) {
  const G = new Map()
  const C = 32
  for (const r of L.roads || []) {
    if (r.kind !== 'autopista' && r.kind !== 'autovia') continue
    for (let i = 0; i < r.pts.length - 1; i++) {
      const A = r.pts[i], B = r.pts[i + 1]
      const sg = { A, B, half: r.half + AUX_W }
      for (let cx = Math.floor((Math.min(A.x, B.x) - 20) / C); cx <= Math.floor((Math.max(A.x, B.x) + 20) / C); cx++)
        for (let cz = Math.floor((Math.min(A.z, B.z) - 20) / C); cz <= Math.floor((Math.max(A.z, B.z) + 20) / C); cz++) {
          const k = cx * 100003 + cz
          if (!G.has(k)) G.set(k, [])
          G.get(k).push(sg)
        }
    }
  }
  if (!G.size) return
  // ¿(x,z,y) dentro de una autopista con rumbo distinto (|cos| < 0,97)? → true
  const onHwy = (x, z, y, tx, tz) => {
    for (const sg of G.get(Math.floor(x / C) * 100003 + Math.floor(z / C)) || []) {
      const dx = sg.B.x - sg.A.x, dz = sg.B.z - sg.A.z
      const l2 = dx * dx + dz * dz || 1
      const t = Math.max(0, Math.min(1, ((x - sg.A.x) * dx + (z - sg.A.z) * dz) / l2))
      const px = sg.A.x + dx * t, pz = sg.A.z + dz * t
      if (Math.hypot(x - px, z - pz) > sg.half) continue
      if (Math.abs(sg.A.y + (sg.B.y - sg.A.y) * t - y) > 1.5) continue
      const l = Math.sqrt(l2)
      if (Math.abs((dx * tx + dz * tz) / l) < 0.97) return true
    }
    return false
  }
  const isLine = (b) => (b.color === '#e6e3da' || b.color === '#f1d25a' || b.color === '#ffffff') && b.h <= 0.05 && Math.min(b.w, b.d) <= 0.25 && !b.keep
  const out = []
  for (const b of L.boxes) {
    if (!isLine(b)) {
      out.push(b)
      continue
    }
    const alongD = b.d >= b.w
    const len = alongD ? b.d : b.w
    const ux = alongD ? Math.sin(b.ry || 0) : Math.cos(b.ry || 0)
    const uz = alongD ? Math.cos(b.ry || 0) : -Math.sin(b.ry || 0)
    const n = Math.max(1, Math.round(len / 1.5))
    const keep = []
    for (let i = 0; i < n; i++) {
      const t = -len / 2 + (i + 0.5) * (len / n)
      keep.push(!onHwy(b.x + ux * t, b.z + uz * t, b.y, ux, uz))
    }
    if (keep.every(Boolean)) {
      out.push(b)
      continue
    }
    let i = 0
    while (i < n) {
      if (!keep[i]) { i++; continue }
      let j = i
      while (j < n && keep[j]) j++
      const a = -len / 2 + (i * len) / n, c = -len / 2 + (j * len) / n
      const m = (a + c) / 2
      out.push({ ...b, x: b.x + ux * m, z: b.z + uz * m, ...(alongD ? { d: c - a } : { w: c - a }) })
      i = j
    }
  }
  L.boxes = out
  L.dashes = (L.dashes || []).filter((d) => !onHwy(d.x, d.z, d.y, Math.sin(d.ry || 0), Math.cos(d.ry || 0)))
}

function addHighway(L, pts, hw, kind, t0 = 2, t1 = 2) {
  const H = HW[kind]
  const total = pathLen(pts)
  const lw = (hw - H.med - 0.8) / H.n
  // t0/t1: número (corte igual para todo) o { med, side: { −1, 1 }, all } (acceso: separador entero, borde por lado)
  const T0 = typeof t0 === 'number' ? { med: t0, side: { '-1': t0, 1: t0 }, all: t0 } : t0
  const T1 = typeof t1 === 'number' ? { med: t1, side: { '-1': t1, 1: t1 }, all: t1 } : t1
  if (total < T0.med + T1.med + 0.5) return
  const out = spans(pts, T0.med, total - T1.med).out
  for (const sp of out) {
    if (kind === 'autopista') {
      strip(L, sp, 0, 0.7, 0.04, 0.5, '#c9c5bc')
      strip(L, sp, 0, 0.35, 0.54, 0.45, '#d6d2c9')
    } else {
      strip(L, sp, 0, H.med * 2, 0.04, 0.22, '#d1ccc0')
      strip(L, sp, 0, H.med * 2 - 0.4, 0.26, 0.04, '#5f8f4a')
    }
    for (const sd of [-1, 1]) strip(L, sp, sd * (H.med + 0.3), 0.14, 0.045, 0.012, '#f1d25a')
  }
  for (const sd of [-1, 1]) {
    let a0 = T0.side[sd]
    let a1 = T1.side[sd]
    // Carril auxiliar (30/12, "los autos no salen directo a la autopista, siempre tienen un carril adicional que
    // después se termina"): del lado de la calle, de la boca hasta AUX_LEN, con la punta en diagonal (AUX_TAPER);
    // el borde y la baranda de siempre arrancan después
    for (const [T, from0] of [[T0, true], [T1, false]]) {
      if (!T.acc?.[sd]) continue
      const aL = auxLen(total)
      if (aL < 40) continue
      auxLane(L, pts, total, hw, sd, from0, from0 ? a0 : a1, aL)
      if (from0) a0 = Math.max(a0, aL)
      else a1 = Math.max(a1, aL)
    }
    // Acceso de una calle (30/12, "ese tipo de unión es el que falla"): donde se abre el borde, línea discontinua de
    // incorporación (corta, cada 4 m) siguiendo el borde de la autopista
    for (const [T, a, from0] of [[t0, a0, true], [t1, a1, false]]) {
      if (typeof T !== 'object' || a < 4 || a >= total) continue
      for (const sp of spans(pts, from0 ? 0.5 : total - a, from0 ? a : total - 0.5).out)
        for (let d = 1; d < sp.l; d += 4) {
          const t = d / sp.l
          L.dashes.push({ x: sp.a.x + (sp.b.x - sp.a.x) * t + sp.rx * sd * (hw - 0.6), y: sp.a.y + (sp.b.y - sp.a.y) * t + 0.07, z: sp.a.z + (sp.b.z - sp.a.z) * t + sp.rz * sd * (hw - 0.6), ry: sp.ry })
        }
    }
    if (total < a0 + a1 + 1) continue
    for (const sp of spans(pts, a0, total - a1).out) {
      strip(L, sp, sd * (hw - 0.6), 0.16, 0.045, 0.012, '#e6e3da')
      // Guardarraíl en paños de ≤ 8 m (grd: las rampas de las estaciones de servicio lo cortan donde entran)
      const n = Math.max(1, Math.ceil(sp.l / 8))
      for (let i = 0; i < n; i++) {
        const P = (t) => ({ x: sp.a.x + (sp.b.x - sp.a.x) * t, y: sp.a.y + (sp.b.y - sp.a.y) * t, z: sp.a.z + (sp.b.z - sp.a.z) * t })
        strip(L, { ...sp, a: P(i / n), b: P((i + 1) / n), l: sp.l / n }, sd * (hw - 0.15), 0.12, 0.55, 0.3, '#b8bec4')
        L.boxes[L.boxes.length - 1].grd = true
      }
    }
  }
  for (const sd of [-1, 1]) for (let k = 1; k < H.n; k++) dashedAt(L, pts, sd * (H.med + 0.8 + lw * k), Math.max(T0.med, T0.side[sd]) + (T0.all ? 2 : 0), 9, Math.max(T1.med, T1.side[sd]) + (T1.all ? 2 : 0))
  // Luces en el medio (autopista) o árboles en el cantero (autovía)
  let next = 10
  let acc = 0
  for (const sp of out) {
    while (next < acc + sp.l) {
      const t = (next - acc) / sp.l
      const x = sp.a.x + (sp.b.x - sp.a.x) * t
      const z = sp.a.z + (sp.b.z - sp.a.z) * t
      const y = sp.a.y + (sp.b.y - sp.a.y) * t
      if (kind === 'autopista') {
        L.boxes.push({ x, y: y + 1, z, w: 0.25, d: 0.25, h: 10, ry: sp.ry, color: '#8a9096', keep: true })
        for (const sd of [-1, 1]) {
          L.boxes.push({ x: x + sp.rx * 1.6 * sd, y: y + 10.8, z: z + sp.rz * 1.6 * sd, w: 3.4, d: 0.15, h: 0.15, ry: sp.ry + Math.PI / 2, color: '#8a9096', keep: true })
          // Luminaria LED al final del brazo (geometría lampLED: cabeza a 2,25 m adelante y 8,98 m arriba del origen)
          L.lamps.push({ x: x + sp.rx * (3.2 - 2.25) * sd, y: y + 10.75 - 8.98, z: z + sp.rz * (3.2 - 2.25) * sd, bare: true, led: true, ry: Math.atan2(sp.rx * sd, sp.rz * sd) })
        }
        next += 45
      } else {
        L.trees.push({ x, y: y + 0.26, z, s: 0.6, color: pick(mulberry32(Math.round(x * 7 + z)), STREET_TREE), kind: 'redondo' })
        next += 14
      }
    }
    acc += sp.l
  }
}

// Caja larga a lo largo de un tramo, corrida "off" hacia un costado
function strip(L, sp, off, w, y, h, color) {
  const mx = (sp.a.x + sp.b.x) / 2 + sp.rx * off
  const mz = (sp.a.z + sp.b.z) / 2 + sp.rz * off
  // En pendiente (rampas, lomas) la pieza se inclina con la calle (si no, quedaba en escalones: una punta enterrada y la otra en el aire)
  const hl = Math.hypot(sp.b.x - sp.a.x, sp.b.z - sp.a.z) || sp.l
  const dy = sp.b.y - sp.a.y
  const tilt = Math.abs(dy) > 0.02 ? -Math.atan2(dy, hl) : 0
  const by = (sp.a.y + sp.b.y) / 2 + y
  L.boxes.push({ x: mx, y: by, z: mz, w, d: tilt ? Math.hypot(hl, dy) : sp.l, h, ry: sp.ry, ...(tilt ? { rx: tilt } : {}), color, keep: true })
}

// Catenaria: postes a un costado y cable sobre cada vía
let CAT_KEY = null
let CAT_N = 0
function catenary(L, segs, side, wires, every) {
  let next = 0
  let acc = 0
  for (const sp of segs) {
    while (next <= acc + sp.l) {
      const t = (next - acc) / sp.l
      const x = sp.a.x + (sp.b.x - sp.a.x) * t
      const z = sp.a.z + (sp.b.z - sp.a.z) * t
      const y = sp.a.y + (sp.b.y - sp.a.y) * t
      for (const sd of side) {
        const cat = ++CAT_N
        L.boxes.push({ x: x + sp.rx * sd, y, z: z + sp.rz * sd, w: 0.22, d: 0.22, h: 6.6, ry: sp.ry, color: '#4a4f55', cat, catPole: true, catKey: CAT_KEY })
        // Poste entre las vías (en el cantero): brazo para los dos lados; poste al costado: brazo hacia adentro
        if (Math.abs(sd) < Math.min(...wires.map(Math.abs))) {
          const span = Math.max(...wires.map(Math.abs)) * 2 + 0.4
          L.boxes.push({ x: x + sp.rx * sd, y: y + 6.3, z: z + sp.rz * sd, w: span, d: 0.1, h: 0.1, ry: sp.ry, color: '#4a4f55', cat })
        } else {
          const reach = Math.abs(sd) - Math.min(...wires.map(Math.abs)) + 0.4
          L.boxes.push({ x: x + sp.rx * (sd - Math.sign(sd) * reach / 2), y: y + 6.3, z: z + sp.rz * (sd - Math.sign(sd) * reach / 2), w: reach, d: 0.1, h: 0.1, ry: sp.ry, color: '#4a4f55', cat })
        }
      }
      next += every
    }
    for (const o of wires) strip(L, sp, o, 0.05, 6.1, 0.05, '#2b2b2b'), (L.boxes[L.boxes.length - 1].catW = true)
    acc += sp.l
  }
}

const RAIL = '#8a8d91'

// Vía de tren (doble, con durmientes y catenaria) o de tranvía sobre pasto
// Cochera central de tranvías junto a una vía (≤ 60 m): la vía se parte ahí y sale un ramal que entra a la cochera
// (doble vía, termina adentro: los tranvías entran, esperan y vuelven a salir). addTramJunctions hace las curvas del desvío.
function slicePts(pts, a, b) {
  const out = []
  let acc = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const A = pts[i]
    const B = pts[i + 1]
    const l = len(A, B)
    const r0 = acc
    acc += l
    if (l < 1e-6 || acc < a || r0 > b) continue
    const P = (t) => ({ x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t, z: A.z + (B.z - A.z) * t })
    if (!out.length) out.push(P(Math.max(0, (a - r0) / l)))
    if (acc <= b) out.push({ ...B })
    else {
      out.push(P((b - r0) / l))
      break
    }
  }
  return out
}
function addTramDepots(L, doc) {
  const { tracks } = L.tramNet
  for (const [id, p] of Object.entries(doc.places || {})) {
    if (p.type !== 'tranvia' || (p.variant || 'central') !== 'central') continue
    const { d } = sizeOf(p)
    const T = placeFrame(p)
    const y = p.y || 0
    const F = { ...T.W(0, d / 2 + 0.5), y }
    // Punto más cercano de alguna vía de tranvía (sobre su eje)
    let best = null
    tracks.forEach((t, ti) => {
      let acc = 0
      for (let i = 1; i < t.pts.length; i++) {
        const A = t.pts[i - 1]
        const B = t.pts[i]
        const l = len(A, B)
        if (l < 1e-6) continue
        const u = Math.max(0, Math.min(1, ((F.x - A.x) * (B.x - A.x) + (F.z - A.z) * (B.z - A.z)) / (l * l)))
        const qx = A.x + (B.x - A.x) * u
        const qz = A.z + (B.z - A.z) * u
        const dd = Math.hypot(F.x - qx, F.z - qz)
        if (dd < 60 && (!best || dd < best.dd)) best = { dd, ti, s: acc + l * u }
        acc += l
      }
    })
    if (!best) continue
    const t = tracks[best.ti]
    const total = pathLen(t.pts)
    const CUT = 9
    const sMin = t.cuts[0] + CUT + 2
    const sMax = total - t.cuts[1] - CUT - 2
    if (sMax <= sMin) continue
    const sp = Math.max(sMin, Math.min(sMax, best.s))
    const node = `dep:${id}`
    const S = pointOnPath(t.pts, sp)
    // La vía se parte en dos en el desvío
    tracks[best.ti] = { ...t, key: t.key + '#1', b: node, pts: slicePts(t.pts, 0, sp), cuts: [t.cuts[0], CUT] }
    tracks.push({ ...t, key: t.key + '#2', a: node, pts: slicePts(t.pts, sp, total), cuts: [CUT, t.cuts[1]] })
    // Ramal: del eje de la vía, curvando, hasta la puerta y adentro hasta el fondo
    const I = { ...T.W(0, -d / 2 + 4), y }
    const D = Math.hypot(F.x - S.x, F.z - S.z)
    const C = T.W(0, d / 2 + Math.min(D * 0.6, 14))
    const spur = []
    const n = Math.max(4, Math.ceil(D / 1.5))
    for (let k = 0; k <= n; k++) {
      const q = k / n
      const a = (1 - q) * (1 - q)
      const b = 2 * (1 - q) * q
      const c = q * q
      spur.push({ x: a * S.x + b * C.x + c * F.x, y: S.y + (y - S.y) * q, z: a * S.z + b * C.z + c * F.z })
    }
    spur.push(I)
    const spurT = { key: `dep|${id}`, a: node, b: `depEnd:${id}`, pts: spur, cuts: [CUT, 0], off: 1.6, lane: true }
    tracks.push(spurT)
    // Rieles del ramal (desde donde termina la curva del desvío hasta el fondo de la cochera)
    for (const sg of spans(spur, CUT, pathLen(spur)).out)
      for (const o of [-1.6, 1.6]) {
        strip(L, sg, o, 2.4, 0.035, 0.03, '#9b968c')
        for (const r of [-0.72, 0.72]) strip(L, sg, o + r, 0.16, 0.065, 0.05, '#c9ced3')
      }
  }
}
function pointOnPath(pts, d) {
  let acc = 0
  for (let i = 1; i < pts.length; i++) {
    const l = len(pts[i - 1], pts[i])
    if (acc + l >= d) {
      const u = l ? (d - acc) / l : 0
      const A = pts[i - 1]
      const B = pts[i]
      return { x: A.x + (B.x - A.x) * u, y: A.y + (B.y - A.y) * u, z: A.z + (B.z - A.z) * u }
    }
    acc += l
  }
  return { ...pts[pts.length - 1] }
}

// Paragolpes de fin de vía (u = hacia donde se termina la vía; mira hacia el que viene)
function bufferStop(L, P, u, kind) {
  const T = placeFrame({ x: P.x, z: P.z, ry: Math.atan2(-u.x, -u.z) })
  const y = P.y
  const B = (lx, lz, w, d, by, h, color) => L.boxes.push({ ...T.box(lx, lz, w, d, by, h, color), keep: true })
  const stripes = (w, lz, by, h, n) => {
    for (let k = 0; k < n; k++) B(-w / 2 + (w / n) * (k + 0.5), lz, w / n, 0.22, by, h, k % 2 ? '#f4f1ea' : '#c8201e')
  }
  if (kind === 'tren') {
    // Tope de tren: caballete de acero con dos topes, viga a rayas, montículo de balasto atrás y luz roja
    B(0, -2.4, 3.4, 3.6, y, 0.7, '#7d7368')
    for (const sx of [-0.9, 0.9]) {
      B(sx, -0.1, 0.3, 0.3, y, 1.4, '#3b3f44')
      B(sx, -1.1, 0.25, 1.9, y, 0.25, '#3b3f44')
      L.cyls.push({ ...T.W(sx, 0), y: y + 1.05, r: 0.22, h: 0.55, rx: Math.PI / 2, ry: T.ry, color: '#2c2f33', keep: true })
      L.cyls.push({ ...T.W(sx, 0.55), y: y + 1.05, r: 0.26, h: 0.06, rx: Math.PI / 2, ry: T.ry, color: '#d9d9d9', keep: true })
    }
    stripes(3.2, 0.02, y + 1.35, 0.45, 8)
    B(0, -0.1, 0.12, 0.12, y + 1.8, 0.9, '#3b3f44')
    B(0, 0, 0.45, 0.06, y + 2.5, 0.45, '#e01b1b')
  } else {
    // Tope de tranvía: pórtico bajo de acero con franja roja y blanca y faro rojo
    for (const sx of [-0.85, 0.85]) {
      B(sx, 0, 0.14, 0.14, y, 1.15, '#2f3337')
      B(sx, -0.6, 0.12, 1.2, y, 0.12, '#2f3337')
    }
    stripes(1.9, 0.02, y + 0.7, 0.32, 6)
    B(0, 0, 0.1, 0.1, y + 1.02, 0.35, '#2f3337')
    B(0, 0.04, 0.26, 0.12, y + 1.3, 0.26, '#ff2a1a')
  }
}

// Esquinas de tranvía: rieles curvos de cada carril que llega a cada carril que sale (doblar o seguir derecho); los tranvías los siguen (L.tramNet.links)
function addTramJunctions(L) {
  const { tracks, links } = L.tramNet
  const pointAt = (pts, d) => {
    let acc = 0
    for (let i = 1; i < pts.length; i++) {
      const l = len(pts[i - 1], pts[i])
      if (acc + l >= d || i === pts.length - 1) {
        const u = l ? Math.max(0, Math.min(1, (d - acc) / l)) : 0
        const A = pts[i - 1]
        const B = pts[i]
        return { x: A.x + (B.x - A.x) * u, y: A.y + (B.y - A.y) * u, z: A.z + (B.z - A.z) * u, tx: (B.x - A.x) / (l || 1), tz: (B.z - A.z) / (l || 1) }
      }
      acc += l
    }
    return { ...pts[0], tx: 0, tz: 1 }
  }
  const at = {}
  tracks.forEach((t, ti) => {
    const total = pathLen(t.pts)
    t.total = total
    for (const e of [0, 1]) {
      const c = t.cuts[e]
      if (total < c * 2 + 2) continue
      const P = pointAt(t.pts, e ? total - c : c)
      // u = hacia la esquina
      const u = e ? { x: P.tx, z: P.tz } : { x: -P.tx, z: -P.tz }
      ;(at[e ? t.b : t.a] ||= []).push({ ti, e, P, u, o: t.off, lane: t.lane })
    }
  })
  // Lugar para doblar (28/12, captura 23:37: bulevar borde de manzana corrido 9 m → su punta quedaba al lado de donde
  // empezaba la vía de la calle que cruza y la curva tenía que volver para atrás = no se dibujaba): en cada esquina, la
  // vía corta sus rieles al menos 5 m más allá de donde quedan las puntas de las otras (medido a lo largo de ella).
  for (const [node, list] of Object.entries(at)) {
    if (list.length < 2) continue
    const ends = list.map((I) => {
      const t = tracks[I.ti]
      return I.e ? t.pts[t.pts.length - 1] : t.pts[0]
    })
    list.forEach((I, k) => {
      const t = tracks[I.ti]
      const N0 = ends[k]
      let need = 0
      for (const J of list) {
        if (J === I || J.ti === I.ti) continue
        // −u = alejándose de la esquina por esta vía
        need = Math.max(need, (J.P.x - N0.x) * -I.u.x + (J.P.z - N0.z) * -I.u.z + 5)
      }
      const c = Math.min(need, t.total * 0.45)
      if (c <= t.cuts[I.e] + 0.5) return
      t.cuts = [...t.cuts]
      t.cuts[I.e] = c
      const P = pointAt(t.pts, I.e ? t.total - c : c)
      I.P = P
      I.u = I.e ? { x: P.tx, z: P.tz } : { x: -P.tx, z: -P.tz }
    })
  }
  for (const list of Object.values(at)) {
    if (list.length < 2) {
      // Fin de la vía: un paragolpes en cada carril
      for (const I of list) for (const sd of [-1, 1]) bufferStop(L, { x: I.P.x - I.u.x * 0.4 - I.u.z * I.o * sd, y: I.P.y, z: I.P.z - I.u.z * 0.4 + I.u.x * I.o * sd }, I.u, 'tranvia')
      continue
    }
    // Radio de giro posible de I a J (28/12, captura 23:21: en una esquina con muchas vías salían curvas con rulos):
    // la curva tiene que doblar con el cruce de las dos rectas ADELANTE de las dos puntas y con radio ≥ 4 m (las esquinas comunes doblan con ~7 m). Si una vía
    // no tiene ninguna así, se queda con la de radio mayor (que no quede sin salida).
    const radius = (I, J) => {
      const v = { x: -J.u.x, z: -J.u.z }
      const dot = I.u.x * v.x + I.u.z * v.z
      if (dot < -0.55) return -1
      const cr = I.u.x * v.z - I.u.z * v.x
      if (Math.abs(cr) < 0.08) return dot > 0 ? 999 : -1
      const wx = J.P.x - I.P.x
      const wz = J.P.z - I.P.z
      const sP = (wx * v.z - wz * v.x) / cr
      const tP = (I.u.x * wz - I.u.z * wx) / cr
      if (sP < -1 || tP < -1) return 0
      const th = Math.acos(Math.max(-1, Math.min(1, dot)))
      return Math.max(0, Math.min(sP, tP)) / Math.tan(th / 2)
    }
    const bestR = new Map(list.map((I) => [I, Math.max(...list.filter((J) => J !== I && J.ti !== I.ti).map((J) => radius(I, J)))]))
    for (const I of list)
      for (const J of list) {
        if (I === J || I.ti === J.ti) continue
        const v = { x: -J.u.x, z: -J.u.z }
        if (I.u.x * v.x + I.u.z * v.z < -0.55) continue // casi media vuelta: no
        const rIJ = radius(I, J)
        if (rIJ < 4 && rIJ < bestR.get(I)) continue
        // Carril de la derecha según hacia dónde se va
        const S = { x: I.P.x - I.u.z * I.o, y: I.P.y, z: I.P.z + I.u.x * I.o }
        const E = { x: J.P.x - v.z * J.o, y: J.P.y, z: J.P.z + v.x * J.o }
        const cr = I.u.x * v.z - I.u.z * v.x
        let C
        const dSE = Math.hypot(E.x - S.x, E.z - S.z)
        if (Math.abs(cr) < 0.08) C = { x: (S.x + E.x) / 2, z: (S.z + E.z) / 2 }
        else {
          // Donde se cruzan las dos rectas (S + s·u = E − t·v)
          const wx = E.x - S.x
          const wz = E.z - S.z
          const sPar = (wx * v.z - wz * v.x) / cr
          const sc = Math.max(0.5, Math.min(dSE * 1.2, sPar))
          C = { x: S.x + I.u.x * sc, z: S.z + I.u.z * sc }
        }
        const n = Math.max(3, Math.ceil(dSE / 1.2))
        const pts = []
        for (let k = 0; k <= n; k++) {
          const t = k / n
          const a = (1 - t) * (1 - t)
          const b = 2 * (1 - t) * t
          const c = t * t
          pts.push({ x: a * S.x + b * C.x + c * E.x, y: S.y + (E.y - S.y) * t, z: a * S.z + b * C.z + c * E.z })
        }
        // Altura: la del piso que hay abajo (la vía más cercana a cada punto). Si la esquina es elevada o hay rampa,
        // la recta entre las dos puntas quedaba metida debajo del piso
        for (const q of pts) {
            let best = null
            for (const tr of [tracks[I.ti], tracks[J.ti]])
              for (let m = 1; m < tr.pts.length; m++) {
                const A = tr.pts[m - 1]
                const B = tr.pts[m]
                const ex = B.x - A.x
                const ez = B.z - A.z
                const l2 = ex * ex + ez * ez || 1
                const u0 = ((q.x - A.x) * ex + (q.z - A.z) * ez) / l2
                // Pasada la punta de esa vía no hay piso de ella (si no, la curva que sale de un puente seguía a la
                // altura del puente por encima de la calle: rieles en el aire, 28/12 captura 23:21)
                if ((m === 1 && u0 < 0) || (m === tr.pts.length - 1 && u0 > 1)) continue
                const u = Math.max(0, Math.min(1, u0))
                const dd = Math.hypot(q.x - A.x - ex * u, q.z - A.z - ez * u)
                const y = A.y + (B.y - A.y) * u
                // Donde se pisan dos pisos (en el codo), manda el de arriba
                if (!best || (dd < 3.6 && (best.dd >= 3.6 || y > best.y)) || (best.dd >= 3.6 && dd < best.dd)) best = { dd, y }
              }
            if (best && best.dd < 6) q.y = best.y
          }
        links.push({ i: I.ti, ei: I.e, j: J.ti, ej: J.e, pts })
        for (const sp of spans(pts, 0, pathLen(pts)).out) {
          if (I.lane) strip(L, sp, 0, 2.4, 0.035, 0.03, '#9b968c')
          for (const r of [-0.72, 0.72]) strip(L, sp, r, 0.16, 0.065, 0.05, '#c9ced3')
        }
      }
  }
}

function addRailTrack(L, pts, kind, c0 = 0, c1 = 0, off = 0, noCat = false) {
  const tren = kind === 'tren'
  const { out } = spans(pts, c0, pathLen(pts) - c1)
  const tracks = off ? [-off, off] : tren ? [-2.2, 2.2] : [-1.6, 1.6]
  for (const sp of out) {
    for (const o of tracks) {
      // El tranvía va con rieles al ras (cruza calles sin escalón); el tren, sobre durmientes
      for (const r of [-0.72, 0.72]) strip(L, sp, o + r, tren ? 0.12 : 0.14, tren ? 0.3 : 0.06, tren ? 0.16 : 0.05, tren ? RAIL : '#6f7276')
      if (!tren) continue
      const step = 1.3
      for (let d = step / 2; d < sp.l; d += step) {
        const t = d / sp.l
        L.boxes.push({
          x: sp.a.x + (sp.b.x - sp.a.x) * t + sp.rx * o,
          y: sp.a.y + (sp.b.y - sp.a.y) * t + 0.12,
          z: sp.a.z + (sp.b.z - sp.a.z) * t + sp.rz * o,
          w: 2.6,
          d: 0.26,
          h: 0.18,
          ry: sp.ry,
          color: '#5b4636',
        })
      }
    }
  }
  if (!noCat) catenary(L, out, off ? [-off - 2.4, off + 2.4] : tren ? [-4.6, 4.6] : [-3.8, 3.8], tracks, tren ? 45 : 40)
}

const LANES = {
  bus: { color: '#a8433a', text: 'BUS', bg: '#c62828' },
  emergencia: { color: '#2f5f9e', text: 'POLICÍA · AMBULANCIA', bg: '#1e4f9a' },
  busEmergencia: { color: '#a8433a', text: 'BUS · POLICÍA · AMBULANCIA', bg: '#8e2a2a', edge: '#2f5f9e' },
  bici: { color: '#3f8f4f', text: 'BICISENDA', bg: '#2e7d32' },
  // Taxi: ocre con cartel amarillo y letras negras (como los taxis de Buenos Aires); combinados: borde amarillo
  taxi: { color: '#b38f1f', text: 'TAXI', bg: '#f2c200', fg: '#111111' },
  busTaxi: { color: '#a8433a', text: 'BUS · TAXI', bg: '#c62828', edge: '#e0b020' },
  taxiEmergencia: { color: '#b38f1f', text: 'TAXI · POLICÍA · AMBULANCIA', bg: '#1e4f9a', edge: '#2f5f9e' },
  publico: { color: '#a8433a', text: 'BUS · TAXI · EMERGENCIAS', bg: '#8e2a2a', edge: '#e0b020' },
}

// Carriles especiales sobre una calle
function addLane(L, pts, half, lane, midPoles = false) {
  const total = pathLen(pts)
  const cut = half + 1
  if (total < cut * 2 + 4) return
  const { out } = spans(pts, cut, total - cut)
  if (lane === 'tranvia') {
    // Franja de adoquín gris claro con dos rieles de acero por sentido (como en Praga)
    for (const sp of out)
      for (const o of [-half / 2, half / 2]) {
        strip(L, sp, o, 2.4, 0.035, 0.03, '#9b968c')
        for (const r of [-0.72, 0.72]) strip(L, sp, o + r, 0.16, 0.065, 0.05, '#c9ced3')
      }
    // En avenida los postes van en el medio, entre las dos vías (al costado caían en el carril de los autos)
    catenary(L, out, midPoles ? [0.01] : [half + 0.9], [-half / 2, half / 2], 35)
    return
  }
  if (lane === 'tren') {
    // Tren por la calle: balasto y dos vías, con durmientes
    for (const sp of out)
      for (const o of [-half / 2, half / 2]) {
        strip(L, sp, o, 3.2, 0.05, 0.03, '#857b6f')
        for (const r of [-0.72, 0.72]) strip(L, sp, o + r, 0.16, 0.09, 0.08, '#c9ced3')
      }
    return
  }
  const T = LANES[lane]
  if (!T) return
  for (const sp of out) {
    for (const sd of [-1, 1]) {
      strip(L, sp, sd * (half - 1.7), 3.1, 0.045, 0.02, T.color)
      strip(L, sp, sd * (half - 3.35), 0.22, 0.05, 0.02, T.edge || '#f2f0e8')
    }
  }
  // Cartel en cada punta, sobre la vereda
  for (const [sp, at] of [[out[0], 'a'], [out[out.length - 1], 'b']]) {
    const p = sp[at]
    const sd = at === 'a' ? 1 : -1
    const x = p.x + sp.rx * sd * (half + 1)
    const z = p.z + sp.rz * sd * (half + 1)
    L.boxes.push({ x, y: p.y + SIDEWALK_H, z, w: 0.12, d: 0.12, h: 3, ry: sp.ry, color: '#555' })
    L.signs.push({ x, y: p.y + SIDEWALK_H + 2.6, z, ry: sp.ry + (at === 'a' ? Math.PI : 0), w: Math.min(T.text.length * 0.32, 7), h: 0.7, text: T.text, bg: T.bg, fg: T.fg || '#ffffff' })
  }
}

// Senda peatonal en cada calle que llega a un cruce; semáforos en cruces grandes
// Cartel de paso de peatones (chapa azul europea con el peatón) en la vereda, mirando a los autos que llegan
function pedSign(L, x, y, z, face) {
  L.boxes.push({ x, y, z, w: 0.08, d: 0.08, h: 2.82, ry: face, color: '#8a8f94' })
  // Van aparte (L.pedSigns, CityView PedSigns = instanciados): son miles
  ;(L.pedSigns ||= []).push({ x: x + Math.sin(face) * 0.07, y: y + 2.1 + 0.375, z: z + Math.cos(face) * 0.07, ry: face })
}
// Un cartel a cada lado de la senda (a la derecha de cada sentido)
function pedSigns(L, cx, cy, cz, dx, dz, half) {
  const rx = dz
  const rz = -dx
  const o = half + 1.1
  const y = cy + SIDEWALK_H
  pedSign(L, cx - rx * o + dx * 1.9, y, cz - rz * o + dz * 1.9, Math.atan2(dx, dz))
  pedSign(L, cx + rx * o - dx * 1.9, y, cz + rz * o - dz * 1.9, Math.atan2(-dx, -dz))
}
function addCrossings(L, ends, half0, nodeEra, nodeR = {}, userLights = []) {
  const deg = {}
  for (const e of ends) deg[e.node] = (deg[e.node] || 0) + 1
  const usedLight = new Set()
  for (const { node, p, q: q0, hw, merge, bridge, len, path: path0 } of ends) {
    const path = bridge || path0
    const half = hw || half0
    let q = q0
    const big = Math.max(half, nodeR[node] || half)
    // Esquina con semáforo puesto a mano (a < ancho del cruce + 16 m): senda siempre, de cualquier época
    const mine = userLights.filter((u) => Math.hypot(u.x - p.x, u.z - p.z) < big + 16)
    for (const u of mine) usedLight.add(u)
    const forced = mine.length > 0 && deg[node] >= 2
    if (!q || (deg[node] < 3 && !forced) || merge) continue
    // Puente: rumbo de los primeros metros; senda solo si el tablero ahí sigue a nivel (si ya sube, solo semáforo)
    let flatBridge = true
    if (bridge) {
      const bg = Math.max(half, nodeR[node] || half) + 2.6
      let acc = 0
      for (let i = 1; i < bridge.length; i++) {
        const l0 = Math.hypot(bridge[i].x - bridge[i - 1].x, bridge[i].z - bridge[i - 1].z)
        if (acc + l0 >= bg + 3) {
          q = bridge[i]
          const t = Math.max(0, Math.min(1, (bg + 3 - acc) / (l0 || 1)))
          flatBridge = Math.abs((bridge[i - 1].y ?? 0) + ((bridge[i].y ?? 0) - (bridge[i - 1].y ?? 0)) * t - p.y) < 0.35
          break
        }
        acc += l0
      }
    }
    let dx = q.x - p.x
    let dz = q.z - p.z
    const l = Math.hypot(dx, dz) || 1
    // Largo real de la cuadra (antes la distancia al 2.º punto: en calles muestreadas por la pendiente no había sendas)
    if ((len ?? l) < (forced ? big + 7 : big * 2 + 8)) continue
    dx /= l
    dz /= l
    const rx = dz
    const rz = -dx
    const ry = Math.atan2(dx, dz)
    const at = big + 2.6
    // Altura de la calle donde va la senda (en esquinas con las puntas levantadas la calle está más alta que el nodo)
    let y = p.y + 0.05
    if (path) {
      let acc = 0
      for (let i = 1; i < path.length; i++) {
        const l0 = Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z)
        if (acc + l0 >= at) {
          const t = Math.max(0, Math.min(1, (at - acc) / (l0 || 1)))
          y = Math.max(p.y, (path[i - 1].y ?? 0) + ((path[i].y ?? 0) - (path[i - 1].y ?? 0)) * t) + 0.05
          break
        }
        acc += l0
      }
    }
    if (flatBridge)
    for (let o = -half + 0.7; o <= half - 0.6; o += 1.1) {
      L.boxes.push({ x: p.x + dx * at + rx * o, y, z: p.z + dz * at + rz * o, w: 0.55, d: 3.2, h: 0.03, ry, color: '#f2f0e8' })
    }
    // Recorrido de la gente: de vereda a vereda por la senda (People cruza solo por acá)
    {
      const cx = p.x + dx * at
      const cz = p.z + dz * at
      const o = half + 1.4
      ;(L.crossWalks ||= []).push([{ x: cx - rx * o, y: y + 0.12, z: cz - rz * o }, { x: cx + rx * o, y: y + 0.12, z: cz + rz * o }])
    }
    if (flatBridge) pedSigns(L, p.x + dx * at, p.y, p.z + dz * at, dx, dz, half)
    // Línea de frenado del lado que llega al cruce
    if (flatBridge) L.boxes.push({ x: p.x + dx * (at + 2.2) + rx * half * 0.5, y, z: p.z + dz * (at + 2.2) + rz * half * 0.5, w: half - 0.4, d: 0.35, h: 0.03, ry, color: '#f2f0e8' })
    if (forced) (L.lightNodes ||= {})[node] = true
    if (deg[node] >= 4 && !forced) {
      ;(L.lightNodes ||= {})[node] = true
      // Semáforo en la esquina derecha de quien llega; el brazo cruza hacia el medio de la calle
      const era = nodeEra?.[node]
      const sx = p.x + dx * (big + 0.8) + rx * (half + 1.2)
      const sz = p.z + dz * (big + 0.8) + rz * (half + 1.2)
      const sy = p.y + SIDEWALK_H
      const arm = trafficPost(L, sx, sy, sz, ry, -rx, -rz, era)
      const face = ry + Math.PI
      if (arm) trafficHead(L, sx - rx * (arm - 0.3), sy + 3.15, sz - rz * (arm - 0.3), face, false, era)
      // Siempre una luz más chica sobre el poste, a la altura de la vista
      trafficHead(L, sx + dx * 0.32, sy + (arm ? 2.2 : 3.0), sz + dz * 0.32, face, !!arm, era)
    }
  }
  // Semáforo en el medio de una cuadra: senda de vereda a vereda a la altura del poste
  for (const u of userLights) {
    if (usedLight.has(u)) continue
    let best = null
    for (const r of L.roads) {
      if (r.rail || r.bridge || r.kind === 'peatonal') continue
      const hw = r.half || half0
      for (let i = 1; i < r.pts.length; i++) {
        const a = r.pts[i - 1]
        const b = r.pts[i]
        const ex = b.x - a.x
        const ez = b.z - a.z
        const ll = ex * ex + ez * ez || 1
        const t = Math.max(0, Math.min(1, ((u.x - a.x) * ex + (u.z - a.z) * ez) / ll))
        const d = Math.hypot(u.x - a.x - ex * t, u.z - a.z - ez * t)
        if (d < hw + 6 && (!best || d < best.d)) best = { d, hw, x: a.x + ex * t, y: a.y + (b.y - a.y) * t, z: a.z + ez * t, ex, ez }
      }
    }
    if (!best) continue
    const l = Math.hypot(best.ex, best.ez) || 1
    const dx = best.ex / l
    const dz = best.ez / l
    const rx = dz
    const rz = -dx
    const ry = Math.atan2(dx, dz)
    for (let o = -best.hw + 0.7; o <= best.hw - 0.6; o += 1.1) L.boxes.push({ x: best.x + rx * o, y: best.y + 0.05, z: best.z + rz * o, w: 0.55, d: 3.2, h: 0.03, ry, color: '#f2f0e8' })
    pedSigns(L, best.x, best.y, best.z, dx, dz, best.hw)
    ;(L.crossWalks ||= []).push([{ x: best.x - rx * (best.hw + 1.4), y: best.y + 0.17, z: best.z - rz * (best.hw + 1.4) }, { x: best.x + rx * (best.hw + 1.4), y: best.y + 0.17, z: best.z + rz * (best.hw + 1.4) }])
  }
}

// Autos en las calles (siempre los mismos para cada calle)
// Densidad edificada (0…1) por celdas de 64 m: volumen de torres, locales y casas de la celda y sus vecinas.
// Más edificios → más autos, más gente en las veredas y más tranvías.
function makeDensity(L) {
  const C = 64
  const vol = new Map()
  for (const list of [L.towers, L.shops, L.houses])
    for (const b of list || []) {
      const k = Math.floor(b.x / C) + ',' + Math.floor(b.z / C)
      vol.set(k, (vol.get(k) || 0) + (b.w || 0) * (b.d || 0) * (b.h || 0))
    }
  const cache = new Map()
  return (x, z) => {
    const cx = Math.floor(x / C)
    const cz = Math.floor(z / C)
    const k = cx + ',' + cz
    if (cache.has(k)) return cache.get(k)
    let v = 0
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) v += (vol.get(cx + i + ',' + (cz + j)) || 0) * (i || j ? 0.5 : 1)
    const d = Math.min(1, Math.sqrt(v / 160000))
    cache.set(k, d)
    return d
  }
}

// Carteles de dirección (como en la ruta): en autopistas, autovías y avenidas, antes de los cruces (cada ≥ 400 m por
// sentido) un cartel con ↑ ← → y el barrio o lugar más cercano hacia cada lado y a cuántos km. Autopista: pórtico verde
// sobre la calzada; avenida: cartel azul al costado. Destinos: barrios con nombre, aeropuertos, castillos/palacios,
// estaciones centrales de tren y manzanas con nombre (hospital, universidad…).
// Red de trenes (como tramNet): cada vía de tren (suelta o carril) con su separación entre las dos vías (off) y, en
// cada esquina con 2+ vías, curvas de empalme hacia las que siguen (sin medias vueltas cerradas)
// Cruces a nivel tranvía × tren (28/12): punto de cruce de los ejes (misma altura ± 3 m), y en cada acceso una
// señal: tranvía a 14 m antes (a la derecha, poste con 2 luces + cartel amarillo "TREN"), tren a 45 m (mástil con
// 2 luces + cartel de cruz). Las luces las prende railXing.XingSignals según quién ocupa el cruce.
// Carteles tapados (28/12, captura 08:03: nombre del aeropuerto detrás de los parteluces y la viga): si una caja
// asoma delante de la cara de un cartel (en su ancho y su alto) a menos de 2 m, el cartel se adelanta hasta quedar
// 4 cm por delante de lo más saliente. Señales de tránsito (euro) y carteles de calle no se tocan.
// Focos que atraviesan techos (29/12): un farol suelto (bare, linterna de 0,6 m centrada en y + 5,85) cuya linterna
// toca la losa/techo de una caja que lo cubre se baja hasta quedar 2 cm debajo (aleros, refugios, marquesinas)
function lampsUnderRoofs(L) {
  const G = new Map()
  const C = 16
  for (const b of L.boxes) {
    if (b.w * b.d < 0.8 || b.h > 3) continue
    const r = Math.hypot(b.w, b.d) / 2
    for (let i = Math.floor((b.x - r) / C); i <= Math.floor((b.x + r) / C); i++)
      for (let j = Math.floor((b.z - r) / C); j <= Math.floor((b.z + r) / C); j++) {
        const kq = i * 100003 + j
        let a = G.get(kq)
        if (!a) G.set(kq, (a = []))
        a.push(b)
      }
  }
  for (const l of L.lamps) {
    if (!l.bare || l.led) continue
    for (let it = 0; it < 4; it++) {
      const cy = l.y + 5.85
      let low = Infinity
      for (const b of G.get(Math.floor(l.x / C) * 100003 + Math.floor(l.z / C)) || []) {
        if (b.y > cy + 0.32 || b.y + b.h < cy - 0.3 || b.y < cy - 1.2) continue
        if (!inRect({ ...b, ry: b.ry || 0, w: b.w + 0.4, d: b.d + 0.4 }, l.x, l.z)) continue
        low = Math.min(low, b.y)
      }
      if (low === Infinity) break
      l.y = low - 0.32 - 5.85
    }
  }
}

function unhideSigns(L) {
  const G = 16
  const grid = new Map()
  // Solo las celdas con carteles: se recorren las cajas una vez y se guardan las que caen cerca de alguno
  const want = new Set()
  for (const sg of L.signs) {
    if (sg.euro || !sg.w || !sg.h || sg.text == null) continue
    const r = sg.w / 2 + 2
    for (let i = Math.floor((sg.x - r) / G); i <= Math.floor((sg.x + r) / G); i++) for (let j = Math.floor((sg.z - r) / G); j <= Math.floor((sg.z + r) / G); j++) want.add(i * 100003 + j)
  }
  if (!want.size) return
  for (const b of [...L.boxes, ...(L.subBoxes || [])]) {
    const r = Math.max(b.w, b.d) / 2
    for (let i = Math.floor((b.x - r) / G); i <= Math.floor((b.x + r) / G); i++)
      for (let j = Math.floor((b.z - r) / G); j <= Math.floor((b.z + r) / G); j++) {
        const k = i * 100003 + j
        if (!want.has(k)) continue
        if (!grid.has(k)) grid.set(k, [])
        grid.get(k).push(b)
      }
  }
  for (const sg of L.signs) {
    if (sg.euro || !sg.w || !sg.h || sg.text == null) continue
    const nx = Math.sin(sg.ry || 0)
    const nz = Math.cos(sg.ry || 0)
    const tx = nz
    const tz = -nx
    const hw = sg.w / 2 - 0.05
    const y0 = sg.y - sg.h / 2 + 0.05
    const y1 = sg.y + sg.h / 2 - 0.05
    let push = 0
    const seen = new Set()
    const r = hw + 2
    for (let i = Math.floor((sg.x - r) / G); i <= Math.floor((sg.x + r) / G); i++)
      for (let j = Math.floor((sg.z - r) / G); j <= Math.floor((sg.z + r) / G); j++)
        for (const b of grid.get(i * 100003 + j) || []) {
          if (seen.has(b)) continue
          seen.add(b)
          // (los postes finos también: un caño que atraviesa el plano del cartel lo parte al medio)
          if (b.y > y1 || b.y + b.h < y0) continue
          // Esquinas de la caja en el marco del cartel (u = adelante, t = a lo ancho)
          const bx = Math.sin(b.ry || 0)
          const bz = Math.cos(b.ry || 0)
          let uMin = Infinity
          let uMax = -Infinity
          let tMin = Infinity
          let tMax = -Infinity
          for (const [a, c] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
            const px = b.x + bz * (a * b.w) / 2 + bx * (c * b.d) / 2 - sg.x
            const pz = b.z - bx * (a * b.w) / 2 + bz * (c * b.d) / 2 - sg.z
            const u = px * nx + pz * nz
            const t = px * tx + pz * tz
            uMin = Math.min(uMin, u)
            uMax = Math.max(uMax, u)
            tMin = Math.min(tMin, t)
            tMax = Math.max(tMax, t)
          }
          if (tMax < -hw || tMin > hw) continue
          // Que tape de verdad: ≥ 25 % del alto y ≥ 20 % del ancho (un toldo que roza el borde no cuenta)
          if (Math.min(y1, b.y + b.h) - Math.max(y0, b.y) < (y1 - y0) * 0.25) continue
          if (Math.min(hw, tMax) - Math.max(-hw, tMin) < hw * 0.4 && b.w > 0.6 && b.d > 0.6) continue
          // Asoma delante (y no es algo que ya está todo delante, lejos: un auto, otro edificio)
          if (uMax > -0.01 && uMax < 2 && uMin < uMax - 0.01 && uMin < 0.6) push = Math.max(push, uMax + 0.04)
        }
    if (push > 0) {
      sg.x += nx * push
      sg.z += nz * push
    }
  }
}

function findRailCrossings(L, doc) {
  const list = []
  const signals = []
  const segs = (t) => {
    const out = []
    for (let i = 1; i < t.pts.length; i++) out.push([t.pts[i - 1], t.pts[i]])
    return out
  }
  const box = (pts) => {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity
    for (const p of pts) (x0 = Math.min(x0, p.x)), (z0 = Math.min(z0, p.z)), (x1 = Math.max(x1, p.x)), (z1 = Math.max(z1, p.z))
    return [x0, z0, x1, z1]
  }
  const hit = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3]
  const trains = L.trainNet.tracks.map((t) => ({ t, s: segs(t), bb: box(t.pts) }))
  for (const tt of L.tramNet.tracks) {
    const tb = box(tt.pts)
    const near = trains.filter((r) => hit(tb, r.bb))
    if (!near.length) continue
    for (const [A, B] of segs(tt)) {
      for (const { t: rt, s: rs } of near) {
        for (const [C, D] of rs) {
          const r1x = B.x - A.x
          const r1z = B.z - A.z
          const r2x = D.x - C.x
          const r2z = D.z - C.z
          const den = r1x * r2z - r1z * r2x
          if (Math.abs(den) < 1e-6) continue
          const u = ((C.x - A.x) * r2z - (C.z - A.z) * r2x) / den
          const v = ((C.x - A.x) * r1z - (C.z - A.z) * r1x) / den
          if (u < 0 || u > 1 || v < 0 || v > 1) continue
          const y1 = (A.y ?? 0) + ((B.y ?? 0) - (A.y ?? 0)) * u
          const y2 = (C.y ?? 0) + ((D.y ?? 0) - (C.y ?? 0)) * v
          if (Math.abs(y1 - y2) > 3) continue
          const x = A.x + r1x * u
          const z = A.z + r1z * u
          if (list.some((c) => Math.hypot(c.x - x, c.z - z) < 6)) continue
          const l1 = Math.hypot(r1x, r1z) || 1
          const l2 = Math.hypot(r2x, r2z) || 1
          list.push({ x, y: Math.max(y1, y2), z, tram: { x: r1x / l1, z: r1z / l1, off: tt.off || 1.6 }, train: { x: r2x / l2, z: r2z / l2, off: rt.off || 2.2 } })
        }
      }
    }
  }
  // Postes de catenaria (cualquiera) que caen sobre el balasto de la vía de tren, cerca del cruce: se sacan
  if (list.length) {
    const bad = new Set()
    for (const b of L.boxes) {
      if (!b.catPole) continue
      for (const c of list) {
        const dx = b.x - c.x
        const dz = b.z - c.z
        if (dx * dx + dz * dz > 900) continue
        if (Math.abs(dx * c.train.z - dz * c.train.x) < c.train.off + 2.6 && Math.abs(dx * c.tram.z - dz * c.tram.x) > 0.6) bad.add(b.cat)
      }
    }
    if (bad.size) L.boxes = L.boxes.filter((b) => !b.cat || !bad.has(b.cat))
  }
  const inRoad = (L.__inRoad ||= makeInRoad(L))
  list.forEach((c, i) => {
    for (const who of ['tram', 'train']) {
      const dv = c[who]
      const back = who === 'tram' ? 14 : 45
      const lat = dv.off + (who === 'tram' ? 1.5 : 2.2)
      for (const sd of [-1, 1]) {
        // Sentido de marcha (sd·dir), poste a su derecha (−dz, dx)
        const fx = dv.x * sd
        const fz = dv.z * sd
        let px = c.x - fx * back - fz * lat
        let pz = c.z - fz * back + fx * lat
        // Si cae en la calzada, del otro lado de la vía (o más afuera)
        if (inRoad(px, pz, c.y)) {
          px = c.x - fx * back - fz * (lat + 3.5)
          pz = c.z - fz * back + fx * (lat + 3.5)
        }
        const y = Math.max(c.y, heightAt(doc.terrain, px, pz))
        const ry = Math.atan2(-fx, -fz)
        const H = who === 'tram' ? 3.2 : 4.6
        L.boxes.push({ x: px, y, z: pz, w: 0.13, d: 0.13, h: H, ry, color: '#3b3f44', keep: true })
        L.boxes.push({ x: px - fx * 0.12, y: y + H - 0.62, z: pz - fz * 0.12, w: 0.42, d: 0.16, h: 0.92, ry, color: '#141618', keep: true })
        signals.push({ x: px - fx * 0.22, y: y + H - 0.08 - 0.12, z: pz - fz * 0.22, ry, i, who })
        if (who === 'tram') L.signs.push({ x: px - fx * 0.1, y: y + 1.9, z: pz - fz * 0.1, ry, w: 0.9, h: 0.5, text: 'TREN', bg: '#f2c230', fg: '#111111' })
        else {
          L.signs.push({ x: px - fx * 0.1, y: y + 2.3, z: pz - fz * 0.1, ry, w: 1.3, h: 0.6, text: 'CRUCE TRANVÍA', bg: '#f4f1ea', fg: '#c62828' })
        }
      }
    }
  })
  return { list, signals }
}

function buildTrainNet(L) {
  const tracks = []
  for (const r of L.roads) {
    if (!(r.rail === 'tren' || r.lane === 'tren') || !r.pts || r.pts.length < 2 || !r.a) continue
    tracks.push({ key: r.key, a: r.a, b: r.b, pts: r.pts, off: r.off || (r.rail ? 2.2 : (r.half || 5) / 2), cuts: [0, 0], station: r.station, ...(L.__yards?.has(r.station) ? { yard: true } : {}) })
  }
  const at = {}
  tracks.forEach((t, i) => {
    ;(at[t.a] ||= []).push({ i, end: 0 })
    ;(at[t.b] ||= []).push({ i, end: 1 })
  })
  const lenOf = (t) => {
    let l = 0
    for (let k = 1; k < t.pts.length; k++) l += Math.hypot(t.pts[k].x - t.pts[k - 1].x, t.pts[k].z - t.pts[k - 1].z)
    return l
  }
  tracks.forEach((t) => {
    t.total = lenOf(t)
    t.cuts = [t.a, t.b].map((n) => ((at[n] || []).length >= 2 ? Math.min(10, t.total * 0.3) : 0))
  })
  // Punto del carril del sentido dir a la distancia d (como Trams.at)
  const pointAt = (t, d, dir) => {
    const p = t.pts
    let acc = 0
    for (let k = 1; k < p.length; k++) {
      const l = Math.hypot(p[k].x - p[k - 1].x, p[k].z - p[k - 1].z) || 1
      if (acc + l >= d || k === p.length - 1) {
        const u = Math.max(0, Math.min(1, (d - acc) / l))
        const tx = (p[k].x - p[k - 1].x) / l
        const tz = (p[k].z - p[k - 1].z) / l
        return { x: p[k - 1].x + (p[k].x - p[k - 1].x) * u - tz * t.off * dir, y: (p[k - 1].y ?? 0) + ((p[k].y ?? 0) - (p[k - 1].y ?? 0)) * u, z: p[k - 1].z + (p[k].z - p[k - 1].z) * u + tx * t.off * dir, hx: tx * dir, hz: tz * dir }
      }
      acc += l
    }
  }
  const links = []
  for (const list of Object.values(at)) {
    if (list.length < 2) continue
    for (const pIn of list)
      for (const q of list) {
        if (q === pIn) continue
        const A = tracks[pIn.i]
        const Bt = tracks[q.i]
        const din = pIn.end === 1 ? 1 : -1
        const P0 = pointAt(A, pIn.end === 1 ? A.total - A.cuts[1] : A.cuts[0], din)
        const dout = q.end === 0 ? 1 : -1
        const P2 = pointAt(Bt, q.end === 0 ? Bt.cuts[0] : Bt.total - Bt.cuts[1], dout)
        if (!P0 || !P2 || P0.hx * P2.hx + P0.hz * P2.hz < -0.5) continue
        const c = Math.max(A.cuts[pIn.end], Bt.cuts[q.end])
        const C = { x: (P0.x + P0.hx * c + P2.x - P2.hx * c) / 2, z: (P0.z + P0.hz * c + P2.z - P2.hz * c) / 2 }
        const pts = []
        for (let k = 0; k <= 10; k++) {
          const u = k / 10
          pts.push({ x: (1 - u) * (1 - u) * P0.x + 2 * (1 - u) * u * C.x + u * u * P2.x, y: P0.y + (P2.y - P0.y) * u, z: (1 - u) * (1 - u) * P0.z + 2 * (1 - u) * u * C.z + u * u * P2.z })
        }
        links.push({ i: pIn.i, j: q.i, ei: pIn.end, ej: q.end, pts })
      }
  }
  return { tracks, links }
}

// Tramos elevados (puentes, viaductos, pasarelas, vías altas): overheadAt(x, z, y0, y1, span) = ¿algo pasa por
// encima de (x, z) entre y0 e y1, a menos de su medio ancho + span? (grilla de 48 m)
function makeOverhead(L, terrain) {
  const OG = 48
  const og = new Map()
  for (const r of L.roads) {
    const P = r.pts
    for (let i = 1; i < P.length; i++) {
      const A = P[i - 1]
      const B = P[i]
      const ya = A.y ?? 0
      const yb = B.y ?? 0
      const g = heightAt(terrain, (A.x + B.x) / 2, (A.z + B.z) / 2)
      if (Math.max(ya, yb) < g + 2.5) continue
      const s = { A, B, h: (r.half || 4) + (r.rail ? 1.5 : 0.5) }
      for (let gx = Math.floor((Math.min(A.x, B.x) - 20) / OG); gx <= Math.floor((Math.max(A.x, B.x) + 20) / OG); gx++)
        for (let gz = Math.floor((Math.min(A.z, B.z) - 20) / OG); gz <= Math.floor((Math.max(A.z, B.z) + 20) / OG); gz++) {
          const k = gx * 100003 + gz
          if (!og.has(k)) og.set(k, [])
          og.get(k).push(s)
        }
    }
  }
  return (x, z, y0, y1, span) => {
    for (const s of og.get(Math.floor(x / OG) * 100003 + Math.floor(z / OG)) || []) {
      const dx = s.B.x - s.A.x
      const dz = s.B.z - s.A.z
      const t = Math.max(0, Math.min(1, ((x - s.A.x) * dx + (z - s.A.z) * dz) / (dx * dx + dz * dz || 1)))
      if (Math.hypot(s.A.x + dx * t - x, s.A.z + dz * t - z) > s.h + span) continue
      const y = (s.A.y ?? 0) + ((s.B.y ?? 0) - (s.A.y ?? 0)) * t
      if (y > y0 && y - 1.5 < y1) return true
    }
    return false
  }
}

// Carteles de estación de servicio (28/12): en avenidas, bulevares, autovías y autopistas que pasan a ≤ 60 m de una
// estación, cartel azul a 1 km y a 400 m antes ("⛽ YPF" / distancia) y "ENTRADA →" a 60 m; en autopista/autovía solo en
// la mano del lado de la estación, en avenidas en las dos. Siguen toda la línea de la calle (streetLines).
function addFuelSigns(L, doc) {
  const st = Object.values(doc.places || {}).filter((p) => p.type === 'servicio')
  if (!st.length) return
  const BIG = new Set(['autopista', 'autovia', 'avenida', 'bulevar'])
  const N = doc.nodes
  const E = deriveEdges(doc)
  const lineOf = new Map()
  const lines = streetLines(doc).lines
  lines.forEach((ln, i) => ln.keys.forEach((k) => lineOf.set(k, i)))
  const blocked = makeBlockedAt(L)
  const orderCache = new Map()
  const orderOf = (li) => {
    if (orderCache.has(li)) return orderCache.get(li)
    const ed = lines[li].keys.map((k) => E.get(k)).filter(Boolean)
    const cnt = {}
    for (const e of ed) for (const n of [e.a, e.b]) cnt[n] = (cnt[n] || 0) + 1
    const start = Object.keys(cnt).find((n) => cnt[n] === 1) || ed[0]?.a
    const order = [start]
    const left = new Set(ed)
    while (left.size) {
      const cur = order[order.length - 1]
      const e = [...left].find((x) => x.a === cur || x.b === cur)
      if (!e) break
      left.delete(e)
      order.push(e.a === cur ? e.b : e.a)
    }
    const pts = order.map((k) => N[k]).filter(Boolean)
    orderCache.set(li, pts)
    return pts
  }
  const at = (pts, acc, sv) => {
    let i = 1
    while (i < pts.length - 1 && acc[i] < sv) i++
    const A = pts[i - 1]
    const B2 = pts[i]
    const l = acc[i] - acc[i - 1] || 1
    const t = Math.max(0, Math.min(1, (sv - acc[i - 1]) / l))
    return { x: A.x + (B2.x - A.x) * t, z: A.z + (B2.z - A.z) * t, ux: (B2.x - A.x) / l, uz: (B2.z - A.z) / l }
  }
  for (const p of st) {
    // Calle grande más cercana
    let best = null
    for (const r of L.roads) {
      if (r.hidden || r.rail || !BIG.has(r.kind) || r.pts.length < 2 || r.bridge) continue
      if (Math.abs(r.pts[0].x - p.x) > 3000 && Math.abs(r.pts[r.pts.length - 1].x - p.x) > 3000) continue
      for (let i = 0; i < r.pts.length - 1; i++) {
        const A = r.pts[i]
        const B2 = r.pts[i + 1]
        const dx = B2.x - A.x
        const dz = B2.z - A.z
        const t = Math.max(0, Math.min(1, ((p.x - A.x) * dx + (p.z - A.z) * dz) / (dx * dx + dz * dz || 1)))
        const dd = Math.hypot(A.x + dx * t - p.x, A.z + dz * t - p.z)
        if (dd < 60 && (!best || dd < best.dd)) best = { r, dd }
      }
    }
    if (!best) continue
    const key = String(best.r.key || '').split('~')[0]
    const li = lineOf.get(key)
    if (li === undefined) continue
    const pts = orderOf(li)
    if (pts.length < 2) continue
    const acc = [0]
    for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z))
    // Proyección de la estación sobre la línea
    let s0 = 0
    let lat0 = 0
    let bd = Infinity
    for (let i = 1; i < pts.length; i++) {
      const A = pts[i - 1]
      const B2 = pts[i]
      const dx = B2.x - A.x
      const dz = B2.z - A.z
      const l2 = dx * dx + dz * dz || 1
      const t = Math.max(0, Math.min(1, ((p.x - A.x) * dx + (p.z - A.z) * dz) / l2))
      const dd = Math.hypot(A.x + dx * t - p.x, A.z + dz * t - p.z)
      if (dd < bd) {
        bd = dd
        s0 = acc[i - 1] + t * Math.sqrt(l2)
        lat0 = (dx * (p.z - A.z) - dz * (p.x - A.x)) / Math.sqrt(l2) // > 0: derecha yendo de A a B
      }
    }
    const hw = best.r.half || 8
    const hwy = best.r.kind === 'autopista' || best.r.kind === 'autovia'
    const label = (p.variant || '').startsWith('electrica') ? '⚡ ' + (p.name || 'CARGA ELÉCTRICA').toUpperCase() : '⛽ ' + (p.name || 'YPF').toUpperCase()
    for (const dir of [1, -1]) {
      // Yendo en dir, la estación queda a la derecha si (dir = 1 y lat0 > 0) o (dir = −1 y lat0 < 0) (derecha = (−uz, ux))
      const right = dir > 0 ? lat0 > 0 : lat0 < 0
      if (hwy && !right) continue
      // Calle corta: el cartel de aviso va lo más lejos que se pueda (de a 50 m, mínimo 100 m)
      const room = dir > 0 ? s0 - 5 : acc[acc.length - 1] - s0 - 5
      const marks = [[1000, '1 km'], [400, '400 m']].filter(([b]) => b <= room)
      if (!marks.length && room >= 100) marks.push([Math.floor(room / 50) * 50, Math.floor(room / 50) * 50 + ' m'])
      for (const [back, txt] of [...marks, [60, 'ENTRADA →']]) {
        const sv = s0 - dir * back
        if (sv < 5 || sv > acc[acc.length - 1] - 5) continue
        const q = at(pts, acc, sv)
        const ux = q.ux * dir
        const uz = q.uz * dir
        const rx = -uz
        const rz = ux
        const side = (hwy ? hw : hw) + 2.2
        // A la derecha de la mano (rx, rz = derecha yendo en dir)
        const cx = q.x + rx * side
        const cz = q.z + rz * side
        if (blocked(cx, cz, 0.6)) continue
        const y0 = heightAt(doc.terrain, cx, cz)
        const ry = Math.atan2(-ux, -uz)
        const rows = txt === 'ENTRADA →' ? [label, right ? 'ENTRADA →' : 'ENTRADA ←'] : [label, txt]
        const rh = hwy ? 1.1 : 0.8
        const w = Math.min(hwy ? 8 : 6, Math.max(...rows.map((t) => t.length)) * rh * 0.5 + 1)
        const top = y0 + 2.6 + rows.length * rh
        for (const o of [-w * 0.35, w * 0.35]) L.boxes.push({ x: cx + rx * o + ux * 0.2, z: cz + rz * o + uz * 0.2, y: Math.max(0, y0), w: 0.12, d: 0.12, h: top - y0, ry, color: '#7d8186' })
        L.boxes.push({ x: cx + ux * 0.06, z: cz + uz * 0.06, y: top - rows.length * rh - 0.1, w: w + 0.3, d: 0.06, h: rows.length * rh + 0.2, ry, color: '#0065BD' })
        rows.forEach((t, k) => L.signs.push({ x: cx - ux * 0.02, z: cz - uz * 0.02, y: top - (k + 0.5) * rh, ry, w, h: rh * 0.92, text: t, bg: '#0065BD', fg: '#ffffff' }))
      }
    }
  }
}

// Destinos para carteles: barrios con nombre, hospitales, aeropuerto, castillo, estación central, puerto, manzanas
// con nombre y polos industriales (28/12: grupos de ≥ 6 manzanas de industria a ≤ 400 m entre sí = "🏭 Polo Industrial")
function destList(doc) {
  if (doc.__dest) return doc.__dest
  const N = doc.nodes
  const dest = []
  for (const p of Object.values(doc.places || {})) {
    if (p.type === 'barrio' && p.name && p.pts?.length > 2) dest.push({ x: p.pts.reduce((t, q) => t + q.x, 0) / p.pts.length, z: p.pts.reduce((t, q) => t + q.z, 0) / p.pts.length, name: p.name, w: 2 })
    else if (p.type === 'salud' && (p.variant === 'hospital' || p.variant === 'sanatorio')) dest.push({ x: p.x, z: p.z, name: '🏥 ' + (p.name || 'Hospital'), w: 2 })
    else if (p.type === 'aeropuerto') dest.push({ x: p.x, z: p.z, name: '✈ ' + (p.name || 'Aeropuerto'), w: 3 })
    else if (p.type === 'castillo') dest.push({ x: p.x, z: p.z, name: p.name || (p.variant === 'medieval' ? 'Castillo' : 'Palacio Govinda'), w: 2 })
    else if (p.type === 'tren' && p.variant === 'central') dest.push({ x: p.x, z: p.z, name: '🚆 ' + (p.name || 'Estación Central'), w: 1 })
    else if (p.type === 'puerto') dest.push({ x: p.x, z: p.z, name: '⚓ ' + (p.name || 'Puerto'), w: 2 })
  }
  for (const b of Object.values(doc.blocks || {}))
    if (b.name && b.n?.every((k) => N[k])) dest.push({ x: b.n.reduce((t, k) => t + N[k].x, 0) / b.n.length, z: b.n.reduce((t, k) => t + N[k].z, 0) / b.n.length, name: b.name, w: 0 })
  {
    const ind = []
    for (const b of Object.values(doc.blocks || {}))
      if (/industr/i.test(b.use || '') && b.n?.every((k) => N[k])) ind.push({ x: b.n.reduce((t, k) => t + N[k].x, 0) / b.n.length, z: b.n.reduce((t, k) => t + N[k].z, 0) / b.n.length, name: b.name })
    const grp = ind.map((_, i) => i)
    const f = (i) => (grp[i] === i ? i : (grp[i] = f(grp[i])))
    for (let i = 0; i < ind.length; i++) for (let j = i + 1; j < ind.length; j++) if (Math.hypot(ind[i].x - ind[j].x, ind[i].z - ind[j].z) < 400) grp[f(i)] = f(j)
    const G = {}
    ind.forEach((b, i) => (G[f(i)] ||= []).push(b))
    for (const g of Object.values(G)) {
      if (g.length < 6) continue
      const nm = g.find((b) => b.name)?.name
      dest.push({ x: g.reduce((t, b) => t + b.x, 0) / g.length, z: g.reduce((t, b) => t + b.z, 0) / g.length, name: '🏭 ' + (nm || 'Polo Industrial'), w: 3 })
    }
  }
  Object.defineProperty(doc, '__dest', { value: dest, enumerable: false, configurable: true })
  return dest
}

function addDirectionSigns(L, doc) {
  const overheadAt = makeOverhead(L, doc.terrain)
  const N = doc.nodes
  const dest = destList(doc)
  if (!dest.length) return
  const E = deriveEdges(doc)
  const deg = {}
  for (const e of E.values()) if (!e.rail) for (const n of [e.a, e.b]) deg[n] = (deg[n] || 0) + 1
  const BIG = { autopista: 1, autovia: 1, avenida: 0, bulevar: 0 }
  for (const ln of streetLines(doc).lines) {
    const ed = ln.keys.map((k) => E.get(k)).filter(Boolean)
    if (!ed.length || BIG[ed[0].kind] === undefined || ed.some((e) => N[e.a]?.lv || N[e.b]?.lv || e.bridge)) continue
    const hw = ed[0].hw || { autopista: 13.5, autovia: 10.5, bulevar: 14, avenida: 10 }[ed[0].kind] || 10
    const hwy = BIG[ed[0].kind] === 1
    // Orden de los nodos a lo largo de la línea
    const cnt = {}
    for (const e of ed) for (const n of [e.a, e.b]) cnt[n] = (cnt[n] || 0) + 1
    let start = Object.keys(cnt).find((n) => cnt[n] === 1)
    if (!start) continue
    const order = [start]
    const left = new Set(ed)
    while (left.size) {
      const cur = order[order.length - 1]
      const e = [...left].find((x) => x.a === cur || x.b === cur)
      if (!e) break
      left.delete(e)
      order.push(e.a === cur ? e.b : e.a)
    }
    for (const seq of [order, [...order].reverse()]) {
      let run = 0
      let last = -1e9
      for (let i = 1; i < seq.length; i++) {
        const P = N[seq[i]]
        const Q = N[seq[i - 1]]
        const l = Math.hypot(P.x - Q.x, P.z - Q.z)
        run += l
        // También antes del último cruce (ej. autopista de una rotonda a otra, sin cruces en el medio)
        if ((deg[seq[i]] || 0) < 3 || run - last < 400 || l < 80) continue
        const ux = (P.x - Q.x) / l
        const uz = (P.z - Q.z) / l
        const rx = -uz
        const rz = ux
        const pick = (lo, hi, side) => {
          let best = null
          for (const d of dest) {
            const dx = d.x - P.x
            const dz = d.z - P.z
            const dist = Math.hypot(dx, dz)
            if (dist < 250 || dist > 8000) continue
            const fwd = (dx * ux + dz * uz) / dist
            const lat = (dx * rx + dz * rz) / dist
            const ang = Math.acos(Math.max(-1, Math.min(1, fwd)))
            if (ang < lo || ang > hi || (side && Math.sign(lat) !== side)) continue
            const score = dist / (1 + d.w * 0.4)
            if (!best || score < best.score) best = { d, dist, score }
          }
          return best
        }
        const rows = []
        const up = pick(0, 0.6, 0)
        const lf = pick(0.6, 2.6, -1)
        const rt = pick(0.6, 2.6, 1)
        const km = (m) => (m < 1000 ? `${Math.round(m / 100) * 100} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`)
        if (up) rows.push(`↑ ${up.d.name}  ${km(up.dist)}`)
        if (lf && lf.d !== up?.d) rows.push(`← ${lf.d.name}  ${km(lf.dist)}`)
        if (rt && rt.d !== up?.d && rt.d !== lf?.d) rows.push(`→ ${rt.d.name}  ${km(rt.dist)}`)
        if (!rows.length) continue
        last = run
        // Lejos de puentes y viaductos que pasan por arriba (el pórtico quedaba cortado por el puente del tren)
        let back = Math.min(l * 0.5, hw + 35)
        {
          const span = hwy ? hw * 0.5 + 3 : 4
          const clear = (b) => {
            const x = P.x - ux * b + rx * (hwy ? hw * 0.5 : hw + 2)
            const z = P.z - uz * b + rz * (hwy ? hw * 0.5 : hw + 2)
            const y0 = heightAt(doc.terrain, x, z)
            return !overheadAt(x, z, y0 + 2, y0 + 12, span)
          }
          if (!clear(back)) {
            const alt = [back + 25, back + 50, back + 80, back + 120, Math.max(hw + 12, back - 20)].find((b) => b < l * 0.85 && clear(b))
            if (alt === undefined) continue
            back = alt
          }
        }
        const ry = Math.atan2(-ux, -uz)
        const rh = hwy ? 1.25 : 0.85
        const w = Math.min(hwy ? 12 : 7, Math.max(...rows.map((t) => t.length)) * rh * 0.45 + 1)
        const bg = hwy ? '#1b5e20' : '#1e4f9a'
        let cx, cz, top
        if (hwy) {
          // Pórtico: dos postes a los costados de su mano y la viga por encima
          cx = P.x - ux * back + rx * hw * 0.5
          cz = P.z - uz * back + rz * hw * 0.5
          const y0 = heightAt(doc.terrain, cx, cz)
          top = y0 + 6.5 + rows.length * rh
          for (const o of [-hw * 0.5 - 1.5, hw * 0.5 + 1.5]) L.boxes.push({ x: cx + rx * o + ux * 0.45, z: cz + rz * o + uz * 0.45, y: Math.max(0, y0), w: 0.35, d: 0.35, h: top - y0 + 0.6, ry, color: '#9aa0a6' })
          L.boxes.push({ x: cx + ux * 0.45, z: cz + uz * 0.45, y: top + 0.1, w: hw + 3.4, d: 0.35, h: 0.45, ry, color: '#9aa0a6' })
        } else {
          cx = P.x - ux * back + rx * (hw + 2)
          cz = P.z - uz * back + rz * (hw + 2)
          const y0 = heightAt(doc.terrain, cx, cz)
          top = y0 + 2.4 + rows.length * rh
          for (const o of [-w * 0.35, w * 0.35]) L.boxes.push({ x: cx + rx * o + ux * 0.2, z: cz + rz * o + uz * 0.2, y: Math.max(0, y0), w: 0.12, d: 0.12, h: top - y0, ry, color: '#7d8186' })
        }
        L.boxes.push({ x: cx + ux * 0.06, z: cz + uz * 0.06, y: top - rows.length * rh - 0.1, w: w + 0.3, d: 0.06, h: rows.length * rh + 0.2, ry, color: bg })
        rows.forEach((t, k) => L.signs.push({ x: cx - ux * 0.02, z: cz - uz * 0.02, y: top - (k + 0.5) * rh, ry, w, h: rh * 0.92, text: t, bg, fg: '#ffffff' }))
      }
    }
  }
}

// Carteles de ruta (28/12 "ponele nombre a las autopistas, que haya más cartelería"): en cada autopista/autovía, por
// sentido, a 150 m de cada salida de cruce o rotonda y después cada 1,5 km: cartel verde a la derecha con la ruta
// (número en rojo + nombre) y hasta 2 destinos adelante con km; 60 m después, velocidad máxima (130 / 100).
function addRouteSigns(L, doc) {
  const overheadAt = makeOverhead(L, doc.terrain)
  const inRoad = makeInRoad(L)
  const dest = destList(doc)
  const roadBy = new Map(L.roads.map((r) => [r.key, r]))
  const km = (m) => (m < 1000 ? `${Math.round(m / 100) * 100} m` : `${Math.round(m / 1000)} km`)
  for (const ln of streetLines(doc).lines) {
    if (!ln.ref) continue
    const segs = ln.keys.map((k) => roadBy.get(k)).filter((r) => r && !r.hidden && !r.bridge)
    if (!segs.length) continue
    const hw = segs[0].half || 13.5
    for (const r of segs) {
      const pts = r.pts
      const acc = [0]
      for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z))
      const total = acc[acc.length - 1]
      if (total < 260) continue
      for (const fwd of [1, -1]) {
        for (let s0 = 150; s0 < total - 110; s0 += 1500) {
          const s = fwd > 0 ? s0 : total - s0
          let i = 1
          while (i < acc.length - 1 && acc[i] < s) i++
          const A = pts[i - 1]
          const B = pts[i]
          const l = acc[i] - acc[i - 1] || 1
          const t = (s - acc[i - 1]) / l
          const ux = ((B.x - A.x) / l) * fwd
          const uz = ((B.z - A.z) / l) * fwd
          const rx = -uz
          const rz = ux
          const px = A.x + (B.x - A.x) * t
          const pz = A.z + (B.z - A.z) * t
          const py = A.y + (B.y - A.y) * t
          const cx = px + rx * (hw + 2.5)
          const cz = pz + rz * (hw + 2.5)
          if (inRoad(cx, cz, py, r.key, 0.5) || overheadAt(cx, cz, py + 1, py + 7, 3)) continue
          const ahead = []
          for (const d of dest) {
            const dx = d.x - px
            const dz = d.z - pz
            const dist = Math.hypot(dx, dz)
            if (dist < 500 || dist > 20000 || (dx * ux + dz * uz) / dist < 0.7) continue
            ahead.push({ d, dist })
          }
          ahead.sort((p, q) => p.dist / (1 + p.d.w * 0.3) - q.dist / (1 + q.d.w * 0.3))
          const rows = [{ text: `${ln.ref}  ${ln.name}`, bg: '#b71c1c' }, ...ahead.slice(0, 2).sort((p, q) => p.dist - q.dist).map((a) => ({ text: `${a.d.name}  ${km(a.dist)}`, bg: '#1b5e20' }))]
          const rh = 0.85
          const w = Math.min(7, Math.max(...rows.map((q) => q.text.length)) * rh * 0.42 + 1)
          const ry = Math.atan2(-ux, -uz)
          const top = py + 2.6 + rows.length * rh
          for (const o of [-w * 0.35, w * 0.35]) L.boxes.push({ x: cx + rx * o + ux * 0.2, z: cz + rz * o + uz * 0.2, y: py - 0.5, w: 0.12, d: 0.12, h: top - py + 0.5, ry, color: '#7d8186' })
          L.boxes.push({ x: cx + ux * 0.06, z: cz + uz * 0.06, y: top - rows.length * rh - 0.1, w: w + 0.3, d: 0.06, h: rows.length * rh + 0.2, ry, color: '#1b5e20' })
          rows.forEach((q, k) => L.signs.push({ x: cx - ux * 0.02, z: cz - uz * 0.02, y: top - (k + 0.5) * rh, ry, w, h: rh * 0.92, text: q.text, bg: q.bg, fg: '#ffffff' }))
          // Velocidad máxima 60 m más adelante
          const vx = cx + ux * 60
          const vz = cz + uz * 60
          if (!inRoad(vx, vz, py, r.key, 0.5)) {
            L.boxes.push({ x: vx + ux * 0.1, z: vz + uz * 0.1, y: py - 0.3, w: 0.08, d: 0.08, h: 3.4, ry, color: POST })
            L.signs.push({ x: vx - ux * 0.05, z: vz - uz * 0.05, y: py + 2.75, ry, w: 0.9, h: 0.9, euro: 'velocidad', text: ln.kind === 'autovia' ? '100' : '130' })
          }
        }
      }
    }
  }
  // Ceda el paso en cada entrada a una rotonda de autos (a la derecha de quien llega, antes del anillo)
  for (const ro of Object.values(doc.roundabouts || {})) {
    const V = ROUNDABOUT[ro.variant]
    if (!V || V.rail || !ro.ring?.length) continue
    const ring = new Set(ro.ring)
    for (const r of L.roads) {
      if (r.rail || r.hidden || r.kind === 'peatonal' || !r.a || !r.b) continue
      const inA = ring.has(r.a)
      const inB = ring.has(r.b)
      if (inA === inB) continue
      // Sentido único que sale del anillo: nadie entra por ahí
      if (r.oneway && r.oneway === (inA ? 1 : -1)) continue
      const P = inA ? r.pts[0] : r.pts[r.pts.length - 1]
      const Q = inA ? r.pts[Math.min(1, r.pts.length - 1)] : r.pts[Math.max(0, r.pts.length - 2)]
      const l = Math.hypot(P.x - Q.x, P.z - Q.z) || 1
      // u = sentido de llegada (hacia el anillo)
      const ux = (P.x - Q.x) / l
      const uz = (P.z - Q.z) / l
      const back = (V.hw || 5) + 5
      const half = r.half || 5
      const x = P.x - ux * back - uz * (half + 1.2)
      const z = P.z - uz * back + ux * (half + 1.2)
      if (inRoad(x, z, P.y, r.key, 0.2)) continue
      const ry = Math.atan2(-ux, -uz)
      L.boxes.push({ x: x + ux * 0.1, z: z + uz * 0.1, y: P.y - 0.3, w: 0.08, d: 0.08, h: 3.2, ry, color: POST })
      L.signs.push({ x: x - ux * 0.05, z: z - uz * 0.05, y: P.y + 2.5, ry, w: 0.9, h: 0.8, euro: 'ceda', text: '' })
    }
  }
}

function addCars(L, doc, prints = []) {
  const half = doc.road / 2
  for (const [ri, r] of L.roads.entries()) {
    if (r.rail || r.kind === 'peatonal') continue
    const H = HW[r.kind]
    let h = 0
    for (const ch of r.key) h = (h * 31 + ch.charCodeAt(0)) | 0
    const rnd = mulberry32(h)
    const pts = r.pts
    const acc = [0]
    for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + len(pts[i - 1], pts[i]))
    const total = acc[acc.length - 1]
    const rh = r.half || half
    const [na, nb] = r.key.split('|')
    const ra = Math.max(rh, L.nodeR?.[na] || 0) + 6
    const rb = Math.max(rh, L.nodeR?.[nb] || 0) + 6
    // Autopistas y avenidas más cargadas; calles comunes, pocos autos
    const mid = pts[Math.floor(pts.length / 2)]
    const dens = L.densAt ? L.densAt(mid.x, mid.z) : 0.3
    const busy = Math.max(0.12, (HW[r.kind] || AVE[r.kind] ? 0.45 : 0.8) - dens * 0.55)
    // Camino de camiones de una industria: un camión circulando (va y viene del muelle)
    if (r.indDock) {
      if (rnd() < 0.6 && total > 12) {
        const d0 = total * 0.5
        const i = Math.max(1, acc.findIndex((a) => a >= d0))
        const a = pts[i - 1]
        const b = pts[i]
        const l = len(a, b) || 1
        const t = (d0 - acc[i - 1]) / l
        const tx = (b.x - a.x) / l
        const tz = (b.z - a.z) / l
        const off = rh * 0.45
        L.cars.push({ x: a.x + (b.x - a.x) * t - tz * off, y: a.y + (b.y - a.y) * t + 0.05, z: a.z + (b.z - a.z) * t + tx * off, ry: Math.atan2(tx, tz), kind: 'camion', color: pick(rnd, ['#e9ecef', '#d4d8dc', '#1d5c96', '#b3261e']), ri, d: d0, side: 1, off, parked: false })
      }
      continue
    }
    const inInd = (L.indZones || []).some((Z) => Math.hypot(mid.x - Z.x, mid.z - Z.z) < Z.r)
    for (let d = ra; d < total - rb; d += range(rnd, 9, 20)) {
      if (rnd() < busy) continue
      const i = Math.max(1, acc.findIndex((a) => a >= d))
      const a = pts[i - 1]
      const b = pts[i]
      const l = len(a, b) || 1
      const t = (d - acc[i - 1]) / l
      const tx = (b.x - a.x) / l
      const tz = (b.z - a.z) / l
      const side = rnd() < 0.5 ? 1 : -1
      // Algunos van por el carril, otros estacionados junto al cordón
      const Av = AVE[r.kind]
      // Solo se estaciona donde hay estacionamiento (avenidas y bulevares); en el resto, todos circulan
      const parked = !!Av && rnd() < 0.45
      const off = H
        ? H.med + 0.8 + ((r.half - H.med - 0.8) / H.n) * (Math.floor(rnd() * H.n) + 0.5)
        : Av
          ? parked
            ? r.half - Av.park / 2 - 0.2
            : Av.med + 0.5 + ((r.half - Av.park - Av.med - 0.5) / 2) * (Math.floor(rnd() * 2) + 0.5)
          : half * 0.45
      const x = a.x + (b.x - a.x) * t + -tz * off * side
      const z = a.z + (b.z - a.z) * t + tx * off * side
      const y = a.y + (b.y - a.y) * t + 0.05
      const ry = Math.atan2(tx, tz) + (side < 0 ? Math.PI : 0)
      if (prints.some((f) => inRect(f, x, z))) continue
      const k = rnd()
      // Inclinado como la calle (puentes, rampas): la nariz sube o baja según hacia dónde mira
      const slope = ((b.y - a.y) / l) * (side < 0 ? -1 : 1)
      // Zona industrial: 4 de cada 10 son camiones
      const ck = inInd && !parked && rnd() < 0.4 ? { kind: 'camion', color: pick(rnd, ['#e9ecef', '#d4d8dc', '#1d5c96', '#b3261e']) } : carKind(k, parked)
      L.cars.push({ x, y, z, ry, rx: -Math.atan(slope), color: pick(rnd, CAR_COLORS), ...ck, ri, d, side, off, parked })
    }
  }
}

function addStreetLamps(lamps, pts, off, skip0 = 0, skip1 = 0, modern = false) {
  let carry = 8
  let total = 0
  for (let i = 0; i < pts.length - 1; i++) total += len(pts[i], pts[i + 1])
  let base = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]
    const b = pts[i + 1]
    const l = len(a, b)
    const nx = -(b.z - a.z) / (l || 1)
    const nz = (b.x - a.x) / (l || 1)
    let d = carry
    while (d < l) {
      const t = d / l
      const x = a.x + (b.x - a.x) * t
      const z = a.z + (b.z - a.z) * t
      const y = a.y + (b.y - a.y) * t
      // Nunca dentro de una esquina
      if (base + d > skip0 && base + d < total - skip1)
        for (const s of [-1, 1]) lamps.push(modern ? { x: x + nx * off * s, y, z: z + nz * off * s, modern: true, ry: Math.atan2(-nx * s, -nz * s) } : { x: x + nx * off * s, y, z: z + nz * off * s })
      d += 24
    }
    carry = d - l
    base += l
  }
}

// ---------- Lugares sueltos ----------
// Marco local del lugar: x a lo ancho del frente, z hacia la calle (+z = frente)
export function placeFrame(p) {
  const c = Math.cos(p.ry)
  const s = Math.sin(p.ry)
  const W = (lx, lz) => ({ x: p.x + lx * c + lz * s, z: p.z - lx * s + lz * c })
  const box = (lx, lz, w, d, y, h, color) => ({ ...W(lx, lz), y, w, d, h, ry: p.ry, color })
  return { W, box, ry: p.ry }
}

// Medida guardada en el lugar (o la de siempre, para lugares viejos)
function sizeOf(p) {
  const def = PLACES[p.type]
  // Malá Argenta grande: local de 16 m + estacionamiento al costado (hasta 28 m si entra en la manzana)
  if (p.type === 'mala' && p.variant === 'grande') return { w: Math.max(p.w ?? 16, Math.min(28, p.maxW ?? 28)), d: p.d ?? 18, h: p.h ?? 6 }
  return { w: p.w ?? def.w, d: p.d ?? def.d, h: p.h ?? def.h }
}

function footprint(p) {
  if (p.type === 'barrio' || p.type === 'arbol' || p.type === 'carruaje' || p.type === 'barco' || p.type === 'puesto' || p.type === 'bosque' || p.type === 'selva' || p.type === 'baranda' || p.type === 'muralla' || p.type === 'sendero' || p.type === 'costanera') return null
  // Plaza verde / vacía / de Praga (28/12 "dejame poner una plaza sobre cosas ya construidas y no las borres"): sin
  // huella, lo de abajo queda; el amoblamiento esquiva los edificios (plazaFurniture bldAt)
  if (p.type === 'parque' && (!p.variant || p.variant === 'verde' || p.variant === 'praga' || p.variant === 'pragaAmueblada')) return null
  if (p.type === 'parque' || p.type === 'estacionamiento') return { x: p.x, z: p.z, ry: p.ry, w: p.w + 2, d: p.d + 2 }
  const { w, d } = sizeOf(p)
  if (p.type === 'puerta') return { x: p.x, z: p.z, ry: p.ry, w: w + 2, d: d + 2, soft: true }
  return { x: p.x, z: p.z, ry: p.ry, w: w + 4, d: d + 8 }
}

function inRect(f, x, z) {
  const dx = x - f.x
  const dz = z - f.z
  const c = Math.cos(f.ry)
  const s = Math.sin(f.ry)
  return Math.abs(dx * c - dz * s) < f.w / 2 && Math.abs(dx * s + dz * c) < f.d / 2
}

const SHOP_STYLES = {
  mala: { text: 'MALÁ ARGENTA · EMPANADAS', facade: '#f7f5ef', awning: '#74acdf', bg: '#74acdf', fg: '#ffffff', sun: true, tables: 3 },
  kiosco: { text: 'KIOSCO', facade: '#ffe0b2', awning: '#ff9800', bg: '#ff9800', fg: '#ffffff' },
  peluqueria: { text: 'PELUQUERÍA', facade: '#f4eef7', awning: '#7b4f9e', bg: '#7b4f9e', fg: '#ffffff', barber: true, sub: 'CORTE · COLOR · PEINADOS' },
  barberia: { text: 'BARBERÍA', facade: '#2b2b2b', awning: '#b71c1c', bg: '#111111', fg: '#f5f5f5', barber: true, sub: 'CORTE · BARBA · NAVAJA' },
  farmacia: { text: 'FARMACIA', facade: '#ffffff', awning: '#2e7d32', bg: '#2e7d32', fg: '#ffffff', cross: true },
  parrilla: { text: 'PARRILLA', facade: '#8a5a3c', awning: '#3b2a20', bg: '#2b1d14', fg: '#f4a261', tables: 3, chimney: true },
  pizzeria: { text: 'PIZZERÍA', facade: '#f1e3c8', awning: '#c0392b', bg: '#1e7a3c', fg: '#ffffff', tables: 2 },
  cafe: { text: 'CAFÉ', facade: '#e9dcc9', awning: '#6b4f3a', bg: '#3e2c23', fg: '#f3e9dc', tables: 3, umbrellas: true },
  sushi: { text: 'SUSHI', facade: '#2b2b2b', awning: '#b22222', bg: '#111111', fg: '#ff4d4d', tables: 1 },
  hamburguesas: { text: 'BURGERS', facade: '#c62828', awning: '#ffc107', bg: '#ffc107', fg: '#c62828', tables: 2 },
  bar_cerveceria: { text: 'CERVECERÍA', facade: '#7b4a2a', awning: '#2f1d12', bg: '#1d120b', fg: '#f2b134', tables: 3, barrels: true },
  bar_pub: { text: 'THE IRISH PUB', facade: '#14452f', awning: '#0e2f20', bg: '#0e2f20', fg: '#e7c76b', tables: 1, barrels: true },
  bar_notable: { text: 'BAR NOTABLE', facade: '#efe6d2', awning: '#5a1e1e', bg: '#5a1e1e', fg: '#f4e2b8', tables: 3 },
  heladeria: { text: 'HELADOS', facade: '#fde2e4', awning: '#a2d2ff', bg: '#ffafcc', fg: '#ffffff', tables: 2, umbrellas: true },
}

function addPlaceMeta(L, id, p, T, w, d, h) {
  L.hits.push({ id, ...T.W(0, 0), y: p.y, w, d, h, ry: p.ry })
  if (p.name) L.labels.push({ id, text: p.name, ...T.W(0, 0), y: p.y + h + 5 })
}

// Empanada gigante: media luna dorada con repulgue, parada de canto
function empanada(L, T, lx, lz, y, R, ry, thick = 0.9) {
  const n = 14
  for (let k = 0; k < n; k++) {
    const x0 = -R + (2 * R * k) / n
    const x1 = -R + (2 * R * (k + 1)) / n
    const xm = (x0 + x1) / 2
    const hh = Math.sqrt(Math.max(0, R * R - xm * xm))
    const q = T.W(lx + xm * Math.cos(ry), lz - xm * Math.sin(ry))
    // Más gruesa en el medio, como una empanada de verdad
    const t = thick * (0.55 + 0.45 * (hh / R))
    L.boxes.push({ ...q, y, w: x1 - x0 + 0.02, d: t, h: hh, ry: T.ry + ry, color: k % 2 ? '#d9a441' : '#dfab4a' })
    // Repulgue: bolitas tostadas sobre el borde
    L.boxes.push({ ...q, y: y + hh - 0.12, w: (x1 - x0) * 0.8, d: t * 0.8, h: 0.42, ry: T.ry + ry + (k % 2 ? 0.35 : -0.35), color: '#b8742c' })
  }
}

// Malá Argenta: que se note que es una casa de empanadas argentinas
function empanadaShop(rnd, p, L, T, w, d, h) {
  const y = p.y
  const big = w > 11
  // Empanada gigante en el techo, mirando a la calle
  const R = Math.min(big ? 3.4 : 2.4, w * 0.3)
  L.boxes.push(T.box(0, d / 2 - 1.4, R * 1.6, 1.4, y + h + 0.45, 0.4, '#5b8fc0'))
  empanada(L, T, 0, d / 2 - 1.4, y + h + 0.85, R, 0)
  // Toldo a rayas celeste y blanco
  const n = Math.max(4, Math.round((w * 0.92) / 0.9))
  for (let k = 0; k < n; k++) {
    const lx = -w * 0.46 + ((k + 0.5) * w * 0.92) / n
    L.boxes.push(T.box(lx, d / 2 + 0.9, (w * 0.92) / n + 0.01, 1.85, y + 2.93, 0.24, k % 2 ? '#ffffff' : '#74acdf'))
  }
  // Cartel bajo el toldo y pizarrón en la vereda
  L.signs.push({ ...T.W(0, d / 2 + 1.83), y: y + 2.75, ry: T.ry, w: Math.min(w * 0.8, 9), h: 0.42, text: 'EMPANADAS ARGENTINAS', bg: '#ffffff', fg: '#3d7fc4' })
  L.boxes.push(T.box(w / 2 - 0.9, d / 2 + 2.4, 0.9, 0.5, y, 1.3, '#3b2a20'))
  L.signs.push({ ...T.W(w / 2 - 0.9, d / 2 + 2.66), y: y + 0.8, ry: T.ry, w: 0.8, h: 0.8, text: 'CARNE · POLLO · J&Q', bg: '#1f2a24', fg: '#f3e9dc' })
  // Bandera argentina en un mástil
  L.boxes.push(T.box(-w / 2 + 0.4, d / 2 + 0.2, 0.12, 0.12, y + h, 4.2, '#d6d6d6'))
  ;['#74acdf', '#ffffff', '#74acdf'].forEach((c, i) => L.boxes.push(T.box(-w / 2 + 1.5, d / 2 + 0.2, 2, 0.05, y + h + 3.9 - (i + 1) * 0.4, 0.4, c)))
  L.boxes.push(T.box(-w / 2 + 1.5, d / 2 + 0.17, 0.28, 0.07, y + h + 3.0, 0.28, '#f6b40e'))
  // Vitrina con empanadas en la ventana del frente
  const g = Math.min(4, w * 0.35)
  L.boxes.push(T.box(-w * 0.18, d / 2 + 0.25, g, 0.5, y + 0.8, 0.9, '#cfe8f7'))
  for (let k = 0; k < 4; k++) empanada(L, T, -w * 0.18 - g / 2 + 0.5 + k * ((g - 1) / 3), d / 2 + 0.3, y + 1.7, 0.32, 0, 0.18)
}

// ---------- Malá Argenta por dentro (28/12) ----------
// Local hueco con paredes de revoque blanco y zócalo celeste, ventanas de vidrio de verdad (L.glass) todo alrededor,
// puerta de adelante abierta al salón (barra con vitrina de empanadas, carteles de ofertas, mesas, luces colgantes),
// techo con extractores y aire acondicionado, apliques afuera. Grande: atrás la cocina (mesadas de acero, horno,
// anafe con campana, heladeras, bacha, mesa de armado) con puerta de servicio al estacionamiento del costado (3–4
// cocheras, la camioneta celeste de Malá Argenta y se puede entrar manejando: L.driveAreas).
const MALA_OFFERS = [
  ['6 EMPANADAS = PRECIO DE 4', 'SÁBADOS 16–20 H'],
  ['MENÚ DEL MEDIODÍA 199 Kč', 'LUN–VIE 12–14:30'],
  ['MALÁ ARGENTA CLUB', '−15 % · −20 % · −25 %'],
]
function malaShop(rnd, p, L, id) {
  const T = placeFrame(p)
  const y = p.y
  const { w: W, d, h } = sizeOf(p)
  const big = p.variant === 'grande'
  const ws = big ? 16 : W
  const cx = big ? -W / 2 + ws / 2 : 0
  const xl = cx - ws / 2
  const xr = cx + ws / 2
  const B = (lx, lz, bw, bd, by, bh, c, list = L.boxes) => list.push(T.box(lx, lz, bw, bd, y + by, bh, c))
  const G = (lx, lz, bw, bd, by, bh) => (L.glass ||= []).push(T.box(lx, lz, bw, bd, y + by, bh, '#ffffff'))
  const glow = (lx, lz, hy) => L.lamps.push({ ...T.W(lx, lz), y: y + hy - 5.85, bare: true })
  const sign = (lx, lz, by, sw, sh, text, bg, fg, face = 0) => L.signs.push({ ...T.W(lx, lz), y: y + by, ry: p.ry + face, w: sw, h: sh, text, bg, fg })
  const WALL = '#f4f1ea'
  const BLUE = '#74acdf'
  const FL = 0.15
  const WIN0 = 1.0
  const WIN1 = Math.min(2.7, h - 0.9)
  const DOOR = 2.5
  // Pared a lo largo de un eje con huecos: dir 'x' (z fija) o 'z' (x fija); ops = [{a, b, t: 'win'|'door'}]
  const wall = (dir, fixed, a0, a1, ops) => {
    const piece = (a, b, by, bh, c = WALL) => {
      if (b - a < 0.02 || bh <= 0) return
      const m = (a + b) / 2
      // 0,28 m: con 0,3 el material le dibuja sillares de piedra (queda revocada lisa)
      if (dir === 'x') B(m, fixed, b - a, 0.28, by, bh, c)
      else B(fixed, m, 0.28, b - a, by, bh, c)
    }
    const glass = (a, b, by, bh) => {
      const m = (a + b) / 2
      if (dir === 'x') G(m, fixed, b - a, 0.06, by, bh)
      else G(fixed, m, 0.06, b - a, by, bh)
    }
    const frame = (a, b, by, bh) => {
      for (const q of [a, b]) piece(q - 0.05, q + 0.05, by, bh, '#3a3f44')
      piece(a, b, by + bh - 0.06, 0.06, '#3a3f44')
    }
    let cur = a0
    for (const o of [...ops].sort((u, v) => u.a - v.a)) {
      piece(cur, o.a, 0, h)
      if (o.t === 'win') {
        piece(o.a, o.b, 0, WIN0)
        piece(o.a, o.b, WIN0 - 0.08, 0.08, '#d9d3c7')
        glass(o.a, o.b, WIN0, WIN1 - WIN0)
        frame(o.a, o.b, WIN0, WIN1 - WIN0)
        piece(o.a, o.b, WIN1, h - WIN1)
      } else {
        piece(o.a, o.b, DOOR, h - DOOR)
        frame(o.a, o.b, 0, DOOR)
      }
      cur = o.b
    }
    piece(cur, a1, 0, h)
    // Zócalo celeste (29/12: con hueco en cada puerta; antes corría de punta a punta y quedaba una barrera de 0,5 m
    // en el piso de la entrada que le "cortaba las piernas" a la gente que pasaba)
    let z0 = a0
    const zoc = (u, v) => {
      if (v - u < 0.02) return
      const m = (u + v) / 2
      if (dir === 'x') B(m, fixed + (fixed > 0 ? 0.16 : -0.16), v - u, 0.04, 0, 0.5, BLUE)
      else B(fixed + (fixed > cx ? 0.16 : -0.16), m, 0.04, v - u, 0, 0.5, BLUE)
    }
    for (const o of [...ops].sort((u, v) => u.a - v.a)) if (o.t === 'door') (zoc(z0, o.a), (z0 = o.b))
    zoc(z0, a1)
  }
  const wins = (a0, a1, skip = []) => {
    const out = []
    const n = Math.max(1, Math.floor((a1 - a0) / 2.8))
    const st = (a1 - a0) / n
    for (let k = 0; k < n; k++) {
      const m = a0 + st * (k + 0.5)
      if (skip.some(([u, v]) => m + 0.9 > u && m - 0.9 < v)) continue
      out.push({ a: m - Math.min(0.9, st * 0.35), b: m + Math.min(0.9, st * 0.35), t: 'win' })
    }
    return out
  }
  const doorW = big ? 2.4 : 1.8
  const zk = big ? -d / 2 + d * 0.42 : -d / 2 // pared de la cocina (grande)
  // Piso de baldosas y paredes
  B(cx, 0, ws, d, 0, FL, '#d8c7ad')
  // Piso por donde se camina adentro (People: sin esto la persona quedaba en el terreno, 15–40 cm bajo las baldosas)
  ;(L.walkFloors ||= []).push({ ...T.W(cx, 0), w: ws - 0.3, d: d - 0.3, ry: p.ry || 0, y: y + FL })
  for (let lx = xl + 0.6; lx < xr; lx += 0.6) B(lx, 0, 0.02, d - 0.4, FL, 0.005, '#b9a68a')
  wall('x', d / 2 - 0.15, xl, xr, [{ a: cx - doorW / 2, b: cx + doorW / 2, t: 'door' }, ...wins(xl + 0.4, xr - 0.4, [[cx - doorW / 2 - 0.4, cx + doorW / 2 + 0.4]])])
  const backDoorZ = big ? -d / 2 + 2.2 : null
  wall('x', -d / 2 + 0.15, xl, xr, big ? [] : wins(xl + 0.4, xr - 0.4))
  wall('z', xl + 0.15, -d / 2, d / 2, wins(-d / 2 + 0.4, d / 2 - 0.4))
  // Grande: ventanilla del Auto Malá en la pared de la cocina que da al estacionamiento (entre la puerta de servicio y la
  // pared del salón)
  const winZ = big ? (backDoorZ + 0.6 + zk) / 2 : null
  wall('z', xr - 0.15, -d / 2, d / 2, [...(big ? [{ a: backDoorZ - 0.6, b: backDoorZ + 0.6, t: 'door' }, { a: winZ - 0.7, b: winZ + 0.7, t: 'win' }] : []), ...wins(big ? zk + 0.4 : -d / 2 + 0.4, d / 2 - 0.4)])
  // Puertas de vidrio abiertas (corridas adentro) y cartel arriba de la puerta
  for (const sd of [-1, 1]) G(cx + sd * (doorW / 2 + 0.45), d / 2 - 0.45, doorW / 2, 0.05, 0.05, DOOR - 0.1)
  sign(cx, d / 2 + 0.03, h - 0.75, Math.min(ws * 0.8, 9), Math.min(0.9, h * 0.18), 'MALÁ ARGENTA · EMPANADAS', '#ffffff', '#3d7fc4')
  // Toldo a rayas sobre el frente, apliques a los costados de la puerta
  const n = Math.max(4, Math.round((ws * 0.92) / 0.9))
  for (let k = 0; k < n; k++) B(xl + ws * 0.04 + ((k + 0.5) * ws * 0.92) / n, d / 2 + 0.85, (ws * 0.92) / n + 0.01, 1.7, WIN1 + 0.1, 0.22, k % 2 ? '#ffffff' : BLUE)
  for (const sd of [-1, 1]) {
    B(cx + sd * (doorW / 2 + 0.5), d / 2 + 0.06, 0.18, 0.12, 2.3, 0.3, '#2b2f33')
    glow(cx + sd * (doorW / 2 + 0.5), d / 2 + 0.25, 2.35)
  }
  for (const lz of [d / 2 - 3, -d / 2 + 3]) for (const lx of [xl - 0.06, xr + 0.06]) glow(lx + (lx < cx ? -0.15 : 0.15), lz, h - 1.2)
  // Techo: losa con parapeto, extractores de hongo, aire acondicionado y la empanada gigante
  B(cx, 0, ws + 0.3, d + 0.3, h, 0.35, '#e3ded5')
  for (const [lx, lz, bw, bd] of [[cx, d / 2, ws + 0.3, 0.2], [cx, -d / 2, ws + 0.3, 0.2], [xl, 0, 0.2, d + 0.3], [xr, 0, 0.2, d + 0.3]]) B(lx, lz, bw, bd, h + 0.35, 0.55, '#d4cec3')
  for (let k = 0; k < (big ? 3 : 2); k++) {
    const vx = xl + ws * (0.25 + k * 0.25)
    L.cyls.push({ ...T.W(vx, -d / 2 + 2), y: y + h + 0.35, r: 0.22, h: 0.7, color: '#b8bcc0' })
    L.cyls.push({ ...T.W(vx, -d / 2 + 2), y: y + h + 1.05, r: 0.45, h: 0.35, color: '#9ea3a8' })
  }
  B(xr - 1.6, -d / 4, 1.6, 1.0, h + 0.35, 1.0, '#cfd2d4')
  L.cyls.push({ ...T.W(xr - 1.6, -d / 4), y: y + h + 1.36, r: 0.38, h: 0.04, color: '#4a4f54' })
  if (big) {
    L.cyls.push({ ...T.W(xl + 2.2, zk - 2.5), y: y + h + 0.35, r: 0.35, h: 2.6, color: '#c0c4c8' })
    L.cyls.push({ ...T.W(xl + 2.2, zk - 2.5), y: y + h + 2.95, r: 0.55, h: 0.12, color: '#9ea3a8' })
  }
  const R = Math.min(big ? 3.2 : ws > 8 ? 2.4 : 1.6, ws * 0.3)
  B(cx, d / 2 - 1.6, R * 1.6, 1.4, h + 0.35, 0.4, '#5b8fc0')
  empanada(L, T, cx, d / 2 - 1.6, y + h + 0.75, R, 0)
  // Bandera argentina
  B(xl + 0.4, d / 2 + 0.2, 0.12, 0.12, h, 4.2, '#d6d6d6')
  ;['#74acdf', '#ffffff', '#74acdf'].forEach((c, i) => B(xl + 1.5, d / 2 + 0.2, 2, 0.05, h + 3.9 - (i + 1) * 0.4, 0.4, c))
  B(xl + 1.5, d / 2 + 0.17, 0.28, 0.07, h + 3.0, 0.28, '#f6b40e')
  // ---- Salón ----
  const zs0 = big ? zk : -d / 2
  const salD = d / 2 - zs0
  const barZ = zs0 + Math.min(3.2, salD * 0.35)
  const barW = Math.min(ws - 3, Math.max(3, ws * 0.62))
  B(cx, barZ, barW, 0.7, FL, 1.0, '#6d4c41')
  B(cx, barZ + 0.36, barW, 0.04, FL + 0.1, 0.8, BLUE)
  B(cx, barZ, barW + 0.1, 0.8, FL + 1.0, 0.05, '#eae6df')
  G(cx - barW * 0.12, barZ + 0.05, barW * 0.6, 0.5, FL + 1.05, 0.45)
  for (let k = 0; k < Math.max(3, Math.floor(barW * 0.6 / 0.55)); k++) empanada(L, T, cx - barW * 0.42 + 0.3 + k * 0.55, barZ + 0.05, y + FL + 1.12, 0.2, 0, 0.12)
  B(cx + barW * 0.32, barZ, 0.45, 0.4, FL + 1.05, 0.3, '#2b2f33')
  B(cx + barW * 0.32, barZ + 0.12, 0.35, 0.05, FL + 1.4, 0.25, '#111')
  // Detrás de la barra: estantes y los carteles (menú + ofertas de la web)
  const wallZ = zs0 + 0.32
  B(cx, wallZ + 0.12, Math.min(ws - 1.5, barW + 1), 0.3, FL + 1.2, 0.04, '#8d6e63')
  sign(cx, wallZ + 0.02, h - 1.0, Math.min(ws - 1.6, 6.5), 0.7, 'EMPANADAS ARGENTINAS · 12+ SABORES', '#1f2a24', '#f3e9dc')
  const ofs = MALA_OFFERS.slice(0, ws >= 10 ? 3 : 2)
  const ow = Math.min(2.4, (ws - 1.6) / ofs.length - 0.2)
  ofs.forEach(([t1, t2], i) => {
    const ox = cx + (i - (ofs.length - 1) / 2) * (ow + 0.2)
    sign(ox, wallZ + 0.02, 2.35, ow, 0.55, t1, i === 0 ? '#f6b40e' : i === 1 ? BLUE : '#ffffff', '#1f2a24')
    sign(ox, wallZ + 0.02, 1.85, ow, 0.4, t2, '#1f2a24', '#ffffff')
  })
  // Cartel de la oferta también en la vereda (pizarrón) y en la vidriera
  B(xr - 0.9, d / 2 + 2.3, 0.9, 0.5, 0, 1.3, '#3b2a20')
  sign(xr - 0.9, d / 2 + 2.56, 0.8, 0.8, 0.8, '6 × 4 · SÁB 16–20', '#1f2a24', '#f3e9dc')
  sign(xl + ws * 0.22, d / 2 + 0.02, 2.1, Math.min(2.6, ws * 0.28), 0.45, 'MENÚ 199 Kč', '#f6b40e', '#1f2a24')
  // Mesas con sillas junto a las ventanas, banco largo, plantas y luces colgantes
  const tz0 = barZ + 1.6
  for (let tz = tz0; tz < d / 2 - 1.2; tz += 2.1) {
    for (const sd of [-1, 1]) {
      const tx = sd < 0 ? xl + 1.1 : xr - 1.1
      if (Math.abs(tx - cx) < doorW / 2 + 1 && tz > d / 2 - 2.5) continue
      L.cyls.push({ ...T.W(tx, tz), y: y + FL, r: 0.06, h: 0.72, color: '#2b2f33' })
      L.cyls.push({ ...T.W(tx, tz), y: y + FL + 0.72, r: 0.42, h: 0.04, color: '#efe9df' })
      for (const c of [-0.7, 0.7]) B(tx, tz + c, 0.42, 0.42, FL, 0.45, '#5b8fc0')
    }
  }
  for (const lx of [xl + 0.6, xr - 0.6]) {
    L.cyls.push({ ...T.W(lx, d / 2 - 0.7), y: y + FL, r: 0.25, h: 0.5, color: '#8d6e63' })
    L.trees.push({ ...T.W(lx, d / 2 - 0.7), y: y + FL + 0.5, s: 0.25, kind: 'redondo' })
  }
  for (let lz = barZ + 1; lz < d / 2 - 1; lz += 2.6) for (const lx of ws > 8 ? [cx - ws * 0.22, cx + ws * 0.22] : [cx]) {
    B(lx, lz, 0.03, 0.03, h - 0.9, 0.9, '#2b2f33')
    L.cyls.push({ ...T.W(lx, lz), y: y + h - 1.05, r: 0.28, h: 0.2, color: '#f6b40e' })
    glow(lx, lz, h - 1.15)
  }
  glow(cx, barZ - 0.6, h - 0.6)
  // La gente entra por la puerta al salón (hasta la barra)
  const W2 = (lx, lz, yy) => ({ ...T.W(lx, lz), y: y + yy })
  const links = (L.walkLinks ||= [])
  links.push([W2(cx, d / 2 + 3, FL), W2(cx, d / 2 + 0.4, FL), W2(cx, d / 2 - 1, FL)])
  links.push([W2(cx, d / 2 - 1, FL), W2(cx, barZ + 1, FL)])
  if (big) {
    // ---- Cocina (atrás) ----
    const kd = zk + d / 2
    wall('x', zk, xl + 0.3, xr - 0.3, [{ a: cx + barW / 2 - 0.2, b: cx + barW / 2 + 0.9, t: 'door' }])
    B(cx, -d / 2 + kd / 2, ws - 0.6, kd - 0.3, FL, 0.01, '#c9ccce')
    for (const lz of [-d / 2 + 0.75]) B(cx, lz, ws - 1.2, 0.9, FL, 0.9, '#c0c4c8')
    B(cx, -d / 2 + 0.75, ws - 1.2, 0.95, FL + 0.9, 0.04, '#dfe3e6')
    B(xl + 2.2, -d / 2 + 0.75, 1.6, 0.8, FL + 0.94, 0.05, '#2b2f33')
    for (const k of [-0.4, 0.4]) L.cyls.push({ ...T.W(xl + 2.2 + k, -d / 2 + 0.75), y: y + FL + 0.99, r: 0.2, h: 0.03, color: '#111' })
    B(xl + 2.2, -d / 2 + 0.75, 2.0, 1.1, h - 1.6, 0.7, '#b8bcc0')
    B(xl + 4.6, -d / 2 + 0.75, 1.2, 0.9, FL, 1.5, '#8d9196')
    B(xl + 4.6, -d / 2 + 1.21, 1.0, 0.03, FL + 0.4, 0.7, '#2b2f33')
    glow(xl + 4.6, -d / 2 + 1.25, 0.75)
    B(xr - 3.0, -d / 2 + 0.75, 0.7, 0.5, FL + 0.7, 0.24, '#9ea3a8')
    for (const k of [0, 1]) B(xl + 0.6, zk - 1.2 - k * 1.3, 0.8, 1.2, FL, 2.0, '#dfe3e6')
    B(cx + 0.5, -d / 2 + kd * 0.55, 3.2, 1.2, FL, 0.9, '#c0c4c8')
    B(cx + 0.5, -d / 2 + kd * 0.55, 3.3, 1.3, FL + 0.9, 0.04, '#dfe3e6')
    for (let k = 0; k < 6; k++) empanada(L, T, cx - 0.7 + k * 0.45, -d / 2 + kd * 0.55, y + FL + 0.96, 0.17, 0, 0.1)
    for (let k = 0; k < 4; k++) B(xl + 1.0 + k * 0.5, -d / 2 + 0.35, 0.35, 0.3, FL + 1.7 + (k % 2) * 0.4, 0.3, '#f6f2ea')
    for (const lx of [cx - ws * 0.25, cx + ws * 0.25]) {
      B(lx, -d / 2 + kd / 2, 1.2, 0.3, h - 0.08, 0.06, '#f4f4f4')
      glow(lx, -d / 2 + kd / 2, h - 0.25)
    }
    sign(xr + 0.03, backDoorZ, DOOR + 0.8, 1.3, 0.35, 'COCINA · PERSONAL', '#1f2a24', '#ffffff', Math.PI / 2)
    B(xr + 0.6, backDoorZ, 1.2, 1.4, DOOR, 0.1, '#3a3f44')
    glow(xr + 0.6, backDoorZ + 0.9, DOOR - 0.1)
    // ---- Estacionamiento al costado ----
    const px0 = xr + 0.5
    const px1 = W / 2
    const pw = px1 - px0
    const pc = (px0 + px1) / 2
    if (pw > 7) {
      B(pc, 0, pw, d + 4, 0, 0.12, '#26272a')
      B(pc, d / 2 + 2.6, pw, 1.2, 0, 0.13, '#26272a')
      for (const lx of [px0, px1]) B(lx, 0, 0.15, d + 4, 0, 0.2, '#bdb6a8')
      const aisle = Math.min(6, pw - 5.2)
      const sx0 = px0 + aisle
      const nS = Math.floor((d - 1) / 2.7)
      for (let k = 0; k <= nS; k++) B(sx0 + (px1 - sx0) / 2, -d / 2 + 0.5 + k * 2.7, px1 - sx0 - 0.3, 0.1, 0.12, 0.01, '#ffffff')
      for (let k = 0; k < nS; k++) {
        const sz = -d / 2 + 0.5 + (k + 0.5) * 2.7
        const cxx = sx0 + (px1 - sx0) / 2 + 0.2
        if (k === 0) {
          // La camioneta de Malá Argenta (celeste) en la primera cochera, con su cartel
          L.cars.push({ ...T.W(cxx, sz), y: y + 0.2, ry: p.ry + Math.PI / 2, color: BLUE, kind: 'van', parked: true, mala: true })
          sign(px1 - 0.05, sz, 1.6, 2.2, 0.5, 'MALÁ ARGENTA', '#ffffff', '#3d7fc4', -Math.PI / 2)
        } else if (rnd() < 0.55) L.cars.push({ ...T.W(cxx, sz), y: y + 0.2, ry: p.ry + Math.PI / 2 + (rnd() < 0.5 ? Math.PI : 0), color: pick(rnd, CAR_COLORS), kind: rnd() < 0.5 ? 'sedan' : 'hatch', parked: true, lotCar: true })
      }
      B(pc, d / 2 - 1.5, 0.3, 1.4, 0.12, 0.01, '#ffffff')
      // ---- Auto Malá (29/12): carril pegado a la pared (el conductor queda del lado del local, yendo hacia el fondo):
      // cartel de entrada, menú con parlante y ventanilla de retiro con alero, luz y mostrador. L.driveThrus → App
      // (DriveThru.jsx): manejando, al pasar por el menú se pide y en la ventanilla se retira.
      {
        const lx = px0 + Math.min(1.9, aisle / 2)
        const mz = Math.min(d / 2 - 3.5, zk + 3)
        for (const k of [0, 1, 2]) B(lx, d / 2 - 4 - k * 4.5, 0.35, 1.5, 0.12, 0.01, '#f1d25a')
        B(lx, mz + 0.9, aisle - 0.6, 0.12, 0.12, 0.01, '#ffffff')
        B(px0 + 0.35, d / 2 + 1.2, 0.12, 0.12, 0, 2.7, '#5f6368')
        sign(px0 + 0.35, d / 2 + 1.27, 2.35, 1.5, 0.55, '🚗 AUTO MALÁ', '#74acdf', '#ffffff')
        // Menú: pantalla alta con las ofertas, techito y parlante a la altura de la ventanilla del auto
        B(px0 + 0.45, mz, 0.3, 1.9, 0, 2.3, '#2b2f33')
        B(px0 + 0.45, mz, 0.5, 2.2, 2.3, 0.12, '#74acdf')
        sign(px0 + 0.62, mz, 1.75, 1.7, 0.4, 'AUTO MALÁ · MENÚ', '#74acdf', '#ffffff', Math.PI / 2)
        sign(px0 + 0.62, mz, 1.3, 1.7, 0.36, '6 EMPANADAS 399 Kč', '#ffffff', '#3d7fc4', Math.PI / 2)
        sign(px0 + 0.62, mz, 0.9, 1.7, 0.36, 'MENÚ 199 Kč · ALFAJOR 45', '#ffffff', '#3d7fc4', Math.PI / 2)
        glow(px0 + 0.9, mz, 2.25)
        B(px0 + 0.55, mz - 1.6, 0.35, 0.35, 0, 1.15, '#3a3f44')
        B(px0 + 0.75, mz - 1.6, 0.06, 0.25, 0.85, 0.25, '#111111')
        // Ventanilla de retiro
        B(xr + 0.25, winZ, 0.5, 1.6, WIN0 - 0.04, 0.06, '#c0c4c8')
        B(xr + 0.6, winZ, 1.2, 2.4, h - 1.4, 0.15, '#74acdf')
        sign(xr + 0.02, winZ, h - 0.95, 1.6, 0.36, 'RETIRÁ AQUÍ', '#ffffff', '#3d7fc4', Math.PI / 2)
        glow(xr + 0.9, winZ, h - 1.5)
        ;(L.driveThrus ||= []).push({ id, name: p.name || 'Malá Argenta', menu: { ...T.W(lx, mz), y }, win: { ...T.W(lx, winZ), y } })
      }
      B(px1 - 0.5, d / 2 + 1.4, 0.12, 0.12, 0, 2.6, '#5f6368')
      sign(px1 - 0.5, d / 2 + 1.47, 2.4, 0.9, 0.9, 'P', '#1e4f9a', '#ffffff')
      sign(px1 - 0.5, d / 2 + 1.47, 1.75, 1.6, 0.35, 'CLIENTES', '#ffffff', '#1e4f9a')
      L.lamps.push({ ...T.W(px1 - 0.6, -d / 4), y, modern: true, ry: p.ry - Math.PI / 2 })
      ;(L.driveAreas ||= []).push({ ...T.W(pc, 1), ry: p.ry || 0, w: pw - 0.6, d: d + 3, y: y + 0.12 })
      links.push([W2(pc, d / 2 + 3, 0.12), W2(px0 + 1.2, backDoorZ, 0.12)])
      links.push([W2(px0 + 1.2, backDoorZ, 0.12), W2(xr - 1.2, backDoorZ, FL)])
    }
  }
  addPlaceMeta(L, id, p, T, W, d, h)
}

// Máquina de boletos de Transportes Nacionales Govinda (29/12): mueble amarillo con pantalla, teclado, ranura y
// cartel; mira a local +z (+ ry0). L.ticketMachines = dónde están (caminando, tecla T compra: TicketMachines.jsx)
// Baños públicos (2/1/2027, "en las estaciones centrales poné asientos y baños públicos… que se pueda entrar"; también
// en estaciones de tren): bloque de U (frente) × D (fondo) con DAMAS y CABALLEROS lado a lado; cada uno con puerta
// abierta de 0,95 m (se entra caminando: las paredes bloquean, el hueco no), 2 cubículos con inodoro y puerta
// entornada, mesada con 2 bachas, espejo, luz y techo; cartel arriba de cada puerta. ax 'z' = el frente mira a local
// ±z (s), 'x' = a local ±x. ba = carteles estilo subte porteño.
function publicToilets(L, T, p, cx, cz, U, D, y, ax, s, ba) {
  // (2/1/2027 captura x35 "más reales, el doble de grandes, con piletas, espejo; el de hombres con cabina y
  // mingitorio"): cada baño = puerta al medio del frente, piletas con espejo corrido contra la pared de afuera,
  // cubículos contra el fondo (tabiques levantados del piso, puerta abierta hacia adentro, inodoro con tapa y
  // mochila, portarrollo), mingitorios con separadores en la pared del medio (caballeros) o cambiador (damas),
  // secamanos, cesto, zócalo de cerámica y luces
  const H = 2.8
  const ry0 = p.ry || 0
  const P = (u, v) => (ax === 'z' ? [cx + u, cz + s * (D / 2 - v)] : [cx + s * (D / 2 - v), cz + u])
  const X = (u, v, wu, dv, yy, hh, c, list = L.boxes) => {
    const [x, z] = P(u, v)
    list.push(T.box(x, z, ax === 'z' ? wu : dv, ax === 'z' ? dv : wu, yy, hh, c))
  }
  const Cy = (u, v, yy, r, hh, c) => L.cyls.push({ ...T.W(...P(u, v)), y: yy, r, h: hh, color: c })
  const face = ax === 'z' ? (s > 0 ? ry0 : ry0 + Math.PI) : ry0 + (s > 0 ? Math.PI / 2 : -Math.PI / 2)
  const TH = 0.12
  const WALL = '#eef0ee'
  const TILE = '#cfdde2'
  const PART = '#7f8c93'
  const PORC = '#f6f6f3'
  const CHROME = '#c9ced3'
  if (import.meta.env.DEV) (L.__wc ||= []).push({ c: T.W(...P(0, D / 2)), w: ax === 'z' ? U : D, d: ax === 'z' ? D : U, ry: ry0, y, n0: L.boxes.length })
  // (DEV: sin techo para mirar de arriba en capturas)
  if (!(import.meta.env.DEV && globalThis.localStorage?.getItem('dbgNoWcRoof'))) X(0, D / 2, U + TH, D + TH, y + H, 0.12, '#dcd8cf')
  X(0, D - TH / 2, U, TH, y, H, WALL)
  for (const e of [-1, 1]) X((e * (U - TH)) / 2, D / 2, TH, D, y, H, WALL)
  X(0, D / 2, TH, D, y, H, WALL)
  const rooms = [[-U / 4, 'DAMAS', '#c2185b', false], [U / 4, 'CABALLEROS', '#1565c0', true]]
  for (const [uc, txt, col, men] of rooms) {
    const rw = U / 2 - TH
    const out = Math.sign(uc) // lado de la pared de afuera
    const a0 = uc - rw / 2
    const a1 = uc + rw / 2
    const uOut = uc + out * (rw / 2) // cara interior de la pared de afuera
    const uMid = uc - out * (rw / 2) // cara interior de la pared del medio
    // Piso de porcelanato con juntas
    X(uc, D / 2, rw, D, y, 0.03, '#c3cacd')
    for (let k = 1; k < rw / 0.6; k++) X(a0 + k * 0.6, D / 2, 0.012, D - 0.1, y + 0.03, 0.004, '#9aa3a7')
    for (let k = 1; k < D / 0.6; k++) X(uc, k * 0.6, rw - 0.1, 0.012, y + 0.03, 0.004, '#9aa3a7')
    // Revestimiento de cerámica hasta 1,5 m en las paredes de adentro
    X(uOut - out * 0.01, D / 2, 0.02, D - 0.2, y, 1.5, TILE)
    X(uMid + out * 0.01, D / 2, 0.02, D - 0.2, y, 1.5, TILE)
    X(uc, D - TH - 0.01, rw, 0.02, y, 1.5, TILE)
    // Frente con la puerta al medio (hueco 1,0 m)
    const g0 = uc - 0.5
    const g1 = uc + 0.5
    X((a0 + g0) / 2, TH / 2, g0 - a0, TH, y, H, WALL)
    X((g1 + a1) / 2, TH / 2, a1 - g1, TH, y, H, WALL)
    X(uc, TH / 2, 1.0, TH, y + 2.15, H - 2.15, WALL)
    X(uc, TH / 2 + 0.01, 1.1, TH + 0.02, y + 2.1, 0.06, '#8d9196')
    // Mampara de vista detrás de la puerta (no se ve adentro desde el hall)
    X(uc - out * 0.4, 1.05, 1.6, 0.06, y + 0.15, 1.95, PART)
    const [sx, sz] = P(uc, -0.03)
    L.signs.push({ ...T.W(sx, sz), y: y + 2.42, ry: face, w: 1.5, h: 0.32, text: txt, bg: ba ? '#161718' : col, fg: '#ffffff', ...(ba ? { ba: true } : {}) })
    // Cubículos contra el fondo
    const CD = 1.55
    const v0 = D - TH - CD
    const nC = Math.max(1, Math.floor((rw - (men ? 0 : 0)) / 1.0))
    const cw = rw / nC
    for (let k = 0; k < nC; k++) {
      const c0 = a0 + k * cw
      const cu = c0 + cw / 2
      if (k > 0) X(c0, D - TH - CD / 2, 0.04, CD, y + 0.15, 1.9, PART)
      // Frente del cubículo: parantes a los costados de la puerta + dintel
      const dw = Math.min(0.68, cw - 0.2)
      const p0 = cu - dw / 2
      const p1 = cu + dw / 2
      X((c0 + p0) / 2, v0, p0 - c0, 0.04, y + 0.15, 1.9, PART)
      X((p1 + c0 + cw) / 2, v0, c0 + cw - p1, 0.04, y + 0.15, 1.9, PART)
      // Puerta abierta hacia adentro, pegada al tabique (con manija y cerradura libre/ocupado)
      X(p1 - 0.02, v0 + dw / 2, 0.03, dw, y + 0.15, 1.85, '#8e9aa1')
      X(p1 - 0.05, v0 + dw - 0.06, 0.03, 0.03, y + 1.0, 0.12, CHROME)
      // Inodoro: taza, asiento, tapa levantada, mochila con botón; portarrollo en el tabique
      const tv = D - TH - 0.45
      Cy(cu, tv, y, 0.17, 0.38, PORC)
      Cy(cu, tv - 0.04, y + 0.38, 0.2, 0.04, '#fafafa')
      X(cu, D - TH - 0.24, 0.38, 0.03, y + 0.42, 0.4, '#fafafa')
      X(cu, D - TH - 0.1, 0.44, 0.18, y + 0.42, 0.42, PORC)
      X(cu, D - TH - 0.1, 0.08, 0.1, y + 0.845, 0.01, CHROME)
      X(c0 + 0.05, D - TH - 0.7, 0.03, 0.14, y + 0.7, 0.14, CHROME)
      Cy(c0 + 0.1, D - TH - 0.7, y + 0.66, 0.06, 0.1, '#ffffff')
      ;(L.lightBoxes ||= []).push({ ...T.W(...P(cu, D - TH - CD / 2)), y: y + H - 0.08, w: 0.3, d: 0.3, h: 0.04, ry: ry0 })
    }
    // Piletas: mesada contra la pared de afuera entre la puerta y los cubículos, bachas con grifería, espejo corrido
    // con luz arriba, dispenser de jabón
    const s0 = 1.5
    const s1 = v0 - 0.5
    const sL = s1 - s0
    if (sL > 0.9) {
      const mu = uOut - out * 0.28
      X(mu, (s0 + s1) / 2, 0.56, sL, y + 0.82, 0.06, '#d8d2c6')
      X(mu, (s0 + s1) / 2, 0.5, sL, y + 0.12, 0.7, '#9b8a74')
      const nS = Math.max(1, Math.floor(sL / 0.75))
      for (let k = 0; k < nS; k++) {
        const sv = s0 + (k + 0.5) * (sL / nS)
        Cy(mu + out * 0.02, sv, y + 0.8, 0.17, 0.09, '#ffffff')
        X(uOut - out * 0.06, sv, 0.12, 0.04, y + 0.88, 0.2, CHROME)
        X(uOut - out * 0.13, sv, 0.12, 0.03, y + 1.06, 0.03, CHROME)
        X(uOut - out * 0.05, sv + 0.22, 0.06, 0.08, y + 1.1, 0.16, '#e6e6e6')
      }
      // (uOut es el eje de la pared de afuera: la cara de adentro está a TH/2; antes el espejo quedaba dentro de la pared)
      const uF = uOut - out * (TH / 2)
      X(uF - out * 0.012, (s0 + s1) / 2, 0.02, sL, y + 1.05, 1.0, '#b8cdd6')
      // Espejo que refleja (Mirrors.jsx: solo el más cercano a la cámara, a < 8 m): plano delante del vidrio mirando
      // al baño (−out en u)
      {
        const nl = ax === 'z' ? [-out, 0] : [0, -out]
        const c0 = Math.cos(ry0)
        const s0r = Math.sin(ry0)
        ;(L.mirrors ||= []).push({ ...T.W(...P(uF - out * 0.024, (s0 + s1) / 2)), y: y + 1.55, w: sL - 0.04, h: 0.98, ry: Math.atan2(nl[0] * c0 + nl[1] * s0r, -nl[0] * s0r + nl[1] * c0) })
      }
      X(uF - out * 0.012, (s0 + s1) / 2, 0.03, sL + 0.06, y + 1.02, 0.03, CHROME)
      L.lightBoxes.push({ ...T.W(...P(uOut - out * 0.06, (s0 + s1) / 2)), y: y + 2.12, w: ax === 'z' ? 0.06 : sL, d: ax === 'z' ? sL : 0.06, h: 0.05, ry: ry0 })
      // Secamanos y cesto después de las piletas
      X(uOut - out * 0.1, s0 - 0.35, 0.18, 0.3, y + 1.15, 0.32, '#e8e8e8')
      Cy(uOut - out * 0.25, s0 - 0.75, y, 0.18, 0.6, '#5f6368')
    }
    if (men) {
      // Mingitorios con separadores en la pared del medio
      const m0 = 1.6
      const m1 = v0 - 0.4
      const nU = m1 - m0 > 0.7 ? Math.floor((m1 - m0) / 0.75) : 0
      for (let k = 0; k < nU; k++) {
        const mv = m0 + (k + 0.5) * ((m1 - m0) / nU)
        const mu = uMid + out * 0.17
        X(mu, mv, 0.32, 0.4, y + 0.45, 0.62, PORC)
        X(mu + out * 0.06, mv, 0.22, 0.3, y + 0.5, 0.36, '#dfe4e6')
        X(uMid + out * 0.04, mv, 0.04, 0.05, y + 1.07, 0.35, CHROME)
        X(uMid + out * 0.08, mv, 0.08, 0.08, y + 1.35, 0.1, CHROME)
        if (k < nU - 1) X(uMid + out * 0.25, mv + (m1 - m0) / nU / 2, 0.45, 0.03, y + 0.55, 0.9, PART)
      }
    } else {
      // Cambiador de bebés rebatible en la pared del medio
      const mv = (1.6 + v0) / 2
      X(uMid + out * 0.42, mv, 0.8, 0.9, y + 0.85, 0.08, '#f2f2f0')
      X(uMid + out * 0.05, mv, 0.1, 0.9, y + 0.7, 0.3, '#c9ced3')
      X(uMid + out * 0.02, mv, 0.02, 0.5, y + 1.3, 0.35, '#f8bbd0')
    }
    for (const lv of [D * 0.3, D * 0.62]) L.lightBoxes.push({ ...T.W(...P(uc, lv)), y: y + H - 0.08, w: 0.6, d: 0.6, h: 0.05, ry: ry0 })
  }
  const [bx, bz] = P(0, -0.04)
  L.signs.push({ ...T.W(bx, bz), y: y + H - 0.02 + 0.3, ry: face, w: 2.4, h: 0.4, text: '🚻 BAÑOS', bg: ba ? '#161718' : '#1f3a5f', fg: '#ffffff', ...(ba ? { ba: true } : {}) })
}

// Banco con respaldo (asiento bajo = se pisa; respaldo); ax/s como publicToilets: el que se sienta mira a local ±z / ±x
function benchSeat(L, T, lx, lz, len, y, ax, s) {
  const bw = ax === 'z' ? len : 0.5
  const bd = ax === 'z' ? 0.5 : len
  L.boxes.push(T.box(lx, lz, bw, bd, y + 0.42, 0.06, '#7a5a3a'))
  for (const e of [-1, 1]) L.boxes.push(T.box(ax === 'z' ? lx + e * (len / 2 - 0.2) : lx, ax === 'z' ? lz : lz + e * (len / 2 - 0.2), 0.08, 0.08, y, 0.42, '#3a3d42'))
  const bx = ax === 'x' ? lx - s * 0.22 : lx
  const bz = ax === 'z' ? lz - s * 0.22 : lz
  L.boxes.push(T.box(bx, bz, ax === 'z' ? len : 0.05, ax === 'z' ? 0.05 : len, y + 0.55, 0.45, '#7a5a3a'))
  // Lugar para sentarse (mirando hacia adelante del respaldo)
  const R0 = T.ry || 0
  ;(L.seats0 ||= []).push({ ...T.W(lx, lz), y: y + 0.48, ax: ax === 'z' ? R0 + Math.PI / 2 : R0, len, wid: 0.5, face: ax === 'z' ? R0 + (s > 0 ? 0 : Math.PI) : R0 + (s > 0 ? Math.PI / 2 : -Math.PI / 2) })
}

function ticketMachine(L, T, lx, lz, y, ry0 = 0) {
  const R = T.ry + ry0
  const c = Math.cos(ry0)
  const s = Math.sin(ry0)
  const at = (fx, fz) => T.W(lx + fx * c + fz * s, lz - fx * s + fz * c)
  L.boxes.push({ ...T.box(lx, lz, 0.8, 0.5, y, 1.7, '#f2c318'), ry: R })
  L.boxes.push({ ...T.box(lx, lz, 0.84, 0.54, y + 1.7, 0.25, '#1d1d1f'), ry: R })
  L.signs.push({ ...at(0, 0.27), y: y + 1.82, ry: R, w: 0.78, h: 0.2, text: 'BOLETOS · TNG', bg: '#1d1d1f', fg: '#f2c318' })
  L.signs.push({ ...at(0, 0.26), y: y + 1.38, ry: R, w: 0.5, h: 0.34, text: '', bg: '#2a6ea8', fg: '#2a6ea8' })
  L.boxes.push({ ...T.box(lx, lz, 0.4, 0.62, y + 0.98, 0.16, '#3a3f44'), ry: R })
  L.boxes.push({ ...T.box(lx, lz, 0.3, 0.56, y + 0.45, 0.08, '#111111'), ry: R })
  const P = at(0, 0.9)
  ;(L.ticketMachines ||= []).push({ x: P.x, z: P.z, y })
}

// Cajero automático: mueble con pantalla y teclado, cartel azul arriba
function atmMachine(L, T, lx, lz, y, ry0 = 0) {
  L.boxes.push({ ...T.box(lx, lz, 1.0, 0.7, y, 1.75, '#5f6870'), ry: T.ry + ry0 })
  L.signs.push({ ...T.W(lx, lz + 0.36), y: y + 1.35, ry: T.ry + ry0, w: 0.55, h: 0.36, text: '', bg: '#29a3ff', fg: '#29a3ff' })
  L.boxes.push({ ...T.box(lx, lz + 0.38, 0.5, 0.12, y + 0.85, 0.06, '#2a2d31'), ry: T.ry + ry0 })
  L.signs.push({ ...T.W(lx, lz + 0.36), y: y + 1.95, ry: T.ry + ry0, w: 0.95, h: 0.28, text: 'ATM · CAJERO', bg: '#0a3d91', fg: '#ffffff' })
  L.boxes.push({ ...T.box(lx, lz, 1.1, 0.8, y + 1.75, 0.38, '#0a3d91'), ry: T.ry + ry0 })
}
function atm(rnd, p, L, id) {
  const T = placeFrame(p)
  L.boxes.push(T.box(0, 0, 2.2, 1.4, p.y, 0.08, '#9aa0a6'))
  atmMachine(L, T, 0, 0, p.y)
  addPlaceMeta(L, id, p, T, 2, 1.4, 2.4)
}

// Banco: clásico (escalinata, columnas y frontón) o moderno (vidrio azul); siempre con cajero en la fachada
// ---------- Teatros y cines (todas las épocas: p.variant = época) ----------
// Frente = +z local. Marquesina con lamparitas (L.lamps bare se prenden de noche), cartel con el nombre y afiches.
function showKit(L, T, p, y) {
  const B = (lx, lz, w, d, by, h, c, list = L.boxes) => list.push(T.box(lx, lz, w, d, y + by, h, c))
  const C = (lx, lz, r, by, h, c) => L.cyls.push({ ...T.W(lx, lz), y: y + by, r, h, color: c })
  const glow = (lx, lz, hy) => L.lamps.push({ ...T.W(lx, lz), y: y + hy - 5.85, bare: true })
  const poster = (lx, lz, by, w, h, text, bg, fg = '#ffffff') => L.signs.push({ ...T.W(lx, lz), y: y + by, ry: p.ry, w, h, text, bg, fg })
  // Marquesina: techito saliente con borde de lamparitas
  const marquee = (lz, w, by, c, edge = '#f6d36b') => {
    B(0, lz + 1.4, w, 2.8, by, 0.45, c)
    B(0, lz + 2.82, w, 0.08, by + 0.05, 0.35, edge)
    for (let k = 0; k < Math.max(3, Math.round(w / 2.2)); k++) glow(-w / 2 + 0.6 + (k * (w - 1.2)) / Math.max(2, Math.round(w / 2.2) - 1), lz + 2.7, by - 0.15)
  }
  return { B, C, glow, poster, marquee }
}

const FILMS = ['ESTRENO', 'HOY 21 HS', 'FUNCIÓN 19 HS', '3D', 'SALA 1', 'SALA 2']
const PLAYS = ['HAMLET', 'LA TRAVIATA', 'EL LAGO DE LOS CISNES', 'TANGO', 'CARMEN', 'DON JUAN']

// Puerto: busca solo de qué lado está el agua y arma el muelle ahí (local −z = mar). Cruceros: terminal y amarre
// (el crucero que llega y sale lo anima CityView › CruiseShips con L.ports); comercial: grúas, contenedores y un
// carguero amarrado; deportivo: pontones con veleros y club náutico.
function port(rnd, p, L, id, doc) {
  // Hacia dónde está el agua (16 rumbos, puntos a 30…240 m)
  let best = null
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2
    let wet = 0
    for (let r = 30; r <= 240; r += 30) if (heightAt(doc.terrain, p.x + Math.sin(a) * r, p.z + Math.cos(a) * r) < WATER_Y - 0.3) wet += 1 / r
    if (!best || wet > best.wet) best = { a, wet }
  }
  const seaA = best && best.wet > 0 ? best.a : p.ry + Math.PI
  const sx = Math.sin(seaA)
  const sz = Math.cos(seaA)
  // Orilla: primer punto con agua yendo hacia el mar
  let shore = 0
  for (let r = 0; r < 300; r += 3)
    if (heightAt(doc.terrain, p.x + sx * r, p.z + sz * r) < WATER_Y) {
      shore = r
      break
    }
  const cx = p.x + sx * shore
  const cz = p.z + sz * shore
  const fr = { x: cx, z: cz, ry: Math.atan2(-sx, -sz) }
  const T = placeFrame(fr)
  const v = p.variant || 'cruceros'
  const W = v === 'comercial' ? 360 : v === 'cruceros' ? 300 : 180
  const top = WATER_Y + 1.6
  const B = (lx, lz, w, d, by, h, c) => L.boxes.push({ ...T.box(lx, lz, w, d, by, h, c), keep: true })
  const S = (lx, lz, w, d, by, h, c) => L.shops.push(T.box(lx, lz, w, d, by, h, c))
  const P = (lx, lz) => T.W(lx, lz)
  // Muelle de hormigón (tapa la orilla) con bitas y defensas
  const qd = v === 'deportivo' ? 24 : 46
  B(0, qd / 2 - 8, W, qd, WATER_Y - 3, top - (WATER_Y - 3), '#a3a09a')
  B(0, -8.2, W, 0.6, top - 0.4, 0.45, '#d8d4cc')
  for (let x = -W / 2 + 6; x < W / 2; x += 15) {
    const q = P(x, -6.8)
    L.cyls.push({ ...q, y: top, r: 0.35, h: 0.7, color: '#2b2d30' })
    B(x, -8.5, 2.2, 0.6, WATER_Y - 0.6, 2, '#1d1f22')
  }
  for (let x = -W / 2 + 20; x < W / 2; x += 40) {
    const q = P(x, 4)
    L.lamps.push({ ...q, y: top + 9, bare: true })
    L.cyls.push({ ...q, y: top, r: 0.12, h: 9, color: '#5d6166' })
  }
  if (v === 'comercial') {
    // Patio de contenedores
    const cc = ['#c0392b', '#1f618d', '#239b56', '#d68910', '#7d3c98', '#5d6d7e', '#a04000', '#117a65']
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 22; c++) {
        const n = 1 + Math.floor(rnd() * 4)
        for (let k = 0; k < n; k++) B(-W / 2 + 30 + c * 13, 14 + r * 5.5, 12.2, 2.45, top + k * 2.6, 2.55, pick(rnd, cc))
      }
    // Grúas pórtico (patas, viga y pluma sobre el agua)
    for (let g = 0; g < 3; g++) {
      const gx = -W / 4 + g * (W / 4)
      for (const [lx, lz] of [[-8, -6], [8, -6], [-8, 12], [8, 12]]) B(gx + lx, lz, 1.4, 1.4, top, 34, '#e65100')
      B(gx, 3, 18, 20, top + 34, 3, '#e65100')
      B(gx, -22, 3, 50, top + 36, 2.2, '#ef6c00')
      B(gx, 22, 3, 16, top + 36, 2.2, '#ef6c00')
      B(gx, 3, 6, 6, top + 37, 4, '#37474f')
    }
    // Carguero amarrado
    const sh = (lx, lz, w, d, by, h, c) => B(lx, lz, w, d, by, h, c)
    sh(0, -24, 190, 28, WATER_Y - 4, 11, '#263238')
    sh(0, -24, 190, 28.2, WATER_Y + 5, 2, '#b71c1c')
    for (let c = 0; c < 12; c++) for (let k = 0; k < 2; k++) sh(-80 + c * 12.5, -24, 12, 24, WATER_Y + 7 + k * 2.6, 2.5, pick(rnd, cc))
    sh(88, -24, 14, 24, WATER_Y + 7, 14, '#eceff1')
    sh(88, -24, 8, 8, WATER_Y + 21, 6, '#b0bec5')
    S(-W / 2 + 40, 100, 70, 36, top, 14, '#c7c2b8')
  } else if (v === 'cruceros') {
    // Terminal de pasajeros con vidrio y techo ondulado, pasarela y estacionamiento
    S(0, 62, W * 0.5, 34, top, 14, '#e4ecf1')
    for (let k = 0; k < 6; k++) B(-W * 0.25 + (W * 0.5 * (k + 0.5)) / 6, 62, (W * 0.5) / 6 - 0.4, 36, top + 14, 1 + (k % 2), '#f4f7f9')
    B(0, 62 - 17.3, W * 0.5 - 6, 0.25, top + 1, 11, '#7fa6bd')
    L.signs.push({ ...P(0, 62 - 17.6), y: top + 12, ry: fr.ry + Math.PI, w: 40, h: 3.4, text: (p.name || 'TERMINAL DE CRUCEROS').toUpperCase(), bg: '#12284c', fg: '#ffffff' })
    B(30, 22, 4, 40, top + 5, 3, '#cfd4d8')
    const berth = P(0, -26)
    L.ports.push({ x: berth.x, z: berth.z, y: WATER_Y, ry: fr.ry + Math.PI / 2, sx, sz, id })
  } else {
    // Marina: pontones flotantes con veleros amarrados y club náutico
    for (let f = 0; f < 5; f++) {
      const fx = -W / 2 + 20 + f * ((W - 40) / 4)
      B(fx, -40, 3, 64, WATER_Y - 0.2, 0.5, '#8d6e63')
      for (let k = 0; k < 5; k++)
        for (const sd of [-1, 1]) {
          if (rnd() < 0.25) continue
          const q = P(fx + sd * 5.5, -16 - k * 11)
          boat(rnd, { type: 'barco', x: q.x, z: q.z, y: WATER_Y, ry: fr.ry, variant: 'velero' }, L, null)
          L.hits.pop()
        }
    }
    S(0, 40, 40, 22, top, 8, '#f5f5f0')
    L.roofs.push(T.box(0, 40, 42, 24, top + 8, 4, '#1e5f8a'))
  }
  addPlaceMeta(L, id, p, placeFrame(p), 30, 30, 20)
}

// Barrio: borde punteado de color en el piso y el nombre grande arriba del centro
const ZONE_COLORS = ['#ff7043', '#42a5f5', '#66bb6a', '#ab47bc', '#ffca28', '#26c6da', '#ec407a', '#8d6e63']
function districtZone(p, L, id, doc) {
  const pts = p.pts || []
  if (pts.length < 3) return
  let h = 0
  for (const ch of p.name || id) h = (h * 31 + ch.charCodeAt(0)) | 0
  const color = ZONE_COLORS[Math.abs(h) % ZONE_COLORS.length]
  for (let i = 0; i < pts.length; i++) {
    const A = pts[i]
    const B = pts[(i + 1) % pts.length]
    const l = Math.hypot(B.x - A.x, B.z - A.z)
    const ry = Math.atan2(B.x - A.x, B.z - A.z)
    for (let s = 0; s < l - 2; s += 9) {
      const t = (s + 3) / l
      const x = A.x + (B.x - A.x) * t
      const z = A.z + (B.z - A.z) * t
      L.boxes.push({ x, z, y: Math.max(0, heightAt(doc.terrain, x, z)) + 0.25, w: 1, d: Math.min(6, l - s), h: 0.08, ry, color, keep: true })
    }
  }
  const cx = pts.reduce((t, q) => t + q.x, 0) / pts.length
  const cz = pts.reduce((t, q) => t + q.z, 0) / pts.length
  const y = Math.max(0, heightAt(doc.terrain, cx, cz))
  if (p.name) L.labels.push({ id, text: p.name, x: cx, y: y + 70, z: cz, big: true, color })
  L.hits.push({ id, x: cx, y: y + 1, z: cz, w: 16, d: 16, h: 2, ry: 0 })
}

// Mástil con la bandera de un país (variante = código): base de granito, caño blanco, remate dorado
function flagPole(rnd, p, L, id) {
  const T = placeFrame(p)
  const y = p.y
  L.boxes.push(T.box(0, 0, 2.2, 2.2, y, 0.35, '#8f8b84'))
  L.boxes.push(T.box(0, 0, 1.4, 1.4, y + 0.35, 0.3, '#a9a59c'))
  L.cyls.push({ ...T.W(0, 0), y: y + 0.65, r: 0.09, h: 11.2, color: '#eceff1' })
  L.cyls.push({ ...T.W(0, 0), y: y + 11.85, r: 0.16, h: 0.3, color: '#d4af37' })
  // La tela sale hacia +x local desde el mástil
  L.flags.push({ ...T.W(0.1, 0), y: y + 10.6, ry: p.ry, w: 3.3, h: 2.2, country: p.variant || 'ar' })
  addPlaceMeta(L, id, p, T, 2.2, 2.2, 12)
}

function theatre(rnd, p, L, id) {
  const { w, d, h } = sizeOf(p)
  const T = placeFrame(p)
  const y = p.y
  const { B, C, glow, poster, marquee } = showKit(L, T, p, y)
  const era = p.variant || 'austro'
  const name = p.name ? p.name.toUpperCase() : 'TEATRO'
  const play = PLAYS[Math.floor(rnd() * PLAYS.length)]
  const F = d / 2
  if (era === 'medieval') {
    // Corral de comedias / teatro isabelino: anillo de madera y revoque con techo de paja, bandera arriba
    const R = Math.min(w, d) / 2 - 0.5
    C(0, -1, R, 0, 9, '#e9dfc7')
    C(0, -1, R + 0.6, 9, 1.6, '#9c8752')
    C(0, -1, R - 2.2, 9.2, 1.6, '#3f3226')
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2
      const lx = Math.sin(a) * (R + 0.05)
      const lz = -1 + Math.cos(a) * (R + 0.05)
      L.boxes.push({ ...T.W(lx, lz), y, w: 0.35, d: 0.35, h: 9, ry: p.ry + a, color: '#3b2a1d' })
      for (const hy of [3, 6]) L.boxes.push({ ...T.W(lx, lz), y: y + hy, w: (2 * Math.PI * R) / 16 + 0.2, d: 0.3, h: 0.3, ry: p.ry + a + Math.PI / 2, color: '#3b2a1d' })
    }
    // Puerta con alero y bandera
    B(0, F - 1.2, 4, 2.4, 0, 4.2, '#5a4130')
    B(0, F - 0.2, 6, 2.2, 4.2, 0.4, '#6b5236')
    B(0, -1, 0.2, 0.2, 10.6, 6, '#3b2a1d')
    B(1.2, -1, 2.2, 0.06, 14.6, 1.4, '#b3141c')
    for (const sx of [-1.6, 1.6]) glow(sx, F + 0.3, 3.4)
    poster(0, F + 0.05, 5.2, 7, 0.9, name, '#3b2a1d', '#f1d28b')
  } else if (era === 'austro' || era === 'paris') {
    // Ópera / teatro lírico: basamento almohadillado, loggia de columnas, ático con estatuas, cúpula de cobre
    const paris = era === 'paris'
    const stone = paris ? '#e9dfc7' : '#e4d6b4'
    const fly = paris ? '#5f8f7e' : '#3c4a57'
    B(0, -2, w, d - 4, 0, h * 0.62, stone, L.shops)
    B(0, -2, w + 0.4, d - 3.6, 0, 3.4, shade(stone, 0.85))
    // Caja escénica atrás, más alta, con techo
    B(0, -d / 2 + 6, w * 0.8, 10, 0, h, shade(stone, 0.95))
    L.roofs.push({ ...T.W(0, -d / 2 + 6), y: y + h, w: w * 0.8 + 0.6, d: 10.6, h: 3.2, ry: p.ry, color: fly })
    // Cúpula sobre la sala
    C(0, -2, w * 0.3, h * 0.62, 2.2, shade(stone, 0.9))
    C(0, -2, w * 0.27, h * 0.62 + 2.2, 1.8, fly)
    C(0, -2, w * 0.18, h * 0.62 + 4, 1.2, fly)
    C(0, -2, 0.5, h * 0.62 + 5.2, 1.8, '#d4af37')
    // Loggia: columnas pareadas y arcos abajo
    const lh = h * 0.62
    B(0, F - 2.2, w * 0.9, 4.4, 0, 3.4, shade(stone, 0.82))
    const n = paris ? 7 : 6
    for (let k = 0; k < n; k++) {
      const lx = -w * 0.4 + (k * w * 0.8) / (n - 1)
      for (const dd of paris ? [-0.45, 0.45] : [0]) C(lx + dd, F - 0.6, paris ? 0.32 : 0.45, 3.4, lh - 4.6, paris ? '#efe6d2' : '#f1ead9')
      B(lx, F - 0.2, 1.6, 0.3, 0, 2.6, '#3a2a20')
    }
    B(0, F - 0.8, w * 0.92, 1.8, lh - 1.2, 1.2, shade(stone, 1.05))
    B(0, F - 0.8, w * 0.96, 2.1, lh, 0.4, shade(stone, 0.9))
    // Frontón / ático con grupos escultóricos dorados
    for (let k = 0; k < 5; k++) B(0, F - 0.9, w * 0.5 * (1 - k / 5), 1.4, lh + 0.4 + k * 0.5, 0.5, stone)
    for (const sx of [-1, 1]) {
      B(sx * w * 0.42, F - 0.9, 1.2, 1.2, lh + 0.4, 1.2, stone)
      B(sx * w * 0.42, F - 0.9, 0.7, 0.7, lh + 1.6, 1.8, '#d4af37')
    }
    B(0, F - 0.9, 1, 1, lh + 2.9, 1.9, '#d4af37')
    for (let k = 0; k < n; k++) glow(-w * 0.4 + (k * w * 0.8) / (n - 1), F + 0.6, 4.2)
    sign(L, T, p, F + 0.15, y + lh - 0.6, Math.min(w * 0.55, 12), 1.0, 'TEATRO', paris ? '#efe6d2' : '#e4d6b4', '#3b3a36')
    poster(-w * 0.32, F + 0.15, 1.2, 1.6, 2.2, play, '#7a1f2b')
    poster(w * 0.32, F + 0.15, 1.2, 1.6, 2.2, 'HOY', '#7a1f2b')
  } else if (era === 'ochenta') {
    // Teatro municipal de hormigón: bloques escalonados, caja escénica, marquesina larga
    B(0, -1, w, d - 2, 0, h * 0.55, '#b9b2a6', L.shops)
    B(0, -d / 2 + 6, w * 0.75, 11, 0, h, '#a8a195')
    B(0, F - 3, w * 0.86, 6, h * 0.55, 3, '#c3bcb0')
    for (let k = 0; k < 4; k++) B(0, F + 0.05, w, 0.12, 1.2 + k * 2.4, 0.25, '#8c867b')
    B(0, F - 0.15, w * 0.7, 0.2, 0, 3.6, '#2d3a40')
    marquee(F, w * 0.8, 4.2, '#d8d2c6')
    sign(L, T, p, F + 2.95, y + 4.7, Math.min(w * 0.6, 12), 0.9, 'TEATRO', '#1d1f22', '#ffd54f')
    poster(-w * 0.38, F + 0.1, 1, 1.5, 2.2, play, '#2d3a40')
  } else if (era === 'noventa') {
    // Posmoderno: fachada de color con frontón partido y torre cilíndrica de vidrio en la esquina
    B(0, -1, w, d - 2, 0, h * 0.7, '#d98b6a', L.shops)
    B(0, -d / 2 + 6, w * 0.75, 11, 0, h, '#c97a5a')
    C(w / 2 - 3, F - 3, 3, 0, h * 0.85, '#6fa7c7')
    C(w / 2 - 3, F - 3, 3.3, h * 0.85, 0.5, '#e8e3da')
    // Frontón partido (escalonado, con el hueco en el medio)
    for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) B(sx * (w * 0.06 + k * w * 0.035 + w * 0.06), F + 0.1, w * 0.12, 0.6, h * 0.7 + (3 - k) * 0.6, 0.6, '#2f6f8f')
    B(-w * 0.1, F - 0.1, w * 0.5, 0.3, 0, 4, '#2f6f8f')
    marquee(F, w * 0.6, 4.4, '#2f6f8f', '#ffe082')
    sign(L, T, p, F + 2.95, y + 4.9, Math.min(w * 0.5, 11), 0.9, 'TEATRO', '#ffe082', '#2f2f2f')
    poster(-w * 0.38, F + 0.1, 1, 1.5, 2.2, play, '#8e2d5b')
  } else if (era === 'dosmil') {
    // Caja de vidrio con foyer de doble altura, alero filoso y sala en caja negra atrás
    B(0, -d / 2 + 8, w, 16, 0, h, '#2b2d31', L.shops)
    B(0, F - 6, w, 12, 0, h * 0.6, '#7fb3c9', L.towers)
    L.boxes.push({ ...T.W(0, F + 1), y: y + h * 0.6, w: w + 2, d: 4, h: 0.5, ry: p.ry, rx: -0.08, color: '#e6e9ec' })
    for (let k = 0; k <= 6; k++) B(-w / 2 + (k * w) / 6, F + 0.05, 0.15, 0.1, 0, h * 0.6, '#d0d5da')
    sign(L, T, p, F + 0.2, y + h * 0.6 - 1.4, Math.min(w * 0.55, 12), 1, 'TEATRO', '#e6e9ec', '#1d1f22')
    for (let k = 0; k < 6; k++) glow(-w / 2 + 2 + k * ((w - 4) / 5), F + 2.4, h * 0.6 - 0.2)
    poster(-w * 0.38, F + 0.2, 1, 1.6, 2.4, play, '#1d1f22')
  } else {
    // 2026: volumen blanco esculpido, celosía de madera, foyer vidriado y pantalla LED
    B(0, -2, w, d - 4, 0, h * 0.75, '#f1efe9', L.shops)
    L.boxes.push({ ...T.W(0, -d / 2 + 7), y, w: w * 0.8, d: 12, h: h + 2, ry: p.ry, rx: 0.06, color: '#e9e6de' })
    B(0, F - 3, w * 0.9, 6, 0, 5.5, '#9cc9d9', L.towers)
    for (let k = 0; k < 22; k++) B(-w / 2 + 0.5 + (k * (w - 1)) / 21, F - 0.1, 0.12, 0.25, 5.5, h * 0.75 - 5.5, '#a87b50')
    L.boxes.push({ ...T.W(0, F + 0.9), y: y + 5.5, w: w + 1, d: 2.6, h: 0.35, ry: p.ry, rx: -0.05, color: '#f1efe9' })
    poster(0, F + 0.2, 7.4, Math.min(w * 0.5, 10), 2.6, play, '#0b0d12', '#7fe3ff')
    sign(L, T, p, F + 0.2, y + 6.2, Math.min(w * 0.45, 10), 0.8, 'TEATRO', '#0b0d12', '#ffffff')
    for (let k = 0; k < 5; k++) glow(-w / 2 + 2 + k * ((w - 4) / 4), F + 1.6, 5.3)
  }
  addPlaceMeta(L, id, p, T, w, d, h)
}

function cinema(rnd, p, L, id) {
  const { w, d, h } = sizeOf(p)
  const T = placeFrame(p)
  const y = p.y
  const { B, C, glow, poster, marquee } = showKit(L, T, p, y)
  const era = p.variant || 'paris'
  const film = FILMS[Math.floor(rnd() * FILMS.length)]
  const F = d / 2
  // Cartel vertical ("blade") en la esquina del frente
  const blade = (bg, fg, edge = true) => {
    const t = (p.name || 'CINE').toUpperCase().slice(0, 10)
    for (let k = 0; k < t.length; k++) L.signs.push({ ...T.W(-w / 2 + 1.2, F + 1.2), y: y + h + 0.6 - k * 1.0, ry: p.ry + Math.PI / 2, w: 0.95, h: 0.95, text: t[k], bg, fg })
    for (let k = 0; k < t.length; k++) L.signs.push({ ...T.W(-w / 2 + 1.2, F + 1.2), y: y + h + 0.6 - k * 1.0, ry: p.ry - Math.PI / 2, w: 0.95, h: 0.95, text: t[k], bg, fg })
    if (edge) B(-w / 2 + 1.2, F + 1.2, 0.25, 1.2, h + 1.3 - t.length * 1.0, t.length * 1.0 + 0.4, '#1d1f22')
    glow(-w / 2 + 1.2, F + 1.2, h + 1.6)
  }
  if (era === 'medieval') {
    // Sala en un salón de piedra con ventana ojival, estandartes y faroles de hierro
    B(0, 0, w, d, 0, h * 0.8, '#a59a88')
    L.roofs.push({ ...T.W(0, 0), y: y + h * 0.8, w: w + 0.8, d: d + 0.8, h: 6, ry: p.ry, color: '#4a3b30' })
    B(0, F + 0.05, 3.4, 0.2, 0, 4.5, '#4a3626')
    B(0, F + 0.05, 2.2, 0.15, 5.2, 3.2, '#2f3b4a')
    for (const sx of [-1, 1]) {
      B(sx * w * 0.32, F + 0.15, 1.6, 0.05, 3, 4, '#7a1f2b')
      glow(sx * 2.4, F + 0.5, 3.2)
    }
    sign(L, T, p, F + 0.2, y + 8.6, 5, 0.9, 'CINE', '#3b2a1d', '#f1d28b')
    poster(-w * 0.32, F + 0.2, 7.4, 1.4, 1, film, '#3b2a1d', '#f1d28b')
  } else if (era === 'austro') {
    // Cine-palacio de 1910: fachada ornamentada, frontón curvo, ventanales y marquesina de hierro
    B(0, 0, w, d, 0, h, '#e9dcc0')
    B(0, F - 0.2, w + 0.3, 0.6, h - 1, 1, '#d8c7a2')
    for (let k = 0; k < 4; k++) B(0, F - 0.2, w * 0.5 * (1 - k / 5), 0.6, h + k * 0.45, 0.45, '#e9dcc0')
    B(0, F - 0.2, 1.2, 1, h + 1.8, 1.2, '#d4af37')
    marquee(F, w * 0.75, 3.8, '#2f3a33')
    blade('#2f3a33', '#f6d36b')
    sign(L, T, p, F + 0.1, y + h - 2.2, Math.min(w * 0.6, 10), 1, 'KINO', '#e9dcc0', '#2f3a33')
    poster(w * 0.32, F + 0.1, 1.2, 1.5, 2.1, film, '#2f3a33')
  } else if (era === 'paris') {
    // Art déco: remate escalonado, franjas verticales, marquesina con lamparitas y cartel vertical
    B(0, 0, w, d, 0, h, '#efe4cf')
    for (let k = 0; k < 3; k++) B(0, F - 0.3, w * (0.55 - k * 0.15), 0.6, h + k * 1.1, 1.1, '#efe4cf')
    for (const sx of [-0.33, -0.11, 0.11, 0.33]) B(sx * w, F + 0.05, 0.5, 0.2, 4.5, h - 4.5, '#d9c9a8')
    marquee(F, w * 0.9, 4, '#1d1f22')
    blade('#b3141c', '#ffffff')
    sign(L, T, p, F + 2.95, y + 4.55, Math.min(w * 0.7, 12), 0.85, 'CINE', '#1d1f22', '#f6d36b')
    poster(-w * 0.32, F + 0.1, 1.1, 1.5, 2.2, film, '#1d1f22', '#f6d36b')
    poster(w * 0.32, F + 0.1, 1.1, 1.5, 2.2, 'HOY', '#1d1f22', '#f6d36b')
  } else if (era === 'ochenta') {
    // Multicine de los 80: caja de ladrillo, franjas de neón y marquesina blanca con letras
    B(0, 0, w, d, 0, h, '#9a5a45')
    for (const [c, hy] of [['#ff3d8b', h - 2], ['#29b6f6', h - 2.8]]) {
      B(0, F + 0.06, w, 0.12, hy, 0.25, c)
      L.lamps.push({ ...T.W(0, F + 0.3), y: y + hy - 5.85, bare: true })
    }
    marquee(F, w * 0.85, 3.8, '#f2f2f2', '#ff3d8b')
    sign(L, T, p, F + 2.95, y + 4.35, Math.min(w * 0.7, 12), 0.8, 'MULTICINE', '#f2f2f2', '#1d1f22')
    poster(-w * 0.34, F + 0.1, 1, 1.5, 2.2, film, '#1d1f22', '#ff3d8b')
  } else if (era === 'noventa') {
    // Complejo de shopping: volúmenes de colores y una gran claraboya triangular
    B(0, 0, w, d, 0, h, '#e8d8b8')
    B(-w * 0.2, F - 1, w * 0.4, 2, 0, h + 2, '#c2185b')
    B(w * 0.25, F - 1, w * 0.3, 2, 0, h - 2, '#1976d2')
    L.roofs.push({ ...T.W(0, -2), y: y + h, w: w * 0.5, d: d * 0.5, h: 3.5, ry: p.ry, color: '#7fb3c9' })
    sign(L, T, p, F + 0.1, y + h - 1.8, Math.min(w * 0.5, 10), 1.1, 'CINEMA', '#c2185b', '#ffffff')
    for (let k = 0; k < 3; k++) poster(-w * 0.35 + k * 1.9, F + 0.1, 1, 1.5, 2.2, k ? 'SALA ' + (k + 1) : film, '#1976d2')
    for (let k = 0; k < 4; k++) glow(-w / 2 + 2 + k * ((w - 4) / 3), F + 0.6, 3.6)
  } else if (era === 'dosmil') {
    // Multiplex vidriado con afiches gigantes retroiluminados
    B(0, -2, w, d - 4, 0, h, '#3a3f47')
    B(0, F - 2, w, 4, 0, h * 0.55, '#7fb3c9', L.towers)
    for (let k = 0; k < 3; k++) poster(-w / 3 + (k * w) / 3, F + 0.1, h * 0.55 + 0.4, w / 3 - 0.6, h * 0.45 - 0.8, k === 1 ? (p.name || 'CINEMARK').toUpperCase() : film, k === 1 ? '#d32f2f' : '#14171c', '#ffffff')
    for (let k = 0; k < 5; k++) glow(-w / 2 + 1.5 + k * ((w - 3) / 4), F + 0.8, h * 0.55 - 0.2)
  } else {
    // 2026: fachada entera de pantalla LED, foyer de vidrio y alero de madera
    B(0, -1, w, d - 2, 0, h, '#16181d')
    poster(0, F - 0.85, h * 0.5 + 0.6, w - 1, h * 0.5 - 1, film, '#0b0d12', '#7fe3ff')
    B(0, F - 1.5, w - 0.6, 2.6, 0, h * 0.45, '#9cc9d9', L.towers)
    B(0, F + 0.4, w + 0.6, 2.4, h * 0.45, 0.35, '#a87b50')
    sign(L, T, p, F + 0.5, y + h * 0.45 - 1.1, Math.min(w * 0.5, 9), 0.75, 'CINE', '#0b0d12', '#ffffff')
    for (let k = 0; k < 5; k++) glow(-w / 2 + 1.5 + k * ((w - 3) / 4), F + 1.2, h * 0.45 - 0.2)
    // Costados: franjas de luz verticales y el nombre (si no, de costado era un cubo negro liso)
    for (const sd of [-1, 1]) {
      for (let lz = F - 0.9; lz > -d / 2 + 1; lz -= 3.2) B(sd * (w / 2 + 0.03), lz, 0.06, 0.12, 0.6, h - 1.2, '#7fe3ff') // entre las vitrinas
      L.signs.push({ ...T.W(sd * (w / 2 + 0.08), -d / 2 + 4), y: y + h - 2, ry: p.ry + sd * Math.PI / 2, w: 5, h: 1.1, text: (p.name || 'CINE').toUpperCase(), bg: '#0b0d12', fg: '#7fe3ff' })
    }
  }
  cinemaBoards(rnd, p, L, T, w, d, h, era)
  addPlaceMeta(L, id, p, T, w, d, h)
}

// Carteleras (28/12): películas inventadas con su horario del día. Vitrinas iluminadas en los dos costados (afiche
// con título + calificación + funciones), cartelera grande junto a la entrada con todas las funciones y dos tótems
// de dos caras adelante. El estilo del marco cambia con la época del cine.
const MOVIES = [
  ['NOCHE EN PRAGA', '#2b3a67', 'ATP'], ['EL ÚLTIMO TRANVÍA', '#7a1f1f', '+13'], ['GOVINDA 2077', '#0f4c5c', '+13'],
  ['TANGO DE MEDIANOCHE', '#5a1846', '+16'], ['LA EMPANADA DE ORO', '#b5651d', 'ATP'], ['EL PUENTE DE PIEDRA', '#3d5a40', 'ATP'],
  ['CAPITÁN MOLDAVA', '#1e4f9a', 'ATP'], ['SOMBRAS DEL CASTILLO', '#2e2e38', '+16'], ['RÍO ABAJO', '#00695c', '+13'],
  ['AMOR EN MALÁ STRANA', '#c2185b', 'ATP'], ['LA FUGA DEL AEROPUERTO', '#37474f', '+13'], ['PAMPA', '#8d6e00', 'ATP'],
]
const SHOW_TIMES = ['11:00', '13:15', '14:30', '16:00', '17:45', '19:00', '20:30', '21:45', '23:00']
function cinemaBoards(rnd, p, L, T, w, d, h, era) {
  const y = p.y
  const F = d / 2
  const old = era === 'medieval' || era === 'austro' || era === 'paris'
  const FRAME = old ? '#7a5a2e' : era === 'ochenta' || era === 'noventa' ? '#c0c4c8' : '#1d1f22'
  const B = (lx, lz, bw, bd, by, bh, c, ry0 = 0) => L.boxes.push({ ...T.box(lx, lz, bw, bd, y + by, bh, c), ry: p.ry + ry0 })
  const S = (lx, lz, by, sw, sh, text, bg, fg, ry0 = 0) => L.signs.push({ ...T.W(lx, lz), y: y + by, ry: p.ry + ry0, w: sw, h: sh, text, bg, fg })
  const glow = (lx, lz, hy) => L.lamps.push({ ...T.W(lx, lz), y: y + hy - 5.85, bare: true })
  // Programa del día: 4–6 películas con 3 funciones cada una (salen siempre iguales para ese cine)
  const r = mulberry32((p.seed || 1) * 7 + 13)
  const n = Math.min(6, Math.max(4, Math.round(w / 4)))
  const start = Math.floor(r() * MOVIES.length)
  const prog = []
  for (let k = 0; k < n; k++) {
    const m = MOVIES[(start + k * 5) % MOVIES.length]
    const t0 = Math.floor(r() * 4)
    prog.push({ title: m[0], color: m[1], rate: m[2], times: [SHOW_TIMES[t0], SHOW_TIMES[t0 + 2 + (k % 2)], SHOW_TIMES[Math.min(8, t0 + 5)]], sala: k + 1 })
  }
  // Vitrina con afiche: marco, afiche (título arriba, calificación, funciones abajo) y luz
  const vitrine = (lx, lz, ry0, m) => {
    B(lx, lz, 1.5, 0.14, 0.9, 2.3, FRAME, ry0)
    const fx = Math.sin(ry0) * 0.09
    const fz = Math.cos(ry0) * 0.09
    S(lx + fx, lz + fz, 2.45, 1.25, 0.95, m.title, m.color, '#ffffff', ry0)
    S(lx + fx, lz + fz, 1.75, 1.25, 0.32, 'SALA ' + m.sala + ' · ' + m.rate, '#111111', '#f6d36b', ry0)
    S(lx + fx, lz + fz, 1.32, 1.25, 0.42, m.times.join('  '), '#f4f1ea', '#111111', ry0)
    glow(lx + fx * 4, lz + fz * 4, 3.75)
  }
  // Costados: vitrinas a lo largo de las dos paredes (desde el frente)
  let k = 0
  for (const sd of [-1, 1]) {
    for (let lz = F - 2.5; lz > -d / 2 + 2 && k < prog.length * 2; lz -= 3.2) {
      vitrine(sd * (w / 2 + 0.12), lz, sd * Math.PI / 2, prog[k % prog.length])
      k++
    }
  }
  // Cartelera grande junto a la entrada (todas las funciones de hoy)
  const bx = w / 2 - 1.6
  const bz = F + 2.6
  const rows = prog.length
  const bh = 0.95 + rows * 0.42
  for (const sx of [-1.05, 1.05]) B(bx + sx, bz, 0.12, 0.12, 0, 0.5 + bh, FRAME)
  B(bx, bz - 0.05, 2.3, 0.1, 0.5, bh + 0.1, FRAME)
  S(bx, bz + 0.02, 0.5 + bh - 0.35, 2.1, 0.5, 'CARTELERA · HOY', '#b71c1c', '#ffffff')
  prog.forEach((m, i) => {
    const yy = 0.5 + bh - 0.85 - i * 0.42
    S(bx - 0.45, bz + 0.02, yy, 1.15, 0.36, m.title, m.color, '#ffffff')
    S(bx + 0.62, bz + 0.02, yy, 0.82, 0.36, m.times.join(' '), '#111111', '#f6d36b')
  })
  glow(bx, bz + 0.6, 0.5 + bh + 0.3)
  // Tótems de dos caras adelante (afiche + funciones), a los costados de la entrada
  ;[[-w / 2 + 2, prog[0]], [-w / 2 + 4.6, prog[1 % rows]]].forEach(([tx, m]) => {
    const tz = F + 3.2
    B(tx, tz, 1.3, 0.3, 0, 2.9, FRAME)
    for (const face of [0, Math.PI]) {
      const fz = face ? -0.16 : 0.16
      S(tx, tz + fz, 2.1, 1.1, 0.95, m.title, m.color, '#ffffff', face)
      S(tx, tz + fz, 1.3, 1.1, 0.5, m.times.join(' '), '#f4f1ea', '#111111', face)
    }
    glow(tx, tz, 3.2)
  })
}

function bank(rnd, p, L, id) {
  const { w, d, h } = sizeOf(p)
  const T = placeFrame(p)
  const y = p.y
  const name = p.name ? p.name.toUpperCase() : 'BANCO'
  if (p.variant === 'moderno') {
    L.towers.push(T.box(0, 0, w, d, y, h, '#5d8fb8'))
    L.boxes.push(T.box(0, 0, w + 0.4, d + 0.4, y + h, 0.5, '#e6e9ec'))
    for (let k = 0; k <= 4; k++) L.boxes.push(T.box(-w / 2 + (k * w) / 4, d / 2 + 0.05, 0.18, 0.1, y, h, '#e6e9ec'))
    L.boxes.push(T.box(0, d / 2 + 0.1, w * 0.35, 0.2, y, 3, '#2b3b48'))
    L.signs.push({ ...T.W(0, d / 2 + 0.16), y: y + h - 1, ry: p.ry, w: Math.min(w * 0.7, 9), h: 1, text: name, bg: '#0a3d91', fg: '#ffffff' })
  } else {
    L.shops.push(T.box(0, -0.6, w, d - 1.2, y, h, '#e8dfcc'))
    // Escalinata
    for (let k = 0; k < 3; k++) L.boxes.push(T.box(0, d / 2 - 0.6 + 0.35 * (2 - k), w * 0.75 - k * 0.4, 0.4 + 0.7 * k, y, 0.18 * (k + 1), '#d8d0bf'))
    // Columnas y frontón
    const n = 6
    for (let k = 0; k < n; k++) {
      const lx = -w * 0.33 + (k * w * 0.66) / (n - 1)
      L.cyls.push({ ...T.W(lx, d / 2 - 0.2), y: y + 0.54, r: 0.38, h: h - 1.6, color: '#f1ead9' })
    }
    L.boxes.push(T.box(0, d / 2 - 0.3, w * 0.76, 1.2, y + h - 1.06, 0.8, '#efe7d4'))
    for (let k = 0; k < 6; k++) L.boxes.push(T.box(0, d / 2 - 0.3, w * 0.76 * (1 - k / 6), 1.1, y + h - 0.26 + k * 0.28, 0.28, '#e9e0cb'))
    L.signs.push({ ...T.W(0, d / 2 + 0.31), y: y + h - 0.66, ry: p.ry, w: Math.min(w * 0.6, 8), h: 0.55, text: name, bg: '#efe7d4', fg: '#3b3a36' })
    L.boxes.push(T.box(0, d / 2 - 1.15, 2.2, 0.2, y + 0.54, 3, '#4a3626'))
  }
  atmMachine(L, T, w / 2 - 1.4, d / 2 + 0.05, y)
  addPlaceMeta(L, id, p, T, w, d, h)
}

// Persona parada (figura simple de cajas). o: piel, pelo, top, abajo, zapatos y extras de estilo
function person(L, T, lx, lz, y, face, o) {
  const P = (dx, dz, w, d, by, h, c) => {
    const c0 = Math.cos(face)
    const s0 = Math.sin(face)
    L.boxes.push({ ...T.box(lx + dx * c0 + dz * s0, lz - dx * s0 + dz * c0, w, d, y + by, h, c), ry: T.ry + face })
  }
  const H = o.tall || 1
  const leg = 0.82 * H
  // Piernas (o botas altas) y zapatos
  for (const sx of [-0.1, 0.1]) {
    P(sx, 0, 0.13, 0.15, 0.06, leg - 0.06, o.legs)
    if (o.boots) P(sx, 0, 0.15, 0.17, 0.06, o.boots, o.shoes)
    P(sx, 0.03, 0.14, 0.24, 0, 0.08, o.shoes)
  }
  if (o.skirt) P(0, 0, 0.4, 0.27, leg - o.skirt, o.skirt + 0.04, o.bottom)
  else P(0, 0, 0.36, 0.22, leg - 0.12, 0.16, o.bottom)
  // Torso, brazos y manos
  const tor = 0.56 * H
  P(0, 0, 0.38, 0.22, leg, tor, o.top)
  for (const sx of [-1, 1]) {
    P(sx * 0.25, 0, 0.1, 0.12, leg + 0.04, tor - 0.06, o.sleeves || o.top)
    P(sx * 0.25, 0, 0.09, 0.1, leg - 0.04, 0.09, o.skin)
  }
  if (o.jacket) for (const sx of [-1, 1]) P(sx * 0.12, 0.02, 0.16, 0.24, leg, tor, o.jacket)
  // Cabeza, pelo y extras
  const hy = leg + tor + 0.05
  P(0, 0, 0.2, 0.22, hy - 0.05, 0.08, o.skin)
  P(0, 0, 0.22, 0.24, hy, 0.25, o.skin)
  if (o.hair === 'largo') P(0, -0.04, 0.26, 0.2, hy - 0.12, 0.38, o.hairC)
  else if (o.hair === 'cresta') P(0, 0, 0.06, 0.26, hy + 0.2, 0.16, o.hairC)
  else if (o.hair !== 'rapado') P(0, -0.01, 0.24, 0.26, hy + 0.17, 0.1, o.hairC)
  if (o.glasses) P(0, 0.12, 0.2, 0.02, hy + 0.12, 0.05, '#0b0b0b')
  if (o.bag) P(0.3, 0, 0.08, 0.2, leg - 0.1, 0.18, o.bag)
  if (o.beer) P(-0.27, 0.06, 0.07, 0.07, leg - 0.02, 0.18, '#c98a1b')
}
const pickO = (rnd, a) => a[Math.floor(rnd() * a.length)]
// Gente en la vereda de cada discoteca, según el estilo
function discoCrowd(rnd, L, T, w, d, y, kind) {
  const skins = ['#f1c7a5', '#d9a47c', '#a8714d', '#7a4a2e', '#f6d7bf']
  if (kind === 'latino') {
    // En la esquina: ropa ajustada y brillante, botas altas, cartera
    const col = ['#ff2fa8', '#e10050', '#ffd400', '#00c2ff', '#9b30ff', '#ff6a00']
    for (let i = 0; i < 4; i++) {
      const c = pickO(rnd, col)
      person(L, T, w / 2 + 1.2 + (i % 2) * 0.9, d / 2 + 1.2 + Math.floor(i / 2) * 1.1, y, 0.4 + rnd() * 1.5, {
        skin: pickO(rnd, skins), hair: 'largo', hairC: pickO(rnd, ['#1a1110', '#4a2c17', '#d9b25a', '#8a1c1c']),
        top: c, legs: pickO(rnd, ['#e9b99a', '#1b1b1b', '#c9895f']), bottom: c, skirt: 0.24, shoes: '#111111', boots: rnd() < 0.6 ? 0.55 : 0,
        bag: pickO(rnd, ['#f2f2f2', '#c0a060', '#111111']), sleeves: rnd() < 0.5 ? pickO(rnd, skins) : null, tall: 0.96 + rnd() * 0.08,
      })
    }
  } else if (kind === 'techno') {
    // Fila estilo Berlín: todo negro, rapados o pelo decolorado, anteojos negros
    for (let i = 0; i < 7; i++) {
      const girl = rnd() < 0.5
      person(L, T, 2.4 + i * 0.75, d / 2 + 2.4 + (rnd() - 0.5) * 0.3, y, Math.PI / 2 + (rnd() - 0.5) * 0.8, {
        skin: pickO(rnd, skins), hair: rnd() < 0.35 ? 'rapado' : girl && rnd() < 0.5 ? 'largo' : 'corto',
        hairC: pickO(rnd, ['#0d0d0d', '#e8e2c8', '#ff4fd8', '#d6d6d6', '#0d0d0d']),
        top: pickO(rnd, ['#0b0b0b', '#141414', '#1d1d1d']), legs: '#0b0b0b', bottom: '#0b0b0b', shoes: '#0b0b0b',
        boots: rnd() < 0.5 ? 0.35 : 0, skirt: girl && rnd() < 0.4 ? 0.3 : 0, glasses: rnd() < 0.5, jacket: rnd() < 0.3 ? '#202020' : null,
        tall: 0.95 + rnd() * 0.12,
      })
    }
  } else {
    // Rockeros: campera de cuero, jean, botas, pelo largo o cresta, cerveza en la mano
    for (let i = 0; i < 6; i++) {
      person(L, T, -w / 2 + 1.5 + i * 0.9, d / 2 + 1.6 + (i % 2) * 0.8, y, rnd() * Math.PI * 2, {
        skin: pickO(rnd, skins), hair: rnd() < 0.2 ? 'cresta' : rnd() < 0.65 ? 'largo' : 'corto',
        hairC: pickO(rnd, ['#0d0d0d', '#3b2414', '#d9b25a', '#b71c1c']),
        top: pickO(rnd, ['#141414', '#5a1010', '#2b2b2b', '#e9e9e9']), jacket: rnd() < 0.7 ? '#1a1a1a' : null,
        legs: pickO(rnd, ['#2c4a78', '#1f2f45', '#111111']), bottom: '#2c4a78', shoes: '#1a1a1a', boots: 0.3,
        beer: rnd() < 0.6, glasses: rnd() < 0.2, tall: 0.97 + rnd() * 0.1,
      })
    }
  }
}

// Discotecas: latina (colores y palmeras), techno (caja negra con luces LED), rock (ladrillo y cartel con rayo)
const DISCO = {
  latino: { text: 'LA RUMBA', facade: '#3a1030', neon: ['#ff2fa8', '#ffb300', '#00e5ff'], fg: '#ffde59', bg: '#ff2fa8' },
  techno: { text: 'BUNKER', facade: '#0d0f12', neon: ['#00e5ff', '#8a2be2', '#00e5ff'], fg: '#00e5ff', bg: '#0d0f12' },
  rock: { text: 'ROCK BAR ⚡', facade: '#5b2a22', neon: ['#ff3b1f', '#ffd400', '#ff3b1f'], fg: '#ffd400', bg: '#141414' },
}
function disco(rnd, p, L, id) {
  const { w, d, h } = sizeOf(p)
  const T = placeFrame(p)
  const y = p.y
  const kind = DISCO[p.variant] ? p.variant : 'latino'
  const S = DISCO[kind]
  L.shops.push(T.box(0, 0, w, d, y, h, S.facade))
  L.boxes.push(T.box(0, 0, w + 0.3, d + 0.3, y + h, 0.4, '#1b1b1b'))
  // Franjas de neón en la fachada (brillan)
  S.neon.forEach((c, i) => L.signs.push({ ...T.W(0, d / 2 + 0.06 + i * 0.005), y: y + h - 0.35 - i * 0.55, ry: p.ry, w: w * 0.96, h: 0.12, text: '', bg: c, fg: c }))
  for (const sx of [-1, 1]) L.signs.push({ ...T.W(sx * (w / 2 - 0.15), d / 2 + 0.07), y: y + h / 2, ry: p.ry, w: 0.14, h: h - 1, text: '', bg: S.neon[0], fg: S.neon[0] })
  L.signs.push({ ...T.W(0, d / 2 + 0.09), y: y + h * 0.55, ry: p.ry, w: Math.min(w * 0.7, 10), h: 1.6, text: (p.name || S.text).toUpperCase(), bg: S.bg, fg: S.fg })
  // Puerta, marquesina y cordón con postes (fila para entrar)
  L.boxes.push(T.box(0, d / 2 + 0.05, 2.6, 0.2, y, 2.8, '#050505'))
  L.boxes.push(T.box(0, d / 2 + 1.2, 5, 2.4, y + 3.1, 0.25, '#111111'))
  L.signs.push({ ...T.W(0, d / 2 + 2.42), y: y + 3.22, ry: p.ry, w: 5, h: 0.2, text: '', bg: S.neon[1], fg: S.neon[1] })
  for (let k = 0; k < 4; k++) {
    L.boxes.push(T.box(2 + k * 1.3, d / 2 + 1.8, 0.1, 0.1, y, 1, '#c9a23a'))
    if (k) L.boxes.push(T.box(2 + k * 1.3 - 0.65, d / 2 + 1.8, 1.3, 0.06, y + 0.8, 0.06, '#b0002a'))
  }
  if (kind === 'latino') for (const sx of [-1, 1]) L.trees.push({ ...T.W(sx * (w / 2 + 1.2), d / 2 + 1), y, s: 1.1, color: '#2e7d32', kind: 'palmera' })
  if (kind === 'techno') {
    L.boxes.push(T.box(0, -d * 0.1, w * 0.5, d * 0.5, y + h, 2.2, '#101317'))
    L.signs.push({ ...T.W(0, -d * 0.1 + d * 0.25 + 0.02), y: y + h + 1.1, ry: p.ry, w: w * 0.48, h: 0.1, text: '', bg: '#8a2be2', fg: '#8a2be2' })
  }
  if (kind === 'rock') {
    // Guitarra gigante sobre el techo
    L.boxes.push(T.box(0, d / 2 - 1.5, 2.6, 0.4, y + h, 2.2, '#b71c1c'))
    L.boxes.push(T.box(0, d / 2 - 1.5, 0.35, 0.3, y + h + 2.2, 3.2, '#3e2723'))
    L.boxes.push(T.box(0, d / 2 - 1.5, 0.6, 0.32, y + h + 5.3, 0.6, '#212121'))
  }
  discoCrowd(rnd, L, T, w, d, y, kind)
  L.music.push({ ...T.W(0, 0), y: y + 2, kind })
  addPlaceMeta(L, id, p, T, w, d, h)
}

// Chiringuito de playa: deck de madera, barra con techo de paja, banquetas, reposeras y sombrillas de paja, palmeras
function chiringuito(rnd, p, L, id) {
  const w = 12
  const d = 10
  const T = placeFrame(p)
  const y = p.y
  const wood = '#a7774a'
  const straw = '#cfae6b'
  L.boxes.push(T.box(0, 0, w, d, y, 0.45, '#b48a5c'))
  for (let x = -w / 2 + 0.6; x < w / 2; x += 1.2) L.boxes.push(T.box(x, 0, 0.05, d, y + 0.45, 0.01, '#8d6a44'))
  // Postes de caña y techo de paja
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 0.2], [1, 0.2]]) L.boxes.push(T.box(sx * (w / 2 - 1.2), sz * (d / 2 - 1.2), 0.25, 0.25, y + 0.45, 3.1, '#c9a36a'))
  L.roofs.push(T.box(0, -d * 0.18, w - 1, d * 0.72, y + 3.5, 1.8, straw))
  L.boxes.push(T.box(0, -d * 0.18, w - 0.8, d * 0.74, y + 3.4, 0.15, '#b8955a'))
  // Barra, heladera, estantes con botellas y cartel
  L.boxes.push(T.box(0, -0.6, w * 0.6, 0.7, y + 0.45, 1.1, wood))
  L.boxes.push(T.box(0, -0.6, w * 0.62, 0.85, y + 1.55, 0.08, '#e8d9b8'))
  L.boxes.push(T.box(0, -d / 2 + 1.5, w * 0.55, 0.4, y + 0.45, 2.0, '#6b4a2e'))
  for (let i = 0; i < 9; i++) L.boxes.push(T.box(-w * 0.25 + i * (w * 0.06), -d / 2 + 1.75, 0.12, 0.12, y + 1.6, 0.35, pick(rnd, ['#2f7a3a', '#c98a1b', '#e8e8e8', '#8a2a22', '#3a6fb0'])))
  L.signs.push({ ...T.W(0, -d * 0.18 + d * 0.36 + 0.05), y: y + 3.0, ry: p.ry, w: 5, h: 0.7, text: 'CHIRINGUITO', bg: '#0f8fa6', fg: '#fff6d8' })
  for (let i = 0; i < 5; i++) {
    const q = T.W(-w * 0.24 + i * (w * 0.12), 0.1)
    L.cyls.push({ x: q.x, y: y + 0.45, z: q.z, r: 0.2, h: 0.75, color: '#e9e2d0' })
  }
  // Reposeras y sombrillas de paja delante
  for (let i = 0; i < 4; i++) {
    const lx = -w * 0.36 + i * (w * 0.24)
    const q = T.W(lx, d / 2 + 3.2)
    L.cyls.push({ x: q.x, y, z: q.z, r: 0.06, h: 2.6, color: '#c9a36a' })
    L.roofs.push({ ...T.box(lx, d / 2 + 3.2, 2.6, 2.6, y + 2.3, 0.8, straw) })
    for (const sx of [-0.7, 0.7]) {
      L.boxes.push({ ...T.box(lx + sx, d / 2 + 3.6, 0.65, 1.8, y + 0.25, 0.12, pick(rnd, ['#f2efe6', '#2f8fbf', '#f2c230', '#e0604a'])) })
      L.boxes.push({ ...T.box(lx + sx, d / 2 + 2.85, 0.65, 0.5, y + 0.37, 0.4, '#f2efe6') })
    }
  }
  // Palmeras alrededor y gente
  for (const [lx, lz] of [[-w / 2 - 2, -d / 2], [w / 2 + 2.2, -d / 2 + 1], [w / 2 + 1.5, d / 2 + 1]]) {
    const q = T.W(lx, lz)
    L.trees.push({ x: q.x, y, z: q.z, s: range(rnd, 0.9, 1.25), color: pick(rnd, ['#4f8a3a', '#5e9a3e', '#3f7d3a']), kind: 'palmera' })
  }
  const skins = ['#f1c7a5', '#d9a47c', '#a8714d', '#7a4a2e', '#f6d7bf']
  for (let i = 0; i < 4; i++) {
    person(L, T, -w * 0.2 + i * 1.3, 0.9, y + 0.45, Math.PI + range(rnd, -0.4, 0.4), {
      skin: pickO(rnd, skins), hair: rnd() < 0.5 ? 'largo' : 'corto', hairC: pickO(rnd, ['#1a1110', '#4a2c17', '#d9b25a']),
      top: pickO(rnd, ['#ff6a00', '#00a8c6', '#ffd400', '#ffffff', '#e1306c']), bottom: pickO(rnd, ['#2f8fbf', '#f2efe6', '#1b1b1b']),
      legs: pickO(rnd, skins), shoes: '#c9a36a', beer: rnd() < 0.6,
    })
  }
  L.music.push({ ...T.W(0, 0), y: y + 2, kind: 'latino' })
  addPlaceMeta(L, id, p, T, w, d, 5)
}

function shopPlace(rnd, p, L, id) {
  const st = SHOP_STYLES[p.type === 'restaurante' ? p.variant || 'parrilla' : p.type === 'bar' ? 'bar_' + (p.variant || 'cerveceria') : p.type === 'peluqueria' ? (p.variant === 'barberia' ? 'barberia' : 'peluqueria') : p.type] || SHOP_STYLES.kiosco
  const { w, d, h } = sizeOf(p)
  const T = placeFrame(p)
  const y = p.y
  L.shops.push(T.box(0, 0, w, d, y, h, st.facade))
  L.boxes.push(T.box(0, 0, w + 0.3, d + 0.3, y + h, 0.45, '#d8d8d8'))
  L.boxes.push(T.box(0, d / 2 + 0.9, w * 0.92, 1.8, y + 2.9, 0.22, st.awning))
  L.signs.push({ ...T.W(0, d / 2 + 0.08), y: y + h - 0.75, ry: p.ry, w: Math.min(w * 0.85, 12), h: Math.min(1.1, h * 0.3), text: st.text, bg: st.bg, fg: st.fg, sun: !!st.sun })
  const n = Math.min(st.tables || 0, Math.floor(w / 2.8))
  for (let k = 0; k < n; k++) {
    const lx = (k - (n - 1) / 2) * 2.8
    const lz = d / 2 + 2.3
    L.boxes.push(T.box(lx, lz, 0.9, 0.9, y, 0.75, '#e8e8e8'))
    L.boxes.push(T.box(lx - 0.8, lz, 0.45, 0.45, y, 0.45, '#555555'))
    L.boxes.push(T.box(lx + 0.8, lz, 0.45, 0.45, y, 0.45, '#555555'))
    if (st.umbrellas) {
      L.boxes.push(T.box(lx, lz, 0.08, 0.08, y, 2.2, '#dddddd'))
      L.roofs.push(T.box(lx, lz, 2.6, 2.6, y + 2.1, 0.6, st.awning))
    }
  }
  if (st.chimney) L.boxes.push(T.box(w * 0.3, -d * 0.25, 1, 1, y + h, 2.8, '#6d4c41'))
  if (p.type === 'mala') empanadaShop(rnd, p, L, T, w, d, h)
  if (st.barrels) for (const sx of [-1, 1]) {
    L.cyls.push({ ...T.W(sx * (w / 2 - 0.7), d / 2 + 0.7), y, r: 0.42, h: 1.1, color: '#6b4226' })
    L.boxes.push(T.box(sx * (w / 2 - 0.7), d / 2 + 0.7, 0.9, 0.9, y + 1.1, 0.05, '#3b2a20'))
  }
  if (st.barber) {
    // Vidriera con sillones adentro, cartel de servicios y el poste de barbero a rayas que se ve de la vereda
    L.boxes.push(T.box(-w * 0.12, d / 2 + 0.02, w * 0.55, 0.06, y + 0.6, 1.9, '#efe6da'))
    L.boxes.push(T.box(-w * 0.12, d / 2 + 0.05, w * 0.58, 0.04, y + 0.55, 0.08, '#3a3f44'))
    for (let k = 0; k < 2; k++) {
      const lx = -w * 0.12 + (k - 0.5) * w * 0.26
      L.boxes.push(T.box(lx, d / 2 + 0.06, 0.55, 0.04, y + 0.75, 0.75, st.awning))
      L.boxes.push(T.box(lx, d / 2 + 0.06, 0.7, 0.04, y + 1.5, 0.85, '#a9c6d3'))
      L.lamps.push({ ...T.W(lx, d / 2 - 0.3), y: y + 2.4 - 5.85, bare: true })
    }
    L.signs.push({ ...T.W(-w * 0.12, d / 2 + 0.1), y: y + 2.65, ry: p.ry, w: Math.min(w * 0.55, 3.4), h: 0.28, text: st.sub, bg: '#ffffff', fg: st.bg })
    const px = w / 2 - 0.45
    L.boxes.push(T.box(px, d / 2 + 0.25, 0.32, 0.32, y + 0.95, 0.08, '#c9c9c9'))
    for (let k = 0; k < 9; k++) L.cyls.push({ ...T.W(px, d / 2 + 0.25), y: y + 1.03 + k * 0.15, r: 0.12, h: 0.15, color: ['#d32f2f', '#ffffff', '#1e4f9a'][k % 3] })
    L.cyls.push({ ...T.W(px, d / 2 + 0.25), y: y + 1.03 + 9 * 0.15, r: 0.15, h: 0.12, color: '#c9c9c9' })
  }
  if (st.cross) {
    L.boxes.push(T.box(0, d / 2 - 0.6, 0.5, 0.4, y + h + 0.4, 2.2, '#2ecc71'))
    L.boxes.push(T.box(0, d / 2 - 0.6, 2.2, 0.4, y + h + 1.25, 0.5, '#2ecc71'))
  }
  addPlaceMeta(L, id, p, T, w, d, h)
}

function supermarket(rnd, p, L, id) {
  const { w, d, h } = sizeOf(p)
  const T = placeFrame(p)
  const y = p.y
  // Edificio al fondo; adelante, estacionamiento si hay lugar
  const park = d >= 22 ? Math.min(d * 0.45, 34) : 0
  const bd = d - park
  const bz = -d / 2 + bd / 2
  L.shops.push(T.box(0, bz, w, bd, y, h, '#f1f1f1'))
  L.boxes.push(T.box(0, bz, w + 0.2, bd + 0.2, y + h, 0.8, '#2e7d32'))
  const big = w >= 60
  const text = w < 16 ? 'MINI' : big ? 'HIPERMERCADO' : 'SUPERMERCADO'
  const sw = Math.min(w * 0.8, big ? 30 : 14)
  L.signs.push({ ...T.W(0, bz + bd / 2 + 0.08), y: y + h - Math.min(1.3, h * 0.25), ry: p.ry, w: sw, h: sw / 8.5, text, bg: '#2e7d32', fg: '#ffffff' })
  if (park) {
    // Playa de verdad (28/12): asfalto oscuro con cordón, filas de cocheras de 2,6 m con líneas, pasillos de 6,5 m,
    // autos reales (L.cars, como cualquier auto: se pueden manejar), faroles, carros del súper, cartel P y entrada /
    // salida que cruzan la vereda hasta la calle (L.driveAreas = se entra manejando)
    const pz = d / 2 - park / 2
    L.boxes.push(T.box(0, pz, w, park, y - 0.1, 0.18, '#26272a'))
    for (const sx of [-1, 1]) L.boxes.push(T.box(sx * (w / 2 - 0.08), pz, 0.16, park, y, 0.16, '#bdb6a8'))
    const ROW = 5
    const AISLE = 6.5
    const lane = (lz) => {
      for (let lx = -w / 2 + 1.2; lx + 2.6 <= w / 2 - 1.2 + 0.01; lx += 2.6) {
        L.boxes.push(T.box(lx, pz + lz, 0.1, ROW, y + 0.08, 0.01, '#ffffff'))
        if (rnd() < 0.62) {
          const k = rnd()
          L.cars.push({ ...T.W(lx + 1.3, pz + lz), y: y + 0.2, ry: p.ry + (rnd() < 0.5 ? 0 : Math.PI), color: pick(rnd, CAR_COLORS), kind: k < 0.45 ? 'sedan' : k < 0.75 ? 'hatch' : 'suv', parked: true, lotCar: true })
        }
      }
      L.boxes.push(T.box(w / 2 - 1.2, pz + lz, 0.1, ROW, y + 0.08, 0.01, '#ffffff'))
    }
    // Módulos: cocheras + pasillo + cocheras, desde el edificio hacia la calle; el pasillo de adelante da a la vereda
    let lz = -park / 2 + 0.5 + ROW / 2
    while (lz + ROW / 2 + AISLE <= park / 2 + 0.01) {
      lane(lz)
      if (lz + ROW + AISLE + ROW / 2 <= park / 2 - AISLE + 0.01) lane(lz + ROW / 2 + AISLE + ROW / 2)
      lz += ROW * 2 + AISLE + 1.2
    }
    // Flechas en el pasillo de adelante y faroles modernos
    for (const lx of [-w / 4, w / 4]) L.boxes.push(T.box(lx, d / 2 - AISLE / 2, 0.35, 2.2, y + 0.08, 0.01, '#ffffff'))
    for (let lx = -w / 2 + 6; lx < w / 2 - 3; lx += 16) L.lamps.push({ ...T.W(lx, pz), y, modern: true, ry: p.ry })
    // Carros del súper junto a la puerta
    for (let k = 0; k < 5; k++) L.boxes.push(T.box(w / 2 - 3 - k * 0.35, -d / 2 + bd + 1.2, 0.55, 0.9, y, 0.95, '#9ea3a8'))
    // Entrada y salida cruzando la vereda (con flecha) y cartel P
    const ex = Math.min(w / 2 - 4, Math.max(4, w * 0.3))
    for (const sx of [-1, 1]) {
      // Hasta el cordón de la calle de adelante (medido; si no hay calle cerca, 2,5 m)
      const F0 = T.W(sx * ex, d / 2)
      const rn = roadNear(L, F0.x, F0.z, true, 20)
      const dep = rn ? Math.max(0.5, Math.min(8, rn.dist - rn.half + 0.3)) : 2.5
      L.boxes.push(T.box(sx * ex, d / 2 + dep / 2, 5, dep, y - 0.1, 0.27, '#26272a'))
      L.signs.push({ ...T.W(sx * ex + 3, d / 2 + 0.6), y: y + 2.2, ry: p.ry, w: 1.3, h: 0.45, text: sx < 0 ? 'ENTRADA' : 'SALIDA', bg: '#2e7d32', fg: '#ffffff' })
      L.boxes.push(T.box(sx * ex + 3, d / 2 + 0.6, 0.1, 0.1, y, 2.0, '#5f6368'))
    }
    L.signs.push({ ...T.W(-ex - 3, d / 2 + 0.6), y: y + 3.0, ry: p.ry, w: 0.9, h: 0.9, text: 'P', bg: '#1e4f9a', fg: '#ffffff' })
    ;(L.driveAreas ||= []).push({ ...T.W(0, pz + 2.5), ry: p.ry || 0, w: w - 1, d: park + 5, y: y + 0.08 })
  }
  addPlaceMeta(L, id, p, T, w, d, h)
}

// ---------- Concesionarias (29/12) ----------
// Showroom vidriado al fondo (piso brillante, vehículos en exhibición, uno en plataforma giratoria, escritorio de
// VENTAS, luces) y playa adelante con filas de vehículos y su precio en un atril detrás. Todos son L.cars de verdad con
// dealer/dealerKey/price: subiéndose (clic) el DriveHud muestra "💳 Comprar" (compra simbólica → doc.myCars,
// doc.purchases). Lo vendido no vuelve a aparecer (L.__sold). La playa entera es L.driveAreas (se sale manejando).
const DEALERS = {
  autos: { brand: 'GOVINDA MOTORS', col: '#c62828', kinds: [['sedan', 520000], ['hatch', 390000], ['suv', 780000], ['mini', 310000]], gap: 3.1, row: 6.8 },
  motos: { brand: 'MOTO VLTAVA', col: '#ef6c00', kinds: [['moto', 180000]], gap: 1.5, row: 3.2 },
  camiones: { brand: 'PAMPA TRUCKS', col: '#1d5c96', kinds: [['camion', 2400000], ['van', 610000]], gap: 4.4, row: 11 },
}
const SHOW_COLORS = ['#c62828', '#1d5c96', '#f5f5f5', '#111111', '#9e9e9e', '#2e7d32', '#f9a825', '#6a1b9a', '#b0bec5']
function dealership(rnd, p, L, id) {
  const { w, d, h } = sizeOf(p)
  const T = placeFrame(p)
  const y = p.y
  const D = DEALERS[p.variant] || DEALERS.autos
  const B = (lx, lz, bw, bdd, by, bh, color) => L.boxes.push(T.box(lx, lz, bw, bdd, y + by, bh, color))
  const sd = d * 0.42
  const sz = -d / 2 + sd / 2
  const sf = sz + sd / 2
  let k = 0
  const car = (lx, lz, by, face) => {
    const key = id + ':' + k++
    if (L.__sold?.has(key)) return
    const [kind, base] = D.kinds[Math.floor(rnd() * D.kinds.length)]
    const price = Math.round((base * (0.8 + rnd() * 0.5)) / 1000) * 1000
    L.cars.push({ ...T.W(lx, lz), y: y + by + 0.2, ry: p.ry + face, color: pick(rnd, SHOW_COLORS), kind, parked: true, lotCar: true, dealer: id, dealerKey: key, price })
    return price
  }
  // Piso: playa de baldosas grises y showroom brillante
  B(0, 0, w, d, -0.1, 0.22, '#7d7f83')
  B(0, sz, w - 0.4, sd - 0.4, 0.12, 0.04, '#eceae6')
  // Showroom: fondo y costados macizos, frente de vidrio con parantes y portón abierto en el medio
  // 0,28 m de espesor: con 0,3 o más el material les dibuja sillares de piedra
  // (29/12) Un lado que da a una calle (atrás o costado) no queda ciego: vidriera con puerta de vidrio, cartel y paso
  // hasta la vereda. Se mira la calle más cercana a 3 m del muro hacia afuera.
  const facesStreet = (ox, oz, nx, nz) => {
    const P0 = T.W(ox + nx * 3, oz + nz * 3)
    const rn = roadNear(L, P0.x, P0.z, true, 22)
    if (!rn) return null
    const C0 = T.W(ox, oz)
    const c = Math.cos(p.ry || 0)
    const sn = Math.sin(p.ry || 0)
    const dx = rn.closest.x - C0.x
    const dz = rn.closest.z - C0.z
    const lx = c * dx - sn * dz
    const lz = sn * dx + c * dz
    return lx * nx + lz * nz > 2 ? rn : null
  }
  // muro de vidrio a lo largo de local x (horizontal) o z (vertical), centrado en (cx, cz), largo len
  const glassWall = (cx, cz, len, alongX, nx, nz) => {
    const door = 2.6
    for (const sgn of [-1, 1]) {
      const a = door / 2
      const b = len / 2 - 0.2
      const m = (a + b) / 2
      const gx = alongX ? cx + sgn * m : cx
      const gz = alongX ? cz : cz + sgn * m
      ;(L.glass ||= []).push(T.box(gx, gz, alongX ? b - a : 0.06, alongX ? 0.06 : b - a, y + 0.16, h - 1.3, '#ffffff'))
      for (let t = a; t <= b + 0.01; t += 3) B(alongX ? cx + sgn * t : cx, alongX ? cz : cz + sgn * t, alongX ? 0.12 : 0.14, alongX ? 0.14 : 0.12, 0.16, h - 1.3, '#2b2f33')
    }
    // Banda de color arriba, alero sobre la puerta, cartel y luz
    B(cx, cz, alongX ? len : 0.3, alongX ? 0.3 : len, h - 1.2, 1.2, D.col)
    B(cx + nx * 0.9, cz + nz * 0.9, alongX ? door + 1 : 1.8, alongX ? 1.8 : door + 1, 3.0, 0.12, '#2b2f33')
    const ry = (p.ry || 0) + Math.atan2(nx, nz)
    L.signs.push({ ...T.W(cx + nx * 0.18, cz + nz * 0.18), y: y + h - 0.6, ry, w: Math.min(len * 0.6, 4 + D.brand.length * 0.7), h: 0.9, text: D.brand, bg: D.col, fg: '#ffffff' })
    L.signs.push({ ...T.W(cx + nx * 0.1, cz + nz * 0.1), y: y + 2.75, ry, w: 1.6, h: 0.3, text: 'ENTRADA', bg: '#ffffff', fg: '#111111' })
    L.lamps.push({ ...T.W(cx + nx * 0.9, cz + nz * 0.9), y: y + 2.7 - 5.85, bare: true })
    return { door: T.W(cx, cz), out: T.W(cx + nx * 3, cz + nz * 3) }
  }
  const sideWall = (ox, oz, nx, nz, len, alongX) => {
    const rn = facesStreet(ox, oz, nx, nz)
    if (!rn) {
      B(ox, oz, alongX ? len : 0.28, alongX ? 0.28 : len, 0, h, '#e3e1dc')
      return
    }
    const g = glassWall(ox, oz, len, alongX, nx, nz)
    // Paso de baldosas de la puerta hasta la vereda + recorrido de la gente
    const l = Math.max(0, rn.dist - rn.half - 1.2)
    if (l > 0.4) {
      const ux = (rn.closest.x - g.door.x) / (rn.dist || 1)
      const uz = (rn.closest.z - g.door.z) / (rn.dist || 1)
      L.boxes.push({ x: g.door.x + ux * (l / 2), y: y - 0.2, z: g.door.z + uz * (l / 2), w: 3, d: l, h: 0.32, ry: Math.atan2(ux, uz), color: '#c9c3b8', keep: true })
    }
    const ins = T.W(ox - nx * 2, oz - nz * 2)
    ;(L.walkLinks ||= []).push([{ x: ins.x, y: y + 0.16, z: ins.z }, { x: g.door.x, y: y + 0.16, z: g.door.z }, { x: rn.closest.x - (rn.closest.x - g.door.x) * ((rn.half + 1.4) / (rn.dist || 1)), y: rn.yAt(rn.closest.x, rn.closest.z) + SIDEWALK_H, z: rn.closest.z - (rn.closest.z - g.door.z) * ((rn.half + 1.4) / (rn.dist || 1)) }])
  }
  sideWall(0, -d / 2 + 0.14, 0, -1, w, true)
  for (const sx of [-1, 1]) sideWall(sx * (w / 2 - 0.14), sz, sx, 0, sd, false)
  const gate = Math.min(7, w * 0.3)
  for (const sx of [-1, 1]) {
    const a = gate / 2
    const b = w / 2 - 0.4
    ;(L.glass ||= []).push(T.box(sx * ((a + b) / 2), sf, b - a, 0.06, y + 0.16, h - 1.3, '#ffffff'))
    for (let lx = a; lx <= b + 0.01; lx += 3) B(sx * lx, sf, 0.12, 0.14, 0.16, h - 1.3, '#2b2f33')
  }
  B(0, sf, w, 0.3, h - 1.2, 1.2, D.col)
  B(0, sz, w + 0.4, sd + 0.4, h, 0.5, '#2b2f33')
  L.signs.push({ ...T.W(0, sf + 0.18), y: y + h - 0.6, ry: p.ry, w: Math.min(w * 0.6, 4 + D.brand.length * 0.7), h: 0.9, text: D.brand, bg: D.col, fg: '#ffffff' })
  // Adentro: exhibición, plataforma giratoria, escritorio de ventas y luces
  const nIn = Math.max(1, Math.floor((w - 6) / (D.gap * 1.6)))
  for (let i = 0; i < nIn; i++) {
    const lx = (i - (nIn - 1) / 2) * ((w - 6) / nIn)
    const mid = i === Math.floor(nIn / 2)
    if (mid) L.cyls.push({ ...T.W(lx, sz + 0.6), y: y + 0.16, r: D.gap * 0.9, h: 0.14, color: '#bfc3c8' })
    car(lx, sz + 0.6, mid ? 0.14 : 0, rnd() < 0.5 ? 0.6 : -0.6)
    L.lamps.push({ ...T.W(lx, sz), y: y + h - 0.6 - 5.85, bare: true })
  }
  B(w / 2 - 3.2, -d / 2 + 1.6, 2.2, 0.9, 0.16, 0.75, '#5d4037')
  for (const sx of [-0.7, 0.7]) B(w / 2 - 3.2 + sx, -d / 2 + 2.5, 0.5, 0.5, 0.16, 0.48, '#263238')
  L.signs.push({ ...T.W(w / 2 - 3.2, -d / 2 + 0.42), y: y + 2.4, ry: p.ry, w: 2.2, h: 0.5, text: 'VENTAS', bg: D.col, fg: '#ffffff' })
  // Playa: filas de cara a la calle con precio detrás de cada uno; pasillo libre en el medio para salir
  const lot0 = sf + 1.5
  const lot1 = d / 2 - 1.2
  const isle = gate
  for (let lz = lot1 - D.row / 2 + 0.6; lz - D.row / 2 > lot0 - 0.5; lz -= D.row + 1.2) {
    for (const sx of [-1, 1]) {
      for (let lx = isle / 2 + D.gap / 2; lx + D.gap / 2 <= w / 2 - 0.8; lx += D.gap) {
        const pr = car(sx * lx, lz, 0, 0)
        if (!pr) continue
        const tz = lz - D.row * 0.42
        B(sx * lx, tz, 0.05, 0.05, 0.12, 0.95, '#5f6368')
        L.signs.push({ ...T.W(sx * lx, tz + 0.04), y: y + 1.15, ry: p.ry, w: Math.min(D.gap * 0.8, 1.3), h: 0.34, text: pr.toLocaleString('es-AR') + ' Kč', bg: '#ffffff', fg: '#111111' })
      }
    }
  }
  // Banderines y faroles al frente, tótem con la marca
  for (const sx of [-1, 1])
    for (let lz = sf + 2; lz <= d / 2 - 1; lz += 4) {
      B(sx * (w / 2 - 0.3), lz, 0.08, 0.08, 0.12, 4.2, '#d0d0d0')
      B(sx * (w / 2 - 0.3), lz + 0.35, 0.04, 0.6, 3.0, 1.2, rnd() < 0.5 ? D.col : '#ffffff')
    }
  for (const sx of [-1, 1]) L.lamps.push({ ...T.W(sx * (w / 2 - 2), d / 2 - 1), y, modern: true, ry: p.ry + Math.PI })
  B(-w / 2 + 2.5, d / 2 + 0.6, 1.2, 0.5, 0, 5.5, '#2b2f33')
  L.signs.push({ ...T.W(-w / 2 + 2.5, d / 2 + 0.88), y: y + 4.3, ry: p.ry, w: 1.1, h: 1.6, text: D.brand.split(' ')[0], bg: D.col, fg: '#ffffff' })
  ;(L.driveAreas ||= []).push({ ...T.W(0, 0), ry: p.ry || 0, w: w - 1, d: d - 1, y: y + 0.12 })
  addPlaceMeta(L, id, p, T, w, d, h)
}

// ---------- Shopping (29/12) ----------
// Edificio al fondo (≈ 55 % del lote): cuerpo claro con franjas, hall de entrada de vidrio en el medio del frente (más
// alto, con marquesina, puertas y el nombre), tiendas ancla en las dos puntas (fachada de color con su cartel),
// vidrieras con carteles chicos a lo largo del frente, terraza con aires y lucernario, cartel de patio de comidas y
// cine. Adelante estacionamiento de verdad (cocheras, autos L.cars, pasillos, faroles en grilla, ENTRADA/SALIDA hasta
// el cordón, L.driveAreas) y vereda con bancos y árboles; walkLink de la vereda a la puerta.
const MALL_STORES = ['MODA BOHEMIA', 'ELECTRO PAMPA', 'DEPORTES VLTAVA', 'LIBRERÍA GOVINDA', 'JUGUETERÍA', 'ÓPTICA', 'PERFUMERÍA', 'ZAPATERÍA', 'CAFÉ', 'HELADERÍA', 'TELEFONÍA', 'FARMACIA']
const ANCHORS = [['HIPER GOVINDA', '#2e7d32'], ['TIENDA PRAGA', '#8e244d'], ['HOGAR & DECO', '#1d5c96'], ['CINEMA 8', '#3b2a5a']]
// ¿El lado de un lugar (punto (ox, oz) local del muro, normal local (nx, nz)) da a una calle? → roadNear o null
function sideStreet(L, T, p, ox, oz, nx, nz, maxD = 25) {
  const P0 = T.W(ox + nx * 3, oz + nz * 3)
  const rn = roadNear(L, P0.x, P0.z, true, maxD)
  if (!rn || rn.lane === 'tren') return null
  const C0 = T.W(ox, oz)
  const c = Math.cos(p.ry || 0)
  const sn = Math.sin(p.ry || 0)
  const dx = rn.closest.x - C0.x
  const dz = rn.closest.z - C0.z
  return (c * dx - sn * dz) * nx + (sn * dx + c * dz) * nz > 2 ? rn : null
}
// Fachada comercial para un lado que da a la calle (29/12 "que no quede una pared fea"): vidrieras con carteles,
// marquesina corrida, una entrada vidriada en el medio con alero, nombre, luz, paso hasta la vereda y walkLink.
// Lado = muro en (ox, oz) local, largo len a lo largo de x (alongX) o de z, normal (nx, nz) hacia afuera.
function shopSideFacade(rnd, L, T, p, y, h, ox, oz, len, alongX, nx, nz, rn, opts = {}) {
  const at = (u, o = 0) => (alongX ? [ox + u, oz + nz * o] : [ox + nx * o, oz + u])
  const Bx = (u, o, ww, dd, by, bh, color, extra) => {
    const [lx, lz] = at(u, o)
    L.boxes.push({ ...T.box(lx, lz, alongX ? ww : dd, alongX ? dd : ww, y + by, bh, color), ...(extra || {}) })
  }
  const ry = (p.ry || 0) + Math.atan2(nx, nz)
  const stores = opts.stores || MALL_STORES
  let si = Math.floor(rnd() * stores.length)
  const door = Math.min(14, Math.max(5, len * 0.24))
  // Banda superior y marquesina corrida
  Bx(0, 0.2, len, 0.3, h - 1.4, 1.2, opts.band || '#c9c3b8')
  // Franja de ventanales arriba (patio de comidas / pasillos del primer piso) con parantes cada 3 m
  if (h > 9) {
    const gy = Math.min(h - 3.4, 6.2)
    Bx(0, 0.1, len - 2, 0.1, gy, 1.8, '#6f93a8', { glass: true })
    for (let u = -len / 2 + 1; u <= len / 2 - 1 + 0.01; u += 3) Bx(u, 0.16, 0.16, 0.1, gy, 1.8, '#d9dde0')
    Bx(0, 0.18, len - 2, 0.12, gy - 0.25, 0.25, '#b9b2a6')
  }
  // Vidrieras repartidas a cada lado de la entrada según el largo (de 4,5 a 9 m cada una)
  for (const sg of [-1, 1]) {
    const u0 = door / 2 + 1.2
    const u1 = len / 2 - 1
    const span = u1 - u0
    if (span < 4.5) continue
    const n = Math.max(1, Math.floor(span / 9.5) + (span % 9.5 > 5 ? 1 : 0))
    const step = span / n
    const ww = Math.min(9, step - 1)
    for (let i = 0; i < n; i++) {
      const cu = sg * (u0 + step * (i + 0.5))
      Bx(cu, 0.12, ww, 0.12, 0, 3.6, '#6f93a8', { glass: true })
      Bx(cu, 0.9, ww + 0.6, 1.6, 3.8, 0.2, '#5a5f66')
      const [lx, lz] = at(cu, 0.25)
      L.signs.push({ ...T.W(lx, lz), y: y + 4.4, ry, w: Math.min(6.4, ww * 0.8), h: 0.9, text: stores[si++ % stores.length], bg: '#ffffff', fg: '#263238' })
      const [qx, qz] = at(cu, 1.4)
      L.lamps.push({ ...T.W(qx, qz), y: y + 3.6 - 5.85, bare: true })
    }
  }
  // Entrada: vidrio alto con parantes, alero, puertas y nombre
  Bx(0, 0.15, door, 0.12, 0, Math.min(h - 1.5, 9), '#7fa7bd', { glass: true })
  for (let u = -door / 2; u <= door / 2 + 0.01; u += 2.5) Bx(u, 0.25, 0.14, 0.12, 0, Math.min(h - 1.5, 9), '#d9dde0')
  Bx(0, 2, door + 2, 4, 4.2, 0.3, '#4a4f55')
  for (let k = 0; k < 3; k++) Bx(-3 + k * 3, 0.3, 2.2, 0.08, 0, 2.6, '#2a3a44')
  const [sx0, sz0] = at(0, 0.4)
  L.signs.push({ ...T.W(sx0, sz0), y: y + Math.min(h - 1.5, 9) + 0.9, ry, w: Math.min(door, 3 + (opts.title || '').length * 0.7), h: 1.2, text: opts.title || 'ENTRADA', bg: '#1d1d1f', fg: '#ffffff' })
  for (const u of [-door / 3, 0, door / 3]) {
    const [qx, qz] = at(u, 3.6)
    L.lamps.push({ ...T.W(qx, qz), y: y + 4.1 - 5.85, bare: true })
  }
  // Paso hasta la vereda + recorrido de la gente
  const D0 = T.W(...at(0, 0))
  const l = Math.max(0, rn.dist - rn.half - 1.2 - 3)
  const ux = (rn.closest.x - D0.x) / (rn.dist || 1)
  const uz = (rn.closest.z - D0.z) / (rn.dist || 1)
  if (l > 0.4) L.boxes.push({ x: D0.x + ux * (l / 2 + 0.2), y: y - 0.2, z: D0.z + uz * (l / 2 + 0.2), w: door, d: l, h: 0.34, ry: Math.atan2(ux, uz), color: '#cfc8bc', keep: true })
  const inn = T.W(...at(0, -3))
  const S = { x: rn.closest.x - ux * (rn.half + 1.4), z: rn.closest.z - uz * (rn.half + 1.4) }
  ;(L.walkLinks ||= []).push([{ x: S.x, y: rn.yAt(rn.closest.x, rn.closest.z) + SIDEWALK_H, z: S.z }, { x: D0.x, y: y + 0.15, z: D0.z }, { x: inn.x, y: y + 0.15, z: inn.z }])
}

function shoppingMall(rnd, p, L, id) {
  const { w, d, h } = sizeOf(p)
  const T = placeFrame(p)
  const y = p.y
  const park = Math.min(d * 0.42, 70)
  const bd = d - park - 4
  const bz = -d / 2 + bd / 2
  const front = bz + bd / 2
  const B = (lx, lz, bw, bdd, by, bh, color, extra) => L.boxes.push({ ...T.box(lx, lz, bw, bdd, by, bh, color), ...(extra || {}) })
  // Cuerpo
  B(0, bz, w, bd, y, h, '#e9e5dd')
  B(0, bz, w + 0.3, bd + 0.3, y + h, 0.9, '#c9c3b8')
  // Lados que dan a otras calles (fondo y costados; ej. shopping que ocupa una cuadra): vidrieras + entrada
  {
    const title = (p.name || 'SHOPPING GOVINDA').toUpperCase()
    const back = sideStreet(L, T, p, 0, -d / 2, 0, -1)
    if (back) shopSideFacade(rnd, L, T, p, y, h, 0, -d / 2, w, true, 0, -1, back, { title })
    for (const sx of [-1, 1]) {
      const rn = sideStreet(L, T, p, sx * (w / 2), bz, sx, 0)
      if (rn && bd > 12) shopSideFacade(rnd, L, T, p, y, h, sx * (w / 2), bz, bd, false, sx, 0, rn, { title })
    }
  }
  for (const k of [0.35, 0.7]) B(0, front + 0.06, w, 0.1, y + h * k, 0.35, '#b9b2a6')
  // Anclas en las puntas
  const aw = Math.min(28, w * 0.22)
  const a0 = Math.floor(rnd() * ANCHORS.length)
  for (const sx of [-1, 1]) {
    const [name, col] = ANCHORS[(a0 + (sx > 0 ? 1 : 0)) % ANCHORS.length]
    const ax = sx * (w / 2 - aw / 2)
    B(ax, front + 0.15, aw, 0.3, y, h + 2, col)
    B(ax, front + 0.3, aw * 0.7, 0.1, y, 4.2, '#5b7f95', { glass: true })
    L.signs.push({ ...T.W(ax, front + 0.42), y: y + h - 2.2, ry: p.ry, w: Math.min(aw * 0.8, 16), h: 1.8, text: name, bg: col, fg: '#ffffff' })
  }
  // Hall de entrada de vidrio
  const hw2 = Math.min(30, w * 0.26)
  const hz = front + 3
  B(0, hz, hw2, 6, y, h + 5, '#7fa7bd')
  for (let lx = -hw2 / 2; lx <= hw2 / 2 + 0.01; lx += 3) B(lx, hz + 3.02, 0.18, 0.12, y, h + 5, '#d9dde0')
  for (const k of [0.33, 0.66]) B(0, hz + 3.03, hw2, 0.12, y + (h + 5) * k, 0.18, '#d9dde0')
  B(0, hz, hw2 + 1, 7, y + h + 5, 0.5, '#d9dde0')
  B(0, hz + 5, hw2 * 0.8, 4, y + 4.4, 0.35, '#4a4f55')
  for (let k = 0; k < 4; k++) B(-4.5 + k * 3, hz + 3.1, 2.2, 0.08, y, 2.6, '#2a3a44')
  for (let lx = -hw2 * 0.35; lx <= hw2 * 0.35 + 0.01; lx += hw2 * 0.175) L.lamps.push({ ...T.W(lx, hz + 5), y: y + 4.2 - 5.85, bare: true })
  const title = (p.name || 'SHOPPING GOVINDA').toUpperCase()
  L.signs.push({ ...T.W(0, hz + 3.2), y: y + h + 1.2, ry: p.ry, w: Math.min(hw2 * 0.95, 4 + title.length * 1.1), h: 2.4, text: title, bg: '#1d1d1f', fg: '#ffffff' })
  // Vidrieras con carteles a lo largo del frente
  let si = Math.floor(rnd() * MALL_STORES.length)
  for (const sx of [-1, 1]) {
    const x0 = hw2 / 2 + 2
    const x1 = w / 2 - aw - 1
    for (let lx = x0; lx + 8 <= x1; lx += 10) {
      const cx = sx * (lx + 4)
      B(cx, front + 0.12, 8, 0.12, y, 3.6, '#6f93a8', { glass: true })
      B(cx, front + 0.9, 8.6, 1.6, y + 3.8, 0.2, '#5a5f66')
      L.signs.push({ ...T.W(cx, front + 0.25), y: y + 4.4, ry: p.ry, w: 6.4, h: 0.9, text: MALL_STORES[si++ % MALL_STORES.length], bg: '#ffffff', fg: '#263238' })
      L.lamps.push({ ...T.W(cx, front + 1.4), y: y + 3.6 - 5.85, bare: true })
    }
  }
  // Carteles altos: patio de comidas y cine (en la punta de arriba)
  L.signs.push({ ...T.W(-w * 0.22, front + 0.2), y: y + h - 3, ry: p.ry, w: 9, h: 1.3, text: '🍔 PATIO DE COMIDAS', bg: '#f9a825', fg: '#111111' })
  L.signs.push({ ...T.W(w * 0.22, front + 0.2), y: y + h - 3, ry: p.ry, w: 7, h: 1.3, text: '🎬 CINES', bg: '#3b2a5a', fg: '#ffffff' })
  // Terraza: aires, lucernario a lo largo
  B(0, bz, w * 0.6, 4, y + h + 0.9, 1.2, '#9fc3d6')
  for (let k = 0; k < Math.floor(w / 14); k++) {
    const q = { x: -w / 2 + 7 + k * 14, z: bz + (k % 2 ? bd * 0.28 : -bd * 0.28) }
    B(q.x, q.z, 3, 2.2, y + h + 0.9, 1.6, '#b8bfc4')
  }
  // Vereda frente al edificio con bancos y árboles
  B(0, front + 2, w, 4, y, 0.15, '#cfc8bc')
  for (let lx = -w / 2 + 6; lx < w / 2 - 4; lx += 12) {
    if (Math.abs(lx) < hw2 / 2 + 2) continue
    B(lx, front + 3.2, 1.8, 0.5, y + 0.15, 0.45, '#7a5a3a')
    tree(rnd, L, T.W(lx + 4, front + 3.3), y, 0.8)
  }
  // Estacionamiento
  const pz = d / 2 - park / 2
  B(0, pz, w, park, y - 0.1, 0.18, '#26272a')
  for (const sx of [-1, 1]) B(sx * (w / 2 - 0.08), pz, 0.16, park, y, 0.16, '#bdb6a8')
  const ROW = 5
  const AISLE = 6.5
  const lane = (lz) => {
    for (let lx = -w / 2 + 1.2; lx + 2.6 <= w / 2 - 1.2 + 0.01; lx += 2.6) {
      if (Math.abs(lx + 1.3) < 4) continue
      B(lx, pz + lz, 0.1, ROW, y + 0.08, 0.01, '#ffffff')
      if (rnd() < 0.66) {
        const k = rnd()
        L.cars.push({ ...T.W(lx + 1.3, pz + lz), y: y + 0.2, ry: p.ry + (rnd() < 0.5 ? 0 : Math.PI), color: pick(rnd, CAR_COLORS), kind: k < 0.45 ? 'sedan' : k < 0.75 ? 'hatch' : 'suv', parked: true, lotCar: true })
      }
    }
  }
  let lz = -park / 2 + 0.5 + ROW / 2 + 4
  let row = 0
  while (lz + ROW / 2 + AISLE <= park / 2 + 0.01) {
    lane(lz)
    if (lz + ROW + AISLE + ROW / 2 <= park / 2 - AISLE + 0.01) lane(lz + ROW / 2 + AISLE + ROW / 2)
    // Isleta con faroles entre módulos
    if (row++ % 1 === 0) for (let lx = -w / 2 + 8; lx < w / 2 - 4; lx += 18) L.lamps.push({ ...T.W(lx, pz + lz + ROW / 2 + AISLE / 2), y, modern: true, ry: p.ry })
    lz += ROW * 2 + AISLE + 1.2
  }
  // Pasillo peatonal del medio (de la vereda a la puerta) con cebra
  for (let k = -park / 2; k < park / 2; k += 1.1) B(0, pz + k, 3, 0.55, y + 0.08, 0.01, '#f2f0e8')
  const ex = Math.min(w / 2 - 6, Math.max(8, w * 0.3))
  for (const sx of [-1, 1]) {
    const F0 = T.W(sx * ex, d / 2)
    const rn = roadNear(L, F0.x, F0.z, true, 20)
    const dep = rn ? Math.max(0.5, Math.min(8, rn.dist - rn.half + 0.3)) : 2.5
    B(sx * ex, d / 2 + dep / 2, 6, dep, y - 0.1, 0.27, '#26272a')
    L.signs.push({ ...T.W(sx * ex + 4, d / 2 + 0.6), y: y + 2.2, ry: p.ry, w: 1.5, h: 0.5, text: sx < 0 ? 'ENTRADA' : 'SALIDA', bg: '#1d1d1f', fg: '#ffffff' })
    B(sx * ex + 4, d / 2 + 0.6, 0.1, 0.1, y, 2.0, '#5f6368')
  }
  L.signs.push({ ...T.W(-ex - 4, d / 2 + 0.6), y: y + 3.2, ry: p.ry, w: 1.1, h: 1.1, text: 'P', bg: '#1e4f9a', fg: '#ffffff' })
  ;(L.driveAreas ||= []).push({ ...T.W(0, pz + 2), ry: p.ry || 0, w: w - 1, d: park + 4, y: y + 0.08 })
  // La gente entra: vereda de la calle → puerta del hall
  {
    const D0 = T.W(0, hz + 3.4)
    const F = T.W(0, d / 2 + 2)
    ;(L.walkLinks ||= []).push([{ ...F, y: y + 0.2 }, { ...D0, y: y + 0.2 }])
  }
  addPlaceMeta(L, id, p, T, w, d, h)
}

// ---------- Estaciones de transporte ----------
const BUS_COLORS = ['#f9a825', '#1e88e5', '#43a047', '#e53935']
const STATIONS = { tren: 1, subte: 1, colectivo: 1, tranvia: 1 }

function sign(L, T, p, lz, y, w, h, text, bg, fg = '#ffffff') {
  const t = p.name ? p.name.toUpperCase() : text
  L.signs.push({ ...T.W(0, lz), y, ry: p.ry, w: Math.max(w, Math.min(t.length * h * 0.55, 40)), h, text: t, bg, fg })
}

// ---------- Monumentos (por época) ----------
const STONE = '#cbbd9e'
const GOLD = '#d4a93a'
const BRONZE = '#4f7a66'
const CONCRETE = '#a6a29a'
const GLASS = '#8fb8cf'
const STEEL = '#c9d1d6'

// Obelisco afinado hecho de tramos
function taper(L, T, y0, h, b0, b1, color, n = 8) {
  for (let k = 0; k < n; k++) {
    const t = k / n
    const w = b0 + (b1 - b0) * (t + 0.5 / n)
    L.boxes.push(T.box(0, 0, w, w, y0 + h * t, h / n + 0.01, color))
  }
}

// Plaza de baldosas debajo del monumento
function plinthPlaza(L, T, p, r, color = '#d9d4c8') {
  L.boxes.push(T.box(0, 0, r, r, p.y, 0.15, color))
}

// Arco de medio punto en el plano de la puerta (a lo largo de "z")
function archOver(L, T, y, span, rise, thick, depth, color) {
  const n = 12
  for (let k = 0; k < n; k++) {
    const z0 = -span / 2 + (span * k) / n
    const z1 = -span / 2 + (span * (k + 1)) / n
    const zm = (z0 + z1) / 2
    const hh = rise * Math.sqrt(Math.max(0, 1 - (zm / (span / 2)) ** 2))
    L.boxes.push(T.box(0, zm, depth, z1 - z0 + 0.02, y + hh, thick, color))
  }
}

// ---------- Senderos peatonales (uno por época) ----------
// Tramos de ≤3 m apoyados en el terreno; cada época con su piso, bordes y algo de equipamiento
// Lo que puede tocar un sendero: otros senderos (polilíneas con medio ancho) y calles. order = si se dibujó antes
function joinsFor(doc, id) {
  if (!doc.__joins) {
    const lines = []
    for (const [pid, q] of Object.entries(doc.places || {})) {
      if (q.type !== 'sendero') continue
      let pts = q.pts?.length > 1 ? q.pts : null
      if (!pts) {
        const T0 = placeFrame(q)
        pts = [T0.W(0, -(q.d || 2) / 2), T0.W(0, (q.d || 2) / 2)]
      }
      lines.push({ id: pid, pts, hw: (PATH_W[q.variant || 'austro'] || 3) / 2 })
    }
    const hwR = (e) => (e.kind === 'peatonal' ? 3 : ROAD_W[e.kind] ? ROAD_W[e.kind] / 2 : AVE_W[e.kind] ? AVE_W[e.kind] / 2 : doc.road / 2)
    for (const e of deriveEdges(doc).values()) {
      const st = doc.streets?.[e.key] || {}
      // Pasarela peatonal: su piso es solo el tablero (3 m de cada lado, sin vereda); con +2 el sendero que llegaba se
      // cortaba 5 m antes y quedaba pasto en el medio
      const ped = e.kind === 'peatonal'
      lines.push({ id: 'road', road: true, ped: ped || !!st.foot, pts: sampleEdge(doc, e.a, e.b), hw: ped ? 2.6 : hwR(st) + 2 })
    }
    extendPaths(lines)
    // Plazas empedradas: un sendero que entra no pone cordones ni postes encima
    for (const [pid, q] of Object.entries(doc.places || {})) {
      if (q.type === 'parque' && (q.variant === 'praga' || q.variant === 'pragaAmueblada')) lines.push({ id: pid, plaza: true, x: q.x, z: q.z, w: q.w, d: q.d, ry: q.ry || 0, pts: [] })
    }
    Object.defineProperty(doc, '__joins', { value: lines, enumerable: false, configurable: true })
  }
  const all = doc.__joins
  const idx = all.findIndex((l) => l.id === id)
  return { all, idx }
}
const segDist = (x, z, pts) => {
  let m = Infinity
  for (let i = 0; i < pts.length - 1; i++) {
    const A = pts[i]
    const B = pts[i + 1]
    const dx = B.x - A.x
    const dz = B.z - A.z
    const t = Math.max(0, Math.min(1, ((x - A.x) * dx + (z - A.z) * dz) / (dx * dx + dz * dz || 1)))
    m = Math.min(m, Math.hypot(A.x + dx * t - x, A.z + dz * t - z))
  }
  return m
}

const segNearest = (x, z, pts) => {
  let m = Infinity
  let best = pts[0]
  for (let i = 0; i < pts.length - 1; i++) {
    const A = pts[i]
    const B = pts[i + 1]
    const dx = B.x - A.x
    const dz = B.z - A.z
    const t = Math.max(0, Math.min(1, ((x - A.x) * dx + (z - A.z) * dz) / (dx * dx + dz * dz || 1)))
    const q = { x: A.x + dx * t, z: A.z + dz * t }
    const d = Math.hypot(q.x - x, q.z - z)
    if (d < m) {
      m = d
      best = q
    }
  }
  return best
}
// Dentro de la franja de un sendero (sin redondear las puntas): proyección dentro del tramo y a menos de hw + m del eje
const inStrip = (x, z, o, m) => {
  const P = o.pts
  for (let i = 0; i < P.length - 1; i++) {
    const A = P[i]
    const B = P[i + 1]
    const dx = B.x - A.x
    const dz = B.z - A.z
    const L2 = dx * dx + dz * dz || 1
    const t = ((x - A.x) * dx + (z - A.z) * dz) / L2
    if (t < -0.001 || t > 1.001) continue
    if (Math.abs((x - A.x) * dz - (z - A.z) * dx) / Math.sqrt(L2) < o.hw + m) return true
  }
  return false
}
// Estira las puntas de cada sendero que toca otro: en una esquina (L o seguido) hasta el borde de afuera del otro; en una T hasta su eje.
// Se calcula con las puntas originales de todos y se aplica junto, así los dos lados ven la misma forma.
function extendPaths(lines) {
  const ext = []
  for (let a = 0; a < lines.length; a++) {
    const o = lines[a]
    if (o.road || o.pts.length < 2) continue
    for (const end of [0, 1]) {
      const P = o.pts
      const E = end ? P[P.length - 1] : P[0]
      const N = end ? P[P.length - 2] : P[1]
      const l = Math.hypot(E.x - N.x, E.z - N.z) || 1
      let e = 0
      // Punta de una pasarela/calle peatonal a ≤ 30 m: el sendero sigue hasta ahí (antes quedaba un hueco de pasto)
      let to = null
      // Solo si la punta está suelta (no toca otro sendero ni una calle)
      const loose = !lines.some((q, b) => b !== a && !q.ped && q.pts.length > 1 && segDist(E.x, E.z, q.pts) < (q.road ? q.hw + 3 : q.hw + o.hw + 1.5))
      for (const q of loose ? lines : []) {
        if (!q.ped) continue
        for (const c of [q.pts[0], q.pts[q.pts.length - 1]]) {
          const dc = Math.hypot(c.x - E.x, c.z - E.z)
          if (dc > 0.8 && dc < 30 && (!to || dc < to.d)) to = { d: dc, x: c.x, z: c.z }
        }
      }
      // Punta suelta a ≤ 25 m de otro sendero o de la vereda de una calle: sigue derecho hasta ahí (antes quedaba un
      // hueco de pasto entre el sendero y la vereda)
      if (!to && loose) {
        for (let b = 0; b < lines.length; b++) {
          const q = lines[b]
          if (b === a || q.ped || q.plaza || q.pts.length < 2) continue
          const Q = segNearest(E.x, E.z, q.pts)
          const dq = Math.hypot(Q.x - E.x, Q.z - E.z)
          const reach = q.road ? Math.max(0.5, q.hw - 1) : q.hw * 0.4
          if (dq <= reach + 0.8 || dq > 25 + reach) continue
          const k = (dq - reach) / dq
          const T2 = { d: dq - reach, x: E.x + (Q.x - E.x) * k, z: E.z + (Q.z - E.z) * k }
          if (!to || T2.d < to.d) to = T2
        }
      }
      if (to) {
        ext.push({ o, end, to })
        continue
      }
      for (let b = 0; b < lines.length; b++) {
        if (b === a) continue
        const q = lines[b]
        const dist = segDist(E.x, E.z, q.pts)
        if (q.road) {
          if (dist < q.hw + 3 && dist > q.hw - 1) e = Math.max(e, dist - (q.hw - 1))
          continue
        }
        if (dist > q.hw + o.hw + 1.5) continue
        const qa = q.pts[0]
        const qb = q.pts[q.pts.length - 1]
        const nearEnd = Math.min(Math.hypot(qa.x - E.x, qa.z - E.z), Math.hypot(qb.x - E.x, qb.z - E.z)) < q.hw + o.hw + 1.5
        // Cuánto pasó ya la punta el eje del otro (medido a lo largo de este sendero)
        const Q = segNearest(E.x, E.z, q.pts)
        const past = ((E.x - Q.x) * (E.x - N.x) + (E.z - Q.z) * (E.z - N.z)) / l
        // Esquina: hasta el borde de afuera del otro (codo en escuadra); T: hasta pasar el eje
        e = Math.max(e, (nearEnd ? q.hw : q.hw * 0.4) - past)
      }
      if (e > 0.05) ext.push({ o, end, x: ((E.x - N.x) / l) * e, z: ((E.z - N.z) / l) * e })
    }
  }
  for (const o of lines) if (!o.road) o.pts = o.pts.map((c) => ({ x: c.x, z: c.z }))
  for (const { o, end, x, z, to } of ext) {
    if (to) {
      if (end) o.pts.push({ x: to.x, z: to.z })
      else o.pts.unshift({ x: to.x, z: to.z })
      continue
    }
    const E = end ? o.pts[o.pts.length - 1] : o.pts[0]
    E.x += x
    E.z += z
  }
}

// ---------- Costanera ----------
// Muelle sobre la orilla: el lado del agua se elige solo (el más bajo); el piso tapa la playa,
// borde de piedra hacia el agua, baranda con huecos donde están las bitas para amarrar, faroles,
// árboles y bancos del lado de tierra; pontones en las modernas. Estilo por época.
const COSTA = {
  medieval: { body: '#77716a', top: '#8a8479', cap: '#6d675f', rail: null, post: 'madera', trees: null, bench: false, lamp: 30, pave: true },
  austro: { body: '#9c968c', top: '#a9a397', cap: '#c9c3b6', rail: 'hierro', trees: 'redondo', bench: true, lamp: 16, pave: true },
  paris: { body: '#c2b59c', top: '#d8ccb2', cap: '#e0d6c2', rail: 'muro', trees: 'copa', bench: true, lamp: 18, pave: false },
  ochenta: { body: '#9a9790', top: '#b3b0a8', cap: '#a8a59d', rail: 'cano', trees: 'conifera', bench: true, lamp: 22, pave: false },
  noventa: { body: '#8d4f3a', top: '#b0634a', cap: '#c9c3b6', rail: 'azul', trees: 'palmera', bench: true, lamp: 20, pave: false },
  dosmil: { body: '#8a8a86', top: '#8b6a48', cap: '#bfc4c8', rail: 'vidrio', trees: null, bench: true, lamp: 18, pave: false, pontoon: true },
  actual: { body: '#a8a59d', top: '#c9c6bc', cap: '#d9d6cc', rail: 'vidrio', trees: 'abedul', bench: true, lamp: 15, pave: false, pontoon: true, steps: true },
}
// Farol de costanera según la época (pedido 28/12): medieval poste de madera con farol; austro candelabro de hierro
// verde con 2 faroles y anillos dorados; paris candelabro de 3 faroles; ochenta/noventa columna moderna con brazo hacia
// el paseo; 2000/2026 columna fina con LED. lx = x local del poste; ws = lado del agua (+x local)
function costaLamp(L, T, lx, top, v, ws) {
  const q = T.W(lx, 0)
  const box = (x, w, d, y, h, c) => L.boxes.push({ ...T.box(x, 0, w, d, y, h, c), keep: true })
  const cyl = (x, y, r, h, c) => L.cyls.push({ ...T.W(x, 0), y, r, h, color: c })
  const bare = (x, cy) => {
    const r = T.W(x, 0)
    L.lamps.push({ x: r.x, y: cy - 5.85, z: r.z, bare: true })
  }
  if (v === 'medieval') {
    box(lx, 0.26, 0.26, top, 3.4, '#4a3626')
    box(lx + ws * 0.35, 0.7, 0.1, top + 3.1, 0.1, '#3a2a1c')
    box(lx + ws * 0.6, 0.34, 0.34, top + 2.55, 0.45, '#2b2b2b')
    bare(lx + ws * 0.6, top + 2.75)
    return
  }
  if (v === 'austro' || v === 'paris') {
    const IRON = '#1f2a24'
    const GOLD = '#c9a33a'
    box(lx, 0.9, 0.9, top, 0.6, '#6a6d6f')
    cyl(lx, top + 0.6, 0.3, 0.5, IRON)
    cyl(lx, top + 1.1, 0.34, 0.08, GOLD)
    cyl(lx, top + 1.18, 0.13, 2.9, IRON)
    cyl(lx, top + 2.4, 0.18, 0.1, GOLD)
    const H = top + 4.1
    cyl(lx, H, 0.24, 0.2, GOLD)
    const arm = v === 'paris' ? 0.85 : 0.75
    for (const sd of [-1, 1]) {
      L.boxes.push({ ...T.box(lx, sd * arm / 2, 0.08, arm, H + 0.15, 0.08, IRON), keep: true })
      const r = T.W(lx, sd * arm)
      L.cyls.push({ ...r, y: H - 0.35, r: 0.2, h: 0.1, color: IRON })
      cylCone(L, r.x, r.z, H + 0.15, 0.36, 0.4, IRON, 4)
      L.cyls.push({ ...r, y: H + 0.55, r: 0.05, h: 0.18, color: GOLD })
      L.lamps.push({ x: r.x, y: H - 0.05 - 5.85, z: r.z, bare: true })
    }
    if (v === 'paris') {
      cyl(lx, H + 0.2, 0.08, 0.6, IRON)
      const r = T.W(lx, 0)
      cylCone(L, r.x, r.z, H + 1.15, 0.4, 0.45, IRON, 4)
      cyl(lx, H + 1.6, 0.06, 0.22, GOLD)
      bare(lx, H + 0.95)
    }
    return
  }
  // Modernas: el brazo apunta al paseo (hacia el agua = +x local · ws)
  const a = T.W(lx, 0)
  const b = T.W(lx + ws, 0)
  const ry = Math.atan2(b.x - a.x, b.z - a.z)
  L.lamps.push({ x: q.x, y: top, z: q.z, modern: true, ry, ...(v === 'dosmil' || v === 'actual' ? { led: true } : {}) })
}

function waterfront(p, L, terrain) {
  const v = COSTA[p.variant] ? p.variant : 'paris'
  const S = COSTA[v]
  const W = COSTA_W[v] || 10
  if (!terrain) return
  let pts = p.pts?.length > 1 ? p.pts : null
  if (!pts) {
    const T0 = placeFrame(p)
    pts = [T0.W(0, -(p.d || 2) / 2), T0.W(0, (p.d || 2) / 2)]
  }
  // Lado del agua: el que queda más bajo a lo largo de toda la costanera
  let sum = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const A = pts[i]
    const B = pts[i + 1]
    const l = Math.hypot(B.x - A.x, B.z - A.z) || 1
    const nx = (B.z - A.z) / l
    const nz = -(B.x - A.x) / l
    const mx = (A.x + B.x) / 2
    const mz = (A.z + B.z) / 2
    sum += heightAt(terrain, mx + nx * (W / 2 + 6), mz + nz * (W / 2 + 6)) - heightAt(terrain, mx - nx * (W / 2 + 6), mz - nz * (W / 2 + 6))
  }
  // ws = lado del agua en x local (placeFrame: +x local = derecha del sentido de avance)
  const ws = sum < 0 ? 1 : -1
  const bottom = WATER_Y - 3
  // Puentes que cruzan la costanera (29/12, "las costaneras quedan construidas sobre los puentes"): donde pasa un
  // puente, si el tablero queda bajo (< 4,5 m sobre el paseo) la costanera se corta (el puente la tapa); si queda alto,
  // el paseo sigue por debajo sin faroles, árboles, bancos ni bitas
  const bridges = []
  {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
    for (const q of pts) (x0 = Math.min(x0, q.x)), (x1 = Math.max(x1, q.x)), (z0 = Math.min(z0, q.z)), (z1 = Math.max(z1, q.z))
    const m = W + 40
    for (const r of L.roads) {
      if (!r.bridge || !r.pts || r.pts.length < 2) continue
      if (!r.pts.some((q) => q.x > x0 - m - 400 && q.x < x1 + m + 400 && q.z > z0 - m - 400 && q.z < z1 + m + 400)) continue
      bridges.push(r)
    }
  }
  const deckAt = (x, z) => {
    let best = null
    for (const r of bridges) {
      const P = r.pts
      for (let j = 0; j < P.length - 1; j++) {
        const dx = P[j + 1].x - P[j].x
        const dz = P[j + 1].z - P[j].z
        const tt = Math.max(0, Math.min(1, ((x - P[j].x) * dx + (z - P[j].z) * dz) / (dx * dx + dz * dz || 1)))
        if (Math.hypot(P[j].x + dx * tt - x, P[j].z + dz * tt - z) > (r.half || 6) + (r.foot ? 2.6 : 0) + 0.8) continue
        const y = (P[j].y ?? 0) + ((P[j + 1].y ?? 0) - (P[j].y ?? 0)) * tt
        if (best === null || y < best) best = y
      }
    }
    return best
  }
  let run = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const A = pts[i]
    const B = pts[i + 1]
    const len = Math.hypot(B.x - A.x, B.z - A.z)
    if (len < 0.05) continue
    const ry = Math.atan2(B.x - A.x, B.z - A.z)
    const n = Math.max(1, Math.ceil(len / (bridges.length ? 2 : 4)))
    const sl = len / n
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n
      const T = placeFrame({ x: A.x + (B.x - A.x) * t, z: A.z + (B.z - A.z) * t, ry })
      const land = T.W(-ws * (W / 2 + 1), 0)
      const top = Math.max(WATER_Y + 1.3, Math.max(0, heightAt(terrain, land.x, land.z)) + 0.05)
      let deck = null
      if (bridges.length)
        for (const lx of [-W / 2, 0, W / 2]) {
          const q = T.W(lx, 0)
          const dy = deckAt(q.x, q.z)
          if (dy !== null && (deck === null || dy < deck)) deck = dy
        }
      if (deck !== null && deck - top < 4.5) {
        L.__costaCut = (L.__costaCut || 0) + 1
        continue
      }
      const under = deck !== null
      const box = (lx, w, y, h, color, d = sl + 0.06, lz = 0) => L.boxes.push({ ...T.box(lx, lz, w, d, y, h, color), keep: true })
      const at = run + sl * (k + 0.5)
      const every = (m, o = 0) => !under && Math.floor((at - sl / 2 + o) / m) !== Math.floor((at + sl / 2 + o) / m)
      // Cuerpo del muelle (tapa la playa) y piso
      box(0, W, bottom, top - 0.12 - bottom, S.body)
      if (S.pave) L.paved.push({ ...T.box(0, 0, W - 0.6, sl + 0.06, top - 0.12, 0.12, S.top), keep: true })
      else box(0, W - 0.6, top - 0.12, 0.12, S.top)
      // Borde hacia el agua
      box(ws * (W / 2 - 0.35), 0.7, top - 0.12, 0.3, S.cap)
      // Lado de tierra (28/12, "que se una a la calle… la costanera del lado de la calle le queda como una pared rara"):
      // si hay una calle a ≤ 40 m del borde, el paseo sigue (mismo piso, con su cuerpo: sin franja de agua) hasta la
      // vereda; el borde queda en la vereda (o en el terreno) con un murete prolijo y, cada 24 m, una escalera para
      // subir (con su senda para la gente). Si el escalón es ≤ 0,2 m alcanza el cordón.
      let gap = 0
      let gy = Math.max(0, heightAt(terrain, land.x, land.z))
      {
        const E0 = T.W(-ws * (W / 2), 0)
        const ldx = E0.x - T.W(0, 0).x
        const ldz = E0.z - T.W(0, 0).z
        const ll = Math.hypot(ldx, ldz) || 1
        let bestD = Infinity
        for (const r of roadsAround(L, E0.x, E0.z, 45)) {
          if (r.rail || r.bridge || r.hidden || r.kind === 'peatonal' || r.air || r.lot) continue
          const P = r.pts
          for (let j = 0; j < P.length - 1; j++) {
            const ax = P[j].x, az = P[j].z
            const dx = P[j + 1].x - ax, dz = P[j + 1].z - az
            const tt = Math.max(0, Math.min(1, ((E0.x - ax) * dx + (E0.z - az) * dz) / (dx * dx + dz * dz || 1)))
            const cx = ax + dx * tt
            const cz = az + dz * tt
            // Solo del lado de tierra
            if (((cx - E0.x) * ldx + (cz - E0.z) * ldz) / ll < 0.5) continue
            const dd = Math.hypot(cx - E0.x, cz - E0.z) - (r.half || 6) - 0.2
            if (dd < bestD) (bestD = dd), (gy = (P[j].y ?? 0) + ((P[j + 1].y ?? 0) - (P[j].y ?? 0)) * tt + SIDEWALK_H)
          }
        }
        if (bestD < 40) gap = Math.max(0, bestD)
        else gy = Math.max(0, heightAt(terrain, land.x, land.z))
      }
      if (gap > 0.3) {
        const lx = -ws * (W / 2 + gap / 2 - 0.1)
        box(lx, gap + 0.2, bottom, top - 0.12 - bottom, S.body)
        if (S.pave) L.paved.push({ ...T.box(lx, 0, gap + 0.2, sl + 0.06, top - 0.12, 0.12, S.top), keep: true })
        else box(lx, gap + 0.2, top - 0.12, 0.12, S.top)
      }
      {
        const ex = W / 2 + Math.max(0, gap)
        const dh = top - gy
        if (dh <= 0.2) box(-ws * (ex - 0.2), 0.4, top - 0.12, 0.2, S.cap)
        else if (every(24, 12)) {
          // Escalera hacia afuera (pedada 0,35 m), con su senda
          const n2 = Math.max(2, Math.ceil(dh / 0.17))
          for (let s2 = 1; s2 <= n2; s2++) box(-ws * (ex + (s2 - 0.5) * 0.35), 0.36, gy - 0.05, Math.max(0.05, dh - (s2 * dh) / n2) + 0.05, S.cap, Math.min(sl + 0.06, 3.2))
          const out = T.W(-ws * (ex + n2 * 0.35 + 0.8), 0)
          const inn = T.W(-ws * (ex - 1.5), 0)
          ;(L.walkLinks ||= []).push([{ ...out, y: gy }, { ...inn, y: top }])
        } else {
          // Borde prolijo: frente liso del color del remate (no la piedra del muelle) y cordón arriba
          box(-ws * (ex + 0.03), 0.06, gy - 0.05, dh + 0.05, S.cap)
          box(-ws * (ex - 0.2), 0.4, top - 0.12, 0.2, S.cap)
        }
      }
      // Bitas para amarrar cada 12 m (la baranda deja hueco ahí)
      const moor = every(12)
      const ex = ws * (W / 2 - 0.45)
      if (moor) {
        if (S.post === 'madera') box(ex, 0.4, top - 0.1, 1.3, '#5b4029', 0.4)
        else {
          L.cyls.push({ ...T.W(ex, 0), y: top + 0.15, r: 0.22, h: 0.5, color: '#2e2f31' })
          L.cyls.push({ ...T.W(ex, 0), y: top + 0.62, r: 0.32, h: 0.1, color: '#2e2f31' })
        }
        // Escalerita al agua
        if (every(48)) for (let s = 0; s < 4; s++) box(ws * (W / 2 + 0.05), 0.5, top - 0.5 - s * 0.45, 0.06, '#3a3c3e', 0.8)
      }
      // Baranda
      const rx = ws * (W / 2 - 1.0)
      if (S.rail && !moor) {
        if (S.rail === 'muro') {
          box(rx, 0.5, top, 0.85, '#cfc3a8')
          box(rx, 0.62, top + 0.85, 0.1, '#e0d6c2')
        } else if (S.rail === 'vidrio') {
          box(rx, 0.05, top, 1.05, '#9fd3f0')
          box(rx, 0.12, top + 1.05, 0.06, '#c9ced3')
        } else {
          const col = S.rail === 'azul' ? '#2d5fa0' : S.rail === 'cano' ? '#9aa0a6' : '#2f3a33'
          box(rx, 0.07, top + 1.0, 0.07, col)
          box(rx, 0.05, top + 0.5, 0.05, col)
          for (const lz of [-sl / 4, sl / 4]) box(rx, 0.08, top, 1.05, col, 0.08, lz)
        }
      }
      // Faroles del lado de tierra
      if (every(S.lamp)) costaLamp(L, T, -ws * (W / 2 - 1.2), top, v, ws)
      if (v === 'medieval' && every(S.lamp, 15)) costaLamp(L, T, rx, top, v, ws)
      // 2000 y 2026: balizas bajas de LED junto a la baranda
      if ((v === 'dosmil' || v === 'actual') && every(8, 4)) {
        const b = T.W(ws * (W / 2 - 0.9), 0)
        L.boxes.push({ ...T.box(ws * (W / 2 - 0.9), 0, 0.22, 0.22, top, 0.85, '#3d4246'), keep: true })
        L.lamps.push({ x: b.x, y: top + 0.8 - 5.85, z: b.z, bare: true })
      }
      // Árboles y bancos del lado de tierra (mirando al agua)
      if (S.trees && W >= 9 && every(14, 7)) L.trees.push({ ...T.W(-ws * (W / 2 - 2.6), 0), y: top, s: S.trees === 'palmera' ? 0.9 : 0.8, kind: S.trees })
      if (S.bench && every(22, 11)) {
        const bx = -ws * (W / 2 - (S.trees && W >= 9 ? 4.4 : 1.6))
        box(bx, 0.5, top + 0.4, 0.08, v === 'ochenta' ? '#8c8a85' : '#6d4c33', 1.8)
        box(bx - ws * 0.25, 0.08, top + 0.45, 0.45, v === 'ochenta' ? '#8c8a85' : '#6d4c33', 1.8)
        for (const lz of [-0.7, 0.7]) box(bx, 0.45, top, 0.4, '#3a3c3e', 0.1, lz)
      }
      // Canteros (2026)
      if (v === 'actual' && every(30, 4)) {
        box(-ws * (W / 2 - 2.2), 2.4, top, 0.5, '#bdb9ae', 5)
        box(-ws * (W / 2 - 2.2), 2.1, top + 0.5, 0.06, '#6f8f4a', 4.7)
      }
      // Gradas al agua (2026) y pontones flotantes para amarrar (2000 y 2026)
      if (S.steps && every(60, 30)) for (let s = 0; s < 3; s++) box(ws * (W / 2 + 0.8 + s * 0.9), 0.9, WATER_Y - 0.2, top - WATER_Y + 0.08 - (s + 1) * 0.42, S.top, 6)
      if (S.pontoon && every(70, 20)) {
        box(ws * (W / 2 + 4), 3, WATER_Y - 0.2, 0.55, '#8b6a48', 12)
        box(ws * (W / 2 + 1.2), 1.4, WATER_Y + 0.2, top - WATER_Y - 0.1, '#7a5c3e', 1.6)
        for (const lz of [-5, 0, 5]) L.cyls.push({ ...T.W(ws * (W / 2 + 5.4), lz), y: WATER_Y + 0.3, r: 0.16, h: 0.45, color: '#2e2f31' })
      }
    }
    run += len
  }
}

function footPath(p, L, id, terrain, joins) {
  // inside(x,z,soloAntes): el punto cae sobre el piso de otro sendero (franja) o de una calle → ahí se unen (sin cordones)
  const inside = (x, z, before) => {
    if (!joins) return false
    for (let j = 0; j < joins.all.length; j++) {
      const o = joins.all[j]
      if (j === joins.idx || (before && !o.road && j > joins.idx)) continue
      // Descarte rápido por recuadro (antes cada punto se medía contra todas las calles)
      if (!o.bb && o.pts?.length) {
        let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
        for (const q of o.pts) (x0 = Math.min(x0, q.x)), (x1 = Math.max(x1, q.x)), (z0 = Math.min(z0, q.z)), (z1 = Math.max(z1, q.z))
        const m = (o.hw || 3) + 2
        o.bb = [x0 - m, x1 + m, z0 - m, z1 + m]
      }
      if (o.bb && (x < o.bb[0] || x > o.bb[1] || z < o.bb[2] || z > o.bb[3])) continue
      if (o.plaza) {
        if (before) continue
        const dx = x - o.x
        const dz = z - o.z
        const c = Math.cos(o.ry)
        const sn = Math.sin(o.ry)
        if (Math.abs(dx * c - dz * sn) < o.w / 2 && Math.abs(dx * sn + dz * c) < o.d / 2) return true
        continue
      }
      if (o.road ? segDist(x, z, o.pts) < o.hw + (before ? -0.1 : 0.45) : inStrip(x, z, o, before ? -0.1 : -0.02)) return true
    }
    return false
  }
  const v = p.variant || 'austro'
  const W = PATH_W[v] || 3
  let pts = p.pts?.length > 1 ? p.pts : null
  if (!pts) {
    const T0 = placeFrame(p)
    pts = [T0.W(0, -(p.d || 2) / 2), T0.W(0, (p.d || 2) / 2)]
  }
  const rnd = mulberry32(p.seed || 1)
  const ground = (x, z) => Math.max(WATER_Y + 0.1, heightAt(terrain, x, z))
  // Puntas ya estiradas en joinsFor (extendPaths): se usa esa misma forma
  if (joins && joins.idx >= 0) pts = joins.all[joins.idx].pts
  let run = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const A = pts[i]
    const B = pts[i + 1]
    const len = Math.hypot(B.x - A.x, B.z - A.z)
    if (len < 0.05) continue
    const ry = Math.atan2(B.x - A.x, B.z - A.z)
    const n = Math.max(1, Math.ceil(len / 3))
    const sl = len / n
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n
      const cx = A.x + (B.x - A.x) * t
      const cz = A.z + (B.z - A.z) * t
      const T = placeFrame({ x: cx, z: cz, ry })
      // Tramo encimado sobre un sendero anterior o una calle: si está entero adentro no se dibuja; si asoma, va 3 cm más bajo (sin pelearse con el otro piso)
      const e0 = T.W(0, -sl / 2)
      const e1 = T.W(0, sl / 2)
      if (inside(e0.x, e0.z, true) && inside(e1.x, e1.z, true)) continue
      const g = ground(cx, cz) - (inside(cx, cz, true) ? 0.03 : 0)
      const box0 = (lx, w, y, h, color, d = sl + 0.06, lz = 0) => L.boxes.push({ ...T.box(lx, lz, w, d, y, h, color), keep: true })
      // Bordes y equipamiento a los costados: no dentro de otro sendero o calle
      const box = (lx, w, y, h, color, d, lz) => {
        if (Math.abs(lx) > 0.3 * W) {
          const q = T.W(lx, lz || 0)
          if (inside(q.x, q.z, false)) return
        }
        box0(lx, w, y, h, color, d, lz)
      }
      const at = run + sl * (k + 0.5)
      const every = (m) => Math.floor((at - sl / 2) / m) !== Math.floor((at + sl / 2) / m)
      if (v === 'medieval') {
        box(0, W, g - 0.6, 0.66, '#8a7a5e')
        for (let s = 0; s < 3; s++) box(range(rnd, -W * 0.3, W * 0.3), range(rnd, 0.6, 1.1), g + 0.05, 0.06, pick(rnd, ['#9a948a', '#8d877c', '#a39d90']), range(rnd, 0.6, 1.1), range(rnd, -sl / 3, sl / 3))
        for (const sd of [-1, 1]) if (rnd() < 0.7) box(sd * (W / 2 + 0.2), 0.45, g - 0.1, 0.35, '#7d776b', range(rnd, 0.4, 0.8), range(rnd, -sl / 3, sl / 3))
      } else if (v === 'austro') {
        L.paved.push({ ...T.box(0, 0, W, sl + 0.06, g - 0.6, 0.68), keep: true })
        for (const sd of [-1, 1]) box(sd * (W / 2 + 0.15), 0.3, g - 0.6, 0.78, '#7d7f80')
        if (every(14)) for (const sd of [-1, 1]) {
          const q = T.W(sd * (W / 2 + 0.6), 0)
          if (inside(q.x, q.z, false)) continue
          L.cyls.push({ x: q.x, z: q.z, y: g, r: 0.14, h: 0.9, color: '#2f3b33' })
          L.cyls.push({ x: q.x, z: q.z, y: g + 0.9, r: 0.18, h: 0.1, color: '#c9a33a' })
        }
      } else if (v === 'paris') {
        box(0, W, g - 0.6, 0.66, '#d8ccb0')
        for (const sd of [-1, 1]) box(sd * (W / 2 - 0.1), 0.06, g, 0.35, '#2b2f2c')
        if (every(9)) for (const sd of [-1, 1]) {
          const q = T.W(sd * (W / 2 + 1.4), 0)
          L.trees.push({ x: q.x, z: q.z, y: g, s: 1.05, kind: 'redondo', color: '#4f7f38' })
        }
        if (every(22)) for (const sd of [-1, 1]) {
          box(sd * (W / 2 - 0.6), 0.5, g + 0.42, 0.08, '#2f5a2e', 1.8)
          box(sd * (W / 2 - 0.4), 0.08, g + 0.42, 0.5, '#2f5a2e', 1.8)
          for (const e of [-0.8, 0.8]) box(sd * (W / 2 - 0.6), 0.5, g, 0.42, '#22262a', 0.08, e)
        }
      } else if (v === 'ochenta') {
        box(0, W, g - 0.6, 0.67, '#b7b2a8')
        const m = Math.max(1, Math.round(sl / 1.5))
        for (let j = 0; j < m; j++) box(0, W + 0.02, g + 0.07, 0.01, '#8f8a80', 0.06, -sl / 2 + (j * sl) / m)
        box(0, 0.05, g + 0.07, 0.01, '#8f8a80')
      } else if (v === 'noventa') {
        box(0, W, g - 0.6, 0.67, '#a4553f')
        for (const sd of [-1, 1]) box(sd * (W / 2 - 0.25), 0.5, g + 0.07, 0.01, '#8d8a85')
        if (every(6)) box(0, W - 1, g + 0.07, 0.01, '#8d8a85', 0.4)
      } else if (v === 'dosmil') {
        // Pasarela de madera sobre pilotes, con tablones y zócalo lateral
        const m = Math.max(2, Math.round(sl / 0.3))
        for (let j = 0; j < m; j++) box(0, W, g + 0.42, 0.08, j % 2 ? '#9a7350' : '#8e6948', sl / m - 0.03, -sl / 2 + ((j + 0.5) * sl) / m)
        for (const sd of [-1, 1]) {
          box(sd * (W / 2 - 0.1), 0.2, g - 0.6, 1.02, '#6e5338', 0.2)
          box(sd * (W / 2 + 0.05), 0.08, g + 0.5, 0.15, '#7a5a3a')
        }
      } else {
        // 2026: hormigón claro con franjas de pasto y balizas bajas
        box(0, W, g - 0.6, 0.67, '#d6d3cc')
        for (const sd of [-1, 1]) box(sd * (W / 2 + 0.5), 1, g - 0.6, 0.64, '#6e9a3e')
        if (every(8)) for (const sd of [-1, 1]) box(sd * (W / 2 + 0.5), 0.18, g, 0.8, '#3a3f44', 0.18)
        if (every(8)) for (const sd of [-1, 1]) box(sd * (W / 2 + 0.5), 0.2, g + 0.8, 0.06, '#fff4d6', 0.2)
      }
      L.hits.push({ id, ...T.W(0, 0), y: g, w: W + 1, d: sl, h: 1, ry })
    }
    run += len
  }
}

// Sendero bajo nivel (30/12, p.lv < 0): baja con escaleras en las dos puntas hasta 4,2 m bajo el suelo; trinchera
// abierta con muros, baranda arriba y el terreno recortado (L.cuts); donde pasa por debajo de una calle o vía (L.roads
// a la altura del suelo) es túnel: muros, techo, luces y el terreno queda (la calle sigue arriba). L.lowPaths[id] =
// recorrido con alturas (People camina por ahí y lo toma como piso de trinchera)
const LOW_PATH_D = 4.2
function lowPath(p, L, id, terrain, joins) {
  const v = p.variant || 'austro'
  const W = PATH_W[v] || 3
  let pts = p.pts?.length > 1 ? p.pts : null
  if (joins && joins.idx >= 0) pts = joins.all[joins.idx].pts
  if (!pts) return
  const ground = (x, z) => Math.max(WATER_Y + 0.1, heightAt(terrain, x, z))
  // Por el agua no se puede cavar: queda a nivel
  for (let i = 0; i < pts.length - 1; i++)
    for (let t = 0; t <= 1; t += 0.1) {
      const x = pts[i].x + (pts[i + 1].x - pts[i].x) * t, z = pts[i].z + (pts[i + 1].z - pts[i].z) * t
      if (heightAt(terrain, x, z) < WATER_Y + 0.3) return footPath(p, L, id, terrain, joins)
    }
  const FLOOR = { medieval: '#8a7a5e', austro: '#8d8f91', paris: '#d8ccb0', ochenta: '#b7b2a8', noventa: '#a4553f', dosmil: '#9a7350', actual: '#d6d3cc' }[v] || '#b7b2a8'
  // Calles y vías a la altura del suelo (grilla de 32 m): debajo de ellas va túnel
  if (!L.__overG) {
    const G = new Map()
    L.roads.forEach((r) => {
      if (!r.pts || r.kind === 'peatonal') return
      for (let i = 0; i < r.pts.length - 1; i++) {
        const a = r.pts[i], b = r.pts[i + 1]
        const h = (r.half || 4) + 2
        for (let gx = Math.floor((Math.min(a.x, b.x) - h) / 32); gx <= Math.floor((Math.max(a.x, b.x) + h) / 32); gx++)
          for (let gz = Math.floor((Math.min(a.z, b.z) - h) / 32); gz <= Math.floor((Math.max(a.z, b.z) + h) / 32); gz++) {
            const k = gx * 100003 + gz
            if (!G.has(k)) G.set(k, [])
            G.get(k).push([r, a, b])
          }
      }
    })
    L.__overG = G
  }
  const under = (x, z, g) => {
    for (const [r, a, b] of L.__overG.get(Math.floor(x / 32) * 100003 + Math.floor(z / 32)) || []) {
      const dx = b.x - a.x, dz = b.z - a.z
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)))
      const ry = (a.y ?? g) + ((b.y ?? g) - (a.y ?? g)) * t
      if (Math.abs(ry - g) > 2.5) continue
      if (Math.hypot(a.x + dx * t - x, a.z + dz * t - z) < (r.half || 4) + (r.rail && !r.lane ? 3.2 : 1.2)) return true
    }
    return false
  }
  // Largo total y profundidad: rampa de escaleras (huella 0,32 / contrahuella 0,17 ≈ 0,53) en cada punta
  let total = 0
  for (let i = 0; i < pts.length - 1; i++) total += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z)
  const D = Math.min(LOW_PATH_D, total * 0.25 * 0.53)
  const RAMP = D / 0.53
  const depth = (s) => D * Math.min(1, Math.min(s, total - s) / RAMP)
  const prof = []
  let run = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const A = pts[i], B = pts[i + 1]
    const len = Math.hypot(B.x - A.x, B.z - A.z)
    if (len < 0.05) continue
    const ry = Math.atan2(B.x - A.x, B.z - A.z)
    const n = Math.max(1, Math.ceil(len / 0.5))
    const sl = len / n
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n
      const cx = A.x + (B.x - A.x) * t
      const cz = A.z + (B.z - A.z) * t
      const s0 = run + sl * (k + 0.5)
      const g = ground(cx, cz)
      // Escalones: la altura va de a 0,17 m en las rampas
      const dd = depth(s0)
      const dq = dd < D - 0.01 ? Math.round(dd / 0.17) * 0.17 : D
      const fy = g - dq
      const T = placeFrame({ x: cx, z: cz, ry })
      const B0 = (lx, w, y, h, color, d = sl + 0.04) => L.boxes.push({ ...T.box(lx, 0, w, d, y, h, color), keep: true })
      const tun = dq > 3.4 && under(cx, cz, g)
      B0(0, W, fy - 0.35, 0.35, FLOOR)
      if (dq > 0.05) {
        for (const sd of [-1, 1]) {
          // Muro de contención (hasta el suelo; en la trinchera abierta, con baranda arriba)
          B0(sd * (W / 2 + 0.14), 0.28, fy - 0.35, g - fy + 0.35 + (tun ? 0 : 0.05), '#9a958c')
          if (!tun) {
            B0(sd * (W / 2 + 0.14), 0.36, g + 0.05, 0.08, '#7d7f80')
            if (k % 4 === 0) B0(sd * (W / 2 + 0.14), 0.06, g + 0.13, 0.95, '#3a3f44', 0.06)
            B0(sd * (W / 2 + 0.14), 0.06, g + 1.05, 0.06, '#3a3f44')
          }
        }
        if (tun) {
          B0(0, W + 0.56, g - 0.5, 0.5, '#8a8781')
          if (Math.floor(s0 / 6) !== Math.floor((s0 - sl) / 6)) L.lamps.push({ ...T.W(0, 0), y: g - 0.65 - 5.85, bare: true })
        } else {
          L.cuts.push({ ...T.W(0, 0), w: W + 0.9, d: sl + 0.08, ry })
          if (dq > 2 && Math.floor(s0 / 9) !== Math.floor((s0 - sl) / 9)) L.lamps.push({ ...T.W(W / 2 - 0.1, 0), y: fy + 2.6 - 5.85, bare: true })
        }
      }
      if (k % 3 === 0 || k === n - 1) prof.push({ x: cx, z: cz, y: fy + 0.02 })
      if (k % 6 === 0) L.hits.push({ id, ...T.W(0, 0), y: fy, w: W + 1, d: sl * 6, h: 1, ry })
    }
    run += len
  }
  if (prof.length > 1) {
    prof.unshift({ x: pts[0].x, z: pts[0].z, y: ground(pts[0].x, pts[0].z) + 0.02 })
    const E = pts[pts.length - 1]
    prof.push({ x: E.x, z: E.z, y: ground(E.x, E.z) + 0.02 })
    ;(L.lowPaths ||= {})[id] = { pts: prof, half: W / 2 }
  }
}

// ---------- Murallas (una por época) ----------
// Cono redondo con cilindros que se afinan
function cylCone(L, x, z, y, r, h, color, n = 8) {
  for (let k = 0; k < n; k++) L.cyls.push({ x, z, y: y + (k * h) / n, r: r * (1 - k / n) + 0.05, h: h / n + 0.02, color })
}

// Línea de 2 puntos (o la curva de la calle en p.pts), cortada en tramos de ≤6 m que apoyan en el terreno
let GATE_RECTS = []
function gateRects(places) {
  return places.filter(([, q]) => q.type === 'puerta').map(([, q]) => ({ x: q.x, z: q.z, ry: q.ry, ...sizeOf(q) }))
}

function cityWall(p, L, id, terrain, gates = []) {
  const v = p.variant || 'medieval'
  let pts = p.pts?.length > 1 ? p.pts : null
  if (!pts) {
    const T = placeFrame(p)
    pts = [T.W(0, -(p.d || 2) / 2), T.W(0, (p.d || 2) / 2)]
  }
  const ground = (x, z) => Math.max(WATER_Y + 0.2, heightAt(terrain, x, z))
  const TOWER = WALL_TOWER[v] || 0
  let run = 0
  // Torre en la punta y después cada TOWER m contados desde la muralla original (s0: si es un tramo cortado, las torres no se corren)
  const off = p.s0 || 0
  const firstAfter = TOWER ? Math.ceil((off + TOWER * 0.35) / TOWER) * TOWER - off : 0
  let nextPost = 0
  let postN = 0
  const posts = []
  for (let i = 0; i < pts.length - 1; i++) {
    const A = pts[i]
    const B = pts[i + 1]
    const len = Math.hypot(B.x - A.x, B.z - A.z)
    if (len < 0.05) continue
    const ry = Math.atan2(B.x - A.x, B.z - A.z)
    const n = Math.max(1, Math.ceil(len / 6))
    const sl = len / n
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n
      const cx = A.x + (B.x - A.x) * t
      const cz = A.z + (B.z - A.z) * t
      const T = placeFrame({ x: cx, z: cz, ry })
      // Donde hay una puerta, la muralla se abre (la puerta hace de portal)
      if (gates.some((G) => inRect({ ...G, w: G.w + 2, d: G.d - 2 }, cx, cz))) continue
      // Apoya en el punto más bajo del tramo y se entierra un poco (en pendiente no queda colgando)
      const g = Math.min(ground(cx, cz), ground(A.x + (B.x - A.x) * (k / n), A.z + (B.z - A.z) * (k / n)), ground(A.x + (B.x - A.x) * ((k + 1) / n), A.z + (B.z - A.z) * ((k + 1) / n)))
      const top = Math.max(ground(cx, cz), g)
      wallPiece(L, T, v, g - 1.2, top, sl)
      // Iluminación de monumento (de noche): reflectores al pie bañando las dos caras, uno cada ~12 m alternando lado
      if (v === 'medieval' && (postN + k) % 2 === 0) {
        const sd = k % 4 < 2 ? 1 : -1
        const f = T.W(sd * 1.48, 0)
        L.uplights.push({ ...f, y: top, ry: ry + (sd > 0 ? Math.PI / 2 : -Math.PI / 2), w: sl * 2.2, h: 8.6, fx: T.W(sd * 2.4, 0) })
      }
      L.hits.push({ id, ...T.W(0, 0), y: g, w: Math.max(1, (WALL_W[v] || 1) + 0.4), d: sl, h: 6, ry })
      // Torres / pilares cada tanto a lo largo de toda la muralla
      while (TOWER && nextPost <= run + sl * (k + 1)) {
        const u = (nextPost - run) / len
        if (!(postN === 0 && p.ja)) posts.push({ x: A.x + (B.x - A.x) * u, z: A.z + (B.z - A.z) * u, ry })
        nextPost = postN++ === 0 && off ? firstAfter : nextPost + TOWER
      }
    }
    run += len
  }
  if (TOWER && !p.jb) {
    const last = pts[pts.length - 1]
    const prev = pts[pts.length - 2]
    const end = { x: last.x, z: last.z, ry: Math.atan2(last.x - prev.x, last.z - prev.z) }
    if (!posts.length || Math.hypot(posts[posts.length - 1].x - end.x, posts[posts.length - 1].z - end.z) > TOWER * 0.35) posts.push(end)
    else posts[posts.length - 1] = end
  }
  // Las torres/pilares que caen en un portón los reemplaza el portón (que trae los suyos)
  for (const q of posts) if (!gates.some((G) => inRect({ ...G, w: G.w + 8, d: G.d + 3 }, q.x, q.z))) wallPost(L, v, q, ground(q.x, q.z))
}

// Muralla medieval vieja: piedra de tonos distintos (remiendos), cima gastada y a veces derrumbada,
// almenas rotas o caídas, grietas escalonadas, huecos de piedras que faltan, manchas de humedad,
// musgo y hiedra, y piedras caídas al pie. Todo con azar fijo por lugar (no cambia al redibujar).
const OLD_STONE = ['#8f8a7f', '#857f73', '#99927f', '#7f7a70', '#948b78', '#8a8274']
function medievalWallPiece(L, T, y0, top, len) {
  const c = T.W(0, 0)
  const rnd = mulberry32((Math.floor(c.x * 7.13) * 73856093) ^ (Math.floor(c.z * 5.71) * 19349663))
  const box = (lx, lz, w, d, y, h, color) => L.boxes.push({ ...T.box(lx, lz, w, d, y, h, color), keep: true })
  const H = 8
  // Tramo derrumbado de vez en cuando: la cima baja 1,5–3,5 m en el medio
  const breach = rnd() < 0.08 ? range(rnd, 1.5, 3.5) : 0
  // Cuerpo en 3 bloques a lo largo (remiendos de otra piedra, cima despareja)
  const parts = 3
  const pl = len / parts
  const crest = []
  for (let k = 0; k < parts; k++) {
    const z = -len / 2 + (k + 0.5) * pl
    const drop = (breach && k === 1 ? breach : 0) + rnd() * 0.45
    crest.push(drop)
    box(0, z, 2.8, pl + 0.04, y0, top - y0 + H - drop, pick(rnd, OLD_STONE))
    // Cornisa gastada: falta en algunos bloques
    if (rnd() < 0.75 && !(breach && k === 1)) box(rnd() * 0.15, z, 3.1 + rnd() * 0.25, pl * range(rnd, 0.6, 1.02), top + H - drop, 0.3, '#77726a')
  }
  // Almenas: algunas caídas, otras rotas más bajas; de tono distinto
  const n = Math.max(1, Math.round(len / 2.2))
  for (let k = 0; k < n; k++) {
    const z = -len / 2 + ((k + 0.5) * len) / n
    const part = Math.min(parts - 1, Math.floor(((z + len / 2) / len) * parts))
    if (breach && part === 1) continue
    const r = rnd()
    if (r < 0.18) continue
    const h = r < 0.38 ? range(rnd, 0.4, 0.9) : 1.3
    box(1.35, z, 0.6, range(rnd, 0.9, 1.15), top + H + 0.3 - crest[part], h, pick(rnd, OLD_STONE))
  }
  if (!breach) box(-1.35, 0, 0.5, len * range(rnd, 0.7, 1), top + H + 0.3 - Math.max(...crest), range(rnd, 0.5, 0.8), pick(rnd, OLD_STONE))
  // Grietas escalonadas (siguen las juntas de las piedras) en las dos caras
  for (const sd of [-1, 1]) {
    const fx = sd * 1.42
    const cracks = Math.floor(rnd() * 3)
    for (let q = 0; q < cracks; q++) {
      let z = range(rnd, -len / 2 + 0.6, len / 2 - 0.6)
      let y = top + H - range(rnd, 0.4, 2)
      const steps = 3 + Math.floor(rnd() * 5)
      for (let st = 0; st < steps; st++) {
        const hy = range(rnd, 0.35, 0.8)
        box(fx, z, 0.05, 0.06, y - hy, hy, '#3b3731')
        const dz = range(rnd, -0.45, 0.45)
        box(fx, z + dz / 2, 0.05, Math.abs(dz) + 0.06, y - hy - 0.04, 0.05, '#3b3731')
        z = Math.max(-len / 2 + 0.2, Math.min(len / 2 - 0.2, z + dz))
        y -= hy
        if (y < top + 0.5) break
      }
    }
    // Huecos de piedras que faltan (más oscuros y apenas hundidos)
    const holes = Math.floor(rnd() * 3)
    for (let q = 0; q < holes; q++) box(sd * 1.38, range(rnd, -len / 2 + 0.5, len / 2 - 0.5), 0.08, range(rnd, 0.4, 0.9), top + range(rnd, 0.8, H - 1.5), range(rnd, 0.25, 0.45), '#4d483f')
    // Manchas de humedad que chorrean desde la cima
    // (angostas y que se van afinando hacia abajo, del color de la piedra apenas más oscuro)
    const streaks = Math.floor(rnd() * 3)
    for (let q = 0; q < streaks; q++) {
      const sz = range(rnd, -len / 2 + 0.4, len / 2 - 0.4)
      let w = range(rnd, 0.18, 0.4)
      let y = top + H - 0.4
      const col = rnd() < 0.5 ? '#7a7468' : '#737267'
      for (let st = 0; st < 3; st++) {
        const hh = range(rnd, 0.7, 1.6)
        box(sd * 1.412, sz + range(rnd, -0.05, 0.05), 0.02, w, y - hh, hh, col)
        y -= hh
        w *= 0.6
      }
    }
    // Musgo al pie y hiedra que trepa
    if (rnd() < 0.7) box(sd * 1.44, range(rnd, -len / 4, len / 4), 0.1, range(rnd, 1.5, len * 0.6), top - 0.2, range(rnd, 0.4, 1.2), pick(rnd, ['#55663f', '#4c5e3a', '#62704a']))
    if (rnd() < 0.22) {
      // Hiedra: muchas hojitas chicas que suben en zigzag y se abren arriba
      let iz = range(rnd, -len / 2 + 1, len / 2 - 1)
      const ih = range(rnd, 3, H - 0.5)
      for (let q = 0; q < 14; q++) {
        const f = q / 14
        iz = Math.max(-len / 2 + 0.3, Math.min(len / 2 - 0.3, iz + range(rnd, -0.35, 0.35)))
        const sp = 0.3 + f * 1.1
        const leaf = range(rnd, 0.25, 0.5)
        box(sd * (1.44 + rnd() * 0.06), iz + range(rnd, -sp, sp), 0.1, leaf, top + ih * f + range(rnd, -0.2, 0.2), leaf * 0.9, pick(rnd, ['#2f4524', '#3a5229', '#2a3d20', '#44592f']))
      }
    }
  }
  // Piedras caídas al pie (más si la cima está derrumbada)
  const rubble = (breach ? 6 : 0) + Math.floor(rnd() * 3)
  for (let q = 0; q < rubble; q++) {
    const sd = rnd() < 0.6 ? 1 : -1
    const sz = range(rnd, 0.3, 0.75)
    L.boxes.push({ ...T.box(sd * range(rnd, 1.8, 3.6), range(rnd, -len / 2, len / 2), sz, sz * range(rnd, 0.8, 1.5), top - 0.15, sz * 0.7, pick(rnd, OLD_STONE)), ry: rnd() * 3, keep: true })
  }
}

function wallPiece(L, T, v, y0, top, len) {
  const B = (lx, w, y, h, color, d = len + 0.04) => L.boxes.push({ ...T.box(lx, 0, w, d, y, h, color), keep: true })
  const H = top - y0
  if (v === 'medieval') {
    medievalWallPiece(L, T, y0, top, len)
  } else if (v === 'austro') {
    // Muralla de fortaleza: ladrillo en talud, cordón de piedra y parapeto de pasto
    B(0, 6, y0, H + 2.6, '#9c513b')
    B(0.3, 5.2, top + 2.6, 2.5, '#a3573f')
    B(0.6, 4.4, top + 5.1, 2.4, '#a85c43')
    B(0.6, 4.8, top + 7.5, 0.4, '#d8cdb4')
    B(0.2, 3.8, top + 7.9, 1.1, '#5f8f43')
  } else if (v === 'paris') {
    // Reja monumental de palacio: zócalo de piedra almohadillado, barrotes de 4,5 m con lanzas doradas,
    // friso dorado con rosetas, barrotes cortos intermedios y travesaños dobles
    const IRON = '#1d2125'
    const GOLD = '#d1a83a'
    B(0, 1.5, y0, H + 0.35, '#c8bea8')
    B(0, 1.2, top + 0.35, 1.0, '#ddd4bf')
    for (let k = 0; k < Math.max(1, Math.round(len / 1.5)); k++) L.boxes.push({ ...T.box(0, -len / 2 + ((k + 0.5) * len) / Math.max(1, Math.round(len / 1.5)), 1.24, 1.3, top + 0.45, 0.8, '#e6ddc9'), keep: true })
    B(0, 1.35, top + 1.35, 0.18, '#cfc5ae')
    const b0 = top + 1.53
    const n = Math.max(1, Math.round(len / 0.32))
    for (let k = 0; k < n; k++) {
      const z = -len / 2 + ((k + 0.5) * len) / n
      const tall = k % 2 === 0
      L.boxes.push({ ...T.box(0, z, 0.07, 0.07, b0, tall ? 4.5 : 0.9, IRON), keep: true })
      if (tall) {
        L.boxes.push({ ...T.box(0, z, 0.12, 0.12, b0 + 4.5, 0.1, GOLD), keep: true })
        L.boxes.push({ ...T.box(0, z, 0.07, 0.07, b0 + 4.6, 0.28, GOLD), keep: true })
      } else L.boxes.push({ ...T.box(0, z, 0.1, 0.1, b0 + 0.9, 0.16, GOLD), keep: true })
    }
    // Travesaños y friso con rosetas doradas
    B(0, 0.1, b0 + 0.08, 0.09, IRON)
    B(0, 0.1, b0 + 1.1, 0.09, IRON)
    B(0, 0.1, b0 + 3.2, 0.09, IRON)
    B(0, 0.1, b0 + 3.9, 0.09, IRON)
    B(0, 0.04, b0 + 3.29, 0.61, '#2a2f34')
    const m = Math.max(1, Math.round(len / 0.9))
    for (let k = 0; k < m; k++) L.boxes.push({ ...T.box(0, -len / 2 + ((k + 0.5) * len) / m, 0.12, 0.34, b0 + 3.43, 0.34, GOLD), keep: true })
  } else if (v === 'ochenta') {
    // Paneles de hormigón con caño redondo arriba
    B(0, 0.35, y0, H + 3.4, '#bdb8ad')
    const n = Math.max(1, Math.round(len / 1.2))
    for (let k = 1; k < n; k++) L.boxes.push({ ...T.box(0, -len / 2 + (k * len) / n, 0.38, 0.05, top, 3.4, '#a19c91'), keep: true })
    B(0, 0.6, top + 3.4, 0.6, '#cbc6bb')
    B(0.9, 1.6, y0, H + 0.12, '#b4ab92')
  } else if (v === 'noventa') {
    B(0, 0.3, y0, H + 2.2, '#9c4f3a')
    B(0, 0.42, top + 2.2, 0.1, '#c9b9a0')
  } else if (v === 'dosmil') {
    // Barrera acústica: zócalo de hormigón y paneles vidriados
    B(0, 0.4, y0, H + 1, '#a9a59b')
    B(0, 0.08, top + 1, 3, '#7fa3a8')
    B(0, 0.14, top + 4, 0.12, '#5c6670')
  } else {
    // 2026: zócalo de hormigón y listones de madera horizontales
    B(0, 0.5, y0, H + 0.5, '#cfcac0')
    for (let k = 0; k < 9; k++) B(0, 0.08, top + 0.62 + k * 0.24, 0.16, k % 2 ? '#8a5a3c' : '#94643f')
  }
}

function wallPost(L, v, q, g) {
  const T = placeFrame(q)
  const B = (w, d, y, h, color) => L.boxes.push({ ...T.box(0, 0, w, d, y, h, color), keep: true })
  if (v === 'medieval') {
    const rnd = mulberry32((Math.floor(q.x * 3.7) * 73856093) ^ (Math.floor(q.z * 2.9) * 19349663))
    // Torre vieja: anillos de piedra de tonos distintos, cornisa gastada, techo a veces caído (solo la cima rota)
    for (let k = 0; k < 3; k++) L.cyls.push({ x: q.x, z: q.z, y: g - 1.2 + k * 4.75, r: 3.6 - k * 0.04, h: 4.8, color: pick(rnd, OLD_STONE) })
    L.cyls.push({ x: q.x, z: q.z, y: g + 13, r: 4.1, h: 0.8, color: '#77726a' })
    if (rnd() < 0.15) {
      // Sin techo: almenas rotas alrededor
      for (let k = 0; k < 10; k++) {
        if (rnd() < 0.35) continue
        const a = (k / 10) * Math.PI * 2
        L.boxes.push({ x: q.x + Math.sin(a) * 3.7, y: g + 13.8, z: q.z + Math.cos(a) * 3.7, w: 1.1, d: 0.6, h: range(rnd, 0.4, 1.3), ry: a, color: pick(rnd, OLD_STONE), keep: true })
      }
    } else cylCone(L, q.x, q.z, g + 13.8, 4.3, 7, pick(rnd, ['#5b3a2e', '#4f3a30', '#5e4436']))
    // Grietas y musgo en la torre
    for (let k = 0; k < 3; k++) {
      const a = rnd() * Math.PI * 2
      const h = range(rnd, 2, 6)
      L.boxes.push({ x: q.x + Math.sin(a) * 3.62, y: g + range(rnd, 2, 12 - h), z: q.z + Math.cos(a) * 3.62, w: 0.06, d: 0.05, h, ry: a + Math.PI / 2, color: '#3b3731', keep: true })
    }
    if (rnd() < 0.6) L.cyls.push({ x: q.x, z: q.z, y: g, r: 3.64, h: range(rnd, 0.4, 0.9), color: pick(rnd, ['#66724a', '#5f6c46']) })
  } else if (v === 'austro') {
    // Garita barroca en la punta del baluarte
    const o = T.W(3, 0)
    L.cyls.push({ x: o.x, z: o.z, y: g + 7.9, r: 1.1, h: 2.6, color: '#e6dcc4' })
    cylCone(L, o.x, o.z, g + 10.5, 1.3, 1.6, '#4c5a50', 5)
  } else if (v === 'paris') {
    // Pilar de piedra con base, fuste almohadillado, cornisa, jarrón y remate dorado
    B(2.3, 2.3, g - 1, 2, '#c8bea8')
    B(1.9, 1.9, g + 1, 5.2, '#ddd4bf')
    for (let k = 0; k < 5; k++) B(2.0, 2.0, g + 1.4 + k * 1.0, 0.12, '#c9bfaa')
    B(2.4, 2.4, g + 6.2, 0.35, '#cfc5ae')
    B(2.1, 2.1, g + 6.55, 0.3, '#e2d9c5')
    L.cyls.push({ x: q.x, z: q.z, y: g + 6.85, r: 0.35, h: 0.35, color: '#e2d9c5' })
    L.cyls.push({ x: q.x, z: q.z, y: g + 7.2, r: 0.6, h: 0.55, color: '#e8e0cd' })
    L.cyls.push({ x: q.x, z: q.z, y: g + 7.75, r: 0.75, h: 0.18, color: '#e8e0cd' })
    cylCone(L, q.x, q.z, g + 7.93, 0.28, 1.1, '#d1a83a', 4)
  } else if (v === 'noventa') {
    B(0.5, 0.5, g - 1, 3.5, '#8a4332')
    B(0.62, 0.62, g + 2.5, 0.12, '#c9b9a0')
  } else if (v === 'dosmil') {
    B(0.22, 0.22, g - 1, 5.2, '#5c6670')
  } else if (v === 'actual') {
    B(0.12, 0.7, g - 1, 3.8, '#8b4a2b')
  }
}

// ---------- Castillos y palacios ----------
// Baño de luz de monumento (de noche): reflectores al pie de cada fachada exterior de las piezas grandes (≥ 6 m de alto
// y 4 m de ancho), planos aditivos cada ≤ 14 m. Las caras que quedan adentro de otra pieza no se ven.
// Puente iluminado como monumento: reflectores bañando los dos costados del tablero y lo de abajo (arcos, pilas) desde
// el agua hasta el tablero, cada ~16 m donde pasa sobre agua y queda ≥ 2 m arriba
function bridgeFlood(L, pts, off, terrain) {
  let acc = 8
  for (let i = 1; i < pts.length; i++) {
    const A = pts[i - 1]
    const B = pts[i]
    const l = Math.hypot(B.x - A.x, B.z - A.z)
    if (l < 0.01) continue
    const ux = (B.x - A.x) / l
    const uz = (B.z - A.z) / l
    let d = acc
    while (d < l) {
      const t = d / l
      const x = A.x + (B.x - A.x) * t
      const z = A.z + (B.z - A.z) * t
      const y = A.y + (B.y - A.y) * t
      if (y - WATER_Y > 2 && heightAt(terrain, x, z) < WATER_Y) {
        for (const sd of [-1, 1]) {
          const nx = uz * sd
          const nz = -ux * sd
          const px = x + nx * (off + 0.3)
          const pz = z + nz * (off + 0.3)
          L.uplights.push({ x: px, y: WATER_Y, z: pz, ry: Math.atan2(nx, nz), w: 15, h: y - WATER_Y + 0.4, fx: { x: px + nx * 1.5, z: pz + nz * 1.5 } })
        }
      }
      d += 16
    }
    acc = d - l
  }
}

function floodlight(L, boxes, max = 500) {
  let n = 0
  const big = boxes.filter((b) => b.h >= 6 && b.w >= 4 && b.d >= 4).sort((a, b) => b.w * b.d * b.h - a.w * a.d * a.h)
  for (const b of big) {
    const ry = b.ry || 0
    const c = Math.cos(ry)
    const sn = Math.sin(ry)
    // ejes locales: +x = (c, −sn), +z = (sn, c)
    for (const [ax, az, half, len, face] of [[1, 0, b.w / 2, b.d, Math.PI / 2], [-1, 0, b.w / 2, b.d, -Math.PI / 2], [0, 1, b.d / 2, b.w, 0], [0, -1, b.d / 2, b.w, Math.PI]]) {
      const nx = ax * c + az * sn
      const nz = -ax * sn + az * c
      // dirección a lo largo de la cara
      const segs = Math.max(1, Math.round(len / 14))
      const ux = ax ? sn : c
      const uz = ax ? c : -sn
      for (let k = 0; k < segs; k++) {
        if (n++ >= max) return
        const o = (k + 0.5) / segs - 0.5
        const x = b.x + nx * (half + 0.12) + ux * o * len
        const z = b.z + nz * (half + 0.12) + uz * o * len
        L.uplights.push({ x, y: b.y, z, ry: ry + face, w: (len / segs) * 0.98, h: Math.min(b.h, 32) * 0.95, fx: { x: x + nx * 1.2, z: z + nz * 1.2 } })
      }
    }
  }
}

function castle(rnd, p, L, id) {
  const T = placeFrame(p)
  const y0 = p.y
  const v = p.variant || 'praga'
  const cyl = (lx, lz, y, r, h, color) => L.cyls.push({ ...T.W(lx, lz), y, r, h, color })
  // Techo a dos aguas escalonado (las "roofs" son pirámides de punta única)
  const gable = (lx, lz, len, wid, y, h, color, steps = 6) => {
    for (let k = 0; k < steps; k++) L.boxes.push(T.box(lx, lz, len, wid * (1 - k / steps), y + (k * h) / steps, h / steps + 0.02, color))
  }
  const gableZ = (lx, lz, wid, len, y, h, color, steps = 6) => {
    for (let k = 0; k < steps; k++) L.boxes.push(T.box(lx, lz, wid * (1 - k / steps), len, y + (k * h) / steps, h / steps + 0.02, color))
  }
  // Cono / chapitel redondo con cilindros que se afinan
  const cone = (lx, lz, y, r, h, color, n = 9) => {
    for (let k = 0; k < n; k++) cyl(lx, lz, y + (k * h) / n, r * (1 - k / n) + 0.05, h / n + 0.02, color)
  }
  // Cúpula en bulbo / media naranja (perfil por cilindros)
  const dome = (lx, lz, y, r, h, color, onion = false) => {
    const n = 10
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n
      const rr = onion ? r * (Math.sin(Math.PI * Math.min(1, t * 1.25)) * 0.9 + 0.1) * (1 - t * 0.85) * 1.35 : r * Math.sqrt(Math.max(0, 1 - t * t))
      cyl(lx, lz, y + (k * h) / n, Math.max(0.15, rr), h / n + 0.02, color)
    }
  }
  // Almenas a lo largo de un muro (de a → b en el plano local)
  const merlons = (ax, az, bx, bz, y, color) => {
    const len = Math.hypot(bx - ax, bz - az)
    const n = Math.floor(len / 2.2)
    const along = Math.abs(bx - ax) > Math.abs(bz - az)
    for (let k = 0; k <= n; k++) {
      const t = n ? k / n : 0
      L.boxes.push(T.box(ax + (bx - ax) * t, az + (bz - az) * t, along ? 1.1 : 1.6, along ? 1.6 : 1.1, y, 1.4, color))
    }
  }
  // Ala de palacio: cuerpo con ventanas, cornisa y techo
  const wing = (lx, lz, w, d, h, wall, roof, roofH = 7) => {
    L.shops.push(T.box(lx, lz, w, d, y0, h, wall))
    L.boxes.push(T.box(lx, lz, w + 0.6, d + 0.6, y0 + h - 0.5, 0.6, shade(wall, 1.12)))
    L.boxes.push(T.box(lx, lz, w + 0.4, d + 0.4, y0, 1.2, shade(wall, 0.85)))
    if (w >= d) gable(lx, lz, w + 0.4, d + 0.8, y0 + h, roofH, roof)
    else gableZ(lx, lz, w + 0.8, d + 0.4, y0 + h, roofH, roof)
  }
  const tree = (lx, lz, s = 1, kind = 'redondo') => L.trees.push({ ...T.W(lx, lz), y: y0 + 0.3, s, kind, color: pick(rnd, ['#4f7f38', '#3f6f33', '#5a8a3e']) })

  if (v === 'praga') {
    const WALL = '#eee5cf'
    const COPPER = '#5f8f7e'
    const SLATE = '#3c4447'
    const GOTH = '#9b968b'
    // Terraza de piedra (baja hasta la ladera) y patios empedrados
    L.boxes.push(T.box(0, 0, 216, 104, y0 - 8, 8.1, '#b6ab93'))
    L.boxes.push(T.box(0, 0, 212, 100, y0, 0.15, '#d6cdb9'))
    // Alas del palacio alrededor de dos patios
    wing(-6, 43, 204, 14, 17, WALL, COPPER, 7)
    wing(-16, -43, 184, 14, 15, WALL, COPPER, 6)
    wing(-99, 0, 14, 72, 16, WALL, COPPER, 6)
    wing(-38, 0, 12, 72, 15, WALL, COPPER, 6)
    wing(99, -24, 14, 38, 15, WALL, COPPER, 6)
    wing(99, 27, 14, 18, 15, WALL, COPPER, 6)
    // Portón de entrada con columnas y escudo
    for (const sd of [-1, 1]) L.boxes.push(T.box(104, 9 + sd * 4.5, 2.2, 2.2, y0, 9, '#cfc4ad'))
    L.boxes.push(T.box(104, 9, 2.4, 11.4, y0 + 9, 2.2, '#cfc4ad'))
    L.boxes.push(T.box(104.6, 9, 0.3, 2.4, y0 + 9.2, 1.8, '#c9a33a'))
    // Catedral gótica en el patio grande: nave alta, techo empinado, contrafuertes, ábside y torres
    const cx = 30
    L.houses.push(T.box(cx, 0, 78, 18, y0, 30, GOTH))
    gable(cx, 0, 78, 19, y0 + 30, 15, SLATE, 8)
    for (let k = -4; k <= 4; k++) for (const sd of [-1, 1]) {
      L.boxes.push(T.box(cx + k * 8.5, sd * 10.5, 2, 3, y0, 20, GOTH))
      L.boxes.push(T.box(cx + k * 8.5, sd * 10.5, 1.2, 1.2, y0 + 20, 6, shade(GOTH, 0.92)))
      L.roofs.push(T.box(cx + k * 8.5, sd * 10.5, 1.4, 1.4, y0 + 26, 3, shade(GOTH, 0.85)))
    }
    cyl(cx + 40, 0, y0, 9, 27, GOTH)
    cone(cx + 40, 0, y0 + 27, 9.6, 10, SLATE)
    // Fachada oeste con dos torres agujas y rosetón
    for (const sd of [-1, 1]) {
      L.houses.push(T.box(cx - 41, sd * 6.5, 8, 8, y0, 58, GOTH))
      L.roofs.push(T.box(cx - 41, sd * 6.5, 8.6, 8.6, y0 + 58, 24, SLATE))
      for (const [ox, oz] of [[-3.8, -3.8], [3.8, -3.8], [-3.8, 3.8], [3.8, 3.8]]) L.roofs.push(T.box(cx - 41 + ox, sd * 6.5 + oz, 1, 1, y0 + 56, 5, GOTH))
    }
    cyl(cx - 45.2, 0, y0 + 22, 3.4, 0.4, '#3b4a6b')
    L.boxes.push(T.box(cx - 45.1, 0, 0.3, 4, y0, 8, '#3a2f28'))
    // Gran torre sur con chapitel de bulbos verdes y reloj dorado
    L.houses.push(T.box(cx + 8, 12, 13, 13, y0, 62, GOTH))
    L.boxes.push(T.box(cx + 8, 18.6, 3.4, 0.3, y0 + 46, 3.4, '#c9a33a'))
    cyl(cx + 8, 12, y0 + 62, 6, 3, COPPER)
    dome(cx + 8, 12, y0 + 65, 6.2, 8, COPPER, true)
    cyl(cx + 8, 12, y0 + 73, 2.2, 4, COPPER)
    dome(cx + 8, 12, y0 + 77, 2.8, 5, COPPER, true)
    cone(cx + 8, 12, y0 + 82, 0.9, 6, '#d4af37', 4)
    // Torre redonda de la muralla (blanca con techo cónico) y torre del palacio con bulbo
    cyl(-104, -50, y0 - 8, 7, 34, '#e9e2d3')
    cone(-104, -50, y0 + 26, 7.6, 12, '#7a4234')
    L.shops.push(T.box(-99, 0, 10, 10, y0 + 16, 10, WALL))
    dome(-99, 0, y0 + 26, 4.5, 7, COPPER, true)
    cone(-99, 0, y0 + 33, 0.5, 4, '#d4af37', 3)
    // Obeliscos / estatua y faroles en los patios; jardines en la ladera sur
    L.boxes.push(T.box(0, 18, 2, 2, y0 + 0.15, 1.2, '#cbbd9e'))
    L.roofs.push(T.box(0, 18, 1.4, 1.4, y0 + 1.35, 14, '#6b6255'))
    for (const [lx, lz] of [[-70, 25], [-70, -25], [-8, 25], [-8, -25], [70, 25], [70, -25], [90, 0]]) L.lamps.push({ ...T.W(lx, lz), y: y0 + 0.15 })
    for (let k = 0; k < 22; k++) tree(-100 + k * 9.5, 57 + (k % 2) * 3, 1.1, k % 3 ? 'redondo' : 'conifera')
    addPlaceMeta(L, id, p, T, 212, 100, 92)
    return
  }

  if (v === 'medieval') {
    const ST = '#8f8a7f'
    const ROOF = '#5b3a2e'
    // Loma y patio de armas
    L.boxes.push(T.box(0, 0, 84, 84, y0 - 4, 4.15, '#7f7a62'))
    L.boxes.push(T.box(0, 0, 70, 70, y0, 0.15, '#a69b84'))
    // Muralla con camino de ronda y almenas
    for (const [lx, lz, w, d] of [[0, -35, 70, 3], [0, 35, 70, 3], [-35, 0, 3, 70], [35, 0, 3, 70]]) {
      L.boxes.push(T.box(lx, lz, w, d, y0, 11, ST))
      L.boxes.push(T.box(lx, lz, w + 0.6, d + 0.6, y0 + 10.6, 0.5, shade(ST, 0.9)))
    }
    merlons(-33, -36.6, 33, -36.6, y0 + 11.1, ST)
    merlons(-33, 36.6, -9, 36.6, y0 + 11.1, ST)
    merlons(9, 36.6, 33, 36.6, y0 + 11.1, ST)
    merlons(-36.6, -33, -36.6, 33, y0 + 11.1, ST)
    merlons(36.6, -33, 36.6, 33, y0 + 11.1, ST)
    // Torres redondas en las esquinas con techo cónico
    for (const [lx, lz] of [[-35, -35], [35, -35], [-35, 35], [35, 35]]) {
      cyl(lx, lz, y0 - 4, 5.6, 22, shade(ST, 1.04))
      cyl(lx, lz, y0 + 18, 6.2, 1, shade(ST, 0.9))
      cone(lx, lz, y0 + 19, 6.4, 10, ROOF)
    }
    // Puerta fortificada con dos torres, rastrillo y puente levadizo
    for (const sd of [-1, 1]) {
      L.houses.push(T.box(sd * 6.5, 36, 7, 8, y0, 17, shade(ST, 1.06)))
      merlons(sd * 6.5 - 3, 40.6, sd * 6.5 + 3, 40.6, y0 + 17, ST)
    }
    L.boxes.push(T.box(0, 36, 6, 8, y0 + 7, 10, shade(ST, 1.06)))
    L.boxes.push(T.box(0, 40.1, 4.4, 0.3, y0, 6.5, '#2b2520'))
    L.boxes.push(T.box(0, 45, 4.6, 9, y0 - 0.2, 0.4, '#6e5338'))
    // Torre del homenaje con torrecilla
    L.houses.push(T.box(-6, -14, 18, 18, y0, 31, shade(ST, 1.02)))
    merlons(-14.5, -23.6, 2.5, -23.6, y0 + 31, ST)
    merlons(-14.5, -4.4, 2.5, -4.4, y0 + 31, ST)
    merlons(-15.6, -22.5, -15.6, -5.5, y0 + 31, ST)
    merlons(3.6, -22.5, 3.6, -5.5, y0 + 31, ST)
    cyl(2, -22, y0 + 31, 2.4, 7, shade(ST, 1.04))
    cone(2, -22, y0 + 38, 2.8, 5, ROOF)
    // Bandera
    cyl(-6, -14, y0 + 31, 0.12, 9, '#3a3a3a')
    L.boxes.push(T.box(-4.4, -14, 3, 0.08, y0 + 38, 1.8, '#b3261e'))
    // Gran salón y capilla en el patio
    L.houses.push(T.box(17, -15, 26, 10, y0, 9, '#a59d8c'))
    gable(17, -15, 26, 10.6, y0 + 9, 5, ROOF)
    L.houses.push(T.box(18, 14, 9, 16, y0, 10, '#b0a896'))
    gableZ(18, 14, 9.6, 16, y0 + 10, 5, ROOF)
    L.roofs.push(T.box(18, 5, 3, 3, y0 + 13, 8, ROOF))
    // Pozo, carros y antorchas
    cyl(-14, 14, y0 + 0.15, 1.6, 1, '#7d776b')
    for (const [lx, lz] of [[-25, 25], [25, 25], [-25, -28], [25, -2]]) L.lamps.push({ ...T.W(lx, lz), y: y0 + 0.15 })
    for (let k = 0; k < 10; k++) tree(-38 + k * 8.5, 46 + (k % 2) * 2.5, 1, 'conifera')
    addPlaceMeta(L, id, p, T, 84, 84, 40)
    return
  }

  // Palacio barroco: cuerpo central con cúpula, alas en U, patio de honor y jardín a la francesa
  const WALL = '#f2e3b8'
  const ROOF = '#55606a'
  const COPPER = '#6aa08c'
  L.boxes.push(T.box(0, 0, 150, 124, y0, 0.12, '#d9d0bc'))
  wing(0, -44, 66, 20, 21, WALL, ROOF, 7)
  L.shops.push(T.box(0, -36, 22, 10, y0, 24, shade(WALL, 1.04)))
  for (let k = -2; k <= 2; k++) L.boxes.push(T.box(k * 4, -30.8, 1.2, 1.2, y0 + 1.2, 18, '#fbf6ea'))
  L.boxes.push(T.box(0, -30.6, 22.6, 1.6, y0 + 19.2, 2, '#fbf6ea'))
  L.roofs.push(T.box(0, -31, 22, 3, y0 + 21.2, 4, '#fbf6ea'))
  cyl(0, -44, y0 + 28, 7.5, 5, '#f7ecd0')
  dome(0, -44, y0 + 33, 8, 10, COPPER)
  cyl(0, -44, y0 + 43, 1.6, 3, '#f7ecd0')
  cone(0, -44, y0 + 46, 1.2, 4, '#d4af37', 4)
  for (const sd of [-1, 1]) {
    wing(sd * 41, -6, 16, 56, 17, WALL, ROOF, 6)
    L.shops.push(T.box(sd * 41, 26, 20, 16, y0, 19, shade(WALL, 1.03)))
    L.roofs.push(T.box(sd * 41, 26, 21, 17, y0 + 19, 7, ROOF))
    for (let k = -3; k <= 3; k++) L.boxes.push(T.box(sd * 41 + k * 2.6, 34.3, 0.8, 0.5, y0 + 1, 16, '#fbf6ea'))
    // Estatuas sobre la balaustrada
    for (let k = 0; k < 5; k++) L.boxes.push(T.box(sd * (12 + k * 6), -33.6, 0.7, 0.7, y0 + 21, 1.8, '#e9e4d6'))
  }
  // Patio de honor con fuente
  cyl(0, -5, y0 + 0.12, 7, 0.8, '#d8d2c4')
  cyl(0, -5, y0 + 0.5, 6.2, 0.45, '#4f8fa0')
  cyl(0, -5, y0 + 0.9, 0.8, 3.5, '#e2dccd')
  // Reja de entrada con portón
  for (let lx = -32; lx <= 32; lx += 4) if (Math.abs(lx) > 4) L.boxes.push(T.box(lx, 36, 0.25, 0.25, y0, 2.6, '#22262a'))
  L.boxes.push(T.box(0, 36, 66, 0.15, y0 + 2.2, 0.15, '#22262a'))
  for (const sd of [-1, 1]) L.boxes.push(T.box(sd * 5, 36, 1.4, 1.4, y0, 4, '#e2dccd'))
  // Jardín a la francesa: canteros con borde de ligustro, caminos y fuente redonda
  for (let i = -2; i <= 2; i++) {
    if (i === 0) continue
    for (let j = 0; j < 2; j++) {
      const lx = i * 13
      const lz = 45 + j * 12
      L.boxes.push(T.box(lx, lz, 11, 9, y0 + 0.12, 0.25, '#5f8f43'))
      L.boxes.push(T.box(lx, lz, 11.4, 9.4, y0 + 0.12, 0.7, '#2f5a2e'))
      L.boxes.push(T.box(lx, lz, 10.2, 8.2, y0 + 0.12, 0.72, '#5f8f43'))
    }
  }
  cyl(0, 51, y0 + 0.12, 5, 0.6, '#d8d2c4')
  cyl(0, 51, y0 + 0.4, 4.4, 0.4, '#4f8fa0')
  for (let k = 0; k < 9; k++) for (const sd of [-1, 1]) L.trees.push({ ...T.W(sd * 70, -50 + k * 13), y: y0 + 0.3, s: 1, kind: 'conifera', color: '#2f5a2e' })
  for (const [lx, lz] of [[-12, 30], [12, 30], [-20, -10], [20, -10]]) L.lamps.push({ ...T.W(lx, lz), y: y0 + 0.15 })
  addPlaceMeta(L, id, p, T, 150, 124, 50)
}

// ---------- Carruajes y barcos ----------
function vehicleKit(p, L) {
  const T = placeFrame(p)
  const y = p.y
  const B = (lx, lz, w, d, by, h, color, ry = 0) => L.boxes.push({ ...T.box(lx, lz, w, d, by, h, color), ry: p.ry + ry, keep: true })
  const C = (lx, lz, by, r, h, color) => L.cyls.push({ ...T.W(lx, lz), y: by, r, h, color })
  // Rueda: eje a lo largo de z local (de costado), centro (lx, cy, lz)
  const wheel = (lx, lz, cy, r, t, color = '#3a2a1c') => {
    const q = T.W(lx, lz - t / 2)
    L.cyls.push({ x: q.x, z: q.z, y: cy, r, h: t, color, rx: Math.PI / 2, ry: p.ry })
    const q2 = T.W(lx, lz - t / 2 - 0.02)
    L.cyls.push({ x: q2.x, z: q2.z, y: cy, r: r * 0.25, h: t + 0.04, color: '#c9a33a', rx: Math.PI / 2, ry: p.ry })
  }
  // Persona sentada o parada (mirando a +x)
  const person = (lx, lz, by, coat = '#2b2f3a', hat = '#1c1c1c', s = 1) => {
    B(lx, lz, 0.32 * s, 0.42 * s, by, 0.7 * s, coat)
    C(lx, lz, by + 0.72 * s, 0.13 * s, 0.26 * s, '#e0b48f')
    if (hat) C(lx, lz, by + 0.96 * s, 0.15 * s, 0.16 * s, hat)
  }
  // Caballo mirando a +x (patas, cuerpo, cuello, cabeza, cola)
  const horse = (lx, lz, by, color = '#6b4528', mane = '#2a1a10', plume) => {
    for (const ox of [-0.75, 0.75]) for (const oz of [-0.22, 0.22]) B(lx + ox, lz + oz, 0.16, 0.16, by, 1.05, color)
    B(lx, lz, 2.0, 0.66, by + 1.0, 0.75, color)
    B(lx + 1.05, lz, 0.5, 0.42, by + 1.45, 0.85, color, 0)
    B(lx + 1.38, lz, 0.75, 0.32, by + 2.0, 0.36, color)
    B(lx + 0.95, lz, 0.25, 0.1, by + 1.6, 0.85, mane)
    B(lx - 1.08, lz, 0.18, 0.14, by + 1.05, 0.75, mane)
    for (const oz of [-0.1, 0.1]) B(lx + 1.15, lz + oz, 0.1, 0.06, by + 2.34, 0.2, color)
    if (plume) C(lx + 1.15, lz, by + 2.4, 0.08, 0.5, plume)
  }
  return { T, y, B, C, wheel, person, horse }
}

// Puestos de mercado: el mostrador mira a +z local (hacia la calle)
function stall(rnd, p, L, id) {
  const K = vehicleKit(p, L)
  const { y, B, C, person } = K
  const v = p.variant || 'mercado'
  const WOOD = '#8a5a34'
  const WOOD2 = '#6b4528'
  const gable = (w, d, by, color, snow) => {
    for (let k = 0; k < 5; k++) B(0, 0, w + 0.4 - k * 0.05, d + 0.6 - k * (d + 0.6) / 5.5, by + k * 0.22, 0.24, snow && k === 4 ? '#f4f6f8' : color)
    if (snow) B(0, 0, w + 0.5, d * 0.5, by + 0.9, 0.12, '#f4f6f8')
  }
  const goods = (n, by, colors, w = 3) => {
    for (let k = 0; k < n; k++) B(-w / 2 + (k + 0.5) * (w / n), 1.1, w / n - 0.1, 0.5, by, 0.25, pick(rnd, colors))
  }
  if (v === 'mercado' || v === 'navidad') {
    const nav = v === 'navidad'
    B(0, -0.3, 3.6, 2.2, y, 2.4, nav ? '#6b4528' : WOOD)
    for (let k = 0; k < 6; k++) B(-1.5 + k * 0.6, 0.82, 0.05, 0.04, y + 0.2, 2.1, WOOD2)
    B(0, 1.0, 3.8, 0.8, y + 0.95, 0.12, WOOD2)
    B(0, 1.15, 3.6, 0.1, y + 1.5, 0.9, '#2a1a10')
    gable(3.6, 2.6, y + 2.4, nav ? '#3a2a22' : pick(rnd, ['#9b2d24', '#b03a2e', '#8a2a22']), nav)
    goods(6, y + 1.07, nav ? ['#c0392b', '#e8c46a', '#2f6a3a', '#f2e6d0'] : ['#c0392b', '#e8a33a', '#7aa84a', '#d9b75a', '#8a5a34'])
    person(0, -0.3, y + 0.2, nav ? '#9e1b1b' : '#5a6a3a', nav ? '#f2f2f2' : '#8a7a4a')
    if (nav) {
      // Guirnalda y lucecitas sobre el alero
      B(0, 1.32, 3.8, 0.15, y + 2.35, 0.15, '#2f5a2e')
      for (let k = 0; k < 9; k++) C(-1.8 + k * 0.45, 1.4, y + 2.25, 0.06, 0.1, k % 2 ? '#ffd76a' : '#ff9c4a')
      L.signs.push({ ...K.T.W(0, 1.32), y: y + 3.0, ry: p.ry, w: 2.2, h: 0.4, text: pick(rnd, ['SVAŘÁK', 'PERNÍK', 'TRDELNÍK', 'DÁRKY']), bg: '#7a1420', fg: '#ffe9a8' })
    }
  } else if (v === 'frutas') {
    B(0, 0.4, 3.6, 1.6, y, 0.9, WOOD)
    for (let k = 0; k < 3; k++) for (let j = 0; j < 2; j++) B(-1.2 + k * 1.2, 0 + j * 0.8, 1.0, 0.7, y + 0.9 - j * 0.15, 0.3, pick(rnd, ['#c0392b', '#e8a33a', '#7aa84a', '#f1c40f', '#8e44ad']))
    for (const sx of [-1.7, 1.7]) for (const lz of [-0.6, 1.2]) C(sx, lz, y, 0.05, 2.5, '#5a5a5a')
    for (let k = 0; k < 8; k++) B(-1.75 + (k + 0.5) * 0.4375, 0.3, 0.4375, 2.4, y + 2.5, 0.08, k % 2 ? '#ffffff' : '#2f7a3a')
    person(0, -0.6, y, '#3b5a7a', '#c9a24a')
  } else if (v === 'flores') {
    B(0, 0, 3, 1.4, y, 0.8, '#5e7a3a')
    for (let k = 0; k < 10; k++) C(-1.3 + (k % 5) * 0.65, -0.3 + Math.floor(k / 5) * 0.6, y + 0.8, 0.22, 0.35, pick(rnd, ['#e84a7a', '#f1c40f', '#ffffff', '#9b59b6', '#e67e22', '#c0392b']))
    for (let k = 0; k < 6; k++) C(-1.5 + k * 0.6, 1.1, y, 0.25, 0.5, pick(rnd, ['#e84a7a', '#f6bcd2', '#f1c40f', '#ffffff']))
    C(0, -0.9, y, 0.05, 2.6, '#5a5a5a')
    C(0, -0.9, y + 2.5, 1.7, 0.12, '#2f6a3a')
    person(0.8, -0.9, y, '#f2e6d0', '#e84a7a')
  } else if (v === 'trdelnik') {
    B(0, 0, 2.2, 1.3, y + 0.5, 1.2, '#7a3a28')
    for (const s of [-1, 1]) K.wheel?.(0, s * 0.75, 0.45, 0.45, 0.1, '#2a1a10')
    C(0.7, 0, y + 1.7, 0.12, 1.4, '#3a3a3a')
    for (let k = 0; k < 4; k++) C(-0.6 + k * 0.4, 0.3, y + 1.75, 0.12, 0.45, '#c9873a')
    B(0, 0, 2.6, 1.7, y + 2.5, 0.1, '#e8d2a0')
    for (const sx of [-1.2, 1.2]) C(sx, 0, y + 1.7, 0.04, 0.8, '#5a5a5a')
    L.signs.push({ ...K.T.W(0, 0.67), y: y + 1.3, ry: p.ry, w: 1.8, h: 0.35, text: 'TRDELNÍK', bg: '#3a2414', fg: '#f2d38a' })
    person(-0.3, -1.1, y, '#f2f2f2', '#f2f2f2')
  } else {
    for (let k = 0; k < 3; k++) {
      const lx = -2.6 + k * 2.6
      C(lx, 0, y, 0.45, 0.75, '#e8e2d6')
      C(lx, 0, y, 0.05, 2.4, '#5a5a5a')
      C(lx, 0, y + 2.3, 1.3, 0.12, pick(rnd, ['#f2efe6', '#8a2a22', '#2f4f3a']))
      for (const s of [-1, 1]) B(lx + s * 0.7, 0, 0.4, 0.4, y, 0.45, '#5a4030')
      if (rnd() < 0.7) person(lx + 0.7, 0.3, y + 0.1, pick(rnd, ['#2b2f3a', '#8a4b6b', '#3b5a7a']), null, 0.85)
    }
  }
  L.hits.push({ id, x: p.x, y, z: p.z, w: sizeOf(p).w, d: sizeOf(p).d, h: 3, ry: p.ry })
}

function carriage(rnd, p, L, id) {
  const K = vehicleKit(p, L)
  const { y, B, C, wheel, person, horse } = K
  const v = p.variant || 'carroza'
  const GOLD2 = '#d4a93a'
  if (v === 'carroza') {
    // Caja dorada y bordó sobre ballestas, techo curvo con corona, cuatro caballos blancos con penachos
    const BX = -2.8
    for (const s of [-1, 1]) {
      wheel(BX - 1.5, s * 1.35, 1.0, 1.0, 0.14, '#5a1e1e')
      wheel(BX + 1.9, s * 1.35, 0.75, 0.75, 0.14, '#5a1e1e')
    }
    B(BX + 0.2, 0, 4.6, 0.25, y + 0.85, 0.15, GOLD2)
    B(BX, 0, 2.6, 2.1, y + 1.35, 1.8, '#6b1420')
    B(BX, 0, 2.2, 2.14, y + 1.55, 1.1, '#2b2f3a')
    for (const sx of [-1.3, 1.3]) B(BX + sx, 0, 0.12, 2.2, y + 1.3, 1.9, GOLD2)
    B(BX, 0, 2.8, 2.24, y + 1.25, 0.15, GOLD2)
    for (let k = 0; k < 4; k++) B(BX, 0, 2.6 - k * 0.45, 2.1 - k * 0.3, y + 3.15 + k * 0.16, 0.16, k % 2 ? GOLD2 : '#6b1420')
    C(BX, 0, y + 3.8, 0.3, 0.3, GOLD2)
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2
      C(BX + Math.cos(a) * 0.26, Math.sin(a) * 0.26, y + 4.1, 0.06, 0.3, GOLD2)
    }
    for (const s of [-1, 1]) for (const sx of [-1.35, 1.35]) C(BX + sx, s * 1.15, y + 3.15, 0.12, 0.4, GOLD2)
    // Pescante con cochero y lacayos atrás
    B(BX + 2.2, 0, 1.0, 1.6, y + 1.9, 0.5, '#6b1420')
    person(BX + 2.2, 0, y + 2.4, '#6b1420', '#1c1c1c')
    for (const s of [-0.4, 0.4]) person(BX - 1.75, s, y + 1.5, '#6b1420', '#1c1c1c')
    // Lanza y caballos
    B(BX + 4.5, 0, 5, 0.1, y + 1.1, 0.1, '#3a2a1c')
    for (const ox of [1.0, 3.6]) for (const s of [-1, 1]) horse(BX + 3.6 + ox, s * 0.6, y, '#ece8df', '#d9d3c4', '#c0392b')
  } else if (v === 'fiacre') {
    const BX = -1.8
    for (const s of [-1, 1]) {
      wheel(BX - 0.9, s * 1.1, 0.75, 0.75, 0.1, '#1c1c1c')
      wheel(BX + 1.2, s * 1.1, 0.55, 0.55, 0.1, '#1c1c1c')
    }
    B(BX, 0, 2.4, 1.8, y + 0.9, 0.7, '#1c1c1c')
    B(BX - 0.6, 0, 1.0, 1.7, y + 1.6, 0.4, '#5a1e1e')
    // Capota plegada
    for (let k = 0; k < 4; k++) B(BX - 1.1 + k * 0.12, 0, 0.12, 1.8, y + 1.6 + k * 0.28, 0.3 - k * 0.04, '#1c1c1c')
    B(BX + 1.0, 0, 0.8, 1.3, y + 1.4, 0.4, '#1c1c1c')
    person(BX + 1.0, 0, y + 1.8, '#2b2f3a', '#1c1c1c')
    person(BX - 0.5, 0.4, y + 1.95, '#8a4b6b', '#f2e6d0', 0.9)
    B(BX + 3.0, 0, 3.0, 0.08, y + 1.0, 0.08, '#3a2a1c')
    for (const s of [-1, 1]) horse(BX + 4.0, s * 0.55, y, s > 0 ? '#2a1a10' : '#5a3a22', '#1a120a')
  } else if (v === 'diligencia') {
    const BX = -2.5
    for (const s of [-1, 1]) {
      wheel(BX - 1.4, s * 1.25, 0.95, 0.95, 0.14, '#8a2a1e')
      wheel(BX + 1.6, s * 1.25, 0.7, 0.7, 0.14, '#8a2a1e')
    }
    B(BX, 0, 3.0, 2.0, y + 1.1, 2.0, '#2f4a35')
    for (const sx of [-0.7, 0.7]) B(BX + sx, 0, 0.8, 2.04, y + 1.8, 0.8, '#1f2a33')
    B(BX, 0, 3.2, 2.1, y + 3.1, 0.15, '#c9a33a')
    for (let k = 0; k < 4; k++) B(BX - 0.9 + k * 0.6, (k % 2 ? 0.3 : -0.3), 0.55, 0.8, y + 3.25, 0.5, pick(rnd, ['#7a5a3a', '#5e4630', '#8a6a44']))
    B(BX + 1.9, 0, 0.9, 1.7, y + 2.0, 0.4, '#2f4a35')
    person(BX + 1.9, 0, y + 2.4, '#5e3a24', '#3a2a1c')
    B(BX + 5, 0, 5.5, 0.1, y + 1.0, 0.1, '#3a2a1c')
    for (const ox of [1.0, 3.6]) for (const s of [-1, 1]) horse(BX + 3.4 + ox, s * 0.6, y, pick(rnd, ['#6b4528', '#5a3a22', '#7a5030']), '#2a1a10')
  } else if (v === 'carreta') {
    const BX = -1.5
    for (const s of [-1, 1]) wheel(BX, s * 1.15, 0.85, 0.85, 0.16, '#5e4630')
    B(BX, 0, 2.8, 2.0, y + 0.85, 0.2, '#7a5a3a')
    for (const s of [-1, 1]) B(BX, s * 0.95, 2.8, 0.1, y + 1.05, 0.5, '#6b4b30')
    B(BX, 0, 2.6, 1.8, y + 1.05, 0.9, '#d9b75a')
    B(BX - 0.2, 0.2, 1.6, 1.2, y + 1.95, 0.4, '#e2c46a')
    B(BX + 2.2, 0, 2.6, 0.12, y + 0.9, 0.1, '#5e4630')
    horse(BX + 3.8, 0, y, '#7a5030', '#3a2414')
    person(BX + 1.3, 0.3, y, '#6b5a3a', '#8a7a4a', 1.1)
  } else {
    // Dos caballeros con armadura, lanza y estandarte
    for (const [oz, col, flag] of [[-1.2, '#ece8df', '#9e1b1b'], [1.2, '#2a1a10', '#1d3f8f']]) {
      horse(0, oz, y, col, '#1a120a', flag)
      B(0, oz, 2.1, 0.75, y + 1.15, 0.5, flag)
      B(-0.1, oz, 0.4, 0.45, y + 1.75, 0.8, '#a9b0b5')
      C(-0.1, oz, y + 2.55, 0.18, 0.38, '#a9b0b5')
      C(-0.1, oz, y + 2.93, 0.05, 0.3, flag)
      C(0.15, oz + 0.3, y + 1.3, 0.05, 3.2, '#5e4630')
      B(0.15, oz + 0.3, 0.04, 0.6, y + 3.7, 0.5, flag)
    }
  }
  L.hits.push({ id, x: p.x, y, z: p.z, w: sizeOf(p).w, d: sizeOf(p).d, h: 3, ry: p.ry })
}

// Barcos: proa = +z local; flotan sobre el agua (casco hundido un poco)
function boat(rnd, p, L, id) {
  const K = vehicleKit(p, L)
  const { y, B, C, person } = K
  const v = p.variant || 'barcaReal'
  const GOLD2 = '#d4a93a'
  // Casco afinado hacia las puntas con cajas escalonadas
  const hull = (len, wid, hgt, color, trim, sink = 0.5, bow = 0.35) => {
    const n = 10
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n
      const zc = -len / 2 + t * len
      const taper = Math.pow(Math.sin(Math.PI * Math.min(1, t / (1 - bow * 0.3))), 0.6)
      B(0, zc, Math.max(0.3, wid * taper), len / n + 0.02, y - sink, hgt, color)
      if (trim) B(0, zc, Math.max(0.35, wid * taper) + 0.06, len / n + 0.02, y - sink + hgt - 0.12, 0.16, trim)
    }
  }
  const oar = (lz, side, by, l = 3) => B(side * (l / 2), lz, l, 0.08, by, 0.06, '#6b4b30', side * 0.25)
  if (v === 'remos') {
    hull(4.4, 1.4, 0.75, '#8a5a34', '#5e3a24', 0.3)
    B(0, 0, 1.3, 0.3, y + 0.25, 0.1, '#6b4b30')
    person(0, -0.3, y + 0.35, '#3b5a7a', '#c9a24a')
    for (const s of [-1, 1]) oar(-0.1, s, y + 0.5, 2.6)
  } else if (v === 'gondola') {
    hull(10, 1.4, 0.65, '#141414', '#c9a33a', 0.3, 0.6)
    // Puntas curvas y ferro
    for (let k = 0; k < 4; k++) B(0, 5 + k * 0.25, 0.3, 0.3, y + 0.35 + k * 0.25, 0.3, '#141414')
    B(0, 5.9, 0.06, 0.5, y + 1.3, 0.8, '#d9d9d9')
    for (let k = 0; k < 3; k++) B(0, -5 - k * 0.22, 0.3, 0.3, y + 0.35 + k * 0.2, 0.3, '#141414')
    B(0, 0.6, 1.1, 1.4, y + 0.35, 0.35, '#7a1420')
    person(0, -3.8, y + 0.35, '#f2f2f2', '#d9c38a', 1.2)
    B(0, -3.8, 0.06, 0.06, y - 0.3, 2.6, '#6b4b30')
  } else if (v === 'velero') {
    hull(8.5, 2.6, 1.2, '#f2f2f2', '#1f3a5a', 0.5)
    C(0, 0.5, y + 0.6, 0.08, 9, '#c9c3b6')
    // Vela mayor triangular y foque
    for (let k = 0; k < 10; k++) B(0, 0.5 - (3.2 * (1 - k / 10)) / 2 - 0.1, 0.04, 3.2 * (1 - k / 10), y + 1.4 + k * 0.78, 0.78, '#f7f4ea')
    for (let k = 0; k < 8; k++) B(0, 0.7 + (2.2 * (1 - k / 8)) / 2, 0.04, 2.2 * (1 - k / 8), y + 1.2 + k * 0.85, 0.85, '#f0ece0')
    person(0, -3, y + 0.7, '#c0392b', null)
  } else if (v === 'barcaReal') {
    // Barca dorada con dosel de terciopelo rojo, remeros a ambos lados, corona en la proa y banderas
    hull(19, 4, 1.4, '#6b1420', GOLD2, 0.5, 0.5)
    B(0, 0, 3.6, 17, y + 0.85, 0.12, '#8a6a44')
    for (let k = 0; k < 5; k++) for (const s of [-1, 1]) {
      const lz = -5 + k * 2.2
      person(s * 1.2, lz, y + 0.95, '#f2e6d0', '#6b1420', 0.9)
      oar(lz, s, y + 1.1, 4.2)
    }
    // Dosel en popa
    for (const sx of [-1.2, 1.2]) for (const lz of [-7.5, -4.5]) C(sx, lz, y + 0.95, 0.09, 2.6, GOLD2)
    B(0, -6, 2.8, 3.6, y + 3.5, 0.25, '#9e1b1b')
    for (let k = 0; k < 3; k++) B(0, -6, 2.4 - k * 0.6, 3.2 - k * 0.8, y + 3.75 + k * 0.22, 0.22, k % 2 ? GOLD2 : '#9e1b1b')
    C(0, -6, y + 4.4, 0.25, 0.4, GOLD2)
    B(0, -6, 1.6, 1.4, y + 0.95, 0.5, '#9e1b1b')
    person(0, -6, y + 1.45, '#5a2a6a', '#d4a93a')
    // Proa: mascarón dorado y corona
    for (let k = 0; k < 5; k++) B(0, 9.2 + k * 0.25, 0.4, 0.3, y + 0.6 + k * 0.35, 0.4, GOLD2)
    C(0, 10.5, y + 2.4, 0.35, 0.35, GOLD2)
    for (const lz of [-9.3, 9]) {
      C(0, lz, y + 0.9, 0.05, 3, '#3a2a1c')
      B(0, lz - 0.7, 0.04, 1.3, y + 3.2, 0.8, '#9e1b1b')
      B(0, lz - 0.7, 0.05, 1.3, y + 3.45, 0.2, GOLD2)
    }
  } else if (v === 'vapor') {
    // Vapor de ruedas del Danubio/Moldava: casco blanco, dos cubiertas, chimenea con franja, ruedas de paletas
    hull(38, 8, 2.4, '#f2efe6', '#1f2a33', 1.0, 0.4)
    B(0, -2, 6.4, 24, y + 1.4, 2.4, '#f7f4ea')
    for (let k = 0; k < 11; k++) for (const s of [-1, 1]) B(s * 3.22, -13 + k * 2.2, 0.06, 1.2, y + 2.2, 1.0, '#2f3b44')
    B(0, -2, 7.2, 25, y + 3.8, 0.2, '#c9b9a0')
    B(0, -4, 5, 14, y + 4.0, 2.0, '#f7f4ea')
    for (let k = 0; k < 6; k++) for (const s of [-1, 1]) B(s * 2.52, -10 + k * 2.2, 0.06, 1.1, y + 4.5, 0.9, '#2f3b44')
    B(0, -4, 5.6, 15, y + 6.0, 0.2, '#c9b9a0')
    B(0, 6, 3, 3, y + 4.0, 2.4, '#f7f4ea')
    C(0, 1, y + 4, 0.9, 6, '#1c1c1c')
    C(0, 1, y + 8.2, 0.95, 0.8, '#9e1b1b')
    // Ruedas de paletas a los costados (cajas semicirculares)
    for (const s of [-1, 1]) {
      const q = K.T.W(s * 4.0, 2)
      L.cyls.push({ x: q.x, z: q.z, y: y + 0.6, r: 3, h: 1.4, color: '#f2efe6', rx: Math.PI / 2, ry: p.ry + Math.PI / 2 + (s < 0 ? Math.PI : 0) })
      B(s * 4.7, 2, 0.5, 6.4, y + 0.6, 3.2, '#9e1b1b')
    }
    for (const lz of [-17, 17]) C(0, lz, y + 1.4, 0.06, 5, '#3a2a1c')
    B(0, -17.6, 0.04, 1.4, y + 5.4, 0.5, '#9e1b1b')
    B(0, -17.6, 0.05, 1.4, y + 5.9, 0.5, '#f2f2f2')
    B(0, -17.6, 0.04, 1.4, y + 5.0, 0.4, '#f2f2f2')
    for (let k = 0; k < 6; k++) person(range(rnd, -2.5, 2.5), range(rnd, -12, 6), y + 4.2, pick(rnd, ['#2b2f3a', '#8a4b6b', '#3b5a7a', '#f2e6d0']), pick(rnd, ['#1c1c1c', '#f2e6d0', null]))
  } else {
    // Galeón: castillos de proa y popa, tres mástiles con velas cuadradas, troneras y banderas
    hull(40, 10, 5, '#5e3a24', '#c9a33a', 2.2, 0.45)
    for (const s of [-1, 1]) for (let k = 0; k < 10; k++) B(s * 4.4, -13 + k * 2.8, 0.1, 0.7, y + 0.2, 0.6, '#1c1c1c')
    B(0, -15, 8, 9, y + 2.8, 4, '#6b4528')
    B(0, -15, 8.3, 9.3, y + 6.8, 0.3, '#c9a33a')
    for (let k = 0; k < 4; k++) B(0, -19.5, 7, 0.1, y + 3.4 + k * 0.9, 0.5, '#e8c46a')
    B(0, 15, 6, 6, y + 2.8, 2.5, '#6b4528')
    C(0, 21, y + 2.5, 0.25, 6, '#5e3a24')
    for (const [lz, H] of [[10, 22], [-2, 28], [-12, 18]]) {
      C(0, lz, y + 2.8, 0.35, H, '#4a3020')
      for (const [lv, w] of [[0.3, 9], [0.62, 7], [0.88, 4.5]]) {
        B(0, lz + 0.3, w, 0.12, y + 2.8 + H * lv, H * 0.24, '#f2ece0')
        B(0, lz, w + 0.6, 0.18, y + 2.8 + H * lv + H * 0.24, 0.18, '#4a3020')
      }
      B(0, lz - 1.2, 0.04, 2.4, y + 2.8 + H, 1.2, '#9e1b1b')
      B(0, lz - 1.2, 0.05, 2.4, y + 2.8 + H + 0.45, 0.3, '#c9a33a')
    }
    for (const sx of [-2.8, 2.8]) C(sx, -19.6, y + 6.2, 0.25, 0.6, '#ffcf6a')
  }
  L.hits.push({ id, x: p.x, y, z: p.z, w: sizeOf(p).w, d: sizeOf(p).d, h: 3, ry: p.ry })
}

// Calle (o puente) que pasa justo por (x,z): su altura en ese punto
function roadUnder(L, x, z) {
  let best = null
  for (const r of L.roads) {
    const pts = r.pts
    for (let i = 0; i < pts.length - 1; i++) {
      const A = pts[i]
      const B = pts[i + 1]
      const dx = B.x - A.x
      const dz = B.z - A.z
      const t = Math.max(0, Math.min(1, ((x - A.x) * dx + (z - A.z) * dz) / (dx * dx + dz * dz || 1)))
      const d = Math.hypot(A.x + dx * t - x, A.z + dz * t - z)
      if (d < (r.half || 4) + 1 && (!best || d < best.d)) best = { d, half: r.half || 4, y: (A.y ?? 0) + ((B.y ?? 0) - (A.y ?? 0)) * t }
    }
  }
  return best
}

// ---------- Portones (principal y secundario por época) ----------
// Marco local: x = cruza la muralla (por donde se pasa), z = a lo largo de la muralla. p.d = ancho del portón; p.flank = entre dos torres sueltas (no pone las suyas)
function gateKit(p, L) {
  const T = placeFrame(p)
  const y = p.y
  const B = (lx, lz, w, d, by, h, color, ry = 0) => L.boxes.push({ ...T.box(lx, lz, w, d, by, h, color), ry: p.ry + ry, keep: true })
  const C = (lx, lz, by, r, h, color) => L.cyls.push({ ...T.W(lx, lz), y: by, r, h, color })
  const cone = (lx, lz, by, r, h, color, n) => {
    const q = T.W(lx, lz)
    cylCone(L, q.x, q.z, by, r, h, color, n)
  }
  // Arco (redondo u ojival) entre z0 y z1, a la altura by, con espesor de muro "depth" en x
  const arch = (lx, span, by, rise, depth, color, pointed = false, thick = 0.7) => {
    const n = 10
    for (let k = 0; k < n; k++) {
      const zm = -span / 2 + (span * (k + 0.5)) / n
      const u = Math.abs(zm) / (span / 2)
      const hh = pointed ? rise * (1 - u) ** 0.75 : rise * Math.sqrt(Math.max(0, 1 - u * u))
      B(lx, zm, depth, span / n + 0.02, by + hh, thick + (rise - hh), color)
    }
  }
  const merlons = (lx, lz, len, by, color, alongX = false, step = 1.6) => {
    const n = Math.max(1, Math.floor(len / step))
    for (let k = 0; k < n; k++) {
      const o = -len / 2 + (k + 0.5) * (len / n)
      if (alongX) B(lx + o, lz, (len / n) * 0.55, 0.7, by, 1.1, color)
      else B(lx, lz + o, 0.7, (len / n) * 0.55, by, 1.1, color)
    }
  }
  const ringMerlons = (lx, lz, r, by, color) => {
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2
      B(lx + Math.cos(a) * r, lz + Math.sin(a) * r, 0.9, 0.9, by, 1.1, color, -a)
    }
  }
  const flag = (lx, lz, by, color) => {
    C(lx, lz, by, 0.07, 4, '#2b2b2b')
    B(lx, lz + 0.9, 0.05, 1.7, by + 2.8, 1.1, color)
  }
  return { T, y, B, C, cone, arch, merlons, ringMerlons, flag }
}

const GATES = {
  // Gran portal fortificado: dos torrones redondos con matacanes y techos cónicos, casa de guardia con rastrillo,
  // galería de matacanes, escudo y estandartes; foso con puente levadizo y barbacana adelante
  medievalPrincipal(p, L) {
    const K = gateKit(p, L)
    const { y, B, C } = K
    const ST = '#958f83'
    const ST2 = '#857f73'
    const SL = '#3e4a55'
    const D = Math.max(22, p.d || 30)
    const tz = D / 2 - 5
    const R = 5.4
    // Torrones
    if (!p.flank)
      for (const s of [-1, 1]) {
        C(0, s * tz, y - 1, R + 0.6, 3, ST2) // zarpa
        C(0, s * tz, y + 2, R, 22, ST)
        for (let k = 0; k < 4; k++) C(0, s * tz, y + 5 + k * 4.5, R + 0.08, 0.25, ST2)
        C(0, s * tz, y + 23.5, R + 0.9, 1.6, ST2) // matacanes
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2
          B(Math.cos(a) * (R + 0.5), s * tz + Math.sin(a) * (R + 0.5), 0.5, 0.5, y + 22.3, 1.2, ST2, -a)
        }
        C(0, s * tz, y + 25.1, R + 0.9, 1.4, ST)
        K.ringMerlons(0, s * tz, R + 0.5, y + 26.5, ST)
        C(0, s * tz, y + 26.5, R - 0.4, 3, ST) // cuerpo alto
        K.cone(0, s * tz, y + 29.5, R + 0.3, 12, SL, 14)
        C(0, s * tz, y + 41.3, 0.3, 0.6, GOLD)
        K.flag(0, s * tz, y + 41.8, s > 0 ? '#9e1b1b' : '#1d3f8f')
        // Saeteras
        for (const by of [6, 12, 18]) for (const a of [0.35, -0.35]) B(Math.cos(a) * R, s * tz + Math.sin(a) * R * 0.9, 0.3, 0.25, y + by, 1.6, '#221f1c', -a)
      }
    // Casa de guardia: dos machones + bloque sobre el pasaje (abierto), arco ojival a ambos lados
    const PS = 6
    const inner = p.flank ? D : D - 2 * (tz + R - 1)
    const gw = Math.max(PS + 4, D - 2 * tz)
    const pier = (gw - PS) / 2
    for (const s of [-1, 1]) B(0, s * (PS / 2 + pier / 2), 9, pier + 0.1, y - 0.5, 20.5, ST)
    B(0, 0, 9, PS, y + 9, 11, ST)
    for (const lx of [-4.55, 4.55]) K.arch(lx, PS, y + 6, 3.2, 0.4, ST2, true, 0.6)
    B(0, 0, 8.6, PS - 0.1, y + 0.02, 0.1, '#5a554c')
    // Rastrillo (medio subido) en el frente
    for (let k = 0; k <= 7; k++) B(4.1, -PS / 2 + 0.3 + k * ((PS - 0.6) / 7), 0.14, 0.14, y + 3.6, 5.4, '#2a2826')
    for (let k = 0; k < 4; k++) B(4.1, 0, 0.12, PS - 0.4, y + 4 + k * 1.4, 0.12, '#2a2826')
    for (let k = 0; k <= 7; k++) B(4.1, -PS / 2 + 0.3 + k * ((PS - 0.6) / 7), 0.2, 0.2, y + 3.2, 0.4, '#3a3734')
    // Galería de matacanes al frente y almenas arriba
    B(5.2, 0, 1.6, gw - 0.4, y + 16.5, 2.4, ST2)
    for (let k = 0; k < Math.floor(gw / 1.4); k++) B(4.8, -gw / 2 + 0.7 + k * 1.4, 0.8, 0.4, y + 15.4, 1.1, ST2)
    K.merlons(5.7, 0, gw - 0.6, y + 18.9, ST)
    K.merlons(-4.3, 0, gw, y + 20, ST)
    B(0, 0, 9, gw, y + 20, 0.4, ST2)
    // Tejado a dos aguas sobre la casa de guardia
    for (let k = 0; k < 6; k++) B(0, 0, 7.6 - k * 1.25, gw - 2.5, y + 20.4 + k * 0.9, 0.95, SL)
    // Escudo, estandartes y ventanas
    B(4.6, 0, 0.25, 2.6, y + 11.5, 3.0, GOLD)
    B(4.75, 0, 0.1, 1.8, y + 12, 2.0, '#9e1b1b')
    B(4.8, 0, 0.06, 0.4, y + 12.2, 1.6, GOLD)
    for (const s of [-1, 1]) {
      B(4.6, s * (PS / 2 + 1.1), 0.08, 1.3, y + 8.5, 6, s > 0 ? '#9e1b1b' : '#1d3f8f')
      B(4.62, s * (PS / 2 + 1.1), 0.08, 0.3, y + 8.5, 6, GOLD)
      K.arch(4.55, 1.2, y + 14.5, 0.6, 0.12, '#221f1c', true, 0.2)
      B(4.55, s * 2.2, 0.12, 0.9, y + 13, 1.6, '#221f1c')
    }
    if (p.onRoad) {
      // Sobre una calle o un puente: sin foso ni barbacana (no tapan el paso)
      for (const s of [-1, 1]) {
        B(4.7, s * (PS / 2 + 0.4), 0.5, 0.2, y + 4.5, 0.15, '#2a2826')
        C(5.0, s * (PS / 2 + 0.4), y + 4.65, 0.16, 0.4, '#ffb347')
      }
      if (!p.flank && inner > 0) for (const s of [-1, 1]) B(0, s * (gw / 2 + 0.5), 6, 1.2, y - 0.5, 15, ST)
      return
    }
    // Foso con agua, muros de contención y puente levadizo bajado
    const MX0 = 6
    const MX1 = 13
    B((MX0 + MX1) / 2, 0, MX1 - MX0, D + 6, y - 1, 1.12, '#35627a')
    for (const lx of [MX0, MX1]) B(lx, 0, 0.6, D + 6, y - 1, 1.45, ST2)
    for (const s of [-1, 1]) B((MX0 + MX1) / 2, s * (D / 2 + 3), MX1 - MX0 + 0.6, 0.6, y - 1, 1.45, ST2)
    B((MX0 + MX1) / 2, 0, MX1 - MX0 + 2, PS - 1, y + 0.3, 0.35, '#6b4a2e')
    for (let k = 0; k < 9; k++) B(MX0 - 1 + k * 1.0, 0, 0.06, PS - 0.9, y + 0.65, 0.03, '#4f3620')
    for (const s of [-1, 1]) {
      // Cadenas del puente a la casa de guardia
      for (let k = 0; k < 10; k++) B(MX1 - 0.5 - k * 0.85, s * (PS / 2 - 0.8), 0.12, 0.12, y + 0.4 + k * 1.15, 0.5, '#2a2826')
    }
    // Barbacana: dos torrecillas cuadradas y arco del otro lado del foso
    const BX = MX1 + 3.5
    for (const s of [-1, 1]) {
      B(BX, s * 4.6, 5, 3.4, y - 0.5, 11, ST)
      K.merlons(BX + 2.3, s * 4.6, 3.2, y + 10.5, ST)
      K.merlons(BX - 2.3, s * 4.6, 3.2, y + 10.5, ST)
      K.merlons(BX, s * 6.1, 4.6, y + 10.5, ST, true)
      K.cone(BX, s * 4.6, y + 11.6, 1.2, 3, SL, 6)
    }
    B(BX, 0, 5, 5.8, y + 6.8, 3.7, ST)
    K.arch(BX + 2.55, 5.8, y + 4.4, 2.4, 0.2, ST2, true, 0.5)
    K.merlons(BX + 2.3, 0, 5.8, y + 10.5, ST)
    // Muros que unen la casa de guardia con las torres (si hay torres propias)
    if (!p.flank && inner > 0) for (const s of [-1, 1]) B(0, s * (gw / 2 + 0.5), 6, 1.2, y - 0.5, 15, ST)
    // Faroles de antorcha a los lados del portal
    for (const s of [-1, 1]) {
      B(4.7, s * (PS / 2 + 0.4), 0.5, 0.2, y + 4.5, 0.15, '#2a2826')
      C(5.0, s * (PS / 2 + 0.4), y + 4.65, 0.16, 0.4, '#ffb347')
    }
  },
  // Poterna: torre cuadrada maciza con puertita ojival de madera y almenas
  medievalSecundario(p, L) {
    const K = gateKit(p, L)
    const { y, B } = K
    const rnd = mulberry32((Math.floor(p.x * 3.1) * 73856093) ^ (Math.floor(p.z * 4.3) * 19349663))
    const ST = '#958f83'
    const D = Math.max(7, p.d || 10)
    const PS = 2.6
    const pier = (D - PS) / 2
    // Piedra vieja: cada machón y el dintel de un tono distinto
    for (const s of [-1, 1]) B(0, s * (PS / 2 + pier / 2), 8, pier, y - 0.5, 13, pick(rnd, OLD_STONE))
    B(0, 0, 8, PS, y + 4.4, 8.1, pick(rnd, OLD_STONE))
    for (const lx of [-4.05, 4.05]) K.arch(lx, PS, y + 3, 1.4, 0.2, '#857f73', true, 0.4)
    B(2.5, 0, 0.18, PS - 0.2, y, 3.2, '#5b3a22')
    for (let k = 0; k < 4; k++) B(2.62, 0, 0.06, PS - 0.2, y + 0.5 + k * 0.8, 0.08, '#2a2826')
    // Almenas: algunas caídas o rotas
    const merl = (lx, lz, len, alongX) => {
      const n = Math.max(1, Math.floor(len / 1.6))
      for (let k = 0; k < n; k++) {
        const r = rnd()
        if (r < 0.15) continue
        const o = -len / 2 + (k + 0.5) * (len / n)
        const h = r < 0.35 ? range(rnd, 0.4, 0.8) : 1.1
        if (alongX) B(lx + o, lz, (len / n) * 0.55, 0.7, y + 12.5, h, pick(rnd, OLD_STONE))
        else B(lx, lz + o, 0.7, (len / n) * 0.55, y + 12.5, h, pick(rnd, OLD_STONE))
      }
    }
    merl(3.7, 0, D, false)
    merl(-3.7, 0, D, false)
    merl(0, D / 2 - 0.35, 7, true)
    merl(0, -D / 2 + 0.35, 7, true)
    B(4.05, 0, 0.12, 0.35, y + 8, 1.6, '#221f1c')
    K.flag(0, 0, y + 12.5, '#9e1b1b')
    // Grietas, huecos, humedad y musgo en las dos caras (sin tapar el paso)
    const free = (z, yy) => !(Math.abs(z) < PS / 2 + 0.3 && yy < y + 4.8)
    for (const sd of [-1, 1]) {
      const fx = sd * 4.02
      for (let q = 0; q < 2 + Math.floor(rnd() * 2); q++) {
        let z = range(rnd, -D / 2 + 0.5, D / 2 - 0.5)
        let yy = y + range(rnd, 8, 12)
        for (let st = 0; st < 6; st++) {
          const hy = range(rnd, 0.4, 0.9)
          if (free(z, yy - hy)) B(fx, z, 0.05, 0.06, yy - hy, hy, '#3b3731')
          const dz = range(rnd, -0.45, 0.45)
          if (free(z, yy - hy)) B(fx, z + dz / 2, 0.05, Math.abs(dz) + 0.06, yy - hy - 0.04, 0.05, '#3b3731')
          z = Math.max(-D / 2 + 0.3, Math.min(D / 2 - 0.3, z + dz))
          yy -= hy
          if (yy < y + 0.6) break
        }
      }
      for (let q = 0; q < 3; q++) {
        const z = range(rnd, -D / 2 + 0.5, D / 2 - 0.5)
        const yy = y + range(rnd, 1, 11)
        if (free(z, yy)) B(sd * 3.98, z, 0.08, range(rnd, 0.35, 0.7), yy, range(rnd, 0.22, 0.4), '#4d483f')
      }
      for (let q = 0; q < 2; q++) {
        const z = range(rnd, -D / 2 + 0.4, D / 2 - 0.4)
        if (!free(z, y + 4)) continue
        let w = range(rnd, 0.2, 0.4)
        let yy = y + 12.3
        for (let st = 0; st < 3; st++) {
          const hh = range(rnd, 0.8, 1.8)
          B(sd * 4.01, z, 0.02, w, yy - hh, hh, '#7a7468')
          yy -= hh
          w *= 0.6
        }
      }
      for (const s of [-1, 1]) if (rnd() < 0.8) B(sd * 4.05, s * (PS / 2 + pier / 2), 0.1, pier * range(rnd, 0.5, 0.95), y - 0.1, range(rnd, 0.3, 0.9), pick(rnd, ['#55663f', '#4c5e3a', '#62704a']))
      // Reflectores en el piso que iluminan la fachada de noche (una por machón)
      for (const s of [-1, 1]) {
        const z = s * (PS / 2 + pier / 2)
        B(sd * 4.6, z, 0.35, 0.5, y, 0.25, '#2b2e31')
        L.uplights.push({ ...K.T.W(sd * 4.06, z), y, ry: p.ry + (sd > 0 ? Math.PI / 2 : -Math.PI / 2), w: pier * 0.95, h: 12.5, fx: K.T.W(sd * 4.6, z) })
      }
    }
    // Piedras caídas al pie
    for (let q = 0; q < 4; q++) {
      const sd = rnd() < 0.5 ? 1 : -1
      const sz = range(rnd, 0.25, 0.6)
      const z = range(rnd, -D / 2, D / 2)
      if (Math.abs(z) < PS / 2 + 0.5) continue
      L.boxes.push({ ...K.T.box(sd * range(rnd, 4.4, 5.6), z, sz, sz * 1.2, y - 0.05, sz * 0.7, pick(rnd, OLD_STONE)), ry: rnd() * 3, keep: true })
    }
  },
  // Portal barroco de fortaleza (tipo puerta de Leopoldo en Praga): almohadillado, pilastras pareadas, entablamento, frontón, trofeos
  austroPrincipal(p, L) {
    const K = gateKit(p, L)
    const { y, B, C } = K
    const SA = '#d9cdb2'
    const CR = '#ece3cc'
    const SD = '#b9ab8f'
    const D = Math.max(16, p.d || 24)
    const PS = 6
    const pier = (D - PS) / 2
    for (const s of [-1, 1]) B(0, s * (PS / 2 + pier / 2), 9, pier, y - 0.3, 12.3, SA)
    B(0, 0, 9, PS, y + 7.5, 4.5, SA)
    for (const lx of [-4.55, 4.55]) K.arch(lx, PS, y + 5, 3, 0.2, SD, false, 0.7)
    // Almohadillado (juntas horizontales)
    for (let k = 0; k < 8; k++) B(4.52, 0, 0.1, D, y + 0.6 + k * 1.4, 0.12, SD)
    // Pilastras pareadas y columnas adosadas
    for (const s of [-1, 1])
      for (const o of [PS / 2 + 1.2, PS / 2 + 3.2]) {
        B(4.9, s * o, 0.8, 1.2, y, 0.8, SD)
        C(4.9, s * o, y + 0.8, 0.5, 10, CR)
        B(4.9, s * o, 1.2, 1.4, y + 10.8, 0.6, CR)
      }
    // Entablamento y friso
    B(4.8, 0, 1.6, D + 1, y + 11.4, 1.2, CR)
    B(4.9, 0, 1.8, D + 1.4, y + 12.6, 0.4, SD)
    // Frontón triangular escalonado
    for (let k = 0; k < 7; k++) B(4.7, 0, 1.2, (PS + 8) * (1 - k / 7), y + 13 + k * 0.6, 0.62, CR)
    // Escudo con águila dorada y trofeos sobre el ático
    B(5.4, 0, 0.3, 2.2, y + 13.4, 2.6, '#f2ead6')
    B(5.6, 0, 0.12, 1.6, y + 13.7, 2.0, GOLD)
    for (const s of [-1, 1]) {
      B(4.6, s * (D / 2 - 1.5), 2, 2, y + 13, 1.6, CR)
      C(4.6, s * (D / 2 - 1.5), y + 14.6, 0.6, 1.2, SD)
      C(4.6, s * (D / 2 - 1.5), y + 15.8, 0.9, 0.5, GOLD)
      K.cone(4.6, s * (D / 2 - 1.5), y + 16.3, 0.4, 1.4, GOLD, 6)
    }
    // Faroles a los lados del pasaje y piso empedrado
    for (const s of [-1, 1]) L.lamps.push({ ...K.T.W(5.8, s * (PS / 2 + 4.6)), y })
    L.paved.push({ ...K.T.box(0, 0, 9.2, PS, y - 0.6, 0.66), keep: true })
    // Techo de cobre verde sobre el cuerpo
    B(-0.5, 0, 8, D, y + 12, 0.6, '#6e9a87')
  },
  // Arco simple en muro de ladrillo con marco de piedra
  austroSecundario(p, L) {
    const K = gateKit(p, L)
    const { y, B } = K
    const D = Math.max(6, p.d || 8)
    const PS = 3
    const pier = (D - PS) / 2
    for (const s of [-1, 1]) B(0, s * (PS / 2 + pier / 2), 5, pier, y - 0.3, 6.5, '#b0624a')
    B(0, 0, 5, PS, y + 3.6, 2.6, '#b0624a')
    for (const lx of [-2.55, 2.55]) K.arch(lx, PS, y + 2.6, 1.5, 0.2, '#e3d8bd', false, 0.4)
    for (const s of [-1, 1]) B(2.6, s * (PS / 2 + 0.25), 0.25, 0.5, y, 2.7, '#e3d8bd')
    B(0, 0, 5.4, D + 0.4, y + 6.2, 0.4, '#e3d8bd')
    B(2.75, 0, 0.1, 0.7, y + 4.6, 0.9, GOLD)
  },
  // Reja de palacio dorada: grandes pilares con trofeos, dos hojas abiertas, corona sobre el arco de hierro
  parisPrincipal(p, L) {
    const K = gateKit(p, L)
    const { y, B, C } = K
    const D = Math.max(10, p.d || 18)
    const PZ = D / 2 - 1.3
    const IRON = '#1e2422'
    for (const s of [-1, 1]) {
      B(0, s * PZ, 2.9, 2.9, y - 0.5, 1.8, '#c8bea8')
      B(0, s * PZ, 2.5, 2.5, y + 1.3, 6.5, '#ddd4bf')
      for (let k = 0; k < 6; k++) B(0, s * PZ, 2.6, 2.6, y + 1.7 + k * 1.05, 0.12, '#c9bfaa')
      B(0, s * PZ, 3.1, 3.1, y + 7.8, 0.45, '#cfc5ae')
      // Trofeo: pedestal + figura dorada
      B(0, s * PZ, 1.8, 1.8, y + 8.25, 0.8, '#e2d9c5')
      C(0, s * PZ, y + 9.05, 0.6, 1.4, GOLD)
      C(0, s * PZ, y + 10.45, 0.35, 0.5, GOLD)
      K.cone(0, s * PZ, y + 10.95, 0.3, 0.8, GOLD, 6)
    }
    // Hojas abiertas hacia adentro (giran sobre los pilares)
    const leaf = (PZ - 1.4)
    for (const s of [-1, 1]) {
      const th = 1.25
      const hz = s * (PZ - 1.3)
      const n = Math.round(leaf / 0.22)
      for (let k = 0; k <= n; k++) {
        const t = (k / n) * leaf
        const lx = -Math.sin(th) * t
        const lz = hz - s * Math.cos(th) * t
        const tall = k % 2 ? 4.2 : 4.8
        B(lx, lz, 0.06, 0.06, y + 0.3, tall, IRON)
        K.cone(lx, lz, y + 0.3 + tall, 0.07, 0.3, GOLD, 4)
      }
      for (const by of [0.5, 2.4, 4.0]) B(-Math.sin(th) * leaf / 2, hz - s * Math.cos(th) * leaf / 2, 0.08, leaf, by + y, 0.1, by === 2.4 ? GOLD : IRON, s * (Math.PI / 2 - th))
    }
    // Arco de hierro con volutas y corona dorada sobre el pasaje
    K.arch(0, 2 * PZ - 2.4, y + 7.2, 1.6, 0.1, IRON, false, 0.18)
    B(0, 0, 0.1, 2 * PZ - 2.4, y + 7.2, 0.18, GOLD)
    C(0, 0, y + 8.8, 0.9, 0.5, GOLD)
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2
      K.cone(Math.cos(a) * 0.7, Math.sin(a) * 0.7, y + 9.3, 0.15, 0.6, GOLD, 4)
    }
    C(0, 0, y + 9.6, 0.25, 0.25, GOLD)
    // Faroles colgando de los pilares
    for (const s of [-1, 1]) L.lamps.push({ ...K.T.W(1.8, s * (PZ + 2)), y })
  },
  parisSecundario(p, L) {
    const K = gateKit(p, L)
    const { y, B } = K
    const D = Math.max(4, p.d || 6)
    const PZ = D / 2 - 0.7
    for (const s of [-1, 1]) {
      B(0, s * PZ, 1.4, 1.4, y - 0.5, 5.3, '#ddd4bf')
      B(0, s * PZ, 1.7, 1.7, y + 4.8, 0.3, '#cfc5ae')
      L.cyls.push({ ...K.T.W(0, s * PZ), y: y + 5.1, r: 0.45, h: 0.5, color: '#e8e0cd' })
      K.cone(0, s * PZ, y + 5.6, 0.2, 0.7, GOLD, 4)
    }
    const span = 2 * PZ - 1.4
    const n = Math.round(span / 0.2)
    for (let k = 0; k <= n; k++) {
      const lz = -span / 2 + (k / n) * span
      const tall = 3.2 + Math.cos((lz / span) * Math.PI) * 0.6
      B(0, lz, 0.05, 0.05, y + 0.2, tall, '#1e2422')
      K.cone(0, lz, y + 0.2 + tall, 0.06, 0.25, GOLD, 4)
    }
    for (const by of [0.4, 1.6, 2.8]) B(0, 0, 0.07, span, y + by, 0.08, by === 1.6 ? GOLD : '#1e2422')
  },
  // Pilares de hormigón, portón corredizo de chapa y caño, garita con barrera
  ochentaPrincipal(p, L) {
    const K = gateKit(p, L)
    const { y, B } = K
    const D = Math.max(8, p.d || 14)
    for (const s of [-1, 1]) B(0, s * (D / 2 - 0.5), 1, 1, y, 3.2, CONCRETE)
    const gl = D / 2 - 1
    B(0, -D / 2 + 1 + gl / 2, 0.15, gl, y + 0.2, 2.2, '#5e6a74')
    for (let k = 0; k < 8; k++) B(0.1, -D / 2 + 1 + (k + 0.5) * (gl / 8), 0.05, 0.08, y + 0.2, 2.2, '#47515a')
    B(0, D / 4, 0.15, gl, y + 0.2, 0.15, '#47515a')
    // Garita
    B(2.8, D / 2 + 1.6, 2.4, 2.4, y, 2.6, '#c9c2b2')
    B(2.8, D / 2 + 1.6, 2.8, 2.8, y + 2.6, 0.25, '#8a857b')
    B(4.02, D / 2 + 1.6, 0.05, 1.6, y + 1.1, 1, '#4a6a80')
    // Barrera roja y blanca
    B(1.5, D / 2 - 1.3, 0.4, 0.4, y, 1, '#e8e3d8')
    for (let k = 0; k < 6; k++) B(1.5, D / 2 - 1.8 - k * 1.0, 0.12, 1.0, y + 0.9, 0.12, k % 2 ? '#ffffff' : '#c0392b')
    L.signs.push({ ...K.T.W(0.6, D / 2 - 0.5), y: y + 2.4, ry: p.ry + Math.PI / 2, w: 0.9, h: 0.6, text: 'ENTRADA', bg: '#2f5a8a', fg: '#ffffff' })
  },
  ochentaSecundario(p, L) {
    const K = gateKit(p, L)
    const { y, B } = K
    const D = Math.max(3, p.d || 4)
    for (const s of [-1, 1]) B(0, s * (D / 2 - 0.3), 0.6, 0.6, y, 3, CONCRETE)
    B(0, 0, 0.6, D, y + 2.6, 0.4, CONCRETE)
    B(0, 0, 0.1, D - 1.4, y + 0.1, 2.3, '#6d7a84')
    B(0.07, 0.4, 0.05, 0.1, y + 1.1, 0.05, '#c9d1d6')
  },
  // Pilares de ladrillo con farolitos y reja negra de dos hojas
  noventaPrincipal(p, L) {
    const K = gateKit(p, L)
    const { y, B, C } = K
    const D = Math.max(6, p.d || 12)
    for (const s of [-1, 1]) {
      B(0, s * (D / 2 - 0.4), 0.8, 0.8, y, 2.6, '#8a4332')
      B(0, s * (D / 2 - 0.4), 0.95, 0.95, y + 2.6, 0.15, '#c9b9a0')
      C(0, s * (D / 2 - 0.4), y + 2.75, 0.2, 0.45, '#fff4d6')
    }
    const span = D - 1.6
    const n = Math.round(span / 0.16)
    for (let k = 0; k <= n; k++) B(0, -span / 2 + (k / n) * span, 0.04, 0.04, y + 0.1, 1.9, '#1c1c1c')
    for (const by of [0.2, 1.9]) B(0, 0, 0.06, span, y + by, 0.06, '#1c1c1c')
    B(0, 0, 0.08, 0.06, y + 0.1, 1.9, '#1c1c1c')
  },
  noventaSecundario(p, L) {
    const K = gateKit(p, L)
    const { y, B } = K
    const D = Math.max(3, p.d || 4)
    for (const s of [-1, 1]) B(0, s * (D / 2 - 0.4), 0.7, 0.8, y, 2.6, '#8a4332')
    B(0, 0, 0.7, D, y + 2.3, 0.3, '#8a4332')
    B(0, 0, 0.75, D + 0.1, y + 2.6, 0.1, '#c9b9a0')
    B(0, 0, 0.05, D - 1.6, y + 0.1, 2.1, '#2c2f33')
  },
  // Pórtico de acero, garita vidriada y barrera automática
  dosmilPrincipal(p, L) {
    const K = gateKit(p, L)
    const { y, B } = K
    const D = Math.max(8, p.d || 14)
    for (const s of [-1, 1]) B(0, s * (D / 2 - 0.3), 0.5, 0.5, y, 5, '#5c6670')
    B(0, 0, 1.2, D, y + 5, 0.6, '#5c6670')
    L.signs.push({ ...K.T.W(0.62, 0), y: y + 5.3, ry: p.ry + Math.PI / 2, w: Math.min(D * 0.6, 8), h: 0.45, text: (p.name || 'ACCESO').toUpperCase(), bg: '#1f2a33', fg: '#e8f1f7' })
    B(2.6, D / 2 + 1.5, 2.2, 2.2, y, 2.6, '#88aabb')
    B(2.6, D / 2 + 1.5, 2.6, 2.6, y + 2.6, 0.2, '#d5d9dc')
    B(1.4, D / 2 - 1, 0.35, 0.35, y, 1, '#e7c33a')
    B(1.4, D / 4 - 0.6, 0.1, D / 2 - 0.8, y + 0.95, 0.1, '#ffffff')
    B(1.4, -D / 4 + 0.6, 0.1, D / 2 - 0.8, y + 0.95, 0.1, '#ffffff')
    B(1.4, -D / 2 + 1, 0.35, 0.35, y, 1, '#e7c33a')
  },
  dosmilSecundario(p, L) {
    const K = gateKit(p, L)
    const { y, B } = K
    const D = Math.max(3, p.d || 4)
    for (const s of [-1, 1]) B(0, s * (D / 2 - 0.15), 0.3, 0.3, y, 2.8, '#5c6670')
    B(0, 0, 1.4, D, y + 2.8, 0.15, '#5c6670')
    B(0, -0.6, 0.04, 1.4, y, 2.4, '#9cc3d5')
    B(0, 0.6, 0.04, 1.4, y, 2.4, '#9cc3d5')
  },
  // Portón corredizo de listones de madera entre pilares de hormigón con luz
  actualPrincipal(p, L) {
    const K = gateKit(p, L)
    const { y, B } = K
    const D = Math.max(6, p.d || 12)
    for (const s of [-1, 1]) {
      B(0, s * (D / 2 - 0.3), 0.6, 0.6, y, 2.6, '#d6d3cc')
      B(0.32, s * (D / 2 - 0.3), 0.04, 0.3, y + 2.1, 0.08, '#fff4d6')
    }
    const span = D - 1
    const n = Math.round(span / 0.22)
    for (let k = 0; k < n; k++) B(0, -span / 2 + (k + 0.5) * (span / n), 0.08, 0.12, y + 0.1, 2.1, k % 3 ? '#8b4a2b' : '#7a3f24')
    B(0, 0, 0.1, span, y + 2.2, 0.08, '#2f3338')
    B(0, 0, 0.1, span, y + 0.08, 0.06, '#2f3338')
  },
  actualSecundario(p, L) {
    const K = gateKit(p, L)
    const { y, B } = K
    const D = Math.max(3, p.d || 4)
    for (const s of [-1, 1]) B(0, s * (D / 2 - 0.3), 0.6, 0.6, y, 2.6, '#d6d3cc')
    B(0, 0, 0.6, D, y + 2.3, 0.3, '#d6d3cc')
    B(0, 0, 0.06, D - 1.4, y + 0.05, 2.2, '#9a6b47')
    B(0.04, 0.5, 0.04, 0.04, y + 1.1, 0.5, '#2f3338')
  },
}

// ---------- Fuentes imperiales ----------
const MARBLE = '#ece7da'
const GOLDC = '#c9a33a'
const WATERF = '#5fa8d3'
const SPRAY = '#d4ebf4'

function fountainKit(p, L) {
  const T = placeFrame(p)
  const y = p.y
  const cyl = (lx, lz, by, r, h, color) => L.cyls.push({ ...T.W(lx, lz), y: by, r, h, color })
  const box = (lx, lz, w, d, by, h, color, ry = 0) => L.boxes.push({ ...T.box(lx, lz, w, d, by, h, color), ry: p.ry + ry })
  // Figura humana estilizada (de pie, con un brazo en alto) mirando hacia "a" (radianes, en el plano local)
  const figure = (lx, lz, by, s, color, a = 0) => {
    const f = (dx, dz) => [lx + dx * Math.cos(a) + dz * Math.sin(a), lz - dx * Math.sin(a) + dz * Math.cos(a)]
    box(...f(0, 0), 0.55 * s, 0.35 * s, by, 0.9 * s, color, a)
    box(...f(0, 0), 0.7 * s, 0.42 * s, by + 0.9 * s, 0.75 * s, color, a)
    cyl(...f(0, 0), by + 1.65 * s, 0.17 * s, 0.32 * s, color)
    box(...f(0.42 * s, 0), 0.14 * s, 0.14 * s, by + 1.35 * s, 0.85 * s, color, a)
    box(...f(-0.42 * s, 0.1 * s), 0.14 * s, 0.14 * s, by + 0.95 * s, 0.55 * s, color, a)
  }
  // Chorro en arco: de (ax,az,ay) a (bx,bz,by) con altura extra h
  const jet = (ax, az, ay, bx, bz, by, h, r = 0.12) => {
    const n = 9
    for (let k = 0; k <= n; k++) {
      const t = k / n
      cyl(ax + (bx - ax) * t, az + (bz - az) * t, ay + (by - ay) * t + 4 * h * t * (1 - t), r * (1 - t * 0.4), 0.28, SPRAY)
    }
  }
  // Tazza: platillo con borde, agua y cortina de agua que cae
  const tazza = (lx, lz, by, r, fall) => {
    cyl(lx, lz, by - 0.5, r * 0.35, 0.5, MARBLE)
    cyl(lx, lz, by, r, 0.45, MARBLE)
    cyl(lx, lz, by + 0.1, r - 0.25, 0.4, WATERF)
    cyl(lx, lz, by - fall, r - 0.05, fall, SPRAY)
  }
  return { T, y, cyl, box, figure, jet, tazza }
}

const IMPERIAL_FOUNTAINS = {
  // Gran estanque redondo con balaustrada, fuente de tres tazas, estatuas doradas y chorros en arco
  imperial(rnd, p, L, id) {
    const K = fountainKit(p, L)
    const { y, cyl, box } = K
    plinthPlaza(L, K.T, p, 40, '#d6cfbf')
    const R = 15
    cyl(0, 0, y + 0.15, R, 1.1, MARBLE)
    cyl(0, 0, y + 0.2, R - 0.6, 1, WATERF)
    // Balaustrada sobre el borde
    const nb = 72
    for (let k = 0; k < nb; k++) {
      const a = (k / nb) * Math.PI * 2
      if (k % 18 === 0) {
        box(Math.cos(a) * (R - 0.3), Math.sin(a) * (R - 0.3), 0.8, 0.8, y + 1.25, 1.3, MARBLE)
        K.cyl(Math.cos(a) * (R - 0.3), Math.sin(a) * (R - 0.3), y + 2.55, 0.32, 0.5, GOLDC)
      } else K.cyl(Math.cos(a) * (R - 0.3), Math.sin(a) * (R - 0.3), y + 1.25, 0.12, 0.85, MARBLE)
    }
    for (let k = 0; k < 36; k++) {
      const a = ((k + 0.5) / 36) * Math.PI * 2
      box(Math.cos(a) * (R - 0.3), Math.sin(a) * (R - 0.3), 0.35, 2.66, y + 2.1, 0.18, MARBLE, -a)
    }
    // Pedestal central con 4 grupos de estatuas y las tres tazas
    cyl(0, 0, y + 0.2, 4.2, 2.6, '#d8d0bf')
    cyl(0, 0, y + 2.8, 4.5, 0.3, MARBLE)
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4
      const x = Math.cos(a) * 5.6
      const z = Math.sin(a) * 5.6
      box(x, z, 2.2, 2.2, y + 0.2, 1.6, '#d8d0bf', -a)
      K.figure(x, z, y + 1.8, 1.5, k % 2 ? GOLDC : MARBLE, Math.atan2(x, z))
      K.jet(x * 0.95, z * 0.95, y + 2.2, x * 1.9, z * 1.9, y + 1.1, 1.6)
    }
    cyl(0, 0, y + 3.1, 1.1, 2.4, MARBLE)
    K.tazza(0, 0, y + 5.5, 6.2, 4.3)
    cyl(0, 0, y + 5.9, 0.8, 2.6, MARBLE)
    K.tazza(0, 0, y + 8.5, 4, 2.6)
    cyl(0, 0, y + 8.9, 0.6, 2, MARBLE)
    K.tazza(0, 0, y + 10.9, 2.2, 1.9)
    cyl(0, 0, y + 11.3, 0.5, 0.8, GOLDC)
    K.figure(0, 0, y + 12.1, 1.3, GOLDC, 0)
    // Chorros desde el borde hacia el centro
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2
      K.jet(Math.cos(a) * (R - 1.2), Math.sin(a) * (R - 1.2), y + 1.2, Math.cos(a) * 7.5, Math.sin(a) * 7.5, y + 1.2, 2.4)
    }
    for (const [lx, lz] of [[-18, -18], [18, -18], [-18, 18], [18, 18]]) L.lamps.push({ ...K.T.W(lx, lz), y: y + 0.15 })
    addPlaceMeta(L, id, p, K.T, 34, 34, 15)
  },

  // Estanque cuadrado, montaña de rocas con obelisco de remate dorado y cuatro estatuas recostadas
  imperialObelisco(rnd, p, L, id) {
    const K = fountainKit(p, L)
    const { y, cyl, box } = K
    plinthPlaza(L, K.T, p, 34, '#d6cfbf')
    const S = 26
    for (const [lx, lz, w, d] of [[0, -S / 2, S + 1, 1], [0, S / 2, S + 1, 1], [-S / 2, 0, 1, S], [S / 2, 0, 1, S]]) box(lx, lz, w, d, y + 0.15, 1.1, MARBLE)
    box(0, 0, S - 0.6, S - 0.6, y + 0.15, 0.95, WATERF)
    // Rocas
    for (let k = 0; k < 26; k++) {
      const a = rnd() * Math.PI * 2
      const r = rnd() * 4.5
      const h = 1.5 + rnd() * (6 - r)
      box(Math.cos(a) * r, Math.sin(a) * r, 1.8 + rnd() * 2, 1.8 + rnd() * 2, y + 0.3, h, pick(rnd, ['#a39a8a', '#958c7c', '#b0a796']), rnd() * 3)
    }
    // Obelisco
    box(0, 0, 3, 3, y + 6, 1.4, MARBLE)
    const H = 15
    for (let k = 0; k < 10; k++) box(0, 0, 2 - k * 0.08, 2 - k * 0.08, y + 7.4 + (H * k) / 10, H / 10 + 0.02, k % 3 ? '#c8b9a2' : '#d3c5ae')
    L.roofs.push(K.T.box(0, 0, 1.2, 1.2, y + 7.4 + H, 1.6, GOLDC))
    cyl(0, 0, y + 9 + H, 0.35, 0.6, GOLDC)
    // Estatuas recostadas en las 4 esquinas de la roca, con chorros
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4
      const x = Math.cos(a) * 5.2
      const z = Math.sin(a) * 5.2
      box(x, z, 2.8, 1.1, y + 2.2, 0.9, MARBLE, -a)
      box(x - Math.cos(a) * 1.1, z - Math.sin(a) * 1.1, 0.8, 0.9, y + 2.2, 1.7, MARBLE, -a)
      cyl(x - Math.cos(a) * 1.1, z - Math.sin(a) * 1.1, y + 3.9, 0.3, 0.55, MARBLE)
      K.jet(x, z, y + 2.4, x * 2.1, z * 2.1, y + 1.1, 1.8, 0.18)
      // Estatuas doradas en las esquinas del estanque
      box(Math.cos(a) * 17.5, Math.sin(a) * 17.5, 1.6, 1.6, y + 0.15, 2.2, MARBLE, -a)
      K.figure(Math.cos(a) * 17.5, Math.sin(a) * 17.5, y + 2.35, 1.2, GOLDC, Math.atan2(-Math.cos(a), -Math.sin(a)))
    }
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2
      K.jet(Math.cos(a) * 3, Math.sin(a) * 3, y + 4.5, Math.cos(a) * 10, Math.sin(a) * 10, y + 1.1, 2.6, 0.16)
    }
    addPlaceMeta(L, id, p, K.T, 30, 30, 26)
  },

  // Fachada palaciega con columnas, nicho y estatua dorada; tres estanques escalonados en cascada
  imperialCascada(rnd, p, L, id) {
    const K = fountainKit(p, L)
    const { y, cyl, box } = K
    plinthPlaza(L, K.T, p, 46, '#d6cfbf')
    const FZ = -12
    const CREAM = '#efe6cf'
    box(0, FZ, 42, 6, y, 21, CREAM)
    box(0, FZ + 0.4, 43, 6.6, y + 21, 1, '#e3d8bd')
    box(0, FZ, 16, 5, y + 22, 3.6, CREAM)
    L.roofs.push(K.T.box(0, FZ + 0.5, 16, 4, y + 25.6, 2.2, '#e3d8bd'))
    // Columnas gigantes y nicho central
    for (const lx of [-17, -12, -5, 5, 12, 17]) {
      cyl(lx, FZ + 3.4, y + 1.5, 0.8, 18, MARBLE)
      cyl(lx, FZ + 3.4, y + 19.5, 1.05, 0.9, MARBLE)
    }
    box(0, FZ + 3.05, 7, 0.2, y + 3, 15, '#9c9483')
    box(0, FZ + 3.2, 8.6, 0.4, y + 18, 1, MARBLE)
    // Estatuas sobre el ático
    for (const lx of [-18, -12, -6, 6, 12, 18]) K.figure(lx, FZ + 2, y + 22, 1.4, MARBLE, 0)
    K.figure(0, FZ + 3.5, y + 22.2, 1.6, GOLDC, 0)
    // Estatua dorada en el nicho sobre un carro de rocas
    box(0, FZ + 4.5, 7, 3, y + 3.3, 2.4, '#a39a8a')
    K.figure(0, FZ + 4.5, y + 5.7, 2.6, GOLDC, 0)
    // Estanques escalonados con cortinas de agua
    box(0, FZ + 5.8, 30, 4, y + 3.3, 0.9, MARBLE)
    box(0, FZ + 5.8, 29.2, 3.4, y + 3.45, 0.85, WATERF)
    box(0, FZ + 7.85, 29, 0.25, y + 1.3, 2.9, SPRAY)
    box(0, FZ + 10, 36, 4.4, y + 0.15, 2, MARBLE)
    box(0, FZ + 10, 35.2, 3.8, y + 0.3, 1.9, WATERF)
    box(0, FZ + 12.25, 35, 0.25, y + 0.15, 2.1, SPRAY)
    box(0, FZ + 20, 44, 15.6, y + 0.15, 0.9, MARBLE)
    box(0, FZ + 20, 43, 14.6, y + 0.2, 0.85, WATERF)
    // Rocas, tritones y chorros cruzados en el estanque grande
    for (let k = 0; k < 14; k++) box(range(rnd, -16, 16), FZ + 13 + rnd() * 2, 2 + rnd() * 2, 1.5 + rnd(), y + 0.3, 1 + rnd() * 1.6, pick(rnd, ['#a39a8a', '#958c7c']), rnd() * 2)
    for (const sd of [-1, 1]) {
      K.figure(sd * 9, FZ + 15, y + 1, 1.7, MARBLE, 0)
      K.figure(sd * 16, FZ + 21, y + 1, 1.4, GOLDC, sd * 0.6)
      for (let k = 0; k < 3; k++) K.jet(sd * (6 + k * 5), FZ + 25, y + 1, sd * (2 + k * 5), FZ + 16, y + 1, 2.2)
    }
    for (let x = -21; x <= 21; x += 1.2) cyl(x, FZ + 27.8, y + 1.05, 0.12, 0.85, MARBLE)
    box(0, FZ + 27.8, 43, 0.4, y + 1.9, 0.2, MARBLE)
    addPlaceMeta(L, id, p, K.T, 44, 32, 26)
  },
}

const MONUMENTS = {
  obelisco(rnd, p, L, id) {
    const T = placeFrame(p)
    const y = p.y
    const e = p.variant || 'austro'
    if (e === 'buenosaires') {
      // Obelisco de Buenos Aires (1936): 67,5 m, base de 6,8 m que se afina a 3,5 m, punta piramidal,
      // ventanita arriba, sobre una plaza de baldosas con canteros de pasto y faroles alrededor
      plinthPlaza(L, T, p, 28, '#cfc8b8')
      for (const [gx, gz, gw, gd] of [[-8.5, 0, 7, 22], [8.5, 0, 7, 22], [0, -8.5, 10, 5], [0, 8.5, 10, 5]]) {
        L.boxes.push(T.box(gx, gz, gw, gd, y + 0.15, 0.25, '#5f8f43'))
        L.boxes.push(T.box(gx, gz, gw + 0.3, gd + 0.3, y + 0.15, 0.18, '#a9a294'))
      }
      L.boxes.push(T.box(0, 0, 9, 9, y + 0.15, 0.35, '#bdb5a4'))
      L.boxes.push(T.box(0, 0, 7.6, 7.6, y + 0.5, 0.35, '#c9c1b0'))
      const H = 63.5
      const n = 40
      for (let k = 0; k < n; k++) {
        const t = k / n
        const w = 6.8 + (3.5 - 6.8) * (t + 0.5 / n)
        L.boxes.push(T.box(0, 0, w, w, y + 0.85 + H * t, H / n + 0.02, k % 8 === 0 ? '#e9e5da' : '#f1ede3'))
      }
      // Puerta de servicio abajo y ventanita arriba (en los cuatro lados la ventana está solo al frente)
      L.boxes.push(T.box(0, 3.42, 1.1, 0.08, y + 0.85, 2, '#55524b'))
      L.boxes.push(T.box(0, 1.82, 0.7, 0.08, y + 61.2, 1, '#2f3338'))
      L.roofs.push(T.box(0, 0, 3.5, 3.5, y + 0.85 + H, 4, '#f1ede3'))
      // Inscripciones (placas oscuras) en la base
      for (const [ix, iz, iw, id_] of [[0, 3.42, 4, 0.06], [0, -3.42, 4, 0.06], [3.42, 0, 0.06, 4], [-3.42, 0, 0.06, 4]]) L.boxes.push(T.box(ix, iz, iw, id_, y + 4, 1.4, '#9e978a'))
      for (const [lx, lz] of [[-12.5, -12.5], [12.5, -12.5], [-12.5, 12.5], [12.5, 12.5], [0, -13], [0, 13]]) L.lamps.push({ ...T.W(lx, lz), y: y + 0.15 })
      for (const [bx, bz] of [[-8.5, -11.5], [8.5, -11.5], [-8.5, 11.5], [8.5, 11.5]]) L.trees.push({ ...T.W(bx, bz), y: y + 0.4, s: 0.9, kind: 'redondo', color: '#4f7f38' })
      addPlaceMeta(L, id, p, T, 14, 14, 70)
      return
    }
    plinthPlaza(L, T, p, 10)
    if (e === 'austro') {
      // Columna barroca con estatuas y remate dorado (como la columna mariana)
      L.boxes.push(T.box(0, 0, 6.5, 6.5, y + 0.15, 1, STONE))
      L.boxes.push(T.box(0, 0, 5, 5, y + 1.15, 2.6, '#d6c9ab'))
      for (const [lx, lz] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) {
        L.boxes.push(T.box(lx, lz, 0.9, 0.9, y + 1.15, 1.2, STONE))
        L.boxes.push(T.box(lx, lz, 0.55, 0.45, y + 2.35, 1.5, '#b9ab8c'))
      }
      taper(L, T, y + 3.75, 18, 2.2, 1.1, STONE)
      L.boxes.push(T.box(0, 0, 1.6, 1.6, y + 21.75, 0.5, STONE))
      L.boxes.push(T.box(0, 0, 0.7, 0.5, y + 22.25, 2.2, GOLD))
      L.boxes.push(T.box(0, 0, 1.4, 0.12, y + 24, 0.12, GOLD))
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2
        L.boxes.push(T.box(Math.cos(a) * 4.6, Math.sin(a) * 4.6, 0.12, 0.12, y + 0.15, 1.1, '#2b2e33'))
      }
    } else if (e === 'ochenta') {
      // Obelisco de hormigón blanco, con placa
      L.boxes.push(T.box(0, 0, 7, 7, y + 0.15, 0.8, CONCRETE))
      taper(L, T, y + 0.95, 28, 3.4, 2.1, '#e7e4dc', 6)
      L.roofs.push(T.box(0, 0, 2.3, 2.3, y + 28.95, 2.6, '#e7e4dc'))
      L.boxes.push(T.box(0, 1.8, 1.6, 0.1, y + 2.2, 1, '#6d6a63'))
      for (const lz of [-3.4, 3.4]) L.boxes.push(T.box(0, lz, 7, 0.4, y + 0.15, 0.5, '#8b877f'))
    } else {
      // Aguja de acero y vidrio iluminada
      L.boxes.push(T.box(0, 0, 8, 8, y + 0.15, 0.3, '#3b3f44'))
      for (let k = 0; k < 10; k++) {
        const t = k / 10
        L.boxes.push({ ...T.box(0, 0, 2.6 - t * 2, 2.6 - t * 2, y + 0.45 + k * 3.2, 3.21, k % 2 ? STEEL : GLASS), ry: p.ry + t * 0.8 })
      }
      L.boxes.push(T.box(0, 0, 0.15, 0.15, y + 32.4, 6, '#e0e0e0'))
      L.lamps.push({ ...T.W(0, 0), y: y + 33.5, bare: true })
    }
    addPlaceMeta(L, id, p, T, 8, 8, 25)
  },

  torre(rnd, p, L, id) {
    const T = placeFrame(p)
    const y = p.y
    const e = p.variant || 'austro'
    plinthPlaza(L, T, p, 16)
    if (e === 'austro') {
      // Torre gótica de piedra oscura con techo de pizarra (estilo Torre de la Pólvora)
      const dark = '#5f574c'
      L.towers.push(T.box(0, 0, 11, 11, y + 0.15, 32, '#6d6458'))
      for (let k = 1; k < 4; k++) L.boxes.push(T.box(0, 0, 11.4, 11.4, y + k * 8, 0.5, dark))
      L.boxes.push(T.box(0, 5.6, 4, 0.4, y + 0.15, 6.5, '#3a2f26'))
      L.cyls.push({ ...T.W(0, 5.65), y: y + 22, r: 1.6, h: 0.3, color: GOLD })
      for (const [lx, lz] of [[-5.2, -5.2], [5.2, -5.2], [-5.2, 5.2], [5.2, 5.2]]) {
        L.boxes.push(T.box(lx, lz, 1.4, 1.4, y + 30, 4, '#6d6458'))
        L.roofs.push(T.box(lx, lz, 1.8, 1.8, y + 34, 4, '#2f3a42'))
      }
      L.roofs.push(T.box(0, 0, 11.6, 11.6, y + 32.15, 16, '#2f3a42'))
      L.boxes.push(T.box(0, 0, 0.3, 0.3, y + 48, 3, GOLD))
    } else if (e === 'ochenta') {
      // Torre de televisión de hormigón con cápsulas (como Žižkov)
      for (const [lx, lz, r] of [[0, 0, 2.4], [-3.2, 2, 1.7], [3.2, 2, 1.7]]) L.cyls.push({ ...T.W(lx, lz), y: y + 0.15, r, h: 110, color: '#b9b6ae' })
      for (const [hh, s] of [[62, 9], [70, 10], [78, 7]]) {
        L.cyls.push({ ...T.W(0, 0.6), y: y + hh, r: s / 2, h: 6, color: '#d8d6d0' })
        L.cyls.push({ ...T.W(0, 0.6), y: y + hh + 2, r: s / 2 + 0.05, h: 1.2, color: '#3e4a56' })
      }
      L.boxes.push(T.box(0, 0, 0.5, 0.5, y + 110, 24, '#d0d0d0'))
      for (let k = 0; k < 6; k++) L.boxes.push(T.box(0, 0, 0.9, 0.9, y + 112 + k * 4, 0.4, k % 2 ? '#e53935' : '#ffffff'))
    } else {
      // Mirador de vidrio que gira al subir
      for (let k = 0; k < 18; k++) {
        L.towers.push({ ...T.box(0, 0, 9 - k * 0.15, 9 - k * 0.15, y + 0.15 + k * 3.4, 3.41, k % 3 ? GLASS : '#dfe7ec'), ry: p.ry + k * 0.07 })
      }
      L.boxes.push({ ...T.box(0, 0, 13, 13, y + 61.4, 0.6, '#e8eef2'), ry: p.ry + 1.26 })
      L.boxes.push({ ...T.box(0, 0, 12.4, 12.4, y + 62, 1.1, '#9fd3f0'), ry: p.ry + 1.26 })
      L.boxes.push(T.box(0, 0, 0.2, 0.2, y + 63.1, 10, '#e0e0e0'))
    }
    addPlaceMeta(L, id, p, T, 12, 12, 40)
  },

  puerta(rnd, p0, L, id) {
    if (GATES[p0.variant]) {
      // Sobre una calle o un puente: apoya en el piso de la calle (en un puente con lomo, más arriba) y sin foso ni barbacana
      const r = roadUnder(L, p0.x, p0.z)
      const p = r ? { ...p0, y: Math.max(p0.y, r.y), onRoad: true, gy: p0.y } : p0
      GATES[p.variant](p, L)
      if (r && p.y - p0.y > 0.4) {
        // Machones que bajan hasta el suelo o el agua debajo de cada lado
        const K = gateKit(p, L)
        const D = sizeOf(p).d
        const top = p.y
        const bot = Math.min(p0.y, WATER_Y) - 1.5
        for (const sd of [-1, 1]) K.B(0, sd * (D / 2 - 2.5), Math.min(8, sizeOf(p).w), 5, bot, top - bot, '#8a8478')
      }
      const S = sizeOf(p)
      L.hits.push({ id, x: p.x, y: p.y, z: p.z, w: S.w, d: S.d, h: S.h, ry: p.ry })
      return
    }
    const p = p0
    // Cruza la calle: los pilares quedan en las veredas (a lo largo de "z")
    const T = placeFrame(p)
    const y = p.y
    const e = p.variant || 'austro'
    const d = p.d || 22
    const span = 14
    const pier = (d - span) / 2
    const pz = span / 2 + pier / 2
    if (e === 'austro') {
      for (const s of [-1, 1]) {
        L.towers.push(T.box(0, s * pz, 8, pier, y, 16, '#7a6f60'))
        L.roofs.push(T.box(0, s * pz, 8.4, pier + 0.4, y + 16, 7, '#2f3a42'))
        L.boxes.push(T.box(0, s * pz, 8.3, pier + 0.3, y + 5, 0.5, '#5f574c'))
      }
      L.towers.push(T.box(0, 0, 8, span, y + 10, 6, '#7a6f60'))
      archOver(L, T, y + 6.5, span, 3.5, 0.6, 8.1, '#5f574c')
      L.boxes.push(T.box(0, 0, 8.4, span + 0.4, y + 16, 0.6, '#5f574c'))
      L.roofs.push(T.box(0, 0, 8.6, span, y + 16.6, 6, '#2f3a42'))
      L.cyls.push({ ...T.W(4.05, 0), y: y + 12.5, r: 1.1, h: 0.2, color: GOLD })
    } else if (e === 'ochenta') {
      // Pórtico brutalista de hormigón
      for (const s of [-1, 1]) L.boxes.push(T.box(0, s * pz, 6, pier, y, 12, CONCRETE))
      L.boxes.push(T.box(0, 0, 7, d + 1, y + 12, 3, '#b5b1a8'))
      for (let k = 0; k < 6; k++) L.boxes.push(T.box(3.55, -d / 2 + 2 + k * (d - 4) / 5, 0.2, 1.2, y + 12.4, 2.2, '#8b877f'))
      L.signs.push({ ...T.W(3.6, 0), y: y + 13.5, ry: p.ry + Math.PI / 2, w: Math.min(d * 0.6, 12), h: 1.2, text: (p.name || 'BIENVENIDOS').toUpperCase(), bg: '#3e4a56', fg: '#ffffff' })
    } else {
      // Arco de acero liviano
      for (const s of [-1, 1]) L.boxes.push(T.box(0, s * (d / 2 - 1), 1.2, 2, y, 1, '#3b3f44'))
      archOver(L, T, y + 0.8, d - 2, 17, 0.8, 1.2, STEEL)
      archOver(L, T, y + 1.2, d - 4, 15.5, 0.25, 1.4, GLASS)
      L.lamps.push({ ...T.W(0, 0), y: y + 11.6, bare: true })
    }
    addPlaceMeta(L, id, p, T, 8, d, 16)
  },

  estatua(rnd, p, L, id) {
    const T = placeFrame(p)
    const y = p.y
    const e = p.variant || 'austro'
    plinthPlaza(L, T, p, 12)
    const B = (lx, lz, bw, bd, by, bh, c, ry = 0) => L.boxes.push({ ...T.box(lx, lz, bw, bd, y + by, bh, c), ry: p.ry + ry })
    if (e === 'austro') {
      // Estatua ecuestre de bronce sobre pedestal (como San Wenceslao)
      B(0, 0, 4.4, 7, 0.15, 0.8, STONE)
      B(0, 0, 3.4, 6, 0.95, 3.6, '#d6c9ab')
      B(0, 0, 3.8, 6.4, 4.55, 0.4, STONE)
      // Caballo
      B(0, 0, 1.3, 3.4, 6.4, 1.5, BRONZE)
      for (const [lx, lz] of [[-0.45, -1.3], [0.45, -1.3], [-0.45, 1.2], [0.45, 1.2]]) B(lx, lz, 0.3, 0.3, 4.95, 1.5, BRONZE)
      B(0, 1.9, 0.7, 1.4, 7.3, 0.8, BRONZE, 0)
      B(0, 2.4, 0.55, 0.9, 7.9, 0.9, BRONZE)
      B(0, -1.9, 0.25, 0.6, 6.4, 1.2, BRONZE)
      // Jinete con lanza
      B(0, 0.1, 0.9, 0.7, 7.9, 1.6, BRONZE)
      B(0, 0.1, 0.5, 0.5, 9.5, 0.55, BRONZE)
      B(0.6, 0.6, 0.12, 0.12, 7.4, 4.5, BRONZE)
      B(0.6, 0.6, 0.6, 0.06, 11.4, 0.5, GOLD)
    } else if (e === 'ochenta') {
      // Escultura abstracta de hormigón: bloques apilados y girados
      B(0, 0, 6, 6, 0.15, 0.6, CONCRETE)
      for (let k = 0; k < 5; k++) B(0, 0, 3.6 - k * 0.35, 1.4, 0.75 + k * 1.5, 1.5, k % 2 ? '#bdb8ae' : '#9e9a92', k * 0.45)
      B(0, 3, 2.2, 0.15, 0.75, 0.8, '#6d6a63')
    } else {
      // Escultura de acero brillante: cinta que gira
      B(0, 0, 7, 7, 0.15, 0.2, '#2f3236')
      for (let k = 0; k < 14; k++) {
        const a = k * 0.45
        B(Math.cos(a) * 1.6, Math.sin(a) * 1.6, 2.4, 0.5, 0.35 + k * 0.65, 0.66, k % 2 ? STEEL : '#e9eef1', a)
      }
      L.lamps.push({ ...T.W(3, 3), y: y - 4.5, bare: true })
    }
    addPlaceMeta(L, id, p, T, 7, 7, 10)
  },

  fuente(rnd, p, L, id) {
    if (IMPERIAL_FOUNTAINS[p.variant]) return IMPERIAL_FOUNTAINS[p.variant](rnd, p, L, id)
    const T = placeFrame(p)
    const y = p.y
    const e = p.variant || 'austro'
    const W = '#5fa8d3'
    plinthPlaza(L, T, p, 14)
    const q = T.W(0, 0)
    if (e === 'austro') {
      L.cyls.push({ ...q, y: y + 0.15, r: 5, h: 0.9, color: STONE })
      L.cyls.push({ ...q, y: y + 0.2, r: 4.5, h: 0.9, color: W })
      L.cyls.push({ ...q, y: y + 1, r: 0.8, h: 2.4, color: STONE })
      L.cyls.push({ ...q, y: y + 3.4, r: 2, h: 0.4, color: STONE })
      L.cyls.push({ ...q, y: y + 3.5, r: 1.7, h: 0.35, color: W })
      L.cyls.push({ ...q, y: y + 3.8, r: 0.4, h: 1.8, color: STONE })
      L.boxes.push(T.box(0, 0, 0.5, 0.5, y + 5.6, 1.2, BRONZE))
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2
        L.cyls.push({ ...T.W(Math.cos(a) * 1.9, Math.sin(a) * 1.9), y: y + 1.1, r: 0.12, h: 2.3, color: '#cfe8f7' })
      }
    } else if (e === 'ochenta') {
      L.boxes.push(T.box(0, 0, 10, 10, y + 0.15, 0.7, CONCRETE))
      L.boxes.push(T.box(0, 0, 9, 9, y + 0.2, 0.7, W))
      for (const [lx, lz, hh] of [[-2, -2, 2.5], [2, -2, 1.5], [-2, 2, 1], [2, 2, 3], [0, 0, 4]]) L.boxes.push(T.box(lx, lz, 1.6, 1.6, y + 0.15, hh, '#b5b1a8'))
    } else {
      // Fuente seca a ras del piso con chorros
      L.boxes.push(T.box(0, 0, 12, 12, y + 0.15, 0.05, '#4a4f55'))
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
        const hh = 0.8 + ((i + j + 4) % 3) * 0.7
        L.cyls.push({ ...T.W(i * 2.2, j * 2.2), y: y + 0.2, r: 0.12, h: hh, color: '#d6ecf8' })
      }
      L.lamps.push({ ...T.W(5.5, 5.5), y })
    }
    addPlaceMeta(L, id, p, T, 10, 10, 6)
  },
}

// ---------- Vialidad ----------
const SIGNS = {
  pare: { text: 'PARE', bg: '#c62828', fg: '#ffffff', w: 0.75, h: 0.75 },
  ceda: { text: 'CEDA', bg: '#ffffff', fg: '#c62828', w: 0.8, h: 0.7 },
  velocidad: { text: '40', bg: '#ffffff', fg: '#111111', w: 0.7, h: 0.7, ring: '#c62828' },
  noEstacionar: { text: 'E', bg: '#1e4f9a', fg: '#ffffff', w: 0.7, h: 0.7, ring: '#c62828' },
  unico: { text: '→ ÚNICO', bg: '#111111', fg: '#ffffff', w: 1.1, h: 0.4 },
  contramano: { text: '—', bg: '#c62828', fg: '#ffffff', w: 0.75, h: 0.75 },
  prohibido: { text: '', bg: '#ffffff', fg: '#c62828', w: 0.75, h: 0.75, ring: '#c62828' },
  peatonal: { text: 'PEATONES', bg: '#1e4f9a', fg: '#ffffff', w: 0.8, h: 0.8 },
  escuela: { text: 'ESCUELA', bg: '#fbc02d', fg: '#111111', w: 0.8, h: 0.8 },
}
const POST = '#5f6368'

// Semáforos por época: austrohúngara (hierro verde con visera y remate dorado), 80 (caja amarilla),
// 2026 (negro con marco blanco y LED), original (negro simple)
const TL = {
  austro: { pole: '#2f4a3a', head: '#2f4a3a', visor: true, base: '#3b5a48', arm: 0 },
  ochenta: { pole: '#8a8f94', head: '#d9a400', visor: false, base: '#7a7f85', arm: 2.4 },
  actual: { pole: '#3a3f45', head: '#17191b', back: '#f2f2f2', base: '#5a5f65', arm: 3.6 },
  original: { pole: '#2b2e33', head: '#1f2226', base: '#7a7f85', arm: 3.2 },
}
const tlStyle = (era) => TL[era] || TL.original

// Eje de un semáforo (0 = norte-sur, 1 = este-oeste) según hacia dónde mira
export const signalAxis = (ry) => Math.round((((ry % Math.PI) + Math.PI) % Math.PI) / (Math.PI / 2)) % 2

function trafficHead(L, x, y, z, ry, small = false, era, oneSide = false) {
  const S = tlStyle(era)
  const s = small ? 0.7 : 1
  if (S.back) L.boxes.push({ x, y: y - 0.12 * s, z, w: 0.8 * s, d: 0.08, h: 1.5 * s, ry, color: S.back })
  L.boxes.push({ x, y, z, w: 0.45 * s, d: 0.4 * s, h: 1.25 * s, ry, color: S.head })
  ;['#e53935', '#fbc02d', '#43a047'].forEach((c, i) => {
    if (small && i === 1) return
    for (const sd of oneSide ? [1] : [1, -1]) {
      const ox = Math.sin(ry) * 0.21 * s * sd
      const oz = Math.cos(ry) * 0.21 * s * sd
      L.signals.push({ x: x + ox, y: y + (1.0 - i * 0.38) * s, z: z + oz, w: 0.26 * s, h: 0.24 * s, ry, slot: i, axis: signalAxis(ry) })
      // Viseras sobre cada luz
      if (S.visor) L.boxes.push({ x: x + ox * 1.5, y: y + (1.2 - i * 0.38) * s, z: z + oz * 1.5, w: 0.3 * s, d: 0.16, h: 0.04, ry, color: S.head })
    }
  })
  if (era === 'austro') L.boxes.push({ x, y: y + 1.25 * s, z, w: 0.3 * s, d: 0.3 * s, h: 0.25, ry, color: '#c9a23a' })
}

// Poste de semáforo con base; si la época lleva brazo, el brazo va hacia (ax, az)
function trafficPost(L, x, y, z, ry, ax, az, era, h = 4.6) {
  const S = tlStyle(era)
  L.boxes.push({ x, y, z, w: 0.55, d: 0.55, h: era === 'austro' ? 0.6 : 0.25, ry, color: S.base })
  if (era === 'austro') {
    L.boxes.push({ x, y: y + 0.6, z, w: 0.38, d: 0.38, h: 0.3, ry, color: S.pole })
    L.boxes.push({ x, y: y + 2.2, z, w: 0.3, d: 0.3, h: 0.12, ry, color: '#c9a23a' })
  }
  L.boxes.push({ x, y, z, w: 0.24, d: 0.24, h, ry, color: S.pole })
  const armRy = Math.atan2(ax, az) + Math.PI / 2
  if (S.arm) L.boxes.push({ x: x + ax * S.arm / 2, y: y + h - 0.25, z: z + az * S.arm / 2, w: S.arm + 0.2, d: 0.16, h: 0.16, ry: armRy, color: S.pole })
  return S.arm
}

const ROADWORKS = {
  // Baranda de hierro a lo largo (local z): postes cada ~2 m y dos travesaños
  baranda(rnd, p, L, id) {
    if (p.pts?.length > 1) {
      // Sigue la curva de la calle: un tramo recto por cada par de puntos
      for (let i = 0; i < p.pts.length - 1; i++) {
        const A = p.pts[i]
        const B = p.pts[i + 1]
        const l = Math.hypot(B.x - A.x, B.z - A.z)
        if (l < 0.05) continue
        ROADWORKS.baranda(rnd, { ...p, pts: null, x: (A.x + B.x) / 2, z: (A.z + B.z) / 2, ry: Math.atan2(B.x - A.x, B.z - A.z), d: l + 0.06 }, L, id)
      }
      return
    }
    // Un portón metido en la baranda la corta: se dibuja solo lo que queda afuera
    if (GATE_RECTS.length) {
      const c = Math.sin(p.ry)
      const s = Math.cos(p.ry)
      const len0 = p.d || 2
      const m = Math.max(1, Math.ceil(len0 / 0.5))
      let a0 = null
      const out = []
      for (let k = 0; k <= m; k++) {
        const u = -len0 / 2 + (k / m) * len0
        const inG = k < m && GATE_RECTS.some((G) => inRect({ ...G, w: G.w + 1, d: G.d - 0.5 }, p.x + c * (u + len0 / m / 2), p.z + s * (u + len0 / m / 2)))
        if (!inG && a0 === null) a0 = u
        if ((inG || k === m) && a0 !== null) {
          if (u - a0 > 0.2) out.push([a0, u])
          a0 = null
        }
      }
      if (!(out.length === 1 && out[0][1] - out[0][0] >= len0 - 0.01)) {
        const keep = GATE_RECTS
        GATE_RECTS = []
        for (const [u0, u1] of out) ROADWORKS.baranda(rnd, { ...p, pts: null, x: p.x + c * ((u0 + u1) / 2), z: p.z + s * ((u0 + u1) / 2), d: u1 - u0 }, L, id)
        GATE_RECTS = keep
        return
      }
    }
    const T = placeFrame(p)
    const y = p.y
    const len = p.d || 2
    const n = Math.max(1, Math.round(len / 2))
    for (let i = 0; i <= n; i++) L.boxes.push({ ...T.box(0, -len / 2 + (i * len) / n, 0.08, 0.08, y, 1.05, '#2f3338'), keep: true })
    L.boxes.push({ ...T.box(0, 0, 0.07, len + 0.08, y + 1.0, 0.07, '#2f3338'), keep: true })
    L.boxes.push({ ...T.box(0, 0, 0.04, len, y + 0.5, 0.04, '#2f3338'), keep: true })
    L.hits.push({ id, x: p.x, y: y + 0.5, z: p.z, w: 0.6, d: len, h: 1.2, ry: p.ry })
  },
  senal(rnd, p, L, id) {
    const T = placeFrame(p)
    const y = p.y
    const S = SIGNS[p.variant] || SIGNS.pare
    const B = (lx, lz, bw, bd, by, bh, c) => L.boxes.push(T.box(lx, lz, bw, bd, by, bh, c))
    B(0, 0, 0.08, 0.08, y, p.variant === 'nombreCalle' ? 2.6 : p.variant === 'unico' ? 2.5 : 2.82, POST)
    if (p.variant === 'nombreCalle') {
      const t = (p.name || 'CALLE').toUpperCase()
      const w = Math.min(Math.max(1.4, t.length * 0.22), 4)
      B(0, 0, w + 0.1, 0.05, y + 2.55, 0.42, '#1e4f9a')
      for (const s of [0, Math.PI]) L.signs.push({ ...T.W(0, s ? -0.04 : 0.04), y: y + 2.76, ry: p.ry + s, w, h: 0.34, text: t, bg: '#1e4f9a', fg: '#ffffff' })
    } else {
      // La chapa mira a los autos que vienen por la calle
      // Señal europea: chapa con su forma (octógono, triángulo, círculo…) delante del poste, nunca atravesada
      const ry = p.ry + Math.PI / 2
      const v = SIGNS[p.variant] ? p.variant : 'pare'
      ;(L.trafficSigns ||= []).push({ x: p.x, z: p.z, fy: ry, kind: v, limit: v === 'velocidad' ? (parseInt(p.name, 10) || 40) / 3.6 : 0 })
      const sz = v === 'unico' ? [1.0, 0.45] : v === 'ceda' || v === 'escuela' ? [0.9, 0.8] : [0.75, 0.75]
      const top = y + 2.1 + sz[1]
      L.signs.push({ ...T.W(0.07, 0), y: y + 2.1 + sz[1] / 2, ry, w: sz[0], h: sz[1], euro: v, text: p.name && v === 'velocidad' ? p.name : v === 'velocidad' ? '40' : '' })
      // Abrazaderas
      for (const hy of [0.18, sz[1] - 0.18]) B(0.03, 0, 0.05, 0.14, y + 2.1 + hy - 0.03, 0.06, POST)
      void top
    }
    addPlaceMeta(L, id, p, T, 1, 1, 3)
  },
  semaforo(rnd, p, L, id) {
    const T = placeFrame(p)
    const y = p.y
    const B = (lx, lz, bw, bd, by, bh, c) => L.boxes.push(T.box(lx, lz, bw, bd, by, bh, c))
    const era = p.era
    const S = tlStyle(era)
    const ry = p.ry
    // Hacia dónde miran las luces: a los autos que llegan (faceRel lo calcula el editor; los viejos, a los dos lados)
    const one = p.faceRel != null
    const hry = one ? ry + p.faceRel : ry + Math.PI / 2
    const q = T.W(0, 0)
    // Los autos y tranvías que pasan por al lado lo respetan (eje = el de la calle que controla)
    ;(L.trafficSigns ||= []).push({ x: q.x, z: q.z, kind: 'semaforo', axis: signalAxis(ry + Math.PI / 2) })
    ;(L.lightSpots ||= []).push({ x: q.x, z: q.z, axis: signalAxis(ry + Math.PI / 2) })
    if (p.variant === 'peatonal') {
      trafficPost(L, q.x, y, q.z, ry, 0, 0, era === 'austro' ? era : 'original', 2.4)
      const h = T.W(0, 0.25)
      if (S.back) L.boxes.push({ ...h, y: y + 2.3, w: 0.5, d: 0.26, h: 1.0, ry, color: S.back })
      L.boxes.push({ ...h, y: y + 2.4, w: 0.35, d: 0.3, h: 0.8, ry, color: S.head })
      L.boxes.push({ ...T.W(0, 0.41), y: y + 2.75, w: 0.22, d: 0.03, h: 0.22, ry, color: '#e53935' })
      L.boxes.push({ ...T.W(0, 0.41), y: y + 2.48, w: 0.22, d: 0.03, h: 0.22, ry, color: '#43a047' })
      L.boxes.push({ ...T.W(0.3, 0), y: y + 1.1, w: 0.15, d: 0.2, h: 0.25, ry, color: era === 'ochenta' ? '#d9a400' : '#fbc02d' })
    } else if (p.variant === 'poste' || !S.arm) {
      trafficPost(L, q.x, y, q.z, ry, 0, 0, era, 3.2)
      trafficHead(L, q.x, y + 3.2, q.z, hry, false, era, one)
    } else {
      // Con brazo sobre la calle (hacia el frente del lugar)
      const fx = Math.sin(p.ry)
      const fz = Math.cos(p.ry)
      const arm = trafficPost(L, q.x, y, q.z, ry, fx, fz, era, 6)
      const h = T.W(0, arm - 0.3)
      trafficHead(L, h.x, y + 4.5, h.z, hry, false, era, one)
      trafficHead(L, q.x, y + 2.6, q.z, hry, true, era, one)
    }
    addPlaceMeta(L, id, p, T, 1, 1, 5)
  },
  luminaria(rnd, p, L, id) {
    // Mancha de luz en el piso (como los faroles de las calles): apoyada en el suelo real, no en p.y
    if (p.variant !== 'doble') (L.lampPools ||= []).push({ x: p.x, y: Math.max(p.y || 0, heightAt(L.__terrain, p.x, p.z)), z: p.z, ry: p.ry || 0, off: p.variant === 'moderna' || !p.variant ? 2.1 : 0, cool: p.variant === 'moderna' || !p.variant, s: p.variant === 'imperial' ? 1.6 : p.variant === 'imperial3' ? 1.3 : 1 })
    const T = placeFrame(p)
    // Apoyada en el suelo real (p.y a veces quedaba bajo el terreno: poste enterrado)
    const y = Math.max(p.y || 0, heightAt(L.__terrain, p.x, p.z))
    const B = (lx, lz, bw, bd, by, bh, c) => L.boxes.push(T.box(lx, lz, bw, bd, by, bh, c))
    const q = T.W(0, 0)
    if (p.variant === 'imperial' || p.variant === 'imperial3') {
      // Candelabro imperial (Viena, París, San Petersburgo): pedestal de granito, base de hierro fundido
      // con anillos dorados, fuste estriado, brazos con volutas y faroles con techito y remate dorado
      const big = p.variant === 'imperial'
      const IRON = '#1f2a24'
      const GOLD = '#c9a33a'
      const cyl = (lx, lz, by, r, h, color) => L.cyls.push({ ...T.W(lx, lz), y: by, r, h, color })
      const lantern = (lx, lz, H, s = 1) => {
        const r = T.W(lx, lz)
        L.lamps.push({ x: r.x, y: H - 5.85, z: r.z, bare: true })
        cyl(lx, lz, H - 0.42, 0.26 * s, 0.12, IRON)
        cylCone(L, r.x, r.z, H + 0.3, 0.48 * s, 0.55 * s, IRON, 4)
        cyl(lx, lz, H + 0.85 * s, 0.08, 0.25, GOLD)
      }
      const s = big ? 1 : 0.8
      B(0, 0, 1.7 * s, 1.7 * s, y, 0.35, '#5b5e60')
      B(0, 0, 1.35 * s, 1.35 * s, y + 0.35, 1.1 * s, '#6a6d6f')
      B(0, 0, 1.5 * s, 1.5 * s, y + 0.35 + 1.1 * s, 0.18, '#5b5e60')
      const b = y + 0.53 + 1.1 * s
      cyl(0, 0, b, 0.55 * s, 0.5, IRON)
      cyl(0, 0, b + 0.5, 0.6 * s, 0.1, GOLD)
      cyl(0, 0, b + 0.6, 0.42 * s, 1.1 * s, IRON)
      cyl(0, 0, b + 0.6 + 1.1 * s, 0.48 * s, 0.1, GOLD)
      const shaft = big ? 4.6 : 3.4
      const s0 = b + 0.7 + 1.1 * s
      cyl(0, 0, s0, 0.2, shaft, IRON)
      for (let k = 1; k < 3; k++) cyl(0, 0, s0 + (shaft * k) / 3, 0.27, 0.12, GOLD)
      const top = s0 + shaft
      cyl(0, 0, top, 0.36, 0.3, GOLD)
      cyl(0, 0, top + 0.3, 0.26, 0.4, IRON)
      // Brazos con voluta y farol colgando en la punta
      const arms = big ? 4 : 2
      const reach = big ? 1.45 : 1.25
      for (let k = 0; k < arms; k++) {
        const a = (k / arms) * Math.PI * 2 + (big ? Math.PI / 4 : 0)
        const ax = Math.cos(a)
        const az = Math.sin(a)
        L.boxes.push({ ...T.box((ax * reach) / 2, (az * reach) / 2, 0.09, reach, top + 0.35, 0.09, IRON), ry: p.ry + Math.atan2(ax, az) })
        L.boxes.push({ ...T.box((ax * reach) / 2, (az * reach) / 2, 0.06, reach * 0.8, top - 0.15, 0.06, IRON), ry: p.ry + Math.atan2(ax, az) })
        cyl(ax * reach * 0.55, az * reach * 0.55, top - 0.15, 0.1, 0.5, GOLD)
        cyl(ax * reach, az * reach, top + 0.05, 0.05, 0.4, IRON)
        lantern(ax * reach, az * reach, top + 0.05 - 0.3, s * 0.95)
      }
      // Farol central más alto y corona
      cyl(0, 0, top + 0.7, 0.12, big ? 1.1 : 0.7, IRON)
      lantern(0, 0, top + (big ? 2.15 : 1.75), s * 1.1)
      addPlaceMeta(L, id, p, T, 1.8, 1.8, top + 3)
      return
    } else if (p.variant === 'clasica') {
      B(0, 0, 0.5, 0.5, y, 0.6, '#2f3b33')
      B(0, 0, 0.18, 0.18, y, 4.2, '#2f3b33')
      B(0, 0, 0.55, 0.55, y + 4.2, 0.12, '#2f3b33')
      L.lamps.push({ x: q.x, y: y - 1.2, z: q.z, bare: true })
      B(0, 0, 0.7, 0.7, y + 4.55, 0.16, '#2f3b33')
      B(0, 0, 0.12, 0.12, y + 4.71, 0.35, '#2f3b33')
    } else if (p.variant === 'doble') {
      // LED doble: la misma columna moderna de las avenidas (caño cónico 9 m + brazo + cabeza LED) con dos brazos
      // hacia los dos costados (local ±x); base de hormigón
      B(0, 0, 0.6, 0.6, y, 0.35, '#9a9ea2')
      for (const sg of [-1, 1]) L.lamps.push({ x: p.x, y, z: p.z, modern: true, ry: (p.ry || 0) + (sg * Math.PI) / 2, placed: true })
    } else {
      B(0, 0, 0.2, 0.2, y, 7, '#8d9399')
      B(0, 1.1, 0.14, 2.2, y + 6.85, 0.14, '#8d9399')
      const r = T.W(0, 2.1)
      L.lamps.push({ x: r.x, y: y + 1.4, z: r.z, bare: true })
    }
    addPlaceMeta(L, id, p, T, 1, 1, 6)
  },
  barrera(rnd, p, L, id) {
    // Cruza la calle de cordón a cordón: el ancho sale de la calle que tiene abajo (antes 12 m fijos y en avenidas
    // quedaba corta) y se apoya en su piso
    const T = placeFrame(p)
    const ru = roadUnder(L, p.x, p.z)
    const y = ru ? ru.y : p.y
    const d = ru?.half ? ru.half * 2 - 0.4 : p.d || 12
    const B = (lx, lz, bw, bd, by, bh, c) => L.boxes.push(T.box(lx, lz, bw, bd, by, bh, c))
    const v = p.variant || 'hormigon'
    // Cierra la calle: el tránsito la toma como "prohibido el paso" (frena antes y pega la vuelta)
    if (v !== 'lomo') (L.trafficSigns ||= []).push({ x: p.x, z: p.z, fy: (p.ry || 0) + Math.PI / 2, kind: 'prohibido', limit: 0, barrier: true })
    if (v === 'hormigon') {
      for (let z = -d / 2 + 1; z < d / 2; z += 2.05) {
        B(0, z, 0.7, 2, y, 0.3, '#c4c0b8')
        B(0, z, 0.35, 2, y + 0.3, 0.55, '#d2cec6')
      }
    } else if (v === 'valla') {
      for (let z = -d / 2 + 0.8; z < d / 2; z += 2.2) {
        for (const s of [-0.9, 0.9]) B(0, z + s, 0.1, 0.1, y, 1.1, '#9e9e9e')
        for (let k = 0; k < 4; k++) B(0, z - 0.9 + k * 0.45 + 0.22, 0.06, 0.45, y + 0.75, 0.25, k % 2 ? '#ffffff' : '#e53935')
      }
    } else if (v === 'levadiza') {
      for (const s of [-1, 1]) {
        B(0, s * (d / 2 + 0.6), 0.6, 0.6, y, 1.1, '#fbc02d')
        const n = 8
        for (let k = 0; k < n; k++) B(0, s * (d / 2 + 0.3) - s * (k + 0.5) * (d / 2 / n), 0.12, d / 2 / n, y + 1, 0.12, k % 2 ? '#ffffff' : '#e53935')
      }
      B(-2.5, d / 2 + 2.2, 2.2, 2, y, 2.6, '#eceff1')
      B(-2.5, d / 2 + 2.2, 2.6, 2.4, y + 2.6, 0.2, '#37474f')
    } else if (v === 'conos') {
      for (let z = -d / 2 + 0.8; z < d / 2; z += 1.3) {
        const q = T.W(0, z)
        L.cyls.push({ ...q, y, r: 0.25, h: 0.75, color: '#f57c00' })
        L.cyls.push({ ...q, y: y + 0.35, r: 0.2, h: 0.15, color: '#ffffff' })
      }
    } else {
      // Lomo de burro: apoyado en el piso real de la calle (antes quedaba debajo del asfalto y no se veía),
      // de cordón a cordón, abombado (3 capas) con franjas amarillas y negras arriba
      const ry0 = y
      const dd = d
      const n = Math.max(6, Math.round(dd / 1.2))
      B(0, 0, 3.2, dd, ry0, 0.06, '#3a3a3a')
      B(0, 0, 2.2, dd, ry0 + 0.06, 0.06, '#3a3a3a')
      for (let k = 0; k < n; k++) B(0, -dd / 2 + (k + 0.5) * (dd / n), 1.2, dd / n, ry0 + 0.12, 0.05, k % 2 ? '#151515' : '#f2c21b')
      ;(L.trafficSigns ||= []).push({ x: p.x, z: p.z, fy: (p.ry || 0) + Math.PI / 2, kind: 'lomo', limit: 0 })
    }
    addPlaceMeta(L, id, p, T, 2, d, 1.2)
  },
  pasoNivel(rnd, p, L, id) {
    // La calle va a lo largo de "x"; los rieles la cruzan a lo largo de "z"
    const T = placeFrame(p)
    const y = p.y
    const d = p.d || 16
    const B = (lx, lz, bw, bd, by, bh, c) => L.boxes.push(T.box(lx, lz, bw, bd, by, bh, c))
    B(0, 0, 9, d + 8, y - 0.02, 0.06, '#7d7a74')
    for (const o of [-2.2, 2.2]) {
      for (const r of [-0.72, 0.72]) B(o + r, 0, 0.12, d + 16, y, 0.14, RAIL)
      for (let z = -d / 2 - 7.5; z < d / 2 + 8; z += 1.3) if (Math.abs(z) > d / 2) B(o, z, 2.6, 0.26, y - 0.04, 0.12, '#5b4636')
    }
    for (const s of [-1, 1]) {
      const z = s * (d / 2 - 0.4)
      const x = -s * 6.5
      B(x, z, 0.25, 0.25, y, 3.6, '#eceff1')
      // Cruz de San Andrés y luces rojas
      L.signs.push({ ...T.W(x, z), y: y + 3.4, ry: p.ry + (s > 0 ? Math.PI / 2 : -Math.PI / 2), w: 1.6, h: 0.45, text: 'PASO A NIVEL', bg: '#ffffff', fg: '#c62828' })
      for (const k of [-0.3, 0.3]) B(x, z + k, 0.2, 0.25, y + 2.6, 0.25, '#e53935')
      // Barrera baja
      const n = 6
      const half = d / 2 - 0.6
      for (let k = 0; k < n; k++) B(x, z - s * (k + 0.5) * (half / n), 0.12, half / n, y + 1, 0.12, k % 2 ? '#ffffff' : '#e53935')
    }
    addPlaceMeta(L, id, p, T, 10, d, 4)
  },
  pasoBajo(rnd, p, L, id) {
    // Un puente cruza la calle por arriba (a lo largo de "z")
    const T = placeFrame(p)
    const y = p.y
    const d = p.d || 30
    const top = y + 6
    const B = (lx, lz, bw, bd, by, bh, c) => L.boxes.push(T.box(lx, lz, bw, bd, by, bh, c))
    const tren = p.variant !== 'calle'
    const dw = tren ? 10 : 12
    // Estribos a cada lado de la calle y losa
    for (const s of [-1, 1]) {
      B(0, s * (d / 2 - 4), dw + 1, 8, y, 6, '#a7a39b')
      for (const lx of [-dw / 2, dw / 2]) B(lx, s * (d / 2 - 4), 0.6, 8, y, 6.3, '#9a968e')
    }
    B(0, 0, dw + 1, d, top, 1.1, '#b5b1a8')
    for (const lx of [-dw / 2 - 0.2, dw / 2 + 0.2]) B(lx, 0, 0.35, d, top + 1.1, 1, '#c9c5bc')
    if (tren) {
      B(0, 0, dw - 0.5, d, top + 1.1, 0.25, '#8b8378')
      for (const o of [-2.2, 2.2]) for (const r of [-0.72, 0.72]) B(o + r, 0, 0.12, d, top + 1.35, 0.15, RAIL)
      for (const o of [-2.2, 2.2]) for (let z = -d / 2 + 0.6; z < d / 2; z += 1.3) B(o, z, 2.6, 0.26, top + 1.3, 0.1, '#5b4636')
      if (rnd() < 0.7) {
        B(-2.2, 0, 2.9, Math.min(d - 2, 22), top + 1.5, 3.4, pick(rnd, ['#c62828', '#1565c0', '#eceff1']))
        B(-2.2, 0, 2.95, Math.min(d - 3, 21), top + 2.9, 0.8, '#263238')
      }
    } else {
      B(0, 0, dw - 0.5, d, top + 1.1, 0.08, '#3b3d42')
      for (let z = -d / 2 + 2; z < d / 2; z += 5) B(0, z, 0.25, 2.2, top + 1.19, 0.02, '#e8e2c8')
    }
    // Sombra bajo el puente
    B(0, 0, dw, d - 16, y + 0.02, 0.02, '#2a2c30')
    addPlaceMeta(L, id, p, T, dw, d, 8)
  },
}

// Cuartel de bomberos: portones grandes, autobombas, torre de práctica
function fireStation(rnd, p, L, id) {
  const { w, d, h } = sizeOf(p)
  const T = placeFrame(p)
  const y = p.y
  const big = p.variant === 'central'
  const B = (lx, lz, bw, bd, by, bh, c, list = L.boxes) => list.push(T.box(lx, lz, bw, bd, by, bh, c))
  // Todo dentro del terreno: edificio atrás y playón con las autobombas adelante (antes el playón y las autobombas
  // quedaban en la calle)
  const ap = Math.min(10, d * 0.36)
  const bd = d - ap
  const bz = -d / 2 + bd / 2
  const fz = bz + bd / 2
  B(0, bz, w, bd, y, h, '#b23a2e', L.shops)
  B(0, bz, w + 0.3, bd + 0.3, y + h, 0.5, '#e8e4dc')
  B(0, bz, w + 0.2, bd + 0.2, y + 4.6, 0.35, '#e8e4dc')
  // Portones de las autobombas
  const n = big ? 3 : 2
  const gw = Math.min(4.2, (w - 2) / n - 0.8)
  for (let k = 0; k < n; k++) {
    const lx = -w / 2 + (w / n) * (k + 0.5)
    B(lx, fz + 0.03, gw + 0.4, 0.1, y, 4.3, '#e8e4dc')
    B(lx, fz + 0.06, gw, 0.1, y, 3.9, k % 2 ? '#d9d4ca' : '#cfc9be')
    for (let r = 0.6; r < 3.9; r += 0.55) B(lx, fz + 0.12, gw, 0.03, y + r, 0.05, '#a8a296')
    // Autobomba saliendo del portón (sobre el playón, sin pasar la línea del terreno)
    if (rnd() < 0.75 && ap >= 8) {
      // Autobomba de verdad (L.cars kind bomberos: ruedas, luces, balizas; se puede manejar)
      const tz = fz + Math.min(4.2, ap - 4.6)
      L.cars.push({ ...T.W(lx, tz), y: y + 0.2, ry: p.ry, color: '#d32f2f', kind: 'bomberos', parked: true, lotCar: true })
    }
  }
  B(0, fz + ap / 2, w, ap, y - 0.1, 0.16, '#3a3c40')
  ;(L.driveAreas ||= []).push({ ...T.W(0, fz + ap / 2 + 2), ry: p.ry || 0, w: w - 1, d: ap + 4, y: y + 0.06 })
  sign(L, T, p, fz + 0.15, y + h - 1.4, Math.min(w * 0.7, 16), 1.2, 'BOMBEROS', '#b23a2e')
  // Torre de práctica y sirena
  const tx = w / 2 - 2.2
  B(tx, -d / 2 + 2.2, 4, 4, y, h + (big ? 12 : 8), '#c9433a', L.shops)
  B(tx, -d / 2 + 2.2, 4.4, 4.4, y + h + (big ? 12 : 8), 0.5, '#e8e4dc')
  B(-w / 2 + 1, bz, 0.6, 0.6, y + h + 0.5, 1.6, '#9e9e9e')
  B(-w / 2 + 1, bz, 1, 1, y + h + 2.1, 0.5, '#e53935')
  addPlaceMeta(L, id, p, T, w, d, h)
}

// Comisaría: edificio con banda azul, cartel, mástil y patrulleros
// Estacionamiento (place estacionamiento, rectángulo libre): asfalto con cordón, filas de cocheras (5 m) a los dos
// lados de pasillos (6,5 m) a lo largo de x local, isletas con faroles (y árboles o techos solares según variante),
// autos estacionados. Pasillos = calles OCULTAS (nodos 'lot:<id>:…') unidas por una calle lateral → joinParkings
// engancha ahí las calles del usuario que llegan al borde o terminan adentro (se puede entrar manejando)
function parkingLot(rnd, p, L, id, doc) {
  const w = Math.max(20, p.w || 120)
  const d = Math.max(20, p.d || 120)
  const T = placeFrame({ ...p, ry: p.ry || 0 })
  const y = p.y
  const v = p.variant || 'abierto'
  const B = (lx, lz, bw, bd, by, bh, c, list = L.boxes) => list.push({ ...T.box(lx, lz, bw, bd, by, bh, c), keep: true })
  // Base (tapa el terreno aunque tenga algo de pendiente) y cordón
  B(0, 0, w, d, y - 0.8, 0.95, '#45474b')
  for (const s2 of [-1, 1]) {
    B(s2 * (w / 2 - 0.15), 0, 0.3, d, y, 0.3, '#9a958c')
    B(0, s2 * (d / 2 - 0.15), w, 0.3, y, 0.3, '#9a958c')
  }
  // Carril de circulación alrededor (28/12 "que tengan calles alrededor así puedo salir"): M m por dentro del cordón
  const M = w >= 34 && d >= 34 ? 6.5 : 0
  const MOD = 5 + 6.5 + 5 + 1.2
  const nRows = Math.max(1, Math.floor((d - 2 - 2 * M) / MOD))
  const z0 = -((nRows * MOD) / 2)
  const spine = M ? -w / 2 + M / 2 : -w / 2 + 4
  const xEnd = M ? w / 2 - M / 2 : w / 2 - 3
  const sx0 = M ? -w / 2 + M + 0.5 : -w / 2 + 9
  const sx1 = M ? w / 2 - M - 0.5 : w / 2 - 2
  const nodes = []
  const yy = y + 0.17
  const nid = (k) => 'lot:' + id + ':' + k
  const nodeAt = (k, lx, lz) => ({ k: nid(k), ...T.W(lx, lz), y: yy })
  let prevL = null
  let prevB = null
  for (let r = 0; r < nRows; r++) {
    const zb = z0 + r * MOD
    const az = zb + 5 + 3.25
    // Isleta entre módulos (con faroles y árboles o techos)
    if (r > 0) {
      B((sx0 + sx1) / 2, zb - 0.6, sx1 - sx0, 1.2, y + 0.15, 0.18, '#9a958c')
      for (let lx = sx0 + 5; lx < sx1 - 4; lx += 26) {
        L.lamps.push({ ...T.W(lx, zb - 0.6), y: y + 0.15 })
        if (v === 'arbolado') L.trees.push({ ...T.W(lx + 13, zb - 0.6), y: y + 0.15, s: 0.8 + rnd() * 0.3, keep: true })
      }
    }
    // Cocheras a los dos lados del pasillo
    for (const [sz, face] of [[zb + 2.5, 0], [zb + 5 + 6.5 + 2.5, Math.PI]]) {
      for (let lx = sx0; lx + 2.6 < sx1; lx += 2.6) {
        B(lx, sz, 0.12, 4.8, y + 0.15, 0.015, '#f2f2ee')
        if (rnd() < 0.62) {
          const k = rnd()
          L.cars.push({ ...T.W(lx + 1.3, sz), y: y + 0.2, ry: (p.ry || 0) + face, color: pick(rnd, CAR_COLORS), kind: k < 0.45 ? 'sedan' : k < 0.75 ? 'hatch' : 'suv', parked: true, lotCar: true })
        }
      }
      if (v === 'techado') {
        // Techo solar sobre la fila: postes y paneles inclinados
        for (let lx = sx0 + 3; lx < sx1 - 2; lx += 10.4) B(lx, sz + (face ? 2 : -2), 0.3, 0.3, y + 0.15, 3.2, '#d0d4d8')
        L.boxes.push({ ...T.box((sx0 + sx1) / 2, sz, sx1 - sx0, 5.6, y + 3.3, 0.15, '#1e2f4a'), rx: face ? 0.08 : -0.08, keep: true })
      }
    }
    // Flechas del pasillo
    for (let lx = sx0 + 5; lx < sx1 - 4; lx += 18) B(lx, az, 2.2, 0.25, y + 0.15, 0.015, '#f2f2ee')
    // Pasillo = calle oculta; se une a la lateral (spine) y, con carril alrededor, al lado de enfrente
    const Na = nodeAt('a' + r, spine, az)
    const Nb = nodeAt('b' + r, xEnd, az)
    if (M && prevB) L.roads.push({ key: prevB.k + '|' + Nb.k, pts: [{ x: prevB.x, y: yy, z: prevB.z }, { x: Nb.x, y: yy, z: Nb.z }], half: 3.25, hidden: true, a: prevB.k, b: Nb.k, lot: true })
    prevB = Nb
    L.roads.push({ key: Na.k + '|' + Nb.k, pts: [{ x: Na.x, y: yy, z: Na.z }, { x: Nb.x, y: yy, z: Nb.z }], half: 3.25, hidden: true, a: Na.k, b: Nb.k, lot: true })
    if (prevL) L.roads.push({ key: prevL.k + '|' + Na.k, pts: [{ x: prevL.x, y: yy, z: prevL.z }, { x: Na.x, y: yy, z: Na.z }], half: 3.25, hidden: true, a: prevL.k, b: Na.k, lot: true })
    prevL = Na
    nodes.push(Na, Nb)
  }
  if (M) {
    // Carril de circulación alrededor: anillo de calles ocultas (esquinas + pasillos), línea de borde y flechas
    const zc = d / 2 - M / 2
    const C = [nodeAt('c0', spine, -zc), nodeAt('c1', xEnd, -zc), nodeAt('c2', xEnd, zc), nodeAt('c3', spine, zc)]
    const seg = (A, Bn) => L.roads.push({ key: A.k + '|' + Bn.k, pts: [{ x: A.x, y: yy, z: A.z }, { x: Bn.x, y: yy, z: Bn.z }], half: 3.25, hidden: true, a: A.k, b: Bn.k, lot: true })
    const firstA = nodes[0]
    const firstB = nodes[1]
    seg(C[0], C[1])
    seg(C[3], C[2])
    seg(C[0], firstA)
    seg(prevL, C[3])
    seg(C[1], firstB)
    seg(prevB, C[2])
    nodes.push(...C)
    const ix = w / 2 - M
    const iz = d / 2 - M
    for (const s2 of [-1, 1]) {
      B(s2 * ix, 0, 0.15, d - 2 * M, y + 0.15, 0.015, '#f2f2ee')
      B(0, s2 * iz, w - 2 * M, 0.15, y + 0.15, 0.015, '#f2f2ee')
    }
    for (let lx = -w / 2 + 16; lx < w / 2 - 12; lx += 24) for (const s2 of [-1, 1]) B(lx, s2 * zc, 2.2, 0.25, y + 0.15, 0.015, '#f2f2ee')
  } else B(spine, 0, 0.2, d - 4, y + 0.15, 0.015, '#f2f2ee')
  // Toda la playa se maneja (Drive: L.driveAreas) y sale a las calles de alrededor (connectDriveAreas)
  ;(L.driveAreas ||= []).push({ ...T.W(0, 0), ry: p.ry || 0, w: w - 0.6, d: d - 0.6, y: yy, lot: id })
  ;(L.parkLots ||= []).push({ p: { ...p, ry: p.ry || 0 }, w, d, nodes, y })
  addPlaceMeta(L, id, p, T, w, d, 1)
}

// Estacionamientos: punta suelta de calle del usuario a ≤ 20 m del borde o adentro → asfalto hasta el borde y calle
// oculta hasta el nodo de pasillo más cercano (los autos entran y salen)
function joinParkings(L, doc) {
  if (!L.parkLots?.length) return
  const deg = {}
  for (const r of L.roads) if (r.a) for (const n of [r.a, r.b]) deg[n] = (deg[n] || 0) + 1
  for (const F of L.parkLots) {
    const c = Math.cos(F.p.ry)
    const sn = Math.sin(F.p.ry)
    const loc = (q) => ({ lx: (q.x - F.p.x) * c - (q.z - F.p.z) * sn, lz: (q.x - F.p.x) * sn + (q.z - F.p.z) * c })
    const T = placeFrame(F.p)
    for (const r of L.roads) {
      if (r.rail || r.hidden || r.lot || r.air || r.kind === 'peatonal' || r.kind === 'autopista' || r.kind === 'autovia' || !r.a || r.bridge) continue
      for (const end of [0, 1]) {
        const n = end ? r.b : r.a
        if (deg[n] > 1) continue
        const E = end ? r.pts[r.pts.length - 1] : r.pts[0]
        const q = loc(E)
        if (Math.abs(q.lx) > F.w / 2 + 20 || Math.abs(q.lz) > F.d / 2 + 20) continue
        // Punto del borde (si está afuera) y nodo de pasillo más cercano
        const bx = Math.max(-F.w / 2, Math.min(F.w / 2, q.lx))
        const bz = Math.max(-F.d / 2, Math.min(F.d / 2, q.lz))
        const G = T.W(bx, bz)
        const nd = F.nodes.reduce((b, m) => (Math.hypot(m.x - G.x, m.z - G.z) < Math.hypot(b.x - G.x, b.z - G.z) ? m : b))
        const half = Math.min(r.half || 6, 6)
        const l = Math.hypot(G.x - E.x, G.z - E.z)
        if (l > 1) {
          const ry = Math.atan2(G.x - E.x, G.z - E.z)
          const k = Math.ceil(l / 4)
          for (let i = 0; i < k; i++) {
            const t = (i + 0.5) / k
            const x = E.x + (G.x - E.x) * t
            const z = E.z + (G.z - E.z) * t
            const g = Math.max(WATER_Y + 0.1, heightAt(doc.terrain, x, z))
            L.boxes.push({ x, y: g - 0.4, z, w: 2 * half, d: l / k + 0.15, h: 0.56, ry, color: '#3a3c40', keep: true })
          }
        }
        // Hueco en el cordón donde entra
        L.discs.push({ x: G.x, y: F.y + 0.17, z: G.z, r: half + 1, pave: false })
        L.roads.push({ key: n + '|' + nd.k, pts: [{ x: E.x, y: E.y, z: E.z }, { x: G.x, y: F.y + 0.17, z: G.z }, { x: nd.x, y: nd.y, z: nd.z }], half, hidden: true, a: n, b: nd.k, lotJoin: true })
      }
    }
  }
}

// Salidas de TODOS los estacionamientos (28/12): de cada lado de una playa (L.driveAreas) que tenga una calle visible a
// ≤ 30 m, asfalto hasta el cordón + calle oculta de la playa a la calle (Drive maneja por geometría: así se puede salir).
// No cruza edificios (L.hits ajenos) ni sale si la calle ya está pegada.
// Calles del usuario que terminan junto a una playa (29/12, captura del shopping: las calles llegaban hasta la vereda
// del estacionamiento y no se unían): punta suelta de calle visible (no vía/peatonal/puente/autopista) a ≤ 25 m de
// cualquier L.driveAreas → asfalto del ancho de la calle hasta 1,5 m adentro de la playa (saca vereda, cordón, árboles,
// faroles y bancos bajos del medio) + calle oculta hasta el centro de la playa (para manejar).
function joinEndsToAreas(L, doc) {
  const areas = (L.driveAreas || []).filter((A) => !A.noAuto && A.w > 6 && A.d > 6)
  if (!areas.length) return
  const deg = {}
  for (const r of L.roads) if (r.a) for (const n of [r.a, r.b]) deg[n] = (deg[n] || 0) + 1
  const cut = []
  for (const r of L.roads) {
    if (r.rail || r.hidden || r.lot || r.air || r.kind === 'peatonal' || r.kind === 'autopista' || r.kind === 'autovia' || !r.a || r.bridge) continue
    for (const end of [0, 1]) {
      const n = end ? r.b : r.a
      if (deg[n] > 1) continue
      const E = end ? r.pts[r.pts.length - 1] : r.pts[0]
      let best = null
      for (const A of areas) {
        if (Math.abs(A.y - E.y) > 2.5) continue
        const c = Math.cos(A.ry || 0)
        const sn = Math.sin(A.ry || 0)
        const lx = (E.x - A.x) * c - (E.z - A.z) * sn
        const lz = (E.x - A.x) * sn + (E.z - A.z) * c
        const ox = Math.max(0, Math.abs(lx) - A.w / 2)
        const oz = Math.max(0, Math.abs(lz) - A.d / 2)
        const dd = Math.hypot(ox, oz)
        if (dd > 25 || (ox === 0 && oz === 0) || (best && best.dd <= dd)) continue
        // Punto adentro de la playa, 1,5 m pasando el borde más cercano
        const ix = Math.max(-A.w / 2 + 1.5, Math.min(A.w / 2 - 1.5, lx))
        const iz = Math.max(-A.d / 2 + 1.5, Math.min(A.d / 2 - 1.5, lz))
        const bx2 = Math.max(-A.w / 2, Math.min(A.w / 2, lx))
        const bz2 = Math.max(-A.d / 2, Math.min(A.d / 2, lz))
        best = { dd, A, G: { x: A.x + c * ix + sn * iz, z: A.z - sn * ix + c * iz }, Ge: { x: A.x + c * bx2 + sn * bz2, z: A.z - sn * bx2 + c * bz2 } }
      }
      if (!best) continue
      const { A, G, Ge } = best
      const half = Math.min(r.half || 4, 6)
      // Asfalto solo hasta el borde de la playa (adentro ya es piso para manejar)
      const l = Math.hypot(Ge.x - E.x, Ge.z - E.z) + 0.3
      if (l < 0.5) continue
      const ry = Math.atan2(G.x - E.x, G.z - E.z)
      const ux = (Ge.x - E.x) / (l - 0.3 || 1)
      const uz = (Ge.z - E.z) / (l - 0.3 || 1)
      const k = Math.ceil(l / 4)
      for (let i = 0; i < k; i++) {
        const t = (i + 0.5) / k
        const x = E.x + ux * l * t
        const z = E.z + uz * l * t
        const top = E.y + (A.y - E.y) * t + 0.05
        const g = Math.max(WATER_Y + 0.1, heightAt(doc.terrain, x, z))
        L.boxes.push({ x, y: Math.min(g, top) - 0.4, z, w: 2 * half, d: l / k + 0.15, h: top - Math.min(g, top) + 0.4, ry, color: '#3a3c40', keep: true, drive: true, areaJoin: true })
      }
      L.discs.push({ x: E.x, y: E.y + 0.02, z: E.z, r: half, pave: false })
      cut.push({ a: E, b: Ge, w: half + 0.3 })
      L.roads.push({ key: n + '|area:' + L.roads.length, pts: [{ x: E.x, y: E.y, z: E.z }, { x: G.x, y: A.y, z: G.z }, { x: A.x, y: A.y, z: A.z }], half, hidden: true, a: n, b: 'area:' + L.roads.length + ':c', lotJoin: true, noTraffic: true })
      deg[n] = 2
    }
  }
  if (!cut.length) return
  const onCut = (x, z, pad = 0) => cut.some((q) => segDist(x, z, [q.a, q.b]) < q.w + pad)
  // Lo bajo que queda en el camino (veredas, cordones, juntas, bancos, canteros) se saca; lo alto (edificios) no
  L.boxes = L.boxes.filter((b) => b.areaJoin || b.h > 1.2 || b.w * b.d > 400 || !onCut(b.x, b.z, Math.min(b.w, b.d) / 2))
  L.trees = L.trees.filter((t) => !onCut(t.x, t.z, 1))
  L.lamps = L.lamps.filter((l) => l.bare || !onCut(l.x, l.z, 0.6))
}

// Paradas de taxis (2/1/2027, captura x26 "que al poner una estación central de tren, aeropuertos, puertos y cosas así
// importantes se creen paradas de taxi conectadas con la calle, y que el taxi se pueda tomar, ir atrás o manejar"):
// dársena de asfalto con borde amarillo (driveArea: connectDriveAreas la une a la calle más cercana con bajada y calle
// oculta), vereda con cordón del lado de la gente, refugio con banco, 2 carteles TAXI con su poste (antes colgaba en el
// aire) y taxis de verdad (kind taxi, parked, taxi: true) dejando un lugar libre. L.taxiRanks = dónde tomar uno.
// P(lx, lz) = marco local; la dársena corre a lo largo de local x, centrada en (cx, cz); walk = lado de la vereda (±1 en z)
function taxiRank(L, P, ry, cx, cz, len, y, walk = -1, D = 6.5) {
  const box = (lx, lz, w, d, by, h, color, extra) => L.boxes.push({ ...P(lx, lz), y: by, w, d, h, ry, color, keep: true, ...extra })
  box(cx, cz, len, D, y - 0.3, 0.38, '#3a3c40', { drive: true })
  // Borde amarillo y rayas en las puntas
  for (const s of [-1, 1]) box(cx, cz + s * (D / 2 - 0.15), len - 0.4, 0.15, y + 0.08, 0.012, '#f2c400')
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) box(cx + s * (len / 2 - 0.9 - k * 0.9), cz, 0.18, D - 0.6, y + 0.08, 0.012, '#f2c400')
  // Vereda de la gente con cordón
  const wz = cz + walk * (D / 2 + 1.5)
  box(cx, wz, len + 2, 3, y - 0.3, 0.45, '#c9c3b8')
  box(cx, cz + walk * (D / 2 + 0.08), len + 2, 0.16, y - 0.3, 0.5, '#9a958c')
  for (let x = cx - len / 2; x <= cx + len / 2; x += 1.5) box(x, wz, 0.03, 3, y + 0.15, 0.006, '#a9a398')
  // Refugio (techo en 2 postes) con banco y luz
  const sx = cx + len / 2 - 5
  for (const o of [-2, 2]) box(sx + o, wz + walk * 1.1, 0.12, 0.12, y + 0.15, 2.6, '#2f3a45')
  box(sx, wz + walk * 0.4, 5.2, 2.2, y + 2.75, 0.1, '#8fa9b8', { glass: true })
  box(sx, wz + walk * 1.2, 2.2, 0.5, y + 0.55, 0.08, '#7a5a3a')
  for (const o of [-0.9, 0.9]) box(sx + o, wz + walk * 1.2, 0.08, 0.4, y + 0.15, 0.4, '#3a3d42')
  L.lamps.push({ ...P(sx, wz + walk * 0.4), y: y + 2.7 - 5.85, bare: true })
  // Carteles TAXI con poste (mirando a los que llegan por la dársena y del otro lado)
  for (const [lx, f] of [[cx - len / 2 + 1, 0], [sx + 3.2, Math.PI]]) {
    const q = P(lx, wz - walk * 0.9)
    L.boxes.push({ ...q, y: y + 0.15, w: 0.1, d: 0.1, h: 2.75, ry, color: '#5f6368', keep: true })
    for (const g of [0, Math.PI]) L.signs.push({ ...P(lx + Math.cos(g) * 0.06, wz - walk * 0.9), y: y + 2.55, ry: ry + Math.PI / 2 + g + f * 0, w: 1.3, h: 0.5, text: 'TAXI', bg: '#f2c400', fg: '#111111' })
  }
  // Taxis esperando (uno menos que los lugares: siempre hay uno libre para el que llega)
  const slots = Math.max(1, Math.floor((len - 3) / 6))
  for (let k = 0; k < Math.max(1, slots - 1); k++) L.cars.push({ ...P(cx - len / 2 + 4 + k * 6, cz - walk * (D > 5 ? 0.3 : 0)), y: y + 0.08, ry: ry + Math.PI / 2, kind: 'taxi', color: '#f2c400', parked: true, taxi: true })
  ;(L.driveAreas ||= []).push({ ...P(cx, cz), ry, w: len, d: D, y: y + 0.08, taxi: true })
  ;(L.taxiRanks ||= []).push({ ...P(cx, cz), y, ry, len, stand: P(sx, wz), zone: { ...P(cx, cz + walk * 1.5), ry, w: len + 3, d: D + 4 } })
  ;(L.walkLinks ||= []).push([{ ...P(cx - len / 2, wz), y: y + 0.15 }, { ...P(cx + len / 2, wz), y: y + 0.15 }])
  return { wz, stand: P(sx, wz) }
}
// Lugares importantes sin parada propia: estación central de tren y puerto de cruceros → dársena delante del frente
// (si no entra ahí porque la calle está encima, a un costado); el aeropuerto la pone solo (airport())
// Parada de taxis puesta a mano (Transporte › Taxis, 2/1/2027 "sacala de todos lados y yo la instalo"): dársena
// pegada al cordón de la calle visible más cercana al clic (≤ 30 m), del lado del clic, del largo de la variante
// (corta 18 m / mediana 30 / larga 42). Sin calle cerca: queda suelta donde se hizo el clic, con su giro
function taxiStand(L, id, p) {
  let len = { corta: 18, mediana: 30, larga: 42 }[p.variant] || 30
  const D = 3.4
  const y = p.y ?? 0
  const rn = roadNear(L, p.x, p.z, true, 30)
  const zoneClear = (zone) => {
    L.boxes = L.boxes.filter((b) => !(inRect(zone, b.x, b.z) && b.h < 3.2 && Math.max(b.w, b.d) < 2.6 && !b.grd && !b.keep))
    L.lamps = L.lamps.filter((l) => l.bare || !inRect(zone, l.x, l.z))
    L.trees = L.trees.filter((q) => !inRect(zone, q.x, q.z, 1))
    // Carteles que se quedaban sin poste (2/1/2027 x40 "le quedan señales anteriores flotantes"): peatón de la senda y
    // carteles bajos de la zona se van con su poste
    if (L.pedSigns) L.pedSigns = L.pedSigns.filter((q) => !inRect(zone, q.x, q.z))
    L.signs = L.signs.filter((q) => q.y - y > 5 || !inRect(zone, q.x, q.z))
  }
  if (!rn || rn.lane === 'tren') {
    const c = Math.cos(p.ry || 0)
    const s = Math.sin(p.ry || 0)
    const P = (lx, lz) => ({ x: p.x + c * lx + s * lz, z: p.z - s * lx + c * lz })
    zoneClear({ ...P(0, 0), ry: p.ry || 0, w: len + 4, d: D + 4 })
    taxiRank(L, P, p.ry || 0, 0, -1.5, len, y + 0.12, 1, D)
    L.hits.push({ id, x: p.x, y, z: p.z, w: len, d: D + 3, h: 3, ry: p.ry || 0 })
    return
  }
  const pts = rn.pts
  let si = 0
  let bd = Infinity
  for (let i = 0; i < pts.length - 1; i++) {
    const A = pts[i]
    const B2 = pts[i + 1]
    const dx = B2.x - A.x
    const dz = B2.z - A.z
    const t = Math.max(0, Math.min(1, ((rn.closest.x - A.x) * dx + (rn.closest.z - A.z) * dz) / (dx * dx + dz * dz || 1)))
    const dd = Math.hypot(A.x + dx * t - rn.closest.x, A.z + dz * t - rn.closest.z)
    if (dd < bd) (bd = dd), (si = i)
  }
  const half = rn.half
  // Lejos de las esquinas (x40: la dársena se metía en la senda peatonal): el centro se corre por la calle hasta dejar
  // el radio de la esquina + la senda (half + 7 m) libre en cada punta
  let sAt = 0
  for (let i = 0; i < si; i++) sAt += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z)
  sAt += Math.hypot(rn.closest.x - pts[si].x, rn.closest.z - pts[si].z)
  const total = pathLen(pts)
  // Cuadra corta: la dársena se acorta (mín. 12 m) para no pisar las sendas de las esquinas
  len = Math.min(len, Math.max(12, total - 2 * (half + 7)))
  const edge = half + 7 + len / 2
  const sC = total > edge * 2 ? Math.max(edge, Math.min(total - edge, sAt)) : total / 2
  const O = pointOn(pts, sC) || rn.closest
  si = 0
  for (let i = 0, acc = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z)
    if (acc + l >= sC) { si = i; break }
    acc += l
  }
  const A = pts[si]
  const B2 = pts[si + 1]
  const lA = Math.hypot(B2.x - A.x, B2.z - A.z) || 1
  let n = { x: -(B2.z - A.z) / lA, z: (B2.x - A.x) / lA }
  if ((p.x - rn.closest.x) * n.x + (p.z - rn.closest.z) * n.z < 0) n = { x: -n.x, z: -n.z }
  const t = { x: n.z, z: -n.x }
  const ry = Math.atan2(n.x, n.z)
  const P = (lx, lz) => ({ x: O.x + t.x * lx + n.x * lz, z: O.z + t.z * lx + n.z * lz })
  const yR = rn.yAt(O.x, O.z)
  const zone = { ...P(0, half + 1.1 + (D + 3) / 2), ry, w: len + 4, d: D + 3 }
  let top = yR + SIDEWALK_H + 0.01
  for (const b of L.boxes) if (b.h < 0.8 && b.y + b.h > yR - 0.2 && b.y + b.h < yR + 0.6 && inRect(zone, b.x, b.z, Math.max(b.w, b.d) / 2)) top = Math.max(top, b.y + b.h + 0.01)
  zoneClear({ ...zone, w: len + 6, d: D + 4.4 })
  // Dársena a la altura de la vereda con cordón rebajado (rampa) a lo largo de toda la calle: el auto sube de costado
  // en cualquier punto y las puntas quedan a ras de la vereda (antes la rampa era una franja angosta dentro de la
  // dársena y se veía el canto negro del bloque sobre la calzada)
  const RW = 1.1
  taxiRank(L, P, ry, 0, half + RW + D / 2, len, top - 0.08, 1, D)
  L.hits.push({ id, ...P(0, half + RW + D / 2 + 1.5), y: top, w: len, d: D + 3, h: 3, ry })
  const dh = top - yR
  const sl = Math.hypot(RW, dh)
  L.boxes.push({ ...P(0, half + RW / 2), y: yR + dh / 2 - 0.05, w: len, d: sl, h: 0.1, ry, rx: -Math.atan2(dh, RW), color: '#3a3c40', keep: true })
  L.boxes.push({ ...P(0, half + RW / 2), y: yR - 0.2, w: len, d: RW, h: dh / 2 + 0.15, ry, color: '#3a3c40', keep: true })
  const last = L.driveAreas[L.driveAreas.length - 1]
  if (last?.taxi) last.noAuto = true
}

function connectDriveAreas(L, doc) {
  const areas = L.driveAreas || []
  if (!areas.length) return
  const hits = L.hits || []
  areas.forEach((A, ai) => {
    if (A.noAuto) return
    const c = Math.cos(A.ry || 0)
    const sn = Math.sin(A.ry || 0)
    const W = (lx, lz) => ({ x: A.x + c * lx + sn * lz, z: A.z - sn * lx + c * lz })
    const R0 = Math.hypot(A.w, A.d) / 2 + 40
    const nearHits = hits.filter((h) => Math.abs(h.x - A.x) < R0 + 40 && Math.abs(h.z - A.z) < R0 + 40 && !inRect({ ...h, ry: h.ry || 0, w: (h.w || 0) + 0.5, d: (h.d || 0) + 0.5 }, A.x, A.z))
    const blockedLine = (P, Q) => {
      const l = Math.hypot(Q.x - P.x, Q.z - P.z)
      for (let t = 1.5; t < l - 1; t += 1.5) {
        const x = P.x + ((Q.x - P.x) * t) / l
        const z = P.z + ((Q.z - P.z) * t) / l
        // (la huella del propio local, que contiene el punto de salida, no cuenta)
        if (nearHits.some((h) => (h.h || 0) > 0.6 && !inRect({ ...h, ry: h.ry || 0, w: (h.w || 0) + 0.5, d: (h.d || 0) + 0.5 }, P.x, P.z) && inRect({ ...h, ry: h.ry || 0 }, x, z))) return true
      }
      return false
    }
    const cands = []
    for (const [nx, nz, half, len] of [[1, 0, A.w / 2, A.d], [-1, 0, A.w / 2, A.d], [0, 1, A.d / 2, A.w], [0, -1, A.d / 2, A.w]]) {
      let best = null
      for (const t of [-0.3, 0, 0.3]) {
        const along = t * Math.max(0, len - 8)
        const E = W(nx * half + (nz ? along : 0) * 1, nz * half + (nx ? along : 0))
        const rn = roadNear(L, E.x, E.z, true, 30)
        // (calle con carril de tranvía sí: los autos van por los costados; vía suelta y carril de tren no)
        if (!rn || rn.lane === 'tren') continue
        // La calle tiene que estar hacia afuera de ese lado
        const ox = rn.closest.x - A.x
        const oz = rn.closest.z - A.z
        const lx = c * ox - sn * oz
        const lz = sn * ox + c * oz
        if ((nx && Math.sign(lx) !== nx) || (nz && Math.sign(lz) !== nz)) continue
        if (!best || rn.dist < best.rn.dist) best = { rn, E, nx, nz }
      }
      if (best) cands.push(best)
    }
    cands.sort((a, b) => a.rn.dist - b.rn.dist)
    let made = 0
    for (const cd of cands) {
      if (made && cd.rn.dist > 18) continue
      const { rn, E } = cd
      const C2 = rn.closest
      if (blockedLine(E, C2)) continue
      const l = Math.hypot(C2.x - E.x, C2.z - E.z)
      const gap = l - rn.half + 0.3
      const ux = (C2.x - E.x) / (l || 1)
      const uz = (C2.z - E.z) / (l || 1)
      const ry = Math.atan2(ux, uz)
      // Bajada en rampa (30/12 captura 19:01 "las entradas están como elevadas y no entra el auto"): la playa suele
      // quedar arriba de la calle (losa de la manzana, terreno); el asfalto baja parejo desde el borde de la playa hasta
      // el cordón (antes iba plano a la altura de la playa y terminaba en un escalón contra la calle)
      const yR = rn.yAt(C2.x, C2.z) + 0.06
      if (gap > 0.4) {
        const k = Math.max(1, Math.ceil(gap / 2))
        const pl = gap / k
        const rx = Math.atan((A.y - yR) / gap)
        for (let i = 0; i < k; i++) {
          const t = (i + 0.5) * pl
          const x = E.x + ux * t
          const z = E.z + uz * t
          const top = A.y + ((yR - A.y) * t) / gap
          const g = Math.max(WATER_Y + 0.1, heightAt(doc.terrain, x, z))
          const h = Math.max(0.5, top - g + 0.5)
          L.boxes.push({ x, y: top - h, z, w: 6, d: pl / Math.cos(rx) + 0.12, h, ry, rx, color: '#3a3c40', keep: true, drive: true })
        }
      }
      const S = { x: E.x - ux * 2, z: E.z - uz * 2 }
      L.roads.push({ key: 'drv:' + ai + ':' + made, pts: [{ x: S.x, y: A.y, z: S.z }, { x: E.x, y: A.y, z: E.z }, { x: C2.x, y: yR - 0.06, z: C2.z }], half: 3, hidden: true, lotJoin: true, noTraffic: true, a: 'drv:' + ai + ':' + made + ':i', b: 'drv:' + ai + ':' + made + ':o' })
      made++
      if (made >= 3) break
    }
  })
}

// Estación de servicio (place servicio): tipo nafta / electrica / mixta × tamaño chica / mediana / grande.
// Playa de hormigón, techo (marquesina) con banda de color e iluminación, islas con surtidores (rojos, con visor) y/o
// cargadores (verdes, con pantalla y cable), minimercado con vidriera, cartel de precios en un tótem, autos cargando;
// la grande suma lavadero, aire y agua y (eléctrica) café con mesas.
// Talleres (30/12): nave de ladrillo con lucernarios, vías adentro (tren: las de connectStations, que dibuja
// addRailTrack; subte: el recorrido de la línea por el medio + 2 vías de estacionamiento que se dibujan acá), fosas de
// inspección, puente grúa, formaciones estacionadas del color de las líneas, oficinas adelante y cartel. Se entra por
// atrás (−z), el frente (+z) con oficinas.
export const depotTracks = (p) => {
  const w = p.w || PLACES[p.type].w
  if (p.type === 'tallerSubte') return [-9, -2, 2, 9]
  const plat = []
  for (let lx = -w / 2 + 5; lx < w / 2 - 3; lx += 7) plat.push(lx)
  const axes = plat.filter((_, k) => k % 2 === 1)
  if (!axes.length) axes.push(plat[0] + 3.5)
  return axes.flatMap((a) => [a - 3.5, a + 3.5])
}
// under (30/12, taller de subte bajo tierra): la nave es una caverna a la altura y de las vías (L.subBoxes, luces
// siempre prendidas en L.lightBoxes, sin ventanales ni lucernarios); arriba queda un pabellón de acceso y ventilación
function railDepot(rnd, p, L, id, opt = {}) {
  const { w, d, h } = sizeOf(p)
  const T = placeFrame(p)
  const under = !!opt.under
  const y = under ? opt.y : p.y || 0
  const sub = p.type === 'tallerSubte'
  ;(L.__yards ||= new Set()).add(id)
  const B = (lx, lz, bw, bd, by, bh, c, list = under ? L.subBoxes : L.boxes) => list.push({ ...T.box(lx, lz, bw, bd, y + by, bh, c), keep: true })
  if (under) {
    L.lightBoxes ||= []
    // Pabellón en la superficie: acceso del personal, rejillas de ventilación y cartel
    const yg = p.y || 0
    const S = (lx, lz, bw, bd, by, bh, c) => L.boxes.push({ ...T.box(lx, lz, bw, bd, yg + by, bh, c), keep: true })
    S(0, d / 2 - 8, 14, 9, 0, 4.2, '#c9c3b6')
    S(0, d / 2 - 8, 14.6, 9.6, 4.2, 0.4, '#5f6368')
    S(0, d / 2 - 3.45, 1.8, 0.1, 0, 2.3, '#3d4a55')
    for (const lx of [-4.6, 4.6]) S(lx, d / 2 - 3.46, 2.4, 0.06, 1.3, 1.2, '#9fb6c4')
    L.signs.push({ ...T.W(0, d / 2 - 3.35), y: yg + 3.3, ry: p.ry || 0, w: 8, h: 0.9, text: 'TALLERES · SUBTE GOVINDA', bg: '#14324f', fg: '#ffffff' })
    L.lamps.push({ ...T.W(0, d / 2 - 2.9), y: yg + 2.7 - 5.85, bare: true })
    for (let k = 0; k < 4; k++) {
      const lz = -d / 2 + 10 + ((d - 30) * k) / 3
      S(-w / 4, lz, 4, 4, 0, 0.9, '#8d9196')
      S(-w / 4, lz, 4.2, 4.2, 0.9, 0.12, '#3a3d42')
      for (let g = -1.6; g <= 1.6; g += 0.4) S(-w / 4 + g, lz, 0.06, 4, 0.95, 0.08, '#2b2e33')
    }
  }
  const BRICK = '#9c4a35'
  const H = h - 2.5
  const xs = depotTracks(p)
  // Piso de hormigón (fino: los rieles quedan arriba) y fosas de inspección entre los rieles
  B(0, 0, w, d, -0.05, 0.07, '#a9a6a0')
  for (const tx of xs) B(tx, 0, 0.9, d - 10, 0.02, 0.006, '#1c1d1f')
  // Paredes: costados con ventanal corrido, frente cerrado, atrás con un portón por vía
  for (const sd of [-1, 1]) {
    B(sd * (w / 2 - 0.15), 0, 0.3, d, 0, H, under ? '#bdb8ae' : BRICK)
    if (!under) {
      B(sd * (w / 2 - 0.02), 0, 0.06, d - 6, 3.2, 2.6, '#9fb6c4')
      for (let z = -d / 2 + 6; z < d / 2 - 3; z += 6) B(sd * (w / 2 + 0.02), z, 0.1, 0.25, 3.1, 2.8, '#6d3326')
    } else for (let z = -d / 2 + 6; z < d / 2 - 3; z += 12) B(sd * (w / 2 - 0.35), z, 0.12, 2.4, 1.2, 1.4, '#e9eef2')
  }
  B(0, d / 2 - 0.15, w, 0.3, 0, H, BRICK)
  const gw = sub ? 4.6 : 5.4
  const cuts = xs.map((x) => [x - gw / 2, x + gw / 2]).sort((a, b) => a[0] - b[0])
  let u = -w / 2
  for (const [a0, a1] of cuts) {
    if (a0 > u + 0.05) B((u + a0) / 2, -d / 2 + 0.15, a0 - u, 0.3, 0, H, BRICK)
    // Marco del portón a rayas amarillas y negras
    for (const sx of [a0, a1]) for (let k = 0; k < 6; k++) B(sx, -d / 2 + 0.32, 0.22, 0.06, k * 0.9, 0.9, k % 2 ? '#1b1b1b' : '#f2c230')
    u = Math.max(u, a1)
  }
  if (w / 2 > u + 0.05) B((u + w / 2) / 2, -d / 2 + 0.15, w / 2 - u, 0.3, 0, H, BRICK)
  const top = sub ? 5.2 : 6.4
  B(0, -d / 2 + 0.15, w, 0.3, top, H - top, BRICK)
  // Techo con lucernarios y cornisa (bajo tierra: losa con luces corridas)
  B(0, 0, w + 0.6, d + 0.6, H, 0.5, '#5f6368')
  if (under) for (const tx of xs) L.lightBoxes.push({ ...T.W(tx, 0), y: y + H - 0.09, w: 0.5, d: d - 8, h: 0.08, ry: p.ry || 0 })
  for (let z = -d / 2 + 6; z < d / 2 - 4 && !under; z += 10) {
    B(0, z, w - 3, 3, H + 0.5, 1.4, '#a9c4d6')
    B(0, z - 1.6, w - 3, 0.2, H + 0.5, 1.5, '#4b4f54')
  }
  if (!under) B(0, 0, w + 0.9, 0.4, H - 0.6, 0.6, '#7a3a2a')
  // Columnas entre pares de vías y luces colgadas sobre cada vía
  const mids = []
  for (let i = 0; i < xs.length - 1; i++) if (xs[i + 1] - xs[i] > 4.5) mids.push((xs[i] + xs[i + 1]) / 2)
  for (const mx of mids) for (let z = -d / 2 + 6; z < d / 2 - 3; z += 12) B(mx, z, 0.26, 0.26, 0, H, '#5b6066')
  if (!under) for (const tx of xs) for (let z = -d / 2 + 8; z < d / 2 - 3; z += 14) L.lamps.push({ ...T.W(tx, z), y: y + H - 1.2 - 5.85, bare: true })
  // Puente grúa amarillo con sus carriles
  for (const sd of [-1, 1]) B(sd * (w / 2 - 0.8), 0, 0.4, d - 2, H - 2.2, 0.4, '#3d4248')
  const gz = -d * 0.12
  B(0, gz, w - 1.4, 1.0, H - 1.9, 0.9, '#f2c230')
  for (const sd of [-1, 1]) B(sd * (w / 2 - 0.8), gz, 0.8, 2.6, H - 2.0, 0.6, '#e0b020')
  B(xs[1] ?? 0, gz, 1.2, 1.4, H - 2.8, 0.9, '#2b2b2b')
  // Formaciones estacionadas (no en las vías por donde entra el subte; en el tren queda una de cada tres libre)
  const coachL = sub ? 16.5 : 20.2
  const nC = Math.max(2, Math.min(sub ? 5 : 5, Math.floor((d - 12) / (coachL + 0.6))))
  xs.forEach((tx, k) => {
    if (sub ? Math.abs(tx) < 3 : k % 3 === 2) return
    if (rnd() < 0.15) return
    const col = lineColor(1 + Math.floor(rnd() * 8))
    const W2 = sub ? 2.6 : 2.9
    const z0 = -d / 2 + 6 + coachL / 2
    for (let c = 0; c < nC; c++) {
      const z = z0 + c * (coachL + 0.6)
      if (z + coachL / 2 > d / 2 - 3) break
      // Caja con paredes finas (piezas gruesas claras las dibuja el material como sillares de piedra)
      const Hc = sub ? 2.6 : 2.9
      for (let b = -1; b <= 1; b += 2) B(tx + b * 0.8, z, 0.26, coachL * 0.9, 0.35, 0.55, '#2a2c2f')
      for (const sd of [-1, 1]) {
        B(tx + sd * (W2 / 2 - 0.12), z, 0.24, coachL, 0.9, Hc, '#e9ebee')
        B(tx + sd * (W2 / 2 + 0.01), z, 0.04, coachL - 0.6, 0.95, 0.35, col)
        B(tx + sd * (W2 / 2 + 0.01), z, 0.04, coachL - 1.6, 1.9, sub ? 0.9 : 1.0, '#2a3540')
      }
      for (const ez of [-1, 1]) B(tx, z + ez * (coachL / 2 - 0.12), W2 - 0.5, 0.24, 0.9, Hc, '#e9ebee')
      B(tx, z, W2, coachL, 0.9 + Hc, 0.24, '#8f959b')
      if (c % 2 === 0) B(tx, z - coachL * 0.25, 1.2, 2.2, sub ? 3.8 : 4.1, 0.4, '#7d838a')
    }
  })
  // Vías de estacionamiento del taller de subte (las de la línea las dibuja el túnel)
  if (sub)
    for (const tx of xs) {
      if (Math.abs(tx) < 3) continue
      B(tx, 0, 2.4, d - 4, 0, 0.04, '#55524d')
      for (const g of [-0.72, 0.72]) B(tx + g, 0, 0.08, d - 4, 0.04, 0.14, '#8e9297')
    }
  // Bancos de trabajo y estanterías contra los costados, cajas afuera
  for (const sd of [-1, 1]) for (let z = -d / 2 + 10; z < d / 2 - 8; z += 18) {
    B(sd * (w / 2 - 0.7), z, 0.8, 3, 0, 0.9, '#55606a')
    B(sd * (w / 2 - 0.6), z + 4, 0.6, 2.4, 0, 2.2, '#3c78a8')
  }
  if (under) {
    // Oficina y depósito adentro, contra el frente
    B(-w / 4, d / 2 - 3.5, w * 0.35, 5, 0, 3.2, '#d8d2c4')
    B(-w / 4, d / 2 - 6.02, 1.0, 0.06, 0, 2.2, '#4a3b2c')
    L.signs.push({ ...T.W(0, d / 2 - 0.35), y: y + 4.2, ry: (p.ry || 0) + Math.PI, w: 10, h: 1.0, text: 'TALLER SUBTE', bg: '#14324f', fg: '#ffffff' })
    addPlaceMeta(L, id, p, T, w, d, h)
    return
  }
  // Oficinas adelante (afuera del frente) con puertas y cartel
  B(0, d / 2 + 2.6, w * 0.7, 5, 0, 4.2, '#d8d2c4')
  B(0, d / 2 + 2.6, w * 0.7 + 0.3, 5.3, 4.2, 0.35, '#8b857a')
  for (let lx = -w * 0.3; lx <= w * 0.3; lx += 3.2) B(lx, d / 2 + 5.12, 1.6, 0.06, 1.4, 1.3, '#9fb6c4')
  B(0, d / 2 + 5.14, 1.8, 0.06, 0, 2.3, '#4a3b2c')
  L.lamps.push({ ...T.W(0, d / 2 + 5.6), y: y + 3.1 - 5.85, bare: true })
  L.signs.push({ ...T.W(0, d / 2 + 5.2), y: y + 4.7, ry: p.ry || 0, w: Math.min(w * 0.6, 18), h: 1.5, text: sub ? 'TALLERES · SUBTE GOVINDA' : 'TALLERES · TRANSPORTES NACIONALES GOVINDA', bg: '#14324f', fg: '#ffffff' })
  L.signs.push({ ...T.W(0, -d / 2 - 0.1), y: y + top + 0.6, ry: (p.ry || 0) + Math.PI, w: Math.min(w * 0.6, 14), h: 1.2, text: sub ? 'TALLER SUBTE' : 'TALLER TNG', bg: '#14324f', fg: '#ffffff' })
  for (let k = 0; k < 4; k++) B(w / 2 + 3, -d / 2 + 8 + k * 2.4, 1.6, 1.6, 0, 1.2 + (k % 2) * 0.6, k % 2 ? '#7a5c3a' : '#5d6d7e')
  addPlaceMeta(L, id, p, T, w, d, h)
}

function fuelStation(rnd, p, L, id) {
  const { w, d, h } = sizeOf(p)
  const T = placeFrame(p)
  const y = p.y
  const [kind, size] = (p.variant || 'nafta_mediana').split('_')
  const B = (lx, lz, bw, bd, by, bh, c, list = L.boxes) => list.push(T.box(lx, lz, bw, bd, by, bh, c))
  const glow = (lx, lz, hy) => L.lamps.push({ ...T.W(lx, lz), y: y + hy - 5.85, bare: true })
  // Estilo YPF (pedido del usuario): azul corporativo #0065BD (manual de marca), blanco, logo YPF; tienda FULL
  const COL = '#0065BD'
  const COL2 = kind === 'electrica' ? '#5ec8ff' : '#ffffff'
  // Playa de hormigón con juntas y cordón
  B(0, 0, w, d, y, 0.14, '#bdbab2')
  for (let lx = -w / 2 + 5; lx < w / 2; lx += 5) B(lx, 0, 0.06, d - 0.4, y + 0.14, 0.01, '#9c9890')
  for (const s2 of [-1, 1]) B(s2 * (w / 2 - 0.15), 0, 0.3, d, y, 0.3, '#8d8a83')
  B(0, -d / 2 + 0.15, w, 0.3, y, 0.3, '#8d8a83')
  // Islas bajo la marquesina (adelante, entre la calle y el minimercado)
  const nIsl = size === 'chica' ? 2 : size === 'mediana' ? 3 : 5
  const cz = d / 2 - Math.min(14, d * 0.45)
  const cw = Math.min(w - 4, nIsl * 8 + 4)
  const cd = Math.min(16, d * 0.5)
  const islX = (k) => -cw / 2 + 2 + (cw - 4) * ((k + 0.5) / nIsl)
  for (let k = 0; k < nIsl; k++) {
    const ix = islX(k)
    B(ix, cz, 1.4, 6, y + 0.14, 0.22, '#e0ddd5')
    B(ix, cz, 1.6, 6.2, y + 0.14, 0.08, COL)
    for (const s2 of [-1, 1]) {
      const elec = kind === 'electrica' || (kind === 'mixta' && k % 2 === 1)
      const lz = cz + s2 * 1.6
      if (elec) {
        // Cargador: columna verde con pantalla, manguera y luz
        B(ix, lz, 0.55, 0.4, y + 0.36, 1.8, '#f4f6f5')
        B(ix, lz, 0.6, 0.45, y + 1.6, 0.4, COL)
        B(ix + 0.31, lz, 0.04, 0.3, y + 1.0, 0.45, '#0f2a3a')
        B(ix - 0.32, lz, 0.08, 0.08, y + 0.5, 1.0, '#1b1b1b')
      } else {
        // Surtidor: cuerpo rojo/blanco con visor y mangueras
        B(ix, lz, 0.9, 0.55, y + 0.36, 1.9, '#f2f2f2')
        B(ix, lz, 0.95, 0.6, y + 1.7, 0.55, COL)
        for (const sx of [-1, 1]) B(ix + sx * 0.46, lz, 0.04, 0.32, y + 1.25, 0.35, '#0f2a3a')
        for (const sx of [-1, 1]) B(ix + sx * 0.5, lz, 0.08, 0.08, y + 0.6, 0.8, '#222')
      }
    }
    // Columnas de la marquesina sobre la isla
    for (const s2 of [-1, 1]) B(ix, cz + s2 * 2.6, 0.45, 0.45, y + 0.36, h - 0.9, '#e8e8e8')
    // Auto cargando a cada lado (no todos)
    for (const sx of [-1, 1]) if (rnd() < 0.55) L.cars.push({ ...T.W(ix + sx * 2.6, cz + (rnd() - 0.5) * 1.5), y: y + 0.2, ry: p.ry + (rnd() < 0.5 ? 0 : Math.PI), color: pick(rnd, CAR_COLORS), kind: rnd() < 0.5 ? 'sedan' : rnd() < 0.5 ? 'hatch' : 'suv', parked: true })
  }
  // Marquesina: losa blanca, banda de color con filete, luces abajo y cartel
  B(0, cz, cw, cd, y + h - 0.6, 0.6, '#f5f5f2')
  B(0, cz + cd / 2 + 0.02, cw, 0.08, y + h - 0.95, 1.0, COL)
  B(0, cz - cd / 2 - 0.02, cw, 0.08, y + h - 0.95, 1.0, COL)
  for (const s2 of [-1, 1]) B(s2 * (cw / 2 + 0.02), cz, 0.08, cd, y + h - 0.95, 1.0, COL)
  B(0, cz + cd / 2 + 0.07, cw, 0.06, y + h - 0.3, 0.12, COL2)
  // Paneles LED empotrados bajo la marquesina (grilla) en vez de faroles colgados
  const led = (lx, lz, hy) => {
    const q = T.W(lx, lz)
    const ry = p.ry || 0
    L.lamps.push({ x: q.x - Math.sin(ry) * 2.25, y: y + hy - 8.98, z: q.z - Math.cos(ry) * 2.25, bare: true, led: true, ry })
  }
  for (let lx = -cw / 2 + 2; lx <= cw / 2 - 2 + 0.01; lx += Math.max(3, (cw - 4) / Math.max(1, Math.round((cw - 4) / 4))))
    for (const lz of [-cd / 2 + 2.5, 0, cd / 2 - 2.5]) led(lx, cz + lz, h - 0.62)
  // Columnas de luz en el perímetro de la playa (esquinas de atrás y costados)
  for (const [lx, lz, a] of [[-w / 2 + 0.8, -d / 2 + 0.8, 0.785], [w / 2 - 0.8, -d / 2 + 0.8, -0.785], [-w / 2 + 0.8, cz, Math.PI / 2], [w / 2 - 0.8, cz, -Math.PI / 2]]) {
    const q = T.W(lx, lz)
    L.lamps.push({ ...q, y: y + 0.1, modern: true, ry: (p.ry || 0) + a })
  }
  const brand = kind === 'electrica' ? 'YPF · CARGA ELÉCTRICA' : 'YPF'
  L.signs.push({ ...T.W(0, cz + cd / 2 + 0.12), y: y + h - 0.88, ry: p.ry, w: kind === 'electrica' ? Math.min(cw - 2, 12) : 3.2, h: 0.85, text: p.name ? p.name.toUpperCase() : brand, bg: COL, fg: '#ffffff' })
  // Logo YPF en las puntas de la marquesina (cuadro blanco con letras azules)
  for (const s2 of [-1, 1]) L.signs.push({ ...T.W(s2 * (cw / 2 - 1.8), cz + cd / 2 + 0.12), y: y + h - 0.95, ry: p.ry, w: 2.4, h: 1.0, text: 'YPF', bg: '#ffffff', fg: COL })
  // Minimercado atrás (vidriera al frente) + cartel
  const mw = Math.min(w * 0.55, size === 'grande' ? 30 : size === 'mediana' ? 18 : 10)
  const md = size === 'chica' ? 6 : 9
  const mz = -d / 2 + md / 2 + 1.5
  B(0, mz, mw, md, y + 0.14, 4, '#ece8e0', L.shops)
  B(0, mz + md / 2 + 0.03, mw - 1.5, 0.06, y + 0.4, 2.6, '#9fc4d6')
  B(0, mz + md / 2 + 1, mw + 1, 2, y + 3.4, 0.2, COL)
  const shop = 'FULL'
  L.signs.push({ ...T.W(0, mz + md / 2 + 0.06), y: y + 3.1, ry: p.ry, w: 3.4, h: 0.75, text: shop, bg: COL, fg: '#ffffff' })
  if (mw > 12) L.signs.push({ ...T.W(mw / 2 - 3, mz + md / 2 + 0.06), y: y + 3.1, ry: p.ry, w: 4, h: 0.55, text: 'CAFÉ · 24 HS', bg: '#ffffff', fg: COL })
  glow(0, mz + md / 2 + 1, 3.3)
  // Tótem con precios en la esquina de adelante
  const tx = w / 2 - 2.2
  const tz = d / 2 - 1.6
  B(tx, tz, 1.8, 0.5, y + 0.14, 7.5, '#2b2f33')
  B(tx, tz, 2.0, 0.55, y + 5.6, 2.0, COL)
  L.signs.push({ ...T.W(tx, tz + 0.3), y: y + 5.9, ry: p.ry, w: 1.7, h: 1.4, text: 'YPF', bg: COL, fg: '#ffffff' })
  const price = kind === 'electrica' ? 'CARGA RÁPIDA · ULTRA' : kind === 'mixta' ? 'SÚPER · INFINIA · DIESEL · kWh' : 'SÚPER · INFINIA · DIESEL 500 · INFINIA DIESEL'
  L.signs.push({ ...T.W(tx, tz + 0.3), y: y + 2.8, ry: p.ry, w: 1.6, h: 2.6, text: price, bg: '#0a1f3a', fg: '#ffffff' })
  // Grande: lavadero (nafta/mixta) o café con mesas (eléctrica), aire y agua; lugares de estacionamiento con cargador
  if (size === 'grande') {
    if (kind === 'electrica') {
      for (let k = 0; k < 4; k++) {
        const lx = -mw / 2 - 4 - k * 3
        B(lx, mz + md / 2 + 3, 0.8, 0.8, y + 0.14, 0.75, '#f2f2f2')
        for (const s2 of [-1, 1]) B(lx + s2 * 0.9, mz + md / 2 + 3, 0.4, 0.4, y + 0.14, 0.45, '#7a5a3a')
      }
      for (let k = 0; k < 6; k++) {
        const lx = mw / 2 + 3 + k * 3
        if (lx > w / 2 - 2) break
        B(lx, mz, 0.4, 0.4, y + 0.14, 1.6, COL)
        L.cars.push({ ...T.W(lx, mz + 3), y: y + 0.2, ry: p.ry, color: pick(rnd, CAR_COLORS), kind: 'sedan', parked: true })
      }
    } else {
      const wx = mw / 2 + 8
      if (wx + 6 < w / 2) {
        B(wx, mz, 10, md, y + 0.14, 4.2, '#dfe6ea', L.shops)
        B(wx, mz + md / 2 + 0.05, 4, 0.1, y + 0.2, 3.4, '#1f6fb2')
        L.signs.push({ ...T.W(wx, mz + md / 2 + 0.1), y: y + 3.7, ry: p.ry, w: 3.6, h: 0.5, text: 'LAVADERO', bg: '#1f6fb2', fg: '#ffffff' })
      }
    }
    B(-w / 2 + 2, d / 2 - 6, 0.5, 0.5, y + 0.14, 1.4, '#1565c0')
  }
  // Entrada y salida: bajada de asfalto desde el frente hasta la calle de adelante (≤ 40 m), con flecha, sin árboles ni
  // faroles en el medio; calle oculta para poder entrar manejando
  const ends = []
  // Lado con calle: el de adelante si hay una a ≤ 40 m; si no, el lado (costados o fondo) con la calle más cercana
  const SIDES = [
    { n: [0, 1], t: [1, 0], half: d / 2, len: cw },
    { n: [1, 0], t: [0, -1], half: w / 2, len: d - 4 },
    { n: [-1, 0], t: [0, 1], half: w / 2, len: d - 4 },
    { n: [0, -1], t: [-1, 0], half: d / 2, len: w - 4 },
  ]
  const cand = []
  for (const S of SIDES) {
    const M = T.W(S.n[0] * S.half, S.n[1] * S.half)
    const rn = roadNear(L, M.x, M.z, true, 70)
    if (!rn || rn.dist > 70) continue
    cand.push({ S, dist: rn.dist + (S === SIDES[0] ? 0 : 6) })
  }
  cand.sort((a, b) => a.dist - b.dist)
  // Primer lado (más cercano) donde entran las DOS bajadas (calle en diagonal: a veces una punta no llega)
  const okEnd = (S, o) => {
    const off = o * Math.max(3, S.len / 2 - 3)
    const F = T.W(S.n[0] * S.half + S.t[0] * off, S.n[1] * S.half + S.t[1] * off)
    const rn = roadNear(L, F.x, F.z, true, 70)
    if (!rn) return false
    const dx = rn.closest.x - F.x
    const dz = rn.closest.z - F.z
    const N = { x: T.W(S.n[0], S.n[1]).x - T.W(0, 0).x, z: T.W(S.n[0], S.n[1]).z - T.W(0, 0).z }
    return (dx * N.x + dz * N.z) / (Math.hypot(dx, dz) || 1) >= 0.15
  }
  const side = cand.find((c) => okEnd(c.S, -1) && okEnd(c.S, 1)) || null
  // Toda la playa se puede manejar (Drive: L.driveAreas), aunque no haya calle cerca
  ;(L.driveAreas ||= []).push({ x: p.x, z: p.z, ry: p.ry || 0, w: w - 1, d: d - 1, y: y + 0.15 })
  for (const [k, o] of side ? [['in', -1], ['out', 1]] : []) {
    const S = side.S
    const off = o * Math.max(3, S.len / 2 - 3)
    let F = T.W(S.n[0] * S.half + S.t[0] * off, S.n[1] * S.half + S.t[1] * off)
    const Fo = T.W(S.n[0] * S.half - S.t[0] * off, S.n[1] * S.half - S.t[1] * off)
    const rn = roadNear(L, F.x, F.z, true, 70)
    if (!rn || rn.dist > 70) continue
    const R = rn.closest
    const dx = R.x - F.x
    const dz = R.z - F.z
    const dd = Math.hypot(dx, dz) || 1
    // La calle tiene que estar hacia afuera de ese lado
    const N = { x: T.W(S.n[0], S.n[1]).x - T.W(0, 0).x, z: T.W(S.n[0], S.n[1]).z - T.W(0, 0).z }
    if ((dx * N.x + dz * N.z) / dd < 0.15) continue
    // Autopista / autovía (28/12, captura 13:19 "los autos salen para cualquier lado"): rampa en diagonal por la mano del
    // lado de la estación; la entrada sale 40 m antes y la salida se incorpora 40 m después; flow = sentido de esa mano
    if (rn.kind === 'autopista' || rn.kind === 'autovia') {
      const P0 = rn.pts
      let tg = null
      let bd2 = Infinity
      for (let i = 0; i < P0.length - 1; i++) {
        const sx = P0[i + 1].x - P0[i].x
        const sz = P0[i + 1].z - P0[i].z
        const l2 = sx * sx + sz * sz || 1
        const t = Math.max(0, Math.min(1, ((R.x - P0[i].x) * sx + (R.z - P0[i].z) * sz) / l2))
        const d2 = Math.hypot(P0[i].x + sx * t - R.x, P0[i].z + sz * t - R.z)
        if (d2 < bd2) (bd2 = d2), (tg = { x: sx / Math.sqrt(l2), z: sz / Math.sqrt(l2) })
      }
      // Derecha de (ux, uz) = (−uz, ux): la estación tiene que quedar a la derecha de la mano
      const sgn = -tg.z * (F.x - R.x) + tg.x * (F.z - R.z) > 0 ? 1 : -1
      const u = { x: tg.x * sgn, z: tg.z * sgn }
      const rt = { x: -u.z, z: u.x }
      // La entrada va por el extremo de la playa que queda antes (aguas arriba) y la salida por el de después
      const fwdF = (F.x - Fo.x) * u.x + (F.z - Fo.z) * u.z
      // Si cambia la punta de la playa, el punto de la autopista frente a ella también (antes quedaba el de la otra punta
      // y las rampas se cruzaban en X)
      let Rx = R
      if ((k === 'in' && fwdF > 0) || (k === 'out' && fwdF < 0)) (Rx = { x: R.x - u.x * fwdF, z: R.z - u.z * fwdF }), (F = Fo)
      const along = (k === 'in' ? -1 : 1) * Math.max(40, Math.min(70, (dd - rn.half) * 0.6 + 30))
      const rq = roadNear(L, Rx.x + u.x * along, Rx.z + u.z * along, true, 8)
      if (!rq || rq.key !== rn.key) continue
      const Q = rq.closest
      const qy = rq.yAt(Q.x, Q.z)
      const top = Math.max(y + 0.15, qy + 0.24)
      // Borde de la calzada en Q y un punto de quiebre junto a la estación: carril de desaceleración / aceleración
      // Carril paralelo pegado al borde (sin pisar la calzada) y después la curva hacia la estación
      const E0 = { x: Q.x + rt.x * (rn.half + 3), z: Q.z + rt.z * (rn.half + 3) }
      // El quiebre se corre hacia atrás (entrada) / adelante (salida) según lo lejos que esté la playa: rampa en diagonal
      const back = Math.min(30, Math.max(4, (dd - rn.half) * 0.6))
      const E1 = { x: Rx.x + rt.x * (rn.half + 3) - u.x * (k === 'in' ? back : -back), z: Rx.z + rt.z * (rn.half + 3) - u.z * (k === 'in' ? back : -back) }
      // El tránsito corre a los autos 1,6 m a la derecha del eje de la rampa (mano única): los puntos van 1,6 m a la
      // izquierda. La rampa arranca en el carril de la mano (no en el eje de la autopista: los autos se cruzaban al
      // separador antes de salir) y pasa por el carril de afuera.
      const laneHw = rn.kind === 'autopista' ? 0.9 + 0.8 + ((rn.half - 1.7) / 3) * 1.5 : 2.2 + 0.8 + ((rn.half - 3) / 2) * 0.5
      const Q0 = { x: Q.x + rt.x * (laneHw - 1.6), z: Q.z + rt.z * (laneHw - 1.6) }
      const J = { x: Q.x + rt.x * (rn.half - 3.6) + u.x * (k === 'in' ? 14 : -14), z: Q.z + rt.z * (rn.half - 3.6) + u.z * (k === 'in' ? 14 : -14) }
      const path = k === 'in' ? [E0, E1, F] : [F, E1, E0]
      for (let j = 0; j < path.length - 1; j++) {
        const A2 = path[j]
        const B2 = path[j + 1]
        const l = Math.hypot(B2.x - A2.x, B2.z - A2.z)
        const ry0 = Math.atan2(B2.x - A2.x, B2.z - A2.z)
        const nn = Math.max(1, Math.ceil(l / 3))
        for (let i = 0; i < nn; i++) {
          const t = (i + 0.5) / nn
          L.boxes.push({ x: A2.x + (B2.x - A2.x) * t, y: top - 0.9, z: A2.z + (B2.z - A2.z) * t, w: 6, d: l / nn + 0.3, h: 0.9, ry: ry0, color: '#3d3f43', keep: true })
        }
      }
      // Lo que pisa la rampa (árboles, faroles, barandas de la autopista que corta): una pasada por toda la rampa
      {
        let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
        for (const q of path) (x0 = Math.min(x0, q.x)), (x1 = Math.max(x1, q.x)), (z0 = Math.min(z0, q.z)), (z1 = Math.max(z1, q.z))
        const far = (o) => o.x < x0 - 6 || o.x > x1 + 6 || o.z < z0 - 6 || o.z > z1 + 6
        const dP = (o) => segDist(o.x, o.z, path)
        L.trees = L.trees.filter((t2) => t2.keep || far(t2) || dP(t2) > 4.5)
        L.lamps = L.lamps.filter((l2) => l2.placed || l2.bare || far(l2) || dP(l2) > 4.2)
        L.boxes = L.boxes.filter((b) => far(b) || (b.grd ? dP(b) > 4.5 : b.keep || !(b.h < 1.2 && b.h > 0.3 && Math.min(b.w, b.d) < 0.6) || dP(b) > 3.4))
      }
      // Flecha en la rampa
      {
        const M = { x: (E1.x + F.x) / 2, z: (E1.z + F.z) / 2 }
        const ryA = Math.atan2(F.x - E1.x, F.z - E1.z)
        L.boxes.push({ x: M.x, y: top + 0.005, z: M.z, w: 0.3, d: 2.4, h: 0.012, ry: ryA, color: '#f2f2ee', keep: true })
      }
      ends.push({ F, Q: { x: Q.x, y: qy, z: Q.z }, Q0: { ...Q0, y: qy }, key: rn.key, k, via: k === 'in' ? [J, E1] : [E1, J], flow: u })
      continue
    }
    // Calle común (30/12, "más reales, con señalización de mano y que se vinculen mejor con la calle, no tan
    // cuadradas"): la entrada va por la punta de la playa que queda ANTES según la mano del lado de la estación y la
    // salida por la de DESPUÉS; cada bajada es una curva (Bézier) que se abre hacia la calle en el sentido del tránsito
    // (ensanche en la boca = radio del cordón), con flechas, línea de PARE en la salida y carteles (ENTRADA / SALIDA,
    // PARE, contramano)
    const P0r = rn.pts
    let tg = { x: 1, z: 0 }
    {
      let bd2 = Infinity
      for (let i = 0; i < P0r.length - 1; i++) {
        const sx = P0r[i + 1].x - P0r[i].x
        const sz = P0r[i + 1].z - P0r[i].z
        const l2 = sx * sx + sz * sz || 1
        const t = Math.max(0, Math.min(1, ((R.x - P0r[i].x) * sx + (R.z - P0r[i].z) * sz) / l2))
        const d2 = Math.hypot(P0r[i].x + sx * t - R.x, P0r[i].z + sz * t - R.z)
        if (d2 < bd2) (bd2 = d2), (tg = { x: sx / Math.sqrt(l2), z: sz / Math.sqrt(l2) })
      }
    }
    // u = sentido de la mano de este lado (la estación a la derecha)
    const sgU = -tg.z * (F.x - R.x) + tg.x * (F.z - R.z) > 0 ? 1 : -1
    const u = { x: tg.x * sgU, z: tg.z * sgU }
    let R2 = R
    const fwdF = (F.x - Fo.x) * u.x + (F.z - Fo.z) * u.z
    if ((k === 'in' && fwdF > 0) || (k === 'out' && fwdF < 0)) {
      const r2 = roadNear(L, Fo.x, Fo.z, true, 70)
      if (r2 && r2.key === rn.key) (F = Fo), (R2 = r2.closest)
    }
    const ddx = R2.x - F.x
    const ddz = R2.z - F.z
    const dd2 = Math.hypot(ddx, ddz) || 1
    // nrm = de la calle hacia la estación
    const nrm = { x: -ddx / dd2, z: -ddz / dd2 }
    const reach = Math.max(0.5, dd2 - (rn.half - 0.3))
    const s0 = Math.min(7, 2 + reach * 0.45)
    const sg = k === 'in' ? -1 : 1
    // Boca en el borde de la calzada, corrida hacia donde viene (entrada) o va (salida) el tránsito
    let Ed = { x: R2.x + nrm.x * (rn.half - 0.3) + u.x * s0 * sg, z: R2.z + nrm.z * (rn.half - 0.3) + u.z * s0 * sg }
    const re = roadNear(L, Ed.x, Ed.z, true, 12)
    if (!re || re.key !== rn.key) Ed = { x: R2.x + nrm.x * (rn.half - 0.3), z: R2.z + nrm.z * (rn.half - 0.3) }
    const Rq = { x: Ed.x - nrm.x * (rn.half - 0.3), z: Ed.z - nrm.z * (rn.half - 0.3) }
    const ry2 = rn.yAt(Ed.x, Ed.z)
    const top = Math.max(y + 0.15, ry2 + 0.24)
    // Curva de la boca (Ed) a la playa (F): sale de la calle en diagonal con el tránsito y llega derecho a la playa
    const Lc = Math.hypot(F.x - Ed.x, F.z - Ed.z)
    const t0 = { x: nrm.x * 0.75 - u.x * sg * 0.66, z: nrm.z * 0.75 - u.z * sg * 0.66 }
    const nS = { x: T.W(S.n[0], S.n[1]).x - T.W(0, 0).x, z: T.W(S.n[0], S.n[1]).z - T.W(0, 0).z }
    const C1 = { x: Ed.x + t0.x * Lc * 0.4, z: Ed.z + t0.z * Lc * 0.4 }
    const C2 = { x: F.x + nS.x * Lc * 0.4, z: F.z + nS.z * Lc * 0.4 }
    const bez = (t) => {
      const a = (1 - t) ** 3, b = 3 * (1 - t) ** 2 * t, c = 3 * (1 - t) * t * t, e = t ** 3
      return { x: a * Ed.x + b * C1.x + c * C2.x + e * F.x, z: a * Ed.z + b * C1.z + c * C2.z + e * F.z }
    }
    const NS = Math.max(6, Math.ceil(Lc / 1.6))
    const curve = []
    for (let j = 0; j <= NS; j++) curve.push(bez(j / NS))
    // Calzada de la bajada: 6,5 m y en la boca se abre (cordón redondeado, ~5 m más). Losas de borde liso
    // (L.joinPolys, el mismo asfalto de la calle): un cuadrilátero por tramo entre los bordes de la curva
    const widAt = (t) => 6.5 + 3 * Math.max(0, 1 - t / 0.3) ** 2
    const edge = curve.map((q, j) => {
      const a2 = curve[Math.max(0, j - 1)], b2 = curve[Math.min(NS, j + 1)]
      const l = Math.hypot(b2.x - a2.x, b2.z - a2.z) || 1
      const nx2 = -(b2.z - a2.z) / l, nz2 = (b2.x - a2.x) / l
      const hw2 = widAt(j / NS) / 2
      return [[q.x + nx2 * hw2, q.z + nz2 * hw2], [q.x - nx2 * hw2, q.z - nz2 * hw2]]
    })
    // La boca apoyada en la línea del cordón (a lo largo de la calle), más ancha: rebaje de vereda con radios
    {
      const Wb = 6.5
      const e1 = edge[1]
      const pA = [Ed.x + u.x * Wb, Ed.z + u.z * Wb], pB = [Ed.x - u.x * Wb, Ed.z - u.z * Wb]
      const dA = Math.hypot(pA[0] - e1[0][0], pA[1] - e1[0][1])
      edge[0] = dA < Math.hypot(pB[0] - e1[0][0], pB[1] - e1[0][1]) ? [pA, pB] : [pB, pA]
    }
    for (let j = 0; j < NS; j++) (L.joinPolys ||= []).push({ pts: convexHull2([edge[j][0], edge[j][1], edge[j + 1][0], edge[j + 1][1]]), y: top - 0.05 })
    ;(L.driveCuts ||= []).push({ pts: curve, half: 6.5 / 2 + 0.6, y: top })
    // Cordones a los dos lados de la bajada (desde que se separa de la calle)
    for (let j = Math.floor(NS * 0.35); j < NS; j++) {
      const A2 = curve[j], B2 = curve[j + 1]
      const l = Math.hypot(B2.x - A2.x, B2.z - A2.z) || 0.1
      const ux2 = (B2.x - A2.x) / l, uz2 = (B2.z - A2.z) / l
      const tm = (j + 0.5) / NS
      const wid = 6.5 + 5.5 * Math.max(0, 1 - tm / 0.45) ** 2
      for (const sd of [-1, 1]) L.boxes.push({ x: (A2.x + B2.x) / 2 + uz2 * sd * (wid / 2 + 0.12), y: top - 0.9, z: (A2.z + B2.z) / 2 - ux2 * sd * (wid / 2 + 0.12), w: 0.24, d: l + 0.3, h: 1.04, ry: Math.atan2(ux2, uz2), color: '#a8a39a', keep: true })
    }
    const at = (t) => {
      const q = bez(t), q2 = bez(Math.min(1, t + 0.02)), q1 = bez(Math.max(0, t - 0.02))
      const l = Math.hypot(q2.x - q1.x, q2.z - q1.z) || 1
      // dir = sentido de marcha (entrada: hacia la playa; salida: hacia la calle)
      const dx2 = ((q2.x - q1.x) / l) * (k === 'in' ? 1 : -1), dz2 = ((q2.z - q1.z) / l) * (k === 'in' ? 1 : -1)
      return { ...q, dx: dx2, dz: dz2, rgt: { x: -dz2, z: dx2 } }
    }
    const paint = (x, z, w2, d2, ry0) => L.boxes.push({ x, y: top + 0.006, z, w: w2, d: d2, h: 0.012, ry: ry0, color: '#f2f2ee', keep: true })
    // Flechas en el sentido de marcha (cuerpo + punta)
    for (const tf of [0.38, 0.72]) {
      const A = at(tf)
      const ry0 = Math.atan2(A.dx, A.dz)
      paint(A.x, A.z, 0.3, 2.2, ry0)
      for (const s2 of [-1, 1]) paint(A.x + A.dx * 0.85 + A.rgt.x * s2 * 0.3, A.z + A.dz * 0.85 + A.rgt.z * s2 * 0.3, 0.26, 1.0, ry0 + s2 * 0.62)
    }
    // Carteles en un poste al costado de afuera (derecha de quien circula)
    const post = (A, side2, h2) => {
      const x = A.x + A.rgt.x * side2, z = A.z + A.rgt.z * side2
      L.boxes.push({ x, z, y: top - 0.3, w: 0.08, d: 0.08, h: h2 + 0.3, ry: Math.atan2(A.dx, A.dz), color: '#4b4f55' })
      return { x, z }
    }
    if (k === 'in') {
      // ENTRADA (mira a los autos que vienen por la calle) en la boca
      const A = at(0.2)
      const q = post(A, 4.6, 2.6)
      L.signs.push({ x: q.x - u.x * 0.06, z: q.z - u.z * 0.06, y: top + 2.25, ry: Math.atan2(-u.x, -u.z), w: 1.5, h: 0.5, text: '⛽ ENTRADA', bg: '#0065BD', fg: '#ffffff' })
      // Contramano: para el que quisiera salir por la entrada (mira hacia la playa)
      const B = at(0.85)
      const q2 = post(B, -4.2, 2.3)
      L.signs.push({ x: q2.x + B.dx * 0.06, z: q2.z + B.dz * 0.06, y: top + 2.05, ry: Math.atan2(B.dx, B.dz), w: 0.75, h: 0.75, euro: 'contramano', text: '' })
    } else {
      // Línea de PARE en la boca + cartel PARE a la derecha de quien sale
      const A = at(0.16)
      const ry0 = Math.atan2(A.dx, A.dz)
      paint(A.x + A.rgt.x * 1.6, A.z + A.rgt.z * 1.6, 3.2, 0.4, ry0)
      const q = post(at(0.24), 4.4, 2.3)
      L.signs.push({ x: q.x - A.dx * 0.06, z: q.z - A.dz * 0.06, y: top + 2.05, ry: Math.atan2(-A.dx, -A.dz), w: 0.8, h: 0.8, euro: 'pare', text: '' })
      // SALIDA (mira a los autos de la playa)
      const B = at(0.8)
      const q2 = post(B, 4.4, 2.6)
      L.signs.push({ x: q2.x - B.dx * 0.06, z: q2.z - B.dz * 0.06, y: top + 2.25, ry: Math.atan2(-B.dx, -B.dz), w: 1.4, h: 0.5, text: 'SALIDA', bg: '#0065BD', fg: '#ffffff' })
      // Contramano para los de la calle (no se entra por la salida)
      const q3 = post(at(0.3), -4.8, 2.3)
      L.signs.push({ x: q3.x + A.dx * 0.06, z: q3.z + A.dz * 0.06, y: top + 2.05, ry: Math.atan2(A.dx, A.dz), w: 0.75, h: 0.75, euro: 'contramano', text: '' })
    }
    L.trees = L.trees.filter((t) => t.keep || segDist(t.x, t.z, curve) > 6)
    L.lamps = L.lamps.filter((l) => l.placed || l.bare || segDist(l.x, l.z, curve) > 5.5)
    // Columna de luz al costado de la bajada (del lado de afuera), con el brazo sobre ella
    {
      const A = at(0.55)
      let ox = A.rgt.x, oz = A.rgt.z
      if (Math.hypot(A.x + ox - p.x, A.z + oz - p.z) < Math.hypot(A.x - ox - p.x, A.z - oz - p.z)) (ox = -ox), (oz = -oz)
      L.lamps.push({ x: A.x + ox * 5.2, z: A.z + oz * 5.2, y: top, modern: true, ry: Math.atan2(-ox, -oz) })
    }
    // Recorrido para manejar: de la calle (eje) por la curva hasta la playa
    const mid = [bez(0.3), bez(0.65)].map((q) => ({ ...q, y: top }))
    ends.push({ F, Q: { x: Rq.x, y: ry2, z: Rq.z }, key: rn.key, k, via: k === 'in' ? mid : mid.slice().reverse() })
  }
  if (ends.length === 2 && ends[0].key && ends[1].key) {
    // Calles ocultas de mano única: calle → entrada → frente a los surtidores → salida → calle. La calle de adelante se
    // parte en los dos puntos (splitForGas, antes de addCars) para que el tránsito pueda doblar y entrar
    const yy = y + 0.15
    const g = (s2) => 'gas:' + id + ':' + s2
    const [I, O] = ends
    // Por adelante de las islas (entre la marquesina y la calle), del lado de la entrada al de la salida
    const loc = (P) => ({ lx: (P.x - p.x) * Math.cos(p.ry || 0) - (P.z - p.z) * Math.sin(p.ry || 0) })
    const sgn = loc(I.F).lx <= loc(O.F).lx ? 1 : -1
    let A = T.W(-sgn * (cw / 2 - 3), cz + cd / 2 + 1.5)
    let Bq = T.W(sgn * (cw / 2 - 3), cz + cd / 2 + 1.5)
    // Entrada/salida por un costado o el fondo: va por adentro del borde de la playa (6 m), no cruzando la estación
    if (side.S !== SIDES[0]) {
      const N = { x: T.W(side.S.n[0], side.S.n[1]).x - T.W(0, 0).x, z: T.W(side.S.n[0], side.S.n[1]).z - T.W(0, 0).z }
      A = { x: I.F.x - N.x * 6, z: I.F.z - N.z * 6 }
      Bq = { x: O.F.x - N.x * 6, z: O.F.z - N.z * 6 }
    }
    L.roads.push({ key: g('in'), pts: [I.Q0 || I.Q, ...(I.via || []).map((q) => ({ ...q, y: yy })), { ...I.F, y: yy }], half: 3.5, hidden: true, a: g('nin'), b: g('fi'), oneway: 1, gas: true, flow: I.flow })
    L.roads.push({ key: g('pass'), pts: [{ ...I.F, y: yy }, { ...A, y: yy }, { ...Bq, y: yy }, { ...O.F, y: yy }], half: 3.5, hidden: true, a: g('fi'), b: g('fo'), oneway: 1, gas: true, gasPass: true })
    L.roads.push({ key: g('out'), pts: [{ ...O.F, y: yy }, ...(O.via || []).map((q) => ({ ...q, y: yy })), O.Q0 || O.Q], half: 3.5, hidden: true, a: g('fo'), b: g('nout'), oneway: 1, gas: true, flow: O.flow })
    ;(L.gasLinks ||= []).push({ at: [[I.Q, I.key, g('nin')], [O.Q, O.key, g('nout')]] })
  } else
    for (const E of ends) L.roads.push({ key: 'gas:' + id + ':' + E.k, pts: [E.Q, { ...E.F, y: y + 0.15 }], half: 3.5, hidden: true, a: 'gas:' + id + ':' + E.k + 'a', b: 'gas:' + id + ':' + E.k + 'b', gas: true })
  addPlaceMeta(L, id, p, T, w, d, h)
}

// Salud (place salud): salita, consultorios, odontología, laboratorio, vacunatorio, veterinaria, base de ambulancias,
// clínica, maternidad, sanatorio y hospital general (guardia con ambulancias + helipuerto en la terraza)
const HEALTH_LOOK = {
  salita: { band: '#1e6fb8', cross: '#1e6fb8', text: 'CENTRO DE SALUD' },
  consultorio: { band: '#00897b', cross: '#00897b', text: 'CONSULTORIOS' },
  odontologia: { band: '#26a69a', cross: '#26a69a', text: 'ODONTOLOGÍA' },
  laboratorio: { band: '#5e35b1', cross: '#5e35b1', text: 'LABORATORIO' },
  vacunatorio: { band: '#0288d1', cross: '#0288d1', text: 'VACUNATORIO' },
  veterinaria: { band: '#43a047', cross: '#43a047', text: 'VETERINARIA' },
  ambulancias: { band: '#d32f2f', cross: '#d32f2f', text: 'EMERGENCIAS 107' },
  clinica: { band: '#1565c0', cross: '#d32f2f', text: 'CLÍNICA' },
  maternidad: { band: '#ec7fa9', cross: '#d32f2f', text: 'MATERNIDAD' },
  sanatorio: { band: '#2e7d32', cross: '#d32f2f', text: 'SANATORIO' },
  hospital: { band: '#c62828', cross: '#d32f2f', text: 'HOSPITAL' },
}
// Hoteles (28/12): variante tamaño_estilo (hostal/mediano/grande/torre × clasico/artdeco/moderno/boutique) o resort.
// Cuerpo en L.towers (ventanas del shader, se prenden de noche), lobby vidriado con puerta giratoria, marquesina con
// alfombra y luces, banderas, cartel con el nombre y estrellas; arriba según estilo: mansarda (clásico), escalonado
// con aguja y neón (art déco), corona de luz y pileta en la terraza (moderno), terraza con pérgola (boutique).
const HOTEL_LOOK = {
  clasico: { body: '#e6dac4', trim: '#c9b994', canopy: '#7a1f2b', sign: '#7a1f2b', fg: '#f3d27a', roof: '#3e4a59' },
  artdeco: { body: '#d9c9a5', trim: '#a88f5c', canopy: '#1d2a3a', sign: '#1d2a3a', fg: '#f5c400' },
  moderno: { body: '#86a9bf', trim: '#d9dde0', canopy: '#2b2f33', sign: '#111418', fg: '#ffffff' },
  boutique: { body: '#9a5a3d', trim: '#2b2b2b', canopy: '#1f1f1f', sign: '#1f1f1f', fg: '#e8d9b0' },
}
// ---------- Estadios y clubes (29/12 "sumá estadios de varios deportes y clubes") ----------
// place estadio (spot) variantes futbol_grande / futbol_chico / rugby / atletismo / tenis / arena / beisbol y place club
// (spot) barrio / tenis / natacion / hockey / polideportivo / golf. Todo en coordenadas locales del lugar (frente = +z).
// Kit: cancha con líneas por deporte, tribunas escalonadas con público (franjas de colores de los dos equipos),
// techo, fachada con puertas numeradas, torres de luz (L.lamps bare arriba = se prenden de noche), tablero, carteles,
// alambrados, sede y gente (L.crowdAreas).
const TEAM_COLORS = [['#1565c0', '#ffffff'], ['#c62828', '#ffffff'], ['#2e7d32', '#ffffff'], ['#fbc02d', '#1565c0'], ['#6a1b9a', '#ffffff'], ['#111111', '#ffffff'], ['#0d47a1', '#fbc02d'], ['#b71c1c', '#111111'], ['#00838f', '#ffffff'], ['#e65100', '#111111']]
function sportsKit(rnd, p, L) {
  const T = placeFrame(p)
  const y = p.y
  const B = (lx, lz, bw, bd, by, bh, c, extra, list = L.boxes) => list.push({ ...T.box(lx, lz, bw, bd, y + by, bh, c), ...(extra || {}) })
  const C = (lx, lz, r, by, bh, c) => L.cyls.push({ ...T.W(lx, lz), y: y + by, r, h: bh, color: c })
  const glow = (lx, lz, hy) => L.lamps.push({ ...T.W(lx, lz), y: y + hy - 5.85, bare: true })
  const sign = (lx, lz, by, sw, sh, text, bg, fg, face = 0) => L.signs.push({ ...T.W(lx, lz), y: y + by, ry: (p.ry || 0) + face, w: sw, h: sh, text, bg, fg })
  // Línea pintada entre dos puntos locales (w = ancho de la línea)
  const line = (ax, az, bx, bz, by = 0.06, w = 0.12, c = '#f4f4f0') => {
    const l = Math.hypot(bx - ax, bz - az)
    if (l < 0.01) return
    const P = T.W((ax + bx) / 2, (az + bz) / 2)
    L.boxes.push({ x: P.x, y: y + by, z: P.z, w, d: l, h: 0.02, ry: (p.ry || 0) + Math.atan2(bx - ax, bz - az), color: c, flat: true })
  }
  const rect = (cx, cz, w, d, by, c) => {
    line(cx - w / 2, cz - d / 2, cx + w / 2, cz - d / 2, by, 0.12, c)
    line(cx - w / 2, cz + d / 2, cx + w / 2, cz + d / 2, by, 0.12, c)
    line(cx - w / 2, cz - d / 2, cx - w / 2, cz + d / 2, by, 0.12, c)
    line(cx + w / 2, cz - d / 2, cx + w / 2, cz + d / 2, by, 0.12, c)
  }
  const arc = (cx, cz, r, a0, a1, by, c = '#f4f4f0', w = 0.12) => {
    const n = Math.max(6, Math.ceil((Math.abs(a1 - a0) * r) / 1.5))
    for (let i = 0; i < n; i++) {
      const t0 = a0 + ((a1 - a0) * i) / n
      const t1 = a0 + ((a1 - a0) * (i + 1)) / n
      line(cx + Math.sin(t0) * r, cz + Math.cos(t0) * r, cx + Math.sin(t1) * r, cz + Math.cos(t1) * r, by, w, c)
    }
  }
  // Pasto con franjas de corte (a lo largo de x)
  const grass = (cx, cz, w, d, by = 0, stripe = 6) => {
    B(cx, cz, w, d, by, 0.05, '#3f8f3a', { flat: true })
    for (let k = 0; k * stripe < w; k += 2) B(cx - w / 2 + stripe * (k + 0.5), cz, Math.min(stripe, w - k * stripe), d, by + 0.05, 0.005, '#4a9c43', { flat: true })
  }
  // Arco de fútbol / hockey (palos, travesaño y red)
  const goal = (cx, cz, face, gw, gh, by = 0.05) => {
    for (const sd of [-1, 1]) B(cx + (sd * gw) / 2, cz, 0.12, 0.12, by, gh, '#ffffff')
    B(cx, cz, gw + 0.12, 0.12, by + gh - 0.12, 0.12, '#ffffff')
    B(cx, cz + face * 1, gw, 2, by, gh * 0.9, '#e8e8e8', { glass: true })
    ;(L.glass ||= []).push(T.box(cx, cz + face * 1, gw, 2, y + by, gh * 0.9, '#ffffff'))
    L.boxes.pop()
  }
  // Tribunas alrededor de un rectángulo libre (fw × fd) desde gap: filas de 0,8 m que suben 0,42 m; sides = qué lados
  // ('n','s','e','o' = +z, −z, +x, −x); público en franjas de 3 m con los colores de los dos equipos
  const team = TEAM_COLORS[Math.floor(rnd() * TEAM_COLORS.length)]
  const team2 = TEAM_COLORS[(TEAM_COLORS.indexOf(team) + 3 + Math.floor(rnd() * 5)) % TEAM_COLORS.length]
  const FANS = [team[0], team[1], team[0], team2[0], '#3a3a3a', '#5d4037', '#8d8d8d', team[0]]
  const stands = (fw, fd, gap, rows, sides, fill = 0.75, seat = '#9ea3a8', base = 0) => {
    const rd = 0.8
    const rise = 0.42
    for (const sd of sides) {
      const alongX = sd === 'n' || sd === 's'
      const sg = sd === 'n' || sd === 'e' ? 1 : -1
      for (let r = 0; r < rows; r++) {
        const off = (alongX ? fd : fw) / 2 + gap + rd * (r + 0.5)
        const len = (alongX ? fw : fd) + 2 * (gap + rd * r) * (alongX ? 1 : 0) + (alongX ? 0 : 2 * gap)
        const top = base + 0.6 + rise * (r + 1)
        if (alongX) B(0, sg * off, len, rd + 0.02, base, top - base, r % 2 ? seat : '#a9aeb3')
        else B(sg * off, 0, rd + 0.02, len, base, top - base, r % 2 ? seat : '#a9aeb3')
        // Público
        if (fill <= 0) continue
        const n = Math.floor(len / 3)
        for (let k = 0; k < n; k++) {
          if (rnd() > fill) continue
          const u = -len / 2 + 1.5 + k * 3
          const c = FANS[Math.floor(rnd() * FANS.length)]
          if (alongX) B(u, sg * (off + 0.1), 2.6, 0.45, top, 0.55 + rnd() * 0.25, c)
          else B(sg * (off + 0.1), u, 0.45, 2.6, top, 0.55 + rnd() * 0.25, c)
        }
      }
    }
    return { outer: rows * rd + gap, top: base + 0.6 + rise * rows }
  }
  // Torre de luz: mástil, cabezal con focos inclinado hacia el centro, luces bare
  const mast = (lx, lz, hh) => {
    C(lx, lz, 0.55, 0, hh, '#b0b5ba')
    const a = Math.atan2(-lx, -lz)
    const P = T.W(lx, lz)
    L.boxes.push({ x: P.x, y: y + hh, z: P.z, w: 7, d: 1, h: 3.4, ry: (p.ry || 0) + a, rx: -0.35, color: '#dfe3e6' })
    for (const u of [-2.4, 0, 2.4]) glow(lx + Math.cos(a) * u - Math.sin(a) * 0.8, lz - Math.sin(a) * u - Math.cos(a) * 0.8, hh + 1.6)
  }
  // Alambrado: postes c/3 m y dos caños (se ve a través)
  const fence = (ax, az, bx, bz, hh = 3.2, c = '#6d7f72') => {
    const l = Math.hypot(bx - ax, bz - az)
    const n = Math.max(1, Math.round(l / 3))
    for (let i = 0; i <= n; i++) B(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, 0.08, 0.08, 0, hh, c)
    const P = T.W((ax + bx) / 2, (az + bz) / 2)
    const ry = (p.ry || 0) + Math.atan2(bx - ax, bz - az)
    for (const hy of [hh - 0.05, 1.2]) L.boxes.push({ x: P.x, y: y + hy, z: P.z, w: 0.06, d: l, h: 0.06, ry, color: c })
    L.glass ||= []
    L.glass.push({ x: P.x, y: y, z: P.z, w: 0.03, d: l, h: hh, ry, color: '#ffffff' })
  }
  const fenceRect = (cx, cz, w, d, hh) => {
    fence(cx - w / 2, cz - d / 2, cx + w / 2, cz - d / 2, hh)
    fence(cx - w / 2, cz + d / 2, cx + w / 2, cz + d / 2, hh)
    fence(cx - w / 2, cz - d / 2, cx - w / 2, cz + d / 2, hh)
    fence(cx + w / 2, cz - d / 2, cx + w / 2, cz + d / 2, hh)
  }
  const crowd = (lx, lz, w, d, n, by = 0.1) => {
    const P = T.W(lx, lz)
    ;(L.crowdAreas ||= []).push({ x: P.x, z: P.z, w, d, ry: p.ry || 0, y: y + by, n, looks: [{ coat: team[0], pants: '#263238', p: 0.45 }, { coat: team[1], pants: '#37474f', p: 0.2 }, { coat: '#5d6d7e', pants: '#2c3e50', p: 0.35 }] })
  }
  const clubName = (p.name || 'Club Atlético Govinda').toUpperCase()
  // Luz de noche sobre una cancha (CityView FieldLights)
  const lit = (lx, lz, fw, fd, tint, by = 0.2) => {
    const P = T.W(lx, lz)
    ;(L.fieldLights ||= []).push({ x: P.x, y: y + by, z: P.z, w: fw, d: fd, ry: p.ry || 0, tint })
  }
  return { lit,  T, y, B, C, glow, sign, line, rect, arc, grass, goal, stands, mast, fence, fenceRect, crowd, team, team2, clubName }
}

// Líneas de cada deporte sobre una cancha centrada en (cx, cz), largo a lo largo de x
function sportLines(K, kind, cx, cz, by = 0.07) {
  const { line, rect, arc, goal, B } = K
  if (kind === 'futbol' || kind === 'futbol5') {
    const W = kind === 'futbol' ? 105 : 40
    const D = kind === 'futbol' ? 68 : 25
    rect(cx, cz, W, D, by)
    line(cx, cz - D / 2, cx, cz + D / 2, by)
    arc(cx, cz, kind === 'futbol' ? 9.15 : 3, 0, Math.PI * 2, by)
    for (const sd of [-1, 1]) {
      const gx = cx + (sd * W) / 2
      if (kind === 'futbol') {
        rect(gx - sd * 8.25, cz, 16.5, 40.3, by)
        rect(gx - sd * 2.75, cz, 5.5, 18.3, by)
        arc(gx - sd * 11, cz, 9.15, sd > 0 ? -Math.PI + 0.93 : 0.93, sd > 0 ? -0.93 : Math.PI - 0.93, by)
      } else rect(gx - sd * 3, cz, 6, 10, by)
      // Arco mirando a la cancha (el ancho va a lo largo de z: se dibuja con cajas sueltas)
      const gw = kind === 'futbol' ? 7.32 : 3
      const gh = kind === 'futbol' ? 2.44 : 2
      for (const s2 of [-1, 1]) B(gx, cz + (s2 * gw) / 2, 0.12, 0.12, by, gh, '#ffffff')
      B(gx, cz, 0.12, gw + 0.12, by + gh - 0.12, 0.12, '#ffffff')
      B(gx + sd * 1, cz, 2, gw, by + gh - 0.05, 0.04, '#e6e6e6')
      B(gx + sd * 2, cz, 0.05, gw, by, gh * 0.85, '#e6e6e6')
    }
    void goal
  } else if (kind === 'rugby') {
    rect(cx, cz, 120, 70, by)
    for (const x of [-50, -28, 0, 28, 50]) line(cx + x, cz - 35, cx + x, cz + 35, by)
    for (const sd of [-1, 1]) {
      const gx = cx + sd * 50
      for (const s2 of [-1, 1]) B(gx, cz + s2 * 2.8, 0.2, 0.2, by, 12, '#ffffff')
      B(gx, cz, 0.18, 5.6, by + 3, 0.18, '#ffffff')
      for (const s2 of [-1, 1]) B(gx, cz + s2 * 2.8, 0.5, 0.5, by, 1.8, K.team[0])
    }
  } else if (kind === 'hockey') {
    rect(cx, cz, 91.4, 55, by)
    for (const x of [-22.9, 0, 22.9]) line(cx + x, cz - 27.5, cx + x, cz + 27.5, by)
    for (const sd of [-1, 1]) {
      const gx = cx + sd * 45.7
      arc(gx, cz, 14.63, sd > 0 ? -Math.PI : 0, sd > 0 ? 0 : Math.PI, by)
      for (const s2 of [-1, 1]) B(gx, cz + s2 * 1.83, 0.1, 0.1, by, 2.14, '#ffffff')
      B(gx, cz, 0.1, 3.76, by + 2.04, 0.1, '#ffffff')
      B(gx + sd * 0.6, cz, 1.2, 3.66, by, 0.46, '#e6e6e6')
    }
  } else if (kind === 'tenis') {
    rect(cx, cz, 23.77, 10.97, by)
    for (const sd of [-1, 1]) line(cx - 11.885, cz + sd * 4.115, cx + 11.885, cz + sd * 4.115, by)
    for (const sd of [-1, 1]) line(cx + sd * 6.4, cz - 4.115, cx + sd * 6.4, cz + 4.115, by)
    line(cx - 6.4, cz, cx + 6.4, cz, by)
    // Red
    B(cx, cz, 0.06, 12.8, by, 0.95, '#f4f4f0')
    for (const sd of [-1, 1]) B(cx, cz + sd * 6.4, 0.12, 0.12, by, 1.07, '#2e2e2e')
  } else if (kind === 'basquet') {
    rect(cx, cz, 28, 15, by)
    line(cx, cz - 7.5, cx, cz + 7.5, by)
    arc(cx, cz, 1.8, 0, Math.PI * 2, by)
    for (const sd of [-1, 1]) {
      const gx = cx + sd * 14
      rect(gx - sd * 2.9, cz, 5.8, 4.9, by)
      arc(gx - sd * 1.575, cz, 6.75, sd > 0 ? -Math.PI : 0, sd > 0 ? 0 : Math.PI, by)
      // Aro: poste, tablero, aro
      B(gx + sd * 1.2, cz, 0.25, 0.25, by, 3.4, '#37474f')
      B(gx - sd * 0.1, cz, 0.06, 1.8, by + 2.9, 1.05, '#ffffff')
      B(gx - sd * 0.45, cz, 0.45, 0.45, by + 3.05, 0.03, '#e65100')
    }
  }
}

function sportsVenue(rnd, p0, L, id, doc) {
  const { w, d, h } = sizeOf(p0)
  // Base: el predio es una plataforma apenas por encima del terreno más alto que tiene debajo (si no, en lomas el pasto
  // asomaba por el piso); el costado baja hasta el terreno más bajo
  let gMax = -Infinity
  let gMin = Infinity
  {
    const T0 = placeFrame(p0)
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) {
      const q = T0.W(-w / 2 + (w * i) / 6, -d / 2 + (d * j) / 6)
      const g = heightAt(doc.terrain, q.x, q.z)
      gMax = Math.max(gMax, g)
      gMin = Math.min(gMin, g)
    }
  }
  const p = { ...p0, y: Math.max(p0.y, gMax) + 0.03 }
  const K = sportsKit(rnd, p, L)
  const { B, C, glow, sign, line, arc, grass, stands, mast, fence, fenceRect, crowd, team, clubName, lit } = K
  const v = p.variant || (p.type === 'estadio' ? 'futbol_grande' : 'barrio')
  const facade = (outerW, outerD, hh, col, doors) => {
    // Muro exterior con puertas numeradas en los cuatro lados y luces
    for (const [alongX, sg] of [[true, 1], [true, -1], [false, 1], [false, -1]]) {
      const len = alongX ? outerW : outerD
      const off = (alongX ? outerD : outerW) / 2
      if (alongX) B(0, sg * off, len, 0.6, 0, hh, col)
      else B(sg * off, 0, 0.6, len, 0, hh, col)
      const n = Math.max(1, Math.floor(len / 40))
      for (let k = 0; k < n && doors; k++) {
        const u = -len / 2 + (len / n) * (k + 0.5)
        const num = doors.n++
        if (alongX) {
          B(u, sg * (off + 0.05), 5, 0.6, 0, 4, '#2b2f33')
          sign(u, sg * (off + 0.4), 4.6, 4, 0.9, 'PUERTA ' + num, team[0], team[1], sg > 0 ? 0 : Math.PI)
          glow(u, sg * (off + 1.5), 4.4)
        } else {
          B(sg * (off + 0.05), u, 0.6, 5, 0, 4, '#2b2f33')
          sign(sg * (off + 0.4), u, 4.6, 4, 0.9, 'PUERTA ' + num, team[0], team[1], sg > 0 ? Math.PI / 2 : -Math.PI / 2)
          glow(sg * (off + 1.5), u, 4.4)
        }
      }
    }
  }
  // Piso del predio
  B(0, 0, w, d, Math.min(-0.25, gMin - p.y - 0.3), Math.max(0.25, p.y - gMin + 0.3), '#bdb7ab', { keep: true })
  if (p.type === 'estadio') {
    const name = (p.name || (v === 'arena' ? 'Arena Govinda' : 'Estadio Govinda')).toUpperCase()
    if (v === 'arena') {
      // Arena techada redonda: cuerpo, franja vidriada, anillo LED, cúpula baja, entradas
      const R = Math.min(w, d) / 2 - 4
      C(0, 0, R, 0, h - 4, '#d7d9dc')
      C(0, 0, R + 0.2, 4.5, 3.2, '#5b7f95')
      C(0, 0, R + 0.3, h - 7, 1.2, team[0])
      C(0, 0, R + 1.5, h - 4, 0.8, '#eceff1')
      C(0, 0, R * 0.8, h - 3.2, 1.6, '#cfd8dc')
      C(0, 0, R * 0.5, h - 1.6, 1.6, '#b0bec5')
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2
        const lx = Math.sin(a) * (R + 0.4)
        const lz = Math.cos(a) * (R + 0.4)
        const P = K.T.W(lx, lz)
        L.boxes.push({ x: P.x, y: K.y, z: P.z, w: 6, d: 1.2, h: 4.2, ry: (p.ry || 0) + a, color: '#263238' })
        L.signs.push({ x: P.x + Math.sin((p.ry || 0) + a) * 0.7, y: K.y + 5, z: P.z + Math.cos((p.ry || 0) + a) * 0.7, ry: (p.ry || 0) + a, w: 4.5, h: 0.9, text: 'PUERTA ' + (k + 1), bg: team[0], fg: team[1] })
        L.lamps.push({ x: P.x + Math.sin((p.ry || 0) + a) * 2, y: K.y + 4.6 - 5.85, z: P.z + Math.cos((p.ry || 0) + a) * 2, bare: true })
      }
      sign(0, R + 2.2, h - 10, Math.min(R * 0.7, 4 + name.length * 1.3), 3, name, '#111111', '#ffffff')
      sign(0, -R - 2.2, h - 10, Math.min(R * 0.7, 4 + name.length * 1.3), 3, name, '#111111', '#ffffff', Math.PI)
      // Pantalla LED con el próximo evento
      sign(R * 0.75, R * 0.75, 6, 8, 4.5, '🏀 HOY 21:00 · GOVINDA vs PRAGA', '#0b1a2a', '#ffd54f', Math.PI / 4)
      crowd(0, R + 8, R * 1.6, 10, 18)
      return
    }
    // Cancha y tribunas según el deporte
    const FIELD = { futbol_grande: [113, 76, 'futbol'], futbol_chico: [109, 72, 'futbol'], rugby: [128, 76, 'rugby'], atletismo: [178, 98, 'atletismo'], tenis: [40, 22, 'tenis'], beisbol: [120, 120, 'beisbol'] }[v] || [113, 76, 'futbol']
    const [fw, fd, kind] = FIELD
    const rows = { futbol_grande: Math.floor((Math.min(w - fw, d - fd) / 2 - 6) / 0.8), futbol_chico: Math.floor((Math.min(w - fw, d - fd) / 2 - 5) / 0.8), rugby: Math.floor((Math.min(w - fw, d - fd) / 2 - 6) / 0.8), atletismo: Math.floor(((d - fd) / 2 - 6) / 0.8), tenis: Math.floor((Math.min(w - fw, d - fd) / 2 - 4) / 0.8), beisbol: 14 }[v] || 20
    if (kind === 'atletismo') {
      // Pista de 8 carriles (roja) con dos rectas y dos curvas, fútbol adentro
      // Óvalo rojo: rectángulo de las rectas + dos medios círculos (cilindros que el pasto tapa adentro)
      B(0, 0, 84.4, 2 * 46.3, 0, 0.05, '#b5452f', { flat: true })
      for (const sx of [-1, 1]) C(sx * 42.2, 0, 46.3, 0, 0.05, '#b5452f')
      grass(0, 0, 100, 64, 0.06)
      sportLines(K, 'futbol', 0, 0, 0.13)
      const R0 = 36.5
      for (let ln = 0; ln <= 8; ln++) {
        const r = R0 + ln * 1.22
        line(-42.2, -r, 42.2, -r, 0.08)
        line(-42.2, r, 42.2, r, 0.08)
        arc(42.2, 0, r, 0, Math.PI, 0.08)
        arc(-42.2, 0, r, Math.PI, Math.PI * 2, 0.08)
      }
    } else if (kind === 'beisbol') {
      grass(0, 0, fw, fd, 0)
      // Diamante de tierra girado 45°, bases, montículo y líneas de foul
      const Pd = K.T.W(-fw / 2 + 32, 0)
      L.boxes.push({ x: Pd.x, y: K.y + 0.05, z: Pd.z, w: 38, d: 38, h: 0.03, ry: (p.ry || 0) + Math.PI / 4, color: '#b98a5a', flat: true })
      const Pg = K.T.W(-fw / 2 + 32, 0)
      L.boxes.push({ x: Pg.x, y: K.y + 0.08, z: Pg.z, w: 24, d: 24, h: 0.02, ry: (p.ry || 0) + Math.PI / 4, color: '#3f8f3a', flat: true })
      const home = [-fw / 2 + 32 - 19.4, 0]
      for (const [bx, bz] of [[0, 19.4], [19.4, 0], [0, -19.4]]) B(home[0] + 19.4 + (bx - 19.4) + 0, bz, 0.4, 0.4, 0.12, 0.08, '#ffffff')
      B(home[0], 0, 0.45, 0.45, 0.12, 0.05, '#ffffff')
      C(home[0] + 18.4, 0, 2.7, 0.05, 0.25, '#b98a5a')
      line(home[0], 0, home[0] + 85, 85, 0.12, 0.15)
      line(home[0], 0, home[0] + 85, -85 , 0.12, 0.15)
    } else {
      grass(0, 0, fw, fd, 0, kind === 'tenis' ? 3 : 6)
      if (kind === 'tenis') B(0, 0, 36, 18, 0.05, 0.03, '#2f6fa8', { flat: true })
      sportLines(K, kind, 0, 0, kind === 'tenis' ? 0.1 : 0.08)
    }
    lit(0, 0, fw + 6, fd + 6, kind === 'tenis' ? '#4f7fa8' : kind === 'atletismo' ? '#8f7f5a' : '#5f9f52')
    const sides = v === 'futbol_chico' ? ['n', 's', 'e', 'o'] : v === 'atletismo' ? ['n', 's'] : v === 'beisbol' ? ['o', 's', 'n'] : ['n', 's', 'e', 'o']
    const st = stands(fw, fd, kind === 'tenis' ? 2 : 3, Math.max(6, rows), sides, v === 'futbol_grande' ? 0.85 : 0.65)
    const ow = fw + 2 * st.outer + 2
    const od = fd + 2 * st.outer + 2
    // Fachada / muro de atrás de las tribunas hasta la altura del lugar
    const fh = Math.max(st.top + 1.2, v === 'futbol_grande' || v === 'rugby' || v === 'tenis' ? h - 0.6 : st.top + 1.2)
    facade(Math.min(w - 2, ow), Math.min(d - 2, od), fh, v === 'futbol_grande' ? '#cfd3d6' : '#b9b3a6', { n: 1 })
    // Techo voladizo sobre las tribunas (grande, rugby, tenis)
    if (v === 'futbol_grande' || v === 'rugby' || v === 'tenis') {
      const rd = st.outer * 0.7
      for (const sd of sides) {
        const alongX = sd === 'n' || sd === 's'
        const sg = sd === 'n' || sd === 'e' ? 1 : -1
        const off = (alongX ? fd : fw) / 2 + st.outer - rd / 2 + 1
        const len = (alongX ? ow : od) - 2
        if (alongX) B(0, sg * off, len, rd, h - 1, 0.7, '#eceff1')
        else B(sg * off, 0, rd, len, h - 1, 0.7, '#eceff1')
        // Luces bajo el techo, mirando a la cancha
        const n = Math.floor(len / 14)
        for (let k = 0; k < n; k++) {
          const u = -len / 2 + 7 + k * 14
          if (alongX) glow(u, sg * (off - rd / 2 + 1), h - 1.4)
          else glow(sg * (off - rd / 2 + 1), u, h - 1.4)
        }
      }
    } else {
      // Torres de luz en las cuatro esquinas
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) mast(sx * (ow / 2 - 3), sz * (od / 2 - 3), Math.max(28, st.top + 20))
    }
    // Tablero y carteles
    const tz = sides.includes('e') ? 'e' : 'n'
    if (tz === 'e') sign(fw / 2 + st.outer - 1, 0, st.top + 1.5, 16, 6, `GOVINDA  2 – 1  VISITANTE`, '#0b1a2a', '#ffd54f', -Math.PI / 2)
    else sign(0, fd / 2 + st.outer - 1, st.top + 1.5, 16, 6, `GOVINDA  2 – 1  VISITANTE`, '#0b1a2a', '#ffd54f', Math.PI)
    sign(0, Math.min(d - 2, od) / 2 + 0.4, fh - 3, Math.min(ow * 0.6, 4 + name.length * 1.6), 3.2, name, team[0], team[1])
    sign(0, -Math.min(d - 2, od) / 2 - 0.4, fh - 3, Math.min(ow * 0.6, 4 + name.length * 1.6), 3.2, name, team[0], team[1], Math.PI)
    // Publicidad al borde de la cancha
    const ADS = ['MALÁ ARGENTA', 'YPF', 'GOVINDA TV', 'TRANSPORTES TNG', 'CERVEZA PRAGA', 'BANCO GOVINDA']
    if (kind === 'futbol' || kind === 'rugby' || kind === 'hockey') {
      for (const sg of [-1, 1]) for (let k = 0; k < 6; k++) sign(-fw / 2 + fw / 12 + (k * fw) / 6, sg * (fd / 2 + 1.2), 0.5, fw / 6 - 1, 0.9, ADS[(k + (sg > 0 ? 0 : 3)) % ADS.length], k % 2 ? '#0d47a1' : '#111111', '#ffffff', sg > 0 ? Math.PI : 0)
    }
    // Bancos de suplentes
    if (kind !== 'tenis' && kind !== 'beisbol') for (const sx of [-1, 1]) B(sx * 12, -fd / 2 - 1.8, 8, 1.6, 0, 2.2, '#90a4ae', { glass: false })
    // Gente afuera (hinchas yendo y viniendo)
    crowd(0, Math.min(d - 2, od) / 2 + 8, Math.min(ow, w), 12, 22)
    return
  }
  // ----- Clubes -----
  const sede = (lx, lz, sw, sdp, sh, face = 1) => {
    B(lx, lz, sw, sdp, 0, sh, '#efe7d6', null, L.shops)
    B(lx, lz, sw + 0.4, sdp + 0.4, sh, 0.5, team[0])
    B(lx, lz + face * (sdp / 2 + 1.5), sw * 0.7, 3, 3, 0.25, '#5d4037')
    for (const sx of [-1, 1]) B(lx + sx * sw * 0.33, lz + face * (sdp / 2 + 2.8), 0.2, 0.2, 0, 3, '#5d4037')
    sign(lx, lz + face * (sdp / 2 + 0.25), sh - 1.4, Math.min(sw * 0.95, 3 + clubName.length * 0.75), 1.3, clubName, team[0], team[1], face > 0 ? 0 : Math.PI)
    // Escudo
    C(lx + sw * 0.38, lz + face * (sdp / 2 + 0.1), 0.9, sh - 2.3, 0.05, team[1])
    for (const u of [-sw * 0.25, 0, sw * 0.25]) glow(lx + u, lz + face * (sdp / 2 + 1.8), 2.9)
    // Bandera del club
    C(lx - sw / 2 - 1.5, lz + face * (sdp / 2 + 2), 0.07, 0, 8, '#cfd8dc')
    L.flags ||= []
    const P = K.T.W(lx - sw / 2 - 1.5, lz + face * (sdp / 2 + 2))
    L.flags.push({ x: P.x, y: K.y + 6.6, z: P.z, ry: p.ry || 0, w: 2.4, h: 1.5, country: 'ar' })
  }
  const lights = (cx, cz, fw2, fd2, hh = 12) => {
    lit(cx, cz, fw2, fd2, '#9a8a6a')
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const lx = cx + sx * (fw2 / 2 + 1)
      const lz = cz + sz * (fd2 / 2 + 1)
      C(lx, lz, 0.15, 0, hh, '#9ea3a8')
      B(lx, lz, 1.6, 0.4, hh, 0.6, '#dfe3e6')
      glow(lx - sx * 0.3, lz - sz * 0.3, hh - 0.2)
    }
  }
  const fz = d / 2 - 7
  if (v === 'barrio') {
    // Fútbol 5 sintético con alambrado alto, básquet al aire libre, quincho con parrilla, sede adelante
    B(-w / 4 + 1, -4, 42, 27, 0.05, 0.05, '#3a8f47', { flat: true })
    sportLines(K, 'futbol5', -w / 4 + 1, -4, 0.11)
    fenceRect(-w / 4 + 1, -4, 43, 28, 5)
    lights(-w / 4 + 1, -4, 43, 28, 9)
    B(w / 4 + 3, -8, 30, 17, 0.05, 0.05, '#c56a3f', { flat: true })
    sportLines(K, 'basquet', w / 4 + 3, -8, 0.11)
    fenceRect(w / 4 + 3, -8, 31, 18, 3)
    lights(w / 4 + 3, -8, 31, 18, 8)
    // Tribunita
    stands(42, 27, 1, 4, ['s'], 0.4, '#9ea3a8')
    // Quincho con parrilla y mesas
    B(w / 4 + 3, fz - 4, 14, 6, 0, 0.15, '#c9c0ae')
    B(w / 4 + 3, fz - 4, 15, 7, 3.2, 0.3, '#8d6e63')
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(w / 4 + 3 + sx * 7, fz - 4 + sz * 3, 0.25, 0.25, 0, 3.2, '#6d4c41')
    B(w / 4 + 9, fz - 4, 1.4, 1.2, 0, 1.4, '#8d4a3a')
    C(w / 4 + 9, fz - 4, 0.25, 1.4, 2.2, '#5d4037')
    for (const sx of [-1, 0, 1]) B(w / 4 + 1 + sx * 3.2, fz - 4, 2.2, 0.9, 0.7, 0.08, '#a1887f')
    glow(w / 4 + 3, fz - 4, 3)
    sede(-w / 4 + 1, fz - 2, 24, 8, 7)
    crowd(0, -4, w - 6, 30, 16)
    return
  }
  if (v === 'tenis') {
    for (let i = 0; i < 4; i++) {
      const cx = -w / 2 + 10 + i * 19.5
      const cz = -6
      B(cx, cz, 18.3, 36, 0.05, 0.04, '#c4673b', { flat: true })
      // la cancha va a lo largo de z
      const Kz = { ...K, rect: (x, z, ww, dd, by) => K.rect(x, z, dd, ww, by), line: (ax, az, bx, bz, by, ww, c) => K.line(az + cx - cz, ax - cx + cz, bz + cx - cz, bx - cx + cz, by, ww, c) }
      void Kz
      K.rect(cx, cz, 10.97, 23.77, 0.1)
      for (const sd of [-1, 1]) K.line(cx + sd * 4.115, cz - 11.885, cx + sd * 4.115, cz + 11.885, 0.1)
      for (const sd of [-1, 1]) K.line(cx - 4.115, cz + sd * 6.4, cx + 4.115, cz + sd * 6.4, 0.1)
      K.line(cx, cz - 6.4, cx, cz + 6.4, 0.1)
      B(cx, cz, 12.8, 0.06, 0.05, 0.95, '#f4f4f0')
      fenceRect(cx, cz, 18.3, 36, 3.5)
      if (i % 2 === 0) lights(cx + 9.75, cz, 37.5, 36, 9)
    }
    sede(0, fz - 1, 26, 9, 6.5)
    crowd(0, fz - 9, w - 8, 6, 10)
    return
  }
  if (v === 'natacion') {
    // Pileta olímpica 50 × 25 con andariveles, pileta chica, solárium, trampolín, vestuarios
    B(-6, -6, 54, 29, 0, 0.2, '#e6e1d6')
    B(-6, -6, 50, 25, 0.2, 0.03, '#2fa3d6')
    for (let k = 1; k < 10; k++) B(-6, -6 - 12.5 + k * 2.5, 50, 0.12, 0.24, 0.04, k % 2 ? '#e53935' : '#fdd835')
    for (let k = 0; k < 10; k++) B(-6 - 25 - 0.6, -6 - 12.5 + 1.25 + k * 2.5, 0.9, 0.7, 0.2, 0.75, '#ffffff')
    B(w / 2 - 12, -10, 14, 10, 0, 0.2, '#e6e1d6')
    B(w / 2 - 12, -10, 12, 8, 0.2, 0.03, '#4fc3f7')
    B(-6 + 25 + 1.5, 4, 1.2, 4, 0, 3, '#eceff1')
    B(-6 + 25 - 0.5, 4, 3.5, 0.7, 3, 0.15, '#90caf9')
    for (let k = 0; k < 10; k++) B(-28 + k * 5, -6 - 12.5 - 3.2, 0.7, 1.9, 0.2, 0.35, '#ffffff')
    for (let k = 0; k < 5; k++) {
      C(-26 + k * 10, -6 - 12.5 - 5, 0.05, 0, 2.4, '#8d6e63')
      C(-26 + k * 10, -6 - 12.5 - 5, 1.4, 2.4, 0.12, k % 2 ? team[0] : '#ffffff')
    }
    lights(-6, -6, 54, 29, 10)
    sede(0, fz - 1, 30, 9, 6.5)
    sign(-6, -6 + 15, 0.4, 12, 0.8, '50 m · 8 ANDARIVELES', '#0d47a1', '#ffffff', Math.PI)
    crowd(-6, -6 - 12.5 - 4, 50, 5, 12)
    return
  }
  if (v === 'hockey') {
    B(0, -6, 98, 61, 0.05, 0.05, '#1e5fb4', { flat: true })
    B(0, -6, 91.4, 55, 0.1, 0.005, '#2a6fc9', { flat: true })
    sportLines(K, 'hockey', 0, -6, 0.13)
    fenceRect(0, -6, 99, 62, 3)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.mast(sx * 46, -6 + sz * 33, 18)
    lit(0, -6, 98, 61, '#3f6fb0')
    stands(98, 61, 1, 6, ['n'], 0.55, '#9ea3a8')
    sede(-28, fz + 0.5, 30, 6, 6)
    crowd(28, fz - 1, 30, 6, 10)
    return
  }
  if (v === 'polideportivo') {
    // Gimnasio techado (nave con techo curvo) + 2 canchas al aire libre
    const gw = 44
    const gd = 30
    B(-w / 2 + gw / 2 + 3, -6, gw, gd, 0, h - 3, '#dfe3e6', null, L.shops)
    // Techo de bóveda: tablas a lo largo de un arco (radio para que cubra el fondo de la nave)
    const A = 0.9
    const Rv = gd / 2 / Math.sin(A)
    const nv = 8
    for (let k = 0; k < nv; k++) {
      const a = -A + ((k + 0.5) / nv) * 2 * A
      const P = K.T.W(-w / 2 + gw / 2 + 3, -6 + Math.sin(a) * Rv)
      L.boxes.push({ x: P.x, y: K.y + h - 3 + Rv * (Math.cos(a) - Math.cos(A)) - 0.2, z: P.z, w: gw + 0.6, d: ((2 * A) / nv) * Rv + 0.15, h: 0.4, ry: p.ry || 0, rx: a, color: k % 2 ? team[0] : '#dfe3e6' })
    }
    sign(-w / 2 + gw / 2 + 3, -6 + gd / 2 + 0.3, h - 5.5, 18, 1.6, 'POLIDEPORTIVO', team[0], team[1])
    B(-w / 2 + gw / 2 + 3, -6 + gd / 2 + 0.1, 6, 0.4, 0, 3.2, '#263238')
    glow(-w / 2 + gw / 2 + 3, -6 + gd / 2 + 1.5, 3.6)
    const cx = w / 2 - 18
    B(cx, -14, 30, 18, 0.05, 0.05, '#3f7f9f', { flat: true })
    sportLines(K, 'basquet', cx, -14, 0.11)
    fenceRect(cx, -14, 31, 19, 3)
    B(cx, 9, 22, 13, 0.05, 0.05, '#c56a3f', { flat: true })
    K.rect(cx, 9, 18, 9, 0.11)
    K.line(cx, 4.5, cx, 13.5, 0.11)
    B(cx, 9, 0.06, 10, 0.05, 2.43, '#f4f4f0', { glass: false })
    fenceRect(cx, 9, 23, 14, 3)
    lights(cx, -14, 31, 19, 9)
    sede(-w / 2 + gw / 2 + 3, fz + 1, 24, 6, 5.5)
    crowd(cx, -2, 26, 6, 12)
    return
  }
  if (v === 'golf') {
    // Césped claro, calles (fairways) más claras, greens con bandera, búnkers, laguna, club house
    B(0, 0, w, d, -0.05, 0.08, '#5aa04a', { flat: true })
    const holes = [[-w * 0.32, -d * 0.25], [-w * 0.05, -d * 0.32], [w * 0.28, -d * 0.18], [w * 0.3, d * 0.12], [-w * 0.25, d * 0.08]]
    let prev = [0, d / 2 - 22]
    holes.forEach(([hx, hz], i) => {
      const l = Math.hypot(hx - prev[0], hz - prev[1])
      const P = K.T.W((hx + prev[0]) / 2, (hz + prev[1]) / 2)
      L.boxes.push({ x: P.x, y: K.y + 0.03, z: P.z, w: 26, d: l, h: 0.02, ry: (p.ry || 0) + Math.atan2(hx - prev[0], hz - prev[1]), color: '#77bd5d', flat: true })
      C(hx, hz, 11, 0.05, 0.03, '#8fd16f')
      C(hx, hz, 0.05, 0.08, 2.4, '#ffffff')
      B(hx + 0.4, hz, 0.8, 0.05, 1.9, 0.5, i % 2 ? '#e53935' : '#fdd835')
      C(hx + 13, hz + 7, 4.5, 0.05, 0.03, '#e8d9a8')
      C(hx - 9, hz - 12, 3.5, 0.05, 0.03, '#e8d9a8')
      B(prev[0], prev[1], 6, 6, 0.06, 0.05, '#4f9a44')
      sign(prev[0] + 4, prev[1], 0.3, 1.6, 0.9, 'HOYO ' + (i + 1), '#1b5e20', '#ffffff')
      for (let k = 0; k < 6; k++) L.trees.push({ ...K.T.W(hx + (rnd() - 0.5) * 70, hz + (rnd() - 0.5) * 50 + 30), y: K.y, s: 0.9 + rnd() * 0.5, kind: rnd() < 0.4 ? 'conifera' : 'redondo' })
      prev = [hx, hz]
    })
    C(w * 0.05, d * 0.1, 22, 0.02, 0.05, '#3d8fb8')
    sede(0, d / 2 - 10, 30, 10, 6.5)
    for (let k = 0; k < 4; k++) B(-10 + k * 2.2, d / 2 - 20, 1.3, 2.4, 0, 1.7, '#fafafa')
    crowd(0, 0, w * 0.8, d * 0.7, 14)
    return
  }
}

function hotel(rnd, p, L, id) {
  const { w, d, h } = sizeOf(p)
  const T = placeFrame(p)
  const y = p.y
  const v = p.variant || 'mediano_clasico'
  const B = (lx, lz, bw, bd, by, bh, c, list = L.boxes) => list.push(T.box(lx, lz, bw, bd, by, bh, c))
  const glow = (lx, lz, hy) => L.lamps.push({ ...T.W(lx, lz), y: y + hy - 5.85, bare: true })
  const name = (p.name || 'Hotel').toUpperCase()
  if (v === 'resort') {
    // Edificio bajo en U alrededor de la pileta, jardín con palmeras, reposeras y sombrillas
    const lk = HOTEL_LOOK.clasico
    const bd = 14
    B(0, d / 2 - bd / 2 - 2, w - 4, bd, y, h, '#f1ece2', L.towers)
    for (const sd of [-1, 1]) B(sd * (w / 2 - 9), -4, 14, d - 30, y, h - 6, '#f1ece2', L.towers)
    B(0, d / 2 - bd / 2 - 2, w - 3, bd + 1, y + h, 0.6, '#d8cdb8')
    for (const sd of [-1, 1]) B(sd * (w / 2 - 9), -4, 15, d - 29, y + h - 6, 0.6, '#d8cdb8')
    L.roofs.push({ ...T.W(0, d / 2 - bd / 2 - 2), y: y + h + 0.6, w: w - 2, d: bd + 2, h: 3, ry: p.ry, color: '#b5553c' })
    // Pileta con borde, solárium y bar
    B(0, -8, w * 0.42, d * 0.32, y, 0.15, '#d9d2c4')
    B(0, -8, w * 0.38, d * 0.27, y + 0.15, 0.03, '#3fb6d8')
    for (let k = 0; k < 8; k++) {
      const lx = -w * 0.18 + (k * w * 0.36) / 7
      B(lx, -8 + d * 0.17 + 1.6, 0.7, 1.9, y + 0.15, 0.35, '#ffffff')
      if (k % 2 === 0) {
        B(lx, -8 + d * 0.17 + 3.4, 0.08, 0.08, y, 2.4, '#8d6e63')
        B(lx, -8 + d * 0.17 + 3.4, 2.6, 2.6, y + 2.4, 0.15, k % 4 ? '#f4f1ea' : '#e0703c')
      }
    }
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2
      L.trees.push({ ...T.W(Math.cos(a) * w * 0.3, -8 + Math.sin(a) * d * 0.24), y, s: 0.9 + rnd() * 0.3, kind: 'palmera' })
    }
    B(-w * 0.3, -d / 2 + 6, 6, 3, y, 1.1, '#8d6e63')
    B(-w * 0.3, -d / 2 + 6, 7, 4, y + 2.6, 0.3, '#c9a86a')
    // Entrada con marquesina y cartel
    B(0, d / 2 + 1.5, 12, 5, y + 4.2, 0.35, lk.canopy)
    for (const sd of [-1, 1]) B(sd * 5.5, d / 2 + 3.7, 0.25, 0.25, y, 4.2, '#c9a86a')
    for (const lx of [-3, 3]) glow(lx, d / 2 + 1.5, 4)
    L.signs.push({ ...T.W(0, d / 2 + 4.05), y: y + 4.75, ry: p.ry, w: 11, h: 0.75, text: name + ' RESORT', bg: lk.sign, fg: lk.fg })
    L.signs.push({ ...T.W(0, d / 2 - 0.9), y: y + h - 2, ry: p.ry, w: Math.min(w * 0.5, name.length * 1.4 + 2), h: 2, text: name, bg: lk.sign, fg: lk.fg })
    return
  }
  const [size, style] = v.split('_')
  const lk = HOTEL_LOOK[style] || HOTEL_LOOK.clasico
  const lobby = size === 'hostal' ? 3.6 : 5.2
  const bodyD = d - 4
  const bz = -2
  const fz = bz + bodyD / 2
  // Cuerpo con ventanas (L.towers) sobre el lobby; art déco escalonado arriba
  const steps = style === 'artdeco' && size !== 'hostal' ? 2 : 0
  const mainH = steps ? h * 0.72 : h
  // Planta baja con el estilo del hotel (antes caja gris oscura: costados y fondo negros): mismo revoque/ladrillo con
  // ventanas, zócalo y banda de moldura; adelante va el lobby vidriado
  B(0, bz, w, bodyD, y, lobby, lk.body, L.towers)
  B(0, bz, w + 0.2, bodyD + 0.2, y, 0.7, lk.trim)
  B(0, bz, w + 0.2, bodyD + 0.2, y + lobby - 0.35, 0.35, lk.trim)
  B(0, bz, w, bodyD, y + lobby, mainH - lobby, lk.body, L.towers)
  if (steps) {
    B(0, bz - 1, w * 0.74, bodyD * 0.74, y + mainH, h * 0.16, lk.body, L.towers)
    B(0, bz - 1, w * 0.5, bodyD * 0.5, y + mainH + h * 0.16, h * 0.12, lk.body, L.towers)
    for (const [k, f] of [[0, 1], [1, 0.74], [2, 0.5]]) B(0, bz - (k ? 1 : 0), w * f + 0.3, bodyD * f + 0.3, y + (k === 0 ? mainH : k === 1 ? mainH + h * 0.16 : h) - 0.4, 0.5, lk.trim)
    // Aguja y franjas verticales
    B(0, bz - 1, 0.8, 0.8, y + h, h * 0.12, lk.trim)
    for (const lx of [-w * 0.25, 0, w * 0.25]) B(lx, fz + 0.12, 0.6, 0.3, y + lobby, mainH - lobby, lk.trim)
  }
  // Lobby: vidriado, puerta giratoria, banda arriba
  B(0, fz + 0.06, w - 2, 0.12, y + 0.2, lobby - 0.8, '#7fa6bd')
  for (let lx = -w / 2 + 1; lx <= w / 2 - 1; lx += 3) B(lx, fz + 0.12, 0.2, 0.2, y, lobby - 0.5, '#2b2f33')
  B(0, fz + 0.6, 2.6, 1.2, y, 2.8, '#9fb7c6')
  B(0, fz + 0.6, 2.8, 1.4, y + 2.8, 0.2, '#c9a86a')
  B(0, fz + 0.15, w + 0.2, 0.4, y + lobby - 0.5, 0.5, lk.trim)
  // Cornisas por piso (clásico) / aletas (moderno) / marcos negros (boutique)
  if (style === 'clasico') {
    for (let yy = y + lobby + 3.2 * 3; yy < y + h - 2; yy += 3.2 * 3) B(0, bz, w + 0.3, bodyD + 0.3, yy, 0.25, lk.trim)
    B(0, bz, w + 0.8, bodyD + 0.8, y + h - 0.6, 0.6, lk.trim)
    L.roofs.push({ ...T.W(0, bz), y: y + h, w: w + 0.4, d: bodyD + 0.4, h: Math.min(6, 2 + h * 0.08), ry: p.ry, color: lk.roof })
  } else if (style === 'moderno') {
    for (let lx = -w / 2; lx <= w / 2 + 0.01; lx += 2.6) B(lx, fz + 0.35, 0.18, 0.7, y + lobby, h - lobby, lk.trim)
    // Corona de luz arriba
    B(0, bz, w + 0.2, bodyD + 0.2, y + h, 1.2, '#e8f1f6')
    glow(0, bz, h + 2)
    if (size !== 'hostal') {
      // Pileta en la terraza
      B(0, bz, w * 0.6, bodyD * 0.4, y + h + 1.2, 0.3, '#d9d2c4')
      B(0, bz, w * 0.55, bodyD * 0.35, y + h + 1.5, 0.03, '#3fb6d8')
      for (const sd of [-1, 1]) B(sd * (w / 2 - 0.1), bz, 0.1, bodyD, y + h + 1.2, 1.1, '#9fb7c6')
    }
  } else if (style === 'boutique') {
    for (let yy = y + lobby + 3; yy < y + h - 1; yy += 3) B(0, fz + 0.1, w + 0.1, 0.12, yy, 0.18, '#d8cfc2')
    B(0, bz, w + 0.3, bodyD + 0.3, y + h, 1.1, '#2b2b2b')
    // Terraza con pérgola y plantas
    for (const [lx, lz] of [[-w / 2 + 2, bz - bodyD / 2 + 2], [w / 2 - 2, bz - bodyD / 2 + 2], [-w / 2 + 2, fz - 2], [w / 2 - 2, fz - 2]]) B(lx, lz, 0.2, 0.2, y + h, 3, '#2b2b2b')
    for (let lx = -w / 2 + 2; lx <= w / 2 - 2; lx += 1.2) B(lx, bz, 0.12, bodyD - 2, y + h + 3, 0.12, '#6d4c41')
    for (let k = 0; k < 4; k++) L.trees.push({ ...T.W(-w / 3 + (k * w * 0.66) / 3, fz - 3), y: y + h, s: 0.35, kind: 'olivo' })
    // Toldos negros sobre la planta baja
    for (let lx = -w / 2 + 2.5; lx < w / 2 - 1; lx += 4) if (Math.abs(lx) > 2) B(lx, fz + 0.9, 3, 1.6, y + 2.9, 0.12, '#1f1f1f')
  } else if (style === 'artdeco' && !steps) {
    B(0, bz, w + 0.4, bodyD + 0.4, y + h - 0.5, 0.5, lk.trim)
  }
  // Marquesina con alfombra, postes dorados y luces (no en el hostal: alero chico)
  if (size === 'hostal') {
    B(0, fz + 0.9, 3.2, 1.8, y + 3, 0.15, lk.canopy)
    glow(0, fz + 1, 3)
  } else {
    const cw = Math.min(12, w * 0.5)
    B(0, fz + 2.6, cw, 5.2, y + lobby - 1, 0.4, lk.canopy)
    B(0, fz + 2.6, cw + 0.2, 5.4, y + lobby - 0.6, 0.12, lk.trim)
    for (const sd of [-1, 1]) B(sd * (cw / 2 - 0.4), fz + 5, 0.22, 0.22, y, lobby - 1, '#c9a86a')
    B(0, fz + 2.8, 2, 5.4, y + 0.01, 0.03, '#8b1e2b')
    for (const lx of [-cw / 4, cw / 4]) glow(lx, fz + 2.6, lobby - 1.2)
    L.signs.push({ ...T.W(0, fz + 5.25), y: y + lobby - 0.8, ry: p.ry, w: cw - 0.6, h: 0.7, text: name, bg: lk.canopy, fg: lk.fg })
    // Banderas
    for (const [k, c] of [[-1, 'ar'], [1, 'cz']]) {
      const lx = k * (cw / 2 + 2.2)
      B(lx, fz + 4.6, 0.12, 0.12, y, 8.4, '#c9c9c9')
      L.flags.push({ ...T.W(lx + 0.06, fz + 4.6), y: y + 8, ry: p.ry, w: 1.8, h: 1.2, country: c })
    }
    // Lugar para dejar pasajeros: un taxi
    L.cars.push({ ...T.W(w / 2 - 3, fz + 8.5), y: y + 0.2, ry: p.ry + Math.PI / 2, color: '#f2c400', kind: 'sedan' })
  }
  // Cartel con el nombre arriba (y estrellas)
  const stars = { hostal: '★★', mediano: '★★★', grande: '★★★★', torre: '★★★★★' }[size] || '★★★'
  const top = steps ? y + mainH - 1.6 : y + h - 1.6
  L.signs.push({ ...T.W(0, fz + 0.3), y: top, ry: p.ry, w: Math.min(w * 0.8, name.length * 1.5 + 2), h: Math.min(2.2, 1 + h * 0.03), text: name, bg: lk.sign, fg: lk.fg })
  L.signs.push({ ...T.W(0, fz + 0.3), y: y + lobby + 0.8, ry: p.ry, w: Math.min(6, w * 0.4), h: 0.8, text: stars + ' HOTEL', bg: lk.sign, fg: lk.fg })
  if (style === 'artdeco') {
    // Cartel vertical de neón en la esquina
    B(w / 2 + 0.6, fz - 1, 0.3, 1.6, y + lobby + 2, Math.min(14, h * 0.4), lk.sign)
    for (let k = 0; k < 5; k++) glow(w / 2 + 0.8, fz - 1, lobby + 3 + k * Math.min(14, h * 0.4) / 5)
  }
  // Luces de la vereda
  for (const lx of [-w / 2 + 1.5, w / 2 - 1.5]) glow(lx, fz + 1.2, 3.5)
}

function health(rnd, p, L, id) {
  const { w, d, h } = sizeOf(p)
  const T = placeFrame(p)
  const y = p.y
  const v = p.variant || 'salita'
  const look = HEALTH_LOOK[v] || HEALTH_LOOK.salita
  const B = (lx, lz, bw, bd, by, bh, c, list = L.boxes) => list.push(T.box(lx, lz, bw, bd, by, bh, c))
  const glow = (lx, lz, hy) => L.lamps.push({ ...T.W(lx, lz), y: y + hy - 5.85, bare: true })
  // Cruz (luminosa de noche): dos barras sobre una chapa blanca
  const cross = (lx, lz, cy, s, c = look.cross) => {
    B(lx, lz, s * 1.15, 0.15, cy - s * 0.575, s * 1.15, '#ffffff')
    B(lx, lz + 0.1, s, 0.12, cy - s * 0.17, s * 0.34, c)
    B(lx, lz + 0.1, s * 0.34, 0.12, cy - s / 2, s, c)
  }
  const amb = (lx, lz, ry = 0) => L.cars.push({ ...T.W(lx, lz), y: y + 0.2, ry: p.ry + ry, color: '#ffffff', kind: 'ambulancia' })
  const car = (lx, lz, ry = 0) => L.cars.push({ ...T.W(lx, lz), y: y + 0.2, ry: p.ry + ry, color: pick(rnd, CAR_COLORS), kind: rnd() < 0.5 ? 'sedan' : 'hatch' })
  const small = ['consultorio', 'odontologia', 'laboratorio', 'vacunatorio', 'veterinaria'].includes(v)
  if (small || v === 'salita') {
    // Local chico: frente vidriado, banda de color, cartel, cruz y banco
    const bd = v === 'salita' ? d * 0.7 : d
    const bz = d / 2 - bd / 2
    B(0, bz, w, bd, y, h, v === 'salita' ? '#f1efe8' : '#ecebe6', v === 'salita' ? L.houses : L.shops)
    B(0, bz, w + 0.15, bd + 0.15, y + h - 1.1, 0.8, look.band)
    B(0, d / 2 + 0.03, w * 0.7, 0.1, y + 0.3, 2.4, '#7fa6bd')
    B(0, d / 2 + 0.8, Math.min(5, w * 0.5), 1.6, y + 2.9, 0.2, look.band)
    sign(L, T, p, d / 2 + 0.15, y + h - 2.1, Math.min(w * 0.75, 12), 0.9, look.text, look.band)
    cross(w / 2 - 1, d / 2 + 0.2, y + h - 0.3 + 1.6, 1.4)
    glow(0, d / 2 + 1, 2.8)
    if (v === 'salita') {
      // Patio con banco y canteros, rampa
      B(0, -d / 2 + (d - bd) / 2, w, d - bd - 0.4, y, 0.08, '#8bc34a')
      B(-w / 4, -d / 2 + 1.5, 2.2, 0.5, y, 0.45, '#8d6e63')
      B(w / 2 - 2, d / 2 + 1.2, 3, 1.2, y, 0.25, '#bdbdbd')
    }
  } else if (v === 'ambulancias') {
    const bd = d * 0.6
    const bz = -d / 2 + bd / 2
    B(0, bz, w, bd, y, h, '#f3f3f3', L.shops)
    B(0, bz, w + 0.15, bd + 0.15, y + h - 1.2, 0.9, look.band)
    // Portones de cocheras y ambulancias saliendo
    for (let k = 0; k < 3; k++) {
      const lx = -w / 2 + (w * (k + 0.5)) / 3
      B(lx, bz + bd / 2 + 0.05, w / 3 - 1.4, 0.15, y, 4.2, k === 1 ? '#2b2b2b' : '#b0bec5')
      if (k !== 1 || rnd() < 0.5) amb(lx, bz + bd / 2 + 4)
      glow(lx, bz + bd / 2 + 1, 4.8)
    }
    B(0, bz + bd / 2 + 5, w, 10, y, 0.05, '#55595e')
    sign(L, T, p, bz + bd / 2 + 0.2, y + h - 1.8, Math.min(w * 0.6, 16), 1.1, look.text, look.band)
    cross(-w / 2 + 2, bz + bd / 2 + 0.2, y + h + 2.2, 2)
  } else {
    // Edificio grande: cuerpo + banda, entrada principal con alero, guardia al costado con ambulancias
    const big = v === 'hospital' || v === 'sanatorio'
    const bd = d * (big ? 0.62 : 0.7)
    const bz = d / 2 - bd / 2
    const main = v === 'hospital' ? '#eceae4' : v === 'maternidad' ? '#f7eef1' : '#efeee9'
    B(0, bz, w, bd, y, h, main, L.towers)
    for (let f = 1; f < h / 3.6; f += 2) B(0, bz, w + 0.12, bd + 0.12, y + f * 3.6, 0.3, '#ffffff')
    B(0, bz, w + 0.3, bd + 0.3, y + h, 0.6, '#cfcac0')
    B(0, d / 2 + 0.2, w + 0.2, 0.3, y + 3.6, 0.9, look.band)
    // Entrada principal
    B(-w / 6, d / 2 + 1.5, Math.min(14, w * 0.35), 3, y + 4, 0.35, '#e0e0e0')
    for (const sx of [-1, 1]) B(-w / 6 + sx * Math.min(6.5, w * 0.16), d / 2 + 2.7, 0.3, 0.3, y, 4, '#9e9e9e')
    B(-w / 6, d / 2 + 0.05, 5, 0.15, y, 3.2, '#5d7d91')
    glow(-w / 6, d / 2 + 2.5, 3.8)
    sign(L, T, p, d / 2 + 0.2, y + h - 2.2, Math.min(w * 0.55, 30), Math.min(2.4, 0.9 + w / 40), look.text, look.band)
    cross(w / 2 - 2.4, d / 2 + 0.2, y + h - 0.5, 3)
    // Guardia (alero rojo con cartel, ambulancias)
    const gx = w / 2 - Math.min(9, w * 0.2)
    B(gx, d / 2 + 3.5, Math.min(12, w * 0.28), 7, y + 4.4, 0.4, '#c62828')
    for (const sx of [-1, 1]) B(gx + sx * Math.min(5.5, w * 0.13), d / 2 + 6.6, 0.3, 0.3, y, 4.4, '#9e9e9e')
    L.signs.push({ ...T.W(gx, d / 2 + 7.05), y: y + 4.2, ry: p.ry, w: 6, h: 1.1, text: 'GUARDIA', bg: '#c62828', fg: '#ffffff' })
    glow(gx, d / 2 + 3.5, 4.2)
    amb(gx - 2, d / 2 + 4, Math.PI / 2)
    if (big) amb(gx + 2.5, d / 2 + 4, Math.PI / 2)
    if (big) {
      // Alas bajas atrás y torre de internación
      B(-w / 4, -d / 2 + (d - bd) / 2, w / 2 - 2, d - bd - 2, y, Math.min(12, h * 0.45), '#e4e1da', L.towers)
      B(w / 4, -d / 2 + (d - bd) / 2, w / 2 - 6, d - bd - 6, y, 0.06, '#4a4d52')
      for (let k = 0; k < Math.floor((w / 2 - 8) / 3); k++) if (rnd() < 0.7) car(w / 4 - (w / 2 - 8) / 2 + k * 3 + 1.5, -d / 2 + 6, Math.PI)
    }
    if (v === 'hospital') {
      // Helipuerto en la terraza: base, círculo amarillo, H blanca, luces de borde
      const hy = y + h + 0.6
      const hx = w / 4
      L.cyls.push({ ...T.W(hx, bz), y: hy, r: 9, h: 0.25, color: '#37474f' })
      L.cyls.push({ ...T.W(hx, bz), y: hy + 0.25, r: 7, h: 0.03, color: '#fdd835' })
      L.cyls.push({ ...T.W(hx, bz), y: hy + 0.26, r: 6.4, h: 0.03, color: '#37474f' })
      B(hx - 2, bz, 0.9, 5.5, hy + 0.3, 0.04, '#ffffff')
      B(hx + 2, bz, 0.9, 5.5, hy + 0.3, 0.04, '#ffffff')
      B(hx, bz, 3.2, 0.9, hy + 0.3, 0.04, '#ffffff')
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2
        L.lamps.push({ ...T.W(hx + Math.cos(a) * 8.6, bz + Math.sin(a) * 8.6), y: hy - 5.6, bare: true })
      }
      // Sala de máquinas
      B(-w / 4, bz, 10, 8, y + h + 0.6, 4, '#bdbdbd')
    }
  }
  addPlaceMeta(L, id, p, T, w, d, h)
}

function police(rnd, p, L, id) {
  const { w, d, h } = sizeOf(p)
  const T = placeFrame(p)
  const y = p.y
  const big = p.variant === 'central'
  const B = (lx, lz, bw, bd, by, bh, c, list = L.boxes) => list.push(T.box(lx, lz, bw, bd, by, bh, c))
  const bd = d * 0.55
  const bz = d / 2 - bd / 2
  B(0, bz, w, bd, y, h, '#e9e7e1', L.towers)
  B(0, bz, w + 0.2, bd + 0.2, y + 3.4, 0.7, '#1f4e9c')
  B(0, bz, w + 0.4, bd + 0.4, y + h, 0.5, '#c9c6be')
  if (big) {
    B(-w / 4, bz, w * 0.3, bd * 0.6, y + h, 5, '#d9d6cf', L.towers)
    B(-w / 4, bz, 0.3, 0.3, y + h + 5, 6, '#9e9e9e')
  }
  // Entrada con escalones y alero
  B(0, d / 2 + 0.6, 6, 1.4, y, 0.3, '#bdb8ae')
  B(0, d / 2 + 0.9, 6.5, 2, y + 3, 0.25, '#1f4e9c')
  B(0, d / 2 + 0.05, 2.4, 0.2, y + 0.3, 2.6, '#2b3a55')
  sign(L, T, p, d / 2 + 0.15, y + h - 1.8, Math.min(w * 0.6, 16), 1.4, 'POLICÍA', '#1f4e9c')
  // Mástil con bandera
  B(w / 2 - 1, d / 2 + 1.5, 0.15, 0.15, y, 9, '#cfd8dc')
  B(w / 2 - 1 + 0.9, d / 2 + 1.5, 1.6, 0.05, y + 7.8, 1, '#1f4e9c')
  // Estacionamiento con patrulleros
  const pz = -d / 2 + (d - bd) / 2
  // Patrulleros de verdad (L.cars kind policia, estacionados y manejables) en cocheras pintadas
  B(0, pz, w, d - bd - 0.5, y - 0.1, 0.17, '#26272a')
  const n = Math.max(2, Math.floor((w - 2) / 2.8))
  for (let k = 0; k <= n; k++) B(-w / 2 + 1 + k * ((w - 2) / n), pz, 0.1, Math.min(5, d - bd - 1), y + 0.07, 0.01, '#ffffff')
  for (let k = 0; k < n; k++) {
    if (rnd() < 0.3) continue
    const lx = -w / 2 + 1 + (k + 0.5) * ((w - 2) / n)
    L.cars.push({ ...T.W(lx, pz), y: y + 0.2, ry: p.ry + Math.PI, color: '#f5f5f5', kind: 'policia', parked: true, lotCar: true })
  }
  ;(L.driveAreas ||= []).push({ ...T.W(0, pz), ry: p.ry || 0, w: w - 1, d: Math.max(2, d - bd - 1), y: y + 0.07 })
  addPlaceMeta(L, id, p, T, w, d, h)
}

// Calle más cercana a (x, z) entre las ya dibujadas: medio ancho y altura del piso en cada punto
// Grilla de calles para buscar las cercanas sin recorrer todas (28/12: roadNear se llama miles de veces y recorría
// todos los tramos de la ciudad cada vez; con industrias y lotes sueltos el armado tardaba ~5 s). Se rearma sola si
// L.roads cambia (otro arreglo o más/menos calles); una calle a la que le cambiaron los puntos se revisa siempre.
const ROAD_CELL = 50
function roadGrid(L) {
  const R = L.roads || []
  const c = L.__roadGrid
  if (c && c.roads === R && c.n === R.length) return c
  const cells = new Map()
  const pts = new Map()
  const idx = new Map()
  R.forEach((r, i) => idx.set(r, i))
  for (const r of R) {
    pts.set(r, r.pts)
    const P = r.pts || []
    const seen = new Set()
    for (let i = 0; i < P.length - 1; i++) {
      const A = P[i]
      const B = P[i + 1]
      const h = (r.half || 6) + 2
      const x0 = Math.floor((Math.min(A.x, B.x) - h) / ROAD_CELL)
      const x1 = Math.floor((Math.max(A.x, B.x) + h) / ROAD_CELL)
      const z0 = Math.floor((Math.min(A.z, B.z) - h) / ROAD_CELL)
      const z1 = Math.floor((Math.max(A.z, B.z) + h) / ROAD_CELL)
      for (let gx = x0; gx <= x1; gx++)
        for (let gz = z0; gz <= z1; gz++) {
          const k = gx * 100003 + gz
          if (seen.has(k)) continue
          seen.add(k)
          let a = cells.get(k)
          if (!a) cells.set(k, (a = []))
          a.push(r)
        }
    }
  }
  return (L.__roadGrid = { roads: R, n: R.length, cells, pts, idx })
}
// Calles con algún tramo a menos de rad (aprox.) de x,z
function roadsAround(L, x, z, rad) {
  const G = roadGrid(L)
  const out = new Set()
  const x0 = Math.floor((x - rad) / ROAD_CELL)
  const x1 = Math.floor((x + rad) / ROAD_CELL)
  const z0 = Math.floor((z - rad) / ROAD_CELL)
  const z1 = Math.floor((z + rad) / ROAD_CELL)
  for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) for (const r of G.cells.get(gx * 100003 + gz) || []) out.add(r)
  for (const [r, P] of G.pts) if (r.pts !== P) out.add(r)
  // En el orden de L.roads (con empates, como antes, gana la primera)
  return [...out].sort((a, b) => G.idx.get(a) - G.idx.get(b))
}
function roadNear(L, x, z, visible = false, maxD = 40) {
  let best = null
  let bpt = null
  let bd = maxD
  for (const r of roadsAround(L, x, z, maxD)) {
    if (r.rail || (visible && (r.hidden || r.kind === 'peatonal'))) continue
    for (let i = 0; i < r.pts.length - 1; i++) {
      const A = r.pts[i]
      const B = r.pts[i + 1]
      const dx = B.x - A.x
      const dz = B.z - A.z
      const t = Math.max(0, Math.min(1, ((x - A.x) * dx + (z - A.z) * dz) / (dx * dx + dz * dz || 1)))
      const dd = Math.hypot(A.x + dx * t - x, A.z + dz * t - z)
      if (dd < bd) (bd = dd), (best = r), (bpt = { x: A.x + dx * t, z: A.z + dz * t })
    }
  }
  if (!best) return null
  const P = best.pts
  const yAt = (qx, qz) => {
    let by = P[0].y
    let b2 = Infinity
    for (let i = 0; i < P.length - 1; i++) {
      const A = P[i]
      const B = P[i + 1]
      const dx = B.x - A.x
      const dz = B.z - A.z
      const t = Math.max(0, Math.min(1, ((qx - A.x) * dx + (qz - A.z) * dz) / (dx * dx + dz * dz || 1)))
      const dd = Math.hypot(A.x + dx * t - qx, A.z + dz * t - qz)
      if (dd < b2) (b2 = dd), (by = A.y + (B.y - A.y) * t)
    }
    return by
  }
  return { half: best.half || 6, yAt, dist: bd, pts: P, key: best.key, closest: bpt, lane: best.lane, kind: best.kind }
}

// Punto más cercano de una línea: distancia a lo largo (s), lateral con signo (izquierda +) y el punto
function projectOn(pts, x, z) {
  let best = null
  let acc = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const A = pts[i]
    const B = pts[i + 1]
    const dx = B.x - A.x
    const dz = B.z - A.z
    const l = Math.hypot(dx, dz) || 1
    const t = Math.max(0, Math.min(1, ((x - A.x) * dx + (z - A.z) * dz) / (l * l)))
    const px = A.x + dx * t
    const pz = A.z + dz * t
    const dd = Math.hypot(px - x, pz - z)
    if (!best || dd < best.dd) best = { dd, s: acc + t * l, lat: ((x - px) * -dz + (z - pz) * dx) / l, x: px, z: pz }
    acc += l
  }
  return best
}
function pointOn(pts, s) {
  let acc = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const A = pts[i]
    const B = pts[i + 1]
    const l = Math.hypot(B.x - A.x, B.z - A.z) || 1
    if (acc + l >= s || i === pts.length - 2) {
      const t = Math.max(0, Math.min(1, (s - acc) / l))
      const tx = (B.x - A.x) / l
      const tz = (B.z - A.z) / l
      return { x: A.x + (B.x - A.x) * t, y: (A.y ?? 0) + ((B.y ?? 0) - (A.y ?? 0)) * t, z: A.z + (B.z - A.z) * t, nx: -tz, nz: tx, ry: Math.atan2(tx, tz) }
    }
    acc += l
  }
  return null
}

// Estación chica junto a la vía: el andén sigue a los dos lados del edificio hasta cubrir el tren entero (5 coches,
// ~104 m; el tren para con el medio en la estación): andén, borde amarillo, cerco de atrás, faroles y bancos
const SMALL_PLAT = 112
// Vía de tren por donde pasa el punto: la cuadra más cercana encadenada con las que siguen derecho en cada punta
// (hasta 4 de cada lado) → polilínea
function trenChainAt(L, x, z, maxD = 15) {
  const rails = (L.__trenRails ||= L.roads.filter((r) => (r.rail === 'tren' || r.lane === 'tren') && !r.station && r.pts.length > 1))
  let best = null
  for (const r of rails) {
    const P = r.pts
    if (Math.abs(P[0].x - x) > 3000 && Math.abs(P[P.length - 1].x - x) > 3000) continue
    const dd = segDist(x, z, P)
    if (dd < maxD && (!best || dd < best.dd)) best = { r, dd }
  }
  if (!best) return null
  const used = new Set([best.r])
  let pts = best.r.pts.map((q) => ({ x: q.x, y: q.y ?? 0, z: q.z }))
  const dirAt = (P, end) => {
    const A = end ? P[P.length - 2] : P[1]
    const B = end ? P[P.length - 1] : P[0]
    const l = Math.hypot(B.x - A.x, B.z - A.z) || 1
    return { x: (B.x - A.x) / l, z: (B.z - A.z) / l }
  }
  for (const end of [true, false]) {
    let node = end ? best.r.b : best.r.a
    for (let hop = 0; hop < 4 && node; hop++) {
      const u = dirAt(pts, end)
      let pick = null
      for (const r of rails) {
        if (used.has(r) || (r.a !== node && r.b !== node)) continue
        const P = r.a === node ? r.pts : [...r.pts].reverse()
        const v = dirAt(P, false)
        const dot = -(u.x * v.x + u.z * v.z)
        if (dot > 0.85 && (!pick || dot > pick.dot)) pick = { r, P, dot }
      }
      if (!pick) break
      used.add(pick.r)
      const add = pick.P.slice(1).map((q) => ({ x: q.x, y: q.y ?? 0, z: q.z }))
      pts = end ? pts.concat(add) : add.reverse().concat(pts)
      node = pick.r.a === node ? pick.r.b : pick.r.a
    }
  }
  return { pts, used }
}

// Acceso a un andén en altura (estación chica junto a terraplén o viaducto): losa y pilares bajo el andén de la
// estación, escalera fija que baja por el costado (+x) detrás del andén, con descanso arriba, barandas y luces, y
// ascensor vidriado del otro costado (−x) con su puente al andén. Pisos para caminar (L.walkFloors).
function elevAccess(L, T, B, w, d, y, yp, p) {
  const pz = -d / 2 + 3
  const top = yp + 0.8
  const H = top - y
  B(0, pz, w + 0.2, 4.2, yp - 0.55, 0.55, '#9d9a93')
  for (let lx = -w / 2 + 1; lx <= w / 2 - 1 + 0.01; lx += Math.max(4, (w - 2) / 3)) B(lx, pz + 0.6, 0.7, 0.7, y - 0.3, yp - 0.25 - y, '#a8a49b')
  const zS = pz + 3.1
  const run = H / 0.6
  const nS = Math.max(4, Math.round(H / 0.18))
  const tr = run / nS
  const x0 = w / 2 - 2.5
  const wf = (L.walkFloors ||= [])
  // Descanso arriba (pegado al andén) y escalones hacia +x
  B(x0, zS - 0.1, 5, 2.4, top - 0.3, 0.3, '#c9c5bc')
  wf.push({ ...T.W(x0, zS - 0.1), w: 5, d: 2.4, ry: p.ry || 0, y: top })
  for (let i = 0; i < nS; i++) {
    const hy = top - (i + 1) * (H / nS)
    const lx = x0 + 2.5 + tr * (i + 0.5)
    B(lx, zS, tr + 0.02, 2.2, Math.max(y, hy - 0.35), hy + H / nS - Math.max(y, hy - 0.35), '#c9c5bc')
    wf.push({ ...T.W(lx, zS), w: tr, d: 2.2, ry: p.ry || 0, y: hy + H / nS })
  }
  // Pasamanos (por escalón), parantes y pilares de la escalera
  for (let i = 0; i < nS; i++) {
    const hy = top - (i + 1) * (H / nS)
    for (const sd of [-1.12, 1.12]) B(x0 + 2.5 + tr * (i + 0.5), zS + sd, tr + 0.02, 0.06, hy + H / nS + 0.95, 0.06, '#3a3f44')
  }
  for (let k = 1; k <= 3; k++) {
    const lx = x0 + 2.5 + (run * k) / 4
    const hy = top - (H * k) / 4
    for (const sd of [-1.12, 1.12]) B(lx, zS + sd, 0.06, 0.06, hy, 1.0, '#3a3f44')
    if (hy - y > 0.6) B(lx, zS, 0.5, 0.5, y, hy - y - 0.35, '#a8a49b')
  }
  B(x0, zS + 1.15, 5, 0.06, top, 1.0, '#3a3f44')
  L.lamps.push({ ...T.W(x0 + 2.5 + run / 2, zS + 1.1), y: y + H / 2 + 2.6 - 5.85, bare: true })
  L.signs.push({ ...T.W(x0 + 2.5 + run + 0.6, zS), y: y + 2.6, ry: (p.ry || 0) - Math.PI / 2, w: 1.6, h: 0.5, text: 'ANDÉN ↑', bg: '#1f3a5f', fg: '#ffffff' })
  // Escalera mecánica al lado (30°, sube al mismo descanso): escalones metálicos, balaustrada de vidrio con pasamanos
  // negro, chapas arriba y abajo
  {
    const zE = zS + 1.85
    const runE = H * 1.732
    const nE = Math.max(6, Math.round(H / 0.2))
    const trE = runE / nE
    for (let i = 0; i < nE; i++) {
      const hy = top - (i + 1) * (H / nE)
      const lx = x0 + 2.5 + trE * (i + 0.5)
      B(lx, zE, trE + 0.02, 1.1, Math.max(y, hy - 0.5), hy + H / nE - Math.max(y, hy - 0.5), '#8d9196')
      wf.push({ ...T.W(lx, zE), w: trE, d: 1.1, ry: p.ry || 0, y: hy + H / nE })
      for (const sd of [-0.62, 0.62]) {
        ;(L.glass ||= []).push(T.box(lx, zE + sd, trE + 0.02, 0.04, hy + H / nE, 0.9, '#ffffff'))
        B(lx, zE + sd, trE + 0.02, 0.08, hy + H / nE + 0.9, 0.07, '#1b1d20')
      }
    }
    B(x0, zE, 5, 1.3, top - 0.3, 0.3, '#c9c5bc')
    B(x0 + 2.5 + runE + 0.6, zE, 1.2, 1.2, y, 0.06, '#8d9196')
    for (let k = 1; k <= 3; k++) {
      const hy = top - (H * k) / 4
      if (hy - y > 0.6) B(x0 + 2.5 + (runE * k) / 4, zE, 0.45, 0.45, y, hy - y - 0.5, '#a8a49b')
    }
    wf.push({ ...T.W(x0, zE), w: 5, d: 1.3, ry: p.ry || 0, y: top })
  }
  // Ascensor del otro costado
  const xe = -w / 2 + 1.4
  const ze = zS + 0.3
  B(xe, ze, 2.2, 2.2, y, H + 2.6, '#ffffff', (L.glass ||= []))
  for (const [ox, oz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) B(xe + ox, ze + oz, 0.12, 0.12, y, H + 2.6, '#3a3f44')
  B(xe, ze, 2.5, 2.5, y + H + 2.6, 0.25, '#3a3f44')
  ;(L.elevators ||= []).push({ ...T.W(xe, ze), ry: p.ry || 0, w: 1.9, y0: y, y1: top })
  B(xe, ze - 1.5, 1.6, 0.8, top - 0.3, 0.3, '#c9c5bc')
  L.signs.push({ ...T.W(xe, ze + 1.2), y: y + 2.7, ry: p.ry || 0, w: 1.6, h: 0.45, text: 'ASCENSOR', bg: '#1f3a5f', fg: '#ffffff' })
  wf.push({ ...T.W(0, pz), w, d: 4, ry: p.ry || 0, y: top })
}

function longPlatform(B, glow, L, T, p, w, d, y, id, yg = y) {
  if (!p.railFit || w >= SMALL_PLAT) return
  const want = SMALL_PLAT - w
  const pz = -d / 2 + 3
  // El andén sigue la vía (también en curva) a la distancia a la que está el de la estación. Para donde empieza una
  // calle, donde pasa algo por arriba (puente, pasarela, viaducto), donde se acerca otra vía (desvío) o donde la
  // vía termina. Lo que no entra de un lado se suma al otro → siempre cabe el tren entero; el tren frena con el
  // medio en el medio del andén (L.platCenter). El gemelo (andén del otro sentido) usa el mismo tramo.
  const inRoad = (L.__inRoad ||= makeInRoad(L))
  const over = (L.__over ||= makeOverhead(L, L.__terrain))
  const P0 = T.W(0, pz)
  let info = L.__platSpan?.[id]
  if (!info) {
    const ch = trenChainAt(L, P0.x, P0.z)
    if (!ch) return
    const pr = projectOn(ch.pts, P0.x, P0.z)
    const total = pathLen(ch.pts)
    const others = (L.__trenRails || []).filter((r) => !ch.used.has(r))
    const lats = [pr.lat]
    if (p.twin) {
      const tw = placeFrame({ ...p, x: p.twin.x, z: p.twin.z, ry: p.twin.ry }).W(0, pz)
      lats.push(projectOn(ch.pts, tw.x, tw.z).lat)
    }
    let loose = false
    // Rendimiento (2/1/2027: era el paso más pesado de buildLayout, ~1 s): segmentos de las otras vías en grilla de
    // 16 m (antes segDist contra TODAS las vías por cada metro probado) y cada sv probado se recuerda
    const OG = 16
    const og = new Map()
    for (const r of others)
      for (let i = 0; i < r.pts.length - 1; i++) {
        const a = r.pts[i]
        const b = r.pts[i + 1]
        for (let gx = Math.floor((Math.min(a.x, b.x) - 4.5) / OG); gx <= Math.floor((Math.max(a.x, b.x) + 4.5) / OG); gx++)
          for (let gz = Math.floor((Math.min(a.z, b.z) - 4.5) / OG); gz <= Math.floor((Math.max(a.z, b.z) + 4.5) / OG); gz++) {
            const k = gx * 100003 + gz
            if (!og.has(k)) og.set(k, [])
            og.get(k).push(a, b)
          }
      }
    const nearRail = (x, z) => {
      const c = og.get(Math.floor(x / OG) * 100003 + Math.floor(z / OG))
      if (c) for (let i = 0; i < c.length; i += 2) if (segDist(x, z, [c[i], c[i + 1]]) < 4.5) return true
      return false
    }
    const memo = new Map()
    const free = (sv) => {
      const mk = (loose ? 1e7 : 0) + sv
      if (memo.has(mk)) return memo.get(mk)
      const v = free0(sv)
      memo.set(mk, v)
      return v
    }
    const free0 = (sv) => {
      if (sv < 2 || sv > total - 2) return false
      const q = pointOn(ch.pts, sv)
      // La vía sube a un puente o baja: el andén termina ahí
      if (Math.abs((q.y ?? 0) - (P0.y ?? y)) > 0.9 && Math.abs((q.y ?? 0) - y) > 0.9) return false
      for (const lt of lats) {
        const x = q.x + q.nx * lt
        const z = q.z + q.nz * lt
        if (inRoad(x, z, y, null, 1)) return false
        // Algo por arriba: no; si con eso no entra el tren, se acepta pasar bajo un puente (29/12: con 4,5 m libres
        // alcanza, como bajo un puente de calle; Estación Hospitales quedaba de 56 m entre la rampa y el puente)
        if (over(x, z, y + 1.2, loose ? y + 4.5 : y + 14, 0.5)) return false
        if (nearRail(x, z)) return false
      }
      return true
    }
    const room = {}
    const measure = () => {
    for (const sd of [-1, 1]) {
      let ext = 0
      while (ext < want && free(pr.s + sd * (w / 2 + ext + 1))) ext += 1
      room[sd] = ext
    }
    }
    measure()
    if (room[-1] + room[1] < want - 14) {
      loose = true
      measure()
    }
    // Ni así entra el tren (29/12, Estación Hospitales entre un puente y una rampa): se busca por la vía el lugar libre
    // más cercano (hasta 500 m) donde entre el andén entero y se pide correr la estación ahí (L.stationMoves → App lo
    // guarda en el doc una sola vez, p.platMoved)
    if (room[-1] + room[1] < want - 14 && !p.platMoved) {
      const full = want + w
      const okAt = (c) => {
        for (let t = c - full / 2; t <= c + full / 2; t += 2) if (!free(t)) return false
        return true
      }
      let best = null
      for (let k = 4; k <= 500 && !best; k += 4) for (const sg of [1, -1]) if (!best && okAt(pr.s + sg * k)) best = pr.s + sg * k
      if (best != null) {
        const ps = projectOn(ch.pts, p.x, p.z)
        const a0 = pointOn(ch.pts, ps.s)
        const a1 = pointOn(ch.pts, ps.s + (best - pr.s))
        const dr = a1.ry - a0.ry
        const mv = (x, z) => {
          // Mismo lugar respecto de la vía (a lo largo y de costado), en el punto nuevo
          const q = projectOn(ch.pts, x, z)
          const b = pointOn(ch.pts, q.s + (best - pr.s)) || pointOn(ch.pts, best)
          return { x: +(b.x + b.nx * q.lat).toFixed(2), z: +(b.z + b.nz * q.lat).toFixed(2) }
        }
        const np = { ...mv(p.x, p.z), ry: (p.ry || 0) + dr }
        if (p.twin) np.twin = { ...p.twin, ...mv(p.twin.x, p.twin.z), ry: (p.twin.ry || 0) + dr }
        ;(L.stationMoves ||= []).push({ id, patch: { ...np, platMoved: true } })
      }
    }
    let e0 = Math.min(room[-1], want / 2)
    let e1 = Math.min(room[1], want / 2)
    let rest = want - e0 - e1
    const add0 = Math.min(room[-1] - e0, rest)
    e0 += add0
    rest -= add0
    e1 += Math.min(room[1] - e1, rest)
    info = { pts: ch.pts, s0: pr.s, lo: pr.s - w / 2 - e0, hi: pr.s + w / 2 + e1 }
    ;(L.__platSpan ||= {})[id] = info
    const c = pointOn(ch.pts, (info.lo + info.hi) / 2)
    ;(L.platCenter ||= {})[id] = { x: c.x, z: c.z }
  }
  // Este andén (principal o gemelo): su distancia a la vía y su tramo propio del edificio
  const me = projectOn(info.pts, P0.x, P0.z)
  const lat = me.lat
  const sg = Math.sign(lat) || 1
  const runs = [[info.lo, me.s - w / 2], [me.s + w / 2, info.hi]]
  let lastLight = -1e9
  for (const [a, b] of runs) {
    if (b - a < 2) continue
    const n = Math.ceil((b - a) / 2)
    const st = (b - a) / n
    for (let i = 0; i < n; i++) {
      const sv = a + st * (i + 0.5)
      const q = pointOn(info.pts, sv)
      const at = (o) => ({ x: q.x + q.nx * (lat + o), z: q.z + q.nz * (lat + o) })
      const c = at(0)
      L.boxes.push({ ...c, y, w: 4, d: st + 0.06, h: 0.8, ry: q.ry, color: '#bdbdbd' })
      // Andén en altura: losa y, cada 6 m, pilar hasta el suelo
      if (y > yg + 1.5) {
        L.boxes.push({ ...c, y: y - 0.55, w: 4.2, d: st + 0.06, h: 0.55, ry: q.ry, color: '#9d9a93' })
        if (Math.floor((sv - st / 2) / 6) !== Math.floor((sv + st / 2) / 6)) {
          const g = Math.max(0, heightAt(L.__terrain, c.x, c.z))
          if (y - 0.55 - g > 0.3) L.boxes.push({ ...at(sg * 0.6), y: g - 0.3, w: 0.7, d: 0.7, h: y - 0.25 - g, ry: q.ry, color: '#a8a49b' })
        }
      }
      L.boxes.push({ ...at(-sg * 1.9), y: y + 0.8, w: 0.16, d: st + 0.06, h: 0.02, ry: q.ry, color: '#f2d43a' })
      L.boxes.push({ ...at(sg * 1.95), y: y + 0.8, w: 0.06, d: st + 0.06, h: 1.1, ry: q.ry, color: '#5f6368' })
      if (sv - lastLight >= 14 && !over(at(sg * 1.2).x, at(sg * 1.2).z, y + 1.2, y + 5.6, 0.8)) {
        lastLight = sv
        const pole = at(sg * 1.6)
        L.boxes.push({ ...pole, y: y + 0.8, w: 0.14, d: 0.14, h: 4.2, ry: q.ry, color: '#3a3f44' })
        const lamp = at(sg * 0.6)
        L.lamps.push({ ...lamp, y: y + 5 - 5.85, bare: true })
        L.boxes.push({ ...lamp, y: y + 5, w: 0.5, d: 0.5, h: 0.12, ry: q.ry, color: '#3a3f44' })
        L.boxes.push({ x: (pole.x + lamp.x) / 2, z: (pole.z + lamp.z) / 2, y: y + 5, w: 1.1, d: 0.08, h: 0.08, ry: q.ry, color: '#3a3f44' })
        const bq = pointOn(info.pts, sv + 4)
        if (bq && Math.floor(sv / 14) % 2 === 0) L.boxes.push({ x: bq.x + bq.nx * (lat + sg * 1.1), z: bq.z + bq.nz * (lat + sg * 1.1), y: y + 1.2, w: 0.5, d: 1.6, h: 0.45, ry: bq.ry, color: '#7a5a3a' })
      }
    }
    // Rampa en la punta (del lado de afuera del andén)
    const tip = pointOn(info.pts, a === info.lo ? a - 1.5 : b + 1.5)
    if (tip && y <= yg + 1.5) L.boxes.push({ x: tip.x + tip.nx * lat, z: tip.z + tip.nz * lat, y, w: 4, d: 3, h: 0.4, ry: tip.ry, color: '#a9a9a9' })
    // En altura: baranda en la punta del andén (no hay rampa: se sube por la escalera)
    if (tip && y > yg + 1.5) L.boxes.push({ x: tip.x + tip.nx * (lat + sg * 0.1), z: tip.z + tip.nz * (lat + sg * 0.1), y: y + 0.8, w: 3.8, d: 0.06, h: 1.1, ry: tip.ry, color: '#5f6368' })
  }
  if (y > yg + 1.5) (L.elevPlats ||= []).push({ pts: info.pts, lo: info.lo, hi: info.hi, lat, y })
}

// Largo de andén de tranvía (3 módulos de 9,4 + fuelles + trompas)
const TRAM_STOP_LEN = 32
// Zona de parada del tranvía pintada en la calle: bordes amarillos y rayas en diagonal, de lat0 a lat1 (con signo,
// izquierda +) y de s − len/2 a s + len/2 a lo largo de la calle (sigue la curva)
function tramStopZone(L, road, s, lat0, lat1, len) {
  const lo = Math.min(lat0, lat1)
  const hi = Math.max(lat0, lat1)
  const wd = hi - lo
  const mid = (lo + hi) / 2
  for (let a = s - len / 2; a < s + len / 2 - 0.01; a += 2) {
    const q = pointOn(road.pts, a + 1)
    if (!q) continue
    const yy = road.yAt(q.x, q.z) + 0.045
    for (const lt of [lo + 0.08, hi - 0.08]) L.boxes.push({ x: q.x + q.nx * lt, y: yy, z: q.z + q.nz * lt, w: 0.16, d: 2.04, h: 0.02, ry: q.ry, color: '#f2c230', keep: true })
    L.boxes.push({ x: q.x + q.nx * mid, y: yy, z: q.z + q.nz * mid, w: 0.14, d: wd * 1.3, h: 0.02, ry: q.ry + Math.PI / 4, color: '#f2c230', keep: true })
  }
  for (const e of [s - len / 2, s + len / 2]) {
    const q = pointOn(road.pts, e)
    if (!q) continue
    L.boxes.push({ x: q.x + q.nx * mid, y: road.yAt(q.x, q.z) + 0.045, z: q.z + q.nz * mid, w: wd, d: 0.16, h: 0.02, ry: q.ry, color: '#f2c230', keep: true })
  }
}

function station(rnd, p, L, id) {
  const { w, d, h } = sizeOf(p)
  const T = placeFrame(p)
  // Parada en el medio de la calle: a la altura de la calle donde está (si la vía es elevada, arriba; antes quedaba
  // en el suelo debajo del viaducto)
  let y = p.y
  if (p.variant === 'centro') {
    const r = roadNear(L, p.x, p.z)
    if (r && r.dist < 8) y = r.yAt(p.x, p.z) - 0.05
  }
  const big = (p.variant || 'central') === 'central'
  const B = (lx, lz, bw, bd, by, bh, c, list = L.boxes) => list.push(T.box(lx, lz, bw, bd, by, bh, c))
  // Estación chica junto a una vía elevada (terraplén o viaducto; 29/12, captura "adaptá las estaciones cuando están en
  // altura"): el andén sube a la altura de la vía (yp) sobre losa y pilares; el edificio queda abajo y se sube por
  // escalera y ascensor (elevAccess)
  let yp = y
  if (p.type === 'tren' && !big && p.railFit) {
    const P0 = T.W(0, -d / 2 + 3)
    const ch = trenChainAt(L, P0.x, P0.z)
    if (ch) {
      const q = pointOn(ch.pts, projectOn(ch.pts, P0.x, P0.z).s)
      if (q && q.y - 0.3 - y > 1.5) yp = q.y - 0.3
    }
  }
  // Luz colgada (se prende de noche como los faroles): centro de la luz a hy metros del piso; con top = altura del
  // techo lleva un caño y una pantalla que la cuelgan (si no, flotaba en el aire)
  const glow = (lx, lz, hy, top, y0 = y) => {
    L.lamps.push({ ...T.W(lx, lz), y: y0 + hy - 5.85, bare: true })
    if (top > hy + 0.4) {
      B(lx, lz, 0.06, 0.06, y0 + hy + 0.3, top - hy - 0.3, '#2b2f33')
      L.cyls.push({ ...T.W(lx, lz), y: y0 + hy + 0.15, r: 0.45, h: 0.2, color: '#3a3f44' })
    }
  }

  if (p.type === 'tren' && big) {
    const fd = Math.min(18, d * 0.4)
    const back = d - fd
    const bz = -d / 2 + back / 2
    // Hall de entrada HUECO (antes un bloque macizo): fachada con puertas numeradas, hall con locales, boletería,
    // tablero de salidas y bancos; abierto atrás hacia los andenes, que llevan su número
    const STONE_H = '#cdb89a'
    const z0 = d / 2 - fd
    const zc = d / 2 - fd / 2
    const nDoor = Math.max(3, Math.min(9, Math.floor(w / 14)))
    const doorW = 4
    const doorX = (k) => -w / 2 + (w / nDoor) * (k + 0.5)
    B(0, zc, w, fd, y, 0.15, '#d9d3c7')
    for (let lx = -w / 2 + 2; lx < w / 2; lx += 4) B(lx, zc, 0.06, fd - 0.4, y + 0.15, 0.01, '#bdb6a8')
    // Fachada: paños entre puertas (hasta arriba) y dintel sobre cada puerta; ventanales altos
    const fz = d / 2 - 0.3
    let prev = -w / 2
    for (let k = 0; k <= nDoor; k++) {
      const x1 = k < nDoor ? doorX(k) - doorW / 2 : w / 2
      if (x1 - prev > 0.05) {
        const pw = x1 - prev
        const px = (prev + x1) / 2
        B(px, fz, pw, 0.6, y, h, STONE_H)
        // Zócalo de granito, almohadillado (juntas) en la planta baja y pilastra en el medio del paño
        B(px, fz + 0.36, pw, 0.14, y, 1.1, '#7d7468')
        for (let yy = y + 1.6; yy < y + 4.4; yy += 0.7) B(px, fz + 0.31, pw, 0.04, yy, 0.06, '#b3a083')
        if (pw > 2.4) {
          B(px, fz + 0.42, 1.1, 0.26, y + 1.1, h - 2.2, '#d9c6a8')
          B(px, fz + 0.5, 1.5, 0.4, y + h - 1.9, 0.5, '#c4ae8c')
        }
        // Ventanas de arco en el piso alto de los paños anchos
        if (pw > 6) for (let wx = px - pw / 2 + 2.2; wx < px + pw / 2 - 1.5; wx += 3.2) if (Math.abs(wx - px) > 1.1) {
          B(wx, fz + 0.32, 1.6, 0.06, y + 6.4, Math.max(1.2, h - 10), '#8fb8cf')
          L.cyls.push({ ...T.W(wx, fz + 0.33), y: y + 6.4 + Math.max(1.2, h - 10), r: 0.8, h: 0.06, rx: Math.PI / 2, ry: p.ry, color: '#8fb8cf' })
          B(wx, fz + 0.36, 2.0, 0.12, y + 6.25, 0.15, '#c4ae8c')
        }
      }
      if (k < nDoor) {
        const cx = doorX(k)
        B(cx, fz, doorW, 0.6, y + 4.6, h - 4.6, STONE_H)
        // Puerta de vidrio de dos hojas ABIERTAS (corridas a los costados): se puede pasar caminando
        for (const s2 of [-1, 1]) B(cx + s2 * (doorW / 2 - 0.05), fz - 0.2, doorW / 2 - 0.12, 0.08, y + 0.15, 3.6, '#9fc4d6')
        for (const s2 of [-1, 1]) B(cx + s2 * (doorW / 2 + 0.05), fz, 0.18, 0.7, y, 3.9, '#3a3f44')
        B(cx, fz, doorW + 0.3, 0.7, y + 3.75, 0.3, '#3a3f44')
        B(cx, fz + 1.2, doorW + 1.2, 2.4, y + 4.3, 0.18, '#2f3a45')
        L.signs.push({ ...T.W(cx, d / 2 + 0.05), y: y + 5.6, ry: p.ry, w: 2.6, h: 1.1, text: 'PUERTA ' + (k + 1), bg: '#1f3a5f', fg: '#ffffff' })
        glow(cx, d / 2 + 1.6, 4.1)
        // Ventanal arriba de la puerta
        B(cx, fz + 0.32, doorW - 0.6, 0.06, y + 6.6, Math.max(1, h - 9), '#8fb8cf')
      }
      prev = k < nDoor ? doorX(k) + doorW / 2 : prev
    }
    // Molduras corridas, cornisa con balaustrada, reloj sobre la puerta del medio, marquesina de hierro y vidrio a lo
    // largo del frente, faroles, bolardos, bicicleteros, bancos y parada de taxis
    B(0, fz + 0.4, w, 0.25, y + 4.45, 0.3, '#c4ae8c')
    B(0, fz + 0.45, w + 0.4, 0.5, y + h - 0.9, 0.9, '#b9a586')
    B(0, fz + 0.6, w + 0.8, 0.8, y + h, 0.25, '#a8957a')
    for (let lx = -w / 2 + 0.6; lx <= w / 2 - 0.6; lx += 1.1) B(lx, fz + 0.2, 0.22, 0.22, y + h + 0.25, 0.8, '#d9c6a8')
    B(0, fz + 0.2, w, 0.3, y + h + 1.05, 0.18, '#c4ae8c')
    {
      const cy = y + Math.max(7.5, h - 7.4)
      L.cyls.push({ ...T.W(0, fz + 0.55), y: cy, r: 2.2, h: 0.3, rx: Math.PI / 2, ry: p.ry, color: '#c9a86a' })
      L.cyls.push({ ...T.W(0, fz + 0.62), y: cy, r: 1.95, h: 0.3, rx: Math.PI / 2, ry: p.ry, color: '#f4f1ea' })
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2
        B(Math.cos(a) * 1.7, fz + 0.95, 0.12, 0.05, cy + Math.sin(a) * 1.7 - 0.12, 0.24, '#222')
      }
      B(0.45, fz + 1.0, 0.95, 0.05, cy - 0.06, 0.12, '#111')
      B(0, fz + 1.02, 0.1, 0.05, cy - 0.05, 1.45, '#111')
      L.lamps.push({ ...T.W(0, fz + 1.0), y: cy + 2.3 - 5.85, bare: true })
    }
    // Todo lo de la vereda (marquesina, bolardos, bicicleteros, bancos, faroles) se marca front: lo que cae en la
    // calzada lo saca clearFrontOnRoad al final (2/1/2027 captura x36: estación pegada a la calle)
    const f0b = L.boxes.length
    const f0l = L.lamps.length
    B(0, d / 2 + 2.3, w - 2, 4.6, y + 4.95, 0.1, '#a9cbdc')
    for (let lx = -w / 2 + 1; lx <= w / 2 - 1; lx += 3) B(lx, d / 2 + 2.3, 0.12, 4.6, y + 5.05, 0.12, '#2f3a45')
    for (let lx = -w / 2 + 3; lx <= w / 2 - 3; lx += 9) {
      B(lx, d / 2 + 4.4, 0.25, 0.25, y, 4.95, '#2f3a45')
      B(lx, d / 2 + 3.3, 0.12, 2.3, y + 4.6, 0.12, '#2f3a45')
    }
    for (let lx = -w / 2 + 2; lx <= w / 2 - 2; lx += 2.4) if (![...Array(nDoor).keys()].some((k) => Math.abs(lx - doorX(k)) < doorW / 2 + 0.6)) B(lx, d / 2 + 6.5, 0.22, 0.22, y, 0.9, '#3a3f44')
    for (const s2 of [-1, 1]) {
      const bx = s2 * (w / 2 - 6)
      for (let k = 0; k < 6; k++) B(bx + k * 0.7 * s2, d / 2 + 8, 0.06, 0.9, y, 0.8, '#5f6368')
      B(s2 * (w / 2 - 12), d / 2 + 7.5, 1.8, 0.5, y + 0.25, 0.45, '#7a5a3a')
      for (const lz of [d / 2 + 9.5]) {
        B(s2 * (w / 2 - 2), lz, 0.3, 0.3, y, 5.5, '#2f3a45')
        L.lamps.push({ ...T.W(s2 * (w / 2 - 2), lz), y: y + 5.6 - 5.85, bare: true })
      }
    }
    for (let i = f0b; i < L.boxes.length; i++) (L.boxes[i].front = true), (L.boxes[i].fy0 = y)
    for (let i = f0l; i < L.lamps.length; i++) L.lamps[i].front = true
    // La gente entra: por cada puerta, de la vereda al hall; el hall de punta a punta; del hall a cada andén y a lo
    // largo del andén (con escalón para subir)
    {
      const W = (lx, lz, yy) => ({ ...T.W(lx, lz), y: y + yy })
      const links = (L.walkLinks ||= [])
      for (let k = 0; k < nDoor; k++) {
        links.push([W(doorX(k), d / 2 + 6, 0.05), W(doorX(k), d / 2 - 1.5, 0.2)])
        links.push([W(doorX(k), d / 2 - 1.5, 0.2), W(doorX(k), zc - 2, 0.2)])
      }
      links.push([W(-w / 2 + 4, zc - 2, 0.2), W(w / 2 - 4, zc - 2, 0.2)])
      for (let lx = -w / 2 + 5; lx < w / 2 - 3; lx += 7) {
        B(lx, z0 + 0.7, 3, 1.2, y, 0.55, '#bdbdbd')
        links.push([W(lx, zc - 2, 0.2), W(lx, z0 - 1, 0.9)])
        links.push([W(lx, z0 - 1, 0.9), W(lx, z0 - back + 4, 0.9)])
      }
    }
    // Costados, techo (con lucernario) y frente de los andenes abierto (columnas + viga alta)
    for (const s2 of [-1, 1]) B(s2 * (w / 2 - 0.3), zc, 0.6, fd, y, h, STONE_H)
    B(0, zc, w, fd, y + h - 0.7, 0.7, '#b9a586')
    B(0, zc, w * 0.5, fd * 0.5, y + h - 0.05, 0.5, '#8fb8cf')
    B(0, z0 + 0.3, w, 0.6, y + 7, h - 7, STONE_H)
    for (let lx = -w / 2 + 1.5; lx <= w / 2 - 1.5; lx += 7) B(lx, z0 + 0.3, 0.7, 0.7, y, 7, '#a8957a')
    sign(L, T, p, d / 2 + 0.2, y + h - 3, Math.min(w * 0.6, 26), 2.4, 'ESTACIÓN CENTRAL', '#1f3a5f')
    // Locales a los dos costados del hall (mirando adentro) con su cartel
    const SHOPS = [['CAFÉ', '#6b4f3a'], ['KIOSCO', '#ff9800'], ['FARMACIA', '#2e7d32'], ['PANADERÍA', '#b5651d'], ['LIBROS', '#1565c0'], ['FLORES', '#c2185b'], ['SÁNDWICHES', '#8e1c1c'], ['VIAJES', '#00838f']]
    let si = Math.floor(rnd() * SHOPS.length)
    for (const s2 of [-1, 1]) {
      let slot = 0
      // Del lado +x está la torre del reloj (6 × 6 m en la esquina del frente): locales y baños terminan antes
      // (2/1/2027 captura x39: el baño quedaba atravesado por la torre)
      const zEnd = s2 > 0 ? d / 2 - 8.3 : d / 2 - 1.5
      for (let lz = z0 + 2; lz + 5 < zEnd; lz += 6) {
        const sx = s2 * (w / 2 - 2.1)
        // Baños públicos (2/1/2027) en el 1.er lugar de cada costado (cerca de los andenes), puerta mirando al hall
        // (el doble de grande desde el 2/1/2027: ocupa los 2 primeros lugares, 11,2 × 6 m)
        if (slot === 0) {
          const big = lz + 11.6 < zEnd
          if (big) publicToilets(L, T, p, s2 * (w / 2 - 0.6 - 3), lz + 5.6, 11.2, 6, y + 0.15, 'x', -s2, false)
          else publicToilets(L, T, p, sx, lz + 2.5, 5.6, 3, y + 0.15, 'x', -s2, false)
          slot += big ? 2 : 1
          if (big) lz += 6
          continue
        }
        slot++
        const [txt, col] = SHOPS[si++ % SHOPS.length]
        B(sx, lz + 2.5, 3, 5.6, y + 0.15, 3.6, '#efe9df')
        B(sx - s2 * 1.52, lz + 2.5, 0.06, 4.4, y + 0.4, 2.6, '#9fc4d6')
        B(sx - s2 * 1.55, lz + 2.5, 0.12, 5.6, y + 3.0, 0.75, col)
        L.signs.push({ ...T.W(sx - s2 * 1.63, lz + 2.5), y: y + 3.0, ry: p.ry - s2 * Math.PI / 2, w: 4.4, h: 0.7, text: txt, bg: col, fg: '#ffffff' })
      }
    }
    // Boletería y tablero de salidas en el medio; bancos; luces colgadas
    B(0, zc + fd * 0.18, Math.min(16, w * 0.3), 2.4, y + 0.15, 1.2, '#6d4c41')
    B(0, zc + fd * 0.18, Math.min(16, w * 0.3), 0.1, y + 1.35, 1.6, '#9fc4d6')
    L.signs.push({ ...T.W(0, zc + fd * 0.18 + 1.25), y: y + 3.4, ry: p.ry, w: 5, h: 0.9, text: 'BOLETERÍA', bg: '#1f3a5f', fg: '#ffffff' })
    for (const sx of [-1, 1]) for (const k of [0, 1]) ticketMachine(L, T, sx * (Math.min(16, w * 0.3) / 2 + 1.4 + k * 1.2), zc + fd * 0.18 + 0.5, y + 0.15)
    const nAnd = Math.max(1, Math.floor((w - 8) / 7) + 1)
    B(0, z0 + 2, Math.min(14, w * 0.3), 0.3, y + 5.2, 2.6, '#111')
    // Tablero de salidas EN VIVO (city/Boards.jsx): próximos trenes, hora, destino y andén
    ;(L.boards ||= []).push({ ...T.W(0, z0 + 2.2), y: y + 6.5, ry: p.ry, w: Math.min(13, w * 0.28), h: 2.5, kind: 'central', id, nAnd })
    for (const lx of [-w * 0.28, w * 0.28]) for (const lz of [zc - 2, zc + 2]) B(lx, lz, 4, 0.6, y + 0.15, 0.5, '#7a5a3a')
    for (const lx of [-w / 3, 0, w / 3]) glow(lx, zc, 6, h - 0.7)
    // Número de cada andén, colgado en la cabecera (mirando al hall)
    let na = 0
    for (let lx = -w / 2 + 5; lx < w / 2 - 3; lx += 7) {
      na++
      // (2/1/2027, captura x25: el indicador quedaba a la altura de la cabeza) → colgados más arriba: tablero con
      // el borde de abajo a 3,6 m y el número del andén encima
      B(lx, z0 - 1.5, 0.08, 0.08, y + 5.75, 2.25, '#2b2f33')
      L.signs.push({ ...T.W(lx, z0 - 1.5), y: y + 5.2, ry: p.ry, w: 2.6, h: 1.1, text: 'ANDÉN ' + na, bg: '#1f3a5f', fg: '#ffffff' })
      // Indicador del andén: el próximo tren que sale de acá
      L.boards.push({ ...T.W(lx, z0 - 1.5), y: y + 4.1, ry: p.ry, w: 2.6, h: 0.95, kind: 'anden', id, num: na, nAnd })
    }
    // Bóveda sobre los andenes
    for (let k = 0; k < 6; k++) B(0, bz, w * (1 - k * 0.15), back, y + 8 + k * 1.3, 1.3, k % 2 ? '#6b7b8c' : '#8fa1b3')
    for (const s of [-1, 1]) for (let lz = -back / 2 + 2; lz < back / 2; lz += 6) B((s * w) / 2 - s * 0.6, bz + lz, 0.8, 0.8, y, 8, '#55606b')
    for (let lx = -w / 2 + 5; lx < w / 2 - 3; lx += 7) {
      B(lx, bz, 3, back, y, 0.9, '#bdbdbd')
      if (!p.net) for (const r of [-0.75, 0.75]) B(lx + 3.5 + r, bz - 3, 0.15, back + 6, y, 0.15, '#5a4a3a')
      for (let lz = -back / 2 + 4; lz < back / 2 - 2; lz += 10) glow(lx, bz + lz, 5, 8)
    }
    // Andenes al aire libre detrás del edificio hasta cubrir el tren entero (connectStations corre la garganta igual):
    // andén, alero sobre columnas en el eje, luces, bancos y cartel con el número
    const tail = p.net ? platformTail(d) : 0
    if (tail > 0) {
      const tz = -d / 2 - tail / 2
      let an = 0
      for (let lx = -w / 2 + 5; lx < w / 2 - 3; lx += 7) {
        an++
        B(lx, tz, 3, tail, y, 0.9, '#bdbdbd')
        for (const sd of [-1, 1]) B(lx + sd * 1.42, tz, 0.16, tail, y + 0.9, 0.02, '#f2d43a')
        B(lx, tz, 3.8, tail, y + 4.2, 0.22, '#55606b')
        for (let lz = 2; lz < tail; lz += 9) {
          B(lx, -d / 2 - lz, 0.3, 0.3, y + 0.9, 3.3, '#55606b')
          glow(lx, -d / 2 - lz - 4.5, 3.6, 4.2)
          if (Math.floor(lz / 9) % 3 === 1) for (const sd of [-1, 1]) B(lx + sd * 0.7, -d / 2 - lz - 2, 0.45, 1.6, y + 1.3, 0.45, '#7a5a3a')
        }
        for (const lz of [tail * 0.35, tail * 0.75]) L.signs.push({ ...T.W(lx, -d / 2 - lz), y: y + 3.4, ry: p.ry, w: 2.2, h: 0.8, text: 'ANDÉN ' + an, bg: '#1f3a5f', fg: '#ffffff' })
      }
    }
    for (const lx of [-w / 4, w / 4]) glow(lx, d / 2 + 1.2, 5.5)
    B(w / 2 - 5, d / 2 - 5, 6, 6, y, h + 14, '#bfa985')
    L.roofs.push({ ...T.W(w / 2 - 5, d / 2 - 5), y: y + h + 14, w: 6.5, d: 6.5, h: 5, ry: p.ry, color: '#3e4a59' })
  } else if (p.type === 'tren' && p.twinPart) {
    longPlatform(B, glow, L, T, p, w, d, yp, id, y)
    if (yp > y + 1.5) elevAccess(L, T, B, w, d, y, yp, p)
    // Andén del otro sentido (estación de ida y vuelta): andén con alero, bancos, luces y cartel, sin edificio
    B(0, -d / 2 + 3, w, 4, yp, 0.8, '#bdbdbd')
    for (const lx of [-w / 2 + 1, 0, w / 2 - 1]) B(lx, -d / 2 + 3, 0.3, 0.3, yp, 3.4, '#5d4037')
    B(0, -d / 2 + 3, w, 4.4, yp + 3.4, 0.25, '#795548')
    for (const lx of [-w / 4, w / 4]) glow(lx, -d / 2 + 3, 2.9, 0, yp)
    L.signs.push({ ...T.W(0, -d / 2 + 5.2), y: yp + 2.4, ry: p.ry + Math.PI, w: 1.8, h: 0.6, text: 'ANDÉN 2', bg: '#1f3a5f', fg: '#ffffff' })
    for (const f of [0, Math.PI]) (L.boards ||= []).push({ ...T.W(w / 4, -d / 2 + 3), y: yp + 2.75, ry: p.ry + f, w: 1.9, h: 0.95, kind: 'train', id })
    L.signs.push({ ...T.W(0, -d / 2 + 5.15), y: yp + 2.4, ry: p.ry, w: 1.8, h: 0.6, text: (p.name || 'ESTACIÓN').toUpperCase().slice(0, 22), bg: '#1f3a5f', fg: '#ffffff' })
    for (const lx of [-w / 3, w / 3]) B(lx, -d / 2 + 4.4, 1.6, 0.5, yp + 0.8, 0.45, '#7a5a3a')
    ticketMachine(L, T, -w / 8, -d / 2 + 4.45, yp + 0.8, Math.PI)
    return
  } else if (p.type === 'tren') {
    longPlatform(B, glow, L, T, p, w, d, yp, id, y)
    if (yp > y + 1.5) elevAccess(L, T, B, w, d, y, yp, p)
    // Edificio HUECO (30/12 "no te deja entrar"): se entra por los dos accesos de la calle, adentro boletería y sala de
    // espera, y por atrás una puerta al andén; si el andén está a la misma altura, el piso del edificio está a la altura
    // del andén (escalones en la vereda) y una losa lo une al andén (sin el hueco de pasto que había)
    {
      const bw = w * 0.6, bd = 7, bz = d / 2 - 4
      const flat = yp <= y + 1.5
      const fy = flat ? yp + 0.8 : y + 0.12
      const WALL = '#d8c3a5'
      const TH = 0.28
      const zf = bz + bd / 2, zb = bz - bd / 2
      // Piso + zócalo
      B(0, bz, bw, bd, y, fy - y, '#cfc7b8')
      B(0, bz, bw - 0.6, bd - 0.6, fy - 0.01, 0.012, '#b9ad97')
      // Frente con los dos accesos (1,8 m) y fondo con la puerta al andén (2,4 m)
      const wallX = (z, holes) => {
        let u = -bw / 2
        for (const [c0, c1] of holes.map((c) => [c[0] - c[1] / 2, c[0] + c[1] / 2]).sort((a, b) => a[0] - b[0])) {
          if (c0 > u + 0.05) B((u + c0) / 2, z, c0 - u, TH, fy, h - (fy - y), WALL)
          B((c0 + c1) / 2, z, c1 - c0, TH, fy + 2.6, h - (fy - y) - 2.6, WALL)
          u = c1
        }
        if (bw / 2 > u + 0.05) B((u + bw / 2) / 2, z, bw / 2 - u, TH, fy, h - (fy - y), WALL)
      }
      wallX(zf - TH / 2, [[-w * 0.18, 1.8], [w * 0.18, 1.8]])
      wallX(zb + TH / 2, [[0, 2.4]])
      for (const sd of [-1, 1]) {
        B(sd * (bw / 2 - TH / 2), bz, TH, bd, fy, h - (fy - y), WALL)
        for (const lz of [-1.6, 1.6]) B(sd * (bw / 2 + 0.01), bz + lz, 0.05, 1.4, fy + 1.0, 1.4, '#9fc4d6')
      }
      // Techo (losa + tejado de siempre)
      B(0, bz, bw + 0.3, bd + 0.3, y + h - 0.25, 0.25, '#8b7d6b')
      // Boletería (a la izquierda): mostrador, vidrio con ventanilla, cartel, empleado detrás
      const bx = -bw / 2 + 2.2
      B(bx, bz + 0.4, 3.6, 0.6, fy, 1.05, '#6d4c33')
      B(bx, bz + 0.4, 3.6, 0.05, fy + 1.05, 1.2, '#cfe6f0')
      B(bx, bz - 0.9, 3.8, 0.12, fy, 2.6, '#9c8a72')
      L.signs.push({ ...T.W(bx, bz + 0.72), y: fy + 2.45, ry: p.ry, w: 2.6, h: 0.45, text: 'BOLETERÍA', bg: '#1f3a5f', fg: '#ffffff' })
      // Sala de espera (a la derecha): bancos, reloj, tablero de salidas
      for (const lz of [-1.2, 1.2]) B(bw / 2 - 2.6, bz + lz, 3, 0.55, fy + 0.42, 0.45, '#7a5a3a')
      for (const lz of [-1.2, 1.2]) for (const lx of [-1.2, 1.2]) B(bw / 2 - 2.6 + lx, bz + lz, 0.1, 0.4, fy, 0.42, '#3a3a3a')
      L.signs.push({ ...T.W(bw / 2 - 2.6, zb + TH + 0.02), y: fy + 2.5, ry: p.ry, w: 2.8, h: 0.45, text: 'SALA DE ESPERA', bg: '#1f3a5f', fg: '#ffffff' })
      ;(L.boards ||= []).push({ ...T.W(bw / 2 - 2.6, zb + TH + 0.04), y: fy + 1.6, ry: p.ry, w: 1.6, h: 0.8, kind: 'train', id })
      L.signs.push({ ...T.W(0, zb + TH + 0.02), y: fy + 2.85, ry: p.ry, w: 1.6, h: 0.4, text: '↑ ANDENES', bg: '#0b5aa8', fg: '#ffffff' })
      for (const lx of [-bw / 4, bw / 4]) L.lamps.push({ ...T.W(lx, bz), y: y + h - 0.6 - 5.85, bare: true })
      ;(L.walkFloors ||= []).push({ ...T.W(0, bz), w: bw - 0.4, d: bd - 0.2, ry: p.ry || 0, y: fy })
      if (flat) {
        // Escalones de la vereda a cada acceso
        const st = Math.max(1, Math.ceil((fy - y) / 0.2))
        for (const lx of [-w * 0.18, w * 0.18]) for (let k = 0; k < st; k++) B(lx, zf + 0.35 + (st - k - 1) * 0.32, 2.2, 0.34, y, ((k + 1) * (fy - y)) / st, '#bdb6a8')
        // Losa del edificio al andén (sin hueco)
        const z1 = -d / 2 + 5
        if (zb - z1 > 0.05) {
          B(0, (zb + z1) / 2, Math.min(bw, w), zb - z1 + 0.1, yp, 0.8, '#bdbdbd')
          ;(L.walkFloors ||= []).push({ ...T.W(0, (zb + z1) / 2), w: Math.min(bw, w) - 0.2, d: zb - z1 + 0.2, ry: p.ry || 0, y: fy })
        }
      }
      // La gente entra: vereda → acceso → hall → puerta del fondo → andén
      const W3 = (lx, lz, yy) => ({ ...T.W(lx, lz), y: yy })
      for (const lx of [-w * 0.18, w * 0.18]) (L.walkLinks ||= []).push([W3(lx, zf + 2.2, y + 0.15), W3(lx, zf - 0.6, fy + 0.02), W3(0, bz, fy + 0.02), W3(0, zb - 0.6, fy + 0.02), W3(0, -d / 2 + 3, yp + 0.82)])
    }
    L.roofs.push({ ...T.W(0, d / 2 - 4), y: y + h, w: w * 0.66, d: 7.6, h: 2.6, ry: p.ry, color: '#8d3b2f' })
    for (const f of [0, Math.PI]) (L.boards ||= []).push({ ...T.W(w / 4, -d / 2 + 3), y: yp + 2.75, ry: p.ry + f, w: 1.9, h: 0.95, kind: 'train', id })
    ticketMachine(L, T, -w / 8, -d / 2 + 4.45, yp + 0.8, Math.PI)
    B(0, -d / 2 + 3, w, 4, yp, 0.8, '#bdbdbd')
    for (const lx of [-w / 2 + 1, 0, w / 2 - 1]) B(lx, -d / 2 + 3, 0.3, 0.3, yp, 3.4, '#5d4037')
    B(0, -d / 2 + 3, w, 4.4, yp + 3.4, 0.25, '#795548')
    for (const lx of [-w / 4, w / 4]) glow(lx, -d / 2 + 3, 2.9, 0, yp)
    glow(0, d / 2 + 0.8, 3.4)
    if (!p.railFit) for (const r of [-0.75, 0.75]) B(0, -d / 2 + 0.6 + r, w + 30, 0.15, y, 0.15, '#5a4a3a')
    sign(L, T, p, d / 2 - 0.4, y + h - 1.2, Math.min(w * 0.5, 9), 1.1, 'ESTACIÓN', '#1f3a5f')
    // Accesos: puerta con número a cada lado del edificio, boletería con ventanilla y cartel del andén
    for (const [k, s2] of [[1, -1], [2, 1]]) {
      const lx = s2 * w * 0.18
      // Puertas de vidrio abiertas (corridas a los costados del vano)
      for (const sd of [-1, 1]) B(lx + sd * 1.25, d / 2 - 0.45, 0.7, 0.06, y + (yp <= y + 1.5 ? yp + 0.8 - y : 0.12), 2.5, '#9fc4d6')
      B(lx, d / 2 - 0.35, 2.2, 0.3, y + 2.6 + (yp <= y + 1.5 ? yp + 0.8 - y : 0), 0.2, '#3a3f44')
      L.signs.push({ ...T.W(lx, d / 2 - 0.15), y: y + 3.1 + (yp <= y + 1.5 ? yp + 0.8 - y : 0), ry: p.ry, w: 1.8, h: 0.6, text: 'ACCESO ' + k, bg: '#1f3a5f', fg: '#ffffff' })
    }
    L.signs.push({ ...T.W(0, -d / 2 + 5.2), y: yp + 2.4, ry: p.ry + Math.PI, w: 1.8, h: 0.6, text: 'ANDÉN 1', bg: '#1f3a5f', fg: '#ffffff' })
    // Combinación con otras líneas (model.linkTrainTransfers → p.xfer): cartel del color de cada línea en el andén
    // (las dos caras) y en el frente
    ;(p.xfer || []).forEach((n, k) => {
      const lx = (k - (p.xfer.length - 1) / 2) * 3.4
      const ln = Object.values(L.__doc?.lines || {}).find((l) => l.kind === 'tren' && l.num === n)
      const col = ln?.color || lineColor(n)
      for (const f of [0, Math.PI]) L.signs.push({ ...T.W(lx, -d / 2 + 5.2 + (f ? -0.03 : 0.03) - 1.2), y: yp + 2.95, ry: p.ry + Math.PI + f, w: 3.2, h: 0.55, text: '⇄ COMBINACIÓN LÍNEA ' + n, bg: col, fg: '#ffffff' })
      L.signs.push({ ...T.W(lx, d / 2 + 0.1), y: y + 3.75, ry: p.ry, w: 3.2, h: 0.55, text: '⇄ COMBINACIÓN LÍNEA ' + n, bg: col, fg: '#ffffff' })
    })
    for (const lx of [-w / 3, w / 3]) B(lx, -d / 2 + 4.4, 1.6, 0.5, yp + 0.8, 0.45, '#7a5a3a')
  } else if (p.type === 'subte' && big && (L.__subAcc ||= subteAccesses(L.__doc || {}))[id]) {
    // Central que es acceso de una estación con línea (29/12): hall hueco con la boca adentro (la escalera, el
    // descanso y el pasillo los pone buildSubte); puerta grande adelante
    const hd = d * 0.7
    const TH = 0.3
    for (const sd of [-1, 1]) B((sd * (w - TH)) / 2, 0, TH, hd, y, h, '#9fc5d8')
    B(0, -hd / 2 + TH / 2, w, TH, y, h, '#9fc5d8')
    // Frente (2/1/2027, "puertas raras, fijas y poco espacio"): hasta 3 vanos de 3,2 m con marco oscuro y puertas
    // automáticas de vidrio (L.autoDoors → lifts.jsx: se abren cuando alguien se acerca); antes dos hojas opacas fijas
    const W0 = Math.max(3.2, Math.min(w - 4, 9.6))
    const nb = Math.max(1, Math.round(W0 / 3.2))
    const bw = W0 / nb
    const DH = 3.0
    for (const sd of [-1, 1]) B(sd * (W0 / 2 + (w - W0) / 4), hd / 2 - TH / 2, (w - W0) / 2, TH, y, h, '#9fc5d8')
    B(0, hd / 2 - TH / 2, W0, TH, y + DH + 0.2, h - DH - 0.2, '#9fc5d8')
    B(0, hd / 2 - 0.15, W0 + 0.2, 0.3, y + DH, 0.22, '#37474f')
    for (let k = 0; k <= nb; k++) B(-W0 / 2 + k * bw, hd / 2 - 0.15, 0.16, 0.3, y, DH, '#37474f')
    for (let k = 0; k < nb; k++) {
      const cx = -W0 / 2 + (k + 0.5) * bw
      ;(L.autoDoors ||= []).push({ ...T.W(cx, hd / 2 - 0.15), y: y + 0.02, ry: p.ry || 0, w: bw - 0.16, h: DH - 0.04 })
      // Felpudo y riel en el piso
      B(cx, hd / 2 + 0.9, bw - 0.4, 1.4, y, 0.02, '#3b3b3b')
    }
    // Alero sobre la entrada
    B(0, hd / 2 + 1.2, W0 + 2, 2.4, y + DH + 0.5, 0.18, '#37474f')
    B(0, 0, w + 0.4, hd + 0.4, y + h, 0.6, '#455a64')
    // Piso del hall alrededor del hueco de las escaleras (13 × 4,6 m en el centro: fija + 2 mecánicas, subte.js)
    B(0, (hd / 2 + 2.4) / 2, w - 0.6, hd / 2 - 2.4, y, 0.06, '#d9d3c7')
    B(0, -(hd / 2 + 2.4) / 2, w - 0.6, hd / 2 - 2.4, y, 0.06, '#d9d3c7')
    for (const sd of [-1, 1]) B(sd * (w / 2 + 6.7) / 2, 0, w / 2 - 6.9, 4.8, y, 0.06, '#d9d3c7')
    sign(L, T, p, hd / 2 + 0.1, y + h - 1.6, Math.min(w * 0.6, 12), 1.6, 'METRO', '#c62828')
    // Baños públicos contra la pared del fondo (en el medio: el ascensor está en un nicho a x ≈ ±8,6) y bancos en los
    // costados y a los lados de los baños
    {
      const zb = -hd / 2 + TH + 2.6
      publicToilets(L, T, p, 0, zb, Math.min(12, w - 12), 5.2, y, 'z', 1, true)
      for (const sd of [-1, 1]) {
        for (const lz of [-1.6, 1.6]) benchSeat(L, T, sd * (w / 2 - TH - 0.45), lz, 2.4, y, 'x', -sd)
        benchSeat(L, T, sd * (w / 2 - 3.4), -hd / 2 + TH + 0.45, 2.4, y, 'z', 1)
      }
    }
    for (const lx of [-w / 3, 0, w / 3]) glow(lx, hd / 4, h - 1, h)
    glow(0, hd / 2 + 1, 3.6)
    ;(L.walkLinks ||= []).push([{ ...T.W(0, hd / 2 + 3), y: y + 0.2 }, { ...T.W(0, hd / 2 - 2), y: y + 0.2 }])
  } else if (p.type === 'subte' && (L.__subAcc ||= subteAccesses(L.__doc || {}))[id]) {
    // Boca que es acceso de una estación con línea: la dibuja buildSubte (escalera, ascensor, pasillo)
  } else if (p.type === 'subte' && big) {
    B(0, 0, w, d * 0.7, y, h, '#9fc5d8', L.shops)
    B(0, 0, w + 0.4, d * 0.7 + 0.4, y + h, 0.6, '#455a64')
    sign(L, T, p, d * 0.35 + 0.1, y + h - 1.6, Math.min(w * 0.6, 12), 1.6, 'METRO', '#c62828')
    B(w / 2 - 1, d / 2 - 0.5, 0.35, 0.35, y, 5, '#616161')
    glow(0, d * 0.35 + 1, h - 0.8)
    L.signs.push({ ...T.W(w / 2 - 1, d / 2 - 0.3), y: y + 4.2, ry: p.ry, w: 1.4, h: 1.4, text: 'M', bg: '#c62828', fg: '#ffffff' })
  } else if (p.type === 'subte') {
    B(0, 0, w, d, y, 0.12, '#2b2b2b')
    for (const s of [-1, 1]) B((s * w) / 2, 0, 0.15, d, y, 1.1, '#9e9e9e')
    B(0, -d / 2, w, 0.15, y, 1.1, '#9e9e9e')
    B(w / 2 + 0.4, d / 2 - 0.2, 0.2, 0.2, y, 3.2, '#616161')
    glow(w / 2 + 0.4, d / 2 - 0.2, 3.5)
    L.signs.push({ ...T.W(w / 2 + 0.4, d / 2), y: y + 2.4, ry: p.ry, w: p.name ? Math.min(p.name.length * 0.4 + 1, 6) : 1, h: 1, text: p.name ? `M ${p.name.toUpperCase()}` : 'M', bg: '#c62828', fg: '#ffffff' })
  } else if (p.type === 'colectivo' && big) {
    B(0, 0, w, d * 0.8, y + 5, 0.5, '#eceff1')
    for (let lx = -w / 2 + 1; lx <= w / 2 - 1; lx += 8) for (const lz of [-d * 0.38, d * 0.38]) B(lx, lz, 0.4, 0.4, y, 5, '#90a4ae')
    for (let lx = -w / 2 + 4; lx < w / 2 - 2; lx += 6) {
      B(lx, 0, 1.4, d * 0.7, y, 0.25, '#bdbdbd')
      if (rnd() < 0.75) {
        const c = pick(rnd, BUS_COLORS)
        B(lx + 3, 0, 2.5, 12, y, 3.2, c)
        B(lx + 3, 0, 2.55, 11, y + 1.6, 1, '#263238')
      }
    }
    B(-w / 2 + 5, -d / 2 + 4, 10, 7, y, 4, '#e0d7c6', L.shops)
    for (let lx = -w / 2 + 4; lx < w / 2 - 2; lx += 12) glow(lx, 0, 4.4)
    sign(L, T, p, d * 0.4 + 0.1, y + 5.6, Math.min(w * 0.5, 14), 1.4, 'TERMINAL', '#f9a825', '#212121')
  } else if (p.type === 'tranvia' && big) {
    // Nave abierta adelante (entran los tranvías por el ramal; ver addTramDepots): paredes, techo a dos aguas y portón
    const hd = d - 3
    const hz = -1.5
    const hw = Math.min(w - 2, 14)
    B(0, hz, hw, hd, y, 0.08, '#55585c')
    for (const s2 of [-1, 1]) B((s2 * hw) / 2, hz, 0.5, hd, y, h, '#a1887f', L.shops)
    B(0, hz - hd / 2, hw, 0.5, y, h, '#a1887f', L.shops)
    B(0, hz + hd / 2, hw, 0.6, y + 5.2, h - 5.2, '#8d6e63')
    L.roofs.push({ ...T.W(0, hz), y: y + h, w: hw + 1, d: hd + 1, h: 4, ry: p.ry, color: '#5d4037' })
    for (const o of [-1.6, 1.6]) for (const r of [-0.72, 0.72]) B(o + r, hz, 0.16, hd, y + 0.08, 0.05, '#c9ced3')
    // Oficina al costado
    if (w - hw > 8) B(hw / 2 + (w - hw) / 4, d / 2 - 6, (w - hw) / 2 - 1, 10, y, 6, '#d7ccc8', L.houses)
    sign(L, T, p, hz + hd / 2 + 0.35, y + h - 1.6, Math.min(hw * 0.8, 12), 1.4, 'TRANVÍAS', '#c62828')
    // Luces de la nave (sobre cada vía) y del portón
    for (const o of [-3.2, 3.2]) for (let lz = -hd / 2 + 4; lz < hd / 2 - 1; lz += 8) glow(o, hz + lz, h - 2.4, h)
    for (const o of [-hw / 2 + 0.8, hw / 2 - 0.8]) glow(o, hz + hd / 2 + 0.6, 4.6)
  } else if (p.variant === 'centro') {
    // Isla en el medio de la calle: andén elevado con bordes amarillos y refugio central
    const tram = p.type === 'tranvia'
    // El andén cubre el tranvía entero (3 módulos ≈ 32 m); el refugio queda del tamaño de la parada
    const W = tram ? Math.max(w, TRAM_STOP_LEN) : w
    B(0, 0, W, d, y, 0.3, '#c9c4ba')
    for (const s of [-1, 1]) B(0, (s * d) / 2 - s * 0.15, W, 0.3, y + 0.3, 0.01, '#f2c230')
    for (const s of [-1, 1]) B((s * W) / 2, 0, 0.3, d, y, 0.6, '#9e9e9e')
    const sw = Math.min(w * 0.45, 9)
    B(0, 0, sw, 0.08, y + 0.3, 2.2, '#9fd3f0')
    for (const lx of [-sw / 2, 0, sw / 2]) B(lx, 0, 0.14, 0.14, y + 0.3, 2.4, '#455a64')
    B(0, 0, sw + 0.6, d * 0.8, y + 2.7, 0.14, tram ? '#c62828' : '#f9a825')
    B(-sw / 4, 0.5, sw * 0.4, 0.4, y + 0.3, 0.45, '#6d4c41')
    B(w / 2 - 1.2, 0, 0.14, 0.14, y + 0.3, 3.7, '#616161')
    // Cartelito con los próximos tranvías (en vivo), de los dos lados del poste
    // Indicador para los peatones (29/12): mira a lo largo del andén (dos caras), no a la calle
    if (tram) for (const f of [Math.PI / 2, -Math.PI / 2]) (L.boards ||= []).push({ ...T.W(w / 2 - 1.2 + Math.sign(f) * 0.06, 0), y: y + 2.45, ry: p.ry + f, w: 1.5, h: 0.9, kind: 'tram', id })
    if (tram) ticketMachine(L, T, -sw / 2 - 1.3, 0, y + 0.3, Math.PI / 2)
    for (const lx of [-sw / 4, sw / 4]) glow(lx, 0, 2.55)
    for (const s of [-1, 1]) glow((s * W) / 2 - s * 1.2, 0, 3.6)
    // Poste de esas luces (antes flotaban)
    for (const s of [-1, 1]) B((s * W) / 2 - s * 1.2, 0, 0.12, 0.12, y + 0.3, 3.0, '#616161')
    // Sendas peatonales en las dos puntas del andén, de vereda a vereda, apoyadas en la calle (sigue la pendiente)
    const road = roadNear(L, p.x, p.z)
    if (!road || road.dist > road.half) {
      // Parada sobre una vía suelta (en el pasto): caminito de baldosas a los dos lados en cada punta
      for (const sx of [-1, 1]) {
        const lx = sx * (W / 2 + 1.6)
        for (const s of [-1, 1]) {
          const C = T.W(lx, s * (d / 2 + 3))
          L.boxes.push({ x: C.x, y: y - 0.2, z: C.z, w: 2.4, d: 6, h: 0.26, ry: p.ry, color: '#bdb8ad', keep: true })
          const A = T.W(lx, (s * d) / 2)
          const Bp = T.W(lx, s * (d / 2 + 6))
          ;(L.walkLinks ||= []).push([
            { x: A.x, y: y + 0.3, z: A.z },
            { x: Bp.x, y: y + 0.06, z: Bp.z },
          ])
        }
      }
      // Si hay una calle cerca (≤ 40 m), un sendero desde cada punta del andén hasta su vereda más cercana
      if (road && road.dist < 40) {
        for (const sx of [-1, 1]) {
          const A = T.W(sx * (W / 2 + 1.6), 0)
          const pr = projectOn(road.pts, A.x, A.z)
          if (!pr || pr.dd <= road.half + 1.4) continue
          const k = (pr.dd - (road.half + 1.4)) / pr.dd
          const E2 = { x: A.x + (pr.x - A.x) * k, z: A.z + (pr.z - A.z) * k }
          const l = Math.hypot(E2.x - A.x, E2.z - A.z)
          if (l < 1 || l > 45) continue
          const ey = road.yAt(E2.x, E2.z) + SIDEWALK_H
          L.boxes.push({ x: (A.x + E2.x) / 2, y: Math.min(y, ey) - 0.2, z: (A.z + E2.z) / 2, w: 2.4, d: l, h: 0.26 + Math.abs(ey - y) / 2, ry: Math.atan2(E2.x - A.x, E2.z - A.z), color: '#bdb8ad', keep: true })
          ;(L.walkLinks ||= []).push([
            { x: A.x, y: y + 0.06, z: A.z },
            { x: E2.x, y: ey, z: E2.z },
          ])
        }
      }
    } else {
      const half = road.half
      // Baranda por el medio de la calle, de esquina a esquina (siguiendo la línea del andén): la gente no cruza
      // por cualquier lado, solo por las sendas de las puntas del andén
      {
        const pts = road.pts
        const [na, nb] = road.key.split('|')
        let tot = 0
        for (let i = 1; i < pts.length; i++) tot += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z)
        const pr = projectOn(pts, p.x, p.z)
        const s0 = (L.nodeR?.[na] || half) + 2
        const s1 = tot - (L.nodeR?.[nb] || half) - 2
        for (let s = s0; s + 2 <= s1; s += 2) {
          const m = s + 1
          if (Math.abs(m - pr.s) < W / 2 + 1) continue
          if (Math.abs(Math.abs(m - pr.s) - (W / 2 + 2.2)) < 2.2) continue
          const q = pointOn(pts, m)
          if (!q) continue
          const x = q.x + q.nx * pr.lat
          const z = q.z + q.nz * pr.lat
          const yy = q.y + 0.05
          L.boxes.push({ x, y: yy, z, w: 0.07, d: 0.07, h: 1.1, ry: q.ry, color: '#4f5b62', keep: true })
          for (const hh of [0.55, 1.05]) L.boxes.push({ x, y: yy + hh, z, w: 0.05, d: 2.02, h: 0.05, ry: q.ry, color: '#4f5b62', keep: true })
        }
      }
      // Zona del tranvía pintada a los dos lados del andén (los autos no la pisan con un tranvía en la parada)
      if (tram) {
        const pr0 = projectOn(road.pts, p.x, p.z)
        for (const sd of [-1, 1]) tramStopZone(L, road, pr0.s, pr0.lat + sd * (d / 2 + 0.25), pr0.lat + sd * (d / 2 + 3.3), W)
        const c = pointOn(road.pts, pr0.s)
        if (c) (L.trafficSigns ||= []).push({ x: c.x + c.nx * pr0.lat, z: c.z + c.nz * pr0.lat, fy: c.ry, kind: 'tramzona', len: W + 2, both: true })
      }
      for (const sx of [-1, 1]) {
        const lx = sx * (W / 2 + 2.2)
        for (let o = -half + 0.7; o <= half - 0.6; o += 1.1) {
          if (Math.abs(o) < d / 2 + 0.2) continue
          const P = T.W(lx, o)
          L.boxes.push({ x: P.x, y: road.yAt(P.x, P.z) + 0.05, z: P.z, w: 0.55, d: 3.2, h: 0.03, ry: p.ry + Math.PI / 2, color: '#f2f0e8', keep: true })
        }
        // Por acá cruza la gente (People las suma a sus recorridos)
        for (const s of [-1, 1]) {
          const A = T.W(lx, (s * d) / 2)
          const Bp = T.W(lx, s * (half + 1.4))
          ;(L.walkLinks ||= []).push([
            { x: A.x, y: y + 0.3, z: A.z },
            { x: Bp.x, y: road.yAt(Bp.x, Bp.z) + SIDEWALK_H, z: Bp.z },
          ])
        }
      }
    }
    const t = p.name ? p.name.toUpperCase() : tram ? 'TRAM' : 'BUS'
    for (const s of [0, Math.PI]) L.signs.push({ ...T.W(w / 2 - 1.2 + (s ? -0.08 : 0.08), 0), y: y + 3.5, ry: p.ry + Math.PI / 2 + s, w: Math.min(Math.max(1.4, t.length * 0.4), 6), h: 0.8, text: t, bg: tram ? '#c62828' : '#f9a825', fg: tram ? '#ffffff' : '#212121' })
  } else if (p.type === 'colectivo') {
    B(0, -d / 2 + 0.1, w, 0.1, y, 2.3, '#90caf9')
    B(0, 0, w + 0.3, d, y + 2.3, 0.15, '#455a64')
    for (const s of [-1, 1]) B((s * w) / 2, -d / 2 + 0.15, 0.15, 0.15, y, 2.3, '#455a64')
    B(0, -d / 2 + 0.5, w * 0.7, 0.45, y, 0.5, '#6d4c41')
    B(w / 2 + 0.6, d / 2, 0.15, 0.15, y, 3, '#616161')
    glow(0, 0, 2.15)
    const t = p.name ? p.name.toUpperCase() : 'BUS'
    L.signs.push({ ...T.W(w / 2 + 0.6, d / 2 + 0.1), y: y + 2.2, ry: p.ry, w: Math.min(Math.max(1.2, t.length * 0.4), 6), h: 0.8, text: t, bg: '#f9a825', fg: '#212121' })
  } else {
    B(0, 0, w, d, y, 0.3, '#bdbdbd')
    B(0, -d / 2 + 0.3, w * 0.4, 0.1, y + 0.3, 2.2, '#90caf9')
    B(0, 0, w * 0.45, d, y + 2.5, 0.15, '#c62828')
    for (const s of [-1, 1]) B((s * w * 0.4) / 2, -d / 2 + 0.3, 0.15, 0.15, y + 0.3, 2.2, '#455a64')
    glow(0, 0, 2.45)
    glow(w / 2 - 0.5, d / 2 - 0.3, 3.2)
    // Poste del cartel con el nombre y de su luz (antes los dos flotaban)
    B(w / 2 - 0.5, d / 2 - 0.3, 0.12, 0.12, y + 0.3, 2.62, '#455a64')
    L.signs.push({ ...T.W(w / 2 - 0.5, d / 2 - 0.22), y: y + 2, ry: p.ry, w: Math.min(Math.max(1.4, (p.name || 'TRAM').length * 0.4), 6), h: 0.8, text: p.name ? p.name.toUpperCase() : 'TRAM', bg: '#c62828', fg: '#ffffff' })
    if (p.type === 'tranvia') {
      // Cartelito con los próximos tranvías (en vivo), en un poste junto al refugio, mirando a lo largo de la vereda (a los peatones)
      B(-w / 2 + 0.8, d / 2 - 0.35, 0.1, 0.1, y + 0.3, 2.2, '#455a64')
      for (const f of [Math.PI / 2, -Math.PI / 2]) (L.boards ||= []).push({ ...T.W(-w / 2 + 0.8 + Math.sign(f) * 0.06, d / 2 - 0.35), y: y + 2.2, ry: p.ry + f, w: 1.5, h: 0.9, kind: 'tram', id })
      ticketMachine(L, T, -w / 2 + 1.9, -d / 2 + 0.45, y + 0.3)
      // Andén (sin techo) hasta cubrir el tranvía entero, con borde amarillo del lado de la vía
      const W = Math.max(w, TRAM_STOP_LEN)
      const ex = (W - w) / 2
      if (ex > 0.5)
        for (const sx of [-1, 1]) {
          B(sx * (w / 2 + ex / 2), 0, ex, d, y, 0.3, '#bdbdbd')
          B(sx * (w / 2 + ex / 2), d / 2 - 0.15, ex, 0.3, y + 0.3, 0.01, '#f2c230')
        }
      B(0, d / 2 - 0.15, w, 0.3, y + 0.3, 0.01, '#f2c230')
      // Si el tranvía para en el carril de una calle: zona pintada en ese carril y señal para los autos
      const road = roadNear(L, p.x, p.z, true, 25)
      if (road && road.lane === 'tranvia') {
        const pr = projectOn(road.pts, p.x, p.z)
        const sd = pr.lat >= 0 ? 1 : -1
        tramStopZone(L, road, pr.s, sd * (road.half - 0.25), sd * Math.max(0.3, road.half - 3.3), W)
        const c = pointOn(road.pts, pr.s)
        if (c) (L.trafficSigns ||= []).push({ x: c.x + c.nx * sd * (road.half - 1.7), z: c.z + c.nz * sd * (road.half - 1.7), fy: c.ry, kind: 'tramzona', len: W + 2 })
      }
    }
  }
  if (p.twinPart) return
  addPlaceMeta(L, id, p, T, w, d, Math.max(h, 3))
  // Estación de ida y vuelta: el otro andén/refugio, reflejado del otro lado de la vía
  if (p.twin) station(rnd, { ...p, x: p.twin.x, z: p.twin.z, y: p.twin.y ?? p.y, ry: p.twin.ry, twin: null, twinPart: true }, L, id)
}

// Plaza empedrada estilo Praga: adoquines, columna con estatua dorada, fuente, faroles, bancos, tilos,
// puestos de mercado y mesitas de café en el borde
// ---------- Jardines de palacio ----------
const HEDGE = '#2f5a2e'
const LAWN = '#5f8f43'
const GRAVEL = '#e2d6bb'
const WATERC = '#4f8fa0'
const FLOWERS = ['#c0392b', '#e67fa6', '#8e5bb5', '#f2c14e', '#f4f1ea']

function gardenKit(p, L) {
  const T = placeFrame(p)
  const y = p.y + 0.3
  const box = (lx, lz, w, d, by, h, color) => L.boxes.push(T.box(lx, lz, w, d, by, h, color))
  const cyl = (lx, lz, by, r, h, color) => L.cyls.push({ ...T.W(lx, lz), y: by, r, h, color })
  const topiary = (lx, lz, s = 1) => {
    cyl(lx, lz, y, 0.55 * s, 0.5 * s, '#b5653d')
    const q = T.W(lx, lz)
    cylCone(L, q.x, q.z, y + 0.5 * s, 0.75 * s, 2.8 * s, HEDGE, 6)
  }
  const fountain = (lx, lz, r) => {
    cyl(lx, lz, y, r, 0.6, '#d8d2c4')
    cyl(lx, lz, y + 0.1, r - 0.4, 0.55, WATERC)
    cyl(lx, lz, y, 0.8, 1.6, '#e2dccd')
    cyl(lx, lz, y + 1.6, r * 0.3, 0.3, '#d8d2c4')
    cyl(lx, lz, y + 1.6, 0.22, Math.min(6, 1.5 + r * 0.5), '#e8f4f8')
  }
  const statue = (lx, lz) => {
    box(lx, lz, 1, 1, y, 1.5, '#d8d2c4')
    box(lx, lz, 0.5, 0.5, y + 1.5, 1.7, '#ece7da')
  }
  const tree = (lx, lz, kind, s = 1, color) => L.trees.push({ ...T.W(lx, lz), y, s, kind, color: color || '#4f7f38' })
  const hedgeRect = (lx, lz, w, d, t, h, gap = 0) => {
    for (const sd of [-1, 1]) {
      if (gap) {
        const seg = (w - gap) / 2
        for (const s2 of [-1, 1]) box(lx + s2 * (gap / 2 + seg / 2), lz + (sd * d) / 2, seg, t, y, h, HEDGE)
      } else box(lx, lz + (sd * d) / 2, w + t, t, y, h, HEDGE)
      box(lx + (sd * w) / 2, lz, t, d - t, y, h, HEDGE)
    }
  }
  return { T, y, box, cyl, topiary, fountain, statue, tree, hedgeRect }
}

const GARDENS = {
  // Parterres simétricos de boj con flores, gran fuente, estatuas, conos recortados y bosquetes
  jardinFrances(rnd, p, L) {
    const K = gardenKit(p, L)
    const { box, y } = K
    const W = p.w
    const D = p.d
    box(0, 0, W, D, p.y - 0.6, 0.9, GRAVEL)
    K.hedgeRect(0, 0, W - 1.2, D - 1.2, 1.2, 2.2, 10)
    const m = Math.min(12, W * 0.14)
    for (const sd of [-1, 1]) for (let z = -D / 2 + 5; z <= D / 2 - 5; z += 7) K.tree(sd * (W / 2 - m / 2 - 0.6), z, 'redondo', 1.1)
    const IW = W - 2 * m - 2
    const ID = D - 4
    const pathW = Math.max(4, Math.min(8, IW * 0.08))
    const qw = IW / 2 - pathW
    const qd = ID / 2 - pathW
    if (qw > 4 && qd > 4) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const qx = sx * (pathW / 2 + qw / 2 + pathW / 2)
        const qz = sz * (pathW / 2 + qd / 2 + pathW / 2)
        box(qx, qz, qw, qd, y, 0.12, LAWN)
        K.hedgeRect(qx, qz, qw - 0.5, qd - 0.5, 0.5, 0.65)
        // Bordados: anillos de boj y franjas de flores
        for (let r = 0; r < 3; r++) {
          const iw = qw - 3 - r * 3.2
          const id = qd - 3 - r * 3.2
          if (iw < 3 || id < 3) break
          if (r % 2) K.hedgeRect(qx, qz, iw, id, 0.4, 0.55)
          else for (const sd of [-1, 1]) {
            box(qx, qz + (sd * id) / 2, iw, 0.9, y, 0.38, FLOWERS[(r + (sx > 0) + (sz > 0)) % FLOWERS.length])
            box(qx + (sd * iw) / 2, qz, 0.9, id - 0.9, y, 0.38, FLOWERS[(r + 2 + (sx > 0)) % FLOWERS.length])
          }
        }
        const cr = Math.min(qw, qd) * 0.16
        K.cyl(qx, qz, y, cr + 0.4, 0.6, HEDGE)
        K.cyl(qx, qz, y, cr, 0.66, FLOWERS[(sx > 0) * 2 + (sz > 0)])
        K.topiary(qx, qz, 0.9)
        for (const cx of [-1, 1]) for (const cz of [-1, 1]) K.topiary(qx + (cx * qw) / 2, qz + (cz * qd) / 2, 0.8)
      }
    }
    // Fuente central, estatuas alrededor y avenida de conos
    const fr = Math.max(3, Math.min(10, Math.min(IW, ID) * 0.09))
    K.fountain(0, 0, fr)
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) K.statue(sx * (fr + 2.5), sz * (fr + 2.5))
    for (let z = fr + 6; z < ID / 2; z += 8) for (const sd of [-1, 1]) for (const sz of [-1, 1]) K.topiary(sd * (pathW / 2 + 0.6), sz * z, 1)
  },

  // Paisaje: pradera ondulada, lago irregular, templete redondo, sendero sinuoso y grupos de árboles
  jardinIngles(rnd, p, L) {
    const K = gardenKit(p, L)
    const { box, cyl, y } = K
    const W = p.w
    const D = p.d
    box(0, 0, W, D, p.y - 0.6, 0.9, '#5f9a4a')
    const R = Math.min(W, D)
    const lake = []
    const lx0 = W * 0.12
    const lz0 = -D * 0.06
    for (let k = 0; k < 6; k++) {
      const c = { x: lx0 + range(rnd, -0.12, 0.12) * W, z: lz0 + range(rnd, -0.1, 0.1) * D, r: R * range(rnd, 0.07, 0.12) }
      lake.push(c)
      cyl(c.x, c.z, y - 0.05, c.r + 1.2, 0.08, '#c9bb8f')
    }
    for (const c of lake) cyl(c.x, c.z, y - 0.02, c.r, 0.09, WATERC)
    const inLake = (x, z, pad = 3) => lake.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + pad)
    // Sendero en lazo que ondula
    const N = Math.max(24, Math.round((W + D) / 3))
    const pt = (t) => {
      const a = t * Math.PI * 2
      const k = 1 + 0.07 * Math.sin(3 * a + 1)
      return { x: Math.cos(a) * W * 0.42 * k, z: Math.sin(a) * D * 0.42 * k }
    }
    for (let i = 0; i < N; i++) {
      const A = pt(i / N)
      const B = pt((i + 1) / N)
      const l = Math.hypot(B.x - A.x, B.z - A.z)
      L.boxes.push({ ...K.T.box((A.x + B.x) / 2, (A.z + B.z) / 2, 2.4, l + 0.4, y, 0.05, '#d8c9a3'), ry: p.ry + Math.atan2(B.x - A.x, B.z - A.z) })
    }
    // Templete de columnas con cúpula a orillas del lago
    const tx = lx0 - R * 0.24
    const tz = lz0 + D * 0.12
    cyl(tx, tz, y, 4.2, 0.8, '#d8d2c4')
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2
      cyl(tx + Math.cos(a) * 3.3, tz + Math.sin(a) * 3.3, y + 0.8, 0.28, 4.6, '#f1ede3')
    }
    cyl(tx, tz, y + 5.4, 3.9, 0.6, '#ece7da')
    for (let k = 0; k < 6; k++) cyl(tx, tz, y + 6 + k * 0.45, 3.7 * Math.sqrt(1 - (k / 6) ** 2), 0.46, '#e8e2d2')
    // Grupos de árboles (sauces junto al agua)
    const kinds = ['redondo', 'abedul', 'copa', 'conifera', 'arce', 'redondo']
    const groups = Math.max(5, Math.round((W * D) / 900))
    for (let g = 0; g < groups; g++) {
      const gx = range(rnd, -0.44, 0.44) * W
      const gz = range(rnd, -0.44, 0.44) * D
      if (inLake(gx, gz, 6) || Math.hypot(gx - tx, gz - tz) < 10) continue
      const kind = pick(rnd, kinds)
      const n = 3 + Math.floor(rnd() * 5)
      for (let k = 0; k < n; k++) {
        const x = gx + range(rnd, -7, 7)
        const z = gz + range(rnd, -7, 7)
        if (Math.abs(x) < W / 2 - 2 && Math.abs(z) < D / 2 - 2 && !inLake(x, z)) K.tree(x, z, kind, range(rnd, 0.9, 1.4))
      }
    }
    for (const c of lake.slice(0, 3)) K.tree(c.x + c.r + 2.5, c.z, 'sauce', 1.2)
    // Puente de madera sobre la punta del lago y bancos
    box(lx0, lz0, 3, R * 0.34, y + 0.2, 0.25, '#8a6a4a')
    for (let k = 0; k < 6; k++) {
      const q = pt(k / 6 + 0.04)
      box(q.x * 0.93, q.z * 0.93, 1.8, 0.6, y, 0.5, '#7a5a3a')
    }
  },

  // Terrazas con muros y balaustradas, escalinata central, cipreses, fuentes y macetones con limoneros
  jardinItaliano(rnd, p, L) {
    const K = gardenKit(p, L)
    const { box, cyl } = K
    const W = p.w
    const D = p.d
    const n = D > 60 ? 3 : 2
    const td = D / n
    for (let k = 0; k < n; k++) {
      const h = k * 1.8
      const zc = -D / 2 + td * (k + 0.5)
      const yt = p.y + 0.3 + h
      box(0, zc, W, td, p.y - 0.6, 0.9 + h, '#d9cdb0')
      // Balaustrada al frente de las terrazas altas (con hueco para la escalinata)
      if (k > 0) {
        const fz = zc - td / 2 + 0.3
        for (let x = -W / 2 + 0.6; x < W / 2; x += 0.55) if (Math.abs(x) > 4) box(x, fz, 0.22, 0.22, yt, 0.8, '#ece7da')
        for (const sd of [-1, 1]) box(sd * (W / 4 + 2), fz, W / 2 - 4, 0.4, yt + 0.8, 0.15, '#e2dccd')
        for (let s = 0; s < 6; s++) box(0, fz - 0.6 - s * 0.55, 7, 0.6, yt - 1.8 + s * 0.3 - 0.1, 0.32, '#cfc5ae')
      }
      // Dos canteros con borde de boj y una fuente por terraza
      const yk = { ...p, y: p.y + h }
      const Kk = gardenKit(yk, L)
      for (const sd of [-1, 1]) {
        const cw = W / 2 - 10
        const cd = td - 10
        if (cw > 3 && cd > 3) {
          Kk.box(sd * (W / 4 + 2), zc, cw, cd, yt, 0.12, LAWN)
          Kk.hedgeRect(sd * (W / 4 + 2), zc, cw, cd, 0.5, 0.7)
          Kk.cyl(sd * (W / 4 + 2), zc, yt, Math.min(cw, cd) * 0.18, 0.5, FLOWERS[(k + (sd > 0)) % FLOWERS.length])
        }
        // Cipreses en fila sobre los costados
        for (let z = zc - td / 2 + 3; z < zc + td / 2 - 1; z += 4.5) Kk.tree(sd * (W / 2 - 2), z, 'cipres', 1)
        // Macetones de terracota con limoneros
        for (const oz of [-1, 1]) {
          const q = [sd * 5, zc + (oz * td) / 3]
          Kk.cyl(q[0], q[1], yt, 0.8, 0.9, '#b5653d')
          Kk.tree(q[0], q[1], 'olivo', 0.5, '#5d8a3a')
        }
      }
      if (td > 14) Kk.fountain(0, zc + 2, Math.min(5, td * 0.16))
    }
    // Pérgola en lo más alto
    const zt = D / 2 - 3
    const yt = p.y + 0.3 + (n - 1) * 1.8
    for (let x = -W / 2 + 6; x <= W / 2 - 6; x += 4) {
      cyl(x, zt - 1.5, yt, 0.3, 3, '#f1ede3')
      cyl(x, zt + 1.5, yt, 0.3, 3, '#f1ede3')
      box(x, zt, 0.25, 3.8, yt + 3, 0.25, '#8a6a4a')
    }
    for (const sd of [-1, 1]) box(0, zt + sd * 1.5, W - 11, 0.3, yt + 3.1, 0.3, '#8a6a4a')
    box(0, zt, W - 11, 3.2, yt + 3.4, 0.3, '#6e9a3e')
  },

  // Laberinto de ligustro (camino garantizado al centro) con fuente en el medio
  laberinto(rnd, p, L) {
    const K = gardenKit(p, L)
    const { box, y } = K
    const W = p.w
    const D = p.d
    box(0, 0, W, D, p.y - 0.6, 0.9, GRAVEL)
    const cell = 3.4
    const nx = Math.max(5, Math.min(31, Math.floor((W - 6) / cell)))
    const nz = Math.max(5, Math.min(31, Math.floor((D - 6) / cell)))
    const ox = (-nx * cell) / 2
    const oz = (-nz * cell) / 2
    // Paredes: right[i][j] entre (i,j) y (i+1,j); down[i][j] entre (i,j) y (i,j+1)
    const right = Array.from({ length: nx }, () => new Uint8Array(nz).fill(1))
    const down = Array.from({ length: nx }, () => new Uint8Array(nz).fill(1))
    const seen = Array.from({ length: nx }, () => new Uint8Array(nz))
    const stack = [[0, 0]]
    seen[0][0] = 1
    while (stack.length) {
      const [i, j] = stack[stack.length - 1]
      const nb = [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < nx && b < nz && !seen[a][b])
      if (!nb.length) {
        stack.pop()
        continue
      }
      const [a, b] = nb[Math.floor(rnd() * nb.length)]
      if (a > i) right[i][j] = 0
      else if (a < i) right[a][b] = 0
      else if (b > j) down[i][j] = 0
      else down[a][b] = 0
      seen[a][b] = 1
      stack.push([a, b])
    }
    // Plaza en el centro (2×2 celdas abiertas)
    const ci = Math.floor(nx / 2) - 1
    const cj = Math.floor(nz / 2) - 1
    right[ci][cj] = right[ci][cj + 1] = down[ci][cj] = down[ci + 1][cj] = 0
    const H = 2.3
    const T = 0.9
    // Paredes internas verticales unidas por tramos
    for (let i = 0; i < nx - 1; i++) {
      let j = 0
      while (j < nz) {
        if (!right[i][j]) {
          j++
          continue
        }
        let e = j
        while (e + 1 < nz && right[i][e + 1]) e++
        box(ox + (i + 1) * cell, oz + ((j + e + 1) / 2) * cell, T, (e - j + 1) * cell + T, y, H, HEDGE)
        j = e + 1
      }
    }
    for (let j = 0; j < nz - 1; j++) {
      let i = 0
      while (i < nx) {
        if (!down[i][j]) {
          i++
          continue
        }
        let e = i
        while (e + 1 < nx && down[e + 1][j]) e++
        box(ox + ((i + e + 1) / 2) * cell, oz + (j + 1) * cell, (e - i + 1) * cell + T, T, y, H, HEDGE)
        i = e + 1
      }
    }
    // Borde exterior con entrada al frente (celda 0,0 → abajo a la izquierda) y salida atrás
    const bw = nx * cell
    const bd = nz * cell
    box(ox + cell / 2 + bw / 2, oz, bw - cell + T, T, y, H, HEDGE)
    box(ox + bw / 2 - cell / 2, oz + bd, bw - cell + T, T, y, H, HEDGE)
    box(ox, 0, T, bd + T, y, H, HEDGE)
    box(ox + bw, 0, T, bd + T, y, H, HEDGE)
    K.fountain(ox + (ci + 1) * cell, oz + (cj + 1) * cell, 2.2)
    // Conos en las esquinas y bancos en la entrada
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.topiary(sx * (bw / 2 + 1.8), sz * (bd / 2 + 1.8), 1.1)
  },
}

// ---------- Plazas Praga agrupadas ----------
const PLAZA_STUFF = new Set(['puesto', 'fuente', 'estatua', 'obelisco', 'torre', 'mastil', 'luminaria', 'arbol', 'carruaje'])
const LIT_MONUMENTS = new Set(['estatua', 'fuente', 'obelisco', 'torre', 'mastil'])
// Reflectores al pie de un monumento suelto: uno por cara del rectángulo del monumento
function monumentLight(p, L) {
  const { w, d, h } = sizeOf(p)
  const T = placeFrame(p)
  const H = Math.min(Math.max(3, h || 6), 30)
  const hw = Math.max(1, (w || 2) / 2)
  const hd = Math.max(1, (d || 2) / 2)
  for (const [lx, lz, half, len, face] of [[1, 0, hw, d, Math.PI / 2], [-1, 0, hw, d, -Math.PI / 2], [0, 1, hd, w, 0], [0, -1, hd, w, Math.PI]]) {
    const q = T.W(lx * (half + 0.1), lz * (half + 0.1))
    const f = T.W(lx * (half + 1.4), lz * (half + 1.4))
    L.uplights.push({ ...q, y: p.y || 0, ry: (p.ry || 0) + face, w: Math.max(1.5, Math.min(len || 2, 14)), h: H, fx: f })
  }
}
// ¿Se tocan dos rectángulos girados? (esquinas, medios y centro de uno dentro del otro)
function rectsTouch(A, B) {
  const pts = (r) => {
    const c = Math.cos(r.ry || 0)
    const s = Math.sin(r.ry || 0)
    const out = []
    for (const a of [-1, 0, 1])
      for (const b of [-1, 0, 1]) {
        const lx = (a * r.w) / 2
        const lz = (b * r.d) / 2
        out.push([r.x + lx * c + lz * s, r.z - lx * s + lz * c])
      }
    return out
  }
  return pts(B).some(([x, z]) => inRect(A, x, z)) || pts(A).some(([x, z]) => inRect(B, x, z))
}
function plazaGroups(places) {
  const list = places.filter(([, p]) => p.type === 'parque' && (p.variant === 'praga' || p.variant === 'pragaAmueblada') && p.w && p.d)
  const rects = list.map(([id, p]) => ({ id, p, x: p.x, z: p.z, w: p.w, d: p.d, ry: p.ry || 0 }))
  const corners = (r, pad = 0) => {
    const c = Math.cos(r.ry)
    const s = Math.sin(r.ry)
    const out = []
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const lx = (a * (r.w + pad)) / 2
      const lz = (b * (r.d + pad)) / 2
      out.push({ x: r.x + lx * c + lz * s, z: r.z - lx * s + lz * c })
    }
    return out
  }
  const touch = (A, B) => {
    const Ae = { ...A, w: A.w + 12, d: A.d + 12 }
    const Be = { ...B, w: B.w + 12, d: B.d + 12 }
    return corners(B).some((q) => inRect(Ae, q.x, q.z)) || corners(A).some((q) => inRect(Be, q.x, q.z))
  }
  const par = rects.map((_, i) => i)
  const find = (i) => (par[i] === i ? i : (par[i] = find(par[i])))
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) if (Math.hypot(rects[i].x - rects[j].x, rects[i].z - rects[j].z) < (Math.hypot(rects[i].w, rects[i].d) + Math.hypot(rects[j].w, rects[j].d)) / 2 + 8 && touch(rects[i], rects[j])) par[find(i)] = find(j)
  const by = new Map()
  rects.forEach((r, i) => {
    const k = find(i)
    if (!by.has(k)) by.set(k, [])
    by.get(k).push(r)
  })
  const num = (id) => parseInt(String(id).replace(/\D/g, ''), 10) || 0
  const groups = []
  for (const mem of by.values()) {
    mem.sort((a, b) => num(a.id) - num(b.id))
    const furnishedM = mem.filter((r) => r.p.variant === 'pragaAmueblada')
    const lead = furnishedM[0] || mem[0]
    const ry = lead.ry
    const c = Math.cos(ry)
    const s = Math.sin(ry)
    let x0 = Infinity
    let x1 = -Infinity
    let z0 = Infinity
    let z1 = -Infinity
    for (const r of mem)
      for (const q of corners(r).slice(0, 4)) {
        const dx = q.x - lead.x
        const dz = q.z - lead.z
        const lx = dx * c - dz * s
        const lz = dx * s + dz * c
        x0 = Math.min(x0, lx)
        x1 = Math.max(x1, lx)
        z0 = Math.min(z0, lz)
        z1 = Math.max(z1, lz)
      }
    const mx = (x0 + x1) / 2
    const mz = (z0 + z1) / 2
    groups.push({
      ids: new Set(mem.map((r) => r.id)),
      rects: mem,
      leader: lead.id,
      furnished: furnishedM.length > 0,
      seed: lead.p.seed || 1,
      y: Math.max(...mem.map((r) => r.p.y || 0)) + 0.3,
      rect: { x: lead.x + mx * c + mz * s, z: lead.z - mx * s + mz * c, ry, w: x1 - x0, d: z1 - z0 },
    })
  }
  // Locales/edificios puestos dentro de la plaza (huella con vereda y estacionamiento): el amoblamiento los esquiva
  const solidsAll = places.filter(([, p]) => !PLAZA_STUFF.has(p.type) && p.type !== 'parque' && p.type !== 'estacionamiento').map(([id, p]) => ({ id, f: footprint(p) })).filter((o) => o.f && !o.f.soft)
  for (const G of groups) G.solids = solidsAll.filter((o) => G.rects.some((r) => inRect({ ...r, w: r.w + o.f.w + o.f.d, d: r.d + o.f.w + o.f.d }, o.f.x, o.f.z) && rectsTouch(r, o.f))).map((o) => ({ ...o.f, id: o.id }))
  const at = (x, z, pad = 0) => groups.some((G) => G.rects.some((r) => inRect({ ...r, w: r.w + pad, d: r.d + pad }, x, z)))
  const solidAt = (x, z, pad = 0) => groups.some((G) => G.solids.some((f) => inRect({ ...f, w: f.w + pad * 2, d: f.d + pad * 2 }, x, z)))
  const topAt = (x, z) => {
    for (const G of groups) if (G.rects.some((r) => inRect(r, x, z))) return G.y
    return null
  }
  return { groups, at, solidAt, topAt }
}
// ¿(x, z) con radio r pisa una calle (calzada + 0,6) o una vía (lecho)? Grilla de 24 m sobre L.roads (con vías)
function makeBlockedAt(L) {
  const G = new Map()
  const C = 24
  const half = (r) => (r.rail === 'tren' ? 5.3 : r.rail === 'tranvia' ? 3.6 : (r.half || 4) + 0.6)
  L.roads.forEach((r, ri) => {
    if (r.kind === 'peatonal' || r.air || r.lot || r.gas) return
    const h = half(r) + 4
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i]
      const b = r.pts[i + 1]
      for (let gx = Math.floor((Math.min(a.x, b.x) - h) / C); gx <= Math.floor((Math.max(a.x, b.x) + h) / C); gx++)
        for (let gz = Math.floor((Math.min(a.z, b.z) - h) / C); gz <= Math.floor((Math.max(a.z, b.z) + h) / C); gz++) {
          const k = gx + ',' + gz
          if (!G.has(k)) G.set(k, [])
          G.get(k).push([ri, i])
        }
    }
  })
  return (x, z, rad = 0, y = null) => {
    for (const [ri, i] of G.get(Math.floor(x / C) + ',' + Math.floor(z / C)) || []) {
      const r = L.roads[ri]
      const a = r.pts[i]
      const b = r.pts[i + 1]
      const dx = b.x - a.x
      const dz = b.z - a.z
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)))
      if (y != null && Math.abs((a.y ?? 0) + ((b.y ?? 0) - (a.y ?? 0)) * t - y) > 3) continue
      if (Math.hypot(a.x + dx * t - x, a.z + dz * t - z) < half(r) + rad) return true
    }
    return false
  }
}
// Amoblamiento de la plaza (o grupo de plazas) entero: columna en el centro, fuentes, faroles por el borde, mercado en
// fila, café, tilos y bancos — corriendo/salteando lo que caería sobre una calle o una vía; todo iluminado de noche
function plazaFurniture(rnd, G, L) {
  const blocked = makeBlockedAt(L)
  const R = G.rect
  const T = placeFrame(R)
  const y = G.y
  const W = R.w
  const D = R.d
  const inPlaza = (lx, lz, pad = 0) => {
    const q = T.W(lx, lz)
    return G.rects.some((r) => inRect({ ...r, w: r.w - pad * 2, d: r.d - pad * 2 }, q.x, q.z))
  }
  const solids = G.solids || []
  // Edificios que ya estaban debajo (la plaza no los borra): grilla de 32 m de towers/shops/houses
  const BG = new Map()
  for (const k of ['towers', 'shops', 'houses'])
    for (const b of L[k] || []) {
      const r = Math.hypot(b.w, b.d) / 2
      for (let gx = Math.floor((b.x - r) / 32); gx <= Math.floor((b.x + r) / 32); gx++)
        for (let gz = Math.floor((b.z - r) / 32); gz <= Math.floor((b.z + r) / 32); gz++) {
          const c = gx * 100003 + gz
          if (!BG.has(c)) BG.set(c, [])
          BG.get(c).push(b)
        }
    }
  const bldAt = (x, z, rad) => (BG.get(Math.floor(x / 32) * 100003 + Math.floor(z / 32)) || []).some((b) => inRect({ x: b.x, z: b.z, ry: b.ry || 0, w: b.w + rad * 2 + 1, d: b.d + rad * 2 + 1 }, x, z))
  const free = (lx, lz, rad) => {
    const q = T.W(lx, lz)
    return inPlaza(lx, lz, rad) && !blocked(q.x, q.z, rad, y) && !bldAt(q.x, q.z, rad) && !solids.some((f) => inRect({ ...f, w: f.w + rad * 2 + 1, d: f.d + rad * 2 + 1 }, q.x, q.z))
  }
  // Lugar libre más cercano a (lx, lz) (espiral de 4 m)
  const near = (lx, lz, rad, maxR = Math.max(W, D) / 3) => {
    if (free(lx, lz, rad)) return [lx, lz]
    for (let rr = 4; rr <= maxR; rr += 4)
      for (let a = 0; a < 16; a++) {
        const x = lx + Math.cos((a / 16) * Math.PI * 2) * rr
        const z = lz + Math.sin((a / 16) * Math.PI * 2) * rr
        if (free(x, z, rad)) return [x, z]
      }
    return null
  }
  const up = (lx, lz, half, H, w) => {
    for (const [ax, az, face] of [[1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2], [0, 1, 0], [0, -1, Math.PI]]) {
      const q = T.W(lx + ax * half, lz + az * half)
      L.uplights.push({ ...q, y, ry: R.ry + face, w, h: H, fx: T.W(lx + ax * (half + 1.3), lz + az * (half + 1.3)) })
    }
  }
  // Columna (tipo Mariánský sloup)
  // Columna con aire alrededor: si hay un local en el medio, que no quede pegada a su puerta
  const col = (solids.length && near(0, 0, 9)) || near(0, 0, 4)
  if (col) {
    const [cx, cz] = col
    const c = T.W(cx, cz)
    L.boxes.push(T.box(cx, cz, 6, 6, y, 0.5, '#8d8a84'))
    L.boxes.push(T.box(cx, cz, 4.6, 4.6, y + 0.5, 0.5, '#9a978f'))
    L.boxes.push(T.box(cx, cz, 2.6, 2.6, y + 1, 2.2, '#b3ada2'))
    L.cyls.push({ x: c.x, y: y + 3.2, z: c.z, r: 0.45, h: 11, color: '#c9c2b4' })
    L.boxes.push(T.box(cx, cz, 1.3, 1.3, y + 14.2, 0.5, '#b3ada2'))
    L.cyls.push({ x: c.x, y: y + 14.7, z: c.z, r: 0.32, h: 1.9, color: '#d4af37' })
    L.cyls.push({ x: c.x, y: y + 16.6, z: c.z, r: 0.18, h: 0.4, color: '#e0bd4a' })
    up(cx, cz, 1.4, 17, 2.4)
    for (const [lx, lz, r] of [[6, 0, 0], [-6, 0, 0], [0, 6, 1], [0, -6, 1]]) if (free(cx + lx, cz + lz, 1)) L.boxes.push({ ...T.box(cx + lx, cz + lz, r ? 1.8 : 0.6, r ? 0.6 : 1.8, y, 0.45, '#5a4030') })
  }
  // Diseño según el tamaño: eje largo = a (lx si W ≥ D), corto = b. P(a, b) → coordenadas locales
  const longX = W >= D
  const LA = longX ? W : D
  const LB = longX ? D : W
  const P = (a, b) => (longX ? [a, b] : [b, a])
  const used = []
  const take = (lx, lz, r) => used.push([lx, lz, r])
  const clearOf = (lx, lz, r) => used.every(([x, z, rr]) => Math.hypot(lx - x, lz - z) > r + rr)
  const ok = (lx, lz, r) => free(lx, lz, r) && clearOf(lx, lz, r)
  if (col) take(col[0], col[1], 7)
  // Fuentes a lo largo del eje largo, cada ~80 m (sin la del centro, que es la columna)
  const nF = Math.max(spotsFor(LA), W > 30 && D > 30 ? 1 : 0)
  for (let k = 0; k < nF; k++) {
    const a = nF === 1 ? LA * 0.25 : -LA / 2 + ((k + 0.5) * LA) / nF
    if (Math.abs(a) < 20 && col) continue
    const f0 = near(...P(a, nF === 1 ? LB * 0.2 : 0), 4, 14)
    if (!f0 || !clearOf(f0[0], f0[1], 5)) continue
    take(f0[0], f0[1], 6)
    const f = T.W(f0[0], f0[1])
    L.cyls.push({ x: f.x, y, z: f.z, r: 3.4, h: 0.7, color: '#a8a296' })
    L.cyls.push({ x: f.x, y: y + 0.5, z: f.z, r: 3.0, h: 0.25, color: '#4f7f9a' })
    L.cyls.push({ x: f.x, y: y + 0.5, z: f.z, r: 0.5, h: 2.4, color: '#a8a296' })
    L.cyls.push({ x: f.x, y: y + 2.9, z: f.z, r: 1.1, h: 0.25, color: '#a8a296' })
    up(f0[0], f0[1], 3.5, 3.6, 4.5)
    // Bancos alrededor de la fuente
    for (const [bx, bz] of [[6, 0], [-6, 0], [0, 6], [0, -6]]) if (free(f0[0] + bx, f0[1] + bz, 1)) L.boxes.push({ ...T.box(f0[0] + bx, f0[1] + bz, bz ? 1.8 : 0.6, bz ? 0.6 : 1.8, y, 0.45, '#5a4030') })
  }
  // Mercado: si la plaza es grande, un sector entero (un extremo del eje largo) con puestos en grilla; si no, una fila
  let nSt = 0
  const stallAt = (lx, lz, face) => {
    if (nSt >= 120 || !ok(lx, lz, 2.4)) return
    nSt++
    take(lx, lz, 2.4)
    L.boxes.push(T.box(lx, lz, 3.2, 2.2, y, 1.1, '#8a5a34'))
    L.boxes.push(T.box(lx, lz - face * 0.9, 3.2, 0.12, y + 1.1, 1.3, '#6b4528'))
    L.roofs.push(T.box(lx, lz, 3.8, 2.8, y + 2.4, 1.0, pick(rnd, ['#9b2d24', '#b03a2e', '#8a2a22'])))
    const q = T.W(lx, lz + face * 1.3)
    L.lamps.push({ x: q.x, y: y + 2.2 - 5.85, z: q.z, bare: true, plaza: true })
    for (let k = 0; k < 5; k++) {
      const b = T.W(lx - 1.6 + k * 0.8, lz + face * 1.45)
      L.cyls.push({ x: b.x, y: y + 2.3, z: b.z, r: 0.06, h: 0.1, color: k % 2 ? '#ffd76a' : '#ff9c4a' })
    }
  }
  if (LA >= 120 && LB >= 50) {
    // Sector de mercado: el último cuarto del eje largo, calles de mercado cada 9 m (puestos enfrentados)
    const a0 = LA / 2 - Math.min(70, LA * 0.25)
    for (let b = -LB / 2 + 14; b <= LB / 2 - 14; b += 9)
      for (let a = a0; a <= LA / 2 - 8; a += 4.6) {
        const face = Math.floor((b + LB / 2) / 9) % 2 ? 1 : -1
        stallAt(...P(a, b), longX ? face : face)
      }
  } else for (let lx = -W / 2 + 8; lx <= W / 2 - 8; lx += 5) stallAt(lx, -D / 2 + 7, 1)
  // Avenidas de tilos con bancos: dos hileras a lo largo del eje largo (a ±(LB/2 − 12)), un árbol cada 10 m
  if (LB >= 40)
    for (const sb of [-1, 1])
      for (let a = -LA / 2 + 10; a <= LA / 2 - 10; a += 10) {
        const [tx, tz] = P(a, sb * (LB / 2 - 12))
        if (!ok(tx, tz, 3)) continue
        take(tx, tz, 2)
        tree(rnd, L, T.W(tx, tz), y, range(rnd, 1, 1.25))
        const [bx, bz] = P(a + 5, sb * (LB / 2 - 12))
        if (ok(bx, bz, 1)) L.boxes.push({ ...T.box(bx, bz, longX ? 1.8 : 0.6, longX ? 0.6 : 1.8, y, 0.45, '#5a4030') })
      }
  else if (W >= 24 && D >= 24) for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (ok(sx * (W / 2 - 5), sz * (D / 2 - 5), 3)) tree(rnd, L, T.W(sx * (W / 2 - 5), sz * (D / 2 - 5)), y, range(rnd, 1, 1.3))
  // Terrazas de café sobre los bordes largos (tramos de 5 mesas, alternando), fuera del mercado
  if (LB > 36)
    for (const sb of [-1, 1])
      for (let a = -LA / 2 + 14; a <= LA / 2 - 14; a += 34)
        for (let i = 0; i < 5; i++) {
          const [cx, cz] = P(a + i * 4, sb * (LB / 2 - 5))
          if (!ok(cx, cz, 1.6)) continue
          take(cx, cz, 1.6)
          const q = T.W(cx, cz)
          L.cyls.push({ x: q.x, y, z: q.z, r: 0.45, h: 0.75, color: '#e8e2d6' })
          L.cyls.push({ x: q.x, y, z: q.z, r: 0.05, h: 2.4, color: '#5a5a5a' })
          L.cyls.push({ x: q.x, y: y + 2.3, z: q.z, r: 1.4, h: 0.12, color: pick(rnd, ['#f2efe6', '#8a2a22', '#2f4f3a']) })
        }
  // Faroles: grilla pareja de 20 m por toda la plaza (más el borde), donde no hay otra cosa
  for (let lx = -W / 2 + 2; lx <= W / 2 - 2 + 0.01; lx += (W - 4) / Math.max(1, Math.round((W - 4) / 20)))
    for (let lz = -D / 2 + 2; lz <= D / 2 - 2 + 0.01; lz += (D - 4) / Math.max(1, Math.round((D - 4) / 20))) {
      if (!ok(lx, lz, 1.2)) continue
      take(lx, lz, 1)
      L.lamps.push({ ...T.W(lx, lz), y, plaza: true })
    }
  // Estatuas en los extremos del eje largo (plazas grandes), iluminadas
  if (LA >= 150)
    for (const sa of [-1, 1]) {
      const p0 = near(...P(sa * (LA / 2 - 22), 0), 2.5, 14)
      if (!p0 || !clearOf(p0[0], p0[1], 3)) continue
      take(p0[0], p0[1], 3)
      L.boxes.push(T.box(p0[0], p0[1], 2.4, 2.4, y, 2.2, '#b3ada2'))
      L.boxes.push(T.box(p0[0], p0[1], 1.0, 0.8, y + 2.2, 2.4, '#6f7a5e'))
      L.cyls.push({ ...T.W(p0[0], p0[1]), y: y + 4.6, r: 0.32, h: 0.5, color: '#6f7a5e' })
      up(p0[0], p0[1], 1.3, 5.5, 2.4)
    }
}
const spotsFor = (LA) => (LA >= 160 ? Math.round(LA / 80) : LA >= 80 ? 2 : LA > 30 ? 1 : 0)
// Calles que cruzan la plaza: marcadas (franja de granito oscuro + bordes claros sobre el empedrado), bolardos y
// "prohibido el paso" donde entran (los autos pegan la vuelta); las vías quedan libres
function plazaStreets(G, L, blocked) {
  // Lo que cae dentro de un local puesto en la plaza (su estacionamiento, autos, columna) es del local: no se toca
  // Caja que contiene la plaza: lo de afuera se descarta sin probar cada rectángulo (se recorren todas las cajas)
  let gx0 = Infinity, gx1 = -Infinity, gz0 = Infinity, gz1 = -Infinity
  for (const r of G.rects) {
    const h = Math.hypot(r.w, r.d) / 2
    ;(gx0 = Math.min(gx0, r.x - h)), (gx1 = Math.max(gx1, r.x + h)), (gz0 = Math.min(gz0, r.z - h)), (gz1 = Math.max(gz1, r.z + h))
  }
  const inG = (x, z) => x > gx0 && x < gx1 && z > gz0 && z < gz1 && G.rects.some((r) => inRect(r, x, z)) && !(G.solids || []).some((f) => inRect(f, x, z))
  // Plaza cerrada al tránsito: sin sendas, semáforos ni sus postes/carteles (quedaban cabezas de semáforo flotando),
  // sin autos andando por adentro (Traffic no entra a calles con closed)
  const semIn = new Set((L.__sems || []).filter((q) => inG(q.x, q.z)).map((q) => q.id))
  for (const k of ['boxes', 'cyls', 'signals', 'signs', 'pedSigns', 'dashes']) if (L[k]) L[k] = L[k].filter((b) => !b.xg || (b.xg === true ? !inG(b.x, b.z) : !semIn.has(b.xg)))
  L.trafficSigns = (L.trafficSigns || []).filter((t) => t.kind !== 'semaforo' || !inG(t.x, t.z))
  L.lightSpots = (L.lightSpots || []).filter((t) => !inG(t.x, t.z))
  // Líneas pintadas de las calles (eje, carriles, bordes) no van sobre el empedrado de la plaza
  L.dashes = L.dashes.filter((b) => b.keep || !inG(b.x, b.z))
  const PAINT = new Set(['#e6e3da', '#f1d25a', '#ffffff'])
  L.boxes = L.boxes.filter((b) => !(b.h <= 0.02 && PAINT.has(b.color) && inG(b.x, b.z)))
  for (const r of L.roads) {
    if (!r.a || r.pts.length < 2) continue
    if (inG(r.pts[0].x, r.pts[0].z)) delete L.lightNodes?.[r.a]
    if (inG(r.pts[r.pts.length - 1].x, r.pts[r.pts.length - 1].z)) delete L.lightNodes?.[r.b]
  }
  L.cars = L.cars.filter((c) => !inG(c.x, c.z))
  for (const r of L.roads) {
    if (r.rail || r.kind === 'peatonal' || r.pts.length < 2) continue
    const mid = r.pts[Math.floor(r.pts.length / 2)]
    if (inG(mid.x, mid.z) && inG(r.pts[0].x, r.pts[0].z) && inG(r.pts[r.pts.length - 1].x, r.pts[r.pts.length - 1].z)) r.closed = true
  }
  // Faroles: adentro de la plaza quedan solo los de la plaza (borde, columna, puestos) y las luces bare (reflectores,
  // luminarias puestas a mano); los de las calles que la cruzan (cada calle con los suyos, desparejos) se sacan y se
  // ponen parejos a los dos lados de cada calle marcada (c/20 m)
  L.lamps = L.lamps.filter((l) => l.placed || l.plaza || l.bare || !inG(l.x, l.z))
  const kept = L.lamps.filter((l) => inG(l.x, l.z))
  for (const r of L.roads) {
    if (r.rail || r.hidden || r.kind === 'peatonal' || r.pts.length < 2) continue
    const P = densify(r.pts, 2)
    const ins = P.map((q) => inG(q.x, q.z))
    if (!ins.some(Boolean)) continue
    const half = r.half || 4
    for (let i = 1; i < P.length; i++) {
      const A = P[i - 1]
      const B = P[i]
      const l = Math.hypot(B.x - A.x, B.z - A.z)
      if (l < 0.01) continue
      const ry = Math.atan2(B.x - A.x, B.z - A.z)
      const mx = (A.x + B.x) / 2
      const mz = (A.z + B.z) / 2
      if (ins[i] && ins[i - 1]) {
        const strip = { x: mx, y: G.y - 0.005, z: mz, w: half * 2, d: l + 0.04, h: 0.025, ry, color: '#57544f', keep: true }
        L.boxes.push(strip)
        // Los rieles de la calle tienen que asomar sobre la franja (railsOverPaved)
        ;(L.__railCover ||= []).push(strip)
        r.__plazaRun = (r.__plazaRun || 0) + l
        if (r.__plazaRun >= 20) {
          r.__plazaRun = 0
          for (const sd of [-1, 1]) {
            const x = mx + Math.cos(ry) * (half + 1) * sd
            const z = mz - Math.sin(ry) * (half + 1) * sd
            if (!inG(x, z) || (blocked && blocked(x, z, 0.4, G.y)) || (G.solids || []).some((f) => inRect({ ...f, w: f.w + 1, d: f.d + 1 }, x, z)) || kept.some((k) => Math.hypot(k.x - x, k.z - z) < 7)) continue
            const lamp = { x, y: G.y, z, plaza: true }
            L.lamps.push(lamp)
            kept.push(lamp)
          }
        }
        for (const sd of [-1, 1]) {
          const nx = Math.cos(ry) * (half - 0.2) * sd
          const nz = -Math.sin(ry) * (half - 0.2) * sd
          L.boxes.push({ x: mx + nx, y: G.y, z: mz + nz, w: 0.3, d: l + 0.04, h: 0.03, ry, color: '#ddd6c6', keep: true })
        }
      }
      // Entrada a la plaza: bolardos de lado a lado (salvo sobre los rieles) y prohibido el paso
      if (ins[i] !== ins[i - 1]) {
        const tram = r.lane === 'tranvia' || r.lane === 'tren'
        for (let o = -half + 0.6; o <= half - 0.6; o += 1.6) {
          if (tram && Math.abs(o) < 3.6 + (r.kind === 'avenida' || r.kind === 'bulevar' ? 0 : 0)) continue
          const x = mx + Math.cos(ry) * o
          const z = mz - Math.sin(ry) * o
          L.cyls.push({ x, y: G.y - 0.3, z, r: 0.13, h: 1.2, color: '#2f3336' })
          L.cyls.push({ x, y: G.y + 0.6, z, r: 0.14, h: 0.1, color: '#e8e4da' })
        }
        ;(L.trafficSigns ||= []).push({ x: mx, z: mz, fy: ry + Math.PI / 2, kind: 'prohibido', limit: 0, barrier: true })
      }
    }
  }
}

function pragueSquare(rnd, p, L) {
  const T = placeFrame(p)
  const y = p.y + 0.3
  const W = p.w
  const D = p.d
  L.paved.push({ ...T.box(0, 0, W, D, p.y - 0.6, 0.9), keep: true })
  // Plaza empedrada vacía: cada uno le pone fuente, faroles, puestos y árboles
  if (p.variant !== 'pragaAmueblada') return
  // Columna (tipo Mariánský sloup) en el centro
  const c = T.W(0, 0)
  L.boxes.push(T.box(0, 0, 6, 6, y, 0.5, '#8d8a84'))
  L.boxes.push(T.box(0, 0, 4.6, 4.6, y + 0.5, 0.5, '#9a978f'))
  L.boxes.push(T.box(0, 0, 2.6, 2.6, y + 1, 2.2, '#b3ada2'))
  L.cyls.push({ x: c.x, y: y + 3.2, z: c.z, r: 0.45, h: 11, color: '#c9c2b4' })
  L.boxes.push(T.box(0, 0, 1.3, 1.3, y + 14.2, 0.5, '#b3ada2'))
  L.cyls.push({ x: c.x, y: y + 14.7, z: c.z, r: 0.32, h: 1.9, color: '#d4af37' })
  L.cyls.push({ x: c.x, y: y + 16.6, z: c.z, r: 0.18, h: 0.4, color: '#e0bd4a' })
  // Fuente octogonal a un costado
  if (W > 30 && D > 30) {
    const f = T.W(W * 0.25, D * 0.22)
    L.cyls.push({ x: f.x, y, z: f.z, r: 3.4, h: 0.7, color: '#a8a296' })
    L.cyls.push({ x: f.x, y: y + 0.5, z: f.z, r: 3.0, h: 0.25, color: '#4f7f9a' })
    L.cyls.push({ x: f.x, y: y + 0.5, z: f.z, r: 0.5, h: 2.4, color: '#a8a296' })
    L.cyls.push({ x: f.x, y: y + 2.9, z: f.z, r: 1.1, h: 0.25, color: '#a8a296' })
  }
  // Faroles y bancos alrededor
  const ring = [T.W(-W / 2 + 2, -D / 2 + 2), T.W(W / 2 - 2, -D / 2 + 2), T.W(W / 2 - 2, D / 2 - 2), T.W(-W / 2 + 2, D / 2 - 2)].map((q) => ({ ...q, y }))
  addLamps(L.lamps, ring, y)
  for (const [lx, lz, r] of [[6, 0, 0], [-6, 0, 0], [0, 6, 1], [0, -6, 1]]) L.boxes.push({ ...T.box(lx, lz, r ? 1.8 : 0.6, r ? 0.6 : 1.8, y, 0.45, '#5a4030') })
  // Tilos en las esquinas
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    if (W < 24 || D < 24) break
    tree(rnd, L, T.W(sx * (W / 2 - 5), sz * (D / 2 - 5)), y, range(rnd, 1, 1.3))
  }
  // Mercado: puestitos de madera con techo rojo a dos aguas
  if (W > 36) {
    const n = Math.min(8, Math.floor((W - 20) / 5))
    for (let i = 0; i < n; i++) {
      const lx = -W / 2 + 8 + i * 5
      const lz = -D / 2 + 7
      L.boxes.push(T.box(lx, lz, 3.2, 2.2, y, 1.1, '#8a5a34'))
      L.boxes.push(T.box(lx, lz - 0.9, 3.2, 0.12, y + 1.1, 1.3, '#6b4528'))
      L.roofs.push(T.box(lx, lz, 3.8, 2.8, y + 2.4, 1.0, pick(rnd, ['#9b2d24', '#b03a2e', '#8a2a22'])))
    }
  }
  // Mesitas con sombrillas de un café
  if (D > 36) {
    for (let i = 0; i < 5; i++) {
      const q = T.W(-W * 0.3 + i * 4, D / 2 - 6)
      L.cyls.push({ x: q.x, y, z: q.z, r: 0.45, h: 0.75, color: '#e8e2d6' })
      L.cyls.push({ x: q.x, y, z: q.z, r: 0.05, h: 2.4, color: '#5a5a5a' })
      L.cyls.push({ x: q.x, y: y + 2.3, z: q.z, r: 1.4, h: 0.12, color: pick(rnd, ['#f2efe6', '#8a2a22', '#2f4f3a']) })
    }
  }
}

function freePark(rnd, p, L, id) {
  const T = placeFrame(p)
  const y = p.y + 0.3
  if (p.variant === 'praga' || p.variant === 'pragaAmueblada' || GARDENS[p.variant]) {
    const G = (L.plazaGroups || []).find((g) => g.ids.has(id))
    if (G && !GARDENS[p.variant]) {
      // Plaza Praga (sola o en grupo): empedrado propio; el amoblamiento lo pone una vez el líder del grupo
      pragueSquare(rnd, { ...p, variant: 'praga' }, L)
      if (G.leader === id && G.furnished) plazaFurniture(mulberry32(G.seed), G, L)
    } else (GARDENS[p.variant] || pragueSquare)(rnd, p, L)
    L.hits.push({ id, ...T.W(0, 0), y: p.y, w: p.w, d: p.d, h: 1, ry: p.ry })
    if (p.name) L.labels.push({ id, text: p.name, ...T.W(0, 0), y: y + 20 })
    return
  }
  L.boxes.push(T.box(0, 0, p.w, p.d, p.y - 0.6, 0.9, '#5f9a4a'))
  L.boxes.push(T.box(0, 0, p.w, 2.2, y, 0.04, '#d8c9a3'))
  L.boxes.push(T.box(0, 0, 2.2, p.d, y, 0.04, '#d8c9a3'))
  const count = Math.round((p.w * p.d) / 80)
  for (let k = 0; k < count; k++) {
    const lx = range(rnd, -0.46, 0.46) * p.w
    const lz = range(rnd, -0.46, 0.46) * p.d
    if (Math.abs(lx) < 2.5 || Math.abs(lz) < 2.5) continue
    tree(rnd, L, T.W(lx, lz), y, range(rnd, 0.8, 1.5))
  }
  for (const [lx, lz] of [[4, 2.2], [-4, -2.2], [2.2, -5], [-2.2, 5]]) {
    if (Math.abs(lx) < p.w / 2 && Math.abs(lz) < p.d / 2) L.boxes.push(T.box(lx, lz, 1.8, 0.6, y, 0.5, '#7a5a3a'))
  }
  L.hits.push({ id, ...T.W(0, 0), y: p.y, w: p.w, d: p.d, h: 1, ry: p.ry })
  if (p.name) L.labels.push({ id, text: p.name, ...T.W(0, 0), y: y + 12 })
}

const FOREST = {
  bosque: { per: 30, sMin: 0.9, sMax: 1.8, colors: ['#2f5a2c', '#365f30', '#2a4f29', '#3d6b35', '#4a7a3c'], bush: 0 },
  selva: { per: 14, sMin: 1.2, sMax: 2.6, colors: ['#1f6b2a', '#2a8a33', '#3a9a3a', '#1a5a24', '#4caf3f', '#2d7d2d'], bush: 0.5 },
}

// Especies de cada tipo de bosque: [especie, peso]
const GROVES = {
  pinar: [['conifera', 6], ['pinoPinonero', 1]],
  abedules: [['abedul', 6], ['conifera', 1]],
  otono: [['arce', 5], ['abedul', 1], ['redondo', 1]],
  jacarandas: [['jacaranda', 5], ['redondo', 1]],
  cerezos: [['cerezo', 5], ['redondo', 1]],
  palmar: [['palmera', 5], ['redondo', 1]],
  mediterraneo: [['olivo', 4], ['pinoPinonero', 2], ['cipres', 1]],
  sauces: [['sauce', 4], ['alamo', 1]],
}
const pickW = (rnd, list) => {
  let r = rnd() * list.reduce((a, [, w]) => a + w, 0)
  for (const [k, w] of list) if ((r -= w) <= 0) return k
  return list[0][0]
}
// Bosque o selva: árboles que siguen el terreno; no crecen en el agua
function forest(rnd, p, L, id, terrain) {
  const F = FOREST[p.type]
  const G = p.type === 'bosque' && GROVES[p.variant]
  const T = placeFrame(p)
  const count = Math.min(5000, Math.round((p.w * p.d) / F.per))
  for (let k = 0; k < count; k++) {
    const q = T.W(range(rnd, -0.5, 0.5) * p.w, range(rnd, -0.5, 0.5) * p.d)
    const y = heightAt(terrain, q.x, q.z)
    if (y < WATER_Y + 0.3) continue
    if (G) {
      L.trees.push({ x: q.x, y, z: q.z, s: range(rnd, F.sMin, F.sMax) * 0.85, color: pick(rnd, F.colors), kind: pickW(rnd, G) })
      continue
    }
    L.trees.push({ x: q.x, y, z: q.z, s: range(rnd, F.sMin, F.sMax), color: pick(rnd, F.colors), kind: p.type === 'selva' ? (rnd() < 0.3 ? 'palmera' : rnd() < 0.7 ? 'redondo' : 'copa') : rnd() < 0.45 ? 'conifera' : pick(rnd, ['redondo', 'redondo', 'alamo', 'abedul', 'arce', 'copa']) })
    if (rnd() < F.bush) L.trees.push({ x: q.x + range(rnd, -2, 2), y, z: q.z + range(rnd, -2, 2), s: range(rnd, 0.4, 0.7), color: pick(rnd, F.colors), kind: 'redondo' })
  }
  L.hits.push({ id, ...T.W(0, 0), y: p.y, w: p.w, d: p.d, h: 1, ry: p.ry })
  if (p.name) L.labels.push({ id, text: p.name, ...T.W(0, 0), y: p.y + 25 })
}

function addDashes(dashes, pts, skip) {
  let total = 0
  const segs = []
  for (let i = 0; i < pts.length - 1; i++) {
    const l = len(pts[i], pts[i + 1])
    segs.push({ a: pts[i], b: pts[i + 1], s: total, l })
    total += l
  }
  for (let d = skip; d <= total - skip; d += 5) {
    const seg = segs.find((s) => d >= s.s && d <= s.s + s.l) || segs[segs.length - 1]
    const t = seg.l ? (d - seg.s) / seg.l : 0
    const x = seg.a.x + (seg.b.x - seg.a.x) * t
    const z = seg.a.z + (seg.b.z - seg.a.z) * t
    const y = seg.a.y + (seg.b.y - seg.a.y) * t
    dashes.push({ x, y: y + 0.07, z, ry: Math.atan2(seg.b.x - seg.a.x, seg.b.z - seg.a.z) })
  }
}

function addLamps(lamps, ring, y) {
  let carry = 6
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]
    const b = ring[(i + 1) % ring.length]
    const l = len(a, b)
    let d = carry
    while (d < l) {
      const t = d / l
      lamps.push({ x: a.x + (b.x - a.x) * t, y, z: a.z + (b.z - a.z) * t })
      d += 15
    }
    carry = d - l
  }
}

// Marco de la manzana: P(u, v) con u y v entre 0 y 1 (interpolando las 4 esquinas)
function makeFrame(C, y) {
  const P = (u, v) => ({
    x: (1 - u) * (1 - v) * C[0].x + u * (1 - v) * C[1].x + u * v * C[2].x + (1 - u) * v * C[3].x,
    z: (1 - u) * (1 - v) * C[0].z + u * (1 - v) * C[1].z + u * v * C[2].z + (1 - u) * v * C[3].z,
  })
  const lenU = (len(C[0], C[1]) + len(C[3], C[2])) / 2
  const lenV = (len(C[0], C[3]) + len(C[1], C[2])) / 2
  // Caja que ocupa el rectángulo [u0,u1] x [v0,v1] del marco
  const box = (u0, u1, v0, v1, fill = 1) => {
    const vm = (v0 + v1) / 2
    const a = P(u0, vm)
    const b = P(u1, vm)
    const c = P((u0 + u1) / 2, vm)
    const e = P((u0 + u1) / 2, v0)
    const f = P((u0 + u1) / 2, v1)
    return { x: c.x, y, z: c.z, w: len(a, b) * fill, d: len(e, f) * fill, ry: Math.atan2(-(b.z - a.z), b.x - a.x) }
  }
  return { P, box, lenU, lenV, y, area: lenU * lenV }
}

const lots = (L, target, max = 8) => Math.max(1, Math.min(max, Math.round(L / target)))

function tree(rnd, L, p, y, s) {
  L.trees.push({ x: p.x, y, z: p.z, s, color: pick(rnd, TREE_COLORS) })
}

function tower(rnd, L, b, h, palette, list = L.towers) {
  const color = pick(rnd, palette)
  list.push({ ...b, h, color })
  let top = h
  let { w, d } = b
  if (h > 45 && rnd() < 0.45) {
    const h2 = h * range(rnd, 0.15, 0.35)
    list.push({ ...b, y: b.y + h, w: w * 0.7, d: d * 0.7, h: h2, color })
    top += h2
    w *= 0.7
    d *= 0.7
  }
  if (rnd() < 0.7) {
    const units = 1 + Math.floor(rnd() * 3)
    for (let k = 0; k < units; k++) {
      const ox = (rnd() - 0.5) * w * 0.5
      const oz = (rnd() - 0.5) * d * 0.5
      const c = Math.cos(b.ry)
      const s = Math.sin(b.ry)
      L.boxes.push({
        x: b.x + ox * c + oz * s,
        y: b.y + top,
        z: b.z - ox * s + oz * c,
        w: w * range(rnd, 0.12, 0.3),
        h: range(rnd, 1.2, 3.5),
        d: d * range(rnd, 0.12, 0.3),
        ry: b.ry,
        color: '#9a9a9a',
      })
    }
  }
  if (top > 90 && rnd() < 0.6) L.boxes.push({ x: b.x, y: b.y + top, z: b.z, w: 0.6, h: range(rnd, 8, 18), d: 0.6, ry: 0, color: '#d0d0d0' })
}

// Desplaza una caja a lo largo de su frente (ox) y fondo (oz)
const shift = (b, ox, oz) => {
  const c = Math.cos(b.ry)
  const s = Math.sin(b.ry)
  return { ...b, x: b.x + ox * c + oz * s, z: b.z - ox * s + oz * c }
}

function pool(rnd, L, F, u, v, ry) {
  const p = F.P(u, v)
  L.boxes.push({ x: p.x, y: F.y, z: p.z, w: range(rnd, 3, 4.5), d: range(rnd, 5, 7), h: 0.12, ry, color: '#47b3e0' })
}

const HOUSE = {
  clasica(rnd, F, L, u0, u1, v0, v1) {
    const box = F.box(u0, u1, v0, v1, range(rnd, 0.55, 0.7))
    const h = range(rnd, 3.4, 6.2)
    L.houses.push({ ...box, h, color: pick(rnd, HOUSE_COLORS) })
    L.roofs.push({ ...box, y: box.y + h, w: box.w * 1.08, d: box.d * 1.08, h: range(rnd, 1.8, 3), color: pick(rnd, ROOF_COLORS) })
    if (rnd() < 0.5) tree(rnd, L, F.P(u0 + (u1 - u0) * (rnd() < 0.5 ? 0.12 : 0.88), v0 + (v1 - v0) * range(rnd, 0.2, 0.8)), F.y, range(rnd, 0.6, 0.95))
  },
  modernas(rnd, F, L, u0, u1, v0, v1) {
    const box = F.box(u0, u1, v0, v1, range(rnd, 0.58, 0.68))
    const h = range(rnd, 3.2, 3.8)
    const c1 = pick(rnd, MODERN_COLORS)
    L.shops.push({ ...box, h, color: c1 })
    const top = shift({ ...box, y: box.y + h, w: box.w * 0.62, d: box.d * 0.8, h: range(rnd, 2.8, 3.3) }, box.w * (rnd() < 0.5 ? -0.18 : 0.18), 0)
    L.shops.push({ ...top, color: pick(rnd, MODERN_COLORS) })
    if (rnd() < 0.35) pool(rnd, L, F, u0 + (u1 - u0) * 0.8, v0 + (v1 - v0) * 0.85, box.ry)
  },
  chalets(rnd, F, L, u0, u1, v0, v1) {
    const box = F.box(u0, u1, v0, v1 - (v1 - v0) * 0.25, range(rnd, 0.45, 0.55))
    const h = range(rnd, 3.6, 4.4)
    L.houses.push({ ...box, h, color: pick(rnd, HOUSE_COLORS) })
    L.roofs.push({ ...box, y: box.y + h, w: box.w * 1.1, d: box.d * 1.1, h: range(rnd, 2.2, 3.2), color: pick(rnd, ROOF_COLORS) })
    if (rnd() < 0.7) pool(rnd, L, F, (u0 + u1) / 2, v0 + (v1 - v0) * 0.86, box.ry)
    for (let k = 0; k < 2; k++) tree(rnd, L, F.P(u0 + (u1 - u0) * range(rnd, 0.1, 0.9), v0 + (v1 - v0) * range(rnd, 0.75, 0.95)), F.y, range(rnd, 0.7, 1.1))
  },
}

function adosadas(rnd, F, L) {
  const n = lots(F.lenU, 6.5, 16)
  for (const [v0, v1] of [[0, 0.32], [0.68, 1]]) {
    for (let k = 0; k < n; k++) {
      const box = F.box(k / n, (k + 1) / n, v0, v1, 1)
      const b = { ...box, w: box.w * 0.99, d: box.d * 0.85 }
      const h = range(rnd, 7, 10.5)
      L.houses.push({ ...b, h, color: pick(rnd, PASTEL_COLORS) })
      L.roofs.push({ ...b, y: b.y + h, w: b.w * 1.02, d: b.d * 1.05, h: range(rnd, 2.5, 3.5), color: pick(rnd, RED_ROOFS) })
    }
  }
  for (let k = 0; k < Math.round(F.lenU / 9); k++) tree(rnd, L, F.P(range(rnd, 0.05, 0.95), range(rnd, 0.4, 0.6)), F.y, range(rnd, 0.7, 1.1))
}

// Edificios alrededor de un patio (manzana cerrada, como en Praga)
function perimeter(rnd, F, L, { hMin, hMax, colors, roof }) {
  const dep = 0.27
  const sides = []
  const nu = lots(F.lenU, 16, 10)
  for (let k = 0; k < nu; k++) {
    sides.push(F.box(k / nu, (k + 1) / nu, 0, dep, 1))
    sides.push(F.box(k / nu, (k + 1) / nu, 1 - dep, 1, 1))
  }
  const nv = lots(F.lenV * (1 - 2 * dep), 16, 8)
  for (let k = 0; k < nv; k++) {
    const a = dep + ((1 - 2 * dep) * k) / nv
    const b = dep + ((1 - 2 * dep) * (k + 1)) / nv
    sides.push(F.box(0, dep, a, b, 1))
    sides.push(F.box(1 - dep, 1, a, b, 1))
  }
  for (const box of sides) {
    const h = range(rnd, hMin, hMax)
    L.towers.push({ ...box, w: box.w * 0.995, d: box.d * 0.995, h, color: pick(rnd, colors) })
    if (roof) L.roofs.push({ ...box, y: box.y + h, w: box.w * 1.02, d: box.d * 1.04, h: range(rnd, 3.5, 5.5), color: pick(rnd, RED_ROOFS) })
  }
  for (let k = 0; k < 5; k++) tree(rnd, L, F.P(range(rnd, 0.35, 0.65), range(rnd, 0.35, 0.65)), F.y, range(rnd, 0.8, 1.2))
}

const BUILDINGS = {
  clasicos(rnd, F, L, block) {
    const nu = lots(F.lenU, 15, 5)
    const nv = lots(F.lenV, 15, 5)
    const dens = block.dens ?? 0.6
    for (let a = 0; a < nu; a++) {
      for (let b = 0; b < nv; b++) {
        const box = F.box(a / nu, (a + 1) / nu, b / nv, (b + 1) / nv, range(rnd, 0.72, 0.9))
        tower(rnd, L, box, 10 + dens * (14 + Math.pow(rnd(), 1.6) * 90), dens > 0.5 ? TOWER_COLORS : MID_COLORS)
      }
    }
  },
  torres(rnd, F, L) {
    const nu = lots(F.lenU, 24, 3)
    const nv = lots(F.lenV, 24, 3)
    for (let a = 0; a < nu; a++) {
      for (let b = 0; b < nv; b++) {
        const box = F.box(a / nu, (a + 1) / nu, b / nv, (b + 1) / nv, range(rnd, 0.6, 0.75))
        tower(rnd, L, box, range(rnd, 60, 170), GLASS_COLORS)
      }
    }
  },
  departamentos(rnd, F, L) {
    perimeter(rnd, F, L, { hMin: 16, hMax: 30, colors: MID_COLORS })
  },
  historicos(rnd, F, L) {
    perimeter(rnd, F, L, { hMin: 13, hMax: 19, colors: PASTEL_COLORS, roof: true })
  },
  oficinas(rnd, F, L) {
    const nu = lots(F.lenU, 26, 3)
    const nv = lots(F.lenV, 26, 3)
    for (let a = 0; a < nu; a++) {
      for (let b = 0; b < nv; b++) {
        const box = F.box(a / nu, (a + 1) / nu, b / nv, (b + 1) / nv, 0.82)
        tower(rnd, L, box, range(rnd, 18, 40), OFFICE_COLORS)
      }
    }
  },
}

const SHOPS = {
  locales(rnd, F, L) {
    const nu = lots(F.lenU, 12)
    const nv = lots(F.lenV, 12)
    for (let a = 0; a < nu; a++) {
      for (let b = 0; b < nv; b++) {
        const box = F.box(a / nu, (a + 1) / nu, b / nv, (b + 1) / nv, range(rnd, 0.82, 0.95))
        const h = range(rnd, 4.2, 9)
        L.shops.push({ ...box, h, color: pick(rnd, SHOP_COLORS) })
        if (rnd() < 0.7) L.boxes.push({ ...box, y: box.y + h, w: box.w * 0.6, d: 0.4, h: range(rnd, 1.2, 2.2), color: pick(rnd, SIGN_COLORS) })
      }
    }
  },
  galeria(rnd, F, L) {
    const main = F.box(0.06, 0.94, 0.06, 0.6)
    L.shops.push({ ...main, h: 11, color: '#e4e0d8' })
    L.boxes.push({ ...main, y: main.y + 11, w: main.w * 1.01, d: main.d * 1.01, h: 1.4, color: pick(rnd, SIGN_COLORS) })
    // Playa de verdad (28/12, como la del súper): asfalto oscuro, cocheras de 2,6 m pintadas, autos reales (L.cars, se
    // manejan), entrada y salida cruzando la vereda hasta el cordón, cartel P y L.driveAreas (se entra manejando)
    const lot = F.box(0.06, 0.94, 0.66, 0.95)
    L.boxes.push({ ...lot, y: F.y - 0.1, h: 0.18, color: '#26272a' })
    const n = Math.max(1, Math.floor((F.lenU * 0.88) / 2.6))
    const rowD = Math.min(4.8, F.lenV * 0.12)
    for (const v of [0.72, 0.89]) {
      for (let k = 0; k <= n; k++) {
        const q = F.P(0.06 + (k / n) * 0.88, v)
        L.boxes.push({ ...q, y: F.y + 0.08, w: 0.1, d: rowD, h: 0.01, ry: main.ry, color: '#ffffff' })
        if (k === n || rnd() > 0.62) continue
        const c = F.P(0.06 + ((k + 0.5) / n) * 0.88, v)
        const kk = rnd()
        L.cars.push({ ...c, y: F.y + 0.2, ry: main.ry + (rnd() < 0.5 ? 0 : Math.PI), color: pick(rnd, CAR_COLORS), kind: kk < 0.45 ? 'sedan' : kk < 0.75 ? 'hatch' : 'suv', parked: true, lotCar: true })
      }
    }
    for (const [u, txt] of [[0.22, 'ENTRADA'], [0.78, 'SALIDA']]) {
      const A = F.P(u, 0.95)
      const B2 = F.P(u, 1)
      const l = Math.hypot(B2.x - A.x, B2.z - A.z) || 1
      const ux = (B2.x - A.x) / l
      const uz = (B2.z - A.z) / l
      const rn = roadNear(L, A.x, A.z, true, 30)
      const dep = rn ? Math.max(0.5, Math.min(12, rn.dist - rn.half + 0.3)) : l
      L.boxes.push({ x: A.x + (ux * dep) / 2, z: A.z + (uz * dep) / 2, y: F.y - 0.1, w: 5, d: dep, h: 0.27, ry: main.ry, color: '#26272a' })
      L.signs.push({ x: A.x + ux * 0.6 + Math.cos(main.ry) * 3.2, z: A.z + uz * 0.6 - Math.sin(main.ry) * 3.2, y: F.y + 2.2, ry: Math.atan2(ux, uz), w: 1.3, h: 0.45, text: txt, bg: '#1e4f9a', fg: '#ffffff' })
    }
    { const q = F.P(0.08, 0.95); const q2 = F.P(0.08, 1); L.signs.push({ ...q, y: F.y + 3, ry: Math.atan2(q2.x - q.x, q2.z - q.z), w: 0.9, h: 0.9, text: 'P', bg: '#1e4f9a', fg: '#ffffff' }) }
    for (const u of [0.3, 0.7]) L.lamps.push({ ...F.P(u, 0.805), y: F.y, modern: true, ry: main.ry })
    ;(L.driveAreas ||= []).push({ x: lot.x, z: lot.z, ry: lot.ry, w: lot.w, d: lot.d + 5, y: F.y + 0.08 })
  },
  mercado(rnd, F, L) {
    const nu = lots(F.lenU, 6, 12)
    const nv = lots(F.lenV, 6, 12)
    for (let a = 0; a < nu; a++) {
      for (let b = 0; b < nv; b++) {
        if (rnd() > 0.85) continue
        const box = F.box(a / nu, (a + 1) / nu, b / nv, (b + 1) / nv, 0.65)
        L.shops.push({ ...box, h: 2.6, color: pick(rnd, ['#d9c6a5', '#cbb28a', '#e0d2b4']) })
        L.boxes.push({ ...box, y: box.y + 2.6, w: box.w * 1.15, d: box.d * 1.15, h: 0.25, color: pick(rnd, SIGN_COLORS) })
      }
    }
  },
}

const BRICK = ['#8d4a3a', '#9b5b45', '#7f8c8d', '#a1887f', '#8e7f74']
const SHED = ['#b0bec5', '#cfd8dc', '#90a4ae', '#d7ccc8', '#bcaaa4']

// ---------- Entradas de industrias (28/12 "más reales con entradas de personas, camiones y autos") ----------
const IND_LISTS = ['boxes', 'towers', 'shops', 'houses', 'cyls', 'trees', 'roofs']
const industryMark = (L) => Object.fromEntries(IND_LISTS.map((k) => [k, (L[k] || []).length]))
// Frente = el lado del lote con la calle más cercana. Sobre ese lado: cerco con portones; entrada de personal con
// molinete, camino y cartel; estacionamiento de autos (L.cars de verdad, cocheras pintadas) con su entrada; portón de
// camiones con garita, barrera, playón de maniobras y camiones esperando. Bajadas de asfalto hasta el cordón y
// L.driveAreas (se entra manejando; noAuto: connectDriveAreas no agrega otras). Lo que el generador había puesto en
// esos lugares se saca (mark = largo de las listas antes del generador).
function industryFront(rnd, F, L, mark) {
  const C = [F.P(0, 0), F.P(1, 0), F.P(1, 1), F.P(0, 1)]
  const mid = F.P(0.5, 0.5)
  // 29/12 "que no quede ninguna fábrica sin conectar": el frente es el lado cuya salida derecha a la calle no cruza otro
  // lote; si ninguno la tiene (fábrica detrás de otras o lejos), el lado más cerca de una calle con salida libre y un
  // camino de acceso (A* en grilla de 8 m esquivando lotes) hasta la calle visible más cercana (≤ 400 m).
  // Índice por celdas de 32 m (29/12 "la edición está lenta": antes cada consulta recorría todos los lotes)
  const QG = (L.__lotQuadGrid ||= (() => {
    const g = new Map()
    for (const q of L.__lotQuads || []) {
      const xs = q.map((p) => p.x)
      const zs = q.map((p) => p.z)
      for (let i = Math.floor((Math.min(...xs) - 6) / 32); i <= Math.floor((Math.max(...xs) + 6) / 32); i++)
        for (let j = Math.floor((Math.min(...zs) - 6) / 32); j <= Math.floor((Math.max(...zs) + 6) / 32); j++) {
          const k = i * 100000 + j
          if (!g.has(k)) g.set(k, [])
          g.get(k).push(q)
        }
    }
    return g
  })())
  const self = new Set((QG.get(Math.floor(mid.x / 32) * 100000 + Math.floor(mid.z / 32)) || []).filter((q) => inQuad4(q, mid.x, mid.z)))
  const blockedAt = (x, z, pad = 1.5) => {
    const c = QG.get(Math.floor(x / 32) * 100000 + Math.floor(z / 32))
    return !!c && c.some((q) => !self.has(q) && inQuad4(q, x, z, pad))
  }
  const clearSeg = (P, Qp) => {
    const n = Math.ceil(Math.hypot(Qp.x - P.x, Qp.z - P.z) / 3)
    for (let k = 0; k <= n; k++) if (blockedAt(P.x + ((Qp.x - P.x) * k) / n, P.z + ((Qp.z - P.z) * k) / n)) return false
    return true
  }
  let fr = null
  let alt = null
  for (let i = 0; i < 4; i++) {
    const A = C[i]
    const B = C[(i + 1) % 4]
    const M = { x: (A.x + B.x) / 2, z: (A.z + B.z) / 2 }
    const l = Math.hypot(B.x - A.x, B.z - A.z) || 1
    let ox = -(B.z - A.z) / l
    let oz = (B.x - A.x) / l
    if ((mid.x - M.x) * ox + (mid.z - M.z) * oz > 0) (ox = -ox), (oz = -oz)
    const out = { x: M.x + ox * 6, z: M.z + oz * 6 }
    if (blockedAt(out.x, out.z, 0)) continue
    const rn = roadNear(L, M.x, M.z, true, 120)
    // Bajada derecha solo si la calle está cerca (≤ 70 m); más lejos va el camino de acceso
    if (rn && rn.dist - rn.half < 70 && rn.lane !== 'tren' && rn.lane !== 'tranvia' && clearSeg(out, rn.closest)) {
      if (!fr || rn.dist < fr.rn.dist) fr = { A, B, M, rn }
    }
    const rf = roadNear(L, out.x, out.z, true, 400)
    if (rf && rf.lane !== 'tren' && rf.lane !== 'tranvia' && (!alt || rf.dist < alt.rn.dist)) alt = { A, B, M, rn: rf, routed: true }
  }
  if (!fr) fr = alt
  if (!fr) return
  const { A, B } = fr
  const Ls = Math.hypot(B.x - A.x, B.z - A.z)
  if (Ls < 40) return
  const ux = (B.x - A.x) / Ls
  const uz = (B.z - A.z) / Ls
  // Normal hacia adentro
  let nx = -uz
  let nz = ux
  if ((mid.x - fr.M.x) * nx + (mid.z - fr.M.z) * nz < 0) (nx = -nx), (nz = -nz)
  const y = F.y
  const ryIn = Math.atan2(nx, nz) // local +z = hacia adentro
  const Q = (s, dep) => ({ x: A.x + ux * s + nx * dep, z: A.z + uz * s + nz * dep })
  const bx = (s, dep, w, d, by, h, color, extra) => {
    const q = Q(s, dep)
    L.boxes.push({ x: q.x, y: by, z: q.z, w, d, h, ry: ryIn, color, ...(extra || {}) })
  }
  const deep = Math.min(Math.hypot(mid.x - fr.M.x, mid.z - fr.M.z) * 2, 120)
  // Lugares: estacionamiento, portón de camiones y entrada de personal (en metros a lo largo del frente)
  const park = { s0: Math.max(4, Ls * 0.04), s1: Math.min(Ls * 0.42, 70), d0: 2, d1: Math.min(24, deep * 0.35) }
  const tg = Math.max(park.s1 + 16, Ls * 0.72)
  const truckZ = { s0: tg - 8, s1: tg + 8, d0: 0, d1: Math.min(34, deep * 0.5) }
  const pg = (park.s1 + truckZ.s0) / 2
  const pedZ = { s0: pg - 2.5, s1: pg + 2.5, d0: 0, d1: 14 }
  if (truckZ.s1 > Ls - 3) return
  const zones = [park, truckZ, pedZ]
  const gone = []
  // Saca lo del generador que cae en esos lugares (y el cerco viejo sobre el frente)
  const local = (x, z) => ({ s: (x - A.x) * ux + (z - A.z) * uz, d: (x - A.x) * nx + (z - A.z) * nz })
  for (const k of IND_LISTS) {
    const arr = L[k]
    if (!arr) continue
    // Se filtra en el lugar desde mark (2/1/2027: antes copiaba la lista entera de la ciudad por cada fábrica)
    let wi = mark[k] || 0
    const keep = { push: (v) => (arr[wi++] = v) }
    for (let i = mark[k] || 0; i < arr.length; i++) {
      const it = arr[i]
      const q = local(it.x, it.z)
      // Galpón grande alineado con el frente que pisa un lugar: se recorta del lado del frente (antes se borraba entero)
      if (k !== 'cyls' && k !== 'trees' && (it.w || 0) * (it.d || 0) >= 100) {
        const da = (it.ry || 0) - ryIn
        const par = Math.abs(Math.sin(da)) < 0.05
        const per = Math.abs(Math.cos(da)) < 0.05
        if (par || per) {
          const es = par ? it.w : it.d
          const ed = par ? it.d : it.w
          const r0 = { s0: q.s - es / 2, s1: q.s + es / 2, d0: q.d - ed / 2, d1: q.d + ed / 2 }
          const hit = zones.filter((Z) => r0.s1 > Z.s0 - 1 && r0.s0 < Z.s1 + 1 && r0.d1 > Z.d0 - 1 && r0.d0 < Z.d1 + 1)
          if (hit.length) {
            const nd0 = Math.max(...hit.map((Z) => Z.d1 + 3))
            if (r0.d1 - nd0 >= 8) {
              const nd = r0.d1 - nd0
              const cd = (nd0 + r0.d1) / 2
              const cq = Q(q.s, cd)
              it.x = cq.x
              it.z = cq.z
              if (par) it.d = nd
              else it.w = nd
              keep.push(it)
              continue
            }
          }
          if (!hit.length) {
            keep.push(it)
            continue
          }
        }
      }
      const rr = Math.min(6, Math.max(it.w || 0, it.d || 0, (it.r || 0) * 2) / 2)
      let inZone = zones.some((Z) => q.s > Z.s0 - rr && q.s < Z.s1 + rr && q.d > Z.d0 - rr - 1 && q.d < Z.d1 + rr)
      // Piezas largas (caños entre tanques, cintas): se mira todo su largo, no solo el centro
      const Lg = Math.max(it.w || 0, it.d || 0)
      if (!inZone && Lg > 12) {
        const c0 = Math.cos(it.ry || 0)
        const s0 = Math.sin(it.ry || 0)
        const ax = it.w >= it.d ? [c0, -s0] : [s0, c0]
        for (let t = -Lg / 2; t <= Lg / 2 && !inZone; t += 2) {
          const qq = local(it.x + ax[0] * t, it.z + ax[1] * t)
          inZone = zones.some((Z) => qq.s > Z.s0 - 1 && qq.s < Z.s1 + 1 && qq.d > Z.d0 - 1 && qq.d < Z.d1 + 1)
        }
      }
      const oldFence = k === 'boxes' && it.h >= 1.5 && it.h <= 3 && Math.min(it.w, it.d) < 0.6 && Math.abs(q.d) < 1.5
      if (!inZone && !oldFence) keep.push(it)
      else if ((it.w || 0) * (it.d || 0) >= 100 && it.h >= 3) gone.push(it)
    }
    arr.length = wi
  }
  // Lo pegado a un galpón que se sacó (portones, nervios, techos, chimeneas) también se va: antes quedaban paneles y
  // postes sueltos parados en el patio
  if (gone.length) {
    const near = (it) =>
      gone.some((b) => {
        const dx = it.x - b.x
        const dz = it.z - b.z
        const c = Math.cos(b.ry || 0)
        const sn = Math.sin(b.ry || 0)
        return Math.abs(dx * c - dz * sn) < b.w / 2 + 1.5 && Math.abs(dx * sn + dz * c) < b.d / 2 + 1.5
      })
    for (const k of IND_LISTS) {
      const arr = L[k]
      if (!arr) continue
      // En el lugar desde mark (antes filter de la lista entera de la ciudad por cada fábrica)
      let wi = mark[k] || 0
      for (let i = wi; i < arr.length; i++) if (arr[i].keep || !near(arr[i])) arr[wi++] = arr[i]
      arr.length = wi
    }
  }
  // Cerco del frente en paños de 6 m con huecos en los portones
  const gaps = [[park.s0 + 2, park.s0 + 9], [pedZ.s0, pedZ.s1], [truckZ.s0 + 1, truckZ.s1 - 1]]
  for (let s = 0.5; s < Ls - 0.5; s += 6) {
    const s1 = Math.min(Ls - 0.5, s + 6)
    const cut = gaps.find((g) => s1 > g[0] && s < g[1])
    if (cut) {
      if (cut[0] - s > 0.8) bx((s + cut[0]) / 2, 0.3, cut[0] - s, 0.12, y, 2.2, '#8a8f94')
      if (s1 - cut[1] > 0.8) bx((cut[1] + s1) / 2, 0.3, s1 - cut[1], 0.12, y, 2.2, '#8a8f94')
      continue
    }
    bx((s + s1) / 2, 0.3, s1 - s, 0.12, y, 2.2, '#8a8f94')
  }
  // Bajada de asfalto desde un punto del frente hasta el cordón de la calle (+ calle oculta para manejar)
  // Camino de acceso (frente sin calle derecha): recorrido por fuera del cerco hasta la calle
  let access = null
  if (fr.routed) {
    const X0 = Q(Ls / 2, -6)
    access = routeToRoad(L, X0, blockedAt)
    if (access) {
      const pts = [Q(4, -6), Q(Ls - 4, -6)]
      const W = 8
      const seg = (P, R2) => {
        const l = Math.hypot(R2.x - P.x, R2.z - P.z)
        if (l < 0.5) return
        const ry = Math.atan2(R2.x - P.x, R2.z - P.z)
        L.boxes.push({ x: (P.x + R2.x) / 2, y: y - 0.12, z: (P.z + R2.z) / 2, w: W, d: l + W, h: 0.28, ry, color: '#3a3c40', keep: true, drive: true })
        ;(L.driveAreas ||= []).push({ x: (P.x + R2.x) / 2, z: (P.z + R2.z) / 2, ry, w: W, d: l + W, y: y + 0.1, noAuto: true })
        L.trees = L.trees.filter((t) => t.keep || segDist(t.x, t.z, [P, R2]) > W / 2 + 1)
        // Faroles a un costado cada 30 m (no encima de una calle)
        for (let d = 10; d < l; d += 30) {
          const t = d / l
          const nx2 = -(R2.z - P.z) / l
          const nz2 = (R2.x - P.x) / l
          const lx = P.x + (R2.x - P.x) * t + nx2 * (W / 2 + 0.8)
          const lz = P.z + (R2.z - P.z) * t + nz2 * (W / 2 + 0.8)
          const rq = roadNear(L, lx, lz, true, 14)
          if (rq && rq.dist < rq.half + 2) continue
          L.lamps.push({ x: lx, y, z: lz, modern: true, ry: Math.atan2(-nx2, -nz2) })
        }
      }
      seg(pts[0], pts[1])
      const path = access.path
      for (let i = 0; i < path.length - 1; i++) seg(path[i], path[i + 1])
      const last = path[path.length - 1]
      // Último tramo: hasta el borde de la calzada (antes iba hasta el eje: asfalto montado sobre la ruta), y la
      // zona para manejar sí entra hasta el medio de la calle (para pasar de una a otra)
      const C0 = access.rn.closest
      const ul = Math.hypot(last.x - C0.x, last.z - C0.z) || 1
      const ux = (last.x - C0.x) / ul
      const uz = (last.z - C0.z) / ul
      const Ed = { x: C0.x + ux * (access.rn.half - 0.2), z: C0.z + uz * (access.rn.half - 0.2) }
      seg(last, Ed)
      ;(L.driveAreas ||= []).push({ x: (Ed.x + C0.x) / 2, z: (Ed.z + C0.z) / 2, ry: Math.atan2(ux, uz), w: W, d: access.rn.half + 2, y: y + 0.1, noAuto: true })
      L.lamps = L.lamps.filter((l) => l.bare || segDist(l.x, l.z, [last, Ed]) > W / 2 + 0.6)
      // Cartel en la boca del camino: al costado, sobre dos postes, mirando a la calle
      const sx2 = -uz
      const sz2 = ux
      const Sg = { x: Ed.x + ux * 3 + sx2 * (W / 2 + 1.6), z: Ed.z + uz * 3 + sz2 * (W / 2 + 1.6) }
      const sry = Math.atan2(-ux, -uz)
      for (const o of [-1.4, 1.4]) L.boxes.push({ x: Sg.x + sx2 * o + ux * 0.08, y, z: Sg.z + sz2 * o + uz * 0.08, w: 0.1, d: 0.1, h: 3.1, ry: sry, color: '#5f6368' })
      L.signs.push({ x: Sg.x, y: y + 2.8, z: Sg.z, ry: sry, w: 3.6, h: 0.6, text: '🏭 ACCESO PLANTA', bg: '#f9a825', fg: '#111111' })
    }
  }
  // inD = hasta dónde entra el asfalto hacia adentro (29/12: entre el portón y las cocheras quedaba una franja de
  // vereda donde no se podía manejar → el camión no entraba ni salía). Saca los faroles de la calle que caen encima.
  const driveway = (s, w, inD = 0) => {
    const G = Q(s, 0)
    if (inD > 0.3) {
      const I = Q(s, inD)
      L.boxes.push({ x: (G.x + I.x) / 2, y: y - 0.12, z: (G.z + I.z) / 2, w, d: inD, h: 0.28, ry: ryIn, color: '#3a3c40', keep: true, drive: true })
      ;(L.driveAreas ||= []).push({ x: (G.x + I.x) / 2, z: (G.z + I.z) / 2, ry: ryIn, w, d: inD + 1, y: y + 0.1, noAuto: true })
    }
    const clearLamps = (A, B2) => (L.lamps = L.lamps.filter((l) => l.bare || segDist(l.x, l.z, [A, B2]) > w / 2 + 0.9))
    if (access) {
      const O = Q(s, -6)
      L.boxes.push({ x: (G.x + O.x) / 2, y: y - 0.12, z: (G.z + O.z) / 2, w, d: 6, h: 0.28, ry: ryIn, color: '#3a3c40', keep: true, drive: true })
      ;(L.driveAreas ||= []).push({ x: (G.x + O.x) / 2, z: (G.z + O.z) / 2, ry: ryIn, w, d: 7, y: y + 0.1, noAuto: true })
      clearLamps(G, O)
      return
    }
    const rn = roadNear(L, G.x, G.z, true, 120)
    if (!rn) return
    const dep = Math.max(0.5, Math.min(110, rn.dist - rn.half + 0.3))
    const O = { x: G.x - nx * dep, z: G.z - nz * dep }
    L.boxes.push({ x: (G.x + O.x) / 2, y: y - 0.12, z: (G.z + O.z) / 2, w, d: dep, h: 0.28, ry: ryIn, color: '#3a3c40', keep: true, drive: true })
    L.trees = L.trees.filter((t) => t.keep || segDist(t.x, t.z, [G, O]) > w / 2 + 1)
    clearLamps(G, O)
    ;(L.driveAreas ||= []).push({ x: (G.x + O.x) / 2, z: (G.z + O.z) / 2, ry: ryIn, w, d: dep + 1, y: y + 0.1, noAuto: true })
  }
  // Estacionamiento
  {
    const W = park.s1 - park.s0
    const D = park.d1 - park.d0
    if (W > 12 && D > 11) {
      bx((park.s0 + park.s1) / 2, (park.d0 + park.d1) / 2, W, D, y, 0.08, '#26272a')
      const rowD = 5
      const dRow = park.d1 - rowD / 2 - 0.5
      const n = Math.floor((W - 2) / 2.6)
      for (let k = 0; k <= n; k++) {
        const s = park.s0 + 1 + k * 2.6
        bx(s, dRow, 0.1, rowD, y + 0.08, 0.01, '#ffffff')
        if (k === n || rnd() > 0.7) continue
        const q = Q(s + 1.3, dRow)
        const kk = rnd()
        L.cars.push({ ...q, y: y + 0.2, ry: ryIn + (rnd() < 0.5 ? 0 : Math.PI), color: pick(rnd, CAR_COLORS), kind: kk < 0.45 ? 'sedan' : kk < 0.75 ? 'hatch' : 'suv', parked: true, lotCar: true })
      }
      const qc = Q((park.s0 + park.s1) / 2, (park.d0 + park.d1) / 2)
      ;(L.driveAreas ||= []).push({ x: qc.x, z: qc.z, ry: ryIn, w: W, d: D, y: y + 0.08, noAuto: true })
      driveway(park.s0 + 5.5, 6.5, park.d0 + 0.5)
      const sp = Q(park.s0 + 10, -0.6)
      L.signs.push({ ...sp, y: y + 2.6, ry: ryIn + Math.PI, w: 1.1, h: 1.1, text: 'P', bg: '#1e4f9a', fg: '#ffffff' })
      L.boxes.push({ ...sp, y, w: 0.12, d: 0.12, h: 2.1, ry: ryIn, color: '#7d8186' })
      L.lamps.push({ ...Q((park.s0 + park.s1) / 2, park.d0 + 1), y, modern: true, ry: ryIn })
    }
  }
  // Entrada de personal: molinete con techito, cartel y camino
  {
    for (const sx of [-1, 1]) bx(pg + sx * 1.6, 0.3, 0.3, 0.3, y, 2.6, '#5f6368')
    bx(pg, 0.3, 3.8, 1.6, y + 2.6, 0.15, '#37474f')
    for (const o of [-0.6, 0, 0.6]) bx(pg + o, 0.3, 0.08, 0.8, y + 0.9, 0.08, '#b0b6bb')
    bx(pg, -0.25, 3.4, 0.05, y + 1.9, 0.6, '#1e4f9a')
    const sg = Q(pg, -0.32)
    L.signs.push({ ...sg, y: y + 2.2, ry: ryIn + Math.PI, w: 3.2, h: 0.5, text: 'INGRESO PERSONAL', bg: '#1e4f9a', fg: '#ffffff' })
    bx(pg, pedZ.d1 / 2, 3, pedZ.d1, y, 0.06, '#c9c3b8')
    L.lamps.push({ ...Q(pg + 3, 1), y })
    const rn = access ? null : roadNear(L, Q(pg, 0).x, Q(pg, 0).z, true, 120)
    if (rn) {
      const dep = Math.max(0.3, rn.dist - rn.half - SIDEWALK_W)
      if (dep > 0.6) bx(pg, -dep / 2, 3, dep, y - 0.45, 0.6, '#c9c3b8', { keep: true })
      const P0 = Q(pg, pedZ.d1)
      const P1 = Q(pg, -dep - 1)
      ;(L.walkLinks ||= []).push([{ x: P0.x, y: y + 0.1, z: P0.z }, { x: P1.x, y: rn.yAt(P1.x, P1.z) + 0.15, z: P1.z }])
    }
  }
  // Portón de camiones: pilares, barrera, garita, playón y camiones
  {
    const W = truckZ.s1 - truckZ.s0
    // Pórtico: pilares de 5 m y viga a 4,6 m (pasa un camión de 3,5 m) con el cartel apoyado en la viga
    for (const sx of [-1, 1]) bx(tg + sx * (W / 2 - 0.6), 0.3, 0.6, 0.6, y, 5.2, '#cfd3d6')
    bx(tg, 0.3, W, 0.4, y + 4.6, 0.6, '#cfd3d6')
    // Barrera levantada a rayas
    for (let k = 0; k < 6; k++) bx(tg - W / 2 + 1.5 + k * 1.1, 0.9, 1.1, 0.12, y + 1.1, 0.12, k % 2 ? '#ffffff' : '#c62828')
    // Garita con ventana
    const gs = tg + W / 2 + 2.4
    bx(gs, 2.2, 2.6, 2.6, y, 2.7, '#eceff1')
    bx(gs, 2.2 - 1.31, 2.0, 0.05, y + 1.1, 1.0, '#33505f')
    bx(gs, 2.2, 3.0, 3.0, y + 2.7, 0.2, '#455a64')
    L.lamps.push({ ...Q(gs, 0.6), y: y + 2.4 - 5.85, bare: true })
    const sg = Q(tg, 0.07)
    L.signs.push({ ...sg, y: y + 4.9, ry: ryIn + Math.PI, w: 4.2, h: 0.55, text: 'INGRESO CAMIONES', bg: '#f9a825', fg: '#111111' })
    // Playón
    const D = truckZ.d1 - truckZ.d0
    bx(tg, D / 2, W + 6, D, y, 0.07, '#4a4c50')
    for (let k = 1; k < 4; k++) bx(tg, D * (k / 4), 0.25, 2.4, y + 0.07, 0.01, '#f2f2ee')
    const qc = Q(tg, D / 2)
    ;(L.driveAreas ||= []).push({ x: qc.x, z: qc.z, ry: ryIn, w: W + 6, d: D, y: y + 0.07, noAuto: true })
    driveway(tg, Math.min(12, W))
    // Camiones de verdad (L.cars camion: se ven como el camión que se maneja) esperando a los costados del playón
    const nT = D > 24 ? 2 : 1
    for (let k = 0; k < nT; k++) {
      const q = Q(tg + (k ? 1 : -1) * Math.min(5, W / 2 - 2.5), D - 7)
      L.cars.push({ ...q, y: y + 0.1, ry: ryIn + Math.PI, kind: 'camion', color: pick(rnd, ['#e9ecef', '#d4d8dc', '#1d5c96', '#b3261e']), parked: true, lotCar: true })
    }
    L.lamps.push({ ...Q(tg - W / 2 - 1.5, 1), y, modern: true, ry: ryIn })
    // Camino de los camiones que llegan (solo camiones, Traffic indDock): de la calle (se parte ahí, gasLinks) al
    // muelle del fondo del playón; ahí cargan 15–30 s y vuelven
    const G0 = Q(tg, 0)
    const rnT = access ? null : roadNear(L, G0.x, G0.z, true, 120)
    if (access) {
      const n = (L.__ind = (L.__ind || 0) + 1)
      const P0 = access.rn.closest
      const py = access.rn.yAt(P0.x, P0.z)
      const Yd = Q(tg, Math.max(8, D - 4))
      const path = access.path.slice().reverse().map((q) => ({ x: q.x, y: y + 0.1, z: q.z }))
      const gk = 'ind:' + n + ':g'
      L.roads.push({ key: 'ind:' + n + ':dock', pts: [{ x: P0.x, y: py, z: P0.z }, ...path, { ...Q(tg, -6), y: y + 0.1 }, { ...G0, y: y + 0.1 }, { ...Yd, y: y + 0.1 }], half: 3.5, hidden: true, a: gk, b: 'ind:' + n + ':end', indDock: true })
      ;(L.gasLinks ||= []).push({ at: [[P0, access.rn.key, gk]] })
    } else if (rnT && !rnT.hidden) {
      const n = (L.__ind = (L.__ind || 0) + 1)
      const P0 = rnT.closest
      const O = { x: G0.x - nx * Math.max(0.5, rnT.dist - rnT.half + 0.3), z: G0.z - nz * Math.max(0.5, rnT.dist - rnT.half + 0.3) }
      const Yd = Q(tg, Math.max(8, D - 4))
      const py = rnT.yAt(P0.x, P0.z)
      const gk = 'ind:' + n + ':g'
      L.roads.push({ key: 'ind:' + n + ':dock', pts: [{ x: P0.x, y: py, z: P0.z }, { ...O, y: y + 0.1 }, { ...G0, y: y + 0.1 }, { ...Yd, y: y + 0.1 }], half: 3.5, hidden: true, a: gk, b: 'ind:' + n + ':end', indDock: true })
      ;(L.gasLinks ||= []).push({ at: [[P0, rnT.key, gk]] })
    }
    ;(L.indZones ||= []).push({ x: mid.x, z: mid.z, r: Math.max(Ls, deep) * 0.8 + 60 })
  }
  // Para las luces del patio: no en estacionamiento, playón, entrada de personal ni pegadas al cerco del frente
  return (x, z) => {
    const q = local(x, z)
    return q.d < 5 || zones.some((Z) => q.s > Z.s0 - 2 && q.s < Z.s1 + 2 && q.d > Z.d0 - 3 && q.d < Z.d1 + 2)
  }
}

// Punto dentro de un cuadrilátero (convexo, cualquier sentido), con margen pad hacia afuera
function inQuad4(q, x, z, pad = 0) {
  let sg = 0
  for (let i = 0; i < 4; i++) {
    const A = q[i]
    const B = q[(i + 1) % 4]
    const l = Math.hypot(B.x - A.x, B.z - A.z) || 1
    const c = ((B.x - A.x) * (z - A.z) - (B.z - A.z) * (x - A.x)) / l
    if (Math.abs(c) <= pad) continue
    const s = Math.sign(c)
    if (sg && s !== sg) return false
    sg = s
  }
  return true
}

// Camino de X hasta la calle visible más cercana esquivando lotes: A* en grilla de 8 m (radio 420 m); devuelve
// { path (puntos de quiebre, desde X), rn } o null
function routeToRoad(L, X, blockedAt) {
  const S = 8
  const R = 420
  const N = Math.ceil(R / S)
  const key = (i, j) => (i + N) * 4096 + (j + N)
  const P = (i, j) => ({ x: X.x + i * S, z: X.z + j * S })
  const goal = new Map()
  const isGoal = (i, j) => {
    const k = key(i, j)
    if (goal.has(k)) return goal.get(k)
    const q = P(i, j)
    const rn = roadNear(L, q.x, q.z, true, 14)
    const ok = rn && rn.lane !== 'tren' && rn.lane !== 'tranvia' && rn.dist < rn.half + 6 ? rn : null
    goal.set(k, ok)
    return ok
  }
  // Montículo binario (antes lista con búsqueda lineal del mínimo = cuadrático)
  const open = [[0, 0, 0, 0]]
  const push = (e) => {
    open.push(e)
    for (let k = open.length - 1; k > 0; ) {
      const p = (k - 1) >> 1
      if (open[p][3] <= open[k][3]) break
      ;[open[p], open[k]] = [open[k], open[p]]
      k = p
    }
  }
  const pop = () => {
    const top = open[0]
    const last = open.pop()
    if (open.length) {
      open[0] = last
      for (let k = 0; ; ) {
        const a = 2 * k + 1
        const b = a + 1
        let m = k
        if (a < open.length && open[a][3] < open[m][3]) m = a
        if (b < open.length && open[b][3] < open[m][3]) m = b
        if (m === k) break
        ;[open[m], open[k]] = [open[k], open[m]]
        k = m
      }
    }
    return top
  }
  const from = new Map([[key(0, 0), null]])
  const cost = new Map([[key(0, 0), 0]])
  const done = new Set()
  let end = null
  let it = 0
  while (open.length && it++ < 30000) {
    const [i, j] = pop()
    if (done.has(key(i, j))) continue
    done.add(key(i, j))
    const rn = isGoal(i, j)
    if (rn) {
      end = { i, j, rn }
      break
    }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di
      const b = j + dj
      if (Math.abs(a) > N || Math.abs(b) > N) continue
      const q = P(a, b)
      if (blockedAt(q.x, q.z, 4.5)) continue
      const k = key(a, b)
      // Doblar cuesta (caminos rectos)
      const pk = from.get(key(i, j))
      const turn = pk && (pk[0] !== i - di || pk[1] !== j - dj) ? 1.5 : 0
      const c = cost.get(key(i, j)) + 1 + turn
      if (cost.has(k) && cost.get(k) <= c) continue
      cost.set(k, c)
      from.set(k, [i, j])
      push([a, b, c, c + Math.hypot(a, b) * 0.2])
    }
  }
  if (!end) return null
  const cells = []
  for (let c = [end.i, end.j]; c; c = from.get(key(c[0], c[1]))) cells.unshift(c)
  // Solo los quiebres
  const path = [P(0, 0)]
  for (let k = 1; k < cells.length - 1; k++) {
    const a = cells[k - 1]
    const b = cells[k + 1]
    if (a[0] !== b[0] && a[1] !== b[1]) path.push(P(cells[k][0], cells[k][1]))
  }
  path.push(P(end.i, end.j))
  const q = path[path.length - 1]
  const rn = roadNear(L, q.x, q.z, true, 20)
  return rn ? { path, rn } : null
}

// Humo y detalles de industrias (28/12 "que hagan humo y cosas más reales"): chimeneas de ladrillo del generador →
// L.smoke (humo gris oscuro); galpones grandes (h ≥ 6, ≥ 300 m²) llevan extractores en el techo y algunos una chimenea
// metálica con vapor blanco. CityView Smoke los anima (bocanadas que suben, se agrandan y se desvanecen).
function industrySmoke(rnd, L, mark) {
  for (let i = mark.cyls || 0; i < L.cyls.length; i++) {
    const c = L.cyls[i]
    if (c.color === '#7b3f2e' && c.r <= 1.6 && c.h > 8) (L.smoke ||= []).push({ x: c.x, y: c.y + c.h, z: c.z, s: 1.4 + c.r, dark: true })
  }
  const sheds = []
  for (const k of ['boxes', 'shops', 'towers']) for (let i = mark[k] || 0; i < L[k].length; i++) {
    const b = L[k][i]
    if (b.h >= 6 && b.w * b.d >= 300 && !b.keep) sheds.push(b)
  }
  for (const b of sheds.slice(0, 12)) {
    const top = b.y + b.h
    // Extractores (hongo de chapa)
    for (const [fx, fz] of [[-0.3, -0.25], [0.3, 0.25], [0, 0]]) {
      if (rnd() < 0.35) continue
      const q = shift(b, fx * b.w, fz * b.d)
      L.cyls.push({ x: q.x, y: top, z: q.z, r: 0.45, h: 0.9, color: '#9ea7ad' })
      L.cyls.push({ x: q.x, y: top + 0.9, z: q.z, r: 0.75, h: 0.3, color: '#b0b8bd' })
    }
    if (rnd() < 0.55) {
      const q = shift(b, b.w * 0.36, -b.d * 0.3)
      const hh = range(rnd, 5, 9)
      L.cyls.push({ x: q.x, y: top, z: q.z, r: 0.5, h: hh, color: '#8d969c' })
      L.cyls.push({ x: q.x, y: top + hh - 0.4, z: q.z, r: 0.62, h: 0.4, color: '#5f6368' })
      ;(L.smoke ||= []).push({ x: q.x, y: top + hh, z: q.z, s: 1.1, dark: false })
    }
  }
}

// Fábricas más reales (29/12): en cada galpón grande (h ≥ 6, ≥ 300 m²) del generador: chapa acanalada (nervios
// verticales c/2 m en los lados largos), franja de ventanas alta, portones enrollables con topes y alero en el lado
// que da a la calle interna (+z local), cartel con el nombre de la empresa, pallets y un contenedor junto a los portones.
const FIRMS = ['METALÚRGICA GOVINDA', 'LOGÍSTICA DEL SUR', 'ALIMENTOS PAMPA', 'PLÁSTICOS VLTAVA', 'TEXTIL BOHEMIA', 'QUÍMICA DEL PLATA', 'ACEROS MORAVA', 'PAPELERA CENTRAL', 'FRIGORÍFICO LA ESTANCIA', 'CERVECERÍA GOVINDA', 'VIDRIOS KRUMLOV', 'ENVASES ANDINOS']
function industryDetail(rnd, L, mark) {
  const sheds = []
  for (const k of ['boxes', 'shops', 'towers']) for (let i = mark[k] || 0; i < L[k].length; i++) {
    const b = L[k][i]
    if (b.h >= 6 && b.w * b.d >= 300 && !b.keep && !b.rx) sheds.push(b)
  }
  let firm = Math.floor(rnd() * FIRMS.length)
  for (const b0 of sheds.slice(0, 16)) {
    // Lado largo = local x
    const b = b0.w >= b0.d ? b0 : { ...b0, w: b0.d, d: b0.w, ry: b0.ry + Math.PI / 2 }
    const y = b.y
    const H = b.h
    const dark = '#6f777d'
    const put = (ox, oz, w, d, by, h, color, extra) => {
      const q = shift(b, ox, oz)
      L.boxes.push({ x: q.x, y: by, z: q.z, w, d, h, ry: b.ry, color, ...(extra || {}) })
    }
    // Nervios de chapa en los dos lados largos
    for (const sd of [-1, 1]) for (let ox = -b.w / 2 + 1; ox < b.w / 2 - 0.5; ox += 2) put(ox, sd * (b.d / 2 + 0.04), 0.14, 0.08, y + 0.6, H - 0.7, dark)
    // Franja de ventanas alta
    for (const sd of [-1, 1]) put(0, sd * (b.d / 2 + 0.06), b.w * 0.86, 0.06, y + H - 2.2, 1.1, '#4f6b7d')
    // Zócalo de hormigón
    for (const sd of [-1, 1]) put(0, sd * (b.d / 2 + 0.05), b.w, 0.1, y, 0.6, '#a9a59c')
    // Portones enrollables + topes + alero (lado +z)
    const nD = Math.max(1, Math.min(6, Math.floor((b.w - 6) / 8)))
    const z0 = b.d / 2 + 0.08
    for (let k = 0; k < nD; k++) {
      const ox = -((nD - 1) * 8) / 2 + k * 8
      put(ox, z0, 4.2, 0.12, y, 4.6, '#9aa3a9')
      for (let r = 1; r < 6; r++) put(ox, z0 + 0.03, 4.2, 0.03, y + r * 0.78, 0.05, '#7b848a')
      put(ox, z0, 4.6, 0.16, y + 4.6, 0.3, '#f2b632')
      for (const sx of [-1, 1]) put(ox + sx * 1.7, z0 + 0.2, 0.35, 0.3, y + 0.9, 0.4, '#1c1c1c')
      L.lamps.push({ ...shift(b, ox, z0 + 0.4), y: y + 5.4 - 5.85, bare: true })
    }
    put(0, b.d / 2 + 1.6, Math.min(b.w - 2, nD * 8 + 2), 3.2, y + 5.3, 0.18, '#59626a')
    // Cartel con el nombre
    const sp = shift(b, -b.w * 0.22, b.d / 2 + 0.12)
    L.signs.push({ x: sp.x, y: y + H - 3.4, z: sp.z, ry: b.ry, w: Math.min(14, b.w * 0.4), h: 1.2, text: FIRMS[firm++ % FIRMS.length], bg: '#ffffff', fg: '#1d3557' })
    // Pallets y contenedor junto a los portones
    for (let k = 0; k < 3; k++) {
      const ox = b.w / 2 - 3 - k * 1.5
      const n = 1 + Math.floor(rnd() * 3)
      for (let j = 0; j < n; j++) put(ox, b.d / 2 + 5, 1.2, 1.0, y + j * 0.75, 0.14, '#a07a4e'), put(ox, b.d / 2 + 5, 1.1, 0.9, y + 0.14 + j * 0.75, 0.6, pick(rnd, ['#c9b48c', '#8d6e4f', '#d8d2c4']))
    }
    if (b.w > 30 && rnd() < 0.7) put(-b.w / 2 + 4, b.d / 2 + 7, 2.44, 6.06, y, 2.6, pick(rnd, ['#b3261e', '#1d5c96', '#2e7d32', '#e08a1e']))
  }
}

// Luces de los patios (29/12 "las fábricas que tengan parking o lugares descubiertos, sumales luces"): columnas
// modernas en grilla de ~30 m donde no hay nada construido (a ≥ 3 m de lo del generador), mirando al centro del lote
function industryLights(rnd, F, L, mark, inFront) {
  const solids = []
  for (const k of ['boxes', 'shops', 'towers']) for (let i = mark[k] || 0; i < L[k].length; i++) {
    const b = L[k][i]
    if (b.h > 1) solids.push(b)
  }
  const cyl = (L.cyls || []).slice(mark.cyls || 0)
  const free = (x, z) =>
    !solids.some((b) => {
      const dx = x - b.x
      const dz = z - b.z
      const c = Math.cos(b.ry || 0)
      const s = Math.sin(b.ry || 0)
      return Math.abs(dx * c - dz * s) < b.w / 2 + 3 && Math.abs(dx * s + dz * c) < b.d / 2 + 3
    }) && !cyl.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + 3)
  const M = F.P(0.5, 0.5)
  const nu = Math.max(2, Math.round(F.lenU / 30))
  const nv = Math.max(2, Math.round(F.lenV / 30))
  for (let a = 0; a <= nu; a++)
    for (let b = 0; b <= nv; b++) {
      const q = F.P(0.04 + (0.92 * a) / nu, 0.04 + (0.92 * b) / nv)
      if (!free(q.x, q.z) || inFront?.(q.x, q.z)) continue
      L.lamps.push({ x: q.x, y: F.y, z: q.z, modern: true, ry: Math.atan2(M.x - q.x, M.z - q.z), indYard: true })
    }
}

function yard(F, L, color = '#8c8c84') {
  L.boxes.push({ ...F.box(0, 1, 0, 1), h: 0.05, color })
}

// Camión estacionado de verdad (29/12 "que no haya camiones falsos cuadrados": antes 2 cajas de colores): L.cars
// camion parked + lotCar (se ve como el camión que circula y se puede manejar)
function truck(rnd, L, b, ox, oz) {
  const t = shift(b, ox, oz)
  const c = shift(t, 0, 1.2)
  L.cars.push({ x: c.x, y: b.y + 0.1, z: c.z, ry: (b.ry || 0) + (rnd() < 0.5 ? 0 : Math.PI), kind: 'camion', color: pick(rnd, ['#e9ecef', '#d4d8dc', '#1d5c96', '#b3261e']), parked: true, lotCar: true })
}

const INDUSTRY = {
  fabricas(rnd, F, L) {
    const nu = lots(F.lenU, 32, 4)
    const nv = lots(F.lenV, 32, 4)
    for (let a = 0; a < nu; a++) {
      for (let b = 0; b < nv; b++) {
        const box = F.box(a / nu, (a + 1) / nu, b / nv, (b + 1) / nv, 0.8)
        const h = range(rnd, 7, 11)
        L.boxes.push({ ...box, h, color: pick(rnd, BRICK) })
        // Techo en diente de sierra
        const k = Math.max(2, Math.floor(box.w / 4))
        for (let i = 0; i < k; i++) {
          const ox = -box.w / 2 + (box.w / k) * (i + 0.5)
          L.boxes.push({ ...shift(box, ox - box.w / k / 4, 0), y: box.y + h, w: box.w / k / 2, d: box.d * 0.95, h: 1.3, color: '#6d6d6d' })
          L.boxes.push({ ...shift(box, ox + box.w / k / 4, 0), y: box.y + h, w: box.w / k / 2, d: box.d * 0.95, h: 2.4, color: '#9fb7c9' })
        }
        const c = shift(box, box.w * 0.38, -box.d * 0.3)
        const ch = range(rnd, 18, 32)
        L.cyls.push({ x: c.x, y: box.y, z: c.z, r: 1, h: ch, color: '#7b3f2e' })
        L.cyls.push({ x: c.x, y: box.y + ch - 3, z: c.z, r: 1.05, h: 1.2, color: '#eeeeee' })
      }
    }
  },
  galpones(rnd, F, L) {
    const nu = lots(F.lenU, 40, 3)
    for (let a = 0; a < nu; a++) {
      for (const [v0, v1] of [[0, 0.42], [0.58, 1]]) {
        const box = F.box(a / nu, (a + 1) / nu, v0, v1, 0.85)
        const h = range(rnd, 6, 9)
        L.boxes.push({ ...box, h, color: pick(rnd, SHED) })
        L.boxes.push({ ...box, y: box.y + h, w: box.w * 1.02, d: box.d * 1.02, h: 0.5, color: '#78909c' })
        const front = v0 === 0 ? box.d / 2 : -box.d / 2
        for (let ox = -box.w / 2 + 3; ox < box.w / 2 - 2; ox += 5) L.boxes.push({ ...shift(box, ox, front), w: 3, d: 0.3, h: 4, color: '#455a64' })
        if (rnd() < 0.8) truck(rnd, L, box, range(rnd, -box.w / 4, box.w / 4), front + Math.sign(front) * 7)
      }
    }
  },
  tanques(rnd, F, L) {
    const n = lots(F.lenU, 14, 6)
    const m = lots(F.lenV, 14, 6)
    for (let a = 0; a < n; a++) {
      for (let b = 0; b < m; b++) {
        if (a === 0 && b === 0) {
          L.boxes.push({ ...F.box(0, 1 / n, 0, 1 / m, 0.7), h: 6, color: '#eceff1' })
          continue
        }
        const p = F.P((a + 0.5) / n, (b + 0.5) / m)
        const r = Math.min(F.lenU / n, F.lenV / m) * range(rnd, 0.28, 0.38)
        const h = range(rnd, 7, 14)
        L.cyls.push({ x: p.x, y: F.y, z: p.z, r, h, color: pick(rnd, ['#e0e0e0', '#cfd8dc', '#eeeeee']) })
        L.cyls.push({ x: p.x, y: F.y + h, z: p.z, r: r * 0.6, h: 0.8, color: '#b0bec5' })
      }
    }
    // Cañerías
    for (let b = 0; b < m; b++) {
      const v = b / m + 0.5 / m + 0.5 / m
      if (v >= 1) continue
      const p = F.P(0.5, v)
      L.boxes.push({ ...F.box(0.05, 0.95, v - 0.004, v + 0.004), x: p.x, z: p.z, y: F.y + 3, h: 0.6, color: '#c0a060' })
    }
  },
}

// ---------- Épocas ----------
const ERA = {
  austro: { colors: ['#e9d9a6', '#e8c48a', '#efe3c4', '#e7b9a8', '#cfdcc0', '#f1e8d0', '#d9c4a0', '#f0d9b5'], maxH: 22 },
  ochenta: { colors: ['#b8b2a7', '#9e9a92', '#c9bfae', '#8d8578', '#a89f8d', '#cfc8b8'], maxH: 45 },
  actual: { colors: ['#f4f4f2', '#e9ecee', '#a7c4cf', '#d8e3e8', '#b98b5e', '#2f3b45'], maxH: 120 },
  medieval: { colors: ['#efe6d2', '#e6d8b8', '#dcc69a', '#f2ead8', '#d9c3a0', '#e8d2b0'], maxH: 13 },
  paris: { colors: ['#e9dfc8', '#e3d6bb', '#efe6d3', '#ddd0b3', '#e6dac0'], maxH: 24 },
  noventa: { colors: ['#dccbbb', '#c99784', '#e8ded1', '#9fb2b5', '#bfa992', '#d8bcae'], maxH: 70 },
  dosmil: { colors: ['#8fb0c0', '#7b98a8', '#b9cbd3', '#dfe5e8', '#5e7886', '#a5b8bf'], maxH: 160 },
}
const MED_ROOFS = ['#7a3a28', '#6b3423', '#8a4530', '#5e3a2a']
const ERA_KEYS = Object.keys(ERA)

// Transforma lo que generó una manzana al estilo de una época
// Pisos elegidos: cada edificio (con sus escalones y lo que tiene pegado) se estira o achica en altura
// hasta esa cantidad de pisos; las partes chicas (garajes, anexos) se estiran en proporción
function applyFloors(L, mark, block) {
  const n = block.floors
  const H = block.use === 'casas' ? n * 3 + 0.4 : block.use === 'comercios' ? 1.2 + n * 3.4 : 1 + n * 3.2
  rescaleStacks(L, mark, (hs, maxH) => (hs >= maxH * 0.6 ? H / hs : H / maxH))
}

// Estira o achica cada edificio ENTERO (base + escalones apilados + lo que tiene pegado) con el factor que diga fOf(altura, la más alta)
function rescaleStacks(L, mark, fOf) {
  const inside = (b, o, pad) => {
    const c = Math.cos(b.ry || 0)
    const sn = Math.sin(b.ry || 0)
    const dx = o.x - b.x
    const dz = o.z - b.z
    return Math.abs(dx * c - dz * sn) <= b.w / 2 + pad && Math.abs(dx * sn + dz * c) <= b.d / 2 + pad
  }
  const vols = []
  LISTS.slice(0, 3).forEach((k, li) => {
    for (let j = mark[li]; j < L[k].length; j++) if (L[k][j].w >= 2.5 && L[k][j].d >= 2.5) vols.push(L[k][j])
  })
  if (!vols.length) return
  // Bases y escalones apilados encima
  const parent = new Map()
  for (const v of vols) {
    let best = null
    for (const u of vols) if (u !== v && v.y >= u.y + u.h - 1.2 && v.y > u.y + 0.5 && inside(u, v, 0.3) && (!best || u.y + u.h > best.y + best.h)) best = u
    if (best) parent.set(v, best)
  }
  const baseOf = (v) => {
    let b = v
    for (let k = 0; k < 8 && parent.has(b); k++) b = parent.get(b)
    return b
  }
  const stacks = new Map()
  for (const v of vols) {
    const b = baseOf(v)
    if (!stacks.has(b)) stacks.set(b, { base: b, parts: [], top: 0 })
    const st = stacks.get(b)
    st.parts.push(v)
    st.top = Math.max(st.top, v.y + v.h)
  }
  let maxH = 0
  for (const st of stacks.values()) maxH = Math.max(maxH, st.top - st.base.y)
  const list = [...stacks.values()]
  for (const st of list) {
    const hs = st.top - st.base.y
    st.f = fOf(hs, maxH)
    st.oldTop = st.top
    st.newTop = st.base.y + hs * st.f
  }
  // Lo demás (techos, balcones, cornisas, tanques…) sigue al edificio sobre el que está
  LISTS.slice(3).forEach((k, li) => {
    for (let j = mark[li + 3]; j < L[k].length; j++) {
      const o = L[k][j]
      let st = null
      for (const c of list) if (o.y >= c.base.y - 0.2 && o.y <= c.oldTop + 12 && inside(c.base, o, 0.9) && (!st || c.oldTop > st.oldTop)) st = c
      if (!st) continue
      if (o.y >= st.oldTop - 1.2) o.y += st.newTop - st.oldTop
      else o.y = st.base.y + (o.y - st.base.y) * st.f
    }
  })
  for (const st of list)
    for (const v of st.parts) {
      v.y = st.base.y + (v.y - st.base.y) * st.f
      v.h *= st.f
    }
}

function applyEra(L, mark, block, rnd) {
  const real = block.era === 'mezcla' ? ERA_KEYS[Math.floor(rnd() * ERA_KEYS.length)] : block.era
  const E = ERA[real]
  if (!E) return
  const era = eraBase(real)
  const [iT, iS, iH, iR] = mark
  // Más alto que lo de la época: se achica el edificio entero (si se recorta pieza por pieza, los escalones de arriba quedan flotando)
  if (!block.floors) {
    const r2 = mulberry32(block.seed + 29) // aparte: así no cambian los colores ni detalles de los barrios que ya están
    rescaleStacks(L, mark, (hs) => (hs > E.maxH ? (E.maxH * range(r2, 0.75, 1)) / hs : 1))
  }
  // Techos: se rehacen según la época
  L.roofs.length = iR
  for (const [k, i0] of [['towers', iT], ['shops', iS], ['houses', iH]]) {
    for (let j = i0; j < L[k].length; j++) {
      const it = L[k][j]
      if (it.w < 2.5 || it.d < 2.5) continue
      it.color = pick(rnd, E.colors)
      const top = it.y + it.h
      if (real === 'medieval') {
        // Entramado de madera: vigas oscuras por piso y en las esquinas, piso de arriba saliente y techo muy empinado
        const beam = pick(rnd, ['#3b2a1e', '#4a3324', '#2f2219'])
        if (it.h > 5) L.boxes.push({ ...it, y: it.y + 3.2, w: it.w * 1.07, d: it.d * 1.07, h: top - it.y - 3.2, color: it.color })
        for (let yy = it.y + 3.0; yy < top - 0.5; yy += 3) L.boxes.push({ ...it, y: yy, w: it.w * 1.08, d: it.d * 1.08, h: 0.28, color: beam })
        for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) L.boxes.push({ ...shift(it, (sx * it.w * 1.07) / 2, (sz * it.d * 1.07) / 2), y: it.y, w: 0.3, d: 0.3, h: it.h, color: beam })
        L.boxes.push({ ...it, y: top - 0.25, w: it.w * 1.08, d: it.d * 1.08, h: 0.25, color: beam })
        L.roofs.push({ ...it, y: top, w: it.w * 1.14, d: it.d * 1.14, h: Math.max(4, Math.min(10, Math.min(it.w, it.d) * 0.8)), color: pick(rnd, MED_ROOFS) })
      } else if (real === 'paris') {
        // Haussmann: piedra crema, balcón corrido de hierro en el 2º y el último piso, mansarda de zinc con chimeneas
        L.boxes.push({ ...it, y: it.y, w: it.w * 1.03, d: it.d * 1.03, h: Math.min(it.h, 3.6), color: shade(it.color, 0.93) })
        for (const yy of [it.y + 6.6, top - 3.4]) {
          if (yy < it.y + 4) continue
          L.boxes.push({ ...it, y: yy, w: it.w * 1.07, d: it.d * 1.07, h: 0.18, color: shade(it.color, 1.08) })
          L.boxes.push({ ...it, y: yy + 0.95, w: it.w * 1.07, d: it.d * 1.07, h: 0.08, color: '#1d2126' })
        }
        L.boxes.push({ ...it, y: top - 0.6, w: it.w * 1.05, d: it.d * 1.05, h: 0.6, color: shade(it.color, 1.1) })
        L.boxes.push({ ...it, y: top, w: it.w * 0.97, d: it.d * 0.97, h: 2.9, color: '#5b6670' })
        L.roofs.push({ ...it, y: top + 2.9, w: it.w * 0.9, d: it.d * 0.9, h: 1.4, color: '#4e5862' })
        const nc = Math.max(1, Math.floor(it.w / 7))
        for (let i = 0; i < nc; i++) L.boxes.push({ ...shift(it, (-0.5 + (i + 0.5) / nc) * it.w * 0.8, it.d * 0.3), y: top + 2.9, w: 1.4, d: 0.6, h: 1.8, color: '#c9b49a' })
      } else if (era === 'austro') {
        // Cornisa clara y techo de tejas
        L.boxes.push({ ...it, y: top - 0.9, w: it.w * 1.04, d: it.d * 1.04, h: 0.7, color: '#f6f1e6' })
        L.boxes.push({ ...it, y: it.y + 3.4, w: it.w * 1.02, d: it.d * 1.02, h: 0.35, color: '#f6f1e6' })
        L.roofs.push({ ...it, y: top, w: it.w * 1.06, d: it.d * 1.06, h: Math.max(2, Math.min(6, Math.min(it.w, it.d) * 0.4)), color: pick(rnd, RED_ROOFS) })
        if (it.h > 12 && rnd() < 0.15) L.roofs.push({ ...it, x: it.x, y: top + 3, w: 2.2, d: 2.2, h: 7, color: '#3f6f5a' })
      } else if (real === 'noventa') {
        // Posmoderno: esquina vidriada azul, franja de color arriba y remate escalonado
        L.boxes.push({ ...shift(it, it.w * 0.38, it.d * 0.38), y: it.y + 3, w: it.w * 0.28, d: it.d * 0.28, h: Math.max(1, it.h - 3), color: '#3f6f8e' })
        L.boxes.push({ ...it, y: top - 1.6, w: it.w * 1.02, d: it.d * 1.02, h: 1.6, color: pick(rnd, ['#2f7a7a', '#a8433a', '#3c5a8a', '#c9a227']) })
        if (it.h > 15) L.boxes.push({ ...it, y: top, w: it.w * 0.6, d: it.d * 0.6, h: 3, color: shade(it.color, 0.92) })
        L.boxes.push({ ...it, y: it.y, w: it.w * 1.03, d: it.d * 1.03, h: 3.4, color: shade(it.color, 0.8) })
      } else if (real === 'dosmil') {
        // Muro cortina: todo vidrio verdoso-azul con bandas de aluminio por piso; los altos, con antena
        L.boxes.push({ ...it, y: it.y + 0.6, w: it.w * 1.015, d: it.d * 1.015, h: it.h - 0.6, color: pick(rnd, ['#4f7f96', '#5c8c8a', '#45708c', '#6a94a3']) })
        for (let yy = it.y + 3.4; yy < top - 0.5; yy += 3.4) L.boxes.push({ ...it, y: yy, w: it.w * 1.025, d: it.d * 1.025, h: 0.16, color: '#c9d1d6' })
        L.boxes.push({ ...it, y: top, w: it.w * 1.03, d: it.d * 1.03, h: 0.6, color: '#d5dbde' })
        if (it.h > 60) L.boxes.push({ ...it, y: top + 0.6, w: 0.5, d: 0.5, h: it.h * 0.12, color: '#b9c0c5' })
      } else if (era === 'ochenta') {
        // Techo plano con borde y franjas de ventanas
        L.boxes.push({ ...it, y: top, w: it.w * 1.01, d: it.d * 1.01, h: 0.8, color: '#6f6a62' })
        for (let yy = it.y + 3; yy < top - 2; yy += 3) L.boxes.push({ ...it, y: yy, w: it.w * 1.015, d: it.d * 1.015, h: 0.9, color: '#4a4f55' })
      } else {
        // Techo verde, paneles solares y detalle de madera
        L.boxes.push({ ...it, y: top, w: it.w * 0.9, d: it.d * 0.9, h: 0.35, color: '#6a9b4e' })
        if (rnd() < 0.5) L.boxes.push({ ...it, y: top + 0.35, w: it.w * 0.4, d: it.d * 0.3, h: 0.25, color: '#24313f' })
        if (rnd() < 0.5) L.boxes.push({ ...it, y: it.y, w: it.w * 1.01, d: it.d * 0.4, h: Math.min(it.h, 6), color: '#b98b5e' })
      }
    }
  }
}

// Época de un local suelto (estación, comisaría, bomberos, súper…): las paredes grandes toman
// los colores de la época y se les agrega techo/cornisa como a las manzanas
const PLACE_KEEP = new Set(['#c62828', '#d32f2f', '#e53935', '#b71c1c', '#1565c0', '#0d47a1', '#ffffff', '#f5f5f5'])
function applyPlaceEra(L, mark, p, rnd) {
  const E = ERA[p.era0 || p.era]
  if (!E) return
  const [iT, iS, iH, iR, iB] = mark
  const wall = pick(rnd, E.colors)
  const vols = []
  for (const [k, i0] of [['towers', iT], ['shops', iS], ['houses', iH], ['boxes', iB]]) {
    const end = L[k].length
    for (let j = i0; j < end; j++) {
      const it = L[k][j]
      // Solo volúmenes de edificio (no carteles, autos, postes ni andenes)
      if (it.w < 4 || it.d < 4 || it.h < 3 || it.keep) continue
      if (k === 'boxes' && PLACE_KEEP.has((it.color || '').toLowerCase())) continue
      it.color = wall
      vols.push(it)
    }
  }
  // Los techos originales se reemplazan por los de la época
  if (vols.length) L.roofs.length = iR
  for (const it of vols) {
    const top = it.y + it.h
    if (p.era === 'austro') {
      L.boxes.push({ ...it, y: top - 0.9, w: it.w * 1.04, d: it.d * 1.04, h: 0.7, color: '#f6f1e6' })
      L.boxes.push({ ...it, y: it.y + 3.4, w: it.w * 1.02, d: it.d * 1.02, h: 0.35, color: '#f6f1e6' })
      L.roofs.push({ ...it, y: top, w: it.w * 1.06, d: it.d * 1.06, h: Math.max(2, Math.min(6, Math.min(it.w, it.d) * 0.35)), color: pick(rnd, RED_ROOFS) })
    } else if (p.era === 'ochenta') {
      L.boxes.push({ ...it, y: top, w: it.w * 1.01, d: it.d * 1.01, h: 0.8, color: '#6f6a62' })
      for (let yy = it.y + 2.5; yy < top - 1.5; yy += 3) L.boxes.push({ ...it, y: yy, w: it.w * 1.015, d: it.d * 1.015, h: 0.9, color: '#4a4f55' })
    } else {
      L.boxes.push({ ...it, y: it.y + 1, w: it.w * 1.02, d: it.d * 1.02, h: Math.max(1, it.h - 2), color: '#8fb8cf' })
      L.boxes.push({ ...it, y: top, w: it.w * 0.9, d: it.d * 0.9, h: 0.35, color: '#6a9b4e' })
      if (rnd() < 0.6) L.boxes.push({ ...it, y: top + 0.35, w: it.w * 0.4, d: it.d * 0.3, h: 0.25, color: '#24313f' })
    }
  }
}

// Vereda: árboles con cantero, bancos y cestos (no en las esquinas)
const SIDEWALK_LIFE = { zoologico: 0.6, casas: 1, edificios: 1, comercios: 1, colegio: 1, universidad: 1, hospital: 1, parque: 0.4, carcel: 0, industria: 0.3 }
const STREET_TREE = ['#4f7f3a', '#5a8a3f', '#467536', '#6b9a46']
function addSidewalkLife(L, ring, corners, y, block, rnd) {
  const C = corners.map((i) => ring[i])
  const density = SIDEWALK_LIFE[block.use]
  const kind = eraBase(block.era) === 'austro' ? 'redondo' : eraBase(block.era) === 'actual' ? 'alamo' : rnd() < 0.5 ? 'redondo' : 'copa'
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]
    const b = ring[(i + 1) % ring.length]
    const l = len(a, b)
    if (l < 1) continue
    const tx = (b.x - a.x) / l
    const tz = (b.z - a.z) / l
    const ry = Math.atan2(tx, tz)
    for (let d = 5.5; d < l; d += 11) {
      const x = a.x + tx * d
      const z = a.z + tz * d
      if (C.some((c) => Math.hypot(c.x - x, c.z - z) < 7)) continue
      const r = rnd()
      if (r < 0.75 * density) {
        L.boxes.push({ x, y, z, w: 1.5, d: 1.5, h: 0.06, ry, color: '#4a3f33' })
        L.trees.push({ x, y, z, s: range(rnd, 0.55, 0.8), color: pick(rnd, STREET_TREE), kind })
      } else if (r < 0.75 * density + 0.12) {
        // Banco mirando a la calle
        L.boxes.push({ x, y: y + 0.4, z, w: 0.5, d: 1.7, h: 0.08, ry, color: '#8a5a3a' })
        L.boxes.push({ x: x + tz * 0.22, y: y + 0.48, z: z - tx * 0.22, w: 0.08, d: 1.7, h: 0.5, ry, color: '#8a5a3a' })
        for (const o of [-0.7, 0.7]) L.boxes.push({ x: x + tx * o, y, z: z + tz * o, w: 0.45, d: 0.08, h: 0.4, ry, color: '#2f3236' })
      } else if (r < 0.75 * density + 0.2) {
        L.cyls.push({ x, y, z, r: 0.3, h: 0.9, color: pick(rnd, ['#2f5d3a', '#3b3f44', '#6d6a63']) })
      }
    }
  }
}

// ---------- Detalles de fachada ----------
const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16)
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)))
  return '#' + ((f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0')
}
const AWNINGS = ['#b23a48', '#2a6f97', '#3a7d44', '#e09f3e', '#6d597a', '#335c67', '#9e2a2b']
const DOORS = ['#4a3426', '#5c3d2e', '#2f3a40', '#6b4a35', '#3d2b1f']
const RAILS = ['#e8e8e4', '#2d3035', '#7a8a96']

// Caras de una caja: normal hacia afuera, ancho de la cara y distancia al centro
function faces(b) {
  const c = Math.cos(b.ry)
  const s = Math.sin(b.ry)
  return [
    { nx: s, nz: c, width: b.w, half: b.d / 2 },
    { nx: -s, nz: -c, width: b.w, half: b.d / 2 },
    { nx: c, nz: -s, width: b.d, half: b.w / 2 },
    { nx: -c, nz: s, width: b.d, half: b.w / 2 },
  ]
}

// Pone una caja pegada a una cara: t = corrimiento a lo largo, out = cuánto sale
function onFace(L, b, f, t, y, w, out, h, color, gap = 0, list = L.boxes) {
  const tx = f.nz
  const tz = -f.nx
  const k = f.half + gap + out / 2
  list.push({ x: b.x + f.nx * k + tx * t, y, z: b.z + f.nz * k + tz * t, w, d: out, h, ry: Math.atan2(f.nx, f.nz), color })
}

// ¿Ya tiene techo inclinado encima? (entonces no lleva cosas en la terraza)
function roofed(L, i0, b) {
  for (let i = i0; i < L.roofs.length; i++) {
    const r = L.roofs[i]
    if (Math.abs(r.x - b.x) < b.w / 2 + 0.5 && Math.abs(r.z - b.z) < b.d / 2 + 0.5 && r.y >= b.y + b.h - 1) return true
  }
  return false
}

function roofTop(L, b, top, rnd, era) {
  const at = (u, v) => shift(b, u * b.w * 0.5, v * b.d * 0.5)
  // Salida de escalera / sala de máquinas
  if (b.h > 7 && rnd() < 0.7) {
    const q = at(range(rnd, -0.4, 0.4), range(rnd, -0.4, 0.4))
    L.boxes.push({ ...q, y: top, w: Math.min(3.2, b.w * 0.3), d: Math.min(2.6, b.d * 0.3), h: 2.4, color: shade(b.color, 0.85) })
  }
  // Tanque de agua (de los clásicos, sobre patas)
  if (b.h > 7 && era !== 'actual' && rnd() < 0.55) {
    const q = at(range(rnd, -0.5, 0.5), range(rnd, -0.5, 0.5))
    L.boxes.push({ ...q, y: top, w: 1.6, d: 1.6, h: 1.2, color: '#5d5f62' })
    L.cyls.push({ x: q.x, y: top + 1.2, z: q.z, r: 0.95, h: 1.7, color: pick(rnd, ['#d9d6cf', '#2f6fa3', '#c9c3b4', '#3b3f44']) })
  }
  // Equipos de aire acondicionado
  const n = Math.floor(range(rnd, 0, Math.min(5, (b.w * b.d) / 60)))
  for (let i = 0; i < n; i++) {
    const q = at(range(rnd, -0.7, 0.7), range(rnd, -0.7, 0.7))
    L.boxes.push({ ...q, y: top, w: 1.1, d: 0.8, h: 0.8, color: pick(rnd, ['#cfd3d6', '#b9bec2', '#e2e4e6']) })
    L.boxes.push({ ...q, y: top + 0.8, w: 0.7, d: 0.5, h: 0.06, color: '#3a3f44' })
  }
  // Paneles solares (2026) o antena
  if (era === 'actual' && rnd() < 0.7) {
    for (let i = 0; i < 3; i++) {
      const q = at(-0.5 + i * 0.5, 0.45)
      L.boxes.push({ ...q, y: top + 0.3, w: Math.min(2.4, b.w * 0.28), d: 1.4, h: 0.08, color: '#24313f' })
    }
  } else if (b.h > 12 && rnd() < 0.35) {
    const q = at(range(rnd, -0.6, 0.6), range(rnd, -0.6, 0.6))
    L.boxes.push({ ...q, y: top, w: 0.12, d: 0.12, h: range(rnd, 3, 7), color: '#8a8f94' })
  }
}

// Grilla de ventanas de cada material (igual que en materials.js: separación de columnas y alto de piso)
const WIN_GRID = { towers: [2.6, 3.2], shops: [3.2, 4.2], houses: [2.2, 2.8] }
function detailBlock(L, mark, center, block, rnd) {
  const kinds = [['towers', mark[0]], ['shops', mark[1]], ['houses', mark[2]]]
  const ends = kinds.map(([k]) => L[k].length)
  const era = eraBase(block.era || 'original')
  kinds.forEach(([k, i0], ki) => {
    for (let j = i0; j < ends[ki]; j++) {
      const b = L[k][j]
      if (b.w < 3 || b.d < 3 || b.h < 2.5) continue
      const fs = faces(b)
      const dx = b.x - center.x
      const dz = b.z - center.z
      fs.sort((p, q) => q.nx * dx + q.nz * dz - (p.nx * dx + p.nz * dz))
      const front = fs[0]
      const back = fs[1].nx * front.nx + fs[1].nz * front.nz < -0.5 ? fs[1] : fs.find((f) => f.nx * front.nx + f.nz * front.nz < -0.5)
      const top = b.y + b.h
      const house = k === 'houses' || (k === 'shops' && block.use === 'casas')

      // Zócalo más oscuro
      L.boxes.push({ ...b, w: b.w + 0.12, d: b.d + 0.12, h: Math.min(0.7, b.h * 0.2), color: shade(b.color, 0.7) })

      // Puerta (y escalón) mirando a la calle
      const dw = house ? 1.1 : 1.8
      const dh = house ? 2.2 : 2.6
      const dt = house ? range(rnd, -0.25, 0.25) * front.width : 0
      onFace(L, b, front, dt, b.y, dw + 0.5, 0.12, dh + 0.35, shade(b.color, 1.15))
      onFace(L, b, front, dt, b.y, dw, 0.14, dh, pick(rnd, DOORS))
      onFace(L, b, front, dt, b.y, dw + 0.8, 0.6, 0.2, '#b9b4aa')

      if (house) {
        // Alerito sobre la puerta y chimenea
        onFace(L, b, front, dt, b.y + dh + 0.25, dw + 0.9, 0.9, 0.14, shade(b.color, 0.75))
        if (rnd() < 0.6) {
          const ox = range(rnd, -0.3, 0.3) * b.w
          const oz = range(rnd, -0.25, 0.25) * b.d
          L.boxes.push({ ...shift(b, ox, oz), y: top, w: 0.8, d: 0.8, h: range(rnd, 2.6, 3.8), color: pick(rnd, ['#8d4a3a', '#7a6a5e', '#9b5b45']) })
        }
        // Postigos a los lados de algunas ventanas de planta baja
        if (era === 'austro' || rnd() < 0.3) {
          const sc = pick(rnd, ['#3f6f5a', '#5a3d2b', '#2f4f6f'])
          for (const t of [-0.32, 0.32]) {
            if (Math.abs(t * front.width - dt) < dw) continue
            onFace(L, b, front, t * front.width - 0.85, b.y + 1.0, 0.35, 0.08, 1.5, sc)
            onFace(L, b, front, t * front.width + 0.85, b.y + 1.0, 0.35, 0.08, 1.5, sc)
          }
        }
        continue
      }

      // Terraza: tanques de agua, aire acondicionado, salida de escalera, antenas
      if (era !== 'austro' && !roofed(L, mark[3], b)) roofTop(L, b, top, rnd, era)

      // Arquitectura según la época: molduras, pilastras, miradores, buhardillas, paneles, aletas
      const style = era === 'mezcla' ? pick(rnd, ['austro', 'austro', 'ochenta', 'actual']) : era
      // Grilla de ventanas del shader (columna SP, piso FL, en coordenadas del mundo): todo lo que se agrega
      // en la fachada se alinea a ella para no cortar ventanas por la mitad
      const [SP, FL] = WIN_GRID[k] || WIN_GRID.towers
      const winT = (f, u) => -((b.x + f.nx * f.half) * f.nz - (b.z + f.nz * f.half) * f.nx) - u
      const cols = (f, margin, every = 1) => {
        const c0 = winT(f, 0)
        const out = []
        const m0 = Math.ceil((c0 - f.width / 2 + margin) / SP - 0.5)
        const m1 = Math.floor((c0 + f.width / 2 - margin) / SP - 0.5)
        for (let m = m0; m <= m1; m += every) out.push(c0 - (m + 0.5) * SP)
        return out
      }
      if (b.h > 6) {
        const floors = []
        for (let yy = Math.ceil((b.y + 5.5) / FL) * FL; yy < top - 1.2; yy += FL) floors.push(yy)
        if (style === 'austro' || style === 'original') {
          // Planta baja almohadillada (con juntas) y una moldura en cada piso
          L.boxes.push({ ...b, y: b.y, w: b.w + 0.25, d: b.d + 0.25, h: 3.3, color: shade(b.color, 0.9) })
          for (let yy = b.y + 0.95; yy < b.y + 3.2; yy += 0.75) L.boxes.push({ ...b, y: yy, w: b.w + 0.29, d: b.d + 0.29, h: 0.06, color: shade(b.color, 0.7) })
          for (const yy of floors) L.boxes.push({ ...b, y: yy - 0.14, w: b.w + 0.2, d: b.d + 0.2, h: 0.17, color: shade(b.color, 1.16) })
        }
        if (style === 'austro') {
          // Pilastras entre pares de ventanas (en el hueco entre dos ventanas) y en las esquinas
          const c0 = winT(front, 0)
          const m0 = Math.ceil((c0 - front.width / 2 + 0.8) / SP)
          const m1 = Math.floor((c0 + front.width / 2 - 0.8) / SP)
          for (let m = m0; m <= m1; m++) if ((m & 1) === 0) onFace(L, b, front, c0 - m * SP, b.y + 3.3, 0.45, 0.14, top - b.y - 4.5, shade(b.color, 1.07))
          for (const sd of [-1, 1]) onFace(L, b, front, sd * (front.width / 2 - 0.3), b.y + 3.3, 0.6, 0.16, top - b.y - 4.5, shade(b.color, 1.07))
          // Mirador saliente en el centro del frente
          if (front.width > 9 && b.h > 12 && rnd() < 0.6) {
            const ow = Math.min(4.4, front.width * 0.3)
            const oy = b.y + 6.6
            const oh = top - 1.8 - oy
            onFace(L, b, front, 0, oy, ow, 1.1, oh, shade(b.color, 1.03), 0, L.towers)
            onFace(L, b, front, 0, oy - 0.45, ow + 0.3, 1.3, 0.45, shade(b.color, 0.86))
            onFace(L, b, front, 0, oy + oh, ow + 0.4, 1.35, 0.35, shade(b.color, 1.2))
          }
          // Buhardillas asomando del techo
          if (roofed(L, mark[3], b)) {
            const nd = Math.max(1, Math.floor(front.width / 5))
            for (let i = 0; i < nd; i++) {
              const t = -front.width / 2 + ((i + 0.5) * front.width) / nd
              onFace(L, b, front, t, top + 0.15, 1.5, 1.3, 1.7, shade(b.color, 1.05), -1.7, L.houses)
              onFace(L, b, front, t, top + 1.85, 1.9, 1.6, 1.0, '#7a3b2e', -1.85, L.roofs)
            }
          }
        } else if (style === 'ochenta') {
          // Paneles de hormigón: juntas por piso y cada 3,6 m, y caja de escalera saliente
          for (const yy of floors) L.boxes.push({ ...b, y: yy - 0.05, w: b.w + 0.05, d: b.d + 0.05, h: 0.08, color: shade(b.color, 0.78) })
          for (const f of [front, back].filter(Boolean)) {
            const c0 = winT(f, 0)
            for (let m = Math.ceil((c0 - f.width / 2 + 0.5) / SP); m <= Math.floor((c0 + f.width / 2 - 0.5) / SP); m++) onFace(L, b, f, c0 - m * SP, b.y + 3.3, 0.07, 0.03, top - b.y - 3.3, shade(b.color, 0.78))
          }
          if (front.width > 10) onFace(L, b, front, front.width * 0.28, b.y, 2.8, 0.7, b.h + 1.3, shade(b.color, 0.88))
        } else if (style === 'actual') {
          // Aletas verticales de aluminio y losa de coronamiento saliente
          for (const f of [front, back].filter(Boolean)) {
            const n = Math.max(2, Math.floor(f.width / 1.6))
            for (let i = 0; i < n; i++) onFace(L, b, f, -f.width / 2 + ((i + 0.5) * f.width) / n, b.y + 0.6, 0.12, 0.55, b.h - 0.6, '#dfe3e6')
          }
          L.boxes.push({ ...b, y: top - 0.1, w: b.w + 1.3, d: b.d + 1.3, h: 0.35, color: '#e9ecee' })
        }
      }

      // Cornisa / remate en techos planos
      if (era !== 'ochenta') L.boxes.push({ ...b, y: top - 0.15, w: b.w + 0.5, d: b.d + 0.5, h: 0.45, color: shade(b.color, era === 'austro' ? 1.2 : 0.85) })
      // Cornisa clásica escalonada: friso, dentículos y alero que sale
      if ((style === 'austro' || style === 'original') && b.h > 6) {
        const cc = shade(b.color, 1.18)
        L.boxes.push({ ...b, y: top - 1.1, w: b.w + 0.3, d: b.d + 0.3, h: 0.5, color: shade(b.color, 1.08) })
        for (const f of [front, back].filter(Boolean)) {
          const n = Math.floor(f.width / 0.7)
          if (b.h < 40) for (let i = 0; i < n && i < 24; i++) onFace(L, b, f, -f.width / 2 + (i + 0.5) * (f.width / n), top - 0.62, 0.22, 0.28, 0.2, cc)
        }
        L.boxes.push({ ...b, y: top + 0.3, w: b.w + 1.1, d: b.d + 1.1, h: 0.22, color: cc })
      }

      // Toldos de locales en planta baja
      if (block.use === 'comercios' || (k === 'towers' && b.h > 8 && rnd() < 0.5)) {
        const n = Math.max(1, Math.floor(front.width / 5))
        const c = pick(rnd, AWNINGS)
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) * (front.width / n) - front.width / 2
          if (Math.abs(t - dt) < dw) continue
          onFace(L, b, front, t, b.y + 3.0, front.width / n - 0.8, 1.3, 0.22, rnd() < 0.8 ? c : pick(rnd, AWNINGS))
        }
      }

      // Balcones en edificios de departamentos: uno por ventana (o cada dos), alineados a la grilla de ventanas
      if (k === 'towers' && b.h > 9 && b.h < 70 && block.use !== 'hospital' && block.use !== 'universidad' && block.use !== 'colegio' && rnd() < (era === 'actual' ? 0.8 : 0.6)) {
        const kind = style === 'actual' ? 'vidrio' : style === 'ochenta' ? 'hormigon' : 'hierro'
        const every = rnd() < 0.5 ? 1 : 2
        const slabC = shade(b.color, 0.92)
        const rail = kind === 'vidrio' ? '#a9c7d6' : kind === 'hierro' ? '#25282c' : shade(b.color, 0.85)
        let count = 0
        for (const f of [front, back].filter(Boolean)) {
          const ts = cols(f, 1.3, every)
          for (let y = Math.ceil((b.y + 3.3) / FL) * FL; y < top - 2.8 && count < 70; y += FL) {
            for (const t of ts) {
              const bw = SP * 0.88
              onFace(L, b, f, t, y - 0.16, bw, 1.15, 0.16, slabC)
              if (kind === 'hormigon') {
                // Antepecho macizo de hormigón
                onFace(L, b, f, t, y, bw, 0.12, 0.9, rail, 1.03)
                for (const sd of [-1, 1]) onFace(L, b, f, t + (sd * bw) / 2 - sd * 0.06, y, 0.12, 1.15, 0.9, rail)
              } else {
                // Baranda: pasamanos y un paño (hierro oscuro o vidrio claro); 3 piezas por balcón para no recargar
                onFace(L, b, f, t, y + 0.98, bw, 0.06, 0.05, kind === 'vidrio' ? '#c9d1d6' : rail, 1.09)
                onFace(L, b, f, t, y + 0.06, bw - 0.08, 0.025, kind === 'vidrio' ? 0.9 : 0.62, rail, 1.1)
              }
              count++
            }
          }
        }
      }
    }
  })
}

// Cárcel: muro alto, garitas en las esquinas, pabellones, patio y administración
function prison(rnd, F, L) {
  L.boxes.push({ ...F.box(0, 1, 0, 1), h: 0.08, color: '#8d8a82' })
  const t = 0.8 / Math.min(F.lenU, F.lenV)
  // Entrada de peatones (28/12): hueco de 5 m en la muralla de adelante (v = 0), frente a la administración
  const gU = Math.min(0.12, 2.5 / F.lenU)
  for (const [u0, u1, v0, v1] of [[0, 0.5 - gU, 0, t], [0.5 + gU, 1, 0, t], [0, 1, 1 - t, 1], [0, t, 0, 1], [1 - t, 1, 0, 1]]) {
    const b = F.box(u0, u1, v0, v1)
    L.boxes.push({ ...b, h: 7.5, color: '#a8a296' })
    L.boxes.push({ ...b, y: b.y + 7.5, h: 0.6, w: b.w * 0.98, d: b.d * 0.98, color: '#3a3a3a' })
  }
  for (const [u, v] of [[0.02, 0.02], [0.98, 0.02], [0.02, 0.98], [0.98, 0.98]]) {
    const b = F.box(u - 0.015, u + 0.015, v - 0.015, v + 0.015)
    L.boxes.push({ ...b, w: 3, d: 3, h: 12, color: '#9a9488' })
    L.boxes.push({ ...b, y: b.y + 12, w: 4.6, d: 4.6, h: 2.6, color: '#46525c' })
    L.roofs.push({ ...b, y: b.y + 14.6, w: 5.2, d: 5.2, h: 1.6, color: '#5a4a3a' })
  }
  // Administración al frente
  const adm = F.box(0.3, 0.7, 0.05, 0.2)
  L.shops.push({ ...adm, h: 8, color: '#c2b8a6' })
  // Pabellones en peine
  const n = Math.max(2, Math.min(4, Math.round(F.lenU / 25)))
  for (let k = 0; k < n; k++) {
    const u0 = 0.08 + (k * 0.84) / n
    const b = F.box(u0 + 0.02, u0 + 0.84 / n - 0.04, 0.3, 0.68)
    const h = range(rnd, 9, 13)
    L.towers.push({ ...b, h, color: pick(rnd, ['#cfc7b8', '#c4bcad', '#d6d0c4']) })
    L.boxes.push({ ...b, y: b.y + h, w: b.w * 1.03, d: b.d * 1.03, h: 0.5, color: '#7d776c' })
  }
  // Patio con cancha y alambrado
  const yard = F.box(0.15, 0.85, 0.74, 0.94)
  L.boxes.push({ ...yard, h: 0.1, color: '#9c8f75' })
  L.boxes.push({ ...F.box(0.35, 0.65, 0.78, 0.9), h: 0.12, color: '#5f8a5b' })
  for (const [u0, u1, v0, v1] of [[0.15, 0.85, 0.735, 0.74], [0.15, 0.85, 0.94, 0.945], [0.145, 0.15, 0.74, 0.94], [0.85, 0.855, 0.74, 0.94]]) L.boxes.push({ ...F.box(u0, u1, v0, v1), h: 3.5, color: '#b0b6ba' })
  prisonLife(rnd, F, L, t, gU, adm, n)
}
// Cárcel por dentro (28/12): portón de peatones con garita y cartel, puertas en la administración y en cada pabellón
// (a la calle interna y al patio), sendas (L.walkLinks) de la vereda a la administración, y gente con uniforme
// (L.crowdAreas → People): presos de naranja en el patio y la calle interna, guardias de azul oscuro
function prisonLife(rnd, F, L, t, gU, adm, nPab) {
  const y = F.y
  const g0 = F.P(0.5, 0)
  const g1 = F.P(0.5, 1)
  const vl = Math.hypot(g1.x - g0.x, g1.z - g0.z) || 1
  const vin = { x: (g1.x - g0.x) / vl, z: (g1.z - g0.z) / vl } // hacia adentro
  const ryOut = Math.atan2(-vin.x, -vin.z)
  const gate = F.box(0.5 - gU, 0.5 + gU, 0, t)
  const sg = Math.sign(vin.x * Math.sin(gate.ry) + vin.z * Math.cos(gate.ry)) || 1
  const At = (b, ox, oz) => shift(b, ox, oz * sg)
  const gw = gU * F.lenU * 2
  // Portón: pilares, dintel con cartel, rejas abiertas hacia adentro, luces
  for (const sd of [-1, 1]) {
    L.boxes.push({ ...At(gate, sd * (gw / 2 + 0.5), 0), w: 1, d: 1.4, h: 8.6, color: '#8f897d' })
    L.boxes.push({ ...At(gate, sd * (gw / 2 - 0.9), 1.4), w: 0.08, d: 2.6, h: 3.2, color: '#2f3336', ry: gate.ry + sd * 0.15 })
    for (let k = 0; k < 6; k++) L.boxes.push({ ...At(gate, sd * (gw / 2 - 0.9), 0.3 + k * 0.42), w: 0.1, d: 0.06, h: 3.2, color: '#2f3336' })
    L.lamps.push({ ...At(gate, sd * (gw / 2 + 0.5), -0.8), y: y + 6.2 - 5.85, bare: true })
  }
  L.boxes.push({ ...gate, y: y + 6.4, w: gw + 2.2, d: 1.4, h: 1.6, color: '#8f897d' })
  { const q = At(gate, 0, -0.75); L.signs.push({ x: q.x, z: q.z, y: y + 7.2, ry: ryOut, w: Math.min(gw + 1.8, 9), h: 0.9, text: 'UNIDAD PENITENCIARIA', bg: '#2b3a4a', fg: '#f2f2ee' }) }
  // Garita afuera, al costado del portón, con su guardia
  const gar = At(gate, gw / 2 + 3, -2.4)
  L.shops.push({ ...gar, y, w: 2.4, d: 2.2, h: 2.6, color: '#d8d2c4' })
  L.boxes.push({ ...gar, y: y + 2.6, w: 2.8, d: 2.6, h: 0.2, color: '#3a3a3a' })
  L.boxes.push({ ...At(gar, 0, -1.12), y: y + 1.1, w: 1.6, d: 0.06, h: 1, color: '#8fb8cf' })
  // Puertas de la administración (adelante, con cartel, y atrás a la calle interna)
  const aFront = shift(adm, 0, -sg * (adm.d / 2 + 0.06))
  const aBack = shift(adm, 0, sg * (adm.d / 2 + 0.06))
  L.boxes.push({ ...aFront, y, w: 2.4, d: 0.14, h: 2.6, color: '#4e3a2a' })
  L.boxes.push({ ...aFront, y: y + 2.6, w: 3, d: 0.3, h: 0.3, color: '#8f897d' })
  L.signs.push({ ...shift(aFront, 0, -sg * 0.1), y: y + 3.4, ry: ryOut, w: 4.5, h: 0.6, text: 'ADMINISTRACIÓN', bg: '#2b3a4a', fg: '#f2f2ee' })
  L.lamps.push({ ...shift(aFront, 0, -sg * 0.6), y: y + 3 - 5.85, bare: true })
  L.boxes.push({ ...aBack, y, w: 2, d: 0.14, h: 2.4, color: '#5a5f64' })
  // Puertas de los pabellones: de chapa, a la calle interna (v 0,3) y al patio (v 0,68), con número
  for (let k = 0; k < nPab; k++) {
    const u0 = 0.08 + (k * 0.84) / nPab
    const b = F.box(u0 + 0.02, u0 + 0.84 / nPab - 0.04, 0.3, 0.68)
    for (const sd of [-1, 1]) {
      const q = shift(b, 0, sd * sg * (b.d / 2 + 0.06))
      L.boxes.push({ ...q, y, w: 1.8, d: 0.14, h: 2.5, color: '#5a5f64' })
      L.boxes.push({ ...q, y: y + 2.5, w: 2.4, d: 0.24, h: 0.25, color: '#7d776c' })
      L.lamps.push({ ...shift(q, 0, sd * sg * 0.5), y: y + 2.9 - 5.85, bare: true })
      L.signs.push({ ...shift(q, 0, sd * sg * 0.14), y: y + 3.3, ry: sd < 0 ? ryOut : ryOut + Math.PI, w: 2.6, h: 0.5, text: 'PABELLÓN ' + (k + 1), bg: '#2b3a4a', fg: '#f2f2ee' })
    }
  }
  // Senda: vereda → portón → puerta de la administración
  const out = At(gate, 0, -4)
  const inn = At(gate, 0, 1.2)
  ;(L.walkLinks ||= []).push([{ x: out.x, y: y + 0.1, z: out.z }, { x: gate.x, y: y + 0.1, z: gate.z }, { x: inn.x, y: y + 0.1, z: inn.z }, { x: aFront.x, y: y + 0.1, z: aFront.z }])
  // Gente: presos (naranja) y guardias (azul oscuro con gorra)
  const PRESO = { coat: '#e8772e', pants: '#e8772e', cap: null }
  const GUARD = { coat: '#1f2f4a', pants: '#1b2430', cap: '#141c2a' }
  const area = (b, n, guards) => (L.crowdAreas ||= []).push({ x: b.x, z: b.z, w: b.w, d: b.d, ry: b.ry, n, looks: [{ ...GUARD, p: guards }, { ...PRESO, p: 1 - guards }] })
  const yard = F.box(0.16, 0.84, 0.745, 0.935)
  area(yard, Math.max(8, Math.min(28, Math.round((yard.w * yard.d) / 60))), 0.12)
  area(F.box(0.1, 0.9, 0.215, 0.285), Math.max(4, Math.min(14, Math.round(F.lenU / 8))), 0.45)
  area({ ...At(gate, 0, 2.6), w: gw, d: 2 }, 2, 1)
  area({ ...At(gar, 1.6, -0.4), w: 1.2, d: 1.2 }, 1, 1)
}

// ---------- Aeropuerto ----------
const AIRLINES = ['#c62828', '#1565c0', '#2e7d32', '#ef6c00', '#6a1b9a', '#00838f']
// Avión de línea: fuselaje, alas en flecha, motores, cola y franja de color (frente = +z local)
function plane(L, x, y, z, ry, k = 1, color = '#c62828') {
  const T = placeFrame({ x, z, ry })
  const B = (lx, lz, w, d, by, h, c, dr = 0) => L.boxes.push({ ...T.box(lx * k, lz * k, w * k, d * k, y + by * k, h * k, c), ry: ry + dr })
  B(0, 0, 3.8, 30, 1.6, 3.8, '#f4f5f7')
  B(0, 15.6, 3.0, 2.4, 2.0, 3.0, '#f4f5f7')
  B(0, 17.2, 1.8, 1.4, 2.4, 1.8, '#f4f5f7')
  B(0, 16.6, 3.1, 0.6, 3.8, 0.9, '#22303c')
  B(0, -16, 2.6, 3, 2.3, 2.8, '#f4f5f7')
  B(1.92, 0, 0.05, 24, 4.1, 0.35, '#22303c')
  B(-1.92, 0, 0.05, 24, 4.1, 0.35, '#22303c')
  B(1.93, 0, 0.05, 28, 2.6, 0.5, color)
  B(-1.93, 0, 0.05, 28, 2.6, 0.5, color)
  for (const sd of [-1, 1]) {
    B(sd * 7, -1, 11, 4.2, 2.0, 0.45, '#e3e5e8', sd * 0.35)
    B(sd * 13, -4.2, 5, 2.4, 2.05, 0.35, '#e3e5e8', sd * 0.5)
    B(sd * 6.5, 1.6, 2.2, 4.2, 0.4, 2.2, '#c4c8cc')
    B(sd * 6.5, 3.75, 2.0, 0.1, 0.5, 2.0, '#2b2f33')
    B(sd * 3.6, -15.5, 6, 2.4, 3.4, 0.3, '#e3e5e8', sd * 0.3)
    B(sd * 1.4, 3, 0.4, 0.4, 0, 1.6, '#3a3d40')
  }
  B(0, -15.6, 0.45, 4.5, 4.0, 6, color)
  B(0, 11, 0.4, 0.4, 0, 1.6, '#3a3d40')
}

// Aeropuertos: central (2 pistas, muelles con mangas, carga, hangares, combustible, bomberos, radar, cocheras),
// regional (1 pista, terminal chica, aviones en la plataforma) y aeródromo (avionetas). Frente = local +z (la ciudad).
function airport(rnd, p, L, id) {
  const T = placeFrame(p)
  const y = p.y
  const kind = p.variant === 'internacional' || p.variant === 'central' ? 'central' : p.variant === 'regional' ? 'regional' : 'chico'
  const W = p.w || (kind === 'central' ? 1200 : kind === 'regional' ? 700 : 320)
  const D = p.d || (kind === 'central' ? 520 : kind === 'regional' ? 300 : 150)
  const big = kind === 'central'
  const B = (lx, lz, w, d, by, h, c) => L.boxes.push(T.box(lx, lz, w, d, y + by, h, c))
  const S = (lx, lz, w, d, by, h, c) => L.shops.push(T.box(lx, lz, w, d, y + by, h, c))
  const P = (lx, lz) => T.W(lx, lz)
  const air = () => pick(rnd, AIRLINES)
  const CONC = '#9e9c97'
  const ASPH = '#3a3c40'
  const TAXI = '#45474c'
  const WHITE = '#f2f2f2'
  const YEL = '#f1c40f'
  // Predio y cerco perimetral (con portón al frente)
  B(0, 0, W, D, 0, 0.12, '#6e9450')
  // Cerco en paños de ≤ 6 m (fence: true): donde lo cruza una calle o pasarela del usuario se saca (después, en buildLayout)
  for (const [lx, lz, w, d] of [[0, -D / 2, W, 0.15], [-W / 2, 0, 0.15, D], [W / 2, 0, 0.15, D], [-W / 4 - 20, D / 2, W / 2 - 40, 0.15], [W / 4 + 20, D / 2, W / 2 - 40, 0.15]]) {
    const along = w > d
    const len = along ? w : d
    const n = Math.ceil(len / 6)
    for (let i = 0; i < n; i++) {
      const o = -len / 2 + (i + 0.5) * (len / n)
      B(along ? lx + o : lx, along ? lz : lz + o, along ? len / n + 0.02 : w, along ? d : len / n + 0.02, 0.1, 2.4, '#9aa0a6')
      L.boxes[L.boxes.length - 1].fence = true
    }
  }
  for (let x = -W / 2; x <= W / 2; x += 25) {
    B(x, -D / 2, 0.25, 0.25, 0.1, 2.8, '#6b7076')
    L.boxes[L.boxes.length - 1].fence = true
  }
  // Pista: asfalto, bordes, eje, zona de toque, "piano" en las cabeceras, luces de borde y de aproximación
  const runway = (rz, rl, rw) => {
    B(0, rz, rl, rw, 0.12, 0.08, ASPH)
    B(0, rz, rl + 14, rw + 8, 0.11, 0.08, '#55585c')
    for (let x = -rl / 2 + 60; x < rl / 2 - 60; x += 50) B(x, rz, 30, 0.9, 0.2, 0.02, WHITE)
    for (const sd of [-1, 1]) {
      B(0, rz + sd * (rw / 2 - 1.2), rl - 4, 0.9, 0.2, 0.02, WHITE)
      for (let k = -5; k <= 5; k++) if (k) B(sd * (rl / 2 - 14), rz + k * (rw / 12), 24, 1.8, 0.2, 0.02, WHITE)
      for (const off of [150, 300]) for (const ls of [-1, 1]) B(sd * (rl / 2 - off), rz + ls * rw * 0.22, 22, 3.5, 0.2, 0.02, WHITE)
      for (let x = -rl / 2; x <= rl / 2; x += 30) for (const e of [-1, 1]) B(x, rz + e * (rw / 2 + 2), 0.5, 0.5, 0.12, 0.45, sd > 0 ? '#ffd54f' : '#ffd54f')
      // Luces de aproximación (en el pasto, más allá de la cabecera)
      for (let k = 1; k * 18 + rl / 2 < W / 2 - 4; k++) {
        const ax = sd * (rl / 2 + k * 18)
        B(ax, rz, 0.4, k % 3 === 0 ? rw * 0.6 : 3, 0.12, 0.8, '#ffe082')
        L.lamps.push({ ...P(ax, rz), y: y + 1.25 - 5.85, bare: true })
      }
    }
  }
  const taxi = (lx, lz, w, d) => {
    B(lx, lz, w, d, 0.12, 0.08, TAXI)
    if (w > d) for (let x = lx - w / 2 + 6; x < lx + w / 2 - 6; x += 12) B(x, lz, 6, 0.45, 0.2, 0.02, YEL)
    else for (let z = lz - d / 2 + 6; z < lz + d / 2 - 6; z += 12) B(lx, z, 0.45, 6, 0.2, 0.02, YEL)
  }
  let r1z
  let apron0
  let apron1
  let apW
  if (big) {
    r1z = -D / 2 + 60
    const r2z = r1z + 105
    runway(r1z, W * 0.9, 60)
    runway(r2z, W * 0.75, 45)
    const tz = (r1z + r2z) / 2
    taxi(0, tz, W * 0.82, 23)
    const t2 = r2z + 45
    taxi(0, t2, W * 0.78, 23)
    for (const fx of [-0.4, -0.15, 0.15, 0.4]) {
      taxi(fx * W * 0.9, (r1z + tz) / 2, 23, tz - r1z)
      taxi(fx * W * 0.75, (tz + r2z) / 2, 23, r2z - tz)
      taxi(fx * W * 0.75, (r2z + t2) / 2, 23, t2 - r2z)
    }
    apron0 = t2 + 11
    apron1 = D / 2 - 120
    apW = W * 0.7
    for (const fx of [-0.3, 0, 0.3]) taxi(fx * W, (t2 + apron0) / 2, 23, apron0 - t2)
  } else {
    r1z = -D / 2 + (kind === 'regional' ? 45 : 30)
    const rw = kind === 'regional' ? 30 : 18
    runway(r1z, W * 0.88, rw)
    const tz = r1z + rw / 2 + 26
    taxi(0, tz, W * 0.8, kind === 'regional' ? 16 : 10)
    for (const fx of [-0.38, 0.38]) taxi(fx * W * 0.88, (r1z + tz) / 2, kind === 'regional' ? 16 : 10, tz - r1z)
    apron0 = tz + 8
    apron1 = D / 2 - (kind === 'regional' ? 85 : 50)
    apW = W * (kind === 'regional' ? 0.45 : 0.35)
    taxi(0, (tz + apron0) / 2, 14, apron0 - tz)
  }
  // Plataforma con marcas de estacionamiento
  B(0, (apron0 + apron1) / 2, apW, apron1 - apron0, 0.12, 0.1, CONC)
  for (let x = -apW / 2 + 10; x < apW / 2 - 10; x += 8) B(x, apron0 + 6, 4, 0.4, 0.23, 0.02, YEL)
  // Terminal
  const tw = big ? W * 0.42 : W * (kind === 'regional' ? 0.26 : 0.2)
  const th = big ? 20 : kind === 'regional' ? 10 : 6
  const termZ = apron1 + (big ? 22 : 14)
  const td = big ? 40 : 24
  S(0, termZ, tw, td, 0.1, th, '#dfe4e8')
  B(0, termZ, tw + 2, td + 6, th + 0.1, 0.8, '#c9d3da')
  for (let k = 0; k < 8; k++) B(-tw / 2 + (tw * (k + 0.5)) / 8, termZ, tw / 8 - 0.6, td + 7, th + 0.9, 0.6 + (k % 2) * 1.2, '#eef1f3')
  B(0, termZ + td / 2 + 0.2, tw - 6, 0.25, 1, th - 3, '#7fa6bd')
  B(0, termZ - td / 2 - 0.2, tw - 6, 0.25, 1, th - 3, '#7fa6bd')
  // Nombre arriba del borde del techo (que vuela 3,5 m delante de la fachada), con dos patas
  for (const sx of [-1, 1]) B(sx * Math.min(tw * 0.45, 70) * 0.35, termZ + td / 2 + 3.4, 0.3, 0.3, th + 0.9, (big ? 5 : 3) * 0.5 + 0.3, '#3d4650')
  L.signs.push({ ...P(0, termZ + td / 2 + 3.62), y: y + th + 1.1 + (big ? 2.5 : 1.5), ry: p.ry, w: Math.min(tw * 0.45, 70), h: big ? 5 : 3, text: (p.name || (big ? 'AEROPUERTO INTERNACIONAL' : 'AEROPUERTO')).toUpperCase(), bg: '#12284c', fg: '#ffffff' })
  // Entradas a todo lo largo del frente: fachada vidriada con parteluces, vestíbulos de vidrio salientes con marco
  // del color del sector y cartel grande (A1, A2… B1…; sectores de hasta 5 puertas) y una columna alta con la letra
  // al principio de cada sector. El cartel del nombre queda en el medio sin puerta.
  {
    const fz = termZ + td / 2
    const step = big ? 24 : 16
    const SEC = ['#1565c0', '#2e7d32', '#ef6c00', '#6a1b9a', '#c62828', '#00838f']
    for (let x = -tw / 2 + 3; x <= tw / 2 - 3; x += 3) B(x, fz + 0.45, 0.25, 0.3, 1, th - 3, '#3d4650')
    B(0, fz + 0.5, tw - 4, 0.4, th - 2.2, 0.8, '#3d4650')
    const xs = []
    const nameW = Math.min(tw * 0.45, 70)
    for (let x = -tw / 2 + step / 2 + 4; x <= tw / 2 - step / 2 - 4; x += step) if (!big || Math.abs(x) > nameW / 2 + 6) xs.push(x)
    const per = Math.max(2, Math.min(5, Math.ceil(xs.length / 4)))
    xs.forEach((x, i) => {
      const sec = Math.floor(i / per)
      const col = SEC[sec % SEC.length]
      const label = String.fromCharCode(65 + sec) + ((i % per) + 1)
      const vw = big ? 10 : 7
      const vh = big ? 6.5 : 4.5
      // Vestíbulo de vidrio saliente
      B(x, fz + 2.2, vw, 4, 0.1, vh, '#6f9fbf')
      B(x, fz + 2.2, vw + 0.4, 4.4, vh + 0.1, 0.6, col)
      for (const sd of [-1, 1]) B(x + (sd * vw) / 2, fz + 2.2, 0.35, 4.2, 0.1, vh, '#2b2f33')
      B(x, fz + 4.25, 3.6, 0.15, 0.1, 3, '#1f2a33')
      B(x, fz + 4.3, 0.1, 0.1, 0.1, 3, '#9aa5ad')
      L.signs.push({ ...P(x, fz + 4.5), y: y + vh + 0.8, ry: p.ry, w: big ? 4.6 : 3.4, h: big ? 2.2 : 1.6, text: label, bg: '#f5c400', fg: '#111111' })
      L.lamps.push({ ...P(x, fz + 5), y: y + vh - 0.3 - 5.85, bare: true })
      // Columna con la letra del sector (al principio de cada sector)
      if (i % per === 0) {
        const cx = x - step / 2
        B(cx, fz + 3, 2.2, 2.2, 0.1, big ? 15 : 10, col)
        L.signs.push({ ...P(cx, fz + 4.15), y: y + (big ? 11 : 7), ry: p.ry, w: 2.2, h: 2.6, text: String.fromCharCode(65 + sec), bg: col, fg: '#ffffff' })
      }
    })
  }
  if (big) {
    // Dos muelles con mangas y aviones a los dos lados
    for (const px of [-W * 0.13, W * 0.13]) {
      const pz0 = termZ - td / 2
      const pz1 = apron0 + 40
      S(px, (pz0 + pz1) / 2, 18, pz0 - pz1, 0.1, 10, '#dde3e7')
      B(px, (pz0 + pz1) / 2, 19, pz0 - pz1 + 1, 10.1, 0.6, '#c9d3da')
      for (let gz = pz1 + 18; gz < pz0 - 20; gz += 52)
        for (const sd of [-1, 1]) {
          B(px + sd * 17, gz, 16, 3.2, 4.2, 3, '#cfd4d8')
          const a = P(px + sd * 44, gz)
          plane(L, a.x, y + 0.2, a.z, p.ry - sd * (Math.PI / 2), 1.3, air())
        }
    }
    // Aviones en la pista y el rodaje
    const a1 = P(-W * 0.2, r1z)
    plane(L, a1.x, y + 0.2, a1.z, p.ry + Math.PI / 2, 1.3, air())
    const a2 = P(W * 0.25, r1z + 105)
    plane(L, a2.x, y + 0.2, a2.z, p.ry - Math.PI / 2, 1.2, air())
    const a3 = P(-W * 0.32, r1z + 52)
    plane(L, a3.x, y + 0.2, a3.z, p.ry + Math.PI / 2, 1.1, air())
  } else {
    const n = kind === 'regional' ? 4 : 3
    for (let g = 0; g < n; g++) {
      const gx = -apW / 2 + (apW * (g + 0.5)) / n
      const a = P(gx, apron1 - 25)
      plane(L, a.x, y + 0.2, a.z, p.ry, kind === 'regional' ? 0.75 : 0.4, air())
    }
    const a1 = P(-W * 0.25, r1z)
    plane(L, a1.x, y + 0.2, a1.z, p.ry + Math.PI / 2, kind === 'regional' ? 0.8 : 0.4, air())
  }
  // Torre de control
  const towerH = big ? 62 : kind === 'regional' ? 26 : 14
  const tc = P(tw / 2 + (big ? 60 : 28), termZ)
  L.cyls.push({ ...tc, y: y + 0.1, r: big ? 3.6 : 2.4, h: towerH, color: '#e2e2de' })
  L.cyls.push({ ...tc, y: y + towerH * 0.55, r: big ? 4.4 : 3, h: 1, color: '#cfcfca' })
  L.cyls.push({ ...tc, y: y + towerH, r: big ? 7 : 4.6, h: 5, color: '#3f6f8f' })
  L.cyls.push({ ...tc, y: y + towerH + 5, r: big ? 7.6 : 5, h: 1, color: '#d6d6d2' })
  L.boxes.push({ ...tc, y: y + towerH + 6, w: 0.25, d: 0.25, h: 7, ry: p.ry, color: '#c62828' })
  L.lamps.push({ ...tc, y: y + towerH + 13.2 - 5.85, bare: true })
  // Hangares (techo de dos aguas, portón hacia la plataforma) con una avioneta adelante
  const hangar = (lx, lz, w, d, h) => {
    S(lx, lz, w, d, 0.1, h, '#b9bcbf')
    L.roofs.push(T.box(lx, lz, w + 1, d + 1, y + h + 0.1, h * 0.35, '#8d949b'))
    B(lx, lz - d / 2 - 0.2, w * 0.86, 0.3, 0.2, h * 0.9, '#5f666d')
    B(lx, lz - d / 2 - 12, w, 22, 0.12, 0.08, CONC)
  }
  if (big) {
    for (let k = 0; k < 4; k++) hangar(-W / 2 + 70 + k * 80, apron1 + 30, 70, 56, 22)
    const hp = P(-W / 2 + 110, apron1 - 20)
    plane(L, hp.x, y + 0.2, hp.z, p.ry, 0.9, air())
    // Carga: depósito, contenedores y un carguero
    S(W / 2 - 110, apron1 + 30, 150, 60, 0.1, 15, '#c7c2b8')
    B(W / 2 - 110, apron1 + 30, 152, 62, 15.1, 0.8, '#9c968c')
    const cc = ['#c0392b', '#1f618d', '#239b56', '#d68910', '#7d3c98', '#5d6d7e']
    for (let r = 0; r < 3; r++) for (let c = 0; c < 10; c++) if (rnd() < 0.8) B(W / 2 - 180 + c * 7, apron1 - 10 - r * 4, 6, 2.5, 0.2 + (rnd() < 0.3 ? 2.6 : 0), 2.6, pick(rnd, cc))
    const cp = P(W / 2 - 110, apron1 - 45)
    plane(L, cp.x, y + 0.2, cp.z, p.ry + Math.PI, 1.35, '#5d4037')
    // Tanques de combustible
    for (let k = 0; k < 4; k++) {
      const q = P(W / 2 - 40 - (k % 2) * 26, D / 2 - 40 - Math.floor(k / 2) * 26)
      L.cyls.push({ ...q, y: y + 0.1, r: 10, h: 11, color: '#eceff1' })
      L.cyls.push({ ...q, y: y + 11.1, r: 10.2, h: 0.5, color: '#b0bec5' })
    }
    // Bomberos del aeropuerto (rojo y blanco) con autobombas
    S(-W * 0.36, apron0 - 30, 46, 22, 0.1, 9, '#eceae4')
    B(-W * 0.36, apron0 - 30, 47, 23, 9.1, 1.2, '#c62828')
    for (let k = 0; k < 3; k++) B(-W * 0.36 - 15 + k * 15, apron0 - 30 + 16, 4, 10, 0.2, 3.6, '#d32f2f')
    // Radar
    const rd = P(W * 0.42, r1z + 52 + 30)
    L.cyls.push({ ...rd, y: y + 0.1, r: 1.4, h: 18, color: '#d7d7d2' })
    L.cyls.push({ ...rd, y: y + 18, r: 6, h: 6, color: '#f5f5f2' })
    // Edificio de cocheras + playa de estacionamiento + calle de ascenso/descenso con alero
    const dz = termZ + td / 2 + 12
    B(0, dz, tw + 40, 16, 0.12, 0.08, '#4a4c50')
    for (let x = -tw / 2 - 16; x < tw / 2 + 16; x += 10) B(x, dz, 5, 0.4, 0.2, 0.02, WHITE)
    B(0, termZ + td / 2 + 7, tw, 12, th - 4, 0.6, '#e9edf0')
    const gz = dz + 40
    S(-tw * 0.25, gz, tw * 0.45, 50, 0.1, 15, '#b8b5ae')
    for (let k = 1; k <= 4; k++) B(-tw * 0.25, gz, tw * 0.45 + 0.4, 50.4, k * 3.6, 0.5, '#8f8b84')
    const lotX = tw * 0.25
    B(lotX, gz, tw * 0.45, 56, 0.12, 0.08, '#4a4c50')
    for (let x = lotX - tw * 0.2; x < lotX + tw * 0.2; x += 3.2)
      for (const zz of [-20, -8, 8, 20])
        if (rnd() < 0.7) {
          const q = P(x, gz + zz)
          const k = rnd()
          L.cars.push({ ...q, y: y + 0.2, ry: p.ry + (zz > 0 ? 0 : Math.PI), color: pick(rnd, CAR_COLORS), kind: k < 0.45 ? 'sedan' : k < 0.75 ? 'hatch' : 'suv', parked: true, air: true })
        }
  } else {
    const hn = kind === 'regional' ? 2 : 1
    for (let k = 0; k < hn; k++) hangar(-W / 2 + 50 + k * 60, apron1 + 10, kind === 'regional' ? 50 : 30, 36, kind === 'regional' ? 13 : 8)
    for (let k = 0; k < (kind === 'regional' ? 2 : 1); k++) {
      const q = P(W / 2 - 30 - k * 18, apron1 + 20)
      L.cyls.push({ ...q, y: y + 0.1, r: 6, h: 7, color: '#eceff1' })
    }
    const pz = termZ + td / 2 + 22
    B(0, pz, tw * 1.2, 30, 0.12, 0.08, '#4a4c50')
    for (let x = -tw * 0.55; x < tw * 0.55; x += 3.2)
      for (const zz of [-8, 8])
        if (rnd() < 0.65) {
          const q = P(x, pz + zz)
          const k = rnd()
          L.cars.push({ ...q, y: y + 0.2, ry: p.ry + (zz > 0 ? 0 : Math.PI), color: pick(rnd, CAR_COLORS), kind: k < 0.45 ? 'sedan' : k < 0.75 ? 'hatch' : 'suv', parked: true, air: true })
        }
  }
  // Calle de acceso del portón a la calle de ascenso (las calles que lleguen al portón se unen ahí)
  {
    const roadZ = big ? termZ + td / 2 + 12 : termZ + td / 2 + 22
    B(0, (roadZ + D / 2) / 2, 14, D / 2 - roadZ, 0.12, 0.09, ASPH)
    for (let z = roadZ + 6; z < D / 2 - 3; z += 6) B(0, z, 0.2, 3, 0.22, 0.02, WHITE)
    // Se puede manejar: calle de acceso y calle de ascenso como calles de verdad (ocultas: el dibujo es el de arriba)
    const nid = (k) => 'air:' + id + ':' + k
    const yy = y + 0.21
    const node = (k, lx, lz) => ({ k: nid(k), ...P(lx, lz), y: yy })
    const Ng = node('g', 0, D / 2 + 2)
    const Nc = node('c', 0, roadZ)
    const Nl = node('l', -tw / 2 - 20, roadZ)
    const Nr = node('r', tw / 2 + 20, roadZ)
    for (const [A, Bn, half] of [[Ng, Nc, 7], [Nl, Nc, 7], [Nc, Nr, 7]])
      L.roads.push({ key: A.k + '|' + Bn.k, pts: [{ x: A.x, y: yy, z: A.z }, { x: Bn.x, y: yy, z: Bn.z }], half, hidden: true, a: A.k, b: Bn.k, air: true })
    // Parada de taxis (2/1/2027) a continuación de la calle de ascenso, del lado de la terminal
    // Luces y carteles (pedido 27/12: la calle y la playa estaban a oscuras y sin indicaciones)
    const lamp = (lx, lz) => L.lamps.push({ ...P(lx, lz), y: y + 0.1 })
    // Cartel con 2 postes detrás; mira a local +z (hacia quien llega desde el portón) salvo face = −1
    const sign = (lx, lz, text, w, h, bg, fg, top = 4.2, face = 1) => {
      for (const o of [-w * 0.35, w * 0.35]) {
        const q = P(lx + o, lz - face * 0.15)
        L.boxes.push({ ...q, y: y + 0.1, w: 0.12, d: 0.12, h: top - 0.1, ry: p.ry, color: '#7d8186' })
      }
      L.signs.push({ ...P(lx, lz + face * 0.05), y: y + top - h / 2, ry: p.ry + (face < 0 ? Math.PI : 0), w, h, text, bg, fg })
    }
    for (let z = roadZ + 14; z < D / 2 - 4; z += 24) for (const sx of [-1, 1]) lamp(sx * 10.4, z)
    for (let x = -tw / 2 - 16; x <= tw / 2 + 16; x += 24) {
      lamp(x, roadZ - 8.3)
      if (Math.abs(x) > 14) lamp(x, roadZ + 8.3)
    }
    if (big) {
      const gz = termZ + td / 2 + 12 + 40
      for (let x = tw * 0.25 - tw * 0.2; x <= tw * 0.25 + tw * 0.2; x += 26) for (const zz of [-14, 14, -27, 27]) lamp(x, gz + zz)
      sign(tw * 0.25, gz + 30, 'P  ESTACIONAMIENTO', 9, 1.6, '#1565c0', '#ffffff', 4.6)
      sign(-tw * 0.25, gz + 27, 'P  COCHERAS', 7, 1.4, '#1565c0', '#ffffff', 4.2)
    } else {
      const pz = termZ + td / 2 + 22
      for (let x = -tw * 0.55; x <= tw * 0.55; x += 24) for (const zz of [-14, 14]) lamp(x, pz + zz)
      sign(tw * 0.35, pz + 16, 'P  ESTACIONAMIENTO', 9, 1.6, '#1565c0', '#ffffff', 4.6)
    }
    // En la calle de acceso: hacia dónde ir
    sign(-12.5, D / 2 - 14, '↑ PARTIDAS · ARRIBOS', 8, 1.2, '#0b3d91', '#ffffff', 5.2)
    sign(-12.5, D / 2 - 14, '→ P ESTACIONAMIENTO', 8, 1.2, '#1565c0', '#ffffff', 3.9)
    sign(12.5, roadZ + 12, '← SALIDA', 5, 1.1, '#2e7d32', '#ffffff', 4.0, -1)
    // Veredas: frente de la terminal (donde están las puertas) y a los dos lados de la calle de acceso
    const fz = termZ + td / 2
    const sw = Math.max(3, Math.min(6, roadZ - 8 - fz))
    B(0, fz + sw / 2, tw + 40, sw, 0.1, 0.16, '#c9c3b8')
    for (const sx of [-1, 1]) B(sx * 8.6, (roadZ + 8 + D / 2) / 2, 3, D / 2 - roadZ - 8, 0.1, 0.16, '#c9c3b8')
    const wy = y + 0.3
    const W3 = (lx, lz) => ({ ...P(lx, lz), y: wy })
    ;(L.walkLinks ||= []).push([W3(-tw / 2 - 18, fz + sw / 2), W3(0, fz + sw / 2), W3(tw / 2 + 18, fz + sw / 2)])
    for (const sx of [-1, 1]) L.walkLinks.push([W3(sx * 8.6, fz + sw / 2), W3(sx * 8.6, roadZ + 8), W3(sx * 8.6, D / 2 + 1)])
    // Playas de estacionamiento (rectángulos locales) para que una pasarela que las cruce lleve senda
    const lots = big ? [{ x0: tw * 0.25 - tw * 0.225, x1: tw * 0.25 + tw * 0.225, z0: roadZ + 40 - 28, z1: roadZ + 40 + 28 }] : [{ x0: -tw * 0.6, x1: tw * 0.6, z0: termZ + td / 2 + 7, z1: termZ + td / 2 + 37 }]
    ;(L.airFronts ||= []).push({ p, W, D, roadZ, tw, lots, fz, sw, y, nodes: [Ng, Nl, Nc, Nr] })
  }
  // Manga de viento junto a la cabecera
  const ws = P(-W * 0.42, r1z + (big ? 40 : 22))
  L.cyls.push({ ...ws, y: y + 0.1, r: 0.12, h: 7, color: '#dcdcdc' })
  L.boxes.push({ ...P(-W * 0.42 + 1.6, r1z + (big ? 40 : 22)), y: y + 6.2, w: 3, d: 0.8, h: 0.8, ry: p.ry, color: '#ff6f00' })
  addPlaceMeta(L, id, p, T, W, D, big ? 70 : 30)
}

// ---------- Zoológico ----------
function animal(L, kind, x, y, z, ry, rnd) {
  const T = placeFrame({ x, z, ry })
  const B = (lx, lz, w, d, by, h, c) => L.boxes.push(T.box(lx, lz, w, d, y + by, h, c))
  const legs = (w, d, h, c, t = 0.25) => {
    for (const lx of [-w / 2 + t, w / 2 - t]) for (const lz of [-d / 2 + t, d / 2 - t]) B(lx, lz, t * 1.5, t * 1.5, 0, h, c)
  }
  if (kind === 'elefante') {
    const g = '#8e8f94'
    legs(2.2, 3.4, 1.5, g, 0.35)
    B(0, 0, 2.3, 3.6, 1.3, 2.1, g)
    B(0, 2.1, 1.5, 1.3, 2.0, 1.5, g)
    B(0, 2.85, 0.38, 0.38, 0.6, 1.8, '#7f8085')
    for (const sd of [-1, 1]) {
      B(sd * 0.95, 1.8, 0.15, 1.2, 1.9, 1.4, '#7f8085')
      B(sd * 0.45, 2.75, 0.14, 0.9, 1.9, 0.14, '#f3efe3')
    }
    B(0, -1.9, 0.12, 0.3, 1.4, 1.2, g)
  } else if (kind === 'jirafa') {
    const c = '#d9a441'
    legs(1.0, 2.1, 2.3, c, 0.14)
    B(0, 0, 1.05, 2.2, 2.2, 1.1, c)
    B(0, 0.9, 0.42, 0.42, 3.0, 2.8, c)
    B(0, 1.15, 0.45, 0.95, 5.7, 0.5, c)
    B(0, 1.0, 0.1, 0.1, 6.2, 0.35, '#5a3a1e')
    for (let k = 0; k < 6; k++) B(k % 2 ? 0.53 : -0.53, -0.8 + k * 0.32, 0.03, 0.28, 2.4 + (k % 3) * 0.25, 0.28, '#7a4a22')
  } else if (kind === 'cebra') {
    legs(0.8, 1.9, 0.95, '#f2f2f2', 0.12)
    B(0, 0, 0.82, 1.9, 0.9, 0.85, '#f2f2f2')
    for (let k = 0; k < 5; k++) B(0, -0.75 + k * 0.38, 0.86, 0.12, 0.88, 0.89, '#1b1b1b')
    B(0, 0.95, 0.32, 0.42, 1.25, 0.75, '#f2f2f2')
    B(0, 1.2, 0.34, 0.7, 1.75, 0.38, '#f2f2f2')
    B(0, 1.0, 0.08, 0.5, 1.95, 0.2, '#1b1b1b')
  } else if (kind === 'leon') {
    const c = '#c8964a'
    legs(0.9, 1.9, 0.75, c, 0.13)
    B(0, 0, 0.9, 1.9, 0.7, 0.85, c)
    B(0, 1.05, 1.05, 0.75, 0.75, 1.05, '#7a4a22')
    B(0, 1.5, 0.5, 0.3, 0.95, 0.5, c)
    B(0, -1.15, 0.12, 0.6, 1.1, 0.12, c)
  } else if (kind === 'pinguino') {
    B(0, 0, 0.42, 0.36, 0, 0.72, '#1d1f22')
    B(0, 0.17, 0.3, 0.06, 0.08, 0.52, '#f4f4f4')
    B(0, 0.22, 0.08, 0.12, 0.6, 0.06, '#f39c12')
  } else if (kind === 'oso') {
    const c = '#5a3d2b'
    legs(1.1, 2.0, 0.8, c, 0.18)
    B(0, 0, 1.2, 2.1, 0.75, 1.2, c)
    B(0, 1.25, 0.8, 0.8, 1.15, 0.75, c)
    B(0, 1.7, 0.35, 0.3, 1.25, 0.3, '#3a281c')
  }
}

function zoo(rnd, F, L) {
  const y = F.y
  L.boxes.push({ ...F.box(0, 1, 0, 1), h: 0.08, color: '#6b9a4e' })
  // Caminos
  L.boxes.push({ ...F.box(0.46, 0.54, 0, 1), y: y + 0.08, h: 0.06, color: '#d8c9a3' })
  L.boxes.push({ ...F.box(0, 1, 0.46, 0.54), y: y + 0.08, h: 0.06, color: '#d8c9a3' })
  // Cerco de madera alrededor
  const t = 0.6 / Math.min(F.lenU, F.lenV)
  for (const [u0, u1, v0, v1] of [[0, 0.42, 0, t], [0.58, 1, 0, t], [0, 1, 1 - t, 1], [0, t, 0, 1], [1 - t, 1, 0, 1]]) L.boxes.push({ ...F.box(u0, u1, v0, v1), y: y + 0.08, h: 1.8, color: '#6a5039' })
  // Portal de entrada con cartel
  for (const u of [0.42, 0.58]) {
    const b = F.box(u - 0.015, u + 0.015, 0, 0.04)
    L.boxes.push({ ...b, w: 1.2, d: 1.2, h: 6, color: '#7a5a3e' })
  }
  const g = F.box(0.42, 0.58, 0, 0.04)
  L.boxes.push({ ...g, y: y + 5.4, d: 1.2, h: 1.4, color: '#7a5a3e' })
  L.roofs.push({ ...g, y: y + 6.8, w: g.w + 2, d: 3, h: 2.2, color: '#3f6f3a' })
  const gp = F.P(0.5, 0)
  L.signs.push({ x: gp.x, y: y + 5.6, z: gp.z, ry: g.ry + Math.PI / 2, w: Math.min(g.w * 0.9, 12), h: 1.2, text: 'ZOOLÓGICO', bg: '#2e5d34', fg: '#fff3c4' })
  // Recintos: sabana, elefantes, leones, pingüinos
  const R = [
    { u: [0.06, 0.42], v: [0.06, 0.42], ground: '#d8c27a', animals: ['jirafa', 'jirafa', 'cebra', 'cebra', 'cebra', 'cebra'] },
    { u: [0.58, 0.94], v: [0.06, 0.42], ground: '#a99a82', animals: ['elefante', 'elefante', 'elefante'], pond: true },
    { u: [0.06, 0.42], v: [0.58, 0.94], ground: '#c9a86a', animals: ['leon', 'leon', 'leon', 'oso'], rocks: true },
    { u: [0.58, 0.94], v: [0.58, 0.94], ground: '#dfe8ee', animals: Array(12).fill('pinguino'), pool: true },
  ]
  for (const r of R) {
    const b = F.box(r.u[0], r.u[1], r.v[0], r.v[1])
    L.boxes.push({ ...b, y: y + 0.08, h: 0.1, color: r.ground })
    const tu = 0.25 / F.lenU
    const tv = 0.25 / F.lenV
    for (const [u0, u1, v0, v1] of [[r.u[0], r.u[1], r.v[0], r.v[0] + tv], [r.u[0], r.u[1], r.v[1] - tv, r.v[1]], [r.u[0], r.u[0] + tu, r.v[0], r.v[1]], [r.u[1] - tu, r.u[1], r.v[0], r.v[1]]])
      L.boxes.push({ ...F.box(u0, u1, v0, v1), y: y + 0.08, h: 1.3, color: '#5f6b5a' })
    const mu = (r.u[0] + r.u[1]) / 2
    const mv = (r.v[0] + r.v[1]) / 2
    if (r.pond || r.pool) L.boxes.push({ ...F.box(mu - 0.08, mu + 0.12, mv - 0.08, mv + 0.12), y: y + 0.1, h: 0.12, color: '#4f9cc4' })
    if (r.pool) L.boxes.push({ ...F.box(mu - 0.02, mu + 0.06, mv - 0.02, mv + 0.06), y: y + 0.1, h: 0.5, color: '#f4f6f8' })
    if (r.rocks) for (let k = 0; k < 4; k++) {
      const q = F.P(range(rnd, r.u[0] + 0.05, r.u[1] - 0.05), range(rnd, r.v[0] + 0.05, r.v[1] - 0.05))
      L.boxes.push({ ...q, y: y + 0.1, w: range(rnd, 2, 4), d: range(rnd, 2, 4), h: range(rnd, 0.8, 2.2), ry: rnd() * 3, color: '#8d8579' })
    }
    for (const a of r.animals) {
      let q
      if (a === 'pinguino') q = F.P(range(rnd, mu - 0.01, mu + 0.05), range(rnd, mv - 0.01, mv + 0.05))
      else q = F.P(range(rnd, r.u[0] + 0.06, r.u[1] - 0.06), range(rnd, r.v[0] + 0.06, r.v[1] - 0.06))
      animal(L, a, q.x, y + (a === 'pinguino' ? 0.6 : 0.18), q.z, rnd() * Math.PI * 2, rnd)
    }
    for (let k = 0; k < 3; k++) tree(rnd, L, F.P(range(rnd, r.u[0] + 0.03, r.u[1] - 0.03), range(rnd, r.v[0] + 0.03, r.v[1] - 0.03)), y, range(rnd, 0.7, 1.1))
  }
  // Árboles y bancos sobre los caminos, y un kiosco en el centro
  for (let k = 0; k < 10; k++) tree(rnd, L, F.P(range(rnd, 0.43, 0.57), range(rnd, 0.06, 0.94)), y, range(rnd, 0.6, 0.9))
  const c = F.box(0.47, 0.53, 0.47, 0.53)
  L.shops.push({ ...c, y: y + 0.1, w: 5, d: 5, h: 3.2, color: '#e8d7b5' })
  L.roofs.push({ ...c, y: y + 3.3, w: 6.4, d: 6.4, h: 2, color: '#b0442f' })
}

const GENERATORS = {
  carcel: prison,
  zoologico: zoo,
  industria(rnd, F, L, block) {
    const mark = industryMark(L)
    yard(F, L)
    const v = block.variant || 'mezcla'
    const kind = v === 'mezcla' ? pick(rnd, Object.keys(INDUSTRY)) : v
    INDUSTRY[kind](rnd, F, L)
    industrySmoke(rnd, L, mark)
    const inFront = industryFront(rnd, F, L, mark)
    industryDetail(rnd, L, mark)
    industryLights(rnd, F, L, mark, inFront)
  },

  parqueIndustrial(rnd, F, L) {
    const mark = industryMark(L)
    GENERATORS.__parqueIndustrial(rnd, F, L)
    industrySmoke(rnd, L, mark)
    const inFront = industryFront(rnd, F, L, mark)
    industryDetail(rnd, L, mark)
    industryLights(rnd, F, L, mark, inFront)
  },

  __parqueIndustrial(rnd, F, L) {
    yard(F, L, '#5f6266')
    // Cerco
    for (const [u0, u1, v0, v1] of [[0, 1, 0, 0.01], [0, 1, 0.99, 1], [0, 0.01, 0, 1], [0.99, 1, 0, 1]]) L.boxes.push({ ...F.box(u0, u1, v0, v1), h: 2, color: '#8a8f94' })
    // Naves en cuadrícula con calle interna
    const cells = [[0.05, 0.46, 0.06, 0.44], [0.54, 0.95, 0.06, 0.44], [0.05, 0.46, 0.56, 0.94], [0.54, 0.95, 0.56, 0.94]]
    for (const [u0, u1, v0, v1] of cells) {
      if (rnd() < 0.15) continue
      const box = F.box(u0, u1, v0, v1, 0.9)
      const h = range(rnd, 8, 13)
      L.boxes.push({ ...box, h, color: pick(rnd, SHED) })
      L.boxes.push({ ...box, y: box.y + h, w: box.w * 1.02, d: box.d * 1.02, h: 0.5, color: pick(rnd, ['#1565c0', '#2e7d32', '#c62828', '#78909c']) })
      const front = v0 < 0.5 ? box.d / 2 : -box.d / 2
      for (let ox = -box.w / 2 + 3; ox < box.w / 2 - 2; ox += 5) L.boxes.push({ ...shift(box, ox, front), w: 3, d: 0.3, h: 4.5, color: '#37474f' })
    }
    const mid = F.box(0.05, 0.95, 0.47, 0.53)
    for (let k = 0; k < 4; k++) if (rnd() < 0.8) truck(rnd, L, { ...mid, ry: mid.ry + Math.PI / 2 }, 0, range(rnd, -mid.w / 3, mid.w / 3))
    // Tanque de agua elevado
    const t = F.P(0.5, 0.5)
    for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) L.boxes.push({ x: t.x + dx, y: F.y, z: t.z + dz, w: 0.4, d: 0.4, h: 16, ry: 0, color: '#607d8b' })
    L.cyls.push({ x: t.x, y: F.y + 16, z: t.z, r: 3.2, h: 4.5, color: '#90a4ae' })
    for (let k = 0; k < 10; k++) tree(rnd, L, F.P(range(rnd, 0.02, 0.98), rnd() < 0.5 ? 0.03 : 0.97), F.y, range(rnd, 0.7, 1))
  },

  casas(rnd, F, L, block) {
    const v = block.variant || 'clasica'
    if (v === 'adosadas') return adosadas(rnd, F, L)
    const target = v === 'chalets' ? 18 : v === 'modernas' ? 13 : 11
    const nu = lots(F.lenU, target)
    const nv = lots(F.lenV, target)
    for (let a = 0; a < nu; a++) {
      for (let b = 0; b < nv; b++) {
        const kind = v === 'mezcla' ? pick(rnd, ['clasica', 'clasica', 'modernas', 'chalets']) : v
        HOUSE[kind](rnd, F, L, a / nu, (a + 1) / nu, b / nv, (b + 1) / nv)
      }
    }
  },

  edificios(rnd, F, L, block) {
    const v = block.variant || 'clasicos'
    const kind = v === 'mezcla' ? pick(rnd, Object.keys(BUILDINGS)) : v
    BUILDINGS[kind](rnd, F, L, block)
  },

  comercios(rnd, F, L, block) {
    const v = block.variant || 'locales'
    const kind = v === 'mezcla' ? pick(rnd, ['locales', 'locales', 'galeria', 'mercado']) : v
    SHOPS[kind](rnd, F, L)
  },

  hospital(rnd, F, L) {
    const main = F.box(0.08, 0.62, 0.08, 0.5)
    L.towers.push({ ...main, h: 30, color: '#eef0f2' })
    L.towers.push({ ...F.box(0.08, 0.92, 0.55, 0.78), h: 12, color: '#dfe6ea' })
    const roof = { ...main, y: main.y + 30 }
    L.boxes.push({ ...roof, w: 9, d: 2.6, h: 0.6, color: '#d62828' })
    L.boxes.push({ ...roof, w: 2.6, d: 9, h: 0.6, color: '#d62828' })
    // Helipuerto con H
    const hp = F.box(0.68, 0.92, 0.08, 0.46)
    const s = Math.min(hp.w, hp.d) * 0.9
    L.boxes.push({ ...hp, w: s, d: s, h: 0.15, color: '#5a5f66' })
    const y = hp.y + 0.15
    L.boxes.push({ ...shift(hp, -2, 0), y, w: 0.8, d: 5, h: 0.03, color: '#ffffff' })
    L.boxes.push({ ...shift(hp, 2, 0), y, w: 0.8, d: 5, h: 0.03, color: '#ffffff' })
    L.boxes.push({ ...hp, y, w: 4, d: 0.8, h: 0.03, color: '#ffffff' })
    // Ambulancias en la entrada
    for (const u of [0.25, 0.4]) {
      const p = F.P(u, 0.53)
      L.boxes.push({ x: p.x, y: F.y, z: p.z, w: 2.2, d: 5.2, h: 2.4, ry: main.ry, color: '#ffffff' })
      L.boxes.push({ x: p.x, y: F.y + 2.4, z: p.z, w: 2.3, d: 0.6, h: 0.3, ry: main.ry, color: '#d62828' })
    }
    for (let k = 0; k < 8; k++) tree(rnd, L, F.P(range(rnd, 0.05, 0.95), range(rnd, 0.82, 0.96)), F.y, range(rnd, 0.7, 1.1))
  },

  parque(rnd, F, L, block) {
    if (block?.variant === 'praga' || block?.variant === 'pragaAmueblada' || GARDENS[block?.variant]) {
      // La manzana entera como plaza empedrada: marco rectangular a partir de las esquinas
      const c = F.P(0.5, 0.5)
      const a = F.P(0, 0.5)
      const b = F.P(1, 0.5)
      const w = len(a, b)
      const d = len(F.P(0.5, 0), F.P(0.5, 1))
      const ux = (b.x - a.x) / (w || 1)
      const uz = (b.z - a.z) / (w || 1)
      ;(GARDENS[block.variant] || pragueSquare)(rnd, { x: c.x, z: c.z, y: F.y - 0.3, w, d, ry: Math.atan2(-uz, ux), variant: block.variant }, L)
      return
    }
    // Senderos en cruz
    L.boxes.push({ ...F.box(0, 1, 0.47, 0.53), y: F.y, h: 0.06, color: '#d8c9a3' })
    L.boxes.push({ ...F.box(0.47, 0.53, 0, 1), y: F.y, h: 0.06, color: '#d8c9a3' })
    const count = Math.round(F.area / 70)
    for (let k = 0; k < count; k++) {
      const u = range(rnd, 0.05, 0.95)
      const v = range(rnd, 0.05, 0.95)
      if (Math.abs(u - 0.5) < 0.07 || Math.abs(v - 0.5) < 0.07) continue
      tree(rnd, L, F.P(u, v), F.y, range(rnd, 0.8, 1.5))
    }
  },

  colegio(rnd, F, L) {
    const color = pick(rnd, ['#e0b64f', '#c96a4a', '#d9a066'])
    L.towers.push({ ...F.box(0.06, 0.7, 0.06, 0.32), h: 10, color })
    L.towers.push({ ...F.box(0.06, 0.3, 0.32, 0.78), h: 10, color })
    // Cancha
    L.boxes.push({ ...F.box(0.42, 0.94, 0.45, 0.94), h: 0.1, color: '#c4553a' })
    L.boxes.push({ ...F.box(0.675, 0.685, 0.47, 0.92), y: F.y + 0.1, h: 0.02, color: '#ffffff' })
    // Mástil y bandera
    const p = F.P(0.85, 0.2)
    L.boxes.push({ x: p.x, y: F.y, z: p.z, w: 0.15, h: 9, d: 0.15, ry: 0, color: '#dddddd' })
    L.boxes.push({ x: p.x + 0.9, y: F.y + 7.6, z: p.z, w: 1.8, h: 1.2, d: 0.05, ry: 0, color: '#74acdf' })
    for (let k = 0; k < 6; k++) tree(rnd, L, F.P(range(rnd, 0.35, 0.95), range(rnd, 0.05, 0.38)), F.y, range(rnd, 0.7, 1.1))
  },

  universidad(rnd, F, L) {
    const color = pick(rnd, ['#d9cdb4', '#cbb994', '#b9a07a'])
    L.towers.push({ ...F.box(0.05, 0.95, 0.04, 0.22), h: 15, color })
    L.towers.push({ ...F.box(0.04, 0.22, 0.28, 0.82), h: 12, color })
    L.towers.push({ ...F.box(0.78, 0.96, 0.28, 0.82), h: 12, color })
    // Torre con reloj
    const t = F.box(0.44, 0.56, 0.82, 0.96)
    const s = Math.min(t.w, t.d)
    L.towers.push({ ...t, w: s, d: s, h: 30, color })
    L.roofs.push({ ...t, y: t.y + 30, w: s * 1.1, d: s * 1.1, h: 8, color: '#5b3a30' })
    // Patio con árboles
    for (let k = 0; k < 10; k++) {
      tree(rnd, L, F.P(0.32 + (k % 5) * 0.09, k < 5 ? 0.36 : 0.7), F.y, 0.9)
    }
  },
}
