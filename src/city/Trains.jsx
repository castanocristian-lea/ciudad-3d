import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { advance, announce, buildTramNet, headOf, limit, reverseOnTrack, trailAlong } from './Trams'
import { makeTramSound, trainHorn } from './sound'
import { live } from './Traffic'
import { cityUniforms } from './materials'
import { airportSignTexture, lineColor, lineSignTexture, logoTexture, planeSideTexture } from './transit'

// Trenes de Transportes Nacionales Govinda: corren por layout.trainNet siguiendo su línea (doc.lines kind 'tren'),
// paran en las estaciones (rápido: solo en las centrales; local y regional: en todas), en la cabecera esperan y
// vuelven. 5 coches con el color de la línea, número adelante y atrás, logo al costado.
const SEC = 20
const GAP = 1
const NSEC = 5
const LEN = NSEC * SEC + (NSEC - 1) * GAP
const VMAX = { rapido: 36, regional: 28, local: 22 }
const ACC = 0.7
// Tren que maneja o en el que viaja el usuario (como tramLive)
export const trainLive = { trains: [], net: null, driven: null, ridden: null, inside: false, ctl: { pref: 0, v: 0, stop: '', mode: 'manejar', ann: '', annT: 0, nextName: '', next: null } }
const DEC = 0.9

function pushTrail(tr, p) {
  const last = tr.trail[0]
  const dx = p.x - last.x
  const dz = p.z - last.z
  const l = Math.hypot(dx, dz)
  if (l < 1) return
  const n = Math.floor(l)
  for (let k = 1; k <= n; k++) tr.trail.unshift({ x: last.x + (dx * k) / l, y: last.y + ((p.y - last.y) * k) / l, z: last.z + (dz * k) / l })
  if (tr.trail.length > LEN + 8) tr.trail.length = Math.ceil(LEN + 8)
}
function trailAt(tr, s) {
  const i = Math.min(tr.trail.length - 2, Math.floor(s))
  const u = Math.min(1, s - i)
  const A = tr.trail[i]
  const B = tr.trail[i + 1]
  return { x: A.x + (B.x - A.x) * u, y: A.y + (B.y - A.y) * u, z: A.z + (B.z - A.z) * u }
}
function resetTrail(tr, net) {
  tr.trail = trailAlong(tr, net, LEN + 6)
}
// Distancia a la próxima detención (estación donde para o cabecera) siguiendo el camino que va a tomar, hasta 1,5 km:
// a 130 km/h frena ~700 m antes (antes solo miraba la vía actual y entraba lanzado a la estación de la vía siguiente)
function stopAhead(tr, net, type, rnd) {
  let dist = 0
  let ti
  let d
  let dir
  if (tr.li !== undefined && tr.li !== null) {
    const l = net.links[tr.li]
    dist = l.total - tr.s
    ti = l.j
    dir = l.ej ? -1 : 1
    d = l.ej ? net.T[ti].total - net.T[ti].cuts[1] : net.T[ti].cuts[0]
  } else {
    ti = tr.ti
    d = tr.d
    dir = tr.dir
  }
  for (let lvl = 0; lvl < 6 && dist < 1500; lvl++) {
    const t = net.T[ti]
    let best = null
    for (const st of t.stops) {
      if (type === 'rapido' && !st.central) continue
      if (lvl === 0 && ti === tr.ti && tr.ti * 1000 + Math.round(st.d) === tr.lastStop) continue
      const a = (st.d - d) * dir + (st.central ? 0 : LEN / 2)
      if (a < (lvl === 0 && ti === tr.ti && (tr.li === undefined || tr.li === null) ? -1 : 0)) continue
      if (best === null || a < best) best = a
    }
    if (best !== null) return dist + best
    const end = dir > 0 ? 1 : 0
    const lim = limit(t, end)
    let opts = t.next[end]
    if (tr.line !== undefined && net.lines[tr.line]) opts = opts.filter((li) => net.lines[tr.line].set.has(net.links[li].j) && net.links[li].j !== ti)
    dist += Math.max(0, (lim - d) * dir)
    if (!opts.length) return dist - 2
    let pick = opts[0]
    if (lvl === 0 && (tr.li === undefined || tr.li === null)) {
      if (tr.nextPick === undefined || !opts.includes(tr.nextPick)) tr.nextPick = opts[Math.floor(rnd() * opts.length)]
      pick = tr.nextPick
    }
    const l = net.links[pick]
    dist += l.total
    ti = l.j
    dir = l.ej ? -1 : 1
    d = l.ej ? net.T[ti].total - net.T[ti].cuts[1] : net.T[ti].cuts[0]
  }
  return Infinity
}

function sections(tr) {
  const out = []
  for (let k = 0; k < NSEC; k++) {
    const s0 = k * (SEC + GAP)
    const F = trailAt(tr, s0)
    const B = trailAt(tr, s0 + SEC)
    // Inclinado con la vía (rampas, puentes): altura al medio y cabeceo rx (antes quedaba plano y medio enterrado)
    out.push({ x: (F.x + B.x) / 2, y: (F.y + B.y) / 2, z: (F.z + B.z) / 2, ry: Math.atan2(F.x - B.x, F.z - B.z), rx: -Math.atan2(F.y - B.y, Math.hypot(F.x - B.x, F.z - B.z) || 1) })
  }
  return out
}
function mulberry(a) {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const box = new THREE.BoxGeometry(1, 1, 1)
const tmp = new THREE.Color()
const M = {
  livery: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4, metalness: 0.25 }),
  silver: new THREE.MeshStandardMaterial({ color: '#d5d8dc', roughness: 0.35, metalness: 0.5 }),
  glass: new THREE.MeshStandardMaterial({ color: '#17222b', roughness: 0.1, metalness: 0.6, emissive: '#ffe2b0', emissiveIntensity: 0 }),
  dark: new THREE.MeshStandardMaterial({ color: '#1d1f22', roughness: 0.8 }),
  roof: new THREE.MeshStandardMaterial({ color: '#8f959b', roughness: 0.6, metalness: 0.3 }),
  head: new THREE.MeshBasicMaterial({ color: '#fff6dc', toneMapped: false }),
  tail: new THREE.MeshBasicMaterial({ color: '#ff2a1a', toneMapped: false }),
}
// [material, x, y, z, ancho, alto, largo]
const PARTS = [
  ['dark', 0, 0.45, 0, 2.6, 0.9, SEC - 2.5],
  ['silver', 0, 1.6, 0, 3.0, 1.4, SEC],
  ['livery', 0, 2.55, 0, 3.02, 0.5, SEC],
  ['glass', 0, 3.2, 0, 3.04, 0.9, SEC - 1.2],
  ['silver', 0, 3.95, 0, 3.0, 0.6, SEC],
  ['roof', 0, 4.35, 0, 2.7, 0.3, SEC - 0.4],
]
const FRONT = [
  ['livery', 0, 2.3, 1, 2.9, 2.4, 1.4],
  ['glass', 0, 3.35, 1, 2.6, 0.9, 1.5],
  ['head', -0.9, 1.3, 1, 0.35, 0.2, 1.42],
  ['head', 0.9, 1.3, 1, 0.35, 0.2, 1.42],
]
const BACK = [
  ['tail', -0.9, 1.3, -1, 0.3, 0.18, 0.1],
  ['tail', 0.9, 1.3, -1, 0.3, 0.18, 0.1],
]

export function Trains({ trainNet, lines, stations = [] }) {
  const net = useMemo(() => {
    const n = buildTramNet(trainNet, lines, 'tren')
    // Las vías de entrada a las estaciones centrales son de todas las líneas que pasan por ahí
    for (const l of n.lines)
      for (let go = true; go; ) {
        go = false
        n.T.forEach((t, i) => {
          if (!t.station || l.set.has(i)) return
          for (const j of l.set) if ([n.T[j].a, n.T[j].b].some((x) => x === t.a || x === t.b)) (l.set.add(i), (go = true))
        })
      }
    return n
  }, [trainNet, lines])
  const sim = useMemo(() => {
    const rnd = mulberry(53)
    const trains = []
    const spawn = (ti, d, dir, line) => {
      const tr = { ti, d, dir, v: 0, pause: rnd() * 6, lastStop: -1, line, vmax: VMAX[net.lines[line]?.type || 'local'] || 22 }
      resetTrail(tr, net)
      trains.push(tr)
    }
    if (net.lines.length)
      net.lines.forEach((l, li) => {
        const ts = [...l.set]
        const tot = ts.reduce((t, i) => t + net.T[i].total, 0)
        const n = Math.max(1, Math.min(4, Math.round(tot / 1800)))
        for (let k = 0; k < n; k++) {
          const ti = ts[Math.floor((k / n) * ts.length)]
          spawn(ti, net.T[ti].total / 2, k % 2 ? -1 : 1, li)
        }
      })
    else {
      const tot = net.T.reduce((t, x) => t + x.total, 0)
      const n = Math.min(10, Math.round(tot / 2000))
      for (let k = 0; k < n; k++) {
        const ti = Math.floor(rnd() * net.T.length)
        spawn(ti, net.T[ti].total / 2, k % 2 ? -1 : 1, undefined)
      }
    }
    // Paradas: estaciones de tren a ≤ 26 m de una vía (centrales: además la punta de su andén)
    for (const t of net.T) {
      t.stops = []
      for (const s of stations) {
        let best = null
        for (let i = 1; i < t.pts.length; i++) {
          const A = t.pts[i - 1]
          const B = t.pts[i]
          const ex = B.x - A.x
          const ez = B.z - A.z
          const l2 = ex * ex + ez * ez || 1
          const u = Math.max(0, Math.min(1, ((s.x - A.x) * ex + (s.z - A.z) * ez) / l2))
          const dd = Math.hypot(s.x - A.x - ex * u, s.z - A.z - ez * u)
          if (dd < 26 && (!best || dd < best.dd)) best = { dd, d: t.acc[i - 1] + Math.sqrt(l2) * u }
        }
        if (best) t.stops.push({ d: best.d, central: s.central, name: s.name || (s.central ? 'Estación Central' : 'Estación') })
      }
    }
    // Línea al aeropuerto: por nombre o porque para en una estación "Aeropuerto"
    for (const l of net.lines || []) l.air = l.type === 'rapido' && (/aeropuerto/i.test(l.name || '') || [...l.set].some((ti) => net.T[ti]?.stops?.some((st) => /aeropuerto/i.test(st.name))))
    return { trains, rnd }
  }, [net, stations])
  useEffect(() => {
    trainLive.trains = sim.trains
    trainLive.net = net
    return () => {
      trainLive.trains = []
    }
  }, [sim, net])

  const refs = useRef({})
  const decals = useRef([])
  const o = useMemo(() => new THREE.Object3D(), [])
  const parts = useMemo(() => {
    const list = []
    PARTS.forEach((p, i) => list.push({ key: 'p' + i, p, per: 'all' }))
    FRONT.forEach((p, i) => list.push({ key: 'f' + i, p, per: 'front' }))
    BACK.forEach((p, i) => list.push({ key: 'b' + i, p, per: 'back' }))
    return list
  }, [])
  const n = sim.trains.length

  useFrame((state, dt) => {
    const k = Math.min(dt, 0.05)
    const { trains, rnd } = sim
    for (const tr of trains) {
      if (!tr.secs) tr.secs = sections(tr)
      // El que maneja el usuario lo mueve TrainDrive: acá solo se le actualiza el rastro
      if (tr === trainLive.driven) {
        pushTrail(tr, headOf(tr, net))
        tr.secs = sections(tr)
        continue
      }
      if (tr.pause > 0) {
        tr.pause -= k
        tr.v = 0
        continue
      }
      const t = net.T[tr.ti]
      const onLink = tr.li !== undefined && tr.li !== null
      const type = net.lines[tr.line]?.type || 'local'
      let target = tr.vmax
      // Próxima parada adelante en esta vía
      if (!onLink) {
        for (const st of t.stops) {
          if (type === 'rapido' && !st.central) continue
          const key = tr.ti * 1000 + Math.round(st.d)
          // Estación chica: para con el MEDIO del tren en la estación (el andén lo cubre entero); central: la trompa
          // llega a la punta del andén
          const ahead = (st.d - tr.d) * tr.dir + (st.central ? 0 : LEN / 2)
          if (key === tr.lastStop || ahead < -1 || ahead > 400) continue
          target = Math.min(target, Math.sqrt(2 * DEC * Math.max(0, ahead - 1)) + 0.4)
          if (ahead < 1.2) {
            tr.v = 0
            tr.pause = type === 'rapido' ? 30 : 22
            tr.lastStop = key
          }
        }
        // Cabecera (no hay por dónde seguir en la línea): frena para llegar justo al final
        const end = tr.dir > 0 ? 1 : 0
        const opts = t.next[end].filter((li) => tr.line === undefined || !net.lines[tr.line] || (net.lines[tr.line].set.has(net.links[li].j) && net.links[li].j !== tr.ti))
        if (!opts.length) {
          const lim = end ? t.total : 0
          target = Math.min(target, Math.sqrt(2 * DEC * Math.max(0, (lim - tr.d) * tr.dir - 2)) + 0.6)
        }
      }
      // Estación o cabecera más adelante, también en las vías siguientes: frena a tiempo
      {
        const sa = stopAhead(tr, net, type, rnd)
        if (sa < Infinity) target = Math.min(target, Math.sqrt(2 * DEC * Math.max(0, sa - 1)) + 0.4)
      }
      // Otro tren adelante
      const h = headOf(tr, net)
      const fx = Math.sin(h.ry)
      const fz = Math.cos(h.ry)
      for (const o2 of trains) {
        if (o2 === tr || !o2.secs) continue
        for (const sc of o2.secs) {
          const dx = sc.x - h.x
          const dz = sc.z - h.z
          const ahead = dx * fx + dz * fz
          if (ahead > 0 && ahead < 150 && Math.abs(dx * fz - dz * fx) < 2.5 && Math.abs(sc.y - h.y) < 3) target = Math.min(target, Math.max(0, (ahead - SEC / 2 - 25) * 0.25))
        }
      }
      tr.v = target > tr.v ? Math.min(target, tr.v + ACC * k) : Math.max(target, tr.v - DEC * 3 * k)
      if (tr.v > 0.01) {
        const r = advance(tr, net, tr.v * k, null, rnd)
        if (r === 'end') {
          // Cabecera: espera y vuelve (la cabeza pasa a ser la otra punta del tren)
          tr.v = 0
          tr.pause = 35 + rnd() * 15
          reverseOnTrack(tr, net, LEN)
          tr.lastStop = -1
        }
      }
      pushTrail(tr, headOf(tr, net))
      tr.secs = sections(tr)
    }
    // Para el tránsito: los autos esperan en los pasos a nivel
    const pts = []
    for (const tr of trains) {
      for (const sc of tr.secs || []) for (const of of [-SEC / 2, 0, SEC / 2]) pts.push({ x: sc.x + Math.sin(sc.ry) * of, y: sc.y, z: sc.z + Math.cos(sc.ry) * of })
      if (tr.v > 0.5 && tr.secs) {
        const h0 = tr.secs[0]
        for (const a of [SEC / 2 + 10, SEC / 2 + 25, SEC / 2 + 40]) pts.push({ x: h0.x + Math.sin(h0.ry) * a, y: h0.y, z: h0.z + Math.cos(h0.ry) * a })
      }
    }
    live.trainPts = pts
    // Dibujo
    const night = cityUniforms.uNight.value
    M.glass.emissiveIntensity = night * 1.3
    for (const { key, p, per } of parts) {
      const m = refs.current[key]
      if (!m) continue
      let c = 0
      for (const tr of trains) {
        const col = net.lines[tr.line]?.color || lineColor(net.lines[tr.line]?.num || 7)
        tr.secs.forEach((s, si) => {
          // Coche donde va sentado el usuario: por fuera no se dibuja (se ve el interior)
          if (si === 1 && per === 'all' && tr === trainLive.ridden && trainLive.inside) return
          if (per === 'front' && si !== 0) return
          if (per === 'back' && si !== NSEC - 1) return
          const zz = per === 'front' ? SEC / 2 - 0.6 : per === 'back' ? -SEC / 2 - 0.05 : p[3]
          o.position.set(s.x, s.y, s.z)
          o.rotation.order = 'YXZ'
          o.rotation.set(s.rx || 0, s.ry, 0)
          o.translateX(p[1])
          o.translateY(p[2])
          o.translateZ(zz)
          o.scale.set(p[4], p[5], p[6])
          o.updateMatrix()
          if (p[0] === 'livery') m.setColorAt(c, tmp.set(col))
          m.setMatrixAt(c++, o.matrix)
        })
      }
      m.count = c
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
    trains.forEach((tr, i) => {
      const g = decals.current[i]
      if (!g || !tr.secs) return
      const [front, back, l1, l2, ...planes] = g.children
      const num = net.lines[tr.line]?.num || 0
      const air = isAirLine(net.lines[tr.line])
      const sk = (air ? 'a' : '') + num
      for (const m of [front, back]) if (m.userData.num !== sk) (m.material = signMat(num, air)), (m.userData.num = sk)
      const put = (m, s, x, y, z, rot) => {
        m.position.set(s.x, s.y, s.z)
        m.rotation.set(0, s.ry, 0)
        m.translateX(x)
        m.translateY(y)
        m.translateZ(z)
        m.rotateY(rot)
      }
      put(front, tr.secs[0], 0, 4.0, SEC / 2 + 0.85, 0)
      put(back, tr.secs[NSEC - 1], 0, 4.0, -SEC / 2 - 0.08, Math.PI)
      put(l1, tr.secs[2], 1.53, 1.6, 0, Math.PI / 2)
      put(l2, tr.secs[2], -1.53, 1.6, 0, -Math.PI / 2)
      // Avión a los dos costados de los coches 1, 3 y 5 (mirando hacia adelante del tren)
      planes.forEach((m, j) => {
        m.visible = air
        if (!air) return
        const si = [0, 2, 4][j >> 1]
        const sd = j & 1 ? -1 : 1
        put(m, tr.secs[si], sd * 1.54, 2.6, si === 2 ? -4.5 : 0, sd * Math.PI / 2)
      })
    })
  })

  if (!n) return null
  return (
    <group>
      {parts.map(({ key, p, per }) => (
        <instancedMesh
          key={key}
          ref={(m) => {
            refs.current[key] = m
          }}
          args={[box, M[p[0]], n * (per === 'all' ? NSEC : 1)]}
          castShadow={per === 'all'}
          frustumCulled={false}
          raycast={() => null}
        />
      ))}
      {sim.trains.map((tr, i) => (
        <group
          key={i}
          ref={(g) => {
            decals.current[i] = g
          }}
        >
          <mesh geometry={decalGeo} material={signMat(0)} scale={[1.8, 0.36, 1]} raycast={() => null} />
          <mesh geometry={decalGeo} material={signMat(0)} scale={[1.8, 0.36, 1]} raycast={() => null} />
          <mesh geometry={decalGeo} material={logoMat} scale={[6, 1.12, 1]} raycast={() => null} />
          <mesh geometry={decalGeo} material={logoMat} scale={[6, 1.12, 1]} raycast={() => null} />
          {[0, 1, 2, 3, 4, 5].map((j) => (
            // Costado derecho (j par): la cara mira a +x y su +x va hacia atrás → avión mirando a la izquierda
            <mesh key={j} geometry={decalGeo} material={planeMats[j & 1 ? 0 : 1]} scale={[8, 2, 1]} visible={false} raycast={() => null} />
          ))}
        </group>
      ))}
    </group>
  )
}
const decalGeo = new THREE.PlaneGeometry(1, 1)
const signMats = new Map()
const signMat = (num, air) => {
  const k = (air ? 'a' : '') + num
  if (!signMats.has(k)) signMats.set(k, new THREE.MeshBasicMaterial({ map: air ? airportSignTexture(num) : lineSignTexture(num), toneMapped: false }))
  return signMats.get(k)
}
const planeMats = [false, true].map((left) => new THREE.MeshStandardMaterial({ map: planeSideTexture(left), transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }))
// Línea que va al aeropuerto (nombre con "aeropuerto"): cartel con avión y aviones en los costados
const isAirLine = (l) => !!l?.air
const logoMat = new THREE.MeshStandardMaterial({ map: logoTexture(), transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 })

// Clic sobre un tren (Mirar): el más cercano al rayo
export function trainAt(ray, maxT = Infinity) {
  const o = ray.origin
  const dv = ray.direction
  let best = null
  for (const tr of trainLive.trains) {
    for (const s of tr.secs || []) {
      const vx = s.x - o.x
      const vy = s.y + 2.2 - o.y
      const vz = s.z - o.z
      const t = vx * dv.x + vy * dv.y + vz * dv.z
      if (t < 0 || t > maxT + 14) continue
      // A lo largo del coche: el punto más cercano del segmento de 20 m
      const fx = Math.sin(s.ry)
      const fz = Math.cos(s.ry)
      const px = o.x + dv.x * t - s.x
      const pz = o.z + dv.z * t - s.z
      const along = Math.max(-SEC / 2, Math.min(SEC / 2, px * fx + pz * fz))
      const d = Math.hypot(px - fx * along, o.y + dv.y * t - s.y - 2.2, pz - fz * along)
      if (d < Math.max(3.5, t * 0.012) && (!best || t < best.t)) best = { t, tr }
    }
  }
  return best?.tr || null
}

// Estaciones adelante en la vía actual: la que está acá (parado en ella) y la próxima
function trainStops(tr, net) {
  const t = net.T[tr.ti]
  if (!t || (tr.li !== undefined && tr.li !== null)) return { here: null, next: null }
  let here = null
  let next = null
  for (const st of t.stops || []) {
    const ahead = (st.d - tr.d) * tr.dir
    if (Math.abs(ahead) < LEN / 2 && Math.abs(tr.v) < 0.3) here = st
    else if (ahead > 0 && (!next || ahead < next.ahead)) next = { ...st, ahead }
  }
  return { here, next }
}

// Manejar un tren (o ir sentado): ↑/↓ acelera y frena, Shift emergencia, ←/→ elige el próximo desvío, R cambia de
// cabina (parado), Espacio bocina, C cámara, P pasajero/maquinista, Esc baja
export function TrainDrive({ train, onExit }) {
  const { camera, controls } = useThree()
  const keys = useRef(new Set())
  const view = useRef('adentro')
  const cam = useRef(null)
  const ann = useRef({ next: null, here: null, endSaid: false, exitAt: 0 })
  const yaw = useRef(0)
  const inner = useRef(null)
  const sound = useMemo(() => makeTramSound(), [train])
  useEffect(() => () => sound.stop(), [sound])

  useEffect(() => {
    if (!train || !controls) return
    trainLive.driven = train
    trainLive.ctl = { pref: 0, v: train.v, stop: '', mode: trainLive.ctl.mode || 'manejar', ann: '', annT: 0, nextName: '', next: null }
    train.pause = 0
    train.endAt = false
    const saved = { fov: camera.fov, near: camera.near, far: camera.far }
    controls.enabled = false
    camera.fov = 70
    camera.near = 0.2
    camera.far = 9000
    camera.updateProjectionMatrix()
    return () => {
      trainLive.driven = null
      trainLive.ridden = null
      trainLive.inside = false
      window.speechSynthesis?.cancel()
      live.player = null
      camera.fov = saved.fov
      camera.near = saved.near
      camera.far = saved.far
      camera.updateProjectionMatrix()
      const s = train.secs?.[0]
      if (s) {
        controls.target.set(s.x, s.y + 2, s.z)
        camera.position.set(s.x - Math.sin(s.ry) * 60, s.y + 35, s.z - Math.cos(s.ry) * 60)
      }
      controls.enabled = true
      controls.update()
    }
  }, [train, controls, camera])

  const reverse = () => {
    const net = trainLive.net
    if (!net) return
    train.v = 0
    reverseOnTrack(train, net, LEN)
    train.secs = sections(train)
    train.endAt = false
    train.lastStop = -1
    trainLive.ctl.stop = ''
  }

  useEffect(() => {
    const down = (e) => {
      if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA') return
      if (e.key === 'Escape' || e.code === 'KeyB') return onExit()
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        trainHorn()
      }
      if (e.code === 'KeyC') view.current = view.current === 'adentro' ? 'afuera' : 'adentro'
      if (e.code === 'KeyP') trainLive.ctl.mode = trainLive.ctl.mode === 'pasajero' ? 'manejar' : 'pasajero'
      const rider = trainLive.ctl.mode === 'pasajero'
      if (!rider && (e.code === 'ArrowLeft' || e.code === 'KeyA')) trainLive.ctl.pref = trainLive.ctl.pref === 1 ? 0 : 1
      if (!rider && (e.code === 'ArrowRight' || e.code === 'KeyD')) trainLive.ctl.pref = trainLive.ctl.pref === -1 ? 0 : -1
      if (!rider && e.code === 'KeyR' && Math.abs(train.v) < 0.3) reverse()
      keys.current.add(e.code)
    }
    const up = (e) => keys.current.delete(e.code)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [train, onExit]) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((state, dt) => {
    const net = trainLive.net
    if (!train || !net) return
    const k = Math.min(dt, 0.05)
    const K = keys.current
    const C = trainLive.ctl
    const rider = C.mode === 'pasajero'
    if (rider && trainLive.driven === train) {
      trainLive.driven = null
      trainLive.ridden = train
      live.player = null
    } else if (!rider && trainLive.ridden === train) {
      trainLive.ridden = null
      trainLive.driven = train
      train.pause = 0
    }
    if (rider) {
      if (K.has('ArrowLeft') || K.has('KeyA')) yaw.current = Math.min(1.9, yaw.current + 1.4 * k)
      if (K.has('ArrowRight') || K.has('KeyD')) yaw.current = Math.max(-1.9, yaw.current - 1.4 * k)
    }
    // Anuncios
    {
      const A = ann.current
      const { next, here } = trainStops(train, net)
      C.nextName = next?.name || ''
      C.next = next ? Math.round(next.ahead) : null
      const say = (t) => {
        C.ann = t
        C.annT = performance.now()
        announce(t)
      }
      if (train.endAt && !A.endSaid) {
        A.endSaid = true
        say('Fin del recorrido. Por favor, todos los pasajeros deben descender. Gracias por viajar con Transportes Nacionales Govinda.')
        if (rider) A.exitAt = performance.now() + 11000
      } else if (!train.endAt && A.endSaid && Math.abs(train.v) > 1) A.endSaid = false
      if (here && here.name !== A.here) {
        A.here = here.name
        A.next = here.name
        say(/^estaci[oó]n\b/i.test(here.name) ? `${here.name}.` : `Estación ${here.name}.`)
      } else if (!here && next && next.name !== A.next && Math.abs(train.v) > 2 && !train.endAt) {
        A.next = next.name
        A.here = null
        say(`Próxima estación: ${next.name}.`)
      }
      if (rider && A.exitAt && performance.now() > A.exitAt) {
        A.exitAt = 0
        return onExit()
      }
    }
    if (!rider) {
      const gas = K.has('ArrowUp') || K.has('KeyW')
      const brake = K.has('ArrowDown') || K.has('KeyS')
      const emer = K.has('ShiftLeft') || K.has('ShiftRight')
      const top = VMAX[net.lines[train.line]?.type || 'rapido'] || 36
      if (emer) train.v = Math.max(0, train.v - 3.5 * k)
      else if (brake) train.v = Math.max(0, train.v - 1.3 * k)
      else if (gas) train.v = Math.min(top, train.v + ACC * 1.2 * k)
      else train.v = Math.max(0, train.v - 0.05 * k)
      if (train.v > 0) {
        const r = advance(train, net, train.v * k, C.pref, Math.random)
        if (r === 'end') {
          train.v = 0
          train.endAt = true
          C.stop = 'Fin de la vía: R para cambiar de cabina y volver'
        } else if (C.stop && train.v > 0.5) C.stop = ''
        if (train.ti !== train.lastTi) {
          train.lastTi = train.ti
          C.pref = 0
        }
      }
      const h = headOf(train, net)
      live.player = { x: h.x, y: h.y, z: h.z }
      sound.set(train.v * 0.6, gas, document.hidden ? 0 : 1)
    } else sound.set(train.v * 0.6, train.v > 0.3, document.hidden ? 0 : 0.6)
    C.v = train.v
    // Cámara: maquinista (adelante), pasajero (2.º coche, ventana) o afuera
    const s0 = (rider ? train.secs?.[1] : train.secs?.[0]) || null
    if (!s0) return
    const fx = Math.sin(s0.ry)
    const fz = Math.cos(s0.ry)
    let px, py, pz, lx, ly, lz
    if (view.current === 'adentro' && !rider) {
      px = s0.x + fx * (SEC / 2 + 1.6)
      py = s0.y + 3.4
      pz = s0.z + fz * (SEC / 2 + 1.6)
      lx = px + fx * 30
      ly = py - 1.4
      lz = pz + fz * 30
    } else if (view.current === 'adentro') {
      // Sentado en el asiento de la ventana (adentro del coche, ojos a la altura de la ventana): mira adelante o al
      // costado con ← →
      const a = s0.ry + yaw.current
      // Asiento libre: ventana, x local +1,15, mirando adelante (z local 0,55)
      px = s0.x + fz * 1.15 + fx * 0.55
      py = s0.y + FLOOR + 1.22
      pz = s0.z - fx * 1.15 + fz * 0.55
      lx = px + Math.sin(a) * 20
      ly = py - 0.35
      lz = pz + Math.cos(a) * 20
    } else {
      px = s0.x - fx * 45
      py = s0.y + 16
      pz = s0.z - fz * 45
      lx = s0.x + fx * 15
      ly = s0.y + 2
      lz = s0.z + fz * 15
    }
    if (!cam.current) cam.current = new THREE.Vector3(px, py, pz)
    cam.current.lerp(new THREE.Vector3(px, py, pz), view.current === 'adentro' ? 1 : Math.min(1, k * 4))
    camera.position.copy(cam.current)
    camera.lookAt(lx, ly, lz)
    // Interior del 2.º coche (solo de pasajero)
    const g = inner.current
    if (g) {
      g.visible = rider && view.current === 'adentro'
      trainLive.inside = g.visible
      if (g.visible) {
        g.position.set(s0.x, s0.y, s0.z)
        g.rotation.set(0, s0.ry, 0)
        g.updateMatrixWorld()
      }
    }
  })
  return <TrainInterior ref={inner} />
}

// Interior de un coche de pasajeros: piso alto, asientos de a dos enfrentados, ventanas, portaequipajes y luces
const FLOOR = 1.6
const TIN = {
  floor: new THREE.MeshStandardMaterial({ color: '#4a4f55', roughness: 0.9 }),
  wall: new THREE.MeshStandardMaterial({ color: '#e7e4dc', roughness: 0.6 }),
  seat: new THREE.MeshStandardMaterial({ color: '#1f3f73', roughness: 0.85 }),
  head: new THREE.MeshStandardMaterial({ color: '#e9e6df', roughness: 0.8 }),
  metal: new THREE.MeshStandardMaterial({ color: '#b9bec4', roughness: 0.35, metalness: 0.6 }),
  ceil: new THREE.MeshStandardMaterial({ color: '#f1f1ee', roughness: 0.7 }),
  lamp: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff6e6', emissiveIntensity: 1.3 }),
  glass: new THREE.MeshStandardMaterial({ color: '#cfe6f0', transparent: true, opacity: 0.07, roughness: 0.05, depthWrite: false }),
  table: new THREE.MeshStandardMaterial({ color: '#6b6f74', roughness: 0.5 }),
}
const TPAX = ['#2e4a7d', '#6b3e26', '#3d6b45', '#8a2d3b', '#444', '#a3873c', '#c9c2b2']
function TrainInterior({ ref }) {
  const pieces = useMemo(() => {
    const L = []
    const b = (m, x, y, z, w, h, d) => L.push([m, x, y, z, w, h, d])
    const H = SEC - 0.4
    const F = FLOOR
    b('floor', 0, F - 0.05, 0, 2.9, 0.1, H)
    for (const sx of [-1, 1]) {
      b('wall', sx * 1.47, F + 0.6, 0, 0.06, 1.2, H) // bajo las ventanas
      b('wall', sx * 1.47, F + 2.2, 0, 0.06, 0.4, H) // sobre las ventanas
      b('glass', sx * 1.49, F + 1.6, 0, 0.02, 0.85, H)
      for (let z = -H / 2; z <= H / 2 + 0.01; z += 2.0) b('wall', sx * 1.46, F + 1.6, z, 0.08, 0.86, 0.16) // parantes
      b('metal', sx * 1.2, F + 2.05, 0, 0.5, 0.04, H) // portaequipajes
      // Asientos de a dos, enfrentados de a pares (con mesita junto a la ventana)
      for (let z = -H / 2 + 1.0; z < H / 2 - 1.0; z += 2.0)
        for (const fz of [-1, 1]) {
          const zz = z + fz * 0.55
          b('seat', sx * 0.98, F + 0.45, zz, 1.0, 0.12, 0.5)
          b('seat', sx * 0.98, F + 0.8, zz + fz * 0.27, 1.0, 0.7, 0.1)
          b('head', sx * 0.98, F + 1.2, zz + fz * 0.27, 0.9, 0.12, 0.11)
          b('metal', sx * 0.98, F + 0.2, zz, 0.06, 0.4, 0.06)
        }
      for (let z = -H / 2 + 1.0; z < H / 2 - 1.0; z += 2.0) b('table', sx * 1.25, F + 0.72, z, 0.4, 0.04, 0.5)
    }
    b('ceil', 0, F + 2.45, 0, 2.95, 0.08, H)
    for (let z = -H / 2 + 0.8; z < H / 2; z += 1.4) b('lamp', 0, F + 2.4, z, 1.2, 0.03, 0.9)
    // Paredes de las puntas con puerta al medio
    for (const sz of [-1, 1]) {
      for (const sx of [-1, 1]) b('wall', sx * 1.0, F + 1.2, (sz * H) / 2, 1.0, 2.4, 0.06)
      b('wall', 0, F + 2.25, (sz * H) / 2, 1.0, 0.4, 0.06)
    }
    // Pasajeros sentados (el asiento del usuario —ventana izquierda del medio— queda libre)
    let i = 0
    for (const sx of [-1, 1])
      for (let z = -H / 2 + 1.0; z < H / 2 - 1.0; z += 2.0)
        for (const fz of [-1, 1])
          for (const ix of [0.75, 1.2]) {
            i++
            const zz = z + fz * 0.55
            if ((i * 7) % 5 < 2) continue
            if (sx === 1 && Math.abs(zz - 0.65) < 0.3) continue
            const c = TPAX[i % TPAX.length]
            const x = sx * (ix === 1.2 ? 1.2 : 0.75)
            L.push([c, x, F + 0.85, zz + fz * 0.05, 0.42, 0.6, 0.3])
            L.push(['#d9a77e', x, F + 1.32, zz + fz * 0.05, 0.2, 0.24, 0.22])
          }
    return L
  }, [])
  const mats = useMemo(() => ({}), [])
  const matOf = (k) => TIN[k] || (mats[k] ||= new THREE.MeshStandardMaterial({ color: k, roughness: 0.8 }))
  return (
    <group ref={ref} visible={false}>
      {pieces.map(([m, x, y, z, w, h, d], i) => (
        <mesh key={i} geometry={box} material={matOf(m)} position={[x, y, z]} scale={[w, h, d]} raycast={() => null} />
      ))}
      <pointLight position={[0, FLOOR + 2.1, 0]} intensity={5} distance={14} decay={1.6} color="#fff4e2" />
    </group>
  )
}

export function TrainHud({ onExit }) {
  const [, setTick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setTick((x) => x + 1), 120)
    return () => clearInterval(id)
  }, [])
  const c = trainLive.ctl
  const kmh = Math.round((c.v || 0) * 3.6)
  const pref = c.pref === 1 ? '⬅ izquierda' : c.pref === -1 ? 'derecha ➡' : '⬆ derecho'
  const rider = c.mode === 'pasajero'
  const showAnn = c.ann && performance.now() - c.annT < 9000
  const my = trainLive.ridden || trainLive.driven
  const L = trainLive.net?.lines?.[my?.line]
  const TYPE = { rapido: 'Rápido', regional: 'Regional', local: 'Local' }
  const modes = (
    <div className="flex overflow-hidden rounded-full bg-white/10 text-xs">
      <button onClick={() => (c.mode = 'manejar')} className={`px-3 py-1 ${!rider ? 'bg-sky-500' : 'hover:bg-white/15'}`} title="Manejar el tren (P)">🕹 Manejar</button>
      <button onClick={() => (c.mode = 'pasajero')} className={`px-3 py-1 ${rider ? 'bg-sky-500' : 'hover:bg-white/15'}`} title="Ir sentado de pasajero (P)">🪑 Sentarme</button>
    </div>
  )
  return (
    <>
      <div className="pointer-events-none absolute left-1/2 top-16 z-20 -translate-x-1/2 text-center">
        {showAnn && <div className="mb-1 rounded-xl bg-[#111]/85 px-5 py-2 font-mono text-lg font-semibold tracking-wide text-amber-300 shadow-xl">🔊 {c.ann}</div>}
        {L && (
          <div className="mr-1 inline-block rounded-full px-3 py-1 text-xs font-bold text-white" style={{ background: L.color || lineColor(L.num) }}>
            Tren {L.num}
            {L.type ? ` · ${TYPE[L.type] || L.type}` : ''}
            {L.name ? ` · ${L.name}` : ''}
          </div>
        )}
        {c.nextName && <div className="inline-block rounded-full bg-black/60 px-3 py-1 text-xs text-white/85">Próxima estación: <b>{c.nextName}</b></div>}
      </div>
      <div className="pointer-events-auto absolute bottom-28 left-1/2 z-10 flex -translate-x-1/2 items-center gap-4 rounded-2xl bg-black/65 px-4 py-2 text-white shadow-xl backdrop-blur">
        <span className="text-2xl">{rider ? '🪑' : '🚆'}</span>
        <div className="text-center">
          <div className="text-2xl font-semibold tabular-nums">{kmh}</div>
          <div className="text-[10px] uppercase tracking-wide text-white/60">km/h</div>
        </div>
        <div className="text-xs leading-5 text-white/80">
          {rider ? (
            <>
              <div>Vas sentado de pasajero</div>
              <div className="text-white/55">← → mirar por la ventana · C cámara · P manejar · Esc bajarse</div>
            </>
          ) : (
            <>
              <div>Próximo desvío: <b>{pref}</b> (←/→)</div>
              <div className="text-white/55">↑ acelera · ↓ frena · Shift emergencia · Espacio bocina · R cambia de cabina · C cámara</div>
              {c.next !== null && c.next !== undefined && c.next < 600 && <div className="text-sky-300">🚉 {c.next < 30 ? 'Estación: ¡acá!' : `Estación en ${c.next} m`}</div>}
              {c.stop && <div className="text-amber-300">{c.stop}</div>}
            </>
          )}
        </div>
        {!rider && (
          <button onClick={() => trainHorn()} title="Bocina (Espacio)" className="rounded-full bg-white/15 px-2.5 py-1 text-lg hover:bg-white/25">
            📯
          </button>
        )}
        {modes}
        <button onClick={onExit} className="rounded-full bg-white/15 px-3 py-1 text-sm hover:bg-white/25">
          Bajarse
        </button>
      </div>
    </>
  )
}
