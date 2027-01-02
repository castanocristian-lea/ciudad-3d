import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { heightAt } from './city/model'
import { live } from './city/Traffic'

const held = new Set()
// Velocidad de navegación compartida (la cambia la persona en la guía o con [ y ])
export const NAV = { speed: Number(localStorage.getItem('ciudad3d.velocidad')) || 1 }
export const SPEEDS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4]
// Escribiendo en un campo de texto (los sliders y casillas no cuentan)
const typing = (e) => e.target?.tagName === 'TEXTAREA' || (e.target?.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button', 'color'].includes(e.target.type))
const NAV_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract'])

// Teclado: WASD mueve, Q/E gira, R/F inclina, +/- acerca y aleja (suave, mientras se mantiene apretada)
// Además: la cámara nunca entra bajo el terreno y la brújula se puede usar para volver al norte.
export function Navigation({ terrain, walking, onWalk }) {
  const { camera, controls, gl } = useThree()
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
    // Zoom al máximo y seguir acercando = bajar a la calle (modo caminar)
    let pushes = 0
    const wheel = (e) => {
      const c = controls
      if (!c || walking || e.deltaY >= 0) return (pushes = 0)
      if (camera.position.distanceTo(c.target) <= c.minDistance + 2) {
        if (++pushes > 3) {
          pushes = 0
          onWalk?.()
        }
      } else pushes = 0
    }
    gl.domElement.addEventListener('wheel', wheel)
    return () => {
      gl.domElement.removeEventListener('wheel', wheel)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
      window.removeEventListener('ciudad-norte', goNorth)
    }
  }, [controls, walking, camera, gl, onWalk])
  useFrame((_, dt) => {
    if (controls) live.view = { x: controls.target.x, z: controls.target.z, cx: camera.position.x, cz: camera.position.z }
    // Plano cercano según la altura: con near fijo en 1 m y far 40 km falta precisión de profundidad
    // y las caras casi pegadas (vereda/calle, losas, cornisas) titilan al mover la cámara
    if (!walking) {
      const alt = Math.max(1, camera.position.y - heightAt(terrain, camera.position.x, camera.position.z))
      const near = Math.min(60, Math.max(0.6, alt * 0.12))
      const far = Math.max(60000, alt * 4)
      if (Math.abs(near - camera.near) > camera.near * 0.08 || Math.abs(far - camera.far) > camera.far * 0.1) {
        camera.near = near
        camera.far = far
        camera.updateProjectionMatrix()
      }
    }
    if (!controls || walking) return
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
      mv.normalize().multiplyScalar(dist * 0.9 * k * NAV.speed)
      t.add(mv)
      changed = true
    }
    // Girar e inclinar
    if (held.has('KeyQ')) (sph.theta += 1.4 * k * NAV.speed), (changed = true)
    if (held.has('KeyE')) (sph.theta -= 1.4 * k * NAV.speed), (changed = true)
    if (held.has('KeyR')) (sph.phi = Math.max(0.08, sph.phi - 0.9 * k * NAV.speed)), (changed = true)
    if (held.has('KeyF')) (sph.phi = Math.min(Math.PI / 2.1, sph.phi + 0.9 * k * NAV.speed)), (changed = true)
    if (held.has('Equal') || held.has('NumpadAdd')) (sph.radius = Math.max(15, sph.radius * (1 - 1.6 * k * NAV.speed))), (changed = true)
    if (held.has('Minus') || held.has('NumpadSubtract')) (sph.radius = Math.min(controls.maxDistance || 45000, sph.radius * (1 + 1.6 * k * NAV.speed))), (changed = true)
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
    if (terrain && !(import.meta.env.DEV && window.__noClamp)) {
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

// Guía de controles: botón "?" junto a la brújula; se muestra sola la primera vez
const HELP = [
  ['Mover el mapa', 'Arrastrar con el mouse (en Mirar) · W A S D · flechas'],
  ['Girar', 'Clic derecho y arrastrar · Shift + arrastrar · Q / E'],
  ['Inclinar', 'Clic derecho arriba/abajo · R / F'],
  ['Acercar / alejar', 'Rueda del mouse (va hacia donde apuntás) · + / −'],
  ['Ir a un lugar', 'Doble clic sobre la ciudad · buscador (/ o ⌘K)'],
  ['Manejar', 'Clic sobre un auto (en Mirar) · W/S acelerar y frenar · A/D doblar · C cámara · Esc bajarse'],
  ['Caminar por la calle', 'Botón 🚶 o zoom al máximo sobre una calle · arrastrar mira · W/S o flechas caminan · Shift corre · R/F inclinan la cámara (con persona, hasta verla desde arriba; el techo se vuelve transparente de cerca) · + / − acercan o alejan · Esc o rueda atrás sale'],
  ['Mirar al norte', 'Clic en la brújula'],
  ['Herramientas', 'Teclas 1 … 0 abren las categorías · Esc vuelve a Mirar'],
  ['Mientras editás', 'Barra espaciadora = mover el mapa sin soltar la herramienta'],
  ['Calles', 'Shift sigue la calle desde la última esquina · doble clic o Esc termina'],
  ['Deshacer / rehacer', '⌘Z · ⌘⇧Z'],
]
export function Help({ speed, onSpeed }) {
  const [open, setOpen] = useState(() => localStorage.getItem('ciudad3d.ayuda') !== 'vista')
  const close = () => {
    setOpen(false)
    localStorage.setItem('ciudad3d.ayuda', 'vista')
  }
  return (
    <>
      <button
        onClick={() => (open ? close() : setOpen(true))}
        title="Controles"
        className="pointer-events-auto absolute bottom-[9.5rem] right-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-lg font-bold text-white shadow-xl backdrop-blur hover:bg-black/75"
      >
        ?
      </button>
      {open && (
        <div className="pointer-events-auto absolute bottom-[9.5rem] right-[4.25rem] z-20 w-[25rem] rounded-2xl bg-black/75 p-4 text-white shadow-2xl backdrop-blur">
          <div className="mb-2 flex items-center justify-between">
            <div className="text-sm font-semibold">Cómo moverse</div>
            <button onClick={close} className="rounded px-1.5 text-white/60 hover:text-white">✕</button>
          </div>
          <div className="mb-3 rounded-xl bg-white/10 p-2.5">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="text-white/70">Velocidad para moverse</span>
              <span className="font-semibold">{speed}×</span>
            </div>
            <div className="flex gap-1">
              {SPEEDS.map((v) => (
                <button key={v} onClick={() => onSpeed(v)} className={`flex-1 rounded-full py-0.5 text-[11px] ${v === speed ? 'bg-sky-500 text-white' : 'bg-white/15 hover:bg-white/25'}`}>
                  {v}×
                </button>
              ))}
            </div>
            <div className="mt-1 text-[11px] text-white/50">También con las teclas [ (más lento) y ] (más rápido)</div>
          </div>
          <dl className="space-y-1.5 text-xs">
            {HELP.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[7.5rem_1fr] gap-2">
                <dt className="text-white/55">{k}</dt>
                <dd className="text-white/90">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </>
  )
}
