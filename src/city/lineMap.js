// Plano de la línea en las paredes de trenes, subte y tranvías (30/12, "que en las paredes del subte diga qué línea es
// y el recorrido, en gris las estaciones que ya hizo y las otras que faltan en color"). App arma lineRoutes[id de
// línea] = { names (estaciones en orden de ida), color, label, kind } y el vehículo da { id, next, last } (próxima y
// última estación por la que pasó) → sentido, cuáles ya pasaron y la que viene (resaltada).
import { createElement as h, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { lineColor } from './transit'

export const lineRoutes = {}

// Estaciones de cada línea en orden (lineTimetable para trenes/tranvías; doc.lines[id].stations para el subte)
export function setLineRoutes(doc, lineTimetable) {
  for (const k of Object.keys(lineRoutes)) delete lineRoutes[k]
  for (const [id, l] of Object.entries(doc?.lines || {})) {
    let names = []
    if (l.kind === 'subte') names = (l.stations || []).map((pid) => doc.places?.[pid]?.name).filter(Boolean)
    else {
      try {
        const tt = lineTimetable(doc, id)
        names = tt ? tt.dirs[0].stops.map((s) => s.name) : []
      } catch {
        names = []
      }
    }
    // sin repetir seguidas
    names = names.filter((n, i) => n && n !== names[i - 1])
    if (names.length < 2) continue
    const sub = l.kind === 'subte'
    const letter = sub ? String.fromCharCode(64 + ((l.num - 1) % 26) + 1) : String(l.num || '')
    lineRoutes[id] = { names, color: l.color || lineColor(l.num), label: sub ? 'LÍNEA ' + letter : l.kind === 'tren' ? 'TREN ' + letter : 'TRANVÍA ' + letter, kind: l.kind }
  }
}

// Sentido: +1 si la próxima está después de la última (en el orden de ida). Sin "última", por la próxima sola (+1)
function progress(R, next, last) {
  const N = R.names
  const iN = N.indexOf(next)
  const iL = N.indexOf(last)
  let dir = 1
  if (iN >= 0 && iL >= 0 && iN !== iL) dir = iN > iL ? 1 : -1
  else if (iN < 0 && iL >= 0) dir = iL >= N.length - 1 ? -1 : 1
  return { iN, iL, dir }
}

function draw(c, R, st) {
  const g = c.getContext('2d')
  const W = c.width
  const H = c.height
  g.fillStyle = '#f6f6f2'
  g.fillRect(0, 0, W, H)
  const N = R.names
  const { iN, iL, dir } = progress(R, st.next, st.last)
  // en el sentido de viaje: de izquierda a derecha
  const order = dir > 0 ? N.map((_, i) => i) : N.map((_, i) => N.length - 1 - i)
  const cur = iN >= 0 ? iN : iL
  const posOf = (i) => order.indexOf(i)
  const passed = (i) => (cur < 0 ? false : dir > 0 ? i < cur || (iN < 0 && i <= iL) : i > cur || (iN < 0 && i >= iL))
  // Cabecera: pastilla de la línea + destino
  g.fillStyle = R.color
  g.fillRect(0, 0, W, 46)
  g.fillStyle = '#ffffff'
  g.font = 'bold 30px sans-serif'
  g.textBaseline = 'middle'
  g.fillText(R.label, 18, 24)
  const dest = N[order[order.length - 1]]
  g.textAlign = 'right'
  g.fillText('→ ' + dest.toUpperCase(), W - 18, 24)
  g.textAlign = 'left'
  // Recorrido
  const x0 = 46
  const x1 = W - 190
  const yL = 92
  const n = N.length
  const X = (p) => (n === 1 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * p) / (n - 1))
  for (let p = 0; p < n - 1; p++) {
    const i = order[p]
    const j = order[p + 1]
    g.fillStyle = passed(i) && (passed(j) || j === cur) ? '#b9bcbf' : R.color
    g.fillRect(X(p), yL - 7, X(p + 1) - X(p), 14)
  }
  const fs = Math.max(13, Math.min(22, ((x1 - x0) / Math.max(1, n - 1)) * 0.42))
  for (let p = 0; p < n; p++) {
    const i = order[p]
    const x = X(p)
    const gone = passed(i)
    const isNext = i === iN
    g.beginPath()
    g.arc(x, yL, isNext ? 15 : 11, 0, Math.PI * 2)
    g.fillStyle = '#ffffff'
    g.fill()
    g.lineWidth = isNext ? 7 : 5
    g.strokeStyle = gone ? '#b9bcbf' : R.color
    g.stroke()
    if (isNext) {
      g.beginPath()
      g.arc(x, yL, 6, 0, Math.PI * 2)
      g.fillStyle = R.color
      g.fill()
    }
    // Nombre en diagonal
    g.save()
    g.translate(x + 4, yL + 22)
    g.rotate(Math.PI / 5)
    g.font = (isNext ? 'bold ' : '') + fs + 'px sans-serif'
    g.fillStyle = gone ? '#a3a6a9' : isNext ? '#111111' : '#2b2f33'
    g.textBaseline = 'top'
    g.fillText(N[i], 0, 0)
    g.restore()
  }
}

// Plano en la pared: positions = [[x, y, z, ry], …] en el marco del vehículo; state() = { id, next, last }
export function LineMap({ positions, width = 2.6, state }) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 256
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    return t
  }, [])
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.35 }), [tex])
  const geo = useMemo(() => new THREE.PlaneGeometry(width, width / 4), [width])
  const key = useRef('')
  const grp = useRef()
  const T = useRef(0)
  useFrame((_, dt) => {
    T.current += dt
    if (T.current < 0.5) return
    T.current = 0
    const s = state()
    const R = s && lineRoutes[s.id]
    if (grp.current) grp.current.visible = !!R
    if (!R) return
    const k = s.id + '|' + s.next + '|' + s.last
    if (k === key.current) return
    key.current = k
    draw(tex.image, R, s)
    tex.needsUpdate = true
  })
  return h(
    'group',
    { ref: grp },
    positions.map(([x, y, z, ry], i) => h('mesh', { key: i, geometry: geo, material: mat, position: [x, y, z], rotation: [0, ry, 0], raycast: () => null })),
  )
}
if (import.meta.env.DEV && typeof window !== 'undefined') window.__lineRoutes = lineRoutes
