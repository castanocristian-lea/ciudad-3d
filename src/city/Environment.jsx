import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Stars } from '@react-three/drei'
import * as THREE from 'three'
import { cityUniforms, materials, subUniforms, waterUniforms } from './materials'

// Momentos del día: el cielo, el sol y las luces pasan suave de uno a otro
const C = (h) => new THREE.Color(h)
const PRESETS = {
  dia: { top: C('#3f7fd0'), mid: C('#9cc9ef'), hor: C('#f3e6cf'), sun: C('#ffeccc'), sunI: 4.3, dir: new THREE.Vector3(0.62, 0.55, 0.42), hemi: 0.8, env: 0.36, night: 0, lamps: 0 },
  atardecer: { top: C('#2c3f78'), mid: C('#d98c6a'), hor: C('#ffc67a'), sun: C('#ffb873'), sunI: 4.2, dir: new THREE.Vector3(0.85, 0.32, 0.5), hemi: 0.62, env: 0.5, night: 0.22, lamps: 0.5 },
  noche: { top: C('#03060f'), mid: C('#0b1430'), hor: C('#25304f'), sun: C('#9fb4ff'), sunI: 0.35, dir: new THREE.Vector3(-0.4, 0.75, 0.3), hemi: 0.16, env: 0.06, night: 1, lamps: 1 },
}
const cur = {
  top: C('#3f7fd0'), mid: C('#9cc9ef'), hor: C('#f3e6cf'), sun: C('#ffeccc'), sunI: 4.3, dir: new THREE.Vector3(0.62, 0.55, 0.42), hemi: 0.58, env: 0.5, night: 0, lamps: 0,
}
const _r = new THREE.Vector3()
const _u = new THREE.Vector3()
const _p = new THREE.Vector3()
const _up = new THREE.Vector3(0, 1, 0)
const NUMS = ['sunI', 'hemi', 'env', 'night', 'lamps']
const COLS = ['top', 'mid', 'hor', 'sun']

// Cielo con degradé (más claro y cálido en el horizonte)
function makeSkyMat() {
  return new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uTop: { value: new THREE.Color() },
          uMid: { value: new THREE.Color() },
          uHor: { value: new THREE.Color() },
          uSunDir: { value: new THREE.Vector3(0, 1, 0) },
          uSunCol: { value: new THREE.Color() },
          uNight: { value: 0 },
          uTime: { value: 0 },
        },
        vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
        // Degradé + sol con halo + nubes que se mueven despacio (ruido fractal proyectado en el cielo)
        fragmentShader: `uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHor; uniform vec3 uSunDir; uniform vec3 uSunCol;
          uniform float uNight; uniform float uTime; varying vec3 vDir;
          float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float ns(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);
            return mix(mix(hs(i), hs(i+vec2(1,0)), f.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), f.x), f.y); }
          float fbm(vec2 p){ float v = 0.0; float a = 0.5; for (int k = 0; k < 5; k++){ v += a * ns(p); p *= 2.03; a *= 0.5; } return v; }
          void main(){ vec3 d = normalize(vDir); float h = max(d.y, 0.0);
            vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.18, h));
            c = mix(c, uTop, smoothstep(0.18, 0.8, h));
            float sd = max(dot(d, normalize(uSunDir)), 0.0);
            c += uSunCol * (pow(sd, 6.0) * 0.18 + pow(sd, 60.0) * 0.35) * (1.0 - uNight);
            c = mix(c, uSunCol * 1.6 + 0.4, smoothstep(0.9993, 0.9997, sd) * (1.0 - uNight));
            if (d.y > 0.0) {
              vec2 uv = d.xz / (d.y + 0.12) * 1.3 + vec2(uTime * 0.004, uTime * 0.0015);
              float n = fbm(uv);
              float cl = smoothstep(0.52, 0.78, n) * smoothstep(0.0, 0.12, d.y);
              vec3 lit = mix(vec3(1.0), uSunCol, 0.35) * (1.0 - uNight * 0.85) + uHor * 0.08;
              vec3 shade = mix(uMid, vec3(0.62, 0.66, 0.72), 0.5) * (1.0 - uNight * 0.8);
              vec3 cc = mix(shade, lit, smoothstep(0.5, 0.95, n + sd * 0.25));
              c = mix(c, cc, cl * 0.9);
            }
            gl_FragColor = vec4(c, 1.0); }`,
      })
}
function skyUniforms(mat) {
  mat.uniforms.uTop.value.copy(cur.top)
  mat.uniforms.uMid.value.copy(cur.mid)
  mat.uniforms.uHor.value.copy(cur.hor)
  mat.uniforms.uSunDir.value.copy(cur.dir)
  mat.uniforms.uSunCol.value.copy(cur.sun)
  mat.uniforms.uNight.value = cur.night
}

function Sky({ radius = 30000, follow = true }) {
  const mat = useMemo(makeSkyMat,
    [],
  )
  const ref = useRef()
  useFrame(({ camera }) => {
    skyUniforms(mat)
    mat.uniforms.uTime.value += 0.016
    if (follow) ref.current?.position.copy(camera.position)
  })
  return (
    <mesh ref={ref} material={mat} renderOrder={-1} frustumCulled={false} raycast={() => null}>
      <sphereGeometry args={[radius, 32, 16]} />
    </mesh>
  )
}

// Reflejos (scene.environment) = el cielo + suelo + brillo del sol, horneados con PMREM fuera del cuadro.
// Antes era <Environment> de drei: su contador de cuadros se reiniciaba en cada render de React y lo
// rehacía una y otra vez, y el cuadro en que lo rehacía salía NEGRO (la pantalla titilaba).
function SkyReflections({ time }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const env = useMemo(() => {
    const sc = new THREE.Scene()
    const skyMat = makeSkyMat()
    sc.add(new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), skyMat))
    const ground = new THREE.Mesh(new THREE.CircleGeometry(390, 32), new THREE.MeshBasicMaterial({ color: '#3c4038' }))
    ground.rotation.x = -Math.PI / 2
    ground.position.y = -3
    sc.add(ground)
    const light = (geo, pos, scale) => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide }))
      m.position.set(...pos)
      m.scale.set(...scale)
      m.lookAt(0, 0, 0)
      sc.add(m)
      return m
    }
    const ring = light(new THREE.RingGeometry(0.5, 1, 64), [120, 110, 80], [10, 10, 10])
    const rect = light(new THREE.PlaneGeometry(1, 1), [150, 30, 60], [120, 30, 1])
    return { sc, skyMat, ground, ring, rect }
  }, [])
  const pmrem = useMemo(() => new THREE.PMREMGenerator(gl), [gl])
  const rt = useRef(null)
  useEffect(() => {
    const night = time === 'noche'
    const bake = () => {
      skyUniforms(env.skyMat)
      env.ground.material.color.set(night ? '#06080c' : '#3c4038')
      env.ring.material.color.set('#ffffff').multiplyScalar(night ? 0.2 : 3)
      env.rect.material.color.set('#fff0d8').multiplyScalar(night ? 0.1 : 0.8)
      const next = pmrem.fromScene(env.sc, 0, 0.1, 1000)
      scene.environment = next.texture
      rt.current?.dispose()
      rt.current = next
    }
    // El cielo pasa suave al nuevo momento (~3 s): se hornea unas pocas veces durante el cambio
    const timers = [100, 700, 1500, 2500, 4000].map((ms) => setTimeout(bake, ms))
    return () => timers.forEach(clearTimeout)
  }, [time, env, pmrem, scene])
  useEffect(
    () => () => {
      scene.environment = null
      rt.current?.dispose()
      pmrem.dispose()
    },
    [pmrem, scene],
  )
  return null
}

// Luces, cielo y reflejos. Pasa suave de día a noche; la sombra sigue a la cámara.
export default function Environment({ time = 'dia' }) {
  const night = time === 'noche'
  const sun = useRef()
  const hemi = useRef()
  const lastSize = useRef(0)
  const { scene, gl } = useThree()
  // Sombras más livianas (28/12): el mapa de sombra se rehace cada cuadro solo cerca del suelo; de más arriba cada 2–4
  // cuadros (los autos que se mueven casi no se notan desde ahí), y siempre que se mueve la cámara o el sol
  const shadowT = useRef({ n: 0, x: NaN, z: NaN, d: 0, sx: 0 })
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    return () => {
      gl.shadowMap.autoUpdate = true
    }
  }, [gl])

  useFrame(({ camera, controls }, dt) => {
    const P = PRESETS[time] || PRESETS.dia
    const a = Math.min(1, dt * 1.5)
    for (const n of NUMS) cur[n] += (P[n] - cur[n]) * a
    for (const c of COLS) cur[c].lerp(P[c], a)
    cur.dir.lerp(P.dir, a).normalize()
    cityUniforms.uNight.value = cur.night
    cityUniforms.uSkyTop.value.copy(cur.top).lerp(cur.mid, 0.35)
    cityUniforms.uSkyHor.value.copy(cur.hor).lerp(cur.mid, 0.3)
    cityUniforms.uTime.value += dt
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
      // La sombra se mueve de a un texel (si no, los bordes tiemblan cuando se mueve la cámara)
      const texel = (lastSize.current * 2) / 4096 || 1
      const snap = (v) => Math.round(v / texel) * texel
      // Se ajusta en los ejes de la luz (no del mundo)
      const rt = _r.crossVectors(_up, cur.dir).normalize()
      const ul = _u.crossVectors(cur.dir, rt).normalize()
      const sp = _p.copy(rt).multiplyScalar(snap(target.dot(rt))).addScaledVector(ul, snap(target.dot(ul))).addScaledVector(cur.dir, target.dot(cur.dir))
      s.target.position.copy(sp)
      s.target.updateMatrixWorld()
      s.position.copy(sp).addScaledVector(cur.dir, 2000)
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
      const st = shadowT.current
      const every = dist < 260 ? 1 : dist < 700 ? 2 : 4
      const moved = Math.abs(sp.x - st.x) > 0.01 || Math.abs(sp.z - st.z) > 0.01 || Math.abs(size - st.d) > 0.01 || Math.abs(cur.dir.x - st.sx) > 1e-5
      if (moved || ++st.n >= every) {
        gl.shadowMap.needsUpdate = true
        st.n = 0
        st.x = sp.x
        st.z = sp.z
        st.d = size
        st.sx = cur.dir.x
      }
    }
    // Bajo tierra (subte, pasillos, túneles) no llega el sol: la luz de ambiente queda como de día a cualquier hora
    cur.ug = (cur.ug || 0) + ((subUniforms.camIn ? 1 : 0) - (cur.ug || 0)) * Math.min(1, dt * 3)
    scene.environmentIntensity = cur.env + (Math.max(cur.env, PRESETS.dia.env) - cur.env) * cur.ug
    if (hemi.current) hemi.current.intensity = cur.hemi + (Math.max(cur.hemi, PRESETS.dia.hemi) - cur.hemi) * cur.ug
    materials.lampHead.emissiveIntensity = cur.lamps * 6
  })

  return (
    <>
      <Sky />
      <hemisphereLight ref={hemi} args={['#dde6f0', '#8a8070', 1.0]} />
      <directionalLight ref={sun} castShadow intensity={3.2} shadow-mapSize={[4096, 4096]} shadow-bias={-0.0003} />
      {/* Reflejos suaves en vidrios y agua, sin descargar nada */}
      {/* Reflejos = el cielo real (con nubes) + suelo oscuro + brillo del sol; se rehace al cambiar el momento del día */}
      <SkyReflections time={time} />
      {night && <Stars radius={8000} depth={300} count={6000} factor={30} fade speed={0.4} />}
    </>
  )
}
