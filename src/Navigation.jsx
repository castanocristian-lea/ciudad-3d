import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { heightAt } from './city/model'

const held = new Set()
const typing = (e) => ['INPUT', 'TEXTAREA'].includes(e.target?.tagName)
const NAV_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract'])

// Teclado: WASD mueve, Q/E gira, R/F inclina, +/- acerca y aleja (suave, mientras se mantiene apretada)
// Además: la cámara nunca entra bajo el terreno y la brújula se puede usar para volver al norte.
export function Navigation({ terrain }) {
  const { camera, controls } = useThree()
  const north = useRef(null)
  useEffect(() => {
    const down = (e) => {
      if (typing(e) || e.metaKey || e.ctrlKey || !NAV_KEYS.has(e.code)) return
      held.add(e.code)
    }
    const up = (e) => held.delete(e.code)
    const blur = () => held.clear()
    const goNorth = () => (north.current = true)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    window.addEventListener('ciudad-norte', goNorth)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
      window.removeEventListener('ciudad-norte', goNorth)
    }
  }, [])
  useFrame((_, dt) => {
    if (!controls) return
    const t = controls.target
    const off = camera.position.clone().sub(t)
    const dist = off.length()
    const sph = new THREE.Spherical().setFromVector3(off)
    let changed = false
    const k = Math.min(dt, 0.05)
    // Mover
    const fwd = new THREE.Vector3(-off.x, 0, -off.z).normalize()
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x)
    const mv = new THREE.Vector3()
    if (held.has('KeyW')) mv.add(fwd)
    if (held.has('KeyS')) mv.sub(fwd)
    if (held.has('KeyD')) mv.add(right)
    if (held.has('KeyA')) mv.sub(right)
    if (mv.lengthSq()) {
      mv.normalize().multiplyScalar(dist * 0.9 * k)
      t.add(mv)
      changed = true
    }
    // Girar e inclinar
    if (held.has('KeyQ')) (sph.theta += 1.4 * k), (changed = true)
    if (held.has('KeyE')) (sph.theta -= 1.4 * k), (changed = true)
    if (held.has('KeyR')) (sph.phi = Math.max(0.08, sph.phi - 0.9 * k)), (changed = true)
    if (held.has('KeyF')) (sph.phi = Math.min(Math.PI / 2.1, sph.phi + 0.9 * k)), (changed = true)
    if (held.has('Equal') || held.has('NumpadAdd')) (sph.radius = Math.max(15, sph.radius * (1 - 1.6 * k))), (changed = true)
    if (held.has('Minus') || held.has('NumpadSubtract')) (sph.radius = Math.min(5000, sph.radius * (1 + 1.6 * k))), (changed = true)
    // Volver al norte (brújula)
    if (north.current) {
      let d = -sph.theta
      d = Math.atan2(Math.sin(d), Math.cos(d))
      sph.theta += d * Math.min(1, k * 5)
      if (Math.abs(d) < 0.002) north.current = null
      changed = true
    }
    if (changed) {
      camera.position.copy(t).add(new THREE.Vector3().setFromSpherical(sph))
      camera.lookAt(t)
    }
    // Nunca bajo el pasto ni bajo el agua
    if (terrain) {
      const g = Math.max(0, heightAt(terrain, camera.position.x, camera.position.z))
      if (camera.position.y < g + 4) (camera.position.y = g + 4), (changed = true)
      const gt = heightAt(terrain, t.x, t.z)
      if (Math.abs(t.y - gt) > 0.5 && dist > 200) t.y += (Math.max(0, gt) - t.y) * Math.min(1, k * 2)
    }
    if (changed) controls.update()
    const c = document.getElementById('brujula')
    if (c) c.style.transform = `rotate(${(sph.theta * 180) / Math.PI}deg)`
  })
  return null
}

// Brújula: muestra dónde está el norte; clic = mirar al norte
export function Compass() {
  return (
    <button
      onClick={() => window.dispatchEvent(new Event('ciudad-norte'))}
      title="Volver al norte · Teclado: WASD mover, Q/E girar, R/F inclinar, +/− acercar"
      className="pointer-events-auto absolute bottom-24 right-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white shadow-xl backdrop-blur hover:bg-black/75"
    >
      <span id="brujula" className="relative block h-7 w-7">
        <span className="absolute left-1/2 top-0 -translate-x-1/2 text-[10px] font-bold leading-none text-red-400">N</span>
        <span className="absolute left-1/2 top-3 h-3.5 w-1 -translate-x-1/2 rounded bg-red-400" style={{ clipPath: 'polygon(50% 0, 100% 100%, 0 100%)' }} />
      </span>
    </button>
  )
}
