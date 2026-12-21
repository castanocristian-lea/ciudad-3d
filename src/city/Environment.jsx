import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Environment as EnvMap, Lightformer, Stars } from '@react-three/drei'
import * as THREE from 'three'
import { cityUniforms, materials, waterUniforms } from './materials'

// Momentos del día: el cielo, el sol y las luces pasan suave de uno a otro
const C = (h) => new THREE.Color(h)
const PRESETS = {
  dia: { top: C('#3f7fd0'), mid: C('#9cc9ef'), hor: C('#f3e6cf'), sun: C('#fff1d6'), sunI: 3.6, dir: new THREE.Vector3(0.62, 0.55, 0.42), hemi: 0.65, env: 0.55, night: 0, lamps: 0 },
  atardecer: { top: C('#2c3f78'), mid: C('#d98c6a'), hor: C('#ffc67a'), sun: C('#ffb873'), sunI: 4.2, dir: new THREE.Vector3(0.85, 0.32, 0.5), hemi: 0.62, env: 0.5, night: 0.22, lamps: 0.5 },
  noche: { top: C('#03060f'), mid: C('#0b1430'), hor: C('#25304f'), sun: C('#9fb4ff'), sunI: 0.35, dir: new THREE.Vector3(-0.4, 0.75, 0.3), hemi: 0.16, env: 0.06, night: 1, lamps: 1 },
}
const cur = {
  top: C('#3f7fd0'), mid: C('#9cc9ef'), hor: C('#f3e6cf'), sun: C('#fff1d6'), sunI: 3.6, dir: new THREE.Vector3(0.62, 0.55, 0.42), hemi: 0.65, env: 0.55, night: 0, lamps: 0,
}
const NUMS = ['sunI', 'hemi', 'env', 'night', 'lamps']
const COLS = ['top', 'mid', 'hor', 'sun']

// Cielo con degradé (más claro y cálido en el horizonte)
function Sky() {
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
    mat.uniforms.uTop.value.copy(cur.top)
    mat.uniforms.uMid.value.copy(cur.mid)
    mat.uniforms.uHor.value.copy(cur.hor)
    ref.current?.position.copy(camera.position)
  })
  return (
    <mesh ref={ref} material={mat} renderOrder={-1} frustumCulled={false} raycast={() => null}>
      <sphereGeometry args={[30000, 32, 16]} />
    </mesh>
  )
}

// Luces, cielo y reflejos. Pasa suave de día a noche; la sombra sigue a la cámara.
export default function Environment({ time = 'dia' }) {
  const night = time === 'noche'
  const sun = useRef()
  const hemi = useRef()
  const lastSize = useRef(0)
  const { scene } = useThree()

  useFrame(({ camera, controls }, dt) => {
    const P = PRESETS[time] || PRESETS.dia
    const a = Math.min(1, dt * 1.5)
    for (const n of NUMS) cur[n] += (P[n] - cur[n]) * a
    for (const c of COLS) cur[c].lerp(P[c], a)
    cur.dir.lerp(P.dir, a).normalize()
    cityUniforms.uNight.value = cur.night
    waterUniforms.uSky.value.copy(cur.hor).lerp(cur.mid, 0.5)
    scene.background = null
    scene.environmentIntensity = cur.env
    const s = sun.current
    if (s) {
      s.intensity = cur.sunI
      s.color.copy(cur.sun)
      // La sombra cubre lo que se está mirando, cerca o lejos
      const target = controls?.target || new THREE.Vector3()
      const dist = camera.position.distanceTo(target)
      const size = THREE.MathUtils.clamp(dist * 0.7, 100, 1400)
      s.target.position.copy(target)
      s.target.updateMatrixWorld()
      s.position.copy(target).addScaledVector(cur.dir, 2000)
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
    if (hemi.current) hemi.current.intensity = cur.hemi
    materials.lampHead.emissiveIntensity = cur.lamps * 6
  })

  return (
    <>
      <Sky />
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
