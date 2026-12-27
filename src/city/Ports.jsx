import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { cityUniforms } from './materials'

// Cruceros que llegan, amarran y salen de cada terminal de cruceros (layout.ports: amarre x,z, ry = rumbo del muelle,
// sx/sz = hacia el mar). Ciclo de 4 min: llega por una curva desde mar adentro (60 s), queda amarrado (90 s),
// sale hacia el otro lado (60 s) y desaparece mar adentro (30 s). De noche, cubiertas iluminadas.
const CYCLE = 240
const box = new THREE.BoxGeometry(1, 1, 1)
const cyl = new THREE.CylinderGeometry(1, 1, 1, 16)
const M = {
  hull: new THREE.MeshStandardMaterial({ color: '#f7f7f4', roughness: 0.45 }),
  low: new THREE.MeshStandardMaterial({ color: '#16324f', roughness: 0.5 }),
  win: new THREE.MeshStandardMaterial({ color: '#1d2a36', roughness: 0.2, metalness: 0.4, emissive: '#ffd9a0', emissiveIntensity: 0 }),
  funnel: new THREE.MeshStandardMaterial({ color: '#c62828', roughness: 0.5 }),
  deck: new THREE.MeshStandardMaterial({ color: '#4fa3c7', roughness: 0.3 }),
  boat: new THREE.MeshStandardMaterial({ color: '#ff8f00', roughness: 0.5 }),
}
// Piezas del crucero (largo en z = proa hacia +z): [material, x, y, z, ancho, alto, largo]
const PARTS = [
  ['low', 0, -2, 0, 26, 6, 170],
  ['hull', 0, 3, 0, 26.2, 5, 172],
  ['hull', 0, 7.5, -6, 24, 4, 140],
  ['win', 0, 7.6, -6, 24.3, 1.2, 138],
  ['hull', 0, 11.5, -10, 22, 4, 120],
  ['win', 0, 11.6, -10, 22.3, 1.2, 118],
  ['hull', 0, 15.5, -14, 20, 4, 96],
  ['win', 0, 15.6, -14, 20.3, 1.2, 94],
  ['hull', 0, 19, 40, 20, 3, 14], // puente de mando
  ['win', 0, 19.4, 47, 18, 1.4, 0.3],
  ['deck', 0, 17.7, -20, 9, 0.6, 18], // pileta
  ['boat', -13.3, 9.5, 10, 1.6, 2.2, 9], // botes salvavidas
  ['boat', 13.3, 9.5, 10, 1.6, 2.2, 9],
  ['boat', -13.3, 9.5, -14, 1.6, 2.2, 9],
  ['boat', 13.3, 9.5, -14, 1.6, 2.2, 9],
]
const FUNNELS = [
  [0, 22.5, -30, 4.2, 9],
  [0, 22.5, -48, 4.2, 9],
]

const bez = (a, c, b, t) => ({ x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, z: (1 - t) * (1 - t) * a.z + 2 * (1 - t) * t * c.z + t * t * b.z })

export function CruiseShips({ ports }) {
  const list = useMemo(() => (ports || []).map((p, i) => ({ ...p, phase: (i * 97) % CYCLE })), [ports])
  const refs = useRef([])
  useFrame(({ clock }) => {
    M.win.emissiveIntensity = cityUniforms.uNight.value * 1.6
    const now = clock.elapsedTime
    list.forEach((p, i) => {
      const g = refs.current[i]
      if (!g) return
      // Rumbo del muelle (proa) y hacia el mar
      const ax = Math.sin(p.ry)
      const az = Math.cos(p.ry)
      const B = { x: p.x, z: p.z }
      const far = 700
      const F1 = { x: B.x + p.sx * far - ax * 600, z: B.z + p.sz * far - az * 600 }
      const C1 = { x: B.x + p.sx * 60 - ax * 380, z: B.z + p.sz * 60 - az * 380 }
      const C2 = { x: B.x + p.sx * 60 + ax * 380, z: B.z + p.sz * 60 + az * 380 }
      const F2 = { x: B.x + p.sx * far + ax * 600, z: B.z + p.sz * far + az * 600 }
      const t = (now + p.phase) % CYCLE
      let pos
      let dir
      g.visible = true
      if (t < 60) {
        const u = 1 - (1 - t / 60) ** 2
        pos = bez(F1, C1, B, u)
        const q = bez(F1, C1, B, Math.min(1, u + 0.01))
        dir = Math.atan2(q.x - pos.x, q.z - pos.z)
        if (u > 0.985) dir = p.ry
      } else if (t < 150) {
        pos = B
        dir = p.ry
      } else if (t < 210) {
        const u = ((t - 150) / 60) ** 2
        pos = bez(B, C2, F2, u)
        const q = bez(B, C2, F2, Math.min(1, u + 0.01))
        dir = u < 0.01 ? p.ry : Math.atan2(q.x - pos.x, q.z - pos.z)
      } else {
        g.visible = false
        return
      }
      g.position.set(pos.x, p.y, pos.z)
      g.rotation.set(0, dir, 0)
    })
  })
  return list.map((p, i) => (
    <group
      key={i}
      ref={(g) => {
        refs.current[i] = g
      }}
    >
      {PARTS.map(([m, x, y, z, w, h, d], k) => (
        <mesh key={k} geometry={box} material={M[m]} position={[x, y, z]} scale={[w, h, d]} castShadow={m === 'hull'} raycast={() => null} />
      ))}
      {FUNNELS.map(([x, y, z, r, h], k) => (
        <mesh key={'f' + k} geometry={cyl} material={M.funnel} position={[x, y, z]} scale={[r, h, r * 1.4]} castShadow raycast={() => null} />
      ))}
    </group>
  ))
}
