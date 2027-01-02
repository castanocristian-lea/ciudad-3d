import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { CAR_KINDS, EMERGENCY, carGeos, materials, sameCar } from './city/materials'
import { audio as getAudio, makeEngine, makeSiren } from './city/sound'
import { NAV } from './Navigation'
import { live, signalLight } from './city/Traffic'
import { signalAxis } from './city/layout'
import { cityUniforms } from './city/materials'

// Manejar un auto por la ciudad, desde adentro (o desde atrás con C).
// W/↑ acelera · S/↓ frena y da marcha atrás · A/D o ←/→ dobla · Espacio freno de mano · C cambia la cámara · Esc sale.
// Solo por calles: si se sale del asfalto, choca y frena.
// Velocidad máxima (m/s) y aceleración en primera (m/s²) por vehículo; marchas: hasta qué velocidad llega cada una
const TOP = { taxi: 50, sedan: 52, hatch: 47, suv: 48, van: 40, mini: 42, policia: 58, ambulancia: 44, camion: 31, bomberos: 33, moto: 62 }
const ACC = { taxi: 4.4, sedan: 4.6, hatch: 4.2, suv: 4.2, van: 3.2, mini: 3.8, policia: 5.4, ambulancia: 3.4, camion: 2.1, bomberos: 2.3, moto: 6.5 }
const GEARS = [0.17, 0.32, 0.5, 0.68, 0.85, 1.01]
const SEAT = { taxi: [0.38, 1.12, -0.25], bomberos: [0.6, 2.4, 3.3], sedan: [0.38, 1.12, -0.25], hatch: [0.36, 1.12, -0.2], suv: [0.4, 1.45, -0.2], van: [0.42, 1.7, 0.9], mini: [0.32, 1.08, -0.15], policia: [0.38, 1.12, -0.25], ambulancia: [0.44, 1.75, 1.2], camion: [0.55, 2.35, 2.9], moto: [0, 1.95, -0.25] }

// Bocina: dos tonos mientras se mantiene la tecla
let audio = null
function hornOn() {
  try {
    audio = getAudio()
    if (!audio) return () => {}
    const gain = audio.createGain()
    gain.gain.setValueAtTime(0, audio.currentTime)
    gain.gain.linearRampToValueAtTime(0.35, audio.currentTime + 0.03)
    const filt = audio.createBiquadFilter()
    filt.type = 'lowpass'
    filt.frequency.value = 2200
    const osc = [392, 494].map((f) => {
      const o = audio.createOscillator()
      o.type = 'sawtooth'
      o.frequency.value = f
      o.connect(filt)
      o.start()
      return o
    })
    filt.connect(gain).connect(audio.destination)
    return () => {
      gain.gain.cancelScheduledValues(audio.currentTime)
      gain.gain.setValueAtTime(gain.gain.value, audio.currentTime)
      gain.gain.linearRampToValueAtTime(0, audio.currentTime + 0.06)
      osc.forEach((o) => o.stop(audio.currentTime + 0.08))
    }
  } catch {
    return () => {}
  }
}
// Tic-tac del guiño
function tick(hi) {
  if (!audio) return
  const o = audio.createOscillator()
  const gn = audio.createGain()
  o.type = 'square'
  o.frequency.value = hi ? 1400 : 1100
  gn.gain.setValueAtTime(0.12, audio.currentTime)
  gn.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.03)
  o.connect(gn).connect(audio.destination)
  o.start()
  o.stop(audio.currentTime + 0.04)
}

// Obstáculos: edificios, cajas altas (barandas, carteles, postes) y autos estacionados, en una grilla
const CELL = 8
function buildGrid(layout, hide) {
  const g = new Map()
  const add = (o) => {
    const r = Math.hypot(o.w, o.d) / 2
    for (let i = Math.floor((o.x - r) / CELL); i <= Math.floor((o.x + r) / CELL); i++)
      for (let j = Math.floor((o.z - r) / CELL); j <= Math.floor((o.z + r) / CELL); j++) {
        const k = i * 100003 + j
        if (!g.has(k)) g.set(k, [])
        g.get(k).push(o)
      }
  }
  for (const key of ['towers', 'shops', 'houses']) for (const b of layout?.[key] || []) add({ x: b.x, z: b.z, w: b.w, d: b.d, ry: b.ry || 0, y0: b.y, y1: b.y + b.h })
  for (const b of layout?.boxes || []) if (!b.drive && (b.h >= 0.5 || b.y > 0.5)) if (b.w < 60 && b.d < 60 && (b.h >= 0.5 || (b.d > 1 && b.w < 0.2 && b.h > 0.1))) add({ x: b.x, z: b.z, w: Math.max(b.w, 0.15), d: Math.max(b.d, 0.15), ry: b.ry || 0, y0: b.y, y1: b.y + b.h })
  for (const c of layout?.cars || []) if (!sameCar(c, hide) && (c.parked || c.ri === undefined)) add({ x: c.x, z: c.z, w: 1.9, d: 4.5, ry: c.ry || 0, y0: c.y, y1: c.y + 1.5 })
  return g
}
function hitsGrid(g, x, y, z, yaw) {
  const fx = Math.sin(yaw)
  const fz = Math.cos(yaw)
  for (const k of [-1.5, 0, 1.5]) {
    const cx = x + fx * k
    const cz = z + fz * k
    const list = g.get(Math.floor(cx / CELL) * 100003 + Math.floor(cz / CELL))
    if (!list) continue
    for (const o of list) {
      if (o.y1 < y + 0.5 || o.y0 > y + 1.6) continue
      const c = Math.cos(o.ry)
      const sn = Math.sin(o.ry)
      const dx = cx - o.x
      const dz = cz - o.z
      const lx = dx * c - dz * sn
      const lz = dx * sn + dz * c
      const qx = Math.max(-o.w / 2, Math.min(o.w / 2, lx))
      const qz = Math.max(-o.d / 2, Math.min(o.d / 2, lz))
      if (Math.hypot(lx - qx, lz - qz) < 0.95) return true
    }
  }
  // Tranvías (cada módulo: 2,5 × 9,4 m)
  for (const m of live.tramSecs || []) {
    const dx = m.x - x
    const dz = m.z - z
    if (dx * dx + dz * dz > 100 || Math.abs(m.y - y) > 3) continue
    const c = Math.cos(m.ry)
    const sn = Math.sin(m.ry)
    for (const k of [-1.5, 0, 1.5]) {
      const lx = (x + fx * k - m.x) * c - (z + fz * k - m.z) * sn
      const lz = (x + fx * k - m.x) * sn + (z + fz * k - m.z) * c
      const qx = Math.max(-1.25, Math.min(1.25, lx))
      const qz = Math.max(-4.7, Math.min(4.7, lz))
      if (Math.hypot(lx - qx, lz - qz) < 0.95) return true
    }
  }
  // Autos que circulan
  for (const m of live.cars) {
    const dx = m.x - x
    const dz = m.z - z
    if (dx * dx + dz * dz > 49) continue
    const c = Math.cos(m.ry)
    const sn = Math.sin(m.ry)
    for (const k of [-1.5, 0, 1.5]) {
      const lx = (x + fx * k - m.x) * c - (z + fz * k - m.z) * sn
      const lz = (x + fx * k - m.x) * sn + (z + fz * k - m.z) * c
      const qx = Math.max(-0.95, Math.min(0.95, lx))
      const qz = Math.max(-2.25, Math.min(2.25, lz))
      if (Math.hypot(lx - qx, lz - qz) < 0.95) return true
    }
  }
  return false
}

// Índice por celdas de 20 m para buscar la calle más cercana rápido (a mucha velocidad se consulta varias veces por cuadro)
function indexSegs(segs) {
  const C = 20
  const cells = new Map()
  for (const s of segs) {
    const r = s.half + 2
    const x0 = Math.floor((Math.min(s.a.x, s.b.x) - r) / C)
    const x1 = Math.floor((Math.max(s.a.x, s.b.x) + r) / C)
    const z0 = Math.floor((Math.min(s.a.z, s.b.z) - r) / C)
    const z1 = Math.floor((Math.max(s.a.z, s.b.z) + r) / C)
    for (let i = x0; i <= x1; i++)
      for (let j = z0; j <= z1; j++) {
        const k = i + ',' + j
        if (!cells.has(k)) cells.set(k, [])
        cells.get(k).push(s)
      }
  }
  segs.cells = cells
  return segs
}
// y (opcional) = altura actual del auto: solo cuenta lo que está a ±2,5 m (29/12, "el bajo nivel hace que el auto aparezca
// arriba de la nada": tomaba la calle o la playa de arriba, más cerca en planta, y el auto saltaba a ese nivel; igual
// bajo puentes y elevadas). Si a esa altura no hay nada, usa la más cercana como antes.
function nearestRoad(segs, x, z, y) {
  if (y !== undefined) {
    const r = nearestRoad1(segs, x, z, y)
    if (r) return r
  }
  return nearestRoad1(segs, x, z)
}
function nearestRoad1(segs, x, z, y) {
  let best = null
  const near = segs.cells?.get(Math.floor(x / 20) + ',' + Math.floor(z / 20))
  for (const s of near || segs) {
    const dx = s.b.x - s.a.x
    const dz = s.b.z - s.a.z
    const l2 = dx * dx + dz * dz || 1
    const t = Math.max(0, Math.min(1, ((x - s.a.x) * dx + (z - s.a.z) * dz) / l2))
    const d = Math.hypot(x - s.a.x - dx * t, z - s.a.z - dz * t)
    const score = d - (s.half - 0.6)
    const cy = s.a.y + (s.b.y - s.a.y) * t
    if (y !== undefined && Math.abs(cy - y) > 2.5) continue
    if (!best || score < best.score) best = { score, y: cy }
  }
  // Playas donde se puede manejar (estaciones de servicio)
  for (const A of segs.areas || []) {
    const dx = x - A.x
    const dz = z - A.z
    const c = Math.cos(A.ry)
    const sn = Math.sin(A.ry)
    const lx = dx * c - dz * sn
    const lz = dx * sn + dz * c
    const out = Math.max(Math.abs(lx) - A.w / 2, Math.abs(lz) - A.d / 2)
    if (y !== undefined && Math.abs(A.y - y) > 2.5) continue
    if (out < 0.5 && (!best || out - 0.5 < best.score)) best = { score: Math.min(0, out) - 0.01, y: A.y }
  }
  return best
}

// Taxi (2/1/2027, captura x26): de pasajero (car.ride) el taxi se maneja solo por el recorrido de "cómo llegar" (el
// destino se elige en el buscador), por la mano derecha, frena en curvas, ante autos adelante y al llegar. Taxímetro
// de mentira en Kč (como los boletos): bajada de bandera + km + minutos de espera → doc.purchases al pagar.
export const TAXI_FARE = { base: 60, km: 36, min: 7 }
export const taxiLive = { fare: 0, km: 0, waitS: 0, state: null, dest: null }
const REAR = [-0.4, 1.05, -1.0]
function rideTrack(s, pts) {
  const raw = [{ x: s.x, z: s.z }, ...pts.map((q) => ({ x: q.x, z: q.z }))]
  // Mano derecha: 1,8 m a la derecha del eje (derecha de u = (−uz, ux)); el primer punto es donde está el taxi
  const off = raw.map((q, i) => {
    if (!i) return q
    const a = raw[Math.max(1, i - 1)]
    const b = raw[Math.min(raw.length - 1, i + 1)]
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1
    const ux = (b.x - a.x) / l
    const uz = (b.z - a.z) / l
    return { x: q.x - uz * 1.8, z: q.z + ux * 1.8 }
  })
  // Cada 1,5 m y suavizado (esquinas redondas)
  const rs = [off[0]]
  for (let i = 1; i < off.length; i++) {
    const a = off[i - 1]
    const b = off[i]
    const l = Math.hypot(b.x - a.x, b.z - a.z)
    const n = Math.max(1, Math.ceil(l / 1.5))
    for (let j = 1; j <= n; j++) rs.push({ x: a.x + ((b.x - a.x) * j) / n, z: a.z + ((b.z - a.z) * j) / n })
  }
  const sm = rs.map((q, i) => {
    if (i < 2 || i > rs.length - 3) return q
    let x = 0
    let z = 0
    for (let j = -3; j <= 3; j++) {
      const r = rs[Math.max(0, Math.min(rs.length - 1, i + j))]
      x += r.x
      z += r.z
    }
    return { x: x / 7, z: z / 7 }
  })
  const acc = [0]
  for (let i = 1; i < sm.length; i++) acc.push(acc[i - 1] + Math.hypot(sm[i].x - sm[i - 1].x, sm[i].z - sm[i - 1].z))
  return { pts: sm, acc, total: acc[acc.length - 1], s: 0, v: 0, i: 0 }
}
function trackAt(R, d) {
  const { pts, acc } = R
  d = Math.max(0, Math.min(R.total, d))
  let i = Math.max(0, Math.min(R.i, pts.length - 2))
  while (i > 0 && acc[i] > d) i--
  while (i < pts.length - 2 && acc[i + 1] < d) i++
  const l = acc[i + 1] - acc[i] || 1
  const t = (d - acc[i]) / l
  return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * t, z: pts[i].z + (pts[i + 1].z - pts[i].z) * t, i }
}

export function Drive({ car, roads, layout, onExit, ride }) {
  const { camera, controls, gl } = useThree()
  const body = useRef()
  const cabin = useRef()
  const dash = useMemo(() => new THREE.MeshStandardMaterial({ color: '#1c1e21', roughness: 0.8 }), [])
  const keys = useRef(new Set())
  const horn = useRef(null)
  const spaceAt = useRef(0)
  const [sirenOn, setSirenOn] = useState(false)
  const siren = useMemo(() => makeSiren(), [])
  const engine = useMemo(() => makeEngine(car && ['camion', 'bomberos'].includes(car.kind)), [car])
  useEffect(() => () => engine.stop(), [engine])
  useEffect(() => () => siren.set(0), [siren])
  useEffect(() => setSirenOn(false), [car])
  const revMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#3a3a3a', toneMapped: false }), [])
  const taps = useRef({ side: 0, at: 0 })
  const blink = useRef(null)
  const blinkL = useRef()
  const blinkR = useRef()
  const dashL = useRef()
  const dashR = useRef()
  const lastPh = useRef(false)
  const st = useRef(null)
  const look = useRef(0)
  const view = useRef('adentro')
  const lookBack = useRef(false)
  const shell = useRef()
  const segs = useMemo(() => {
    const out = []
    for (const r of roads || []) {
      if (r.rail) continue
      for (let i = 0; i < r.pts.length - 1; i++) out.push({ a: r.pts[i], b: r.pts[i + 1], half: r.half || 6 })
    }
    const S = indexSegs(out)
    S.areas = layout?.driveAreas || []
    return S
  }, [roads, layout])
  const grid = useMemo(() => buildGrid(layout, car?.mine ? car : car?.src || car), [layout, car])
  const spot = useRef()
  const tail = useRef()
  const tailMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#5a0d08', toneMapped: false }), [])
  const greenMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#39ff6a', toneMapped: false }), [])
  const blinkMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffa000', toneMapped: false }), [])
  const paint = useMemo(() => {
    const m = materials.carBody.clone()
    m.color.set(car?.color || '#c33')
    return m
  }, [car])

  const rideRef = useRef(null)
  // Taxi con pasajero (2/1/2027 "no respeta semáforos ni señales"): esquinas con semáforo (4+ calles, como Traffic) y
  // señales (pare, ceda, velocidad, escuela, lomo, semáforo suelto) en una grilla de 32 m
  const rules = useMemo(() => {
    const at = new Map()
    for (const r of roads || []) {
      if (r.rail || r.kind === 'peatonal' || r.lane === 'tren' || !r.pts?.length) continue
      for (const [k, q] of [[r.a, r.pts[0]], [r.b, r.pts[r.pts.length - 1]]]) {
        if (k == null) continue
        const o = at.get(k) || { x: q.x, z: q.z, y: q.y ?? 0, n: 0, r: 0, hwy: false }
        o.n++
        o.r = Math.max(o.r, r.half || 4)
        if (/autopista|autovia/.test(r.kind || '')) o.hwy = true
        at.set(k, o)
      }
    }
    const G = new Map()
    const put = (o) => {
      const key = Math.floor(o.x / 32) * 100003 + Math.floor(o.z / 32)
      if (!G.has(key)) G.set(key, [])
      G.get(key).push(o)
    }
    for (const o of at.values()) if (o.n >= 4 && !o.hwy) put({ ...o, light: true })
    for (const sg of layout?.trafficSigns || []) if (['pare', 'ceda', 'velocidad', 'escuela', 'lomo', 'semaforo'].includes(sg.kind)) put({ ...sg, y: sg.y, sign: true })
    return (x, z) => G.get(Math.floor(x / 32) * 100003 + Math.floor(z / 32)) || []
  }, [roads, layout])
  useEffect(() => {
    if (!car?.ride) return
    Object.assign(taxiLive, { fare: TAXI_FARE.base, km: 0, waitS: 0, state: 'esperando', dest: null })
    return () => Object.assign(taxiLive, { state: null })
  }, [car])
  useEffect(() => {
    const s = st.current
    if (!car?.ride || !ride?.pts?.length || !s) return void (rideRef.current = null)
    rideRef.current = rideTrack(s, ride.pts)
    taxiLive.state = 'viajando'
    taxiLive.dest = ride.to || ride.dest?.title || 'destino'
  }, [ride, car])
  useEffect(() => {
    if (!car || !controls) return
    st.current = { x: car.x, z: car.z, y: car.y, yaw: car.ry || 0, v: 0, pitch: 0 }
    const saved = { fov: camera.fov, near: camera.near, far: camera.far }
    controls.enabled = false
    camera.fov = 70
    // Cerca 0,15 m (la cabina) y horizonte a 9 km: con 0,1 / 40 km todo lo casi pegado titilaba
    camera.near = 0.15
    camera.far = 9000
    camera.updateProjectionMatrix()
    return () => {
      live.player = null
      const s = st.current
      const fx = Math.sin(s.yaw)
      const fz = Math.cos(s.yaw)
      controls.target.set(s.x, s.y, s.z)
      camera.position.set(s.x - fx * 45, s.y + 35, s.z - fz * 45)
      camera.fov = saved.fov
      camera.near = saved.near
      camera.far = saved.far
      camera.updateProjectionMatrix()
      controls.enabled = true
      controls.update()
    }
  }, [car, controls, camera])

  useEffect(() => {
    if (!car) return
    const el = gl.domElement
    let drag = null
    const down = (e) => (drag = e.clientX)
    const move = (e) => {
      if (drag === null) return
      look.current = Math.max(-2.6, Math.min(2.6, look.current - (e.clientX - drag) * 0.004))
      drag = e.clientX
    }
    const up = () => (drag = null)
    const kd = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) return
      if (e.key === 'Escape' || e.code === 'KeyB') return onExit()
      // C: adentro → atrás cerca → atrás lejos (desde arriba); R: mirar para atrás (otra vez R vuelve)
      if (e.code === 'KeyC') view.current = { adentro: 'atras', atras: 'lejos', lejos: 'adentro' }[view.current] || 'adentro'
      if (e.code === 'KeyR' && !e.repeat) lookBack.current = !lookBack.current
      // V: balizas (los dos guiños a la vez); otra V las apaga
      if (e.code === 'KeyV' && !e.repeat) blink.current = blink.current?.side === 0 ? null : { side: 0, hazard: true }
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
      // El sonido del navegador se habilita con la primera tecla
      audio = getAudio()
      // Que Espacio no apriete el último botón tocado (por ejemplo 🚗)
      if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur?.()
      if (e.code === 'Space' && !e.repeat) {
        horn.current ||= hornOn()
        // Doble toque en Espacio: sirena (solo policía, ambulancia y bomberos)
        const now = performance.now()
        if (EMERGENCY.includes(car.kind) && now - spaceAt.current < 380) {
          setSirenOn((v) => !v)
          spaceAt.current = 0
        } else spaceAt.current = now
      }
      // Doble toque rápido en una flecha (o A/D): guiño para ese lado; se apaga solo al terminar de doblar
      const side = e.code === 'ArrowLeft' || e.code === 'KeyA' ? 1 : e.code === 'ArrowRight' || e.code === 'KeyD' ? -1 : 0
      if (side && !e.repeat) {
        const now = performance.now()
        const t = taps.current
        if (t.side === side && now - t.at < 450) {
          const s = st.current
          blink.current = blink.current?.side === side ? null : { side, yaw0: s?.yaw || 0, turned: false }
          t.at = 0
        } else taps.current = { side, at: now }
      }
      keys.current.add(e.code)
    }
    const ku = (e) => {
      keys.current.delete(e.code)
      if (e.code === 'Space' && horn.current) {
        horn.current()
        horn.current = null
      }
    }
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    return () => {
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
      keys.current.clear()
      horn.current?.()
      horn.current = null
      blink.current = null
    }
  }, [car, gl, onExit])

  useFrame((_, dt) => {
    const s = st.current
    if (!car || !s) return
    const k = Math.min(dt, 0.05)
    const K = keys.current
    const auto = !!car.ride
    if (auto) s.v = 0
    const gas = !auto && (K.has('KeyW') || K.has('ArrowUp'))
    const brake = !auto && (K.has('KeyS') || K.has('ArrowDown'))
    const left = !auto && (K.has('KeyA') || K.has('ArrowLeft'))
    const right = !auto && (K.has('KeyD') || K.has('ArrowRight'))
    const vmax = (TOP[car.kind] || 50) * Math.max(0.6, NAV.speed)
    // Aceleración real: fuerte al arrancar, cada vez menos cerca de la máxima (resistencia del aire); frenos ~1 g
    const r = Math.max(0, s.v) / vmax
    if (gas) s.v += (s.v < 0 ? 10 : (ACC[car.kind] || 4.5) * Math.max(0, 1 - r * r) * (s.shift > 0 ? 0.25 : 1)) * k
    else if (brake) s.v -= (s.v > 0 ? 9.5 : 3.5) * k
    else s.v -= Math.sign(s.v) * Math.min(Math.abs(s.v), (0.7 + 0.0012 * s.v * s.v) * k)
    if (K.has('ShiftLeft') || K.has('ShiftRight')) s.v -= Math.sign(s.v) * Math.min(Math.abs(s.v), 7 * k)
    s.v = Math.max(-8, Math.min(vmax, s.v))
    // Caja de cambios: al pasar de marcha se corta un instante la aceleración
    let gear = 0
    while (gear < GEARS.length - 1 && s.v > GEARS[gear] * vmax) gear++
    if (s.gear !== undefined && gear > s.gear && gas) s.shift = 0.28
    s.shift = Math.max(0, (s.shift || 0) - k)
    s.gear = gear
    const lo = gear ? GEARS[gear - 1] * vmax * 0.92 : 0
    const hi = GEARS[gear] * vmax
    s.rpm = s.v < 0 ? 900 + -s.v * 300 : 850 + Math.max(0, Math.min(1, (s.v - lo) / (hi - lo))) * (gear ? 4300 : 5200) + (gear ? 1500 : 0)
    if (!gas && s.v < 0.5) s.rpm = 850
    engine.set(s.rpm, gas ? 1 : 0.15, document.hidden ? 0 : 1)
    // Doblar: a mucha velocidad el giro se abre (agarre de las ruedas ~0,9 g)
    const steer = (left ? 1 : 0) - (right ? 1 : 0)
    const av = Math.abs(s.v)
    s.steer = (s.steer || 0) + (steer - (s.steer || 0)) * Math.min(1, k * (steer ? 5 : 8))
    s.yaw += s.steer * k * Math.min(1.8, av * 0.35, 8.5 / Math.max(av, 1)) * Math.sign(s.v || 1)
    const fx = Math.sin(s.yaw)
    const fz = Math.cos(s.yaw)
    // A mucha velocidad se mueve en pasos cortos para no atravesar postes ni autos
    const n = Math.max(1, Math.ceil((av * k) / 0.6))
    const nx = s.x + (fx * s.v * k) / n
    const nz = s.z + (fz * s.v * k) / n
    // En la calle no se puede salir; si arranca afuera (estacionamiento), puede ir hasta la calle
    const cur = nearestRoad(segs, s.x, s.z, s.y)
    const offRoad = !cur || cur.score > 0
    const on = (x, z) => {
      const n = nearestRoad(segs, x, z, s.y)
      if (offRoad) return !n || n.score <= cur.score + 0.5 ? n || {} : null
      return n && n.score <= 0 ? n : null
    }
    // Calles + choques con edificios, postes, barandas y otros autos
    // Si ya quedó pegado (otro auto se le metió encima), puede irse hacia el lado contrario del choque
    const stuck = hitsGrid(grid, s.x, s.y, s.z, s.yaw)
    const away = stuck && (!s.hitDir || Math.sign(s.v) === -s.hitDir)
    const free = (x, z) => on(x, z) && (away || !hitsGrid(grid, x, s.y, z, s.yaw))
    const sx = nx - s.x
    const sz = nz - s.z
    for (let i = 0; i < n && Math.abs(s.v) >= 0.01; i++) {
      const ax = s.x + sx
      const az = s.z + sz
      if (free(ax, az)) (s.x = ax), (s.z = az)
      else if (free(ax, s.z)) (s.x = ax), (s.v *= 0.9)
      else if (free(s.x, az)) (s.z = az), (s.v *= 0.9)
      else {
        s.hitDir = Math.sign(s.v)
        s.v = 0
      }
    }
    if (!stuck && s.hitDir && Math.abs(s.v) > 0.5) s.hitDir = 0
    if (auto) {
      // Taxi con pasajero: sigue el recorrido solo
      const R = rideRef.current
      const T = taxiLive
      if (R && !R.done) {
        const p0 = trackAt(R, R.s)
        R.i = p0.i
        const p1 = trackAt(R, R.s + 6)
        const p2 = trackAt(R, R.s + 22)
        const h1 = Math.atan2(p1.x - p0.x, p1.z - p0.z)
        const h2 = Math.atan2(p2.x - p1.x, p2.z - p1.z)
        const dA = Math.abs(Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1)))
        let vt = dA > 0.9 ? 5 : dA > 0.45 ? 8 : dA > 0.2 ? 11 : 14
        vt = Math.min(vt, Math.sqrt(2 * 2.5 * Math.max(0, R.total - R.s - 0.4)))
        if (R.limit) vt = Math.min(vt, R.limit)
        // Semáforos y señales por delante, sobre el recorrido
        {
          const seen = new Set()
          const t = live.t
          for (let dd = 2; dd <= 48; dd += 2) {
            const q = trackAt(R, R.s + dd)
            const qn = trackAt(R, R.s + dd + 2)
            const hd = Math.atan2(qn.x - q.x, qn.z - q.z)
            for (const o of rules(q.x, q.z)) {
              if (seen.has(o)) continue
              if (o.light) {
                if (Math.hypot(o.x - q.x, o.z - q.z) > o.r + 1.5) continue
                seen.add(o)
                const stop = dd - (o.r + 4)
                const li = signalLight(signalAxis(hd), t)
                if (li !== 'g' && stop > -0.5 && !(li === 'y' && stop < 3)) vt = Math.min(vt, Math.max(0, stop) * 0.9)
                continue
              }
              if (Math.hypot(o.x - q.x, o.z - q.z) > 7) continue
              seen.add(o)
              // La chapa mira a los que llegan (semáforo suelto: los dos sentidos)
              if (o.kind !== 'semaforo' && o.kind !== 'lomo' && o.fy != null && Math.cos(o.fy - (hd + Math.PI)) < 0.3) continue
              const rem = dd
              if (o.kind === 'semaforo') {
                const li = signalLight(o.axis, t)
                if (li !== 'g' && rem > 1 && !(li === 'y' && rem < 6)) vt = Math.min(vt, Math.max(0, rem - 3) * 0.9)
              } else if (o.kind === 'pare' && R.passed !== o) {
                vt = Math.min(vt, Math.max(0, rem - 2) * 0.8)
                if (rem < 5 && R.v < 0.4) {
                  R.waitT = (R.waitT || 0) + k
                  if (R.waitT > 1.6) (R.passed = o), (R.waitT = 0)
                }
              } else if (o.kind === 'ceda' && rem < 22) vt = Math.min(vt, 3.5 + rem * 0.3)
              else if (o.kind === 'velocidad' && rem < 8) R.limit = o.limit || null
              else if (o.kind === 'escuela' && rem < 30) vt = Math.min(vt, 5.5)
              else if (o.kind === 'lomo' && rem < 20) vt = Math.min(vt, 2.8 + rem * 0.3)
            }
          }
        }
        const fx0 = Math.sin(s.yaw)
        const fz0 = Math.cos(s.yaw)
        for (const c of live.cars || []) {
          const dx = c.x - s.x
          const dz = c.z - s.z
          const fw = dx * fx0 + dz * fz0
          if (fw <= 0 || fw > 22 || Math.abs((c.y ?? s.y) - s.y) > 3) continue
          if (Math.abs(dx * fz0 - dz * fx0) < 1.8) vt = Math.min(vt, Math.max(0, (fw - 6.5) * 0.7))
        }
        R.v += Math.max(-6 * k, Math.min(2.5 * k, vt - R.v))
        R.s = Math.min(R.total, R.s + R.v * k)
        const q = trackAt(R, R.s)
        const qa = trackAt(R, R.s + 4)
        s.x = q.x
        s.z = q.z
        if (Math.hypot(qa.x - q.x, qa.z - q.z) > 0.5) {
          const hy = Math.atan2(qa.x - q.x, qa.z - q.z)
          s.yaw += Math.atan2(Math.sin(hy - s.yaw), Math.cos(hy - s.yaw)) * Math.min(1, k * 6)
        }
        T.km += (R.v * k) / 1000
        if (R.v < 1) T.waitS += k
        if (R.total - R.s < 0.6 && R.v < 0.3) (R.done = true), (T.state = 'llegó')
      } else if (!R) T.waitS += 0
      T.fare = Math.round(TAXI_FARE.base + T.km * TAXI_FARE.km + (T.waitS / 60) * TAXI_FARE.min)
      s.vShow = R?.done ? 0 : R?.v || 0
    }
    live.player = { x: s.x, y: s.y, z: s.z, ry: s.yaw }
    // Luz de freno y faros (de noche alumbran la calle)
    const braking = brake && s.v > 0.3
    revMat.color.set(s.v < -0.2 ? '#ffffff' : '#3a3a3a')
    siren.set(sirenOn && !document.hidden ? 0.45 : 0)
    tailMat.color.set(braking ? '#ff2a1a' : cityUniforms.uNight.value > 0.3 ? '#a3140c' : '#5a0d08')
    if (spot.current) {
      spot.current.intensity = cityUniforms.uNight.value * 120
      spot.current.target.position.set(s.x + fx * 25, s.y, s.z + fz * 25)
      spot.current.target.updateMatrixWorld()
    }
    // Altura y pendiente de la calle (puentes, rampas)
    const here = nearestRoad(segs, s.x, s.z, s.y)
    const ahead = nearestRoad(segs, s.x + fx * 2, s.z + fz * 2, s.y)
    const back = nearestRoad(segs, s.x - fx * 2, s.z - fz * 2, s.y)
    if (here && here.score <= 0) s.y += (here.y + 0.05 - s.y) * Math.min(1, k * 10)
    if (ahead && back) s.pitch += (-Math.atan2(ahead.y - back.y, 4) - s.pitch) * Math.min(1, k * 8)
    const b = body.current
    if (b) {
      b.position.set(s.x, s.y, s.z)
      b.rotation.order = 'YXZ'
      b.rotation.set(s.pitch, s.yaw, 0)
      b.updateMatrixWorld()
    }
    if (!look.current || K.size) look.current *= 1 - Math.min(1, k * (K.size ? 3 : 0.4))
    // Mirando para atrás desde adentro no se ve la carrocería propia
    // Desde adentro la carrocería se reemplaza por la cabina (vista de afuera desde adentro = piezas sueltas)
    if (shell.current) shell.current.visible = view.current !== 'adentro' || (!!CAR_KINDS[car.kind]?.moto && !lookBack.current)
    if (cabin.current) cabin.current.visible = view.current === 'adentro' && !CAR_KINDS[car.kind]?.moto
    if (view.current === 'adentro') {
      const seat = new THREE.Vector3(...(car.ride ? REAR : SEAT[car.kind] || SEAT.sedan)).applyMatrix4(b.matrixWorld)
      camera.position.copy(seat)
      camera.rotation.order = 'YXZ'
      // Vibración leve a mucha velocidad
      const sh = Math.min(1, av / 50) * 0.0025
      camera.rotation.set((lookBack.current ? s.pitch : -s.pitch) - 0.04 + (Math.random() - 0.5) * sh, s.yaw + Math.PI + look.current + (lookBack.current ? Math.PI : 0), (Math.random() - 0.5) * sh)
    } else {
      const far = view.current === 'lejos'
      const KD = CAR_KINDS[car.kind] || {}
      const big = Math.max(1, (KD.L || 4.5) / 4.5)
      const dist = (far ? 22 : 9) * big
      const yaw = s.yaw + look.current + (lookBack.current ? Math.PI : 0)
      const want = new THREE.Vector3(s.x - Math.sin(yaw) * dist, s.y + (far ? 11 : 3.6) * Math.sqrt(big), s.z - Math.cos(yaw) * dist)
      camera.position.lerp(want, Math.min(1, k * (6 + av * 0.25)))
      const lx = Math.sin(yaw) * 4
      const lz = Math.cos(yaw) * 4
      camera.lookAt(s.x + lx, s.y + 1.2, s.z + lz)
    }
    // La sombra del sol sigue al auto
    if (controls) controls.target.set(s.x, s.y, s.z)
    // Guiños: titilan; al completar el giro y enderezar el volante se apagan solos
    const B = blink.current
    if (B && !B.hazard) {
      let d = s.yaw - B.yaw0
      d = Math.atan2(Math.sin(d), Math.cos(d))
      if (Math.abs(d) > 0.9) B.turned = true
      if (B.turned && !steer) blink.current = null
    }
    const ph = !!blink.current && performance.now() % 700 < 380
    if (ph !== lastPh.current && blink.current) tick(ph)
    lastPh.current = ph
    if (blinkL.current) blinkL.current.visible = ph && (blink.current?.side === 1 || blink.current?.side === 0)
    if (blinkR.current) blinkR.current.visible = ph && (blink.current?.side === -1 || blink.current?.side === 0)
    for (const [id, sd] of [['guinoL', 1], ['guinoR', -1]]) {
      const el2 = document.getElementById(id)
      if (el2) el2.style.opacity = blink.current?.side === sd || blink.current?.side === 0 ? (ph ? '1' : '0.15') : '0.15'
    }
    if (dashL.current) dashL.current.visible = ph && (blink.current?.side === 1 || blink.current?.side === 0)
    if (dashR.current) dashR.current.visible = ph && (blink.current?.side === -1 || blink.current?.side === 0)
    // Más campo de visión cuanto más rápido (sensación de velocidad)
    const fov = 70 + Math.min(16, av * 0.32)
    if (Math.abs(camera.fov - fov) > 0.2) {
      camera.fov += (fov - camera.fov) * Math.min(1, k * 3)
      camera.updateProjectionMatrix()
    }
    const el = document.getElementById('velocimetro')
    if (el) el.textContent = `${Math.round(Math.abs(s.v) * 3.6)} km/h`
    const ge = document.getElementById('marcha')
    if (ge) ge.textContent = s.v < -0.2 ? 'R' : s.v < 0.3 && !gas ? 'N' : `${gear + 1}ª · ${Math.round(s.rpm / 100) * 100} rpm`
  })

  if (!car) return null
  const g = carGeos[car.kind + (sirenOn ? 'E' : '')] || carGeos[car.kind] || carGeos.sedan
  const [sx, sy, sz] = SEAT[car.kind] || SEAT.sedan
  const KD = CAR_KINDS[car.kind] || CAR_KINDS.sedan
  const W = KD.W || 1.8
  const half = (KD.L || 4.5) / 2
  const moto = !!KD.moto
  return (
    <group ref={body}>
      {car.ride && (
        <group position={[sx, sy, sz]}>
          <mesh position={[0, -0.42, 0.05]}>
            <boxGeometry args={[0.44, 0.56, 0.26]} />
            <meshStandardMaterial color="#2d3e55" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.0, 0.03]}>
            <sphereGeometry args={[0.115, 14, 10]} />
            <meshStandardMaterial color="#c99a78" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.07, -0.01]}>
            <sphereGeometry args={[0.12, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#2a1e16" roughness={0.9} />
          </mesh>
          {[-1, 1].map((k) => (
            <mesh key={k} position={[k * 0.2, -0.35, 0.28]} rotation={[-1.1, 0, 0]}>
              <boxGeometry args={[0.09, 0.42, 0.09]} />
              <meshStandardMaterial color="#2d3e55" roughness={0.9} />
            </mesh>
          ))}
        </group>
      )}
      <group ref={shell}>
        <mesh geometry={g.body} material={paint} castShadow />
        <mesh geometry={g.detail} material={materials.carDetail} />
        {g.glass && <mesh geometry={g.glass} material={materials.carGlass} />}
      </group>
      {/* Luces traseras (se prenden fuerte al frenar) y faros que iluminan la calle de noche */}
      {/* Luz de marcha atrás */}
      {!moto &&
        [-1, 1].map((k) => (
          <mesh key={'rev' + k} position={[k * (W / 2 - 0.62), 0.78, -half - 0.05]} material={revMat}>
            <boxGeometry args={[0.18, 0.14, 0.06]} />
          </mesh>
        ))}
      <group ref={tail}>
        {[-1, 1].map((k) => (
          <mesh key={k} position={[k * (W / 2 - 0.3), 0.78, -half - 0.05]} material={tailMat}>
            <boxGeometry args={[0.38, 0.18, 0.06]} />
          </mesh>
        ))}
      </group>
      {/* Guiños: adelante y atrás de cada lado (+x = izquierda del auto) */}
      {[[blinkL, 1], [blinkR, -1]].map(([ref, sd]) => (
        <group key={sd} ref={ref} visible={false}>
          {[half + 0.04, -half - 0.04].map((zz) => (
            <mesh key={zz} position={[sd * (W / 2 - 0.12), moto ? 1.05 : 0.8, zz]} material={blinkMat}>
              <boxGeometry args={[0.2, 0.14, 0.08]} />
            </mesh>
          ))}
          {!moto && (
            <mesh position={[sd * (W / 2 + 0.03), 0.95, half * 0.45]} material={blinkMat}>
              <boxGeometry args={[0.04, 0.08, 0.22]} />
            </mesh>
          )}
        </group>
      ))}
      <spotLight ref={spot} position={[0, 0.8, half]} angle={0.55} penumbra={0.6} distance={60} decay={1.2} color="#fff1d0" intensity={0} castShadow={false} />
      {/* Interior armado con la silueta del auto: capó, tablero, parantes, techo, puertas y volante */}
      <group ref={cabin} visible={!moto}>
        {!moto && <Cockpit K={KD} sx={sx} sy={sy} sz={sz} paint={paint} dash={dash} refs={[dashL, dashR]} green={greenMat} />}
      </group>
    </group>
  )
}

// Barra entre dos puntos (y, z) del perfil, a un costado x
function Bar({ a, b, x, w = 0.09, t = 0.07, material }) {
  const dz = b[0] - a[0]
  const dy = b[1] - a[1]
  return (
    <mesh position={[x, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2]} rotation={[-Math.atan2(dy, dz), 0, 0]} material={material}>
      <boxGeometry args={[w, t, Math.hypot(dz, dy)]} />
    </mesh>
  )
}

// Cabina vista desde el asiento: usa los puntos del perfil (A = base del parabrisas, B = arriba, C = fin del techo, D = base de la luneta)
function Cockpit({ K, sx, sy, sz, paint, dash, refs, green }) {
  const P = K.pts
  const A = P[K.A]
  const B = P[K.B]
  const C = P[K.C]
  const D = P[K.D]
  const N = P[K.A - 1] // trompa (fin del capó)
  const W = K.W
  const xi = W / 2 - 0.1
  const roof = useMemo(() => new THREE.MeshStandardMaterial({ color: '#b9b4ab', roughness: 0.95, emissive: '#5a5852', emissiveIntensity: 0.6 }), [])
  const door = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3a3c40', roughness: 0.85, emissive: '#1e1f22', emissiveIntensity: 0.8 }), [])
  const belt = Math.min(A[1], D[1])
  const len = A[0] - D[0]
  const wz = sz + Math.min(0.55, (A[0] - sz) * 0.45)
  return (
    <>
      {/* Capó (pintado), del parabrisas a la trompa */}
      <Bar a={[A[0] - 0.02, A[1] - 0.04]} b={[N[0] - 0.05, N[1] - 0.02]} x={0} w={W - 0.16} t={0.04} material={paint} />
      {/* Tablero */}
      <mesh position={[0, A[1] - 0.1, A[0] - 0.32]} rotation={[0.18, 0, 0]} material={dash}>
        <boxGeometry args={[W - 0.2, 0.06, 0.62]} />
      </mesh>
      <mesh position={[0, A[1] - 0.32, A[0] - 0.6]} material={door}>
        <boxGeometry args={[W - 0.2, 0.36, 0.08]} />
      </mesh>
      {refs.map((ref, i) => (
        <mesh key={i} ref={ref} visible={false} position={[sx + (i ? -0.12 : 0.12), A[1] - 0.06, A[0] - 0.45]} material={green}>
          <boxGeometry args={[0.07, 0.02, 0.05]} />
        </mesh>
      ))}
      {/* Parantes delanteros, travesaño del parabrisas, techo y parantes traseros */}
      {[-1, 1].map((sd) => (
        <group key={sd}>
          <Bar a={A} b={B} x={sd * xi} material={dash} />
          <Bar a={D} b={C} x={sd * xi} w={0.14} material={dash} />
          <Bar a={[(B[0] + C[0]) / 2 + 0.05, B[1] - 0.06]} b={[(B[0] + C[0]) / 2 - 0.05, belt + 0.02]} x={sd * xi} w={0.12} material={dash} />
          {/* Panel de la puerta (hasta la línea de cintura) */}
          <mesh position={[sd * (W / 2 - 0.06), (belt + 0.45) / 2, D[0] + len / 2]} material={door}>
            <boxGeometry args={[0.05, belt - 0.45, len]} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, B[1] - 0.05, B[0] - 0.02]} material={dash}>
        <boxGeometry args={[W - 0.12, 0.08, 0.1]} />
      </mesh>
      <mesh position={[0, B[1] - 0.06, (B[0] + C[0]) / 2]} material={roof}>
        <boxGeometry args={[W - 0.14, 0.03, B[0] - C[0]]} />
      </mesh>
      {/* Espejo retrovisor */}
      <mesh position={[0, B[1] - 0.16, B[0] - 0.12]} material={dash}>
        <boxGeometry args={[0.26, 0.07, 0.03]} />
      </mesh>
      {/* Volante */}
      <mesh position={[sx, sy - 0.3, wz]} rotation={[-0.45, 0, 0]} material={dash}>
        <torusGeometry args={[0.17, 0.02, 8, 24]} />
      </mesh>
    </>
  )
}

// Tablero en pantalla mientras se maneja
// Taxímetro (pasajero): estado, destino, km, espera y la plata corriendo; al llegar "Pagar y bajar"
export function TaxiHud({ onPay, onDrive }) {
  const [t, setT] = useState({ ...taxiLive })
  useEffect(() => {
    const iv = setInterval(() => setT({ ...taxiLive }), 250)
    return () => clearInterval(iv)
  }, [])
  const mins = Math.floor(t.waitS / 60)
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-6 z-20 flex justify-center">
      <div className="pointer-events-auto flex items-center gap-4 rounded-2xl bg-black/70 px-5 py-3 text-white shadow-2xl backdrop-blur">
        <div className="rounded-lg border-2 border-[#3a3a3a] bg-[#0b0f0b] px-4 py-1.5 font-mono shadow-inner">
          <div className="text-[10px] tracking-widest text-[#f2c400]">TAXÍMETRO</div>
          <div className="text-3xl font-bold tabular-nums text-[#ff3b2f]" style={{ textShadow: '0 0 8px rgba(255,59,47,0.6)' }}>
            {t.fare} <span className="text-base">Kč</span>
          </div>
          <div className="text-[10px] tabular-nums text-[#7dff9a]">
            {t.km.toFixed(2)} km · espera {mins}:{String(Math.floor(t.waitS % 60)).padStart(2, '0')}
          </div>
        </div>
        <div className="max-w-xs text-sm leading-5">
          {t.state === 'esperando' && (
            <>
              <b>🚕 ¿A dónde vamos?</b>
              <br />
              <span className="text-white/70">Escribí el destino en el buscador de arriba (/ o ⌘K) y tocá el resultado.</span>
            </>
          )}
          {t.state === 'viajando' && (
            <>
              <b>🚕 Viajando a {t.dest}</b>
              <br />
              <span className="text-white/70">Bajada {TAXI_FARE.base} Kč · {TAXI_FARE.km} Kč/km · {TAXI_FARE.min} Kč/min de espera · arrastrá para mirar · C cámara</span>
            </>
          )}
          {t.state === 'llegó' && (
            <>
              <b>📍 Llegaste a {t.dest}</b>
              <br />
              <span className="text-white/70">Son {t.fare} Kč.</span>
            </>
          )}
        </div>
        <button onClick={() => onPay(t.fare)} className="rounded-full bg-[#f2c400] px-3 py-1 text-sm font-semibold text-black hover:bg-[#ffd633]">
          💳 Pagar y bajar · {t.fare} Kč
        </button>
        <button onClick={onDrive} className="rounded-full bg-white/15 px-3 py-1 text-sm hover:bg-white/25" title="Pasar adelante y manejar el taxi vos">
          🕹 Manejar
        </button>
      </div>
    </div>
  )
}

export function DriveHud({ onExit, car, onBuy, onRide }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-6 z-20 flex justify-center">
      <div className="pointer-events-auto flex items-center gap-4 rounded-2xl bg-black/65 px-5 py-2.5 text-white shadow-2xl backdrop-blur">
        <div id="guinoL" className="text-3xl font-black text-emerald-400" style={{ opacity: 0.15 }}>◀</div>
        <div className="w-28 text-center">
          <div id="velocimetro" className="text-2xl font-bold tabular-nums">0 km/h</div>
          <div id="marcha" className="text-[11px] tabular-nums text-white/60">N</div>
        </div>
        <div id="guinoR" className="text-3xl font-black text-emerald-400" style={{ opacity: 0.15 }}>▶</div>
        <div className="text-xs leading-5 text-white/70">
          W/↑ acelerar · S/↓ frenar o atrás · A D / ← → doblar (doble toque = guiño) · V balizas · Espacio bocina (doble = sirena en policía, ambulancia y bomberos) · Shift freno de mano
          <br />C cámara (adentro / atrás / lejos) · R mirar para atrás · arrastrar mira al costado · B o Esc bajarse
        </div>
        {car?.mine ? (
          <span className="rounded-full bg-emerald-500/25 px-3 py-1 text-sm text-emerald-200" title="Queda estacionado donde lo dejes; 🔑 te sube">🔑 Tuyo</span>
        ) : (
          car?.dealer &&
          onBuy && (
            <button onClick={onBuy} className="rounded-full bg-emerald-500/80 px-3 py-1 text-sm font-semibold hover:bg-emerald-500" title="Compra simbólica: pasa a ser tuyo, queda donde lo estaciones y el botón 🔑 te sube">
              💳 Comprar · {(car.price || 0).toLocaleString('es-AR')} Kč
            </button>
          )
        )}
        {car?.kind === 'taxi' && onRide && (
          <button onClick={onRide} className="rounded-full bg-[#f2c400] px-3 py-1 text-sm font-semibold text-black hover:bg-[#ffd633]" title="Ir sentado atrás: el taxi te lleva solo (destino en el buscador)">
            🪑 Ir atrás
          </button>
        )}
        <button onClick={onExit} className="rounded-full bg-white/15 px-3 py-1 text-sm hover:bg-white/25">Bajarse</button>
      </div>
    </div>
  )
}
