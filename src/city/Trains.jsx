import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { advance, buildTramNet, headOf } from './Trams'
import { live } from './Traffic'
import { cityUniforms } from './materials'
import { lineColor, lineSignTexture, logoTexture } from './transit'

// Trenes de Transportes Nacionales Govinda: corren por layout.trainNet siguiendo su línea (doc.lines kind 'tren'),
// paran en las estaciones (rápido: solo en las centrales; local y regional: en todas), en la cabecera esperan y
// vuelven. 5 coches con el color de la línea, número adelante y atrás, logo al costado.
const SEC = 20
const GAP = 1
const NSEC = 5
const LEN = NSEC * SEC + (NSEC - 1) * GAP
const VMAX = { rapido: 36, regional: 28, local: 22 }
const ACC = 0.7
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
  const h = headOf(tr, net)
  tr.trail = []
  for (let s = 0; s <= LEN + 6; s++) tr.trail.push({ x: h.x - Math.sin(h.ry) * s, y: h.y, z: h.z - Math.cos(h.ry) * s })
}
function sections(tr) {
  const out = []
  for (let k = 0; k < NSEC; k++) {
    const s0 = k * (SEC + GAP)
    const F = trailAt(tr, s0)
    const B = trailAt(tr, s0 + SEC)
    out.push({ x: (F.x + B.x) / 2, y: Math.min(F.y, B.y), z: (F.z + B.z) / 2, ry: Math.atan2(F.x - B.x, F.z - B.z) })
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
        if (best) t.stops.push({ d: best.d, central: s.central })
      }
    }
    return { trains, rnd }
  }, [net, stations])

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
          const ahead = (st.d - tr.d) * tr.dir + (tr.dir > 0 ? -LEN / 2 + SEC : -LEN / 2 + SEC) * 0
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
          tr.li = null
          tr.dir = -tr.dir
          const T2 = net.T[tr.ti]
          tr.d = Math.max(0, Math.min(T2.total, tr.d + tr.dir * LEN))
          tr.lastStop = -1
          resetTrail(tr, net)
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
          if (per === 'front' && si !== 0) return
          if (per === 'back' && si !== NSEC - 1) return
          const zz = per === 'front' ? SEC / 2 - 0.6 : per === 'back' ? -SEC / 2 - 0.05 : p[3]
          o.position.set(s.x, s.y, s.z)
          o.rotation.set(0, s.ry, 0)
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
      const [front, back, l1, l2] = g.children
      const num = net.lines[tr.line]?.num || 0
      for (const m of [front, back]) if (m.userData.num !== num) (m.material = signMat(num)), (m.userData.num = num)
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
        </group>
      ))}
    </group>
  )
}
const decalGeo = new THREE.PlaneGeometry(1, 1)
const signMats = new Map()
const signMat = (num) => {
  if (!signMats.has(num)) signMats.set(num, new THREE.MeshBasicMaterial({ map: lineSignTexture(num), toneMapped: false }))
  return signMats.get(num)
}
const logoMat = new THREE.MeshStandardMaterial({ map: logoTexture(), transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 })
