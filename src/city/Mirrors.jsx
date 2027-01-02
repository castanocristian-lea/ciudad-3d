// Espejos que reflejan (2/1/2027 "hacé que los espejos reflejen"): un solo Reflector (three) que se muda al espejo
// más cercano a la cámara (a menos de 8 m, mirando de frente); lejos no hay ninguno (liviano: una pasada extra de
// render solo mientras estás en el baño)
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'

export default function Mirrors({ mirrors }) {
  const { scene, camera } = useThree()
  const mirror = useMemo(() => {
    const r = new Reflector(new THREE.PlaneGeometry(1, 1), { textureWidth: 768, textureHeight: 768, color: 0xc8d0d3, clipBias: 0.003 })
    r.visible = false
    return r
  }, [])
  useEffect(() => {
    scene.add(mirror)
    return () => {
      scene.remove(mirror)
      mirror.dispose()
    }
  }, [mirror, scene])
  const wait = useRef(0)
  useFrame((_, dt) => {
    wait.current -= dt
    if (wait.current > 0) return
    wait.current = 0.25
    const c = camera.position
    let best = null
    let bd = 64
    for (const m of mirrors) {
      const d2 = (m.x - c.x) ** 2 + (m.y - c.y) ** 2 + (m.z - c.z) ** 2
      // Solo si la cámara está del lado del espejo que refleja
      if (d2 < bd && (c.x - m.x) * Math.sin(m.ry) + (c.z - m.z) * Math.cos(m.ry) > 0.05) (bd = d2), (best = m)
    }
    mirror.visible = !!best
    if (!best) return
    mirror.position.set(best.x, best.y, best.z)
    mirror.rotation.set(0, best.ry, 0)
    mirror.scale.set(best.w, best.h, 1)
    mirror.updateMatrixWorld()
  })
  return null
}
