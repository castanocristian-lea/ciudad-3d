// Horarios de las líneas de tren y tranvía, armados solos con lógica (sin cargar nada a mano):
// - Paradas = estaciones de ese tipo junto al recorrido, en orden (rápido: solo centrales + cabeceras).
// - Tiempo entre paradas = acelerar, ir a velocidad de línea y frenar (mismos valores que la simulación) × un margen
//   por curvas y semáforos, más el tiempo parado en cada estación.
// - Frecuencia según la hora (pico mañana y tarde, día, temprano, noche) y el tipo de servicio; cada línea arranca
//   corrida unos minutos (no salen todas juntas) y la vuelta sale media frecuencia después.
import { linePath } from './model'

const SPEC = {
  tranvia: { v: 12, a: 1.1, b: 1.6, slow: 1.3, dwell: 15, near: 24, layover: 4 },
  rapido: { v: 36, a: 0.7, b: 0.9, slow: 1.1, dwell: 30, near: 140, layover: 8 },
  regional: { v: 28, a: 0.7, b: 0.9, slow: 1.1, dwell: 25, near: 140, layover: 8 },
  local: { v: 22, a: 0.7, b: 0.9, slow: 1.12, dwell: 25, near: 140, layover: 6 },
}
// Minutos entre salidas por franja: [desde hora, hasta hora, minutos]
const HEADWAYS = {
  tranvia: [[5, 7, 12], [7, 10, 6], [10, 17, 10], [17, 20, 6], [20, 22, 10], [22, 24.5, 15]],
  rapido: [[5.5, 7, 60], [7, 10, 30], [10, 17, 60], [17, 20, 30], [20, 23, 60]],
  regional: [[5, 7, 30], [7, 10, 20], [10, 17, 30], [17, 20, 20], [20, 24, 30]],
  local: [[5, 7, 20], [7, 10, 10], [10, 17, 15], [17, 20, 10], [20, 24, 20]],
  subte: [[5, 7, 6], [7, 10, 3], [10, 17, 4], [17, 20, 3], [20, 23.5, 6]],
}

function segTime(d, S) {
  // Trapecio de velocidad (o triángulo si el tramo es corto)
  const da = (S.v * S.v) / (2 * S.a)
  const db = (S.v * S.v) / (2 * S.b)
  const t = d >= da + db ? (d - da - db) / S.v + S.v / S.a + S.v / S.b : Math.sqrt((2 * d * (S.a + S.b)) / (S.a * S.b))
  return t * S.slow
}

export const hhmm = (min) => {
  const m = Math.round(min) % (24 * 60)
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0')
}

export function lineTimetable(doc, id) {
  const l = doc.lines?.[id]
  if (!l) return null
  const kind = l.kind || 'tranvia'
  if (kind !== 'tren' && kind !== 'tranvia') return null
  const type = kind === 'tren' ? l.type || 'local' : 'tranvia'
  const S = SPEC[type]
  const P = linePath(doc, l.keys)
  if (P.length < 2) return null
  const acc = [0]
  for (let i = 1; i < P.length; i++) acc.push(acc[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z))
  const total = acc[acc.length - 1]
  const project = (x, z) => {
    let best = null
    for (let i = 1; i < P.length; i++) {
      const A = P[i - 1]
      const B = P[i]
      const ex = B.x - A.x
      const ez = B.z - A.z
      const l2 = ex * ex + ez * ez || 1
      const u = Math.max(0, Math.min(1, ((x - A.x) * ex + (z - A.z) * ez) / l2))
      const d = Math.hypot(x - A.x - ex * u, z - A.z - ez * u)
      if (!best || d < best.d) best = { d, s: acc[i - 1] + Math.sqrt(l2) * u }
    }
    return best
  }
  // Estaciones junto al recorrido
  const lineNodes = new Set((l.keys || []).flatMap((k) => k.split('|')))
  let stops = []
  for (const [pid, p] of Object.entries(doc.places || {})) {
    if (p.type !== kind) continue
    const central = (p.variant || 'central') === 'central'
    if (kind === 'tranvia' && central) continue // cochera
    const q = project(p.x, p.z)
    const lim = kind === 'tren' ? (central ? S.near : 32) : S.near
    // Central: también si la línea toca una de sus entradas (p.net: garganta y vías de andén), aunque el edificio quede
    // a más de 140 m del recorrido (los andenes siguen 118 m detrás y la garganta más atrás)
    const touches = central && (p.net || []).some((n) => lineNodes.has(n))
    if (!q || (q.d > lim && !touches)) continue
    stops.push({ id: pid, name: p.name || (central ? 'Estación Central' : kind === 'tren' ? 'Estación' : 'Parada'), s: q.s, central })
  }
  stops.sort((a, b) => a.s - b.s)
  stops = stops.filter((st, i) => !i || st.s - stops[i - 1].s > 25)
  if (type === 'rapido' && new Set(stops.filter((st) => st.central).map((st) => st.name)).size >= 2) stops = stops.filter((st, i) => st.central || (l.stops || []).includes(st.id) || i === 0 || i === stops.length - 1)
  // Cabeceras sin estación: punta de la línea
  const lineName = (l.name || '').split(/\s+[–-]\s+/)
  if (!stops.length || stops[0].s > 80) stops.unshift({ name: lineName[0] && lineName.length > 1 ? lineName[0] : 'Cabecera', s: 0 })
  if (stops[stops.length - 1].s < total - 80) stops.push({ name: lineName.length > 1 ? lineName[lineName.length - 1] : 'Cabecera', s: total })
  // Minutos desde la cabecera para cada sentido
  const run = (list) => {
    const out = [0]
    let t = 0
    for (let i = 1; i < list.length; i++) {
      t += segTime(Math.abs(list[i].s - list[i - 1].s), S) + (i < list.length - 1 ? S.dwell : 0)
      out.push(t / 60)
    }
    return out
  }
  const ida = stops
  const vuelta = [...stops].reverse()
  const tIda = run(ida)
  const tVuelta = run(vuelta)
  const H = HEADWAYS[type]
  // Salidas de la cabecera durante el día (corrimiento por número de línea: no salen todas a la vez)
  const departures = (shift) => {
    const out = []
    for (const [h0, h1, hw] of H) {
      let m = h0 * 60 + ((l.num * 3 + shift) % hw)
      while (m < h1 * 60) {
        if (!out.length || m - out[out.length - 1] >= hw * 0.5) out.push(m)
        m += hw
      }
    }
    return out
  }
  const first = departures(0)
  // La vuelta: media frecuencia corrida, y nunca antes de que pueda llegar el primero
  const back = departures(Math.round(H[1][2] / 2))
  return {
    path: P,
    acc,
    stopS: stops.map((st) => st.s),
    kind,
    type,
    num: l.num,
    name: l.name || '',
    color: l.color,
    total,
    headways: H,
    dirs: [
      { from: ida[0].name, to: ida[ida.length - 1].name, stops: ida.map((s, i) => ({ name: s.name, t: tIda[i] })), deps: first, runMin: tIda[tIda.length - 1] },
      { from: vuelta[0].name, to: vuelta[vuelta.length - 1].name, stops: vuelta.map((s, i) => ({ name: s.name, t: tVuelta[i] })), deps: back, runMin: tVuelta[tVuelta.length - 1] },
    ],
    layover: S.layover,
  }
}

// Cuántos vehículos hacen falta para cumplir la frecuencia de pico (ida + vuelta + espera en cada cabecera)
export function fleetNeeded(tt) {
  const peak = Math.min(...tt.headways.map((h) => h[2]))
  const cycle = tt.dirs[0].runMin + tt.dirs[1].runMin + 2 * tt.layover
  return Math.max(1, Math.ceil(cycle / peak))
}

// Minutos entre salidas a esa hora del día (fuera de servicio: el de la última franja)
export function headwayAt(type, min) {
  const H = HEADWAYS[type] || HEADWAYS.local
  const h = ((min / 60) % 24 + 24) % 24
  for (const [h0, h1, hw] of H) if (h >= h0 && h < h1) return hw
  return H[H.length - 1][2]
}

// Segundos de viaje por la línea de s0 a s1 (con las paradas del medio)
function legTime(tt, a, b) {
  const S = SPEC[tt.type] || SPEC.local
  const lo = Math.min(a, b)
  const hi = Math.max(a, b)
  let t = segTime(hi - lo, S)
  for (const s of tt.stopS) if (s > lo + 5 && s < hi - 5) t += S.dwell
  return t
}

// ETA (segundos) de un vehículo en sv (sobre el recorrido) que va en sentido dir (+1 hacia el final) hasta la
// estación en sst; si ya la pasó, va hasta la cabecera, espera y vuelve. Devuelve también el destino que muestra.
export function etaOf(tt, sv, dir, sst) {
  const S = SPEC[tt.type] || SPEC.local
  const lay = S.layover * 60
  const end = dir > 0 ? tt.total : 0
  if ((dir > 0 && sst >= sv - 3) || (dir < 0 && sst <= sv + 3)) return { t: legTime(tt, sv, sst), dir }
  return { t: legTime(tt, sv, end) + lay + legTime(tt, end, sst), dir: -dir }
}

// Posición de un punto sobre el recorrido (s y distancia)
export function onPath(tt, x, z) {
  const P = tt.path
  let best = null
  for (let i = 1; i < P.length; i++) {
    const A = P[i - 1]
    const B = P[i]
    const ex = B.x - A.x
    const ez = B.z - A.z
    const l2 = ex * ex + ez * ez || 1
    const u = Math.max(0, Math.min(1, ((x - A.x) * ex + (z - A.z) * ez) / l2))
    const d = Math.hypot(x - A.x - ex * u, z - A.z - ez * u)
    if (!best || d < best.d) best = { d, s: tt.acc[i - 1] + Math.sqrt(l2) * u }
  }
  return best
}
