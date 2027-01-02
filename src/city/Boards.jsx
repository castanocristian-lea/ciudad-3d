// Carteles de próximas salidas EN VIVO (28/12): paradas de tranvía (próximos 4 y en cuántos minutos), estaciones de
// tren chicas (próximos trenes) y centrales (tablero de salidas con hora, línea, destino y andén + indicador en cada
// andén). Los minutos salen de dónde va de verdad cada tranvía/tren (posición sobre el recorrido de su línea y
// sentido) con los tiempos del horario (timetable.etaOf), así coinciden con lo que se ve. Solo se dibujan los que
// están a < 280 m de la cámara y se redibujan cada 1,5 s.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { lineTimetable, etaOf, onPath, hhmm } from './timetable'
import { clockMin } from './clock'
import { lineColor } from './transit'
import { tramLive } from './Trams'
import { trainLive } from './Trains'
import { lineRoutes } from './lineMap'

const NEAR = 280
const SIZE = { tram: [384, 230], train: [448, 224], central: [1024, 320], anden: [384, 140], subte: [768, 340] }
const andenOf = (num, dir, nAnd) => ((num * 7 + (dir > 0 ? 0 : 3)) % Math.max(1, nAnd)) + 1

// Destino que muestra el cartel: la última estación con nombre en ese sentido (las puntas sin estación se llaman
// "Cabecera"; mejor el nombre de la última parada de verdad)
const destOf = (tt, dir) => {
  const st = (dir > 0 ? tt.dirs[0] : tt.dirs[1]).stops
  for (let i = st.length - 1; i >= 0; i--) if (st[i].name && st[i].name !== 'Cabecera') return st[i].name
  return tt.name || 'Cabecera'
}

function useLines(doc) {
  return useMemo(() => {
    const out = {}
    for (const [id, l] of Object.entries(doc?.lines || {})) {
      if ((l.kind || 'tranvia') !== 'tranvia' && l.kind !== 'tren') continue
      const tt = lineTimetable(doc, id)
      if (tt && tt.path?.length > 1) out[id] = tt
    }
    return out
  }, [doc?.lines, doc?.places]) // eslint-disable-line react-hooks/exhaustive-deps
}

// Vehículos con su línea, posición sobre el recorrido y sentido (comparando con la lectura anterior)
function readVehicles(lines) {
  const out = []
  const scan = (list, net) => {
    for (const tr of list || []) {
      const ln = net?.lines?.[tr.line]
      const tt = ln && lines[ln.id]
      const h = tr.secs?.[0]
      if (!tt || !h) continue
      const q = onPath(tt, h.x, h.z)
      if (!q || q.d > 25) continue
      const prev = tr.__bs
      if (prev !== undefined && Math.abs(q.s - prev) > 0.5) tr.__bd = Math.sign(q.s - prev)
      tr.__bs = q.s
      out.push({ id: ln.id, tt, s: q.s, dir: tr.__bd || 1, stopped: Math.abs(tr.v || 0) < 0.2 })
    }
  }
  scan(tramLive.trams, tramLive.net)
  scan(trainLive.trains, trainLive.net)
  return out
}

function draw(ctx, b, rows, title) {
  const [W, H] = SIZE[b.kind]
  ctx.fillStyle = '#0b0d10'
  ctx.fillRect(0, 0, W, H)
  const now = hhmm(clockMin())
  const amber = '#ffb300'
  if (b.kind === 'subte') {
    // Pantalla LED del andén (2/1/2027, captura x31 "pantallas LED modernas con el recorrido: qué estación sigue, cuál
    // ya pasó, dirección"): arriba línea + destino + hora; al medio el recorrido en el sentido de este andén (ya
    // pasadas en gris, ESTÁS AQUÍ, las que faltan en el color de la línea y la próxima resaltada); abajo los próximos
    const col = b.color || '#1d6fb8'
    ctx.fillStyle = '#15191e'
    ctx.fillRect(0, 0, W, 64)
    ctx.fillStyle = col
    ctx.beginPath()
    ctx.arc(36, 32, 24, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 30px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(b.letter || '', 36, 33)
    ctx.textAlign = 'left'
    ctx.font = 'bold 30px sans-serif'
    ctx.fillText(('Hacia ' + (b.dest || '')).slice(0, 30), 74, 33)
    ctx.textAlign = 'right'
    ctx.fillStyle = '#9aa3aa'
    ctx.font = '26px sans-serif'
    ctx.fillText(now, W - 14, 33)
    ctx.textAlign = 'left'
    // Recorrido
    const R = b.lid && lineRoutes[b.lid]
    let names = R ? [...R.names] : []
    const up = (t) => String(t || '').toUpperCase()
    if (names.length && up(names[0]) === up(b.dest)) names.reverse()
    const cur = names.findIndex((n) => up(n) === up(b.stName))
    if (names.length >= 2 && cur >= 0) {
      const i0 = Math.max(0, cur - 2)
      const i1 = Math.min(names.length - 1, i0 + 7)
      const show = names.slice(i0, i1 + 1)
      const x0 = 40
      const x1 = W - 40
      const step = show.length > 1 ? (x1 - x0) / (show.length - 1) : 0
      const yL = 200
      const X = (k) => x0 + k * step
      // línea: gris hasta aquí, color después
      ctx.lineWidth = 10
      ctx.lineCap = 'round'
      const kc = cur - i0
      if (kc > 0) {
        ctx.strokeStyle = '#4a5056'
        ctx.beginPath()
        ctx.moveTo(X(0), yL)
        ctx.lineTo(X(kc), yL)
        ctx.stroke()
      }
      if (kc < show.length - 1) {
        ctx.strokeStyle = col
        ctx.beginPath()
        ctx.moveTo(X(kc), yL)
        ctx.lineTo(X(show.length - 1), yL)
        ctx.stroke()
      }
      if (i0 > 0 || i1 < names.length - 1) {
        ctx.fillStyle = '#6b7278'
        ctx.font = '22px sans-serif'
        if (i0 > 0) ctx.fillText('…', 6, yL + 7)
        ctx.textAlign = 'right'
        if (i1 < names.length - 1) ctx.fillText('…', W - 6, yL + 7)
        ctx.textAlign = 'left'
      }
      show.forEach((n, k) => {
        const past = k < kc
        const here = k === kc
        const next = k === kc + 1
        ctx.beginPath()
        ctx.arc(X(k), yL, here ? 14 : 9, 0, Math.PI * 2)
        ctx.fillStyle = past ? '#4a5056' : here ? '#ffffff' : '#0b0d10'
        ctx.fill()
        ctx.lineWidth = 4
        ctx.strokeStyle = past ? '#4a5056' : here ? col : col
        ctx.stroke()
        // nombre en diagonal arriba
        ctx.save()
        ctx.translate(X(k) + 4, yL - 20)
        ctx.rotate(-0.62)
        ctx.font = (here || next ? 'bold ' : '') + (here ? '24px' : '21px') + ' sans-serif'
        ctx.fillStyle = past ? '#5d646a' : here ? '#ffffff' : next ? '#ffd54f' : '#cfd6dc'
        ctx.fillText(n.slice(0, 18), 0, 0)
        ctx.restore()
      })
      ctx.font = 'bold 18px sans-serif'
      ctx.fillStyle = '#ffffff'
      ctx.textAlign = 'center'
      ctx.fillText('ESTÁS AQUÍ', Math.min(W - 60, Math.max(60, X(kc))), yL + 32)
      ctx.textAlign = 'left'
      if (kc < show.length - 1) {
        ctx.fillStyle = '#ffd54f'
        ctx.font = 'bold 18px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText('PRÓXIMA', Math.min(W - 50, X(kc + 1)), yL + 32)
        ctx.textAlign = 'left'
      }
    }
    // Próximos trenes
    ctx.fillStyle = '#15191e'
    ctx.fillRect(0, 264, W, 76)
    const fmt = (t) => (t < 40 ? 'LLEGANDO' : Math.max(1, Math.round(t / 60)) + ' min')
    ctx.font = 'bold 32px sans-serif'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = amber
    ctx.fillText('Próximo  ' + (rows[0] ? fmt(rows[0].t) : '—'), 16, 302)
    ctx.textAlign = 'right'
    ctx.fillStyle = '#d8c48a'
    ctx.font = 'bold 26px sans-serif'
    ctx.fillText('Siguiente  ' + (rows[1] ? fmt(rows[1].t) : '—'), W - 16, 302)
    ctx.textAlign = 'left'
    return
  }
  if (b.kind === 'central') {
    ctx.fillStyle = '#1f3a5f'
    ctx.fillRect(0, 0, W, 54)
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 34px sans-serif'
    ctx.textBaseline = 'middle'
    ctx.fillText('SALIDAS · DEPARTURES', 18, 28)
    ctx.textAlign = 'right'
    ctx.fillText(now, W - 18, 28)
    ctx.textAlign = 'left'
    ctx.font = '22px sans-serif'
    ctx.fillStyle = '#8aa0b6'
    const cols = [18, 120, 210, 640, 780]
    ;['HORA', 'LÍNEA', 'DESTINO', 'ANDÉN', 'EN'].forEach((t, i) => ctx.fillText(t, cols[i], 74))
    ctx.font = 'bold 28px sans-serif'
    rows.slice(0, 6).forEach((r, i) => {
      const yy = 110 + i * 36
      ctx.fillStyle = amber
      ctx.fillText(hhmm(clockMin() + r.t / 60), cols[0], yy)
      ctx.fillStyle = r.color
      ctx.fillRect(cols[1], yy - 14, 64, 28)
      ctx.fillStyle = '#ffffff'
      ctx.fillText(r.label, cols[1] + 6, yy)
      ctx.fillStyle = amber
      ctx.fillText(r.dest.slice(0, 26), cols[2], yy)
      ctx.fillText(String(r.anden), cols[3] + 20, yy)
      ctx.fillText(r.t < 45 ? 'en andén' : Math.round(r.t / 60) + ' min', cols[4], yy)
    })
    if (!rows.length) {
      ctx.fillStyle = amber
      ctx.fillText('Sin servicios por ahora', 18, 130)
    }
    return
  }
  if (b.kind === 'anden') {
    ctx.fillStyle = amber
    ctx.font = 'bold 30px sans-serif'
    ctx.textBaseline = 'middle'
    const r = rows[0]
    if (!r) {
      ctx.fillText('ANDÉN ' + b.num + ' · —', 14, H / 2)
      return
    }
    ctx.fillStyle = r.color
    ctx.fillRect(12, 18, 58, 40)
    ctx.fillStyle = '#ffffff'
    ctx.fillText(r.label, 16, 38)
    ctx.fillStyle = amber
    ctx.fillText(hhmm(clockMin() + r.t / 60), 82, 38)
    ctx.font = 'bold 26px sans-serif'
    ctx.fillText(r.dest.slice(0, 20), 14, 96)
    ctx.textAlign = 'right'
    ctx.fillText(r.t < 45 ? 'AHORA' : Math.round(r.t / 60) + "'", W - 12, 38)
    ctx.textAlign = 'left'
    return
  }
  // Parada de tranvía / estación chica
  ctx.fillStyle = '#1f3a5f'
  ctx.fillRect(0, 0, W, 44)
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 24px sans-serif'
  ctx.textBaseline = 'middle'
  ctx.fillText((title || '').slice(0, 22), 12, 23)
  ctx.textAlign = 'right'
  ctx.fillText(now, W - 10, 23)
  ctx.textAlign = 'left'
  ctx.font = 'bold 26px sans-serif'
  const n = b.kind === 'tram' ? 4 : 4
  rows.slice(0, n).forEach((r, i) => {
    const yy = 68 + i * 42
    ctx.fillStyle = r.color
    ctx.fillRect(10, yy - 16, 56, 32)
    ctx.fillStyle = '#ffffff'
    ctx.fillText(r.label, 14, yy)
    ctx.fillStyle = amber
    ctx.fillText(r.dest.slice(0, b.kind === 'tram' ? 15 : 17), 76, yy)
    ctx.textAlign = 'right'
    ctx.fillText(r.t < 40 ? 'ya' : Math.round(r.t / 60) + "'", W - 10, yy)
    ctx.textAlign = 'left'
  })
  if (!rows.length) {
    ctx.fillStyle = amber
    ctx.fillText('Sin servicio', 12, 80)
  }
}

function BoardMesh({ b, title, getRows }) {
  const [W, H] = SIZE[b.kind]
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    return t
  }, [W, H])
  useEffect(() => () => tex.dispose(), [tex])
  const last = useRef(-1e9)
  useFrame((st) => {
    const t = st.clock.elapsedTime
    if (t - last.current < 1.5) return
    last.current = t
    draw(tex.image.getContext('2d'), b, getRows(b), title)
    tex.needsUpdate = true
  })
  return (
    <group position={[b.x, b.y, b.z]} rotation={[0, b.ry || 0, 0]}>
      <mesh position={[0, 0, -0.02]}>
        <boxGeometry args={[b.w + 0.12, b.h + 0.12, 0.06]} />
        <meshStandardMaterial color="#1b1e22" />
      </mesh>
      <mesh position={[0, 0, 0.015]}>
        <planeGeometry args={[b.w, b.h]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  )
}

export function Boards({ boards, doc }) {
  const lines = useLines(doc)
  const { camera } = useThree()
  // Qué líneas pasan por cada estación (y dónde queda sobre el recorrido)
  const serving = useMemo(() => {
    const out = {}
    for (const b of boards || []) {
      if (out[b.id]) continue
      const p = doc?.places?.[b.id]
      if (!p) continue
      const kind = p.type === 'tren' ? 'tren' : 'tranvia'
      const central = (p.variant || 'central') === 'central'
      const lim = kind === 'tranvia' ? 30 : central ? 170 : 45
      const list = []
      for (const [id, tt] of Object.entries(lines)) {
        if (tt.kind !== kind) continue
        const q = onPath(tt, p.x, p.z)
        if (q && q.d < lim) list.push({ id, tt, s: q.s })
      }
      out[b.id] = list
    }
    return out
  }, [boards, lines, doc?.places]) // eslint-disable-line react-hooks/exhaustive-deps
  const veh = useRef({ t: -1e9, list: [] })
  // Subte: los trenes de esa vía (la vía del subte es el recorrido entero, d = metros desde la punta)
  const subteRows = (b) => {
    const net = trainLive.net
    const out = []
    const V = 10 // m/s de promedio con las paradas
    for (const tr of trainLive.trains || []) {
      const T = net?.T?.[tr.ti]
      if (!T || T.key !== b.track) continue
      const L = T.total
      const dir = tr.dir || 1
      let dist
      if (dir === b.dir) dist = (b.s - tr.d) * dir >= -5 ? Math.max(0, (b.s - tr.d) * dir) : null
      else dist = null
      // Va para el otro lado: llega a la punta, espera y vuelve
      if (dist == null) dist = (dir > 0 ? L - tr.d : tr.d) + (b.dir > 0 ? b.s : L - b.s) + 90 * V
      out.push({ t: dist / V })
    }
    return out.sort((a, c) => a.t - c.t)
  }
  const getRows = (b) => {
    if (b.kind === 'subte') return subteRows(b)
    const now = performance.now()
    if (now - veh.current.t > 1000) veh.current = { t: now, list: readVehicles(lines) }
    const rows = []
    for (const sv of serving[b.id] || []) {
      for (const v of veh.current.list) {
        if (v.id !== sv.id) continue
        const e = etaOf(sv.tt, v.s, v.dir, sv.s)
        // En la cabecera el que llega termina acá y sale para el otro lado: el cartel muestra ese destino (antes la
        // estación Aeropuerto anunciaba salidas a "Estación Aeropuerto")
        const norm = (t) => (t || '').toLowerCase().replace(/^(estación|estacion|parada)\s+/, '').trim()
        const here = norm(doc?.places?.[b.id]?.name)
        let dir = e.dir
        let dest = destOf(sv.tt, dir)
        if (here && norm(dest) === here) {
          dir = -dir
          dest = destOf(sv.tt, dir)
          if (norm(dest) === here) continue
        }
        const label = (sv.tt.kind === 'tren' ? 'T' : 'L') + sv.tt.num
        const anden = andenOf(sv.tt.num, dir, b.nAnd || 1)
        if (b.kind === 'anden' && anden !== b.num) continue
        rows.push({ t: e.t, dest, label, color: sv.tt.color || lineColor(sv.tt.num), anden })
      }
    }
    rows.sort((a, c) => a.t - c.t)
    return rows
  }
  const [vis, setVis] = useState([])
  const lastVis = useRef(-1e9)
  useFrame((st) => {
    const t = st.clock.elapsedTime
    if (t - lastVis.current < 1) return
    lastVis.current = t
    const p = camera.position
    const v = []
    ;(boards || []).forEach((b, i) => {
      if (Math.hypot(b.x - p.x, b.z - p.z) < NEAR && Math.abs(b.y - p.y) < 200) v.push(i)
    })
    if (v.length !== vis.length || v.some((x, i) => x !== vis[i])) setVis(v.slice(0, 40))
  })
  return (
    <>
      {vis.map((i) => {
        const b = boards[i]
        if (!b) return null
        const p = b.kind === 'subte' ? null : doc?.places?.[b.id]
        return <BoardMesh key={i + ':' + b.id} b={b} title={p?.name || (p?.type === 'tren' ? 'Estación' : 'Parada')} getRows={getRows} />
      })}
    </>
  )
}
