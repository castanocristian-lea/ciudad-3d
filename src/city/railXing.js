import * as THREE from 'three'
import { createElement as h, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { live } from './Traffic'

// Cruces a nivel de vía de tranvía con vía de tren (28/12, "pasan por arriba tipo fantasmas"). layout arma L.railX
// = { list: [{x,y,z}], signals: [{x,y,z,ry,i,who}] }. Cada cuadro XingSignals calcula el estado de cada cruce:
// trainNear[i] = un tren llega (por su vía, a menos de su distancia de frenado + 250 m) o está encima;
// tramOn[i] = un módulo de tranvía está sobre el cruce. Prioridad del tren: el tranvía espera antes del cruce si
// viene un tren; el tren frena antes si hay un tranvía encima. Trams/Trains leen xing.
export const xing = { list: [], trainNear: [], tramOn: [] }

// Cruces que caen sobre una vía (t.pts / t.acc del motor): [{ i, d }]
export function xingsOn(t, list, tol = 4) {
  if (t.xingsFor === list) return t.xings
  const out = []
  list.forEach((c, i) => {
    for (let k = 1; k < t.pts.length; k++) {
      const A = t.pts[k - 1]
      const B = t.pts[k]
      const ex = B.x - A.x
      const ez = B.z - A.z
      const l2 = ex * ex + ez * ez || 1
      const u = Math.max(0, Math.min(1, ((c.x - A.x) * ex + (c.z - A.z) * ez) / l2))
      if (Math.hypot(c.x - A.x - ex * u, c.z - A.z - ez * u) < tol && Math.abs((A.y ?? 0) + ((B.y ?? 0) - (A.y ?? 0)) * u - c.y) < 3) {
        out.push({ i, d: t.acc[k - 1] + Math.sqrt(l2) * u })
        break
      }
    }
  })
  t.xings = out
  t.xingsFor = list
  return out
}

function update(list, trainLive) {
  const n = list.length
  const near = new Array(n).fill(false)
  const on = new Array(n).fill(false)
  const net = trainLive.net
  for (const tr of trainLive.trains || []) {
    if (!tr.secs) continue
    const brake = (tr.v * tr.v) / (2 * 0.9) + 250
    if (net && tr.ti != null && net.T[tr.ti] && (tr.li === undefined || tr.li === null))
      for (const x of xingsOn(net.T[tr.ti], list)) {
        const ahead = (x.d - tr.d) * tr.dir
        if (ahead > -130 && ahead < brake) near[x.i] = true
      }
    // Por si el cruce está en la vía siguiente: en línea recta adelante de la cabeza
    const h0 = tr.secs[0]
    const fx = Math.sin(h0.ry)
    const fz = Math.cos(h0.ry)
    list.forEach((c, i) => {
      if (near[i] || Math.abs(c.y - h0.y) > 3) return
      const dx = c.x - h0.x
      const dz = c.z - h0.z
      const ahead = dx * fx + dz * fz
      if (ahead > 0 && ahead < brake && Math.abs(dx * fz - dz * fx) < 5) near[i] = true
      else for (const s of tr.secs) if (Math.hypot(c.x - s.x, c.z - s.z) < 14) near[i] = true
    })
  }
  for (const s of live.tramSecs || [])
    list.forEach((c, i) => {
      if (on[i] || Math.abs(c.y - s.y) > 3) return
      const dx = c.x - s.x
      const dz = c.z - s.z
      const fx = Math.sin(s.ry)
      const fz = Math.cos(s.ry)
      if (Math.abs(dx * fx + dz * fz) < 4.7 + 3.5 && Math.abs(dx * fz - dz * fx) < 3) on[i] = true
    })
  xing.trainNear = near
  xing.tramOn = on
}

const headGeo = new THREE.SphereGeometry(0.13, 10, 8)
const headMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })
const RED = new THREE.Color('#ff2a1a').multiplyScalar(2.2)
const GREEN = new THREE.Color('#33ff77').multiplyScalar(1.6)
const WHITE = new THREE.Color('#fff6dd').multiplyScalar(1.8)
const OFF = new THREE.Color('#2a2a2a')

// Luces de las señales: tranvía = rojo (viene un tren) / blanco (vía libre); tren = rojo (tranvía encima) / verde.
// Cada señal tiene 2 lamparitas (arriba la de pare, abajo la de vía libre).
export function XingSignals({ data, trainLive }) {
  const ref = useRef(null)
  const list = data?.list || []
  const sig = data?.signals || []
  const o = useMemo(() => new THREE.Object3D(), [])
  useLayoutEffect(() => {
    xing.list = list
    const m = ref.current
    if (!m) return
    sig.forEach((s, k) => {
      for (let j = 0; j < 2; j++) {
        o.position.set(s.x, s.y - j * 0.38, s.z)
        o.updateMatrix()
        m.setMatrixAt(k * 2 + j, o.matrix)
        m.setColorAt(k * 2 + j, OFF)
      }
    })
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }, [list, sig, o])
  const last = useRef(0)
  useFrame((st) => {
    if (!list.length) return
    const t = st.clock.elapsedTime
    if (t - last.current < 0.25) return
    last.current = t
    update(list, trainLive)
    const m = ref.current
    if (!m) return
    sig.forEach((s, k) => {
      const stop = s.who === 'tram' ? xing.trainNear[s.i] : xing.tramOn[s.i]
      m.setColorAt(k * 2, stop ? RED : OFF)
      m.setColorAt(k * 2 + 1, stop ? OFF : s.who === 'tram' ? WHITE : GREEN)
    })
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  })
  if (!sig.length) return null
  return h('instancedMesh', { ref, args: [headGeo, headMat, sig.length * 2], raycast: () => null })
}
