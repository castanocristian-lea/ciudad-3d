import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { SIDEWALK_H } from './city/constants'
import { NAV } from './Navigation'
import { Html } from '@react-three/drei'
import { crowd, standOn, walkAt } from './city/People'
import { ESC_V, escAt, liftFloor, liftNear, pressLift } from './city/lifts'
import { tramLive } from './city/Trams'
import { trainLive } from './city/Trains'
import { live } from './city/Traffic'
import { cutawayUniform } from './city/materials'
if (import.meta.env.DEV && typeof window !== 'undefined') window.__cutaway = cutawayUniform

// Modo caminar (tipo Street View): a la altura de una persona, solo por calles y veredas
// (no se puede entrar a los edificios). Arrastrar = mirar alrededor, W/S/flechas = caminar,
// A/D = de costado, Shift = correr, Esc o rueda hacia atrás = volver a la vista de arriba.
const EYE = 1.7
const SW = 3

function nearestOnRoads(segs, x, z) {
  let best = null
  for (const s of segs) {
    const dx = s.b.x - s.a.x
    const dz = s.b.z - s.a.z
    const l2 = dx * dx + dz * dz || 1
    const t = Math.max(0, Math.min(1, ((x - s.a.x) * dx + (z - s.a.z) * dz) / l2))
    const px = s.a.x + dx * t
    const pz = s.a.z + dz * t
    const d = Math.hypot(x - px, z - pz)
    const lim = s.half + SW - 0.4
    const score = d - lim
    if (!best || score < best.score) best = { score, d, x: px, z: pz, y: s.a.y + (s.b.y - s.a.y) * t, half: s.half }
  }
  return best
}

// Con persona elegida (avatar): cámara en tercera persona detrás de ella, camina por veredas, plazas, puentes y senderos.
// Tranvía o tren detenido a ≤ 8 m de (x,z): para subirse de pasajero
function vehicleNear(x, y, z, taxis) {
  let best = null
  // Taxis (2/1/2027): los que esperan en una parada y los de la calle que pasan al lado
  const tx = [...(taxis || []), ...(live.cars || []).filter((l) => l.c?.kind === 'taxi').map((l) => ({ ...l.c, x: l.x, y: l.y, z: l.z, ry: l.ry, src: l.c }))]
  for (const c of tx) {
    const d = Math.hypot(c.x - x, c.z - z)
    if (d < 4.5 && Math.abs((c.y ?? y) - y) < 2.5 && (!best || d < best.d)) best = { d, v: c, kind: 'taxi', x: c.x, y: c.y ?? y, z: c.z }
  }
  for (const [list, kind] of [[tramLive.trams || [], 'tram'], [trainLive.trains || [], 'train']])
    for (const v of list) {
      if (!v.secs?.length || Math.abs(v.v || 0) > 0.3) continue
      for (const sc of v.secs) {
        const d = Math.hypot(sc.x - x, sc.z - z)
        if (d < 8 && Math.abs((sc.y ?? y) - y) < 3.5 && (!best || d < best.d)) best = { d, v, kind, x: sc.x, y: sc.y ?? y, z: sc.z }
      }
    }
  return best
}

export function StreetView({ active, roads, onExit, net, avatar, start, onBoard, taxis }) {
  const taxisRef = useRef(taxis)
  taxisRef.current = taxis
  const [hint, setHint] = useState(null)
  const hintRef = useRef(null)
  const [liftHint, setLiftHint] = useState(null)
  const liftRef = useRef(null)
  // Sentarse (2/1/2027): Enter junto a un banco (L.seats vía net.seats) = sentarse; Enter o caminar = pararse
  const [seatHint, setSeatHint] = useState(null)
  const seatRef = useRef(null)
  const sitRef = useRef(null)
  const hintT = useRef(0)
  const { camera, gl, controls } = useThree()
  const keys = useRef(new Set())
  const look = useRef({ yaw: 0, pitch: 0 })
  const saved = useRef(null)
  const segs = useRef([])
  const feet = useRef(null)
  const walkT = useRef(0)
  // Salto: velocidad vertical y si está en el aire
  const jump = useRef({ vy: 0, air: false })
  // Distancia de la cámara a la persona (tercera persona)
  const zoom = useRef(4.2)
  const netRef = useRef(net)
  netRef.current = net
  const avRef = useRef(avatar)
  avRef.current = avatar

  useEffect(() => {
    const out = []
    for (const r of roads || []) {
      if (r.rail) continue
      for (let i = 0; i < r.pts.length - 1; i++) out.push({ a: r.pts[i], b: r.pts[i + 1], half: r.half || 6 })
    }
    segs.current = out
  }, [roads])

  // Entrar / salir
  useEffect(() => {
    if (!active || !controls) return
    saved.current = { pos: camera.position.clone(), target: controls.target.clone(), fov: camera.fov }
    controls.enabled = false
    const t = controls.target
    const dir = new THREE.Vector3().subVectors(t, camera.position).setY(0).normalize()
    look.current = { yaw: Math.atan2(-dir.x, -dir.z), pitch: avRef.current ? -0.15 : 0 }
    if (start) {
      // Arranca donde está la persona (o donde se bajó del auto), mirando hacia donde iba
      feet.current = { x: start.x, y: start.y ?? 0, z: start.z }
      if (start.ry != null) look.current.yaw = start.ry + Math.PI
      // Con altura conocida (persona elegida, p. ej. bajo tierra en el subte): el piso más alto que no pase de ahí
      const y = start.y != null ? standOn(netRef.current, start.x, start.z, start.y + 0.3, 0.6, true) ?? walkAt(netRef.current, start.x, start.z, start.y + 0.6) : walkAt(netRef.current, start.x, start.z)
      if (y != null) feet.current.y = y
    } else {
      const n = nearestOnRoads(segs.current, t.x, t.z)
      feet.current = n ? { x: n.x, y: n.y + (n.d > n.half ? SIDEWALK_H : 0), z: n.z } : { x: t.x, y: t.y, z: t.z }
    }
    camera.position.set(feet.current.x, feet.current.y + EYE, feet.current.z)
    camera.fov = 62
    camera.near = 0.3
    camera.far = 9000
    camera.updateProjectionMatrix()
    return () => {
      cutawayUniform.value.w = 0
      const s = saved.current
      // Al salir: vista de arriba mirando donde estaba la persona
      const f = feet.current
      const here = f ? new THREE.Vector3(f.x, f.y + EYE, f.z) : camera.position.clone()
      if (crowd.me) crowd.me.moving = false
      const fwd = new THREE.Vector3(-Math.sin(look.current.yaw), 0, -Math.cos(look.current.yaw))
      controls.target.set(here.x + fwd.x * 10, here.y - EYE, here.z + fwd.z * 10)
      camera.position.set(here.x - fwd.x * 60, here.y + 55, here.z - fwd.z * 60)
      camera.fov = s?.fov || 42
      camera.far = 60000
      camera.updateProjectionMatrix()
      controls.enabled = true
      controls.update()
    }
  }, [active, controls, camera, start])

  useEffect(() => {
    if (!active) return
    const el = gl.domElement
    let drag = null
    const down = (e) => (drag = { x: e.clientX, y: e.clientY })
    const move = (e) => {
      if (!drag) return
      look.current.yaw += (e.clientX - drag.x) * 0.0035
      look.current.pitch = Math.max(avRef.current ? -1.52 : -1.3, Math.min(1.3, look.current.pitch + (e.clientY - drag.y) * 0.0035))
      drag = { x: e.clientX, y: e.clientY }
    }
    const up = () => (drag = null)
    const kd = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) return
      if (e.key === 'Escape') return onExit()
      if (e.key === 'Enter' && avRef.current && (sitRef.current || seatRef.current) && !liftRef.current) {
        const f = feet.current
        if (sitRef.current) {
          const S = sitRef.current
          sitRef.current = null
          if (f) (f.x = S.x + Math.sin(S.ry) * 0.75), (f.z = S.z + Math.cos(S.ry) * 0.75)
        } else if (f) {
          const q = seatRef.current
          sitRef.current = { x: q.x, z: q.z, y: q.y, ry: q.ry }
          f.x = q.x
          f.z = q.z
        }
        if (crowd.me) crowd.me.sit = !!sitRef.current
        return
      }
      // Enter junto a un ascensor: llamarlo / mandarlo al otro piso
      if (e.key === 'Enter' && liftRef.current) return pressLift(liftRef.current)
      // Enter = subirse al tranvía/tren detenido al lado (de pasajero)
      if (e.key === 'Enter' && hintRef.current && onBoard) {
        const h = hintRef.current
        return onBoard(h.kind === 'taxi' ? { taxi: h.v } : h.kind === 'tram' ? { tram: h.v } : { train: h.v })
      }
      // Espacio = saltar (solo desde el piso)
      if (e.code === 'Space') {
        e.preventDefault()
        if (!e.repeat && !jump.current.air) (jump.current.vy = 5.2), (jump.current.air = true)
      }
      keys.current.add(e.code)
    }
    const ku = (e) => keys.current.delete(e.code)
    const wheel = (e) => {
      if (e.deltaY > 40) onExit()
    }
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    el.addEventListener('wheel', wheel)
    return () => {
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
      el.removeEventListener('wheel', wheel)
      keys.current.clear()
    }
  }, [active, gl, onExit, onBoard])

  useFrame((_, dt) => {
    if (!active) return
    const k = Math.min(dt, 0.05)
    const K = keys.current
    const { yaw, pitch } = look.current
    const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw))
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x)
    const mv = new THREE.Vector3()
    if (K.has('KeyW') || K.has('ArrowUp')) mv.add(fwd)
    if (K.has('KeyS') || K.has('ArrowDown')) mv.sub(fwd)
    if (K.has('KeyD')) mv.add(right)
    if (K.has('KeyA')) mv.sub(right)
    // R / F inclinan la cámara (con persona hasta casi desde arriba) y + / − la acercan o alejan (2/1/2027)
    const av0 = !!avRef.current
    const pMin = av0 ? -1.52 : -1.3
    if (K.has('KeyR')) look.current.pitch = Math.max(pMin, look.current.pitch - 1.2 * k)
    if (K.has('KeyF')) look.current.pitch = Math.min(1.3, look.current.pitch + 1.2 * k)
    if (av0 && (K.has('Equal') || K.has('NumpadAdd'))) zoom.current = Math.max(1.6, zoom.current * (1 - 1.6 * k))
    if (av0 && (K.has('Minus') || K.has('NumpadSubtract') || K.has('Slash'))) zoom.current = Math.min(90, zoom.current * (1 + 1.6 * k))
    if (K.has('ArrowLeft') || K.has('KeyQ')) look.current.yaw += 1.6 * k * Math.sqrt(NAV.speed)
    if (K.has('ArrowRight') || K.has('KeyE')) look.current.yaw -= 1.6 * k * Math.sqrt(NAV.speed)
    const f = feet.current
    if (!f) return
    hintT.current += k
    if (hintT.current > 0.25) {
      hintT.current = 0
      const h = vehicleNear(f.x, f.y, f.z, taxisRef.current)
      if ((h?.v || null) !== (hintRef.current?.v || null)) setHint(h)
      hintRef.current = h
    }
    {
      const lh = liftNear(f.x, f.z, f.y)
      const key = lh ? lh.text + lh.x : ''
      if (key !== (liftRef.current ? liftRef.current.text + liftRef.current.x : '')) setLiftHint(lh)
      liftRef.current = lh
    }
    const run = K.has('ShiftLeft') || K.has('ShiftRight')
    const av = avRef.current
    const N = netRef.current
    // Dónde se puede pisar: la red de caminar (veredas, plazas, puentes, senderos); si no hay, calles y veredas
    // (29/12) No se atraviesa a la gente ni a los vehículos: un paso que entra a < 0,55 m de otra persona o dentro de la
    // caja de un auto/tranvía/tren (+ 0,35 m) no se da (solo si te acerca: si ya estabas encimado, podés salir)
    const solidAt = (x, z) => {
      for (const o of crowd.people) {
        if (o === crowd.hidden || o.ride || o.inside || o.x === undefined || Math.abs((o.y || 0) - f.y) > 1.6) continue
        const dd = Math.hypot(o.x - x, o.z - z)
        if (dd < 0.55 && dd < Math.hypot(o.x - f.x, o.z - f.z)) return true
      }
      for (const [arr, hw, hl] of [[live.cars, 1.05, 2.45], [live.tramSecs, 1.3, 4.8], [live.trainSecs, 1.55, 10.1]])
        for (const v of arr || []) {
          if (Math.abs(v.x - x) > 12 || Math.abs(v.z - z) > 12 || (v.y !== undefined && Math.abs(v.y - f.y) > 2.5)) continue
          const c = Math.cos(v.ry || 0)
          const sn = Math.sin(v.ry || 0)
          const inside = (px, pz) => Math.abs((px - v.x) * c - (pz - v.z) * sn) < hw + 0.35 && Math.abs((px - v.x) * sn + (pz - v.z) * c) < hl + 0.35
          if (inside(x, z) && !inside(f.x, f.z)) return true
        }
      return false
    }
    // Paso de 0,6 m (2/1/2027): el escalón de 55 cm de la cabecera del andén no se podía subir
    const ground = (x, z, land = false) => {
      if (!land && solidAt(x, z)) return null
      // Ascensor: adentro se pisa la cabina; el hueco sin cabina no se pasa
      const lf = liftFloor(x, z, f.y, f)
      if (lf === false) return null
      if (lf !== null) return lf
      // Escalera mecánica: la altura de la rampa (pareja, sin escalones en el aire); la baranda no se cruza
      const es = escAt(x, z, f.y)
      if (es) return es.side ? null : es.y
      if (N) return standOn(N, x, z, f.y, 0.6, land)
      const n = nearestOnRoads(segs.current, x, z)
      return n && n.score <= 0 ? n.y + (n.d > n.half ? SIDEWALK_H : 0) : null
    }
    // Sentado: quieto en el banco; si quiere caminar, primero se para
    if (sitRef.current) {
      const S = sitRef.current
      if (mv.lengthSq() > 0) {
        sitRef.current = null
        f.x = S.x + Math.sin(S.ry) * 0.75
        f.z = S.z + Math.cos(S.ry) * 0.75
      } else {
        f.x = S.x
        f.z = S.z
      }
    }
    if (hintT.current === 0 && avRef.current) {
      let best = null
      if (!sitRef.current)
        for (const q of netRef.current?.seats || []) {
          if (Math.abs(q.x - f.x) > 4 || Math.abs(q.z - f.z) > 4 || Math.abs(q.y - 0.45 - f.y) > 1.2) continue
          const ux = Math.sin(q.ax)
          const uz = Math.cos(q.ax)
          const dx = f.x - q.x
          const dz = f.z - q.z
          const u = Math.max(-(q.len / 2 - 0.3), Math.min(q.len / 2 - 0.3, dx * ux + dz * uz))
          const v = dx * uz - dz * ux
          const d = Math.hypot(dx - ux * u, dz - uz * u)
          if (d > 1.4 || (best && d >= best.d)) continue
          // Mira hacia el lado donde está parado (o hacia adelante del respaldo)
          const ry = q.face != null ? q.face : Math.atan2(uz * Math.sign(v || 1), -ux * Math.sign(v || 1))
          const off = q.face != null ? 0.05 : 0
          best = { d, x: q.x + ux * u + Math.sin(ry) * off, z: q.z + uz * u + Math.cos(ry) * off, y: q.y, ry }
        }
      const txt = sitRef.current ? 'pararse' : best ? 'sentarse' : ''
      if (txt !== (seatHint?.txt || '')) setSeatHint(txt ? { txt, x: f.x, y: f.y, z: f.z } : null)
      seatRef.current = best
    }
    const moving = mv.lengthSq() > 0
    // Cuanto más tiempo seguido camina, más rápido va (hasta 4 veces en ~8 s); al parar vuelve al paso normal
    walkT.current = moving ? Math.min(8, walkT.current + k) : Math.max(0, walkT.current - k * 6)
    const pace = 1 + (walkT.current / 8) ** 1.5 * 3
    if (moving) {
      mv.normalize().multiplyScalar((av ? (run ? 6 : 2.2) : run ? 16 : 5.5) * pace * k * NAV.speed)
      // Si el paso cae fuera (manzana, pasto, agua), se desliza por el borde
      if (ground(f.x + mv.x, f.z + mv.z) != null) (f.x += mv.x), (f.z += mv.z)
      else if (ground(f.x + mv.x, f.z) != null) f.x += mv.x
      else if (ground(f.x, f.z + mv.z) != null) f.z += mv.z
      else if (N && !jump.current.air) {
        // Trepar (2/1/2027, captura x25 "queda atascada en el andén"): empujando ~0,3 s contra un borde de hasta 1,1 m
        // (andén, cabecera, muro bajo) pega un saltito y sube
        const q = mv.clone().normalize().multiplyScalar(0.7)
        const up = standOn(N, f.x + q.x, f.z + q.z, f.y, 1.1)
        jump.current.push = (jump.current.push || 0) + k
        if (up != null && up > f.y + 0.5 && jump.current.push > 0.3) (jump.current.vy = 5.6), (jump.current.air = true), (jump.current.push = 0)
      }
      if (ground(f.x, f.z) != null && jump.current.push && !jump.current.air) jump.current.push = Math.max(0, jump.current.push - k * 0.5)
    }
    // Escalera mecánica: parado (o caminando) te lleva en su sentido
    if (!jump.current.air) {
      const es = escAt(f.x, f.z, f.y)
      if (es && !es.side) {
        const e = es.e
        const nx = f.x + e.ux * e.dir * ESC_V * k
        const nz = f.z + e.uz * e.dir * ESC_V * k
        if (ground(nx, nz) != null) (f.x = nx), (f.z = nz)
        const e2 = escAt(f.x, f.z, f.y)
        if (e2 && !e2.side) f.y = e2.y
      }
      // Ascensor: la cabina te lleva
      const lf = liftFloor(f.x, f.z, f.y, f)
      if (typeof lf === 'number') f.y = lf
    }
    // Vertical: en el aire cae con gravedad y aterriza en lo más alto que tenga debajo (vereda, banco, muro, techo…);
    // en el piso sigue la altura (si de golpe queda > 0,6 m abajo, cae)
    const J = jump.current
    const gy = ground(f.x, f.z, J.air && J.vy <= 0)
    if (J.air) {
      J.vy -= 9.8 * k
      f.y += J.vy * k
      if (gy != null && f.y <= gy && J.vy <= 0) (f.y = gy), (J.air = false), (J.vy = 0)
      else if (f.y < -45 || (N && J.vy < -3 && f.y < N.gy(f.x, f.z) - 8)) {
        // Cayó al vacío (no hay nada debajo): vuelve al último lugar firme (29/12)
        const L0 = jump.current.safe
        if (L0) (f.x = L0.x), (f.z = L0.z), (f.y = L0.y)
        J.air = false
        J.vy = 0
      }
    } else if (gy != null) {
      if (gy < f.y - 0.6) (J.air = true), (J.vy = 0)
      else {
        f.y += (gy - f.y) * Math.min(1, k * 10)
        jump.current.safe = { x: f.x, z: f.z, y: f.y }
      }
    }
    if (av) {
      // Tercera persona: detrás y arriba de la persona, mirando un poco hacia adelante
      crowd.me = { ...(crowd.me || {}), x: f.x, y: f.y, z: f.z, ry: Math.atan2(fwd.x, fwd.z), moving, run, pace, look: av, show: true, sit: !!sitRef.current }
      if (sitRef.current) Object.assign(crowd.me, { y: sitRef.current.y, ry: sitRef.current.ry, moving: false })
      const back = zoom.current
      // Techo transparente: si algo tapa a la persona desde arriba (losa, techo, piso de arriba, terreno sobre el
      // subte) y la cámara está cerca (≤ 35 m), se corta todo lo que está arriba de ese techo en 45 m alrededor;
      // de lejos se ve el techo entero
      const cw = cutawayUniform.value
      cw.w = 0
      if (N && back <= 35) {
        let top = Infinity
        const c = N.block?.get(Math.floor(f.x / 16) * 100003 + Math.floor(f.z / 16))
        if (c)
          for (const b of c) {
            // solo losas/techos (no luces, vigas ni carteles: cortaban a media altura)
            if (b.y < f.y + 1.9 || b.y > f.y + 40 || Math.min(b.w, b.d) < 2.5) continue
            const dx = f.x - b.x
            const dz = f.z - b.z
            const cs = Math.cos(b.ry || 0)
            const sn = Math.sin(b.ry || 0)
            if (Math.abs(dx * cs - dz * sn) <= b.w / 2 && Math.abs(dx * sn + dz * cs) <= b.d / 2) top = Math.min(top, b.y)
          }
        const g = N.gy(f.x, f.z)
        // bajo tierra sin losa encontrada: el terreno de arriba
        if (top === Infinity && g > f.y + 2.2) top = f.y + 3.2
        // Solo si la cámara queda por encima del techo (vista de arriba): con la cámara abajo (pasillo, túnel) el techo
        // no tapa nada y cortarlo mostraba el cielo
        const camY = f.y + 2.1 - Math.sin(pitch) * back
        if (top < Infinity && camY > top - 0.4) cw.set(f.x, top - 0.03, f.z, 45)
      }
      const cp = new THREE.Vector3(f.x - fwd.x * back * Math.cos(pitch), f.y + 2.1 - Math.sin(pitch) * back, f.z - fwd.z * back * Math.cos(pitch))
      camera.position.lerp(cp, Math.min(1, k * 12))
      if (controls) controls.target.set(f.x + fwd.x * 20, f.y, f.z + fwd.z * 20)
      camera.lookAt(f.x + fwd.x * 2, f.y + 1.5 + Math.sin(pitch) * 2, f.z + fwd.z * 2)
      return
    }
    cutawayUniform.value.w = 0
    camera.position.set(f.x, f.y + EYE, f.z)
    const p = camera.position
    // La sombra del sol sigue a quien camina
    if (controls) controls.target.set(p.x + fwd.x * 20, p.y - EYE, p.z + fwd.z * 20)
    camera.rotation.order = 'YXZ'
    camera.rotation.set(look.current.pitch, look.current.yaw, 0)
  })
  if (active && seatHint && !liftHint && !hint)
    return (
      <Html position={[feet.current?.x ?? seatHint.x, (feet.current?.y ?? seatHint.y) + 2.4, feet.current?.z ?? seatHint.z]} center zIndexRange={[30, 0]} style={{ pointerEvents: 'none' }}>
        <div className="whitespace-nowrap rounded-full bg-black/75 px-3 py-1 text-[13px] font-semibold text-white shadow-lg">⏎ Enter: {seatHint.txt} 🪑</div>
      </Html>
    )
  if (active && liftHint)
    return (
      <Html position={[liftHint.x, liftHint.y + 2.9, liftHint.z]} center zIndexRange={[30, 0]} style={{ pointerEvents: 'none' }}>
        <div className="whitespace-nowrap rounded-full bg-black/75 px-3 py-1 text-[13px] font-semibold text-white shadow-lg">🛗 {liftHint.text}</div>
      </Html>
    )
  if (!active || !hint || !onBoard) return null
  return (
    <Html position={[hint.x, hint.y + 4.2, hint.z]} center zIndexRange={[30, 0]} style={{ pointerEvents: 'none' }}>
      <div className="whitespace-nowrap rounded-full bg-black/75 px-3 py-1 text-[13px] font-semibold text-white shadow-lg">
        ⏎ Enter: {hint.kind === 'taxi' ? 'tomar el taxi 🚕' : 'subir al ' + (hint.kind === 'tram' ? 'tranvía' : 'tren')}
      </div>
    </Html>
  )
}

// Botón para entrar y salir del modo caminar
export function WalkButton({ walking, onToggle, avatar, onRelease }) {
  return (
    <>
    {avatar && (
      <button
        onClick={onRelease}
        title="Soltar a esta persona (vuelve a caminar sola)"
        className="pointer-events-auto absolute bottom-[14.4rem] right-[0.55rem] z-20 flex h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-[11px] font-bold leading-none text-white shadow-lg hover:bg-rose-500"
      >
        ✕
      </button>
    )}
    <button
      onClick={onToggle}
      title={walking ? 'Volver a la vista de arriba (Esc)' : 'Caminar por las calles (o hacé zoom al máximo sobre una calle)'}
      className={`pointer-events-auto absolute bottom-[12.5rem] right-4 z-10 flex h-11 w-11 items-center justify-center rounded-full text-xl shadow-xl backdrop-blur ${walking ? 'bg-sky-500 text-white' : 'bg-black/60 text-white hover:bg-black/75'}`}
    >
      {avatar ? <span className="block h-5 w-5 rounded-full border-2 border-white" style={{ background: avatar.coat }} /> : '🚶'}
    </button>
    </>
  )
}
