import { heightAt } from './model'
import { BASE_Y, WATER_Y } from './constants'
import { lineColor } from './transit'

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

export const SUBTE = { HALF: 56, TAIL: 75, OFF: 2.0, COVER: 9.4, GRADE: 0.035, STEP: 4 }
export const lineLetter = (num) => String.fromCharCode(65 + ((Math.max(1, num) - 1) % 26))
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

function frame(C, t) {
  const r = { x: t.z, z: -t.x }
  const ry = Math.atan2(t.x, t.z)
  return { C, t, r, ry, W: (u, v) => ({ x: C.x + r.x * u + t.x * v, z: C.z + r.z * u + t.z * v }) }
}

export function buildSubte(doc, L, { roadNear, placeFrame }) {
  const P = doc.places || {}
  L.lightBoxes ||= []
  L.subBoxes ||= []
  L.walkFloors ||= []
  L.walkHoles ||= []
  L.subteZones = []
  L.subteRoutes = []
  L.subteStops = []
  const g0 = (x, z) => heightAt(doc.terrain, x, z)
  const box = (F, u, v, w, d, y, h, color, list = L.subBoxes) => list.push({ ...F.W(u, v), y, w, d, h, ry: F.ry, color })
  const light = (F, u, v, w, d, y, h = 0.07) => L.lightBoxes.push({ ...F.W(u, v), y, w, d, h, ry: F.ry })
  const floor = (F, u, v, w, d, y) => L.walkFloors.push({ ...F.W(u, v), w, d, ry: F.ry, y })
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
  for (const [lid, l] of lines) {
    const ids = (l.stations || []).filter((s, i, a) => ST[s] && a[i - 1] !== s)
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
      const C = { x: base[i].Q.x + t.x * sg * (mL / 2 + 6.5), z: base[i].Q.z + t.z * sg * (mL / 2 + 6.5) }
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
    line(at(0, -st[0].h - SUBTE.TAIL), at(0, -st[0].h))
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
    line(at(n - 1, st[n - 1].h), at(n - 1, st[n - 1].h + SUBTE.TAIL))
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
    pts.forEach((q, i) => (q.y = y[i]))
    L.trainNet.tracks.push({ key: 'sb:' + lid, a: 'sbn:' + lid + ':a', b: 'sbn:' + lid + ':b', pts, off: SUBTE.OFF, cuts: [0, 0], subte: true })
    L.subteRoutes.push({ id: lid, num: l.num, color, pts })
    const inSt = new Uint8Array(pts.length)
    for (const [a, b] of ranges) for (let i = a; i < b; i++) inSt[i] = 1
    tunnel(L, pts, inSt, color)
    st.forEach((q, i) => {
      const F = frame(q.C, q.t)
      const yR = y[ranges[i][0]]
      q.s.lines.push({ F, yR, h: q.h, color, num: l.num, sg: q.sg, gS: q.gS, dirs: [S[0].p.name || 'Cabecera', S[n - 1].p.name || 'Cabecera'] })
      L.subteStops.push({ id: q.s.id, x: q.C.x, z: q.C.z, name: q.s.p.name, sub: true })
    })
  }

  // Estaciones sin línea todavía: se ven igual (andén a lo largo de la calle, nivel 1)
  for (const s of Object.values(ST)) {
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
  // Pisos de baldosas del vestíbulo y pasillos: con el material de la ciudad (dibuja las baldosas)
  L.boxes.push(...L.subBoxes.filter((b) => b.color === '#d9d3c7'))
  L.subBoxes = L.subBoxes.filter((b) => b.color !== '#d9d3c7')

  function stationDraw(s) {
    const p = s.p
    const T = s.T
    const w = s.w
    const yM = Math.min(p.y, ...s.lines.map((q) => q.gS)) - 7
    const name = (p.name || 'Estación').toUpperCase()
    // --- Boca en la vereda: hueco con escalera que baja a lo largo de la vereda (x local), baranda y carteles
    const rise = p.y - yM
    const N1 = Math.max(8, Math.ceil(rise / 0.18))
    const run1 = w - 0.6
    const tr = run1 / N1
    const r1 = rise / N1
    for (let i = 0; i < N1; i++) {
      const top = p.y - (i + 1) * r1
      const lx = w / 2 - 0.3 - tr * (i + 0.5)
      L.subBoxes.push(T.box(lx, 0, tr + 0.02, 2.0, top - r1 - 0.25, r1 + 0.25, '#9e9a92'))
      L.subBoxes.push(T.box(lx + tr / 2 - 0.05, 0, 0.08, 2.0, top, 0.012, '#e0b630'))
      L.walkFloors.push({ ...T.W(lx, 0), w: tr, d: 2.0, ry: p.ry || 0, y: top })
    }
    // Paredes del hueco, tapa de granito y baranda (abierta del lado de arriba de la escalera)
    for (const sd of [-1, 1]) {
      L.subBoxes.push(T.box(0, sd * 1.14, run1, 0.28, yM - 0.4, rise + 0.38, TILE))
      L.subBoxes.push(T.box(0, sd * 1.18, run1 + 0.4, 0.4, p.y - 0.02, 0.14, '#8d8a84'))
      for (let x = -run1 / 2; x <= run1 / 2 + 0.01; x += run1 / Math.round(run1 / 1.6)) L.subBoxes.push(T.box(x, sd * 1.2, 0.06, 0.06, p.y + 0.12, 0.95, '#23362c'))
      L.subBoxes.push(T.box(0, sd * 1.2, run1 + 0.06, 0.07, p.y + 1.05, 0.06, '#23362c'))
      L.subBoxes.push(T.box(0, sd * 1.2, run1, 0.03, p.y + 0.35, 0.03, '#23362c'))
      for (let x = -run1 / 2 + 1.5; x < run1 / 2; x += 3) L.lightBoxes.push({ ...T.W(x, sd * 0.99), y: p.y - rise * ((run1 / 2 - x) / run1) + 1.6 - 0.2, w: 0.8, d: 0.06, h: 0.12, ry: p.ry || 0 })
    }
    L.subBoxes.push(T.box(-run1 / 2 - 0.05, 0, 0.28, 2.3, yM + 3.4, rise - 3.4 - 0.02, TILE))
    L.subBoxes.push(T.box(-run1 / 2 - 0.05, 0, 0.4, 2.6, p.y - 0.02, 0.14, '#8d8a84'))
    for (const z of [-0.6, 0, 0.6]) L.subBoxes.push(T.box(-run1 / 2 - 0.05, z, 0.06, 0.06, p.y + 0.12, 0.95, '#23362c'))
    L.subBoxes.push(T.box(-run1 / 2 - 0.05, 0, 0.07, 2.46, p.y + 1.05, 0.06, '#23362c'))
    // Tótem con el logo, las letras de las líneas y el nombre
    const tx = w / 2 + 0.55
    L.subBoxes.push(T.box(tx, -1.0, 0.12, 0.12, p.y, 3.4, '#2b2f33'))
    L.signs.push({ ...T.W(tx, -1.0), y: p.y + 3.1, ry: (p.ry || 0) + Math.PI / 2, w: 1.1, h: 0.8, text: 'SUBTE', bg: '#0b5aa8', fg: '#ffffff' })
    L.signs.push({ ...T.W(tx, -1.0), y: p.y + 3.1, ry: (p.ry || 0) - Math.PI / 2, w: 1.1, h: 0.8, text: 'SUBTE', bg: '#0b5aa8', fg: '#ffffff' })
    s.lines.forEach((q, i) => {
      if (q.bare) return
      for (const f of [1, -1]) L.signs.push({ ...T.W(tx + f * 0.07, -1.0), y: p.y + 2.35 - i * 0.62, ry: (p.ry || 0) + (f * Math.PI) / 2, w: 0.55, h: 0.55, text: lineLetter(q.num), bg: q.color, fg: '#ffffff' })
    })
    L.signs.push({ ...T.W(0, 1.24), y: p.y + 0.72, ry: p.ry || 0, w: Math.min(run1 - 1, 2 + name.length * 0.3), h: 0.42, text: name, bg: '#0b5aa8', fg: '#ffffff' })
    L.signs.push({ ...T.W(0, -1.24), y: p.y + 0.72, ry: (p.ry || 0) + Math.PI, w: Math.min(run1 - 1, 2 + name.length * 0.3), h: 0.42, text: name, bg: '#0b5aa8', fg: '#ffffff' })
    L.lamps.push({ ...T.W(tx, -1.0), y: p.y + 3.7 - 5.85, bare: true })
    // Hueco en el terreno y en la vereda; por acá no se pisa la vereda de arriba
    L.cuts.push({ ...T.W(0, 0), w: run1, d: 2.3, ry: p.ry || 0 })
    L.subteZones.push({ ...T.W(0, 0), c: Math.cos(p.ry || 0), s: Math.sin(p.ry || 0), hw: run1 / 2, hd: 1.15, y0: yM - 1, y1: p.y + 0.4 })
    L.walkHoles.push({ ...T.W(0, 0), w: run1, d: 2.3, ry: p.ry || 0, y1: p.y + 0.3 })
    // Ascensor de la calle: cabina vidriada al pie de la escalera, baja al descanso
    const ax = -w / 2 - 1.7
    L.glass.push(T.box(ax, 0, 1.8, 1.8, p.y, 2.6, '#ffffff'))
    L.subBoxes.push(T.box(ax, 0, 2.0, 2.0, p.y + 2.6, 0.18, '#2b2f33'))
    L.subBoxes.push(T.box(ax, 0.92, 1.0, 0.05, p.y, 2.2, '#9aa3aa'))
    L.signs.push({ ...T.W(ax, 1.02), y: p.y + 2.35, ry: p.ry || 0, w: 1.2, h: 0.3, text: 'ASCENSOR', bg: '#0b5aa8', fg: '#ffffff' })
    L.glass.push(T.box(ax, 0, 1.8, 1.8, yM, p.y - yM, '#ffffff'))
    // --- Descanso de abajo (bajo la vereda) y pasillos a cada vestíbulo
    const lx0 = -w / 2 - 3.6
    const lx1 = -run1 / 2
    const lc = (lx0 + lx1) / 2
    L.subBoxes.push(T.box(lc, 0, lx1 - lx0, 4.2, yM - 0.4, 0.4, '#d9d3c7'))
    L.subBoxes.push(T.box(lc, 0, lx1 - lx0 + 0.3, 4.5, yM + 3.0, 0.4, '#eeebe4'))
    L.walkFloors.push({ ...T.W(lc, 0), w: lx1 - lx0, d: 4.2, ry: p.ry || 0, y: yM })
    L.lightBoxes.push({ ...T.W(lc, 0), y: yM + 2.92, w: 2.4, d: 0.3, h: 0.07, ry: p.ry || 0 })
    L.subteZones.push({ ...T.W(lc, 0), c: Math.cos(p.ry || 0), s: Math.sin(p.ry || 0), hw: (lx1 - lx0) / 2 + 0.3, hd: 2.4, y0: yM - 1, y1: yM + 3.8 })
    // Rectángulo del descanso en el mundo: paredes con un hueco por cada pasillo
    const Ls = [T.W(lx0, -2.1), T.W(lx0, 2.1), T.W(lx1, 2.1), T.W(lx1, -2.1)]
    const exits = []
    for (const q of s.lines) {
      const F = q.F
      // Pasillo en L: sale del descanso de costado (perpendicular a la vía) hasta el eje y sigue derecho al vestíbulo
      const vP = (s.Lp.x - F.C.x) * F.t.x + (s.Lp.z - F.C.z) * F.t.z
      const uL = (s.Lp.x - F.C.x) * F.r.x + (s.Lp.z - F.C.z) * F.r.z
      // Si la línea pasa justo por debajo del descanso (calle angosta / boca sobre el eje), el pasillo sale derecho
      // hacia el vestíbulo (29/12: el descanso quedaba cerrado y no se podía bajar)
      const K = Math.abs(uL) > 2.64 ? F.W(0, vP) : F.W(uL, vP + q.sg * 6)
      const hit = rectExit(Ls, s.Lp, K)
      exits.push(hit)
      const vEnd = -q.sg * (mlOf(q, yM) / 2)
      const P = hit ? hit.P : s.Lp
      const vH = (P.x - F.C.x) * F.t.x + (P.z - F.C.z) * F.t.z
      // Si la salida ya cae en el vestíbulo (boca encima de su punta), no hace falta pasillo
      if (Math.abs(uL) > 2.64 || q.sg * (vH - vEnd) < -0.3) corridor(F, P, vEnd, yM)
    }
    // Paredes del descanso (3 lados cerrados), con los huecos de los pasillos
    const sideIds = [0, 1, 3]
    ;[[Ls[0], Ls[1]], [Ls[1], Ls[2]], [Ls[3], Ls[0]]].forEach(([A, B], si) => {
      const gaps = exits.filter((e) => e && e.side === sideIds[si]).map((e) => e.u)
      wallLine(A, B, yM - 0.4, 3.8, gaps, 4.0)
    })
    // Costado de la escalera: tramos a los lados del hueco (|z| de 1,15 a 2,1)
    for (const sd of [-1, 1]) wallLine(T.W(lx1, sd * 1.15), T.W(lx1, sd * 2.1), yM - 0.4, 3.8, [], 0)
    // Cada línea: vestíbulo y andenes
    for (const q of s.lines) platformLevel(q, yM, name)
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
      L.subBoxes.push({ x: A.x + (B.x - A.x) * m, z: A.z + (B.z - A.z) * m, y: y0, w: 0.28, d: b - a, h, ry, color: TILE })
    }
    for (const [a, b] of cuts) {
      piece(at0, Math.max(at0, a))
      at0 = Math.max(at0, b)
    }
    piece(at0, len)
  }
  // Pasillo en L en el marco F de la línea: tramo 1 a lo ancho (u) de P hasta el eje, tramo 2 a lo largo (v) hasta la
  // punta del vestíbulo (vEnd). Paredes de la esquina cerradas por afuera.
  function corridor(F, P, vEnd, yM) {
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
      wallU(vP - sg * H, uP, -sP * H)
      wallU(vP + sg * H, uP, sP * H)
      wallV(-sP * H, vP - sg * H, vP)
      for (let u = uP - sP * 1.5; u * sP > 1; u -= sP * 4) light(F, u, vP, 2.4, 0.3, yM + 2.93)
    }
    // Tramo 2 (a lo largo)
    const v0 = Math.abs(uP) > H + 0.5 ? vP + sg * H : vP
    piece(-H + 0.14, H - 0.14, v0, vEnd)
    wallV(sP * H, v0, vEnd)
    wallV(-sP * H, Math.abs(uP) > H + 0.5 ? vP : vP, vEnd)
    for (let v = v0 + sg * 1.5; (vEnd - v) * sg > 0.5; v += sg * 4) light(F, 0, v, 0.3, 2.4, yM + 2.93)
    sign(F, 0, vEnd - sg * 1.2, yM + 2.5, sg > 0 ? 't' : '-t', 3.2, 0.5, 'SUBTE ↓', '#0b5aa8')
  }

  // Vestíbulo + andenes de una línea en una estación
  function platformLevel(q, yM, name) {
    const { F, yR, h, color, sg } = q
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
      const dir = sd < 0 ? q.dirs[1] : q.dirs[0]
      if (dir) for (const v of [-h * 0.55, h * 0.6]) for (const f of ['t', '-t']) sign(F, sd * (PLAT_IN + 2.4), v + (f === 't' ? 0.03 : -0.03), yR + TOP - 1.0, f, 3.6, 0.5, `${lineLetter(q.num)} → ${dir.toUpperCase()}`, color)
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
      box(F, sd * (WALL + 0.14), 0, 0.28, mL, yR + TOP, yM + 3.4 - (yR + TOP), TILE)
      for (let v = -mL / 2 + 2; v < mL / 2 - 1; v += 6) if (v < vA - 1 || v > vB + 1) light(F, sd * 6.6, v, 0.35, 4.2, yM - 0.47)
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
          box(F, u, -run / 2 - 0.6, ww, 1.2, yP, 0.08, '#8d9196')
          box(F, u, run / 2 + 0.6, ww, 1.2, yM, 0.08, '#8d9196')
          slope(F, u, -run / 2, yP - 0.75, run / 2, yM - 0.75, ww + 0.3, 0.75, '#5b6168')
          slope(F, u, -run / 2, yP, run / 2, yM, ww, 0.06, '#9aa0a6')
          for (const e of [-1, 1]) {
            slope(F, u + e * (ww / 2 + 0.05), -run / 2 - 0.6, yP + 0.08, run / 2 + 0.6, yM + 0.08, 0.05, 0.9, '#ffffff', L.glass)
            slope(F, u + e * (ww / 2 + 0.05), -run / 2 - 0.6, yP + 0.98, run / 2 + 0.6, yM + 0.98, 0.08, 0.07, '#1b1d20')
          }
          const n = Math.ceil(rise / 0.2)
          for (let i = 0; i < n; i++) floor(F, u, -run / 2 + (run * (i + 0.5)) / n, ww, run / n, yP + (rise * (i + 1)) / n)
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
      L.glass.push({ ...F.W(sd * 8.8, vA + 1.2), y: yP, w: 1.9, d: 1.9, h: yM + 2.6 - yP, ry: F.ry, color: '#ffffff' })
      box(F, sd * 8.8, vA + 1.2, 1.7, 1.7, yP + 0.05, 2.3, '#b0b7bd')
      box(F, sd * 8.8, vA + 1.2, 2.0, 2.0, yM + 2.6, 0.15, '#2b2f33')
      sign(F, sd * 8.8, vA + 0.2, yM + 2.25, '-t', 1.2, 0.28, 'ASCENSOR', '#0b5aa8')
      // Cartel sobre las escaleras
      const dir = sd < 0 ? q.dirs[1] : q.dirs[0]
      for (const f of ['t', '-t']) sign(F, sd * 7.3, vB + 1.2 + (f === 't' ? 0.03 : -0.03), yM + 2.55, f, 4.2, 0.55, dir ? `ANDÉN ${lineLetter(q.num)} → ${dir.toUpperCase()}` : 'ANDENES', color)
    }
    box(F, 0, 0, 2 * WALL + 0.56, mL, yM + 3.4, 0.4, '#eeebe4')
    for (let v = -mL / 2 + 2; v < mL / 2 - 1; v += 4) for (const u of [-6.5, 0, 6.5]) light(F, u, v, 0.4, 2.6, yM + 3.33)
    // Puntas del vestíbulo: abajo hasta el techo del andén; arriba con la puerta del pasillo en la de entrada
    for (const e of [-1, 1]) {
      const v = e * (mL / 2 + 0.14)
      if (yM - 0.4 - (yR + TOP) > 0.05) box(F, 0, v, 2 * WALL + 0.56, 0.28, yR + TOP, yM - 0.4 - (yR + TOP), TILE)
      if (e === -sg) {
        for (const sd of [-1, 1]) box(F, sd * (2.0 + WALL + 0.28) / 2, v, WALL + 0.28 - 2.0, 0.28, yM - 0.4, 3.8, TILE)
        sign(F, 0, e * (mL / 2 - 0.02), yM + 3.0, e > 0 ? '-t' : 't', 5, 0.55, name, '#14213d')
      } else box(F, 0, v, 2 * WALL + 0.56, 0.28, yM - 0.4, 3.8, TILE)
    }
    // Molinetes: fila de punta a punta cerca de la entrada, con pasos de 0,7 m; máquinas de carga
    const vt = -sg * (mL / 2 - 2)
    // Paso de 1,4 m: entra una persona entre molinete y molinete (con 1,15 no se podía pasar caminando)
    for (let u = -WALL + 0.5; u <= WALL - 0.4; u += 1.4) {
      box(F, u, vt, 0.32, 1.1, yM, 1.0, '#b9bec4')
      box(F, u + 0.3, vt + 0.1, 0.5, 0.05, yM + 0.85, 0.05, '#2b2f33')
    }
    for (const sd of [-1, 1]) {
      box(F, sd * (WALL - 0.4), vt - sg * 1.2, 0.6, 0.9, yM, 1.7, '#0b5aa8')
      L.lightBoxes.push({ ...F.W(sd * (WALL - 0.71), vt - sg * 1.2), y: yM + 1.1, w: 0.02, d: 0.5, h: 0.35, ry: F.ry })
    }
    for (const f of ['t', '-t']) sign(F, 0, vt + (f === 't' ? 0.03 : -0.03), yM + 2.6, f, 3.2, 0.5, 'ANDENES ↓', '#0b5aa8')
    zone(F, 0, 0, 2 * WALL + 1, mL + 1, yM - 1, yM + 3.9)
    L.crowdAreas.push({ ...F.W(0, 0), w: 8, d: mL - 8, ry: F.ry, y: yM, n: 6, looks: [{ coat: '#455a64', pants: '#263238', p: 0.5 }, { coat: '#a1887f', pants: '#4e342e', p: 0.5 }] })
  }
}

// Túnel: piso, paredes, bóveda, vías dobles y luces, salvo en los andenes (los dibuja la estación)
function tunnel(L, pts, inSt, color) {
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
    P(0, -0.5, 10.2, 0.5, '#3e3d3b')
    for (const sd of [-1, 1]) {
      P(sd * 5.1, -0.5, 0.28, 6.9, CONC)
      P(sd * 4.9, 3.5, 0.14, 0.14, '#2b2a28')
    }
    P(0, 6.0, 10.5, 0.4, '#6d6a65')
    if (i % 3 === 0) {
      const sd = (i / 3) % 2 ? 1 : -1
      L.lightBoxes.push({ ...at(sd * 4.93), y: my + 4.6, w: 0.1, d: 1.1, h: 0.12, ry })
    }
    // Faldones de calles: el túnel en lomas puede quedar arriba de BASE_Y
    if (my + 6.4 > BASE_Y - 0.3) L.subteZones.push({ ...at(0), c: Math.cos(ry), s: Math.sin(ry), hw: 5.6, hd: len / 2 + 0.3, y0: my - 1, y1: my + 6.6 })
  }
  void color
}
