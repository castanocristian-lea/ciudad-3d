import { sampleEdge, streetLines } from './model'

// Direcciones como en Buenos Aires: cada calle se numera por metros desde una de sus puntas
// (la de más al oeste; si empatan, la de más al norte). Impares a la izquierda, pares a la derecha.
// Se calcula a partir de la posición: cualquier cosa que esté sobre una calle tiene dirección.
const ROAD_HALF = { autopista: 13.5, autovia: 10.5, avenida: 10, bulevar: 14 }

function orderLine(doc, keys) {
  const adj = {}
  for (const k of keys) {
    const [a, b] = k.split('|')
    if (!doc.nodes[a] || !doc.nodes[b]) continue
    ;(adj[a] ||= []).push([b, k])
    ;(adj[b] ||= []).push([a, k])
  }
  const ids = Object.keys(adj)
  if (!ids.length) return null
  const ends = ids.filter((i) => adj[i].length === 1)
  const cand = ends.length ? ends : ids
  const N = doc.nodes
  cand.sort((u, v) => N[u].x - N[v].x || N[u].z - N[v].z)
  const pts = []
  const nodeAt = [] // [nodeId, distancia]
  const used = new Set()
  let cur = cand[0]
  let dist = 0
  nodeAt.push([cur, 0])
  while (true) {
    const next = (adj[cur] || []).find(([, k]) => !used.has(k))
    if (!next) break
    const [nb, k] = next
    used.add(k)
    const [a] = k.split('|')
    let seg = sampleEdge(doc, ...k.split('|'))
    if (a !== cur) seg = [...seg].reverse()
    for (let i = 0; i < seg.length; i++) {
      const p = seg[i]
      if (pts.length) {
        const q = pts[pts.length - 1]
        const d = Math.hypot(p.x - q.x, p.z - q.z)
        if (d < 0.01) continue
        dist += d
      }
      pts.push({ x: p.x, y: p.y, z: p.z, d: dist })
    }
    nodeAt.push([nb, dist])
    cur = nb
  }
  return pts.length > 1 ? { pts, nodeAt, length: dist } : null
}

export function addressBook(doc) {
  const { lines } = streetLines(doc)
  const streets = []
  const byNode = {}
  for (const ln of lines) {
    const o = orderLine(doc, ln.keys)
    if (!o) continue
    const s = { name: ln.name, kind: ln.kind, half: ROAD_HALF[ln.kind] || (doc.road || 12) / 2, ...o }
    streets.push(s)
    for (const [id, d] of o.nodeAt) (byNode[id] ||= []).push({ s, d })
  }
  // Esquinas: donde se cruzan dos calles distintas
  const corners = []
  for (const [id, list] of Object.entries(byNode)) {
    const names = [...new Set(list.map((l) => l.s.name))]
    if (names.length < 2) continue
    const n = doc.nodes[id]
    for (let i = 0; i < names.length; i++)
      for (let j = i + 1; j < names.length; j++) {
        const A = list.find((l) => l.s.name === names[i])
        const B = list.find((l) => l.s.name === names[j])
        corners.push({ id, a: names[i], b: names[j], na: num(A.d), nb: num(B.d), x: n.x, y: n.y + (n.lv || 0), z: n.z })
      }
  }
  return { streets, corners }
}

const num = (d) => Math.max(1, Math.round(d))

// Dirección de un punto: la calle más cercana (hasta 45 m) y el número según de qué lado está
export function addressOf(book, x, z) {
  let best = null
  for (const s of book.streets) {
    const P = s.pts
    for (let i = 0; i < P.length - 1; i++) {
      const A = P[i]
      const B = P[i + 1]
      const ex = B.x - A.x
      const ez = B.z - A.z
      const l2 = ex * ex + ez * ez || 1
      const t = Math.max(0, Math.min(1, ((x - A.x) * ex + (z - A.z) * ez) / l2))
      const px = A.x + ex * t
      const pz = A.z + ez * t
      const d = Math.hypot(x - px, z - pz)
      if (d > 45 || (best && d >= best.d)) continue
      const cross = ex * (z - A.z) - ez * (x - A.x)
      best = { d, s, along: A.d + (B.d - A.d) * t, left: cross < 0 }
    }
  }
  if (!best) return null
  let n = Math.max(1, Math.round(best.along))
  if (best.left !== (n % 2 === 1)) n += 1
  return { street: best.s.name, number: n, text: `${best.s.name} ${n}` }
}

// Punto de una dirección (sobre la vereda que corresponde)
export function locate(s, number) {
  const P = s.pts
  const d = Math.max(0, Math.min(s.length, number))
  let i = 0
  while (i < P.length - 2 && P[i + 1].d < d) i++
  const A = P[i]
  const B = P[i + 1]
  const t = B.d > A.d ? (d - A.d) / (B.d - A.d) : 0
  const ex = B.x - A.x
  const ez = B.z - A.z
  const l = Math.hypot(ex, ez) || 1
  // izquierda = (ez, -ex) normalizado según la convención de addressOf
  const side = number % 2 === 1 ? 1 : -1
  const off = s.half + 5
  return { x: A.x + ex * t + (ez / l) * off * side, y: A.y + (B.y - A.y) * t, z: A.z + ez * t + (-ex / l) * off * side }
}

// Cruce entre dos calles aunque no compartan esquina (se cruzan en el dibujo o pasan muy cerca)
export function crossing(A, B) {
  let best = null
  for (let i = 0; i < A.pts.length - 1; i++) {
    const p = A.pts[i]
    const p2 = A.pts[i + 1]
    for (let j = 0; j < B.pts.length - 1; j++) {
      const q = B.pts[j]
      const q2 = B.pts[j + 1]
      const rx = p2.x - p.x
      const rz = p2.z - p.z
      const sx = q2.x - q.x
      const sz = q2.z - q.z
      const den = rx * sz - rz * sx
      if (Math.abs(den) > 1e-6) {
        const t = ((q.x - p.x) * sz - (q.z - p.z) * sx) / den
        const u = ((q.x - p.x) * rz - (q.z - p.z) * rx) / den
        if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return { x: p.x + rx * t, y: p.y + (p2.y - p.y) * t, z: p.z + rz * t, na: num(p.d + (p2.d - p.d) * t), gap: 0 }
      }
      // Si no se cortan: el par de extremos más cercano
      for (const [a, b] of [[p, q], [p, q2], [p2, q], [p2, q2]]) {
        const g = Math.hypot(a.x - b.x, a.z - b.z)
        if (!best || g < best.gap) best = { x: (a.x + b.x) / 2, y: a.y, z: (a.z + b.z) / 2, na: num(a.d), gap: g }
      }
    }
  }
  return best && best.gap < 40 ? best : null
}
