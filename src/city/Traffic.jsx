import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { CAR_KINDS, CAR_KIND_LIST, carGeos, cityUniforms, materials } from './materials'
import { signalAxis } from './layout'

// ---------- Semáforos ----------
// Ciclo de 26 s: un eje verde 10 s, amarillo 3 s, rojo 13 s; el otro eje, al revés.
const CYCLE = 26
export function signalLight(axis, t) {
  const p = (((t + axis * 13) % CYCLE) + CYCLE) % CYCLE
  return p < 10 ? 'g' : p < 13 ? 'y' : 'r'
}
const SLOT_OF = { r: 0, y: 1, g: 2 }
const ON = ['#ff3b30', '#ffc400', '#2dff6a'].map((c) => new THREE.Color(c).multiplyScalar(2.2))
const OFF = ['#3b1210', '#3a3010', '#0f3518'].map((c) => new THREE.Color(c))

// Estado compartido: el auto que se maneja y las posiciones del tránsito (para choques y frenadas)
export const live = { player: null, cars: [], t: 0 }

const signalMat = new THREE.MeshBasicMaterial({ toneMapped: false })
const signalGeo = new THREE.BoxGeometry(1, 1, 1)

export function Signals({ signals }) {
  const ref = useRef()
  const last = useRef('')
  useEffect(() => {
    const m = ref.current
    if (!m) return
    const o = new THREE.Object3D()
    signals.forEach((s, i) => {
      o.position.set(s.x, s.y, s.z)
      o.rotation.set(0, s.ry, 0)
      o.scale.set(s.w, s.h, 0.05)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      m.setColorAt(i, OFF[s.slot])
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
    last.current = ''
  }, [signals])
  useFrame(({ clock }) => {
    const m = ref.current
    if (!m || !signals.length) return
    const t = clock.elapsedTime
    live.t = t
    const key = `${signalLight(0, t)}${signalLight(1, t)}`
    if (key === last.current) return
    last.current = key
    signals.forEach((s, i) => m.setColorAt(i, SLOT_OF[signalLight(s.axis, t)] === s.slot ? ON[s.slot] : OFF[s.slot]))
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  })
  if (!signals.length) return null
  return <instancedMesh key={signals.length} ref={ref} args={[signalGeo, signalMat, signals.length]} raycast={() => null} />
}

// ---------- Tránsito ----------
const VMAX = { autopista: 24, autovia: 19, avenida: 13, bulevar: 13 }
const LANE = {
  autopista: (r) => 0.9 + 0.8 + ((r.half - 1.7) / 3) * 1.5,
  autovia: (r) => 2.2 + 0.8 + ((r.half - 3) / 2) * 0.5,
  avenida: (r) => 0.25 + 0.5 + ((r.half - 3.25) / 2) * 1.5,
  bulevar: (r) => 4 + 0.5 + ((r.half - 7) / 2) * 1.5,
}
const laneOff = (r) => (LANE[r.kind] ? LANE[r.kind](r) : r.half * 0.45)

// Pozo de luz de los faros sobre la calle (de noche)
const poolTex = (() => {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32)
  gr.addColorStop(0, 'rgba(255,236,190,0.9)')
  gr.addColorStop(1, 'rgba(255,236,190,0)')
  g.fillStyle = gr
  g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
})()
export const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 })
const poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)

export function Traffic({ roads, cars, hide }) {
  // Red de calles: cada calle con sus puntos y distancias; en cada esquina, qué calles salen
  const net = useMemo(() => {
    const R = roads.map((r) => {
      const acc = [0]
      for (let i = 1; i < r.pts.length; i++) acc.push(acc[i - 1] + Math.hypot(r.pts[i].x - r.pts[i - 1].x, r.pts[i].z - r.pts[i - 1].z))
      const [a, b] = r.key.split('|')
      return { r, acc, total: acc[acc.length - 1], a, b, ok: !r.rail && acc[acc.length - 1] > 1 }
    })
    const at = {}
    R.forEach((x, i) => {
      if (!x.ok) return
      ;(at[x.a] ||= []).push(i)
      ;(at[x.b] ||= []).push(i)
    })
    // Retiro del cruce (la calle más ancha que llega) y eje del semáforo de cada llegada
    const nodeR = {}
    for (const [n, list] of Object.entries(at)) nodeR[n] = Math.max(...list.map((i) => R[i].r.half))
    for (const x of R) {
      if (!x.ok) continue
      const p = x.r.pts
      const n = p.length
      x.axisB = signalAxis(Math.atan2(p[n - 1].x - p[n - 2].x, p[n - 1].z - p[n - 2].z))
      x.axisA = signalAxis(Math.atan2(p[0].x - p[1].x, p[0].z - p[1].z))
    }
    return { R, at, nodeR }
  }, [roads])

  const moving = useMemo(() => cars.filter((c) => c !== hide && !c.parked && c.ri !== undefined && net.R[c.ri]?.ok), [cars, net, hide])
  const st = useMemo(
    () =>
      moving.map((c, i) => ({
        c,
        ri: c.ri,
        d: c.d,
        dir: c.side,
        off: c.off,
        v: 0,
        vmax: (VMAX[net.R[c.ri].r.kind] || 9) * (0.85 + ((i * 37) % 10) / 33),
        seed: i * 7919,
        x: c.x,
        z: c.z,
        ry: c.ry,
        brake: false,
        pause: 0,
      })),
    [moving, net],
  )
  const groups = useMemo(() => {
    const g = Object.fromEntries(CAR_KIND_LIST.map((k) => [k, []]))
    st.forEach((s) => (g[s.c.kind] || g.sedan).push(s))
    return g
  }, [st])
  const refs = useRef({})
  const pools = useRef()
  const o = useMemo(() => new THREE.Object3D(), [])
  const col = useMemo(() => new THREE.Color(), [])

  useEffect(() => {
    for (const k of CAR_KIND_LIST) {
      const m = refs.current[k]
      if (!m) continue
      groups[k].forEach((s, i) => m.body.setColorAt(i, col.set(s.c.color)))
      if (m.body.instanceColor) m.body.instanceColor.needsUpdate = true
    }
  }, [groups, col])

  useFrame(({ clock }, dt) => {
    const k = Math.min(dt, 0.05)
    const t = clock.elapsedTime
    const { R, at, nodeR } = net
    // Quién va adelante de quién en cada calle y sentido
    const lanes = {}
    for (const s of st) (lanes[`${s.ri}|${s.dir}`] ||= []).push(s)
    for (const list of Object.values(lanes)) list.sort((p, q) => (p.d - q.d) * p.dir)
    const P = live.player
    // Quién está cruzando cada esquina ahora
    const occ = {}
    for (const s of st) {
      const x = R[s.ri]
      const toEnd = s.dir > 0 ? x.total - s.d : s.d
      const fromStart = s.dir > 0 ? s.d : x.total - s.d
      const nEnd = s.dir > 0 ? x.b : x.a
      const nStart = s.dir > 0 ? x.a : x.b
      if (toEnd < nodeR[nEnd] + 2) occ[nEnd] ||= s
      if (fromStart < nodeR[nStart] + 2) occ[nStart] ||= s
    }
    for (const list of Object.values(lanes)) {
      for (let j = 0; j < list.length; j++) {
        const s = list[j]
        const x = R[s.ri]
        const remain = s.dir > 0 ? x.total - s.d : s.d
        const node = s.dir > 0 ? x.b : x.a
        let want = s.vmax
        // Semáforo en la esquina a la que llega
        if ((at[node]?.length || 0) >= 4) {
          const light = signalLight(s.dir > 0 ? x.axisB : x.axisA, t)
          const stop = remain - (nodeR[node] + 4)
          if (light !== 'g' && stop > -0.5 && !(light === 'y' && stop < 3)) want = Math.min(want, Math.max(0, stop) * 0.9)
        }
        // Esquina sin semáforo: si otro la está cruzando, espera
        if ((at[node]?.length || 0) >= 3 && (at[node]?.length || 0) < 4 && occ[node] && occ[node] !== s) {
          const stop = remain - (nodeR[node] + 3)
          if (stop > -1) want = Math.min(want, Math.max(0, stop) * 0.9)
        }
        // Auto de adelante
        const ahead = list[j + 1]
        if (ahead) {
          const gap = (ahead.d - s.d) * s.dir - ((CAR_KINDS[ahead.c.kind]?.L || 4.5) + (CAR_KINDS[s.c.kind]?.L || 4.5)) / 2 - 3
          want = Math.min(want, Math.max(0, gap) * 0.9)
        }
        // El auto que se está manejando
        if (P) {
          const dx = P.x - s.x
          const dz = P.z - s.z
          const fx = Math.sin(s.ry)
          const fz = Math.cos(s.ry)
          const along = dx * fx + dz * fz
          const side = Math.abs(dx * fz - dz * fx)
          if (along > 0 && along < 20 && side < 2.6) want = Math.min(want, Math.max(0, along - 11) * 0.9)
        }
        // Paradas cortas: de vez en cuando uno frena unos segundos (bajar a alguien, buscar lugar)
        if (!VMAX[x.r.kind]) {
          if (s.pause > 0) {
            s.pause -= k
            want = 0
          } else if (Math.random() < k * 0.004) s.pause = 3 + Math.random() * 5
        }
        s.brake = want < s.v - 0.5
        s.v += Math.max(-9 * k, Math.min(3.5 * k, want - s.v))
        s.d += s.dir * s.v * k
        // Fin de la calle: sigue por otra que salga de esa esquina
        if (s.d > x.total || s.d < 0) {
          const over = s.d > x.total ? s.d - x.total : -s.d
          const opts = (at[node] || []).filter((i) => i !== s.ri)
          s.seed = (s.seed * 1103515245 + 12345) >>> 0
          const ni = opts.length ? opts[s.seed % opts.length] : s.ri
          const nx = R[ni]
          if (nx.a === node) (s.dir = 1), (s.d = Math.min(over, nx.total))
          else (s.dir = -1), (s.d = Math.max(0, nx.total - over))
          s.ri = ni
          s.offT = laneOff(nx.r)
          s.vmax = (VMAX[nx.r.kind] || 9) * (0.85 + (s.seed % 10) / 33)
        }
      }
    }
    // Posiciones y dibujo
    const night = cityUniforms.uNight.value
    poolMat.opacity = night * 0.55
    const pm = pools.current
    let pi = 0
    const out = []
    for (const kind of CAR_KIND_LIST) {
      const m = refs.current[kind]
      const list = groups[kind]
      if (!m || !list.length) continue
      list.forEach((s, i) => {
        if (s.offT !== undefined) s.off += (s.offT - s.off) * Math.min(1, k * 1.5)
        const x = R[s.ri]
        const acc = x.acc
        const pts = x.r.pts
        let a = 1
        while (a < acc.length - 1 && acc[a] < s.d) a++
        const A = pts[a - 1]
        const B = pts[a]
        const l = acc[a] - acc[a - 1] || 1
        const u = Math.max(0, Math.min(1, (s.d - acc[a - 1]) / l))
        const tx = (B.x - A.x) / l
        const tz = (B.z - A.z) / l
        const px = A.x + (B.x - A.x) * u - tz * s.off * s.dir
        const pz = A.z + (B.z - A.z) * u + tx * s.off * s.dir
        const py = A.y + (B.y - A.y) * u + 0.05
        const ry = Math.atan2(tx, tz) + (s.dir < 0 ? Math.PI : 0)
        // Giro suave (no salta de golpe al doblar)
        let dr = ry - s.ry
        dr = Math.atan2(Math.sin(dr), Math.cos(dr))
        s.ry += dr * Math.min(1, k * 8)
        s.x += (px - s.x) * Math.min(1, k * 10)
        s.z += (pz - s.z) * Math.min(1, k * 10)
        const slope = ((B.y - A.y) / l) * s.dir
        o.position.set(s.x, py, s.z)
        o.rotation.order = 'YXZ'
        o.rotation.set(-Math.atan(slope), s.ry, 0)
        o.scale.set(1, 1, 1)
        o.updateMatrix()
        m.body.setMatrixAt(i, o.matrix)
        m.detail.setMatrixAt(i, o.matrix)
        out.push({ x: s.x, y: py, z: s.z, ry: s.ry, c: s.c, brake: s.brake })
        if (pm && night > 0.05 && pi < pm.count) {
          o.position.set(s.x + Math.sin(s.ry) * 7, py + 0.06, s.z + Math.cos(s.ry) * 7)
          o.rotation.set(0, s.ry, 0)
          o.scale.set(4.5, 1, 9)
          o.updateMatrix()
          pm.setMatrixAt(pi++, o.matrix)
        }
      })
      m.body.instanceMatrix.needsUpdate = true
      m.detail.instanceMatrix.needsUpdate = true
      m.body.computeBoundingSphere()
    }
    if (pm) {
      pm.count = night > 0.05 ? pi : 0
      pm.instanceMatrix.needsUpdate = true
    }
    live.cars = out
  })

  return (
    <>
      {CAR_KIND_LIST.map((kind) =>
        groups[kind].length ? (
          <group key={`${kind}-${groups[kind].length}`}>
            <instancedMesh
              ref={(m) => m && ((refs.current[kind] ||= {}).body = m)}
              args={[carGeos[kind].body, materials.carBody, groups[kind].length]}
              castShadow
              frustumCulled={false}
              raycast={() => null}
            />
            <instancedMesh ref={(m) => m && ((refs.current[kind] ||= {}).detail = m)} args={[carGeos[kind].detail, materials.carDetail, groups[kind].length]} frustumCulled={false} raycast={() => null} />
          </group>
        ) : null,
      )}
      {st.length > 0 && <instancedMesh key={`pools-${st.length}`} ref={pools} args={[poolGeo, poolMat, st.length]} frustumCulled={false} raycast={() => null} renderOrder={2} />}
    </>
  )
}
