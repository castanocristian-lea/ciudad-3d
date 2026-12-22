import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { live } from './city/Traffic'

// Camino de "Cómo llegar" dibujado sobre las calles (línea celeste que brilla) y la meta
const lineMat = new THREE.MeshBasicMaterial({ color: '#29b6ff', transparent: true, opacity: 0.85, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })
const goalMat = new THREE.MeshBasicMaterial({ color: '#ff4d6d', toneMapped: false })

export function RouteLine({ route }) {
  const geo = useMemo(() => {
    if (!route?.pts?.length) return null
    const parts = []
    const P = route.pts
    for (let i = 0; i < P.length - 1; i++) {
      const A = P[i]
      const B = P[i + 1]
      const l = Math.hypot(B.x - A.x, B.z - A.z)
      if (l < 0.05) continue
      const g = new THREE.BoxGeometry(2.2, 0.08, l + 1.1)
      g.rotateY(Math.atan2(B.x - A.x, B.z - A.z))
      g.translate((A.x + B.x) / 2, (A.y + B.y) / 2 + 0.22, (A.z + B.z) / 2)
      parts.push(g)
    }
    if (!parts.length) return null
    const merged = new THREE.BufferGeometry()
    // Unir a mano (sin depender de utilidades): posiciones e índices
    let count = 0
    for (const g of parts) count += g.attributes.position.count
    const pos = new Float32Array(count * 3)
    const idx = []
    let off = 0
    for (const g of parts) {
      pos.set(g.attributes.position.array, off * 3)
      for (const k of g.index.array) idx.push(k + off)
      off += g.attributes.position.count
    }
    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    merged.setIndex(idx)
    return merged
  }, [route])
  useFrame(({ clock }) => {
    lineMat.opacity = 0.65 + Math.sin(clock.elapsedTime * 3) * 0.2
  })
  if (!geo) return null
  const end = route.pts[route.pts.length - 1]
  return (
    <>
      <mesh geometry={geo} material={lineMat} renderOrder={5} raycast={() => null} />
      <mesh position={[end.x, end.y + 6, end.z]} material={goalMat} raycast={() => null}>
        <coneGeometry args={[1.6, 4, 16]} />
      </mesh>
    </>
  )
}

const fmt = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`)

export function RoutePanel({ route, onClose, onFly }) {
  if (!route) return null
  const car = Math.max(1, Math.round(route.total / 8.3 / 60))
  const walk = Math.max(1, Math.round(route.total / 1.35 / 60))
  return (
    <div className="pointer-events-auto absolute left-4 top-52 z-20 max-h-[calc(100%-18rem)] w-80 overflow-y-auto rounded-2xl bg-black/70 p-3 text-white shadow-2xl backdrop-blur">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <div className="text-sm font-semibold">🧭 Cómo llegar a {route.to}</div>
          <div className="text-[11px] text-white/60">
            Desde {route.from || 'donde estás'} · {fmt(route.total)} · 🚗 {car} min · 🚶 {walk} min
          </div>
        </div>
        <button onClick={onClose} className="rounded px-1.5 text-white/60 hover:text-white">✕</button>
      </div>
      <ol className="space-y-1">
        {route.steps.map((s, i) => (
          <li key={i}>
            <button onClick={() => onFly(s.at)} className="flex w-full gap-2 rounded-lg px-2 py-1 text-left hover:bg-white/10">
              <span className="w-5 shrink-0 text-xs text-sky-300">{i + 1}.</span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs">{s.text}</span>
                {s.sub && <span className="block text-[11px] text-white/50">{s.sub}</span>}
              </span>
              <span className="shrink-0 text-[11px] text-white/60">{fmt(s.len)}</span>
            </button>
          </li>
        ))}
        <li className="flex gap-2 px-2 py-1 text-xs text-rose-300">
          <span className="w-5">🏁</span>Llegaste a {route.to}
        </li>
      </ol>
    </div>
  )
}

// Desde dónde se calcula: el auto que se maneja, la persona caminando o el centro de la pantalla
export function routeOrigin(walking) {
  if (live.player) return live.player
  if (walking && live.view) return { x: live.view.cx, z: live.view.cz }
  return live.view || { x: 0, z: 0 }
}
