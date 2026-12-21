import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Environment as EnvMap, Lightformer, Stars } from '@react-three/drei'
import * as THREE from 'three'
import { cityUniforms, materials } from './materials'

const SUN = new THREE.Color('#fff1d6')
const MOON = new THREE.Color('#9fb4ff')
const SUN_DIR = new THREE.Vector3(0.62, 0.55, 0.42).normalize()
const DAY = { top: new THREE.Color('#3f7fd0'), mid: new THREE.Color('#9cc9ef'), hor: new THREE.Color('#f3e6cf') }
const NIGHT = { top: new THREE.Color('#03060f'), mid: new THREE.Color('#0b1430'), hor: new THREE.Color('#25304f') }

// Cielo con degradé (más claro y cálido en el horizonte)
function Sky({ k }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() } },
        vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHor; varying vec3 vDir;
          void main(){ float h = max(vDir.y, 0.0);
            vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.18, h));
            c = mix(c, uTop, smoothstep(0.18, 0.8, h));
            gl_FragColor = vec4(c, 1.0); }`,
      }),
    [],
  )
  const ref = useRef()
  useFrame(({ camera }) => {
    const t = k.current
    mat.uniforms.uTop.value.copy(DAY.top).lerp(NIGHT.top, t)
    mat.uniforms.uMid.value.copy(DAY.mid).lerp(NIGHT.mid, t)
    mat.uniforms.uHor.value.copy(DAY.hor).lerp(NIGHT.hor, t)
    ref.current?.position.copy(camera.position)
  })
  return (
    <mesh ref={ref} material={mat} renderOrder={-1} frustumCulled={false} raycast={() => null}>
      <sphereGeometry args={[30000, 32, 16]} />
    </mesh>
  )
}

// Luces, cielo y reflejos. Pasa suave de día a noche; la sombra sigue a la cámara.
export default function Environment({ night }) {
  const k = useRef(night ? 1 : 0)
  const sun = useRef()
  const hemi = useRef()
  const lastSize = useRef(0)
  const { scene } = useThree()

  useFrame(({ camera, controls }, dt) => {
    k.current += ((night ? 1 : 0) - k.current) * Math.min(1, dt * 1.5)
    const t = k.current
    cityUniforms.uNight.value = t
    scene.background = null
    scene.environmentIntensity = THREE.MathUtils.lerp(0.55, 0.06, t)
    const s = sun.current
    if (s) {
      s.intensity = THREE.MathUtils.lerp(3.6, 0.35, t)
      s.color.copy(SUN).lerp(MOON, t)
      // La sombra cubre lo que se está mirando, cerca o lejos
      const target = controls?.target || new THREE.Vector3()
      const dist = camera.position.distanceTo(target)
      const size = THREE.MathUtils.clamp(dist * 0.7, 100, 1400)
      s.target.position.copy(target)
      s.target.updateMatrixWorld()
      s.position.copy(target).addScaledVector(SUN_DIR, 2000)
      if (Math.abs(size - lastSize.current) > size * 0.08) {
        const c = s.shadow.camera
        c.left = -size
        c.right = size
        c.top = size
        c.bottom = -size
        c.far = 4500
        c.updateProjectionMatrix()
        s.shadow.normalBias = size / 400
        lastSize.current = size
      }
    }
    if (hemi.current) hemi.current.intensity = THREE.MathUtils.lerp(0.65, 0.16, t)
    materials.lampHead.emissiveIntensity = t * 6
  })

  return (
    <>
      <Sky k={k} />
      <hemisphereLight ref={hemi} args={['#dcebff', '#6b7a55', 1.0]} />
      <directionalLight ref={sun} castShadow intensity={3.2} shadow-mapSize={[4096, 4096]} shadow-bias={-0.0003} />
      {/* Reflejos suaves en vidrios y agua, sin descargar nada */}
      <EnvMap resolution={128} frames={1}>
        <Lightformer form="rect" intensity={1.6} color="#cfe6ff" scale={[60, 20, 1]} position={[0, 30, -40]} />
        <Lightformer form="rect" intensity={1.2} color="#fff0d8" scale={[60, 20, 1]} position={[40, 20, 30]} rotation-y={-Math.PI / 2} />
        <Lightformer form="rect" intensity={0.6} color="#8fa7c0" scale={[80, 80, 1]} position={[0, -30, 0]} rotation-x={Math.PI / 2} />
        <Lightformer form="ring" intensity={3} color="#ffffff" scale={8} position={[30, 60, 20]} />
      </EnvMap>
      {night && <Stars radius={8000} depth={300} count={6000} factor={30} fade speed={0.4} />}
    </>
  )
}
