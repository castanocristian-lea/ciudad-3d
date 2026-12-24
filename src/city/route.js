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

// Calles que se cruzan (o una que termina sobre otra) sin compartir esquina: se cortan ahí y se unen
function connectCrossings(E) {
  const C = 20
  const cell = {}
  const segs = []
  E.forEach((e, ei) => {
    let acc = 0
    for (let i = 0; i < e.pts.length - 1; i++) {
      const A = e.pts[i]
      const B = e.pts[i + 1]
      const l = Math.hypot(B.x - A.x, B.z - A.z)
      const sg = { ei, A, B, acc, l, id: segs.length }
      segs.push(sg)
      for (let cx = Math.floor((Math.min(A.x, B.x) - 3) / C); cx <= Math.floor((Math.max(A.x, B.x) + 3) / C); cx++)
        for (let cz = Math.floor((Math.min(A.z, B.z) - 3) / C); cz <= Math.floor((Math.max(A.z, B.z) + 3) / C); cz++) (cell[cx + ',' + cz] ||= []).push(sg)
      acc += l
    }
  })
  const cuts = E.map(() => [])
  let vid = 0
  const seen = new Set()
  for (const list of Object.values(cell))
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const p = list[i]
        const q = list[j]
        if (p.ei === q.ei) continue
        const pk = p.id < q.id ? p.id + '|' + q.id : q.id + '|' + p.id
        if (seen.has(pk)) continue
        seen.add(pk)
        const e1 = E[p.ei]
        const e2 = E[q.ei]
        if (e1.a === e2.a || e1.a === e2.b || e1.b === e2.a || e1.b === e2.b) continue
        const rx = p.B.x - p.A.x, rz = p.B.z - p.A.z, sx = q.B.x - q.A.x, sz = q.B.z - q.A.z
        const den = rx * sz - rz * sx
        if (Math.abs(den) < 1e-9) continue
        const t = ((q.A.x - p.A.x) * sz - (q.A.z - p.A.z) * sx) / den
        const u = ((q.A.x - p.A.x) * rz - (q.A.z - p.A.z) * rx) / den
        if (t < -0.01 || t > 1.01 || u < -0.01 || u > 1.01) continue
        // Una pasa por arriba de la otra (elevada / bajo nivel): no es un cruce
        if (p.A.y !== undefined && q.A.y !== undefined) {
          const yp = p.A.y + (p.B.y - p.A.y) * t
          const yq = q.A.y + (q.B.y - q.A.y) * u
          if (Math.abs(yp - yq) > 3) continue
        }
        const n = 'x' + vid++
        cuts[p.ei].push({ at: p.acc + p.l * Math.max(0, Math.min(1, t)), n })
        cuts[q.ei].push({ at: q.acc + q.l * Math.max(0, Math.min(1, u)), n })
      }
  // Punta de una calle que queda cerca de otra (cruce en T sin nodo compartido)
  E.forEach((e, ei) => {
    for (const [n, P] of [[e.a, e.pts[0]], [e.b, e.pts[e.pts.length - 1]]]) {
      const list = cell[Math.floor(P.x / C) + ',' + Math.floor(P.z / C)] || []
      let best = null
      for (const sg of list) {
        const o = E[sg.ei]
        if (sg.ei === ei || o.a === n || o.b === n) continue
        const ex = sg.B.x - sg.A.x, ez = sg.B.z - sg.A.z
        const t = Math.max(0, Math.min(1, ((P.x - sg.A.x) * ex + (P.z - sg.A.z) * ez) / (sg.l * sg.l || 1)))
        const d = Math.hypot(P.x - sg.A.x - ex * t, P.z - sg.A.z - ez * t)
        if (d < 6 && (!best || d < best.d)) best = { d, ei: sg.ei, at: sg.acc + sg.l * t }
      }
      if (best) cuts[best.ei].push({ at: best.at, n })
    }
  })
  const out = []
  E.forEach((e, ei) => {
    const cs = cuts[ei].filter((c) => c.at > 0.5 && c.at < e.len - 0.5).sort((a, b) => a.at - b.at)
    if (!cs.length) return out.push(e)
    const marks = [{ at: 0, n: e.a }, ...cs, { at: e.len, n: e.b }]
    for (let i = 0; i < marks.length - 1; i++) {
      const m0 = marks[i]
      const m1 = marks[i + 1]
      if (m1.at - m0.at < 0.05 && m0.n !== m1.n) {
        // Dos cortes casi en el mismo punto: unirlos con un tramo cortito
        out.push({ ...e, key: e.key + '#' + i, a: m0.n, b: m1.n, pts: [e.pts[0], e.pts[0]].map(() => ({ ...cut(e.pts, m0.at, m0.at + 0.01)[0] })), len: 0.01 })
        continue
      }
      const pts = cut(e.pts, m0.at, m1.at)
      if (pts.length < 2) continue
      out.push({ ...e, key: e.key + '#' + i, a: m0.n, b: m1.n, pts, len: plen(pts) })
    }
  })
  // Manzanas sueltas o calles cortadas por pocos metros: unir cada esquina con la más cercana de otra red (hasta 22 m)
  const par = {}
  const f = (a) => (par[a] === undefined || par[a] === a ? (par[a] = a) : (par[a] = f(par[a])))
  for (const e of out) par[f(e.a)] = f(e.b)
  const pos = {}
  for (const e of out) {
    pos[e.a] ||= e.pts[0]
    pos[e.b] ||= e.pts[e.pts.length - 1]
  }
  const G = 22
  const grid = {}
  for (const [n, P] of Object.entries(pos)) (grid[Math.floor(P.x / G) + ',' + Math.floor(P.z / G)] ||= []).push(n)
  for (const [n, P] of Object.entries(pos)) {
    let best = null
    const gx = Math.floor(P.x / G)
    const gz = Math.floor(P.z / G)
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        for (const m of grid[gx + dx + ',' + (gz + dz)] || []) {
          if (f(m) === f(n)) continue
          const d = Math.hypot(pos[m].x - P.x, pos[m].z - P.z)
          if (d < G && (!best || d < best.d)) best = { d, m }
        }
    if (best) out.push({ key: 'link|' + n + '|' + best.m, a: n, b: best.m, pts: [P, pos[best.m]], len: best.d + 5, name: 'calle', link: true })
  }
  return out
}

export function findRoute(doc, book, from, to) {
  const { byKey, lines } = streetLines(doc)
  let E = []
  for (const e of deriveEdges(doc).values()) {
    if (e.rail) continue
    const pts = sampleEdge(doc, e.a, e.b)
    E.push({ ...e, pts, len: plen(pts), name: lines[byKey[e.key]]?.name || 'calle' })
  }
  if (!E.length) return null
  E = connectCrossings(E)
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
    for (const c of chain) legs.push({ name: c.e.name, link: c.e.link, pts: c.fwd ? c.e.pts : [...c.e.pts].reverse() })
    legs.push({ name: g.e.name, pts: best.end === g.e.a ? cut(g.e.pts, 0, g.at) : cut(g.e.pts, g.e.len, g.at) })
  }
  // Juntar tramos de la misma calle y armar indicaciones
  const steps = []
  for (const lg of legs) {
    if (lg.link && steps.length) lg.name = steps[steps.length - 1].name
    const l = plen(lg.pts)
    if (l < 0.5 && steps.length) continue
    const last = steps[steps.length - 1]
    if (last && last.name === lg.name) {
      last.pts.push(...lg.pts.slice(1))
      last.len += l
    } else steps.push({ name: lg.name, pts: [...lg.pts], len: l })
  }
  // Tramos de pocos metros (cruces desparejos) no son una indicación: se suman al anterior
  for (let i = steps.length - 2; i >= 1; i--)
    if (steps[i].len < 12) {
      steps[i - 1].pts.push(...steps[i].pts.slice(1))
      steps[i - 1].len += steps[i].len
      steps.splice(i, 1)
    }
  for (let i = steps.length - 1; i >= 1; i--)
    if (steps[i].name === steps[i - 1].name) {
      steps[i - 1].pts.push(...steps[i].pts.slice(1))
      steps[i - 1].len += steps[i].len
      steps.splice(i, 1)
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
