import { heightAt } from './model'
import { BASE_Y, WATER_Y } from './constants'
import { lineColor, lineLetter } from './transit'

// ---------- Subte (29/12) ----------
// Las líneas de subte (doc.lines kind 'subte') no usan doc.streets: el usuario pone las estaciones (place subte
// variante 'estacion' = boca en la vereda) y arma la línea tocándolas en orden; acá se trazan los túneles solos:
// recta en cada andén (alineada con la calle de arriba), curvas entre estaciones, colas de maniobra en las puntas.
// Profundidad: por debajo de las losas y calles (BASE_Y) y siempre ≥ 3 m bajo el terreno o el lecho del río, con
// pendiente ≤ 3,5 %; cada línea en su nivel (14 / 21 / 28 m) para que se crucen sin chocar.
// Estación: boca con escalera + ascensor en la vereda → pasillo → vestíbulo con molinetes → escaleras fijas,
// mecánicas y ascensor a cada andén (andenes laterales de 6,4 m, 2 vías). Luces fijas (L.lightBoxes, siempre
// prendidas). L.subteZones = volúmenes subterráneos poco profundos: ahí los faldones de calles y veredas (que bajan
// hasta BASE_Y) no se dibujan (materials SUB_TEST). L.walkFloors / L.walkHoles = por dónde se camina.

// TAIL (2/1/2027, "en la terminal el subte vuelve a salir y no entra en la estación"): la cola de maniobra tiene que
// tener el tren entero (5 coches ≈ 104 m) pasando el cambio en X (v 10–44) → 160 m; antes 75 y el tren pegaba la vuelta
// con medio cuerpo en el andén
export const SUBTE = { HALF: 56, TAIL: 160, OFF: 2.0, COVER: 9.4, GRADE: 0.035, STEP: 4 }
export { lineLetter }
const PLAT_IN = 3.55 // borde del andén (desde el eje del túnel)
const WALL = 9.95 // pared del andén
const TOP = 6.4 // techo del andén sobre el riel
const TILE = '#ece7da'
const CONC = '#77746e'

const lvlOf = (num) => (Math.max(1, num) - 1) % 3

function railDepthCap(g, k) {
  // Debajo de los faldones (BASE_Y) salvo en lomas altas (no más de 26 m bajo el suelo)
  const deep = BASE_Y - 7.4 - 7 * k
  return Math.min(g - SUBTE.COVER - 7 * k, g - deep < 26 ? deep : g - 26 - 7 * k)
}

// ¿Se pisan dos rectángulos girados? (centro, eje a lo largo t, medio largo a, medio ancho b)
function obbOverlap(c1, t1, a1, b1, c2, t2, a2, b2) {
  const ax = [t1, { x: t1.z, z: -t1.x }, t2, { x: t2.z, z: -t2.x }]
  const dx = c2.x - c1.x, dz = c2.z - c1.z
  for (const n of ax) {
    const r1 = a1 * Math.abs(t1.x * n.x + t1.z * n.z) + b1 * Math.abs(t1.z * n.x - t1.x * n.z)
    const r2 = a2 * Math.abs(t2.x * n.x + t2.z * n.z) + b2 * Math.abs(t2.z * n.x - t2.x * n.z)
    if (Math.abs(dx * n.x + dz * n.z) > r1 + r2) return false
  }
  return true
}

function frame(C, t) {
  const r = { x: t.z, z: -t.x }
  const ry = Math.atan2(t.x, t.z)
  return { C, t, r, ry, W: (u, v) => ({ x: C.x + r.x * u + t.x * v, z: C.z + r.z * u + t.z * v }) }
}

export const ACC_R = 150
// Accesos de subte: id de boca/central/estación sin línea → id de la estación con línea más cercana (≤ ACC_R)
export function subteAccesses(doc) {
  const P = doc.places || {}
  const onLine = new Set()
  for (const l of Object.values(doc.lines || {})) if (l.kind === 'subte') for (const s of l.stations || []) if (P[s]) onLine.add(s)
  const out = {}
  if (!onLine.size) return out
  // Dos estaciones a < 90 m = la misma estación (29/12: dos "Bulnes" pegadas armaban dos andenes encimados con
  // paredes en el medio). También de líneas distintas: estación de COMBINACIÓN (la línea pasa por la que queda y la
  // otra boca es un acceso más). Queda la de la línea de número más bajo (orden de líneas y de estaciones)
  const kept = []
  const ls = Object.values(doc.lines || {}).filter((l) => l.kind === 'subte').sort((a, b) => a.num - b.num)
  for (const l of ls)
    for (const sid of l.stations || []) {
      const q = P[sid]
      if (!q || out[sid] || kept.includes(sid)) continue
      const k = kept.find((m) => Math.hypot(P[m].x - q.x, P[m].z - q.z) < 90)
      if (k) out[sid] = k
      else kept.push(sid)
    }
  for (const sid of Object.keys(out)) onLine.delete(sid)
  for (const [id, p] of Object.entries(P)) {
    if (p.type !== 'subte' || onLine.has(id)) continue
    let best = null
    for (const m of onLine) {
      const q = P[m]
      if (q.variant !== 'estacion') continue
      const dd = Math.hypot(q.x - p.x, q.z - p.z)
      if (dd <= ACC_R && (!best || dd < best.dd)) best = { id: m, dd }
    }
    if (best) out[id] = best.id
  }
  return out
}

export function buildSubte(doc, L, { roadNear, placeFrame }) {
  const signs0 = L.signs.length
  const P = doc.places || {}
  L.lightBoxes ||= []
  L.subBoxes ||= []
  L.walkFloors ||= []
  L.walkHoles ||= []
  L.subteZones = []
  L.subteRoutes = []
  L.subteStops = []
  const sign0 = (L.signs ||= []).length
  const sub0 = (L.subBoxes ||= []).length
  const board0 = (L.boards ||= []).length
  const g0 = (x, z) => heightAt(doc.terrain, x, z)
  // cid = boca que se está dibujando (descanso y pasillos): al final, las paredes de una que caen dentro del piso de
  // otra se sacan (dos accesos de la misma estación cuyos pasillos se juntan quedan en un solo espacio)
  let cid = null
  const box = (F, u, v, w, d, y, h, color, list = L.subBoxes) => list.push({ ...F.W(u, v), y, w, d, h, ry: F.ry, color, ...(cid ? { cid } : {}) })
  const light = (F, u, v, w, d, y, h = 0.07) => L.lightBoxes.push({ ...F.W(u, v), y, w, d, h, ry: F.ry })
  const floor = (F, u, v, w, d, y) => L.walkFloors.push({ ...F.W(u, v), w, d, ry: F.ry, y, ...(cid ? { cid } : {}) })
  const zone = (F, u, v, w, d, y0, y1) => {
    const q = F.W(u, v)
    L.subteZones.push({ x: q.x, z: q.z, c: Math.cos(F.ry), s: Math.sin(F.ry), hw: w / 2, hd: d / 2, y0, y1 })
  }
  // Pieza inclinada en el marco F a lo largo de v (de v0,y0 a v1,y1)
  const slope = (F, u, v0, y0, v1, y1, w, h, color, list = L.subBoxes) => {
    const dl = v1 - v0
    const q = F.W(u, (v0 + v1) / 2)
    const ry = dl >= 0 ? F.ry : F.ry + Math.PI
    list.push({ x: q.x, z: q.z, y: (y0 + y1) / 2, w, d: Math.hypot(dl, y1 - y0), h, ry, rx: -Math.atan2(y1 - y0, Math.abs(dl)), color })
  }
  const sign = (F, u, v, y, face, w, h, text, bg, fg = '#ffffff') => {
    const q = F.W(u, v)
    const ry = face === 'r' ? Math.atan2(F.r.x, F.r.z) : face === '-r' ? Math.atan2(-F.r.x, -F.r.z) : face === 't' ? F.ry : F.ry + Math.PI
    L.signs.push({ x: q.x, z: q.z, y, ry, w, h, text, bg, fg })
  }

  // Estaciones: boca (marco del place) y su descanso abajo
  const acc = subteAccesses(doc)
  const onLineIds = new Set(Object.values(doc.lines || {}).filter((l) => l.kind === 'subte').flatMap((l) => l.stations || []))
  const ST = {}
  for (const [id, p] of Object.entries(P)) {
    if (p.type !== 'subte' || p.variant !== 'estacion') continue
    const T = placeFrame(p)
    const w = p.w || 13
    const o = T.W(0, 0)
    const ex = T.W(1, 0)
    ST[id] = { id, p, T, w, ex: { x: ex.x - o.x, z: ex.z - o.z }, Lp: T.W(-w / 2 - 1.6, 0), lines: [] }
  }

  // Trazado de cada línea
  const lines = Object.entries(doc.lines || {})
    .filter(([, l]) => l.kind === 'subte')
    .sort((a, b) => a[1].num - b[1].num)
  // Talleres de subte (30/12): cada uno se lo lleva la línea con la cabecera más cercana (≤ 600 m)
  const depots = Object.entries(doc.places || {}).filter(([, p]) => p.type === 'tallerSubte')
  const usedDep = new Set()
  for (const [lid, l] of lines) {
    // Estación fundida con otra (misma o combinación): la línea pasa por la que quedó
    const ids = (l.stations || []).map((s) => (acc[s] && onLineIds.has(s) ? acc[s] : s)).filter((s) => ST[s] && !acc[s]).filter((s, i, a) => a[i - 1] !== s)
    const color = l.color || lineColor(l.num)
    const k = lvlOf(l.num)
    if (ids.length < 2) continue
    const S = ids.map((s) => ST[s])
    // Punto bajo la calle (eje más cercano al descanso) y rumbo de la calle
    const base = S.map((s) => {
      const rn = roadNear(L, s.Lp.x, s.Lp.z, true, 30)
      if (!rn) return { Q: s.Lp, dir: null }
      let bd = Infinity
      let dir = null
      for (let i = 0; i < rn.pts.length - 1; i++) {
        const A = rn.pts[i]
        const B = rn.pts[i + 1]
        const dx = B.x - A.x
        const dz = B.z - A.z
        const l2 = dx * dx + dz * dz || 1
        const u = Math.max(0, Math.min(1, ((s.Lp.x - A.x) * dx + (s.Lp.z - A.z) * dz) / l2))
        const dd = Math.hypot(A.x + dx * u - s.Lp.x, A.z + dz * u - s.Lp.z)
        if (dd < bd) (bd = dd), (dir = { x: dx / Math.sqrt(l2), z: dz / Math.sqrt(l2) })
      }
      return { Q: rn.closest, dir }
    })
    const n = S.length
    const tang = base.map((b, i) => {
      const A = base[Math.max(0, i - 1)].Q
      const B = base[Math.min(n - 1, i + 1)].Q
      let cx = B.x - A.x
      let cz = B.z - A.z
      const cl = Math.hypot(cx, cz) || 1
      cx /= cl
      cz /= cl
      if (!b.dir) return { x: cx, z: cz }
      const sg = b.dir.x * cx + b.dir.z * cz >= 0 ? 1 : -1
      // Si la calle va muy de costado respecto del recorrido, manda el recorrido
      return Math.abs(b.dir.x * cx + b.dir.z * cz) > 0.5 ? { x: b.dir.x * sg, z: b.dir.z * sg } : { x: cx, z: cz }
    })
    // Profundidad prevista (para el largo del vestíbulo) y centro del andén: corrido por la calle hacia donde baja la
    // escalera, así el descanso queda justo pasando la punta del vestíbulo
    const st = S.map((s, i) => {
      const t = tang[i]
      const gS = Math.max(WATER_Y, g0(base[i].Q.x, base[i].Q.z))
      const yRp = Math.min(gS - 14 - 7 * k, railDepthCap(g0(base[i].Q.x, base[i].Q.z), k))
      const yM = Math.min(s.p.y, gS) - 7
      const run = Math.max(6, (yM - (yRp + 1)) * 1.732)
      const mL = run + 14
      const sg = -(s.ex.x * t.x + s.ex.z * t.z) >= 0 ? 1 : -1
      let C = { x: base[i].Q.x + t.x * sg * (mL / 2 + 6.5), z: base[i].Q.z + t.z * sg * (mL / 2 + 6.5) }
      // Combinación (30/12, "bajo caminando y no se combinan"): si otra línea ya pasa por esta estación, el vestíbulo y
      // la escalera de esta (que bajan desde el mismo nivel) no pueden caer dentro del andén de la otra (la escalera lo
      // atravesaba y no se podía pasar): se corre a lo largo de su vía hasta quedar afuera
      if (s.lines.length) {
        const hits = (Cx) => s.lines.some((o) => obbOverlap(Cx, t, mL / 2 + 1.5, 5.8, o.F.C, o.F.t, o.h + 0.6, WALL + 0.6))
        if (hits(C)) {
          for (let dv = 2; dv <= 160; dv += 2) {
            const c1 = { x: C.x + t.x * sg * dv, z: C.z + t.z * sg * dv }
            const c2 = { x: C.x - t.x * sg * dv, z: C.z - t.z * sg * dv }
            if (!hits(c1)) { C = c1; break }
            if (!hits(c2)) { C = c2; break }
          }
        }
      }
      return { s, t, C, sg, gS, yM, mL }
    })
    for (let i = 0; i < n; i++) {
      const dPrev = i ? Math.hypot(st[i].C.x - st[i - 1].C.x, st[i].C.z - st[i - 1].C.z) : Infinity
      const dNext = i < n - 1 ? Math.hypot(st[i].C.x - st[i + 1].C.x, st[i].C.z - st[i + 1].C.z) : Infinity
      st[i].h = Math.max(20, Math.min(SUBTE.HALF, 0.4 * Math.min(dPrev, dNext)))
    }
    // Recorrido en planta: cola, andén, curva, andén… cola
    const pts = []
    const add = (x, z) => {
      const q = pts[pts.length - 1]
      if (!q || Math.hypot(x - q.x, z - q.z) > 0.5) pts.push({ x, z })
    }
    const line = (A, B) => {
      const l2 = Math.hypot(B.x - A.x, B.z - A.z)
      const m = Math.max(1, Math.ceil(l2 / SUBTE.STEP))
      for (let j = 0; j <= m; j++) add(A.x + ((B.x - A.x) * j) / m, A.z + ((B.z - A.z) * j) / m)
    }
    const at = (i, v) => ({ x: st[i].C.x + st[i].t.x * v, z: st[i].C.z + st[i].t.z * v })
    const ranges = []
    // ¿Taller cerca de una cabecera? → en esa punta, en vez de la cola, el túnel sigue hasta el taller y sube por
    // una rampa (las vías entran por atrás de la nave y llegan hasta el frente)
    let dep = null
    for (const [did, dp] of depots) {
      if (usedDep.has(did)) continue
      for (const end of [0, n - 1]) {
        const dd = Math.hypot(dp.x - st[end].C.x, dp.z - st[end].C.z)
        if (dd < 600 && (!dep || dd < dep.dd)) dep = { did, dp, end, dd }
      }
    }
    if (dep) usedDep.add(dep.did)
    const depPath = () => {
      const { dp, end } = dep
      const T = placeFrame(dp)
      const dd = dp.d || 84
      const E = end === 0 ? at(0, -st[0].h) : at(n - 1, st[n - 1].h)
      const t = end === 0 ? { x: -st[0].t.x, z: -st[0].t.z } : st[n - 1].t
      const ux = Math.sin(dp.ry || 0), uz = Math.cos(dp.ry || 0)
      const Bk0 = T.W(0, -dd / 2 - 3)
      const Fr = T.W(0, dd / 2 - 5)
      // Rampa de 4,5 % como máximo (30/12, "la rampa al taller es muy empinada"): si el taller está cerca, las vías
      // llegan desde más atrás de la nave (tramo recto en su eje) para que la subida tenga el largo que necesita
      const drop = Math.max(0, (dp.y || 0) - (st[end].gS - 14 - 7 * k))
      const need = (drop + 6) / 0.04
      const D0 = Math.hypot(Bk0.x - E.x, Bk0.z - E.z)
      const extra = Math.min(420, Math.max(0, need - D0 * 1.1))
      const Bk = { x: Bk0.x - ux * extra, z: Bk0.z - uz * extra }
      const D = Math.hypot(Bk.x - E.x, Bk.z - E.z)
      const c1 = { x: E.x + t.x * D * 0.45, z: E.z + t.z * D * 0.45 }
      const c2 = { x: Bk.x - ux * D * 0.45, z: Bk.z - uz * D * 0.45 }
      const out = []
      const m = Math.max(4, Math.ceil(D / SUBTE.STEP))
      for (let j = 1; j <= m; j++) {
        const u = j / m
        const a = (1 - u) ** 3, b = 3 * (1 - u) ** 2 * u, c = 3 * (1 - u) * u * u, e = u ** 3
        out.push({ x: a * E.x + b * c1.x + c * c2.x + e * Bk.x, z: a * E.z + b * c1.z + c * c2.z + e * Bk.z })
      }
      if (extra > 0) {
        const m1 = Math.ceil(extra / SUBTE.STEP)
        for (let j = 1; j <= m1; j++) out.push({ x: Bk.x + ((Bk0.x - Bk.x) * j) / m1, z: Bk.z + ((Bk0.z - Bk.z) * j) / m1 })
      }
      const m2 = Math.ceil(Math.hypot(Fr.x - Bk0.x, Fr.z - Bk0.z) / SUBTE.STEP)
      for (let j = 1; j <= m2; j++) out.push({ x: Bk0.x + ((Fr.x - Bk0.x) * j) / m2, z: Bk0.z + ((Fr.z - Bk0.z) * j) / m2, shed: true })
      return out
    }
    if (dep?.end === 0) {
      const dpts = depPath().reverse()
      for (const q of dpts) {
        add(q.x, q.z)
        if (q.shed) pts[pts.length - 1].shed = true
      }
    } else line(at(0, -st[0].h - SUBTE.TAIL), at(0, -st[0].h))
    for (let i = 0; i < n; i++) {
      const A0 = at(i, -st[i].h)
      const q0 = pts[pts.length - 1]
      const a0 = q0 && Math.hypot(q0.x - A0.x, q0.z - A0.z) <= 0.5 ? pts.length - 1 : pts.length
      line(A0, at(i, st[i].h))
      ranges.push([a0, pts.length - 1])
      if (i < n - 1) {
        const E = at(i, st[i].h)
        const Sn = at(i + 1, -st[i + 1].h)
        const D = Math.hypot(Sn.x - E.x, Sn.z - E.z)
        const c1 = { x: E.x + st[i].t.x * D * 0.35, z: E.z + st[i].t.z * D * 0.35 }
        const c2 = { x: Sn.x - st[i + 1].t.x * D * 0.35, z: Sn.z - st[i + 1].t.z * D * 0.35 }
        const m = Math.max(2, Math.ceil(D / SUBTE.STEP))
        for (let j = 1; j < m; j++) {
          const u = j / m
          const a = (1 - u) ** 3
          const b = 3 * (1 - u) ** 2 * u
          const c = 3 * (1 - u) * u * u
          const d = u ** 3
          add(a * E.x + b * c1.x + c * c2.x + d * Sn.x, a * E.z + b * c1.z + c * c2.z + d * Sn.z)
        }
      }
    }
    if (dep?.end === n - 1 && n > 1)
      for (const q of depPath()) {
        add(q.x, q.z)
        if (q.shed) pts[pts.length - 1].shed = true
      }
    else line(at(n - 1, st[n - 1].h), at(n - 1, st[n - 1].h + SUBTE.TAIL))
    // Perfil: entre estaciones recto, nunca menos de 3 m bajo el terreno o el lecho (ríos), pendiente máxima, andenes
    // planos
    const s = [0]
    for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z))
    const cap = pts.map((q) => railDepthCap(g0(q.x, q.z), k))
    const sc = ranges.map(([a, b]) => (s[a] + s[b]) / 2)
    const ys = st.map((q, i) => Math.min(q.gS - 14 - 7 * k, Math.min(...cap.slice(ranges[i][0], ranges[i][1] + 1))))
    const y = pts.map((q, i) => {
      let want
      if (s[i] <= sc[0]) want = ys[0]
      else if (s[i] >= sc[n - 1]) want = ys[n - 1]
      else {
        let j = 0
        while (sc[j + 1] < s[i]) j++
        const u = (s[i] - sc[j]) / (sc[j + 1] - sc[j] || 1)
        want = ys[j] + (ys[j + 1] - ys[j]) * u
      }
      return Math.min(want, cap[i])
    })
    for (let it = 0; it < 4; it++) {
      for (let i = 1; i < y.length; i++) y[i] = Math.min(y[i], y[i - 1] + SUBTE.GRADE * (s[i] - s[i - 1]))
      for (let i = y.length - 2; i >= 0; i--) y[i] = Math.min(y[i], y[i + 1] + SUBTE.GRADE * (s[i + 1] - s[i]))
      for (const [a, b] of ranges) {
        const m = Math.min(...y.slice(a, b + 1))
        for (let i = a; i <= b; i++) y[i] = m
      }
    }
    // Taller BAJO TIERRA (30/12, "los talleres de subte tienen que ser bajo tierra"): las vías siguen a la altura del
    // andén de la cabecera (sin rampa) hasta la nave, que es una caverna (railDepot con under); arriba solo el pabellón
    // de acceso y ventilación
    if (dep) {
      const idx = dep.end === 0 ? [...pts.keys()].slice(0, ranges[0][0] + 1).reverse() : [...pts.keys()].slice(ranges[n - 1][1])
      const i0 = idx[0]
      for (const i of idx) y[i] = Math.min(y[i0], cap[i])
      const shedI = idx.filter((i) => pts[i].shed)
      const yS = shedI.length ? Math.min(...shedI.map((i) => y[i])) : y[i0]
      for (const i of shedI) y[i] = yS
      ;(L.subDepots ||= []).push({ id: dep.did, y: yS })
    }
    pts.forEach((q, i) => (q.y = y[i]))
    // Cabeceras (30/12, "que arme una combinación de vías para que el subte dé la vuelta"): en la cola de cada punta,
    // pasando el andén, un cambio en X (dos diagonales que unen las dos vías) y paragolpes al fondo. El subte entra a la
    // cola, pega la vuelta y vuelve por la otra vía al andén de enfrente.
    for (const [E, dir, yE, endI] of [[at(0, -st[0].h), { x: -st[0].t.x, z: -st[0].t.z }, y[ranges[0][0]], 0], [at(n - 1, st[n - 1].h), st[n - 1].t, y[ranges[n - 1][1]], n - 1]]) {
      if (dep && dep.end === endI) continue
      const rv = { x: dir.z, z: -dir.x }
      const W = (u, v) => ({ x: E.x + dir.x * v + rv.x * u, z: E.z + dir.z * v + rv.z * u })
      const piece = (u0, v0, u1, v1, du, w, h, yy, c) => {
        const A = W(u0 + du, v0), B = W(u1 + du, v1)
        const len = Math.hypot(B.x - A.x, B.z - A.z)
        L.subBoxes.push({ x: (A.x + B.x) / 2, z: (A.z + B.z) / 2, y: yE + yy, w, d: len + 0.05, h, ry: Math.atan2(B.x - A.x, B.z - A.z), color: c })
      }
      const O = SUBTE.OFF, v0 = 10, v1 = 44
      for (const sg of [1, -1]) {
        piece(-O * sg, v0, O * sg, v1, 0, 2.4, 0.03, -0.015, '#55524d')
        for (const g of [-0.72, 0.72]) piece(-O * sg, v0, O * sg, v1, g, 0.08, 0.16, 0.002, '#8e9297')
      }
      // Paragolpes en cada vía + luz roja
      for (const u of [-O, O]) {
        const P = W(u, SUBTE.TAIL - 2.5)
        const ry = Math.atan2(rv.x, rv.z)
        L.subBoxes.push({ ...P, y: yE, w: 2.2, d: 0.5, h: 1.1, ry: Math.atan2(dir.x, dir.z), color: '#c0392b' })
        L.subBoxes.push({ ...W(u, SUBTE.TAIL - 2.2), y: yE + 0.55, w: 2.3, d: 0.08, h: 0.22, ry: Math.atan2(dir.x, dir.z), color: '#f1f1f1' })
        L.lightBoxes.push({ ...W(u, SUBTE.TAIL - 2.8), y: yE + 1.15, w: 0.25, d: 0.25, h: 0.25, ry })
      }
    }
    L.trainNet.tracks.push({ key: 'sb:' + lid, a: 'sbn:' + lid + ':a', b: 'sbn:' + lid + ':b', pts, off: SUBTE.OFF, cuts: [0, 0], subte: true })
    L.subteRoutes.push({ id: lid, num: l.num, color, pts })
    const inSt = new Uint8Array(pts.length)
    for (const [a, b] of ranges) for (let i = a; i < b; i++) inSt[i] = 1
    for (let i = 0; i < pts.length - 1; i++) if (pts[i].shed && pts[i + 1].shed) inSt[i] = 1
    tunnel(L, pts, inSt, color, g0, l.style || 'setenta')
    st.forEach((q, i) => {
      const F = frame(q.C, q.t)
      const yR = y[ranges[i][0]]
      F.__line = { num: l.num, color }
      q.s.lines.push({ F, yR, h: q.h, color, num: l.num, sg: q.sg, gS: q.gS, dirs: [S[0].p.name || 'Cabecera', S[n - 1].p.name || 'Cabecera'], lid, sAt: sc[i], tdir: Math.sign((pts[Math.min(pts.length - 1, ranges[i][1])].x - pts[ranges[i][0]].x) * q.t.x + (pts[Math.min(pts.length - 1, ranges[i][1])].z - pts[ranges[i][0]].z) * q.t.z) || 1 })
      L.subteStops.push({ id: q.s.id, x: q.C.x, z: q.C.z, name: q.s.p.name, sub: true, num: l.num, _s: q.s })
    })
  }

  // Combinaciones (30/12): cada parada del subte sabe qué otras líneas de subte pasan por esa estación y si hay una
  // estación de tren a ≤ 260 m (xfer = textos para el anuncio); las de tren saben qué subtes tienen cerca (L.subteNear)
  {
    const trenes = Object.entries(doc.places || {}).filter(([, p]) => p.type === 'tren')
    for (const S of L.subteStops) {
      const others = [...new Set(S._s.lines.map((m) => m.num))].filter((n) => n !== S.num).sort((a, b) => a - b)
      const xf = others.map((n) => 'la línea ' + lineLetter(n) + ' del subte')
      let tb = null
      for (const [tid, p] of trenes) {
        const dd = Math.hypot(p.x - S.x, p.z - S.z)
        if (dd < 260 && (!tb || dd < tb.dd)) tb = { tid, p, dd }
      }
      if (tb) {
        xf.push(tb.p.name ? 'el tren en ' + (/^estaci[oó]n\b/i.test(tb.p.name) ? '' : 'la estación ') + tb.p.name : 'el tren')
        const near = ((L.subteNear ||= {})[tb.tid] ||= [])
        const lab = 'la línea ' + lineLetter(S.num) + ' del subte'
        if (!near.includes(lab)) near.push(lab)
      }
      S.xfer = xf
      delete S._s
    }
  }

  // Accesos (29/12, "si hay una boca o una central cerca es la misma estación"): toda boca, central o estación sin
  // línea a ≤ ACC_R de una estación con línea es otro acceso a ESA estación: boca con escalera + ascensor, descanso y
  // pasillo hasta su vestíbulo (que abre la punta de ese lado). La central lleva la boca adentro del hall (layout).
  const accDraw = []
  const lands = []
  for (const [aid, mid] of Object.entries(acc)) {
    const M = ST[mid]
    if (!M || !M.lines.length) continue
    let p = P[aid]
    // La escalera baja hacia la estación: el descanso (punta −x local) del lado de la estación; si no, se da vuelta
    // (si el pasillo saliera por el lado de la escalera pasaría por debajo de ella)
    {
      const T0 = placeFrame(p)
      const o = T0.W(0, 0)
      const ex = T0.W(1, 0)
      const C = M.lines[0].F.C
      if ((C.x - o.x) * (ex.x - o.x) + (C.z - o.z) * (ex.z - o.z) > 0) p = { ...p, ry: (p.ry || 0) + Math.PI }
    }
    const T = placeFrame(p)
    const w = 13
    const sA = ST[aid] && p === P[aid] ? { ...ST[aid], w } : (() => {
      const o = T.W(0, 0)
      const ex = T.W(1, 0)
      return { id: aid, p, T, w, ex: { x: ex.x - o.x, z: ex.z - o.z }, Lp: T.W(-w / 2 - 1.6, 0) }
    })()
    if (ST[aid]) ST[aid].skip = true
    for (const q of M.lines) {
      const vP = (sA.Lp.x - q.F.C.x) * q.F.t.x + (sA.Lp.z - q.F.C.z) * q.F.t.z
      const uP = (sA.Lp.x - q.F.C.x) * q.F.r.x + (sA.Lp.z - q.F.C.z) * q.F.r.z
      const half = mlOf(q, M.yMv ?? Math.min(M.p.y, ...M.lines.map((r) => r.gS)) - 7) / 2
      // Al costado del vestíbulo: puerta en la pared lateral (pasillo recto); si no, por la punta de ese lado
      if (Math.abs(vP) < half - 2.6 && Math.abs(uP) > WALL + 3) (q.doors ||= []).push({ sd: Math.sign(uP), v: vP })
      else if (vP * q.sg > 0) (q.open ||= new Set()).add(q.sg)
    }
    accDraw.push({ sA, M })
  }

  // Estaciones sin línea todavía: se ven igual (andén a lo largo de la calle, nivel 1)
  for (const s of Object.values(ST)) {
    if (s.skip) continue
    if (!s.lines.length) {
      const rn = roadNear(L, s.Lp.x, s.Lp.z, true, 30)
      const Q = rn ? rn.closest : s.Lp
      const t = s.ex
      const gS = Math.max(WATER_Y, g0(Q.x, Q.z))
      const yR = Math.min(gS - 14, railDepthCap(g0(Q.x, Q.z), 0))
      const yM = Math.min(s.p.y, gS) - 7
      const mL = Math.max(6, (yM - yR - 1) * 1.732) + 14
      const C = { x: Q.x - t.x * (mL / 2 + 6.5), z: Q.z - t.z * (mL / 2 + 6.5) }
      s.lines.push({ F: frame(C, t), yR, h: SUBTE.HALF, color: '#1d6fb8', num: 0, sg: 1, gS, dirs: ['', ''], bare: true })
    }
    stationDraw(s)
  }
  for (const { sA, M } of accDraw) stationDraw({ ...sA, lines: M.lines, yM: M.yMv, name: M.p.name, access: true })
  // Paredes de cada descanso (3 lados cerrados), con los huecos de los pasillos
  for (const { Ls, exits, T, lx1, yM, HD, LH, cid: c0, liftReq } of lands) {
    cid = c0
    if (liftReq) placeLift(T, liftReq, exits, lx1, yM, HD, LH)
    const sideIds = [0, 1, 3]
    ;[[Ls[0], Ls[1]], [Ls[1], Ls[2]], [Ls[3], Ls[0]]].forEach(([A, B], si) => {
      const gaps = exits.filter((e) => e && e.side === sideIds[si]).map((e) => e.u)
      wallLine(A, B, yM - 0.4, 3.8, gaps, 4.0)
    })
    // Costado de la escalera: tramos a los lados del hueco (|z| de 1,15 a 2,1)
    for (const sd of [-1, 1]) wallLine(T.W(lx1, sd * HD), T.W(lx1, sd * LH), yM - 0.4, 3.8, [], 0)
  }
  cid = null
  carveJoined(L)
  trimBands(L, sub0)
  hangSigns(L, sign0, board0)
  baStyle(L, signs0)

  // Ascensor de la boca: primer lugar del descanso que no tapa ninguna salida de pasillo (franja de 4 m de ancho que
  // entra 4 m desde el hueco) ni el pie de la escalera; si no hay, nicho afuera de la pared de costado (con hueco).
  // Puerta mirando al medio del descanso. Letreros ASCENSOR arriba (calle) y abajo, pegados a la pared del nicho.
  function placeLift(T, q, exits, lx1, yM, HD, LH) {
    const { lx0, py, cen } = q
    const uv = (P) => {
      const o = T.W(0, 0)
      const ex = T.W(1, 0)
      const ez = T.W(0, 1)
      const dx = P.x - o.x
      const dz = P.z - o.z
      return [dx * (ex.x - o.x) + dz * (ex.z - o.z), dx * (ez.x - o.x) + dz * (ez.z - o.z)]
    }
    // Centro y normal hacia adentro de cada salida, en el marco local
    const gs = exits.filter(Boolean).map((e) => {
      const [gx, gz] = uv(e.P)
      const n = e.side === 0 ? [1, 0] : e.side === 1 ? [0, -1] : e.side === 3 ? [0, 1] : [-1, 0]
      return { gx, gz, n }
    })
    const blocked = (ax, az) => {
      // pie de la escalera / mecánicas
      if (ax > lx1 - 3.2 && Math.abs(az) < HD + 0.9) return true
      for (const g of gs) {
        const dx = ax - g.gx
        const dz = az - g.gz
        const along = Math.abs(dx * g.n[1] - dz * g.n[0])
        const depth = dx * g.n[0] + dz * g.n[1]
        if (along < 2.0 + 1.0 && depth > -1 && depth < 4.5) return true
      }
      return false
    }
    const e = cen ? 1.05 : 1.0
    const cands = [
      [lx0 + 1.5, LH - e],
      [lx0 + 1.5, -(LH - e)],
      [lx0 + e, 0],
      [(lx0 + lx1) / 2, LH - e],
      [(lx0 + lx1) / 2, -(LH - e)],
    ]
    let pos = cands.find(([x, z]) => x > lx0 + 0.9 && x < lx1 - 0.9 && !blocked(x, z))
    let niche = null
    if (!pos) {
      // Nicho afuera de un costado largo sin salida cerca
      for (const sd of [1, -1])
        for (const x of [lx0 + 1.5, (lx0 + lx1) / 2, lx1 - 1.5, lx0 + 0.9, lx1 - 0.9]) {
          if (pos) break
          // hueco del pasillo (4 m) + medio ascensor
          if (gs.some((g) => Math.abs(g.gz - sd * LH) < 0.5 && Math.abs(g.gx - x) < 2.9)) continue
          pos = [x, sd * (LH + 1.0)]
          niche = sd
        }
    }
    if (!pos) {
      // Último recurso: cualquier lugar libre del descanso, el más pegado a una pared
      let bd = Infinity
      for (let x = lx0 + 1; x <= lx1 - 1; x += 0.5)
        for (let z = -(LH - e); z <= LH - e; z += 0.5) {
          if (blocked(x, z)) continue
          const d = Math.min(x - lx0, LH - Math.abs(z))
          if (d < bd) (bd = d), (pos = [x, z])
        }
    }
    if (!pos) pos = [lx0 + 1.5, LH - e]
    if (import.meta.env?.DEV) { const k = niche ? 'nicho' : 'c' + cands.findIndex((c) => c === pos); (L.__liftPick ||= {})[k] = (L.__liftPick[k] || 0) + 1; if (!niche && blocked(pos[0], pos[1])) L.__liftPick.tapa = (L.__liftPick.tapa || 0) + 1 }
    const [ax, az] = pos
    // Puerta hacia el medio del descanso (la puerta del ascensor está en su local −z)
    const mid = T.W((lx0 + lx1) / 2, 0)
    const here = T.W(ax, az)
    const dx = mid.x - here.x
    const dz = mid.z - here.z
    const dirX = niche ? 0 : Math.abs(uv(mid)[0] - ax) > Math.abs(az) ? 1 : 0
    // (dirección: hacia el medio sobre el eje que más lo separa)
    const loc = dirX ? [Math.sign((lx0 + lx1) / 2 - ax), 0] : [0, -Math.sign(az) || 1]
    const a = T.W(0, 0)
    const b = T.W(loc[0], loc[1])
    const fx = b.x - a.x
    const fz = b.z - a.z
    const ry = Math.atan2(-fx, -fz)
    void dx
    void dz
    ;(L.elevators ||= []).push({ ...here, ry, w: 1.6, y0: yM, y1: py })
    if (niche) {
      // hueco en la pared del costado y caja del nicho (paredes y techo)
      exits.push({ side: niche > 0 ? 1 : 3, u: niche > 0 ? ax - lx0 : lx1 - ax, P: T.W(ax, niche * LH) })
      for (const o of [-1.1, 1.1]) L.subBoxes.push(T.box(ax + o, az, 0.2, 2.2, yM - 0.4, 3.8, TILE))
      L.subBoxes.push(T.box(ax, az + niche * 1.1, 2.4, 0.2, yM - 0.4, 3.8, TILE))
    }
    // Letreros pegados arriba de la puerta, a la pared de al lado (no en el aire) — abajo y en la calle
    const sx = here.x + fx * 1.02
    const sz = here.z + fz * 1.02
    L.signs.push({ x: sx, z: sz, y: yM + 2.55, ry: Math.atan2(fx, fz), w: 1.2, h: 0.3, text: 'ASCENSOR', bg: '#0b5aa8', fg: '#ffffff' })
    L.signs.push({ x: sx, z: sz, y: py + 2.55, ry: Math.atan2(fx, fz), w: 1.2, h: 0.3, text: 'ASCENSOR', bg: '#0b5aa8', fg: '#ffffff' })
  }

  function stationDraw(s) {
    // (lands: descansos de todas las bocas, ver abajo)
    const p = s.p
    const T = s.T
    const w = s.w
    const yM = s.yM ?? Math.min(p.y, ...s.lines.map((q) => q.gS)) - 7
    s.yMv = yM
    const name = (s.name || p.name || 'Estación').toUpperCase()
    // --- Boca en la vereda: hueco con escalera que baja a lo largo de la vereda (x local), baranda y carteles
    const rise = p.y - yM
    const N1 = Math.max(8, Math.ceil(rise / 0.18))
    const run1 = w - 0.6
    const tr = run1 / N1
    const r1 = rise / N1
    // Central (2/1/2027, "baja justo donde está el ascensor… tiene que tener escaleras mecánicas, comunes, ascensor"):
    // hueco de 4,6 m con escalera fija (1,6 m) + 2 mecánicas (sube / baja); el ascensor va en un nicho al costado del
    // descanso, fuera de la línea de la escalera. Boca común: hueco de 2,3 m y el ascensor al fondo del descanso, 4 m
    // después del pie de la escalera (antes estaba justo al pie).
    const cen = (p.variant || '') === 'central'
    const HD = cen ? 2.3 : 1.15
    const LH = cen ? 4.3 : 2.1
    const zS = cen ? 1.3 : 0
    const wS = cen ? 1.6 : 2.0
    for (let i = 0; i < N1; i++) {
      const top = p.y - (i + 1) * r1
      const lx = w / 2 - 0.3 - tr * (i + 0.5)
      L.subBoxes.push(T.box(lx, zS, tr + 0.02, wS, top - r1 - 0.25, r1 + 0.25, '#9e9a92'))
      L.subBoxes.push(T.box(lx + tr / 2 - 0.05, zS, 0.08, wS, top, 0.012, '#e0b630'))
      L.walkFloors.push({ ...T.W(lx, zS), w: tr, d: wS, ry: p.ry || 0, y: top })
    }
    // (2/1/2027, captura x27 "que las escaleras tengan una terminación y no terminen así en la nada"): debajo de los
    // escalones (bloques sueltos que desde el descanso se veían como losas colgando) va una losa inclinada continua,
    // como una escalera de hormigón: tapa el serrucho de abajo de punta a punta
    {
      const o = T.W(0, 0)
      const ex = T.W(1, 0)
      const ez = T.W(0, 1)
      const ryx = Math.atan2(ex.x - o.x, ex.z - o.z)
      const sgz = Math.sign(Math.cos(ryx) * (ez.x - o.x) - Math.sin(ryx) * (ez.z - o.z)) || 1
      const FS = { ry: ryx, W: (u, v) => T.W(v, u * sgz) }
      const xT = w / 2 - 0.3
      const xB = xT - run1
      const yb = (x) => p.y - ((xT - x) / tr + 1.5) * r1 - 0.25 - 0.12
      slope(FS, zS * sgz, xB, yb(xB), xT, yb(xT), wS, r1 + 0.3, '#cfcac0')
    }
    if (cen) {
      // Marco a lo largo del hueco (v = x local): slope() corre por v
      const o = T.W(0, 0)
      const ex = T.W(1, 0)
      const ez = T.W(0, 1)
      const ryx = Math.atan2(ex.x - o.x, ex.z - o.z)
      const sgz = Math.sign(Math.cos(ryx) * (ez.x - o.x) - Math.sin(ryx) * (ez.z - o.z)) || 1
      const FX = { ry: ryx, W: (u, v) => T.W(v, u * sgz) }
      for (const [z, dir] of [[-0.2, 1], [-1.45, -1]]) {
        const ww = 1.0
        const B0 = T.W(-run1 / 2, z)
        const B1 = T.W(run1 / 2, z)
        ;(L.escalators ||= []).push({ x0: B0.x, z0: B0.z, y0: yM + 0.06, x1: B1.x, z1: B1.z, y1: p.y + 0.06, w: ww, dir })
        const u = z * sgz
        box(FX, u, -run1 / 2 - 0.6, ww, 1.2, yM, 0.08, '#8d9196')
        box(FX, u, run1 / 2 + 0.6, ww, 1.2, p.y, 0.08, '#8d9196')
        slope(FX, u, -run1 / 2, yM - 0.75, run1 / 2, p.y - 0.75, ww + 0.3, 0.75, '#5b6168')
        slope(FX, u, -run1 / 2, yM, run1 / 2, p.y, ww, 0.06, '#9aa0a6')
        for (const e of [-1, 1]) {
          slope(FX, u + e * (ww / 2 + 0.05), -run1 / 2 - 0.6, yM + 0.08, run1 / 2 + 0.6, p.y + 0.08, 0.05, 0.9, '#ffffff', L.glass)
          slope(FX, u + e * (ww / 2 + 0.05), -run1 / 2 - 0.6, yM + 0.98, run1 / 2 + 0.6, p.y + 0.98, 0.08, 0.07, '#1b1d20')
        }
        // Flechas de sentido arriba y abajo
        for (const [x, y, f] of [[run1 / 2 + 1.0, p.y, 1], [-run1 / 2 - 1.0, yM, -1]]) L.signs.push({ ...T.W(x, z), y: y + 2.6, ry: (p.ry || 0) + (f > 0 ? -Math.PI / 2 : Math.PI / 2), w: 0.9, h: 0.3, text: dir > 0 ? '▲ SUBE' : '▼ BAJA', bg: dir > 0 ? '#2e7d32' : '#0b5aa8', fg: '#ffffff' })
      }
      // Baranda de vidrio entre la escalera fija y las mecánicas
      slope(FX, (zS - wS / 2 - 0.05) * sgz, -run1 / 2, yM + 0.9, run1 / 2, p.y + 0.9, 0.06, 0.06, '#c0c4c8')
    }
    // Paredes del hueco, tapa de granito y baranda (abierta del lado de arriba de la escalera)
    for (const sd of [-1, 1]) {
      L.subBoxes.push(T.box(0, sd * (HD - 0.01), run1, 0.28, yM - 0.4, rise + 0.38, TILE))
      L.subBoxes.push(T.box(0, sd * (HD + 0.03), run1 + 0.4, 0.4, p.y - 0.02, 0.14, '#8d8a84'))
      for (let x = -run1 / 2; x <= run1 / 2 + 0.01; x += run1 / Math.round(run1 / 1.6)) L.subBoxes.push(T.box(x, sd * (HD + 0.05), 0.06, 0.06, p.y + 0.12, 0.95, '#23362c'))
      L.subBoxes.push(T.box(0, sd * (HD + 0.05), run1 + 0.06, 0.07, p.y + 1.05, 0.06, '#23362c'))
      L.subBoxes.push(T.box(0, sd * (HD + 0.05), run1, 0.03, p.y + 0.35, 0.03, '#23362c'))
      for (let x = -run1 / 2 + 1.5; x < run1 / 2; x += 3) L.lightBoxes.push({ ...T.W(x, sd * (HD - 0.16)), y: p.y - rise * ((run1 / 2 - x) / run1) + 1.6 - 0.2, w: 0.8, d: 0.06, h: 0.12, ry: p.ry || 0 })
    }
    L.subBoxes.push(T.box(-run1 / 2 - 0.05, 0, 0.28, 2 * HD, yM + 3.4, rise - 3.4 - 0.02, TILE))
    L.subBoxes.push(T.box(-run1 / 2 - 0.05, 0, 0.4, 2 * HD + 0.3, p.y - 0.02, 0.14, '#8d8a84'))
    for (let z = -HD + 0.55; z <= HD - 0.5; z += (2 * HD - 1.1) / Math.max(1, Math.round((2 * HD - 1.1) / 0.6))) L.subBoxes.push(T.box(-run1 / 2 - 0.05, z, 0.06, 0.06, p.y + 0.12, 0.95, '#23362c'))
    L.subBoxes.push(T.box(-run1 / 2 - 0.05, 0, 0.07, 2 * HD + 0.16, p.y + 1.05, 0.06, '#23362c'))
    // Tótem con el logo, las letras de las líneas y el nombre
    const tx = w / 2 + 0.55
    L.subBoxes.push(T.box(tx, -1.0, 0.12, 0.12, p.y, 3.4, '#2b2f33'))
    L.signs.push({ ...T.W(tx, -1.0), y: p.y + 3.1, ry: (p.ry || 0) + Math.PI / 2, w: 1.1, h: 0.8, text: 'SUBTE', bg: '#0b5aa8', fg: '#ffffff' })
    L.signs.push({ ...T.W(tx, -1.0), y: p.y + 3.1, ry: (p.ry || 0) - Math.PI / 2, w: 1.1, h: 0.8, text: 'SUBTE', bg: '#0b5aa8', fg: '#ffffff' })
    s.lines.forEach((q, i) => {
      if (q.bare) return
      for (const f of [1, -1]) L.signs.push({ ...T.W(tx + f * 0.07, -1.0), y: p.y + 2.35 - i * 0.62, ry: (p.ry || 0) + (f * Math.PI) / 2, w: 0.55, h: 0.55, text: lineLetter(q.num), bg: q.color, fg: '#ffffff' })
    })
    L.signs.push({ ...T.W(0, HD + 0.09), y: p.y + 0.72, ry: p.ry || 0, w: Math.min(run1 - 1, 2 + name.length * 0.3), h: 0.42, text: name, bg: '#0b5aa8', fg: '#ffffff' })
    L.signs.push({ ...T.W(0, -HD - 0.09), y: p.y + 0.72, ry: (p.ry || 0) + Math.PI, w: Math.min(run1 - 1, 2 + name.length * 0.3), h: 0.42, text: name, bg: '#0b5aa8', fg: '#ffffff' })
    L.lamps.push({ ...T.W(tx, -1.0), y: p.y + 3.7 - 5.85, bare: true })
    // Hueco en el terreno y en la vereda; por acá no se pisa la vereda de arriba
    L.cuts.push({ ...T.W(0, 0), w: run1, d: 2 * HD, ry: p.ry || 0 })
    L.subteZones.push({ ...T.W(0, 0), c: Math.cos(p.ry || 0), s: Math.sin(p.ry || 0), hw: run1 / 2, hd: HD, y0: yM - 1, y1: p.y + 0.4 })
    L.walkHoles.push({ ...T.W(0, 0), w: run1, d: 2 * HD, ry: p.ry || 0, y1: p.y + 0.3 })
    // --- Descanso de abajo (bajo la vereda) y pasillos a cada vestíbulo
    const lx0 = -w / 2 - (cen ? 3.6 : 5.6)
    // Ascensor de la calle: cabina vidriada que baja al descanso, fuera de la línea de la escalera (central: nicho al
    // costado, puerta hacia el medio; común: al fondo del descanso, puerta hacia la escalera)
    // (2/1/2027, captura x29 "los ascensores tapan los túneles peatonales"): el lugar del ascensor se elige recién
    // cuando se conocen todas las salidas de pasillo del descanso (ver placeLift en el bucle de paredes)
    const liftReq = { lx0, py: p.y, cen }

    const lx1 = -run1 / 2
    const lc = (lx0 + lx1) / 2
    L.subBoxes.push(T.box(lc, 0, lx1 - lx0, 2 * LH, yM - 0.4, 0.4, '#d9d3c7'))
    L.subBoxes.push(T.box(lc, 0, lx1 - lx0 + 0.3, 2 * LH + 0.3, yM + 3.0, 0.4, '#eeebe4'))
    cid = 'b:' + s.id
    L.walkFloors.push({ ...T.W(lc, 0), w: lx1 - lx0, d: 2 * LH, ry: p.ry || 0, y: yM, cid })
    for (const z of cen ? [-2, 0, 2] : [0]) L.lightBoxes.push({ ...T.W(lc, z), y: yM + 2.92, w: 2.4, d: 0.3, h: 0.07, ry: p.ry || 0 })
    L.subteZones.push({ ...T.W(lc, 0), c: Math.cos(p.ry || 0), s: Math.sin(p.ry || 0), hw: (lx1 - lx0) / 2 + 0.3, hd: LH + 0.3, y0: yM - 1, y1: yM + 3.8 })
    // Rectángulo del descanso en el mundo: paredes con un hueco por cada pasillo
    const Ls = [T.W(lx0, -LH), T.W(lx0, LH), T.W(lx1, LH), T.W(lx1, -LH)]
    const exits = []
    for (const q of s.lines) {
      const F = q.F
      // Pasillo en L: sale del descanso de costado (perpendicular a la vía) hasta el eje y sigue derecho al vestíbulo
      const vP = (s.Lp.x - F.C.x) * F.t.x + (s.Lp.z - F.C.z) * F.t.z
      const uL = (s.Lp.x - F.C.x) * F.r.x + (s.Lp.z - F.C.z) * F.r.z
      // Si la línea pasa justo por debajo del descanso (calle angosta / boca sobre el eje), el pasillo sale derecho
      // hacia el vestíbulo (29/12: el descanso quedaba cerrado y no se podía bajar)
      const K = Math.abs(uL) > 2.64 ? F.W(0, vP) : F.W(uL, vP - Math.sign(vP || -q.sg) * 6)
      const hit = rectExit(Ls, s.Lp, K)
      exits.push(hit)
      if (s.access && q.doors?.some((dr) => Math.abs(dr.v - vP) < 0.01)) {
        // Pasillo recto, perpendicular a la vía, hasta la puerta del costado del vestíbulo
        const sdD = Math.sign(uL)
        const hitD = rectExit(Ls, s.Lp, F.W(sdD * (WALL + 0.3), vP))
        exits.push(hitD)
        const PD = hitD ? hitD.P : s.Lp
        const uD = (PD.x - F.C.x) * F.r.x + (PD.z - F.C.z) * F.r.z
        straightCorridor(F, uD, sdD * (WALL + 0.28), vP, yM)
        continue
      }
      const vEnd = (s.access && q.open && q.open.has(q.sg) && vP * q.sg > 0 ? q.sg : -q.sg) * (mlOf(q, yM) / 2)
      const P = hit ? hit.P : s.Lp
      const vH = (P.x - F.C.x) * F.t.x + (P.z - F.C.z) * F.t.z
      // Acceso: si el pasillo (a lo ancho o a lo largo) se topa con el descanso de otra boca de la misma estación, termina
      // ahí y entra por una puerta en su pared (de ahí se sigue por el pasillo de esa boca)
      const inside = (R, Q) => {
        let pos = 0
        for (let i = 0; i < 4; i++) {
          const A = R[i], B = R[(i + 1) % 4]
          if ((B.x - A.x) * (Q.z - A.z) - (B.z - A.z) * (Q.x - A.x) > 0) pos++
        }
        return pos === 4 || pos === 0
      }
      const landAt = (Q) => lands.find((o) => Math.abs(o.yM - yM) < 0.5 && inside(o.Ls, Q))
      const enterLand = (o, inn, out) => {
        const ex = rectExit(o.Ls, inside(o.Ls, inn) ? inn : o.c, out)
        if (ex) o.exits.push(ex)
      }
      if (s.access && Math.abs(uL) > 2.64) {
        const uH = (P.x - F.C.x) * F.r.x + (P.z - F.C.z) * F.r.z
        const sgu = -Math.sign(uH)
        const pitAt = (Q) => lands.find((o) => Math.abs(o.yM - yM) < 0.5 && inside(o.pit, Q))
        let hitU = null
        for (let u = uH; (0 - u) * sgu > 0 && !hitU; u += sgu * 0.5) {
          for (const dv of [-2, 0, 2]) {
            const Q = F.W(u, vH + dv)
            const o = landAt(Q)
            if (o) hitU = { o, u }
            else {
              const op = pitAt(Q)
              if (op) hitU = { o: op, u, pit: true }
            }
            if (hitU) break
          }
        }
        if (hitU && !hitU.pit) {
          straightCorridor(F, uH, hitU.u - sgu * 0.1, vH, yM)
          enterLand(hitU.o, F.W(hitU.u + sgu * 1.5, vH), F.W(uH, vH))
          continue
        }
        if (hitU) {
          // Se topa con la escalera de otra boca: desvío por al lado de la escalera hasta el descanso de esa boca (entra
          // por su costado largo)
          const o = hitU.o
          const fr = (C) => ({ ...F, C, W: (u, v) => ({ x: C.x + F.r.x * u + F.t.x * v, z: C.z + F.r.z * u + F.t.z * v }) })
          const uv = (Q) => [(Q.x - F.C.x) * F.r.x + (Q.z - F.C.z) * F.r.z, (Q.x - F.C.x) * F.t.x + (Q.z - F.C.z) * F.t.z]
          const vs = o.pit.map((Q) => uv(Q)[1])
          const [uc, vc] = uv(o.c)
          const vMin = Math.min(...vs), vMax = Math.max(...vs)
          // Lado del desvío: el de afuera (del otro lado queda el vestíbulo)
          const vJ = vc < 0 ? vMin - 2.6 : vMax + 2.6
          const u1 = uH + sgu * 2.14
          const uA = u1 + sgu * 2.14
          corridor(fr(F.W(uA, 0)), P, vJ, yM)
          const P2 = F.W(uA - sgu * 2.14, vJ)
          const vEdge = vJ < vc ? Math.min(...o.Ls.map((Q) => uv(Q)[1])) : Math.max(...o.Ls.map((Q) => uv(Q)[1]))
          corridor(fr(F.W(uc, 0)), P2, vEdge + (vJ < vc ? -0.1 : 0.1), yM, Math.sign(vH - vJ))
          enterLand(o, F.W(uc, vc), F.W(uc, vJ))
          continue
        }
      }
      // Si la salida ya cae en el vestíbulo (boca encima de su punta), no hace falta pasillo
      if (Math.abs(uL) > 2.64 || Math.abs(vH) > Math.abs(vEnd) + 0.3) {
        // Acceso: si el pasillo a lo largo se topa con el descanso de otra boca de la misma estación, termina ahí y entra
        // por una puerta en su pared (de ahí se sigue por el pasillo de esa boca)
        let vEndA = vEnd
        if (s.access) {
          const sgv = vEnd > vH ? 1 : -1
          const v0 = Math.abs(uL) > 2.64 ? vH + sgv * 2.14 : vH
          // (hasta un poco pasada la punta: el descanso de la boca principal suele estar pegado al vestíbulo)
          outer: for (let v = v0; (vEnd + sgv * 1.2 - v) * sgv > 0; v += sgv * 0.5) {
            for (const o of lands) {
              if (Math.abs(o.yM - yM) > 0.5) continue
              if ([-2, 0, 2].some((u) => inside(o.Ls, F.W(u, v)))) {
                vEndA = v - sgv * 0.1
                enterLand(o, F.W(0, v + sgv * 1.5), F.W(0, vH))
                break outer
              }
            }
          }
        }
        corridor(F, P, vEndA, yM)
      }
    }
    // Paredes del descanso: se dibujan al final (un acceso puede abrirle una puerta)
    cid = null
    lands.push({ cid: 'b:' + s.id, Ls, exits, T, lx1, yM, HD, LH, liftReq, c: T.W(lc, 0), pit: [T.W(-run1 / 2 - 0.3, -HD - 0.3), T.W(-run1 / 2 - 0.3, HD + 0.3), T.W(run1 / 2 + 0.3, HD + 0.3), T.W(run1 / 2 + 0.3, -HD - 0.3)] })
    // Cada línea: vestíbulo y andenes
    if (!s.access) for (const q of s.lines) platformLevel(q, yM, name, s.lines.filter((o) => o !== q && !o.bare && o.num !== q.num))
  }

  // Largo del vestíbulo (lo que pide la escalera mecánica + molinetes)
  function mlOf(q, yM) {
    return Math.max(6, (yM - (q.yR + 1)) * 1.732) + 14
  }

  // Punto donde la recta A→B sale del rectángulo R (4 esquinas en orden): lado (0..3) y distancia desde su esquina
  function rectExit(R, A, B) {
    let best = null
    for (let i = 0; i < 4; i++) {
      const P0 = R[i]
      const P1 = R[(i + 1) % 4]
      const d1 = { x: B.x - A.x, z: B.z - A.z }
      const d2 = { x: P1.x - P0.x, z: P1.z - P0.z }
      const den = d1.x * d2.z - d1.z * d2.x
      if (Math.abs(den) < 1e-6) continue
      const t = ((P0.x - A.x) * d2.z - (P0.z - A.z) * d2.x) / den
      const u = ((P0.x - A.x) * d1.z - (P0.z - A.z) * d1.x) / den
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && (!best || t < best.t)) best = { t, side: i, u: u * Math.hypot(d2.x, d2.z), P: { x: A.x + d1.x * t, z: A.z + d1.z * t } }
    }
    return best
  }
  // Pared de A a B (mundo) con huecos centrados en las distancias de gaps
  function wallLine(A, B, y0, h, gaps, gw) {
    const len = Math.hypot(B.x - A.x, B.z - A.z)
    if (len < 0.05) return
    const ry = Math.atan2(B.x - A.x, B.z - A.z)
    const cuts = gaps.map((g) => [g - gw / 2, g + gw / 2]).sort((a, b) => a[0] - b[0])
    let at0 = 0
    const piece = (a, b) => {
      if (b - a < 0.05) return
      const m = (a + b) / 2 / len
      L.subBoxes.push({ x: A.x + (B.x - A.x) * m, z: A.z + (B.z - A.z) * m, y: y0, w: 0.28, d: b - a, h, ry, color: TILE, ...(cid ? { cid } : {}) })
    }
    for (const [a, b] of cuts) {
      piece(at0, Math.max(at0, a))
      at0 = Math.max(at0, b)
    }
    piece(at0, len)
  }
  // Pasillo en L en el marco F de la línea: tramo 1 a lo ancho (u) de P hasta el eje, tramo 2 a lo largo (v) hasta la
  // punta del vestíbulo (vEnd). Paredes de la esquina cerradas por afuera.
  // Carteles colgados a lo largo de un tramo (cada ~14 m): la cara que ve quien va hacia el andén dice ANDENES y la
  // de atrás SALIDA. eje 'u' (tramo a lo ancho, de a a b) o 'v' (a lo largo)
  function wayfind(F, eje, a, b, c, toward, yM) {
    const len = Math.abs(b - a)
    if (len < 6) return
    const n = Math.max(1, Math.floor(len / 14))
    const sg = Math.sign(b - a)
    for (let k = 0; k < n; k++) {
      const m = a + sg * ((k + 0.5) * len) / n
      const [u, v] = eje === 'u' ? [m, c] : [c, m]
      // cara que mira a quien viene caminando hacia b
      const fGo = eje === 'u' ? (sg > 0 ? '-r' : 'r') : sg > 0 ? '-t' : 't'
      const fBack = eje === 'u' ? (sg > 0 ? 'r' : '-r') : sg > 0 ? 't' : '-t'
      const off = 0.03
      const du = eje === 'u' ? (fGo === 'r' ? off : -off) : 0
      const dv = eje === 'v' ? (fGo === 't' ? off : -off) : 0
      box(F, u, v, eje === 'u' ? 0.05 : 3.0, eje === 'u' ? 3.0 : 0.05, yM + 2.25, 0.5, '#0b2f5e')
      // Pasillo de una línea: cartel con su letra y su color (en las combinaciones se sabe a qué línea lleva)
      const ln = F.__line?.num ? F.__line : null
      sign(F, u + du, v + dv, yM + 2.5, fGo, 2.9, 0.42, ln ? `↑ LÍNEA ${lineLetter(ln.num)}` : '↑ ANDENES', ln ? ln.color : '#0b5aa8')
      sign(F, u - du, v - dv, yM + 2.5, fBack, 2.9, 0.42, '↑ SALIDA', '#2e7d32')
    }
    void toward
  }

  function straightCorridor(F, u0, u1, v, yM) {
    const H = 2.14
    const uc = (u0 + u1) / 2
    const w = Math.abs(u1 - u0)
    if (w < 0.05) return
    box(F, uc, v, w, 2 * H - 0.28, yM - 0.4, 0.4, '#d9d3c7')
    box(F, uc, v, w + 0.02, 2 * H, yM + 3.0, 0.4, '#eeebe4')
    floor(F, uc, v, w, 2 * H - 0.28, yM)
    zone(F, uc, v, w + 0.6, 2 * H + 0.6, yM - 1, yM + 3.8)
    for (const sd of [-1, 1]) {
      box(F, uc, v + sd * H, w, 0.28, yM - 0.4, 3.8, TILE)
      box(F, uc, v + sd * (H - 0.15), w, 0.02, yM + 1.0, 0.25, '#0b5aa8')
    }
    const sg = Math.sign(u1 - u0)
    for (let u = u0 + sg * 1.5; (u1 - u) * sg > 0.5; u += sg * 4) light(F, u, v, 2.4, 0.3, yM + 2.93)
    wayfind(F, 'u', u0, u1, v, sg, yM)
  }

  function corridor(F, P, vEnd, yM, gap = 0) {
    const uP = (P.x - F.C.x) * F.r.x + (P.z - F.C.z) * F.r.z
    const vP = (P.x - F.C.x) * F.t.x + (P.z - F.C.z) * F.t.z
    const sg = vEnd > vP ? 1 : -1
    const sP = uP >= 0 ? 1 : -1
    const H = 2.14
    const piece = (u0, u1, v0, v1) => {
      const uc = (u0 + u1) / 2
      const vc = (v0 + v1) / 2
      const w = Math.abs(u1 - u0)
      const d = Math.abs(v1 - v0)
      if (w < 0.05 || d < 0.05) return
      box(F, uc, vc, w, d, yM - 0.4, 0.4, '#d9d3c7')
      box(F, uc, vc, w + 0.02, d + 0.02, yM + 3.0, 0.4, '#eeebe4')
      floor(F, uc, vc, w, d, yM)
      zone(F, uc, vc, w + 0.6, d + 0.6, yM - 1, yM + 3.8)
    }
    const wallU = (v, u0, u1) => {
      const w = Math.abs(u1 - u0)
      if (w > 0.05) {
        box(F, (u0 + u1) / 2, v, w, 0.28, yM - 0.4, 3.8, TILE)
        box(F, (u0 + u1) / 2, v - Math.sign(v - vP) * 0.15, w, 0.02, yM + 1.0, 0.25, '#0b5aa8')
      }
    }
    const wallV = (u, v0, v1) => {
      const d = Math.abs(v1 - v0)
      if (d > 0.05) {
        box(F, u, (v0 + v1) / 2, 0.28, d, yM - 0.4, 3.8, TILE)
        box(F, u - Math.sign(u) * 0.15, (v0 + v1) / 2, 0.02, d, yM + 1.0, 0.25, '#0b5aa8')
      }
    }
    if (Math.abs(uP) > H + 0.5) {
      // Tramo 1 (a lo ancho) con la esquina
      piece(uP, -sP * H, vP - H + 0.14, vP + H - 0.14)
      // gap = lado (±1 en v) por donde entra un desvío: esa pared arranca después del cruce
      wallU(vP - sg * H, gap === -sg ? uP - sP * 2 * H : uP, -sP * H)
      wallU(vP + sg * H, gap === sg ? uP - sP * 2 * H : uP, sP * H)
      wallV(-sP * H, vP - sg * H, vP)
      for (let u = uP - sP * 1.5; u * sP > 1; u -= sP * 4) light(F, u, vP, 2.4, 0.3, yM + 2.93)
      // Señalética colgada (29/12): yendo hacia la vía "ANDENES", volviendo "SALIDA"
      wayfind(F, 'u', uP, -sP * H, vP, sP, yM)
    }
    // Tramo 2 (a lo largo)
    const v0 = Math.abs(uP) > H + 0.5 ? vP + sg * H : vP
    // El piso arranca un poco adentro del tramo 1 (si no, quedaba una rendija de 14 cm sin piso en la esquina)
    piece(-H + 0.14, H - 0.14, v0 === vP ? v0 : v0 - sg * 0.3, vEnd)
    wallV(sP * H, v0, vEnd)
    wallV(-sP * H, Math.abs(uP) > H + 0.5 ? vP : vP, vEnd)
    for (let v = v0 + sg * 1.5; (vEnd - v) * sg > 0.5; v += sg * 4) light(F, 0, v, 0.3, 2.4, yM + 2.93)
    wayfind(F, 'v', v0, vEnd, 0, sg, yM)
  }

  // Vestíbulo + andenes de una línea en una estación
  function platformLevel(q, yM, name, xfer = []) {
    const { F, yR, h, color, sg } = q
    // Combinación (30/12, "que esté bien señalado"): en cada andén, junto a la escalera, un cartel colgado por cada otra
    // línea de la estación ("COMBINACIÓN ↑ LÍNEA B", del color de esa línea), y otro en el vestíbulo hacia los pasillos
    {
      const run0 = Math.max(6, (yM - (yR + 1.0)) * 1.732)
      xfer.forEach((o, i) => {
        const txt = `COMBINACIÓN ↑ LÍNEA ${lineLetter(o.num)}`
        for (const sd of [-1, 1]) for (const f of ['t', '-t']) sign(F, sd * (PLAT_IN + 3.4), -run0 / 2 - 5 - i * 1.4 + (f === 't' ? 0.03 : -0.03), yR + TOP - 1.0 - i * 0.6, f, 4.2, 0.5, txt, o.color)
        for (const f of ['t', '-t']) sign(F, 0, run0 / 2 + 4 + i * 1.4 + (f === 't' ? 0.03 : -0.03), yM + 2.55, f, 4.4, 0.5, `↔ COMBINACIÓN LÍNEA ${lineLetter(o.num)}`, o.color)
      })
    }
    const yP = yR + 1.0
    const rise = yM - yP
    const run = Math.max(6, rise * 1.732)
    const mL = run + 14
    const vA = -run / 2 - 3.5 // punta de abajo del hueco (ascensor)
    const vB = run / 2 // arriba de las escaleras
    // Andén: piso de vías, andenes, borde amarillo, paredes con franja del color de la línea, columnas entre las vías
    box(F, 0, 0, 2 * WALL, 2 * h, yR - 0.5, 0.5, '#3e3d3b')
    for (const sd of [-1, 1]) {
      const uc = sd * (PLAT_IN + WALL) / 2
      box(F, uc, 0, WALL - PLAT_IN, 2 * h, yR, 1.0, '#cfc9bd')
      box(F, sd * (PLAT_IN + 0.3), 0, 0.55, 2 * h, yP, 0.015, '#f2c230')
      floor(F, uc, 0, WALL - PLAT_IN, 2 * h, yP)
      // Gente esperando en el andén (People: zona con stop → suben y bajan del subte). En las dos puntas, lejos de
      // las escaleras del medio y a 1,2 m del borde
      {
        const u0 = PLAT_IN + 1.2, u1 = WALL - 0.7
        for (const [v0, v1] of [[vB + 2, h - 3], [-h + 3, vA - 2]]) {
          if (v1 - v0 < 5) continue
          const P = F.W(sd * (u0 + u1) / 2, (v0 + v1) / 2)
          ;(L.crowdAreas ||= []).push({ x: P.x, z: P.z, w: u1 - u0, d: v1 - v0, ry: F.ry, y: yP, n: Math.min(6, Math.round((v1 - v0) / 5)), stop: 'subte' })
        }
      }
      box(F, sd * (WALL + 0.14), 0, 0.28, 2 * h, yR - 0.5, TOP + 0.5, TILE)
      box(F, sd * (WALL - 0.02), 0, 0.03, 2 * h, yP + 1.3, 0.55, color)
      box(F, sd * (WALL - 0.02), 0, 0.03, 2 * h, yP, 0.35, '#5a5650')
      // Puntas: pared del andén hasta el túnel
      for (const e of [-1, 1]) box(F, sd * (5.1 + WALL + 0.28) / 2, e * (h + 0.14), WALL + 0.28 - 5.1, 0.28, yR - 0.5, TOP + 0.5, TILE)
      // Bancos y carteles con el nombre
      for (let v = -h + 8; v < h - 6; v += 14) {
        if (v > vA - 3 && v < vB + 2) continue
        box(F, sd * (WALL - 0.45), v, 0.5, 2.2, yP, 0.45, '#5d4037')
      }
      for (let v = -h + 5; v < h - 3; v += 15) sign(F, sd * (WALL - 0.06), v, yP + 2.4, sd > 0 ? '-r' : 'r', Math.min(7, 1.5 + name.length * 0.32), 0.7, name, '#14213d')
      // Cartel colgado de dirección
      let dir = sd < 0 ? q.dirs[1] : q.dirs[0]
      // Terminal: el andén que "va hacia" esta misma estación en realidad sale hacia la otra punta
      if (dir && dir.toUpperCase() === name) dir = sd < 0 ? q.dirs[0] : q.dirs[1]
      if (dir) for (const v of [-h * 0.55, h * 0.6]) for (const f of ['t', '-t']) sign(F, sd * (PLAT_IN + 2.4), v + (f === 't' ? 0.03 : -0.03), yR + TOP - 1.0, f, 3.6, 0.5, `${lineLetter(q.num)} → ${dir.toUpperCase()}`, color)
      // Cartel en vivo "próximo en N min" (Boards, kind 'subte'), colgado sobre el andén mirando a la gente
      if (q.lid) {
        // Este andén: trenes hacia dirs[1] (sd < 0) o hacia dirs[0]; en la vía, sentido +1 = hacia el final del recorrido
        const along = sd < 0 ? 1 : -1
        for (const v of [-h * 0.25, h * 0.3]) {
          const P0 = F.W(sd * (PLAT_IN + 1.2), v)
          ;(L.boards ||= []).push({ ...P0, y: yR + TOP - 1.85, ry: Math.atan2(sd * F.r.x, sd * F.r.z), w: 3.4, h: 1.5, kind: 'subte', lid: q.lid, stName: name, id: 'sb:' + q.lid + ':' + q.num + ':' + sd + ':' + v.toFixed(0), track: 'sb:' + q.lid, s: q.sAt, dir: along * (q.tdir || 1), dest: dir || 'Cabecera', num: q.num, color, letter: lineLetter(q.num) })
        }
      }
      L.crowdAreas ||= []
      L.crowdAreas.push({ ...F.W(sd * 6.6, 0), w: 3.6, d: 2 * h - 12, ry: F.ry, y: yP, n: 9, looks: [{ coat: '#37474f', pants: '#263238', p: 0.35 }, { coat: '#8d6e63', pants: '#3e2723', p: 0.25 }, { coat: '#90a4ae', pants: '#37474f', p: 0.4 }] })
    }
    for (let v = -h + 4; v <= h - 4; v += 8) box(F, 0, v, 0.45, 0.45, yR, TOP, '#e2ddd2')
    // Techo del andén fuera del vestíbulo (y su luz); bajo el vestíbulo el techo es su piso
    for (const e of [-1, 1]) {
      const v0 = mL / 2
      const len = h - v0
      if (len > 0.5) {
        box(F, 0, e * (v0 + len / 2), 2 * WALL + 0.56, len, yR + TOP, 0.4, '#eeebe4')
        for (let v = v0 + 2; v < h - 1; v += 6) for (const u of [-6.6, 6.6]) light(F, u, e * v, 0.35, 4.2, yR + TOP - 0.07)
      }
    }
    if (yR + TOP > BASE_Y - 0.3) zone(F, 0, 0, 2 * WALL + 1, 2 * h + 1, yR - 1, yR + TOP + 0.5)
    // Vestíbulo: piso con huecos de las escaleras, techo, paredes (desde el techo del andén), molinetes
    box(F, 0, 0, 2 * 5.0, mL, yM - 0.4, 0.4, '#d9d3c7')
    floor(F, 0, 0, 10, mL, yM)
    for (const sd of [-1, 1]) {
      const uc = sd * (5.0 + WALL) / 2
      const wU = WALL - 5.0
      for (const [a, b] of [[-mL / 2, vA], [vB, mL / 2]]) {
        if (b - a < 0.1) continue
        box(F, uc, (a + b) / 2, wU, b - a, yM - 0.4, 0.4, '#d9d3c7')
        floor(F, uc, (a + b) / 2, wU, b - a, yM)
      }
      // Pared alta del costado y luces bajo el piso del vestíbulo (sobre el andén)
      {
        // Pared lateral, con las puertas de los accesos que llegan de costado (29/12)
        const ds = (q.doors || []).filter((dr) => dr.sd === sd).map((dr) => dr.v).sort((a, b) => a - b)
        let v0 = -mL / 2
        const seg = (a, b) => b - a > 0.05 && box(F, sd * (WALL + 0.14), (a + b) / 2, 0.28, b - a, yR + TOP, yM + 3.4 - (yR + TOP), TILE)
        for (const dv of ds) {
          seg(v0, dv - 2.0)
          box(F, sd * (WALL + 0.14), dv, 0.28, 4.0, yR + TOP, yM - 0.4 - (yR + TOP), TILE)
          box(F, sd * (WALL + 0.14), dv, 0.28, 4.0, yM + 3.0, 0.4, TILE)
          sign(F, sd * (WALL - 0.02), dv, yM + 2.75, sd > 0 ? '-r' : 'r', 3.2, 0.45, 'SALIDA', '#0b5aa8')
          v0 = dv + 2.0
        }
        seg(v0, mL / 2)
      }
      for (let v = -mL / 2 + 2; v < mL / 2 - 1; v += 6) if (v < vA - 1 || v > vB + 1) light(F, sd * 6.6, v, 0.35, 4.2, yM - 0.47)
      // Puerta de costado que cae sobre el hueco de las escaleras: pasarela de 1 m junto a la pared hasta el piso del
      // vestíbulo, con baranda de vidrio
      if ((q.doors || []).some((dr) => dr.sd === sd && dr.v > vA - 2 && dr.v < vB + 2)) {
        const uL0 = 8.95
        box(F, sd * (uL0 + WALL) / 2, (vA + vB) / 2, WALL - uL0, vB - vA, yM - 0.4, 0.4, '#d9d3c7')
        floor(F, sd * (uL0 + WALL) / 2, (vA + vB) / 2, WALL - uL0, vB - vA, yM)
        L.glass.push({ ...F.W(sd * uL0, (vA + vB) / 2), y: yM, w: 0.04, d: vB - vA, h: 1.05, ry: F.ry, color: '#ffffff' })
        box(F, sd * uL0, (vA + vB) / 2, 0.07, vB - vA, yM + 1.05, 0.06, '#c0c4c8')
      }
      // Baranda de vidrio alrededor del hueco
      L.glass.push({ ...F.W(sd * 5.0, (vA + vB) / 2), y: yM, w: 0.04, d: vB - vA, h: 1.05, ry: F.ry, color: '#ffffff' })
      box(F, sd * 5.0, (vA + vB) / 2, 0.07, vB - vA, yM + 1.05, 0.06, '#c0c4c8')
      L.glass.push({ ...F.W(sd * 6.4, vA), y: yM, w: 2.8, d: 0.04, h: 1.05, ry: F.ry, color: '#ffffff' })
      box(F, sd * 6.4, vA, 2.8, 0.07, yM + 1.05, 0.06, '#c0c4c8')
      // Escaleras mecánicas (2) y escalera fija del andén al vestíbulo
      for (const [u0, kind] of [[5.6, 'esc'], [6.7, 'esc'], [8.15, 'fija']]) {
        const u = sd * u0
        const ww = kind === 'esc' ? 1.0 : 1.5
        if (kind === 'esc') {
          // Escalera que anda (city/lifts.js): la de adentro sube, la de afuera baja; los escalones se mueven y llevan a
          // la persona parada (L.escalators: punta de abajo → punta de arriba)
          const B0 = F.W(u, -run / 2)
          const B1 = F.W(u, run / 2)
          ;(L.escalators ||= []).push({ x0: B0.x, z0: B0.z, y0: yP + 0.06, x1: B1.x, z1: B1.z, y1: yM + 0.06, w: ww, dir: u0 < 6 ? 1 : -1 })
          box(F, u, -run / 2 - 0.6, ww, 1.2, yP, 0.08, '#8d9196')
          box(F, u, run / 2 + 0.6, ww, 1.2, yM, 0.08, '#8d9196')
          slope(F, u, -run / 2, yP - 0.75, run / 2, yM - 0.75, ww + 0.3, 0.75, '#5b6168')
          slope(F, u, -run / 2, yP, run / 2, yM, ww, 0.06, '#9aa0a6')
          for (const e of [-1, 1]) {
            slope(F, u + e * (ww / 2 + 0.05), -run / 2 - 0.6, yP + 0.08, run / 2 + 0.6, yM + 0.08, 0.05, 0.9, '#ffffff', L.glass)
            slope(F, u + e * (ww / 2 + 0.05), -run / 2 - 0.6, yP + 0.98, run / 2 + 0.6, yM + 0.98, 0.08, 0.07, '#1b1d20')
          }
          // (sin pisos escalonados: la altura sobre la escalera la da lifts.escAt, pareja con la rampa)
        } else {
          const n = Math.ceil(rise / 0.17)
          const td = run / n
          for (let i = 0; i < n; i++) {
            const top = yP + (rise * (i + 1)) / n
            box(F, u, -run / 2 + td * (i + 0.5), ww, td + 0.02, top - rise / n - 0.2, rise / n + 0.2, '#a9a49b')
            floor(F, u, -run / 2 + td * (i + 0.5), ww, td, top)
          }
          slope(F, u, -run / 2, yP - 0.3, run / 2, yM - 0.3, ww, 0.3, '#8f8a82')
          for (const e of [-1, 1]) slope(F, u + e * 0.8, -run / 2, yP + 0.95, run / 2, yM + 0.95, 0.05, 0.05, '#c0c4c8')
        }
      }
      // Ascensor del andén al vestíbulo
      // Cabina que anda (city/lifts.js): se llama, sube y baja; puerta del lado −v (al vestíbulo)
      ;(L.elevators ||= []).push({ ...F.W(sd * 8.8, vA + 1.2), ry: F.ry, w: 1.7, y0: yP, y1: yM })
      sign(F, sd * 8.8, vA + 0.2, yM + 2.25, '-t', 1.2, 0.28, 'ASCENSOR', '#0b5aa8')
      // Cartel sobre las escaleras
      let dir = sd < 0 ? q.dirs[1] : q.dirs[0]
      if (dir && dir.toUpperCase() === name) dir = sd < 0 ? q.dirs[0] : q.dirs[1]
      for (const f of ['t', '-t']) sign(F, sd * 7.3, vB + 1.2 + (f === 't' ? 0.03 : -0.03), yM + 2.55, f, 4.2, 0.55, dir ? `ANDÉN ${lineLetter(q.num)} → ${dir.toUpperCase()}` : 'ANDENES', color)
    }
    box(F, 0, 0, 2 * WALL + 0.56, mL, yM + 3.4, 0.4, '#eeebe4')
    for (let v = -mL / 2 + 2; v < mL / 2 - 1; v += 4) for (const u of [-6.5, 0, 6.5]) light(F, u, v, 0.4, 2.6, yM + 3.33)
    // Puntas del vestíbulo: abajo hasta el techo del andén; arriba con la puerta del pasillo en la de entrada
    for (const e of [-1, 1]) {
      const v = e * (mL / 2 + 0.14)
      if (yM - 0.4 - (yR + TOP) > 0.05) box(F, 0, v, 2 * WALL + 0.56, 0.28, yR + TOP, yM - 0.4 - (yR + TOP), TILE)
      if (e === -sg || (q.open && q.open.has(e))) {
        for (const sd of [-1, 1]) box(F, sd * (2.0 + WALL + 0.28) / 2, v, WALL + 0.28 - 2.0, 0.28, yM - 0.4, 3.8, TILE)
        sign(F, 0, e * (mL / 2 - 0.02), yM + 3.0, e > 0 ? '-t' : 't', 5, 0.55, name, '#14213d')
      } else box(F, 0, v, 2 * WALL + 0.56, 0.28, yM - 0.4, 3.8, TILE)
    }
    // Molinetes: fila de punta a punta cerca de cada entrada, con pasos de 1,4 m; máquinas de carga
    for (const eS of [-sg, ...(q.open && q.open.has(sg) ? [sg] : [])]) {
    const vt = eS * (mL / 2 - 2)
    // Paso de 1,4 m: entra una persona entre molinete y molinete (con 1,15 no se podía pasar caminando)
    // (2/1/2027 "molinetes más reales, con lugar para pagar con tarjeta o apoyar la tarjeta de transporte", por ahora
    // solo visual): gabinete de acero con tapa negra, validador en la punta de entrada (poste con pantalla azul, lector
    // con luz arriba, flecha verde al frente) y puertas de vidrio (L.glass: no frenan al caminar) entre gabinete y gabinete
    const fIn = eS > 0 ? 't' : '-t'
    const chip = (u, v, y, w, h, bg, text = '', fg = '#ffffff') => {
      const q = F.W(u, v)
      L.signs.push({ x: q.x, z: q.z, y, ry: fIn === 't' ? F.ry : F.ry + Math.PI, w, h, text, bg, fg, ba: true, free: true })
    }
    const us = []
    for (let u = -WALL + 0.5; u <= WALL - 0.4; u += 1.4) us.push(u)
    us.forEach((u, i) => {
      box(F, u, vt, 0.3, 1.25, yM, 0.95, '#c3c8cd')
      box(F, u, vt, 0.32, 1.27, yM + 0.95, 0.035, '#22262a')
      box(F, u, vt + eS * 0.64, 0.3, 0.03, yM + 0.08, 0.8, '#9aa1a8')
      // validador: poste con pantalla mirando a quien entra y lector arriba
      box(F, u, vt + eS * 0.42, 0.16, 0.12, yM + 0.985, 0.3, '#22262a')
      chip(u, vt + eS * 0.485, yM + 1.16, 0.13, 0.09, '#0f4c8a', 'TARJETA', '#bfe6ff')
      box(F, u, vt + eS * 0.36, 0.2, 0.16, yM + 1.285, 0.03, '#1a2230')
      L.lightBoxes.push({ ...F.W(u, vt + eS * 0.36), y: yM + 1.315, w: 0.11, d: 0.11, h: 0.006, ry: F.ry })
      chip(u, vt + eS * 0.66, yM + 0.78, 0.11, 0.11, '#19a051', '↑')
      // puertas de vidrio hacia el paso de al lado
      if (i < us.length - 1) for (const [u0, sd] of [[u + 0.15, 1], [us[i + 1] - 0.15, -1]]) (L.glass ||= []).push({ ...F.W(u0 + sd * 0.27, vt), y: yM + 0.2, w: 0.52, d: 0.025, h: 0.75, ry: F.ry, color: '#ffffff' })
    })
    for (const sd of [-1, 1]) {
      box(F, sd * (WALL - 0.4), vt + eS * 1.2, 0.6, 0.9, yM, 1.7, '#0b5aa8')
      L.lightBoxes.push({ ...F.W(sd * (WALL - 0.71), vt + eS * 1.2), y: yM + 1.1, w: 0.02, d: 0.5, h: 0.35, ry: F.ry })
    }
    for (const f of ['t', '-t']) sign(F, 0, vt + (f === 't' ? 0.03 : -0.03), yM + 2.6, f, 3.2, 0.5, 'ANDENES ↓', '#0b5aa8')
    }
    zone(F, 0, 0, 2 * WALL + 1, mL + 1, yM - 1, yM + 3.9)
    L.crowdAreas.push({ ...F.W(0, 0), w: 8, d: mL - 8, ry: F.ry, y: yM, n: 6, looks: [{ coat: '#455a64', pants: '#263238', p: 0.5 }, { coat: '#a1887f', pants: '#4e342e', p: 0.5 }] })
  }
}

// Pasillos que se juntan: cada pared de una boca (cid) que cae dentro del piso de OTRA boca se corta ahí (la franja azul
// también); así dos accesos que se encuentran quedan en un solo espacio, sin paredes cruzadas
// Carteles colgados (30/12 "en el subte hay mucho cartel flotante"): todo cartel o tablero del subte con techo encima
// (losa de L.subBoxes a menos de 6 m) y que no está pegado a una pared lleva dos varillas hasta el techo y un caño
// arriba del cartel. Las caras dobles (dos carteles casi en el mismo lugar) comparten las varillas.
// Cartelería estilo subte de Buenos Aires (2/1/2027): todo cartel del subte con texto pasa a panel negro con letras
// blancas; las letras de línea sueltas (fondo del color de la línea) = círculo de color; "ANDÉN X → …" y
// "COMBINACIÓN LÍNEA X" llevan el círculo de la línea adelante. Los carteles de otras cosas no se tocan.
const LETTER_RE = /^[A-Z]$/
function baStyle(L, from) {
  // Color de cada letra de línea (de las letras sueltas y los "ANDÉN X" que traen el color de fondo)
  const col = {}
  for (let i = from; i < L.signs.length; i++) {
    const sg = L.signs[i]
    if (!sg || sg.euro || sg.text == null) continue
    const t = String(sg.text)
    if (LETTER_RE.test(t) && sg.bg) col[t] ||= sg.bg
    const m = t.match(/^(?:ANDÉN|[⇄↔] COMBINACIÓN LÍNEA) ([A-Z])\b/)
    if (m && sg.bg !== '#0b5aa8' && sg.bg !== '#14213d') col[m[1]] ||= sg.bg
  }
  for (let i = from; i < L.signs.length; i++) {
    const sg = L.signs[i]
    if (!sg || sg.euro || sg.text == null || sg.ba) continue
    const t = String(sg.text)
    if (LETTER_RE.test(t)) {
      sg.badges = [{ l: t, c: sg.bg }]
      sg.text = ''
    } else {
      const m = t.match(/^(ANDÉN|[⇄↔] COMBINACIÓN LÍNEA) ([A-Z])\b ?(.*)$/)
      if (m && sg.bg !== '#0b5aa8' && sg.bg !== '#14213d') {
        sg.badges = [{ l: m[2], c: sg.bg }]
        sg.text = m[1] === 'ANDÉN' ? ('ANDÉN ' + m[3]).trim() : 'COMBINACIÓN'
      } else {
        // "↑ LÍNEA A", "COMBINACIÓN ↑ LÍNEA B" → círculo + el resto; "A → DESTINO" → círculo + "→ DESTINO"
        const l = t.match(/^(.*?)\s*LÍNEA ([A-Z])\b\s*(.*)$/) || t.match(/^()([A-Z]) (→.*)$/)
        if (l && col[l[2]]) {
          sg.badges = [{ l: l[2], c: col[l[2]] }]
          const rest = (l[1] + ' ' + l[3]).trim()
          sg.text = /[A-ZÁÉÍÓÚ]/.test(rest) ? rest : (rest + ' LÍNEA ' + l[2]).trim()
        }
      }
    }
    sg.ba = true
    sg.bg = '#161718'
    sg.fg = '#ffffff'
  }
}

// Franja azul de los pasillos (2/1/2027, captura x30 "esas líneas azules siguen más allá de la pared"): cada franja
// (caja fina #0b5aa8 de 25 cm a 1 m del piso) se recorta a los tramos que tienen pared de azulejo detrás (a ≤ 0,35 m);
// lo que queda en el aire (bocas de pasillo, esquinas, paredes cortadas por carveJoined) se saca.
function trimBands(L, from) {
  const C = 8
  const G = new Map()
  const walls = []
  for (let i = from; i < L.subBoxes.length; i++) {
    const b = L.subBoxes[i]
    if (!b || b.color !== TILE || b.h < 2.5 || Math.min(b.w, b.d) > 0.5) continue
    walls.push(b)
    const r = Math.hypot(b.w, b.d) / 2
    for (let cx = Math.floor((b.x - r) / C); cx <= Math.floor((b.x + r) / C); cx++)
      for (let cz = Math.floor((b.z - r) / C); cz <= Math.floor((b.z + r) / C); cz++) {
        const k = cx * 100003 + cz
        if (!G.has(k)) G.set(k, [])
        G.get(k).push(b)
      }
  }
  const backed = (x, y, z) => {
    for (const b of G.get(Math.floor(x / C) * 100003 + Math.floor(z / C)) || []) {
      if (y < b.y || y > b.y + b.h) continue
      const c = Math.cos(b.ry || 0)
      const s = Math.sin(b.ry || 0)
      const dx = x - b.x
      const dz = z - b.z
      const lx = dx * c - dz * s
      const lz = dx * s + dz * c
      // a lo largo de la pared sin margen (si no, la franja asomaba en la punta); de espesor hasta 0,35 m
      const mw = b.w >= b.d ? 0.02 : 0.35
      const md = b.w >= b.d ? 0.35 : 0.02
      if (Math.abs(lx) <= b.w / 2 + mw && Math.abs(lz) <= b.d / 2 + md) return true
    }
    return false
  }
  const out = []
  for (let i = from; i < L.subBoxes.length; i++) {
    const b = L.subBoxes[i]
    if (!b || b.color !== '#0b5aa8' || Math.abs(b.h - 0.25) > 0.01 || Math.min(b.w, b.d) > 0.05) {
      out.push(b)
      continue
    }
    const alongW = b.w >= b.d
    const len = alongW ? b.w : b.d
    const c = Math.cos(b.ry || 0)
    const s = Math.sin(b.ry || 0)
    // eje local de la franja en el mundo (x local = (c, −s), z local = (s, c))
    const ax = alongW ? c : s
    const az = alongW ? -s : c
    const n = Math.max(2, Math.ceil(len / 0.25))
    let run = null
    const runs = []
    for (let k = 0; k <= n; k++) {
      const t = -len / 2 + (len * k) / n
      const ok = backed(b.x + ax * t, b.y + 0.12, b.z + az * t)
      if (ok && !run) run = [t, t]
      else if (ok) run[1] = t
      if ((!ok || k === n) && run) (runs.push(run), (run = null))
    }
    for (const [t0, t1] of runs) {
      const l = t1 - t0
      if (l < 0.3) continue
      const m = (t0 + t1) / 2
      out.push({ ...b, x: b.x + ax * m, z: b.z + az * m, ...(alongW ? { w: l } : { d: l }) })
    }
  }
  L.subBoxes.length = from
  for (const b of out) L.subBoxes.push(b)
  void walls
}

function hangSigns(L, sign0, board0) {
  const C = 8
  const G = new Map()
  for (const b of L.subBoxes) {
    if (b.h > 0.6 || Math.min(b.w, b.d) < 1.2 || b.rx) continue
    const r = Math.hypot(b.w, b.d) / 2
    for (let cx = Math.floor((b.x - r) / C); cx <= Math.floor((b.x + r) / C); cx++)
      for (let cz = Math.floor((b.z - r) / C); cz <= Math.floor((b.z + r) / C); cz++) {
        const k = cx * 100003 + cz
        if (!G.has(k)) G.set(k, [])
        G.get(k).push(b)
      }
  }
  const walls = []
  for (const b of L.subBoxes) if (b.h > 1.5 && Math.min(b.w, b.d) < 0.6) walls.push(b)
  const WG = new Map()
  for (const b of walls) {
    const r = Math.hypot(b.w, b.d) / 2
    for (let cx = Math.floor((b.x - r) / C); cx <= Math.floor((b.x + r) / C); cx++)
      for (let cz = Math.floor((b.z - r) / C); cz <= Math.floor((b.z + r) / C); cz++) {
        const k = cx * 100003 + cz
        if (!WG.has(k)) WG.set(k, [])
        WG.get(k).push(b)
      }
  }
  const inB = (b, x, z, pad = 0) => {
    const c = Math.cos(b.ry || 0), sn = Math.sin(b.ry || 0)
    const dx = x - b.x, dz = z - b.z
    const lx = dx * c - dz * sn, lz = dx * sn + dz * c
    return Math.abs(lx) <= b.w / 2 + pad && Math.abs(lz) <= b.d / 2 + pad
  }
  const ceilAt = (x, z, top) => {
    let best = Infinity
    for (const b of G.get(Math.floor(x / C) * 100003 + Math.floor(z / C)) || []) {
      if (b.y < top - 0.05 || b.y - top > 6 || b.y >= best) continue
      if (inB(b, x, z)) best = b.y
    }
    return best
  }
  const onWall = (x, z, y) => (WG.get(Math.floor(x / C) * 100003 + Math.floor(z / C)) || []).some((b) => y > b.y && y < b.y + b.h && inB(b, x, z, 0.12))
  const done = []
  const hang = (S) => {
    const top = S.y + S.h / 2
    if (onWall(S.x, S.z, S.y)) return
    if (done.some((o) => Math.abs(o.x - S.x) < 0.2 && Math.abs(o.z - S.z) < 0.2 && Math.abs(o.y - S.y) < 0.1)) return
    const ux = Math.cos(S.ry || 0), uz = -Math.sin(S.ry || 0) // ancho del cartel
    const e = Math.max(0.1, S.w / 2 - 0.25)
    const pts = [-e, e].map((t) => ({ x: S.x + ux * t, z: S.z + uz * t }))
    const ceil = Math.min(...pts.map((q) => ceilAt(q.x, q.z, top)))
    if (!isFinite(ceil) || ceil - top < 0.08) return
    done.push(S)
    for (const q of pts) L.subBoxes.push({ x: q.x, z: q.z, y: top, w: 0.035, d: 0.035, h: ceil - top, ry: S.ry || 0, color: '#8a9096' })
    L.subBoxes.push({ x: S.x, z: S.z, y: top, w: S.w * 0.96, d: 0.05, h: 0.05, ry: S.ry || 0, color: '#5f6368' })
  }
  for (let i = sign0; i < L.signs.length; i++) hang(L.signs[i])
  for (let i = board0; i < (L.boards || []).length; i++) if (L.boards[i].kind === 'subte') hang(L.boards[i])
}

function carveJoined(L) {
  const floors = L.walkFloors.filter((f) => f.cid)
  const inF = (f, x, z, m) => {
    const c = Math.cos(f.ry || 0), sn = Math.sin(f.ry || 0)
    const dx = x - f.x, dz = z - f.z
    return Math.abs(dx * c - dz * sn) < f.w / 2 - m && Math.abs(dx * sn + dz * c) < f.d / 2 - m
  }
  const out = []
  for (const b of L.subBoxes) {
    // Paredes altas sin dueño (costados de un vestíbulo) que cortan un pasillo de una boca a la altura del piso
    // (30/12, combinación: el pasillo a la otra línea cruzaba el vestíbulo de la primera y la pared lo cerraba) →
    // puerta: queda lo de abajo del piso y lo de arriba del dintel
    if (!b.cid && b.color === TILE && Math.min(b.w, b.d) <= 0.3 && b.h > 2.5) {
      const alongD = b.d >= b.w
      const len = alongD ? b.d : b.w
      const ux = alongD ? Math.sin(b.ry || 0) : Math.cos(b.ry || 0)
      const uz = alongD ? Math.cos(b.ry || 0) : -Math.sin(b.ry || 0)
      const fl = floors.filter((f) => f.y > b.y + 0.5 && f.y + 2.2 < b.y + b.h && Math.hypot(f.x - b.x, f.z - b.z) < (len + Math.max(f.w, f.d)) / 2 + 1)
      if (fl.length) {
        const n = Math.max(1, Math.round(len / 0.2))
        const cut = []
        for (let i = 0; i < n; i++) {
          const t = -len / 2 + (i + 0.5) * (len / n)
          cut.push(fl.find((f) => inF(f, b.x + ux * t, b.z + uz * t, 0.03)) || null)
        }
        if (cut.some(Boolean)) {
          let i = 0
          while (i < n) {
            let j = i
            while (j < n && cut[j] === cut[i]) j++
            const a = -len / 2 + (i * len) / n, c = -len / 2 + (j * len) / n
            const m = (a + c) / 2
            const piece = (y, h) => h > 0.02 && out.push({ ...b, x: b.x + ux * m, z: b.z + uz * m, y, h, ...(alongD ? { d: c - a } : { w: c - a }) })
            const f = cut[i]
            if (!f) piece(b.y, b.h)
            else {
              piece(b.y, f.y - 0.4 - b.y)
              piece(f.y + 3.0, b.y + b.h - f.y - 3.0)
            }
            i = j
          }
          continue
        }
      }
    }
    if (!b.cid || Math.min(b.w, b.d) > 0.3 || b.h < 0.2) {
      out.push(b)
      continue
    }
    const alongD = b.d >= b.w
    const len = alongD ? b.d : b.w
    const ux = alongD ? Math.sin(b.ry || 0) : Math.cos(b.ry || 0)
    const uz = alongD ? Math.cos(b.ry || 0) : -Math.sin(b.ry || 0)
    // (también pasillos de la misma boca: en una combinación el pasillo a una línea cruza el de la otra)
    const near = floors.filter((f) => Math.abs(f.y - b.y - 0.4) < 1.2 && Math.hypot(f.x - b.x, f.z - b.z) < (len + Math.max(f.w, f.d)) / 2 + 1)
    if (!near.length) {
      out.push(b)
      continue
    }
    const st = 0.2
    const n = Math.max(1, Math.round(len / st))
    const keep = []
    for (let i = 0; i < n; i++) {
      const t = -len / 2 + (i + 0.5) * (len / n)
      const x = b.x + ux * t, z = b.z + uz * t
      keep.push(!near.some((f) => inF(f, x, z, 0.03)))
    }
    if (keep.every(Boolean)) {
      out.push(b)
      continue
    }
    let i = 0
    while (i < n) {
      if (!keep[i]) {
        i++
        continue
      }
      let j = i
      while (j < n && keep[j]) j++
      const a = -len / 2 + (i * len) / n, c = -len / 2 + (j * len) / n
      const m = (a + c) / 2
      out.push({ ...b, x: b.x + ux * m, z: b.z + uz * m, ...(alongD ? { d: c - a } : { w: c - a }) })
      i = j
    }
  }
  // Franjas azules sin pared detrás (la pared se sacó porque los pasillos se juntan): se cortan donde no hay pared
  // a ≤ 0,3 m (si no, quedaban tiras azules cruzando el paso)
  const G = new Map()
  const key = (x, z) => Math.floor(x / 8) * 100003 + Math.floor(z / 8)
  const walls = out.filter((b) => b.color === TILE && Math.min(b.w, b.d) > 0.2 && Math.min(b.w, b.d) < 0.35 && b.h > 1)
  for (const w of walls) {
    const len = Math.max(w.w, w.d)
    for (let t = -len / 2; t <= len / 2 + 4; t += 4) {
      const ad = w.d >= w.w
      const x = w.x + (ad ? Math.sin(w.ry || 0) : Math.cos(w.ry || 0)) * Math.min(t, len / 2)
      const z = w.z + (ad ? Math.cos(w.ry || 0) : -Math.sin(w.ry || 0)) * Math.min(t, len / 2)
      const k = key(x, z)
      if (!G.has(k)) G.set(k, new Set())
      G.get(k).add(w)
    }
  }
  const hasWall = (x, z, y) => {
    for (let gx = -1; gx <= 1; gx++)
      for (let gz = -1; gz <= 1; gz++)
        for (const w of G.get(key(x + gx * 8, z + gz * 8)) || []) {
          if (y < w.y || y > w.y + w.h) continue
          const c = Math.cos(w.ry || 0), sn = Math.sin(w.ry || 0)
          const dx = x - w.x, dz = z - w.z
          if (Math.abs(dx * c - dz * sn) < w.w / 2 + 0.3 && Math.abs(dx * sn + dz * c) < w.d / 2 + 0.3) return true
        }
    return false
  }
  const out2 = []
  for (const b of out) {
    if (b.color !== '#0b5aa8' || Math.min(b.w, b.d) > 0.05 || b.h > 0.4) {
      out2.push(b)
      continue
    }
    const alongD = b.d >= b.w
    const len = alongD ? b.d : b.w
    const ux = alongD ? Math.sin(b.ry || 0) : Math.cos(b.ry || 0)
    const uz = alongD ? Math.cos(b.ry || 0) : -Math.sin(b.ry || 0)
    const n = Math.max(1, Math.round(len / 0.25))
    const keep = []
    for (let i = 0; i < n; i++) {
      const t = -len / 2 + (i + 0.5) * (len / n)
      keep.push(hasWall(b.x + ux * t, b.z + uz * t, b.y + b.h / 2))
    }
    let i = 0
    while (i < n) {
      if (!keep[i]) {
        i++
        continue
      }
      let j = i
      while (j < n && keep[j]) j++
      const a = -len / 2 + (i * len) / n, c = -len / 2 + (j * len) / n
      const m = (a + c) / 2
      out2.push({ ...b, x: b.x + ux * m, z: b.z + uz * m, ...(alongD ? { d: c - a } : { w: c - a }) })
      i = j
    }
  }
  // Techos/losas que pisan el hueco de la escalera de una boca (30/12, Revoluční 7: el techo del vestíbulo de la línea
  // quedaba debajo de la escalera de la calle y a mitad de bajada se chocaba la cabeza): se cortan en tiras de 1 m y
  // se saca lo que cae en el hueco (+0,3 m)
  const holes = L.walkHoles || []
  const inH = (h, x, z) => {
    const c = Math.cos(h.ry || 0), sn = Math.sin(h.ry || 0)
    const dx = x - h.x, dz = z - h.z
    return Math.abs(dx * c - dz * sn) < h.w / 2 + 0.3 && Math.abs(dx * sn + dz * c) < h.d / 2 + 0.3
  }
  const out3 = []
  for (const b of out2) {
    // losas, y paredes de pasillos/vestíbulos (con su franja azul) que no son las de la propia escalera (esas llegan
    // hasta la vereda)
    const slab = b.h <= 0.5 && Math.min(b.w, b.d) > 2.5
    const wall = (b.color === TILE || b.color === '#0b5aa8') && Math.min(b.w, b.d) <= 0.3
    const hs = slab || wall ? holes.filter((h) => b.y < h.y1 && (slab || b.y + b.h < h.y1 - 1) && Math.hypot(h.x - b.x, h.z - b.z) < (Math.hypot(b.w, b.d) + Math.hypot(h.w, h.d)) / 2 + 1) : []
    if (!hs.length) {
      out3.push(b)
      continue
    }
    const c = Math.cos(b.ry || 0), sn = Math.sin(b.ry || 0)
    const P = (u, v) => ({ x: b.x + u * c + v * sn, z: b.z - u * sn + v * c })
    const nv = Math.max(1, Math.ceil(b.d / (slab ? 1 : 0.5))), nu = Math.max(1, Math.ceil(b.w / 0.5))
    let any = false
    const rows = []
    for (let j = 0; j < nv; j++) {
      const v = -b.d / 2 + (j + 0.5) * (b.d / nv)
      const keep = []
      for (let i = 0; i < nu; i++) {
        const u = -b.w / 2 + (i + 0.5) * (b.w / nu)
        const q = P(u, v)
        const k = !hs.some((h) => inH(h, q.x, q.z))
        if (!k) any = true
        keep.push(k)
      }
      rows.push({ v, keep })
    }
    if (!any) {
      out3.push(b)
      continue
    }
    for (const { v, keep } of rows) {
      let i = 0
      while (i < nu) {
        if (!keep[i]) { i++; continue }
        let j = i
        while (j < nu && keep[j]) j++
        const u0 = -b.w / 2 + (i * b.w) / nu, u1 = -b.w / 2 + (j * b.w) / nu
        const q = P((u0 + u1) / 2, v)
        out3.push({ ...b, x: q.x, z: q.z, w: u1 - u0, d: b.d / nv + 0.01 })
        i = j
      }
    }
  }
  L.subBoxes = out3
}

// Túnel: piso, paredes, bóveda, vías dobles y luces, salvo en los andenes (los dibuja la estación)
function tunnel(L, pts, inSt, color, g0, style = 'setenta') {
  for (let i = 0; i < pts.length - 1; i++) {
    const A = pts[i]
    const B = pts[i + 1]
    const dx = B.x - A.x
    const dz = B.z - A.z
    const dl = Math.hypot(dx, dz) || 1
    const ry = Math.atan2(dx, dz)
    const rx = -Math.atan2(B.y - A.y, dl)
    const len = Math.hypot(dl, B.y - A.y) + 0.05
    const rxv = dz / dl
    const rzv = -dx / dl
    const my = (A.y + B.y) / 2
    const at = (u) => ({ x: (A.x + B.x) / 2 + rxv * u, z: (A.z + B.z) / 2 + rzv * u })
    const P = (u, y, w, h, c, list = L.subBoxes) => list.push({ ...at(u), y: my + y, w, d: len, h, ry, rx, color: c })
    for (const tk of [-SUBTE.OFF, SUBTE.OFF]) {
      for (const g of [-0.72, 0.72]) P(tk + g, 0, 0.08, 0.16, '#8e9297')
      P(tk, -0.02, 2.4, 0.03, '#55524d')
    }
    if (inSt[i]) continue
    // Cerca de la superficie (rampa al taller): trinchera abierta = muros hasta el suelo, sin techo, y el terreno se
    // recorta encima
    const gM = g0 ? g0((A.x + B.x) / 2, (A.z + B.z) / 2) : 1e9
    if (my + 6.8 > gM) {
      P(0, -0.5, 10.2, 0.5, '#3e3d3b')
      const wh = Math.max(0.9, gM - my + 1.0)
      for (const sd of [-1, 1]) {
        P(sd * 5.1, -0.5, 0.28, wh + 0.5, CONC)
        P(sd * 5.1, wh - 0.05, 0.4, 0.12, '#8a8781')
      }
      if (gM > my - 0.3) L.cuts.push({ ...at(0), w: 10.8, d: len + 0.3, ry })
      if (i % 4 === 0) for (const sd of [-1, 1]) L.lamps.push({ ...at(sd * 5.3), y: my + wh + 0.3 - 5.85, bare: true })
      continue
    }
    // Estilo del túnel (2/1/2027, "2 o 3 estilos para elegir al hacer el túnel" + "mejor luminaria"): lines[id].style
    P(0, -0.5, 10.2, 0.5, '#3e3d3b')
    const Lt = (u, y, w, h) => L.lightBoxes.push({ ...at(u), y: my + y, w, d: len * 0.96, h, ry, rx })
    if (style === 'historico') {
      // Azulejo blanco con zócalo oscuro, guarda del color de la línea, bóveda de ladrillo y faroles colgantes
      for (const sd of [-1, 1]) {
        P(sd * 5.1, -0.5, 0.28, 6.9, '#ece7da')
        P(sd * 4.95, -0.02, 0.04, 0.9, '#3b3f3a')
        P(sd * 4.95, 2.1, 0.04, 0.32, color)
        P(sd * 4.95, 2.5, 0.04, 0.06, '#c9a24a')
        P(sd * 4.3, 5.35, 1.4, 0.35, '#9a6f55')
      }
      P(0, 6.0, 10.5, 0.4, '#8a6150')
      if (i % 2 === 0) for (const sd of [-1, 1]) {
        P(sd * 2.6, 4.9, 0.04, 1.1, '#1f1f1f')
        L.lamps.push({ ...at(sd * 2.6), y: my + 4.55 - 5.85, bare: true })
      }
    } else if (style === 'moderno') {
      // Paneles claros, cielorraso liso, LED lineal continuo arriba y al pie de las paredes, filete del color de la línea
      for (const sd of [-1, 1]) {
        P(sd * 5.1, -0.5, 0.28, 6.9, '#d9dde0')
        P(sd * 4.95, 3.1, 0.04, 0.12, color)
        Lt(sd * 4.93, 0.35, 0.03, 0.05)
        Lt(sd * 4.93, 5.3, 0.05, 0.1)
      }
      P(0, 6.0, 10.5, 0.4, '#c8ccd0')
      Lt(0, 5.96, 0.35, 0.04)
    } else {
      // Años 70: hormigón con costillas, franja ancha del color de la línea y tubos fluorescentes corridos
      for (const sd of [-1, 1]) {
        P(sd * 5.1, -0.5, 0.28, 6.9, CONC)
        P(sd * 4.9, 3.5, 0.14, 0.14, '#2b2a28')
        P(sd * 4.95, 1.0, 0.04, 0.55, color)
        Lt(sd * 4.9, 4.2, 0.08, 0.08)
      }
      P(0, 6.0, 10.5, 0.4, '#6d6a65')
      if (i % 2 === 0) for (const sd of [-1, 1]) P(sd * 4.75, -0.5, 0.5, 6.9, '#8f8b84')
    }
    // Faldones de calles: el túnel en lomas puede quedar arriba de BASE_Y
    if (my + 6.4 > BASE_Y - 0.3) L.subteZones.push({ ...at(0), c: Math.cos(ry), s: Math.sin(ry), hw: 5.6, hd: len / 2 + 0.3, y0: my - 1, y1: my + 6.6 })
  }
  void color
}
