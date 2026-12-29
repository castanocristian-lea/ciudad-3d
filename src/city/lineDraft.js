import { useSyncExternalStore } from 'react'
import { tracksPath, deriveEdges } from './model'

// Borrador de la línea que se está armando (Transporte › Líneas): lo comparten el panel y el Editor (clics en el mapa)
let state = { kind: 'tren', stops: [], editing: null, show: null }
const subs = new Set()
export const lineDraft = {
  get: () => state,
  set(p) {
    state = { ...state, ...p }
    subs.forEach((f) => f())
  },
  sub(f) {
    subs.add(f)
    return () => subs.delete(f)
  },
}
export const useLineDraft = () => useSyncExternalStore(lineDraft.sub, lineDraft.get)

// Cuadras del recorrido uniendo cada punto con el siguiente por las vías; broken = tramo sin camino
export function draftKeys(doc, kind, stops) {
  const keys = []
  let broken = false
  for (let i = 1; i < stops.length; i++) {
    // Dos puntos vecinos de una cuadra: esa cuadra (al editar una línea que ya existe, el recorrido queda igual)
    const k1 = stops[i - 1] + '|' + stops[i]
    const k2 = stops[i] + '|' + stops[i - 1]
    const direct = doc.streets?.[k1] || doc.lanes?.[k1] ? k1 : doc.streets?.[k2] || doc.lanes?.[k2] ? k2 : null
    if (direct) {
      if (keys[keys.length - 1] !== direct) keys.push(direct)
      continue
    }
    const p = tracksPath(doc, kind, stops[i - 1], stops[i])
    if (!p) broken = true
    else for (const k of p) if (keys[keys.length - 1] !== k) keys.push(k)
  }
  return { keys, broken }
}

// Puntos de una línea que ya existe, para editarla sin rehacerla (29/12): las puntas y cada esquina de 3+ cuadras por
// donde pasa (entre esas, el camino por las vías es único → se rearma igual)
export function lineWaypoints(doc, l) {
  if (!l) return []
  if (l.kind === 'subte') return [...(l.stations || [])]
  const keys = l.keys || []
  if (!keys.length) return []
  const sp = (k) => k.split('|')
  // Cadena de esquinas en orden; si la línea tiene un corte (cuadras que no se tocan), sigue desde la cuadra nueva
  const chain = []
  for (let i = 0; i < keys.length; i++) {
    const [x, y] = sp(keys[i])
    const last = chain[chain.length - 1]
    if (last === x) chain.push(y)
    else if (last === y) chain.push(x)
    else {
      // Orientación: la punta que toca la cuadra siguiente va al final
      const nx = i + 1 < keys.length ? sp(keys[i + 1]) : []
      if (nx.includes(x) && !nx.includes(y)) chain.push(y, x)
      else chain.push(x, y)
    }
  }
  const deg = {}
  for (const e of deriveEdges(doc).values()) for (const n of [e.a, e.b]) deg[n] = (deg[n] || 0) + 1
  const few = chain.filter((n, i) => i === 0 || i === chain.length - 1 || deg[n] >= 3 || n !== chain[i] || !keys.some((k) => sp(k).includes(chain[i - 1]) && sp(k).includes(n)) || !keys.some((k) => sp(k).includes(chain[i + 1]) && sp(k).includes(n))).filter((n, i, A) => A[i - 1] !== n)
  // Si con esos puntos el recorrido no sale igual (giros sin media vuelta, cortes), todos los de la línea
  const k = draftKeys(doc, l.kind || 'tranvia', few).keys
  if (k.length === keys.length && k.every((x) => keys.includes(x))) return few
  return chain.filter((n, i, A) => A[i - 1] !== n)
}

// Dónde va un punto nuevo en una línea que se edita: el lugar que menos alarga el recorrido (al principio, en el medio
// o al final)
export function insertStop(stops, id, posOf) {
  const P = posOf(id)
  if (!P || stops.length < 2) return [...stops, id]
  const d = (a, b) => (a && b ? Math.hypot(a.x - b.x, a.z - b.z) : 0)
  let best = stops.length
  let bc = d(posOf(stops[stops.length - 1]), P)
  const c0 = d(P, posOf(stops[0]))
  if (c0 < bc) (bc = c0), (best = 0)
  for (let i = 1; i < stops.length; i++) {
    const A = posOf(stops[i - 1])
    const B = posOf(stops[i])
    const c = d(A, P) + d(P, B) - d(A, B)
    if (c < bc) (bc = c), (best = i)
  }
  return [...stops.slice(0, best), id, ...stops.slice(best)]
}
