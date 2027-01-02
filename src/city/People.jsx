import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { PATH_W, SIDEWALK_H, WATER_Y } from './constants'
import { heightAt } from './model'
import { placeFrame } from './layout'
import { mulberry32 } from './random'
import { live } from './Traffic'
import { tramLive } from './Trams'
import { trainLive } from './Trains'

// ---------- Gente caminando ----------
// Red para caminar: veredas (a los dos lados de cada calle), puentes (peatonales por el medio), senderos y plazas.
// crowd.people = la gente (posición actual); crowd.me = la persona que maneja el usuario (si tiene una elegida).
export const crowd = { people: [], me: null, hidden: null }
if (import.meta.env.DEV && typeof window !== 'undefined') window.__crowd = crowd

const SW = 3 // ancho de vereda transitable

function offsetLine(pts, off, dy) {
  const out = []
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)]
    const b = pts[Math.min(pts.length - 1, i + 1)]
    const dx = b.x - a.x
    const dz = b.z - a.z
    const l = Math.hypot(dx, dz) || 1
    out.push({ x: pts[i].x - (dz / l) * off, y: (pts[i].y ?? 0) + dy, z: pts[i].z + (dx / l) * off })
  }
  return out
}

export function buildWalkNet(doc, layout) {
  const lines = [] // recorridos de la gente: { pts:[{x,y,z}], kind }
  const lowSegs = [] // calzadas de bajo nivel (piso para quien camina uno mismo)
  const bands = [] // dónde se puede pisar: { a, b, half, kind }
  const areas = [] // plazas: { x, z, w, d, ry, y }
  const terr = doc.terrain
  const gy = (x, z) => Math.max(WATER_Y + 0.1, heightAt(terr, x, z))
  for (const r of layout.roads || []) {
    if (r.pts.length < 2) continue
    // Puente con veredas: la gente camina por los costados (también en puentes de tranvía o tren)
    if (r.foot) {
      for (const s of [-1, 1]) {
        const pts = offsetLine(r.pts, s * ((r.half || 6) + 1.3), 0.2)
        lines.push({ pts, kind: 'puente' })
        for (let i = 0; i < pts.length - 1; i++) bands.push({ a: pts[i], b: pts[i + 1], half: 1.25, sw: 0, bridge: true, path: true })
      }
      if (r.rail) continue
    }
    if (r.rail) continue
    const half = r.half || 6
    for (let i = 0; i < r.pts.length - 1; i++) bands.push({ a: r.pts[i], b: r.pts[i + 1], half, sw: r.bridge ? 0.3 : SW, bridge: r.bridge })
    if (r.kind === 'autopista' || r.kind === 'autovia') continue
    if (r.kind === 'peatonal') {
      lines.push({ pts: r.pts.map((p) => ({ x: p.x, y: p.y + 0.05, z: p.z })), kind: 'puente' })
      continue
    }
    // Sin sentido para caminar: puentes y elevadas de autos sin vereda (se iba por los carriles), anillos de rotonda
    // (la vereda de la isla) y calles en trinchera (bajo nivel)
    if (r.foot || r.bridge || r.ring || r.hidden) continue
    const sunk = r.pts.some((p) => p.y < gy(p.x, p.z) - 2.5)
    if (sunk) {
      // La calzada del bajo nivel sí es piso para quien camina uno mismo (al bajarse del auto ahí no salta arriba)
      for (let i = 0; i < r.pts.length - 1; i++) lowSegs.push({ a: r.pts[i], b: r.pts[i + 1], half: half + 0.5 })
      continue
    }
    for (const s of [-1, 1]) lines.push({ pts: offsetLine(r.pts, s * (half + 1.4), SIDEWALK_H), kind: 'vereda' })
  }
  // Veredas que caen sobre la calzada de otra calle (calles paralelas pegadas): la gente iría por el asfalto
  {
    const G = 32
    const grid = new Map()
    for (const r of layout.roads || []) {
      if (r.rail || r.hidden || r.kind === 'peatonal') continue
      for (let i = 0; i < r.pts.length - 1; i++) {
        const A = r.pts[i]
        const B = r.pts[i + 1]
        const h = r.half || 6
        for (let gx = Math.floor((Math.min(A.x, B.x) - h) / G); gx <= Math.floor((Math.max(A.x, B.x) + h) / G); gx++)
          for (let gz = Math.floor((Math.min(A.z, B.z) - h) / G); gz <= Math.floor((Math.max(A.z, B.z) + h) / G); gz++) {
            const k = gx * 100003 + gz
            if (!grid.has(k)) grid.set(k, [])
            grid.get(k).push({ A, B, h })
          }
      }
    }
    const onRoad = (q) => {
      for (const s of grid.get(Math.floor(q.x / G) * 100003 + Math.floor(q.z / G)) || []) {
        const dx = s.B.x - s.A.x
        const dz = s.B.z - s.A.z
        const t = Math.max(0, Math.min(1, ((q.x - s.A.x) * dx + (q.z - s.A.z) * dz) / (dx * dx + dz * dz || 1)))
        if (Math.hypot(s.A.x + dx * t - q.x, s.A.z + dz * t - q.z) < s.h - 0.5 && Math.abs(s.A.y + (s.B.y - s.A.y) * t - q.y) < 2) return true
      }
      return false
    }
    for (let i = lines.length - 1; i >= 0; i--) {
      const l = lines[i]
      if (l.kind !== 'vereda') continue
      const a = l.pts[0]
      const b = l.pts[l.pts.length - 1]
      const at = (t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t })
      if ([0.3, 0.5, 0.7].filter((t) => onRoad(at(t))).length >= 2) lines.splice(i, 1)
    }
  }
  // Sendas que salen de las paradas en el medio de la calle (andén ↔ vereda)
  for (const pts of layout.walkLinks || []) lines.push({ pts, kind: 'senda' })
  // Cebras de las esquinas y de los semáforos a mitad de cuadra: por acá se cruza la calle
  for (const pts of layout.crossWalks || []) lines.push({ pts, kind: 'cebra' })
  // Por la autopista/autovía no se camina (30/12 captura 14:22 "personas caminando en el medio de la autopista"): las
  // veredas y cebras de una calle que llega a la autopista seguían por los carriles. Todo recorrido (salvo puentes) se
  // corta donde pisa su calzada (±2 m de altura; un puente por arriba no cuenta)
  {
    const G = 32
    const grid = new Map()
    for (const r of layout.roads || []) {
      if ((r.kind !== 'autopista' && r.kind !== 'autovia') || r.hidden) continue
      for (let i = 0; i < r.pts.length - 1; i++) {
        const A = r.pts[i], B = r.pts[i + 1], h = r.half || 12
        for (let gx = Math.floor((Math.min(A.x, B.x) - h) / G); gx <= Math.floor((Math.max(A.x, B.x) + h) / G); gx++)
          for (let gz = Math.floor((Math.min(A.z, B.z) - h) / G); gz <= Math.floor((Math.max(A.z, B.z) + h) / G); gz++) {
            const k = gx * 100003 + gz
            if (!grid.has(k)) grid.set(k, [])
            grid.get(k).push({ A, B, h })
          }
      }
    }
    if (grid.size) {
      const onHwy = (q) => {
        for (const sg of grid.get(Math.floor(q.x / G) * 100003 + Math.floor(q.z / G)) || []) {
          const dx = sg.B.x - sg.A.x, dz = sg.B.z - sg.A.z
          const t = Math.max(0, Math.min(1, ((q.x - sg.A.x) * dx + (q.z - sg.A.z) * dz) / (dx * dx + dz * dz || 1)))
          if (Math.hypot(sg.A.x + dx * t - q.x, sg.A.z + dz * t - q.z) < sg.h - 0.3 && Math.abs(sg.A.y + (sg.B.y - sg.A.y) * t - q.y) < 2) return true
        }
        return false
      }
      for (let i = lines.length - 1; i >= 0; i--) {
        const l = lines[i]
        if (l.kind === 'puente') continue
        // Descarte rápido: ningún punto (cada ~16 m) cae en una celda con autopista
        let near = false
        for (let k = 0; k < l.pts.length && !near; k++) {
          const q = l.pts[k], o = l.pts[k - 1] || q
          const n = Math.max(1, Math.ceil(Math.hypot(q.x - o.x, q.z - o.z) / 16))
          for (let j = 0; j <= n && !near; j++) near = grid.has(Math.floor((o.x + ((q.x - o.x) * j) / n) / G) * 100003 + Math.floor((o.z + ((q.z - o.z) * j) / n) / G))
        }
        if (!near) continue
        const P = []
        l.pts.forEach((q, k) => {
          if (k) {
            const o = l.pts[k - 1]
            const n = Math.ceil(Math.hypot(q.x - o.x, q.z - o.z) / 2)
            for (let j = 1; j < n; j++) P.push({ x: o.x + ((q.x - o.x) * j) / n, y: o.y + ((q.y - o.y) * j) / n, z: o.z + ((q.z - o.z) * j) / n })
          }
          P.push(q)
        })
        const bad = P.map(onHwy)
        if (!bad.some(Boolean)) continue
        lines.splice(i, 1)
        let run = []
        P.forEach((q, k) => {
          if (bad[k]) {
            if (run.length > 1) lines.push({ ...l, pts: run })
            run = []
          } else run.push(q)
        })
        if (run.length > 1) lines.push({ ...l, pts: run })
      }
    }
  }
  // Sobre el hueco de un bajo nivel no se camina (28/12 "uno caminando flotando por el bajo nivel del tram"): las
  // veredas de la calle que cruza por arriba seguían por afuera de la baranda, en el aire. Se cortan ahí.
  {
    const cuts = layout.cuts || []
    if (cuts.length) {
      const inCut = (q) =>
        q.y > gy(q.x, q.z) - 1.5 &&
        cuts.some((c) => {
          const dx = q.x - c.x
          const dz = q.z - c.z
          if (Math.abs(dx) > c.w + c.d || Math.abs(dz) > c.w + c.d) return false
          const co = Math.cos(c.ry || 0)
          const si = Math.sin(c.ry || 0)
          return Math.abs(dx * co - dz * si) < c.w / 2 - 0.3 && Math.abs(dx * si + dz * co) < c.d / 2 - 0.3
        })
      for (let i = lines.length - 1; i >= 0; i--) {
        const l = lines[i]
        if (l.kind === 'puente') continue
        // Densificado a 2 m para no saltar el hueco entre dos puntos
        const P = []
        l.pts.forEach((q, k) => {
          if (k) {
            const o = l.pts[k - 1]
            const n = Math.ceil(Math.hypot(q.x - o.x, q.z - o.z) / 2)
            for (let j = 1; j < n; j++) P.push({ x: o.x + ((q.x - o.x) * j) / n, y: o.y + ((q.y - o.y) * j) / n, z: o.z + ((q.z - o.z) * j) / n })
          }
          P.push(q)
        })
        const bad = P.map(inCut)
        if (!bad.some(Boolean)) continue
        lines.splice(i, 1)
        let run = []
        P.forEach((q, k) => {
          if (bad[k]) {
            if (run.length > 1) lines.push({ ...l, pts: run })
            run = []
          } else run.push(q)
        })
        if (run.length > 1) lines.push({ ...l, pts: run })
      }
    }
  }
  for (const [qid, q] of Object.entries(doc.places || {})) {
    if (q.type === 'sendero') {
      let pts = q.pts?.length > 1 ? q.pts : null
      if (!pts) {
        const T = placeFrame(q)
        pts = [T.W(0, -(q.d || 2) / 2), T.W(0, (q.d || 2) / 2)]
      }
      // Cada ~4 m un punto, apoyado en el terreno
      const dense = []
      for (let i = 0; i < pts.length - 1; i++) {
        const A = pts[i]
        const B = pts[i + 1]
        const n = Math.max(1, Math.ceil(Math.hypot(B.x - A.x, B.z - A.z) / 4))
        for (let k = 0; k < n; k++) {
          const x = A.x + ((B.x - A.x) * k) / n
          const z = A.z + ((B.z - A.z) * k) / n
          dense.push({ x, z, y: gy(x, z) + 0.08 })
        }
      }
      const E = pts[pts.length - 1]
      dense.push({ x: E.x, z: E.z, y: gy(E.x, E.z) + 0.08 })
      const hw = (PATH_W[q.variant || 'austro'] || 3) / 2
      // Sendero bajo nivel: el recorrido con sus alturas (layout.lowPaths) y es piso de trinchera (el terreno de arriba
      // no cuenta)
      const lp = layout?.lowPaths?.[qid]
      if (lp) {
        lines.push({ pts: lp.pts, kind: 'sendero' })
        for (let i = 0; i < lp.pts.length - 1; i++) {
          bands.push({ a: lp.pts[i], b: lp.pts[i + 1], half: hw, sw: 0.2, path: true })
          lowSegs.push({ a: lp.pts[i], b: lp.pts[i + 1], half: hw })
        }
        continue
      }
      lines.push({ pts: dense, kind: 'sendero' })
      for (let i = 0; i < dense.length - 1; i++) bands.push({ a: dense[i], b: dense[i + 1], half: hw, sw: 0.2, path: true })
    } else if (q.type === 'parque' && q.w && q.d) {
      const paved = q.variant === 'praga' || q.variant === 'pragaAmueblada'
      areas.push({ x: q.x, z: q.z, w: q.w, d: q.d, ry: q.ry || 0, y: paved ? (q.y || 0) + 0.3 : null })
    }
  }
  // Zonas con gente propia (cárcel: presos y guardias con uniforme): cantidad y ropa fijas
  for (const a of layout.crowdAreas || []) areas.push({ ...a, ry: a.ry || 0 })
  // Pisos empedrados (plazas Praga, patios): se camina por arriba
  const floors = (layout.paved || []).filter((b) => !b.tunnel).map((b) => ({ x: b.x, z: b.z, w: b.w, d: b.d, ry: b.ry || 0, y: b.y + b.h, paved: true }))
  // Pisos de adentro de locales (layout.walkFloors: salón de Malá Argenta…)
  for (const f of layout.walkFloors || []) floors.push({ ...f, ry: f.ry || 0 })
  // Lo que no se puede atravesar (paredes, edificios, fuentes…), en grilla de 16 m
  const block = new Map()
  // (2/1) También lo bajo que se pisa (andenes, cordones anchos, escalones, zócalos, canteros: ≥ 8 cm de alto y ≥ 40 cm
  // de ancho, sin inclinar): si el borde está a ≤ un paso es piso y se sube; si es más alto, frena. Antes solo contaba
  // lo de más de 0,6 m → los pies quedaban debajo del andén y lo de 0,45–0,6 m se atravesaba. Columnas y bolardos
  // redondos (cyls) como su cuadrado.
  const cyl = (layout.cyls || []).filter((c) => c.r >= 0.1 && c.h > 0.3 && !c.rx).map((c) => ({ x: c.x, y: c.y, z: c.z, w: c.r * 1.8, d: c.r * 1.8, h: c.h, ry: 0 }))
  const solid = [...(layout.towers || []), ...(layout.shops || []), ...(layout.houses || []), ...(layout.boxes || []), ...(layout.subBoxes || []), ...cyl]
  for (const b of solid) {
    if (!b || !(b.w > 0) || !(b.d > 0)) continue
    if (!(b.h > 0.6) && !(b.h >= 0.08 && Math.min(b.w, b.d) >= 0.4 && !b.rx)) continue
    const r = Math.hypot(b.w, b.d) / 2
    if (r > 400) continue
    for (let i = Math.floor((b.x - r) / 16); i <= Math.floor((b.x + r) / 16); i++)
      for (let j = Math.floor((b.z - r) / 16); j <= Math.floor((b.z + r) / 16); j++) {
        const k = i * 100003 + j
        let c = block.get(k)
        if (!c) block.set(k, (c = []))
        c.push(b)
      }
  }
  // Destinos de verdad (29/12): locales (puerta = frente del lugar), paradas/estaciones (medio del andén), plazas y
  // una muestra de casas/edificios (casa de cada uno). People los proyecta a la línea más cercana.
  const SHOPS = new Set(['mala', 'restaurante', 'bar', 'disco', 'kiosco', 'farmacia', 'peluqueria', 'supermercado', 'shopping', 'banco', 'cajero', 'cine', 'teatro', 'hotel', 'salud', 'concesionaria', 'servicio', 'comisaria', 'puesto'])
  const dests = []
  for (const h of layout?.hits || []) {
    const p = doc.places?.[h.id]
    if (!p) continue
    const kind = SHOPS.has(p.type) ? 'shop' : p.type === 'tren' || p.type === 'tranvia' ? 'stop' : p.type === 'parque' ? 'park' : null
    if (!kind) continue
    const c = kind === 'stop' ? layout.platCenter?.[h.id] || h : h
    const f = kind === 'shop' ? (h.d || 0) / 2 + 1.5 : 0
    dests.push({ kind, id: h.id, x: c.x + Math.sin(h.ry || 0) * f, z: c.z + Math.cos(h.ry || 0) * f })
  }
  const homes = [...(layout?.houses || []), ...(layout?.towers || [])]
  const hs = Math.max(1, Math.floor(homes.length / 700))
  for (let i = 0; i < homes.length; i += hs) dests.push({ kind: 'home', x: homes[i].x, z: homes[i].z })
  return { lines, bands, areas, floors, block, gy, low: lowSegs, dens: layout?.densAt, dests, holes: layout.walkHoles || [], seats: layout?.seats || [] }
}

const inRect = (a, x, z, m = 0) => {
  const dx = x - a.x
  const dz = z - a.z
  const c = Math.cos(a.ry || 0)
  const s = Math.sin(a.ry || 0)
  return Math.abs(dx * c - dz * s) < a.w / 2 + m && Math.abs(dx * s + dz * c) < a.d / 2 + m
}

// Caminando uno mismo: a todos lados en tierra firme (plazas, pasto, patios), menos atravesar paredes ni meterse al agua
export function walkFree(net, x, z, fromY) {
  if (!net) return null
  let y = walkAt(net, x, z)
  for (const f of net.floors || []) if (inRect(f, x, z) && (y == null || f.y > y) && f.y - (fromY ?? f.y) < 0.8) y = f.y
  if (y == null) {
    const g = net.gy(x, z)
    if (g <= WATER_Y + 0.15) return null
    y = g + 0.02
  }
  const c = net.block?.get(Math.floor(x / 16) * 100003 + Math.floor(z / 16))
  if (c) for (const b of c) if (b.y < y + 1.6 && b.y + b.h > y + 0.45 && inRect(b, x, z, 0.25)) return null
  return y
}

// Para saltar y subirse a cosas: piso más alto en (x,z) que no pase de y + paso (red de caminar, pisos, terreno o el
// techo de una caja/edificio); null si ahí hay algo que choca a la altura del cuerpo (de y + 0,45 a y + 1,6)
// land = cayendo (2/1/2027, captura x25): lo que está al costado no frena, se aterriza en lo más alto de abajo (antes,
// pegado al borde de un andén daba null y la persona caía sin fin)
export function standOn(net, x, z, y, step = 0.5, land = false) {
  if (!net) return null
  // Hueco de una boca de subte: ahí no hay vereda ni terreno, solo los escalones
  const hole = (net.holes || []).some((h) => inRect(h, x, z) && y < h.y1)
  let best = hole ? null : walkAt(net, x, z, y + step)
  // En el hueco tampoco cuenta el empedrado de una plaza (29/12: la boca en una plaza no dejaba bajar)
  for (const f of net.floors || []) if (!(hole && f.paved) && inRect(f, x, z) && f.y <= y + step && (best == null || f.y > best)) best = f.y
  // Calzada de bajo nivel (trinchera): piso real abajo del terreno
  let lowHit = false
  for (const s of net.low || []) {
    const dx = s.b.x - s.a.x
    const dz = s.b.z - s.a.z
    if (Math.abs(x - s.a.x) > 60 && Math.abs(x - s.b.x) > 60) continue
    const l2 = dx * dx + dz * dz || 1
    const t = Math.max(0, Math.min(1, ((x - s.a.x) * dx + (z - s.a.z) * dz) / l2))
    if (Math.hypot(x - s.a.x - dx * t, z - s.a.z - dz * t) > s.half) continue
    const cy = s.a.y + (s.b.y - s.a.y) * t + 0.05
    lowHit = true
    if (cy <= y + step && (best == null || cy > best)) best = cy
  }
  // El terreno también cuenta cuando lo de abajo es un piso enterrado (pasillo del subte): antes, caminando por
  // encima de un pasillo fuera de la vereda, la persona "pisaba" el piso del pasillo y caía 7 m (29/12)
  if (best != null && !hole && !lowHit) {
    const g = net.gy(x, z)
    if (g > WATER_Y + 0.15 && g <= y + step + 0.6 && g + 0.02 > best) best = g + 0.02
  }
  if (best == null && !hole) {
    const g = net.gy(x, z)
    // En la trinchera el terreno de arriba no es piso (antes la persona aparecía arriba de golpe)
    if (g > WATER_Y + 0.15 && (g <= y + step + 0.6 || !(net.low || []).length)) best = g + 0.02
  }
  const c = net.block?.get(Math.floor(x / 16) * 100003 + Math.floor(z / 16))
  if (c)
    for (const b of c) {
      if (!inRect(b, x, z, 0.25)) continue
      const top = b.y + b.h
      if (top <= y + step) {
        if (inRect(b, x, z, 0) && (best == null || top > best)) best = top
        continue
      }
      if (!land && b.y < y + 1.6 && top > y + 0.45) return null
    }
  return best
}

// Dónde puede pisar una persona en (x,z): devuelve la altura del piso o null
export function walkAt(net, x, z, limit = Infinity) {
  if (!net) return null
  let best = null
  for (const s of net.bands) {
    const dx = s.b.x - s.a.x
    const dz = s.b.z - s.a.z
    const l2 = dx * dx + dz * dz || 1
    const t = Math.max(0, Math.min(1, ((x - s.a.x) * dx + (z - s.a.z) * dz) / l2))
    const d = Math.hypot(x - (s.a.x + dx * t), z - (s.a.z + dz * t))
    if (d > s.half + s.sw - 0.3) continue
    const y = s.a.y + (s.b.y - s.a.y) * t + (!s.path && !s.bridge && d > s.half ? SIDEWALK_H : 0)
    // Si hay varias (puente sobre una calle), la más alta cercana: se queda en el puente (con limit: la más alta que
    // no pase de ahí = por debajo del puente sigue abajo)
    if (y <= limit && (!best || y > best.y)) best = { y }
  }
  for (const a of net.areas) {
    const dx = x - a.x
    const dz = z - a.z
    const c = Math.cos(a.ry)
    const s = Math.sin(a.ry)
    if (Math.abs(dx * c - dz * s) < a.w / 2 - 0.3 && Math.abs(dx * s + dz * c) < a.d / 2 - 0.3) {
      const y = a.y ?? net.gy(x, z) + 0.05
      if (y <= limit && (!best || y > best.y)) best = { y }
    }
  }
  return best ? best.y : null
}

const COATS = ['#2b2f3a', '#3b5a7a', '#8a4b6b', '#5e3a24', '#6b1420', '#2f4f3a', '#c9a24a', '#e8e2d6', '#1c1c1c', '#7a5a8a', '#b03a2e', '#4a6a8a']
const PANTS = ['#1f2a33', '#2b2f3a', '#3a3a3a', '#5a4a3a', '#1c1c1c', '#2f3b55']
const SKIN = ['#f1c9a5', '#e0b48f', '#c68a5e', '#8d5a3b', '#f6d5b8', '#d9a47c', '#5e3a26']
const HAIR = ['#1b1512', '#2e2119', '#4a3222', '#6b4a2e', '#a07a4a', '#d8c08a', '#8a8580', '#c9c5bf', '#7a2e1a']
const SHOES = ['#1c1c1c', '#2b2420', '#4a3426', '#e8e6e0', '#3a3f48', '#6b2a20']
// Cuerpo humano en piezas (1 m = 1): torso (lathe, aplastado adelante/atrás), cabeza + cuello, pelo, pierna con
// origen en la cadera, zapato en el mismo marco, brazo con origen en el hombro y mano en su punta
function personGeos() {
  const prof = [[0.001, 0], [0.165, 0.0], [0.172, 0.09], [0.152, 0.24], [0.168, 0.38], [0.19, 0.5], [0.185, 0.56], [0.12, 0.6], [0.05, 0.62], [0.001, 0.625]]
  const body = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 14).scale(1, 1, 0.62)
  const skull = new THREE.SphereGeometry(1, 14, 10).scale(0.092, 0.115, 0.105)
  const neck = new THREE.CylinderGeometry(0.048, 0.055, 0.14, 8).translate(0, -0.13, -0.005)
  const nose = new THREE.BoxGeometry(0.025, 0.04, 0.03).translate(0, -0.01, 0.103)
  const head = mergeGeometries([skull.toNonIndexed(), neck.toNonIndexed(), nose.toNonIndexed()])
  const hair = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56).scale(0.1, 0.122, 0.114).translate(0, 0.012, -0.012)
  const leg = new THREE.CylinderGeometry(0.078, 0.05, 0.86, 9).translate(0, -0.43, 0)
  const shoe = new THREE.BoxGeometry(0.105, 0.075, 0.27).translate(0, -0.86 - 0.0, 0.05)
  const arm = new THREE.CylinderGeometry(0.052, 0.042, 0.58, 8).translate(0, -0.29, 0)
  const hand = new THREE.SphereGeometry(1, 8, 6).scale(0.04, 0.065, 0.03).translate(0, -0.63, 0)
  const pick = new THREE.CylinderGeometry(0.75, 0.75, 2.4, 8)
  return { body, head, hair, leg, shoe, arm, hand, pick }
}

// La persona más cercana al rayo del mouse (tolerante: caminan y son chicas). Devuelve { p, t } o null
export function personAt(ray, maxT = Infinity) {
  const o = ray.origin
  const dv = ray.direction
  let best = null
  for (const p of crowd.people) {
    if (p === crowd.hidden || p.ride || p.inside) continue
    const vx = p.x - o.x
    const vy = p.y + 1 - o.y
    const vz = p.z - o.z
    const t = vx * dv.x + vy * dv.y + vz * dv.z
    if (t < 0 || t > maxT + 3) continue
    const d = Math.hypot(vx - dv.x * t, vy - dv.y * t, vz - dv.z * t)
    if (d < Math.max(1.6, t * 0.025) && (!best || t < best.t)) best = { p, t }
  }
  return best
}

// Punto de una línea a una distancia s desde el principio
// Gente donde se mira (30/12 "casi no hay gente caminando"): la ciudad tiene ~500 personas para decenas de km de
// veredas → cerca de la cámara quedaban pocas. Cada 0,4 s, hasta 6 que caminan a > 900 m de la cámara (sin viajar,
// esperar ni ir a una puerta) se mudan a un punto de vereda/sendero a 140–480 m (grilla de 64 m de puntos de las
// líneas, armada una vez). Misma cantidad de gente: mismo costo.
function recycleNear(sim, cam) {
  const { lines, people, rnd } = sim
  if (!sim.lgrid) {
    const G = new Map()
    lines.forEach((l, li) => {
      if (l.kind === 'cebra') return
      for (let s = 0; s < l.len; s += 24) {
        const q = along(l, s)
        const k = Math.floor(q.x / 64) * 100003 + Math.floor(q.z / 64)
        if (!G.has(k)) G.set(k, [])
        G.get(k).push(li, s)
      }
    })
    sim.lgrid = G
    sim.rcI = 0
  }
  // Celdas cercanas (se rehacen si la cámara se movió > 60 m)
  if (!sim.rcCam || Math.hypot(cam.x - sim.rcCam.x, cam.z - sim.rcCam.z) > 60) {
    sim.rcCam = { x: cam.x, z: cam.z }
    const near = []
    const cx = Math.floor(cam.x / 64), cz = Math.floor(cam.z / 64)
    for (let gx = cx - 8; gx <= cx + 8; gx++)
      for (let gz = cz - 8; gz <= cz + 8; gz++) {
        const c = sim.lgrid.get(gx * 100003 + gz)
        if (c) near.push(c)
      }
    sim.rcNear = near
  }
  if (!sim.rcNear.length || cam.y > 900) return
  // (2/1/2027, captura x33 "casi no hay personas en la ciudad y en la cárcel miles"): sin tope, quedándose un rato en
  // un lugar se mudaba TODA la ciudad ahí. Ahora solo se traen mientras cerca (< 480 m) haya menos de 110 caminando.
  let near = 0
  for (const q of people) if (q.mode === 'line' && q.x !== undefined && Math.abs(q.x - cam.x) < 480 && Math.abs(q.z - cam.z) < 480) near++
  if (near >= 110) return
  let moved = 0
  for (let n = 0; n < 60 && moved < 6; n++) {
    const p = people[(sim.rcI = (sim.rcI + 1) % people.length)]
    if (!p || p.lead || p.mode !== 'line' || p.ride || p.go || p.waitUntil || p.inside || p === crowd.hidden || p.x === undefined) continue
    if (Math.hypot(p.x - cam.x, p.z - cam.z) < 900) continue
    const c = sim.rcNear[Math.floor(rnd() * sim.rcNear.length)]
    const j = Math.floor(rnd() * (c.length / 2)) * 2
    const li = c[j], s = c[j + 1] + rnd() * 20
    const q = along(lines[li], Math.min(s, lines[li].len))
    const dd = Math.hypot(q.x - cam.x, q.z - cam.z)
    if (dd < 140 || dd > 480) continue
    p.li = li
    p.s = Math.min(s, lines[li].len)
    p.dir = rnd() < 0.5 ? 1 : -1
    p.x = q.x
    p.z = q.z
    p.y = q.y
    p.goal = null
    p.gx = undefined
    moved++
  }
}

function along(line, s) {
  const P = line.pts
  let acc = 0
  for (let i = 0; i < P.length - 1; i++) {
    const l = line.seg[i]
    if (acc + l >= s || i === P.length - 2) {
      const t = l ? Math.max(0, Math.min(1, (s - acc) / l)) : 0
      const A = P[i]
      const B = P[i + 1]
      return { x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t, z: A.z + (B.z - A.z) * t, ry: Math.atan2(B.x - A.x, B.z - A.z) }
    }
    acc += l
  }
  return { ...P[0], ry: 0 }
}

// Punto más cercano de una línea: { s, d }
function project(line, x, z) {
  let best = { s: 0, d: Infinity }
  let acc = 0
  const P = line.pts
  for (let i = 0; i < P.length - 1; i++) {
    const A = P[i]
    const B = P[i + 1]
    const dx = B.x - A.x
    const dz = B.z - A.z
    const l2 = dx * dx + dz * dz || 1
    const t = Math.max(0, Math.min(1, ((x - A.x) * dx + (z - A.z) * dz) / l2))
    const d = Math.hypot(x - (A.x + dx * t), z - (A.z + dz * t))
    if (d < best.d) best = { s: acc + t * line.seg[i], d }
    acc += line.seg[i]
  }
  return best
}

// Tranvías y trenes detenidos en una parada (pausa > 1 s, quietos): la gente de la vereda/andén cercana sube (queda
// escondida adentro) y los que viajan bajan en otra parada, al costado del vehículo, y siguen caminando
const stoppedVehicles = () => {
  const out = []
  for (const [list, cap] of [[tramLive.trams || [], 40], [trainLive.trains || [], 120]])
    for (const v of list) if (v.secs?.length && (v.door || 0) > 0.7 && Math.abs(v.v || 0) < 0.05 && v !== tramLive.driven && v !== trainLive.driven) out.push({ v, cap })
  return out
}
function boardStep(sim) {
  const { people, lines, rnd } = sim
  const alive = new Set([...(tramLive.trams || []), ...(trainLive.trains || [])])
  const stopped = stoppedVehicles()
  const riders = new Map()
  for (const p of people)
    if (p.ride) {
      // El vehículo ya no existe (se rehízo la red): vuelve a la vereda donde subió
      if (!alive.has(p.ride)) {
        p.ride = null
        continue
      }
      riders.set(p.ride, (riders.get(p.ride) || 0) + 1)
    }
  for (const { v, cap } of stopped) {
    const mid = v.secs[Math.floor(v.secs.length / 2)]
    const here = Math.round(mid.x / 30) + ',' + Math.round(mid.z / 30)
    // Bajan (con las puertas abiertas): en la cabecera TODOS; en las otras paradas, algunos. Aparecen en una puerta y
    // caminan hasta la vereda/andén (p.go), no saltan
    // (2/1/2027 "miles en la zona de la cárcel, no se puede entrar a la estación"): la terminal recibía a todos los
    // pasajeros de la línea y casi nadie volvía a subir ahí → la gente se acumulaba. Ahora: con ≥ 35 personas a < 60 m
    // de la parada no baja nadie más; en la terminal bajan hasta 12 y el resto "se bajó antes" = reaparece lejos, en
    // una vereda cualquiera de la ciudad
    let crowdHere = 0
    for (const q of people) if (!q.ride && q.x !== undefined && Math.abs(q.x - mid.x) < 60 && Math.abs(q.z - mid.z) < 60) crowdHere++
    let off = 0
    for (const p of people) {
      if (p.ride !== v || (!v.endAt && (p.rideFrom === here || rnd() > 0.3))) continue
      if (crowdHere + off >= 35 || (v.endAt && off >= 12)) {
        if (!v.endAt) continue
        // reaparece lejos (sin verse): punto al azar de una vereda/sendero a > 400 m
        for (let k = 0; k < 12; k++) {
          const li = Math.floor(rnd() * lines.length)
          const l = lines[li]
          if (!l || l.kind === 'cebra') continue
          const s0 = rnd() * l.len
          const q = along(l, s0)
          if (Math.hypot(q.x - mid.x, q.z - mid.z) < 400) continue
          p.ride = null
          p.mode = 'line'
          p.li = li
          p.s = s0
          p.dir = rnd() < 0.5 ? 1 : -1
          p.x = q.x
          p.y = q.y
          p.z = q.z
          p.goal = null
          p.gx = undefined
          p.go = null
          break
        }
        continue
      }
      off++
      const sc = v.secs[Math.floor(rnd() * v.secs.length)]
      let best = null
      for (const sd of [-1, 1]) {
        const x = sc.x + Math.cos(sc.ry) * 4 * sd
        const z = sc.z - Math.sin(sc.ry) * 4 * sd
        lines.forEach((l, li) => {
          const b = l.box
          if (b && (x < b[0] - 12 || x > b[2] + 12 || z < b[1] - 12 || z > b[3] + 12)) return
          const q = project(l, x, z)
          if (q.d < 12 && (!best || q.d < best.d)) best = { li, s: q.s, d: q.d, sd }
        })
      }
      p.ride = null
      p.gx = undefined
      p.goal = null
      // Puerta del lado del andén/vereda
      {
        const sd = best?.sd ?? (rnd() < 0.5 ? 1 : -1)
        const fw = (rnd() - 0.5) * 6
        p.x = sc.x + Math.cos(sc.ry) * 1.7 * sd + Math.sin(sc.ry) * fw
        p.z = sc.z - Math.sin(sc.ry) * 1.7 * sd + Math.cos(sc.ry) * fw
        p.y = best ? along(lines[best.li], best.s).y : sc.y ?? p.y
      }
      // Andén con gente propia (subte) al lado: baja ahí y se queda en el andén
      let ai = -1
      ;(sim.areas || []).forEach((a, k) => {
        if (ai < 0 && a.stop && Math.abs((a.y ?? sc.y ?? 0) - (sc.y ?? a.y ?? 0)) < 4 && Math.hypot(a.x - sc.x, a.z - sc.z) < Math.max(a.w, a.d) / 2 + 10) ai = k
      })
      if (ai >= 0) {
        const a = sim.areas[ai]
        p.mode = 'area'
        p.ai = ai
        // Arranca en la puerta (en coordenadas del andén) y camina a un lugar del andén
        const c = Math.cos(a.ry), sn = Math.sin(a.ry)
        const dx = p.x - a.x, dz = p.z - a.z
        p.lx = Math.max(-a.w / 2, Math.min(a.w / 2, dx * c - dz * sn))
        p.lz = Math.max(-a.d / 2, Math.min(a.d / 2, dx * sn + dz * c))
        p.tx = (rnd() - 0.5) * a.w * 0.9
        p.tz = (rnd() - 0.5) * a.d * 0.9
        p.wait = 0
        continue
      }
      if (best) {
        p.mode = 'line'
        p.li = best.li
        p.s = best.s
        p.dir = rnd() < 0.5 ? 1 : -1
        p.go = { li: best.li, s: best.s }
      }
    }
    // Suben
    let n = riders.get(v) || 0
    for (const p of people) {
      const inStop = p.mode === 'area' && sim.areas?.[p.ai]?.stop
      if (n >= cap || p.lead || p.ride || (p.mode !== 'line' && !inStop) || p === crowd.hidden || p.inside) continue
      // Los que esperan en la parada (o en el andén del subte) suben casi todos; alguno que pasa por al lado, de vez en cuando
      const waiting = inStop || p.waitUntil > sim.now
      const r = waiting ? 16 : 11
      if (!v.secs.some((sc) => Math.hypot(sc.x - p.x, sc.z - p.z) < r && Math.abs((sc.y ?? p.y) - p.y) < 4)) continue
      if (p.go || rnd() > (waiting ? 0.9 : 0.08)) continue
      // Camina hasta la puerta más cercana y recién ahí sube (si se cierran antes, se queda esperando)
      let D = null
      for (const sc of v.secs)
        for (const sd of [-1, 1])
          for (const fw of [-3, 3]) {
            const x = sc.x + Math.cos(sc.ry) * 1.6 * sd + Math.sin(sc.ry) * fw
            const z = sc.z - Math.sin(sc.ry) * 1.6 * sd + Math.cos(sc.ry) * fw
            const dd = Math.hypot(x - p.x, z - p.z)
            if (!D || dd < D.dd) D = { x, z, dd, y: p.y }
          }
      p.goal = null
      p.go = { veh: v, x: D.x, y: D.y, z: D.z, from: here }
      n++
    }
    riders.set(v, n)
  }
}

// Empieza a esperar en la parada d (proyectada a la línea d.li): repartidos ±8 m a lo largo y ±1 m de costado (si no,
// todos quedaban en el mismo punto = parecía uno solo)
function startWait(p, d, lines, rnd, until) {
  const l = lines[d.li]
  if (!l) return
  p.mode = 'line'
  p.li = d.li
  p.s = Math.max(0.5, Math.min(l.len - 0.5, d.s + (rnd() - 0.5) * 16))
  p.wlo = (rnd() - 0.5) * 2
  p.wry = rnd() * Math.PI * 2
  p.waitUntil = until
  p.goal = null
  p.gx = d.gx
  p.gz = d.gz
}
// Distancia al destino desde el punto 12 m más adelante por esa línea y sentido
function goalAhead(l, s, dir, p) {
  const q = along(l, Math.max(0, Math.min(l.len, s + dir * 12)))
  return Math.hypot(q.x - p.gx, q.z - p.gz)
}
// Destino nuevo (29/12): un lugar de verdad a 80–900 m — local (38 %), su casa (30 %), parada o estación para viajar
// (20 %), plaza o un punto cualquiera de la red; si no hay, un punto de otra línea a 80–600 m
function pickGoal(p, lines, rnd, pools) {
  p.goal = null
  // Al arrancar todavía no tiene x,z (0,0): se mide desde su lugar en la línea
  const here = p.mode === 'line' && lines[p.li] ? along(lines[p.li], p.s) : p
  if (pools) {
    const r = rnd()
    const kind = r < 0.38 ? 'shop' : r < 0.68 ? 'home' : r < 0.88 ? 'stop' : 'park'
    const pool = pools[kind]
    for (let k = 0; pool?.length && k < 14; k++) {
      const d = pool[Math.floor(rnd() * pool.length)]
      const dd = Math.hypot(d.gx - here.x, d.gz - here.z)
      if (dd > 80 && dd < 900) {
        p.goal = d
        p.gx = d.gx
        p.gz = d.gz
        return
      }
    }
  }
  let g = null
  for (let k = 0; k < 8; k++) {
    const l = lines[Math.floor(rnd() * lines.length)]
    if (!l || l.kind === 'cebra') continue
    const q = along(l, rnd() * l.len)
    const d = Math.hypot(q.x - here.x, q.z - here.z)
    if (d > 80 && d < 600) {
      g = q
      break
    }
    if (!g) g = q
  }
  p.gx = g ? g.x : here.x
  p.gz = g ? g.z : here.z
}

export function People({ net, enabled, onSelect, look }) {
  const body = useRef()
  const head = useRef()
  const legs = useRef()
  const arms = useRef()
  const hair = useRef()
  const shoes = useRef()
  const hands = useRef()
  const pick = useRef()
  const me = useRef()
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const geos = useMemo(() => personGeos(), [])
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.85 }), [])
  const hairMat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.95 }), [])
  const shoeMat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.55 }), [])
  const pickMat = useMemo(() => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), [])

  // Líneas con largos y la gente repartida (una cada ~16 m de vereda, ~10 m de sendero; plazas según superficie)
  const sim = useMemo(() => {
    if (!net) return null
    const rnd = mulberry32(7)
    const lines = net.lines
      .map((l) => {
        const seg = []
        let len = 0
        for (let i = 0; i < l.pts.length - 1; i++) {
          const d = Math.hypot(l.pts[i + 1].x - l.pts[i].x, l.pts[i + 1].z - l.pts[i].z)
          seg.push(d)
          len += d
        }
        // Recuadro (para buscar rápido la vereda más cercana al bajar de un tranvía/tren)
        const box = [Infinity, Infinity, -Infinity, -Infinity]
        for (const q of l.pts) (box[0] = Math.min(box[0], q.x)), (box[1] = Math.min(box[1], q.z)), (box[2] = Math.max(box[2], q.x)), (box[3] = Math.max(box[3], q.z))
        return { ...l, seg, len, box }
      })
      .filter((l) => l.len > 2)
    const people = []
    // Más gente donde hay más edificios: cada línea pesa según la densidad de su zona; el total crece con la ciudad
    const densOf = (l) => {
      const m = l.pts[Math.floor(l.pts.length / 2)]
      return net.dens && m ? net.dens(m.x, m.z) : 0.3
    }
    const want = lines.map((l) => (l.kind === 'cebra' ? 0 : (l.len / (l.kind === 'vereda' ? 16 : 10)) * (0.25 + 1.75 * densOf(l))))
    const tot = want.reduce((a, b) => a + b, 0)
    const MAX = Math.round(Math.min(520, Math.max(200, tot * 0.5)))
    const scale = Math.min(1, MAX / (tot || 1))
    for (let li = 0; li < lines.length; li++) {
      const l = lines[li]
      const n = Math.floor(want[li] * scale + rnd())
      for (let k = 0; k < n && people.length < MAX; k++) people.push({ mode: 'line', li, s: rnd() * l.len, dir: rnd() < 0.5 ? 1 : -1, v: 1.1 + rnd() * 0.6, ph: rnd() * 6 })
    }
    for (let ai = 0; ai < net.areas.length; ai++) {
      const a = net.areas[ai]
      const n = a.n ?? Math.min(40, Math.floor((a.w * a.d) / 400))
      for (let k = 0; k < n && people.length < MAX + (a.stop ? 700 : a.n ? 260 : 80); k++) people.push({ mode: 'area', ai, lx: (rnd() - 0.5) * a.w * 0.9, lz: (rnd() - 0.5) * a.d * 0.9, tx: 0, tz: 0, v: 0.9 + rnd() * 0.5, ph: rnd() * 6, wait: rnd() * 4 })
    }
    for (const p of people) {
      p.coat = COATS[Math.floor(rnd() * COATS.length)]
      p.pants = PANTS[Math.floor(rnd() * PANTS.length)]
      p.skin = SKIN[Math.floor(rnd() * SKIN.length)]
      p.h = 0.9 + rnd() * 0.14
      p.hair = HAIR[Math.floor(rnd() * HAIR.length)]
      p.bald = rnd() < 0.08
      p.shoe = SHOES[Math.floor(rnd() * SHOES.length)]
      // Remera de manga corta (brazos color piel) en 1 de cada 5
      p.sleeve = rnd() < 0.2 ? p.skin : p.coat
      p.wide = 0.92 + rnd() * 0.2
      const looks = p.mode === 'area' && net.areas[p.ai].looks
      if (looks) {
        // Uniforme: se elige por proporción (p); la gorra va como pelo oscuro
        let r = rnd()
        const lk = looks.find((l) => (r -= l.p) <= 0) || looks[looks.length - 1]
        p.coat = p.sleeve = lk.coat
        p.pants = lk.pants
        if (lk.cap) (p.hair = lk.cap), (p.bald = false)
        p.shoe = '#1c1c1c'
      }
      if (p.mode === 'area') {
        p.tx = p.lx
        p.tz = p.lz
      }
      p.x = p.y = p.z = p.ry = 0
    }
    // Esquinas: puntas de cada línea → líneas que pasan a ≤ 3,5 m; y al revés, en la línea que pasa queda una
    // bifurcación (branch) en ese punto: así desde la vereda se puede tomar una cebra o una senda que sale del medio
    for (const l of lines) (l.next = [[], []]), (l.branch = [])
    // Grilla de 40 m con los recuadros de las líneas (antes cada punta contra todas las líneas)
    const G = 40
    const lg = new Map()
    lines.forEach((l, j) => {
      const b = { x0: l.box[0], z0: l.box[1], x1: l.box[2], z1: l.box[3] }
      for (let gx = Math.floor((b.x0 - 4) / G); gx <= Math.floor((b.x1 + 4) / G); gx++)
        for (let gz = Math.floor((b.z0 - 4) / G); gz <= Math.floor((b.z1 + 4) / G); gz++) {
          const k = gx * 100003 + gz
          if (!lg.has(k)) lg.set(k, [])
          lg.get(k).push(j)
        }
    })
    lines.forEach((l, i) => {
      for (const end of [0, 1]) {
        const E = end ? l.pts[l.pts.length - 1] : l.pts[0]
        for (const j of lg.get(Math.floor(E.x / G) * 100003 + Math.floor(E.z / G)) || []) {
          const o = lines[j]
          if (o === l) continue
          const q = project(o, E.x, E.z)
          if (q.d >= 3.5) continue
          l.next[end].push({ j, s: q.s })
          if (q.s > 1.5 && q.s < o.len - 1.5) o.branch.push({ s: q.s, j: i, s2: end ? l.len : 0 })
        }
      }
    })
    for (const l of lines) l.branch.sort((a, b) => a.s - b.s)
    // Destinos: cada uno a su punto de la red más cercano (casas y locales ≤ 30 m, paradas ≤ 45 m); por tipo
    const pools = { shop: [], home: [], stop: [], park: [] }
    for (const d of net.dests || []) {
      let best = null
      const gx0 = Math.floor(d.x / G)
      const gz0 = Math.floor(d.z / G)
      for (let gx = gx0 - 1; gx <= gx0 + 1; gx++)
        for (let gz = gz0 - 1; gz <= gz0 + 1; gz++)
          for (const j of lg.get(gx * 100003 + gz) || []) {
            if (lines[j].kind === 'cebra') continue
            const q = project(lines[j], d.x, d.z)
            if (!best || q.d < best.d) best = { j, s: q.s, d: q.d }
          }
      if (!best || best.d > (d.kind === 'stop' ? 45 : d.kind === 'park' ? 60 : 30)) continue
      const q = along(lines[best.j], best.s)
      pools[d.kind].push({ ...d, li: best.j, s: best.s, gx: q.x, gz: q.z })
    }
    // Esperando desde el principio (30/12 "nunca hay gente esperando"): 2–5 personas en cada parada/estación
    const free = people.filter((q) => q.mode === 'line')
    for (const d of pools.stop) {
      const k = 2 + Math.floor(rnd() * 4)
      for (let j = 0; j < k && free.length; j++) {
        const q = free.splice(Math.floor(rnd() * free.length), 1)[0]
        startWait(q, d, lines, rnd, rnd() * 400)
      }
    }
    // Parejas (2/1/2027): ~1 de cada 10 caminantes va con alguien de la mano (p.lead = quien guía; va a su izquierda).
    // Los muñecos no tienen género marcado: hay parejas de todo tipo
    const solos = people.filter((q) => q.mode === 'line' && !q.waitUntil)
    for (let k = 0; k + 1 < solos.length; k += 2) {
      if (rnd() > 0.2) continue
      const [a, b] = people.indexOf(solos[k]) < people.indexOf(solos[k + 1]) ? [solos[k], solos[k + 1]] : [solos[k + 1], solos[k]]
      b.lead = a
      a.mate = b
      b.v = a.v
    }
    return { lines, people, rnd, pools, areas: net.areas, now: 0 }
  }, [net])

  useEffect(() => {
    crowd.people = sim ? sim.people : []
    crowd.pools = sim?.pools
    crowd.sim = sim
  }, [sim])

  // Colores por instancia
  useEffect(() => {
    if (!sim || !body.current) return
    const c = new THREE.Color()
    sim.people.forEach((p, i) => {
      body.current.setColorAt(i, c.set(p.coat))
      head.current.setColorAt(i, c.set(p.skin))
      legs.current.setColorAt(i * 2, c.set(p.pants))
      legs.current.setColorAt(i * 2 + 1, c.set(p.pants))
      arms.current.setColorAt(i * 2, c.set(p.sleeve))
      arms.current.setColorAt(i * 2 + 1, c.set(p.sleeve))
      hair.current.setColorAt(i, c.set(p.hair))
      for (const k of [0, 1]) {
        shoes.current.setColorAt(i * 2 + k, c.set(p.shoe))
        hands.current.setColorAt(i * 2 + k, c.set(p.skin))
      }
    })
    for (const m of [hair, shoes, hands]) m.current.instanceColor.needsUpdate = true
    arms.current.instanceColor.needsUpdate = true
    body.current.instanceColor.needsUpdate = true
    head.current.instanceColor.needsUpdate = true
    legs.current.instanceColor.needsUpdate = true
  }, [sim])

  // Pose: torso (origen en la cadera), cabeza con cuello, pelo, piernas con zapato y brazos con mano (origen arriba)
  // sit = sentado (2/1/2027): y = altura del asiento; cadera ahí, piernas 60° hacia adelante hasta el piso y manos
  // sobre las rodillas
  // p.armMode: ±1 = da la mano con ese brazo (+1 = izquierdo), 2 = abrazo (los dos brazos adelante)
  const pose = (p, x, y, z, ry, swing, i, R, sit = false) => {
    p.sw = swing
    const am = p.armMode || 0
    const s = p.h || 1
    const w = p.wide || 1
    const hip = 0.9 * s
    if (sit) y -= hip - 0.06
    dummy.rotation.set(0, ry, 0)
    dummy.position.set(x, y + hip, z)
    dummy.scale.set(s * w, s, s * w)
    dummy.updateMatrix()
    R.body.setMatrixAt(i, dummy.matrix)
    dummy.position.set(x, y + 1.69 * s, z)
    dummy.scale.set(s, s, s)
    dummy.updateMatrix()
    R.head.setMatrixAt(i, dummy.matrix)
    if (p.bald) dummy.scale.set(0.001, 0.001, 0.001), dummy.updateMatrix()
    R.hair.setMatrixAt(i, dummy.matrix)
    if (R.body === body.current && pick.current) {
      dummy.position.set(x, y + 1.2, z)
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      pick.current.setMatrixAt(i, dummy.matrix)
    }
    for (const side of [-1, 1]) {
      const k = i * 2 + (side > 0 ? 1 : 0)
      dummy.position.set(x, y + hip, z)
      dummy.rotation.set(0, ry, 0)
      dummy.scale.set(s, s, s)
      dummy.translateX(side * 0.095 * s * w)
      dummy.rotateX(sit ? -1.05 : side * swing)
      dummy.updateMatrix()
      R.legs.setMatrixAt(k, dummy.matrix)
      R.shoes.setMatrixAt(k, dummy.matrix)
      // Brazo del mismo lado: va al revés que la pierna, colgando del hombro y un poco abierto
      dummy.position.set(x, y + 1.47 * s, z)
      dummy.rotation.set(0, ry, 0)
      dummy.translateX(side * 0.205 * s * w)
      if (am === 2) dummy.rotateX(-1.2), dummy.rotateZ(-side * 0.38)
      else if (am === side) dummy.rotateX(-0.12), dummy.rotateZ(side * 0.26)
      else dummy.rotateX(sit ? -0.55 : -side * swing * 0.85), dummy.rotateZ(side * 0.07)
      dummy.updateMatrix()
      R.arms.setMatrixAt(k, dummy.matrix)
      R.hands.setMatrixAt(k, dummy.matrix)
    }
  }

  useFrame((state, dt) => {
    if (!sim || !body.current) return
    const k = Math.min(dt, 0.05)
    sim.tick = (sim.tick || 0) + k
    if (sim.tick > 0.4) {
      sim.tick = 0
      boardStep(sim)
      recycleNear(sim, state.camera.position)
    }
    const t = state.clock.elapsedTime
    sim.now = t
    const { lines, people, rnd } = sim
    const R = { body: body.current, head: head.current, legs: legs.current, arms: arms.current, hair: hair.current, shoes: shoes.current, hands: hands.current }
    // Nadie atraviesa a nadie (29/12): grilla de 2 m con las posiciones del cuadro anterior (gente, autos, tranvías y
    // trenes). Cada uno camina corrido a SU derecha (los que vienen de frente no se chocan); si alguien queda delante
    // (< 0,9 m) se corre de costado y afloja; si es un vehículo, espera.
    const PG = new Map()
    for (const o of people) if (!(o.ride || o.inside || crowd.hidden === o) && o.x !== undefined) {
      const kq = Math.floor(o.x / 2) * 100003 + Math.floor(o.z / 2)
      let a = PG.get(kq)
      if (!a) PG.set(kq, (a = []))
      a.push(o)
    }
    if (crowd.me) {
      const kq = Math.floor(crowd.me.x / 2) * 100003 + Math.floor(crowd.me.z / 2)
      if (!PG.has(kq)) PG.set(kq, [])
      PG.get(kq).push(crowd.me)
    }
    const VG = new Map()
    const addV = (x, z, ry, hw, hl, y) => {
      const kq = Math.floor(x / 8) * 100003 + Math.floor(z / 8)
      let a = VG.get(kq)
      if (!a) VG.set(kq, (a = []))
      a.push({ x, z, ry, hw, hl, y })
    }
    for (const c of live.cars || []) addV(c.x, c.z, c.ry || 0, 1.05, 2.5, c.y)
    for (const q of live.tramSecs || []) addV(q.x, q.z, q.ry, 1.3, 4.9, q.y)
    for (const q of live.trainSecs || []) addV(q.x, q.z, q.ry, 1.55, 10.2, q.y)
    const inVeh = (x, y, z) => {
      const gx = Math.floor(x / 8)
      const gz = Math.floor(z / 8)
      for (let a = -2; a <= 2; a++)
        for (let b = -2; b <= 2; b++)
          for (const v of VG.get((gx + a) * 100003 + gz + b) || []) {
            if (v.y !== undefined && Math.abs(v.y - y) > 2.5) continue
            const dx = x - v.x
            const dz = z - v.z
            const c = Math.cos(v.ry)
            const sn = Math.sin(v.ry)
            if (Math.abs(dx * c - dz * sn) < v.hw + 0.35 && Math.abs(dx * sn + dz * c) < v.hl + 0.35) return true
          }
      return false
    }
    const blockedAhead = (p, x, z, ry) => {
      const fx = Math.sin(ry)
      const fz = Math.cos(ry)
      const gx = Math.floor(x / 2)
      const gz = Math.floor(z / 2)
      let r = 0
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++)
          for (const o of PG.get((gx + a) * 100003 + gz + b) || []) {
            if (o === p || Math.abs((o.y || 0) - (p.y || 0)) > 1.5) continue
            const dx = o.x - x
            const dz = o.z - z
            const al = dx * fx + dz * fz
            if (al <= 0 || al > 0.95) continue
            const lat = dx * fz - dz * fx
            if (Math.abs(lat) < 0.55) r = r || (lat >= 0 ? 1 : -1)
          }
      return r
    }
    for (let i = 0; i < people.length; i++) {
      const p = people[i]
      // Adentro de un local o de su casa: escondida hasta que sale por la puerta y elige otro destino
      if (p.inside && t >= p.inside) {
        p.inside = 0
        pickGoal(p, lines, rnd, sim.pools)
      }
      const L0 = p.lead
      const apart = L0 && (L0.ride || L0.inside || crowd.hidden === L0 || L0.x === undefined)
      if (L0 && !apart && !(crowd.hidden === p)) {
        // Pareja: al lado de quien guía (0,75 m a su izquierda), de la mano; esperando en una parada, cada tanto
        // (3 s cada ~25 s) se ponen de frente y se abrazan
        const hug = !!L0.waitUntil && (t + p.ph * 7) % 25 < 3
        if (hug) {
          const fx = Math.sin(L0.ry)
          const fz = Math.cos(L0.ry)
          p.x = L0.x + fx * 0.42
          p.z = L0.z + fz * 0.42
          p.ry = L0.ry + Math.PI
        } else {
          p.x = L0.x + Math.cos(L0.ry) * 0.75
          p.z = L0.z - Math.sin(L0.ry) * 0.75
          p.ry = L0.ry
        }
        p.y = L0.y
        p.armMode = hug ? 2 : -1
        L0.armMode = hug ? 2 : 1
        pose(p, p.x, p.y, p.z, p.ry, hug ? 0 : L0.sw || 0, i, R)
        continue
      }
      if (L0) L0.armMode = 0
      if (crowd.hidden === p || p.ride || p.inside || apart) {
        dummy.position.set(0, -500, 0)
        dummy.scale.set(0.001, 0.001, 0.001)
        dummy.updateMatrix()
        for (const m of [R.body, R.head, R.hair]) m.setMatrixAt(i, dummy.matrix)
        for (const m of [R.legs, R.arms, R.shoes, R.hands]) m.setMatrixAt(i * 2, dummy.matrix), m.setMatrixAt(i * 2 + 1, dummy.matrix)
        pick.current?.setMatrixAt(i, dummy.matrix)
        continue
      }
      // Caminando a una puerta (para subir) o de la puerta a la vereda/andén (bajó)
      if (p.go) {
        const g = p.go
        let tx = g.x, ty = g.y, tz = g.z
        if (!g.veh) {
          const q = along(lines[g.li], g.s)
          tx = q.x
          ty = q.y
          tz = q.z
        }
        const dx = tx - p.x, dz = tz - p.z
        const dd = Math.hypot(dx, dz)
        if (g.veh && ((g.veh.door || 0) < 0.25 || Math.abs(g.veh.v || 0) > 0.05)) {
          // Se cerraron las puertas: se queda esperando el próximo
          p.go = p.mode === 'line' && lines[p.li] ? { li: p.li, s: p.s } : null
          p.waitUntil = t + 120 + rnd() * 240
          if (p.mode === 'area') {
            const a = net.areas[p.ai]
            const c = Math.cos(a.ry), sn = Math.sin(a.ry)
            p.lx = p.tx = (p.x - a.x) * c - (p.z - a.z) * sn
            p.lz = p.tz = (p.x - a.x) * sn + (p.z - a.z) * c
          }
        } else if (dd < 0.35) {
          p.go = null
          if (g.veh) {
            p.ride = g.veh
            p.rideFrom = g.from
            p.waitUntil = 0
            continue
          }
        } else {
          const st = Math.min(dd, 1.5 * k)
          p.x += (dx / dd) * st
          p.z += (dz / dd) * st
          p.y += (ty - p.y) * Math.min(1, k * 4)
          p.ry = Math.atan2(dx, dz)
          pose(p, p.x, p.y, p.z, p.ry, Math.sin(t * 8 + p.ph) * 0.45, i, R)
          continue
        }
      }
      if (p.mode === 'line') {
        let l = lines[p.li]
        // Cada persona va a algún lado (29/12 "armale un sentido a las personas"): un destino en la red (a 80–600 m);
        // en cada esquina, cebra o senda elige lo que más la acerca (con algo de azar) y al llegar busca otro
        if (p.gx === undefined) pickGoal(p, lines, rnd, sim.pools)
        else if (Math.hypot(p.x - p.gx, p.z - p.gz) < (p.goal ? 5 : 15)) {
          const g = p.goal
          if (!g) pickGoal(p, lines, rnd, sim.pools)
          else if (g.kind === 'shop' || g.kind === 'home') {
            // Entra (20 s–2 min a un local, 40 s–2,5 min a su casa)
            p.inside = t + (g.kind === 'shop' ? 20 + rnd() * 100 : 40 + rnd() * 110)
            p.goal = null
            p.gx = undefined
          } else if (g.kind === 'stop') {
            // Espera el tranvía/tren (si en 1,5–4 min no pasa, se va a otro lado)
            startWait(p, g, lines, rnd, t + 240 + rnd() * 480)
          } else pickGoal(p, lines, rnd, sim.pools)
        }
        if (p.waitUntil) {
          if (t < p.waitUntil) {
            // Parada: cada uno en su lugar (corrido a lo largo y de costado), mirando para un lado; cada tanto se da vuelta
            const q = along(l, p.s)
            const nx = Math.cos(q.ry), nz = -Math.sin(q.ry)
            p.x = q.x + nx * (p.wlo || 0)
            p.y = q.y
            p.z = q.z + nz * (p.wlo || 0)
            if (rnd() < 0.002) p.wry = rnd() * Math.PI * 2
            p.ry = p.wry ?? p.ry ?? 0
            pose(p, p.x, q.y, p.z, p.ry, 0, i, R)
            continue
          }
          p.waitUntil = 0
          pickGoal(p, lines, rnd, sim.pools)
        }
        const s0 = p.s
        // Esquivar: delante hay alguien → se corre hacia el otro lado (hasta 1,1 m) y va más despacio; vehículo → espera
        if (p.lo === undefined) p.lo = 0.3 + rnd() * 0.3
        let slow = 1
        {
          const q0 = along(l, p.s)
          const ry0 = q0.ry + (p.dir < 0 ? Math.PI : 0)
          const px = q0.x + Math.cos(ry0) * -p.lo
          const pz = q0.z - Math.sin(ry0) * -p.lo
          const side = blockedAhead(p, px, pz, ry0)
          if (side) {
            p.dodge = side
            p.dodgeT = 1.2
            slow = 0.35
          }
          const nx = px + Math.sin(ry0) * 0.6
          const nz = pz + Math.cos(ry0) * 0.6
          if (inVeh(nx, q0.y, nz)) slow = 0
        }
        if (p.dodgeT > 0) {
          p.dodgeT -= k
          // lo > 0 = a la derecha; side 1 = el otro está a su izquierda → se corre a la derecha
          const want = p.dodge > 0 ? 1.1 : -0.5
          p.lo += Math.max(-1.6 * k, Math.min(1.6 * k, want - p.lo))
        } else p.lo += Math.max(-0.4 * k, Math.min(0.4 * k, 0.4 - p.lo))
        p.s += p.dir * p.v * k * slow
        // Bifurcación en el medio (cebra, senda): la toma si acerca más al destino que seguir
        if (l.branch.length) {
          const lo = Math.min(s0, p.s)
          const hi = Math.max(s0, p.s)
          for (const b of l.branch) {
            if (b.s < lo || b.s > hi) continue
            const L2 = lines[b.j]
            const d2 = b.s2 < 1 ? 1 : -1
            const here = goalAhead(l, p.s, p.dir, p)
            const there = goalAhead(L2, b.s2, d2, p)
            if (there < here - 4 && rnd() < 0.85) {
              p.li = b.j
              p.s = b.s2
              p.dir = d2
              l = L2
            }
            break
          }
        }
        if (p.s < 0 || p.s > l.len) {
          // Fin de la línea: sigue por la que más la acerca al destino (o da la vuelta si no hay)
          const end = p.s > l.len ? 1 : 0
          const opts = l.next[end]
          if (opts.length) {
            let best = null
            for (const o of opts) {
              const L2 = lines[o.j]
              for (const d2 of o.s < 1 ? [1] : o.s > L2.len - 1 ? [-1] : [1, -1]) {
                const sc = goalAhead(L2, o.s, d2, p) + rnd() * 25
                if (!best || sc < best.sc) best = { o, d2, sc }
              }
            }
            const L2 = lines[best.o.j]
            p.li = best.o.j
            p.s = best.o.s
            p.dir = best.d2
            l = L2
          } else {
            p.dir = -p.dir
            p.s = Math.max(0, Math.min(l.len, p.s))
            pickGoal(p, lines, rnd, sim.pools)
          }
        }
        const q = along(l, p.s)
        p.ry = q.ry + (p.dir < 0 ? Math.PI : 0)
        // Corrida a su derecha p.lo metros (derecha de quien mira hacia ry = (−cos ry, sin ry))
        p.x = q.x - Math.cos(p.ry) * p.lo
        p.y = q.y
        p.z = q.z + Math.sin(p.ry) * p.lo
        pose(p, p.x, q.y, p.z, p.ry, slow ? Math.sin(t * 6 * p.v + p.ph) * 0.45 : 0, i, R)
      } else {
        const a = net.areas[p.ai]
        let swing = 0
        if (p.wait > 0) p.wait -= k
        else {
          const dx = p.tx - p.lx
          const dz = p.tz - p.lz
          const d = Math.hypot(dx, dz)
          if (d < 0.3) {
            p.tx = (rnd() - 0.5) * a.w * 0.9
            p.tz = (rnd() - 0.5) * a.d * 0.9
            p.wait = rnd() < 0.3 ? 2 + rnd() * 6 : 0
          } else {
            const st = Math.min(d, p.v * k)
            p.lx += (dx / d) * st
            p.lz += (dz / d) * st
            p.lry = Math.atan2(dx, dz)
            swing = Math.sin(t * 6 * p.v + p.ph) * 0.45
          }
        }
        const c = Math.cos(a.ry)
        const s = Math.sin(a.ry)
        const x = a.x + p.lx * c + p.lz * s
        const z = a.z - p.lx * s + p.lz * c
        const y = a.y ?? net.gy(x, z) + 0.05
        p.x = x
        p.y = y
        p.z = z
        p.ry = (p.lry || 0) + a.ry
        pose(p, x, y, z, p.ry, swing, i, R)
      }
    }
    for (const m of Object.values(R)) m.instanceMatrix.needsUpdate = true
    if (pick.current) {
      pick.current.instanceMatrix.needsUpdate = true
      // Se mueven: la esfera para el clic se recalcula (three la calcula una sola vez)
      pick.current.boundingSphere = null
      pick.current.boundingBox = null
    }
    // La persona del usuario
    const M = crowd.me
    if (me.current) {
      // Manejando, la persona va adentro del auto
      const show = !!(M && M.show && !live.player)
      me.current.visible = show
      if (show) {
        // El paso se acelera con la velocidad (pace) y la zancada se abre
        const pc = M.pace || 1
        me.t = (me.t || 0) + (M.moving ? Math.min(0.05, dt) * (M.run ? 13 : 8) * Math.sqrt(pc) : 0)
        const sw = M.moving ? Math.sin(me.t) * Math.min(1.0, (M.run ? 0.7 : 0.5) + (pc - 1) * 0.12) : 0
        const ch = me.current.children
        pose({ ...M.look, h: M.look?.h || 1 }, M.x, M.y, M.z, M.ry, sw, 0, { body: ch[0], head: ch[1], legs: ch[2], arms: ch[3], hair: ch[4], shoes: ch[5], hands: ch[6] }, !!M.sit)
        for (const c of me.current.children) c.instanceMatrix.needsUpdate = true
      }
    }
  })

  // Al soltar a la persona del usuario, vuelve a la gente donde quedó (en la línea más cercana)
  useEffect(() => {
    crowd.release = (x, z) => {
      const p = crowd.hidden
      crowd.hidden = null
      if (!p || !sim) return
      let best = null
      sim.lines.forEach((l, li) => {
        const q = project(l, x, z)
        if (!best || q.d < best.d) best = { li, s: q.s, d: q.d }
      })
      if (best && p.mode === 'line') {
        p.li = best.li
        p.s = best.s
      }
    }
  }, [sim])

  if (!sim) return null
  const n = sim.people.length
  const myLook = look
  return (
    <group>
      <instancedMesh ref={body} args={[geos.body, mat, n]} castShadow frustumCulled={false} raycast={() => null} />
      <instancedMesh
        ref={pick}
        args={[geos.pick, pickMat, n]}
        frustumCulled={false}
        onPointerOver={() => enabled && (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      />
      <instancedMesh ref={head} args={[geos.head, mat, n]} frustumCulled={false} raycast={() => null} />
      <instancedMesh ref={hair} args={[geos.hair, hairMat, n]} frustumCulled={false} raycast={() => null} />
      <instancedMesh ref={legs} args={[geos.leg, mat, n * 2]} castShadow frustumCulled={false} raycast={() => null} />
      <instancedMesh ref={shoes} args={[geos.shoe, shoeMat, n * 2]} frustumCulled={false} raycast={() => null} />
      <instancedMesh ref={arms} args={[geos.arm, mat, n * 2]} castShadow frustumCulled={false} raycast={() => null} />
      <instancedMesh ref={hands} args={[geos.hand, mat, n * 2]} frustumCulled={false} raycast={() => null} />
      <group ref={me} visible={false}>
        <instancedMesh args={[geos.body, undefined, 1]} castShadow frustumCulled={false} raycast={() => null}>
          <meshStandardMaterial color={myLook?.coat || '#3b5a7a'} roughness={0.8} />
        </instancedMesh>
        <instancedMesh args={[geos.head, undefined, 1]} frustumCulled={false} raycast={() => null}>
          <meshStandardMaterial color={myLook?.skin || '#e0b48f'} roughness={0.8} />
        </instancedMesh>
        <instancedMesh args={[geos.leg, undefined, 2]} castShadow frustumCulled={false} raycast={() => null}>
          <meshStandardMaterial color={myLook?.pants || '#1f2a33'} roughness={0.8} />
        </instancedMesh>
        <instancedMesh args={[geos.arm, undefined, 2]} castShadow frustumCulled={false} raycast={() => null}>
          <meshStandardMaterial color={myLook?.sleeve || myLook?.coat || '#3b5a7a'} roughness={0.8} />
        </instancedMesh>
        <instancedMesh args={[geos.hair, undefined, 1]} frustumCulled={false} raycast={() => null}>
          <meshStandardMaterial color={myLook?.hair || '#3a2a1e'} roughness={0.9} />
        </instancedMesh>
        <instancedMesh args={[geos.shoe, undefined, 2]} frustumCulled={false} raycast={() => null}>
          <meshStandardMaterial color={myLook?.shoe || '#1c1c1c'} roughness={0.6} />
        </instancedMesh>
        <instancedMesh args={[geos.hand, undefined, 2]} frustumCulled={false} raycast={() => null}>
          <meshStandardMaterial color={myLook?.skin || '#e0b48f'} roughness={0.8} />
        </instancedMesh>
      </group>
    </group>
  )
}
