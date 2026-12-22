import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { carGeos, materials } from './city/materials'
import { NAV } from './Navigation'

// Manejar un auto por la ciudad, desde adentro (o desde atrás con C).
// W/↑ acelera · S/↓ frena y da marcha atrás · A/D o ←/→ dobla · Espacio freno de mano · C cambia la cámara · Esc sale.
// Solo por calles: si se sale del asfalto, choca y frena.
const SEAT = { sedan: [0.38, 1.12, -0.25], hatch: [0.36, 1.12, -0.2], suv: [0.4, 1.45, -0.2], van: [0.42, 1.7, 0.9] }

function nearestRoad(segs, x, z) {
  let best = null
  for (const s of segs) {
    const dx = s.b.x - s.a.x
    const dz = s.b.z - s.a.z
    const l2 = dx * dx + dz * dz || 1
    const t = Math.max(0, Math.min(1, ((x - s.a.x) * dx + (z - s.a.z) * dz) / l2))
    const d = Math.hypot(x - s.a.x - dx * t, z - s.a.z - dz * t)
    const score = d - (s.half - 0.6)
    if (!best || score < best.score) best = { score, y: s.a.y + (s.b.y - s.a.y) * t }
  }
  return best
}

export function Drive({ car, roads, onExit }) {
  const { camera, controls, gl } = useThree()
  const body = useRef()
  const cabin = useRef()
  const dash = useMemo(() => new THREE.MeshStandardMaterial({ color: '#1c1e21', roughness: 0.8 }), [])
  const keys = useRef(new Set())
  const st = useRef(null)
  const look = useRef(0)
  const view = useRef('adentro')
  const segs = useMemo(() => {
    const out = []
    for (const r of roads || []) {
      if (r.rail) continue
      for (let i = 0; i < r.pts.length - 1; i++) out.push({ a: r.pts[i], b: r.pts[i + 1], half: r.half || 6 })
    }
    return out
  }, [roads])
  const paint = useMemo(() => {
    const m = materials.carBody.clone()
    m.color.set(car?.color || '#c33')
    return m
  }, [car])

  useEffect(() => {
    if (!car || !controls) return
    st.current = { x: car.x, z: car.z, y: car.y, yaw: car.ry || 0, v: 0, pitch: 0 }
    const saved = { fov: camera.fov, near: camera.near }
    controls.enabled = false
    camera.fov = 70
    camera.near = 0.1
    camera.updateProjectionMatrix()
    return () => {
      const s = st.current
      const fx = Math.sin(s.yaw)
      const fz = Math.cos(s.yaw)
      controls.target.set(s.x, s.y, s.z)
      camera.position.set(s.x - fx * 45, s.y + 35, s.z - fz * 45)
      camera.fov = saved.fov
      camera.near = saved.near
      camera.updateProjectionMatrix()
      controls.enabled = true
      controls.update()
    }
  }, [car, controls, camera])

  useEffect(() => {
    if (!car) return
    const el = gl.domElement
    let drag = null
    const down = (e) => (drag = e.clientX)
    const move = (e) => {
      if (drag === null) return
      look.current = Math.max(-2.6, Math.min(2.6, look.current - (e.clientX - drag) * 0.004))
      drag = e.clientX
    }
    const up = () => (drag = null)
    const kd = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) return
      if (e.key === 'Escape') return onExit()
      if (e.code === 'KeyC') view.current = view.current === 'adentro' ? 'atras' : 'adentro'
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
      keys.current.add(e.code)
    }
    const ku = (e) => keys.current.delete(e.code)
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    return () => {
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
      keys.current.clear()
    }
  }, [car, gl, onExit])

  useFrame((_, dt) => {
    const s = st.current
    if (!car || !s) return
    const k = Math.min(dt, 0.05)
    const K = keys.current
    const gas = K.has('KeyW') || K.has('ArrowUp')
    const brake = K.has('KeyS') || K.has('ArrowDown')
    const left = K.has('KeyA') || K.has('ArrowLeft')
    const right = K.has('KeyD') || K.has('ArrowRight')
    const vmax = 19 * NAV.speed
    if (gas) s.v += (s.v < 0 ? 14 : 6.5) * k
    else if (brake) s.v -= (s.v > 0 ? 14 : 4) * k
    else s.v -= Math.sign(s.v) * Math.min(Math.abs(s.v), 2.2 * k)
    if (K.has('Space')) s.v -= Math.sign(s.v) * Math.min(Math.abs(s.v), 20 * k)
    s.v = Math.max(-6, Math.min(vmax, s.v))
    // Dobla más despacio a mucha velocidad
    const steer = (left ? 1 : 0) - (right ? 1 : 0)
    s.yaw += steer * k * Math.min(1.8, Math.abs(s.v) * 0.35) * Math.sign(s.v || 1) * (1 - Math.min(0.5, Math.abs(s.v) / 50))
    const fx = Math.sin(s.yaw)
    const fz = Math.cos(s.yaw)
    const nx = s.x + fx * s.v * k
    const nz = s.z + fz * s.v * k
    // En la calle no se puede salir; si arranca afuera (estacionamiento), puede ir hasta la calle
    const cur = nearestRoad(segs, s.x, s.z)
    const offRoad = !cur || cur.score > 0
    const on = (x, z) => {
      const n = nearestRoad(segs, x, z)
      if (offRoad) return !n || n.score <= cur.score + 0.5 ? n || {} : null
      return n && n.score <= 0 ? n : null
    }
    if (on(nx, nz)) (s.x = nx), (s.z = nz)
    else if (on(nx, s.z)) (s.x = nx), (s.v *= 0.96)
    else if (on(s.x, nz)) (s.z = nz), (s.v *= 0.96)
    else s.v *= -0.25
    // Altura y pendiente de la calle (puentes, rampas)
    const here = nearestRoad(segs, s.x, s.z)
    const ahead = nearestRoad(segs, s.x + fx * 2, s.z + fz * 2)
    const back = nearestRoad(segs, s.x - fx * 2, s.z - fz * 2)
    if (here && here.score <= 0) s.y += (here.y + 0.05 - s.y) * Math.min(1, k * 10)
    if (ahead && back) s.pitch += (-Math.atan2(ahead.y - back.y, 4) - s.pitch) * Math.min(1, k * 8)
    const b = body.current
    if (b) {
      b.position.set(s.x, s.y, s.z)
      b.rotation.order = 'YXZ'
      b.rotation.set(s.pitch, s.yaw, 0)
      b.updateMatrixWorld()
    }
    if (!look.current || K.size) look.current *= 1 - Math.min(1, k * (K.size ? 3 : 0.4))
    if (cabin.current) cabin.current.visible = view.current === 'adentro'
    if (view.current === 'adentro') {
      const seat = new THREE.Vector3(...(SEAT[car.kind] || SEAT.sedan)).applyMatrix4(b.matrixWorld)
      camera.position.copy(seat)
      camera.rotation.order = 'YXZ'
      camera.rotation.set(-s.pitch - 0.04, s.yaw + Math.PI + look.current, 0)
    } else {
      const yaw = s.yaw + look.current
      const want = new THREE.Vector3(s.x - Math.sin(yaw) * 9, s.y + 3.6, s.z - Math.cos(yaw) * 9)
      camera.position.lerp(want, Math.min(1, k * 6))
      camera.lookAt(s.x + fx * 4, s.y + 1.2, s.z + fz * 4)
    }
    // La sombra del sol sigue al auto
    if (controls) controls.target.set(s.x, s.y, s.z)
    const el = document.getElementById('velocimetro')
    if (el) el.textContent = `${Math.round(Math.abs(s.v) * 3.6)} km/h`
  })

  if (!car) return null
  const g = carGeos[car.kind] || carGeos.sedan
  const [sx, sy, sz] = SEAT[car.kind] || SEAT.sedan
  const f = sy / 1.12
  const W = car.kind === 'van' ? 2 : car.kind === 'suv' ? 1.95 : 1.8
  const base = sz + 1.25 // donde empieza el parabrisas
  const half = ({ sedan: 4.5, hatch: 3.9, suv: 4.7, van: 5.2 }[car.kind] || 4.5) / 2
  const hood = Math.max(0.4, half - base - 0.05)
  return (
    <group ref={body}>
      <mesh geometry={g.body} material={paint} castShadow />
      <mesh geometry={g.detail} material={materials.carDetail} />
      {/* Interior: capó, tablero, volante, parantes y techo (se ven desde el asiento) */}
      <group ref={cabin}>
        <mesh position={[0, 0.8 * f, base + hood / 2]} material={paint}>
          <boxGeometry args={[W - 0.12, 0.05, hood]} />
        </mesh>
        <mesh position={[0, 0.8 * f, base - 0.1]} material={dash}>
          <boxGeometry args={[W - 0.12, 0.16, 0.5]} />
        </mesh>
        <mesh position={[sx, 0.86 * f, sz + 0.62]} rotation={[-0.45, 0, 0]} material={dash}>
          <torusGeometry args={[0.18, 0.022, 8, 24]} />
        </mesh>
        {[-1, 1].map((k) => (
          <mesh key={k} position={[k * (W / 2 - 0.08), 1.18 * f, base - 0.3]} rotation={[0.75, 0, 0]} material={dash}>
            <boxGeometry args={[0.05, 0.62 * f, 0.07]} />
          </mesh>
        ))}
        <mesh position={[0, 1.46 * f, sz - 0.2]} material={dash}>
          <boxGeometry args={[W - 0.1, 0.04, 1.4]} />
        </mesh>
        <mesh position={[0, 1.42 * f, base - 0.75]} material={dash}>
          <boxGeometry args={[W - 0.1, 0.06, 0.08]} />
        </mesh>
      </group>
    </group>
  )
}

// Tablero en pantalla mientras se maneja
export function DriveHud({ onExit }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-6 z-20 flex justify-center">
      <div className="pointer-events-auto flex items-center gap-4 rounded-2xl bg-black/65 px-5 py-2.5 text-white shadow-2xl backdrop-blur">
        <div id="velocimetro" className="w-24 text-center text-2xl font-bold tabular-nums">0 km/h</div>
        <div className="text-xs leading-5 text-white/70">
          W/↑ acelerar · S/↓ frenar o atrás · A D / ← → doblar · Espacio freno de mano
          <br />C cámara adentro/atrás · arrastrar mira al costado · Esc bajarse
        </div>
        <button onClick={onExit} className="rounded-full bg-white/15 px-3 py-1 text-sm hover:bg-white/25">Bajarse</button>
      </div>
    </div>
  )
}
