import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { SIDEWALK_H } from './city/constants'
import { NAV } from './Navigation'

// Modo caminar (tipo Street View): a la altura de una persona, solo por calles y veredas
// (no se puede entrar a los edificios). Arrastrar = mirar alrededor, W/S/flechas = caminar,
// A/D = de costado, Shift = correr, Esc o rueda hacia atrás = volver a la vista de arriba.
const EYE = 1.7
const SW = 3

function nearestOnRoads(segs, x, z) {
  let best = null
  for (const s of segs) {
    const dx = s.b.x - s.a.x
    const dz = s.b.z - s.a.z
    const l2 = dx * dx + dz * dz || 1
    const t = Math.max(0, Math.min(1, ((x - s.a.x) * dx + (z - s.a.z) * dz) / l2))
    const px = s.a.x + dx * t
    const pz = s.a.z + dz * t
    const d = Math.hypot(x - px, z - pz)
    const lim = s.half + SW - 0.4
    const score = d - lim
    if (!best || score < best.score) best = { score, d, x: px, z: pz, y: s.a.y + (s.b.y - s.a.y) * t, half: s.half }
  }
  return best
}

export function StreetView({ active, roads, onExit }) {
  const { camera, gl, controls } = useThree()
  const keys = useRef(new Set())
  const look = useRef({ yaw: 0, pitch: 0 })
  const saved = useRef(null)
  const segs = useRef([])

  useEffect(() => {
    const out = []
    for (const r of roads || []) {
      if (r.rail) continue
      for (let i = 0; i < r.pts.length - 1; i++) out.push({ a: r.pts[i], b: r.pts[i + 1], half: r.half || 6 })
    }
    segs.current = out
  }, [roads])

  // Entrar / salir
  useEffect(() => {
    if (!active || !controls) return
    saved.current = { pos: camera.position.clone(), target: controls.target.clone(), fov: camera.fov }
    controls.enabled = false
    const t = controls.target
    const n = nearestOnRoads(segs.current, t.x, t.z)
    const dir = new THREE.Vector3().subVectors(t, camera.position).setY(0).normalize()
    look.current = { yaw: Math.atan2(-dir.x, -dir.z), pitch: 0 }
    if (n) camera.position.set(n.x, n.y + EYE + (n.d > n.half ? SIDEWALK_H : 0), n.z)
    camera.fov = 62
    camera.near = 0.3
    camera.far = 9000
    camera.updateProjectionMatrix()
    return () => {
      const s = saved.current
      // Al salir: vista de arriba mirando donde estaba la persona
      const here = camera.position.clone()
      const fwd = new THREE.Vector3(-Math.sin(look.current.yaw), 0, -Math.cos(look.current.yaw))
      controls.target.set(here.x + fwd.x * 10, here.y - EYE, here.z + fwd.z * 10)
      camera.position.set(here.x - fwd.x * 60, here.y + 55, here.z - fwd.z * 60)
      camera.fov = s?.fov || 42
      camera.far = 40000
      camera.updateProjectionMatrix()
      controls.enabled = true
      controls.update()
    }
  }, [active, controls, camera])

  useEffect(() => {
    if (!active) return
    const el = gl.domElement
    let drag = null
    const down = (e) => (drag = { x: e.clientX, y: e.clientY })
    const move = (e) => {
      if (!drag) return
      look.current.yaw += (e.clientX - drag.x) * 0.0035
      look.current.pitch = Math.max(-1.3, Math.min(1.3, look.current.pitch + (e.clientY - drag.y) * 0.0035))
      drag = { x: e.clientX, y: e.clientY }
    }
    const up = () => (drag = null)
    const kd = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) return
      if (e.key === 'Escape') return onExit()
      keys.current.add(e.code)
    }
    const ku = (e) => keys.current.delete(e.code)
    const wheel = (e) => {
      if (e.deltaY > 40) onExit()
    }
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    el.addEventListener('wheel', wheel)
    return () => {
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
      el.removeEventListener('wheel', wheel)
      keys.current.clear()
    }
  }, [active, gl, onExit])

  useFrame((_, dt) => {
    if (!active) return
    const k = Math.min(dt, 0.05)
    const K = keys.current
    const { yaw, pitch } = look.current
    const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw))
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x)
    const mv = new THREE.Vector3()
    if (K.has('KeyW') || K.has('ArrowUp')) mv.add(fwd)
    if (K.has('KeyS') || K.has('ArrowDown')) mv.sub(fwd)
    if (K.has('KeyD')) mv.add(right)
    if (K.has('KeyA')) mv.sub(right)
    if (K.has('ArrowLeft') || K.has('KeyQ')) look.current.yaw += 1.6 * k * Math.sqrt(NAV.speed)
    if (K.has('ArrowRight') || K.has('KeyE')) look.current.yaw -= 1.6 * k * Math.sqrt(NAV.speed)
    const p = camera.position
    if (mv.lengthSq()) {
      mv.normalize().multiplyScalar((K.has('ShiftLeft') || K.has('ShiftRight') ? 16 : 5.5) * k * NAV.speed)
      // Solo calles y veredas: si el paso entra en una manzana, se desliza por el borde
      const ok = (x, z) => {
        const n = nearestOnRoads(segs.current, x, z)
        return n && n.score <= 0
      }
      if (ok(p.x + mv.x, p.z + mv.z)) p.x += mv.x, p.z += mv.z
      else if (ok(p.x + mv.x, p.z)) p.x += mv.x
      else if (ok(p.x, p.z + mv.z)) p.z += mv.z
    }
    const n = nearestOnRoads(segs.current, p.x, p.z)
    if (n) {
      const gy = n.y + EYE + (n.d > n.half ? SIDEWALK_H : 0)
      p.y += (gy - p.y) * Math.min(1, k * 8)
    }
    // La sombra del sol sigue a quien camina
    if (controls) controls.target.set(p.x + fwd.x * 20, p.y - EYE, p.z + fwd.z * 20)
    camera.rotation.order = 'YXZ'
    camera.rotation.set(look.current.pitch, look.current.yaw, 0)
  })
  return null
}

// Botón para entrar y salir del modo caminar
export function WalkButton({ walking, onToggle }) {
  return (
    <button
      onClick={onToggle}
      title={walking ? 'Volver a la vista de arriba (Esc)' : 'Caminar por las calles (o hacé zoom al máximo sobre una calle)'}
      className={`pointer-events-auto absolute bottom-[12.5rem] right-4 z-10 flex h-11 w-11 items-center justify-center rounded-full text-xl shadow-xl backdrop-blur ${walking ? 'bg-sky-500 text-white' : 'bg-black/60 text-white hover:bg-black/75'}`}
    >
      🚶
    </button>
  )
}
