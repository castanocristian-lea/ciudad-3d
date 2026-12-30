// Escaleras mecánicas y ascensores que andan (30/12, "dale vida a las escaleras mecánicas… y a los ascensores, que se
// puedan llamar, subir, bajar"). Datos de layout: L.escalators {x0,z0,y0 (abajo), x1,z1,y1 (arriba), w, dir 1 sube /
// −1 baja} y L.elevators {x, z, ry, w, y0, y1} (puerta del lado local −z). Estado compartido (lifts) que mueve
// <Lifts/> cada cuadro y que StreetView usa para pisar, ser llevado y llamar.
import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

export const ESC_V = 0.65 // m/s a lo largo de la escalera
const LIFT_V = 1.6 // m/s
const DOOR_T = 0.9 // s en abrir/cerrar

export const lifts = { esc: [], el: [], sig: '' }

// Prepara (una vez por layout) los ejes de las escaleras y el estado de los ascensores
export function setLiftData(L) {
  const sig = (L.escalators?.length || 0) + ':' + (L.elevators?.length || 0) + ':' + (L.elevators?.[0]?.x || 0)
  if (lifts.sig === sig) return
  lifts.sig = sig
  lifts.esc = (L.escalators || []).map((e) => {
    const len = Math.hypot(e.x1 - e.x0, e.z1 - e.z0) || 1
    return { ...e, len, ux: (e.x1 - e.x0) / len, uz: (e.z1 - e.z0) / len, ry: Math.atan2(e.x1 - e.x0, e.z1 - e.z0), slope: Math.atan2(e.y1 - e.y0, len) }
  })
  lifts.el = (L.elevators || []).map((e) => ({ ...e, c: Math.cos(e.ry), s: Math.sin(e.ry), y: e.y0, target: e.y0, door: 1, idle: 0 }))
}

const local = (e, x, z) => {
  const dx = x - e.x
  const dz = z - e.z
  return { lx: dx * e.c - dz * e.s, lz: dx * e.s + dz * e.c }
}

// Sobre una escalera (a la altura de su rampa ± 0,7 m): { e, y, t, lat } o null; side = está al costado (contra la
// baranda) → no se puede salir por ahí
export function escAt(x, z, y) {
  for (const e of lifts.esc) {
    const dx = x - e.x0
    const dz = z - e.z0
    const t = dx * e.ux + dz * e.uz
    if (t < -0.2 || t > e.len + 0.2) continue
    const lat = dx * e.uz - dz * e.ux
    const ey = e.y0 + ((e.y1 - e.y0) * Math.max(0, Math.min(e.len, t))) / e.len
    if (Math.abs(ey - y) > 0.75) continue
    if (Math.abs(lat) <= e.w / 2) return { e, y: ey, t, lat }
    if (Math.abs(lat) < e.w / 2 + 0.7 && t > 0.3 && t < e.len - 0.3) return { e, y: ey, t, lat, side: true }
  }
  return null
}

// Ascensor en (x,z) a la altura y: número = piso de la cabina (está adentro y la cabina está ahí), false = hueco sin
// cabina (no se pasa), null = no hay ascensor
export function liftFloor(x, z, y) {
  for (const e of lifts.el) {
    if (y < e.y0 - 1 || y > e.y1 + 1) continue
    const { lx, lz } = local(e, x, z)
    if (Math.abs(lx) > e.w / 2 || Math.abs(lz) > e.w / 2) continue
    if (Math.abs(e.y - y) < 0.6 && (e.door > 0.6 || Math.abs(e.y - y) < 0.05)) return e.y
    return false
  }
  return null
}

// Ascensor cercano para el cartel: adentro (mandarlo al otro piso) o en la puerta (llamarlo)
export function liftNear(x, z, y) {
  let best = null
  for (const e of lifts.el) {
    const { lx, lz } = local(e, x, z)
    const inside = Math.abs(lx) <= e.w / 2 && Math.abs(lz) <= e.w / 2 && Math.abs(e.y - y) < 0.6
    const lvl = Math.abs(y - e.y0) < 0.8 ? e.y0 : Math.abs(y - e.y1) < 0.8 ? e.y1 : null
    if (!inside && (lvl === null || Math.hypot(lx, lz) > e.w / 2 + 2.2)) continue
    const d = Math.hypot(lx, lz)
    if (best && d >= best.d) continue
    const top = e.y1
    best = {
      d,
      e,
      inside,
      x: e.x,
      z: e.z,
      y: inside ? e.y : lvl,
      text: inside ? (Math.abs(e.y - top) < 0.3 ? '⏎ Enter: bajar' : '⏎ Enter: subir') : Math.abs(e.y - lvl) < 0.05 && e.door > 0.9 ? 'Ascensor abierto: entrá' : '⏎ Enter: llamar el ascensor',
    }
  }
  return best
}

// Enter: adentro lo manda al otro piso; afuera lo llama a este piso
export function pressLift(h) {
  const e = h.e
  if (h.inside) e.target = Math.abs(e.y - e.y1) < 0.3 ? e.y0 : e.y1
  else e.target = h.y
  e.idle = 0
}

function step(dt) {
  for (const e of lifts.el) {
    const go = Math.abs(e.target - e.y) > 0.01
    if (go) {
      // Cierra, viaja, abre
      if (e.door > 0) e.door = Math.max(0, e.door - dt / DOOR_T)
      else {
        const d = e.target - e.y
        e.y += Math.sign(d) * Math.min(Math.abs(d), LIFT_V * dt)
      }
    } else {
      e.y = e.target
      e.door = Math.min(1, e.door + dt / DOOR_T)
    }
  }
}

const mats = {}
const mat = (k, o) => (mats[k] ||= new THREE.MeshStandardMaterial(o))

// Dibujo: escalones que corren (las escaleras a < 160 m de la cámara) y las cabinas de los 8 ascensores más cercanos
export function Lifts({ layout }) {
  const { camera } = useThree()
  useMemo(() => layout && setLiftData(layout), [layout])
  const steps = useRef()
  const cabs = useRef([])
  const nearEl = useRef([])
  const nearEsc = useRef([])
  const T = useRef(0)
  const MAXS = 640
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  const stepMat = mat('step', { color: '#6f757c', metalness: 0.6, roughness: 0.45 })
  const frame = mat('frame', { color: '#5f6368', metalness: 0.7, roughness: 0.35 })
  const glass = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#dfefff', transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, depthWrite: false }), [])
  const floorM = mat('lfloor', { color: '#3a3d42', roughness: 0.8 })
  const lightM = mat('llight', { color: '#ffffff', emissive: '#fff3dd', emissiveIntensity: 1.4 })
  const doorM = mat('ldoor', { color: '#b8bfc6', metalness: 0.8, roughness: 0.3 })
  const o = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, dt) => {
    const k = Math.min(dt, 0.05)
    step(k)
    T.current += k
    const cp = camera.position
    // Cercanos (cada ~0,5 s)
    if (Math.floor(T.current * 2) !== Math.floor((T.current - k) * 2) || !nearEsc.current.length) {
      nearEsc.current = lifts.esc.filter((e) => Math.hypot(e.x0 - cp.x, e.z0 - cp.z) < 160)
      nearEl.current = lifts.el
        .map((e) => [Math.hypot(e.x - cp.x, e.z - cp.z), e])
        .filter((a) => a[0] < 200)
        .sort((a, b) => a[0] - b[0])
        .slice(0, 8)
        .map((a) => a[1])
    }
    // Escalones: pedada 0,4 m, alzada según la pendiente; corren a ESC_V en el sentido de la escalera
    const m = steps.current
    if (m) {
      let n = 0
      for (const e of nearEsc.current) {
        const P = 0.4
        const cnt = Math.floor(e.len / P)
        const rise = (e.y1 - e.y0) / e.len
        const off = ((T.current * ESC_V * e.dir) % P + P) % P
        for (let i = 0; i < cnt && n < MAXS; i++) {
          const t = Math.min(e.len - 0.2, i * P + off)
          const y = e.y0 + rise * t
          o.position.set(e.x0 + e.ux * t, y - 0.1 - 0.012, e.z0 + e.uz * t)
          o.rotation.set(0, e.ry, 0)
          o.scale.set(e.w * 0.96, 0.2, P - 0.03)
          o.updateMatrix()
          m.setMatrixAt(n++, o.matrix)
        }
      }
      m.count = n
      m.instanceMatrix.needsUpdate = true
    }
    // Cabinas
    cabs.current.forEach((g, i) => {
      if (!g) return
      const e = nearEl.current[i]
      g.visible = !!e
      if (!e) return
      g.position.set(e.x, e.y, e.z)
      g.rotation.set(0, e.ry, 0)
      const w = e.w
      // hojas de la puerta (lado −z): se corren a los costados
      const dl = g.userData.doorL
      const dr = g.userData.doorR
      if (dl && dr) {
        dl.position.x = -w / 4 - e.door * (w / 2 - 0.08)
        dr.position.x = w / 4 + e.door * (w / 2 - 0.08)
        dl.scale.x = dr.scale.x = w / 2
        dl.position.z = dr.position.z = -w / 2 + 0.02
      }
      g.userData.parts?.forEach((p) => {
        const [sx, sy, sz, px, py, pz] = p.userData.f(w)
        p.scale.set(sx, sy, sz)
        p.position.set(px, py, pz)
      })
    })
  })
  const H = 2.3
  // piezas de la cabina en función del ancho w: [escala x,y,z, posición x,y,z]
  const PARTS = [
    [floorM, (w) => [w, 0.06, w, 0, 0.03, 0]],
    [frame, (w) => [w + 0.06, 0.1, w + 0.06, 0, H, 0]],
    [lightM, (w) => [w * 0.5, 0.02, w * 0.5, 0, H - 0.01, 0]],
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [frame, (w) => [0.06, H, 0.06, (a * w) / 2, H / 2, (b * w) / 2]]),
    [glass, (w) => [0.02, H - 0.1, w, -w / 2, H / 2, 0]],
    [glass, (w) => [0.02, H - 0.1, w, w / 2, H / 2, 0]],
    [glass, (w) => [w, H - 0.1, 0.02, 0, H / 2, w / 2]],
    [frame, (w) => [w * 0.8, 0.05, 0.04, 0, 0.95, w / 2 - 0.04]],
  ]
  return (
    <group>
      <instancedMesh ref={steps} args={[geo, stepMat, MAXS]} frustumCulled={false} />
      {Array.from({ length: 8 }, (_, i) => (
        <group
          key={i}
          visible={false}
          ref={(g) => {
            cabs.current[i] = g
            if (g) {
              g.userData.parts = g.children.filter((c) => c.userData.f)
              g.userData.doorL = g.children.find((c) => c.userData.door === 'L')
              g.userData.doorR = g.children.find((c) => c.userData.door === 'R')
            }
          }}
        >
          {PARTS.map(([m, f], j) => (
            <mesh key={j} geometry={geo} material={m} userData={{ f }} />
          ))}
          <mesh geometry={geo} material={doorM} userData={{ door: 'L' }} position={[0, H / 2, 0]} scale={[0.8, H - 0.1, 0.03]} />
          <mesh geometry={geo} material={doorM} userData={{ door: 'R' }} position={[0, H / 2, 0]} scale={[0.8, H - 0.1, 0.03]} />
        </group>
      ))}
    </group>
  )
}
if (import.meta.env.DEV && typeof window !== 'undefined') window.__lifts = lifts
