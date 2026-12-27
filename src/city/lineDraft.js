import { useSyncExternalStore } from 'react'
import { tracksPath } from './model'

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
    const p = tracksPath(doc, kind, stops[i - 1], stops[i])
    if (!p) broken = true
    else for (const k of p) if (keys[keys.length - 1] !== k) keys.push(k)
  }
  return { keys, broken }
}
