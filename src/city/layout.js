// Convierte los datos editables en listas de cosas para dibujar.
import { mulberry32, pick, range } from './random'
import { deriveEdges, heightAt, sampleEdge } from './model'
import { ERA_USES, PLACES, SIDEWALK_H, SIDEWALK_W, WATER_Y } from './constants'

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
const CAR_COLORS = ['#c0392b', '#2c3e50', '#ecf0f1', '#7f8c8d', '#2980b9', '#f1c40f', '#27ae60', '#111111']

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
function inset(pts, d) {
  const n = pts.length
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

export function buildLayout(doc) {
  const L = {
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
    signs: [],
    hits: [],
    labels: [],
  }
  const half = doc.road / 2

  // Calles (de manzanas y sueltas) y puentes
  const ends = []
  for (const e of deriveEdges(doc).values()) {
    let pts = sampleEdge(doc, e.a, e.b)
    if (e.bridge) pts = bridgeProfile(pts, L, half, e.bridge === true ? 'arco' : e.bridge)
    L.roads.push({ key: e.key, pts, bridge: !!e.bridge })
    addDashes(L.dashes, pts, half + 5.5)
    if (!e.bridge) ends.push({ node: e.a, p: pts[0], q: pts[1] }, { node: e.b, p: pts[pts.length - 1], q: pts[pts.length - 2] })
    if (!e.inBlock && !e.bridge) addStreetLamps(L.lamps, pts, half + 0.8)
  }
  for (const n of Object.values(doc.nodes)) L.discs.push({ x: n.x, y: n.y, z: n.z, r: half })
  addCrossings(L, ends, half)

  // Manzanas
  for (const [id, block] of Object.entries(doc.blocks)) {
    const { ring, corners } = blockRing(doc, block)
    const top = block.n.reduce((s, n) => s + doc.nodes[n].y, 0) / 4 + SIDEWALK_H
    const slab = inset(ring, half)
    const innerRing = inset(ring, half + SIDEWALK_W)
    const C = corners.map((i) => innerRing[i])
    L.slabs.push({
      id,
      top,
      ring: slab,
      patch: PATCH_COLORS[block.use] ? { ring: innerRing, color: PATCH_COLORS[block.use] } : null,
      sig: `${block.use}|${top.toFixed(2)}|${slab.map((p) => `${p.x.toFixed(1)},${p.z.toFixed(1)}`).join(';')}`,
    })
    addLamps(L.lamps, inset(ring, half + 0.8), top)
    const rnd = mulberry32(block.seed)
    const F = makeFrame(C, top)
    const mark = LISTS.map((k) => L[k].length)
    GENERATORS[block.use]?.(rnd, F, L, block)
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
    const free = (it) => !prints.some((f) => inRect(f, it.x, it.z))
    for (const k of [...LISTS, 'trees']) L[k] = L[k].filter(free)
  }
  for (const [id, p] of places) {
    const rnd = mulberry32(p.seed)
    if (p.type === 'parque') freePark(rnd, p, L, id)
    else if (p.type === 'bosque' || p.type === 'selva') forest(rnd, p, L, id, doc.terrain)
    else if (p.type === 'supermercado') supermarket(rnd, p, L, id)
    else if (STATIONS[p.type]) station(rnd, p, L, id)
    else shopPlace(rnd, p, L, id)
  }
  addCars(L, doc)
  return L
}

const LISTS = ['towers', 'shops', 'houses', 'roofs', 'boxes', 'cyls']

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
}

function bridgeProfile(pts, L, half, style) {
  const S = BRIDGE[style] || BRIDGE.arco
  const p = densify(pts, 3)
  const acc = [0]
  for (let i = 1; i < p.length; i++) acc.push(acc[i - 1] + len(p[i - 1], p[i]))
  const total = acc[acc.length - 1] || 1
  const rise = S.rise(total)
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
      const w = style === 'piedra' ? half * 2 + 1.5 : S.pierW
      L.boxes.push({ x: q.x, y: -14, z: q.z, w, d: S.pierW, h: q.y - 1.2 + 14, ry: q.ry, color: S.color })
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
  const rh = style === 'piedra' ? 1.2 : 1.1
  const rw = style === 'piedra' ? 0.6 : 0.3
  for (let i = 0; i < out.length - 1; i++) {
    const a = out[i]
    const b = out[i + 1]
    const dx = b.x - a.x
    const dz = b.z - a.z
    const l = Math.hypot(dx, dz) || 1
    for (const s of [-1, 1]) {
      L.boxes.push({
        x: (a.x + b.x) / 2 + (-dz / l) * (half + 0.15) * s,
        y: Math.min(a.y, b.y) + 0.04,
        z: (a.z + b.z) / 2 + (dx / l) * (half + 0.15) * s,
        w: rw,
        d: l + 0.05,
        h: rh + Math.abs(a.y - b.y),
        ry: Math.atan2(dx, dz),
        color: S.rail,
      })
    }
  }
  return out
}

// Senda peatonal en cada calle que llega a un cruce; semáforos en cruces grandes
function addCrossings(L, ends, half) {
  const deg = {}
  for (const e of ends) deg[e.node] = (deg[e.node] || 0) + 1
  for (const { node, p, q } of ends) {
    if (!q || deg[node] < 3) continue
    let dx = q.x - p.x
    let dz = q.z - p.z
    const l = Math.hypot(dx, dz) || 1
    if (l < half * 2 + 8) continue
    dx /= l
    dz /= l
    const rx = dz
    const rz = -dx
    const ry = Math.atan2(dx, dz)
    const at = half + 2.6
    const y = p.y + 0.05
    for (let o = -half + 0.7; o <= half - 0.6; o += 1.1) {
      L.boxes.push({ x: p.x + dx * at + rx * o, y, z: p.z + dz * at + rz * o, w: 0.55, d: 3.2, h: 0.03, ry, color: '#f2f0e8' })
    }
    // Línea de frenado del lado que llega al cruce
    L.boxes.push({ x: p.x + dx * (at + 2.2) + rx * half * 0.5, y, z: p.z + dz * (at + 2.2) + rz * half * 0.5, w: half - 0.4, d: 0.35, h: 0.03, ry, color: '#f2f0e8' })
    if (deg[node] >= 4) {
      // Semáforo en la esquina derecha de quien llega
      const sx = p.x + dx * (half + 0.8) + rx * (half + 1.2)
      const sz = p.z + dz * (half + 0.8) + rz * (half + 1.2)
      const sy = p.y + SIDEWALK_H
      L.boxes.push({ x: sx, y: sy, z: sz, w: 0.16, d: 0.16, h: 4.6, ry, color: '#2b2e33' })
      L.boxes.push({ x: sx - rx * 1.6, y: sy + 4.4, z: sz - rz * 1.6, w: 3.4, d: 0.12, h: 0.12, ry: ry + Math.PI / 2, color: '#2b2e33' })
      const hx = sx - rx * 2.9
      const hz = sz - rz * 2.9
      L.boxes.push({ x: hx, y: sy + 3.2, z: hz, w: 0.45, d: 0.35, h: 1.25, ry, color: '#1f2226' })
      ;['#e53935', '#fbc02d', '#43a047'].forEach((c, i) => {
        L.boxes.push({ x: hx + dx * 0.2, y: sy + 4.1 - i * 0.38, z: hz + dz * 0.2, w: 0.24, d: 0.06, h: 0.24, ry, color: c })
      })
    }
  }
}

// Autos en las calles (siempre los mismos para cada calle)
function addCars(L, doc) {
  const half = doc.road / 2
  for (const r of L.roads) {
    let h = 0
    for (const ch of r.key) h = (h * 31 + ch.charCodeAt(0)) | 0
    const rnd = mulberry32(h)
    const pts = r.pts
    const acc = [0]
    for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + len(pts[i - 1], pts[i]))
    const total = acc[acc.length - 1]
    for (let d = half + 8; d < total - half - 8; d += range(rnd, 9, 22)) {
      if (rnd() < 0.45) continue
      const i = Math.max(1, acc.findIndex((a) => a >= d))
      const a = pts[i - 1]
      const b = pts[i]
      const l = len(a, b) || 1
      const t = (d - acc[i - 1]) / l
      const tx = (b.x - a.x) / l
      const tz = (b.z - a.z) / l
      const side = rnd() < 0.5 ? 1 : -1
      const x = a.x + (b.x - a.x) * t + -tz * half * 0.45 * side
      const z = a.z + (b.z - a.z) * t + tx * half * 0.45 * side
      const y = a.y + (b.y - a.y) * t + 0.05
      const ry = Math.atan2(tx, tz) + (side < 0 ? Math.PI : 0)
      L.boxes.push({ x, y: y + 0.25, z, w: 1.9, d: 4.4, h: 0.85, ry, color: pick(rnd, CAR_COLORS) })
      L.boxes.push({ x: x - Math.sin(ry) * 0.25, y: y + 1.1, z: z - Math.cos(ry) * 0.25, w: 1.7, d: 2.3, h: 0.65, ry, color: '#26303a' })
    }
  }
}

function addStreetLamps(lamps, pts, off) {
  let carry = 8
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
      for (const s of [-1, 1]) lamps.push({ x: x + nx * off * s, y, z: z + nz * off * s })
      d += 24
    }
    carry = d - l
  }
}

// ---------- Lugares sueltos ----------
// Marco local del lugar: x a lo ancho del frente, z hacia la calle (+z = frente)
function placeFrame(p) {
  const c = Math.cos(p.ry)
  const s = Math.sin(p.ry)
  const W = (lx, lz) => ({ x: p.x + lx * c + lz * s, z: p.z - lx * s + lz * c })
  const box = (lx, lz, w, d, y, h, color) => ({ ...W(lx, lz), y, w, d, h, ry: p.ry, color })
  return { W, box }
}

// Medida guardada en el lugar (o la de siempre, para lugares viejos)
function sizeOf(p) {
  const def = PLACES[p.type]
  return { w: p.w ?? def.w, d: p.d ?? def.d, h: p.h ?? def.h }
}

function footprint(p) {
  if (p.type === 'bosque' || p.type === 'selva') return null
  if (p.type === 'parque') return { x: p.x, z: p.z, ry: p.ry, w: p.w + 2, d: p.d + 2 }
  const { w, d } = sizeOf(p)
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
  mala: { text: 'MALÁ ARGENTA', facade: '#f7f5ef', awning: '#74acdf', bg: '#74acdf', fg: '#ffffff', sun: true, tables: 3 },
  kiosco: { text: 'KIOSCO', facade: '#ffe0b2', awning: '#ff9800', bg: '#ff9800', fg: '#ffffff' },
  farmacia: { text: 'FARMACIA', facade: '#ffffff', awning: '#2e7d32', bg: '#2e7d32', fg: '#ffffff', cross: true },
  parrilla: { text: 'PARRILLA', facade: '#8a5a3c', awning: '#3b2a20', bg: '#2b1d14', fg: '#f4a261', tables: 3, chimney: true },
  pizzeria: { text: 'PIZZERÍA', facade: '#f1e3c8', awning: '#c0392b', bg: '#1e7a3c', fg: '#ffffff', tables: 2 },
  cafe: { text: 'CAFÉ', facade: '#e9dcc9', awning: '#6b4f3a', bg: '#3e2c23', fg: '#f3e9dc', tables: 3, umbrellas: true },
  sushi: { text: 'SUSHI', facade: '#2b2b2b', awning: '#b22222', bg: '#111111', fg: '#ff4d4d', tables: 1 },
  hamburguesas: { text: 'BURGERS', facade: '#c62828', awning: '#ffc107', bg: '#ffc107', fg: '#c62828', tables: 2 },
  heladeria: { text: 'HELADOS', facade: '#fde2e4', awning: '#a2d2ff', bg: '#ffafcc', fg: '#ffffff', tables: 2, umbrellas: true },
}

function addPlaceMeta(L, id, p, T, w, d, h) {
  L.hits.push({ id, ...T.W(0, 0), y: p.y, w, d, h, ry: p.ry })
  if (p.name) L.labels.push({ id, text: p.name, ...T.W(0, 0), y: p.y + h + 5 })
}

function shopPlace(rnd, p, L, id) {
  const st = SHOP_STYLES[p.type === 'restaurante' ? p.variant || 'parrilla' : p.type]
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
    const pz = d / 2 - park / 2
    L.boxes.push(T.box(0, pz, w, park, y, 0.06, '#4a4d52'))
    for (let lz = -park / 2 + 4; lz < park / 2 - 2; lz += 8) {
      for (let lx = -w / 2 + 2; lx < w / 2 - 1; lx += 3) {
        L.boxes.push(T.box(lx - 1.5, pz + lz, 0.12, 5, y + 0.06, 0.02, '#ffffff'))
        if (rnd() < 0.6) L.boxes.push(T.box(lx, pz + lz, 1.9, 4.3, y + 0.06, 1.4, pick(rnd, CAR_COLORS)))
      }
    }
  }
  addPlaceMeta(L, id, p, T, w, d, h)
}

// ---------- Estaciones de transporte ----------
const BUS_COLORS = ['#f9a825', '#1e88e5', '#43a047', '#e53935']
const STATIONS = { tren: 1, subte: 1, colectivo: 1, tranvia: 1 }

function sign(L, T, p, lz, y, w, h, text, bg, fg = '#ffffff') {
  L.signs.push({ ...T.W(0, lz), y, ry: p.ry, w, h, text, bg, fg })
}

function station(rnd, p, L, id) {
  const { w, d, h } = sizeOf(p)
  const T = placeFrame(p)
  const y = p.y
  const big = (p.variant || 'central') === 'central'
  const B = (lx, lz, bw, bd, by, bh, c, list = L.boxes) => list.push(T.box(lx, lz, bw, bd, by, bh, c))

  if (p.type === 'tren' && big) {
    const fd = Math.min(18, d * 0.4)
    const back = d - fd
    const bz = -d / 2 + back / 2
    B(0, d / 2 - fd / 2, w, fd, y, h, '#cdb89a', L.shops)
    B(0, d / 2 + 0.05, Math.min(10, w * 0.2), 0.3, y, 7, '#3a3a3a')
    sign(L, T, p, d / 2 + 0.2, y + h - 3, Math.min(w * 0.6, 26), 2.4, 'ESTACIÓN CENTRAL', '#1f3a5f')
    // Bóveda sobre los andenes
    for (let k = 0; k < 6; k++) B(0, bz, w * (1 - k * 0.15), back, y + 8 + k * 1.3, 1.3, k % 2 ? '#6b7b8c' : '#8fa1b3')
    for (const s of [-1, 1]) for (let lz = -back / 2 + 2; lz < back / 2; lz += 6) B((s * w) / 2 - s * 0.6, bz + lz, 0.8, 0.8, y, 8, '#55606b')
    for (let lx = -w / 2 + 5; lx < w / 2 - 3; lx += 7) {
      B(lx, bz, 3, back, y, 0.9, '#bdbdbd')
      for (const r of [-0.75, 0.75]) B(lx + 3.5 + r, bz - 3, 0.15, back + 6, y, 0.15, '#5a4a3a')
    }
    B(w / 2 - 5, d / 2 - 5, 6, 6, y, h + 14, '#bfa985')
    L.roofs.push({ ...T.W(w / 2 - 5, d / 2 - 5), y: y + h + 14, w: 6.5, d: 6.5, h: 5, ry: p.ry, color: '#3e4a59' })
  } else if (p.type === 'tren') {
    B(0, d / 2 - 4, w * 0.6, 7, y, h, '#d8c3a5', L.houses)
    L.roofs.push({ ...T.W(0, d / 2 - 4), y: y + h, w: w * 0.66, d: 7.6, h: 2.6, ry: p.ry, color: '#8d3b2f' })
    B(0, -d / 2 + 3, w, 4, y, 0.8, '#bdbdbd')
    for (const lx of [-w / 2 + 1, 0, w / 2 - 1]) B(lx, -d / 2 + 3, 0.3, 0.3, y, 3.4, '#5d4037')
    B(0, -d / 2 + 3, w, 4.4, y + 3.4, 0.25, '#795548')
    for (const r of [-0.75, 0.75]) B(0, -d / 2 + 0.6 + r, w + 30, 0.15, y, 0.15, '#5a4a3a')
    sign(L, T, p, d / 2 - 0.4, y + h - 1.2, Math.min(w * 0.5, 9), 1.1, 'ESTACIÓN', '#1f3a5f')
  } else if (p.type === 'subte' && big) {
    B(0, 0, w, d * 0.7, y, h, '#9fc5d8', L.shops)
    B(0, 0, w + 0.4, d * 0.7 + 0.4, y + h, 0.6, '#455a64')
    sign(L, T, p, d * 0.35 + 0.1, y + h - 1.6, Math.min(w * 0.6, 12), 1.6, 'METRO', '#c62828')
    B(w / 2 - 1, d / 2 - 0.5, 0.35, 0.35, y, 5, '#616161')
    L.signs.push({ ...T.W(w / 2 - 1, d / 2 - 0.3), y: y + 4.2, ry: p.ry, w: 1.4, h: 1.4, text: 'M', bg: '#c62828', fg: '#ffffff' })
  } else if (p.type === 'subte') {
    B(0, 0, w, d, y, 0.12, '#2b2b2b')
    for (const s of [-1, 1]) B((s * w) / 2, 0, 0.15, d, y, 1.1, '#9e9e9e')
    B(0, -d / 2, w, 0.15, y, 1.1, '#9e9e9e')
    B(w / 2 + 0.4, d / 2 - 0.2, 0.2, 0.2, y, 3.2, '#616161')
    L.signs.push({ ...T.W(w / 2 + 0.4, d / 2), y: y + 2.4, ry: p.ry, w: 1, h: 1, text: 'M', bg: '#c62828', fg: '#ffffff' })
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
    sign(L, T, p, d * 0.4 + 0.1, y + 5.6, Math.min(w * 0.5, 14), 1.4, 'TERMINAL', '#f9a825', '#212121')
  } else if (p.type === 'colectivo') {
    B(0, -d / 2 + 0.1, w, 0.1, y, 2.3, '#90caf9')
    B(0, 0, w + 0.3, d, y + 2.3, 0.15, '#455a64')
    for (const s of [-1, 1]) B((s * w) / 2, -d / 2 + 0.15, 0.15, 0.15, y, 2.3, '#455a64')
    B(0, -d / 2 + 0.5, w * 0.7, 0.45, y, 0.5, '#6d4c41')
    B(w / 2 + 0.6, d / 2, 0.15, 0.15, y, 3, '#616161')
    L.signs.push({ ...T.W(w / 2 + 0.6, d / 2 + 0.1), y: y + 2.2, ry: p.ry, w: 1.2, h: 0.8, text: 'BUS', bg: '#f9a825', fg: '#212121' })
  } else if (p.type === 'tranvia' && big) {
    B(0, -d * 0.15, w, d * 0.7, y, h, '#a1887f', L.shops)
    L.roofs.push({ ...T.W(0, -d * 0.15), y: y + h, w: w * 1.02, d: d * 0.72, h: 4, ry: p.ry, color: '#5d4037' })
    for (let k = 0; k < 3; k++) {
      const lx = -w / 3 + (k * w) / 3
      B(lx, d * 0.2 + 0.05, 5, 0.3, y, 6, '#3e2723')
      for (const r of [-0.72, 0.72]) B(lx + r, d * 0.35, 0.12, d * 0.32, y, 0.12, '#616161')
      if (rnd() < 0.8) {
        B(lx, d * 0.35, 2.4, 13, y + 0.2, 3, '#c62828')
        B(lx, d * 0.35, 2.45, 12, y + 1.6, 0.9, '#fafafa')
      }
    }
    sign(L, T, p, d * 0.2 + 0.2, y + h - 1.5, Math.min(w * 0.5, 14), 1.4, 'TRANVÍAS', '#c62828')
  } else {
    B(0, 0, w, d, y, 0.3, '#bdbdbd')
    B(0, -d / 2 + 0.3, w * 0.4, 0.1, y + 0.3, 2.2, '#90caf9')
    B(0, 0, w * 0.45, d, y + 2.5, 0.15, '#c62828')
    for (const s of [-1, 1]) B((s * w * 0.4) / 2, -d / 2 + 0.3, 0.15, 0.15, y + 0.3, 2.2, '#455a64')
    L.signs.push({ ...T.W(w / 2 - 0.5, d / 2 + 0.05), y: y + 2, ry: p.ry, w: 1.4, h: 0.8, text: 'TRAM', bg: '#c62828', fg: '#ffffff' })
  }
  addPlaceMeta(L, id, p, T, w, d, Math.max(h, 3))
}

function freePark(rnd, p, L, id) {
  const T = placeFrame(p)
  const y = p.y + 0.3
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

// Bosque o selva: árboles que siguen el terreno; no crecen en el agua
function forest(rnd, p, L, id, terrain) {
  const F = FOREST[p.type]
  const T = placeFrame(p)
  const count = Math.min(5000, Math.round((p.w * p.d) / F.per))
  for (let k = 0; k < count; k++) {
    const q = T.W(range(rnd, -0.5, 0.5) * p.w, range(rnd, -0.5, 0.5) * p.d)
    const y = heightAt(terrain, q.x, q.z)
    if (y < WATER_Y + 0.3) continue
    L.trees.push({ x: q.x, y, z: q.z, s: range(rnd, F.sMin, F.sMax), color: pick(rnd, F.colors), kind: p.type === 'selva' ? (rnd() < 0.3 ? 'palmera' : rnd() < 0.7 ? 'redondo' : 'copa') : rnd() < 0.55 ? 'conifera' : rnd() < 0.6 ? 'redondo' : 'alamo' })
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
    L.boxes.push({ ...F.box(0.06, 0.94, 0.66, 0.95), h: 0.06, color: '#4a4d52' })
    const n = Math.floor((F.lenU * 0.88) / 3)
    for (const v of [0.72, 0.89]) {
      for (let k = 0; k < n; k++) {
        if (rnd() > 0.65) continue
        const p = F.P(0.06 + ((k + 0.5) / n) * 0.88, v)
        L.boxes.push({ x: p.x, y: F.y + 0.06, z: p.z, w: 1.9, d: 4.3, h: 1.4, ry: main.ry, color: pick(rnd, CAR_COLORS) })
      }
    }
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

function yard(F, L, color = '#8c8c84') {
  L.boxes.push({ ...F.box(0, 1, 0, 1), h: 0.05, color })
}

function truck(rnd, L, b, ox, oz) {
  const t = shift(b, ox, oz)
  L.boxes.push({ ...shift(t, 0, 6.2), y: b.y, w: 2.5, d: 2.6, h: 3, color: pick(rnd, CAR_COLORS) })
  L.boxes.push({ ...t, y: b.y, w: 2.6, d: 10, h: 3.8, color: pick(rnd, ['#eeeeee', '#d0d0d0', '#b71c1c', '#1565c0']) })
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
}
const ERA_KEYS = Object.keys(ERA)

// Transforma lo que generó una manzana al estilo de una época
function applyEra(L, mark, block, rnd) {
  const era = block.era === 'mezcla' ? ERA_KEYS[Math.floor(rnd() * ERA_KEYS.length)] : block.era
  const E = ERA[era]
  if (!E) return
  const [iT, iS, iH, iR] = mark
  // Techos: se rehacen según la época
  L.roofs.length = iR
  for (const [k, i0] of [['towers', iT], ['shops', iS], ['houses', iH]]) {
    for (let j = i0; j < L[k].length; j++) {
      const it = L[k][j]
      if (it.w < 2.5 || it.d < 2.5) continue
      it.color = pick(rnd, E.colors)
      if (it.h > E.maxH) it.h = E.maxH * range(rnd, 0.75, 1)
      const top = it.y + it.h
      if (era === 'austro') {
        // Cornisa clara y techo de tejas
        L.boxes.push({ ...it, y: top - 0.9, w: it.w * 1.04, d: it.d * 1.04, h: 0.7, color: '#f6f1e6' })
        L.boxes.push({ ...it, y: it.y + 3.4, w: it.w * 1.02, d: it.d * 1.02, h: 0.35, color: '#f6f1e6' })
        L.roofs.push({ ...it, y: top, w: it.w * 1.06, d: it.d * 1.06, h: Math.max(2, Math.min(6, Math.min(it.w, it.d) * 0.4)), color: pick(rnd, RED_ROOFS) })
        if (it.h > 12 && rnd() < 0.15) L.roofs.push({ ...it, x: it.x, y: top + 3, w: 2.2, d: 2.2, h: 7, color: '#3f6f5a' })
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
function onFace(L, b, f, t, y, w, out, h, color, gap = 0) {
  const tx = f.nz
  const tz = -f.nx
  const k = f.half + gap + out / 2
  L.boxes.push({ x: b.x + f.nx * k + tx * t, y, z: b.z + f.nz * k + tz * t, w, d: out, h, ry: Math.atan2(f.nx, f.nz), color })
}

function detailBlock(L, mark, center, block, rnd) {
  const kinds = [['towers', mark[0]], ['shops', mark[1]], ['houses', mark[2]]]
  const ends = kinds.map(([k]) => L[k].length)
  const era = block.era || 'original'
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

      // Cornisa / remate en techos planos
      if (era !== 'ochenta') L.boxes.push({ ...b, y: top - 0.15, w: b.w + 0.5, d: b.d + 0.5, h: 0.45, color: shade(b.color, era === 'austro' ? 1.2 : 0.85) })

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

      // Balcones en edificios de departamentos
      if (k === 'towers' && b.h > 9 && b.h < 70 && block.use !== 'hospital' && block.use !== 'universidad' && block.use !== 'colegio' && rnd() < (era === 'actual' ? 0.8 : 0.6)) {
        const rail = era === 'actual' ? '#9fc3d6' : era === 'austro' ? '#2d3035' : pick(rnd, RAILS)
        const cont = era === 'actual' && rnd() < 0.5
        for (const f of [front, back].filter(Boolean)) {
          const cols = Math.max(1, Math.floor(f.width / 5.5))
          const bw = cont ? f.width - 1 : Math.min(3, f.width / cols - 1)
          let count = 0
          for (let y = b.y + 3.6; y < top - 2.5 && count < 60; y += 3.2) {
            for (let i = 0; i < (cont ? 1 : cols); i++) {
              const t = cont ? 0 : (i + 0.5) * (f.width / cols) - f.width / 2
              onFace(L, b, f, t, y, bw, 1.2, 0.18, shade(b.color, 0.9))
              onFace(L, b, f, t, y + 0.18, bw, 0.08, 0.95, rail, 1.12)
              count++
            }
          }
        }
      }
    }
  })
}

const GENERATORS = {
  industria(rnd, F, L, block) {
    yard(F, L)
    const v = block.variant || 'mezcla'
    const kind = v === 'mezcla' ? pick(rnd, Object.keys(INDUSTRY)) : v
    INDUSTRY[kind](rnd, F, L)
  },

  parqueIndustrial(rnd, F, L) {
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

  parque(rnd, F, L) {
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
