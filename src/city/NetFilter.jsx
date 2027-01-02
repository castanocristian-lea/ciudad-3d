import { useMemo, useState } from 'react'
import * as THREE from 'three'

// "Ver solo…": resalta una sola red (calles, avenidas, autopistas, peatonales, tranvía, tren, colectivo, subte)
// y oscurece todo lo demás. Es una capa encima de la ciudad: no cambia nada del mapa.
export const NETS = [
  { id: 'calles', label: 'Calles', icon: '🛣️', color: '#ffd54f', road: (r) => !r.rail && !r.kind },
  { id: 'avenidas', label: 'Avenidas y bulevares', icon: '🌳', color: '#ff8a65', road: (r) => !r.rail && (r.kind === 'avenida' || r.kind === 'bulevar') },
  { id: 'autopistas', label: 'Autopistas y autovías', icon: '🚀', color: '#4fc3f7', road: (r) => !r.rail && (r.kind === 'autopista' || r.kind === 'autovia') },
  { id: 'peatonales', label: 'Peatonales', icon: '🚶', color: '#aed581', road: (r) => !r.rail && r.kind === 'peatonal' },
  { id: 'tranvia', label: 'Tranvía', icon: '🚋', color: '#ef5350', road: (r) => r.rail === 'tranvia' || r.lane === 'tranvia', stop: 'tranvia' },
  { id: 'tren', label: 'Tren', icon: '🚆', color: '#ba68c8', road: (r) => r.rail === 'tren' || r.lane === 'tren', stop: 'tren' },
  { id: 'colectivo', label: 'Colectivos (pronto)', icon: '🚌', color: '#ffb300', road: (r) => ['colectivo', 'bus', 'busEmergencia', 'busTaxi', 'publico'].includes(r.lane), stop: 'colectivo' },
  { id: 'subte', label: 'Subte', icon: '🚇', color: '#29b6f6', road: (r) => r.rail === 'subte' || r.lane === 'subte', stop: 'subte' },
]

// Rectángulo negro semitransparente sobre toda la pantalla (dibujado después de la ciudad)
const dimMat = new THREE.ShaderMaterial({
  vertexShader: 'void main(){ gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }',
  fragmentShader: 'void main(){ gl_FragColor = vec4(0.02, 0.03, 0.06, 0.72); }',
  transparent: true,
  depthTest: false,
  depthWrite: false,
})

function ribbon(list, width) {
  const pos = []
  for (const pts of list) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]
      const b = pts[i + 1]
      const dx = b.x - a.x
      const dz = b.z - a.z
      const l = Math.hypot(dx, dz) || 1
      const nx = (-dz / l) * width
      const nz = (dx / l) * width
      const ay = (a.y ?? 0) + 0.6
      const by = (b.y ?? 0) + 0.6
      pos.push(a.x + nx, ay, a.z + nz, a.x - nx, ay, a.z - nz, b.x + nx, by, b.z + nz)
      pos.push(b.x + nx, by, b.z + nz, a.x - nx, ay, a.z - nz, b.x - nx, by, b.z - nz)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  return g
}

export function NetOverlay({ layout, places, net }) {
  const N = NETS.find((n) => n.id === net)
  const data = useMemo(() => {
    if (!N) return null
    const roads = N.id === 'subte' ? layout.subteRoutes || [] : layout.roads.filter(N.road)
    const lines = ribbon(roads.map((r) => r.pts), 1.6)
    const stops = N.stop ? Object.values(places || {}).filter((p) => p.type === N.stop) : []
    return { lines, stops }
  }, [layout, places, N])
  if (!N || !data) return null
  return (
    <group>
      <mesh frustumCulled={false} renderOrder={9000} material={dimMat}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <mesh geometry={data.lines} frustumCulled={false} renderOrder={9001}>
        <meshBasicMaterial color={N.color} side={THREE.DoubleSide} depthTest={false} depthWrite={false} transparent />
      </mesh>
      {data.stops.map((p, i) => (
        <mesh key={i} position={[p.x, (p.y ?? 0) + 1, p.z]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={9002}>
          <circleGeometry args={[5, 20]} />
          <meshBasicMaterial color="#ffffff" depthTest={false} depthWrite={false} transparent />
        </mesh>
      ))}
    </group>
  )
}

export function NetButton({ net, onNet }) {
  const [open, setOpen] = useState(false)
  const cur = NETS.find((n) => n.id === net)
  return (
    <>
      <button
        onClick={() => setOpen((o) => !o)}
        title="Ver solo un tipo de calle o de transporte"
        className={`pointer-events-auto absolute bottom-[18.5rem] right-4 z-10 flex h-11 w-11 items-center justify-center rounded-full text-xl shadow-xl backdrop-blur ${cur ? 'bg-sky-500 text-white' : 'bg-black/60 text-white hover:bg-black/75'}`}
      >
        {cur ? cur.icon : '🗺️'}
      </button>
      {open && (
        <div className="pointer-events-auto absolute bottom-[18.5rem] right-[4.2rem] z-20 w-60 rounded-xl bg-black/80 p-2 text-sm text-white shadow-2xl backdrop-blur">
          <div className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-white/60">Ver solo</div>
          <button onClick={() => (onNet(null), setOpen(false))} className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-white/10 ${!cur ? 'bg-white/15' : ''}`}>
            <span>👁️</span> Todo
          </button>
          {NETS.map((n) => (
            <button key={n.id} onClick={() => (onNet(n.id), setOpen(false))} className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-white/10 ${net === n.id ? 'bg-white/15' : ''}`}>
              <span className="inline-block h-3 w-3 rounded-full" style={{ background: n.color }} />
              <span>{n.icon}</span> {n.label}
            </button>
          ))}
        </div>
      )}
      {cur && (
        <div className="pointer-events-auto absolute left-1/2 top-16 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/75 py-1 pl-4 pr-1 text-sm font-semibold text-white shadow-xl backdrop-blur">
          <span className="inline-block h-3 w-3 rounded-full" style={{ background: cur.color }} />
          Viendo solo: {cur.label}
          <button onClick={() => onNet(null)} className="rounded-full bg-white/15 px-3 py-1 hover:bg-white/25">Ver todo</button>
        </div>
      )}
    </>
  )
}
