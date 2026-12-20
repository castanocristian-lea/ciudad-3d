import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Stars } from '@react-three/drei'
import * as THREE from 'three'
import { cityUniforms, materials } from './materials'

const DAY_SKY = new THREE.Color('#9cc8ec')
const NIGHT_SKY = new THREE.Color('#0a0f24')
const SUN = new THREE.Color('#fff3df')
const MOON = new THREE.Color('#9fb4ff')
const sky = new THREE.Color()

// Luces, cielo y niebla. Pasa suave de día a noche.
export default function Environment({ night }) {
  const k = useRef(night ? 1 : 0)
  const sun = useRef()
  const hemi = useRef()
  const fog = useRef()
  const { scene } = useThree()

  useFrame((_, dt) => {
    k.current += ((night ? 1 : 0) - k.current) * Math.min(1, dt * 1.5)
    const t = k.current
    cityUniforms.uNight.value = t
    sky.copy(DAY_SKY).lerp(NIGHT_SKY, t)
    scene.background = sky
    if (fog.current) fog.current.color.copy(sky)
    if (sun.current) {
      sun.current.intensity = THREE.MathUtils.lerp(2.8, 0.35, t)
      sun.current.color.copy(SUN).lerp(MOON, t)
    }
    if (hemi.current) hemi.current.intensity = THREE.MathUtils.lerp(1.2, 0.22, t)
    materials.lampHead.emissiveIntensity = t * 3
  })

  return (
    <>
      <fog ref={fog} attach="fog" args={['#9cc8ec', 400, 1500]} />
      <hemisphereLight ref={hemi} args={['#e3f0ff', '#6b7a55', 1.2]} />
      <directionalLight
        ref={sun}
        castShadow
        position={[220, 320, 140]}
        intensity={2.8}
        shadow-mapSize={[4096, 4096]}
        shadow-camera-left={-330}
        shadow-camera-right={330}
        shadow-camera-top={330}
        shadow-camera-bottom={-330}
        shadow-camera-near={10}
        shadow-camera-far={1000}
        shadow-bias={-0.0004}
        shadow-normalBias={0.5}
      />
      {night && <Stars radius={900} depth={200} count={5000} factor={18} fade speed={0.4} />}
    </>
  )
}
