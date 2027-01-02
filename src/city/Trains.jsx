import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { GEO, EXTRA_MATS, interiorGlass, trainParts, partOn, partMatrix, perCount, doorStep } from './railcar.js'
const box = GEO.box
import { xing, xingsOn } from './railXing.js'
import { LineMap } from './lineMap'
import { RailRoom, trainInteriorParts, subteInteriorParts, SUBTE_EYE, trainCabParts, TRAIN_EYE, TRAIN_CAB_EYE, TRAIN_FLOOR, riderStart, riderStep } from './cabin.js'
// Texto de combinaciones: números = líneas de tren ("las líneas 1 y 3"), textos = como vienen ("la línea B del subte")
const joinY = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1] : a[0] || '')
function xferText(xf) {
  if (!xf?.length) return ''
  const nums = xf.filter((v) => typeof v === 'number')
  const parts = xf.filter((v) => typeof v !== 'number')
  if (nums.length) parts.unshift((nums.length > 1 ? 'las líneas ' : 'la línea ') + joinY(nums.map(String)))
  return ` Combinación con ${joinY(parts)}.`
}
import { advance, announce, buildTramNet, crossOver, headOf, limit, paceAtTerminal, reverseOnTrack, trailAlong } from './Trams'
import { doorBeep, makeTramSound, trainHorn } from './sound'
import { live } from './Traffic'
import { cityUniforms } from './materials'
import { airportSignTexture, lineColor, lineLabel, lineSignTexture, logoTexture, makeNextPool, planeSideTexture } from './transit'

// Trenes de Transportes Nacionales Govinda: corren por layout.trainNet siguiendo su línea (doc.lines kind 'tren'),
// paran en las estaciones (rápido: solo en las centrales; local y regional: en todas), en la cabecera esperan y
// vuelven. 5 coches con el color de la línea, número adelante y atrás, logo al costado.
const SEC = 20
const GAP = 1
const NSEC = 5
const LEN = NSEC * SEC + (NSEC - 1) * GAP
const VMAX = { rapido: 36, regional: 28, local: 22, subte: 17 }
const ACC = 0.7
// Tren que maneja o en el que viaja el usuario (como tramLive)
export const trainLive = { trains: [], net: null, driven: null, ridden: null, inside: false, cabIn: false, ctl: { pref: 0, v: 0, stop: '', mode: 'manejar', ann: '', annT: 0, nextName: '', next: null } }
const DEC = 0.9

function pushTrail(tr, p) {
  p = crossOver(tr, p)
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
    for (const st of tr.depot ? [] : t.stops) {
      if (type === 'rapido' && net.lines[tr.line]?.express && !st.central && !net.lines[tr.line]?.extra?.includes(st.id)) continue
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
    if (tr.allow) {
      opts = opts.filter((li) => tr.allow.has(net.links[li].j))
      const pf = tr.prefer ? opts.filter((li) => tr.prefer.has(net.links[li].j)) : []
      if (pf.length) opts = pf
    }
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

const tmp = new THREE.Color()
const M = {
  livery: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4, metalness: 0.25 }),
  silver: new THREE.MeshStandardMaterial({ color: '#d5d8dc', roughness: 0.35, metalness: 0.5 }),
  // Ventanas y vano de la puerta con el salón adentro (interior mapping; centro de la banda 3,12, piso 1,6, techo 4,0)
  glass: interiorGlass({ floor: -1.52, ceil: 0.88, win0: -0.39, win1: 0.39, depth: 2.86 }),
  gap: interiorGlass({ floor: -0.78, ceil: 1.62, win0: 0.35, win1: 1.13, depth: 2.86 }),
  dark: new THREE.MeshStandardMaterial({ color: '#1d1f22', roughness: 0.8 }),
  roof: new THREE.MeshStandardMaterial({ color: '#8f959b', roughness: 0.6, metalness: 0.3 }),
  head: new THREE.MeshBasicMaterial({ color: '#fff6dc', toneMapped: false }),
  tail: new THREE.MeshBasicMaterial({ color: '#ff2a1a', toneMapped: false }),
}
if (import.meta.env.DEV && typeof window !== 'undefined') queueMicrotask(() => (window.__trainLive = trainLive))
export function Trains({ trainNet, lines, stations = [] }) {
  const net = useMemo(() => {
    const n = buildTramNet(trainNet, lines, ['tren', 'subte'])
    // Las vías de entrada a las estaciones centrales son de todas las líneas que pasan por ahí
    for (const l of n.lines)
      for (let go = true; go; ) {
        go = false
        n.T.forEach((t, i) => {
          // Vías de taller: no son de ninguna línea (los trenes de línea no entran; se entra manejando)
          if (!t.station || t.yard || l.set.has(i)) return
          for (const j of l.set) if ([n.T[j].a, n.T[j].b].some((x) => x === t.a || x === t.b)) (l.set.add(i), (go = true))
        })
      }
    return n
  }, [trainNet, lines])
  const sim = useMemo(() => {
    const rnd = mulberry(53)
    const trains = []
    const spawn = (ti, d, dir, line) => {
      const tr = { ti, d, dir, v: 0, pause: rnd() * 6, lastStop: -1, line, sub: !!net.T[ti]?.sub, vmax: VMAX[net.lines[line]?.type || 'local'] || 22 }
      resetTrail(tr, net)
      trains.push(tr)
    }
    if (net.lines.length)
      net.lines.forEach((l, li) => {
        const ts = [...l.set]
        const tot = ts.reduce((t, i) => t + net.T[i].total, 0)
        // Subte: seguido (una formación cada ~350 m de línea, entre 4 y 12; 29/12 "el subte nunca viene")
        const n = l.sub ? Math.max(4, Math.min(12, Math.round(tot / 350))) : Math.max(1, Math.min(4, Math.round(tot / 1800)))
        for (let k = 0; k < n; k++) {
          // Un lugar libre: si en esa vía ya hay un tren (otra línea que la comparte), la siguiente vía de la línea
          // o corrido; si no, no lo pone (antes dos trenes nacían encimados y viajaban juntos)
          let placed = false
          for (let m = 0; m < ts.length && !placed; m++) {
            const ti = ts[(Math.floor((k / n) * ts.length) + m) % ts.length]
            const T = net.T[ti]
            for (const d of l.sub ? [0.5, 0.15, 0.85, 0.33, 0.67, 0.05, 0.95, 0.25, 0.75, 0.42, 0.58, 0.1].map((f) => T.total * f) : [T.total / 2, T.total * 0.15, T.total * 0.85]) {
              if (T.total < LEN + 20) break
              if (trains.some((o) => o.ti === ti && Math.abs(o.d - d) < LEN + 60)) continue
              spawn(ti, d, k % 2 ? -1 : 1, li)
              placed = true
              break
            }
          }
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
    // Talleres (30/12, "adentro tienen que entrar y salir trenes de verdad"): un tren de maniobras por taller. Espera
    // en una vía de adentro, sale por la garganta a la vía principal, recorre 300–600 m, pega la vuelta y vuelve a
    // entrar por el mismo camino a una vía del taller (tr.allow / tr.prefer filtran los desvíos en advance)
    {
      const yards = {}
      net.T.forEach((t, i) => {
        if (t.yard && !t.sub) (yards[t.station] ||= []).push(i)
      })
      for (const [pid, ys] of Object.entries(yards)) {
        const dead = ys.filter((i) => !net.T[i].next[0].length || !net.T[i].next[1].length)
        if (!dead.length) continue
        const ti = dead.reduce((a, b) => (net.T[b].total > net.T[a].total ? b : a), dead[Math.floor(rnd() * dead.length)])
        const T = net.T[ti]
        const endB = T.next[1].length ? 0 : 1
        const d = Math.max(2, Math.min(T.total - 2, endB ? T.total - LEN - 4 : LEN + 4))
        spawn(ti, d, endB ? -1 : 1, undefined)
        const tr = trains[trains.length - 1]
        const yset = new Set(ys)
        const all = new Set()
        net.T.forEach((t, i) => {
          if (!t.sub && (!t.yard || t.station === pid)) all.add(i)
        })
        tr.depot = { pid, yset, all, main: new Set([...all].filter((i) => !yset.has(i))), phase: 'wait', run: 0, want: 0, path: [] }
        tr.vmax = 11
        tr.pause = 20 + rnd() * 70
      }
    }
    // Paradas: estaciones de tren a ≤ 26 m de una vía (centrales: además la punta de su andén)
    for (const t of net.T) {
      t.stops = []
      for (const s of stations) {
        // Las estaciones de subte son solo del subte (y las de tren, solo del tren)
        if (!!s.sub !== !!t.sub) continue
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
        if (best) t.stops.push({ d: best.d, central: s.central, id: s.id, xfer: s.xfer, name: s.name || (s.central ? 'Estación Central' : 'Estación') })
      }
    }
    // Línea al aeropuerto: por nombre o porque para en una estación "Aeropuerto"
    // Rápido = saltea estaciones chicas solo si tiene al menos 2 centrales donde parar (si no, para en todas: una línea
    // rápida con una sola central no tendría dónde parar)
    for (const l of net.lines || []) l.express = new Set([...l.set].flatMap((ti) => (net.T[ti]?.stops || []).filter((st) => st.central).map((st) => st.name))).size >= 2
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
    return trainParts(SEC).map((p, i) => ({ key: 'p' + i, p, per: p.per }))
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
      doorStep(tr, k, state.camera.position, doorBeep, 1.45, 1.2)
      if (tr.pause > 0) {
        tr.pause -= k
        tr.v = 0
        continue
      }
      const t = net.T[tr.ti]
      const onLink = tr.li !== undefined && tr.li !== null
      const type = net.lines[tr.line]?.type || 'local'
      let target = tr.vmax
      const D = tr.depot
      if (D) {
        if (D.phase === 'wait') {
          // Sale del taller
          D.phase = 'out'
          D.run = 0
          D.want = 300 + rnd() * 300
          D.path = [tr.ti]
          tr.allow = D.all
          tr.prefer = D.main
        }
        if (!onLink && D.path[D.path.length - 1] !== tr.ti) D.path.push(tr.ti)
        if (D.phase === 'out' && !onLink && !D.yset.has(tr.ti)) {
          D.run += tr.v * k
          // Frena de a poco hasta el punto de la vuelta
          target = Math.min(target, Math.sqrt(2 * DEC * Math.max(0, D.want - D.run)) + 0.05)
          if (D.run >= D.want - 0.5 && tr.v < 0.3) {
            tr.v = 0
            tr.pause = 15 + rnd() * 15
            reverseOnTrack(tr, net, LEN)
            D.phase = 'in'
            tr.allow = new Set([...D.path, ...D.yset])
            tr.prefer = D.yset
            pushTrail(tr, headOf(tr, net))
            tr.secs = sections(tr)
            continue
          }
        }
      }

      // Próxima parada adelante en esta vía
      if (!onLink && !D) {
        for (const st of t.stops) {
          if (type === 'rapido' && net.lines[tr.line]?.express && !st.central && !net.lines[tr.line]?.extra?.includes(st.id)) continue
          const key = tr.ti * 1000 + Math.round(st.d)
          // Estación chica: para con el MEDIO del tren en la estación (el andén lo cubre entero); central: la trompa
          // llega a la punta del andén
          const ahead = (st.d - tr.d) * tr.dir + (st.central ? 0 : LEN / 2)
          if (key === tr.lastStop || ahead < -1 || ahead > 400) continue
          target = Math.min(target, Math.sqrt(2 * DEC * Math.max(0, ahead - 1)) + 0.4)
          if (ahead < 1.2) {
            tr.v = 0
            tr.pause = type === 'rapido' ? 30 : 22
            tr.stopHere = true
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
      // Cruce con tranvía: si hay un tranvía encima, frena 25 m antes
      if (!onLink)
        for (const x of xingsOn(t, xing.list)) {
          if (!xing.tramOn[x.i]) continue
          const ahead = (x.d - tr.d) * tr.dir - 25
          if (ahead > -2 && ahead < 600) target = Math.min(target, Math.sqrt(2 * DEC * Math.max(0, ahead)))
        }
      // Otro tren adelante
      const h = headOf(tr, net)
      const fx = Math.sin(h.ry)
      const fz = Math.cos(h.ry)
      const myI = trains.indexOf(tr)
      for (const o2 of trains) {
        if (o2 === tr || !o2.secs) continue
        for (const sc of o2.secs) {
          const dx = sc.x - h.x
          const dz = sc.z - h.z
          const ahead = dx * fx + dz * fz
          // Encimados (la cabeza dentro del otro tren): espera el de número más alto hasta que se separen
          if (ahead > -SEC / 2 && ahead <= 0 && Math.abs(dx * fz - dz * fx) < 2.5 && Math.abs(sc.y - h.y) < 3 && trains.indexOf(o2) < myI) target = 0
          if (ahead > 0 && ahead < 150 && Math.abs(dx * fz - dz * fx) < 2.5 && Math.abs(sc.y - h.y) < 3) target = Math.min(target, Math.max(0, (ahead - SEC / 2 - 25) * 0.25))
        }
      }
      tr.v = target > tr.v ? Math.min(target, tr.v + ACC * k) : Math.max(target, tr.v - DEC * 3 * k)
      if (tr.v > 0.01) {
        const r = advance(tr, net, tr.v * k, null, rnd)
        if (r === 'end' && D) {
          // Maniobras: en el taller (fondo de la vía) descansa un rato largo; en una punta de la vía principal pega la
          // vuelta y entra
          tr.v = 0
          const inYard = D.yset.has(tr.ti)
          tr.pause = inYard && D.phase === 'in' ? 120 + rnd() * 240 : 15
          reverseOnTrack(tr, net, LEN)
          if (inYard && D.phase === 'in') D.phase = 'wait'
          else {
            D.phase = 'in'
            tr.allow = D.path.length > 1 ? new Set([...D.path, ...D.yset]) : D.all
            tr.prefer = D.yset
          }
        } else if (r === 'end') {
          // Cabecera: espera y vuelve (la cabeza pasa a ser la otra punta del tren)
          tr.v = 0
          tr.pause = 35 + rnd() * 15
          // Fin del recorrido: puertas abiertas, bajan todos (People) y se anuncia (TrainDrive de pasajero)
          tr.endAt = true
          tr.stopHere = true
          reverseOnTrack(tr, net, LEN)
          tr.lastStop = -1
          paceAtTerminal(tr, trains, net, net.lines[tr.line]?.type || 'local', 16)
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
    // Cajas de cada coche (para que los autos no los atraviesen)
    live.trainSecs = trains.flatMap((tr) => (tr.secs || []).map((sc) => ({ x: sc.x, y: sc.y, z: sc.z, ry: sc.ry, w: 2.9, l: SEC })))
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
          if (si === 1 && (per === 'all' || per === 'panto') && tr === trainLive.ridden && trainLive.inside) return
          // Manejando desde la cabina: el coche de adelante por fuera no se dibuja (se ve la cabina por dentro)
          if (si === 0 && per !== 'link' && tr === trainLive.driven && trainLive.cabIn) return
          const mir = partOn(per, si, NSEC, 2)
          if (mir === null) return
          partMatrix(o, s, p, SEC, mir === 1, tr.door || 0, tr.doorWarn && Math.floor(state.clock.elapsedTime * 4) % 2 === 0, tr.doorSide || 0)
          if (p.m === 'livery') m.setColorAt(c, tmp.set(col))
          m.setMatrixAt(c++, o.matrix)
        })
      }
      m.count = c
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
    trainNextPool.update(trains, state.camera.position, state.clock.elapsedTime, (tr) => ({ num: net.lines[tr.line]?.num || 0, label: lineLabel(net.lines[tr.line]), name: trainStops(tr, net).next?.name || '' }))
    trains.forEach((tr, i) => {
      const g = decals.current[i]
      if (!g || !tr.secs) return
      const [front, back, l1, l2, s1, s2, s3, s4, ...planes] = g.children
      const num = net.lines[tr.line]?.num || 0
      const air = isAirLine(net.lines[tr.line])
      // Cerca de la cámara: cartel con la próxima estación (adelante, atrás y arriba de las ventanas de los coches 2 y 4)
      const dyn = tr.__slot != null ? trainNextPool.slots[tr.__slot].mat : null
      for (const m of [front, back]) {
        const want = dyn || signMat(num, air, lineLabel(net.lines[tr.line]))
        if (m.material !== want) m.material = want
      }
      const put = (m, s, x, y, z, rot) => {
        m.position.set(s.x, s.y, s.z)
        m.rotation.set(0, s.ry, 0)
        m.translateX(x)
        m.translateY(y)
        m.translateZ(z)
        m.rotateY(rot)
      }
      const sides = [s1, s2, s3, s4]
      sides.forEach((m, j) => {
        m.visible = !!dyn && !(trainLive.inside && tr === trainLive.ridden && j < 2)
        if (!dyn) return
        m.material = dyn
        const sd = j & 1 ? -1 : 1
        put(m, tr.secs[j < 2 ? 1 : 3], sd * 1.462, 3.78, 4.5, (sd * Math.PI) / 2)
      })
      // Cartel de línea arriba del parabrisas, sobre la trompa inclinada
      put(front, tr.secs[0], 0, 3.96, SEC / 2 + 0.76, 0)
      front.rotateX(-0.507)
      const cabIn = trainLive.cabIn && tr === trainLive.driven
      front.visible = !cabIn
      put(back, tr.secs[NSEC - 1], 0, 3.96, -SEC / 2 - 0.76, Math.PI)
      back.rotateX(-0.507)
      put(l1, tr.secs[2], 1.455, 1.95, 2.0, Math.PI / 2)
      put(l2, tr.secs[2], -1.455, 1.95, 2.0, -Math.PI / 2)
      // Avión a los dos costados de los coches 1, 3 y 5 (mirando hacia adelante del tren)
      planes.forEach((m, j) => {
        m.visible = air && !(cabIn && j < 2)
        if (!air) return
        const si = [0, 2, 4][j >> 1]
        const sd = j & 1 ? -1 : 1
        put(m, tr.secs[si], sd * 1.465, 2.6, si === 2 ? -4.5 : 0, sd * Math.PI / 2)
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
          args={[GEO[p.geo || 'box'], M[p.m] || EXTRA_MATS[p.m], n * perCount(per, NSEC)]}
          castShadow={per === 'all' && p.h > 0.3}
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
          {[0, 1, 2, 3].map((j) => (
            <mesh key={'n' + j} geometry={decalGeo} material={signMat(0)} scale={[2.6, 0.36, 1]} visible={false} raycast={() => null} />
          ))}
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
const trainNextPool = makeNextPool(10)
const signMats = new Map()
const signMat = (num, air, label) => {
  const k = (air ? 'a' : '') + num + ':' + (label || '')
  if (!signMats.has(k)) signMats.set(k, new THREE.MeshBasicMaterial({ map: air ? airportSignTexture(num) : lineSignTexture(num, label || undefined), toneMapped: false }))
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
      // Subte: desde arriba no se elige (está bajo tierra); caminando por la estación sí
      if (tr.sub && o.y > s.y + 9) continue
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
  const cabRef = useRef(null)
  // En cada estación suben y bajan pasajeros (paxSeed cambia quién va sentado; el asiento del usuario queda libre)
  const [paxSeed, setPaxSeed] = useState(0)
  const mineRef = useRef(null)
  const roomParts = useMemo(() => (train?.sub ? subteInteriorParts : trainInteriorParts)(SEC, paxSeed, mineRef.current), [paxSeed, train])
  const riderR = useRef(null)
  if (!riderR.current) riderR.current = riderStart(roomParts, train?.sub ? SUBTE_EYE : TRAIN_EYE)
  const cabParts = useMemo(() => trainCabParts(SEC), [])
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
      trainLive.cabIn = false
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

  // Bajarse (30/12 "que no sea a lo bestia"): de pasajero, con el vehículo en marcha o las puertas cerradas, te bajás en
  // la próxima parada (cuando abre las puertas); manejando, solo detenido
  useEffect(() => {
    trainLive.ctl.requestExit = () => {
      const C = trainLive.ctl
      const rider = C.mode === 'pasajero'
      const v = Math.abs(train.v || 0)
      if (v < 0.05 && (!rider || (train.door || 0) > 0.5)) return onExit()
      C.wantExit = rider
      C.ann = rider ? 'Te bajás en la próxima parada (cuando se abran las puertas)' : 'Frená para bajarte'
      C.annT = performance.now()
    }
    return () => {
      if (trainLive.ctl) trainLive.ctl.requestExit = null
    }
  }, [train, onExit])

  useEffect(() => {
    const down = (e) => {
      if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA') return
      if (e.key === 'Escape' || e.code === 'KeyB') return trainLive.ctl.requestExit ? trainLive.ctl.requestExit() : onExit()
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        trainHorn()
      }
      if (e.code === 'KeyC') view.current = view.current === 'adentro' ? 'afuera' : 'adentro'
      if (e.code === 'KeyP') trainLive.ctl.mode = trainLive.ctl.mode === 'pasajero' ? 'manejar' : 'pasajero'
      const rider = trainLive.ctl.mode === 'pasajero'
      if (rider && (e.code === 'Enter' || e.code === 'KeyE')) riderR.current.act = true
      if (rider && e.code === 'KeyT') riderR.current.buy = true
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
    // Anuncios
    {
      const A = ann.current
      const { next, here } = trainStops(train, net)
      C.nextName = next?.name || ''
      // (plano de la línea en la pared) última estación por la que pasó y la línea
      if (here?.name) C.lastName = here.name
      C.lineId = net.lines[train.line]?.id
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
        if (rider) {
          const R = riderR.current
          const st = R.seat != null ? roomParts.walk.seats[R.seat] : null
          mineRef.current = st ? { x: st.x, z: st.z } : null
          setTimeout(() => setPaxSeed((v) => v + 1), 4000)
        }
        A.next = here.name
        // Combinación: "Combinación con línea N" (otras líneas de tren a ≤ 260 m, p.xfer)
        say((/^estaci[oó]n\b/i.test(here.name) ? `${here.name}.` : `Estación ${here.name}.`) + xferText(here.xfer))
      } else if (!here && next && next.name !== A.next && Math.abs(train.v) > 2 && !train.endAt) {
        A.next = next.name
        A.here = null
        A.arr = null
        say(`Próxima estación: ${next.name}.` + xferText(next.xfer))
      } else if (!here && next && next.name !== A.arr && next.ahead < 260 && next.ahead > 40 && !train.endAt) {
        // Llegando (30/12): "Llegando a X. Combinación con…" antes de frenar en el andén
        A.arr = next.name
        say(`Llegando a ${/^estaci[oó]n\b/i.test(next.name) ? '' : 'estación '}${next.name}.` + xferText(next.xfer))
      }
      if (rider && trainLive.ctl.wantExit && Math.abs(train.v || 0) < 0.05 && (train.door || 0) > 0.6) {
        trainLive.ctl.wantExit = false
        return onExit()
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
      // Butaca del maquinista, mirando por el parabrisas
      px = s0.x + fz * TRAIN_CAB_EYE.x + fx * TRAIN_CAB_EYE.z
      py = s0.y + TRAIN_CAB_EYE.y
      pz = s0.z - fx * TRAIN_CAB_EYE.x + fz * TRAIN_CAB_EYE.z
      lx = px + fx * 30
      ly = py - 1.3
      lz = pz + fz * 30
    } else if (view.current === 'adentro') {
      // Sentado en el asiento de la ventana (adentro del coche, ojos a la altura de la ventana): mira adelante o al
      // costado con ← →
      // Sentado o caminando por el coche (riderStep); en una puerta, detenido, se baja
      const E = riderStep(riderR.current, roomParts, K, k, Math.abs(train.v) < 0.05 && ((train.door || 0) > 0.5 || train.endAt))
      C.hint = riderR.current.hint
      if (E.exit) return onExit()
      const a = s0.ry + E.yaw
      px = s0.x + fz * E.x + fx * E.z
      py = s0.y + E.y
      pz = s0.z - fx * E.x + fz * E.z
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
    trainLive.cabIn = !rider && view.current === 'adentro'
    const cg = cabRef.current
    if (cg) {
      cg.visible = trainLive.cabIn
      const c0 = train.secs?.[0]
      if (c0) {
        cg.position.set(c0.x, c0.y, c0.z)
        cg.rotation.set(0, c0.ry, 0)
        cg.updateMatrixWorld()
      }
    }
  })
  return (
    <>
      <RailRoom ref={inner} parts={roomParts} light={[0, TRAIN_FLOOR + 2.1, 0]} screens={trainScreens} text={trainNext} door={(sd) => (train.doorSide && sd && sd !== train.doorSide ? 0 : train.door)}>
        <LineMap positions={TRAIN_MAPS} width={1.9} state={trainMapState} />
        <LineMap positions={TRAIN_END_MAPS} width={0.88} state={trainMapState} />
      </RailRoom>
      <RailRoom ref={cabRef} parts={cabParts} light={[0, 3.8, SEC / 2 - 0.8]} />
    </>
  )
}
const trainScreens = [
  { position: [0, TRAIN_FLOOR + 2.2, SEC / 2 - 0.27], rotation: [0, Math.PI, 0], width: 0.95 },
  { position: [0, TRAIN_FLOOR + 2.2, -SEC / 2 + 0.27], rotation: [0, 0, 0], width: 0.95 },
]
const trainNext = () => trainLive.ctl.nextName
// Planos de la línea junto a cada puerta, a los dos costados (mirando adentro)
// (franja de pared sobre las ventanas, de wy1 3,51 al techo F + 2,45; la cara de adentro está en 1,355)
const TRAIN_MAPS = [-1, 1].flatMap((sx) => [-SEC / 2 + 3, -2.4, 2.4, SEC / 2 - 3].map((z) => [sx * 1.33, TRAIN_FLOOR + 2.17, z, sx > 0 ? -Math.PI / 2 : Math.PI / 2]))
// y en las paredes del fondo, a los costados de la puerta de intercomunicación (se ven mirando hacia adelante)
const TRAIN_END_MAPS = [-0.95, 0.95].flatMap((x) => [[x, TRAIN_FLOOR + 1.85, (SEC - 0.4) / 2 - 0.05, Math.PI], [x, TRAIN_FLOOR + 1.85, -(SEC - 0.4) / 2 + 0.05, 0]])
const trainMapState = () => ({ id: trainLive.ctl.lineId, next: trainLive.ctl.nextName, last: trainLive.ctl.lastName })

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
            {L.sub ? 'Subte' : 'Tren'} {lineLabel(L)}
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
              <div>Vas de pasajero{c.hint ? ' · ' : ''}<b className="text-sky-300">{c.hint}</b></div>
              <div className="text-white/55">W caminar · A/D girar · Enter sentarte o bajar en la puerta · C cámara · P manejar · Esc bajarse</div>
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
        <button onClick={() => (trainLive.ctl.requestExit ? trainLive.ctl.requestExit() : onExit())} className="rounded-full bg-white/15 px-3 py-1 text-sm hover:bg-white/25">
          Bajarse
        </button>
      </div>
    </>
  )
}
