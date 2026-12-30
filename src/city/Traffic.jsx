import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { CAR_KINDS, CAR_LOD_D, DRAW_KINDS, EMERGENCY, carGeos, carGeosLo, cityUniforms, materials, sameCar } from './materials'
import { makeSiren } from './sound'
import { useThree } from '@react-three/fiber'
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
if (import.meta.env.DEV && typeof window !== 'undefined') window.__live = live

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
const VMAX = { autopista: 33, autovia: 25, avenida: 17, bulevar: 16 }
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
export const poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)

// Zona de parada de tranvía ocupada: algún módulo de tranvía dentro de la zona (+ 4 m). Solo adentro: si contara
// también al que viene de atrás, el auto frenaría delante de él y el tranvía quedaría esperando al auto (trabados).
// Se recalcula cada 0,4 s por señal
function tramZoneBusy(sg, t) {
  if (sg.bT != null && t - sg.bT < 0.4) return sg.busy
  sg.bT = t
  const R = sg.len / 2 + 4
  sg.busy = (live.tramSecs || []).some((m) => Math.abs(m.x - sg.x) < R && Math.abs(m.z - sg.z) < R && Math.hypot(m.x - sg.x, m.z - sg.z) < R)
  return sg.busy
}
// ¿Esta señal le cierra el paso a quien va en el sentido dir? (dir de la señal = sentido que la tiene a la derecha)
const closedFor = (sg, dir) => sg.kind === 'prohibido' || (sg.kind === 'contramano' && sg.dir === dir) || (sg.kind === 'unico' && sg.dir !== dir)

export function Traffic({ roads, cars, hide, signs = [] }) {
  // Red de calles: cada calle con sus puntos y distancias; en cada esquina, qué calles salen
  const net = useMemo(() => {
    const R = roads.map((r) => {
      const acc = [0]
      for (let i = 1; i < r.pts.length; i++) acc.push(acc[i - 1] + Math.hypot(r.pts[i].x - r.pts[i - 1].x, r.pts[i].z - r.pts[i - 1].z))
      // Puntas: las que guarda la calle (rampas de estaciones de servicio, playas, aeropuerto y tramos partidos 'a|b~nodo'
      // no tienen 'a|b' en la clave; antes se leía de la clave y esas rampas quedaban sueltas → los autos volvían marcha atrás)
      const [ka, kb] = r.key.split('|')
      const a = r.a ?? ka
      const b = r.b ?? kb
      return { r, acc, total: acc[acc.length - 1], a, b, ok: !r.rail && !r.closed && !r.noTraffic && r.kind !== 'peatonal' && acc[acc.length - 1] > 1 }
    })
    // Calles superpuestas (dos manzanas que dibujan la misma calle): queda una sola para el tránsito
    const C = 10
    const cell = {}
    const order = R.map((x, i) => i).filter((i) => R[i].ok).sort((p, q) => R[q].total - R[p].total)
    for (const i of order) {
      const x = R[i]
      const p = x.r.pts
      let n = 0
      let dup = 0
      for (let d = 3; d < x.total - 3; d += 4) {
        let a = 1
        while (a < x.acc.length - 1 && x.acc[a] < d) a++
        const A = p[a - 1]
        const B = p[a]
        const l = x.acc[a] - x.acc[a - 1] || 1
        const u = (d - x.acc[a - 1]) / l
        const px = A.x + (B.x - A.x) * u
        const pz = A.z + (B.z - A.z) * u
        const tx = (B.x - A.x) / l
        const tz = (B.z - A.z) / l
        n++
        const list = cell[Math.floor(px / C) + ',' + Math.floor(pz / C)] || []
        if (list.some((sg) => {
          const ex = sg.B.x - sg.A.x
          const ez = sg.B.z - sg.A.z
          const L2 = ex * ex + ez * ez || 1
          const t = Math.max(0, Math.min(1, ((px - sg.A.x) * ex + (pz - sg.A.z) * ez) / L2))
          const dd = Math.hypot(px - sg.A.x - ex * t, pz - sg.A.z - ez * t)
          return dd < Math.max(3, x.r.half * 0.6) && Math.abs((ex * tx + ez * tz) / Math.sqrt(L2)) > 0.9
        })) dup++
      }
      if (n && dup / n > 0.6) {
        x.ok = false
        continue
      }
      for (let k2 = 0; k2 < p.length - 1; k2++) {
        const A = p[k2]
        const B = p[k2 + 1]
        for (let cx = Math.floor((Math.min(A.x, B.x) - 4) / C); cx <= Math.floor((Math.max(A.x, B.x) + 4) / C); cx++)
          for (let cz = Math.floor((Math.min(A.z, B.z) - 4) / C); cz <= Math.floor((Math.max(A.z, B.z) + 4) / C); cz++) (cell[cx + ',' + cz] ||= []).push({ A, B })
      }
    }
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
    // Señales: a qué calle y a qué altura quedan, y para qué sentido (la que está a la derecha del auto)
    for (const [si, sg] of signs.entries()) {
      let best = null
      R.forEach((x, i) => {
        if (!x.ok) return
        const p = x.r.pts
        for (let a = 1; a < p.length; a++) {
          const A = p[a - 1]
          const B = p[a]
          const ex = B.x - A.x
          const ez = B.z - A.z
          const l = Math.hypot(ex, ez) || 1
          const t = Math.max(0, Math.min(1, ((sg.x - A.x) * ex + (sg.z - A.z) * ez) / (l * l)))
          const dx = sg.x - A.x - ex * t
          const dz = sg.z - A.z - ez * t
          let dd = Math.hypot(dx, dz)
          if (dd >= x.r.half + 8) continue
          // En una esquina la señal es de la calle a la que mira la chapa (paralela a la calle), no de la que cruza
          if (sg.fy != null && Math.abs(Math.sin(sg.fy) * ex + Math.cos(sg.fy) * ez) / l < 0.5) dd += 9
          if (!best || dd < best.dd) best = { dd, i, d: x.acc[a - 1] + l * t }
          if (best && best.i === i && best.dd === dd) {
            // Derecha del sentido a→b (con +x a la izquierda mirando hacia +z): (-tz, tx)
            const rx = -ez / l
            const rz = ex / l
            best.dir = dx * rx + dz * rz > 0 ? 1 : -1
          }
        }
      })
      if (best) (R[best.i].signs ||= []).push({ id: si, d: best.d, dir: best.dir, kind: sg.kind, limit: sg.limit, axis: sg.axis, barrier: sg.barrier, len: sg.len, both: sg.both, x: sg.x, z: sg.z })
    }
    const nodePos = {}
    for (const x of R) {
      if (!x.ok) continue
      nodePos[x.a] ||= x.r.pts[0]
      nodePos[x.b] ||= x.r.pts[x.r.pts.length - 1]
    }
    // Carriles auxiliares de los accesos a autopista (30/12): esquina con 2 tramos de autopista que siguen derecho y
    // calles comunes. auxIn[i|n] = la autopista i llega a n con la calle a su derecha (los que salen se corren al
    // carril auxiliar antes); auxOut[i|n] = sale de n con la calle a su derecha (los que entran van por el auxiliar)
    const auxIn = {}
    const auxOut = {}
    {
      const isH = (x) => x.r.kind === 'autopista' || x.r.kind === 'autovia'
      const dirAt = (x, n) => {
        // rumbo saliendo de n, a ~12 m
        const p = x.r.pts
        const fromA = x.a === n
        let acc = 0
        let i = fromA ? 0 : p.length - 1
        const st = fromA ? 1 : -1
        const O = p[i]
        let Q = O
        while (acc < 12 && i + st >= 0 && i + st < p.length) {
          const N2 = p[i + st]
          acc += Math.hypot(N2.x - Q.x, N2.z - Q.z)
          Q = N2
          i += st
        }
        const l = Math.hypot(Q.x - O.x, Q.z - O.z) || 1
        return { x: (Q.x - O.x) / l, z: (Q.z - O.z) / l }
      }
      const right = (u, w) => w.x * -u.z + w.z * u.x
      for (const [n, list] of Object.entries(at)) {
        const hs = list.filter((i) => isH(R[i]))
        const cs = list.filter((i) => !isH(R[i]) && !R[i].r.gas && !R[i].r.hidden)
        if (hs.length !== 2 || !cs.length) continue
        const d0 = dirAt(R[hs[0]], n), d1 = dirAt(R[hs[1]], n)
        if (d0.x * d1.x + d0.z * d1.z > -0.85) continue
        for (const c of cs) {
          const dc = dirAt(R[c], n)
          for (const h of hs) {
            const dh = dirAt(R[h], n) // saliendo por h
            if (right(dh, dc) > 0.1) auxOut[h + '|' + n] = Math.min(150, R[h].total * 0.45)
            const din = { x: -dh.x, z: -dh.z } // llegando por h
            if (right(din, dc) > 0.1) auxIn[h + '|' + n] = Math.min(150, R[h].total * 0.45)
          }
        }
      }
    }
    // Rotondas: componentes de tramos del anillo unidos por sus nodos → ringOf[i] (tramo), ringAt[nodo], ringLen[c]
    const ringOf = {}
    const ringAt = {}
    const ringLen = {}
    {
      const par = {}
      const f = (a) => (par[a] === undefined || par[a] === a ? ((par[a] = a), a) : (par[a] = f(par[a])))
      R.forEach((x) => {
        if (x.ok && x.r.ring) par[f(x.a)] = f(x.b)
      })
      R.forEach((x, i) => {
        if (!x.ok || !x.r.ring) return
        const c = f(x.a)
        ringOf[i] = c
        ringAt[x.a] = ringAt[x.b] = c
        ringLen[c] = (ringLen[c] || 0) + x.total
      })
    }
    const auxNode = new Set(Object.keys(auxOut).map((k) => k.split('|')[1]))
    return { R, at, nodeR, nodePos, auxIn, auxOut, auxNode, ringOf, ringAt, ringLen }
  }, [roads, signs])

  // En una calle con "prohibido el paso" no aparecen autos (28/12 "no respetan la señal de prohibido ingreso": los que
  // arrancaban adentro quedaban yendo y viniendo entre las dos puntas cerradas y parecía que la cruzaban)
  // 29/12 "hay 3 o 4 que vuelven": quedaban autos en cuadras encerradas DETRÁS de la señal (la calle cerrada sigue
  // varias cuadras y solo una lleva la chapa): iban y venían adentro. Ahora solo arrancan autos en las cuadras unidas a
  // la red principal sin pasar por una calle con prohibido (componente más grande; el resto = bolsón cerrado).
  const open = useMemo(() => {
    const shut = (x) => (x.signs || []).some((sg) => sg.kind === 'prohibido')
    const adj = {}
    net.R.forEach((x, i) => {
      if (!x.ok || shut(x)) return
      ;(adj[x.a] ||= []).push(i)
      ;(adj[x.b] ||= []).push(i)
    })
    const comp = new Array(net.R.length).fill(-1)
    const size = []
    net.R.forEach((x, i) => {
      if (comp[i] >= 0 || !x.ok || shut(x)) return
      const c = size.length
      let n = 0
      const st = [i]
      comp[i] = c
      while (st.length) {
        const j = st.pop()
        n += net.R[j].total || 1
        for (const nd of [net.R[j].a, net.R[j].b])
          for (const k of adj[nd] || []) if (comp[k] < 0) (comp[k] = c), st.push(k)
      }
      size.push(n)
    })
    // Componentes grandes (≥ 25 % del mayor) valen: ciudades con barrios separados por agua siguen con autos
    const big = Math.max(0, ...size)
    return comp.map((c) => c >= 0 && size[c] >= big * 0.25)
  }, [net])
  const moving = useMemo(() => cars.filter((c) => !sameCar(c, hide) && !c.parked && c.ri !== undefined && net.R[c.ri]?.ok && open[c.ri] && !(net.R[c.ri].signs || []).some((sg) => sg.kind === 'contramano' && sg.dir === (net.R[c.ri].r.oneway || c.side))), [cars, net, hide, open])
  const st = useMemo(
    () =>
      moving.map((c, i) => ({
        c,
        ri: c.ri,
        d: c.d,
        // Rotonda (mano única): siempre en su sentido
        dir: net.R[c.ri].r.oneway || c.side,
        off: c.off,
        v: 0,
        vmax: (VMAX[net.R[c.ri].r.kind] || 12) * (0.85 + ((i * 37) % 10) / 33),
        seed: i * 7919,
        x: c.x,
        z: c.z,
        ry: c.ry,
        brake: false,
        pause: 0,
        // Algunos patrulleros, ambulancias y bomberos van en emergencia (balizas y sirena)
        // Las emergencias del tránsito van normales (sin sirena); la sirena es solo para el que maneja
        em: false,
      })),
    [moving, net],
  )
  const groups = useMemo(() => {
    const g = Object.fromEntries(DRAW_KINDS.map((k) => [k, []]))
    st.forEach((s) => (g[s.c.kind + (s.em ? 'E' : '')] || g[s.c.kind] || g.sedan).push(s))
    return g
  }, [st])
  const refs = useRef({})
  const { camera } = useThree()
  const siren = useMemo(() => makeSiren(), [])
  const pools = useRef()
  const o = useMemo(() => new THREE.Object3D(), [])

  // Dibujo liviano (28/12): solo los autos en cámara (con margen para su sombra) y, a más de CAR_LOD_D m, la versión
  // de lejos. Cada cuadro se compactan: el color va con el auto (no con el índice)
  const fr = useMemo(() => ({ f: new THREE.Frustum(), m: new THREE.Matrix4(), sph: new THREE.Sphere() }), [])

  useFrame(({ clock }, dt) => {
    const k = Math.min(dt, 0.05)
    const t = clock.elapsedTime
    const { R, at, nodeR } = net
    // Quién va adelante de quién en cada calle y sentido
    const lanes = {}
    for (const s of st) (lanes[`${s.ri}|${s.dir}`] ||= []).push(s)
    for (const list of Object.values(lanes)) list.sort((p, q) => (p.d - q.d) * p.dir)
    const P = live.player
    const hash = {}
    for (const s of st) (hash[Math.floor(s.x / 12) * 100003 + Math.floor(s.z / 12)] ||= []).push(s)
    // Puntos de tranvías y trenes en una grilla (antes cada auto recorría todos los de la ciudad en cada cuadro)
    const TG = 32
    const tgrid = new Map()
    for (const arr of [live.tramPts, live.trainPts])
      for (const q of arr || []) {
        const kq = Math.floor(q.x / TG) * 100003 + Math.floor(q.z / TG)
        let a = tgrid.get(kq)
        if (!a) tgrid.set(kq, (a = []))
        a.push(q)
      }
    // Quién está cruzando cada esquina ahora
    const occ = {}
    const hwyNear = {}
    // Rotondas: quién viene por el anillo hacia cada nodo (o lo está pasando) → los que entran le ceden el paso
    const ringNear = {}
    const ringNode = new Set()
    for (const x of R) if (x.ok && x.r.ring) ringNode.add(x.a), ringNode.add(x.b)
    // Cruces de autopista/autovía: sin semáforo ni espera (no hay luces ahí): se incorporan mirando adelante
    const hwyNode = new Set()
    const isHwy = (x) => x.r.kind === 'autopista' || x.r.kind === 'autovia'
    for (const x of R) if (x.ok && isHwy(x)) hwyNode.add(x.a), hwyNode.add(x.b)
    // Carga del anillo cerca de cada nodo (autos del anillo a < 30 m): con el anillo lleno nadie más se mete
    const ringLoad = {}
    // Ocupación de cada rotonda entera (autos en el anillo × 7,5 m sobre el largo del anillo)
    const ringCnt = {}
    for (const s of st) {
      const c = net.ringOf[s.ri]
      if (c !== undefined) ringCnt[c] = (ringCnt[c] || 0) + 1
    }
    for (const s of st) {
      const x = R[s.ri]
      if (!x.r.ring) continue
      for (const n of [x.a, x.b]) {
        const N = net.nodePos?.[n]
        if (N && Math.hypot(N.x - s.x, N.z - s.z) < 30) ringLoad[n] = (ringLoad[n] || 0) + 1
      }
    }
    // ringOut[n] = hay un auto del anillo recién pasado n (< 9 m): no hay lugar para entrar ahí. exitBusy[i|n] = la
    // calle i tiene un auto casi quieto a < 10 m de su boca en n (salir por ahí dejaría al del anillo frenado adentro)
    const ringOut = {}
    const exitBusy = {}
    for (const s of st) {
      const x = R[s.ri]
      const fromStart = s.dir > 0 ? s.d : x.total - s.d
      const nStart = s.dir > 0 ? x.a : x.b
      if (x.r.ring) {
        const toEnd = s.dir > 0 ? x.total - s.d : s.d
        if (toEnd < 6 + s.v * 1.6) ringNear[s.dir > 0 ? x.b : x.a] = true
        if (fromStart < 5) ringNear[nStart] = true
        if (fromStart < 9) ringOut[nStart] = true
      } else if (fromStart < 10 + (CAR_KINDS[s.c.kind]?.L || 4.5) && s.v < 1.5) exitBusy[s.ri + '|' + nStart] = true
    }
    for (const s of st) {
      const x = R[s.ri]
      const toEnd = s.dir > 0 ? x.total - s.d : s.d
      const fromStart = s.dir > 0 ? s.d : x.total - s.d
      const nEnd = s.dir > 0 ? x.b : x.a
      const nStart = s.dir > 0 ? x.a : x.b
      if (toEnd < nodeR[nEnd] + 2) occ[nEnd] ||= s
      if (fromStart < nodeR[nStart] + 2) occ[nStart] ||= s
      // Autopista llegando a un acceso (a menos de lo que tarda ~2 s en llegar): el que entra desde la calle espera
      if (isHwy(x) && toEnd < 10 + (s.v || 0) * 2.2) hwyNear[nEnd] = true
    }
    for (const list of Object.values(lanes)) {
      for (let j = 0; j < list.length; j++) {
        const s = list[j]
        const x = R[s.ri]
        const remain = s.dir > 0 ? x.total - s.d : s.d
        const node = s.dir > 0 ? x.b : x.a
        let want = s.vmax
        // Carril auxiliar (30/12): el que va a salir se corre a la derecha antes del acceso y afloja; el que entró va por
        // el auxiliar y se pasa a la autopista antes de que se termine
        if (isHwy(x)) {
          const ai = net.auxIn[s.ri + '|' + node]
          if (ai && remain < ai) {
            if (s.exitDec !== node) {
              s.exitDec = node
              s.exitAux = !s.em && (s.seed >>> 4) % 3 === 0
            }
            if (s.exitAux) {
              s.offT = x.r.half + 1.5
              want = Math.min(want, 13 + remain * 0.08)
            }
          }
          if (s.auxUntil != null) {
            const from = s.dir > 0 ? s.d : x.total - s.d
            if (from > s.auxUntil) {
              s.offT = laneOff(x.r)
              s.auxUntil = null
            }
          }
        }
        // Semáforo en la esquina a la que llega
        if (s.em) want = s.vmax * 1.45
        if ((at[node]?.length || 0) >= 4 && !s.em && !hwyNode.has(node)) {
          const light = signalLight(s.dir > 0 ? x.axisB : x.axisA, t)
          const stop = remain - (nodeR[node] + 4)
          if (light !== 'g' && stop > -0.5 && !(light === 'y' && stop < 3)) want = Math.min(want, Math.max(0, stop) * 0.9)
        }
        // Esquina sin semáforo: si otro la está cruzando, espera
        const onRing = !!x.r.ring
        if (!onRing && ringNode.has(node)) {
          // Entra a la rotonda: cede el paso al que viene por el anillo
          const stop = remain - (nodeR[node] + 2)
          // Anillo cargado (≥ 4 autos a < 30 m del nodo): espera de verdad (antes a los 4 s se metía igual y la
          // rotonda se llenaba hasta trabarse en círculo); solo si pasan 25 s se mete
          // (30/12 "solución integral"): solo entra si no viene nadie por el anillo, hay lugar justo después de la entrada
          // y el anillo no está lleno; ya no se mete a la fuerza (último recurso: 45 s). Llegando rápido, afloja antes
          const rc = net.ringAt[node]
          const full = (ringLoad[node] || 0) >= 4 || (rc !== undefined && (ringCnt[rc] || 0) * 7.5 > net.ringLen[rc] * 0.5)
          if (stop < 70) want = Math.min(want, 7 + Math.max(0, stop) * 0.35)
          if ((ringNear[node] || ringOut[node] || full) && stop > -1.5) {
            s.yieldT = (s.yieldT || 0) + k
            // (sin meterse a la fuerza: con el anillo lleno, entrar es trabarlo entero; se vacía solo porque los de adentro salen)
            if (!full || s.yieldT < 120) want = Math.min(want, Math.max(0, stop) * 0.9)
          } else s.yieldT = 0
        } else if (!isHwy(x) && !x.r.gas && hwyNode.has(node) && !net.auxNode?.has(node) && (at[node]?.length || 0) >= 3) {
          // Incorporación a la autopista (30/12 captura 15:13 "los autos quedan trabados en la unión"): espera antes del
          // borde hasta que no venga nadie por la autopista (como al entrar a una rotonda; tras 12 s se mete igual)
          const stop = remain - (nodeR[node] + 2)
          if (hwyNear[node] && stop > -1.5) {
            s.yieldT = (s.yieldT || 0) + k
            if (s.yieldT < 12) want = Math.min(want, Math.max(0, stop) * 0.9)
          } else s.yieldT = 0
        } else if (!onRing && !s.em && !hwyNode.has(node) && (at[node]?.length || 0) >= 3 && (at[node]?.length || 0) < 4 && occ[node] && occ[node] !== s) {
          // Esquina sin semáforo ocupada: espera, pero no más de 6 s (si no, toda la esquina queda trabada)
          const stop = remain - (nodeR[node] + 3)
          if (stop > -1 && stop < 25) {
            s.occT = (s.occT || 0) + k
            if (s.occT < 6) want = Math.min(want, Math.max(0, stop) * 0.9)
          }
        } else if (s.occT) {
          s.occT = 0
        }
        // Señales de esta calle para este sentido
        for (const sg of x.signs || []) {
          // No se puede seguir por acá (prohibido el paso, contramano o sentido único al revés): frena y pega la vuelta
          // Una barrera física no la cruza nadie (tampoco las emergencias)
          if ((!s.em || sg.barrier) && closedFor(sg, s.dir)) {
            const rem = (sg.d - s.d) * s.dir
            if (rem > -0.5 && rem < 25) {
              want = Math.min(want, Math.max(0, rem - 4) * 0.8)
              if (rem < 7 && s.v < 0.6) (s.dir = -s.dir), (s.offT = laneOff(x.r))
            }
            continue
          }
          // Parada de tranvía en la calle: con un tranvía llegando o parado, los autos no entran a la zona pintada
          if (sg.kind === 'tramzona') {
            if (!sg.both && sg.dir !== s.dir) continue
            const rem = (sg.d - s.d) * s.dir - sg.len / 2
            if (rem > -0.5 && rem < 35 && tramZoneBusy(sg, t)) want = Math.min(want, Math.max(0, rem - 1.5) * 0.9)
            continue
          }
          // Semáforo suelto: vale para los dos sentidos (tiene luces para cada lado)
          if ((sg.dir !== s.dir && sg.kind !== 'semaforo' && sg.kind !== 'lomo') || s.em) continue
          const rem = (sg.d - s.d) * s.dir
          if (sg.kind === 'semaforo') {
            const light = signalLight(sg.axis, t)
            if (light !== 'g' && rem > 1 && rem < 45 && !(light === 'y' && rem < 6)) want = Math.min(want, Math.max(0, rem - 3) * 0.9)
            continue
          }
          if (sg.kind === 'pare' && s.passed !== sg.id && rem > -1 && rem < 30) {
            // STOP: frena del todo, espera un momento y sigue
            want = Math.min(want, Math.max(0, rem - 1.5) * 0.8)
            if (rem < 4 && s.v < 0.4) {
              s.waitT = (s.waitT || 0) + k
              if (s.waitT > 1.6) (s.passed = sg.id), (s.waitT = 0)
            }
          } else if (sg.kind === 'ceda' && rem > -2 && rem < 22) want = Math.min(want, 3.5 + Math.max(0, rem) * 0.3)
          else if (sg.kind === 'velocidad' && rem < 8) s.limit = sg.limit
          else if (sg.kind === 'escuela' && rem < 30 && rem > -60) want = Math.min(want, 5.5)
          // Lomo de burro: frena antes y lo pasa despacio (en los dos sentidos)
          else if (sg.kind === 'lomo' && rem < 20 && rem > -3) want = Math.min(want, 2.8 + Math.max(0, rem) * 0.3)
        }
        if (s.limit) want = Math.min(want, s.limit)
        // Cualquier vehículo adelante (aunque venga por otra calle superpuesta o cruzada): frena, sin atravesarlo
        {
          const fx = Math.sin(s.ry)
          const fz = Math.cos(s.ry)
          const myL = (CAR_KINDS[s.c.kind]?.L || 4.5) / 2
          let block = Infinity
          const gx = Math.floor(s.x / 12)
          const gz = Math.floor(s.z / 12)
          // Mira más lejos cuanto más rápido va (distancia de frenado)
          const look = Math.max(14, 6 + (s.v * s.v) / 14)
          const R2 = look > 20 ? 2 : 1
          for (let dx = -R2; dx <= R2; dx++)
            for (let dz = -R2; dz <= R2; dz++)
              for (const o2 of hash[(gx + dx) * 100003 + gz + dz] || []) {
                if (o2 === s || (o2.py !== undefined && s.py !== undefined && Math.abs(o2.py - s.py) > 3)) continue
                // Destrabe del anillo: unos segundos sin frenar por nadie (rompe el círculo de "espero al de adelante")
                if (s.ghostT > 0) continue
                // En el anillo solo frena por los que ya están en el anillo (los que esperan para entrar ceden)
                if (x.r.ring && !R[o2.ri].r.ring) continue
                const ox = o2.x - s.x
                const oz = o2.z - s.z
                const along = ox * fx + oz * fz
                const lat = Math.abs(ox * fz - oz * fx)
                // Rumbo del otro respecto del mío: de frente por su carril no molesta; si estoy trabado hace rato,
                // los que cruzan (esperando en el borde de la esquina) tampoco: paso y se destraba
                const hd = Math.sin(o2.ry) * fx + Math.cos(o2.ry) * fz
                if (hd < -0.6 && lat > 1.1) continue
                if (s.pushT > 0 && hd < 0.5 && along > 1.5) continue
                if (along > 0 && along < look && lat < 2.2) block = Math.min(block, along - myL - (CAR_KINDS[o2.c.kind]?.L || 4.5) / 2)
              }
          // Tranvía (o por donde está por pasar): prioridad SIEMPRE (28/12 "que el tram tenga prioridad siempre"): se lo
          // espera antes de meterse en su camino. Si el auto ya está encima de la vía o el tranvía viene detrás (a < 16 m),
          // no se queda quieto: termina de pasar y despeja (antes auto y tranvía se esperaban mutuamente y se trababa
          // todo, captura 23:55)
          let clearOut = false
          for (const m of live.tramSecs || []) {
            const dx = m.x - s.x
            const dz = m.z - s.z
            if (dx * dx + dz * dz > 400 || (s.py !== undefined && Math.abs(m.y - s.py) > 3)) continue
            const c = Math.cos(m.ry)
            const sn = Math.sin(m.ry)
            // Encima del módulo
            if (Math.abs(-dx * c + dz * sn) < 2.2 && Math.abs(-dx * sn - dz * c) < 5.5) clearOut = true
            // Módulo detrás mío (me viene siguiendo)
            const along = dx * fx + dz * fz
            if (along < 1 && along > -16 && Math.abs(dx * fz - dz * fx) < 3.5) clearOut = true
          }
          const lookT = look + 12
          s.clr = clearOut
          if (clearOut) (want = Math.max(want, 4)), (s.pushT = Math.max(s.pushT || 0, 1.5))
          else
            for (let cx = Math.floor((s.x - lookT) / TG), cx1 = Math.floor((s.x + lookT) / TG); cx <= cx1; cx++)
              for (let cz = Math.floor((s.z - lookT) / TG), cz1 = Math.floor((s.z + lookT) / TG); cz <= cz1; cz++)
            for (const q of tgrid.get(cx * 100003 + cz) || []) {
              const ox = q.x - s.x
              const oz = q.z - s.z
              if (Math.abs(ox) > lookT || Math.abs(oz) > lookT || (s.py !== undefined && Math.abs(q.y - s.py) > 3)) continue
              const along = ox * fx + oz * fz
              const lat = Math.abs(ox * fz - oz * fx)
              if (along > 0 && along < lookT && lat < 2.6) want = Math.min(want, Math.max(0, along - myL - 3.5) * 0.7)
            }
          if (s.pushT > 0) s.pushT -= k
          if (block < Infinity) {
            s.blockT = (s.blockT || 0) + k
            // Trabado más de 4 s (cara a cara o en el medio de la esquina): unos segundos sin frenar por los que cruzan
            if (s.blockT > 4 + (s.seed % 3)) (s.pushT = 2.5), (s.blockT = 0)
            want = Math.min(want, Math.max(0, block - 1.5) * 0.9)
          } else s.blockT = Math.max(0, (s.blockT || 0) - k * 0.5)
        }
        // Rotonda trabada: si en el anillo (o saliendo de él) lleva 5 s casi quieto, 3 s sin frenar por los de adelante
        if (s.ghostT > 0) s.ghostT -= k
        if (onRing || ringNode.has(node) || ringNode.has(s.dir > 0 ? x.a : x.b)) {
          if (s.v < 0.3 && !s.em) s.ringStuck = (s.ringStuck || 0) + k
          else s.ringStuck = 0
          if (onRing && s.ringStuck > 5 + (s.seed % 3)) (s.ghostT = 3), (s.ringStuck = 0)
        } else s.ringStuck = 0
        // Auto de adelante
        const ahead = s.ghostT > 0 ? null : list[j + 1]
        if (ahead) {
          const gap = (ahead.d - s.d) * s.dir - ((CAR_KINDS[ahead.c.kind]?.L || 4.5) + (CAR_KINDS[s.c.kind]?.L || 4.5)) / 2 - 3
          want = Math.min(want, Math.sqrt(2 * 6 * Math.max(0, gap)) * 0.8, Math.max(0, gap) * 0.9 + ahead.v)
        }
        // El auto que se está manejando
        if (P && !(P.y !== undefined && s.py !== undefined && Math.abs(P.y - s.py) > 3)) {
          const dx = P.x - s.x
          const dz = P.z - s.z
          const fx = Math.sin(s.ry)
          const fz = Math.cos(s.ry)
          const along = dx * fx + dz * fz
          const side = Math.abs(dx * fz - dz * fx)
          if (along > 0 && along < Math.max(20, 10 + (s.v * s.v) / 12) && side < 2.6) want = Math.min(want, Math.max(0, along - 11) * 0.9)
        }
        // Paradas cortas: de vez en cuando uno frena unos segundos (bajar a alguien, buscar lugar)
        // Frente a los surtidores: para a cargar 8–16 s (una vez por pasada)
        if (x.r.gasPass && s.gasAt !== s.ri && (s.dir > 0 ? s.d : x.total - s.d) > x.total * 0.45) (s.gasAt = s.ri), (s.pause = 8 + (s.seed % 9))
        if (!x.r.gasPass && s.gasAt !== undefined && !x.r.gas) s.gasAt = undefined
        // Muelle de una industria: el camión llega al fondo, carga 15–30 s y vuelve
        if (x.r.indDock && s.dir > 0 && s.dockAt !== s.ri && x.total - s.d < 5) (s.dockAt = s.ri), (s.pause = 15 + (s.seed % 16))
        if (!x.r.indDock && s.dockAt !== undefined) s.dockAt = undefined
        if (!VMAX[x.r.kind] && !s.em && !onRing && !ringNode.has(node)) {
          if (s.pause > 0) {
            s.pause -= k
            want = 0
          } else if (Math.random() < k * 0.004) s.pause = 3 + Math.random() * 5
        }
        // Nadie atraviesa a nadie (29/12): franja delante de la trompa (lo que va a recorrer + 0,6 m) contra la caja real de
        // los otros autos y de los módulos de tranvía/tren. Si toca, se para aunque esté en modo destrabe (pushT/ghostT).
        // Solo mira adelante: el que tiene al otro al costado sigue y se despeja solo. Trabado 20 s → 2 s de gracia.
        if (want > 0 && !(s.hardFree > 0)) {
          const fx = Math.sin(s.ry)
          const fz = Math.cos(s.ry)
          const K0 = CAR_KINDS[s.c.kind] || {}
          const myL = (K0.L || 4.5) / 2
          const m = 0.6 + Math.max(s.v, want) * k * 2 + Math.min(1.2, s.v * 0.25)
          const cx = s.x + fx * (myL + m / 2)
          const cz = s.z + fz * (myL + m / 2)
          const hw = (K0.W || 1.85) / 2
          let hit = false
          const test = (ox, oz, ory, ow, ol) => {
            if (Math.abs(ox - cx) + Math.abs(oz - cz) > ow + ol + hw + m) return false
            const ax = [[fx, fz], [fz, -fx], [Math.sin(ory), Math.cos(ory)], [Math.cos(ory), -Math.sin(ory)]]
            const ex = [m / 2, hw]
            const eo = [ol, ow]
            for (const [ux, uz] of ax) {
              const d = Math.abs((ox - cx) * ux + (oz - cz) * uz)
              const r1 = ex[0] * Math.abs(fx * ux + fz * uz) + ex[1] * Math.abs(fz * ux - fx * uz)
              const so = Math.sin(ory)
              const co = Math.cos(ory)
              const r2 = eo[0] * Math.abs(so * ux + co * uz) + eo[1] * Math.abs(co * ux - so * uz)
              if (d > r1 + r2) return false
            }
            return true
          }
          const gx = Math.floor(cx / 12)
          const gz = Math.floor(cz / 12)
          for (let dx = -1; dx <= 1 && !hit; dx++)
            for (let dz = -1; dz <= 1 && !hit; dz++)
              for (const o2 of hash[(gx + dx) * 100003 + gz + dz] || []) {
                if (o2 === s || (o2.py !== undefined && s.py !== undefined && Math.abs(o2.py - s.py) > 3)) continue
                const K2 = CAR_KINDS[o2.c.kind] || {}
                if (test(o2.x, o2.z, o2.ry, (K2.W || 1.85) / 2, (K2.L || 4.5) / 2)) {
                  hit = true
                  break
                }
              }
          // Tranvías y trenes (si el auto ya quedó encima de uno, clearOut lo deja terminar de salir)
          if (!hit && !s.clr)
            for (const arr of [live.tramSecs, live.trainSecs])
              for (const q of arr || []) {
                if (Math.abs(q.x - cx) > 16 || Math.abs(q.z - cz) > 16 || (s.py !== undefined && q.y !== undefined && Math.abs(q.y - s.py) > 3)) continue
                if (test(q.x, q.z, q.ry, (q.w || 2.4) / 2, (q.l || 9.4) / 2)) {
                  hit = true
                  break
                }
              }
          if (hit) {
            want = 0
            s.hardT = (s.hardT || 0) + k
            if (s.hardT > 20) (s.hardFree = 2), (s.hardT = 0)
          } else s.hardT = 0
        }
        if (s.hardFree > 0) s.hardFree -= k
        s.brake = want < s.v - 0.5
        s.v += Math.max(-9 * k, Math.min(3.5 * k, want - s.v))
        if (want === 0 && s.hardT > 0) s.v = Math.min(s.v, 0.5)
        s.d += s.dir * s.v * k
        // Fin de la calle: sigue por otra que salga de esa esquina
        if (s.d > x.total || s.d < 0) {
          const over = s.d > x.total ? s.d - x.total : -s.d
          // No entra a una calle con prohibido el paso, contramano para ese sentido o sentido único al revés
          const opts = (at[node] || []).filter((i) => i !== s.ri && (!R[i].r.oneway || R[i].r.oneway === (R[i].a === node ? 1 : -1)) && (s.em || !(R[i].signs || []).some((sg) => closedFor(sg, R[i].a === node ? 1 : -1))))
          s.seed = (s.seed * 1103515245 + 12345) >>> 0
          // Entrada de estación de servicio: entra 1 de cada ~6 que pasan (si no, la mitad de la calle cargaba nafta)
          // Rampas de autopista (flow = sentido de la mano): entra solo quien viene en esa mano; al salir sigue en ese sentido
          // Rumbo en la esquina: llegando (del punto anterior a la punta) o saliendo (de la punta al siguiente)
          const hd = (rr, nodeK, leaving) => {
            const P = rr.r.pts
            const atA = rr.a === nodeK
            const E = atA ? P[0] : P[P.length - 1]
            const O = atA ? P[1] : P[P.length - 2]
            const l = Math.hypot(O.x - E.x, O.z - E.z) || 1
            return leaving ? { x: (O.x - E.x) / l, z: (O.z - E.z) / l } : { x: (E.x - O.x) / l, z: (E.z - O.z) / l }
          }
          const fl = x.r.flow
          const opts1 = opts.filter((i) => {
            const nr = R[i]
            if (nr.r.flow && nr.r.gas && !nr.r.gasPass && nr.a === node) {
              const h = hd(x, node, false)
              return h.x * nr.r.flow.x + h.z * nr.r.flow.z > 0.3
            }
            if (fl && x.r.gas && !nr.r.gas) {
              const h = hd(nr, node, true)
              return h.x * fl.x + h.z * fl.z > 0.3
            }
            return true
          })
          // Acceso a autopista (la autopista sigue derecho y llega una calle común): solo se dobla a la derecha, para
          // salir y para entrar (antes cruzaban la mano de enfrente y el separador)
          const nH = (at[node] || []).filter((i) => isHwy(R[i])).length
          const accessOk = (i) => {
            const nr = R[i]
            if (nH !== 2 || nr.r.gas || x.r.gas || isHwy(nr) === isHwy(x) && isHwy(x)) return true
            const hi = hd(x, node, false)
            const ho = hd(nr, node, true)
            // w a la derecha de u
            const right = (u, w) => w.x * -u.z + w.z * u.x
            // Calle → calle: no se cruza derecho la autopista
            if (!isHwy(x) && !isHwy(nr)) return !(ho.x * hi.x + ho.z * hi.z > 0.5)
            // Entrar: la calle tiene que quedar a la derecha de la mano por la que sale (30/12, calle en diagonal: el
            // giro de 145° a la mano de enfrente también "doblaba a la derecha" y cruzaba el separador)
            if (!isHwy(x)) return right(ho, { x: -hi.x, z: -hi.z }) > 0.1
            // Salir: la calle sale del lado derecho de la mano por la que viene
            return right(hi, ho) > 0.1
          }
          // Con carril auxiliar: de la autopista a la calle solo el que se corrió al auxiliar, y ese sale sí o sí
          const exitHere = isHwy(x) && net.auxIn[s.ri + '|' + node]
          const exitOk = (i) => !exitHere || isHwy(R[i]) || (s.exitAux && s.exitDec === node)
          // Del anillo no se sale a una calle con la boca trabada: sigue dando la vuelta (si no, frena adentro del anillo
          // y la rotonda se traba en círculo)
          const ringExitOk = (i) => !x.r.ring || R[i].r.ring || !exitBusy[i + '|' + node]
          let opts1b = opts1.filter((i) => accessOk(i) && exitOk(i) && ringExitOk(i))
          if (exitHere && s.exitAux && s.exitDec === node) {
            const st = opts1b.filter((i) => !isHwy(R[i]))
            if (st.length) opts1b = st
          }
          if (opts1b.length) opts1.splice(0, opts1.length, ...opts1b)
          // Caminos de camiones de industrias: solo camiones (1 de cada 3 que pasan)
          {
            const tk = opts1.filter((i) => !R[i].r.indDock || (s.c.kind === 'camion' && (s.seed >>> 5) % 3 === 0))
            if (tk.length) opts1.splice(0, opts1.length, ...tk)
          }
          const opts2 = opts1.filter((i) => !R[i].r.gas || R[i].r.gasPass || (s.seed >>> 8) % 6 === 0)
          const pool = opts2.length ? opts2 : opts1.length ? opts1 : opts
          // (30/12, rotondas trabadas de raíz): se sortea con los bits ALTOS de la semilla. Los bajos de este generador se
          // repiten en ciclos cortos (el último alterna 0,1,0,1…): en un anillo con salidas cada 2 nodos había autos que
          // nunca sacaban "salir" y giraban para siempre hasta llenar la rotonda
          let ni = pool.length ? pool[(s.seed >>> 16) % pool.length] : s.ri
          // Ya dio casi una vuelta entera al anillo: sale en la primera salida que pueda
          if (x.r.ring && (s.ringRun || 0) > (net.ringLen[net.ringOf[s.ri]] || 1e9) * 0.75) {
            const ex = pool.filter((i) => !R[i].r.ring)
            if (ex.length) ni = ex[(s.seed >>> 16) % ex.length]
          }
          // Fin de una calle de mano única sin salida (ej. rampa de autopista que termina en un estacionamiento, 29/12):
          // no pega la vuelta a contramano; "entra" (desaparece) y sigue en otra calle cualquiera de la ciudad
          if (!pool.length && x.r.oneway) {
            for (let g = 0; g < 20; g++) {
              const j = (s.seed >>> 3) % R.length
              s.seed = (s.seed * 1103515245 + 12345) >>> 0
              const m0 = R[j].r.pts[0]
              if (j !== s.ri && R[j].ok && !R[j].r.oneway && !R[j].r.hidden && !R[j].r.ring && R[j].total > 30 && Math.hypot(m0.x - camera.position.x, m0.z - camera.position.z) > 300) {
                ni = j
                break
              }
            }
          }
          const nx = R[ni]
          s.ringRun = nx.r.ring ? (x.r.ring ? (s.ringRun || 0) + x.total : 0) : 0
          if (nx.a === node) (s.dir = 1), (s.d = Math.min(over, nx.total))
          else (s.dir = -1), (s.d = Math.max(0, nx.total - over))
          s.ri = ni
          s.limit = 0
          s.passed = -1
          s.waitT = 0
          s.offT = laneOff(nx.r)
          s.exitAux = false
          s.auxUntil = null
          // Entró a la autopista por un acceso con carril auxiliar: arranca en el auxiliar
          const ao = !isHwy(x) && isHwy(nx) && net.auxOut[ni + '|' + node]
          if (ao) {
            s.offT = nx.r.half + 1.5
            s.off = s.offT
            s.auxUntil = Math.max(10, ao - 45)
          }
          s.vmax = (VMAX[nx.r.kind] || 12) * (0.85 + (s.seed % 10) / 33)
        }
      }
    }
    // Posiciones y dibujo
    const night = cityUniforms.uNight.value
    poolMat.opacity = night * 0.55
    const pm = pools.current
    let pi = 0
    const out = []
    fr.f.setFromProjectionMatrix(fr.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const cp = camera.position
    for (const kind of DRAW_KINDS) {
      const m = refs.current[kind]
      const list = groups[kind]
      if (!m || !list.length || !m.bodyLo) continue
      let nh = 0
      let nl = 0
      list.forEach((s) => {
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
        // Suave al cambiar de carril; si quedó lejos (pasó a otra calle) va directo: antes volaba por la ciudad
        if (Math.abs(px - s.x) + Math.abs(pz - s.z) > 8) (s.x = px), (s.z = pz), (s.ry = ry)
        else {
          s.x += (px - s.x) * Math.min(1, k * 10)
          s.z += (pz - s.z) * Math.min(1, k * 10)
        }
        const slope = ((B.y - A.y) / l) * s.dir
        o.position.set(s.x, py, s.z)
        o.rotation.order = 'YXZ'
        o.rotation.set(-Math.atan(slope), s.ry, 0)
        o.scale.set(1, 1, 1)
        o.updateMatrix()
        fr.sph.center.set(s.x, py, s.z)
        fr.sph.radius = 25
        if (fr.f.intersectsSphere(fr.sph)) {
          const near = (s.x - cp.x) ** 2 + (py - cp.y) ** 2 + (s.z - cp.z) ** 2 < CAR_LOD_D * CAR_LOD_D
          const j = near ? nh++ : nl++
          const b = near ? m.body : m.bodyLo
          b.setMatrixAt(j, o.matrix)
          b.setColorAt(j, (s.col ||= new THREE.Color(s.c.color)))
          ;(near ? m.detail : m.detailLo).setMatrixAt(j, o.matrix)
          ;(near ? m.glass : m.glassLo)?.setMatrixAt(j, o.matrix)
        }
        s.py = py
        out.push({ x: s.x, y: py, z: s.z, ry: s.ry, c: s.c, brake: s.brake })
        if (pm && night > 0.05 && pi < pm.count) {
          o.position.set(s.x + Math.sin(s.ry) * 7, py + 0.06, s.z + Math.cos(s.ry) * 7)
          o.rotation.set(0, s.ry, 0)
          o.scale.set(4.5, 1, 9)
          o.updateMatrix()
          pm.setMatrixAt(pi++, o.matrix)
        }
      })
      for (const [mm, n] of [[m.body, nh], [m.detail, nh], [m.glass, nh], [m.bodyLo, nl], [m.detailLo, nl], [m.glassLo, nl]]) {
        if (!mm) continue
        mm.count = n
        mm.instanceMatrix.needsUpdate = true
        if (mm.instanceColor) mm.instanceColor.needsUpdate = true
      }
    }
    if (pm) {
      pm.count = night > 0.05 ? pi : 0
      pm.instanceMatrix.needsUpdate = true
    }
    live.cars = out
    if (import.meta.env.DEV) (live.st = st), (live.net = net)
    // Sirena: se oye la del vehículo en emergencia más cercano (a quien maneja o a la cámara)
    const L0 = live.player || camera.position
    let near = Infinity
    for (const s of st) if (s.em) near = Math.min(near, Math.hypot(s.x - L0.x, s.z - L0.z))
    if (near < Infinity) siren.set(document.hidden ? 0 : (near < 160 ? (1 - near / 160) ** 2 : 0) * 0.5)
  })
  useEffect(() => () => siren.set(0), [siren])

  return (
    <>
      {DRAW_KINDS.map((kind) =>
        groups[kind].length ? (
          <group key={`${kind}-${groups[kind].length}`}>
            <instancedMesh
              ref={(m) => {
                if (m) (refs.current[kind] ||= {}).body = m
              }}
              args={[carGeos[kind].body, materials.carBody, groups[kind].length]}
              castShadow
              frustumCulled={false}
              raycast={() => null}
            />
            <instancedMesh ref={(m) => {
              if (m) (refs.current[kind] ||= {}).detail = m
            }} args={[carGeos[kind].detail, materials.carDetail, groups[kind].length]} frustumCulled={false} raycast={() => null} />
            {carGeos[kind].glass && <instancedMesh ref={(m) => {
              if (m) (refs.current[kind] ||= {}).glass = m
            }} args={[carGeos[kind].glass, materials.carGlass, groups[kind].length]} frustumCulled={false} raycast={() => null} />}
            <instancedMesh ref={(m) => {
              if (m) (refs.current[kind] ||= {}).bodyLo = m
            }} args={[carGeosLo[kind].body, materials.carBody, groups[kind].length]} castShadow frustumCulled={false} raycast={() => null} />
            <instancedMesh ref={(m) => {
              if (m) (refs.current[kind] ||= {}).detailLo = m
            }} args={[carGeosLo[kind].detail, materials.carDetail, groups[kind].length]} frustumCulled={false} raycast={() => null} />
            {carGeosLo[kind].glass && <instancedMesh ref={(m) => {
              if (m) (refs.current[kind] ||= {}).glassLo = m
            }} args={[carGeosLo[kind].glass, materials.carGlass, groups[kind].length]} frustumCulled={false} raycast={() => null} />}
          </group>
        ) : null,
      )}
      {st.length > 0 && <instancedMesh key={`pools-${st.length}`} ref={pools} args={[poolGeo, poolMat, st.length]} frustumCulled={false} raycast={() => null} renderOrder={2} />}
    </>
  )
}
