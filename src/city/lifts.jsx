// Escaleras mecánicas y ascensores que andan (30/12, "dale vida a las escaleras mecánicas… y a los ascensores, que se
// puedan llamar, subir, bajar"). Datos de layout: L.escalators {x0,z0,y0 (abajo), x1,z1,y1 (arriba), w, dir 1 sube /
// −1 baja} y L.elevators {x, z, ry, w, y0, y1} (puerta del lado local −z). Estado compartido (lifts) que mueve
// <Lifts/> cada cuadro y que StreetView usa para pisar, ser llevado y llamar.
import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { crowd } from './People'

export const ESC_V = 0.65 // m/s a lo largo de la escalera
const LIFT_V = 1.6 // m/s
const DOOR_T = 0.9 // s en abrir/cerrar

export const lifts = { esc: [], el: [], doors: [], sig: '' }

// Prepara (una vez por layout) los ejes de las escaleras y el estado de los ascensores
export function setLiftData(L) {
  const sig = (L.escalators?.length || 0) + ':' + (L.elevators?.length || 0) + ':' + (L.elevators?.[0]?.x || 0) + ':' + (L.autoDoors?.length || 0)
  if (lifts.sig === sig) return
  lifts.sig = sig
  lifts.esc = (L.escalators || []).map((e) => {
    const len = Math.hypot(e.x1 - e.x0, e.z1 - e.z0) || 1
    return { ...e, len, ux: (e.x1 - e.x0) / len, uz: (e.z1 - e.z0) / len, ry: Math.atan2(e.x1 - e.x0, e.z1 - e.z0), slope: Math.atan2(e.y1 - e.y0, len) }
  })
  lifts.el = (L.elevators || []).map((e) => ({ ...e, c: Math.cos(e.ry), s: Math.sin(e.ry), y: e.y0, target: e.y0, door: 1, idle: 0 }))
  // Puertas automáticas (2/1/2027): L.autoDoors {x, z, y, ry, w (vano), h}; hojas de vidrio que se corren a los costados
  lifts.doors = (L.autoDoors || []).map((e) => ({ ...e, c: Math.cos(e.ry), s: Math.sin(e.ry), open: 0 }))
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
// from = dónde está parado ahora: si ya está adentro de la cabina, la cabina lo lleva aunque tenga la puerta cerrada y
// se mueva más de un paso por cuadro (2/1/2027, "la persona no viaja adentro, solo se mueve el ascensor": antes solo
// si la cabina se corría < 5 cm por cuadro, y a 30 cuadros/s se corre 5,3 cm → quedaba atrás)
export function liftFloor(x, z, y, from) {
  for (const e of lifts.el) {
    if (y < e.y0 - 1 || y > e.y1 + 1) continue
    const { lx, lz } = local(e, x, z)
    if (Math.abs(lx) > e.w / 2 || Math.abs(lz) > e.w / 2) continue
    if (Math.abs(e.y - y) < 0.6) {
      if (e.door > 0.6 || Math.abs(e.y - y) < 0.05) return e.y
      if (from) {
        const q = local(e, from.x, from.z)
        if (Math.abs(q.lx) <= e.w / 2 && Math.abs(q.lz) <= e.w / 2) return e.y
      }
    }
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

// ¿Alguien cerca de la puerta? (la cámara/quien camina y la gente de la ciudad, a ≤ 3,2 m de frente y medio vano + 1)
function doorStep(dt, cp, near) {
  const P = crowd.people || []
  for (const e of near) {
    let want = 0
    const chk = (x, z, y) => {
      if (Math.abs(y - e.y - 1) > 2.2) return
      const { lx, lz } = local(e, x, z)
      if (Math.abs(lx) < e.w / 2 + 1 && Math.abs(lz) < 3.2) want = 1
    }
    chk(cp.x, cp.z, cp.y - 1)
    if (crowd.me) chk(crowd.me.x, crowd.me.z, crowd.me.y ?? e.y)
    for (let i = 0; i < P.length && !want; i++) {
      const p = P[i]
      if (p && p.x !== undefined && Math.abs(p.x - e.x) < 6 && Math.abs(p.z - e.z) < 6) chk(p.x, p.z, p.y ?? e.y)
    }
    e.open = want ? Math.min(1, e.open + dt / 0.7) : Math.max(0, e.open - dt / 1.2)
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
  const nearDoor = useRef([])
  const leaves = useRef()
  const rails = useRef()
  const shaftF = useRef()
  const shaftG = useRef()
  const shaftD = useRef()
  const T = useRef(0)
  const MAXS = 640
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  const stepMat = mat('step', { color: '#6f757c', metalness: 0.6, roughness: 0.45 })
  const frame = mat('frame', { color: '#5f6368', metalness: 0.7, roughness: 0.35 })
  const glass = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#dfefff', transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, depthWrite: false }), [])
  const floorM = mat('lfloor', { color: '#3a3d42', roughness: 0.8 })
  const lightM = mat('llight', { color: '#ffffff', emissive: '#fff3dd', emissiveIntensity: 1.4 })
  const doorM = mat('ldoor', { color: '#b8bfc6', metalness: 0.8, roughness: 0.3 })
  const steelM = mat('lsteel', { color: '#9aa1a8', metalness: 0.85, roughness: 0.28 })
  const tint = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#8fa9b8', transparent: true, opacity: 0.38, roughness: 0.08, metalness: 0.2, depthWrite: false }), [])
  const o = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, dt) => {
    const k = Math.min(dt, 0.05)
    step(k)
    T.current += k
    const cp = camera.position
    // Cercanos (cada ~0,5 s)
    if (Math.floor(T.current * 2) !== Math.floor((T.current - k) * 2) || !nearEsc.current.length) {
      nearEsc.current = lifts.esc.filter((e) => Math.hypot(e.x0 - cp.x, e.z0 - cp.z) < 160)
      nearDoor.current = lifts.doors.filter((e) => Math.hypot(e.x - cp.x, e.z - cp.z) < 120).slice(0, 24)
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
    // Puertas automáticas: dos hojas de vidrio con marco que se corren hacia los costados del vano
    doorStep(k, cp, nearDoor.current)
    if (leaves.current && rails.current) {
      let n = 0
      let r = 0
      for (const e of nearDoor.current) {
        const hw = e.w / 4
        const ease = e.open * e.open * (3 - 2 * e.open)
        for (const sd of [-1, 1]) {
          const lx = sd * (hw + ease * (e.w / 2 - 0.12))
          const put = (m, i, ox, oy, sx, sy, sz) => {
            const wx = lx + ox
            o.position.set(e.x + wx * e.c, e.y + oy, e.z - wx * e.s)
            o.rotation.set(0, e.ry, 0)
            o.scale.set(sx, sy, sz)
            o.updateMatrix()
            m.setMatrixAt(i, o.matrix)
          }
          put(leaves.current, n++, 0, e.h / 2, e.w / 2 - 0.08, e.h - 0.12, 0.03)
          // Marco de la hoja: dos parantes, zócalo y travesaño de arriba
          for (const sx of [-1, 1]) put(rails.current, r++, sx * (e.w / 4 - 0.07), e.h / 2, 0.07, e.h - 0.08, 0.06)
          put(rails.current, r++, 0, 0.09, e.w / 2 - 0.08, 0.16, 0.06)
          put(rails.current, r++, 0, e.h - 0.06, e.w / 2 - 0.08, 0.08, 0.06)
        }
      }
      leaves.current.count = n
      rails.current.count = r
      leaves.current.instanceMatrix.needsUpdate = true
      rails.current.instanceMatrix.needsUpdate = true
    }
    // Hueco del ascensor (2/1/2027, "los ascensores son muy fantasmas"): columnas de acero en las esquinas, travesaños
    // en cada piso y arriba, vidrio entintado en los 3 lados sin puerta, y en el de la puerta: marco y puertas de piso
    // (dos hojas) en cada parada que se abren solo con la cabina ahí
    if (shaftF.current && shaftG.current && shaftD.current) {
      let nf = 0
      let ng = 0
      let nd = 0
      const put = (m, i, e, lx, y, lz, sx, sy, sz) => {
        o.position.set(e.x + lx * e.c + lz * e.s, y, e.z - lx * e.s + lz * e.c)
        o.rotation.set(0, e.ry, 0)
        o.scale.set(sx, sy, sz)
        o.updateMatrix()
        m.setMatrixAt(i, o.matrix)
      }
      for (const e of nearEl.current) {
        const W = e.w + 0.2
        const hw = W / 2
        const yb = e.y0 - 0.15
        const yt = e.y1 + H + 0.35
        const HT = yt - yb
        for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(shaftF.current, nf++, e, a * hw, yb + HT / 2, b * hw, 0.1, HT, 0.1)
        for (const yy of [e.y0, e.y0 + H + 0.1, e.y1, e.y1 + H + 0.1, yt]) {
          if (yy > yt + 0.01) continue
          for (const [lx, lz, sx, sz] of [[0, -hw, W, 0.1], [0, hw, W, 0.1], [-hw, 0, 0.1, W], [hw, 0, 0.1, W]]) put(shaftF.current, nf++, e, lx, yy, lz, sx, 0.12, sz)
        }
        // Tapa arriba
        put(shaftF.current, nf++, e, 0, yt + 0.06, 0, W + 0.1, 0.12, W + 0.1)
        // Vidrio entintado: atrás y costados enteros
        put(shaftG.current, ng++, e, 0, yb + HT / 2, hw - 0.02, W - 0.1, HT - 0.1, 0.02)
        for (const sd of [-1, 1]) put(shaftG.current, ng++, e, sd * (hw - 0.02), yb + HT / 2, 0, 0.02, HT - 0.1, W - 0.1)
        // Frente: vidrio entre paradas y puertas de piso en cada una
        const stops = [e.y0, e.y1]
        let yc = yb
        for (const ys of stops) {
          if (ys - yc > 0.1) put(shaftG.current, ng++, e, 0, (yc + ys) / 2, -hw + 0.02, W - 0.1, ys - yc, 0.02)
          const here = Math.abs(e.y - ys) < 0.05 ? e.door : 0
          const ease = here * here * (3 - 2 * here)
          for (const sd of [-1, 1]) put(shaftD.current, nd++, e, sd * (e.w / 4 + ease * (e.w / 2 - 0.1)), ys + H / 2, -hw - 0.03, e.w / 2, H, 0.04)
          // Dintel del piso
          put(shaftF.current, nf++, e, 0, ys + H + 0.05, -hw - 0.05, W, 0.1, 0.08)
          yc = ys + H + 0.1
        }
        if (yt - yc > 0.1) put(shaftG.current, ng++, e, 0, (yc + yt) / 2, -hw + 0.02, W - 0.1, yt - yc, 0.02)
      }
      for (const [m, n] of [[shaftF, nf], [shaftG, ng], [shaftD, nd]]) {
        m.current.count = n
        m.current.instanceMatrix.needsUpdate = true
      }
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
    [steelM, (w) => [w, H - 0.1, 0.03, 0, H / 2, w / 2 - 0.01]],
    ...[-1, 1].map((sd) => [steelM, (w) => [0.03, 0.9, w, (sd * w) / 2, 0.45, 0]]),
    [frame, (w) => [w * 0.8, 0.05, 0.04, 0, 0.95, w / 2 - 0.04]],
  ]
  return (
    <group>
      <instancedMesh ref={steps} args={[geo, stepMat, MAXS]} frustumCulled={false} />
      <instancedMesh ref={leaves} args={[geo, glass, 48]} frustumCulled={false} />
      <instancedMesh ref={shaftF} args={[geo, frame, 8 * 40]} frustumCulled={false} />
      <instancedMesh ref={shaftG} args={[geo, tint, 8 * 8]} frustumCulled={false} />
      <instancedMesh ref={shaftD} args={[geo, doorM, 8 * 4]} frustumCulled={false} />
      <instancedMesh ref={rails} args={[geo, frame, 192]} frustumCulled={false} />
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
