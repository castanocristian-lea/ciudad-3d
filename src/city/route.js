import { deriveEdges, sampleEdge, streetLines } from './model'
import { addressOf } from './addresses'

// Cómo llegar: camino más corto por las calles (sin vías) entre dos puntos, con indicaciones paso a paso
const plen = (pts) => {
  let l = 0
  for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z)
  return l
}

function nearestEdge(E, x, z) {
  let best = null
  for (const e of E) {
    let acc = 0
    for (let i = 0; i < e.pts.length - 1; i++) {
      const A = e.pts[i]
      const B = e.pts[i + 1]
      const ex = B.x - A.x
      const ez = B.z - A.z
      const l = Math.hypot(ex, ez) || 1
      const t = Math.max(0, Math.min(1, ((x - A.x) * ex + (z - A.z) * ez) / (l * l)))
      const d = Math.hypot(x - A.x - ex * t, z - A.z - ez * t)
      if (!best || d < best.d) best = { d, e, at: acc + l * t, i, t }
      acc += l
    }
  }
  return best
}

// Parte de una arista entre dos distancias (en el sentido a→b), como lista de puntos
function cut(pts, d0, d1) {
  const out = []
  let acc = 0
  const lo = Math.min(d0, d1)
  const hi = Math.max(d0, d1)
  for (let i = 0; i < pts.length - 1; i++) {
    const A = pts[i]
    const B = pts[i + 1]
    const l = Math.hypot(B.x - A.x, B.z - A.z) || 1e-6
    const at = (d) => ({ x: A.x + ((B.x - A.x) * (d - acc)) / l, y: A.y + ((B.y - A.y) * (d - acc)) / l, z: A.z + ((B.z - A.z) * (d - acc)) / l })
    if (acc + l >= lo && acc <= hi) {
      if (!out.length) out.push(at(Math.max(lo, acc)))
      out.push(at(Math.min(hi, acc + l)))
    }
    acc += l
  }
  return d0 <= d1 ? out : out.reverse()
}

export function findRoute(doc, book, from, to) {
  const { byKey, lines } = streetLines(doc)
  const E = []
  for (const e of deriveEdges(doc).values()) {
    if (e.rail) continue
    const pts = sampleEdge(doc, e.a, e.b)
    E.push({ ...e, pts, len: plen(pts), name: lines[byKey[e.key]]?.name || 'calle' })
  }
  if (!E.length) return null
  const s = nearestEdge(E, from.x, from.z)
  const g = nearestEdge(E, to.x, to.z)
  if (!s || !g) return null
  const adj = {}
  for (const e of E) {
    ;(adj[e.a] ||= []).push({ n: e.b, e, fwd: true })
    ;(adj[e.b] ||= []).push({ n: e.a, e, fwd: false })
  }
  // Dijkstra desde las dos puntas de la cuadra de salida
  const dist = {}
  const prev = {}
  const todo = new Set()
  const seed = (n, d) => {
    if (dist[n] === undefined || d < dist[n]) {
      dist[n] = d
      prev[n] = null
      todo.add(n)
    }
  }
  seed(s.e.a, s.at)
  seed(s.e.b, s.e.len - s.at)
  while (todo.size) {
    let u = null
    for (const k of todo) if (u === null || dist[k] < dist[u]) u = k
    todo.delete(u)
    for (const { n, e, fwd } of adj[u] || []) {
      // Doblar cuesta un poco: prefiere seguir por la misma calle (menos zigzag)
      const pe = prev[u]?.e || (u === s.e.a || u === s.e.b ? s.e : null)
      const nd = dist[u] + e.len + (pe && pe.name !== e.name ? 35 : 0)
      if (dist[n] === undefined || nd < dist[n]) {
        dist[n] = nd
        prev[n] = { u, e, fwd }
        todo.add(n)
      }
    }
  }
  // Mismo tramo: directo
  let best = null
  if (s.e.key === g.e.key) best = { len: Math.abs(g.at - s.at), direct: true }
  for (const [n, extra] of [[g.e.a, g.at], [g.e.b, g.e.len - g.at]]) {
    if (dist[n] === undefined) continue
    const L = dist[n] + extra
    if (!best || L < best.len) best = { len: L, end: n }
  }
  if (!best) return null
  // Armar la lista de tramos
  const legs = []
  if (best.direct) legs.push({ name: s.e.name, pts: cut(s.e.pts, s.at, g.at) })
  else {
    const chain = []
    for (let n = best.end; prev[n]; n = prev[n].u) chain.unshift(prev[n])
    const startNode = chain.length ? chain[0].u : best.end
    legs.push({ name: s.e.name, pts: startNode === s.e.a ? cut(s.e.pts, s.at, 0) : cut(s.e.pts, s.at, s.e.len) })
    for (const c of chain) legs.push({ name: c.e.name, pts: c.fwd ? c.e.pts : [...c.e.pts].reverse() })
    legs.push({ name: g.e.name, pts: best.end === g.e.a ? cut(g.e.pts, 0, g.at) : cut(g.e.pts, g.e.len, g.at) })
  }
  // Juntar tramos de la misma calle y armar indicaciones
  const steps = []
  for (const lg of legs) {
    const l = plen(lg.pts)
    if (l < 0.5 && steps.length) continue
    const last = steps[steps.length - 1]
    if (last && last.name === lg.name) {
      last.pts.push(...lg.pts.slice(1))
      last.len += l
    } else steps.push({ name: lg.name, pts: [...lg.pts], len: l })
  }
  const dirOf = (a, b) => Math.atan2(b.x - a.x, b.z - a.z)
  const out = steps.map((st, i) => {
    const m = Math.round(st.len / 10) * 10 || Math.round(st.len)
    if (i === 0) return { icon: '⬆️', short: `seguí por ${st.name}`, text: `Salí por ${st.name}`, len: m, at: st.pts[0] }
    const prevSt = steps[i - 1]
    const p = prevSt.pts
    const a1 = dirOf(p[Math.max(0, p.length - 3)], p[p.length - 1])
    const a2 = dirOf(st.pts[0], st.pts[Math.min(st.pts.length - 1, 2)])
    let turn = a2 - a1
    turn = Math.atan2(Math.sin(turn), Math.cos(turn))
    // Con x hacia la derecha mirando al norte: ángulo positivo = a la izquierda
    const icon = Math.abs(turn) < 0.35 ? '⬆️' : Math.abs(turn) > 2.6 ? '↩️' : turn > 0 ? '⬅️' : '➡️'
    const word = Math.abs(turn) < 0.35 ? 'Seguí derecho' : Math.abs(turn) > 2.6 ? 'Pegá la vuelta' : turn > 0 ? 'Doblá a la izquierda' : 'Doblá a la derecha'
    return { icon, short: `${word.toLowerCase()} por ${st.name}`, text: `${word} por ${st.name}`, sub: `En la esquina de ${prevSt.name} y ${st.name}`, len: m, at: st.pts[0] }
  })
  const pts = []
  steps.forEach((s2, i) => {
    out[i].i = Math.max(0, pts.length - (i ? 1 : 0))
    pts.push(...(i ? s2.pts.slice(1) : s2.pts))
  })
  const fromAddr = addressOf(book, from.x, from.z)
  return { pts, steps: out, total: plen(pts), from: fromAddr?.text }
}
