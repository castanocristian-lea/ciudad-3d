// Datos editables de una ciudad.
// - nodes: esquinas (cruces de calles) { x, y, z }
// - blocks: manzanas, cada una con sus 4 esquinas en orden { n: [a, b, c, d], use, seed, dens }
// - curves: calles curvadas, clave "a|b" -> punto de control { x, z }
// - terrain: alturas del terreno (agua y montañas)
// Las calles no se guardan aparte: son los lados de las manzanas.
import { AUTOPISTAS, CITY_NAMES } from './streetNames'
import { CELL, COSTA_W, DEFAULT_ROAD, PLACES, SEG, SIDEWALK_W, WATER_Y, WORLD, rowSpacing } from './constants'

export function emptyDoc() {
  return {
    v: 2,
    nextId: 1,
    road: DEFAULT_ROAD,
    nodes: {},
    blocks: {},
    curves: {},
    streets: {},
    places: {},
    terrain: new Float32Array((SEG + 1) * (SEG + 1)),
    terrainRev: 0,
  }
}

// Pone al día ciudades guardadas con versiones anteriores
// Rotondas hechas con una versión vieja: el anillo era una avenida entera (estacionamiento, doble amarilla, cantero).
// Se pasa al anillo nuevo: calzada de un solo sentido (antihorario) con su ancho, sin tipo de avenida.
// Vía de tranvía/tren a nivel que quedó justo debajo de una elevada que la reemplaza (se trazó encima):
// se saca la de abajo (vía suelta = se borra; carril = se le saca el carril), los cabos cortos que quedan
// sueltos también, y la esquina que queda en el medio de la elevada sube con ella.
function fixRailsUnderViaducts(doc) {
  const N = doc.nodes
  const S = doc.streets || {}
  const lanes = doc.lanes || {}
  const kindOf = (k, st) => st.rail || (lanes[k] === 'tranvia' || lanes[k] === 'tren' ? lanes[k] : null)
  const up = (k, st) => !!(st.lv || N[st.a]?.lv > 0 || N[st.b]?.lv > 0)
  const EL = []
  for (const [k, st] of Object.entries(S)) if (N[st.a] && N[st.b] && kindOf(k, st) && up(k, st)) EL.push({ k, st, kind: kindOf(k, st), A: N[st.a], B: N[st.b] })
  if (!EL.length) return doc
  const segD = (p, A, B) => {
    const dx = B.x - A.x
    const dz = B.z - A.z
    const t = Math.max(0, Math.min(1, ((p.x - A.x) * dx + (p.z - A.z) * dz) / (dx * dx + dz * dz || 1)))
    return Math.hypot(p.x - A.x - dx * t, p.z - A.z - dz * t)
  }
  const elNodes = new Set(EL.flatMap((e) => [e.st.a, e.st.b]))
  let streets = null
  let lanes2 = null
  const drop = (k, st) => {
    if (st.rail) {
      streets ||= { ...S }
      delete streets[k]
    } else {
      lanes2 ||= { ...lanes }
      delete lanes2[k]
    }
  }
  const gone = new Set()
  for (const [k, st] of Object.entries(S)) {
    const kind = kindOf(k, st)
    if (!kind || up(k, st) || !N[st.a] || !N[st.b]) continue
    if (EL.some((e) => e.kind === kind && e.k !== k && segD(N[st.a], e.A, e.B) < 9 && segD(N[st.b], e.A, e.B) < 9)) {
      drop(k, st)
      gone.add(k)
    }
  }
  // Calle a nivel que sale de la punta baja de una elevada y va justo debajo de ella (la elevada "aterriza" encima
  // de la calle que sobrevuela): esa calle sobra (quedaba asfalto debajo del viaducto y la rampa se rompía)
  const lowEnds = new Map()
  for (const e of EL) for (const [n, o] of [[e.st.a, e.B], [e.st.b, e.A]]) if (!(N[n]?.lv > 0)) lowEnds.set(n + '|' + e.k, { n, A: N[n], B: o, e })
  for (const [k, st] of Object.entries(S)) {
    if ((streets && !streets[k]) || st.rail || st.bridge || up(k, st) || !N[st.a] || !N[st.b]) continue
    for (const { n, A, B } of lowEnds.values()) {
      if (st.a !== n && st.b !== n) continue
      const far = N[st.a === n ? st.b : st.a]
      if (segD(far, A, B) < 9) {
        streets ||= { ...S }
        delete streets[k]
        gone.add(k)
        break
      }
    }
  }
  if (!gone.size) return doc
  const goneNodes = new Set([...gone].flatMap((k) => [S[k].a, S[k].b]))
  // Cabos sueltos que quedaron (≤ 40 m, a nivel, una punta sin otra vía)
  const live = () => Object.entries(streets || S).filter(([k, st]) => !gone.has(k) && kindOf(k, st))
  for (let pass = 0; pass < 3; pass++) {
    const deg = {}
    for (const [, st] of live()) for (const n of [st.a, st.b]) deg[n] = (deg[n] || 0) + 1
    let changed = false
    for (const [k, st] of live()) {
      if (up(k, st) || !N[st.a] || !N[st.b]) continue
      const L = Math.hypot(N[st.a].x - N[st.b].x, N[st.a].z - N[st.b].z)
      if (L > 40 || (deg[st.a] > 1 && deg[st.b] > 1)) continue
      if (![st.a, st.b].some((n) => goneNodes.has(n))) continue
      drop(k, st)
      gone.add(k)
      changed = true
    }
    if (!changed) break
  }
  // Calles que quedaron colgando (≤ 40 m) donde se sacó algo
  {
    const deg = {}
    for (const st of Object.values(streets || S)) for (const n of [st.a, st.b]) deg[n] = (deg[n] || 0) + 1
    for (const [k, st] of Object.entries(streets || S)) {
      if (st.rail || (lanes2 || lanes)[k] || !N[st.a] || !N[st.b]) continue
      const L = Math.hypot(N[st.a].x - N[st.b].x, N[st.a].z - N[st.b].z)
      const loose = [st.a, st.b].find((n) => deg[n] === 1 && goneNodes.has(n) && !Object.values(doc.blocks || {}).some((b) => b.n.includes(n)))
      if (L > 40 || !loose) continue
      streets ||= { ...S }
      delete streets[k]
      gone.add(k)
    }
  }
  // Esquina a nivel entre dos tramos elevados (y sin otra cosa) → sube
  let nodes = null
  const SS = streets || S
  const at = {}
  for (const [k, st] of Object.entries(SS)) for (const n of [st.a, st.b]) (at[n] ||= []).push([k, st])
  for (const n of elNodes) {
    if (!N[n] || N[n].lv > 0 || N[n].lot) continue
    const list = at[n] || []
    if (list.length !== 2 || !list.every(([k, st]) => kindOf(k, st) && up(k, st))) continue
    if (Object.values(doc.blocks || {}).some((b) => b.n.includes(n))) continue
    const lv = Math.max(...list.map(([, st]) => Math.max(N[st.a]?.lv || 0, N[st.b]?.lv || 0, st.lv || 0)))
    nodes ||= { ...N }
    nodes[n] = { ...N[n], lv }
    for (const [k, st] of list) if (st.lv) {
      streets ||= { ...S }
      const c = { ...st }
      delete c.lv
      streets[k] = c
    }
  }
  return { ...doc, ...(streets ? { streets } : {}), ...(lanes2 ? { lanes: lanes2 } : {}), ...(nodes ? { nodes } : {}) }
}

// Recorrido del tranvía/tren cortado (avenidas trazadas encima, esquinas fundidas):
// a) cuadra con vía y tipo de calle a la vez → calle con carril de esa vía
// b) punta de vía muerta en una esquina donde sigue derecho una calle sin carril y más adelante (≤ 250 m) vuelve la
//    vía → esas cuadras llevan carril
// c) punta muerta a ≤ 10 m de otra esquina con vía del mismo tipo → se juntan
// Estaciones y paradas (tranvía, colectivo, subte, tren) sin nombre: llevan el de su calle y la esquina más cercana
// ("Corrientes y Uruguay"), así se pueden buscar (y más adelante, armar viajes)
export const STATION_TYPES = ['tranvia', 'colectivo', 'subte', 'tren']
export function nameStations(doc, only = null) {
  const all = Object.entries(doc.places || {}).filter(([, p]) => STATION_TYPES.includes(p.type))
  if (!all.length) return doc
  const { lines, byKey } = streetLines(doc)
  const streetSet = new Set(lines.map((l) => l.name))
  // Nombre automático (los viejos "Calle y Calle" también): se puede recalcular; uno puesto a mano no se toca
  const isAuto = (p) => !p.name || p.autoName || (p.name.split(' y ').length === 2 && p.name.split(' y ').every((s) => streetSet.has(s)))
  const list = all.filter(([id, p]) => isAuto(p) && (!only || only.includes(id))).sort((a, b) => (a[0] < b[0] ? -1 : 1))
  // Sin pasarelas/calles peatonales (una estación no se llama como el puente peatonal que la une con otra)
  const E = [...deriveEdges(doc).values()].filter((e) => !e.rail && e.kind !== 'peatonal' && byKey[e.key] !== undefined)
  const at = {}
  for (const e of E) for (const n of [e.a, e.b]) (at[n] ||= []).push(e)
  const N = doc.nodes
  // Nombres ya usados (y dónde): una sola palabra por estación, sin repetir lejos (los dos andenes de una parada sí comparten)
  const used = []
  for (const [id, p] of all) if (!list.some(([i2]) => i2 === id) && p.name) used.push({ name: p.name, x: p.x, z: p.z })
  const taken = (name, p) => used.some((u) => u.name === name && Math.hypot(u.x - p.x, u.z - p.z) > 80)
  let places = null
  for (const [id, p] of list) {
    let best = null
    for (const e of E) {
      const A = N[e.a]
      const B = N[e.b]
      const dx = B.x - A.x
      const dz = B.z - A.z
      const t = Math.max(0, Math.min(1, ((p.x - A.x) * dx + (p.z - A.z) * dz) / (dx * dx + dz * dz || 1)))
      const dd = Math.hypot(A.x + dx * t - p.x, A.z + dz * t - p.z)
      if (!best || dd < best.dd) best = { dd, e }
    }
    if (!best || best.dd > 60) continue
    const main = lines[byKey[best.e.key]].name
    // Si la calle ya le dio nombre a otra estación, la de la esquina más cercana
    const cross = []
    for (const n of [best.e.a, best.e.b]) {
      for (const o of at[n] || []) {
        const nm = lines[byKey[o.key]].name
        if (nm !== main) cross.push({ nm, dd: Math.hypot(N[n].x - p.x, N[n].z - p.z) })
      }
    }
    cross.sort((a, b) => a.dd - b.dd)
    // Y si no, la calle más cercana (≤ 250 m) que todavía no le dio nombre a ninguna estación
    const near = []
    for (const e of E) {
      const A = N[e.a]
      const B = N[e.b]
      const dx = B.x - A.x
      const dz = B.z - A.z
      const t = Math.max(0, Math.min(1, ((p.x - A.x) * dx + (p.z - A.z) * dz) / (dx * dx + dz * dz || 1)))
      const dd = Math.hypot(A.x + dx * t - p.x, A.z + dz * t - p.z)
      if (dd < 250) near.push({ nm: lines[byKey[e.key]].name, dd })
    }
    near.sort((a, b) => a.dd - b.dd)
    const name = [main, ...cross.map((c) => c.nm), ...near.map((c) => c.nm)].find((nm) => !taken(nm, p)) || main
    used.push({ name, x: p.x, z: p.z })
    if (p.name === name && p.autoName) continue
    places ||= { ...doc.places }
    places[id] = { ...p, name, autoName: true }
  }
  let out = places ? { ...doc, places } : doc
  // Pedido del usuario (25/12/2026): la estación más cercana al palacio (castillo Praga con jardines) = "Palacio Govinda"
  if (!out.fix?.palacio) {
    const pal = Object.values(out.places || {}).find((q) => q.type === 'castillo' && (q.variant === 'praga' || q.variant === 'palacio'))
    if (pal) {
      let near = null
      for (const [id, q] of Object.entries(out.places)) {
        if (!STATION_TYPES.includes(q.type)) continue
        const dd = Math.hypot(q.x - pal.x, q.z - pal.z)
        if (!near || dd < near.dd) near = { id, dd }
      }
      if (near) out = { ...out, places: { ...out.places, [near.id]: { ...out.places[near.id], name: 'Palacio Govinda', autoName: false } }, fix: { ...(out.fix || {}), palacio: true } }
    }
  }
  return out
}

// Semáforos puestos fuera de lugar (en la calzada o lejos de la vereda, p. ej. junto a una costanera):
// se pasan a la vereda de la calle más cercana (≤ 40 m), mirando a los autos que llegan por ese lado
export function snapSignals(doc) {
  const sem = Object.entries(doc.places || {}).filter(([, p]) => p.type === 'semaforo')
  if (!sem.length) return doc
  const HW = { autopista: 13.5, autovia: 10.5, bulevar: 14, avenida: 10 }
  const segs = []
  for (const e of deriveEdges(doc).values()) {
    if (e.rail || e.kind === 'peatonal' || e.bridge) continue
    const hw = e.hw || HW[e.kind] || (doc.road || DEFAULT_ROAD) / 2
    const pts = sampleEdge(doc, e.a, e.b)
    for (let i = 0; i < pts.length - 1; i++) segs.push([pts[i], pts[i + 1], hw, e.oneway || 0])
  }
  // Esquinas de 3+ calles: ahí el juego de semáforos lo arma cornerSet (vehiculares y peatonales) y no se toca
  const deg = {}
  const cHw = {}
  for (const e of deriveEdges(doc).values()) {
    if (e.rail) continue
    const hw = e.hw || HW[e.kind] || (doc.road || DEFAULT_ROAD) / 2
    for (const n of [e.a, e.b]) (deg[n] = (deg[n] || 0) + 1), (cHw[n] = Math.max(cHw[n] || 0, hw))
  }
  const corners = Object.keys(deg).filter((n) => deg[n] >= 3 && doc.nodes[n])
  let places = null
  for (const [id, p] of sem) {
    if (corners.some((n) => Math.hypot(doc.nodes[n].x - p.x, doc.nodes[n].z - p.z) < cHw[n] + 16)) continue
    let best = null
    for (const [a, b, hw, ow] of segs) {
      const dx = b.x - a.x
      const dz = b.z - a.z
      const l2 = dx * dx + dz * dz || 1
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2))
      const sx = a.x + dx * t
      const sz = a.z + dz * t
      const dAx = Math.hypot(p.x - sx, p.z - sz)
      const dd = dAx - hw
      if (!best || dd < best.dd) best = { dd, dAx, sx, sz, dx, dz, hw, ow }
    }
    if (!best || best.dd > 40) continue
    // Ya está sobre la vereda: se deja
    if (best.dAx > best.hw - 0.3 && best.dAx < best.hw + SIDEWALK_W + 1.5) continue
    const l = Math.hypot(best.dx, best.dz) || 1
    const tx = best.dx / l
    const tz = best.dz / l
    let nx = -tz
    let nz = tx
    if ((p.x - best.sx) * nx + (p.z - best.sz) * nz < 0) (nx = -nx), (nz = -nz)
    const off = best.hw + SIDEWALK_W / 2
    const ry = Math.atan2(-nx, -nz)
    const vx = best.ow ? tx * best.ow : nz
    const vz = best.ow ? tz * best.ow : -nx
    places ||= { ...doc.places }
    places[id] = { ...p, x: best.sx + nx * off, z: best.sz + nz * off, ry, faceRel: Math.atan2(-vx, -vz) - ry }
  }
  return places ? { ...doc, places } : doc
}

// Vías de tren redondeadas (28/12, captura 13:44 "redondealas automáticamente para que tengan sentido"): en vías de
// tren sueltas (no carril en calle, puente, estación, cochera ni nivel distinto, sin curva puesta a mano):
// - esquina (2 vías, desvío > 8°): se parte cada cuadra a t = R·tan(θ/2) de la esquina (R 160 m, máx. 45 % de cada
//   cuadra) y la esquina se corre al medio del arco: dos curvas (Bézier cuadrática partida al medio, tangente a las dos)
// - desvío (3 vías, dos casi en línea ≥ 150° y la tercera saliendo a ≤ 75° de una): el cambio se corre hacia atrás por
//   la principal (t) y el ramal sale en curva tangente (control = la esquina vieja); las líneas que iban por el ramal
//   pasan por la curva nueva. Idempotente: lo ya redondeado tiene curva y se saltea.
export const roundTrainCorners = (doc) => roundRailCorners(doc, 'tren', 160)
// Tranvía (28/12, captura 22:26 "intersecciones con curvas con sentido"): mismo redondeo con radio de tranvía (25 m)
export const roundTramCorners = (doc) => roundRailCorners(doc, 'tranvia', 25)

function roundRailCorners(doc, kind, RAD) {
  let d = doc
  const nearRing = (P) => Object.values(d.roundabouts || {}).some((r) => Math.hypot(P.x - r.x, P.z - r.z) < (r.R || 20) + 12)
  const okSt = (k) => {
    const st = d.streets?.[k]
    return st && st.rail === kind && !st.bridge && !st.station && !st.depot && !st.lv && !d.curves?.[k] && !d.lanes?.[k]
  }
  const unit = (n, o) => {
    const P = d.nodes[n]
    const Q = d.nodes[o]
    const l = Math.hypot(Q.x - P.x, Q.z - P.z)
    return { x: (Q.x - P.x) / (l || 1), z: (Q.z - P.z) / (l || 1), l }
  }
  const ang = (u, v) => Math.acos(Math.max(-1, Math.min(1, u.x * v.x + u.z * v.z)))
  const splitAt = (k, n, t) => {
    const [a, b] = k.split('|')
    const o = a === n ? b : a
    const u = unit(n, o)
    const P = d.nodes[n]
    const r = splitStreetAt(d, { key: k, a, b, x: P.x + u.x * t, z: P.z + u.z * t, straight: true })
    if (!r) return null
    d = r.doc
    return r.id
  }
  const skip = new Set()
  for (let pass = 0; pass < 400; pass++) {
    const inBlock = new Set(Object.values(d.blocks || {}).flatMap((b) => b.n || []))
    const ring = new Set(Object.values(d.roundabouts || {}).flatMap((r) => r.ring || []))
    const at = {}
    for (const k of Object.keys(d.streets || {})) for (const n of k.split('|')) (at[n] ||= []).push(k)
    let done = false
    for (const [n, ks] of Object.entries(at)) {
      const fixed = inBlock.has(n)
      if (skip.has(n) || (fixed && kind !== 'tranvia') || ring.has(n) || String(n).startsWith('dep') || d.nodes[n]?.lv || !d.nodes[n] || (kind === 'tranvia' && nearRing(d.nodes[n]))) continue
      if ((ks.length !== 2 && ks.length !== 3) || !ks.every(okSt)) continue
      const other = (k) => k.split('|').find((x) => x !== n)
      const U = ks.map((k) => unit(n, other(k)))
      if (U.some((u) => !(u.l > 0))) continue
      if (ks.length === 2) {
        const th = Math.PI - ang(U[0], U[1])
        if (th < (8 * Math.PI) / 180 || th > (150 * Math.PI) / 180) {
          skip.add(n)
          continue
        }
        const K = kind === 'tranvia' ? 0.7 : 0.45
        // Tranvía: lo que queda de cada tramo ≥ 15 m (repairTramNet funde los < 14 m y no sería estable)
        const keep = kind === 'tranvia' ? 15 : 0
        const t = Math.min(RAD * Math.tan(th / 2), U[0].l * K, U[1].l * K, U[0].l - keep, U[1].l - keep)
        if (t < 3 || (fixed && ks.length !== 2)) {
          skip.add(n)
          continue
        }
        const O = { ...d.nodes[n] }
        const A = { x: O.x + U[0].x * t, z: O.z + U[0].z * t }
        const B = { x: O.x + U[1].x * t, z: O.z + U[1].z * t }
        const ia = splitAt(ks[0], n, t)
        if (!ia) {
          skip.add(n)
          continue
        }
        const k1 = edgeKey(n, other(ks[1]))
        const ib = splitAt(k1, n, t)
        if (!ib) {
          skip.add(n)
          continue
        }
        if (fixed) {
          // Esquina de manzana (no se mueve): la vía deja de pasar por ella y va de A a B en curva (control en la esquina)
          const k1 = edgeKey(ia, n)
          const k2 = edgeKey(n, ib)
          const kN = edgeKey(ia, ib)
          const [na, nb] = kN.split('|')
          const streets = { ...d.streets, [kN]: { ...d.streets[k1], a: na, b: nb } }
          delete streets[k1]
          delete streets[k2]
          const next = { ...d, streets, curves: { ...(d.curves || {}), [kN]: { x: O.x, z: O.z } } }
          if (d.lines) {
            const lines = {}
            for (const [lid, l] of Object.entries(d.lines)) {
              const Ks = l.keys || []
              const out = []
              for (let i = 0; i < Ks.length; i++) {
                if ((Ks[i] === k1 && Ks[i + 1] === k2) || (Ks[i] === k2 && Ks[i + 1] === k1)) (out.push(kN), i++)
                else if (Ks[i] !== k1 && Ks[i] !== k2) out.push(Ks[i])
              }
              lines[lid] = out.length === Ks.length && out.every((k, i) => k === Ks[i]) ? l : { ...l, keys: out }
            }
            next.lines = lines
          }
          d = next
          skip.add(n)
          done = true
          break
        }
        d = { ...d, nodes: { ...d.nodes, [n]: { ...d.nodes[n], x: 0.25 * A.x + 0.5 * O.x + 0.25 * B.x, z: 0.25 * A.z + 0.5 * O.z + 0.25 * B.z } }, curves: { ...(d.curves || {}), [edgeKey(ia, n)]: { x: (A.x + O.x) / 2, z: (A.z + O.z) / 2 }, [edgeKey(n, ib)]: { x: (O.x + B.x) / 2, z: (O.z + B.z) / 2 } } }
        skip.add(n)
        done = true
        break
      }
      // Desvío
      let best = null
      for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) if (!best || ang(U[i], U[j]) > best.a) best = { i, j, a: ang(U[i], U[j]) }
      if (best.a < (150 * Math.PI) / 180) {
        skip.add(n)
        continue
      }
      const bi = 3 - best.i - best.j
      const m1 = ang(U[best.i], U[bi]) < ang(U[best.j], U[bi]) ? best.i : best.j
      const m2 = m1 === best.i ? best.j : best.i
      const phi = ang(U[m1], U[bi])
      if (phi < (6 * Math.PI) / 180 || phi > (75 * Math.PI) / 180) {
        skip.add(n)
        continue
      }
      if (fixed) {
        skip.add(n)
        continue
      }
      const keepD = kind === 'tranvia' ? 15 : 0
      const t = Math.min(RAD * Math.tan(phi / 2), U[m2].l * 0.45, U[bi].l * 0.45, U[m2].l - keepD, U[bi].l - keepD)
      if (t < Math.max(4, keepD)) {
        skip.add(n)
        continue
      }
      const O = { ...d.nodes[n] }
      const bFar = other(ks[bi])
      const S = splitAt(ks[m2], n, t)
      if (!S) {
        skip.add(n)
        continue
      }
      const Q = splitAt(edgeKey(n, bFar), n, t)
      if (!Q) {
        skip.add(n)
        continue
      }
      // El primer tramo del ramal (n–Q) pasa a salir del cambio (S–Q), en curva
      const kOld = edgeKey(n, Q)
      const kNew = edgeKey(S, Q)
      const kSn = edgeKey(S, n)
      const st = d.streets[kOld]
      const [na, nb] = kNew.split('|')
      const streets = { ...d.streets, [kNew]: { ...st, a: na, b: nb } }
      delete streets[kOld]
      const next = { ...d, streets, curves: { ...(d.curves || {}), [kNew]: { x: O.x, z: O.z } } }
      for (const m of ['lanes', 'pave', 'streetNames']) if (d[m]?.[kOld]) next[m] = { ...d[m], [kNew]: d[m][kOld] }
      if (d.lines) {
        const lines = {}
        for (const [lid, l] of Object.entries(d.lines)) {
          const K = l.keys || []
          const out = []
          for (let i = 0; i < K.length; i++) {
            if (K[i] === kSn && K[i + 1] === kOld) (out.push(kNew), i++)
            else if (K[i] === kOld && K[i + 1] === kSn) (out.push(kNew), i++)
            else if (K[i] === kOld) out.push(kSn, kNew)
            else out.push(K[i])
          }
          lines[lid] = out.length === K.length && out.every((k, i) => k === K[i]) ? l : { ...l, keys: out }
        }
        next.lines = lines
      }
      d = next
      skip.add(n)
      done = true
      break
    }
    if (!done) break
  }
  return d
}

export function repairTramNet(doc) {
  let d = doc
  const N = () => d.nodes
  // a)
  for (const [k, st] of Object.entries(d.streets || {})) {
    if (!st.rail || !st.kind || st.kind === 'peatonal') continue
    const s2 = { ...st }
    delete s2.rail
    d = { ...d, streets: { ...d.streets, [k]: s2 }, lanes: { ...(d.lanes || {}), [k]: d.lanes?.[k] || (st.rail === 'tren' ? 'tren' : 'tranvia') } }
  }
  // e) tramitos de vía muy cortos (< 14 m) entre dos esquinas: las curvas no entran y la vía quedaba cortada con
  //    paragolpes en las dos puntas → las dos esquinas se juntan en una
  {
    const ring = new Set(Object.values(d.roundabouts || {}).flatMap((r) => r.ring || []))
    for (let pass = 0; pass < 60; pass++) {
      const inBlock = new Set(Object.values(d.blocks || {}).flatMap((b) => b.n))
      const E = [...deriveEdges(d).values()].filter((e) => !e.station)
      const deg = {}
      for (const e of E) for (const n of [e.a, e.b]) deg[n] = (deg[n] || 0) + 1
      let hit = null
      for (const e of E) {
        const isTr = e.rail || d.lanes?.[e.key] === 'tranvia' || d.lanes?.[e.key] === 'tren'
        if (!isTr || e.bridge || d.curves?.[e.key]) continue
        const A = N()[e.a]
        const B = N()[e.b]
        if (!A || !B || (A.lv || 0) !== (B.lv || 0) || d.streets?.[e.key]?.lv) continue
        if (ring.has(e.a) || ring.has(e.b) || String(e.a).startsWith('dep') || String(e.b).startsWith('dep')) continue
        const l = Math.hypot(A.x - B.x, A.z - B.z)
        if (l >= 14) continue
        if (inBlock.has(e.a) && inBlock.has(e.b)) continue
        // queda la que está en una manzana o la de más calles
        const keepA = inBlock.has(e.a) || (!inBlock.has(e.b) && deg[e.a] >= deg[e.b])
        hit = keepA ? [e.b, e.a] : [e.a, e.b]
        break
      }
      if (!hit) break
      d = mergeNodes(d, hit[0], hit[1])
    }
  }
  for (const kind of ['tranvia', 'tren']) {
    for (let pass = 0; pass < 40; pass++) {
      const all = [...deriveEdges(d).values()]
      const E = all.filter((e) => !e.station)
      // Nodos tocados por vías de estación (entradas de garganta): no son puntas muertas
      const stNode = new Set(all.filter((e) => e.station).flatMap((e) => [e.a, e.b]))
      const isK = (e) => e.rail === kind || (!e.rail && d.lanes?.[e.key] === kind)
      const at = {}
      for (const e of E) for (const n of [e.a, e.b]) if (!stNode.has(n)) (at[n] ||= []).push(e)
      const kdeg = (n) => (at[n] || []).filter(isK).length
      const dirAway = (n, e) => {
        const P = N()[n]
        const Q = N()[e.a === n ? e.b : e.a]
        const l = Math.hypot(Q.x - P.x, Q.z - P.z) || 1
        return { x: (Q.x - P.x) / l, z: (Q.z - P.z) / l, l }
      }
      let fixed = false
      for (const n of Object.keys(at)) {
        if (kdeg(n) !== 1) continue
        const te = at[n].find(isK)
        const din = dirAway(n, te)
        // b) seguir derecho por calles sin carril hasta volver a encontrar la vía
        let cur = n
        let dir = { x: -din.x, z: -din.z }
        let path = []
        let dist = 0
        let found = false
        for (let step = 0; step < 8 && dist < 250; step++) {
          let best = null
          for (const e of at[cur] || []) {
            if (isK(e) || e.rail || e.bridge || e.kind === 'peatonal' || path.some((p) => p.key === e.key)) continue
            const v = dirAway(cur, e)
            const dot = v.x * dir.x + v.z * dir.z
            if (dot > 0.82 && (!best || dot > best.dot)) best = { e, v, dot }
          }
          if (!best) break
          path.push(best.e)
          dist += best.v.l
          cur = best.e.a === cur ? best.e.b : best.e.a
          dir = { x: best.v.x, z: best.v.z }
          if (kdeg(cur) >= 1) {
            found = true
            break
          }
        }
        if (found && path.length) {
          const lanes = { ...(d.lanes || {}) }
          for (const e of path) if (!lanes[e.key]) lanes[e.key] = kind
          d = { ...d, lanes }
          fixed = true
          break
        }
        // c) otra esquina con la misma vía muy cerca
        const P = N()[n]
        let near = null
        for (const m of Object.keys(at)) {
          if (m === n || !kdeg(m) || (te.a === m || te.b === m)) continue
          const Q = N()[m]
          if ((Q.lv || 0) !== (P.lv || 0)) continue
          const dd = Math.hypot(Q.x - P.x, Q.z - P.z)
          if (dd < 10 && (!near || dd < near.dd)) near = { m, dd }
        }
        if (near && !Object.values(d.blocks || {}).some((b) => b.n.includes(n))) {
          d = mergeNodes(d, n, near.m)
          fixed = true
          break
        }
        // d) otra punta muerta de la misma vía a ≤ 40 m, hacia adelante: se agrega el tramo que falta
        //    (las curvas del tranvía en cada punta la empalman)
        const out = { x: -din.x, z: -din.z }
        let pair = null
        for (const m of Object.keys(at)) {
          if (m === n || kdeg(m) !== 1) continue
          const Q = N()[m]
          if ((Q.lv || 0) !== (P.lv || 0)) continue
          const dx = Q.x - P.x
          const dz = Q.z - P.z
          const dd = Math.hypot(dx, dz)
          if (dd < 1 || dd > 40) continue
          const me = at[m].find(isK)
          if (me.a === n || me.b === n) continue
          const dm = dirAway(m, me)
          const fwdN = (dx * out.x + dz * out.z) / dd
          const fwdM = (-dx * -dm.x + -dz * -dm.z) / dd
          if (fwdN < -0.2 || fwdM < -0.2) continue
          const score = dd * (2 - fwdN - fwdM)
          if (!pair || score < pair.score) pair = { m, score }
        }
        if (pair) {
          const k2 = edgeKey(n, pair.m)
          if (!d.streets[k2]) {
            const [x1, x2] = k2.split('|')
            d = { ...d, streets: { ...d.streets, [k2]: { a: x1, b: x2, bridge: false, rail: kind } } }
            fixed = true
            break
          }
        }
      }
      if (!fixed) break
    }
  }
  return d
}

function fixOldRings(doc) {
  // Rotondas cuyo anillo ya no existe entero (se borró o se pisó con otra): se olvidan (si no, bloqueaban poner otra)
  const alive = Object.entries(doc.roundabouts || {}).filter(([, r]) => r.ring?.length && r.ring.every((n) => doc.nodes[n]))
  if (alive.length !== Object.keys(doc.roundabouts || {}).length) doc = { ...doc, roundabouts: Object.fromEntries(alive) }
  let streets = null
  for (const r of Object.values(doc.roundabouts || {})) {
    const V = ROUNDABOUT[r.variant]
    if (!V || V.rail || !V.hw || !r.ring?.length) continue
    const ring = new Set(r.ring)
    const ang = (id) => {
      const n = doc.nodes[id]
      return Math.atan2(n.z - r.z, n.x - r.x)
    }
    for (const [k, st] of Object.entries(doc.streets || {})) {
      if (!ring.has(st.a) || !ring.has(st.b) || !doc.nodes[st.a] || !doc.nodes[st.b]) continue
      if (!st.kind && st.hw && st.oneway) continue
      let dA = ang(st.b) - ang(st.a)
      while (dA < 0) dA += Math.PI * 2
      // p → q va en el sentido en que crece el ángulo
      const q = dA < Math.PI ? st.b : st.a
      const [x1] = k.split('|')
      streets ||= { ...doc.streets }
      const n = { ...st, hw: V.hw, oneway: x1 === q ? 1 : -1 }
      delete n.kind
      streets[k] = n
    }
  }
  return streets ? { ...doc, streets } : doc
}

// Anillos sueltos: calzadas de mano única (hw, oneway, sin kind ni vía) que forman un círculo cerrado pero ya no
// están en doc.roundabouts (se perdió el registro al fundir o borrar una esquina) → se vuelven a registrar como
// rotonda. Sin eso se dibujaban como calles comunes: discos en cada esquina ("lengua" de asfalto), líneas de calle
// y los autos no cedían el paso.
export function reviveRings(doc) {
  const used = new Set()
  for (const r of Object.values(doc.roundabouts || {})) for (const n of r.ring || []) used.add(n)
  const adj = {}
  for (const st of Object.values(doc.streets || {})) {
    if (st.kind || st.rail || !st.hw || !st.oneway || st.bridge) continue
    if (!doc.nodes[st.a] || !doc.nodes[st.b] || used.has(st.a) || used.has(st.b)) continue
    ;(adj[st.a] ||= []).push(st.b)
    ;(adj[st.b] ||= []).push(st.a)
  }
  const seen = new Set()
  let rounds = null
  for (const start of Object.keys(adj)) {
    if (seen.has(start) || adj[start].length !== 2) continue
    // Recorre el ciclo; si algún nodo no tiene exactamente 2 tramos del anillo, no es un anillo cerrado
    const ring = [start]
    seen.add(start)
    let prev = start
    let cur = adj[start][0]
    let ok = true
    while (cur !== start) {
      if (!adj[cur] || adj[cur].length !== 2 || seen.has(cur)) {
        ok = false
        break
      }
      seen.add(cur)
      ring.push(cur)
      const nx = adj[cur][0] === prev ? adj[cur][1] : adj[cur][0]
      prev = cur
      cur = nx
    }
    if (!ok || ring.length < 4) continue
    const N = ring.map((k) => doc.nodes[k])
    const x = N.reduce((t, n) => t + n.x, 0) / N.length
    const z = N.reduce((t, n) => t + n.z, 0) / N.length
    const ds = N.map((n) => Math.hypot(n.x - x, n.z - z))
    const R = ds.reduce((t, v) => t + v, 0) / ds.length
    if (R < 8 || R > 160 || ds.some((v) => Math.abs(v - R) > R * 0.3)) continue
    // En orden antihorario alrededor del centro (como addRoundabout)
    const order = ring.map((k, i) => ({ k, a: Math.atan2(N[i].z - z, N[i].x - x) })).sort((a, b) => a.a - b.a).map((o) => o.k)
    const hw = Math.max(...ring.map((k, i) => doc.streets?.[edgeKey(k, ring[(i + 1) % ring.length])]?.hw || 0))
    rounds ||= { ...(doc.roundabouts || {}) }
    let id = 'r' + order[0].replace(/^n/, '')
    while (rounds[id]) id += 'x'
    rounds[id] = { x, z, R: Math.round(R * 10) / 10, variant: hw >= 6 ? 'avenida' : 'calle', era: 'actual', ring: order, revived: true }
  }
  return rounds ? { ...doc, roundabouts: rounds } : doc
}

// Rotonda de autos donde dos calles llegan al anillo tan juntas que se pisan (ej. dos bulevares de 28 m a 2 m uno
// del otro): las dos entran por el mismo nodo del anillo (en el medio). Después rehace el sentido de giro del anillo.
export function joinCloseRingNodes(doc) {
  let out = doc
  for (const [rid, r0] of Object.entries(doc.roundabouts || {})) {
    const V = ROUNDABOUT[r0.variant]
    if (!V || V.rail || !V.hw || !r0.ring?.length) continue
    let r = out.roundabouts[rid]
    let changed = false
    for (let guard = 0; guard < 12; guard++) {
      const ring = r.ring
      if (ring.length < 4 || !ring.every((n) => out.nodes[n])) break
      const inRing = new Set(ring)
      const armHw = (n) => {
        let m = 0
        for (const st of Object.values(out.streets)) {
          if (st.a !== n && st.b !== n) continue
          if (inRing.has(st.a) && inRing.has(st.b)) continue
          m = Math.max(m, st.hw || KIND_HW[st.kind] || (st.rail ? 0 : 4))
        }
        return m
      }
      let hit = -1
      for (let i = 0; i < ring.length; i++) {
        const a = out.nodes[ring[i]]
        const b = out.nodes[ring[(i + 1) % ring.length]]
        const ha = armHw(ring[i])
        const hb = armHw(ring[(i + 1) % ring.length])
        if (ha && hb && Math.hypot(a.x - b.x, a.z - b.z) < ha + hb) {
          hit = i
          break
        }
      }
      if (hit < 0) break
      const keep = ring[hit]
      const drop = ring[(hit + 1) % ring.length]
      const A = out.nodes[keep]
      const B = out.nodes[drop]
      // El que queda va al medio, sobre el círculo
      let a1 = Math.atan2(A.z - r.z, A.x - r.x)
      let a2 = Math.atan2(B.z - r.z, B.x - r.x)
      if (a2 - a1 > Math.PI) a2 -= Math.PI * 2
      if (a1 - a2 > Math.PI) a1 -= Math.PI * 2
      const am = (a1 + a2) / 2
      out = mergeNodes(out, drop, keep)
      out = { ...out, nodes: { ...out.nodes, [keep]: { ...out.nodes[keep], x: r.x + Math.cos(am) * r.R, z: r.z + Math.sin(am) * r.R } } }
      r = { ...r, ring: ring.filter((n) => n !== drop) }
      out = { ...out, roundabouts: { ...out.roundabouts, [rid]: r } }
      changed = true
    }
    if (!changed) continue
    // Sentido de giro del anillo otra vez (las claves pudieron darse vuelta al fundir)
    const ring = new Set(r.ring)
    const ang = (id) => Math.atan2(out.nodes[id].z - r.z, out.nodes[id].x - r.x)
    const streets = { ...out.streets }
    for (const [k, st] of Object.entries(streets)) {
      if (!ring.has(st.a) || !ring.has(st.b)) continue
      let dA = ang(st.b) - ang(st.a)
      while (dA < 0) dA += Math.PI * 2
      const q = dA < Math.PI ? st.b : st.a
      const [x1] = k.split('|')
      const n = { ...st, hw: V.hw, oneway: x1 === q ? 1 : -1 }
      delete n.kind
      streets[k] = n
    }
    out = { ...out, streets }
  }
  return out
}

// Sentido de giro de un anillo (contrarreloj visto de arriba): oneway según el orden de la clave
function orientRing(out, r, V) {
  const ring = new Set(r.ring)
  const ang = (id) => Math.atan2(out.nodes[id].z - r.z, out.nodes[id].x - r.x)
  const streets = { ...out.streets }
  for (const [k, st] of Object.entries(streets)) {
    if (!ring.has(st.a) || !ring.has(st.b)) continue
    let dA = ang(st.b) - ang(st.a)
    while (dA < 0) dA += Math.PI * 2
    const q = dA < Math.PI ? st.b : st.a
    const [x1] = k.split('|')
    const n = { ...st, hw: V.hw, oneway: x1 === q ? 1 : -1 }
    delete n.kind
    streets[k] = n
  }
  return { ...out, streets }
}

// Anillos con la lista de esquinas vieja (28/12, captura 23:16 "los autos retoman para atrás en vez de agarrar la
// rotonda"): otros arreglos fundían esquinas del anillo y r.ring quedaba con ids que ya no estaban en el círculo →
// orientRing no tocaba esos tramos y en una esquina los dos tramos del anillo ENTRABAN (nadie podía seguir). Se arma el
// anillo de nuevo siguiendo los tramos reales (hw + oneway, sin tipo ni vía, puntas a 0,6–1,4 R del centro) y si es un
// ciclo se orienta entero. Corre en upgradeDoc y al trazar.
export function fixRingCycles(doc) {
  let out = doc
  for (const [rid, r] of Object.entries(doc.roundabouts || {})) {
    const V = ROUNDABOUT[r?.variant]
    if (!V || V.rail || !V.hw || !(r.R > 0)) continue
    const near = (n) => {
      const P = out.nodes[n]
      if (!P) return false
      const dd = Math.hypot(P.x - r.x, P.z - r.z)
      return dd > r.R * 0.6 && dd < r.R * 1.4
    }
    // Tramos del anillo que faltan (28/12, rotonda r40628 de entrada al polo industrial y r66511: un arco borrado
    // dejaba el anillo abierto y los autos pegaban la vuelta al final): entre esquinas del anillo consecutivas (por
    // ángulo) sin ningún tramo entre ellas → arco nuevo (curva con control en la bisectriz a R / cos(Δ/2))
    {
      const ids = (r.ring || []).filter((n) => out.nodes[n] && near(n))
      if (ids.length >= 3) {
        const ang = (n) => Math.atan2(out.nodes[n].z - r.z, out.nodes[n].x - r.x)
        const ord = [...ids].sort((p, q) => ang(p) - ang(q))
        let streets = null
        let curves = null
        for (let i = 0; i < ord.length; i++) {
          const a = ord[i]
          const b = ord[(i + 1) % ord.length]
          const k = edgeKey(a, b)
          if (out.streets[k]) continue
          let a1 = ang(a)
          let a2 = ang(b)
          if (a2 <= a1) a2 += Math.PI * 2
          const dA = a2 - a1
          if (dA > Math.PI * 0.9 || dA < 0.05) continue
          const am = (a1 + a2) / 2
          const rc = r.R / Math.cos(dA / 2)
          const [x1, x2] = k.split('|')
          streets ||= { ...out.streets }
          curves ||= { ...(out.curves || {}) }
          streets[k] = { a: x1, b: x2, bridge: false, hw: V.hw, oneway: 1 }
          curves[k] = { x: r.x + Math.cos(am) * rc, z: r.z + Math.sin(am) * rc }
        }
        if (streets) out = { ...out, streets, curves }
      }
    }
    const adj = {}
    for (const [k, st] of Object.entries(out.streets)) {
      if (!st.hw || !st.oneway || st.kind || st.rail || st.bridge || !near(st.a) || !near(st.b)) continue
      ;(adj[st.a] ||= []).push([st.b, k])
      ;(adj[st.b] ||= []).push([st.a, k])
    }
    const start = (r.ring || []).find((n) => adj[n]?.length === 2) || Object.keys(adj).find((n) => adj[n].length === 2)
    if (!start) continue
    const cyc = [start]
    let prev = null
    let cur = start
    let ok = false
    for (let i = 0; i < 64; i++) {
      const nx = (adj[cur] || []).find(([o]) => o !== prev)
      if (!nx || (adj[cur] || []).length !== 2) break
      if (nx[0] === start) {
        ok = true
        break
      }
      prev = cur
      cur = nx[0]
      cyc.push(cur)
    }
    if (!ok || cyc.length < 3) continue
    const same = cyc.length === (r.ring || []).length && cyc.every((n) => r.ring.includes(n))
    // Sentido: contrarreloj visto de arriba, igual que orientRing, pero por el orden del ciclo (no por ángulo de a pares)
    let area = 0
    for (let i = 0; i < cyc.length; i++) {
      const A = out.nodes[cyc[i]]
      const B = out.nodes[cyc[(i + 1) % cyc.length]]
      area += (A.x - r.x) * (B.z - r.z) - (B.x - r.x) * (A.z - r.z)
    }
    const order = area > 0 ? cyc : [...cyc].reverse()
    const streets = { ...out.streets }
    let changed = !same
    for (let i = 0; i < order.length; i++) {
      const a = order[i]
      const b = order[(i + 1) % order.length]
      const k = edgeKey(a, b)
      if (!streets[k]) continue
      const ow = k.split('|')[0] === a ? 1 : -1
      if (streets[k].oneway !== ow) {
        streets[k] = { ...streets[k], oneway: ow }
        changed = true
      }
    }
    if (changed) out = { ...out, streets, roundabouts: { ...out.roundabouts, [rid]: { ...r, ring: order } } }
  }
  return out
}

// Calles y avenidas que terminan cerca de una rotonda de autos (punta suelta a ≤ R + ancho + 15 m del centro,
// apuntando hacia ella) se enganchan solas al anillo: al nodo del anillo de ese lado si está cerca, o a uno nuevo
// que parte el tramo curvo justo ahí. Corre en upgradeDoc y después de trazar cada calle.
export function attachToRings(doc) {
  let out = doc
  for (const rid of Object.keys(doc.roundabouts || {})) {
    let r = out.roundabouts[rid]
    const V = ROUNDABOUT[r?.variant]
    if (!V || V.rail || !V.hw || !r.ring?.length || !r.ring.every((n) => out.nodes[n])) continue
    if (r.ring.some((n) => out.nodes[n].lv)) continue
    let changed = false
    for (let guard = 0; guard < 16; guard++) {
      const ringSet = new Set(r.ring)
      const deg = {}
      const arm = {}
      for (const [k, st] of Object.entries(out.streets)) {
        for (const n of [st.a, st.b]) deg[n] = (deg[n] || 0) + 1
        arm[st.a] = { k, st, o: st.b }
        arm[st.b] = { k, st, o: st.a }
      }
      const blockNodes = new Set(Object.values(out.blocks || {}).flatMap((b) => b.n))
      const center = r.center
      let pick = null
      for (const [id, n] of Object.entries(out.nodes)) {
        if (deg[id] !== 1 || ringSet.has(id) || blockNodes.has(id) || n.lv || n.lot || id === center) continue
        const a = arm[id]
        if (!a || a.st.rail || a.st.bridge || (r.through || []).includes(a.k)) continue
        const d = Math.hypot(n.x - r.x, n.z - r.z)
        const ahw = a.st.hw || KIND_HW[a.st.kind] || 4
        if (d > r.R + V.hw + ahw + 15) continue
        const O = out.nodes[a.o]
        if (!O) continue
        // Que apunte hacia la rotonda (o ya esté encima del anillo)
        const ux = n.x - O.x
        const uz = n.z - O.z
        const l = Math.hypot(ux, uz) || 1
        const dot = (ux * (r.x - n.x) + uz * (r.z - n.z)) / (l * (d || 1))
        if (d > r.R + V.hw && dot < 0.3) continue
        if (!pick || d < pick.d) pick = { id, d, ahw }
      }
      if (!pick) break
      const P = out.nodes[pick.id]
      const a = Math.atan2(P.z - r.z, P.x - r.x)
      const angOf = (k) => Math.atan2(out.nodes[k].z - r.z, out.nodes[k].x - r.x)
      const dAng = (x, y) => Math.abs(((x - y + Math.PI * 3) % (Math.PI * 2)) - Math.PI)
      let target = null
      let best = Infinity
      for (const k of r.ring) {
        const dd = dAng(angOf(k), a) * r.R
        if (dd < best) (best = dd), (target = k)
      }
      out = { ...out, nodes: { ...out.nodes }, streets: { ...out.streets }, curves: { ...(out.curves || {}) } }
      if (best > pick.ahw + 3) {
        // Nodo nuevo en el anillo: parte el tramo curvo que pasa por ese ángulo
        const ring = r.ring
        let i0 = -1
        for (let i = 0; i < ring.length; i++) {
          const a0 = angOf(ring[i])
          let a1 = angOf(ring[(i + 1) % ring.length])
          let aa = a
          if (a1 <= a0) a1 += Math.PI * 2
          if (aa < a0) aa += Math.PI * 2
          if (aa > a0 && aa < a1) {
            i0 = i
            break
          }
        }
        if (i0 < 0) break
        const A = ring[i0]
        const Bn = ring[(i0 + 1) % ring.length]
        const nid = `n${out.nextId}`
        out.nextId = out.nextId + 1
        const px = r.x + Math.cos(a) * r.R
        const pz = r.z + Math.sin(a) * r.R
        out.nodes[nid] = { x: px, y: Math.max(0, heightAt(out.terrain, px, pz)), z: pz }
        const old = edgeKey(A, Bn)
        const st0 = out.streets[old] || { hw: V.hw, bridge: false }
        delete out.streets[old]
        delete out.curves[old]
        for (const [p0, p1] of [
          [A, nid],
          [nid, Bn],
        ]) {
          const k = edgeKey(p0, p1)
          const [x1, x2] = k.split('|')
          out.streets[k] = { ...st0, a: x1, b: x2 }
          const s0 = angOf(p0)
          let s1 = angOf(p1)
          if (s1 <= s0) s1 += Math.PI * 2
          const am = (s0 + s1) / 2
          const rr = r.R / Math.cos((s1 - s0) / 2)
          out.curves[k] = { x: r.x + Math.cos(am) * rr, z: r.z + Math.sin(am) * rr }
        }
        r = { ...r, ring: [...ring.slice(0, i0 + 1), nid, ...ring.slice(i0 + 1)] }
        out.roundabouts = { ...out.roundabouts, [rid]: r }
        target = nid
      }
      out = mergeNodes(out, pick.id, target)
      changed = true
    }
    if (changed) out = orientRing(out, out.roundabouts[rid], V)
  }
  return out === doc ? doc : joinCloseRingNodes(out)
}

// Camino por calles (sin vías sueltas) entre dos esquinas: Dijkstra; null si da mucha más vuelta que la recta
export function pathOnStreets(doc, a, b, factor = 1.8) {
  if (!a || !b || a === b || !doc.nodes[a] || !doc.nodes[b]) return null
  const adj = {}
  for (const e of deriveEdges(doc).values()) {
    if (e.rail || e.bridge) continue
    ;(adj[e.a] ||= []).push([e.b, e.key])
    ;(adj[e.b] ||= []).push([e.a, e.key])
  }
  const N = doc.nodes
  const d = (u, v) => Math.hypot(N[u].x - N[v].x, N[u].z - N[v].z)
  const lim = d(a, b) * factor + 40
  const dist = { [a]: 0 }
  const prev = {}
  const todo = new Set([a])
  while (todo.size) {
    let u = null
    for (const k of todo) if (u === null || dist[k] < dist[u]) u = k
    todo.delete(u)
    if (u === b) break
    if (dist[u] > lim) continue
    for (const [v, key] of adj[u] || []) {
      const nd = dist[u] + d(u, v)
      if (dist[v] === undefined || nd < dist[v]) {
        dist[v] = nd
        prev[v] = [u, key]
        todo.add(v)
      }
    }
  }
  if (dist[b] === undefined || dist[b] > lim) return null
  const keys = []
  for (let v = b; v !== a; v = prev[v][0]) keys.push(prev[v][1])
  return { keys, end: b }
}

// Esquina de calle (no vía suelta) más cercana a (x, z), hasta maxD metros
export function nearestStreetNode(doc, x, z, maxD = 45) {
  let best = null
  let bd = maxD
  for (const e of deriveEdges(doc).values()) {
    if (e.rail || e.bridge) continue
    for (const k of [e.a, e.b]) {
      const n = doc.nodes[k]
      if (!n || n.lv) continue
      const dd = Math.hypot(n.x - x, n.z - z)
      if (dd < bd) (bd = dd), (best = k)
    }
  }
  return best
}

// Vía de tranvía suelta trazada "desde el aire" que atraviesa manzanas: se pasa a las calles (carril tranvía en el
// camino más corto entre las esquinas más cercanas a sus puntas) y la vía suelta se borra
export function railsToStreets(doc) {
  const N = doc.nodes
  const quads = Object.values(doc.blocks || {}).filter((b) => b.n?.length === 4 && b.n.every((k) => N[k])).map((b) => b.n.map((k) => N[k]))
  if (!quads.length) return doc
  const inQuad = (x, z, q) => {
    let s = 0
    for (let i = 0; i < 4; i++) {
      const A = q[i]
      const B = q[(i + 1) % 4]
      const c = (B.x - A.x) * (z - A.z) - (B.z - A.z) * (x - A.x)
      if (c !== 0) {
        if (s && Math.sign(c) !== s) return false
        s = Math.sign(c)
      }
    }
    return true
  }
  const loose = (st) => st.rail === 'tranvia' && !st.bridge && !st.lv && !N[st.a]?.lv && !N[st.b]?.lv
  const railAdj = {}
  const allDeg = {}
  for (const [k, st] of Object.entries(doc.streets || {})) {
    for (const n of [st.a, st.b]) allDeg[n] = (allDeg[n] || 0) + 1
    if (!loose(st)) continue
    ;(railAdj[st.a] ||= []).push(k)
    ;(railAdj[st.b] ||= []).push(k)
  }
  const ringNodes = new Set(Object.values(doc.roundabouts || {}).flatMap((r) => r.ring || []))
  const seen = new Set()
  let out = doc
  for (const [k0, st0] of Object.entries(doc.streets || {})) {
    if (seen.has(k0) || !loose(st0)) continue
    // Cadena: se sigue por esquinas donde solo hay esta vía (grado 2)
    const chain = [k0]
    seen.add(k0)
    const ends = []
    for (const start of [st0.a, st0.b]) {
      let n = start
      let from = k0
      for (let g = 0; g < 500; g++) {
        const nx = allDeg[n] === 2 && (railAdj[n] || []).length === 2 ? railAdj[n].find((x) => x !== from) : null
        if (!nx || seen.has(nx)) break
        seen.add(nx)
        chain.push(nx)
        const s = doc.streets[nx]
        n = s.a === n ? s.b : s.a
        from = nx
      }
      ends.push(n)
    }
    if (chain.some((k) => ringNodes.has(doc.streets[k].a) || ringNodes.has(doc.streets[k].b))) continue
    // ¿Atraviesa manzanas?
    let tot = 0
    let inside = 0
    for (const k of chain) {
      const s = doc.streets[k]
      const sp = sampleEdge(doc, s.a, s.b)
      for (let i = 1; i < sp.length; i++) {
        const n = Math.max(1, Math.ceil(Math.hypot(sp[i].x - sp[i - 1].x, sp[i].z - sp[i - 1].z) / 5))
        for (let j = 0; j < n; j++) {
          const x = sp[i - 1].x + ((sp[i].x - sp[i - 1].x) * j) / n
          const z = sp[i - 1].z + ((sp[i].z - sp[i - 1].z) * j) / n
          tot++
          if (quads.some((q) => inQuad(x, z, q))) inside++
        }
      }
    }
    if (!tot || inside / tot < 0.15) continue
    const [A, B] = ends
    const SA = nearestStreetNode(out, N[A].x, N[A].z, 60)
    const SB = nearestStreetNode(out, N[B].x, N[B].z, 60)
    const path = pathOnStreets(out, SA, SB, 2.2)
    if (!path) continue
    out = { ...out, streets: { ...out.streets }, curves: { ...(out.curves || {}) } }
    for (const k of chain) {
      delete out.streets[k]
      delete out.curves[k]
    }
    for (const k of path.keys) if (!out.lanes?.[k] || out.lanes[k] === 'tranvia') out = setLane(out, k, 'tranvia')
    out = prune(out)
    // Lo que seguía de esas puntas (otras vías) se engancha a la esquina de la calle
    for (const [E, S] of [[A, SA], [B, SB]]) if (E !== S && out.nodes[E] && out.nodes[S]) out = mergeNodes(out, E, S)
  }
  return out
}

// Líneas de tranvía numeradas (doc.lines = { id: { num, kind, keys: [cuadras en orden] } }): cada trazado es una
// línea, desde la 1 en el orden en que se hicieron (ids de nodos más viejos primero). Las cuadras con vía que no
// están en ninguna línea se juntan en recorridos (siguiendo derecho en cada esquina) y pasan a ser líneas nuevas;
// con extend se suman a esa línea (trazado en curso). Las líneas nuevas llevan paradas cada 300 m + cabeceras.
const nodeNum = (k) => +String(k).replace(/\D/g, '') || 0
export const LINE_KINDS = {
  tranvia: { prefix: 'L', on: (e) => e.rail === 'tranvia' || e.lane === 'tranvia', station: { type: 'tranvia', variant: 'centro', w: 24, d: 3.2, h: 2.6 } },
  tren: { prefix: 'T', on: (e) => e.rail === 'tren' || e.lane === 'tren', station: null },
  colectivo: { prefix: 'B', on: (e) => ['bus', 'busEmergencia', 'busTaxi', 'publico'].includes(e.lane), station: { type: 'colectivo', variant: 'centro', w: 18, d: 3, h: 2.6 } },
}
const kindOf = (l) => l.kind || 'tranvia'
// Todas las clases de transporte: cada una con su numeración desde 1 (tranvía L1…, tren T1…, colectivo B1…)
export function assignTramLines(doc, extend = null, onlyBare = false) {
  let out = doc
  for (const kind of Object.keys(LINE_KINDS)) out = assignKindLines(out, kind, extend, onlyBare)
  return extendLinesToStations(out)
}
function assignKindLines(doc, kind, extend = null, onlyBare = false) {
  const K = LINE_KINDS[kind]
  const E = [...deriveEdges(doc).values()].filter((e) => K.on(e) && !e.station && !String(e.a).startsWith('dep:') && !String(e.b).startsWith('dep:'))
  const byKey = new Map(E.map((e) => [e.key, e]))
  // Las líneas armadas a mano pueden pasar por las vías de una estación central (las automáticas no)
  const keepKey = new Set([...deriveEdges(doc).values()].filter((e) => K.on(e)).map((e) => e.key))
  const lines = {}
  let changed = false
  for (const [id, l] of Object.entries(doc.lines || {})) {
    if (kindOf(l) !== kind) {
      lines[id] = l
      continue
    }
    const keys = l.keys.filter((k) => keepKey.has(k))
    if (keys.length !== l.keys.length) changed = true
    if (keys.length) lines[id] = { ...l, keys }
    else changed = true
  }
  const used = new Set(Object.values(lines).filter((l) => kindOf(l) === kind).flatMap((l) => l.keys))
  const free = E.filter((e) => !used.has(e.key))
  // Líneas armadas (plan o a mano): las vías nuevas no forman líneas solas, las hace el usuario
  if (!free.length || doc.linesManual?.[kind]) return changed ? { ...doc, lines } : doc
  const N = doc.nodes
  const at = {}
  for (const e of free) {
    ;(at[e.a] ||= []).push(e)
    ;(at[e.b] ||= []).push(e)
  }
  const dirOf = (e, from) => {
    const p = sampleEdge(doc, e.a, e.b)
    const P = from === e.a ? p : [...p].reverse()
    const l = Math.hypot(P[1].x - P[0].x, P[1].z - P[0].z) || 1
    const q = P[P.length - 1]
    const r = P[P.length - 2]
    const lq = Math.hypot(q.x - r.x, q.z - r.z) || 1
    return { out: { x: (P[1].x - P[0].x) / l, z: (P[1].z - P[0].z) / l }, end: { x: (q.x - r.x) / lq, z: (q.z - r.z) / lq } }
  }
  const taken = new Set()
  let out0 = null
  const walk = (start, first) => {
    const keys = []
    let n = start
    let e = first
    let guard = 0
    while (e && guard++ < 2000) {
      taken.add(e.key)
      keys.push(e.key)
      const d = dirOf(e, n)
      n = n === e.a ? e.b : e.a
      let best = null
      for (const c of at[n] || []) {
        if (taken.has(c.key)) continue
        const o = dirOf(c, n).out
        const dot = o.x * d.end.x + o.z * d.end.z
        if (dot > -0.2 && (!best || dot > best.dot)) best = { c, dot }
      }
      e = best?.c
    }
    return { keys, end: n }
  }
  // Seguir un trazado en curso: lo libre que sale de sus puntas se le suma
  if (extend && lines[extend] && kindOf(lines[extend]) === kind) {
    const l = lines[extend]
    const ends = lineEnds(doc, l.keys)
    if (ends) {
      const tail = (at[ends[1]] || []).find((c) => !taken.has(c.key))
      if (tail) l.keys = [...l.keys, ...walk(ends[1], tail).keys]
      const head = (at[ends[0]] || []).find((c) => !taken.has(c.key))
      if (head) l.keys = [...walk(ends[0], head).keys.reverse(), ...l.keys]
      l.auto = true
      out0 = addLineStations({ ...doc, lines }, extend)
    }
  }
  const paths = []
  const rest = () => free.filter((e) => !taken.has(e.key))
  for (let guard = 0; guard < 500; guard++) {
    const R = rest()
    if (!R.length) break
    // Arranca en una punta (grado libre 1), la más vieja
    const deg = (n) => (at[n] || []).filter((c) => !taken.has(c.key)).length
    let start = null
    let first = null
    for (const e of R)
      for (const n of [e.a, e.b])
        if (deg(n) === 1 && (start === null || nodeNum(n) < nodeNum(start))) (start = n), (first = e)
    if (!first) (first = R.reduce((a, b) => (Math.min(nodeNum(a.a), nodeNum(a.b)) <= Math.min(nodeNum(b.a), nodeNum(b.b)) ? a : b))), (start = first.a)
    const w = walk(start, first)
    const len = w.keys.reduce((t, k) => t + Math.hypot(N[byKey.get(k).a].x - N[byKey.get(k).b].x, N[byKey.get(k).a].z - N[byKey.get(k).b].z), 0)
    paths.push({ keys: w.keys, len, age: Math.min(...w.keys.flatMap((k) => [nodeNum(byKey.get(k).a), nodeNum(byKey.get(k).b)])) })
  }
  paths.sort((a, b) => a.age - b.age)
  let num = Math.max(0, ...Object.values(lines).filter((l) => kindOf(l) === kind).map((l) => l.num || 0))
  let out = out0 ? { ...out0, lines } : { ...doc, lines }
  for (const p of paths) {
    if (p.len < 60) {
      // Tramito que une (ej. vía por el medio de una rotonda): se suma a la línea que toca una de sus puntas
      const pe = lineEnds(out, p.keys)
      for (const l of Object.values(lines)) {
        if (kindOf(l) !== kind) continue
        const le = lineEnds(out, l.keys)
        if (!pe || !le) continue
        if (le[1] === pe[0]) l.keys = [...l.keys, ...p.keys]
        else if (le[1] === pe[1]) l.keys = [...l.keys, ...[...p.keys].reverse()]
        else if (le[0] === pe[1]) l.keys = [...p.keys, ...l.keys]
        else if (le[0] === pe[0]) l.keys = [...[...p.keys].reverse(), ...l.keys]
        else continue
        break
      }
      continue
    }
    const id = `${K.prefix}${++num}`
    lines[id] = { num, kind, keys: p.keys }
    // Al abrir la ciudad: paradas solo en las líneas que no tienen ninguna
    if (onlyBare) {
      const P = linePath(out, p.keys)
      const st = Object.values(out.places || {}).filter((q) => q.type === (K.station?.type || kind) && q.variant !== 'central')
      if (st.some((q) => P.some((r) => Math.abs(r.x - q.x) < 25 && Math.abs(r.z - q.z) < 25))) continue
    }
    out = addLineStations(out, id)
  }
  return out
}

// Puntas de una línea (esquina de arranque y de llegada, siguiendo el orden de keys)
function lineEnds(doc, keys) {
  const ed = keys.map((k) => doc.streets?.[k] || (() => { const [a, b] = k.split('|'); return { a, b } })())
  if (!ed.length) return null
  if (ed.length === 1) return [ed[0].a, ed[0].b]
  const sh = (x, y) => [x.a, x.b].find((n) => n === y.a || n === y.b)
  const s1 = sh(ed[0], ed[1])
  const start = ed[0].a === s1 ? ed[0].b : ed[0].a
  const L = ed.length
  const s2 = sh(ed[L - 1], ed[L - 2])
  const end = ed[L - 1].a === s2 ? ed[L - 1].b : ed[L - 1].a
  return [start, end]
}

// Recorrido de una línea como polilínea (en orden)
// ---- Líneas armadas por el usuario (Transporte › Líneas) ----
const trackOn = (kind, e) => LINE_KINDS[kind].on(e)
// Esquina de la red de esa clase (tranvía/tren/colectivo) más cercana a (x, z)
// Punto de una línea (Transporte › Líneas, 28/12 "la estación Parque Industrial no me deja agarrarla"): clic cerca de
// una estación de esa clase (≤ 80 m) = la estación; esquina de vía a ≤ 25 m de ese punto → esa; si no, la vía recta
// más cercana (≤ 60 m) se parte ahí (splitStreetAt: las líneas que la usaban siguen enteras). Devuelve { doc, id } o null.
export function trackPointNode(doc, kind, x, z) {
  const st = Object.entries(doc.places || {}).filter(([, p]) => p.type === (kind === 'tren' ? 'tren' : kind) && Math.hypot(p.x - x, p.z - z) < 80)
  let station = null
  if (st.length) {
    const s0 = st.reduce((b, q) => (Math.hypot(q[1].x - x, q[1].z - z) < Math.hypot(b[1].x - x, b[1].z - z) ? q : b))
    station = s0[0]
    x = s0[1].x
    z = s0[1].z
  }
  const near = nearestTrackNode(doc, kind, x, z, 25)
  if (near) return { doc, id: near, station }
  let best = null
  for (const e of deriveEdges(doc).values()) {
    if (!trackOn(kind, e) || doc.curves?.[e.key] || !doc.streets?.[e.key]) continue
    const A = doc.nodes[e.a]
    const B = doc.nodes[e.b]
    if (!A || !B) continue
    const dx = B.x - A.x
    const dz = B.z - A.z
    const l2 = dx * dx + dz * dz || 1
    const t = Math.max(0.05, Math.min(0.95, ((x - A.x) * dx + (z - A.z) * dz) / l2))
    const px = A.x + dx * t
    const pz = A.z + dz * t
    const dd = Math.hypot(px - x, pz - z)
    if (dd < 60 && (!best || dd < best.dd)) best = { dd, e, px, pz }
  }
  if (best) {
    const r = splitStreetAt(doc, { key: best.e.key, a: best.e.a, b: best.e.b, x: best.px, z: best.pz, straight: true })
    if (r) return { ...r, station }
  }
  const far = nearestTrackNode(doc, kind, x, z, 120)
  return far ? { doc, id: far, station } : null
}
export function nearestTrackNode(doc, kind, x, z, maxD = 80) {
  let best = null
  let bd = maxD
  for (const e of deriveEdges(doc).values()) {
    if (!trackOn(kind, e)) continue
    for (const k of [e.a, e.b]) {
      const n = doc.nodes[k]
      if (!n || String(k).startsWith('dep')) continue
      const dd = Math.hypot(n.x - x, n.z - z)
      if (dd < bd) (bd = dd), (best = k)
    }
  }
  return best
}
// Camino por las vías de esa clase entre dos esquinas (Dijkstra; los giros cerrados cuestan, las medias vueltas no se
// permiten). Devuelve las cuadras en orden o null.
// Carril de tranvía sobre una calle que va pegado (≤ 12 m, ≥ 60 % del largo) a una vía de tranvía suelta = vía
// repetida (dos juegos de rieles uno al lado del otro). Se saca el carril y cada línea que pasaba por esa cuadra se
// rehace por la vía de al lado (tracksPath entre las esquinas de antes y después); si alguna línea no encuentra
// camino, ese carril se deja. Corre al abrir (upgradeDoc) y después de trazar vías (Editor).
// Paso 0: vía suelta recta (tranvía/tren) que pasa por encima de esquinas de calles sin tocarlas (mismo eje ≤ 1,5 m,
// mismo nivel) → se parte en esas esquinas; los tramos que coinciden con una calle quedan como carril de esa calle
// (no dos juegos de rieles encimados) y las líneas cambian la vía vieja por los tramos nuevos, en orden.
export function splitRailsOnStreets(doc) {
  let next = doc
  for (let pass = 0; pass < 200; pass++) {
    const E = deriveEdges(next)
    const used = new Set()
    for (const e of E.values()) used.add(e.a).add(e.b)
    let done = false
    for (const [key, s] of Object.entries(next.streets || {})) {
      if ((s.rail !== 'tranvia' && s.rail !== 'tren') || s.bridge || s.station || s.depot || next.curves?.[key]) continue
      const A = next.nodes[s.a]
      const B = next.nodes[s.b]
      if (!A || !B || (A.lv || 0) !== (B.lv || 0) || s.lv) continue
      const dx = B.x - A.x
      const dz = B.z - A.z
      const L2 = dx * dx + dz * dz
      if (L2 < 400) continue
      const l = Math.sqrt(L2)
      const mids = []
      for (const id of used) {
        if (id === s.a || id === s.b) continue
        const Q = next.nodes[id]
        if (!Q || Q.lot || (Q.lv || 0) !== (A.lv || 0)) continue
        const t = ((Q.x - A.x) * dx + (Q.z - A.z) * dz) / L2
        if (t * l < 3 || (1 - t) * l < 3) continue
        if (Math.abs((Q.x - A.x) * dz - (Q.z - A.z) * dx) / l < 1.5) mids.push({ id, t })
      }
      // Solo si alguno de los tramos coincide con una calle (si no, son cruces sueltos: queda como está)
      if (!mids.length) continue
      mids.sort((p, q) => p.t - q.t)
      const chain = [s.a, ...mids.map((m) => m.id), s.b]
      const pieces = []
      for (let i = 0; i < chain.length - 1; i++) pieces.push(edgeKey(chain[i], chain[i + 1]))
      if (!pieces.some((k) => next.streets[k] && !next.streets[k].rail || E.get(k)?.inBlock)) continue
      next = { ...next, streets: { ...next.streets }, lanes: { ...(next.lanes || {}) } }
      delete next.streets[key]
      for (const k of pieces) {
        const [x1, x2] = k.split('|')
        if ((next.streets[k] && !next.streets[k].rail) || E.get(k)?.inBlock) {
          if (!next.lanes[k]) next.lanes[k] = s.rail
        } else if (!next.streets[k]) next.streets[k] = { ...s, a: x1, b: x2 }
      }
      if (next.lines) {
        const lines = {}
        for (const [id, ln] of Object.entries(next.lines)) {
          const i = (ln.keys || []).indexOf(key)
          if (i < 0) {
            lines[id] = ln
            continue
          }
          const prev = ln.keys[i - 1]
          const nxt = ln.keys[i + 1]
          const fwd = prev ? prev.split('|').includes(s.a) : nxt ? nxt.split('|').includes(s.b) : true
          lines[id] = { ...ln, keys: [...ln.keys.slice(0, i), ...(fwd ? pieces : [...pieces].reverse()), ...ln.keys.slice(i + 1)] }
        }
        next.lines = lines
      }
      done = true
      break
    }
    if (!done) break
  }
  return next
}

export function dedupeTramLanes(doc0) {
  const doc = splitRailsOnStreets(doc0)
  const N = doc.nodes
  const lanes = doc.lanes || {}
  const rails = []
  for (const s of Object.values(doc.streets || {})) {
    if (s.rail !== 'tranvia' || s.station || s.depot || s.joined) continue
    const a = N[s.a]
    const b = N[s.b]
    if (a && b) rails.push([a, b, (nodeY(a) + nodeY(b)) / 2])
  }
  if (!rails.length) return doc
  const dSeg = (p, a, b) => {
    const dx = b.x - a.x
    const dz = b.z - a.z
    const l = dx * dx + dz * dz || 1
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l))
    return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z)
  }
  const dups = []
  for (const e of deriveEdges(doc).values()) {
    if (lanes[e.key] !== 'tranvia' || e.rail) continue
    const a = N[e.a]
    const b = N[e.b]
    if (!a || !b) continue
    const y = (nodeY(a) + nodeY(b)) / 2
    let hit = 0
    for (let k = 1; k <= 9; k++) {
      const t = k / 10
      const p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }
      if (rails.some(([c, d, ry]) => Math.abs(ry - y) < 3 && dSeg(p, c, d) < 12)) hit++
    }
    if (hit >= 6) dups.push(e.key)
  }
  if (!dups.length) return doc
  // 1) Vía suelta que corre pegada a carriles de tranvía (≥ 60 % de SU largo a ≤ 12 m) y que ninguna línea usa → se
  // borra la vía (el carril ya forma parte de las líneas). Si queda alguna, 2) se saca el carril y se desvía la línea.
  const laneSegs = []
  for (const e of deriveEdges(doc).values()) {
    if (lanes[e.key] !== 'tranvia' || e.rail || !N[e.a] || !N[e.b]) continue
    laneSegs.push([N[e.a], N[e.b], (nodeY(N[e.a]) + nodeY(N[e.b])) / 2, e.key])
  }
  const used = new Set()
  for (const l of Object.values(doc.lines || {})) for (const k of l.keys || []) used.add(k)
  const streets = { ...doc.streets }
  const solved = new Set()
  for (const [k, st] of Object.entries(doc.streets)) {
    if (st.rail !== 'tranvia' || st.station || st.depot || st.joined || used.has(k) || doc.curves?.[k]) continue
    const a = N[st.a]
    const b = N[st.b]
    if (!a || !b) continue
    const y = (nodeY(a) + nodeY(b)) / 2
    let hit = 0
    const near = new Set()
    for (let i = 1; i <= 9; i++) {
      const t = i / 10
      const p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }
      const m = laneSegs.find(([c, d, ly]) => Math.abs(ly - y) < 3 && dSeg(p, c, d) < 12)
      if (m) {
        hit++
        near.add(m[3])
      }
    }
    if (hit >= 6) {
      delete streets[k]
      for (const q of near) solved.add(q)
    }
  }
  let cur = Object.keys(streets).length !== Object.keys(doc.streets).length ? { ...doc, streets } : doc
  for (const key of dups) {
    if (solved.has(key)) continue
    const nl = { ...(cur.lanes || {}) }
    delete nl[key]
    let next = { ...cur, lanes: nl }
    const lines = { ...(next.lines || {}) }
    let ok = true
    for (const [id, l] of Object.entries(lines)) {
      if ((l.kind || 'tranvia') !== 'tranvia') continue
      const i = (l.keys || []).indexOf(key)
      if (i < 0) continue
      const ks = l.keys
      const [ka, kb] = key.split('|')
      const shared = (k1, k2) => {
        const A = k1.split('|')
        return k2.split('|').find((n) => A.includes(n))
      }
      if (i === 0 || i === ks.length - 1) {
        lines[id] = { ...l, keys: ks.filter((k) => k !== key) }
        continue
      }
      const from = shared(ks[i - 1], key) || ka
      const to = shared(key, ks[i + 1]) || kb
      const path = tracksPath(next, 'tranvia', from, to)
      if (!path || !path.length || path.length > 12) {
        ok = false
        break
      }
      lines[id] = { ...l, keys: [...ks.slice(0, i), ...path, ...ks.slice(i + 1)] }
    }
    if (ok) cur = { ...next, lines }
  }
  return cur
}

export function tracksPath(doc, kind, a, b) {
  if (!a || !b || a === b) return a === b ? [] : null
  const N = doc.nodes
  const adj = {}
  for (const e of deriveEdges(doc).values()) {
    if (!trackOn(kind, e)) continue
    ;(adj[e.a] ||= []).push([e.b, e.key])
    ;(adj[e.b] ||= []).push([e.a, e.key])
  }
  // Estado = (nodo, de dónde vino) para no dar media vuelta en una esquina
  const st = (n, p) => n + '<' + (p || '')
  const dist = { [st(a, null)]: 0 }
  const prev = {}
  const open = [[0, a, null]]
  let goal = null
  while (open.length) {
    let bi = 0
    for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i
    const [dd, u, p] = open.splice(bi, 1)[0]
    if (dd > (dist[st(u, p)] ?? Infinity)) continue
    if (u === b) {
      goal = st(u, p)
      break
    }
    for (const [v, k] of adj[u] || []) {
      if (v === p) continue
      let c = Math.hypot(N[v].x - N[u].x, N[v].z - N[u].z)
      if (p) {
        const ax = N[u].x - N[p].x
        const az = N[u].z - N[p].z
        const bx = N[v].x - N[u].x
        const bz = N[v].z - N[u].z
        const cos = (ax * bx + az * bz) / ((Math.hypot(ax, az) * Math.hypot(bx, bz)) || 1)
        if (cos < -0.3) continue
        if (cos < 0.5) c += 60
      }
      const key = st(v, u)
      if (dd + c < (dist[key] ?? Infinity)) {
        dist[key] = dd + c
        prev[key] = [st(u, p), k]
        open.push([dd + c, v, u])
      }
    }
  }
  if (!goal) return null
  const keys = []
  for (let s0 = goal; prev[s0]; s0 = prev[s0][0]) keys.unshift(prev[s0][1])
  return keys
}
// Guardar una línea (nueva si no trae id): { kind, keys, name, type: rapido/regional/local, color }
// Plan de líneas (27/12): hasta `max` recorridos largos que cubren la red sin repetirse. Grafo de vías de esa clase
// (sin estaciones ni cocheras); candidatos = puntas, cruces y entradas de estación (≤ 60, repartidos); Dijkstra por
// estados (esquina, de dónde vino) sin media vuelta (giro > 110° prohibido) y giro cerrado (> 50°) +80 m. Se elige
// de a una la ruta que más vía nueva suma (vía nueva − 0,3·vía ya cubierta), ≥ minLen. forced = [a, b] primero.
export function planLines(doc, kind, max, { minLen = 500, forced = null, names = [], types = [] } = {}) {
  const N = doc.nodes
  const E = [...deriveEdges(doc).values()].filter((e) => trackOn(kind, e) && !e.station && !String(e.a).startsWith('dep:') && !String(e.b).startsWith('dep:'))
  if (!E.length) return doc
  const len = {}
  const adj = {}
  const dirAt = (e, n) => {
    const o = n === e.a ? e.b : e.a
    const C = doc.curves?.[e.key]
    const T = C || N[o]
    const l = Math.hypot(T.x - N[n].x, T.z - N[n].z) || 1
    return { x: (T.x - N[n].x) / l, z: (T.z - N[n].z) / l }
  }
  for (const e of E) {
    const pts = sampleEdge(doc, e.a, e.b)
    let L = 0
    for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z)
    len[e.key] = L
    for (const n of [e.a, e.b]) (adj[n] ||= []).push({ to: n === e.a ? e.b : e.a, key: e.key, out: dirAt(e, n), inn: dirAt(e, n === e.a ? e.b : e.a) })
  }
  // Candidatos
  let J = Object.keys(adj).filter((n) => adj[n].length !== 2)
  if (forced) for (const n of forced) if (adj[n] && !J.includes(n)) J.push(n)
  if (J.length > 60) {
    const cx = J.reduce((a, n) => a + N[n].x, 0) / J.length
    const cz = J.reduce((a, n) => a + N[n].z, 0) / J.length
    const pick = [J.reduce((b, n) => (Math.hypot(N[n].x - cx, N[n].z - cz) > Math.hypot(N[b].x - cx, N[b].z - cz) ? n : b))]
    const dmin = Object.fromEntries(J.map((n) => [n, Infinity]))
    while (pick.length < 60) {
      const last = N[pick[pick.length - 1]]
      let best = null
      for (const n of J) {
        dmin[n] = Math.min(dmin[n], Math.hypot(N[n].x - last.x, N[n].z - last.z))
        if (!best || dmin[n] > dmin[best]) best = n
      }
      if (!best || dmin[best] < 1) break
      pick.push(best)
    }
    for (const n of forced || []) if (adj[n] && !pick.includes(n)) pick.push(n)
    J = pick
  }
  const Jset = new Set(J)
  // Caminos de cada candidato a todos
  const paths = []
  for (const s of J) {
    const dist = new Map()
    const prev = new Map()
    const best = new Map()
    const k0 = s + '<'
    dist.set(k0, 0)
    const open = [[0, s, null, null]]
    while (open.length) {
      let bi = 0
      for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i
      const [dd, n, inDir, key] = open[bi]
      open[bi] = open[open.length - 1]
      open.pop()
      const sk = n + '<' + (key || '')
      if (dd > (dist.get(sk) ?? Infinity)) continue
      if (Jset.has(n) && n !== s && (!best.has(n) || dd < best.get(n).d)) best.set(n, { d: dd, sk })
      for (const a of adj[n] || []) {
        if (a.key === key) continue
        let c = len[a.key]
        if (inDir) {
          const dot = -(inDir.x * a.out.x + inDir.z * a.out.z)
          if (dot < -0.34) continue
          if (dot < 0.64) c += 80
        }
        const nk = a.to + '<' + a.key
        if (dd + c < (dist.get(nk) ?? Infinity)) {
          dist.set(nk, dd + c)
          prev.set(nk, sk)
          open.push([dd + c, a.to, a.inn, a.key])
        }
      }
    }
    for (const [t, b] of best) {
      if (t < s && Jset.has(t)) continue
      const keys = []
      let k = b.sk
      while (k && k !== k0) {
        keys.push(k.split('<')[1])
        k = prev.get(k)
      }
      keys.reverse()
      let L = 0
      for (const q of keys) L += len[q]
      paths.push({ s, t, keys, L })
    }
  }
  const covered = new Set()
  const chosen = []
  if (forced) {
    const f = paths.filter((p) => (p.s === forced[0] && p.t === forced[1]) || (p.s === forced[1] && p.t === forced[0])).sort((a, b) => a.L - b.L)[0]
    if (f) {
      chosen.push(f)
      for (const q of f.keys) covered.add(q)
    }
  }
  while (chosen.length < max) {
    let best = null
    for (const p of paths) {
      if (p.L < minLen) continue
      let nw = 0
      let old = 0
      for (const q of p.keys) covered.has(q) ? (old += len[q]) : (nw += len[q])
      const sc = nw - 0.3 * old
      if (!best || sc > best.sc) best = { p, sc, nw }
    }
    if (!best || best.nw < 150) break
    chosen.push(best.p)
    for (const q of best.p.keys) covered.add(q)
  }
  const lines = {}
  for (const [id, l] of Object.entries(doc.lines || {})) if (kindOf(l) !== kind) lines[id] = l
  chosen.forEach((p, i) => {
    const id = LINE_KINDS[kind].prefix + (i + 1)
    lines[id] = { num: i + 1, kind, keys: p.keys, auto: false, ...(names[i] ? { name: names[i] } : {}), ...(types[i] ? { type: types[i] } : {}) }
  })
  return { ...doc, lines, linesManual: { ...(doc.linesManual || {}), [kind]: true } }
}
// Entradas de una estación central (nodos de p.net con vía que no es de la estación)
function stationEntry(doc, pid) {
  const p = doc.places?.[pid]
  if (!p?.net) return null
  const E = [...deriveEdges(doc).values()]
  return p.net.find((n) => E.some((e) => (e.a === n || e.b === n) && !e.station && (e.rail === 'tren' || e.lane === 'tren'))) || null
}

// Barrios (27/12): cada barrio guarda el rectángulo que dibujó el usuario (p.rect {x0,z0,x1,z1}) y sus pts se
// calculan: lo de adentro de su rectángulo es suyo y el hueco entre barrios (dentro del contorno de todos) va al más
// cercano = mitad para cada uno. Grilla de 15 m, contorno de las celdas propias simplificado (Douglas-Peucker 9 m).
export function layoutDistricts(doc) {
  const B = Object.entries(doc.places || {}).filter(([, q]) => q.type === 'barrio')
  if (!B.length) return doc
  const R = B.map(([id, q]) => {
    let r = q.rect
    if (!r) {
      // Barrio viejo (polígono a mano): su rectángulo = caja de sus puntos
      const xs = (q.pts || []).map((c) => c.x)
      const zs = (q.pts || []).map((c) => c.z)
      if (!xs.length) return null
      r = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), poly: q.pts }
    }
    return { id, r, a: (r.x1 - r.x0) * (r.z1 - r.z0) }
  }).filter(Boolean)
  // Contorno de todos: casco convexo de las esquinas de los rectángulos
  const P = R.flatMap(({ r }) => [{ x: r.x0, z: r.z0 }, { x: r.x1, z: r.z0 }, { x: r.x1, z: r.z1 }, { x: r.x0, z: r.z1 }]).sort((a, b) => a.x - b.x || a.z - b.z)
  const cr = (o, a, b) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x)
  const lo = []
  for (const q of P) {
    while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop()
    lo.push(q)
  }
  const up = []
  for (const q of [...P].reverse()) {
    while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop()
    up.push(q)
  }
  const hull = [...lo.slice(0, -1), ...up.slice(0, -1)]
  const inHull = (x, z) => hull.length < 3 || hull.every((a, i) => cr(a, hull[(i + 1) % hull.length], { x, z }) >= -1e-6)
  const C = 15
  const X0 = Math.min(...P.map((q) => q.x))
  const Z0 = Math.min(...P.map((q) => q.z))
  const nx = Math.ceil((Math.max(...P.map((q) => q.x)) - X0) / C) + 1
  const nz = Math.ceil((Math.max(...P.map((q) => q.z)) - Z0) / C) + 1
  if (nx * nz > 2e6) return doc
  const own = new Int16Array(nx * nz).fill(-1)
  const dRect = (r, x, z) => {
    if (!r.poly) return Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1))
    // Polígono viejo: 0 adentro, si no la distancia al borde
    let inside = false
    let m = Infinity
    const Q = r.poly
    for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) {
      const A = Q[j]
      const Bq = Q[i]
      if (Bq.z > z !== A.z > z && x < ((A.x - Bq.x) * (z - Bq.z)) / (A.z - Bq.z || 1e-9) + Bq.x) inside = !inside
      const dx = Bq.x - A.x
      const dz = Bq.z - A.z
      const t = Math.max(0, Math.min(1, ((x - A.x) * dx + (z - A.z) * dz) / (dx * dx + dz * dz || 1)))
      m = Math.min(m, Math.hypot(A.x + dx * t - x, A.z + dz * t - z))
    }
    return inside ? 0 : m
  }
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const x = X0 + (i + 0.5) * C
      const z = Z0 + (j + 0.5) * C
      if (R.length > 1 && !inHull(x, z)) continue
      let best = -1
      let bd = Infinity
      R.forEach(({ r, a }, k) => {
        const dd = dRect(r, x, z)
        // Adentro de dos: gana el más chico (barrio dentro de otro)
        const sc = dd === 0 ? -1 / a : dd
        if (sc < bd) (bd = sc), (best = k)
      })
      if (R.length === 1 && bd > 0) continue
      own[i * nz + j] = best
    }
  const places = { ...doc.places }
  R.forEach(({ id }, k) => {
    // Bordes de las celdas propias → lazos; el más largo es el contorno
    const nxt = new Map()
    const key = (i, j) => i + ',' + j
    const is = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && own[i * nz + j] === k
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        if (!is(i, j)) continue
        // Borde con sentido (celda a la izquierda): abajo, derecha, arriba, izquierda
        if (!is(i, j - 1)) nxt.set(key(i, j), key(i + 1, j))
        if (!is(i + 1, j)) nxt.set(key(i + 1, j) + '>', key(i + 1, j + 1))
        if (!is(i, j + 1)) nxt.set(key(i + 1, j + 1) + '<', key(i, j + 1))
        if (!is(i - 1, j)) nxt.set(key(i, j + 1) + '^', key(i, j))
      }
    // Unir por vértice (cada vértice puede tener varias salidas: se guardan en lista)
    const out = new Map()
    for (const [a, b] of nxt) {
      const v = a.replace(/[<>^]$/, '')
      if (!out.has(v)) out.set(v, [])
      out.get(v).push(b)
    }
    let bestLoop = []
    const usedE = new Set()
    for (const [v0, outs] of out)
      for (const b0 of outs) {
        if (usedE.has(v0 + '>' + b0)) continue
        const loop = [v0]
        let v = v0
        let b = b0
        while (b && !usedE.has(v + '>' + b)) {
          usedE.add(v + '>' + b)
          loop.push(b)
          v = b
          b = (out.get(v) || []).find((c) => !usedE.has(v + '>' + c))
        }
        if (loop.length > bestLoop.length) bestLoop = loop
      }
    if (bestLoop.length < 4) return
    let pts = bestLoop.map((s) => {
      const [i, j] = s.split(',').map(Number)
      return { x: X0 + i * C, z: Z0 + j * C }
    })
    // Douglas-Peucker
    const dp = (a) => {
      if (a.length < 3) return a
      const A = a[0]
      const Bp = a[a.length - 1]
      let m = -1
      let mi = 0
      for (let i = 1; i < a.length - 1; i++) {
        const dx = Bp.x - A.x
        const dz = Bp.z - A.z
        const l = Math.hypot(dx, dz) || 1
        const dd = Math.abs((a[i].x - A.x) * dz - (a[i].z - A.z) * dx) / l
        if (dd > m) (m = dd), (mi = i)
      }
      if (m < 9) return [A, Bp]
      return [...dp(a.slice(0, mi + 1)).slice(0, -1), ...dp(a.slice(mi))]
    }
    // Lazo cerrado: se parte en el punto más lejano al primero y se simplifica cada mitad
    {
      let far = 0
      for (let i = 1; i < pts.length; i++) if (Math.hypot(pts[i].x - pts[0].x, pts[i].z - pts[0].z) > Math.hypot(pts[far].x - pts[0].x, pts[far].z - pts[0].z)) far = i
      pts = [...dp(pts.slice(0, far + 1)).slice(0, -1), ...dp(pts.slice(far)).slice(0, -1)]
    }
    if (pts.length < 3) return
    const q = places[id]
    const r = R[k].r
    places[id] = { ...q, rect: q.rect || { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, poly: r.poly }, pts: pts.map((c) => ({ x: +c.x.toFixed(1), z: +c.z.toFixed(1) })), x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 }
  })
  return { ...doc, places }
}

// Puntas de línea que quedan a un paso de una estación (28/12, "Barrio Obrero quedaba afuera de la Línea Industrial"):
// desde cada punta de una línea de tren/tranvía se sigue por la vía mientras haya UNA sola continuación (sin elegir
// desvíos; ≤ 600 m, ≤ 8 cuadras); si en ese tramo hay una estación chica de esa clase (a ≤ 32 m de la vía), la línea se
// estira hasta la cuadra de la estación. Corre al armar líneas (assignTramLines: upgradeDoc y Editor) y al guardarlas.
export function extendLinesToStations(doc) {
  if (!doc.lines) return doc
  const E = deriveEdges(doc)
  let lines = null
  for (const [lid, l] of Object.entries(doc.lines)) {
    const kind = kindOf(l)
    if (kind !== 'tren' && kind !== 'tranvia') continue
    const K = l.keys || []
    if (!K.length) continue
    const stations = Object.values(doc.places || {}).filter((p) => p.type === kind && (p.variant || 'central') !== 'central' && !p.mid)
    if (!stations.length) continue
    const at = {}
    for (const e of E.values()) if (trackOn(kind, e) && !String(e.key).includes('dep')) for (const n of [e.a, e.b]) (at[n] ||= []).push(e.key)
    const segNear = (k) => {
      const [a, b] = k.split('|')
      const A = doc.nodes[a]
      const B = doc.nodes[b]
      if (!A || !B) return false
      const dx = B.x - A.x
      const dz = B.z - A.z
      return stations.some((p) => {
        const t = Math.max(0, Math.min(1, ((p.x - A.x) * dx + (p.z - A.z) * dz) / (dx * dx + dz * dz || 1)))
        return Math.hypot(A.x + dx * t - p.x, A.z + dz * t - p.z) <= 32
      })
    }
    const inLine = new Set(K)
    const endNode = (k0, k1) => {
      const [a, b] = k0.split('|')
      if (!k1) return null
      const o = k1.split('|')
      return o.includes(a) ? b : a
    }
    let keys = K
    for (const atStart of [true, false]) {
      const k0 = atStart ? keys[0] : keys[keys.length - 1]
      const k1 = atStart ? keys[1] : keys[keys.length - 2]
      let n = keys.length === 1 ? (atStart ? k0.split('|')[0] : k0.split('|')[1]) : endNode(k0, k1)
      if (!n) continue
      let prev = k0
      const walk = []
      let dist = 0
      let hit = -1
      for (let i = 0; i < 8 && dist < 600; i++) {
        const nx = (at[n] || []).filter((k) => k !== prev && !inLine.has(k) && !walk.includes(k))
        // Desde la punta: una sola vía sigue (la que llega no cuenta)
        const back = (at[n] || []).filter((k) => k !== prev && inLine.has(k))
        if (nx.length !== 1 || back.length) break
        const k = nx[0]
        walk.push(k)
        const [a, b] = k.split('|')
        dist += Math.hypot(doc.nodes[a].x - doc.nodes[b].x, doc.nodes[a].z - doc.nodes[b].z)
        if (segNear(k)) {
          hit = walk.length - 1
          break
        }
        n = a === n ? b : a
        prev = k
      }
      if (hit < 0) continue
      const add = walk.slice(0, hit + 1)
      for (const k of add) inLine.add(k)
      keys = atStart ? [...add.reverse(), ...keys] : [...keys, ...add]
    }
    if (keys !== K) (lines ||= { ...doc.lines })[lid] = { ...l, keys }
  }
  return lines ? { ...doc, lines } : doc
}

export function saveLine(doc, line) {
  const lines = { ...(doc.lines || {}) }
  const kind = line.kind || 'tranvia'
  let id = line.id
  if (!id || !lines[id]) {
    const nums = Object.values(lines).filter((l) => kindOf(l) === kind).map((l) => l.num)
    const num = (nums.length ? Math.max(...nums) : 0) + 1
    id = LINE_KINDS[kind].prefix + num
    while (lines[id]) id += '_'
    lines[id] = { num, kind, keys: [], auto: false }
  }
  const { id: _i, ...rest } = line
  lines[id] = { ...lines[id], ...rest, kind, auto: false }
  return { doc: extendLinesToStations({ ...doc, lines }), id }
}
// Línea de subte: estaciones en orden (los túneles los traza layout/subte.js; la clave sb:<id> es su única vía)
export function saveSubteLine(doc, { id, stations, name, color, style }) {
  const lines = { ...(doc.lines || {}) }
  if (!id || !lines[id]) {
    const nums = Object.values(lines).filter((l) => l.kind === 'subte').map((l) => l.num)
    const num = (nums.length ? Math.max(...nums) : 0) + 1
    id = 'S' + num
    while (lines[id]) id += '_'
    lines[id] = { num, kind: 'subte', keys: [], auto: false }
  }
  lines[id] = { ...lines[id], stations, keys: ['sb:' + id], name, color, kind: 'subte', auto: false, ...(style ? { style } : {}) }
  return { doc: { ...doc, lines }, id }
}
export function deleteLine(doc, id) {
  const lines = { ...(doc.lines || {}) }
  delete lines[id]
  return { ...doc, lines }
}

export function linePath(doc, keys) {
  const ends = lineEnds(doc, keys)
  if (!ends) return []
  let n = ends[0]
  const out = []
  for (const k of keys) {
    const [a, b] = k.split('|')
    const p = sampleEdge(doc, a, b)
    const P = n === a ? p : [...p].reverse()
    for (const q of out.length ? P.slice(1) : P) out.push(q)
    n = n === a ? b : a
  }
  return out
}

// Paradas automáticas de una línea: cabeceras (a 14 m de cada punta) y una cada 300 m, lejos de las esquinas;
// no pone una donde ya hay otra parada a < 120 m
export function addLineStations(doc, id) {
  const l = doc.lines?.[id]
  const ST = l && LINE_KINDS[kindOf(l)]?.station
  if (!l || !ST) return doc
  const P = linePath(doc, l.keys)
  if (P.length < 2) return doc
  const acc = [0]
  for (let i = 1; i < P.length; i++) acc.push(acc[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z))
  const tot = acc[acc.length - 1]
  if (tot < 40) return doc
  const pointAt = (s) => {
    let i = 1
    while (i < P.length - 1 && acc[i] < s) i++
    const A = P[i - 1]
    const B = P[i]
    const u = Math.max(0, Math.min(1, (s - acc[i - 1]) / (acc[i] - acc[i - 1] || 1)))
    return { x: A.x + (B.x - A.x) * u, z: A.z + (B.z - A.z) * u, dx: B.x - A.x, dz: B.z - A.z }
  }
  const deg = {}
  for (const st of deriveEdges(doc).values()) for (const n of [st.a, st.b]) deg[n] = (deg[n] || 0) + 1
  const corners = Object.entries(doc.nodes).filter(([k]) => deg[k] >= 3).map(([, n]) => n)
  const nearCorner = (x, z) => corners.some((n) => Math.abs(n.x - x) < 22 && Math.abs(n.z - z) < 22 && Math.hypot(n.x - x, n.z - z) < 22)
  const want = [14]
  for (let s = 300; s < tot - 150; s += 300) want.push(s)
  want.push(tot - 14)
  let out = doc
  const stations = () => Object.values(out.places || {}).filter((p) => p.type === ST.type)
  for (const s0 of want) {
    let s = s0
    // Correrla fuera de las esquinas (hasta ±40 m)
    for (const dsh of [0, 12, -12, 24, -24, 36, -36]) {
      const t = Math.max(8, Math.min(tot - 8, s0 + dsh))
      const q = pointAt(t)
      if (!nearCorner(q.x, q.z)) {
        s = t
        break
      }
    }
    const q = pointAt(s)
    if (stations().some((p) => Math.hypot(p.x - q.x, p.z - q.z) < 120)) continue
    const y = Math.max(0, heightAt(out.terrain, q.x, q.z))
    out = addPlace(out, { ...ST, x: q.x, y, z: q.z, ry: Math.atan2(-q.dz, q.dx), line: l.num, autoName: true })
  }
  if (out !== doc) out = nameStations(out)
  return out
}

// Tranvía que llega a una rotonda de autos por 2 o más bocas: la vía cruza la isla por el medio (anillo → centro),
// como en las rotondas reales con tranvía. Los carriles de tranvía sobre el anillo mismo se sacan (no se ven).
export function tramThroughRings(doc) {
  let out = doc
  for (const [rid, r0] of Object.entries(doc.roundabouts || {})) {
    if (!(r0.variant === 'calle' || r0.variant === 'avenida') || !r0.ring?.every((n) => out.nodes[n]) || r0.ring.some((n) => out.nodes[n].lv)) continue
    const ring = new Set(r0.ring)
    const through = new Set(r0.through || [])
    const tram = (k, st) => st.rail === 'tranvia' || out.lanes?.[k] === 'tranvia'
    // Centro: la otra punta de una vía que ya cruza, o un nodo nuevo
    let center = null
    for (const k of through) {
      const st = out.streets[k]
      if (st) center = ring.has(st.a) ? st.b : st.a
    }
    // Vías que se cortan antes de llegar (≤ R + 90 m): carril de tranvía por la calle que sigue hasta el anillo
    // (o vía suelta a la esquina de calle más cercana si la punta está suelta). Solo si llegan 2 o más.
    {
      const E0 = [...deriveEdges(out).values()]
      const tdeg = {}
      const sdeg = {}
      for (const e of E0)
        for (const n of [e.a, e.b]) {
          if (e.rail === 'tranvia' || e.lane === 'tranvia') tdeg[n] = (tdeg[n] || 0) + 1
          if (!e.rail) sdeg[n] = (sdeg[n] || 0) + 1
        }
      const plans = []
      for (const [n, c] of Object.entries(tdeg)) {
        if (c !== 1 || ring.has(n) || out.nodes[n]?.lv) continue
        const N0 = out.nodes[n]
        const dc = Math.hypot(N0.x - r0.x, N0.z - r0.z)
        if (dc > r0.R + 90 || dc < r0.R + 2) continue
        let from = n
        let link = null
        if (!sdeg[n]) {
          from = nearestStreetNode(out, N0.x, N0.z, 25)
          if (!from) continue
          link = from
        }
        let target = null
        let td = 1e9
        for (const rn of r0.ring) {
          const dd = Math.hypot(out.nodes[rn].x - out.nodes[from].x, out.nodes[rn].z - out.nodes[from].z)
          if (dd < td) (td = dd), (target = rn)
        }
        const p = from === target ? { keys: [] } : pathOnStreets(out, from, target, 1.6)
        if (!p) continue
        const keys = p.keys.filter((k) => !(ring.has(out.streets[k]?.a) && ring.has(out.streets[k]?.b)))
        plans.push({ n, link, keys })
      }
      if (plans.length + Object.keys(out.streets).filter((k) => !through.has(k) && (ring.has(out.streets[k].a) !== ring.has(out.streets[k].b)) && tram(k, out.streets[k])).length >= 2 && plans.length) {
        out = { ...out, streets: { ...out.streets }, lanes: { ...(out.lanes || {}) } }
        for (const pl of plans) {
          if (pl.link && pl.link !== pl.n) {
            const k = edgeKey(pl.n, pl.link)
            const [x1, x2] = k.split('|')
            if (!out.streets[k]) out.streets[k] = { a: x1, b: x2, bridge: false, rail: 'tranvia' }
          }
          for (const k of pl.keys) if (out.streets[k] && !out.streets[k].rail && !out.lanes[k]) out.lanes[k] = 'tranvia'
        }
      }
    }
    const arms = new Set()
    const done = new Set()
    for (const [k, st] of Object.entries(out.streets)) {
      const inA = ring.has(st.a)
      const inB = ring.has(st.b)
      if (inA && inB) continue
      if (through.has(k)) {
        done.add(inA ? st.a : st.b)
        continue
      }
      if ((inA || inB) && tram(k, st)) arms.add(inA ? st.a : st.b)
    }
    const ringLanes = Object.entries(out.streets).filter(([k, st]) => ring.has(st.a) && ring.has(st.b) && out.lanes?.[k] === 'tranvia').map(([k]) => k)
    const missing = [...arms].filter((n) => !done.has(n))
    if (!missing.length && !ringLanes.length) continue
    out = { ...out, nodes: { ...out.nodes }, streets: { ...out.streets }, lanes: { ...(out.lanes || {}) }, roundabouts: { ...out.roundabouts } }
    for (const k of ringLanes) delete out.lanes[k]
    if (arms.size + done.size < 2 || !missing.length) continue
    if (!center || !out.nodes[center]) {
      center = `n${out.nextId}`
      out.nextId = out.nextId + 1
      out.nodes[center] = { x: r0.x, y: Math.max(0, heightAt(out.terrain, r0.x, r0.z)), z: r0.z }
    }
    const th = [...through]
    for (const n of missing) {
      const k = edgeKey(n, center)
      const [x1, x2] = k.split('|')
      out.streets[k] = { a: x1, b: x2, bridge: false, rail: 'tranvia' }
      th.push(k)
    }
    out.roundabouts[rid] = { ...r0, through: th }
  }
  return out
}

// Señalización inteligente (doc.smart): la ciudad decide mano única (calles comunes en cuadrícula, alternando como
// en Buenos Aires; doc.oneway[clave] = 1 de la 1.ª a la 2.ª esquina de la clave, −1 al revés), "Pare" o "Ceda el paso"
// en los cruces en T, velocidad máxima en avenidas y "Escuela" alrededor de los colegios. Lo que pone lleva auto 'smart'
// y se rehace cada vez (lo puesto a mano no se toca). Semáforos y sendas de los cruces ya los pone layout solo.
export function clearSmart(doc) {
  const places = { ...doc.places }
  let n = 0
  for (const [k, p] of Object.entries(places)) if (p.auto === 'smart') delete places[k], n++
  if (!n && !doc.oneway) return doc
  const out = { ...doc, places }
  delete out.oneway
  return out
}
export function smartTraffic(doc) {
  let out = clearSmart(doc)
  const E = [...deriveEdges(out).values()].filter((e) => !e.rail && e.kind !== 'peatonal')
  const N = out.nodes
  const ringNodes = new Set(Object.values(out.roundabouts || {}).flatMap((r) => r.ring || []))
  const deg = {}
  const at = {}
  for (const e of E) {
    for (const n of [e.a, e.b]) {
      deg[n] = (deg[n] || 0) + 1
      ;(at[n] ||= []).push(e)
    }
  }
  const byKey = new Map(E.map((e) => [e.key, e]))
  const hwOf = (e) => e.hw || (e.kind === 'bulevar' ? 14 : e.kind === 'avenida' ? 10 : KIND_HW[e.kind] || (out.road || 10) / 2)
  const rank = (e) => (e.kind === 'autopista' || e.kind === 'autovia' ? 3 : e.kind === 'avenida' || e.kind === 'bulevar' ? 2 : 1)
  const plain = (e) => !e.kind && !e.lane && !e.bridge && !e.oneway && !ringNodes.has(e.a) && !ringNodes.has(e.b) && !N[e.a]?.lv && !N[e.b]?.lv
  // 1) Mano única alternada en calles comunes largas
  const oneway = {}
  const lines = streetLines(out).lines.filter((l) => l.keys.length >= 3 && l.keys.every((k) => byKey.has(k) && plain(byKey.get(k))))
  const info = []
  for (const l of lines) {
    const ed = l.keys.map((k) => byKey.get(k))
    const v0 = { x: N[ed[0].b].x - N[ed[0].a].x, z: N[ed[0].b].z - N[ed[0].a].z }
    let ux = 0
    let uz = 0
    const nodes = new Set()
    for (const e of ed) {
      let vx = N[e.b].x - N[e.a].x
      let vz = N[e.b].z - N[e.a].z
      if (vx * v0.x + vz * v0.z < 0) (vx = -vx), (vz = -vz)
      ux += vx
      uz += vz
      nodes.add(e.a).add(e.b)
    }
    const ul = Math.hypot(ux, uz) || 1
    ux /= ul
    uz /= ul
    // Las dos puntas tienen que seguir a otras calles (si no, quedaría una calle sin salida de mano única)
    const ends = [...nodes].filter((n) => l.keys.filter((k) => k.split('|').includes(n)).length === 1)
    if (ends.some((n) => (deg[n] || 0) < 3)) continue
    let th = Math.atan2(uz, ux)
    if (th < 0) th += Math.PI
    if (th >= Math.PI) th -= Math.PI
    if (th > Math.PI / 2) (th -= Math.PI), (ux = -ux), (uz = -uz)
    const mx = [...nodes].reduce((t, n) => t + N[n].x, 0) / nodes.size
    const mz = [...nodes].reduce((t, n) => t + N[n].z, 0) / nodes.size
    info.push({ l, ux, uz, th, off: -Math.sin(th) * mx + Math.cos(th) * mz })
  }
  const buckets = {}
  for (const it of info) (buckets[Math.round(it.th / (Math.PI / 18))] ||= []).push(it)
  for (const list of Object.values(buckets)) {
    list.sort((a, b) => a.off - b.off)
    list.forEach((it, i) => {
      const sg = i % 2 ? -1 : 1
      for (const k of it.l.keys) {
        const [k0, k1] = k.split('|')
        const v = (N[k1].x - N[k0].x) * it.ux + (N[k1].z - N[k0].z) * it.uz
        oneway[k] = v * sg > 0 ? 1 : -1
      }
    })
  }
  // Sin esquinas trampa: si una calle de mano única lleva a una esquina de la que no se puede salir (o sale de una a
  // la que no se puede llegar), esa calle entera vuelve a doble mano
  const lineOf = {}
  info.forEach((it, i) => it.l.keys.forEach((k) => (lineOf[k] = i)))
  for (let pass = 0; pass < 8; pass++) {
    const dirOf = (e) => {
      if (e.oneway) return e.oneway > 0 ? [e.a, e.b] : [e.b, e.a]
      const v = oneway[e.key]
      if (!v) return null
      const [k0, k1] = e.key.split('|')
      return v > 0 ? [k0, k1] : [k1, k0]
    }
    const outN = {}
    const inN = {}
    for (const e of E) {
      const d = dirOf(e)
      if (!d) {
        outN[e.a] = (outN[e.a] || 0) + 1
        outN[e.b] = (outN[e.b] || 0) + 1
        inN[e.a] = (inN[e.a] || 0) + 1
        inN[e.b] = (inN[e.b] || 0) + 1
      } else {
        outN[d[0]] = (outN[d[0]] || 0) + 1
        inN[d[1]] = (inN[d[1]] || 0) + 1
      }
    }
    let bad = false
    for (const k of Object.keys(oneway)) {
      const d = dirOf(byKey.get(k))
      if (!outN[d[1]] || !inN[d[0]]) {
        for (const k2 of info[lineOf[k]].l.keys) delete oneway[k2]
        bad = true
      }
    }
    if (!bad) break
  }
  if (Object.keys(oneway).length) out = { ...out, oneway }
  // ¿Se puede llegar a la esquina n por la calle e? (mano única)
  const intoNode = (e, n) => {
    const v = oneway[e.key]
    if (!v) return true
    const [k0, k1] = e.key.split('|')
    return v > 0 ? k1 === n : k0 === n
  }
  const sign = (variant, e, n, distBack, extra = {}) => {
    // Chapa a la derecha de los autos que llegan a n por e, mirándolos
    const o = e.a === n ? e.b : e.a
    const P = N[n]
    const Q = N[o]
    const l = Math.hypot(P.x - Q.x, P.z - Q.z) || 1
    if (l < distBack + 6) return
    let ux = (P.x - Q.x) / l
    let uz = (P.z - Q.z) / l
    const hw = hwOf(e)
    // Calle curva (30/12, "la señal en el medio de la calle"): el punto y el rumbo salen de la curva real, no de la
    // recta entre las esquinas
    let B0 = { x: P.x - ux * distBack, z: P.z - uz * distBack }
    const C = out.curves?.[e.key]
    if (C) {
      const bz = (t) => ({ x: (1 - t) ** 2 * P.x + 2 * (1 - t) * t * C.x + t * t * Q.x, z: (1 - t) ** 2 * P.z + 2 * (1 - t) * t * C.z + t * t * Q.z })
      let acc = 0, prev = P, t = 0
      for (let i = 1; i <= 200 && acc < distBack; i++) {
        t = i / 200
        const q = bz(t)
        acc += Math.hypot(q.x - prev.x, q.z - prev.z)
        prev = q
      }
      const q2 = bz(Math.max(0, t - 0.01))
      const dl = Math.hypot(q2.x - prev.x, q2.z - prev.z) || 1
      ux = (q2.x - prev.x) / dl
      uz = (q2.z - prev.z) / dl
      B0 = prev
    }
    const x = B0.x - uz * (hw + 1.3)
    const z = B0.z + ux * (hw + 1.3)
    const fy = Math.atan2(-ux, -uz)
    out = addPlace(out, { type: 'senal', variant, x, y: Math.max(0, heightAt(out.terrain, x, z)), z, ry: fy - Math.PI / 2, auto: 'smart', ...extra })
  }
  // 2) Cruces en T: la calle que llega lleva Pare (si desemboca en una avenida) o Ceda el paso
  for (const [n, list] of Object.entries(at)) {
    if (list.length !== 3 || ringNodes.has(n) || N[n]?.lv) continue
    const dirs = list.map((e) => {
      const o = e.a === n ? e.b : e.a
      const l = Math.hypot(N[o].x - N[n].x, N[o].z - N[n].z) || 1
      return { e, x: (N[o].x - N[n].x) / l, z: (N[o].z - N[n].z) / l }
    })
    let through = null
    for (let i = 0; i < 3; i++)
      for (let j = i + 1; j < 3; j++) if (dirs[i].x * dirs[j].x + dirs[i].z * dirs[j].z < -0.85) through = [i, j]
    if (!through) continue
    const stem = dirs[3 - through[0] - through[1]].e
    if (stem.bridge || !intoNode(stem, n)) continue
    const main = Math.max(rank(dirs[through[0]].e), rank(dirs[through[1]].e))
    if (rank(stem) > main) continue
    const R = Math.max(...list.map(hwOf))
    // Calle que llega en diagonal (30/12): el cartel va donde la calle ya salió de la otra (R / seno del ángulo; antes
    // caía en el separador de la autopista) y si entra a una autopista/autovía en diagonal es una incorporación = Ceda
    const sd = dirs[3 - through[0] - through[1]]
    const sn = Math.max(0.3, Math.abs(sd.x * dirs[through[0]].z - sd.z * dirs[through[0]].x))
    const hwyMain = [dirs[through[0]].e, dirs[through[1]].e].some((e) => e.kind === 'autopista' || e.kind === 'autovia')
    sign(main > rank(stem) && !(hwyMain && sn < 0.75) ? 'pare' : 'ceda', stem, n, Math.min(80, R / sn + 4))
  }
  // 3) Velocidad máxima 60 al principio de cada avenida (en los dos sentidos)
  for (const l of streetLines(out).lines) {
    const ed = l.keys.map((k) => byKey.get(k)).filter(Boolean)
    if (!ed.length || !(ed[0].kind === 'avenida' || ed[0].kind === 'bulevar')) continue
    for (const e of [ed[0], ed[ed.length - 1]]) {
      for (const n of [e.a, e.b]) if ((deg[n] || 0) !== 2 || true) {
        const o = e.a === n ? e.b : e.a
        if (intoNode(e, o)) sign('velocidad', e, o, hwOf(e) + 18, { name: '60' })
        break
      }
    }
  }
  // 4) Escuela: en las calles alrededor de cada colegio
  for (const b of Object.values(out.blocks || {})) {
    if (b.use !== 'colegio' || b.loose) continue
    for (let i = 0; i < b.n.length; i++) {
      const e = byKey.get(edgeKey(b.n[i], b.n[(i + 1) % b.n.length]))
      if (!e) continue
      for (const n of [e.a, e.b]) if (intoNode(e, n)) sign('escuela', e, n === e.a ? e.b : e.a, -18)
    }
  }
  return out
}

// Puntas sueltas de calles/avenidas que quedaron encima del asfalto de otra (recta o curva) sin unirse: se parte la
// otra justo ahí (en una curva, la Bézier se parte en dos con de Casteljau, misma forma) y la punta se funde en ese
// nodo; si cae cerca de una esquina de la otra, se funde en esa esquina. Corre en upgradeDoc y al trazar.
// Dos puntas sueltas de calle (no vías ni puentes) a ≤ 4 m: son la misma esquina → se funden (queda la que está a nivel)
// Bajo nivel / elevada que pasa por una esquina a nivel (28/12, captura 14:38 "pasé un bajo nivel sobre una intersección
// y pasa eso"): el trazado se enganchaba a la esquina que ya estaba, entonces cada tramo bajaba y volvía a subir ahí (la
// esquina quedaba a nivel con muros cortados y autos que caían). Si en una esquina a nivel llegan exactamente 2 tramos
// con el mismo nivel (hump o la otra punta con lv del mismo signo), casi en línea (≥ 155°), sin curva, y además otras
// calles a nivel → los 2 tramos se hacen uno solo de punta a punta que pasa por abajo/arriba; la esquina queda para las
// calles que cruzan (layout pone la losa/puente). Líneas, carriles y empedrado pasan al tramo nuevo. Corre en upgradeDoc
// y después de cada calle en Editor.
// Bajo nivel / elevada que termina ENCIMA de otro del mismo signo (28/12, captura 22:58 "que los bajo nivel se unan"):
// la punta (a nivel, por el hump) caía en el medio de la trinchera del otro sin tocarlo → dos trincheras cruzadas con
// muros en el medio. Se parte el otro ahí (curva: de Casteljau) con una esquina al nivel (lv) y la punta se funde en
// ella; los tramos que tocan esa esquina pierden el hump (bajan de su otra punta a la esquina). Vías y calles por igual
// (mismo tipo de vía si son vías). Corre en upgradeDoc y al trazar.
// Puntas de vía que quedan sueltas cerca de otra vía (28/12, captura 23:01 "no tengo manera de unir esas vías": un
// puente de tranvía terminaba con paragolpes a 15 m del tranvía del bulevar): punta suelta (grado 1 en la red de ese
// tipo, a nivel o al mismo nivel) con un nodo de vía del mismo tipo ADELANTE (≤ 40 m, ≥ 45° de la dirección en que
// sigue) → vía suelta nueva entre los dos (los empalmes curvos los arma layout). No a nodos de cochera/estación.
export function joinTrackEnds(doc) {
  let out = doc
  for (const kind of ['tranvia', 'tren']) {
    for (let pass = 0; pass < 40; pass++) {
      const E = [...deriveEdges(out).values()].filter((e) => !e.station && !e.depot && (e.rail === kind || e.lane === kind || (Array.isArray(e.lane) && e.lane.includes(kind))))
      const deg = {}
      for (const e of E) for (const n of [e.a, e.b]) deg[n] = (deg[n] || 0) + 1
      const N = out.nodes
      const lvY = (n) => (N[n]?.lv || 0) + (N[n]?.y || 0)
      let did = false
      for (const e of E) {
        for (const dn of [e.a, e.b]) {
          if (deg[dn] !== 1 || String(dn).startsWith('dep') || !N[dn]) continue
          const P = N[dn]
          const o = N[e.a === dn ? e.b : e.a]
          const C = out.curves?.[e.key]
          const from = C || o
          const ul = Math.hypot(P.x - from.x, P.z - from.z) || 1
          const ux = (P.x - from.x) / ul
          const uz = (P.z - from.z) / ul
          let best = null
          for (const f of E) {
            if (f === e) continue
            for (const m of [f.a, f.b]) {
              if (m === dn || String(m).startsWith('dep') || !N[m]) continue
              const Q = N[m]
              const dd = Math.hypot(Q.x - P.x, Q.z - P.z)
              if (dd > 40 || dd < 0.5 || Math.abs(lvY(m) - lvY(dn)) > 3) continue
              if (((Q.x - P.x) * ux + (Q.z - P.z) * uz) / dd < 0.7) continue
              if (out.streets[edgeKey(dn, m)]) continue
              if (!best || dd < best.d) best = { m, d: dd, br: f.bridge }
            }
          }
          if (!best) continue
          // Vía suelta o puente: se estira la misma hasta ahí (la punta se funde en ese nodo)
          if (out.streets[e.key]?.rail === kind && !out.curves?.[e.key]) {
            out = mergeNodes(out, dn, best.m)
            did = true
            break
          }
          const k = edgeKey(dn, best.m)
          const [x1, x2] = k.split('|')
          // Si alguna de las dos es puente (o el tramo cruza agua), la unión sigue como puente del mismo estilo
          const mid = { x: (P.x + N[best.m].x) / 2, z: (P.z + N[best.m].z) / 2 }
          const wet = out.terrain && heightAt(out.terrain, mid.x, mid.z) < WATER_Y
          const br = e.bridge || best.br || (wet ? 'plano' : false)
          out = { ...out, streets: { ...out.streets, [k]: { a: x1, b: x2, bridge: br, rail: kind, joined: true } } }
          did = true
          break
        }
        if (did) break
      }
      if (!did) break
    }
  }
  return out
}

export function joinLowTracks(doc) {
  let out = doc
  for (let pass = 0; pass < 40; pass++) {
    const E = [...deriveEdges(out).values()]
    const N = out.nodes
    const deg = {}
    for (const e of E) for (const n of [e.a, e.b]) deg[n] = (deg[n] || 0) + 1
    const lvOf = (e) => out.streets?.[e.key]?.lv || N[e.a]?.lv || N[e.b]?.lv || 0
    const hwOf = (e) => e.hw || (e.rail ? 3.5 : KIND_HW[e.kind] || (out.road || 10) / 2)
    const low = E.filter((e) => lvOf(e) && !e.bridge && !e.inBlock && out.streets?.[e.key])
    let did = false
    for (const e0 of low) {
      const s0 = Math.sign(lvOf(e0))
      for (const dn of [e0.a, e0.b]) {
        const P = N[dn]
        if (deg[dn] !== 1 || !P || (P.lv && Math.sign(P.lv) !== s0)) continue
        let best = null
        for (const e of low) {
          if (e === e0 || e.a === dn || e.b === dn || Math.sign(lvOf(e)) !== s0) continue
          if (!!e.rail !== !!e0.rail || (e.rail && e.rail !== e0.rail)) continue
          const A = N[e.a]
          const B = N[e.b]
          const hw = hwOf(e)
          if (Math.min(A.x, B.x) - hw - 40 > P.x || Math.max(A.x, B.x) + hw + 40 < P.x || Math.min(A.z, B.z) - hw - 40 > P.z || Math.max(A.z, B.z) + hw + 40 < P.z) continue
          const pts = sampleEdge(out, e.a, e.b)
          for (let i = 1; i < pts.length; i++) {
            const Q = pts[i - 1]
            const R = pts[i]
            const ex = R.x - Q.x
            const ez = R.z - Q.z
            const u = Math.max(0, Math.min(1, ((P.x - Q.x) * ex + (P.z - Q.z) * ez) / (ex * ex + ez * ez || 1)))
            const dd = Math.hypot(P.x - Q.x - ex * u, P.z - Q.z - ez * u)
            if (dd <= hw + hwOf(e0) + 2 && (!best || dd < best.d)) best = { e, d: dd, t: (i - 1 + u) / (pts.length - 1), x: Q.x + ex * u, z: Q.z + ez * u }
          }
        }
        if (!best) continue
        const { e, t } = best
        const lv = lvOf(e)
        const A = N[e.a]
        const B = N[e.b]
        // Muy cerca de una punta del otro: se usa esa (si está a nivel, pasa al nivel)
        const near = [e.a, e.b].find((k) => Math.hypot(N[k].x - best.x, N[k].z - best.z) < hwOf(e) + hwOf(e0) + 2)
        let next = { ...out, nodes: { ...out.nodes }, streets: { ...out.streets }, curves: { ...(out.curves || {}) }, lanes: { ...(out.lanes || {}) }, pave: { ...(out.pave || {}) }, streetNames: { ...(out.streetNames || {}) } }
        let J = near
        if (!J) {
          const C = out.curves?.[e.key]
          const old = out.streets[e.key]
          J = `n${next.nextId}`
          next.nextId = next.nextId + 1
          const lerp = (p, q, k) => ({ x: p.x + (q.x - p.x) * k, z: p.z + (q.z - p.z) * k })
          let M
          let c1 = null
          let c2 = null
          if (C) {
            c1 = lerp(A, C, t)
            c2 = lerp(C, B, t)
            M = lerp(c1, c2, t)
          } else M = lerp(A, B, t)
          next.nodes[J] = { x: M.x, y: (A.y ?? 0) + ((B.y ?? 0) - (A.y ?? 0)) * t, z: M.z }
          delete next.streets[e.key]
          delete next.curves[e.key]
          const keys = []
          for (const [p0, p1, cc] of [
            [e.a, J, c1],
            [J, e.b, c2],
          ]) {
            const k2 = edgeKey(p0, p1)
            keys.push(k2)
            const [x1, x2] = k2.split('|')
            next.streets[k2] = { ...old, a: x1, b: x2 }
            if (cc) next.curves[k2] = cc
            for (const m of ['lanes', 'pave', 'streetNames']) if (out[m]?.[e.key]) next[m][k2] = out[m][e.key]
          }
          for (const m of ['lanes', 'pave', 'streetNames']) delete next[m][e.key]
          if (out.lines) {
            const lines = {}
            for (const [lid, l] of Object.entries(out.lines)) {
              const i = (l.keys || []).indexOf(e.key)
              if (i < 0) {
                lines[lid] = l
                continue
              }
              const prev = l.keys[i - 1]
              const nxt = l.keys[i + 1]
              const fwd = prev ? prev.split('|').includes(e.a) : nxt ? nxt.split('|').includes(e.b) : true
              lines[lid] = { ...l, keys: [...l.keys.slice(0, i), ...(fwd ? keys : [keys[1], keys[0]]), ...l.keys.slice(i + 1)] }
            }
            next.lines = lines
          }
        }
        next.nodes[J] = { ...next.nodes[J], lv }
        next = mergeNodes(next, dn, J)
        // Los tramos que llegan a J: sin hump (el nivel lo da la esquina)
        const streets = { ...next.streets }
        for (const [k, st] of Object.entries(streets)) {
          if (!k.split('|').includes(J) || !st.lv) continue
          const ns = { ...st }
          delete ns.lv
          streets[k] = ns
        }
        out = { ...next, streets }
        did = true
        break
      }
      if (did) break
    }
    if (!did) {
      const X = lowCrossing(out, low, lvOf)
      if (X) {
        out = X
        did = true
      }
    }
    if (!did) break
  }
  return out
}

// Dos bajo nivel (o dos elevadas) del mismo signo y tipo que se cruzan en X sin esquina (28/12, captura 23:18) →
// se parten los dos en el cruce y queda una esquina J con ese nivel (empalmes; muros de corrido).
function lowCrossing(out, low, lvOf) {
  const N = out.nodes
  const seg = low.map((e) => ({ e, pts: sampleEdge(out, e.a, e.b) }))
  for (let i = 0; i < seg.length; i++) {
    for (let j = i + 1; j < seg.length; j++) {
      const a = seg[i]
      const b = seg[j]
      const e1 = a.e
      const e2 = b.e
      if ([e1.a, e1.b].some((n) => n === e2.a || n === e2.b)) continue
      if (Math.sign(lvOf(e1)) !== Math.sign(lvOf(e2)) || !!e1.rail !== !!e2.rail || (e1.rail && e1.rail !== e2.rail)) continue
      for (let p = 1; p < a.pts.length; p++) {
        for (let q = 1; q < b.pts.length; q++) {
          const P0 = a.pts[p - 1]
          const P1 = a.pts[p]
          const Q0 = b.pts[q - 1]
          const Q1 = b.pts[q]
          const rx = P1.x - P0.x
          const rz = P1.z - P0.z
          const sx = Q1.x - Q0.x
          const sz = Q1.z - Q0.z
          const den = rx * sz - rz * sx
          if (Math.abs(den) < 1e-6) continue
          const u = ((Q0.x - P0.x) * sz - (Q0.z - P0.z) * sx) / den
          const v = ((Q0.x - P0.x) * rz - (Q0.z - P0.z) * rx) / den
          if (u < 0 || u > 1 || v < 0 || v > 1) continue
          const t1 = (p - 1 + u) / (a.pts.length - 1)
          const t2 = (q - 1 + v) / (b.pts.length - 1)
          // Cerca de las puntas lo resuelve la otra regla (punta sobre el otro)
          const L1 = edgeLen(a.pts)
          const L2 = edgeLen(b.pts)
          if (t1 * L1 < 6 || (1 - t1) * L1 < 6 || t2 * L2 < 6 || (1 - t2) * L2 < 6) continue
          const lv = lvOf(e1)
          let next = splitEdgeAtT(out, e1, t1)
          const J1 = next.J
          next = splitEdgeAtT(next.doc, e2, t2)
          const J2 = next.J
          let d2 = next.doc
          d2 = { ...d2, nodes: { ...d2.nodes, [J1]: { ...d2.nodes[J1], lv } } }
          d2 = mergeNodes(d2, J2, J1)
          const streets = { ...d2.streets }
          for (const [k, st] of Object.entries(streets)) {
            if (!k.split('|').includes(J1) || !st.lv) continue
            const ns = { ...st }
            delete ns.lv
            streets[k] = ns
          }
          return { ...d2, streets }
        }
      }
    }
  }
  return null
}

function edgeLen(pts) {
  let l = 0
  for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z)
  return l
}

// Parte la cuadra e en t (0…1; curva con de Casteljau; lanes/pave/streetNames/lines) → { doc, J }
function splitEdgeAtT(out, e, t) {
  const N = out.nodes
  const A = N[e.a]
  const B = N[e.b]
  const C = out.curves?.[e.key]
  const old = out.streets[e.key]
  const next = { ...out, nodes: { ...out.nodes }, streets: { ...out.streets }, curves: { ...(out.curves || {}) }, lanes: { ...(out.lanes || {}) }, pave: { ...(out.pave || {}) }, streetNames: { ...(out.streetNames || {}) } }
  const J = `n${next.nextId}`
  next.nextId = next.nextId + 1
  const lerp = (p, q, k) => ({ x: p.x + (q.x - p.x) * k, z: p.z + (q.z - p.z) * k })
  let M
  let c1 = null
  let c2 = null
  if (C) {
    c1 = lerp(A, C, t)
    c2 = lerp(C, B, t)
    M = lerp(c1, c2, t)
  } else M = lerp(A, B, t)
  next.nodes[J] = { x: M.x, y: (A.y ?? 0) + ((B.y ?? 0) - (A.y ?? 0)) * t, z: M.z }
  delete next.streets[e.key]
  delete next.curves[e.key]
  const keys = []
  for (const [p0, p1, cc] of [
    [e.a, J, c1],
    [J, e.b, c2],
  ]) {
    const k2 = edgeKey(p0, p1)
    keys.push(k2)
    const [x1, x2] = k2.split('|')
    next.streets[k2] = { ...old, a: x1, b: x2 }
    if (cc) next.curves[k2] = cc
    for (const m of ['lanes', 'pave', 'streetNames']) if (out[m]?.[e.key]) next[m][k2] = out[m][e.key]
  }
  for (const m of ['lanes', 'pave', 'streetNames']) delete next[m][e.key]
  if (out.lines) {
    const lines = {}
    for (const [lid, l] of Object.entries(out.lines)) {
      const i = (l.keys || []).indexOf(e.key)
      if (i < 0) {
        lines[lid] = l
        continue
      }
      const prev = l.keys[i - 1]
      const nxt = l.keys[i + 1]
      const fwd = prev ? prev.split('|').includes(e.a) : nxt ? nxt.split('|').includes(e.b) : true
      lines[lid] = { ...l, keys: [...l.keys.slice(0, i), ...(fwd ? keys : [keys[1], keys[0]]), ...l.keys.slice(i + 1)] }
    }
    next.lines = lines
  }
  return { doc: next, J }
}

export function passUnderCrossings(doc) {
  let d = doc
  for (let pass = 0; pass < 60; pass++) {
    const E = deriveEdges(d)
    const at = {}
    for (const e of E.values()) for (const n of [e.a, e.b]) (at[n] ||= []).push(e)
    const levelOf = (e, n) => {
      const st = d.streets?.[e.key]
      if (!st || st.bridge || st.rail || d.curves?.[e.key]) return 0
      const o = e.a === n ? e.b : e.a
      const lo = d.nodes[o]?.lv || 0
      return Math.sign(st.lv || lo || 0)
    }
    let done = false
    for (const [n, es] of Object.entries(at)) {
      const X = d.nodes[n]
      if (!X || X.lv || es.length < 3) continue
      const lowE = es.filter((e) => levelOf(e, n) !== 0)
      if (lowE.length !== 2 || levelOf(lowE[0], n) !== levelOf(lowE[1], n)) continue
      const others = es.filter((e) => !lowE.includes(e))
      if (!others.length) continue
      const [e1, e2] = lowE
      const a = e1.a === n ? e1.b : e1.a
      const b = e2.a === n ? e2.b : e2.a
      if (a === b) continue
      const A = d.nodes[a]
      const B = d.nodes[b]
      const ux = A.x - X.x
      const uz = A.z - X.z
      const vx = B.x - X.x
      const vz = B.z - X.z
      const cos = (ux * vx + uz * vz) / ((Math.hypot(ux, uz) * Math.hypot(vx, vz)) || 1)
      if (cos > Math.cos((155 * Math.PI) / 180)) continue
      const k = edgeKey(a, b)
      if (d.streets[k] || E.has(k)) continue
      const s1 = d.streets[e1.key]
      const s2 = d.streets[e2.key]
      const lv = s1.lv || s2.lv
      const [x1, x2] = k.split('|')
      const ns = { ...s1, a: x1, b: x2 }
      delete ns.lv
      // Si las dos puntas quedan a nivel, el tramo nuevo lleva el nivel en el medio (hump)
      if (!(A.lv || 0) && !(B.lv || 0) && lv) ns.lv = lv
      const streets = { ...d.streets, [k]: ns }
      delete streets[e1.key]
      delete streets[e2.key]
      const next = { ...d, streets }
      for (const m of ['lanes', 'pave', 'streetNames', 'oneway']) {
        if (!d[m]?.[e1.key] && !d[m]?.[e2.key]) continue
        const o = { ...d[m] }
        let v = o[e1.key] ?? o[e2.key]
        // oneway (±1 de la 1.ª esquina de la clave a la 2.ª): se recalcula con el sentido del tramo de a
        if (m === 'oneway' && o[e1.key]) {
          const [p1] = e1.key.split('|')
          const fromA = (p1 === a) === (o[e1.key] > 0)
          v = fromA === (x1 === a) ? 1 : -1
        }
        delete o[e1.key]
        delete o[e2.key]
        o[k] = v
        next[m] = o
      }
      if (d.lines) {
        const lines = {}
        for (const [lid, l] of Object.entries(d.lines)) {
          const K = l.keys || []
          const out = []
          for (let i = 0; i < K.length; i++) {
            if ((K[i] === e1.key && K[i + 1] === e2.key) || (K[i] === e2.key && K[i + 1] === e1.key)) (out.push(k), i++)
            else if (K[i] === e1.key || K[i] === e2.key) out.push(k)
            else out.push(K[i])
          }
          lines[lid] = out.length === K.length && out.every((x, i) => x === K[i]) ? l : { ...l, keys: out }
        }
        next.lines = lines
      }
      d = next
      done = true
      break
    }
    if (!done) break
  }
  return trimEndsOverTrench(d)
}

// Calle sin salida que termina ENCIMA de un bajo nivel que pasa sin tocarla (28/12, captura 16:50: la calle corta
// quedaba con una losa redonda colgando sobre la trinchera): la punta se corre hacia atrás por su propia calle hasta
// el borde de la trinchera (medio ancho del bajo nivel + 1,5 m). Lógica general: vale para cualquier ciudad.
// Puentes que se meten en la esquina o siguen sobre tierra (28/12, capturas 21:50–21:55): el puente es solo lo que
// cruza el agua. Por cada punta de un puente de calle (no vía suelta ni peatonal, recto): tramo seco desde la punta
// (terreno sobre el agua y fuera del cuerpo de una costanera) y, si la punta es una esquina de 3+ calles, el lugar que
// ocupa la esquina (medio ancho mayor de las otras + 5 m). Se corta lo mayor de los dos (dejando 4 m de tierra para la
// rampa) y ese pedazo pasa a ser calle común (con su carril de tranvía y su nombre): la esquina queda entre calles y
// la parada que estaba en la punta queda en la calle. Puentecitos (< 30 m) enteros sobre tierra que no cruzan nada =
// calle común. Idempotente (lo que queda ya no tiene tierra en la punta ni esquina).
export function shortenBridges(doc) {
  const E = [...deriveEdges(doc).values()]
  const at = {}
  for (const e of E) for (const n of [e.a, e.b]) (at[n] ||= []).push(e)
  const hwOf = (e) => e.hw || KIND_HW[doc.streets?.[e.key]?.kind || e.kind] || (doc.road || 10) / 2
  const costas = Object.values(doc.places || {})
    .filter((p) => p.type === 'costanera' && p.d > 0)
    .map((p) => ({ x: p.x, z: p.z, ux: Math.sin(p.ry || 0), uz: Math.cos(p.ry || 0), h: p.d / 2, w: (p.w || COSTA_W[p.variant] || 10) + 1 }))
  const inCosta = (x, z) => costas.some((c) => {
    const dx = x - c.x
    const dz = z - c.z
    return Math.abs(dx * c.ux + dz * c.uz) < c.h + 1 && Math.abs(dx * c.uz - dz * c.ux) < c.w
  })
  const wet = (x, z) => heightAt(doc.terrain, x, z) < WATER_Y || inCosta(x, z)
  // Pasa por encima de otra calle/vía (sin tocarla): ese puentecito sí hace falta
  const crosses = (e, A, B) => E.some((o) => {
    if (o === e || o.a === e.a || o.a === e.b || o.b === e.a || o.b === e.b) return false
    const C = doc.nodes[o.a]
    const D = doc.nodes[o.b]
    if (!C || !D) return false
    const d1 = (B.x - A.x) * (C.z - A.z) - (B.z - A.z) * (C.x - A.x)
    const d2 = (B.x - A.x) * (D.z - A.z) - (B.z - A.z) * (D.x - A.x)
    const d3 = (D.x - C.x) * (A.z - C.z) - (D.z - C.z) * (A.x - C.x)
    const d4 = (D.x - C.x) * (B.z - C.z) - (D.z - C.z) * (B.x - C.x)
    return d1 * d2 < 0 && d3 * d4 < 0
  })
  let out = doc
  const plain = (st) => {
    const { bridge, foot, roof, ...rest } = st // eslint-disable-line no-unused-vars
    return rest
  }
  for (const e of E) {
    const st = doc.streets?.[e.key]
    if (!st?.bridge || st.rail || st.kind === 'peatonal' || st.lv || e.inBlock || doc.curves?.[e.key]) continue
    const A = doc.nodes[e.a]
    const B = doc.nodes[e.b]
    if (!A || !B || A.lv || B.lv) continue
    const L = Math.hypot(B.x - A.x, B.z - A.z)
    if (L < 1) continue
    const ux = (B.x - A.x) / L
    const uz = (B.z - A.z) / L
    // Seco desde cada punta (de a 2 m)
    const dryFrom = (P, sx, sz) => {
      let s = 0
      while (s < L && !wet(P.x + sx * s, P.z + sz * s)) s += 2
      return s
    }
    const dA = dryFrom(A, ux, uz)
    if (dA >= L) {
      if (L < 30 && !crosses(e, A, B)) out = { ...out, streets: { ...out.streets, [e.key]: plain(out.streets[e.key]) } }
      continue
    }
    const dB = dryFrom(B, -ux, -uz)
    // Esquina = llegan calles que doblan (las que siguen derecho en la misma línea, como la continuación o un tramo
    // repetido encima, no cuentan)
    const need = (n) => {
      const N = doc.nodes[n]
      const o = (at[n] || []).filter((x) => {
        if (x === e) return false
        const O = doc.nodes[x.a === n ? x.b : x.a]
        if (!O || !N) return true
        const l = Math.hypot(O.x - N.x, O.z - N.z) || 1
        return Math.abs(((O.x - N.x) * ux + (O.z - N.z) * uz) / l) < 0.9
      })
      return o.length >= 1 && (at[n] || []).length >= 3 ? Math.max(...o.map(hwOf)) + 5 : 0
    }
    // Lo que pasa por encima de otra calle/vía en tierra sigue siendo puente: el corte llega hasta 15 m antes del
    // primer cruce (una autopista elevada sobre la ciudad no baja a nivel)
    const firstCross = (P, sx, sz, skip) => {
      let best = L
      for (const o of E) {
        if (o === e || o.a === e.a || o.a === e.b || o.b === e.a || o.b === e.b) continue
        const C = doc.nodes[o.a]
        const D = doc.nodes[o.b]
        if (!C || !D) continue
        const ex = D.x - C.x
        const ez = D.z - C.z
        const den = sx * ez - sz * ex
        if (Math.abs(den) < 1e-9) continue
        const t = ((C.x - P.x) * ez - (C.z - P.z) * ex) / den
        const u = ((C.x - P.x) * sz - (C.z - P.z) * sx) / den
        // Lo que se cruza dentro de la esquina (vías que doblan ahí) no cuenta
        if (t > skip && t < best && u > 0 && u < 1) best = t
      }
      return best - 15
    }
    const nA = need(e.a)
    const nB = need(e.b)
    let cA = Math.min(Math.max(dA - 4, nA), Math.max(nA, firstCross(A, ux, uz, nA + 10)))
    let cB = Math.min(Math.max(dB - 4, nB), Math.max(nB, firstCross(B, -ux, -uz, nB + 10)))
    if (cA < 6) cA = 0
    if (cB < 6) cB = 0
    if (!cA && !cB) continue
    // Que quede un puente de verdad (≥ 30 m): si no alcanza, se achica lo que se corta en proporción
    const room = L - 30
    if (room <= 0) continue
    if (cA + cB > room) {
      const f = room / (cA + cB)
      cA *= f
      cB *= f
      if (cA < 6) cA = 0
      if (cB < 6) cB = 0
    }
    let key = e.key
    let a = e.a
    let b = e.b
    for (const [end, c] of [['a', cA], ['b', cB]]) {
      if (!c) continue
      const P = out.nodes[a]
      const Q = out.nodes[b]
      const l = Math.hypot(Q.x - P.x, Q.z - P.z)
      const t = end === 'a' ? c / l : 1 - c / l
      const r = splitStreetAt(out, { key, a, b, x: P.x + (Q.x - P.x) * t, z: P.z + (Q.z - P.z) * t, straight: true })
      if (!r) break
      out = r.doc
      const land = end === 'a' ? edgeKey(a, r.id) : edgeKey(r.id, b)
      out.streets[land] = plain(out.streets[land])
      // El puente sigue en el otro pedazo
      if (end === 'a') a = r.id
      else b = r.id
      key = edgeKey(a, b)
    }
  }
  return out
}

function trimEndsOverTrench(doc) {
  const E = [...deriveEdges(doc).values()]
  const deg = {}
  for (const e of E) for (const n of [e.a, e.b]) deg[n] = (deg[n] || 0) + 1
  const hwOf = (e) => e.hw || KIND_HW[doc.streets?.[e.key]?.kind || e.kind] || (doc.road || 10) / 2
  const low = E.filter((e) => {
    const st = doc.streets?.[e.key]
    if (!st || st.bridge) return false
    return (st.lv || 0) < 0 || (doc.nodes[e.a]?.lv || 0) < 0 || (doc.nodes[e.b]?.lv || 0) < 0
  })
  if (!low.length) return doc
  let nodes = null
  for (const e of E) {
    const st = doc.streets?.[e.key]
    if (!st || st.rail || st.bridge || st.lv || e.inBlock || doc.curves?.[e.key]) continue
    for (const [n, o] of [[e.a, e.b], [e.b, e.a]]) {
      const P = doc.nodes[n]
      const O = doc.nodes[o]
      if (deg[n] !== 1 || !P || !O || P.lv || P.lot) continue
      const len = Math.hypot(P.x - O.x, P.z - O.z)
      if (len < 8) continue
      const ux = (P.x - O.x) / len
      const uz = (P.z - O.z) / len
      // Bajo nivel más cercano que pasa por la punta sin tocarla
      let best = null
      for (const l of low) {
        if (l.a === n || l.b === n) continue
        const A = doc.nodes[l.a]
        const B = doc.nodes[l.b]
        const dx = B.x - A.x
        const dz = B.z - A.z
        const L2 = dx * dx + dz * dz || 1
        const t = Math.max(0, Math.min(1, ((P.x - A.x) * dx + (P.z - A.z) * dz) / L2))
        if (t <= 0.02 || t >= 0.98) continue
        const dd = Math.hypot(A.x + dx * t - P.x, A.z + dz * t - P.z)
        const need = hwOf(l) + 1.5
        if (dd < need && (!best || dd < best.dd)) best = { dd, A, B, need }
      }
      if (!best) continue
      // Retroceder por la calle hasta salir de la franja del bajo nivel
      const { A, B, need } = best
      const dx = B.x - A.x
      const dz = B.z - A.z
      const L2 = dx * dx + dz * dz || 1
      const distAt = (x, z) => {
        const t = Math.max(0, Math.min(1, ((x - A.x) * dx + (z - A.z) * dz) / L2))
        return Math.hypot(A.x + dx * t - x, A.z + dz * t - z)
      }
      let back = 0
      while (back < len - 5 && distAt(P.x - ux * back, P.z - uz * back) < need + hwOf(e) + 0.5) back += 0.5
      if (back <= 0 || back >= len - 5) continue
      nodes ||= { ...doc.nodes }
      nodes[n] = { ...P, x: P.x - ux * back, z: P.z - uz * back }
    }
  }
  return nodes ? { ...doc, nodes } : doc
}

export function joinLooseEnds(doc) {
  let out = doc
  for (let guard = 0; guard < 200; guard++) {
    const E = [...deriveEdges(out).values()]
    const deg = {}
    for (const e of E) for (const n of [e.a, e.b]) deg[n] = (deg[n] || 0) + 1
    const loose = []
    for (const e of E) {
      if (e.rail || e.bridge || e.inBlock || e.kind === 'peatonal') continue
      for (const n of [e.a, e.b]) if (deg[n] === 1) loose.push(n)
    }
    let pair = null
    for (let i = 0; i < loose.length && !pair; i++)
      for (let j = i + 1; j < loose.length; j++) {
        const A = out.nodes[loose[i]]
        const B = out.nodes[loose[j]]
        if (Math.hypot(A.x - B.x, A.z - B.z) <= 4) {
          pair = (A.lv || 0) && !(B.lv || 0) ? [loose[i], loose[j]] : [loose[j], loose[i]]
          break
        }
      }
    if (!pair) break
    out = mergeNodes(out, pair[0], pair[1])
  }
  return out
}

// Punta suelta (a nivel) que APUNTA a otra calle a ≤ 20 m de su asfalto (o a otra punta): se agrega el tramo que falta
// (calle del mismo tipo) hasta esa calle, partiéndola si hace falta, o hasta la esquina/punta de la otra si queda cerca.
// Antes solo se unían si la punta tocaba el asfalto (joinEndsOnRoads) → cruces "que no se unen" y autos amontonados.
export function joinNearEnds(doc) {
  let out = doc
  for (let guard = 0; guard < 200; guard++) {
    const E = [...deriveEdges(out).values()]
    const deg = {}
    for (const e of E) for (const n of [e.a, e.b]) deg[n] = (deg[n] || 0) + 1
    const ring = new Set(Object.values(out.roundabouts || {}).flatMap((r) => r.ring || []))
    const N = out.nodes
    const hwOf = (e) => e.hw || KIND_HW[e.kind] || (out.road || 10) / 2
    let did = false
    for (const e0 of E) {
      if (e0.rail || e0.bridge || e0.kind === 'peatonal' || e0.inBlock || !out.streets[e0.key]) continue
      for (const dn of [e0.a, e0.b]) {
        const P = N[dn]
        if (deg[dn] !== 1 || !P || P.lv || P.lot || ring.has(dn) || String(dn).startsWith('dep:')) continue
        // Rumbo de la punta: desde 12 m antes sobre la calle
        const pts0 = sampleEdge(out, e0.a, e0.b)
        const seq = dn === e0.b ? pts0 : [...pts0].reverse()
        let Q0 = seq[0]
        for (let i = seq.length - 2; i >= 0; i--) if (Math.hypot(seq[i].x - P.x, seq[i].z - P.z) >= 12) {
          Q0 = seq[i]
          break
        }
        const ul = Math.hypot(P.x - Q0.x, P.z - Q0.z) || 1
        const ux = (P.x - Q0.x) / ul
        const uz = (P.z - Q0.z) / ul
        const hw0 = hwOf(e0)
        let best = null
        for (const e of E) {
          if (e === e0 || e.rail || e.bridge || e.kind === 'peatonal' || e.a === dn || e.b === dn) continue
          const A = N[e.a]
          const B = N[e.b]
          if (!A || !B || A.lv || B.lv || out.streets?.[e.key]?.lv) continue // bajo nivel / elevada (hump): otro nivel
          const hw = hwOf(e)
          if (Math.min(A.x, B.x) - hw - 40 > P.x || Math.max(A.x, B.x) + hw + 40 < P.x || Math.min(A.z, B.z) - hw - 40 > P.z || Math.max(A.z, B.z) + hw + 40 < P.z) continue
          const pts = sampleEdge(out, e.a, e.b)
          for (let i = 1; i < pts.length; i++) {
            const Q = pts[i - 1]
            const R = pts[i]
            const ex = R.x - Q.x
            const ez = R.z - Q.z
            const l2 = ex * ex + ez * ez || 1
            const v = Math.max(0, Math.min(1, ((P.x - Q.x) * ex + (P.z - Q.z) * ez) / l2))
            const x = Q.x + ex * v
            const z = Q.z + ez * v
            const d = Math.hypot(P.x - x, P.z - z)
            const gap = d - hw
            // Llega en diagonal (30/12, captura 14:20 "la calle no se une a la autopista"): siguiendo el rumbo de la
            // punta hasta cortar el eje de la otra (antes solo valía si apuntaba al punto más cercano, dot ≥ 0,6)
            const den = ux * ez - uz * ex
            if (Math.abs(den) > 1e-6) {
              const sR = ((Q.x - P.x) * ez - (Q.z - P.z) * ex) / den
              const vR = ((Q.x - P.x) * uz - (Q.z - P.z) * ux) / den
              const sin = Math.abs(den) / Math.sqrt(l2)
              if (sR > 0.5 && vR >= 0 && vR <= 1 && sR <= hw / Math.max(0.35, sin) + 20 && sin > 0.35) {
                const xr = Q.x + ex * vR, zr = Q.z + ez * vR
                if (!best || sR < best.d) best = { e, d: sR, t: (i - 1 + vR) / (pts.length - 1), x: xr, z: zr, hw }
                continue
              }
            }
            if (gap > 20 || d < 0.5) continue
            // Tiene que estar adelante de la punta
            if (((x - P.x) * ux + (z - P.z) * uz) / d < 0.6) continue
            if (!best || d < best.d) best = { e, d, t: (i - 1 + v) / (pts.length - 1), x, z, hw }
          }
        }
        if (!best) continue
        const { e, hw } = best
        let next = { ...out, nodes: { ...out.nodes }, streets: { ...out.streets }, curves: { ...(out.curves || {}) }, lanes: { ...(out.lanes || {}) }, pave: { ...(out.pave || {}) }, streetNames: { ...(out.streetNames || {}) } }
        // Destino: la esquina/punta de la otra si queda cerca; si no, la parte en t
        let tid = [e.a, e.b].find((k) => Math.hypot(N[k].x - best.x, N[k].z - best.z) < hw + hw0 + 2)
        if (!tid) {
          if (e.inBlock || !out.streets[e.key]) continue
          const A = N[e.a]
          const B = N[e.b]
          const t = best.t
          const C = out.curves?.[e.key]
          const old = out.streets[e.key]
          tid = `n${next.nextId}`
          next.nextId = next.nextId + 1
          const lerp = (p, q, k) => ({ x: p.x + (q.x - p.x) * k, z: p.z + (q.z - p.z) * k })
          let M
          let c1 = null
          let c2 = null
          if (C) {
            c1 = lerp(A, C, t)
            c2 = lerp(C, B, t)
            M = lerp(c1, c2, t)
          } else M = lerp(A, B, t)
          next.nodes[tid] = { x: M.x, y: (A.y ?? 0) + ((B.y ?? 0) - (A.y ?? 0)) * t, z: M.z }
          delete next.streets[e.key]
          delete next.curves[e.key]
          for (const [p0, p1, cc] of [
            [e.a, tid, c1],
            [tid, e.b, c2],
          ]) {
            const k2 = edgeKey(p0, p1)
            const [x1, x2] = k2.split('|')
            next.streets[k2] = { ...old, a: x1, b: x2 }
            if (cc) next.curves[k2] = cc
            for (const m of ['lanes', 'pave', 'streetNames']) if (out[m]?.[e.key]) next[m][k2] = out[m][e.key]
          }
          for (const m of ['lanes', 'pave', 'streetNames']) delete next[m][e.key]
        }
        const k3 = edgeKey(dn, tid)
        if (next.streets[k3]) continue
        const [y1, y2] = k3.split('|')
        const src = out.streets[e0.key]
        next.streets[k3] = { a: y1, b: y2, bridge: false, ...(src.kind ? { kind: src.kind } : {}), ...(src.hw ? { hw: src.hw } : {}), joined: true }
        if (out.lanes?.[e0.key]) next.lanes[k3] = out.lanes[e0.key]
        if (out.pave?.[e0.key]) next.pave[k3] = out.pave[e0.key]
        out = next
        did = true
        break
      }
      if (did) break
    }
    if (!did) break
  }
  return out
}

export function joinEndsOnRoads(doc) {
  let out = doc
  for (let guard = 0; guard < 300; guard++) {
    const E = [...deriveEdges(out).values()]
    const deg = {}
    for (const e of E) for (const n of [e.a, e.b]) deg[n] = (deg[n] || 0) + 1
    const ring = new Set(Object.values(out.roundabouts || {}).flatMap((r) => r.ring || []))
    const N = out.nodes
    const hwOf = (e) => e.hw || KIND_HW[e.kind] || (out.road || 10) / 2
    let did = false
    for (const e0 of E) {
      if (e0.rail || e0.bridge) continue
      for (const dn of [e0.a, e0.b]) {
        const P = N[dn]
        if (deg[dn] !== 1 || !P || P.lv || P.lot || ring.has(dn) || String(dn).startsWith('dep:')) continue
        const hw0 = hwOf(e0)
        let best = null
        for (const e of E) {
          if (e === e0 || e.rail || e.bridge || e.a === dn || e.b === dn) continue
          const A = N[e.a]
          const B = N[e.b]
          if (!A || !B || A.lv || B.lv || out.streets?.[e.key]?.lv) continue // bajo nivel / elevada (hump): otro nivel
          const hw = hwOf(e)
          if (Math.min(A.x, B.x) - hw - 60 > P.x || Math.max(A.x, B.x) + hw + 60 < P.x || Math.min(A.z, B.z) - hw - 60 > P.z || Math.max(A.z, B.z) + hw + 60 < P.z) continue
          const pts = sampleEdge(out, e.a, e.b)
          for (let i = 1; i < pts.length; i++) {
            const Q = pts[i - 1]
            const R = pts[i]
            const ex = R.x - Q.x
            const ez = R.z - Q.z
            const l2 = ex * ex + ez * ez || 1
            const u = Math.max(0, Math.min(1, ((P.x - Q.x) * ex + (P.z - Q.z) * ez) / l2))
            const d = Math.hypot(P.x - Q.x - ex * u, P.z - Q.z - ez * u)
            if (d <= hw + Math.min(3, hw0 * 0.3) && (!best || d < best.d)) best = { e, d, t: (i - 1 + u) / (pts.length - 1), x: Q.x + ex * u, z: Q.z + ez * u, hw }
          }
        }
        if (!best) continue
        const { e, hw } = best
        const A = N[e.a]
        const B = N[e.b]
        // Cerca de una esquina de la otra: ahí mismo
        const near = [e.a, e.b].find((k) => Math.hypot(N[k].x - best.x, N[k].z - best.z) < hw + hw0 + 2)
        if (near) {
          out = mergeNodes(out, dn, near)
          did = true
          break
        }
        if (e.inBlock || !out.streets[e.key]) continue
        // Partir la otra calle en t
        const t = best.t
        const C = out.curves?.[e.key]
        const old = out.streets[e.key]
        const next = { ...out, nodes: { ...out.nodes }, streets: { ...out.streets }, curves: { ...(out.curves || {}) }, lanes: { ...(out.lanes || {}) }, pave: { ...(out.pave || {}) }, streetNames: { ...(out.streetNames || {}) } }
        const id = `n${next.nextId}`
        next.nextId = next.nextId + 1
        const lerp = (p, q, k) => ({ x: p.x + (q.x - p.x) * k, z: p.z + (q.z - p.z) * k })
        let M
        let c1 = null
        let c2 = null
        if (C) {
          c1 = lerp(A, C, t)
          c2 = lerp(C, B, t)
          M = lerp(c1, c2, t)
        } else M = lerp(A, B, t)
        next.nodes[id] = { x: M.x, y: (A.y ?? 0) + ((B.y ?? 0) - (A.y ?? 0)) * t, z: M.z }
        delete next.streets[e.key]
        delete next.curves[e.key]
        for (const [p0, p1, cc] of [
          [e.a, id, c1],
          [id, e.b, c2],
        ]) {
          const k2 = edgeKey(p0, p1)
          const [x1, x2] = k2.split('|')
          next.streets[k2] = { ...old, a: x1, b: x2 }
          if (cc) next.curves[k2] = cc
          for (const m of ['lanes', 'pave', 'streetNames']) if (out[m]?.[e.key]) next[m][k2] = out[m][e.key]
        }
        for (const m of ['lanes', 'pave', 'streetNames']) delete next[m][e.key]
        out = mergeNodes(next, dn, id)
        did = true
        break
      }
      if (did) break
    }
    if (!did) break
  }
  return out
}

// Estación chica de tren (no central): se acomoda sola junto a la vía de tren más cercana (≤ 60 m, a nivel): gira con
// el andén (local −z) hacia la vía, paralela, con el borde del andén a 3,9 m del eje (vías a ±2,2; carril en calle: al
// borde de la calzada). p.railFit = sin sus rieles de adorno. ids = solo esas (al ponerlas); sin ids, todas.
// Dos estaciones chicas del mismo tipo (tren o tranvía, no centrales ni de andén central) una enfrente de la otra,
// cada una a un lado de la misma vía: es UNA sola estación de ida y vuelta (pedido 28/12). Queda la más vieja con
// p.twin = su reflejo del otro lado de la vía (layout dibuja ahí el segundo andén/refugio, sin otro edificio) y la otra
// se borra (su nombre a mano, si la vieja no tenía, pasa a la que queda).
// Estación chica terminal (la vía de tren termina junto a ella): la punta de la vía se estira por el andén hasta el
// final del andén (56 m del centro) o hasta 1,5 m antes de una calle (pedido 28/12: "que las vías lleguen hasta el final
// del andén"). Idempotente: si ya está en el final, no se mueve.
// Estaciones de combinación de trenes (29/12): dos estaciones de tren de líneas distintas a ≤ 260 m = combinación.
// Cada una guarda p.xfer = números de las otras líneas (carteles y anuncio "Combinación con línea N") y, si el usuario
// no las unió ya con una pasarela/sendero, se agrega una pasarela peatonal techada entre los dos andenes
// (streets.xfer = 'A|B'; sobre las vías sube sola con escaleras). Si deja de ser combinación, la pasarela se va.
export const XFER_R = 260
export function linkTrainTransfers(doc) {
  const P = doc.places || {}
  const lines = Object.values(doc.lines || {}).filter((l) => l.kind === 'tren' && l.keys?.length)
  const st = Object.entries(P).filter(([, p]) => p.type === 'tren')
  if (!lines.length || st.length < 2) return doc
  const paths = lines.map((l) => ({ num: l.num, pts: linePath(doc, l.keys) }))
  const near = (pts, x, z) => {
    let b = Infinity
    for (let i = 0; i < pts.length - 1; i++) {
      const A = pts[i], B = pts[i + 1]
      const dx = B.x - A.x, dz = B.z - A.z
      const t = Math.max(0, Math.min(1, ((x - A.x) * dx + (z - A.z) * dz) / (dx * dx + dz * dz || 1)))
      b = Math.min(b, Math.hypot(A.x + dx * t - x, A.z + dz * t - z))
    }
    return b
  }
  const linesOf = {}
  for (const [id, p] of st) {
    const r = (p.variant || 'central') === 'central' ? 140 : 40
    linesOf[id] = paths.filter((L) => L.pts.length > 1 && near(L.pts, p.x, p.z) <= r).map((L) => L.num)
  }
  // Pares: líneas distintas (alguna que la otra no tiene) y cerca
  const want = []
  for (let i = 0; i < st.length; i++)
    for (let j = i + 1; j < st.length; j++) {
      const [a, pa] = st[i]
      const [b, pb] = st[j]
      const la = linesOf[a], lb = linesOf[b]
      if (!la.length || !lb.length || Math.hypot(pa.x - pb.x, pa.z - pb.z) > XFER_R) continue
      if (la.every((n) => lb.includes(n)) && lb.every((n) => la.includes(n))) continue
      want.push([a, b])
    }
  const next = { ...doc, places: { ...P }, streets: { ...doc.streets }, nodes: { ...doc.nodes } }
  let changed = false
  // xfer de cada estación
  const xf = {}
  for (const [a, b] of want) {
    ;(xf[a] ||= new Set()).add(b)
    ;(xf[b] ||= new Set()).add(a)
  }
  for (const [id, p] of st) {
    const other = [...new Set([...(xf[id] || [])].flatMap((o) => linesOf[o]))].filter((n) => !linesOf[id].includes(n)).sort((x, y) => x - y)
    const cur = (p.xfer || []).join(',')
    if (cur !== other.join(',')) {
      next.places[id] = other.length ? { ...p, xfer: other } : (({ xfer, ...r }) => r)(p)
      changed = true
    }
  }
  // Pasarelas automáticas que ya no van
  const wantKey = new Set(want.map(([a, b]) => a + '|' + b))
  for (const [k, e] of Object.entries(doc.streets || {})) {
    if (!e.xfer) continue
    const [a, b] = e.xfer.split('|')
    const pa = P[a], pb = P[b]
    if (wantKey.has(e.xfer) && pa && pb && e.sig === `${Math.round(pa.x)},${Math.round(pa.z)},${Math.round(pb.x)},${Math.round(pb.z)}`) continue
    delete next.streets[k]
    for (const n of [e.a, e.b]) if (String(n).startsWith('xf:')) delete next.nodes[n]
    changed = true
  }
  // ¿Ya unidas por el usuario? (pasarelas/calles peatonales o senderos con puntas cerca de las dos)
  const pedE = [...deriveEdges(doc).values()].filter((e) => e.kind === 'peatonal' && !doc.streets?.[e.key]?.xfer)
  const par = {}
  const f = (x) => (par[x] === undefined || par[x] === x ? (par[x] = x) : (par[x] = f(par[x])))
  for (const e of pedE) par[f(e.a)] = f(e.b)
  // Puntas de pasarelas a < 25 m entre sí = el mismo camino (el usuario suele dejar un tramito sin unir)
  {
    const ns = [...new Set(pedE.flatMap((e) => [e.a, e.b]))].filter((n) => doc.nodes[n])
    for (let i = 0; i < ns.length; i++)
      for (let j = i + 1; j < ns.length; j++) {
        const A = doc.nodes[ns[i]], B = doc.nodes[ns[j]]
        if (Math.hypot(A.x - B.x, A.z - B.z) < 25) par[f(ns[i])] = f(ns[j])
      }
  }
  const paths2 = Object.values(P).filter((q) => q.type === 'sendero' && q.pts?.length > 1)
  // Cerca de una estación = sobre su andén (112 m a lo largo de la vía) o a ≤ 30 m del edificio
  const nearSt = (p, q) => {
    const dx = q.x - p.x, dz = q.z - p.z
    const lx = dx * Math.cos(p.ry || 0) - dz * Math.sin(p.ry || 0)
    const lz = dx * Math.sin(p.ry || 0) + dz * Math.cos(p.ry || 0)
    const isC = (p.variant || 'central') === 'central'
    return (Math.abs(lx) < (isC ? (p.w || 60) / 2 : 60) && Math.abs(lz) < (p.d || 14) / 2 + 30) || (p.twin && Math.hypot(q.x - p.twin.x, q.z - p.twin.z) < 45)
  }
  const linked = (pa, pb) => {
    const R = 45
    const gA = new Set(), gB = new Set()
    for (const e of pedE)
      for (const n of [e.a, e.b]) {
        const q = doc.nodes[n]
        if (!q) continue
        if (nearSt(pa, q)) gA.add(f(n))
        if (nearSt(pb, q)) gB.add(f(n))
      }
    if ([...gA].some((g) => gB.has(g))) return true
    return paths2.some((q) => [q.pts[0], q.pts[q.pts.length - 1]].some((e) => nearSt(pa, e) || Math.hypot(e.x - pa.x, e.z - pa.z) < R) && [q.pts[0], q.pts[q.pts.length - 1]].some((e) => nearSt(pb, e) || Math.hypot(e.x - pb.x, e.z - pb.z) < R))
  }
  for (const [a, b] of want) {
    const pa = P[a], pb = P[b]
    const sig = `${Math.round(pa.x)},${Math.round(pa.z)},${Math.round(pb.x)},${Math.round(pb.z)}`
    if (Object.values(next.streets).some((e) => e.xfer === a + '|' + b)) continue
    if (linked(pa, pb)) continue
    // De andén a andén: punta a 6 m de cada estación hacia la otra
    const dx = pb.x - pa.x, dz = pb.z - pa.z, L0 = Math.hypot(dx, dz) || 1
    const ux = dx / L0, uz = dz / L0
    const ra = Math.min(pa.w || 20, pa.d || 14) / 2 + 4
    const rb = Math.min(pb.w || 20, pb.d || 14) / 2 + 4
    if (L0 < ra + rb + 6) continue
    const na = 'xf:' + a + ':' + b + ':a', nb = 'xf:' + a + ':' + b + ':b'
    next.nodes[na] = { x: pa.x + ux * ra, z: pa.z + uz * ra, y: Math.max(0, heightAt(doc.terrain, pa.x + ux * ra, pa.z + uz * ra)) }
    next.nodes[nb] = { x: pb.x - ux * rb, z: pb.z - uz * rb, y: Math.max(0, heightAt(doc.terrain, pb.x - ux * rb, pb.z - uz * rb)) }
    next.streets[na + '|' + nb] = { a: na, b: nb, bridge: 'plano', kind: 'peatonal', roof: 'actual', xfer: a + '|' + b, sig }
    changed = true
  }
  return changed ? next : doc
}

export function extendTerminalTracks(doc) {
  const st = Object.entries(doc.places || {}).filter(([, p]) => p.type === 'tren' && (p.variant || 'central') !== 'central' && p.railFit)
  if (!st.length) return doc
  const all = [...deriveEdges(doc).values()]
  const rails = all.filter((e) => e.rail === 'tren' && !e.station && !e.hidden)
  const deg = {}
  for (const e of rails) for (const n of [e.a, e.b]) deg[n] = (deg[n] || 0) + 1
  const anyDeg = {}
  for (const e of all) for (const n of [e.a, e.b]) anyDeg[n] = (anyDeg[n] || 0) + 1
  const segs = []
  for (const e of all) {
    if (e.rail || e.bridge || e.kind === 'peatonal') continue
    const hw = (e.hw || KIND_HW[e.kind] || (doc.road || 10) / 2) + 1.5
    const sp = sampleEdge(doc, e.a, e.b)
    for (let i = 1; i < sp.length; i++) segs.push([sp[i - 1], sp[i], hw])
  }
  const onStreet = (x, z) =>
    segs.some(([A, B, hw]) => {
      const ex = B.x - A.x
      const ez = B.z - A.z
      const u = Math.max(0, Math.min(1, ((x - A.x) * ex + (z - A.z) * ez) / (ex * ex + ez * ez || 1)))
      return Math.hypot(x - A.x - ex * u, z - A.z - ez * u) < hw
    })
  let nodes = null
  for (const [, p] of st) {
    const c = Math.cos(p.ry || 0)
    const sn = Math.sin(p.ry || 0)
    const loc = (q) => ({ lx: (q.x - p.x) * c - (q.z - p.z) * sn, lz: (q.x - p.x) * sn + (q.z - p.z) * c })
    for (const e of rails) {
      for (const [E, O] of [[e.a, e.b], [e.b, e.a]]) {
        if (deg[E] !== 1 || anyDeg[E] !== 1) continue
        const N = (nodes || doc.nodes)[E]
        const L0 = loc(N)
        if (Math.abs(L0.lx) > 56 || Math.abs(L0.lz) > (p.d || 14) / 2 + 12) continue
        // Rumbo de salida de la punta (último tramo de la curva)
        const sp = sampleEdge(doc, O, E)
        const P1 = sp[sp.length - 2]
        const P2 = sp[sp.length - 1]
        const l = Math.hypot(P2.x - P1.x, P2.z - P1.z) || 1
        const ux = (P2.x - P1.x) / l
        const uz = (P2.z - P1.z) / l
        let t = 0
        let hit = false
        while (t < 80) {
          const x = N.x + ux * (t + 1)
          const z = N.z + uz * (t + 1)
          if (Math.abs(loc({ x, z }).lx) > 56) break
          if (onStreet(x, z)) {
            hit = true
            break
          }
          t += 1
        }
        if (t < 2) continue
        nodes ||= { ...doc.nodes }
        nodes[E] = { ...N, x: N.x + ux * t, z: N.z + uz * t }
        void hit
      }
    }
  }
  return nodes ? { ...doc, nodes } : doc
}

export function mergeFacingStops(doc) {
  const kindOf = (p) => (p.type === 'tren' || p.type === 'tranvia') && (p.variant || 'central') !== 'central' && p.variant !== 'centro' ? p.type : null
  const list = Object.entries(doc.places || {}).filter(([, p]) => kindOf(p))
  if (list.length < 1) return doc
  const E = [...deriveEdges(doc).values()].filter((e) => !e.station && !e.hidden)
  const trackFor = (kind) => E.filter((e) => e.rail === kind || e.lane === kind || (kind === 'tranvia' && e.lane === 'tranvia'))
  const near = (kind, x, z) => {
    let best = null
    for (const e of trackFor(kind)) {
      const pts = sampleEdge(doc, e.a, e.b)
      for (let i = 1; i < pts.length; i++) {
        const P0 = pts[i - 1]
        const P1 = pts[i]
        const ex = P1.x - P0.x
        const ez = P1.z - P0.z
        const l2 = ex * ex + ez * ez || 1
        const u = Math.max(0, Math.min(1, ((x - P0.x) * ex + (z - P0.z) * ez) / l2))
        const qx = P0.x + ex * u
        const qz = P0.z + ez * u
        const dd = Math.hypot(x - qx, z - qz)
        if (dd < 45 && (!best || dd < best.dd)) best = { dd, x: qx, z: qz, tx: ex / Math.sqrt(l2), tz: ez / Math.sqrt(l2) }
      }
    }
    return best
  }
  const num = (id) => parseInt(String(id).replace(/\D/g, ''), 10) || 0
  let places = null
  const gone = new Set()
  const sorted = list.sort((a, b) => num(a[0]) - num(b[0]))
  for (const [id, p] of sorted) {
    if (gone.has(id)) continue
    const k = kindOf(p)
    const A = near(k, p.x, p.z)
    if (!A) continue
    const sa = (p.x - A.x) * -A.tz + (p.z - A.z) * A.tx
    for (const [id2, q] of sorted) {
      if (id2 === id || gone.has(id2) || kindOf(q) !== k || Math.hypot(q.x - p.x, q.z - p.z) > 70) continue
      // Del otro lado de la vía y casi a la misma altura a lo largo de ella
      const sb = (q.x - A.x) * -A.tz + (q.z - A.z) * A.tx
      const along = Math.abs((q.x - A.x) * A.tx + (q.z - A.z) * A.tz)
      if (sa * sb >= 0 || along > Math.max(p.w || 20, q.w || 20) * 0.8 + 10 || Math.abs(sb) > 45) continue
      places ||= { ...doc.places }
      // Reflejo de la que queda del otro lado del eje de la vía
      const tx = 2 * A.x - p.x + 2 * ((p.x - A.x) * A.tx + (p.z - A.z) * A.tz) * A.tx
      const tz = 2 * A.z - p.z + 2 * ((p.x - A.x) * A.tx + (p.z - A.z) * A.tz) * A.tz
      const twin = { x: tx, z: tz, ry: (p.ry || 0) + Math.PI, y: Math.max(0, heightAt(doc.terrain, tx, tz)) }
      places[id] = { ...places[id], twin, ...(!p.name || p.autoName ? (q.name && q.autoName === false ? { name: q.name, autoName: false } : {}) : {}) }
      delete places[id2]
      gone.add(id2)
      break
    }
  }
  return places ? { ...doc, places } : doc
}

export function fitTrainStops(doc, ids) {
  const list = Object.entries(doc.places || {}).filter(([id, p]) => p.type === 'tren' && (p.variant || 'central') !== 'central' && (!ids || ids.includes(id)))
  if (!list.length) return doc
  const E = [...deriveEdges(doc).values()].filter((e) => (e.rail === 'tren' || e.lane === 'tren') && !e.station && !e.hidden && !e.bridge)
  if (!E.length) return doc
  let places = null
  for (const [id, p] of list) {
    let best = null
    for (const e of E) {
      // Vías elevadas también (29/12: el andén sube a la altura de la vía en layout); bajo nivel no
      if ((doc.nodes[e.a].lv || 0) < 0 || (doc.nodes[e.b].lv || 0) < 0) continue
      const pts = sampleEdge(doc, e.a, e.b)
      for (let i = 1; i < pts.length; i++) {
        const P0 = pts[i - 1]
        const P1 = pts[i]
        const ex = P1.x - P0.x
        const ez = P1.z - P0.z
        const l2 = ex * ex + ez * ez || 1
        const u = Math.max(0, Math.min(1, ((p.x - P0.x) * ex + (p.z - P0.z) * ez) / l2))
        const x = P0.x + ex * u
        const z = P0.z + ez * u
        const dd = Math.hypot(p.x - x, p.z - z)
        if (dd < 60 && (!best || dd < best.dd)) best = { dd, x, z, tx: ex / Math.sqrt(l2), tz: ez / Math.sqrt(l2), lane: !e.rail, hw: e.hw || KIND_HW[e.kind] || (doc.road || 10) / 2 }
      }
    }
    if (!best) continue
    let nx = -best.tz
    let nz = best.tx
    if ((p.x - best.x) * nx + (p.z - best.z) * nz < 0) (nx = -nx), (nz = -nz)
    const d = p.d || 14
    const edge = best.lane ? best.hw + 0.4 : 3.9
    const D = edge + d / 2 - 1
    const x = best.x + nx * D
    const z = best.z + nz * D
    const ry = Math.atan2(nx, nz)
    // Andén gemelo (estación de ida y vuelta): siempre el reflejo del lado de enfrente de la vía (29/12, captura: al
    // reacomodar la estación el gemelo quedaba donde estaba, lejos de la vía)
    const tx = best.x - nx * D
    const tz = best.z - nz * D
    const twinOk = !p.twin || (Math.abs(p.twin.x - tx) < 0.05 && Math.abs(p.twin.z - tz) < 0.05)
    if (p.railFit && twinOk && Math.abs(x - p.x) < 0.05 && Math.abs(z - p.z) < 0.05 && Math.abs(ry - (p.ry || 0)) < 0.001) continue
    places ||= { ...doc.places }
    places[id] = { ...p, x, z, ry, railFit: true, y: Math.max(0, heightAt(doc.terrain, x, z)) }
    if (p.twin) places[id].twin = { x: tx, z: tz, ry: ry + Math.PI, y: Math.max(0, heightAt(doc.terrain, tx, tz)) }
  }
  return places ? { ...doc, places } : doc
}

// Paradas de tranvía chicas y en el medio (no cocheras) se giran solas para seguir la vía/calle donde están (28/12,
// captura 07:51: en una calle que dobla quedaban cruzadas). En el medio: andén a lo largo de la vía (local x) y, si está
// a menos del medio ancho, sobre el eje. Al costado: el frente (local +z) mira a la vía; el gemelo (ida y vuelta) se
// rehace como reflejo. Idempotente.
export function fitTramStops(doc, ids) {
  const list = Object.entries(doc.places || {}).filter(([id, p]) => p.type === 'tranvia' && (p.variant || 'central') !== 'central' && (!ids || ids.includes(id)))
  if (!list.length) return doc
  const E = [...deriveEdges(doc).values()].filter((e) => (e.rail === 'tranvia' || e.lane === 'tranvia') && !e.station && !e.hidden)
  if (!E.length) return doc
  const samples = E.map((e) => ({ e, pts: sampleEdge(doc, e.a, e.b), hw: e.rail ? 3 : e.hw || KIND_HW[e.kind] || (doc.road || 10) / 2 }))
  const near = (ang) => (a) => {
    let d = a - ang
    while (d > Math.PI) d -= Math.PI * 2
    while (d < -Math.PI) d += Math.PI * 2
    return Math.abs(d)
  }
  let places = null
  for (const [id, p] of list) {
    const mid = p.variant === 'centro'
    let best = null
    for (const { e, pts, hw } of samples) {
      for (let i = 1; i < pts.length; i++) {
        const P0 = pts[i - 1]
        const P1 = pts[i]
        const ex = P1.x - P0.x
        const ez = P1.z - P0.z
        const l2 = ex * ex + ez * ez || 1
        const u = Math.max(0, Math.min(1, ((p.x - P0.x) * ex + (p.z - P0.z) * ez) / l2))
        const x = P0.x + ex * u
        const z = P0.z + ez * u
        const dd = Math.hypot(p.x - x, p.z - z)
        if (dd < (mid ? hw + 4 : hw + 16) && (!best || dd < best.dd)) best = { dd, x, z, tx: ex / Math.sqrt(l2), tz: ez / Math.sqrt(l2), hw, inBlock: e.inBlock }
      }
    }
    if (!best) continue
    let x = p.x
    let z = p.z
    let ry
    const cur = p.ry || 0
    if (mid) {
      // local +x = (cos ry, −sin ry) a lo largo de la vía; de los dos sentidos, el más parecido al actual
      const a = Math.atan2(-best.tz, best.tx)
      ry = near(cur)(a) <= near(cur)(a + Math.PI) ? a : a + Math.PI
      // Se centra en la vía UNA vez (p.tramFit); si después el usuario la mueve, queda donde la dejó (28/12, captura
      // 23:36: la ponía entre las vías del bulevar y volvía a correrse a la vía del puente de al lado)
      // (borde de manzana: layout la dibuja corrida hacia afuera → no se centra en la línea de esquinas)
      if (best.dd < best.hw && !p.tramFit && ids && !best.inBlock) (x = best.x), (z = best.z)
    } else {
      // Frente hacia la vía
      let nx = best.x - p.x
      let nz = best.z - p.z
      const l = Math.hypot(nx, nz)
      if (l < 0.5) {
        nx = -best.tz
        nz = best.tx
      } else (nx /= l), (nz /= l)
      ry = Math.atan2(nx, nz)
    }
    while (ry > Math.PI) ry -= Math.PI * 2
    while (ry < -Math.PI) ry += Math.PI * 2
    let twin = p.twin
    if (twin && !mid) {
      // Reflejo respecto de la recta de la vía
      const vx = x - best.x
      const vz = z - best.z
      const along = vx * best.tx + vz * best.tz
      const rx = best.x + best.tx * along * 2 - vx
      const rz = best.z + best.tz * along * 2 - vz
      twin = { ...twin, x: rx, z: rz, ry: ry + Math.PI }
    }
    if ((!mid || p.tramFit) && Math.abs(x - p.x) < 0.05 && Math.abs(z - p.z) < 0.05 && near(cur)(ry) < 0.002 && (!twin || (Math.abs(twin.x - p.twin.x) < 0.05 && Math.abs(twin.z - p.twin.z) < 0.05))) continue
    places ||= { ...doc.places }
    places[id] = { ...p, x, z, ry, ...(twin ? { twin } : {}), ...(mid ? { tramFit: true } : {}) }
  }
  return places ? { ...doc, places } : doc
}

// Estación central de tren: cada par de vías entre andenes lleva una vía oculta (la dibuja la estación; separación
// 3,5 = rieles de la estación, eje en el andén) y todas salen por atrás a una "garganta": abanico de vías (off 3,5)
// que se juntan en un nodo de entrada, enganchado solo a la vía de tren más cercana (≤ 200 m; a una punta o partiendo
// una vía recta). p.net = nodos; p.netSig = posición/tamaño: si cambian, se rehace todo. Estación borrada = se va.
// Largo que los andenes de una estación central siguen afuera detrás del edificio (andén total ≈ 118 m)
export const platformTail = (d) => Math.max(0, 118 - (d - Math.min(18, d * 0.4)))

export function connectStations(doc) {
  let out = doc
  const gone = Object.entries(doc.streets || {}).filter(([, st]) => st.station && doc.places?.[st.station]?.type !== 'tren' && doc.places?.[st.station]?.type !== 'tallerTren')
  if (gone.length) {
    out = { ...out, streets: { ...out.streets } }
    for (const [k] of gone) delete out.streets[k]
    out = prune(out)
  }
  for (const [pid, p0] of Object.entries(doc.places || {})) {
    let p = p0
    // Taller de trenes (30/12): se arma igual que la central (vías adentro + garganta + enganche), sin hall adelante ni
    // andenes afuera: las vías llegan casi hasta el frente de la nave
    const yard = p.type === 'tallerTren'
    if (!yard && (p.type !== 'tren' || (p.variant || 'central') !== 'central')) continue
    const w = p.w || (yard ? 46 : 60)
    const d = p.d || (yard ? 112 : 44)
    const sig = (yard ? 'y2:' : 'v6:') + [p.x, p.z, p.ry || 0, w, d].map((v) => Math.round(v * 10)).join(',') + '|' + looseNear(out, p).join(',')
    if (p.netSig === sig && (p.net || []).every((n) => out.nodes[n])) {
      // Ya armada: solo falta engancharla si quedó suelta
      out = hookStation(out, pid, p.net[0])
      continue
    }
    out = { ...out, nodes: { ...out.nodes }, streets: { ...out.streets }, places: { ...out.places } }
    for (const [k, st] of Object.entries(out.streets)) if (st.station === pid) delete out.streets[k]
    out = prune(out)
    out = { ...out, nodes: { ...out.nodes }, streets: { ...out.streets }, places: { ...out.places } }
    let c = Math.cos(p.ry || 0)
    let sn = Math.sin(p.ry || 0)
    const W2 = (lx, lz) => ({ x: p.x + lx * c + lz * sn, z: p.z - lx * sn + lz * c })
    const fd = yard ? 0 : Math.min(18, d * 0.4)
    const back = d - fd
    const bz = -d / 2 + back / 2
    // Andenes del largo del tren (5 coches ≈ 104 m + margen): siguen afuera, detrás del edificio; la garganta arranca en R0
    const R0 = -d / 2 - (yard ? 0 : platformTail(d))
    // Andenes como los dibuja station(): lx = −w/2 + 5 + 7k; vías en lx + 3,5. Eje en andenes impares = 2 vías c/u
    const plat = []
    for (let lx = -w / 2 + 5; lx < w / 2 - 3; lx += 7) plat.push(lx)
    const axes = plat.filter((_, k) => k % 2 === 1)
    if (!axes.length) axes.push(plat[0] + 3.5)
    let y = p.y || 0
    const id = () => `n${out.nextId++}`
    const add = (a, b, extra) => {
      const k = edgeKey(a, b)
      const [x1, x2] = k.split('|')
      out.streets[k] = { a: x1, b: x2, bridge: false, rail: 'tren', station: pid, ...extra }
    }
    const spread = axes[axes.length - 1] - axes[0]
    const mid = (axes[0] + axes[axes.length - 1]) / 2
    const throat = Math.max(40, spread * 2.2)
    const loc = (P) => ({ lx: (P.x - p.x) * c - (P.z - p.z) * sn, lz: (P.x - p.x) * sn + (P.z - p.z) * c })
    // Vías trazadas que se meten DENTRO de la estación (p. ej. dos vías que se juntan en V en el medio del edificio):
    // se separan ahí. Cada una queda con su punta suelta (después entra por su garganta) y los cabos que quedan entre
    // la estación y la garganta se sacan.
    {
      out.curves = { ...(out.curves || {}) }
      const inSt = (P) => {
        const L0 = loc(P)
        return Math.abs(L0.lx) < w / 2 + 2 && L0.lz >= -d / 2 + 1 && L0.lz < d / 2
      }
      const zone = (P) => {
        const L0 = loc(P)
        return Math.abs(L0.lx) < w / 2 + 20 && L0.lz > R0 - 3 - throat - 20 && L0.lz < R0 + 1
      }
      let cut = false
      for (const [m, N] of Object.entries(out.nodes)) {
        if (!inSt(N)) continue
        for (const [k, st] of Object.entries(out.streets)) {
          if (st.rail !== 'tren' || st.station || (st.a !== m && st.b !== m)) continue
          const q = st.a === m ? st.b : st.a
          const curve = out.curves[k]
          delete out.streets[k]
          delete out.curves[k]
          cut = true
          if (!out.nodes[q] || zone(out.nodes[q]) || inSt(out.nodes[q])) continue
          const nm = id()
          out.nodes[nm] = { ...N }
          const k2 = edgeKey(nm, q)
          const [x1, x2] = k2.split('|')
          out.streets[k2] = { ...st, a: x1, b: x2 }
          if (curve) out.curves[k2] = curve
        }
      }
      if (cut) {
        out = prune(out)
        out = { ...out, nodes: { ...out.nodes }, streets: { ...out.streets }, places: { ...out.places } }
      }
    }
    // Vías de tren que terminan sueltas cerca (≤ 250 m): candidatas a entrar a la garganta
    const tE = [...deriveEdges(out).values()].filter((e) => (e.rail === 'tren' || e.lane === 'tren') && !e.station && !e.hidden)
    const dg = {}
    for (const e of tE) for (const m of [e.a, e.b]) dg[m] = (dg[m] || 0) + 1
    const outDir = (m) => {
      const e = tE.find((e) => e.a === m || e.b === m)
      const pts = sampleEdge(out, e.a, e.b)
      const [P, Q] = e.a === m ? [pts[0], pts[1]] : [pts[pts.length - 1], pts[pts.length - 2]]
      const l = Math.hypot(P.x - Q.x, P.z - Q.z) || 1
      return { x: (P.x - Q.x) / l, z: (P.z - Q.z) / l }
    }
    const ends = Object.entries(dg)
      .filter(([m, k]) => k === 1 && !out.nodes[m]?.lv && Math.hypot(out.nodes[m].x - p.x, out.nodes[m].z - p.z) < 250)
      .map(([m]) => m)
      .sort((a, b) => Math.hypot(out.nodes[a].x - p.x, out.nodes[a].z - p.z) - Math.hypot(out.nodes[b].x - p.x, out.nodes[b].z - p.z))
    let E = null
    // Una sola vez: la estación se pone en línea con la vía que llega (sigue derecho desde su punta, garganta en el
    // medio). Si ahí pisa calles, se queda donde está.
    // (Desactivado 27/12: el usuario pone la estación mirando a su avenida; moverla la despegaba de la calle)
    if (false && !p.fitDone && ends.length) {
      const m = ends[0]
      const t = outDir(m)
      const M0 = out.nodes[m]
      const ry2 = Math.atan2(t.x, t.z)
      const c2 = Math.cos(ry2)
      const s2 = Math.sin(ry2)
      const along = throat - R0 + 3
      const nx = M0.x + t.x * along - c2 * mid
      const nz = M0.z + t.z * along + s2 * mid
      const busy = Object.entries(out.nodes).some(([k, N]) => {
        if (N.lot || k === m) return false
        const dx = N.x - nx
        const dz = N.z - nz
        const lx2 = dx * c2 - dz * s2
        const lz2 = dx * s2 + dz * c2
        return Math.abs(lx2) < w / 2 + 6 && lz2 > R0 - throat + 4 && lz2 < d / 2 + 6
      })
      if (!busy) {
        p = { ...p, x: nx, z: nz, ry: ry2, y: Math.max(0, heightAt(out.terrain, nx, nz)) }
        c = c2
        sn = s2
        y = p.y
        E = m
      }
    }
    p = { ...p, fitDone: true }
    // Vías que llegan (puntas sueltas al costado o detrás, no delante): cada una se lleva un grupo de andenes con su
    // propia garganta; la punta se corre a la entrada de esa garganta y su tramo se curva para entrar derecho.
    const cands = ends
      .filter((m) => {
        const L0 = loc(out.nodes[m])
        return L0.lz < d / 2 - 4 && !inBlockKey(out, tE.find((e) => e.a === m || e.b === m)?.key || '')
      })
      // Taller (30/12, "quedan raras las vías de los talleres"): UNA sola garganta con una vía de acceso (antes cada
      // punta suelta cercana se llevaba un grupo y quedaban vías sueltas abiertas en abanico con paragolpes)
      .slice(0, yard ? 1 : axes.length)
      .sort((a, b) => loc(out.nodes[a]).lx - loc(out.nodes[b]).lx)
    const G = Math.max(1, cands.length)
    const groups = []
    for (let i = 0; i < G; i++) groups.push(axes.slice(Math.floor((i * axes.length) / G), Math.floor(((i + 1) * axes.length) / G)))
    out.curves = { ...(out.curves || {}) }
    const net = []
    const entries = []
    groups.forEach((ax, i) => {
      const gm = (ax[0] + ax[ax.length - 1]) / 2
      const thr = Math.max(40, (ax[ax.length - 1] - ax[0]) * 2.2)
      const Ein = W2(gm, R0 - 3 - thr)
      const m = cands[i]
      let Ei = null
      if (m) {
        const e = tE.find((e) => e.a === m || e.b === m)
        const q = e.a === m ? e.b : e.a
        const Q = out.nodes[q]
        const M0 = out.nodes[m]
        const lenE = Math.hypot(M0.x - Q.x, M0.z - Q.z)
        if (lenE >= 40 && Math.hypot(M0.x - Ein.x, M0.z - Ein.z) < thr + 220) {
          const ctrl0 = out.curves?.[e.key]
          let tx = (ctrl0 ? ctrl0.x : M0.x) - Q.x
          let tz = (ctrl0 ? ctrl0.z : M0.z) - Q.z
          const tl = Math.hypot(tx, tz) || 1
          tx /= tl
          tz /= tl
          const ux = sn
          const uz = c
          const Dx = Ein.x - Q.x
          const Dz = Ein.z - Q.z
          const det = tx * uz - tz * ux
          let C = null
          if (Math.abs(det) > 0.05) {
            const sQ = (Dx * uz - Dz * ux) / det
            const r = (tx * Dz - tz * Dx) / det
            if (sQ > 10 && r > 10) C = { x: Q.x + tx * sQ, z: Q.z + tz * sQ }
          }
          if (!C) C = { x: Ein.x - ux * Math.min(200, lenE * 0.4), z: Ein.z - uz * Math.min(200, lenE * 0.4) }
          out.nodes = { ...out.nodes, [m]: { ...M0, x: Ein.x, z: Ein.z } }
          out.curves[e.key] = { x: C.x, z: C.z }
          Ei = m
        } else {
          // Tramo corto: entrada nueva y la punta se engancha con una curva que sale derecho
          Ei = id()
          out.nodes[Ei] = { x: Ein.x, y, z: Ein.z }
          const k = edgeKey(m, Ei)
          const [x1, x2] = k.split('|')
          out.streets[k] = { a: x1, b: x2, bridge: false, rail: 'tren', station: pid, hook: true }
          const t = outDir(m)
          const dd = Math.hypot(Ein.x - M0.x, Ein.z - M0.z)
          out.curves[k] = { x: M0.x + t.x * dd * 0.5, z: M0.z + t.z * dd * 0.5 }
        }
      } else {
        Ei = id()
        out.nodes[Ei] = { x: Ein.x, y, z: Ein.z }
      }
      entries.push({ E: Ei, hook: !m })
      net.push(Ei)
      const eL = loc(out.nodes[Ei])
      for (const lx of ax) {
        const A = id()
        const Bn = id()
        const PA = W2(lx, R0 - 3)
        const PB = W2(lx, bz + back / 2 - 4)
        out.nodes[A] = { x: PA.x, y, z: PA.z }
        out.nodes[Bn] = { x: PB.x, y, z: PB.z }
        add(A, Bn, { hidden: true, off: 3.5 })
        add(Ei, A, { off: 3.5, fan: true })
        const run = R0 - 3 - eL.lz
        if (Math.abs(lx - eL.lx) > 1) {
          const C = W2(lx, R0 - 3 - run * 0.55)
          out.curves[edgeKey(Ei, A)] = { x: C.x, z: C.z }
        }
        net.push(A, Bn)
      }
    })
    const sig2 = (yard ? 'y2:' : 'v6:') + [p.x, p.z, p.ry || 0, w, d].map((v) => Math.round(v * 10)).join(',')
    for (const en of entries) if (en.hook) out = hookStation(out, pid, en.E)
    out.places[pid] = { ...out.places[pid], ...p, net, netSig: sig2 + '|' + looseNear(out, p).join(',') }
  }
  return out
}

// Puntas sueltas de vía de tren a ≤ 250 m de una estación (si cambian, la estación se vuelve a enganchar)
function looseNear(doc, p) {
  const dg = {}
  for (const e of deriveEdges(doc).values()) if (e.rail === 'tren' || e.lane === 'tren') for (const m of [e.a, e.b]) dg[m] = (dg[m] || 0) + (e.station ? 9 : 1)
  return Object.entries(dg)
    .filter(([m, k]) => k === 1 && doc.nodes[m] && !doc.nodes[m].lv && Math.hypot(doc.nodes[m].x - p.x, doc.nodes[m].z - p.z) < 250)
    .map(([m]) => m)
    .sort()
}

// ¿La cuadra es borde de alguna manzana?
function inBlockKey(doc, key) {
  const [a, b] = key.split('|')
  return Object.values(doc.blocks || {}).some((bl) => bl.n?.includes(a) && bl.n?.includes(b))
}

// Engancha la entrada de la garganta (n) a la vía de tren más cercana que no sea de la estación
function hookStation(doc, pid, n) {
  let out = doc
  const hooked = Object.values(out.streets).some((st) => st.station === pid && st.hook)
  if (hooked) return out
  // La entrada ya es la punta de una vía que llega: no hace falta enganche
  if (Object.values(out.streets).some((st) => !st.station && (st.a === n || st.b === n) && (st.rail === 'tren' || out.lanes?.[edgeKey(st.a, st.b)] === 'tren'))) return out
  const E = [...deriveEdges(out).values()].filter((e) => (e.rail === 'tren' || e.lane === 'tren') && !e.hidden && !e.station)
  if (!E.length) return out
  const A = out.nodes[n]
  const deg = {}
  for (const e of E) for (const m of [e.a, e.b]) deg[m] = (deg[m] || 0) + 1
  let best = null
  for (const e of E)
    for (const m of [e.a, e.b]) {
      const N0 = out.nodes[m]
      const dd = Math.hypot(N0.x - A.x, N0.z - A.z) * (deg[m] === 1 ? 0.6 : 1)
      if (dd < 200 && (!best || dd < best.dd)) best = { n: m, dd }
    }
  let mid = null
  for (const e of E) {
    if (out.curves?.[e.key] || e.bridge || out.nodes[e.a].lv || out.nodes[e.b].lv) continue
    const P0 = out.nodes[e.a]
    const P1 = out.nodes[e.b]
    const ex = P1.x - P0.x
    const ez = P1.z - P0.z
    const l2 = ex * ex + ez * ez || 1
    const u = ((A.x - P0.x) * ex + (A.z - P0.z) * ez) / l2
    if (u < 0.1 || u > 0.9) continue
    const x = P0.x + ex * u
    const z = P0.z + ez * u
    const dd = Math.hypot(x - A.x, z - A.z)
    if (dd < 200 && (!mid || dd < mid.dd)) mid = { dd, key: e.key, a: e.a, b: e.b, x, z, straight: true }
  }
  if (mid && (!best || mid.dd < best.dd - 15)) {
    const r = splitStreetAt(out, mid)
    if (r) {
      out = r.doc
      best = { n: r.id }
    }
  }
  if (!best) return out
  const k = edgeKey(n, best.n)
  const [x1, x2] = k.split('|')
  return { ...out, streets: { ...out.streets, [k]: { a: x1, b: x2, bridge: false, rail: 'tren', station: pid, hook: true } } }
}


export function upgradeDoc(d) {
  let doc = { streets: {}, places: {}, ...d }
  // 29/12: la compra de cualquier auto manejando se revirtió (solo concesionarias → doc.myCars)
  if (doc.myCar) {
    doc = { ...doc }
    delete doc.myCar
  }
  // Aeropuerto internacional viejo (560 × 240) → central nuevo (1200 × 520), una sola vez
  if (!doc.fix?.aero) {
    const places = { ...doc.places }
    for (const [k, p] of Object.entries(places)) if (p.type === 'aeropuerto' && (p.variant || 'internacional') === 'internacional' && (p.w || 560) < 1000) places[k] = { ...p, w: 1200, d: 520, h: 70 }
    doc = { ...doc, places, fix: { ...(doc.fix || {}), aero: true } }
  }
  // Lugares grandes que una rotonda empujó lejos (pushOutOfCircle viejo: quedaban justo a R + hw + 3,5 + diagonal·0,4
  // del centro de la rotonda): vuelven hasta quedar con su borde a ~20 m de la rotonda. Una sola vez.
  if (!doc.fix?.pushBack) {
    const places = { ...doc.places }
    for (const [k, p] of Object.entries(places)) {
      if (p.pts || p.mid || p.x == null) continue
      const r = Math.hypot(p.w || 8, p.d || 8) * 0.4
      if (r <= 40) continue
      let best = null
      for (const ro of Object.values(doc.roundabouts || {})) {
        if (!(ro.variant === 'calle' || ro.variant === 'avenida')) continue
        const hwR = ro.variant === 'avenida' ? 7.5 : 4.5
        const dd = Math.hypot(p.x - ro.x, p.z - ro.z)
        if (Math.abs(dd - (ro.R + hwR + 3.5 + r)) < 2 && (!best || dd < best.dd)) best = { ro, dd, hwR }
      }
      if (!best) continue
      const { ro, dd, hwR } = best
      const ux = (p.x - ro.x) / dd
      const uz = (p.z - ro.z) / dd
      // Distancia del centro del lugar a su borde en dirección a la rotonda (rectángulo girado)
      const c = Math.cos(p.ry || 0)
      const sn = Math.sin(p.ry || 0)
      const lx = ux * c - uz * sn
      const lz = ux * sn + uz * c
      const hwP = (p.w || 8) / 2
      const hdP = (p.d || 8) / 2
      const edge = Math.min(Math.abs(lx) > 1e-6 ? hwP / Math.abs(lx) : Infinity, Math.abs(lz) > 1e-6 ? hdP / Math.abs(lz) : Infinity)
      const want = ro.R + hwR + 20 + edge
      if (want >= dd - 5) continue
      const x = ro.x + ux * want
      const z = ro.z + uz * want
      places[k] = { ...p, x, z, y: Math.max(0, heightAt(doc.terrain, x, z)), ...(p.sx != null ? { sx: p.sx + x - p.x, sz: p.sz + z - p.z } : {}) }
    }
    doc = { ...doc, places, fix: { ...(doc.fix || {}), pushBack: true } }
  }
  // La versión del 27/12 19:50 corrió y giró la estación central para alinearla con el puente: vuelve a su lugar
  if (!doc.fix?.stationBack) {
    const places = { ...doc.places }
    const q = places.p5590
    if (q?.type === 'tren' && q.fitDone && Math.abs(q.x + 276) < 3 && Math.abs(q.z + 8504) < 3) places.p5590 = { ...q, x: -159.4, z: -8471.2, ry: 0, netSig: undefined }
    doc = { ...doc, places, fix: { ...(doc.fix || {}), stationBack: true } }
  }
  // Arreglo único: pasarelas peatonales junto a un aeropuerto llevan techo (2026) y los senderos que llegan a ellas también
  if (!doc.fix?.aeroRoof) {
    const aeros = Object.values(doc.places || {}).filter((q) => q.type === 'aeropuerto')
    const streets = { ...doc.streets }
    const ends = []
    for (const [k, st] of Object.entries(streets)) {
      if (!st.bridge || (st.kind !== 'peatonal' && !st.foot) || st.roof) continue
      const A = doc.nodes[st.a]
      const B = doc.nodes[st.b]
      if (!A || !B) continue
      if (!aeros.some((q) => Math.min(Math.hypot(A.x - q.x, A.z - q.z), Math.hypot(B.x - q.x, B.z - q.z)) < Math.hypot(q.w || 600, q.d || 300) / 2 + 400)) continue
      streets[k] = { ...st, roof: 'actual' }
      ends.push(A, B)
    }
    const places = { ...doc.places }
    for (const [id, q] of Object.entries(places)) {
      if (q.type !== 'sendero' || q.roof || !q.pts?.length || !ends.length) continue
      const P = [q.pts[0], q.pts[q.pts.length - 1]]
      if (P.some((c) => ends.some((n) => Math.hypot(n.x - c.x, n.z - c.z) < 30))) places[id] = { ...q, roof: 'actual' }
    }
    doc = { ...doc, streets, places, fix: { ...(doc.fix || {}), aeroRoof: true } }
  }
  if (doc.terrain.length !== (SEG + 1) * (SEG + 1)) {
    // Terreno de un mapa anterior más chico (2400 m / 400 div, o 6000 m / 600 div): se copia al centro
    const OS = Math.round(Math.sqrt(doc.terrain.length)) - 1
    const OW = OS === 400 ? 2400 : OS * 10 // mapas anteriores: celda de 10 m
    const grow = (old, Arr) => {
      const t = new Arr((SEG + 1) * (SEG + 1))
      const oc = OW / OS
      for (let r = 0; r <= SEG; r++) {
        for (let c = 0; c <= SEG; c++) {
          const x = -WORLD / 2 + c * CELL
          const z = -WORLD / 2 + r * CELL
          if (Math.abs(x) > OW / 2 || Math.abs(z) > OW / 2) continue
          const oc0 = Math.min(OS, Math.round((x + OW / 2) / oc))
          const or0 = Math.min(OS, Math.round((z + OW / 2) / oc))
          t[r * (SEG + 1) + c] = old[or0 * (OS + 1) + oc0]
        }
      }
      return t
    }
    doc = { ...doc, terrain: grow(doc.terrain, Float32Array), terrainRev: (doc.terrainRev || 0) + 1 }
    if (doc.waterKind && doc.waterKind.length === (OS + 1) * (OS + 1)) doc.waterKind = grow(doc.waterKind, Uint8Array)
    else if (doc.waterKind) delete doc.waterKind
  }
  const up = linkTrainTransfers(assignTramLines(joinTrackEnds(dedupeTramLanes(connectStations(extendTerminalTracks(mergeFacingStops(fitTramStops(fitTrainStops(spaceLampRows(ledDoble28(nameTrainStations27(nameStations(snapSignals(rampOneways(sizeRingLanes(fixRingCycles(roundTramCorners(roundTrainCorners(repairTramNet(joinTrackEnds(tramThroughRings(railsToStreets(passUnderCrossings(joinLowTracks(joinNearEnds(joinEndsOnRoads(joinLooseEnds(mergeJunctionClusters(splitRailsOnStreets(absorbOverlaps(shortenBridges(fixRailsUnderViaducts(attachToRings(joinCloseRingNodes(enlargeCrowdedRings(reviveRings(uturnUnderRails(fixOldRings(liftLooseLowEnds({ ...doc, v: 2 })))))))))))))))))))))))))))))))))))))), null, true))
  let fin = up
  // Arreglo único (27/12): líneas ordenadas = 2 de tren (aeropuerto ↔ estación central de la ciudad + la que sale para
  // el otro lado) y hasta 10 de tranvía; de ahí en adelante las líneas las arma el usuario
  // Arreglo único: los barrios existentes reparten los huecos entre ellos
  if (!fin.fix?.barrios27) fin = { ...layoutDistricts(fin), fix: { ...(fin.fix || {}), barrios27: true } }
  if (!fin.fix?.lines27) {
    const st = Object.entries(fin.places || {}).filter(([, p]) => p.type === 'tren' && (p.variant || 'central') === 'central')
    const aero = Object.values(fin.places || {}).find((p) => p.type === 'aeropuerto')
    let forced = null
    let names = []
    if (aero && st.length >= 2) {
      const byA = [...st].sort((a, b) => Math.hypot(a[1].x - aero.x, a[1].z - aero.z) - Math.hypot(b[1].x - aero.x, b[1].z - aero.z))
      const a = stationEntry(fin, byA[0][0])
      const b = stationEntry(fin, byA[byA.length - 1][0])
      if (a && b) {
        forced = [a, b]
        names = ['Aeropuerto – ' + (byA[byA.length - 1][1].name || 'Ciudad'), '']
      }
    }
    fin = planLines(fin, 'tren', 2, { minLen: 300, forced, names, types: ['rapido', 'regional'] })
    fin = planLines(fin, 'tranvia', 10, { minLen: 600 })
    fin = { ...fin, fix: { ...(fin.fix || {}), lines27: true } }
  }
  return fin.smart ? smartTraffic(fin) : fin
}

// ---------- Rotondas ----------
export const ROUNDABOUT = {
  // hw = medio ancho del anillo (calzada de un solo sentido, sin estacionamiento ni cantero)
  calle: { R: 16, hw: 4.5 },
  avenida: { R: 30, hw: 7.5 },
  tranvia: { R: 22, rail: 'tranvia' },
  tren: { R: 75, rail: 'tren' },
}

// Rotonda (o bucle de vías) con centro en (x, z): si hay una esquina cerca, la reemplaza y engancha ahí lo que llegaba.
// El anillo va en sentido antihorario visto desde arriba (los autos giran por la derecha) y se marca oneway.
// Corre lo que quede encima de una rotonda: lotes sueltos enteros, esquinas de barrio
// (la manzana se achica de ese lado, como con las avenidas) y locales/monumentos sueltos
function pushOutOfCircle(next, doc, cx, cz, clearR, skip) {
  const mv = (n, x, z) => (next.nodes[n] = { ...next.nodes[n], x, z, y: Math.max(0, heightAt(doc.terrain, x, z)) })
  const moved = new Set()
  const distPoly = (ns) => {
    const P = ns.map((n) => next.nodes[n])
    let inside = false
    for (let i = 0, j = P.length - 1; i < P.length; j = i++)
      if (P[i].z > cz !== P[j].z > cz && cx < ((P[j].x - P[i].x) * (cz - P[i].z)) / (P[j].z - P[i].z) + P[i].x) inside = !inside
    if (inside) return 0
    let d = Infinity
    for (let i = 0; i < P.length; i++) {
      const A = P[i]
      const B = P[(i + 1) % P.length]
      const dx = B.x - A.x
      const dz = B.z - A.z
      const t = Math.max(0, Math.min(1, ((cx - A.x) * dx + (cz - A.z) * dz) / (dx * dx + dz * dz || 1)))
      d = Math.min(d, Math.hypot(A.x + dx * t - cx, A.z + dz * t - cz))
    }
    return d
  }
  for (const b of Object.values(doc.blocks)) {
    if (!b.loose) continue
    // Lote suelto: se corre entero hacia afuera
    for (let it = 0; it < 8; it++) {
      const d = distPoly(b.n)
      if (d >= clearR - 0.05) break
      let gx = 0
      let gz = 0
      for (const n of b.n) (gx += next.nodes[n].x / b.n.length), (gz += next.nodes[n].z / b.n.length)
      let ux = gx - cx
      let uz = gz - cz
      const l = Math.hypot(ux, uz) || 1
      ;(ux /= l), (uz /= l)
      const s = clearR - d + 0.5
      for (const n of b.n) mv(n, next.nodes[n].x + ux * s, next.nodes[n].z + uz * s)
      for (const n of b.n) moved.add(n)
    }
  }
  for (const b of Object.values(doc.blocks)) {
    if (b.loose) continue
    for (const n of b.n) {
      if (skip.has(n) || moved.has(n)) continue
      const N = next.nodes[n]
      const d = Math.hypot(N.x - cx, N.z - cz)
      if (d >= clearR || d < 0.5) continue
      mv(n, cx + ((N.x - cx) / d) * clearR, cz + ((N.z - cz) / d) * clearR)
      moved.add(n)
    }
  }
  // Puntas de calles sueltas a nivel que quedaron pegadas al anillo (no puentes ni elevadas)
  const raisedN = new Set()
  for (const s of Object.values(next.streets)) if (s.bridge || s.lv) raisedN.add(s.a), raisedN.add(s.b)
  const used = new Set(Object.values(next.streets).flatMap((s) => [s.a, s.b]))
  for (const n of used) {
    const N = next.nodes[n]
    if (!N || skip.has(n) || moved.has(n) || N.lv || N.lot || raisedN.has(n)) continue
    const d = Math.hypot(N.x - cx, N.z - cz)
    if (d >= clearR || d < 0.5) continue
    if (Object.values(doc.blocks).some((b) => b.n.includes(n))) continue
    mv(n, cx + ((N.x - cx) / d) * clearR, cz + ((N.z - cz) / d) * clearR)
  }
  let places = null
  for (const [id, p] of Object.entries(doc.places || {})) {
    if (p.pts || p.mid || p.x == null) continue
    // Solo lo chico (locales, monumentos, árboles): un aeropuerto, puerto, castillo o plaza grande no se corre entero
    // por una rotonda que toca su borde (antes un aeropuerto salía disparado 600 m)
    if (['aeropuerto', 'puerto', 'castillo', 'barrio', 'parque', 'bosque', 'agua'].includes(p.type)) continue
    const r = Math.hypot(p.w || 8, p.d || 8) * 0.4
    if (r > 40) continue
    const d = Math.hypot(p.x - cx, p.z - cz)
    if (d >= clearR + r || d < 0.01) continue
    const k = (clearR + r) / d
    const x = cx + (p.x - cx) * k
    const z = cz + (p.z - cz) * k
    places ||= { ...doc.places }
    places[id] = { ...p, x, z, y: Math.max(0, heightAt(doc.terrain, x, z)), ...(p.sx != null ? { sx: p.sx + x - p.x, sz: p.sz + z - p.z } : {}) }
  }
  if (places) next.places = places
}

// Limpia el lugar de una rotonda de autos: las calles a nivel que pasan por el medio se
// cortan ahí y todo lo que queda adentro se junta en la esquina del centro (lo de adentro
// desaparece). Puentes, elevadas y pasos bajo nivel no se tocan.
function clearRoundaboutArea(doc, x, z, R, center) {
  let w = doc
  let cid = center
  const cx = center ? doc.nodes[center].x : x
  const cz = center ? doc.nodes[center].z : z
  const blockNode = new Set(Object.values(doc.blocks).filter((b) => !b.loose).flatMap((b) => b.n))
  const raised = (s) => s.bridge || s.lv || w.nodes[s.a]?.lv || w.nodes[s.b]?.lv
  const join = (id) => {
    if (!cid) {
      cid = id
      return
    }
    w = mergeNodes(w, id, cid)
  }
  // 1) Calles rectas que cruzan el círculo sin esquina adentro
  for (let pass = 0; pass < 12; pass++) {
    let hit = null
    for (const [k, s] of Object.entries(w.streets)) {
      if (raised(s) || w.curves?.[k] || s.a === cid || s.b === cid) continue
      const A = w.nodes[s.a]
      const B = w.nodes[s.b]
      if (!A || !B) continue
      const dx = B.x - A.x
      const dz = B.z - A.z
      const L2 = dx * dx + dz * dz
      const t = ((cx - A.x) * dx + (cz - A.z) * dz) / (L2 || 1)
      if (t <= 0.02 || t >= 0.98) continue
      const px = A.x + dx * t
      const pz = A.z + dz * t
      if (Math.hypot(px - cx, pz - cz) > R * 0.6) continue
      if (Math.hypot(A.x - cx, A.z - cz) < R * 0.85 || Math.hypot(B.x - cx, B.z - cz) < R * 0.85) continue
      hit = { key: k, a: s.a, b: s.b, x: px, z: pz, straight: true }
      break
    }
    if (!hit) break
    const r = splitStreetAt(w, hit)
    if (!r) break
    w = r.doc
    join(r.id)
  }
  // 2) Esquinas y puntas a nivel adentro del círculo → al centro
  const deg = nodeDeg(w)
  for (const [id, n] of Object.entries(w.nodes)) {
    if (id === cid || !deg[id] || n.lot || n.lv || blockNode.has(id)) continue
    if (Math.hypot(n.x - cx, n.z - cz) > R * 0.85) continue
    // Si toca un puente o una elevada, se queda
    if (Object.values(w.streets).some((s) => (s.a === id || s.b === id) && raised(s))) continue
    join(id)
  }
  if (cid && w !== doc) {
    // El centro queda en el centro del círculo
    w = { ...w, nodes: { ...w.nodes, [cid]: { ...w.nodes[cid], x: cx, z: cz, y: Math.max(0, heightAt(w.terrain, cx, cz)) } } }
    w = absorbOverlaps(w)
  }
  return { doc: w, center: cid }
}

// Sacar una rotonda: todos los nodos del anillo (y los de la isla) se funden en una esquina en el centro → las calles
// que entraban quedan cruzándose ahí como antes; los tramos del anillo desaparecen (mergeNodes no deja a === b)
export function removeRoundabout(doc, id) {
  const ro = doc.roundabouts?.[id]
  if (!ro) return doc
  let out = { ...doc, nodes: { ...doc.nodes }, nextId: doc.nextId }
  const c = `n${out.nextId++}`
  out.nodes[c] = { x: ro.x, y: Math.max(0, heightAt(doc.terrain, ro.x, ro.z)), z: ro.z }
  const inner = Object.entries(doc.nodes).filter(([k, n]) => (ro.ring || []).includes(k) || Math.hypot(n.x - ro.x, n.z - ro.z) < ro.R * 0.6).map(([k]) => k)
  for (const k of inner) if (out.nodes[k]) out = mergeNodes(out, k, c)
  const rs = { ...(out.roundabouts || {}) }
  delete rs[id]
  out = { ...out, roundabouts: rs }
  // Los tramos que tenían sentido único / ancho de anillo ya no existen; las calles que llegan siguen como estaban
  return out
}

// Cambiar una rotonda: época de la isla (sin rehacer) o radio (se saca y se vuelve a poner con el radio nuevo)
// Rotonda de autos donde 2+ calles anchas (bulevar, avenida, autopista, autovía) entran por el MISMO nodo del anillo
// (no entraban separadas: asfalto enorme y autos trabados) → se agranda sola hasta que cada una tenga su entrada
// (pedido 27/12). Tope por tipo como el slider de Radio.
const RING_MAX = { calle: 45, avenida: 70, tranvia: 50 }
export function enlargeCrowdedRings(doc) {
  let out = doc
  for (let guard = 0; guard < 20; guard++) {
    const E = [...deriveEdges(out).values()]
    let did = false
    for (const [id, ro] of Object.entries(out.roundabouts || {})) {
      if (ro.variant === 'tren' || !ro.ring?.length) continue
      const ringSet = new Set(ro.ring)
      const max = RING_MAX[ro.variant || 'calle'] || 45
      if (ro.R >= max - 0.5) continue
      let need = 0
      for (const n of ro.ring) {
        const wide = E.filter((e) => (e.a === n || e.b === n) && !(ringSet.has(e.a) && ringSet.has(e.b)) && !e.rail && ['bulevar', 'avenida', 'autopista', 'autovia'].includes(e.kind))
        if (wide.length < 2) continue
        // Solo si llegan de direcciones bien distintas (≥ 70°): en una Y cerrada agrandar no las separa
        const N0 = out.nodes[n]
        const ang = wide.map((e) => {
          const o = out.nodes[e.a === n ? e.b : e.a]
          return Math.atan2(o.x - N0.x, o.z - N0.z)
        })
        let spread = 0
        for (let i = 0; i < ang.length; i++) for (let j = i + 1; j < ang.length; j++) spread = Math.max(spread, Math.abs(((ang[i] - ang[j] + 3 * Math.PI) % (2 * Math.PI)) - Math.PI))
        if (spread < (70 * Math.PI) / 180) continue
        const sum = wide.reduce((t, e) => t + (e.hw || KIND_HW[e.kind] || 10), 0)
        need = Math.max(need, sum * 1.05)
      }
      if (!need) continue
      // De a poco (+6 m por vez): crece lo justo para que entren separadas (si siguen juntas, vuelve a crecer)
      const r = updateRoundabout(out, id, { R: Math.min(max, Math.max(Math.min(need, ro.R + 6), ro.R + 6)) })
      if (r.doc === out) continue
      out = r.doc
      did = true
      break
    }
    if (!did) break
  }
  return out
}

// Carriles del anillo = los de la calle que más tiene de las que llegan (29/12 pedido del usuario): calle 2, avenida /
// bulevar / autovía 4, autopista 6 (los dos sentidos). Medio ancho por carriles (RING_HW); ro.lanes lo usa el dibujo
// (discontinuas entre carriles). Si el anillo queda demasiado ancho para el radio, la rotonda crece.
const ENTRY_LANES = { calle: 2, avenida: 4, bulevar: 4, autovia: 4, autopista: 6 }
const RING_HW = { 2: 4.5, 4: 7.5, 6: 11 }
// Rampas de autopista con sentido (29/12, "no pueden ser ida y vuelta si entran y salen a una autopista"): calle común
// que sale de una esquina donde la autopista/autovía sigue derecho → mano única. Del lado de la autopista donde está la
// calle, los autos van en sentido F (mano derecha); si la calle sale hacia adelante (d·F > 0,25) es SALIDA (de la
// autopista hacia afuera), si sale hacia atrás (< −0,25) es ENTRADA. Vale para toda la cadena de cuadras hasta la
// próxima esquina de 3+ calles. doc.rampOneway se rehace siempre (no pisa doc.oneway ni lo puesto a mano).
// Punta suelta de bajo nivel encima de otra calle (29/12, captura del shopping): la rama de la trinchera terminaba
// a 0,4 m de una calle a nivel pero la punta seguía marcada −6,5 → ninguna unión automática la tomaba (el dibujo ya la
// subía a 0). Punta de grado 1 con lv < 0 y alguna calle a nivel (no vía/puente) a ≤ su medio ancho + 3 m → la punta
// pasa a nivel (rampa) y después joinLooseEnds / joinEndsOnRoads la unen.
export function liftLooseLowEnds(doc) {
  const deg = {}
  for (const st of Object.values(doc.streets || {})) for (const n of [st.a, st.b]) deg[n] = (deg[n] || 0) + 1
  const ends = Object.keys(deg).filter((n) => deg[n] === 1 && doc.nodes[n] && (doc.nodes[n].lv || 0) < 0)
  if (!ends.length) return doc
  const E = [...deriveEdges(doc).values()].filter((e) => !e.rail && !e.bridge && e.kind !== 'peatonal')
  let nodes = null
  for (const n of ends) {
    const P = doc.nodes[n]
    for (const e of E) {
      if (e.a === n || e.b === n) continue
      const A = doc.nodes[e.a]
      const B2 = doc.nodes[e.b]
      if (!A || !B2 || (A.lv || 0) !== 0 || (B2.lv || 0) !== 0) continue
      const dx = B2.x - A.x
      const dz = B2.z - A.z
      const l2 = dx * dx + dz * dz || 1
      const t = Math.max(0, Math.min(1, ((P.x - A.x) * dx + (P.z - A.z) * dz) / l2))
      const hw = e.hw || KIND_HW[e.kind] || 6
      if (Math.hypot(P.x - A.x - dx * t, P.z - A.z - dz * t) > hw + 3) continue
      nodes ||= { ...doc.nodes }
      const q = { ...P }
      delete q.lv
      nodes[n] = q
      break
    }
  }
  return nodes ? { ...doc, nodes } : doc
}

export function rampOneways(doc) {
  const base = doc.rampOneway ? { ...doc, rampOneway: undefined } : doc
  const E = [...deriveEdges(base).values()].filter((e) => !e.rail && e.kind !== 'peatonal')
  const N = doc.nodes
  const at = {}
  for (const e of E) for (const n of [e.a, e.b]) (at[n] ||= []).push(e)
  const HW = (e) => e.kind === 'autopista' || e.kind === 'autovia'
  const far = (e, n) => (e.a === n ? e.b : e.a)
  const dirFrom = (n, m) => {
    const A = N[n]
    const B2 = N[m]
    const l = Math.hypot(B2.x - A.x, B2.z - A.z) || 1
    return [(B2.x - A.x) / l, (B2.z - A.z) / l]
  }
  const ramp = {}
  for (const [n, list] of Object.entries(at)) {
    const hws = list.filter(HW)
    if (hws.length !== 2 || !N[n]) continue
    const [h1, h2] = hws.map((e) => dirFrom(n, far(e, n)))
    if (h1[0] * h2[0] + h1[1] * h2[1] > -0.85) continue
    // Dirección de la autopista: de la punta de h1 a la de h2 = h = h2
    const h = h2
    for (const e of list) {
      if (HW(e) || e.kind || e.oneway || e.bridge || e.hidden || doc.oneway?.[e.key]) continue
      const d = dirFrom(n, far(e, n))
      const right = d[0] * -h[1] + d[1] * h[0] > 0
      const F = right ? h : [-h[0], -h[1]]
      const dot = d[0] * F[0] + d[1] * F[1]
      if (Math.abs(dot) < 0.25) continue
      const out = dot > 0
      // Cadena: sigue por esquinas de 2 calles comunes
      let prev = n
      let cur = e
      for (let g = 0; g < 30 && cur; g++) {
        const m = far(cur, prev)
        const [k1] = cur.key.split('|')
        // 1 = de la 1.ª esquina de la clave a la 2.ª
        const fromFirst = out ? k1 === prev : k1 === m
        if (ramp[cur.key] !== undefined && ramp[cur.key] !== (fromFirst ? 1 : -1)) {
          ramp[cur.key] = 0
          break
        }
        ramp[cur.key] = fromFirst ? 1 : -1
        const nx = (at[m] || []).filter((q) => q !== cur)
        if (nx.length !== 1 || HW(nx[0]) || nx[0].kind || nx[0].bridge) break
        prev = m
        cur = nx[0]
      }
    }
  }
  const rampOneway = {}
  for (const [k, v] of Object.entries(ramp)) if (v) rampOneway[k] = v
  const same = JSON.stringify(rampOneway) === JSON.stringify(doc.rampOneway || {})
  if (same) return doc
  const outDoc = { ...doc, rampOneway }
  if (!Object.keys(rampOneway).length) delete outDoc.rampOneway
  return outDoc
}

export function sizeRingLanes(doc) {
  let out = doc
  for (let pass = 0; pass < 2; pass++) {
    const E = [...deriveEdges(out).values()]
    let streets = null
    let rbs = null
    let grow = null
    for (const [id, ro] of Object.entries(out.roundabouts || {})) {
      const V = ROUNDABOUT[ro?.variant]
      if (!V || V.rail || !ro.ring?.length) continue
      const ringSet = new Set(ro.ring)
      let lanes = 2
      for (const e of E) {
        const inA = ringSet.has(e.a)
        const inB = ringSet.has(e.b)
        if (inA === inB || e.rail || e.kind === 'peatonal' || e.bridge) continue
        lanes = Math.max(lanes, ENTRY_LANES[e.kind || 'calle'] || 2)
      }
      const hw = RING_HW[lanes]
      if (ro.R - hw < 5) {
        grow ||= [id, Math.min(RING_MAX[ro.variant || 'calle'] || 70, hw + 9)]
        continue
      }
      for (const [k, st] of Object.entries(out.streets)) {
        if (!ringSet.has(st.a) || !ringSet.has(st.b) || !st.oneway || Math.abs((st.hw || 0) - hw) < 0.05) continue
        streets ||= { ...out.streets }
        streets[k] = { ...st, hw }
      }
      if (ro.lanes !== lanes) {
        rbs ||= { ...out.roundabouts }
        rbs[id] = { ...ro, lanes }
      }
    }
    if (streets || rbs) out = { ...out, ...(streets ? { streets } : {}), ...(rbs ? { roundabouts: rbs } : {}) }
    if (grow && grow[1] > (out.roundabouts[grow[0]]?.R || 0) + 0.5) {
      const r = updateRoundabout(out, grow[0], { R: grow[1] })
      if (r.doc !== out) {
        out = r.doc
        continue
      }
    }
    break
  }
  return out
}

export function updateRoundabout(doc, id, patch) {
  const ro = doc.roundabouts?.[id]
  if (!ro) return { doc, id }
  if (patch.R && Math.abs(patch.R - ro.R) > 0.5) {
    const r = addRoundabout(removeRoundabout(doc, id), ro.x, ro.z, ro.variant || 'calle', patch.era || ro.era, patch.R)
    if (!r.ok) return { doc, id, why: r.why }
    const nid = Object.entries(r.doc.roundabouts || {}).find(([, o]) => Math.hypot(o.x - ro.x, o.z - ro.z) < 1)?.[0] || null
    return { doc: r.doc, id: nid }
  }
  return { doc: { ...doc, roundabouts: { ...doc.roundabouts, [id]: { ...ro, ...patch } } }, id }
}

export function addRoundabout(doc, x, z, variant = 'calle', era = 'actual', radius) {
  const V = ROUNDABOUT[variant] || ROUNDABOUT.calle
  const R = radius > 0 ? radius : V.R
  // Encima de otra rotonda no (quedaban dos anillos encimados y los autos se enloquecían)
  for (const o of Object.values(doc.roundabouts || {}))
    if (Math.hypot(o.x - x, o.z - z) < (o.R + R) * 0.85) return { doc, ok: false, why: 'Ya hay una rotonda acá. Para cambiarla, borrala primero (Editar o Borrar sobre el anillo).' }
  let center = nodeNear(doc, x, z, 15)
  if (center && Object.values(doc.blocks).some((b) => !b.loose && b.n.includes(center))) return { doc, ok: false, why: 'Es una esquina de barrio: poné la rotonda en un cruce de calles sueltas.' }
  if (!V.rail) ({ doc, center } = clearRoundaboutArea(doc, x, z, R, center))
  const E = deriveEdges(doc)
  const C = center ? doc.nodes[center] : { x, z, y: Math.max(0, heightAt(doc.terrain, x, z)) }
  const lv = center ? doc.nodes[center].lv || 0 : 0
  const att = center ? [...E.values()].filter((e) => e.a === center || e.b === center) : []
  // Punta de vía: el bucle va adelante de la punta (no centrado en ella)
  let cx = C.x
  let cz = C.z
  let tip = null
  if (center && att.length === 1 && V.rail) {
    const e = att[0]
    const o = doc.nodes[e.a === center ? e.b : e.a]
    const l = Math.hypot(C.x - o.x, C.z - o.z) || 1
    cx = C.x + ((C.x - o.x) / l) * R
    cz = C.z + ((C.z - o.z) / l) * R
    tip = center
  }
  const next = { ...doc, nodes: { ...doc.nodes }, streets: { ...doc.streets }, curves: { ...doc.curves }, lanes: { ...(doc.lanes || {}) }, pave: { ...(doc.pave || {}) }, streetNames: { ...(doc.streetNames || {}) }, roundabouts: { ...(doc.roundabouts || {}) } }
  const ang = []
  // Ángulo donde cada calle que llega toca el anillo
  // Vía de tranvía/tren que cruzaba: sigue por el medio de la rotonda (solo rotondas de autos)
  const railThrough = !V.rail ? att.filter((e) => e.rail) : []
  const laneRail = (e) => (!V.rail && ['tranvia', 'tren'].includes(doc.lanes?.[e.key]) ? doc.lanes[e.key] : null)
  if (tip) ang.push({ a: Math.atan2(C.z - cz, C.x - cx), keep: tip })
  else
    for (const e of att) {
      if (railThrough.includes(e)) continue
      const pts = sampleEdge(doc, e.a, e.b)
      const Q = e.a === center ? pts : [...pts].reverse()
      // Primer punto de la calle fuera del anillo
      let P = Q[Q.length - 1]
      for (const q of Q) if (Math.hypot(q.x - C.x, q.z - C.z) > R) { P = q; break }
      ang.push({ a: Math.atan2(P.z - C.z, P.x - C.x), e })
    }
  ang.sort((p, q) => p.a - q.a)
  // Nodos del anillo: uno por calle que llega y relleno para que ningún tramo pase de 60°
  const ring = []
  const N0 = ang.length
  if (!N0) for (let k = 0; k < 6; k++) ring.push({ a: -Math.PI + (k * Math.PI) / 3 })
  else
    for (let i = 0; i < N0; i++) {
      ring.push(ang[i])
      const a0 = ang[i].a
      const a1 = i + 1 < N0 ? ang[i + 1].a : ang[0].a + Math.PI * 2
      const steps = Math.max(1, Math.ceil((a1 - a0) / (Math.PI / 3)))
      for (let k = 1; k < steps; k++) ring.push({ a: a0 + ((a1 - a0) * k) / steps })
    }
  for (const r of ring) {
    if (r.keep) {
      r.id = r.keep
      continue
    }
    r.id = `n${next.nextId++}`
    const px = cx + Math.cos(r.a) * R
    const pz = cz + Math.sin(r.a) * R
    next.nodes[r.id] = { x: px, y: Math.max(0, heightAt(doc.terrain, px, pz)), z: pz, ...(lv ? { lv } : {}) }
  }
  // Las calles que llegaban ahora terminan en su nodo del anillo
  for (const r of ring) {
    if (!r.e) continue
    const e = r.e
    const other = e.a === center ? e.b : e.a
    const k2 = edgeKey(other, r.id)
    const [x1, x2] = k2.split('|')
    const st = doc.streets[e.key]
    delete next.streets[e.key]
    next.streets[k2] = { ...(st || { bridge: false }), a: x1, b: x2 }
    for (const m of ['lanes', 'pave', 'streetNames', 'curves']) {
      if (doc[m]?.[e.key]) next[m][k2] = doc[m][e.key]
      delete next[m][e.key]
    }
  }
  const through = []
  for (const r of ring) {
    const lr = r.e && laneRail(r.e)
    if (!lr) continue
    // Carril de tranvía/tren: la vía sigue del anillo al centro
    const k = edgeKey(r.id, center)
    const [x1, x2] = k.split('|')
    next.streets[k] = { a: x1, b: x2, bridge: false, rail: lr }
    through.push(k)
  }
  for (const e of railThrough) through.push(e.key)
  if (center && !tip && !through.length) delete next.nodes[center]
  // Anillo: tramos curvos (control en la bisectriz, a R / cos(medio ángulo))
  const ccw = []
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i]
    const q = ring[(i + 1) % ring.length]
    const a0 = p.a
    let a1 = q.a
    if (a1 <= a0) a1 += Math.PI * 2
    const am = (a0 + a1) / 2
    const rr = R / Math.cos((a1 - a0) / 2)
    const k = edgeKey(p.id, q.id)
    const [x1, x2] = k.split('|')
    next.streets[k] = { a: x1, b: x2, bridge: false, ...(V.rail ? { rail: V.rail } : {}), ...(V.hw ? { hw: V.hw } : {}), ...(V.rail ? {} : { oneway: x1 === q.id ? 1 : -1 }) }
    next.curves[k] = { x: cx + Math.cos(am) * rr, z: cz + Math.sin(am) * rr }
    ccw.push(k)
  }
  const id = `r${next.nextId++}`
  next.roundabouts[id] = { x: cx, z: cz, R, variant, era, ring: ring.map((r) => r.id), ...(through.length ? { through } : {}) }
  // Lo que quedó encima del anillo (casas, esquinas, locales) se corre hacia afuera
  const hwR = V.rail === 'tren' ? 5.25 : V.hw || 3.5
  pushOutOfCircle(next, doc, cx, cz, R + hwR + 3.5, new Set([...ring.map((r) => r.id), ...(center ? [center] : [])]))
  return { doc: joinCloseRingNodes(next), ok: true }
}

// ---------- Unir (herramienta de Transporte) ----------
const nodeDeg = (doc) => {
  const deg = {}
  for (const e of deriveEdges(doc).values()) for (const n of [e.a, e.b]) deg[n] = (deg[n] || 0) + 1
  return deg
}
const hwKind = (s) => (s?.kind === 'peatonal' ? 3 : KIND_HW[s?.kind] || (s?.rail === 'tren' ? 5.25 : s?.rail === 'tranvia' ? 3.5 : 0))

// Junta la esquina "from" con "to": todo lo que llegaba a from ahora llega a to (sin repetir cuadras)
export function mergeNodes(doc, from, to) {
  if (from === to || !doc.nodes[from] || !doc.nodes[to]) return doc
  const sw = (k) => k.split('|').map((n) => (n === from ? to : n))
  const re = (obj, fn) => {
    if (!obj) return obj
    const out = {}
    for (const [k, v] of Object.entries(obj)) {
      const [a, b] = sw(k)
      if (a === b) continue
      const k2 = edgeKey(a, b)
      if (out[k2] && !fn) continue
      out[k2] = fn ? fn(v, out[k2], a, b) : v
    }
    return out
  }
  const railLane = {}
  const streets = re(doc.streets, (s, old, a, b) => {
    const k2 = edgeKey(a, b)
    const [x1, x2] = k2.split('|')
    if (!old) return { ...s, a: x1, b: x2 }
    // Una calle y una vía que quedan en la misma cuadra: gana la calle y la vía pasa a ser su carril (no se pierde)
    if (!!s.rail !== !!old.rail) {
      const road = s.rail ? old : s
      railLane[k2] = (s.rail || old.rail) === 'tren' ? 'tren' : 'tranvia'
      return { ...road, a: x1, b: x2 }
    }
    return (KIND_RANK[s.kind] || 0) > (KIND_RANK[old.kind] || 0) ? { ...s, a: x1, b: x2 } : old
  })
  const blocks = {}
  for (const [id, b] of Object.entries(doc.blocks)) blocks[id] = b.n.includes(from) ? { ...b, n: b.n.map((n) => (n === from ? to : n)) } : b
  const nodes = { ...doc.nodes }
  delete nodes[from]
  const lanes = re(doc.lanes) || {}
  for (const [k, v] of Object.entries(railLane)) if (!lanes[k]) lanes[k] = v
  // Las líneas siguen por las cuadras renombradas (si no, quedaba un hueco donde se fundió la esquina)
  let lines = doc.lines
  if (lines) {
    lines = {}
    for (const [id, l] of Object.entries(doc.lines)) {
      if (!(l.keys || []).some((k) => k.split('|').includes(from))) {
        lines[id] = l
        continue
      }
      const keys = []
      for (const k of l.keys) {
        const [a, b] = sw(k)
        if (a === b) continue
        const k2 = edgeKey(a, b)
        if (keys[keys.length - 1] !== k2) keys.push(k2)
      }
      lines[id] = { ...l, keys }
    }
  }
  return { ...doc, nodes, blocks, streets, lanes, lines, pave: re(doc.pave), curves: re(doc.curves), streetNames: re(doc.streetNames) }
}

// Parte una calle suelta recta en el punto (x, z) y devuelve el nodo nuevo
function splitStreetAt(doc, h) {
  const old = doc.streets[h.key]
  if (!old || !h.straight) return null
  const next = { ...doc, nodes: { ...doc.nodes }, streets: { ...doc.streets }, lanes: { ...(doc.lanes || {}) }, pave: { ...(doc.pave || {}) }, streetNames: { ...(doc.streetNames || {}) } }
  const id = `n${next.nextId++}`
  const A = next.nodes[h.a]
  const B = next.nodes[h.b]
  const t = Math.hypot(h.x - A.x, h.z - A.z) / (Math.hypot(B.x - A.x, B.z - A.z) || 1)
  next.nodes[id] = { x: h.x, y: A.y + (B.y - A.y) * t, z: h.z, ...(A.lv && A.lv === B.lv ? { lv: A.lv } : {}) }
  delete next.streets[h.key]
  for (const k2 of [edgeKey(h.a, id), edgeKey(id, h.b)]) {
    const [x1, x2] = k2.split('|')
    next.streets[k2] = { ...old, a: x1, b: x2 }
    for (const m of ['lanes', 'pave', 'streetNames']) if (doc[m]?.[h.key]) next[m][k2] = doc[m][h.key]
  }
  for (const m of ['lanes', 'pave', 'streetNames']) delete next[m][h.key]
  // Líneas que pasaban por esa cuadra: las dos mitades, en el orden en que la recorrían
  if (doc.lines) {
    const k1 = edgeKey(h.a, id)
    const k2 = edgeKey(id, h.b)
    const lines = {}
    for (const [lid, l] of Object.entries(doc.lines)) {
      const i = (l.keys || []).indexOf(h.key)
      if (i < 0) {
        lines[lid] = l
        continue
      }
      const prev = l.keys[i - 1]
      const nxt = l.keys[i + 1]
      const fwd = prev ? prev.split('|').includes(h.a) : nxt ? nxt.split('|').includes(h.b) : true
      lines[lid] = { ...l, keys: [...l.keys.slice(0, i), ...(fwd ? [k1, k2] : [k2, k1]), ...l.keys.slice(i + 1)] }
    }
    next.lines = lines
  }
  return { doc: next, id }
}

// Esquina o punta más cercana a (x, z)
export function nodeNear(doc, x, z, maxD = 15, skip) {
  const deg = nodeDeg(doc)
  let best = null
  for (const [id, n] of Object.entries(doc.nodes)) {
    if (n.lot || !deg[id] || id === skip) continue
    const d = Math.hypot(n.x - x, n.z - z)
    if (d < maxD && (!best || d < best.d)) best = { id, d }
  }
  return best?.id || null
}

// Une la punta que está cerca de p con lo que esté cerca de q (otra esquina, o el medio de una calle/vía)
export function joinAt(doc, p, q) {
  const from = nodeNear(doc, p.x, p.z, 15)
  if (!from) return { doc, ok: false }
  let to = nodeNear(doc, q.x, q.z, 10, from)
  let next = doc
  if (!to) {
    const others = { ...doc, streets: Object.fromEntries(Object.entries(doc.streets || {}).filter(([k]) => !k.split('|').includes(from))) }
    const h = nearestOnStreet(others, q.x, q.z, 16)
    if (h && h.d <= Math.max(6, hwKind(doc.streets[h.key]) + 2)) {
      const A = doc.nodes[h.a]
      const B = doc.nodes[h.b]
      // Muy cerca de una punta de esa calle: va a la esquina
      if (Math.hypot(h.x - A.x, h.z - A.z) < 6) to = h.a
      else if (Math.hypot(h.x - B.x, h.z - B.z) < 6) to = h.b
      else {
        const r = splitStreetAt(doc, h)
        if (r) (next = r.doc), (to = r.id)
      }
    }
  }
  if (!to || to === from) return { doc, ok: false }
  return { doc: absorbOverlaps(mergeNodes(next, from, to)), ok: true }
}

// Ordenar todo: cada punta suelta que quedó cerca de otra esquina o de una calle se engancha ahí;
// esquinas casi encimadas se juntan; calles encimadas se funden
// Cruces pegados (28/12, captura 07:54: puente que llega a 12 m de un cruce de avenida que tiene otro a 25 m): dos
// esquinas de 3+ calles (contando puentes y vías) unidas por una cuadra más corta que (medio ancho mayor de cada
// una, sumados) × 1,3 (máx 26 m) se funden en un solo cruce, en el punto medio. Solo a nivel, sin bordes de manzana,
// anillos de rotonda, cocheras ni estaciones. Así queda un cruce grande con sus sendas y semáforos en vez de una
// mancha de asfalto con dos esquinas encimadas. Idempotente.
export function mergeJunctionClusters(doc) {
  let next = doc
  for (let pass = 0; pass < 200; pass++) {
    const E = [...deriveEdges(next).values()]
    const deg = {}
    const hw = {}
    for (const e of E) {
      const h = e.hw || hwKind(next.streets?.[e.key]) || (next.road || 8) / 2
      for (const k of [e.a, e.b]) {
        deg[k] = (deg[k] || 0) + 1
        hw[k] = Math.max(hw[k] || 0, h)
      }
    }
    const blockNodes = new Set(Object.values(next.blocks || {}).flatMap((b) => b.n))
    const ring = new Set(Object.values(next.roundabouts || {}).flatMap((r) => [...(r.ring || []), ...(r.through || [])]))
    let best = null
    for (const e of E) {
      if (e.inBlock || e.station || e.hidden || e.bridge || next.curves?.[e.key]) continue
      const A = next.nodes[e.a]
      const Bn = next.nodes[e.b]
      if (!A || !Bn || A.lv || Bn.lv || A.lot || Bn.lot || String(e.a).startsWith('dep') || String(e.b).startsWith('dep')) continue
      if (deg[e.a] < 3 || deg[e.b] < 3 || blockNodes.has(e.a) || blockNodes.has(e.b) || ring.has(e.a) || ring.has(e.b)) continue
      const d = Math.hypot(A.x - Bn.x, A.z - Bn.z)
      if (d >= Math.min(26, (hw[e.a] + hw[e.b]) * 1.3)) continue
      if (!best || d < best.d) best = { d, a: e.a, b: e.b }
    }
    if (!best) break
    const A = next.nodes[best.a]
    const Bn = next.nodes[best.b]
    const mid = { ...Bn, x: (A.x + Bn.x) / 2, z: (A.z + Bn.z) / 2, y: ((A.y || 0) + (Bn.y || 0)) / 2 }
    next = mergeNodes(next, best.a, best.b)
    next = { ...next, nodes: { ...next.nodes, [best.b]: mid } }
  }
  return next
}

export function tidyNetwork(doc) {
  let next = doc
  let count = 0
  for (let pass = 0; pass < 400; pass++) {
    const E = deriveEdges(next)
    const deg = nodeDeg(next)
    let did = false
    const blockNodes = new Set(Object.values(next.blocks).flatMap((b) => b.n))
    const inB = (k) => blockNodes.has(k)
    const ring = new Set(Object.values(next.roundabouts || {}).flatMap((r) => r.ring || []))
    // Medio ancho de lo que llega a cada esquina (las calles anchas se pisan aunque las esquinas estén a varios metros)
    const nodeHw = {}
    const byNode = {}
    for (const e of E.values()) {
      const h = e.hw || hwKind(next.streets?.[e.key]) || (next.road || 8) / 2
      for (const k of [e.a, e.b]) {
        nodeHw[k] = Math.max(nodeHw[k] || 0, h)
        ;(byNode[k] ||= []).push(e)
      }
    }
    // Grilla de 16 m para buscar esquinas cercanas sin recorrer todas
    const grid = new Map()
    for (const [k, m] of Object.entries(next.nodes)) {
      if (m.lot || !deg[k]) continue
      const c = `${Math.floor(m.x / 16)},${Math.floor(m.z / 16)}`
      if (!grid.has(c)) grid.set(c, [])
      grid.get(c).push(k)
    }
    const around = (n) => {
      const out = []
      const cx = Math.floor(n.x / 16)
      const cz = Math.floor(n.z / 16)
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const k of grid.get(`${cx + i},${cz + j}`) || []) out.push(k)
      return out
    }
    for (const [id, n] of Object.entries(next.nodes)) {
      if (n.lot || !deg[id]) continue
      const mine = byNode[id] || []
      const nb = new Set(mine.flatMap((e) => [e.a, e.b]))
      // Esquinas que se pisan (a menos que la suma de los medios anchos) o punta suelta cerca (< 9 m) de otra esquina:
      // se funden en un solo cruce (si no, los autos no pasan de una a otra y los semáforos se repiten)
      let best = null
      for (const id2 of around(n)) {
        const m = next.nodes[id2]
        if (id2 === id || m.lot || !deg[id2] || (m.lv || 0) !== (n.lv || 0)) continue
        if (ring.has(id) && ring.has(id2)) continue
        const d = Math.hypot(m.x - n.x, m.z - n.z)
        const both = inB(id) && inB(id2)
        let lim = deg[id] === 1 ? 9 : both ? 2.5 : Math.max(2.5, Math.min(20, (nodeHw[id] + nodeHw[id2]) * 0.8))
        // Vecinas por una cuadra cortita: solo si esa cuadra no es borde de manzana
        if (nb.has(id2)) {
          const e = mine.find((x) => x.a === id2 || x.b === id2)
          if (!e || e.inBlock || both || deg[id] === 1 || deg[id2] === 1) continue
          lim = Math.min(lim, 7)
        }
        if (d < lim && (!best || d < best.d)) best = { id: id2, d }
      }
      if (best) {
        // La que se mueve es la que no es esquina de manzana
        const [f, t] = inB(id) && !inB(best.id) ? [best.id, id] : [id, best.id]
        // La que queda va al medio (si ninguna es de manzana)
        if (!inB(f) && !inB(t)) {
          const A = next.nodes[f]
          const B = next.nodes[t]
          next = { ...next, nodes: { ...next.nodes, [t]: { ...B, x: (A.x + B.x) / 2, z: (A.z + B.z) / 2 } } }
        }
        next = mergeNodes(next, f, t)
        did = true
        break
      }
      // Punta suelta que quedó sobre una calle o vía (o muy cerca de su borde): cruce real
      if (deg[id] === 1 && !inB(id)) {
        const others = { ...next, streets: Object.fromEntries(Object.entries(next.streets || {}).filter(([k]) => !k.split('|').includes(id))) }
        const h = nearestOnStreet(others, n.x, n.z, 16)
        if (h && h.d <= Math.max(4, hwKind(next.streets[h.key]) + 1.5) && !nb.has(h.a) && !nb.has(h.b)) {
          const A = next.nodes[h.a]
          const B = next.nodes[h.b]
          let to = Math.hypot(h.x - A.x, h.z - A.z) < 6 ? h.a : Math.hypot(h.x - B.x, h.z - B.z) < 6 ? h.b : null
          if (!to) {
            const r = splitStreetAt(next, h)
            if (r) (next = r.doc), (to = r.id)
          }
          if (to) {
            next = mergeNodes(next, id, to)
            did = true
            break
          }
        }
      }
    }
    if (!did) break
    count++
  }
  const merged = absorbOverlaps(next)
  return { doc: merged, count: count + (merged !== next ? 1 : 0) }
}

// Ancho (medio) de cada tipo de calle, para enganchar la punta de una calle nueva en una avenida ancha
const KIND_HW = { autopista: 13.5, autovia: 10.5, bulevar: 14, avenida: 10 }
const KIND_RANK = { autopista: 5, autovia: 4, bulevar: 3, avenida: 2 }

// Una calle (o avenida) trazada encima de otras que ya estaban: en vez de quedar dos encimadas (los autos no sabían
// por cuál ir y se borraban las marcas), se parte en cada esquina que tiene encima y esas cuadras pasan a ser una sola,
// del tipo más ancho. Lo mismo si la punta de otra calle quedó sobre su eje: ahí queda un cruce.
export function absorbOverlaps(doc) {
  let changed = false
  let next = doc
  for (let pass = 0; pass < 300; pass++) {
    const E = deriveEdges(next)
    const used = new Set()
    for (const e of E.values()) used.add(e.a).add(e.b)
    let did = false
    for (const [key, s] of Object.entries(next.streets || {})) {
      if (s.rail || s.bridge || s.kind === 'peatonal' || next.curves?.[key] || E.get(key)?.inBlock) continue
      const A = next.nodes[s.a]
      const B = next.nodes[s.b]
      if (!A || !B) continue
      const dx = B.x - A.x
      const dz = B.z - A.z
      const L2 = dx * dx + dz * dz
      if (L2 < 64) continue
      const l = Math.sqrt(L2)
      const mids = []
      for (const id of used) {
        if (id === s.a || id === s.b) continue
        const N = next.nodes[id]
        if (!N || N.lot || (N.lv || 0) !== ((A.lv || 0) === (B.lv || 0) ? A.lv || 0 : NaN)) continue
        const t = ((N.x - A.x) * dx + (N.z - A.z) * dz) / L2
        if (t * l < 3 || (1 - t) * l < 3) continue
        if (Math.abs((N.x - A.x) * dz - (N.z - A.z) * dx) / l < 1.5) mids.push({ id, t })
      }
      if (!mids.length) continue
      mids.sort((p, q) => p.t - q.t)
      const chain = [s.a, ...mids.map((m) => m.id), s.b]
      if (!did) next = { ...next, streets: { ...next.streets }, lanes: { ...(next.lanes || {}) }, pave: { ...(next.pave || {}) }, streetNames: { ...(next.streetNames || {}) } }
      did = true
      delete next.streets[key]
      for (let i = 0; i < chain.length - 1; i++) {
        const k2 = edgeKey(chain[i], chain[i + 1])
        const [x1, x2] = k2.split('|')
        const old = next.streets[k2]
        const kind = (KIND_RANK[s.kind] || 0) >= (KIND_RANK[old?.kind] || 0) ? s.kind : old.kind
        next.streets[k2] = { ...(old || {}), ...s, a: x1, b: x2, bridge: old?.bridge || false, ...(kind ? { kind } : {}) }
        if (!kind) delete next.streets[k2].kind
        if (old?.rail && !s.rail) {
          delete next.streets[k2].rail
          if (!next.lanes[k2]) next.lanes[k2] = old.rail === 'tren' ? 'tren' : 'tranvia'
        }
        if (next.lanes[key] && !next.lanes[k2]) next.lanes[k2] = next.lanes[key]
        if (next.pave[key] && !next.pave[k2]) next.pave[k2] = next.pave[key]
        if (next.streetNames[key] && !next.streetNames[k2]) next.streetNames[k2] = next.streetNames[key]
      }
      delete next.lanes[key]
      delete next.pave[key]
      delete next.streetNames[key]
      break // las aristas cambiaron: se vuelve a mirar todo
    }
    if (!did) did = absorbIntoBlocks()
    if (!did) break
    changed = true
  }
  return changed ? next : doc

  // Avenida trazada sobre el borde de un barrio: ese borde pasa a ser la avenida (y lo que sobra afuera queda suelto)
  function absorbIntoBlocks() {
    const E = deriveEdges(next)
    const blockE = [...E.values()].filter((e) => e.inBlock && !next.curves?.[e.key])
    for (const [key, s] of Object.entries(next.streets || {})) {
      if (!s.kind || s.kind === 'peatonal' || s.rail || s.bridge || next.curves?.[key] || E.get(key)?.inBlock) continue
      const A = next.nodes[s.a]
      const B = next.nodes[s.b]
      if (!A || !B || A.lv || B.lv) continue
      const dx = B.x - A.x
      const dz = B.z - A.z
      const l = Math.hypot(dx, dz)
      if (l < 3) continue
      const onS = (N) => {
        const t = ((N.x - A.x) * dx + (N.z - A.z) * dz) / (l * l)
        return { t, d: Math.abs((N.x - A.x) * dz - (N.z - A.z) * dx) / l }
      }
      for (const be of blockE) {
        const P = next.nodes[be.a]
        const Q = next.nodes[be.b]
        const ex = Q.x - P.x
        const ez = Q.z - P.z
        const el = Math.hypot(ex, ez)
        if (el < 3 || Math.abs(dx * ex + dz * ez) / (l * el) < 0.97) continue // no es paralela
        const inE = (x, z) => {
          const t = ((x - P.x) * ex + (z - P.z) * ez) / (el * el)
          return t > -0.02 && t < 1.02 && Math.abs((x - P.x) * ez - (z - P.z) * ex) / el < 4
        }
        const cuts = []
        for (const id of [be.a, be.b]) {
          const r = onS(next.nodes[id])
          if (r.d < 4 && r.t > 0.01 && r.t < 0.99) cuts.push({ id, t: r.t })
        }
        cuts.sort((p, q) => p.t - q.t)
        const chain = [{ id: s.a, t: 0 }, ...cuts, { id: s.b, t: 1 }]
        const pieces = []
        let covered = 0
        for (let i = 0; i < chain.length - 1; i++) {
          const u = chain[i]
          const v = chain[i + 1]
          if (u.id === v.id || (v.t - u.t) * l < 0.5) continue
          const tm = (u.t + v.t) / 2
          const cov = inE(A.x + dx * tm, A.z + dz * tm)
          if (cov) covered += (v.t - u.t) * l
          pieces.push({ u: u.id, v: v.id, cov })
        }
        if (covered < 3) continue
        next = { ...next, streets: { ...next.streets }, lanes: { ...(next.lanes || {}) }, pave: { ...(next.pave || {}) }, streetNames: { ...(next.streetNames || {}) } }
        delete next.streets[key]
        const old = next.streets[be.key]
        const kind = (KIND_RANK[s.kind] || 0) >= (KIND_RANK[old?.kind] || 0) ? s.kind : old.kind
        next.streets[be.key] = { ...(old || {}), a: be.a, b: be.b, bridge: old?.bridge || false, kind }
        for (const pc of pieces) {
          const k2 = pc.cov ? be.key : edgeKey(pc.u, pc.v)
          if (!pc.cov) {
            const [x1, x2] = k2.split('|')
            next.streets[k2] = { ...s, a: x1, b: x2 }
          }
          if (next.lanes[key] && !next.lanes[k2]) next.lanes[k2] = next.lanes[key]
          if (next.streetNames[key] && !next.streetNames[k2]) next.streetNames[k2] = next.streetNames[key]
        }
        delete next.lanes[key]
        delete next.pave[key]
        delete next.streetNames[key]
        return true
      }
    }
    return false
  }
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const edgeKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`)
const randSeed = () => Math.floor(Math.random() * 2 ** 31)

// ---------- Terreno ----------
export function heightAt(t, x, z) {
  if (!t) return 0
  const fx = (x + WORLD / 2) / CELL
  const fz = (z + WORLD / 2) / CELL
  const c = clamp(Math.floor(fx), 0, SEG - 1)
  const r = clamp(Math.floor(fz), 0, SEG - 1)
  const u = clamp(fx - c, 0, 1)
  const v = clamp(fz - r, 0, 1)
  const i = r * (SEG + 1) + c
  const a = t[i] + (t[i + 1] - t[i]) * u
  const b = t[i + SEG + 1] + (t[i + SEG + 2] - t[i + SEG + 1]) * u
  return a + (b - a) * v
}

// Pincel: 'montana' sube (o baja con invert), 'agua' cava hasta debajo del nivel del agua (o rellena)
// Ruido para montañas con crestas y quebradas (fijo por posición: pintar dos veces da la misma forma)
const nh = (x, z) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453
  return s - Math.floor(s)
}
function vnoise(x, z) {
  const xi = Math.floor(x)
  const zi = Math.floor(z)
  const fx = x - xi
  const fz = z - zi
  const u = fx * fx * (3 - 2 * fx)
  const v = fz * fz * (3 - 2 * fz)
  const a = nh(xi, zi)
  const b = nh(xi + 1, zi)
  const c = nh(xi, zi + 1)
  const d = nh(xi + 1, zi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
export function ridged(x, z) {
  let sum = 0
  let amp = 0.55
  let f = 1 / 160
  for (let o = 0; o < 5; o++) {
    sum += amp * (1 - Math.abs(vnoise(x * f, z * f) * 2 - 1)) ** 2
    amp *= 0.5
    f *= 2.1
  }
  return sum
}
// Profundidad de cada tipo de agua (m bajo el terreno) y altura de la playa
const WATER_DEPTH = { lago: -3.5, laguna: -1.6, rio: -2.6, mar: -16 }

export const WATER_KINDS = ['', 'lago', 'laguna', 'rio', 'mar']
export function brush(t, x, z, radius, mode, invert, variant, kinds) {
  const c0 = clamp(Math.floor((x - radius + WORLD / 2) / CELL), 0, SEG)
  const c1 = clamp(Math.ceil((x + radius + WORLD / 2) / CELL), 0, SEG)
  const r0 = clamp(Math.floor((z - radius + WORLD / 2) / CELL), 0, SEG)
  const r1 = clamp(Math.ceil((z + radius + WORLD / 2) / CELL), 0, SEG)
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const px = -WORLD / 2 + c * CELL
      const pz = -WORLD / 2 + r * CELL
      const d = Math.hypot(px - x, pz - z) / radius
      if (d >= 1) continue
      const f = (1 - d * d) ** 2
      const i = r * (SEG + 1) + c
      if (mode === 'montana') {
        // Rocosa: crece más en las crestas y menos en las quebradas; suave: lomas redondeadas
        const k = variant === 'suave' ? 1 : 0.25 + 1.9 * ridged(px, pz)
        // Reducir baja hasta el piso (0), no cava pozos
        if (invert) t[i] = t[i] > 0 ? Math.max(0, t[i] - 1.6 * f) : t[i]
        else t[i] = clamp(t[i] + 1.6 * k * f, -20, 220)
      } else if (mode === 'playa') {
        // Arena apenas sobre el agua, con pendiente suave hacia el agua; con Shift vuelve a pasto
        const target = invert ? 0.2 : t[i] < -0.6 ? Math.max(t[i], -1.4) : -0.3
        t[i] += (target - t[i]) * Math.min(1, f * 0.35)
      } else {
        const target = invert ? 0.2 : WATER_DEPTH[variant] ?? -3.5
        t[i] += (target - t[i]) * Math.min(1, f * 0.35)
        if (kinds && f > 0.05) kinds[i] = invert ? 0 : Math.max(1, WATER_KINDS.indexOf(variant || 'lago'))
      }
    }
  }
  // Zona tocada (para que el terreno 3D actualice solo eso y no los 2,25 millones de puntos)
  const D = terrainDirty
  if (D.t !== t) Object.assign(D, { t, c0, c1, r0, r1 })
  else Object.assign(D, { c0: Math.min(D.c0, c0), c1: Math.max(D.c1, c1), r0: Math.min(D.r0, r0), r1: Math.max(D.r1, r1) })
}
// Zona del terreno cambiada por el pincel y todavía no dibujada (la consume Terrain en CityView)
export const terrainDirty = { t: null, c0: 0, c1: 0, r0: 0, r1: 0 }

// Busca dónde toca un rayo al terreno
export function rayTerrain(t, ray) {
  const o = ray.origin
  const d = ray.direction
  if (d.y >= 0) return null
  // Arranca donde el rayo entra a la franja de alturas posibles (≤ 230 m) y avanza con pasos que crecen
  // con la distancia: desde lejos (mapa de 30 km) el rayo tiene que llegar igual al suelo
  const s0 = o.y > 230 ? (230 - o.y) / d.y : 0
  const sEnd = (o.y + 30) / -d.y
  let prev = s0
  for (let s = s0; s <= sEnd + 5; s += Math.max(2.5, s * 0.004)) {
    const x = o.x + d.x * s
    const y = o.y + d.y * s
    const z = o.z + d.z * s
    if (Math.abs(x) > WORLD / 2 || Math.abs(z) > WORLD / 2) {
      // Fuera del mapa: el pasto de alrededor está a 0
      if (y < 0) return { x, y: 0, z }
      prev = s
      continue
    }
    if (y <= heightAt(t, x, z)) {
      let lo = prev
      let hi = s
      for (let k = 0; k < 14; k++) {
        const m = (lo + hi) / 2
        const ym = o.y + d.y * m
        if (ym <= heightAt(t, o.x + d.x * m, o.z + d.z * m)) hi = m
        else lo = m
      }
      return { x: o.x + d.x * hi, y: o.y + d.y * hi, z: o.z + d.z * hi }
    }
    prev = s
  }
  return null
}

// ---------- Geometría ----------
export function pointInPoly(x, z, pts) {
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i]
    const b = pts[j]
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside
  }
  return inside
}

export function deriveEdges(doc) {
  const edges = new Map()
  for (const b of Object.values(doc.blocks)) {
    if (b.loose) continue // lote suelto: sin calles alrededor
    for (let i = 0; i < b.n.length; i++) {
      const a = b.n[i]
      const c = b.n[(i + 1) % b.n.length]
      const key = edgeKey(a, c)
      if (!edges.has(key)) edges.set(key, { key, a, b: c, inBlock: true })
    }
  }
  for (const [key, s] of Object.entries(doc.streets || {})) {
    const e = edges.get(key)
    if (e) {
      e.bridge = s.bridge || e.bridge
      // Borde de barrio convertido en avenida (o autopista…): toma el tipo
      if (s.kind && s.kind !== 'peatonal') e.kind = s.kind
    } else edges.set(key, { key, a: s.a, b: s.b, bridge: s.bridge || false, rail: s.rail, kind: s.kind, ...(s.oneway ? { oneway: s.oneway } : {}), ...(s.hw ? { hw: s.hw } : {}), ...(s.foot ? { foot: true } : {}), ...(s.hidden ? { hidden: true } : {}), ...(s.off ? { off: s.off } : {}), ...(s.station ? { station: s.station } : {}) })
  }
  for (const [key, lane] of Object.entries(doc.lanes || {})) {
    const e = edges.get(key)
    if (e && !e.rail) e.lane = lane
  }
  // Mano única decidida por la señalización inteligente (1 = de la 1.ª esquina de la clave a la 2.ª)
  for (const [key, v] of Object.entries(doc.oneway || {})) {
    const e = edges.get(key)
    if (e && !e.rail && !e.oneway) e.oneway = e.a === key.split('|')[0] ? v : -v
  }
  // Rampas de autopista (doc.rampOneway, automático): misma convención
  for (const [key, v] of Object.entries(doc.rampOneway || {})) {
    const e = edges.get(key)
    if (e && !e.rail && !e.oneway) e.oneway = e.a === key.split('|')[0] ? v : -v
  }
  // Calles empedradas (adoquines)
  for (const key of Object.keys(doc.pave || {})) {
    const e = edges.get(key)
    if (e && !e.rail && (!e.kind || e.kind === 'bulevar')) e.pave = doc.pave[key]
  }
  return edges
}

// Puntos a lo largo de una calle, de la esquina a a la b
// Altura real de una esquina: terreno + nivel (bajo nivel negativo, elevada positivo)
export const nodeY = (n) => n.y + (n.lv || 0)

export function sampleEdge(doc, a, b) {
  const A0 = doc.nodes[a]
  const B0 = doc.nodes[b]
  const A = { x: A0.x, y: nodeY(A0), z: A0.z }
  const B = { x: B0.x, y: nodeY(B0), z: B0.z }
  const c = doc.curves[edgeKey(a, b)]
  if (!c) return [{ ...A }, { ...B }]
  const pts = []
  const N = 16
  for (let k = 0; k <= N; k++) {
    const t = k / N
    const u = 1 - t
    pts.push({
      x: u * u * A.x + 2 * u * t * c.x + t * t * B.x,
      y: A.y + (B.y - A.y) * t,
      z: u * u * A.z + 2 * u * t * c.z + t * t * B.z,
    })
  }
  return pts
}

export function edgeMidpoint(doc, a, b) {
  const A = { ...doc.nodes[a], y: nodeY(doc.nodes[a]) }
  const B = { ...doc.nodes[b], y: nodeY(doc.nodes[b]) }
  const c = doc.curves[edgeKey(a, b)]
  if (!c) return { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, z: (A.z + B.z) / 2 }
  return { x: 0.25 * A.x + 0.5 * c.x + 0.25 * B.x, y: (A.y + B.y) / 2, z: 0.25 * A.z + 0.5 * c.z + 0.25 * B.z }
}

// ---------- Edición ----------
function prune(doc) {
  const used = new Set()
  for (const b of Object.values(doc.blocks)) b.n.forEach((n) => used.add(n))
  for (const st of Object.values(doc.streets || {})) used.add(st.a).add(st.b)
  for (const id of Object.keys(doc.nodes)) if (!used.has(id)) delete doc.nodes[id]
  const edges = deriveEdges(doc)
  for (const k of Object.keys(doc.curves)) if (!edges.has(k)) delete doc.curves[k]
  if (doc.lanes) {
    doc.lanes = { ...doc.lanes }
    for (const k of Object.keys(doc.lanes)) if (!edges.has(k)) delete doc.lanes[k]
  }
  if (doc.pave) {
    doc.pave = { ...doc.pave }
    for (const k of Object.keys(doc.pave)) if (!edges.has(k)) delete doc.pave[k]
  }
  return doc
}

export function nearestNode(nodes, x, z, maxDist) {
  let best = null
  let bd = maxDist
  for (const [id, n] of Object.entries(nodes)) {
    if (n.lot) continue // esquinas de lotes sueltos: las calles no se enganchan
    const d = Math.hypot(n.x - x, n.z - z)
    if (d < bd) {
      bd = d
      best = id
    }
  }
  return best
}

// Plan de una grilla de manzanas entre dos puntos (para la vista previa y para crearla)
export function planGrid(doc, a, b, size) {
  const pitch = size + doc.road
  const snap = nearestNode(doc.nodes, a.x, a.z, Math.min(pitch * 0.35, 12))
  const start = snap ? doc.nodes[snap] : a
  const dx = b.x - start.x
  const dz = b.z - start.z
  const nx = clamp(Math.round(Math.abs(dx) / pitch), 1, 40)
  const nz = clamp(Math.round(Math.abs(dz) / pitch), 1, 40)
  return { x0: start.x, z0: start.z, sx: dx < 0 ? -1 : 1, sz: dz < 0 ? -1 : 1, nx, nz, pitch, size }
}

export function createGrid(doc, plan) {
  const next = { ...doc, nodes: { ...doc.nodes }, blocks: { ...doc.blocks }, curves: { ...doc.curves } }
  const existing = Object.values(doc.blocks).map((bl) => bl.n.map((id) => doc.nodes[id]))
  const snapR = Math.min(plan.pitch * 0.3, 10)
  const grid = []
  for (let i = 0; i <= plan.nx; i++) {
    grid.push([])
    for (let j = 0; j <= plan.nz; j++) {
      const x = plan.x0 + plan.sx * i * plan.pitch
      const z = plan.z0 + plan.sz * j * plan.pitch
      let id = nearestNode(next.nodes, x, z, snapR)
      if (!id) {
        id = `n${next.nextId++}`
        next.nodes[id] = { x, y: Math.max(0, heightAt(doc.terrain, x, z)), z }
      }
      grid[i].push(id)
    }
  }
  const keys = new Set(Object.values(doc.blocks).map((bl) => [...bl.n].sort().join(',')))
  for (let i = 0; i < plan.nx; i++) {
    for (let j = 0; j < plan.nz; j++) {
      const ids = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]]
      if (new Set(ids).size < 4) continue
      const key = [...ids].sort().join(',')
      if (keys.has(key)) continue
      const pts = ids.map((id) => next.nodes[id])
      const cx = pts.reduce((s, p) => s + p.x, 0) / 4
      const cz = pts.reduce((s, p) => s + p.z, 0) / 4
      if (existing.some((poly) => pointInPoly(cx, cz, poly))) continue
      keys.add(key)
      next.blocks[`b${next.nextId++}`] = { n: ids, use: 'vacio', seed: randSeed(), dens: 0.6 }
    }
  }
  return prune(next)
}

// Lote suelto (sin barrio ni calles): se acomoda en una grilla invisible del tamaño del lote.
// Si ya hay un lote en esa celda, se le cambia el uso; dentro de una manzana o pisando otro lote no hace nada.
// Celda del lote suelto bajo (x, z): ang = giro (rad); origin = centro del primer lote de la hilera
// (los siguientes quedan pegados en la misma grilla girada). Sin giro ni origen: grilla del mundo como antes.
export function lotCell(x, z, size, ang = 0, origin = null) {
  const c = Math.cos(ang)
  const s = Math.sin(ang)
  const o = origin || (ang ? { x, z } : { x: 0, z: 0 })
  const dx = x - o.x
  const dz = z - o.z
  const lx = dx * c - dz * s
  const lz = dx * s + dz * c
  const fit = (v, w) => (origin || ang ? Math.round(v / w) * w : (Math.floor(v / w) + 0.5) * w)
  const gx = fit(lx, size.w)
  const gz = fit(lz, size.d)
  const W = (u, v) => ({ x: o.x + u * c + v * s, z: o.z - u * s + v * c })
  const C = W(gx, gz)
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => W(gx + (sx * size.w) / 2, gz + (sz * size.d) / 2))
  return { x: C.x, z: C.z, ry: ang, corners }
}
// Dos cuadriláteros convexos se pisan (ejes separadores), con un margen
function quadsOverlap(A, B, m = 0.5) {
  for (const P of [A, B])
    for (let i = 0; i < 4; i++) {
      const p = P[i]
      const q = P[(i + 1) % 4]
      const nx = q.z - p.z
      const nz = p.x - q.x
      const l = Math.hypot(nx, nz) || 1
      const pr = (Q) => Q.map((v) => (v.x * nx + v.z * nz) / l)
      const a = pr(A)
      const b = pr(B)
      if (Math.max(...a) - m <= Math.min(...b) || Math.max(...b) - m <= Math.min(...a)) return false
    }
  return true
}

export function addLot(doc, x, z, size, use, variant = null, era, floors, ang = 0, origin = null) {
  const cell = lotCell(x, z, size, ang, origin)
  const cx = cell.x
  const cz = cell.z
  for (const [id, b] of Object.entries(doc.blocks)) {
    const P = b.n.map((k) => doc.nodes[k])
    if (b.loose) {
      const bx = P.reduce((s, p) => s + p.x, 0) / 4
      const bz = P.reduce((s, p) => s + p.z, 0) / 4
      if (Math.abs(bx - cx) < 0.5 && Math.abs(bz - cz) < 0.5) return setUse(doc, id, use, variant, era, floors)
      if (quadsOverlap(P, cell.corners)) return doc
    } else if (pointInPoly(cx, cz, P) || cell.corners.some((q) => pointInPoly(q.x, q.z, P))) return doc
  }
  const next = { ...doc, nodes: { ...doc.nodes }, blocks: { ...doc.blocks } }
  const ids = cell.corners.map((q) => {
    const id = `n${next.nextId++}`
    const nx = q.x
    const nz = q.z
    next.nodes[id] = { x: nx, y: Math.max(0, heightAt(doc.terrain, cx, cz)), z: nz, lot: true }
    return id
  })
  const b = { n: ids, use, variant, era, seed: randSeed(), dens: 0.6, loose: true }
  if (floors) b.floors = floors
  next.blocks[`b${next.nextId++}`] = b
  return next
}

export function moveNode(doc, id, x, z) {
  return { ...doc, nodes: { ...doc.nodes, [id]: { ...doc.nodes[id], x, z } } }
}

export function setCurve(doc, key, point) {
  const curves = { ...doc.curves }
  if (point) curves[key] = point
  else delete curves[key]
  return { ...doc, curves }
}

export function setUse(doc, id, use, variant = null, era, floors) {
  const b = doc.blocks[id]
  const e = era === undefined ? b?.era : era
  const f = floors === undefined ? b?.floors || 0 : floors || 0
  if (!b || (b.use === use && (b.variant ?? null) === variant && b.era === e && (b.floors || 0) === f)) return doc
  const nb = { ...b, use, variant, era: e, seed: b.use === use && (b.variant ?? null) === variant && b.era === e ? b.seed : randSeed() }
  if (f) nb.floors = f
  else delete nb.floors
  return { ...doc, blocks: { ...doc.blocks, [id]: nb } }
}

// ---------- Calles sueltas y puentes ----------
// p y q: { id? , x, z }. Devuelve la ciudad nueva y la esquina donde terminó (para seguir la calle)
// Punto más cercano sobre una calle (≤ maxD): para unir lo que toca una calle en el medio de la cuadra
export function nearestOnStreet(doc, x, z, maxD = 6) {
  let best = null
  for (const e of deriveEdges(doc).values()) {
    const pts = sampleEdge(doc, e.a, e.b)
    for (let i = 0; i < pts.length - 1; i++) {
      const A = pts[i]
      const B = pts[i + 1]
      const dx = B.x - A.x
      const dz = B.z - A.z
      const l2 = dx * dx + dz * dz || 1
      const t = Math.max(0, Math.min(1, ((x - A.x) * dx + (z - A.z) * dz) / l2))
      const px = A.x + dx * t
      const pz = A.z + dz * t
      const d = Math.hypot(px - x, pz - z)
      if (d < maxD && (!best || d < best.d)) best = { d, x: px, z: pz, key: e.key, a: e.a, b: e.b, straight: pts.length === 2, inBlock: e.inBlock }
    }
  }
  return best
}

export function addStreet(doc, p, q, bridge, rail, extra = {}) {
  const next = { ...doc, nodes: { ...doc.nodes }, streets: { ...doc.streets } }
  const node = (pt) => {
    let id = pt.id && next.nodes[pt.id] ? pt.id : nearestNode(next.nodes, pt.x, pt.z, 8)
    // Toca una calle suelta en el medio de la cuadra: se parte en dos y queda un cruce
    if (!id) {
      // En una avenida ancha vale tocar cualquier parte del asfalto (no solo cerca del eje)
      let h = nearestOnStreet(next, pt.x, pt.z, 15)
      if (h && h.d > Math.max(6, (KIND_HW[next.streets[h.key]?.kind] || 0) + 1)) h = null
      const old = h && next.streets[h.key]
      if (old && h.straight && Math.hypot(h.x - next.nodes[h.a].x, h.z - next.nodes[h.a].z) > 6 && Math.hypot(h.x - next.nodes[h.b].x, h.z - next.nodes[h.b].z) > 6) {
        id = `n${next.nextId++}`
        const A = next.nodes[h.a]
        const B = next.nodes[h.b]
        const t = Math.hypot(h.x - A.x, h.z - A.z) / (Math.hypot(B.x - A.x, B.z - A.z) || 1)
        next.nodes[id] = { x: h.x, y: A.y + (B.y - A.y) * t, z: h.z, ...(A.lv && A.lv === B.lv ? { lv: A.lv } : {}) }
        delete next.streets[h.key]
        for (const k2 of [edgeKey(h.a, id), edgeKey(id, h.b)]) {
          const [x1, x2] = k2.split('|')
          next.streets[k2] = { ...old, a: x1, b: x2 }
          if (doc.lanes?.[h.key]) next.lanes = { ...(next.lanes || doc.lanes), [k2]: doc.lanes[h.key] }
          if (doc.pave?.[h.key]) next.pave = { ...(next.pave || doc.pave), [k2]: doc.pave[h.key] }
        }
      }
    }
    if (!id) {
      id = `n${next.nextId++}`
      next.nodes[id] = { x: pt.x, y: Math.max(0, heightAt(doc.terrain, pt.x, pt.z)), z: pt.z, ...(extra.lv ? { lv: extra.lv } : {}) }
    }
    return id
  }
  const a = node(p)
  const b = node(q)
  const A = next.nodes[a]
  const B = next.nodes[b]
  if (a === b || Math.hypot(A.x - B.x, A.z - B.z) < 4) return { doc, end: a }
  const key = edgeKey(a, b)
  // Elevada / bajo nivel con las dos puntas enganchadas a calles o vías que ya estaban (a nivel): sube por el medio
  const hump = extra.lv && !A.lv && !B.lv ? { lv: extra.lv } : {}
  const prev = doc.streets?.[key]
  next.streets[key] = { a, b, bridge: bridge || false, ...(rail ? { rail } : {}), ...(extra.kind ? { kind: extra.kind } : {}), ...(extra.foot ? { foot: true } : {}), ...hump }
  // Calle trazada encima de una vía suelta (o vía encima de una calle): la vía queda como carril, no se borra
  if (prev && !!prev.rail !== !!rail && !bridge && !prev.bridge) {
    const rk = (prev.rail || rail) === 'tren' ? 'tren' : 'tranvia'
    if (rail) next.streets[key] = { ...prev }
    else if (!next.lanes?.[key]) next.lanes = { ...(next.lanes || {}), [key]: rk }
    if (rail && !next.lanes?.[key]) next.lanes = { ...(next.lanes || {}), [key]: rk }
  }
  // Trazada encima de calles que ya estaban: se funde con ellas (y si cambia, la clave final es la última cuadra)
  const merged = absorbOverlaps(next)
  if (merged !== next) {
    const last = Object.keys(merged.streets).find((k) => k.split('|').includes(b) && merged.streets[k].kind === next.streets[key].kind && !doc.streets[k]) || Object.keys(merged.streets).find((k) => k.split('|').includes(b))
    return { doc: merged, end: b, key: merged.streets[key] ? key : last }
  }
  return { doc: next, end: b, key }
}

export function deleteStreet(doc, key) {
  if (!doc.streets?.[key]) return doc
  const next = { ...doc, nodes: { ...doc.nodes }, streets: { ...doc.streets }, curves: { ...doc.curves } }
  delete next.streets[key]
  return prune(next)
}

// Borra todo lo que toque el rectángulo
export function deleteArea(doc, { x0, x1, z0, z1 }) {
  const N = doc.nodes
  const touches = (pts, pad = 0) => {
    const xs = pts.map((p) => p.x)
    const zs = pts.map((p) => p.z)
    return Math.max(...xs) + pad >= x0 && Math.min(...xs) - pad <= x1 && Math.max(...zs) + pad >= z0 && Math.min(...zs) - pad <= z1
  }
  const next = { ...doc, nodes: { ...N }, blocks: { ...doc.blocks }, streets: { ...doc.streets }, places: { ...doc.places }, curves: { ...doc.curves } }
  let n = 0
  for (const [id, b] of Object.entries(doc.blocks)) if (touches(b.n.map((k) => N[k]))) delete next.blocks[id], n++
  for (const [k, st] of Object.entries(doc.streets || {})) if (touches([N[st.a], N[st.b]], doc.road / 2)) delete next.streets[k], n++
  for (const [id, p] of Object.entries(doc.places || {})) {
    const r = Math.max(p.w || PLACES[p.type]?.w || 5, p.d || PLACES[p.type]?.d || 5) / 2
    if (touches([p], r)) delete next.places[id], n++
  }
  return n ? prune(next) : doc
}

// Carril especial en una calle (bus, emergencias, rieles de tranvía); 'quitar' lo saca
export function setLane(doc, key, lane) {
  const cur = doc.lanes?.[key]
  if ((lane === 'quitar' && !cur) || cur === lane) return doc
  const lanes = { ...(doc.lanes || {}) }
  if (lane === 'quitar') delete lanes[key]
  else lanes[key] = lane
  return { ...doc, lanes }
}

// Empedrar una cuadra (pave = 'adoquin') o volverla asfalto (null)
export function setPave(doc, key, pave) {
  if ((doc.pave?.[key] || null) === (pave || null)) return doc
  const next = { ...(doc.pave || {}) }
  if (pave) next[key] = pave
  else delete next[key]
  return { ...doc, pave: next }
}

// Cambiar el estilo de un puente
export function setBridgeStyle(doc, key, style) {
  const st = doc.streets?.[key]
  if (!st?.bridge) return doc
  return { ...doc, streets: { ...doc.streets, [key]: { ...st, bridge: style } } }
}

// Cambiar datos de un lugar (tipo, estilo, tamaño)
export function updatePlace(doc, id, patch) {
  const q = doc.places?.[id]
  if (!q) return doc
  if (q.type === 'barrio' && q.rect && (patch.x != null || patch.z != null)) {
    // Barrio movido: su rectángulo va con él y se vuelven a repartir los huecos
    const dx = (patch.x ?? q.x) - q.x
    const dz = (patch.z ?? q.z) - q.z
    const r = q.rect
    const nq = { ...q, ...patch, rect: { x0: r.x0 + dx, x1: r.x1 + dx, z0: r.z0 + dz, z1: r.z1 + dz } }
    return layoutDistricts({ ...doc, places: { ...doc.places, [id]: nq } })
  }
  return { ...doc, places: { ...doc.places, [id]: withTwin(q, patch) } }
}
// Parada con andén doble (tranvía/colectivo: twin = el andén de enfrente): si se corre la parada, el otro andén se
// corre lo mismo (2/1/2027 "sigo sin poder mover la estación Alsina": se movía uno solo y el otro quedaba fijo)
export function withTwin(q, patch) {
  if (!q.twin || patch.twin || (patch.x == null && patch.z == null)) return { ...q, ...patch }
  const dx = (patch.x ?? q.x) - q.x
  const dz = (patch.z ?? q.z) - q.z
  return { ...q, ...patch, twin: { ...q.twin, x: q.twin.x + dx, z: q.twin.z + dz } }
}

// ---------- Lugares sueltos (locales, plazas) ----------
export function addPlace(doc, place) {
  const id = `p${doc.nextId}`
  return { ...doc, nextId: doc.nextId + 1, places: { ...doc.places, [id]: { ...place, seed: randSeed() } } }
}

export function deletePlace(doc, id) {
  if (!doc.places?.[id]) return doc
  const places = { ...doc.places }
  const wasBarrio = places[id].type === 'barrio'
  delete places[id]
  return wasBarrio ? layoutDistricts({ ...doc, places }) : { ...doc, places }
}

// kind: 'block' o 'place'
// Calles "de verdad": se juntan las cuadras que siguen derecho en una misma esquina
const nodeAge = (key) => Math.min(...String(key).split('|').map((n) => parseInt(String(n).replace(/\D/g, ''), 10) || 1e9))
export function streetLines(doc) {
  const edges = [...deriveEdges(doc).values()].filter((e) => !e.rail)
  const N = doc.nodes
  const at = {}
  for (const e of edges) {
    ;(at[e.a] ||= []).push(e)
    ;(at[e.b] ||= []).push(e)
  }
  const dir = (e, from) => {
    const A = N[from]
    const B = N[from === e.a ? e.b : e.a]
    const l = Math.hypot(B.x - A.x, B.z - A.z) || 1
    return [(B.x - A.x) / l, (B.z - A.z) / l]
  }
  const seen = new Set()
  const lines = []
  const byKey = {}
  const sorted = [...edges].sort((p, q) => (p.key < q.key ? -1 : 1))
  for (const e0 of sorted) {
    if (seen.has(e0.key)) continue
    const keys = [e0.key]
    seen.add(e0.key)
    // Sigue derecho para los dos lados
    for (const start of [e0.b, e0.a]) {
      let e = e0
      let n = start
      for (let guard = 0; guard < 400; guard++) {
        const [ix, iz] = dir(e, n === e.a ? e.b : e.a)
        let best = null
        let bestDot = Math.cos((28 * Math.PI) / 180)
        for (const f of at[n] || []) {
          if (f === e || seen.has(f.key) || (f.kind || '') !== (e0.kind || '')) continue
          const [fx, fz] = dir(f, n)
          const d = ix * fx + iz * fz
          if (d > bestDot) {
            bestDot = d
            best = f
          }
        }
        if (!best) break
        seen.add(best.key)
        keys.push(best.key)
        n = n === best.a ? best.b : best.a
        e = best
      }
    }
    lines.push({ keys, kind: e0.kind })
  }
  // Rutas (28/12 "ponele nombre a las autopistas"): tramos de autopista/autovía que se cortan en una rotonda o en
  // un cruce y siguen del otro lado casi derecho (rumbos de salida opuestos, dot < −0,5) son la MISMA ruta: un solo
  // nombre y un número (ln.ref = A1, A2… por antigüedad).
  {
    const HWK = (k) => k === 'autopista' || k === 'autovia'
    const ringOfN = {}
    for (const [rid, r] of Object.entries(doc.roundabouts || {})) for (const n of r.ring || []) ringOfN[n] = rid
    const eByKey = new Map(edges.map((x) => [x.key, x]))
    const parent = lines.map((_, i) => i)
    const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])))
    const hubs = {}
    lines.forEach((ln, i) => {
      if (!HWK(ln.kind)) return
      const cnt = {}
      const eOf = {}
      for (const k of ln.keys) {
        const e = eByKey.get(k)
        if (!e) continue
        for (const n of [e.a, e.b]) {
          cnt[n] = (cnt[n] || 0) + 1
          eOf[n] = e
        }
      }
      for (const n of Object.keys(cnt)) {
        if (cnt[n] !== 1) continue
        const hub = ringOfN[n] || n
        ;(hubs[hub] ||= []).push({ i, d: dir(eOf[n], n) })
      }
    })
    for (const list of Object.values(hubs)) {
      const pairs = []
      for (let a = 0; a < list.length; a++)
        for (let b = a + 1; b < list.length; b++) {
          if (list[a].i === list[b].i) continue
          const dt = list[a].d[0] * list[b].d[0] + list[a].d[1] * list[b].d[1]
          if (dt < -0.5) pairs.push([dt, a, b])
        }
      pairs.sort((p, q) => p[0] - q[0])
      const done = new Set()
      for (const [, a, b] of pairs) {
        if (done.has(a) || done.has(b)) continue
        done.add(a)
        done.add(b)
        parent[find(list[a].i)] = find(list[b].i)
      }
    }
    const groups = {}
    lines.forEach((ln, i) => {
      if (HWK(ln.kind)) (groups[find(i)] ||= []).push(ln)
    })
    const ordered = Object.values(groups).sort((p, q) => {
      const kp = p.flatMap((l) => l.keys).sort()[0]
      const kq = q.flatMap((l) => l.keys).sort()[0]
      return nodeAge(kp) - nodeAge(kq) || (kp < kq ? -1 : 1)
    })
    ordered.forEach((g, gi) => {
      for (const ln of g) {
        ln.route = g
        ln.ref = (g[0].kind === 'autovia' && g.every((l) => l.kind === 'autovia') ? 'R' : 'A') + (gi + 1)
      }
    })
  }
  // Nombre: el que puso la persona (en cualquiera de sus cuadras) o uno automático que no se repita
  const used = new Set()
  const auto = []
  for (const ln of lines) {
    const own = ln.keys.map((k) => doc.streetNames?.[k]).find(Boolean)
    if (own) {
      ln.name = own
      ln.custom = true
      used.add(own)
    } else auto.push(ln)
  }
  // Ruta con nombre a mano en alguno de sus tramos → toda la ruta
  for (const ln of lines) if (ln.route && !ln.custom) {
    const own = ln.route.find((l) => l.custom)
    if (own) (ln.name = own.name), (ln.custom = true)
  }
  for (const ln of auto) {
    if (ln.custom) continue
    // Los demás tramos de la ruta toman el nombre del primero que lo eligió
    const named = ln.route?.find((l) => l.name && l !== ln)
    if (named) {
      ln.name = named.name
      continue
    }
    const list = ln.kind === 'autopista' || ln.kind === 'autovia' ? AUTOPISTAS : CITY_NAMES
    let h = 0
    for (const ch of [...ln.keys].sort()[0]) h = (h * 31 + ch.charCodeAt(0)) >>> 0
    let name = null
    for (let k = 0; k < list.length; k++) {
      const c = list[(h + k * 7) % list.length]
      if (!used.has(c)) {
        name = c
        break
      }
    }
    ln.name = name || `${list[h % list.length]} ${2 + (h % 9)}`
    // Avenidas y bulevares llevan "Av." adelante (si el nombre no lo trae)
    if ((ln.kind === 'avenida' || ln.kind === 'bulevar') && !/^(av\.|avenida|bulevar|boulevard)/i.test(ln.name)) ln.name = `${ln.kind === 'bulevar' ? 'Bulevar' : 'Av.'} ${ln.name}`
    used.add(ln.name)
  }
  lines.forEach((ln, i) => ln.keys.forEach((k) => (byKey[k] = i)))
  for (const ln of lines) delete ln.route
  return { lines, byKey }
}

// Cambiar el nombre de una calle entera (todas sus cuadras); vacío = vuelve al automático
export function setStreetName(doc, key, name) {
  const { lines, byKey } = streetLines(doc)
  const ln = lines[byKey[key]]
  if (!ln) return doc
  const streetNames = { ...(doc.streetNames || {}) }
  for (const k of ln.keys) {
    if (name) streetNames[k] = name
    else delete streetNames[k]
  }
  return { ...doc, streetNames }
}

export function setName(doc, kind, id, name) {
  if (kind === 'street') return setStreetName(doc, id, name)
  const coll = kind === 'block' ? 'blocks' : 'places'
  const item = doc[coll][id]
  if (!item) return doc
  // Nombre puesto a mano: deja de ser automático (si no, nameStations lo pisaba al recargar). Vacío = vuelve a automático
  return { ...doc, [coll]: { ...doc[coll], [id]: { ...item, name: name || undefined, autoName: name ? false : item.autoName } } }
}

// Filas de luminarias pegadas (28/12, v2 29/12 "con tanto ida y vuelta de luces quedaron muchas pegadas, dejá una
// tirada lógica de cada lado"): (1) de las luminarias del mismo tipo a < 4,5 m de otra más vieja (ida y vuelta = fila
// repetida al lado) queda la más vieja; (2) las que quedan a < 0,6·paso de otra (fila con paso corto) forman un grupo;
// el grupo se recorre en cadena (vecino más cercano desde una punta, sigue esquinas en L) y quedan las que caen cerca
// de cada múltiplo del paso de esa variante (rowSpacing) a lo largo del recorrido. Las sueltas no se tocan. Idempotente.
function spaceLampRows(doc) {
  let L = Object.entries(doc.places || {}).filter(([, p]) => p.type === 'luminaria' && p.x != null)
  if (L.length < 2) return doc
  const idn = (id) => +String(id).replace(/\D/g, '') || 0
  L.sort((a, b) => idn(a[0]) - idn(b[0]))
  let places = null
  const drop = (id) => {
    places ||= { ...doc.places }
    delete places[id]
  }
  const gridOf = (arr, C) => {
    const g = new Map()
    arr.forEach(([, p], i) => {
      const k = Math.floor(p.x / C) + ',' + Math.floor(p.z / C)
      if (!g.has(k)) g.set(k, [])
      g.get(k).push(i)
    })
    return g
  }
  const around = (g, C, p, fn) => {
    const gx = Math.floor(p.x / C)
    const gz = Math.floor(p.z / C)
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of g.get(gx + a + ',' + (gz + b)) || []) fn(j)
  }
  // (1) Repetidas al lado
  {
    const C = 8
    const kept = []
    const g = new Map()
    for (const e of L) {
      const p = e[1]
      let dup = false
      const gx = Math.floor(p.x / C)
      const gz = Math.floor(p.z / C)
      for (let a = -1; a <= 1 && !dup; a++) for (let b = -1; b <= 1 && !dup; b++)
        for (const q of g.get(gx + a + ',' + (gz + b)) || []) if ((q.variant || '') === (p.variant || '') && Math.hypot(q.x - p.x, q.z - p.z) < 4.5) dup = true
      if (dup) {
        drop(e[0])
        continue
      }
      kept.push(e)
      const k = gx + ',' + gz
      if (!g.has(k)) g.set(k, [])
      g.get(k).push(p)
    }
    L = kept
  }
  // (2) Filas con paso corto
  const par = L.map((_, i) => i)
  const find = (i) => (par[i] === i ? i : (par[i] = find(par[i])))
  const C = 20
  const grid = gridOf(L, C)
  L.forEach(([, p], i) =>
    around(grid, C, p, (j) => {
      if (j <= i) return
      const q = L[j][1]
      const step = Math.max(6, rowSpacing('luminaria', p.variant))
      if ((q.variant || '') === (p.variant || '') && Math.hypot(q.x - p.x, q.z - p.z) < step * 0.6) par[find(i)] = find(j)
    }),
  )
  const groups = new Map()
  L.forEach((_, i) => {
    const r = find(i)
    if (!groups.has(r)) groups.set(r, [])
    groups.get(r).push(i)
  })
  for (const g of groups.values()) {
    if (g.length < 2) continue
    const P = (i) => L[i][1]
    const step = Math.max(6, rowSpacing('luminaria', P(g[0]).variant))
    // Punta: la más lejana de cualquiera; cadena por vecino más cercano
    const far = (from) => g.reduce((b, i) => (Math.hypot(P(i).x - P(from).x, P(i).z - P(from).z) > Math.hypot(P(b).x - P(from).x, P(b).z - P(from).z) ? i : b), g[0])
    const start = far(far(g[0]))
    const left = new Set(g)
    left.delete(start)
    const chain = [start]
    const sAt = [0]
    while (left.size) {
      const c = P(chain[chain.length - 1])
      let bi = null
      let bd = Infinity
      for (const i of left) {
        const d = Math.hypot(P(i).x - c.x, P(i).z - c.z)
        if (d < bd) (bd = d), (bi = i)
      }
      left.delete(bi)
      chain.push(bi)
      sAt.push(sAt[sAt.length - 1] + bd)
    }
    const len = sAt[sAt.length - 1]
    const n = Math.max(2, Math.round(len / step) + 1)
    if (n >= chain.length) continue
    const keep = new Set()
    for (let k = 0; k < n; k++) {
      const t = (len * k) / (n - 1)
      let bi = 0
      for (let m = 1; m < chain.length; m++) if (Math.abs(sAt[m] - t) < Math.abs(sAt[bi] - t)) bi = m
      keep.add(chain[bi])
    }
    for (const i of g) if (!keep.has(i)) drop(L[i][0])
  }
  return places ? { ...doc, places } : doc
}

// Arreglo único (28/12, pedido del usuario): las luminarias LED moderna (y las viejas sin variante, que se dibujaban
// igual) pasan a LED doble. Candelabros imperiales y faroles clásicos quedan como están.
function ledDoble28(doc) {
  if (doc.fix?.ledDoble28) return doc
  const places = { ...(doc.places || {}) }
  for (const [id, p] of Object.entries(places)) if (p.type === 'luminaria' && (!p.variant || p.variant === 'moderna')) places[id] = { ...p, variant: 'doble' }
  return { ...doc, places, fix: { ...(doc.fix || {}), ledDoble28: true } }
}

// Arreglo único (27/12): nombres de las estaciones de tren que pidió el usuario
function nameTrainStations27(doc) {
  if (doc.fix?.trainNames27) return doc
  const places = { ...doc.places }
  const tr = Object.entries(places).filter(([, p]) => p.type === 'tren')
  const air = Object.values(places).find((p) => p.type === 'aeropuerto')
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
  const set = (id, name) => (places[id] = { ...places[id], name, autoName: false })
  const central = tr.filter(([, p]) => p.variant === 'central')
  if (air && central.length) {
    const [aid] = central.reduce((b, c) => (dist(c[1], air) < dist(b[1], air) ? c : b))
    set(aid, 'Estación Aeropuerto')
    for (const [id] of central) if (id !== aid) set(id, 'Estación Central Govinda')
  } else if (central.length === 1) set(central[0][0], 'Estación Central Govinda')
  const hosp = [
    ...Object.values(places).filter((p) => p.type === 'salud'),
    ...Object.values(doc.blocks || {}).filter((b) => b.use === 'hospital').map((b) => doc.nodes[b.n[0]]).filter(Boolean),
  ]
  for (const [id, p] of tr) if (p.variant !== 'central' && hosp.some((h) => dist(h, p) < 400)) set(id, 'Estación Hospitales')
  // La línea rápida automática lleva el nombre de la estación de la ciudad
  const lines = { ...(doc.lines || {}) }
  for (const [k, l] of Object.entries(lines)) if (l.kind === 'tren' && /^Aeropuerto – /.test(l.name || '') && central.length > 1) lines[k] = { ...l, name: 'Aeropuerto – Central Govinda' }
  return { ...doc, places, lines, fix: { ...(doc.fix || {}), trainNames27: true } }
}

export function raiseBlock(doc, id, dy) {
  const b = doc.blocks[id]
  if (!b) return doc
  const nodes = { ...doc.nodes }
  for (const n of b.n) nodes[n] = { ...nodes[n], y: clamp(nodes[n].y + dy, -20, 120) }
  return { ...doc, nodes }
}

// Levanta (dy > 0) o hunde (dy < 0) un rectángulo del terreno con una rampa suave alrededor,
// y con él todo lo que está encima: esquinas (manzanas, calles, lotes) y lugares (jardines, plazas, monumentos…).
// Hundiendo, lo que estaba en seco no baja del nivel del agua (para eso está la herramienta Agua).
export function raiseArea(doc, r, dy) {
  const M = 24
  const w = (x, z) => {
    const e = Math.hypot(Math.max(r.x0 - x, x - r.x1, 0), Math.max(r.z0 - z, z - r.z1, 0))
    if (e >= M) return 0
    const u = 1 - e / M
    return u * u * (3 - 2 * u)
  }
  const FLOOR = WATER_Y + 0.25
  const lim = (old, nv) => (dy < 0 && old >= FLOOR ? Math.max(FLOOR, nv) : clamp(nv, -40, 260))
  const t = doc.terrain.slice()
  const c0 = clamp(Math.floor((r.x0 - M + WORLD / 2) / CELL), 0, SEG)
  const c1 = clamp(Math.ceil((r.x1 + M + WORLD / 2) / CELL), 0, SEG)
  const r0 = clamp(Math.floor((r.z0 - M + WORLD / 2) / CELL), 0, SEG)
  const r1 = clamp(Math.ceil((r.z1 + M + WORLD / 2) / CELL), 0, SEG)
  for (let rr = r0; rr <= r1; rr++) {
    for (let c = c0; c <= c1; c++) {
      const k = w(-WORLD / 2 + c * CELL, -WORLD / 2 + rr * CELL)
      if (!k) continue
      const i = rr * (SEG + 1) + c
      t[i] = lim(t[i], t[i] + dy * k)
    }
  }
  const nodes = { ...doc.nodes }
  for (const [id, n] of Object.entries(nodes)) {
    const k = w(n.x, n.z)
    if (k) nodes[id] = { ...n, y: lim(n.y, n.y + dy * k) }
  }
  const places = { ...(doc.places || {}) }
  for (const [id, p] of Object.entries(places)) {
    const k = w(p.x, p.z)
    if (k) places[id] = { ...p, y: lim(p.y, p.y + dy * k) }
  }
  // Zona tocada: el terreno 3D actualiza solo esas filas (si había otra pendiente sobre el mismo terreno, se suman)
  const D = terrainDirty
  if (D.t === doc.terrain) Object.assign(D, { t, c0: Math.min(D.c0, c0), c1: Math.max(D.c1, c1), r0: Math.min(D.r0, r0), r1: Math.max(D.r1, r1) })
  else Object.assign(D, { t, c0, c1, r0, r1 })
  return { ...doc, terrain: t, terrainRev: (doc.terrainRev || 0) + 1, nodes, places }
}

// ---------- Editar un lote suelto (casas, edificios… sin barrio) ----------
function lotFrame(doc, id) {
  const b = doc.blocks[id]
  if (!b?.loose) return null
  const P = b.n.map((k) => doc.nodes[k])
  if (P.some((p) => !p)) return null
  const cx = P.reduce((s, p) => s + p.x, 0) / 4
  const cz = P.reduce((s, p) => s + p.z, 0) / 4
  const ang = Math.atan2(-(P[1].z - P[0].z), P[1].x - P[0].x)
  return { b, P, cx, cz, ang, w: Math.hypot(P[1].x - P[0].x, P[1].z - P[0].z), d: Math.hypot(P[2].x - P[1].x, P[2].z - P[1].z) }
}
// Gira el lote (grados) alrededor de su centro
export function rotateLot(doc, id, deg) {
  const F = lotFrame(doc, id)
  if (!F) return doc
  const a = (deg * Math.PI) / 180
  const nodes = { ...doc.nodes }
  F.b.n.forEach((k, i) => {
    const dx = F.P[i].x - F.cx
    const dz = F.P[i].z - F.cz
    nodes[k] = { ...nodes[k], x: +(F.cx + dx * Math.cos(a) + dz * Math.sin(a)).toFixed(2), z: +(F.cz - dx * Math.sin(a) + dz * Math.cos(a)).toFixed(2) }
  })
  return { ...doc, nodes }
}
// Nuevo tamaño (m), mismo centro y mismo giro
export function resizeLot(doc, id, w, d) {
  const F = lotFrame(doc, id)
  if (!F) return doc
  const c = Math.cos(F.ang)
  const s = Math.sin(F.ang)
  const nodes = { ...doc.nodes }
  ;[[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sz], i) => {
    const u = (sx * w) / 2
    const v = (sz * d) / 2
    const k = F.b.n[i]
    nodes[k] = { ...nodes[k], x: +(F.cx + u * c + v * s).toFixed(2), z: +(F.cz - u * s + v * c).toFixed(2) }
  })
  return { ...doc, nodes }
}
export function lotInfo(doc, id) {
  const F = lotFrame(doc, id)
  return F && { w: F.w, d: F.d, ang: F.ang, x: F.cx, z: F.cz }
}
// Copia al lado (del lado libre: prueba a la derecha, izquierda, atrás y adelante)
export function duplicateLot(doc, id) {
  const F = lotFrame(doc, id)
  if (!F) return { doc }
  const c = Math.cos(F.ang)
  const s = Math.sin(F.ang)
  for (const [u, v] of [[F.w, 0], [-F.w, 0], [0, F.d], [0, -F.d]]) {
    const x = F.cx + u * c + v * s
    const z = F.cz - u * s + v * c
    const next = addLot(doc, x, z, { w: F.w, d: F.d }, F.b.use, F.b.variant ?? null, F.b.era, F.b.floors, F.ang, { x, z })
    if (next !== doc && Object.keys(next.blocks).length > Object.keys(doc.blocks).length) return { doc: next, id: Object.keys(next.blocks).find((k) => !doc.blocks[k]) }
  }
  return { doc }
}
// Copia de un lugar suelto, corrida al costado
export function duplicatePlace(doc, id) {
  const q = doc.places?.[id]
  if (!q) return { doc }
  const off = (q.w || PLACES[q.type]?.w || 6) + 2
  const c = Math.cos(q.ry || 0)
  const s = Math.sin(q.ry || 0)
  const dx = c * off
  const dz = -s * off
  const copy = { ...q, x: q.x + dx, z: q.z + dz, name: undefined, ...(q.pts ? { pts: q.pts.map((p) => ({ x: +(p.x + dx).toFixed(2), z: +(p.z + dz).toFixed(2) })) } : {}) }
  delete copy.sx
  delete copy.sz
  const nid = `p${doc.nextId}`
  return { doc: addPlace(doc, copy), id: nid }
}

// Cambia un dato de una calle suelta (ej. foot = veredas en un puente)
export function setStreetProp(doc, key, prop, value) {
  const s = doc.streets?.[key]
  if (!s) return doc
  const n = { ...s }
  if (value) n[prop] = value
  else delete n[prop]
  return { ...doc, streets: { ...doc.streets, [key]: n } }
}

export function deleteBlock(doc, id) {
  if (!doc.blocks[id]) return doc
  const next = { ...doc, nodes: { ...doc.nodes }, blocks: { ...doc.blocks }, curves: { ...doc.curves } }
  delete next.blocks[id]
  return prune(next)
}

// ---------- Tramos de líneas (murallas, senderos, barandas) ----------
// Puntos de una línea (con pts o, si es recta vieja, desde x,z,ry,d)
export function placeLinePts(q) {
  if (q.pts?.length > 1) return q.pts
  const c = Math.cos(q.ry || 0)
  const s = Math.sin(q.ry || 0)
  const d = q.d || 2
  return [{ x: q.x - (s * d) / 2, z: q.z - (c * d) / 2 }, { x: q.x + (s * d) / 2, z: q.z + (c * d) / 2 }]
}

export function lineLength(pts) {
  let t = 0
  for (let i = 1; i < pts.length; i++) t += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z)
  return t
}

// Distancia a lo largo de la línea del punto más cercano a (x,z)
export function lineProject(pts, x, z) {
  let run = 0
  let best = { s: 0, d: Infinity }
  for (let i = 0; i < pts.length - 1; i++) {
    const A = pts[i]
    const B = pts[i + 1]
    const dx = B.x - A.x
    const dz = B.z - A.z
    const l = Math.hypot(dx, dz)
    if (l < 1e-6) continue
    const t = Math.max(0, Math.min(1, ((x - A.x) * dx + (z - A.z) * dz) / (l * l)))
    const d = Math.hypot(x - (A.x + dx * t), z - (A.z + dz * t))
    if (d < best.d) best = { s: run + t * l, d }
    run += l
  }
  return best.s
}

// El pedazo de la línea entre a y b (metros desde la punta)
export function lineSlice(pts, a, b) {
  const out = []
  let run = 0
  const at = (A, B, t) => ({ x: +(A.x + (B.x - A.x) * t).toFixed(2), z: +(A.z + (B.z - A.z) * t).toFixed(2) })
  for (let i = 0; i < pts.length - 1; i++) {
    const A = pts[i]
    const B = pts[i + 1]
    const l = Math.hypot(B.x - A.x, B.z - A.z)
    const r0 = run
    run += l
    if (l < 1e-6 || run < a || r0 > b) continue
    if (!out.length) out.push(at(A, B, Math.max(0, (a - r0) / l)))
    if (run <= b) out.push({ x: B.x, z: B.z })
    else {
      out.push(at(A, B, (b - r0) / l))
      break
    }
  }
  return out
}

// Corta la línea id en [a,b]: queda lo de antes y lo de después como líneas aparte; el medio se borra (keepMid = false)
// o queda como otra línea (para cambiarle el tipo). s0 = dónde empezaba en la original (torres en el mismo lugar).
export function splitLine(doc, id, a, b, keepMid = false) {
  const q = doc.places?.[id]
  if (!q) return { doc, mid: null }
  const pts = placeLinePts(q)
  const L = lineLength(pts)
  a = Math.max(0, Math.min(a, b))
  b = Math.min(L, Math.max(a, b))
  const base = q.s0 || 0
  // ja / jb: esa punta toca otro tramo (no se repite la torre ahí)
  const make = (s, e, ja, jb) => {
    const p = lineSlice(pts, s, e)
    if (p.length < 2) return null
    const xs = p.map((c) => c.x)
    const zs = p.map((c) => c.z)
    const A = p[0]
    const B = p[p.length - 1]
    return { ...q, pts: p, d: e - s, s0: base + s, ja, jb, x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2, ry: Math.atan2(B.x - A.x, B.z - A.z) }
  }
  const pieces = []
  const hasMid = keepMid && b - a > 0.3
  if (a > 0.8) pieces.push(['before', make(0, a, q.ja, hasMid)])
  if (hasMid) pieces.push(['mid', make(a, b, a <= 0.8 ? q.ja : true, b >= L - 0.8 ? q.jb : true)])
  if (L - b > 0.8) pieces.push(['after', make(b, L, hasMid, q.jb)])
  const places = { ...doc.places }
  delete places[id]
  let next = doc.nextId
  let mid = null
  let usedId = false
  for (const [k, p] of pieces) {
    if (!p) continue
    const pid = usedId ? `p${next++}` : id
    usedId = true
    places[pid] = p
    if (k === 'mid') mid = pid
  }
  return { doc: { ...doc, nextId: next, places }, mid }
}

// Cuadra suelta cuyas dos puntas siguen en otras calles/vías de la misma línea y no se cruza nada ahí:
// en vez de subir las esquinas (y arrastrar las cuadras de al lado), sube ella sola por el medio
function edgeHumpOnly(doc, E, e) {
  const cat = (x) => (x.rail === 'tren' || x.lane === 'tren' ? 'tren' : x.rail === 'tranvia' || x.lane === 'tranvia' ? 'tranvia' : 'calle')
  const list = (n) => [...E.values()].filter((x) => x !== e && (x.a === n || x.b === n))
  // En las puntas solo sigue la misma línea (sin calles que se crucen ahí: eso lo resuelve partir la esquina)
  return [e.a, e.b].every((n) => {
    const l = list(n)
    return !doc.nodes[n].lv && l.length > 0 && l.every((x) => cat(x) === cat(e)) && (cat(e) !== 'calle' || l.length === 1)
  })
}

// Nivel de una cuadra ya hecha (lv: 0 = a nivel, LEVEL_Y.alto = elevada, LEVEL_Y.bajo = bajo tierra).
// En cada punta sube/baja la esquina con lo que sigue la misma línea (tranvía con tranvía, tren con tren,
// calle con la que sigue derecho); si en esa esquina se cruzan otras calles, la esquina se parte en dos
// (una arriba para esta línea, la de abajo queda para las otras) y así no se cruzan. Las rampas salen solas.
// Devuelve { doc, skipped } (skipped = puntas que no se pudieron separar porque son borde de una manzana).
export function setEdgeLevel(doc, key, lv) {
  const E = deriveEdges(doc)
  const e = E.get(key)
  if (!e) return { doc, skipped: 0 }
  // Cuadra suelta que ya sube por el medio (o que va a hacerlo): solo cambia esa marca
  const st = doc.streets?.[key]
  if (st?.lv || (st && lv && edgeHumpOnly(doc, E, e))) {
    const streets = { ...doc.streets, [key]: { ...st } }
    if (lv && (st.lv || edgeHumpOnly(doc, E, e))) streets[key].lv = lv
    else delete streets[key].lv
    if (lv || !st.lv) return { doc: { ...doc, streets }, skipped: 0, key }
    doc = { ...doc, streets }
  }
  const carries = (x) => (x.rail === 'tren' || x.lane === 'tren' ? 'tren' : x.rail === 'tranvia' || x.lane === 'tranvia' ? 'tranvia' : null)
  const mineC = carries(e)
  const at = {}
  for (const x of E.values()) for (const n of [x.a, x.b]) (at[n] ||= []).push(x)
  const dirFrom = (x, n) => {
    const o = doc.nodes[x.a === n ? x.b : x.a]
    const N = doc.nodes[n]
    const l = Math.hypot(o.x - N.x, o.z - N.z) || 1
    return { x: (o.x - N.x) / l, z: (o.z - N.z) / l }
  }
  const next = { ...doc, nodes: { ...doc.nodes }, streets: { ...(doc.streets || {}) } }
  const maps = ['lanes', 'pave', 'curves', 'streetNames']
  for (const m of maps) if (doc[m]) next[m] = { ...doc[m] }
  let skipped = 0
  // Estado actual de cada cuadra tocada (al partir una punta cambia su clave)
  const cur = new Map()
  const rekey = (x, from, to) => {
    const c = cur.get(x.key) || { key: x.key, a: x.a, b: x.b }
    const k0 = c.key
    const a = c.a === from ? to : c.a
    const b = c.b === from ? to : c.b
    const k1 = edgeKey(a, b)
    const s = next.streets[k0]
    delete next.streets[k0]
    next.streets[k1] = { ...s, a, b }
    for (const m of maps)
      if (next[m] && k0 in next[m]) {
        next[m][k1] = next[m][k0]
        delete next[m][k0]
      }
    cur.set(x.key, { key: k1, a, b })
  }
  for (const n of [e.a, e.b]) {
    const list = at[n] || []
    let mine
    if (mineC) mine = list.filter((x) => carries(x) === mineC)
    else {
      // Calle: ella y la que sigue más derecho (< 35°)
      const d0 = dirFrom(e, n)
      let best = null
      for (const x of list) {
        if (x === e || carries(x)) continue
        const d = dirFrom(x, n)
        const dot = -(d.x * d0.x + d.z * d0.z)
        if (dot > Math.cos((35 * Math.PI) / 180) && (!best || dot > best.dot)) best = { x, dot }
      }
      mine = best ? [e, best.x] : [e]
    }
    const others = list.filter((x) => !mine.includes(x))
    if (!others.length) {
      // Nadie más en esa esquina: sube/baja entera
      next.nodes[n] = { ...next.nodes[n] }
      if (lv) next.nodes[n].lv = lv
      else delete next.nodes[n].lv
      continue
    }
    if (!lv && next.nodes[n].lv) {
      // Volver a nivel una esquina partida: se junta otra vez con la de abajo (misma posición)
      const N = next.nodes[n]
      const twin = Object.entries(next.nodes).find(([id, q]) => id !== n && !q.lv && !q.lot && Math.hypot(q.x - N.x, q.z - N.z) < 0.6)
      if (twin && mine.every((x) => !x.inBlock)) {
        for (const x of mine) rekey(x, n, twin[0])
        delete next.nodes[n]
      } else {
        next.nodes[n] = { ...N }
        delete next.nodes[n].lv
      }
      continue
    }
    if (mine.some((x) => x.inBlock) || !lv) {
      skipped++
      continue
    }
    // Partir la esquina: esta línea pasa a una copia elevada/bajo nivel en el mismo lugar
    const id = `n${next.nextId++}`
    next.nodes[id] = { x: doc.nodes[n].x, y: doc.nodes[n].y, z: doc.nodes[n].z, lv }
    for (const x of mine) rekey(x, n, id)
  }
  return { doc: next, skipped, key: cur.get(key)?.key || key }
}

// Retorno en autopista/autovía (2/1/2027, captura x23 "una opción de retorno que haga automáticamente eso que hice a
// mano, para hacer retornos en las autopistas sin poner una rotonda"): clic al costado de una autopista o autovía
// (tramo recto a nivel) → gota de mano única del lado del clic: sale por la derecha de esa mano (E), da la vuelta,
// cruza por arriba de la autopista (elevada, lv 7) y entra a la otra mano por la derecha (Mg). Marco local: x = sentido
// de la mano del lado del clic (f), y = hacia afuera de ese lado (S = derecha de f); la derecha de (x, z) es (−z, x).
const UTURN_HW = { autopista: 13.5, autovia: 10.5 }
export function addUTurn(doc, x, z) {
  let best = null
  for (const [k, s] of Object.entries(doc.streets)) {
    if (!UTURN_HW[s.kind] || s.bridge || s.rail || s.hump || doc.curves?.[k]) continue
    const A = doc.nodes[s.a]
    const B = doc.nodes[s.b]
    if (!A || !B || A.lv || B.lv) continue
    const len = Math.hypot(B.x - A.x, B.z - A.z)
    if (len < 1) continue
    const t = { x: (B.x - A.x) / len, z: (B.z - A.z) / len }
    const sA = (x - A.x) * t.x + (z - A.z) * t.z
    const lat = (x - A.x) * -t.z + (z - A.z) * t.x
    const hw = s.hw || UTURN_HW[s.kind]
    if (sA < -20 || sA > len + 20 || Math.abs(lat) > hw + 160) continue
    const dd = Math.abs(lat)
    if (!best || dd < best.dd) best = { k, s, A, B, len, t, sA, lat, hw, dd }
  }
  if (!best) return { doc, ok: false, why: 'Hacé clic al costado de una autopista o autovía (tramo recto y a nivel).' }
  const { k, s, A, B, len, t, lat, hw } = best
  const sN = lat >= 0 ? 1 : -1
  const f = sN > 0 ? t : { x: -t.x, z: -t.z }
  const S = { x: -f.z, z: f.x }
  // Largo que ocupa a lo largo: de Mg (x = −190) a E (x = +0); el centro de la gota (x ≈ −60) cae en el clic
  const X0 = 190
  const X1 = 10
  if (len < X0 + X1 + 40) return { doc, ok: false, why: 'El tramo recto de la autopista es muy corto para un retorno (hace falta unos 240 m sin esquinas).' }
  // Posición de E a lo largo del tramo (de A hacia B), dentro del tramo con margen
  const fs = sN > 0 ? 1 : -1
  let sE = best.sA + fs * 60
  const lo = fs > 0 ? X0 + 20 : X1 + 20
  const hi = fs > 0 ? len - X1 - 20 : len - X0 - 20
  sE = Math.max(lo, Math.min(hi, sE))
  const P = { x: A.x + t.x * sE, z: A.z + t.z * sE }
  const W = (lx, ly) => ({ x: P.x + f.x * lx + S.x * ly, z: P.z + f.z * lx + S.z * ly })
  const G = hw + 14
  const yAt = (q) => Math.max(0, heightAt(doc.terrain, q.x, q.z))
  // Partir la autopista en E y en Mg
  const onEdge = (d, q) => {
    for (const kk of Object.keys(d.streets)) {
      const st = d.streets[kk]
      if (st.kind !== s.kind) continue
      const a = d.nodes[st.a]
      const b = d.nodes[st.b]
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1
      const u = ((q.x - a.x) * (b.x - a.x) + (q.z - a.z) * (b.z - a.z)) / (l * l)
      const dd = Math.abs(((q.x - a.x) * (b.z - a.z) - (q.z - a.z) * (b.x - a.x)) / l)
      if (u > 0.02 && u < 0.98 && dd < 1) return { key: kk, a: st.a, b: st.b, x: q.x, z: q.z, straight: true }
    }
    return null
  }
  const E0 = W(0, 0)
  const M0 = W(-X0, 0)
  const h1 = onEdge(doc, E0)
  if (!h1) return { doc, ok: false, why: 'No se pudo partir la autopista ahí.' }
  const r1 = splitStreetAt(doc, h1)
  if (!r1) return { doc, ok: false, why: 'No se pudo partir la autopista ahí.' }
  const h2 = onEdge(r1.doc, M0)
  const r2 = h2 && splitStreetAt(r1.doc, h2)
  if (!r2) return { doc, ok: false, why: 'No se pudo partir la autopista ahí.' }
  const next = { ...r2.doc, nodes: { ...r2.doc.nodes }, streets: { ...r2.doc.streets }, curves: { ...(r2.doc.curves || {}) } }
  const E = r1.id
  const Mg = r2.id
  const node = (lx, ly, lv) => {
    const id = `n${next.nextId++}`
    const q = W(lx, ly)
    next.nodes[id] = { x: q.x, y: yAt(q), z: q.z, ...(lv ? { lv } : {}) }
    return id
  }
  // Gota del lado del clic, vuelta por arriba y bajada del otro lado
  const nA = node(60, G + 15)
  const nB = node(40, G + 110)
  const nC = node(-40, G + 75)
  const U1 = node(-40, hw + 6, 7)
  const U2 = node(-40, -(hw + 6), 7)
  const nF = node(-95, -(G + 40))
  const RHW = 4.5
  const link = (u, v, ctrl) => {
    const kk = edgeKey(u, v)
    const [x1] = kk.split('|')
    next.streets[kk] = { a: kk.split('|')[0], b: kk.split('|')[1], bridge: false, hw: RHW, oneway: x1 === u ? 1 : -1, uturn: true }
    if (ctrl) next.curves[kk] = W(ctrl[0], ctrl[1])
  }
  link(E, nA, [30, hw * 0.55])
  link(nA, nB, [95, G + 60])
  link(nB, nC, [-30, G + 125])
  link(nC, U1)
  link(U1, U2)
  link(U2, nF, [-40, -(G + 40)])
  link(nF, Mg, [-150, -hw * 0.6])
  return { doc: uturnUnderRails(next), ok: true }
}

// Retorno que cruza vías (2/1/2027, captura x34 "uno de los retornos no detectó el paso del tren y no hizo el túnel"):
// tramo del retorno (a nivel en las dos puntas, sin hump) que corta una vía de tren/tranvía a nivel (vía suelta o carril,
// sin puente ni nivel) → pasa por abajo en bajo nivel (hump −6,5, rampas en las dos puntas). Si la vía está elevada el
// layout ya deja el paso abierto (gálibo). También en upgradeDoc (retornos ya hechos).
export function uturnUnderRails(doc) {
  const U = Object.entries(doc.streets || {}).filter(([, s]) => s.uturn && !s.lv && !s.bridge)
  if (!U.length) return doc
  const N = doc.nodes
  const pts = (k, s) => {
    const a = N[s.a]
    const b = N[s.b]
    const c = doc.curves?.[k]
    const o = []
    for (let i = 0; i <= 16; i++) {
      const t = i / 16
      o.push(c ? { x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * c.x + t * t * b.x, z: (1 - t) ** 2 * a.z + 2 * t * (1 - t) * c.z + t * t * b.z } : { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })
    }
    return o
  }
  const cross = (a, b, c, d) => {
    const rx = b.x - a.x, rz = b.z - a.z, sx = d.x - c.x, sz = d.z - c.z
    const den = rx * sz - rz * sx
    if (Math.abs(den) < 1e-9) return false
    const t = ((c.x - a.x) * sz - (c.z - a.z) * sx) / den
    const u = ((c.x - a.x) * rz - (c.z - a.z) * rx) / den
    return t >= 0 && t <= 1 && u >= 0 && u <= 1
  }
  const rails = []
  for (const [k, s] of Object.entries(doc.streets)) {
    const kind = s.rail || doc.lanes?.[k]
    if (kind !== 'tren' && kind !== 'tranvia') continue
    if (s.bridge || s.lv || s.uturn || N[s.a]?.lv || N[s.b]?.lv) continue
    const P = pts(k, s)
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
    for (const q of P) (x0 = Math.min(x0, q.x)), (x1 = Math.max(x1, q.x)), (z0 = Math.min(z0, q.z)), (z1 = Math.max(z1, q.z))
    rails.push({ P, box: [x0, z0, x1, z1] })
  }
  let streets = null
  for (const [k, s] of U) {
    if (N[s.a]?.lv || N[s.b]?.lv) continue
    const P = pts(k, s)
    const hit = rails.some((r) => {
      // (las puntas del tramo no: ahí puede empalmar con otra cosa)
      for (let i = 1; i < P.length - 2; i++) {
        if (Math.max(P[i].x, P[i + 1].x) < r.box[0] || Math.min(P[i].x, P[i + 1].x) > r.box[2] || Math.max(P[i].z, P[i + 1].z) < r.box[1] || Math.min(P[i].z, P[i + 1].z) > r.box[3]) continue
        for (let j = 0; j < r.P.length - 1; j++) if (cross(P[i], P[i + 1], r.P[j], r.P[j + 1])) return true
      }
      return false
    })
    if (!hit) continue
    streets ||= { ...doc.streets }
    streets[k] = { ...s, lv: -6.5 }
  }
  return streets ? { ...doc, streets } : doc
}
