import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { lineColor, lineSignTexture, logoTexture } from './transit'
import { live, poolGeo, poolMat, signalLight } from './Traffic'
import { signalAxis } from './layout'
import { cityUniforms } from './materials'
import { makeTramSound, stationChime, tramBell } from './sound'

// Tranvías: circulan por toda vía de tranvía (vía suelta, calle con tranvía, avenida o bulevar con tranvía) y se pueden manejar.
// tramLive.trams = los tranvías (posición de cada módulo); tramLive.driven = el que maneja el usuario.
// tramLive.ridden = el tranvía donde el usuario va sentado de pasajero (lo maneja la simulación)
export const tramLive = { trams: [], net: null, driven: null, ridden: null, ctl: { pref: 0, v: 0, stop: '', mode: 'manejar', ann: '', annT: 0, nextName: '' } }
// Para probar en desarrollo (consola): window.__tramLive
if (import.meta.env.DEV) window.__tramLive = tramLive

const SEC = 9.4 // largo de cada módulo
const GAP = 0.5
const NSEC = 3
const LEN = NSEC * SEC + (NSEC - 1) * GAP
const VMAX = 12 // ~43 km/h
const ACC = 1.1
const DEC = 1.6

// Red de vías (layout.tramNet): cada vía con su carril de ida y vuelta (off), dónde terminan los rieles (cuts)
// y, en cada punta, las curvas de la esquina hacia las otras vías (links, ya con el carril incluido)
export function buildTramNet(tn, docLines, kind = 'tranvia') {
  const T = []
  const idx = {}
  for (const [k, r] of (tn?.tracks || []).entries()) {
    if (r.pts.length < 2) continue
    const acc = [0]
    for (let i = 1; i < r.pts.length; i++) acc.push(acc[i - 1] + Math.hypot(r.pts[i].x - r.pts[i - 1].x, r.pts[i].z - r.pts[i - 1].z))
    const total = acc[acc.length - 1]
    if (total < 1) continue
    idx[k] = T.length
    T.push({ key: r.key, pts: r.pts, acc, total, off: r.off, cuts: r.cuts, a: r.a, b: r.b, dens: r.dens || 0, station: r.station, next: [[], []] })
  }
  const links = []
  for (const l of tn?.links || []) {
    const i = idx[l.i]
    const j = idx[l.j]
    if (i === undefined || j === undefined) continue
    const acc = [0]
    for (let k = 1; k < l.pts.length; k++) acc.push(acc[k - 1] + Math.hypot(l.pts[k].x - l.pts[k - 1].x, l.pts[k].z - l.pts[k - 1].z))
    const li = links.length
    links.push({ pts: l.pts, acc, total: acc[acc.length - 1], j, ej: l.ej })
    T[i].next[l.ei].push(li)
  }
  // Líneas numeradas (doc.lines): qué vías recorre cada una; los tranvías automáticos no salen de la suya
  const byKey = {}
  T.forEach((t, i) => (byKey[t.key] = i))
  const lines = []
  for (const l of Object.values(docLines || {}).filter((l) => (l.kind || 'tranvia') === kind).sort((a, b) => a.num - b.num)) {
    const set = new Set(l.keys.map((k) => byKey[k]).filter((i) => i !== undefined))
    if (!set.size) continue
    for (const i of set) (T[i].lines ||= []).push(lines.length)
    lines.push({ num: l.num, set, type: l.type || 'local', color: l.color, name: l.name })
  }
  return { T, links, lines }
}

// Hasta dónde llega el tranvía en esa punta: si hay curva, hasta donde empieza; si no, hasta el final
export const limit = (t, end) => (t.next[end].length ? (end ? t.total - t.cuts[1] : t.cuts[0]) : end ? t.total : 0)

function along(pts, acc, d) {
  let i = 1
  while (i < pts.length - 1 && acc[i] < d) i++
  const A = pts[i - 1]
  const B = pts[i]
  const l = acc[i] - acc[i - 1] || 1
  const u = Math.max(0, Math.min(1, (d - acc[i - 1]) / l))
  return { x: A.x + (B.x - A.x) * u, y: (A.y ?? 0) + ((B.y ?? 0) - (A.y ?? 0)) * u + 0.05, z: A.z + (B.z - A.z) * u, ry: Math.atan2(B.x - A.x, B.z - A.z) }
}

// Dónde está la cabeza del tranvía (en una vía o en la curva de una esquina)
export function headOf(tr, net) {
  if (tr.li !== undefined && tr.li !== null) {
    const l = net.links[tr.li]
    return along(l.pts, l.acc, tr.s)
  }
  return at(net.T[tr.ti], tr.d, tr.dir)
}

// Punto de la vía a la distancia d (sobre el carril del sentido dir) y hacia dónde mira
function at(t, d, dir) {
  const p = t.pts
  const dd = Math.max(0, Math.min(t.total, d))
  let i = 1
  while (i < p.length - 1 && t.acc[i] < dd) i++
  const A = p[i - 1]
  const B = p[i]
  const l = t.acc[i] - t.acc[i - 1] || 1
  const u = (dd - t.acc[i - 1]) / l
  const tx = (B.x - A.x) / l
  const tz = (B.z - A.z) / l
  return {
    x: A.x + (B.x - A.x) * u - tz * t.off * dir,
    y: (A.y ?? 0) + ((B.y ?? 0) - (A.y ?? 0)) * u + 0.05,
    z: A.z + (B.z - A.z) * u + tx * t.off * dir,
    ry: Math.atan2(tx * dir, tz * dir),
  }
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

// Avanza dist metros; en la punta toma una curva hacia otra vía (pref: 1 izquierda, −1 derecha, 0 derecho; null = al azar) o devuelve 'end'
export function advance(tr, net, dist, pref, rnd) {
  let left = dist
  for (let guard = 0; guard < 8 && left > 0; guard++) {
    if (tr.li !== undefined && tr.li !== null) {
      const l = net.links[tr.li]
      const room = l.total - tr.s
      if (left <= room) {
        tr.s += left
        return 'ok'
      }
      left -= room
      const n = net.T[l.j]
      tr.ti = l.j
      tr.dir = l.ej ? -1 : 1
      tr.d = l.ej ? n.total - n.cuts[1] : n.cuts[0]
      tr.li = null
      continue
    }
    const t = net.T[tr.ti]
    const end = tr.dir > 0 ? 1 : 0
    const lim = limit(t, end)
    const room = (lim - tr.d) * tr.dir
    if (left <= room) {
      tr.d += left * tr.dir
      return 'ok'
    }
    tr.d = lim
    left -= Math.max(0, room)
    let opts = t.next[end]
    if (!opts.length) return 'end'
    // Siguiendo su línea (bots y pasajero): solo curvas hacia vías de la línea; si no hay, es la cabecera
    if ((pref === null || pref === undefined) && tr.line !== undefined && net.lines[tr.line]) {
      const ls = net.lines[tr.line].set
      opts = opts.filter((li) => ls.has(net.links[li].j) && net.links[li].j !== tr.ti)
      if (!opts.length) return 'end'
    }
    let pick
    // tr.nextPick = desvío ya decidido de antemano (los trenes miran adelante para frenar antes de la estación)
    if (pref === null || pref === undefined) pick = tr.nextPick !== undefined && opts.includes(tr.nextPick) ? tr.nextPick : opts[Math.floor(rnd() * opts.length)]
    else {
      let best = null
      for (const li of opts) {
        const p = net.links[li].pts
        const a = Math.atan2(p[1].x - p[0].x, p[1].z - p[0].z)
        const b = Math.atan2(p[p.length - 1].x - p[p.length - 2].x, p[p.length - 1].z - p[p.length - 2].z)
        const turn = wrap(b - a)
        const score = pref === 0 ? -Math.abs(turn) : pref * turn
        if (!best || score > best.score) best = { li, score }
      }
      pick = best.li
    }
    tr.li = pick
    tr.s = 0
    tr.nextPick = undefined
  }
  return 'ok'
}

// Rastro de la cabeza (un punto por metro): los módulos de atrás lo siguen, así doblan bien en las esquinas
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
// Rastro (cabeza → cola, un punto por metro) siguiendo la vía hacia atrás desde la cabeza: en curvas y desvíos el
// cuerpo queda sobre los rieles (antes era una recta y en una curva quedaba afuera de la vía)
export function trailAlong(tr, net, len) {
  const T = net.T[tr.ti]
  const out = []
  if (!T) return out
  for (let s = 0; s <= len; s++) {
    const dd = tr.d - tr.dir * s
    if (dd >= 0 && dd <= T.total) {
      const q = at(T, dd, tr.dir)
      out.push({ x: q.x, y: q.y, z: q.z })
    } else {
      // Más allá de la punta de esta vía: sigue derecho
      const a = out[out.length - 1]
      const b = out[out.length - 2] || a
      const l = Math.hypot(a.x - b.x, a.z - b.z) || 1
      out.push({ x: a.x + (a.x - b.x) / l, y: a.y, z: a.z + (a.z - b.z) / l })
    }
  }
  return out
}
// Pegar la vuelta: la cola pasa a ser la cabeza. El cuerpo se queda donde está (rastro dado vuelta y pasado al carril
// del otro sentido) y la cabeza nueva se ubica en la vía más cercana a la cola, mirando para el otro lado.
export function reverseOnTrack(tr, net, len) {
  const old = tr.trail || []
  const n = Math.min(old.length, Math.ceil(len) + 1)
  if (n < 3) {
    tr.li = null
    tr.dir = -tr.dir
    tr.trail = trailAlong(tr, net, len + 6)
    return
  }
  const off = net.T[tr.ti]?.off || 2
  const seg = old.slice(0, n)
  const moved = seg.map((q, i) => {
    const a = seg[Math.max(0, i - 1)]
    const b = seg[Math.min(n - 1, i + 1)]
    let hx = a.x - b.x
    let hz = a.z - b.z
    const l = Math.hypot(hx, hz) || 1
    hx /= l
    hz /= l
    return { x: q.x + 2 * hz * off, y: q.y, z: q.z - 2 * hx * off }
  })
  const trail = moved.reverse()
  const H = trail[0]
  const H2 = trail[Math.min(4, trail.length - 1)]
  const hx = H.x - H2.x
  const hz = H.z - H2.z
  // Vía más cercana a la cabeza nueva
  let best = null
  net.T.forEach((T, ti) => {
    const p = T.pts
    for (let i = 1; i < p.length; i++) {
      const A = p[i - 1]
      const B = p[i]
      const ex = B.x - A.x
      const ez = B.z - A.z
      const l2 = ex * ex + ez * ez || 1
      const u = Math.max(0, Math.min(1, ((H.x - A.x) * ex + (H.z - A.z) * ez) / l2))
      const dc = Math.hypot(A.x + ex * u - H.x, A.z + ez * u - H.z)
      const sc = Math.abs(dc - (T.off || 0))
      if (dc < (T.off || 0) + 4 && (!best || sc < best.sc)) {
        const dir = ex * hx + ez * hz >= 0 ? 1 : -1
        best = { sc, ti, d: T.acc[i - 1] + Math.sqrt(l2) * u, dir }
      }
    }
  })
  tr.li = null
  if (best) {
    tr.ti = best.ti
    tr.d = best.d
    tr.dir = best.dir
  } else tr.dir = -tr.dir
  while (trail.length < len + 6) {
    const a = trail[trail.length - 1]
    const b = trail[trail.length - 2]
    const l = Math.hypot(a.x - b.x, a.z - b.z) || 1
    trail.push({ x: a.x + (a.x - b.x) / l, y: a.y, z: a.z + (a.z - b.z) / l })
  }
  tr.trail = trail
}
// Módulos: centro, giro y punta delantera de cada uno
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

// Pega la vuelta en la punta: la cola pasa a ser la cabeza (en la misma vía)
function turnAround(tr, net) {
  reverseOnTrack(tr, net, LEN)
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

// El tranvía más cercano al rayo del mouse
export function tramAt(ray, maxT = Infinity) {
  const o = ray.origin
  const dv = ray.direction
  let best = null
  for (const tr of tramLive.trams) {
    for (const s of tr.secs || []) {
      const vx = s.x - o.x
      const vy = s.y + 1.6 - o.y
      const vz = s.z - o.z
      const t = vx * dv.x + vy * dv.y + vz * dv.z
      if (t < 0 || t > maxT + 10) continue
      const d = Math.hypot(vx - dv.x * t, vy - dv.y * t, vz - dv.z * t)
      if (d < Math.max(3, t * 0.012) && (!best || t < best.t)) best = { t, tr }
    }
  }
  return best?.tr || null
}

const box = new THREE.BoxGeometry(1, 1, 1)
const tmpColor = new THREE.Color()
const HEAD = new THREE.Color('#fff6dc')
const TAIL = new THREE.Color('#ff2a1a')
const M = {
  red: new THREE.MeshStandardMaterial({ color: '#b3141c', roughness: 0.45, metalness: 0.15 }),
  // Pintura de la línea (color por instancia = color de la línea)
  livery: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45, metalness: 0.15 }),
  cream: new THREE.MeshStandardMaterial({ color: '#efe5cc', roughness: 0.5 }),
  // De noche: interior prendido (luz cálida que se ve por las ventanas)
  glass: new THREE.MeshStandardMaterial({ color: '#1b2730', roughness: 0.08, metalness: 0.6, emissive: '#ffd9a0', emissiveIntensity: 0 }),
  // Cartel de destino arriba del parabrisas (naranja, prendido de noche)
  sign: new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.4, emissive: '#ff9a1f', emissiveIntensity: 0.15 }),
  roof: new THREE.MeshStandardMaterial({ color: '#b9bcbf', roughness: 0.6, metalness: 0.3 }),
  dark: new THREE.MeshStandardMaterial({ color: '#1d1f22', roughness: 0.8 }),
  head: new THREE.MeshBasicMaterial({ color: '#fff6dc', toneMapped: false }),
  tail: new THREE.MeshBasicMaterial({ color: '#ff2a1a', toneMapped: false }),
}
// Piezas de cada módulo (en metros, relativas al centro y al piso): [material, x, y, z, ancho, alto, largo]
const PARTS = [
  ['dark', 0, 0.25, 0, 2.2, 0.5, SEC - 1.6], // bogies
  ['red', 0, 0.95, 0, 2.5, 1.0, SEC], // pollera roja
  ['cream', 0, 2.15, 0, 2.48, 1.4, SEC], // costados color crema
  ['glass', 0, 2.25, 0, 2.52, 0.95, SEC - 1.0], // ventanas
  ['red', 0, 3.0, 0, 2.5, 0.25, SEC], // franja de arriba
  ['roof', 0, 3.25, 0, 2.2, 0.28, SEC - 0.3], // techo
]
const FRONT = [
  ['glass', 0, 2.25, 1, 2.3, 1.1, 0.06], // parabrisas
  ['head', -0.85, 0.95, 1, 0.28, 0.16, 0.05],
  ['head', 0.85, 0.95, 1, 0.28, 0.16, 0.05],
  ['red', 0, 3.25, 1, 2.2, 0.3, 0.2],
  ['sign', 0, 2.95, 1, 1.5, 0.28, 0.08],
  ['head', 0, 3.2, 1, 0.16, 0.12, 0.24], // luz de techo
]
const BACK = [
  ['glass', 0, 2.25, -1, 2.3, 1.1, 0.06],
  ['tail', -0.85, 0.95, -1, 0.25, 0.14, 0.05],
  ['tail', 0.85, 0.95, -1, 0.25, 0.14, 0.05],
  ['sign', 0, 2.95, -1, 1.5, 0.28, 0.08],
]
const PANTO = [
  ['dark', 0, 3.75, 0, 0.08, 0.9, 1.6],
  ['dark', 0, 4.2, 0, 1.6, 0.05, 0.08],
]

export function Trams({ tramNet, lines, stops = [], lightNodes = {}, lightSpots = [] }) {
  const net = useMemo(() => buildTramNet(tramNet, lines), [tramNet, lines])
  const sim = useMemo(() => {
    const rnd = mulberry(91)
    const trams = []
    let tot = 0
    // Más tranvías donde la ciudad es más densa (cada vía pesa según los edificios de su zona)
    for (const t of net.T) tot += t.total * (0.7 + (t.dens || 0) * 1.2)
    const n = Math.min(48, Math.round(tot / 260))
    // Repartidos según el largo de cada vía
    let acc = 0
    const raw = net.T.reduce((t, x) => t + x.total, 0)
    const step = raw / Math.max(1, n)
    let next = step / 2
    net.T.forEach((t, ti) => {
      while (next < acc + t.total && trams.length < n) {
        const tr = { ti, d: next - acc, dir: trams.length % 2 ? -1 : 1, v: 0, vmax: VMAX * (0.85 + rnd() * 0.2), pause: rnd() * 4, lastStop: -1, line: t.lines?.[trams.length % (t.lines?.length || 1)] }
        resetTrail(tr, net)
        trams.push(tr)
        next += step
      }
      acc += t.total
    })
    // Paradas: lugares de tranvía a ≤ 16 m de una vía
    for (const t of net.T) {
      t.stops = []
      t.stopNames = []
      for (const s of stops) {
        let best = null
        for (let i = 1; i < t.pts.length; i++) {
          const A = t.pts[i - 1]
          const B = t.pts[i]
          const ex = B.x - A.x
          const ez = B.z - A.z
          const l2 = ex * ex + ez * ez || 1
          const u = Math.max(0, Math.min(1, ((s.x - A.x) * ex + (s.z - A.z) * ez) / l2))
          const dd = Math.hypot(s.x - A.x - ex * u, s.z - A.z - ez * u)
          if (dd < 22 && (!best || dd < best.dd)) best = { dd, d: t.acc[i - 1] + Math.sqrt(l2) * u }
        }
        if (best && !t.stops.some((d0) => Math.abs(d0 - best.d) < 25)) {
          t.stops.push(best.d)
          t.stopNames.push(s.name || 'Parada')
        }
      }
      // Semáforos sueltos al lado de la vía (≤ 12 m)
      t.lights = []
      for (const s of lightSpots) {
        let best = null
        for (let i = 1; i < t.pts.length; i++) {
          const A = t.pts[i - 1]
          const B = t.pts[i]
          const ex = B.x - A.x
          const ez = B.z - A.z
          const l2 = ex * ex + ez * ez || 1
          const u = Math.max(0, Math.min(1, ((s.x - A.x) * ex + (s.z - A.z) * ez) / l2))
          const dd = Math.hypot(s.x - A.x - ex * u, s.z - A.z - ez * u)
          if (dd < 12 && (!best || dd < best.dd)) best = { dd, d: t.acc[i - 1] + Math.sqrt(l2) * u }
        }
        if (best) t.lights.push({ d: best.d, axis: s.axis })
      }
    }
    return { trams, rnd }
  }, [net, lightSpots]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    tramLive.trams = sim.trams
    tramLive.net = net
    return () => {
      tramLive.trams = []
    }
  }, [sim, net])

  const refs = useRef({})
  const pools = useRef(null)
  const spot = useRef(null)
  const o = useMemo(() => new THREE.Object3D(), [])
  const parts = useMemo(() => {
    // Cada pieza = un InstancedMesh: PARTS en cada módulo, FRONT/BACK solo en las puntas, pantógrafo en el del medio
    const list = []
    PARTS.forEach((p, i) => list.push({ key: 'p' + i, p, per: 'all' }))
    FRONT.forEach((p, i) => list.push({ key: 'f' + i, p, per: 'front' }))
    BACK.forEach((p, i) => list.push({ key: 'b' + i, p, per: 'back' }))
    PANTO.forEach((p, i) => list.push({ key: 'x' + i, p, per: 'mid' }))
    return list
  }, [])
  const n = sim.trams.length

  useFrame((state, dt) => {
    const k = Math.min(dt, 0.05)
    const { trams, rnd } = sim
    for (const tr of trams) {
      if (tr === tramLive.driven) continue
      const t = net.T[tr.ti]
      const onLink = tr.li !== undefined && tr.li !== null
      const h = headOf(tr, net)
      // Algo adelante en el carril (otro tranvía, un auto o el que maneja el usuario): frena
      const fx = Math.sin(h.ry)
      const fz = Math.cos(h.ry)
      let gap = Infinity
      const look = (x, z, extra, wide, y) => {
        // Otro nivel (pasa por arriba o por abajo): no molesta
        if (y !== undefined && Math.abs(y - h.y) > 3) return
        const dx = x - h.x
        const dz = z - h.z
        const ahead = dx * fx + dz * fz
        // Autos: también los que se cruzan justo delante o al lado de la trompa
        if (ahead <= (wide ? -0.5 : 0) || ahead > 60) return
        if (Math.abs(dx * fz - dz * fx) < (wide ? 2.4 : 1.8)) gap = Math.min(gap, Math.max(0, ahead) - extra)
      }
      for (const o2 of trams) if (o2 !== tr && o2.secs) for (const s of o2.secs) look(s.x, s.z, SEC / 2, false, s.y)
      for (const c of live.cars) look(c.x, c.z, 2.5, true, c.y)
      if (live.player) look(live.player.x, live.player.z, 2.5, true, live.player.y)
      // Parada: frena con el tranvía centrado en la parada (la cabeza medio tranvía más allá) y espera unos segundos
      let toStop = Infinity
      let stopKey = null
      if (!onLink)
        for (const sd of t.stops || []) {
          const key = `${tr.ti}|${Math.round(sd)}|${tr.dir}`
          if (tr.lastStop === key) continue
          const aim = Math.max(t.cuts[0], Math.min(t.total - t.cuts[1], sd + (tr.dir * LEN) / 2))
          const dd = (aim - tr.d) * tr.dir
          if (dd > -2 && dd < 60 && dd < toStop) {
            toStop = dd
            stopKey = key
          }
        }
      // Semáforos: en la esquina a la que llega (si tiene) y los sueltos al lado de la vía; amarillo cerca = pasa
      let toRed = Infinity
      if (!onLink) {
        const now = live.t || 0
        const ax = signalAxis(h.ry)
        const red = (rem, axis) => {
          const l = signalLight(axis, now)
          if (l !== 'g' && rem > -0.5 && rem < 60 && !(l === 'y' && rem < 6)) toRed = Math.min(toRed, rem)
        }
        const node = tr.dir > 0 ? t.b : t.a
        if (lightNodes[node]) red((tr.dir > 0 ? t.total - t.cuts[1] - tr.d : tr.d - t.cuts[0]) - 3, ax)
        for (const lt of t.lights || []) red((lt.d - tr.d) * tr.dir - 3, ax)
      }
      if (tr.pause > 0) {
        tr.pause -= k
        tr.v = 0
      } else {
        const room = Math.min(gap - 4, toStop, toRed)
        // Frena justo para llegar (y se arrima despacio los últimos metros, sin quedarse a mitad de camino)
        let target = Math.min(tr.vmax, Math.sqrt(2 * DEC * Math.max(0, room)))
        if (toStop < Infinity && toStop > 1 && gap - 4 > toStop) target = Math.max(target, 1.2)
        tr.v = target > tr.v ? Math.min(target, tr.v + ACC * k) : Math.max(target, tr.v - DEC * 2.5 * k)
        if (toStop < 1) {
          tr.v = 0
          tr.pause = 10 + rnd() * 8
          tr.lastStop = stopKey
        }
      }
      if (tr.v > 0) {
        const r = advance(tr, net, tr.v * k, null, rnd)
        if (r === 'end') {
          // Terminal: espera y vuelve
          tr.endAt = true
          tr.v = 0
          tr.pause = 8 + rnd() * 6
          turnAround(tr, net)
        }
      }
      pushTrail(tr, headOf(tr, net))
    }
    if (tramLive.driven) pushTrail(tramLive.driven, headOf(tramLive.driven, net))
    // Dibujo
    for (const tr of trams) tr.secs = sections(tr)
    // Para el tránsito: cada módulo (choques) y puntos por donde está por pasar (los autos y motos lo esperan)
    const secs = []
    const pts = []
    for (const tr of trams) {
      for (const sc of tr.secs) {
        secs.push(sc)
        const fx = Math.sin(sc.ry)
        const fz = Math.cos(sc.ry)
        for (const o of [-SEC / 2 - 0.2, -SEC / 4, 0, SEC / 4, SEC / 2 + 0.2]) pts.push({ x: sc.x + fx * o, y: sc.y, z: sc.z + fz * o })
      }
      const v = Math.abs(tr.v)
      if (v > 0.3 || (tr.pause > 0 && tr.pause < 2)) {
        const h = tr.secs[0]
        const fx = Math.sin(h.ry)
        const fz = Math.cos(h.ry)
        for (let a = SEC / 2 + 3; a < SEC / 2 + 6 + v * 2.2; a += 3) pts.push({ x: h.x + fx * a, y: h.y, z: h.z + fz * a })
      }
    }
    live.tramSecs = secs
    live.tramPts = pts
    // Luces de noche: brillo de faros, interior, cartel; manchas de luz en el piso delante y foco real en el manejado
    const night = cityUniforms.uNight.value
    M.head.color.copy(HEAD).multiplyScalar(1 + night * 5)
    M.tail.color.copy(TAIL).multiplyScalar(1 + night * 2.5)
    M.glass.emissiveIntensity = night * 0.85
    M.sign.emissiveIntensity = 0.15 + night * 2.2
    const pm = pools.current
    if (pm) {
      let pi = 0
      if (night > 0.05)
        for (const tr of trams) {
          const h = tr.secs[0]
          o.position.set(h.x + Math.sin(h.ry) * (SEC / 2 + 7), h.y + 0.08, h.z + Math.cos(h.ry) * (SEC / 2 + 7))
          o.rotation.set(0, h.ry, 0)
          o.scale.set(5, 1, 11)
          o.updateMatrix()
          pm.setMatrixAt(pi++, o.matrix)
        }
      pm.count = pi
      pm.instanceMatrix.needsUpdate = true
    }
    const sp = spot.current
    const dr = tramLive.driven
    if (sp) {
      sp.intensity = dr?.secs ? night * 60 : 0
      if (dr?.secs) {
        const h = dr.secs[0]
        const fx = Math.sin(h.ry)
        const fz = Math.cos(h.ry)
        sp.position.set(h.x + fx * (SEC / 2 + 0.2), h.y + 1.1, h.z + fz * (SEC / 2 + 0.2))
        sp.target.position.set(h.x + fx * (SEC / 2 + 25), h.y, h.z + fz * (SEC / 2 + 25))
        sp.target.updateMatrixWorld()
      }
    }
    for (const { key, p, per } of parts) {
      const m = refs.current[key]
      if (!m) continue
      let c = 0
      for (const tr of trams) {
        const inside = tr === tramLive.ridden
        tr.secs.forEach((s, si) => {
          if (inside && si === 1 && (per === 'all' || per === 'mid')) return
          if (per === 'front' && si !== 0) return
          if (per === 'back' && si !== NSEC - 1) return
          if (per === 'mid' && si !== 1) return
          const zz = per === 'front' ? SEC / 2 + 0.02 : per === 'back' ? -SEC / 2 - 0.02 : p[3]
          o.position.set(s.x, s.y, s.z)
          o.rotation.set(0, s.ry, 0)
          o.translateX(p[1])
          o.translateY(p[2])
          o.translateZ(zz)
          o.scale.set(p[4], p[5], p[6])
          o.updateMatrix()
          if (p[0] === 'red') m.setColorAt(c, tmpColor.set(net.lines[tr.line]?.color || lineColor(net.lines[tr.line]?.num)))
          m.setMatrixAt(c++, o.matrix)
        })
      }
      m.count = c
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
  })

  if (!n) return null
  return (
    <group>
      <instancedMesh ref={pools} args={[poolGeo, poolMat, n]} frustumCulled={false} raycast={() => null} renderOrder={2} />
      <spotLight ref={spot} angle={0.5} penumbra={0.6} distance={70} decay={1.2} color="#fff1d0" intensity={0} castShadow={false} />
      {parts.map(({ key, p, per }) => (
        <instancedMesh
          key={key}
          ref={(m) => {
            refs.current[key] = m
          }}
          args={[box, p[0] === 'red' ? M.livery : M[p[0]], n * (per === 'all' ? NSEC : 1)]}
          castShadow={per === 'all'}
          frustumCulled={false}
          raycast={() => null}
        />
      ))}
      <TramDecals trams={sim.trams} net={net} />
    </group>
  )
}

// Número de línea adelante y atrás (cartel LED) y logo de Transportes Nacionales Govinda a los costados
const decalGeo = new THREE.PlaneGeometry(1, 1)
const signMats = new Map()
const signMat = (num) => {
  if (!signMats.has(num)) signMats.set(num, new THREE.MeshBasicMaterial({ map: lineSignTexture(num), toneMapped: false }))
  return signMats.get(num)
}
const logoMat = new THREE.MeshStandardMaterial({ map: logoTexture(), transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 })
function TramDecals({ trams, net }) {
  const refs = useRef([])
  useFrame(() => {
    trams.forEach((tr, i) => {
      const g = refs.current[i]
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
      put(front, tr.secs[0], 0, 2.95, SEC / 2 + 0.08, 0)
      put(back, tr.secs[NSEC - 1], 0, 2.95, -SEC / 2 - 0.08, Math.PI)
      const mid = tr.secs[1]
      const hide = tr === tramLive.ridden
      l1.visible = l2.visible = !hide
      put(l1, mid, 1.262, 0.95, 0, Math.PI / 2)
      put(l2, mid, -1.262, 0.95, 0, -Math.PI / 2)
    })
  })
  return trams.map((tr, i) => (
    <group
      key={i}
      ref={(g) => {
        refs.current[i] = g
      }}
    >
      <mesh geometry={decalGeo} material={signMat(0)} scale={[1.5, 0.3, 1]} raycast={() => null} />
      <mesh geometry={decalGeo} material={signMat(0)} scale={[1.5, 0.3, 1]} raycast={() => null} />
      <mesh geometry={decalGeo} material={logoMat} scale={[4.6, 0.86, 1]} raycast={() => null} />
      <mesh geometry={decalGeo} material={logoMat} scale={[4.6, 0.86, 1]} raycast={() => null} />
    </group>
  ))
}

// Manejar un tranvía: ↑/W acelera, ↓/S frena, Espacio = freno de emergencia, ←/→ eligen el desvío de la próxima esquina,
// R cambia de cabina (vuelve por donde vino, en las terminales), C cámara adentro/afuera, Esc o B bajarse,
// Espacio = campana, Shift = freno de emergencia
// Anuncio por altoparlante: "ding-dong" + voz en castellano + cartel en el HUD
export function announce(text) {
  tramLive.ctl.ann = text
  tramLive.ctl.annT = performance.now()
  stationChime()
  try {
    const S = window.speechSynthesis
    if (!S) return
    S.cancel()
    const u = new SpeechSynthesisUtterance(text)
    const vs = S.getVoices()
    const v = vs.find((x) => /^es[-_](AR|419|US|MX)/i.test(x.lang)) || vs.find((x) => /^es/i.test(x.lang))
    if (v) u.voice = v
    u.lang = v?.lang || 'es-AR'
    u.rate = 0.95
    setTimeout(() => S.speak(u), 1000)
  } catch {
    /* sin voz */
  }
}

// Parada adelante en la vía actual (dd = metros desde la trompa) y parada donde está detenido ahora
function stopsAround(tram, net) {
  if (tram.li !== undefined && tram.li !== null) return { next: null, here: null }
  const t = net.T[tram.ti]
  let next = null
  let here = null
  ;(t.stops || []).forEach((sd, i) => {
    const dd = (sd - tram.d) * tram.dir
    const name = t.stopNames?.[i] || 'Parada'
    if (Math.abs(dd + LEN / 2) < 7 && Math.abs(tram.v) < 0.4) here = name
    // Sigue siendo la próxima hasta que el tranvía la pasó del todo (frenando queda la trompa medio tranvía más allá)
    else if (dd > -LEN / 2 - 3 && (!next || dd < next.dd)) next = { dd, name }
  })
  return { next, here }
}

export function TramDrive({ tram, onExit }) {
  const { camera, controls } = useThree()
  const keys = useRef(new Set())
  const view = useRef('adentro')
  const cam = useRef(null)
  const ann = useRef({ next: null, here: null, endSaid: false, exitAt: 0 })
  const yaw = useRef(0)
  const inner = useRef(null)
  const sound = useMemo(() => makeTramSound(), [tram])
  useEffect(() => () => sound.stop(), [sound])

  useEffect(() => {
    if (!tram || !controls) return
    tramLive.driven = tram
    tramLive.ctl = { pref: 0, v: tram.v, stop: '', mode: tramLive.ctl.mode || 'manejar', ann: '', annT: 0, nextName: '' }
    tram.pause = 0
    tram.endAt = false
    // Al subir: la campana de siempre
    tramBell(1)
    const saved = { fov: camera.fov, near: camera.near, far: camera.far }
    controls.enabled = false
    camera.fov = 70
    camera.near = 0.15
    camera.far = 9000
    camera.updateProjectionMatrix()
    return () => {
      tramLive.driven = null
      tramLive.ridden = null
      window.speechSynthesis?.cancel()
      live.player = null
      camera.fov = saved.fov
      camera.near = saved.near
      camera.far = saved.far
      camera.updateProjectionMatrix()
      const s = tram.secs?.[0]
      if (s) {
        controls.target.set(s.x, s.y + 2, s.z)
        camera.position.set(s.x - Math.sin(s.ry) * 40, s.y + 25, s.z - Math.cos(s.ry) * 40)
      }
      controls.enabled = true
      controls.update()
    }
  }, [tram, controls, camera])

  useEffect(() => {
    const down = (e) => {
      if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA') return
      if (e.key === 'Escape' || e.code === 'KeyB') return onExit()
      // Espacio = campana (como la bocina del auto)
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        tramBell(2)
      }
      if (e.code === 'KeyC') view.current = view.current === 'adentro' ? 'afuera' : 'adentro'
      // P = pasar de manejar a ir sentado (y al revés)
      if (e.code === 'KeyP') tramLive.ctl.mode = tramLive.ctl.mode === 'pasajero' ? 'manejar' : 'pasajero'
      const rider = tramLive.ctl.mode === 'pasajero'
      if (!rider && (e.code === 'ArrowLeft' || e.code === 'KeyA')) tramLive.ctl.pref = tramLive.ctl.pref === 1 ? 0 : 1
      if (!rider && (e.code === 'ArrowRight' || e.code === 'KeyD')) tramLive.ctl.pref = tramLive.ctl.pref === -1 ? 0 : -1
      if (!rider && e.code === 'KeyR' && Math.abs(tram.v) < 0.3) {
        // Cambio de cabina: vuelve por el otro carril
        turnAround(tram, tramLive.net)
        tram.endAt = false
        tramLive.ctl.stop = ''
      }
      keys.current.add(e.code)
    }
    const up = (e) => keys.current.delete(e.code)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [tram, onExit])

  useFrame((state, dt) => {
    const net = tramLive.net
    if (!tram || !net) return
    const k = Math.min(dt, 0.05)
    const K = keys.current
    // Pasajero: lo maneja la simulación (para en las paradas, respeta semáforos); el usuario va sentado
    const rider = tramLive.ctl.mode === 'pasajero'
    if (rider && tramLive.driven === tram) {
      tramLive.driven = null
      tramLive.ridden = tram
      live.player = null
      tram.pause = Math.max(tram.pause || 0, 0)
    } else if (!rider && tramLive.ridden === tram) {
      tramLive.ridden = null
      tramLive.driven = tram
      tram.pause = 0
    }
    // Mirar para los costados sentado (← →)
    if (rider) {
      if (K.has('ArrowLeft') || K.has('KeyA')) yaw.current = Math.min(1.9, yaw.current + 1.4 * k)
      if (K.has('ArrowRight') || K.has('KeyD')) yaw.current = Math.max(-1.9, yaw.current - 1.4 * k)
    }
    // Anuncios: próxima estación / estación / terminal (manejando o de pasajero)
    {
      const A = ann.current
      const { next, here } = stopsAround(tram, net)
      tramLive.ctl.nextName = next?.name || ''
      if (tram.endAt && !A.endSaid) {
        A.endSaid = true
        announce('Fin del recorrido. Por favor, todos los pasajeros deben descender. Gracias por viajar en tranvía.')
        if (rider) A.exitAt = performance.now() + 11000
      } else if (!tram.endAt && A.endSaid && Math.abs(tram.v) > 1) A.endSaid = false
      if (here && here !== A.here) {
        A.here = here
        A.last = here
        A.next = here
        announce(/^(estaci[oó]n|parada)\b/i.test(here) ? `${here}.` : `Estación ${here}.`)
      } else if (!here && next && next.name !== A.next && next.name !== A.last && Math.abs(tram.v) > 1 && !tram.endAt) {
        A.next = next.name
        A.here = null
        announce(`Próxima estación: ${next.name}.`)
      }
      if (rider && A.exitAt && performance.now() > A.exitAt) {
        A.exitAt = 0
        return onExit()
      }
    }
    if (rider) {
      tramLive.ctl.v = tram.v
      sound.set(tram.v, tram.v > 0.3, document.hidden ? 0 : 0.7)
      const m = tram.secs?.[1]
      const g = inner.current
      if (m && g) {
        g.visible = true
        g.position.set(m.x, m.y, m.z)
        g.rotation.set(0, m.ry, 0)
        g.updateMatrixWorld()
      }
      if (!m) return
      const fx = Math.sin(m.ry)
      const fz = Math.cos(m.ry)
      if (view.current === 'adentro') {
        // Sentado del lado izquierdo, mirando hacia adelante (o por la ventana con ← →)
        const px = m.x + fz * 0.6 - fx * 0.55
        const pz = m.z - fx * 0.6 - fz * 0.55
        const py = m.y + 1.85
        const a = m.ry + yaw.current
        camera.position.set(px, py, pz)
        camera.lookAt(px + Math.sin(a) * 10, py - 0.25, pz + Math.cos(a) * 10)
      } else {
        camera.position.set(m.x - fx * 30, m.y + 12, m.z - fz * 30)
        camera.lookAt(m.x + fx * 8, m.y + 2, m.z + fz * 8)
      }
      return
    }
    if (inner.current) inner.current.visible = false
    const gas = K.has('ArrowUp') || K.has('KeyW')
    const brake = K.has('ArrowDown') || K.has('KeyS')
    const emer = K.has('ShiftLeft') || K.has('ShiftRight')
    if (emer) tram.v = Math.max(0, tram.v - 5 * k)
    else if (brake) tram.v = Math.max(0, tram.v - 2.2 * k)
    else if (gas) tram.v = Math.min(16, tram.v + ACC * 1.3 * k)
    else tram.v = Math.max(0, tram.v - 0.15 * k)
    if (tram.v > 0) {
      const r = advance(tram, net, tram.v * k, tramLive.ctl.pref, Math.random)
      if (r === 'end') {
        tram.v = 0
        tram.endAt = true
        tramLive.ctl.stop = 'Fin de la vía: R para cambiar de cabina y volver'
      } else if (tramLive.ctl.stop && tram.v > 0.5) tramLive.ctl.stop = ''
      // Después de pasar el desvío, la elección vuelve a "derecho"
      if (tram.ti !== tram.lastTi) {
        tram.lastTi = tram.ti
        tramLive.ctl.pref = 0
      }
    }
    tramLive.ctl.v = tram.v
    sound.set(tram.v, gas, document.hidden ? 0 : 1)
    // Próxima parada adelante (para frenar a tiempo)
    let nx = null
    if (tram.li === undefined || tram.li === null)
      for (const sd of net.T[tram.ti].stops || []) {
        const dd = (sd - tram.d) * tram.dir
        if (dd > -LEN / 2 && dd < 150 && (nx === null || dd < nx)) nx = dd
      }
    tramLive.ctl.next = nx === null ? null : Math.max(0, Math.round(nx))
    const h = headOf(tram, net)
    live.player = { x: h.x, y: h.y, z: h.z }
    // Cámara: en la cabina (adelante) o atrás y arriba
    const s0 = tram.secs?.[0] || { ...h }
    const fx = Math.sin(s0.ry)
    const fz = Math.cos(s0.ry)
    let px, py, pz, lx, ly, lz
    if (view.current === 'adentro') {
      // Justo delante del parabrisas (el vidrio del tranvía es opaco: desde adentro taparía todo)
      px = s0.x + fx * (SEC / 2 + 0.12)
      py = s0.y + 2.45
      pz = s0.z + fz * (SEC / 2 + 0.12)
      lx = px + fx * 20
      ly = py - 1.2
      lz = pz + fz * 20
    } else {
      px = s0.x - fx * 26
      py = s0.y + 11
      pz = s0.z - fz * 26
      lx = s0.x + fx * 10
      ly = s0.y + 2
      lz = s0.z + fz * 10
    }
    if (!cam.current) cam.current = new THREE.Vector3(px, py, pz)
    cam.current.lerp(new THREE.Vector3(px, py, pz), view.current === 'adentro' ? 1 : Math.min(1, k * 4))
    camera.position.copy(cam.current)
    camera.lookAt(lx, ly, lz)
  })
  return <TramInterior ref={inner} />
}

// Interior del módulo del medio (se dibuja en lugar de ese módulo cuando vas de pasajero):
// piso, asientos de a dos, caños amarillos, ventanas abiertas a la calle, luces del techo y algunos pasajeros
const IN = {
  floor: new THREE.MeshStandardMaterial({ color: '#3a3d40', roughness: 0.9 }),
  wall: new THREE.MeshStandardMaterial({ color: '#e9e1cc', roughness: 0.6 }),
  red: M.red,
  seat: new THREE.MeshStandardMaterial({ color: '#7a1f2b', roughness: 0.85 }),
  pole: new THREE.MeshStandardMaterial({ color: '#f2c230', roughness: 0.35, metalness: 0.4 }),
  ceil: new THREE.MeshStandardMaterial({ color: '#d9dadb', roughness: 0.7 }),
  lamp: new THREE.MeshStandardMaterial({ color: '#fff6e0', emissive: '#fff1cf', emissiveIntensity: 1.2 }),
  glass: new THREE.MeshStandardMaterial({ color: '#cfe6f0', transparent: true, opacity: 0.08, roughness: 0.05, depthWrite: false }),
}
const PAX = ['#2e4a7d', '#6b3e26', '#3d6b45', '#8a2d3b', '#444', '#a3873c']
function TramInterior({ ref }) {
  const pieces = useMemo(() => {
    const L = []
    const b = (m, x, y, z, w, h, d) => L.push([m, x, y, z, w, h, d])
    const H = SEC
    b('floor', 0, 0.7, 0, 2.36, 0.08, H)
    for (const sx of [-1, 1]) {
      b('wall', sx * 1.22, 1.22, 0, 0.06, 1.05, H) // pared bajo las ventanas
      b('red', sx * 1.2, 1.76, 0, 0.04, 0.05, H) // moldura
      b('wall', sx * 1.22, 2.95, 0, 0.06, 0.4, H) // sobre las ventanas
      b('glass', sx * 1.235, 2.25, 0, 0.02, 0.95, H)
      for (let z = -H / 2; z <= H / 2 + 0.01; z += 1.56) b('red', sx * 1.22, 2.25, z, 0.07, 0.98, 0.1) // parantes de las ventanas
      // Asientos de a dos mirando adelante
      for (let z = -H / 2 + 1.1; z < H / 2 - 0.6; z += 1.5) {
        b('seat', sx * 0.68, 1.1, z, 0.95, 0.12, 0.48)
        b('seat', sx * 0.68, 1.4, z - 0.26, 0.95, 0.5, 0.08)
        b('pole', sx * 0.68, 0.9, z, 0.6, 0.3, 0.06)
      }
    }
    // Pasillo: caños verticales y pasamanos
    for (let z = -H / 2 + 1; z < H / 2; z += 2.2) for (const sx of [-1, 1]) b('pole', sx * 0.2, 1.9, z, 0.04, 2.4, 0.04)
    for (const sx of [-1, 1]) b('pole', sx * 0.38, 2.85, 0, 0.035, 0.035, H)
    b('ceil', 0, 3.17, 0, 2.5, 0.06, H)
    for (let z = -H / 2 + 0.8; z < H / 2; z += 1.6) b('lamp', 0, 3.12, z, 0.9, 0.03, 0.5)
    // Fuelle hacia los otros módulos (con el paso en el medio)
    for (const sz of [-1, 1]) {
      for (const sx of [-1, 1]) b('wall', sx * 0.95, 1.95, (sz * H) / 2, 0.55, 2.5, 0.06)
      b('wall', 0, 2.95, (sz * H) / 2, 1.4, 0.45, 0.06)
    }
    // Algunos pasajeros sentados (del lado de enfrente y adelante)
    let i = 0
    for (let z = -H / 2 + 1.1; z < H / 2 - 0.6; z += 1.5)
      for (const sx of [-1, 1]) {
        // El asiento del usuario (derecha, fila del medio) queda libre
        if ((i++ * 7) % 3 === 0 || (sx === 1 && Math.abs(z + 0.6) < 0.1)) continue
        const c = PAX[i % PAX.length]
        const xs = sx * (i % 2 ? 0.45 : 0.9)
        L.push([c, xs, 1.55, z + 0.02, 0.4, 0.62, 0.3])
        L.push(['#d9a77e', xs, 2.03, z + 0.02, 0.2, 0.24, 0.22])
      }
    return L
  }, [])
  const mats = useMemo(() => ({}), [])
  const matOf = (k) => IN[k] || (mats[k] ||= new THREE.MeshStandardMaterial({ color: k, roughness: 0.8 }))
  return (
    <group ref={ref} visible={false}>
      {pieces.map(([m, x, y, z, w, h, d], i) => (
        <mesh key={i} geometry={box} material={matOf(m)} position={[x, y, z]} scale={[w, h, d]} raycast={() => null} />
      ))}
      <pointLight position={[0, 2.9, 0]} intensity={4} distance={9} decay={1.6} color="#fff1d6" />
    </group>
  )
}

export function TramHud({ onExit }) {
  const [, setTick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setTick((x) => x + 1), 120)
    return () => clearInterval(id)
  }, [])
  const c = tramLive.ctl
  const kmh = Math.round((c.v || 0) * 3.6)
  const pref = c.pref === 1 ? '⬅ izquierda' : c.pref === -1 ? 'derecha ➡' : '⬆ derecho'
  const rider = c.mode === 'pasajero'
  const showAnn = c.ann && performance.now() - c.annT < 9000
  const myTram = tramLive.ridden || tramLive.driven
  const lineNum = tramLive.net?.lines?.[myTram?.line]?.num
  const setMode = (m) => {
    c.mode = m
  }
  const modes = (
    <div className="flex overflow-hidden rounded-full bg-white/10 text-xs">
      <button onClick={() => setMode('manejar')} className={`px-3 py-1 ${!rider ? 'bg-sky-500' : 'hover:bg-white/15'}`} title="Manejar el tranvía (P)">🕹 Manejar</button>
      <button onClick={() => setMode('pasajero')} className={`px-3 py-1 ${rider ? 'bg-sky-500' : 'hover:bg-white/15'}`} title="Ir sentado de pasajero (P)">🪑 Sentarme</button>
    </div>
  )
  const banner = (
    <div className="pointer-events-none absolute left-1/2 top-16 z-20 -translate-x-1/2 text-center">
      {showAnn && <div className="mb-1 rounded-xl bg-[#111]/85 px-5 py-2 font-mono text-lg font-semibold tracking-wide text-amber-300 shadow-xl">🔊 {c.ann}</div>}
      {lineNum && <div className="mr-1 inline-block rounded-full px-3 py-1 text-xs font-bold text-white" style={{ background: lineColor(lineNum) }}>Línea {lineNum}</div>}
      {c.nextName && <div className="inline-block rounded-full bg-black/60 px-3 py-1 text-xs text-white/85">Próxima estación: <b>{c.nextName}</b></div>}
    </div>
  )
  if (rider)
    return (
      <>
        {banner}
        <div className="pointer-events-auto absolute bottom-28 left-1/2 z-10 flex -translate-x-1/2 items-center gap-4 rounded-2xl bg-black/65 px-4 py-2 text-white shadow-xl backdrop-blur">
          <span className="text-2xl">🪑</span>
          <div className="text-center">
            <div className="text-2xl font-semibold tabular-nums">{kmh}</div>
            <div className="text-[10px] uppercase tracking-wide text-white/60">km/h</div>
          </div>
          <div className="text-xs leading-5 text-white/80">
            <div>Vas sentado de pasajero</div>
            <div className="text-white/55">← → mirar por la ventana · C cámara · P manejar · Esc bajarse</div>
          </div>
          {modes}
          <button onClick={onExit} className="rounded-full bg-white/15 px-3 py-1 text-sm hover:bg-white/25">Bajarse</button>
        </div>
      </>
    )
  return (
    <>
    {banner}
    <div className="pointer-events-auto absolute bottom-28 left-1/2 z-10 flex -translate-x-1/2 items-center gap-4 rounded-2xl bg-black/65 px-4 py-2 text-white shadow-xl backdrop-blur">
      <span className="text-2xl">🚋</span>
      <div className="text-center">
        <div className="text-2xl font-semibold tabular-nums">{kmh}</div>
        <div className="text-[10px] uppercase tracking-wide text-white/60">km/h</div>
      </div>
      <div className="text-xs leading-5 text-white/80">
        <div>Próximo desvío: <b>{pref}</b> (←/→)</div>
        <div className="text-white/55">↑ acelera · ↓ frena · Shift emergencia · Espacio campana · R cambia de cabina · C cámara</div>
        {c.next !== null && c.next !== undefined && <div className="text-sky-300">🚏 {c.next < 8 ? 'Parada: ¡acá!' : `Parada en ${c.next} m`}</div>}
        {c.stop && <div className="text-amber-300">{c.stop}</div>}
      </div>
      <button onClick={() => tramBell(2)} title="Campana (Espacio)" className="rounded-full bg-white/15 px-2.5 py-1 text-lg hover:bg-white/25">🔔</button>
      {modes}
      <button onClick={onExit} className="rounded-full bg-white/15 px-3 py-1 text-sm hover:bg-white/25">Bajarse</button>
    </div>
    </>
  )
}
