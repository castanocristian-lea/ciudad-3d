import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, Line } from '@react-three/drei'
import * as THREE from 'three'
import { Instanced } from './CityView'
import { live } from './Traffic'
import { personAt } from './People'
import { tramAt } from './Trams'
import { trainAt } from './Trains'
import { draftKeys, insertStop, lineDraft, useLineDraft } from './lineDraft'
import { lineColor } from './transit'
import { geometries, materials } from './materials'
import { setStreetProp,
  withTwin,
  addLot,
  lotCell,
  mergeNodes,
  attachToRings,
  joinEndsOnRoads,
  joinNearEnds,
  enlargeCrowdedRings,
  sizeRingLanes,
  rampOneways,
  liftLooseLowEnds,
  joinLooseEnds, passUnderCrossings, shortenBridges,
  smartTraffic,
  pathOnStreets,
  assignTramLines, dedupeTramLanes, roundTrainCorners, roundTramCorners, joinLowTracks, joinTrackEnds, fixRingCycles,
  tramThroughRings,
  nearestStreetNode,
  nameStations,
  fitTrainStops,
  fitTramStops,
  mergeJunctionClusters,
  mergeFacingStops,
  connectStations,
  STATION_TYPES,
  tidyNetwork,
  updatePlace,
  nearestOnStreet,
  raiseArea,
  addPlace,
  addStreet,
  brush,
  createGrid,
  deleteArea,
  deleteBlock,
  deletePlace,
  deleteStreet,
  deriveEdges,
  nodeY,
  edgeMidpoint,
  heightAt,
  moveNode,
  nearestNode,
  planGrid,
  raiseBlock,
  rayTerrain,
  sampleEdge,
  nearestTrackNode, trackPointNode,
  setCurve,
  setUse,
  setLane,
  setPave,
  lineLength,
  lineProject,
  lineSlice,
  placeLinePts,
  splitLine,
  joinAt,
  layoutDistricts,
  nodeNear,
  addRoundabout,
  addUTurn,
  removeRoundabout,
  ROUNDABOUT,
} from './model'
import { ERA_PLACES, ERA_USES, FLOOR_CHOICES, LEVEL_Y, LOT_SIZES, PLACES, SIDEWALK_W, TOOL_BY_ID, WALL_TOWER, WALL_W, PATH_W, COSTA_W, bridgeSetup, lotSize, placeSize, rowSpacing } from './constants'

const plane = new THREE.Plane()
const hit = new THREE.Vector3()
const rayAtHeight = (ray, y) => {
  plane.set(new THREE.Vector3(0, 1, 0), -y)
  return ray.intersectPlane(plane, hit) ? { x: hit.x, z: hit.z } : null
}

// Puntos de edición del mismo tamaño en pantalla, cerca o lejos; el que está bajo el mouse crece
function ScreenHandles({ items, size, material, hover, onHover, far = 900, ...rest }) {
  const ref = useRef()
  const last = useRef({ key: '', hover: -2 })
  const o = useMemo(() => new THREE.Object3D(), [])
  useFrame(({ camera }) => {
    const mesh = ref.current
    if (!mesh) return
    const cp = camera.position
    const key = `${cp.x.toFixed(1)},${cp.y.toFixed(1)},${cp.z.toFixed(1)},${items.length}`
    if (key === last.current.key && hover === last.current.hover && last.current.items === items) return
    last.current = { key, hover, items }
    const f = Math.tan(((camera.fov || 45) * Math.PI) / 360) * 2
    items.forEach((h, i) => {
      const y = h.y + 0.6
      const dist = Math.hypot(h.x - cp.x, y - cp.y, h.z - cp.z)
      // Lejos se esconden (no tapan la ciudad); se acercan para editarlos
      const s = dist > far ? 0 : Math.min(14, dist * f * size) * (i === hover ? 1.5 : 1) * Math.min(1, (far - dist) / (far * 0.2))
      o.position.set(h.x, y, h.z)
      o.scale.setScalar(s)
      o.updateMatrix()
      mesh.setMatrixAt(i, o.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  })
  if (!items.length) return null
  return (
    <instancedMesh
      key={items.length}
      ref={ref}
      args={[geometries.sphere, material, items.length]}
      renderOrder={12}
      onPointerMove={(e) => {
        if (e.instanceId !== hover) onHover(e.instanceId)
        document.body.style.cursor = 'grab'
      }}
      onPointerOut={() => {
        onHover(-1)
        document.body.style.cursor = ''
      }}
      {...rest}
    />
  )
}

const boxMap = (c) => ({ x: c.x, y: c.y, z: c.z, ry: c.ry ?? 0, sx: c.w, sy: c.h ?? 1.5, sz: c.d })

// Cajas finas que siguen una línea de puntos (vista previa de calles)
function stripBoxes(pts, width) {
  const out = []
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]
    const b = pts[i + 1]
    const dx = b.x - a.x
    const dz = b.z - a.z
    out.push({ x: (a.x + b.x) / 2, y: Math.max(a.y, b.y) + 0.1, z: (a.z + b.z) / 2, w: width, d: Math.hypot(dx, dz), h: 0.5, ry: Math.atan2(dx, dz) })
  }
  return out
}

// Qué tocó el mouse para Editar / Borrar / Nombrar. Antes valía solo lo primero que cortaba el rayo: si era el techo
// de una casa, un árbol o la calle (sin datos) no se elegía nada, o se elegía el lote de al lado.
// Ahora: 1) lo primero con datos en toda la lista de cortes; 2) lo que tenga su huella justo ahí (local suelto o
// lote suelto, también una casa que quedó encima de la calle), el más chico si hay varios.
function inRect(q, x, z, w, d, m = 1.5) {
  const dx = x - q.x
  const dz = z - q.z
  const c = Math.cos(q.ry || 0)
  const s = Math.sin(q.ry || 0)
  const lx = dx * c - dz * s
  const lz = dx * s + dz * c
  return Math.abs(lx) <= w / 2 + m && Math.abs(lz) <= d / 2 + m
}
function inQuad(P, x, z) {
  let sg = 0
  for (let i = 0; i < 4; i++) {
    const a = P[i]
    const b = P[(i + 1) % 4]
    const cr = (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x)
    if (Math.abs(cr) < 1e-9) continue
    const s2 = Math.sign(cr)
    if (sg && s2 !== sg) return false
    sg = s2
  }
  return true
}
function pickTarget(doc, e, ground) {
  let found = null
  for (const it of e.intersections?.length ? e.intersections : [{ object: e.object }]) {
    const u = it.object?.userData
    if ((u?.placeId && doc.places?.[u.placeId]) || (u?.blockId && doc.blocks?.[u.blockId])) {
      found = u
      break
    }
  }
  if (found?.placeId || (found?.blockId && doc.blocks[found.blockId].loose)) return found
  // Huella debajo del punto tocado (y del suelo bajo el rayo)
  const pts = [e.point, ground].filter(Boolean)
  if (!pts.length) return found || e.object?.userData
  // Margen que crece con la distancia de la cámara: de lejos lo chico (señal, farol, árbol) igual se agarra
  const o = e.ray?.origin
  const far = o ? Math.hypot(pts[0].x - o.x, pts[0].y - o.y, pts[0].z - o.z) : 50
  const tol = Math.max(1.5, far * 0.015)
  let best = null
  for (const [id, q] of Object.entries(doc.places || {})) {
    if (q.pts) {
      // Líneas (muralla, sendero, baranda, costanera): cerca del trazo
      if (q.type === 'barrio' || q.pts.length < 2) continue
      const half = (q.type === 'muralla' ? 3 : 2) + tol
      for (const p of pts)
        for (let i = 1; i < q.pts.length; i++) {
          const A = q.pts[i - 1]
          const B = q.pts[i]
          const dx = B.x - A.x
          const dz = B.z - A.z
          const t = Math.max(0, Math.min(1, ((p.x - A.x) * dx + (p.z - A.z) * dz) / (dx * dx + dz * dz || 1)))
          const dd = Math.hypot(A.x + dx * t - p.x, A.z + dz * t - p.z)
          if (dd < half) {
            const a = 60 + dd * 10
            if (!best || a < best.a) best = { a, u: { placeId: id } }
          }
        }
      continue
    }
    const sz = q.w ? { w: q.w, d: q.d } : placeSize(q.type, q.variant)
    if (!sz?.w || sz.w * sz.d > 40000) continue
    if (Math.abs(q.x - pts[0].x) > 150 || Math.abs(q.z - pts[0].z) > 150) continue
    // Lo chico (< 6 m) se agranda hasta el margen: así una señal o un árbol no hay que tocarlo justo
    const W = Math.max(sz.w, 2 * tol)
    const D = Math.max(sz.d, 2 * tol)
    if (pts.some((p) => inRect(q, p.x, p.z, W + 1, D + 1))) {
      const dc = Math.min(...pts.map((p) => Math.hypot(p.x - q.x, p.z - q.z)))
      const a = sz.w * sz.d + dc
      if (!best || a < best.a) best = { a, u: { placeId: id } }
    }
  }
  for (const [id, b] of Object.entries(doc.blocks || {})) {
    if (!b.loose) continue
    const P = b.n.map((k) => doc.nodes[k])
    if (P.some((n) => !n) || Math.abs(P[0].x - pts[0].x) > 150 || Math.abs(P[0].z - pts[0].z) > 150) continue
    const a = Math.abs((P[2].x - P[0].x) * (P[3].z - P[1].z) - (P[3].x - P[1].x) * (P[2].z - P[0].z)) / 2
    if (pts.some((p) => inQuad(P, p.x, p.z)) && (!best || a < best.a)) best = { a, u: { blockId: id } }
  }
  return best?.u || found || e.object.userData
}

// ¿Se tocan dos rectángulos girados? (lugares {x,z,w,d,ry})
function rectsOverlap(a, b) {
  const axes = (r) => [
    [Math.cos(r.ry), -Math.sin(r.ry)],
    [Math.sin(r.ry), Math.cos(r.ry)],
  ]
  const half = (r, [ax, az]) => {
    const [ux, uz] = axes(r)[0]
    const [vx, vz] = axes(r)[1]
    return (Math.abs(ux * ax + uz * az) * r.w) / 2 + (Math.abs(vx * ax + vz * az) * r.d) / 2
  }
  for (const ax of [...axes(a), ...axes(b)]) {
    const dist = Math.abs((b.x - a.x) * ax[0] + (b.z - a.z) * ax[1])
    if (dist >= half(a, ax) + half(b, ax) - 0.5) return false
  }
  return true
}

const roadKeyOf = (e) => (e.object.userData.road ? e.object.geometry.userData.faceEdge?.[e.faceIndex] : null)

// Camino por calles existentes entre dos esquinas (si es casi recto); null si no hay
// Clic sobre una calle: devuelve la esquina más cercana de esa cuadra (para que la vía siga la calle)
// Baranda pegada a una calle: si los dos clics quedan junto a la misma calle (o a calles seguidas),
// devuelve la línea paralela a la calle entre esos dos puntos, del lado donde se hizo clic
function railAlongStreet(doc, p, q) {
  const near = (x, z) => {
    let best = null
    for (const e of deriveEdges(doc).values()) {
      const pts = sampleEdge(doc, e.a, e.b)
      let acc = 0
      for (let i = 0; i < pts.length - 1; i++) {
        const A = pts[i]
        const B = pts[i + 1]
        const ex = B.x - A.x
        const ez = B.z - A.z
        const l = Math.hypot(ex, ez) || 1
        const t = Math.max(0, Math.min(1, ((x - A.x) * ex + (z - A.z) * ez) / (l * l)))
        const dx = x - A.x - ex * t
        const dz = z - A.z - ez * t
        const d = Math.hypot(dx, dz)
        // lado: + a la izquierda del sentido a→b
        if (!best || d < best.d) best = { d, e, pts, at: acc + l * t, side: Math.sign(ex * dz - ez * dx) || 1 }
        acc += l
      }
    }
    return best
  }
  const a = near(p.x, p.z)
  const b = near(q.x, q.z)
  if (!a || !b || a.d > 25 || b.d > 25 || a.e.key !== b.e.key || a.side !== b.side) return null
  const off = ((a.d + b.d) / 2) * a.side
  const lo = Math.min(a.at, b.at)
  const hi = Math.max(a.at, b.at)
  const out = []
  let acc = 0
  const P = a.pts
  for (let i = 0; i < P.length - 1; i++) {
    const A = P[i]
    const B = P[i + 1]
    const l = Math.hypot(B.x - A.x, B.z - A.z) || 1e-6
    const nx = -(B.z - A.z) / l
    const nz = (B.x - A.x) / l
    const at = (d) => ({ x: A.x + ((B.x - A.x) * (d - acc)) / l - nx * off, y: A.y + ((B.y - A.y) * (d - acc)) / l, z: A.z + ((B.z - A.z) * (d - acc)) / l - nz * off })
    if (acc + l >= lo && acc <= hi) {
      if (!out.length) out.push(at(Math.max(lo, acc)))
      out.push(at(Math.min(hi, acc + l)))
    }
    acc += l
  }
  if (out.length < 3) return null
  return a.at <= b.at ? out : out.reverse()
}

function streetCorner(doc, x, z) {
  let best = null
  for (const e of deriveEdges(doc).values()) {
    if (e.rail) continue
    const pts = sampleEdge(doc, e.a, e.b)
    for (let i = 0; i < pts.length - 1; i++) {
      const A = pts[i]
      const B = pts[i + 1]
      const ex = B.x - A.x
      const ez = B.z - A.z
      const l2 = ex * ex + ez * ez || 1
      const t = Math.max(0, Math.min(1, ((x - A.x) * ex + (z - A.z) * ez) / l2))
      const d = Math.hypot(x - A.x - ex * t, z - A.z - ez * t)
      if (d < doc.road * 0.5 + 3 && (!best || d < best.d)) best = { d, e }
    }
  }
  if (!best) return null
  const { a, b } = best.e
  const N = doc.nodes
  return Math.hypot(N[a].x - x, N[a].z - z) <= Math.hypot(N[b].x - x, N[b].z - z) ? a : b
}

function streetPath(doc, p, q) {
  const a = p.id && doc.nodes[p.id] ? p.id : nearestNode(doc.nodes, p.x, p.z, 10)
  const b = q.id && doc.nodes[q.id] ? q.id : nearestNode(doc.nodes, q.x, q.z, 10)
  if (!a || !b || a === b) return null
  const adj = {}
  for (const e of deriveEdges(doc).values()) {
    if (e.rail) continue
    ;(adj[e.a] ||= []).push([e.b, e.key])
    ;(adj[e.b] ||= []).push([e.a, e.key])
  }
  const N = doc.nodes
  const d = (u, v) => Math.hypot(N[u].x - N[v].x, N[u].z - N[v].z)
  const dist = { [a]: 0 }
  const prev = {}
  const todo = new Set([a])
  while (todo.size) {
    let u = null
    for (const k of todo) if (u === null || dist[k] < dist[u]) u = k
    todo.delete(u)
    if (u === b) break
    if (dist[u] > d(a, b) * 2.2 + 40) continue
    for (const [v, key] of adj[u] || []) {
      const nd = dist[u] + d(u, v)
      if (dist[v] === undefined || nd < dist[v]) {
        dist[v] = nd
        prev[v] = [u, key]
        todo.add(v)
      }
    }
  }
  if (dist[b] === undefined || dist[b] > d(a, b) * 1.8 + 30) return null
  const keys = []
  for (let v = b; v !== a; v = prev[v][0]) keys.push(prev[v][1])
  return { keys, end: b }
}

// Capa de edición: recibe los clics sobre la ciudad y aplica la herramienta elegida
// Regla: tramos con su largo, total y tiempo a pie (5 km/h) / en auto (40 km/h)
const fmtM = (m) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(2).replace('.', ',')} km`)
const fmtT = (min) => (min < 1 ? 'menos de 1 min' : min < 60 ? `${Math.round(min)} min` : `${Math.floor(min / 60)} h ${Math.round(min % 60)} min`)
// Transporte › Líneas: recorrido que se está armando (amarillo, con sus puntos) y la línea elegida (de su color)
function LinePreview({ doc }) {
  const D = useLineDraft()
  const paths = useMemo(() => {
    const out = []
    const toPts = (keys) => {
      const pts = []
      let last = null
      for (const k of keys) {
        const [a, b] = k.split('|')
        let seg = sampleEdge(doc, a, b)
        if (!seg?.length) continue
        if (last && Math.hypot(seg[0].x - last.x, seg[0].z - last.z) > Math.hypot(seg[seg.length - 1].x - last.x, seg[seg.length - 1].z - last.z)) seg = [...seg].reverse()
        for (const q of seg) pts.push([q.x, (q.y || 0) + 3, q.z])
        last = seg[seg.length - 1]
      }
      return pts
    }
    const stPts = (ids) => (ids || []).map((id) => doc.places?.[id]).filter(Boolean).map((q) => [q.x, (q.y || 0) + 3, q.z])
    const l = D.show && doc.lines?.[D.show]
    if (l?.kind === 'subte') out.push({ pts: stPts(l.stations), color: l.color || lineColor(l.num), w: 8, label: l.name || 'Línea ' + String.fromCharCode(64 + l.num) })
    else if (l) out.push({ pts: toPts(l.keys), color: l.color || lineColor(l.num), w: 8, label: l.name || 'Línea ' + l.num })
    if (D.editing && D.stops.length > 1) out.push({ pts: D.kind === 'subte' ? stPts(D.stops) : toPts(draftKeys(doc, D.kind, D.stops).keys), color: '#ffe14d', w: 9 })
    return out.filter((p) => p.pts.length > 1)
  }, [doc, D])
  return (
    <group>
      {paths.map((p, i) => (
        <group key={i + ':' + p.pts.length + ':' + p.color}>
          {/* Borde blanco debajo: el recorrido se ve sobre cualquier fondo */}
          <Line points={p.pts} color="#ffffff" lineWidth={p.w + 5} depthTest={false} renderOrder={8} transparent opacity={0.85} />
          <Line points={p.pts} color={p.color} lineWidth={p.w} depthTest={false} renderOrder={9} transparent opacity={0.95} />
          {p.label &&
            [p.pts[0], p.pts[p.pts.length - 1]].map((q, j) => (
              <Html key={j} position={[q[0], q[1] + 8, q[2]]} center style={{ pointerEvents: 'none' }}>
                <div className="whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-bold text-white shadow" style={{ background: p.color }}>
                  {p.label} · {j ? 'fin' : 'inicio'}
                </div>
              </Html>
            ))}
        </group>
      ))}
      {D.editing &&
        D.stops.map((n, i) => {
          const N = D.kind === 'subte' ? doc.places?.[n] : doc.nodes[n]
          if (!N) return null
          return (
            <group key={n + i} position={[N.x, (N.y || 0) + 6, N.z]}>
              <mesh renderOrder={10} raycast={() => null}>
                <sphereGeometry args={[4, 16, 12]} />
                <meshBasicMaterial color={i === 0 ? '#22c55e' : i === D.stops.length - 1 ? '#ef4444' : '#ffe14d'} depthTest={false} />
              </mesh>
              <Html center style={{ pointerEvents: 'none' }}>
                <div className="rounded bg-black/70 px-1 text-[11px] font-bold text-white">{i + 1}</div>
              </Html>
            </group>
          )
        })}
    </group>
  )
}

function Measure({ pts, hover }) {
  const all = hover && pts.length ? [...pts, hover] : pts
  if (!all.length) return null
  const P = all.map((p) => [p.x, p.y + 1.2, p.z])
  let total = 0
  const tags = []
  for (let i = 1; i < all.length; i++) {
    const a = all[i - 1]
    const b = all[i]
    const d = Math.hypot(b.x - a.x, b.z - a.z)
    total += d
    if (all.length > 2) tags.push({ key: i, pos: [(a.x + b.x) / 2, Math.max(a.y, b.y) + 3, (a.z + b.z) / 2], text: fmtM(d) })
  }
  const end = all[all.length - 1]
  const tag = { background: 'rgba(17,24,39,0.88)', color: '#fff', padding: '3px 8px', borderRadius: 8, fontSize: 12, whiteSpace: 'nowrap', pointerEvents: 'none', fontFamily: 'system-ui' }
  return (
    <group>
      {P.length > 1 && <Line points={P} color="#facc15" lineWidth={3} depthTest={false} renderOrder={10} dashed={false} />}
      {all.map((p, i) => (
        <mesh key={i} position={[p.x, p.y + 1.2, p.z]} renderOrder={11}>
          <sphereGeometry args={[0.9, 12, 8]} />
          <meshBasicMaterial color="#facc15" depthTest={false} />
        </mesh>
      ))}
      {tags.map((t) => (
        <Html key={t.key} position={t.pos} center zIndexRange={[20, 0]}>
          <div style={{ ...tag, fontSize: 11, opacity: 0.85 }}>{t.text}</div>
        </Html>
      ))}
      {all.length > 1 && (
        <Html position={[end.x, end.y + 6, end.z]} center zIndexRange={[20, 0]}>
          <div style={{ ...tag, fontSize: 14, fontWeight: 600 }}>
            📏 {fmtM(total)}
            <div style={{ fontSize: 11, fontWeight: 400, opacity: 0.8 }}>🚶 {fmtT((total / 5000) * 60)} · 🚗 {fmtT((total / 40000) * 60)}</div>
          </div>
        </Html>
      )}
    </group>
  )
}

const applyPatches = (doc, patches) => {
  const places = { ...doc.places }
  for (const [id, patch] of patches) if (places[id]) places[id] = withTwin(places[id], patch)
  return { ...doc, places }
}

// Unir: anillo en la punta elegida, otro bajo el mouse y la línea entre los dos
function JoinMarks({ from, hover }) {
  const ring = (p, color, r) => (
    <mesh position={[p.x, (p.y || 0) + (p.lv || 0) + 0.6, p.z]} rotation-x={-Math.PI / 2} raycast={() => null} renderOrder={6}>
      <ringGeometry args={[r * 0.75, r, 32]} />
      <meshBasicMaterial color={color} transparent opacity={0.9} depthTest={false} />
    </mesh>
  )
  return (
    <>
      {from && ring(from, '#facc15', 4)}
      {hover && !hover.free && ring(hover, from ? '#22c55e' : '#facc15', 3)}
      {from && hover && (
        <Line points={[[from.x, (from.y || 0) + 0.7, from.z], [hover.x, (hover.y || 0) + 0.7, hover.z]]} color="#facc15" lineWidth={3} dashed dashSize={2} gapSize={1.2} depthTest={false} />
      )}
    </>
  )
}

export default function Editor({ doc, setDoc, checkpoint, tool, options, shift, navigating, hoverId, setHoverId, onName, onPick, onSel, onFly, cars, onDrive, onPerson, extend, selReq, children }) {
  const docRef = useRef(doc)
  docRef.current = doc
  const drag = useRef(null)
  const commit = (d) => {
    docRef.current = d
    setDoc(d)
  }
  const [rect, setRect] = useState(null)
  // Barrio: puntos de la zona que se está marcando
  const zoneRef = useRef([])
  const onNameRef = useRef(onName)
  onNameRef.current = onName
  const [zone, setZone] = useState([])
  const zoneT = useRef(0)
  const finishZone = () => {
    const pts = zoneRef.current
    zoneRef.current = []
    setZone([])
    setLineEnd(null)
    if (pts.length < 3) return
    checkpoint()
    const d0 = docRef.current
    const newId = `p${d0.nextId}`
    const cx = pts.reduce((t, q) => t + q.x, 0) / pts.length
    const cz = pts.reduce((t, q) => t + q.z, 0) / pts.length
    commit(addPlace(d0, { type: 'barrio', x: cx, z: cz, y: 0, ry: 0, pts: pts.map((q) => ({ x: q.x, z: q.z })) }))
    onName('place', newId)
  }
  useEffect(() => {
    if (tool !== 'barrio') {
      zoneRef.current = []
      setZone([])
      return
    }
    const key = (e) => {
      if (e.target?.tagName === 'INPUT') return
      if (e.key === 'Enter' && zoneRef.current.length) finishZone()
      if (e.key === 'Escape' && zoneRef.current.length) {
        zoneRef.current = []
        setZone([])
        setLineEnd(null)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [tool])
  const [parkRect, setParkRect] = useState(null)
  const [cursor, setCursor] = useState(null)
  const [chain, setChain] = useState(null) // inicio de la calle que se está dibujando
  const [lineEnd, setLineEnd] = useState(null)
  const [ghost, setGhost] = useState(null)
  const [rowGhosts, setRowGhosts] = useState(null)
  // Lote suelto elegido en Editar (se marca en azul)
  const [pickedLot, setPickedLot] = useState(null)
  const pickedLotRef = useRef(null)
  pickedLotRef.current = pickedLot
  const [cutRange, setCutRange] = useState(null) // tramo de muralla/sendero/baranda marcado arrastrando { id, a, b }
  // Selección: lo recién puesto (o lo que se toca con la misma herramienta / Cambiar) → arrastrar mueve, G gira, Supr borra
  const [sel, setSel] = useState([])
  // Medir: puntos del recorrido y punto bajo el mouse
  const [meas, setMeas] = useState([])
  // Unir: primera punta elegida (y la esquina bajo el mouse)
  const [joinFrom, setJoinFrom] = useState(null)
  const [joinHover, setJoinHover] = useState(null)
  // Aviso corto junto al clic (p. ej. "no se puede poner un retorno acá")
  const [flash, setFlash] = useState(null)
  const flashT = useRef(0)
  useEffect(() => {
    setJoinFrom(null)
    setJoinHover(null)
  }, [tool])
  useEffect(() => {
    if (tool !== 'unir') return
    const k = (e) => e.key === 'Escape' && setJoinFrom(null)
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [tool])
  const [measHover, setMeasHover] = useState(null)
  const selRef = useRef(sel)
  selRef.current = sel
  // App (EditPanel) sabe cuáles están elegidos: girar/cambiar variante/borrar vale para todos
  useEffect(() => {
    onSel?.(sel)
  }, [sel]) // eslint-disable-line react-hooks/exhaustive-deps
  // Pedido de App (EditPanel "Elegir todos los iguales"): reemplaza la selección
  useEffect(() => {
    if (selReq?.ids) setSel(selReq.ids)
  }, [selReq])
  // Mientras se arrastra una esquina o curva: ciudad provisoria (se guarda al soltar)
  const [dragDoc, setDragDoc] = useState(null)
  const dragDocRef = useRef(null)
  const [hoverHandle, setHoverHandle] = useState(null)
  const driveTimer = useRef(null)
  const toolDef = TOOL_BY_ID[tool] || {}
  const variant = toolDef.variantKey ? options.variants[toolDef.variantKey] : null
  const freeArea = !!PLACES[toolDef.place]?.free
  // Giro extra elegido por el usuario (tecla G o botones del panel), sobre la orientación automática
  const turn = ((options.turn || 0) * Math.PI) / 180
  const turned = (pose) => (turn ? { ...pose, ry: pose.ry + turn } : pose)
  const placeDef = toolDef.place && !freeArea ? PLACES[toolDef.place] : null
  // Cuadrícula para alinear lo que se pone (luminarias por defecto cada 6 m); 0 = libre
  const snapStep = placeDef && !placeDef.line ? options.snap?.[tool] ?? (tool === 'luminaria' ? 6 : 0) : 0
  const snapPt = (p) => (snapStep ? { ...p, x: Math.round(p.x / snapStep) * snapStep, z: Math.round(p.z / snapStep) * snapStep } : p)
  const blockTools = !!toolDef.use || tool === 'altura'
  const pickTools = tool === 'borrar' || tool === 'nombrar' || tool === 'cambiar'
  const streetTool = tool === 'calle' || tool === 'puente' || tool === 'via' || tool === 'bajoNivel' || tool === 'elevado'
  const active = !navigating && tool !== 'mirar'

  // Terminar el arrastre aunque se suelte fuera de la ciudad
  useEffect(() => {
    const up = () => {
      const d = drag.current
      drag.current = null
      if (d?.type === 'row') {
        setRowGhosts(null)
        d.finish(d.poses)
      }
      if (d?.type === 'cut') {
        setCutRange(null)
        d.finish(d)
      }
      // Mover: mientras se arrastra solo se ve la silueta; la ciudad se rearma una sola vez al soltar
      if (d?.type === 'moveLot' && d.moved) {
        setRowGhosts(null)
        const base = docRef.current
        const nodes = { ...base.nodes }
        const cx = d.orig.reduce((s0, [, n]) => s0 + n.x, 0) / 4 + (d.dx || 0)
        const cz = d.orig.reduce((s0, [, n]) => s0 + n.z, 0) / 4 + (d.dz || 0)
        const gy = Math.max(0, heightAt(base.terrain, cx, cz))
        for (const [k, n] of d.orig) nodes[k] = { ...nodes[k], x: +(n.x + (d.dx || 0)).toFixed(2), z: +(n.z + (d.dz || 0)).toFixed(2), y: gy }
        setDoc({ ...base, nodes })
      }
      if (d?.type === 'move' && d.moved && d.patches) {
        setRowGhosts(null)
        setDoc(applyPatches(docRef.current, d.patches))
      }
      if ((d?.type === 'node' || d?.type === 'curve') && dragDocRef.current) {
        setDoc(dragDocRef.current)
        dragDocRef.current = null
        setDragDoc(null)
      }
      if (d?.type === 'rect' && d.end) {
        const plan = planGrid(docRef.current, d.start, d.end, options.blockSize)
        checkpoint()
        setDoc(createGrid(docRef.current, plan))
      }
      if (d?.type === 'lift') {
        const down = (options.liftMode === 'hundir') !== !!d.invert
        const dy = (down ? -1 : 1) * (options.step || 2)
        const small = !d.end || (Math.abs(d.end.x - d.start.x) < 6 && Math.abs(d.end.z - d.start.z) < 6)
        if (small && d.blockId) {
          checkpoint()
          setDoc(raiseBlock(docRef.current, d.blockId, dy))
        } else if (!small) {
          checkpoint()
          setDoc(raiseArea(docRef.current, { x0: Math.min(d.start.x, d.end.x), x1: Math.max(d.start.x, d.end.x), z0: Math.min(d.start.z, d.end.z), z1: Math.max(d.start.z, d.end.z) }, dy))
        }
      }
      if (d?.type === 'park') {
        // Un clic sin arrastrar planta uno de tamaño mediano
        const size = d.place === 'parque' ? (d.variant && d.variant !== 'verde' && d.variant !== 'praga' ? 90 : 40) : 120
        let end = d.end
        if (!end || Math.abs(end.x - d.start.x) < 6 || Math.abs(end.z - d.start.z) < 6) {
          d.start = { x: d.start.x - size / 2, z: d.start.z - size / 2 }
          end = { x: d.start.x + size, z: d.start.z + size }
        }
        d.end = end
        const w = Math.abs(d.end.x - d.start.x)
        const dd = Math.abs(d.end.z - d.start.z)
        {
          const x = (d.start.x + d.end.x) / 2
          const z = (d.start.z + d.end.z) / 2
          checkpoint()
          setDoc(addPlace(docRef.current, { type: d.place, ...(d.variant ? { variant: d.variant } : {}), x, z, w, d: dd, ry: 0, y: Math.max(0, heightAt(docRef.current.terrain, x, z)) }))
        }
      }
      if (d?.type === 'barrioRect') {
        let a = d.start
        let b = d.end
        if (!b || Math.abs(b.x - a.x) < 20 || Math.abs(b.z - a.z) < 20) {
          a = { x: d.start.x - 150, z: d.start.z - 150 }
          b = { x: d.start.x + 150, z: d.start.z + 150 }
        }
        const r = { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z) }
        checkpoint()
        const d0 = docRef.current
        const newId = `p${d0.nextId}`
        const pts = [{ x: r.x0, z: r.z0 }, { x: r.x1, z: r.z0 }, { x: r.x1, z: r.z1 }, { x: r.x0, z: r.z1 }]
        setDoc(layoutDistricts(addPlace(d0, { type: 'barrio', x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2, y: 0, ry: 0, rect: r, pts })))
        onNameRef.current?.('place', newId)
      }
      if (d?.type === 'zone' && d.end) {
        const r = { x0: Math.min(d.start.x, d.end.x), x1: Math.max(d.start.x, d.end.x), z0: Math.min(d.start.z, d.end.z), z1: Math.max(d.start.z, d.end.z) }
        const next = deleteArea(docRef.current, r)
        if (next !== docRef.current) {
          checkpoint()
          setDoc(next)
        }
      }
      if (d?.type === 'selBox' && d.end) {
        // Rectángulo de selección: los del mismo tipo que lo ya elegido (o el tipo que más hay adentro)
        const r = { x0: Math.min(d.start.x, d.end.x), x1: Math.max(d.start.x, d.end.x), z0: Math.min(d.start.z, d.end.z), z1: Math.max(d.start.z, d.end.z) }
        const P = docRef.current.places || {}
        const inside = Object.entries(P).filter(([, q]) => q.x >= r.x0 && q.x <= r.x1 && q.z >= r.z0 && q.z <= r.z1 && !PLACES[q.type]?.zone && !PLACES[q.type]?.line)
        let type = P[selRef.current[0]]?.type
        if (!type) {
          const cnt = {}
          for (const [, q] of inside) cnt[q.type] = (cnt[q.type] || 0) + 1
          type = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0]
        }
        const ids = inside.filter(([, q]) => q.type === type).map(([id]) => id)
        const all = [...new Set([...selRef.current.filter((id) => P[id]?.type === type), ...ids])]
        setSel(all)
        if (all.length) onPick({ kind: 'place', id: all[0] })
      }
      setRect(null)
      setParkRect(null)
    }
    window.addEventListener('pointerup', up)
    return () => window.removeEventListener('pointerup', up)
  }, [setDoc, checkpoint, options.blockSize])

  // Al cambiar de herramienta se limpia todo lo que estaba a medias
  useEffect(() => {
    setHoverId(null)
    setCursor(null)
    setChain(null)
    setLineEnd(null)
    setGhost(null)
    setRowGhosts(null)
    setSel([])
    setPickedLot(null)
    setMeas([])
    setMeasHover(null)
    if (extendRef.current && extendRef.current.tool !== tool) extendRef.current = null
  }, [tool, setHoverId])

  // "Seguir estirando" (desde Cambiar): el próximo clic estira esa calle o muralla desde la punta más cercana
  const extendRef = useRef(null)
  useEffect(() => {
    extendRef.current = extend || null
  }, [extend])
  // Puntos de una línea suelta (muralla, sendero, baranda)
  const linePts = (q) => {
    if (q.pts?.length > 1) return q.pts
    const c = Math.cos(q.ry)
    const s = Math.sin(q.ry)
    return [{ x: q.x - (s * q.d) / 2, z: q.z - (c * q.d) / 2 }, { x: q.x + (s * q.d) / 2, z: q.z + (c * q.d) / 2 }]
  }
  // Punta desde donde se estira (la más cercana al clic)
  const extendStart = (p) => {
    const X = extendRef.current
    const d = docRef.current
    if (!X) return null
    if (X.key) {
      const [a, b] = X.key.split('|')
      if (!d.nodes[a] || !d.nodes[b]) return null
      const na = d.nodes[a]
      const nb = d.nodes[b]
      const id = Math.hypot(na.x - p.x, na.z - p.z) <= Math.hypot(nb.x - p.x, nb.z - p.z) ? a : b
      return { id, ...d.nodes[id] }
    }
    const q = d.places?.[X.placeId]
    if (!q) return null
    const pts = linePts(q)
    const A = pts[0]
    const B = pts[pts.length - 1]
    X.end = Math.hypot(A.x - p.x, A.z - p.z) <= Math.hypot(B.x - p.x, B.z - p.z) ? 'a' : 'b'
    const E = X.end === 'a' ? A : B
    return { x: E.x, z: E.z, y: q.y }
  }

  // Esc termina la calle (antes de que App lo use para volver a Mirar)
  useEffect(() => {
    if (!chain) return
    const k = (e) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      setChain(null)
      setLineEnd(null)
      extendRef.current = null
    }
    window.addEventListener('keydown', k, true)
    return () => window.removeEventListener('keydown', k, true)
  }, [chain])

  // Tramos de calle, para que los locales miren a la vereda
  const streetSegs = useMemo(() => {
    if (!placeDef) return []
    const segs = []
    const HW = { autopista: 13.5, autovia: 10.5, bulevar: 14, avenida: 10, peatonal: 3 }
    for (const e of deriveEdges(doc).values()) {
      const pts = sampleEdge(doc, e.a, e.b)
      // info: medio ancho real, mano única (1 = de a hacia b, que es el sentido de los puntos) y si es solo vía
      const info = { hw: e.hw || HW[e.kind] || (e.rail === 'tren' ? 5.25 : e.rail === 'tranvia' ? 3.5 : doc.road / 2), oneway: e.oneway || 0, rail: !!e.rail }
      for (let i = 0; i < pts.length - 1; i++) segs.push([pts[i], pts[i + 1], info])
    }
    return segs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placeDef, doc.nodes, doc.blocks, doc.streets, doc.curves])

  // Manzana que está debajo de un punto (cuando el mouse cae sobre otro local)
  const blockAt = (pt) => {
    const d = docRef.current
    for (const [id, b] of Object.entries(d.blocks)) {
      const P = b.n.map((k) => d.nodes[k])
      let inside = false
      for (let i = 0, j = 3; i < 4; j = i++) {
        if (P[i].z > pt.z !== P[j].z > pt.z && pt.x < ((P[j].x - P[i].x) * (pt.z - P[i].z)) / (P[j].z - P[i].z) + P[i].x) inside = !inside
      }
      if (inside) return id
    }
    return null
  }

  // Dónde y de qué tamaño queda un local: dentro de la manzana, mirando a la calle más cercana
  const placePose = (pt, blockId, size) => {
    const d = docRef.current
    if (tool === 'semaforo') {
      // Semáforo: sobre la vereda de la calle más cercana (según su ancho real), mirando a los autos
      // que llegan por ese lado (se maneja por la derecha; en mano única, contra el sentido)
      let best = null
      let bd = Infinity
      for (const [a, b, info] of streetSegs) {
        if (!info || info.rail) continue
        const dx = b.x - a.x
        const dz = b.z - a.z
        const l2 = dx * dx + dz * dz || 1
        const t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.z - a.z) * dz) / l2))
        const sx = a.x + dx * t
        const sz = a.z + dz * t
        const dd = Math.hypot(pt.x - sx, pt.z - sz) - info.hw
        if (dd < bd) {
          bd = dd
          best = { sx, sz, dx, dz, info }
        }
      }
      if (best && bd < 40) {
        const l = Math.hypot(best.dx, best.dz) || 1
        const tx = best.dx / l
        const tz = best.dz / l
        let nx = -tz
        let nz = tx
        if ((pt.x - best.sx) * nx + (pt.z - best.sz) * nz < 0) (nx = -nx), (nz = -nz)
        const off = best.info.hw + SIDEWALK_W / 2
        const ry = Math.atan2(-nx, -nz)
        // Sentido de los autos que pasan junto a este poste
        const vx = best.info.oneway ? tx * best.info.oneway : nz
        const vz = best.info.oneway ? tz * best.info.oneway : -nx
        return { x: best.sx + nx * off, z: best.sz + nz * off, ry, faceRel: Math.atan2(-vx, -vz) - ry, ...size }
      }
    }
    if (size.spot) {
      // Monumento: queda donde se hace clic, mirando a la calle más cercana
      let ry = 0
      let bd = Infinity
      for (const [a, b] of streetSegs) {
        const dx = b.x - a.x
        const dz = b.z - a.z
        const l2 = dx * dx + dz * dz || 1
        const t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.z - a.z) * dz) / l2))
        const sx = a.x + dx * t
        const sz = a.z + dz * t
        const dd = Math.hypot(pt.x - sx, pt.z - sz)
        if (dd < bd) {
          bd = dd
          ry = Math.atan2(sx - pt.x, sz - pt.z)
        }
      }
      return { x: pt.x, z: pt.z, ry, w: size.w, d: size.d, h: size.h }
    }
    if (size.mid) {
      // Parada en el medio de la calle: sobre el eje, a lo largo de la calle
      let best = null
      let bd = Infinity
      for (const [a, b] of streetSegs) {
        const dx = b.x - a.x
        const dz = b.z - a.z
        const l2 = dx * dx + dz * dz || 1
        const t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.z - a.z) * dz) / l2))
        const dd = Math.hypot(pt.x - (a.x + dx * t), pt.z - (a.z + dz * t))
        if (dd < bd) {
          bd = dd
          best = { a, dx, dz, t, l: Math.sqrt(l2) }
        }
      }
      // Lejos de una calle: queda donde se hace clic; junto a una muralla se alinea con ella (le abre paso)
      if (!best || bd > d.road * 1.5) {
        // Entre dos torres sueltas cercanas: el portón va justo en el medio y se estira hasta tocarlas
        if (toolDef.place === 'puerta') {
          const towers = Object.values(d.places || {}).filter((q) => q.type === 'torre' && Math.hypot(q.x - pt.x, q.z - pt.z) < 60)
          let pair = null
          for (let i = 0; i < towers.length; i++)
            for (let j = i + 1; j < towers.length; j++) {
              const A = towers[i]
              const B = towers[j]
              const gap = Math.hypot(B.x - A.x, B.z - A.z)
              const m = { x: (A.x + B.x) / 2, z: (A.z + B.z) / 2 }
              const dm = Math.hypot(m.x - pt.x, m.z - pt.z)
              if (gap > 6 && gap < 90 && dm < Math.max(8, gap / 2) && (!pair || dm < pair.dm)) pair = { A, B, gap, m, dm }
            }
          if (pair) {
            const sa = placeSize('torre', pair.A.variant)
            const sb = placeSize('torre', pair.B.variant)
            const gw = Math.max(3, pair.gap - (Math.min(sa.w, sa.d) + Math.min(sb.w, sb.d)) / 2 + 1)
            return { x: pair.m.x, z: pair.m.z, y: Math.max(pair.A.y, pair.B.y), ry: Math.atan2(pair.B.x - pair.A.x, pair.B.z - pair.A.z), w: size.w, d: gw, h: size.h, flank: true }
          }
        }
        // Junto a una muralla, reja o baranda: se mete en ella (y si tiene torres, entre dos torres)
        let wall = null
        let wd = 10
        for (const q of Object.values(d.places || {})) {
          if (q.type !== 'muralla' && q.type !== 'baranda') continue
          const pts = linePts(q)
          const TW = q.type === 'muralla' ? WALL_TOWER[q.variant || 'medieval'] || 0 : 0
          let run = 0
          for (let i = 0; i < pts.length - 1; i++) {
            const A = pts[i]
            const B = pts[i + 1]
            const dx = B.x - A.x
            const dz = B.z - A.z
            const l2 = dx * dx + dz * dz || 1
            const len = Math.sqrt(l2)
            const t = Math.max(0, Math.min(1, ((pt.x - A.x) * dx + (pt.z - A.z) * dz) / l2))
            const dd = Math.hypot(pt.x - (A.x + dx * t), pt.z - (A.z + dz * t))
            if (dd < wd) {
              wd = dd
              wall = { x: A.x + dx * t, z: A.z + dz * t, ry: Math.atan2(dx, dz) }
              // Torres de la muralla cada TW metros desde su punta: si entra entre dos, va al medio
              if (TW && size.d <= TW + 4) {
                const at = run + t * len
                const k = Math.floor(at / TW)
                const mid = (k + 0.5) * TW - run
                if (mid > 0 && mid < len) {
                  wall.x = A.x + (dx / len) * mid
                  wall.z = A.z + (dz / len) * mid
                  wall.between = TW
                }
              }
            }
            run += len
          }
        }
        if (wall) return { x: wall.x, z: wall.z, ry: wall.ry, w: size.w, d: wall.between && size.d > 12 ? wall.between : size.d, h: size.h }
        return { x: pt.x, z: pt.z, ry: best ? Math.atan2(-best.dz, best.dx) : 0, w: size.w, d: size.d, h: size.h }
      }
      if (best) {
        const m = d.road / 2 + 2
        const w = Math.max(6, Math.min(size.w, best.l - 2 * m))
        const sAl = Math.max(m + w / 2, Math.min(best.l - m - w / 2, best.t * best.l))
        return {
          x: best.a.x + (best.dx / best.l) * sAl,
          z: best.a.z + (best.dz / best.l) * sAl,
          y: best.a.y + 0.05,
          ry: Math.atan2(-best.dz, best.dx),
          w,
          d: size.d,
          h: size.h,
        }
      }
    }
    const m = d.road / 2 + SIDEWALK_W + 0.4
    const block = blockId && d.blocks[blockId]
    if (block) {
      const P = block.n.map((k) => d.nodes[k])
      const cx = P.reduce((s, q) => s + q.x, 0) / 4
      const cz = P.reduce((s, q) => s + q.z, 0) / 4
      let best = null
      for (let i = 0; i < 4; i++) {
        const a = P[i]
        const b = P[(i + 1) % 4]
        const L = Math.hypot(b.x - a.x, b.z - a.z) || 1
        const tx = (b.x - a.x) / L
        const tz = (b.z - a.z) / L
        let nx = -tz
        let nz = tx
        if ((cx - a.x) * nx + (cz - a.z) * nz < 0) {
          nx = -nx
          nz = -nz
        }
        const dist = (pt.x - a.x) * nx + (pt.z - a.z) * nz
        if (!best || dist < best.dist) {
          // Fondo: hasta las esquinas del lado opuesto
          const c = P[(i + 2) % 4]
          const e = P[(i + 3) % 4]
          const depth = Math.min((c.x - a.x) * nx + (c.z - a.z) * nz, (e.x - a.x) * nx + (e.z - a.z) * nz)
          best = { dist, a, L, tx, tz, nx, nz, depth }
        }
      }
      const w = Math.max(3, Math.min(size.w, best.L - 2 * m))
      const dd = size.walk ? size.d : Math.max(3, Math.min(size.d, best.depth - 2 * m))
      const along = (pt.x - best.a.x) * best.tx + (pt.z - best.a.z) * best.tz
      const mm = size.walk ? d.road / 2 + SIDEWALK_W / 2 : m
      const sAl = Math.max(mm + w / 2, Math.min(best.L - mm - w / 2, along))
      // Paradas y bocas de subte van sobre la vereda
      const off = size.walk ? d.road / 2 + SIDEWALK_W / 2 : m + dd / 2
      return {
        maxW: Math.max(3, best.L - 2 * m),
        maxD: Math.max(3, best.depth - 2 * m),
        sx: best.a.x + best.tx * sAl,
        sz: best.a.z + best.tz * sAl,
        x: best.a.x + best.tx * sAl + best.nx * off,
        z: best.a.z + best.tz * sAl + best.nz * off,
        ry: Math.atan2(-best.nx, -best.nz),
        w,
        d: dd,
        h: size.h,
      }
    }
    // Fuera de una manzana: junto a la calle más cercana
    let best = null
    let bd = Infinity
    for (const [a, b] of streetSegs) {
      const dx = b.x - a.x
      const dz = b.z - a.z
      const l2 = dx * dx + dz * dz || 1
      const t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.z - a.z) * dz) / l2))
      const sx = a.x + dx * t
      const sz = a.z + dz * t
      const dd = Math.hypot(pt.x - sx, pt.z - sz)
      if (dd < bd) {
        bd = dd
        best = { sx, sz, dx, dz }
      }
    }
    if (!best || bd > d.road / 2 + SIDEWALK_W + size.d + 25) return { x: pt.x, z: pt.z, ry: 0, ...size }
    let ry = Math.atan2(-best.dz, best.dx)
    let fx = Math.sin(ry)
    let fz = Math.cos(ry)
    if (fx * (best.sx - pt.x) + fz * (best.sz - pt.z) < 0) {
      ry += Math.PI
      fx = -fx
      fz = -fz
    }
    const off = size.walk ? d.road / 2 + SIDEWALK_W / 2 : d.road / 2 + SIDEWALK_W + 0.3 + size.d / 2
    return { x: best.sx - fx * off, z: best.sz - fz * off, ry, ...size }
  }

  // Punto del mouse sobre el piso (manzana, calle o terreno)
  // Lo que se tocó de verdad: si es algo elevado (tablero, esquina en el aire), ese punto y no el pasto de abajo
  const hitPoint = (e) => {
    if (e.point && e.point.y > Math.max(0, heightAt(docRef.current.terrain, e.point.x, e.point.z)) + 1.5) return { x: e.point.x, y: e.point.y, z: e.point.z }
    return groundPoint(e)
  }
  const groundPoint = (e) => {
    const u = e.object.userData
    if (u.blockId || u.road) return { x: e.point.x, y: e.point.y, z: e.point.z }
    const p = rayTerrain(docRef.current.terrain, e.ray)
    return p ? { ...p, y: Math.max(0, p.y) } : null
  }

  // Vías y calles con exactamente el mismo sistema: cuadra por cuadra, Shift sigue desde la última esquina
  const railTool = streetTool && tool !== 'puente' && ['tranviaCalle', 'tranvia', 'tren', 'empedrado', 'empedradoTram'].includes(variant || (tool === 'via' ? 'tranviaCalle' : 'calle')) && !(tool === 'bajoNivel' || tool === 'elevado' || (options.level && options.level !== 'nivel'))
  // Línea de tranvía en curso: los tramos que se van trazando (Shift) se suman a la misma línea numerada
  const tramLineRef = useRef(null)
  useEffect(() => {
    if (!chain) tramLineRef.current = null
  }, [chain])
  const tramLine = (d) => {
    const before = new Set(Object.keys(d.lines || {}))
    // Vías de tren nuevas cerca de una estación central: la estación se vuelve a enganchar (adapta todas las que llegan)
    const out = assignTramLines(dedupeTramLanes(connectStations(roundTramCorners(roundTrainCorners(joinTrackEnds(tramThroughRings(d)))))), tramLineRef.current)
    if (!tramLineRef.current) {
      const fresh = Object.keys(out.lines || {}).filter((k) => !before.has(k))
      if (fresh.length) tramLineRef.current = fresh[fresh.length - 1]
    }
    return out
  }
  const snapPoint = (p) => {
    // Vías: aunque se trace desde el aire (clic en un techo), se engancha a la esquina de calle más cercana
    const id = nearestNode(docRef.current.nodes, p.x, p.z, 8) || (railTool ? streetCorner(docRef.current, p.x, p.z) || nearestStreetNode(docRef.current, p.x, p.z, 45) : null)
    if (id) return { id, ...docRef.current.nodes[id] }
    // Puente o calle peatonal: la punta se engancha a la punta (o al trazo) de un sendero cercano (≤ 12 m)
    if (tool === 'puente' || tool === 'calle') {
      let best = null
      for (const q of Object.values(docRef.current.places || {})) {
        if (q.type !== 'sendero' || !(q.pts?.length > 1)) continue
        for (const c of [q.pts[0], q.pts[q.pts.length - 1]]) {
          const dd = Math.hypot(c.x - p.x, c.z - p.z)
          if (dd < 12 && (!best || dd < best.dd)) best = { dd, x: c.x, z: c.z }
        }
      }
      if (best) return { ...p, x: best.x, z: best.z, y: Math.max(0, heightAt(docRef.current.terrain, best.x, best.z)) }
    }
    return { ...p, y: Math.max(0, heightAt(docRef.current.terrain, p.x, p.z)) }
  }

  // Senderos, murallas y barandas se enganchan a lo que tocan: puntas y tramos de otras líneas y calles
  const lineSnap = (p) => {
    if (!p) return p
    const d = docRef.current
    let best = null
    const take = (x, z, dist, lim) => {
      if (dist < lim && (!best || dist < best.d)) best = { d: dist, x, z }
    }
    for (const q of Object.values(d.places || {})) {
      if (!PLACES[q.type]?.line) continue
      const pts = linePts(q)
      for (const c of [pts[0], pts[pts.length - 1]]) take(c.x, c.z, Math.hypot(c.x - p.x, c.z - p.z) * 0.5, 3)
      for (let i = 0; i < pts.length - 1; i++) {
        const A = pts[i]
        const B = pts[i + 1]
        const dx = B.x - A.x
        const dz = B.z - A.z
        const t = Math.max(0, Math.min(1, ((p.x - A.x) * dx + (p.z - A.z) * dz) / (dx * dx + dz * dz || 1)))
        take(A.x + dx * t, A.z + dz * t, Math.hypot(A.x + dx * t - p.x, A.z + dz * t - p.z), Math.max(2, (q.w || 3) / 2 + 1))
      }
    }
    if (!best) {
      const h = nearestOnStreet(d, p.x, p.z, 7)
      if (h) best = h
    }
    return best ? { ...p, x: best.x, z: best.z, y: Math.max(p.y, heightAt(d.terrain, best.x, best.z)) } : p
  }

  const applyBlockTool = (id, first) => {
    let d = docRef.current
    if (!id || !d.blocks[id]) return
    if (toolDef.use) d = setUse(d, id, toolDef.use, variant, ERA_USES.includes(toolDef.use) ? options.era : undefined, FLOOR_CHOICES[toolDef.use] ? options.floors?.[toolDef.use] || 0 : undefined)
    else if (tool === 'altura') {
      if (!first) return
      d = raiseBlock(d, id, shift ? -options.step : options.step)
    }
    if (d !== docRef.current) commit(d)
  }

  const applyLot = (e) => {
    const u = e.object.userData
    if (u.blockId && !docRef.current.blocks[u.blockId]?.loose) return
    const p = u.blockId ? { x: e.point.x, z: e.point.z } : rayTerrain(docRef.current.terrain, e.ray)
    if (!p) return
    const use = toolDef.use
    const ang = ((options.turn || 0) * Math.PI) / 180
    const size = lotSize(use, options.lotScale)
    // Hilera: el primer lote fija la grilla (girada); los siguientes quedan pegados y con la misma orientación
    const dr = drag.current
    if (dr && dr.type === 'lot' && !dr.origin && ang) dr.origin = lotCell(p.x, p.z, size, ang)
    // Entre una lectura del mouse y la otra se rellenan los lotes del medio (si no, arrastrando rápido quedaban huecos)
    const last = dr?.type === 'lot' ? dr.last : null
    const step = Math.min(size.w, size.d) / 2
    const n = last ? Math.min(80, Math.ceil(Math.hypot(p.x - last.x, p.z - last.z) / step)) : 0
    let d = docRef.current
    for (let i = n ? 1 : 0; i <= n; i++) {
      const t = n ? i / n : 1
      const q = last ? { x: last.x + (p.x - last.x) * t, z: last.z + (p.z - last.z) * t } : p
      d = addLot(d, q.x, q.z, size, use, variant, ERA_USES.includes(use) ? options.era : undefined, FLOOR_CHOICES[use] ? options.floors?.[use] || 0 : undefined, ang, dr?.origin || null)
    }
    if (dr?.type === 'lot') dr.last = { x: p.x, z: p.z }
    if (d !== docRef.current) commit(d)
  }

  // Hilera de lotes: el primero queda donde se hace clic (con el giro elegido) y arrastrando se estira
  // una fila RECTA en la misma línea (eje del lote más parecido al arrastre); se ponen todos al soltar
  const startLotRow = (e) => {
    const p = rayTerrain(docRef.current.terrain, e.ray)
    if (!p) return
    const use = toolDef.use
    const size = lotSize(use, options.lotScale)
    const ang = ((options.turn || 0) * Math.PI) / 180
    const origin = ang ? lotCell(p.x, p.z, size, ang) : null
    const c0 = lotCell(p.x, p.z, size, ang, origin)
    const pose = (x, z) => ({ x, y: Math.max(0, heightAt(docRef.current.terrain, x, z)), z, w: size.w, d: size.d, h: 2, ry: ang })
    const era = ERA_USES.includes(use) ? options.era : undefined
    const floors = FLOOR_CHOICES[use] ? options.floors?.[use] || 0 : undefined
    const v = variant
    drag.current = {
      type: 'row',
      lot: true,
      c0,
      size,
      ang,
      pose,
      poses: [pose(c0.x, c0.z)],
      finish: (poses) => {
        let d = docRef.current
        for (const q of poses || []) d = addLot(d, q.x, q.z, size, use, v, era, floors, ang, origin)
        if (d !== docRef.current) {
          checkpoint()
          commit(d)
        }
      },
    }
  }
  const lotRowPoses = (d, p) => {
    const c = Math.cos(d.ang)
    const s = Math.sin(d.ang)
    const U = { x: c, z: -s }
    const V = { x: s, z: c }
    const dx = p.x - d.c0.x
    const dz = p.z - d.c0.z
    const du = dx * U.x + dz * U.z
    const dv = dx * V.x + dz * V.z
    const alongU = Math.abs(du) / d.size.w >= Math.abs(dv) / d.size.d
    const A = alongU ? U : V
    const st = alongU ? d.size.w : d.size.d
    const k = Math.round((alongU ? du : dv) / st)
    const n = Math.min(60, Math.abs(k))
    const sg = Math.sign(k) || 1
    const out = []
    for (let i = 0; i <= n; i++) out.push(d.pose(d.c0.x + A.x * st * i * sg, d.c0.z + A.z * st * i * sg))
    return out
  }

  // Tramos de líneas: arrastrar sobre una muralla/sendero/baranda marca un pedazo (Borrar lo saca, Cambiar lo deja aparte para editarlo)
  const lineHit = (e) => {
    const id = e.object.userData.placeId
    const q = id && docRef.current.places?.[id]
    if (!q || !PLACES[q.type]?.line) return null
    const pts = placeLinePts(q)
    return { id, q, pts, s: lineProject(pts, e.point.x, e.point.z) }
  }
  const startCut = (h, mode) => {
    const d = { type: 'cut', id: h.id, pts: h.pts, a: h.s, b: h.s, mode }
    d.finish = (dd) => {
      const q = docRef.current.places?.[dd.id]
      if (!q) return
      let a = Math.min(dd.a, dd.b)
      let b = Math.max(dd.a, dd.b)
      const L = lineLength(dd.pts)
      const click = b - a < 1.5
      if (dd.mode === 'edit' && click) {
        onPick({ kind: 'place', id: dd.id })
        setSel([dd.id])
        return
      }
      if (click) {
        // Un clic borra un pedazo: en murallas con torres, de torre a torre; si no, 6 m
        const T = q.type === 'muralla' ? WALL_TOWER[q.variant || 'medieval'] || 0 : 0
        if (T >= 8) {
          const g = (q.s0 || 0) + a
          const k = Math.floor(g / T)
          a = k * T - (q.s0 || 0)
          b = a + T
        } else {
          a -= 3
          b += 3
        }
        a = Math.max(0, a)
        b = Math.min(L, b)
      }
      checkpoint()
      const r = splitLine(docRef.current, dd.id, a, b, dd.mode === 'edit')
      commit(r.doc)
      if (dd.mode === 'edit' && r.mid) {
        onPick({ kind: 'place', id: r.mid })
        setSel([r.mid])
      } else setSel([])
    }
    drag.current = d
    setCutRange({ id: h.id, a: h.s, b: h.s })
  }

  // Rotonda bajo el punto (anillo o isla): centro a ≤ R + ancho del anillo + 3 m
  const roundAt = (p) => {
    if (!p) return null
    let best = null
    for (const [id, ro] of Object.entries(docRef.current.roundabouts || {})) {
      const dd = Math.hypot(p.x - ro.x, p.z - ro.z)
      if (dd < ro.R + 8 && (!best || dd < best.dd)) best = { id, dd }
    }
    return best?.id || null
  }

  const applyErase = (e) => {
    const u = pickTarget(docRef.current, e, rayTerrain(docRef.current.terrain, e.ray))
    let d = docRef.current
    const rid = !u.placeId && roundAt(rayTerrain(docRef.current.terrain, e.ray) || e.point)
    if (rid) d = removeRoundabout(d, rid)
    else if (u.placeId) d = deletePlace(d, u.placeId)
    else if (u.blockId) d = deleteBlock(d, u.blockId)
    else {
      const key = roadKeyOf(e)
      if (key) d = deleteStreet(d, key)
    }
    if (d !== docRef.current) commit(d)
  }

  const brushAt = (ray) => {
    const p = rayTerrain(docRef.current.terrain, ray)
    if (!p) return
    const d = docRef.current
    brush(d.terrain, p.x, p.z, options.brushSize, tool, shift !== (options.brushMode === 'reducir'), variant, d.waterKind)
    commit({ ...d, terrainRev: d.terrainRev + 1 })
  }

  const startMove = (ids, p) => {
    const P = docRef.current.places || {}
    const items = ids.filter((id) => P[id]).map((id) => ({ id, orig: P[id] }))
    if (items.length && p) drag.current = { type: 'move', items, start: p, moved: false }
  }

  // Girar la selección alrededor de su centro (a grados) o borrarla
  useEffect(() => {
    const key = (e) => {
      const ids = selRef.current
      // Lote suelto elegido: Supr / Backspace lo borra
      const lot = pickedLotRef.current
      if (!ids.length && lot && (e.code === 'Delete' || e.code === 'Backspace')) {
        const t0 = e.target
        if (t0 && (t0.tagName === 'INPUT' || t0.tagName === 'TEXTAREA' || t0.isContentEditable)) return
        if (!docRef.current.blocks?.[lot]) return
        e.preventDefault()
        e.stopImmediatePropagation()
        checkpoint()
        commit(deleteBlock(docRef.current, lot))
        setPickedLot(null)
        onPick?.(null)
        return
      }
      if (!ids.length) return
      const t = e.target
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable) && t.type !== 'range') return
      const P = docRef.current.places || {}
      const items = ids.filter((id) => P[id])
      if (!items.length) return setSel([])
      if (e.code === 'KeyG' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault()
        e.stopImmediatePropagation()
        const a = ((e.altKey ? 15 : 45) * (e.shiftKey ? -1 : 1) * Math.PI) / 180
        const cx = items.reduce((s0, id) => s0 + P[id].x, 0) / items.length
        const cz = items.reduce((s0, id) => s0 + P[id].z, 0) / items.length
        const rot = (x, z) => {
          const dx = x - cx
          const dz = z - cz
          return { x: +(cx + dx * Math.cos(a) + dz * Math.sin(a)).toFixed(2), z: +(cz - dx * Math.sin(a) + dz * Math.cos(a)).toFixed(2) }
        }
        checkpoint()
        setDoc(applyPatches(docRef.current, items.map((id) => {
          const q = P[id]
          return [id, { ...rot(q.x, q.z), ry: (q.ry || 0) + a, ...(q.pts ? { pts: q.pts.map((c) => rot(c.x, c.z)) } : {}) }]
        })))
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        e.stopImmediatePropagation()
        checkpoint()
        let d = docRef.current
        for (const id of items) d = deletePlace(d, id)
        setDoc(d)
        setSel([])
      } else if (e.key === 'Escape') {
        setSel([])
      }
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [setDoc, checkpoint])

  // Poses de la fila desde la primera hasta el punto del mouse
  const rowPoses = (d, b) => {
    const a = d.start
    const dx = b.x - a.x
    const dz = b.z - a.z
    const L = Math.hypot(dx, dz)
    const size = placeSize(toolDef.place, variant)
    const r0 = d.pose0.ry || 0
    const ux = dx / (L || 1)
    const uz = dz / (L || 1)
    const w = d.pose0.w ?? size.w
    const dd = d.pose0.d ?? size.d
    const ext = w * Math.abs(Math.cos(r0) * ux - Math.sin(r0) * uz) + dd * Math.abs(Math.sin(r0) * ux + Math.cos(r0) * uz)
    // Árboles: la copa es más ancha que el tronco
    let step = Math.max(ext + Math.max(0.4, ext * 0.12), toolDef.place === 'arbol' ? 6 : 0, rowSpacing(toolDef.place, variant))
    if (snapStep) step = Math.max(snapStep, Math.ceil(step / snapStep - 1e-6) * snapStep)
    if (L < Math.max(2, step * 0.6)) return [d.pose0]
    const n = Math.min(60, Math.floor(L / step + 0.5) + 1)
    const out = []
    for (let k = 0; k < n; k++) {
      const x = a.x + ux * step * k
      const z = a.z + uz * step * k
      const pt = { x, z, y: Math.max(0, heightAt(docRef.current.terrain, x, z)) }
      if (k === 0) out.push(d.pose0)
      else if (size.spot) out.push({ ...d.pose0, x, z, y: pt.y })
      else out.push(turned({ y: pt.y, ...placePose(pt, blockAt(pt), size) }))
    }
    return out
  }

  // Semáforo cerca de un cruce: arma la esquina entera (uno por cada calle que llega, a la derecha de
  // quien llega, y peatonales a los dos lados de cada senda). null si no hay cruce cerca.
  const cornerSet = (pose) => {
    let d = docRef.current
    if (variant === 'peatonal') return null
    const HW = { autopista: 13.5, autovia: 10.5, bulevar: 14, avenida: 10, peatonal: 3 }
    const hwE = (e) => e.hw || HW[e.kind] || d.road / 2
    const atOf = (dd) => {
      const at = {}
      for (const e of deriveEdges(dd).values()) {
        if (e.rail || e.kind === 'peatonal' || e.bridge) continue
        for (const n of [e.a, e.b]) (at[n] ||= []).push(e)
      }
      return at
    }
    let at = atOf(d)
    // Esquina más cercana (también las de 2 calles: pueden ser parte de un cruce partido en varias esquinas)
    let node = null
    let bd = Infinity
    for (const [n, list] of Object.entries(at)) {
      const N = d.nodes[n]
      const big = Math.max(...list.map(hwE))
      const dd = Math.hypot(N.x - pose.x, N.z - pose.z)
      if (dd < big + 14 && dd < bd && list.length >= 2) (bd = dd), (node = n)
    }
    if (!node) return null
    // Cruce partido en varias esquinas pegadas (calles anchas, de estilos distintos): se juntan en una sola
    {
      const N0 = d.nodes[node]
      const big0 = Math.max(...at[node].map(hwE))
      const inB = (k) => Object.values(d.blocks).some((b) => b.n.includes(k))
      const ring = new Set(Object.values(d.roundabouts || {}).flatMap((r) => r.ring || []))
      const near = Object.keys(at).filter((n) => {
        if (n === node || ring.has(n)) return false
        const M = d.nodes[n]
        if ((M.lv || 0) !== (N0.lv || 0) || M.lot) return false
        return Math.hypot(M.x - N0.x, M.z - N0.z) < Math.max(big0, ...at[n].map(hwE)) + 4
      })
      const keep = inB(node) ? node : near.find(inB) || node
      const all = [node, ...near].filter((n) => n === keep || !inB(n))
      if (all.length > 1) {
        if (!inB(keep)) {
          const cx = all.reduce((s, n) => s + d.nodes[n].x, 0) / all.length
          const cz = all.reduce((s, n) => s + d.nodes[n].z, 0) / all.length
          d = { ...d, nodes: { ...d.nodes, [keep]: { ...d.nodes[keep], x: cx, z: cz } } }
        }
        for (const n of all) if (n !== keep) d = mergeNodes(d, n, keep)
        node = keep
        at = atOf(d)
      }
    }
    if (!at[node] || at[node].length < 3) return null
    const N = d.nodes[node]
    const list = at[node]
    const hwOf = (e) => e.hw || HW[e.kind] || d.road / 2
    const big = Math.max(...list.map(hwOf))
    const yAt = (x, z) => (N.lv ? nodeY(N) : Math.max(0, heightAt(d.terrain, x, z)))
    const out = []
    const put = (x, z, ry, v, faceRel) => out.push({ x, z, y: yAt(x, z), ry, variant: v, ...placeSize('semaforo', v), ...(faceRel != null ? { faceRel } : {}) })
    for (const e of list) {
      const P = sampleEdge(d, e.a, e.b)
      const Q = e.a === node ? P : [...P].reverse()
      const l = Math.hypot(Q[1].x - Q[0].x, Q[1].z - Q[0].z) || 1
      const ux = (Q[1].x - Q[0].x) / l
      const uz = (Q[1].z - Q[0].z) / l
      // Derecha de quien llega al cruce por esta calle
      const rx = uz
      const rz = -ux
      const hw = hwOf(e)
      const total = P.reduce((s, p, i) => (i ? s + Math.hypot(p.x - P[i - 1].x, p.z - P[i - 1].z) : 0), 0)
      const inOk = !e.oneway || (e.oneway === 1 ? e.b === node : e.a === node)
      if (inOk) {
        const x = N.x + ux * (big + 0.8) + rx * (hw + 1.2)
        const z = N.z + uz * (big + 0.8) + rz * (hw + 1.2)
        const ry = Math.atan2(-rx, -rz)
        put(x, z, ry, variant || 'brazo', Math.atan2(ux, uz) - ry)
      }
      // Peatonales en las dos puntas de la senda (si la cuadra es larga como para que haya senda)
      if (total >= big * 2 + 8)
        for (const s of [1, -1]) {
          const x = N.x + ux * (big + 2.6) + rx * s * (hw + 1.2)
          const z = N.z + uz * (big + 2.6) + rz * s * (hw + 1.2)
          put(x, z, Math.atan2(-rx * s, -rz * s), 'peatonal')
        }
    }
    return { node, poses: out, r: big + 14, doc: d }
  }

  const placeMany = (poses) => {
    checkpoint()
    let d = docRef.current
    if (toolDef.place === 'semaforo' && poses.length === 1) {
      const set = cornerSet(poses[0])
      if (set) {
        // Los semáforos que ya había en esa esquina se reemplazan por el juego completo
        d = set.doc
        const N = d.nodes[set.node]
        for (const [id, q] of Object.entries(d.places || {})) if (q.type === 'semaforo' && Math.hypot(q.x - N.x, q.z - N.z) < set.r) d = deletePlace(d, id)
        poses = set.poses
      }
    }
    let newId = null
    const ids = []
    for (const pose of poses) {
      // Si cae encima de otro local, el nuevo lo reemplaza
      for (const [id, q] of Object.entries(d.places || {})) {
        if (PLACES[q.type]?.free || PLACES[q.type]?.line) continue // murallas y barandas no se reemplazan
        // Un árbol solo reemplaza a otro árbol (y nada reemplaza árboles salvo otro árbol encima)
        // Árboles, carruajes y barcos no borran nada ni los borra otra cosa (solo uno igual encima)
        const DECOR = ['arbol', 'carruaje', 'barco', 'puesto']
        if ((DECOR.includes(toolDef.place) || DECOR.includes(q.type)) && toolDef.place !== q.type) continue
        // Un portón se mete entre torres, murallas y calles: solo reemplaza a otro portón
        if (toolDef.place === 'puerta' && q.type !== 'puerta') continue
        const qs = { ...placeSize(q.type, q.variant), ...(q.w ? { w: q.w, d: q.d } : {}) }
        if (rectsOverlap(pose, { ...q, ...qs })) d = deletePlace(d, id)
      }
      newId = `p${d.nextId}`
      ids.push(newId)
      d = addPlace(d, { type: toolDef.place, variant, ...pose, ...(ERA_PLACES.includes(toolDef.place) && options.placeEra !== 'original' ? { era: options.placeEra } : {}) })
    }
    // Paradas y estaciones: nombre de su calle (y esquina) de entrada; el diálogo de nombre lo deja cambiar
    if (STATION_TYPES.includes(toolDef.place)) d = nameStations(d, ids)
    if (toolDef.place === 'tren') d = connectStations(fitTrainStops(d, ids))
    if (toolDef.place === 'tallerTren') d = connectStations(d)
    if (toolDef.place === 'tranvia') d = fitTramStops(d, ids)
    // Una enfrente de otra (del otro lado de la misma vía) = una sola de ida y vuelta
    if (toolDef.place === 'tren' || toolDef.place === 'tranvia') d = mergeFacingStops(d)
    commit(d)
    setSel(ids)
    // Estaciones y comisarías: pedir el nombre enseguida (si se puso uno solo)
    if (poses.length === 1 && ['tren', 'subte', 'colectivo', 'tranvia', 'comisaria', 'bomberos', 'obelisco', 'torre', 'puerta', 'estatua', 'fuente', 'aeropuerto'].includes(toolDef.place)) onName('place', newId)
  }


  // El auto más cercano al rayo del mouse (no hace falta acertarle justo): estacionados y los que circulan
  const carAt = (e) => {
    const o = e.ray.origin
    const dv = e.ray.direction
    const hitT = e.distance ?? Infinity
    let best = null
    const pool = [...cars.filter((c) => c.parked || c.ri === undefined), ...live.cars.map((l) => ({ ...l.c, x: l.x, y: l.y, z: l.z, ry: l.ry, src: l.c }))]
    for (const c of pool) {
      const vx = c.x - o.x
      const vy = c.y + 0.8 - o.y
      const vz = c.z - o.z
      const t = vx * dv.x + vy * dv.y + vz * dv.z
      if (t < 0 || t > hitT + 6) continue
      const d = Math.hypot(vx - dv.x * t, vy - dv.y * t, vz - dv.z * t)
      const tol = Math.max(2.2, t * 0.012)
      if (d < tol && (!best || t < best.t)) best = { t, c }
    }
    return best?.c || null
  }

  const onPointerDown = (e) => {
    if (!active || e.button !== 0) return
    e.stopPropagation()
    const u = pickTools ? pickTarget(docRef.current, e, rayTerrain(docRef.current.terrain, e.ray)) : e.object.userData
    if (tool === 'manzanas' || freeArea || tool === 'borrarZona') {
      const p = rayTerrain(docRef.current.terrain, e.ray)
      if (p) drag.current = { type: freeArea ? 'park' : tool === 'manzanas' ? 'rect' : 'zone', place: toolDef.place, variant, start: p }
    } else if (streetTool) {
      const p = groundPoint(e)
      if (!p) return
      const pt = snapPoint(p)
      const ch = chain || extendStart(p)
      if (!ch) return setChain(pt)
      const more = e.shiftKey || !!extendRef.current
      // Calles y vías con el mismo sistema: kind = calle / tranviaCalle / tranvia / tren
      const kind = tool === 'puente' ? 'puente' : variant || (tool === 'via' ? 'tranviaCalle' : 'calle')
      // Nivel: bajo tierra (trinchera), a nivel o elevada (viaducto); las rampas salen solas al conectar
      const lv = tool === 'bajoNivel' ? LEVEL_Y.bajo : tool === 'elevado' ? LEVEL_Y.alto : tool === 'puente' ? 0 : LEVEL_Y[options.level || 'nivel']
      // Vías: si hay calle, siguen la calle (rieles en esas cuadras); si no, vía libre con la forma que se quiera
      const cobble = kind === 'empedrado' || kind === 'empedradoTram'
      const railOnStreet = (kind === 'tranviaCalle' || kind === 'tranvia' || kind === 'tren' || cobble) && !lv
      const path = railOnStreet && ch.id && pt.id ? streetPath(docRef.current, ch, pt) || pathOnStreets(docRef.current, ch.id, pt.id, 2.4) : null
      if (path) {
        checkpoint()
        let nd = docRef.current
        // Empedrar sobre calles que ya existen: cambia el piso de esas cuadras (y con tranvía, le suma los rieles)
        for (const k of path.keys) {
          if (cobble) nd = setPave(nd, k, 'adoquin')
          if (kind !== 'empedrado') nd = setLane(nd, k, kind === 'tren' ? 'tren' : 'tranvia')
        }
        if (kind !== 'empedrado') nd = tramLine(nd)
        commit(nd)
        if (more) setChain({ id: path.end, ...nd.nodes[path.end] })
        else {
          setChain(null)
          setLineEnd(null)
        }
        return
      }
      // Puente: uno o varios usos a la vez (autos, peatones, tranvía, tren)
      const bs = kind === 'puente' ? bridgeSetup(options.bridgeUses || (options.bridgeUse ? [options.bridgeUse] : ['autos'])) : null
      const rail = kind === 'tren' || kind === 'tranvia' ? kind : bs?.rail
      const road = ['autopista', 'autovia', 'avenida', 'bulevar'].includes(kind) ? kind : kind === 'bulevarTram' || kind === 'bulevarEmpedrado' ? 'bulevar' : bs?.kind
      const r = addStreet(docRef.current, ch, pt, kind === 'puente' ? variant || 'arco' : false, rail, { lv, kind: road, foot: bs?.foot })
      if ((kind === 'tranviaCalle' || kind === 'bulevarTram' || kind === 'empedradoTram') && r.key) r.doc = setLane(r.doc, r.key, 'tranvia')
      if ((cobble || kind === 'bulevarEmpedrado') && r.key) r.doc = setPave(r.doc, r.key, 'adoquin')
      if (bs?.lane && r.key) r.doc = setLane(r.doc, r.key, bs.lane)
      if (bs?.pave && r.key) r.doc = setPave(r.doc, r.key, 'adoquin')
      if ((bs?.kind === 'peatonal' || bs?.foot) && r.key && options.bridgeRoof && options.bridgeRoof !== 'sin') r.doc = setStreetProp(r.doc, r.key, 'roof', options.bridgeRoof)
      // Unión automática: esquinas que se pisan (calles anchas o de estilos distintos) quedan en un solo cruce
      if (r.doc !== docRef.current) {
        const endP = r.doc.nodes[r.end]
        r.doc = rampOneways(sizeRingLanes(fixRingCycles(shortenBridges(passUnderCrossings(joinLowTracks(enlargeCrowdedRings(attachToRings(joinNearEnds(joinEndsOnRoads(joinLooseEnds(mergeJunctionClusters(liftLooseLowEnds(tidyNetwork(r.doc).doc)))))))))))))
        if (r.doc.smart) r.doc = smartTraffic(r.doc)
        if (endP && !r.doc.nodes[r.end]) r.end = nearestNode(r.doc.nodes, endP.x, endP.z, 25) || r.end
        if (['tranviaCalle', 'tranvia', 'tren', 'bulevarTram', 'empedradoTram'].includes(kind) || bs?.lane || bs?.rail) r.doc = tramLine(r.doc)
      }
      if (r.doc !== docRef.current) {
        checkpoint()
        commit(r.doc)
      }
      // Con Shift (o estirando) se sigue la misma calle; si no, termina acá
      if (more) setChain({ id: r.end, ...r.doc.nodes[r.end] })
      else {
        setChain(null)
        setLineEnd(null)
      }
    } else if (tool === 'barrio') {
      // Barrio: arrastrá un rectángulo (clic solo = 300 m); los huecos entre barrios se reparten solos
      const p = rayTerrain(docRef.current.terrain, e.ray) || groundPoint(e)
      if (p) drag.current = { type: 'barrioRect', start: p }
    } else if (placeDef?.line) {
      // Baranda: clic donde empieza y clic donde termina (Shift sigue desde ahí)
      const p = lineSnap(groundPoint(e))
      if (!p) return
      const sy = e.point && Math.abs(e.point.y - p.y) < 3 ? e.point.y : p.y
      const ch = chain || extendStart(p)
      if (!ch) return setChain({ ...p, y: sy })
      const X = extendRef.current && docRef.current.places?.[extendRef.current.placeId] ? extendRef.current : null
      const dx = p.x - ch.x
      const dz = p.z - ch.z
      const l = Math.hypot(dx, dz)
      if (l < 0.5) return
      checkpoint()
      const lineExtra = toolDef.place === 'muralla' ? { type: 'muralla', variant: variant || 'medieval', w: WALL_W[variant || 'medieval'] } : toolDef.place === 'sendero' ? { type: 'sendero', variant: variant || 'austro', w: PATH_W[variant || 'austro'], ...(options.pathRoof === 'con' ? { roof: true } : {}), ...(options.pathLevel === 'bajo' ? { lv: -4.2 } : {}) } : toolDef.place === 'costanera' ? { type: 'costanera', variant: variant || 'paris', w: COSTA_W[variant || 'paris'] } : { type: 'baranda', w: 0.4 }
      const curve = railAlongStreet(docRef.current, ch, p)
      if (X) {
        // Estirar la misma línea: se agregan puntos en la punta elegida
        const q = docRef.current.places[X.placeId]
        const old = linePts(q).map((c) => ({ x: c.x, z: c.z }))
        const seg = (curve || [ch, p]).map((c) => ({ x: +c.x.toFixed(2), z: +c.z.toFixed(2) }))
        const pts = X.end === 'b' ? [...old, ...seg.slice(1)] : [...seg.slice(1).reverse(), ...old]
        let tot = 0
        for (let i = 1; i < pts.length; i++) tot += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z)
        const xs = pts.map((c) => c.x)
        const zs = pts.map((c) => c.z)
        commit(updatePlace(docRef.current, X.placeId, { pts, d: tot, x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 }))
        setChain({ ...p, y: sy })
        return
      }
      if (curve) {
        const m = curve[Math.floor(curve.length / 2)]
        const pts = curve.map((c) => ({ x: +c.x.toFixed(2), z: +c.z.toFixed(2) }))
        commit(addPlace(docRef.current, { ...lineExtra, x: m.x, z: m.z, y: Math.max(ch.y, sy), ry: Math.atan2(dx, dz), d: l, pts }))
      } else commit(addPlace(docRef.current, { ...lineExtra, x: (p.x + ch.x) / 2, z: (p.z + ch.z) / 2, y: Math.max(ch.y, sy), ry: Math.atan2(dx, dz), d: l }))
      if (e.shiftKey) setChain({ ...p, y: sy })
      else {
        setChain(null)
        setLineEnd(null)
      }
    } else if (placeDef) {
      const p0 = groundPoint(e)
      if (!p0) return
      // Tocar uno del mismo tipo (o algo ya seleccionado) = seleccionarlo y poder arrastrarlo
      const hit = u.placeId && docRef.current.places?.[u.placeId]
      if (hit && (hit.type === toolDef.place || selRef.current.includes(u.placeId))) {
        const ids = selRef.current.includes(u.placeId) ? selRef.current : [u.placeId]
        setSel(ids)
        startMove(ids, rayTerrain(docRef.current.terrain, e.ray) || p0)
        return
      }
      const p = snapPt(p0)
      const pose = turned({ y: p.y, ...placePose(p, u.blockId ?? blockAt(p), placeSize(toolDef.place, variant)) })
      // Se pone al soltar: arrastrando arma una fila de varios iguales, alineados y separados por su tamaño
      drag.current = { type: 'row', start: p, pose0: pose, poses: [pose], finish: placeMany }
    } else if (tool === 'rotonda') {
      const p = groundPoint(e)
      if (!p) return
      const r = addRoundabout(docRef.current, p.x, p.z, variant || 'calle', options.roundEra || 'actual', options.roundR?.[variant || 'calle'])
      if (r.ok) {
        checkpoint()
        commit(r.doc)
      }
    } else if (tool === 'retorno') {
      const p = groundPoint(e)
      if (!p) return
      const r = addUTurn(docRef.current, p.x, p.z)
      if (r.ok) {
        checkpoint()
        commit(r.doc)
      } else {
        setFlash({ x: p.x, y: p.y + 3, z: p.z, text: r.why })
        clearTimeout(flashT.current)
        flashT.current = setTimeout(() => setFlash(null), 4500)
      }
    } else if (tool === 'unir') {
      const p = hitPoint(e)
      if (!p) return
      if (!joinFrom) {
        const id = nodeNear(docRef.current, p.x, p.z, 15)
        if (id) setJoinFrom({ id, ...docRef.current.nodes[id] })
      } else {
        const r = joinAt(docRef.current, joinFrom, p)
        if (r.ok) {
          checkpoint()
          commit(r.doc)
        }
        setJoinFrom(null)
      }
    } else if (tool === 'medir') {
      const p = groundPoint(e)
      if (p) setMeas((m) => [...m, { x: p.x, y: p.y, z: p.z }])
    } else if (tool === 'linea') {
      const D = lineDraft.get()
      const p = groundPoint(e)
      if (!D.editing || !p) return
      if (D.kind === 'subte') {
        // Subte: la estación de subte más cercana al clic (≤ 80 m)
        let best = null
        let bd = 80
        for (const [id, q] of Object.entries(docRef.current.places || {})) {
          if (q.type !== 'subte' || q.variant !== 'estacion') continue
          const dd = Math.hypot(q.x - p.x, q.z - p.z)
          if (dd < bd) (bd = dd), (best = id)
        }
        if (!best) return
        const P = docRef.current.places
        // Editando una línea que ya existe: tocar una de sus estaciones la saca; una nueva va donde menos alarga
        if (D.editing !== 'nueva' && D.stops.includes(best)) lineDraft.set({ stops: D.stops.filter((x) => x !== best) })
        else if (D.editing !== 'nueva') lineDraft.set({ stops: insertStop(D.stops, best, (id) => P[id]) })
        else if (D.stops[D.stops.length - 1] !== best) lineDraft.set({ stops: [...D.stops, best] })
        return
      }
      const r = trackPointNode(docRef.current, D.kind, p.x, p.z)
      const n = r?.id
      if (r && r.doc !== docRef.current) {
        checkpoint()
        commit(r.doc)
      }
      // Estación elegida = la línea para ahí aunque sea rápida (l.stops)
      if (!n) return
      const nodes = (r.doc || docRef.current).nodes
      if (D.editing !== 'nueva') {
        // Editar: tocar una estación de la línea la saca (y su punto); tocar un punto de la línea lo saca; lo nuevo se
        // mete donde menos alarga el recorrido
        if (r.station && (D.stations || []).includes(r.station)) {
          lineDraft.set({ stations: D.stations.filter((x) => x !== r.station), stops: D.stops.length > 2 ? D.stops.filter((x) => x !== n) : D.stops })
          return
        }
        if (!r.station && D.stops.includes(n) && D.stops.length > 2) {
          lineDraft.set({ stops: D.stops.filter((x) => x !== n) })
          return
        }
        lineDraft.set({ stops: D.stops.includes(n) ? D.stops : insertStop(D.stops, n, (id) => nodes[id]), ...(r.station ? { stations: [...new Set([...(D.stations || []), r.station])] } : {}) })
        return
      }
      if (D.stops[D.stops.length - 1] !== n) lineDraft.set({ stops: [...D.stops, n], ...(r.station ? { stations: [...new Set([...(D.stations || []), r.station])] } : {}) })
    } else if (tool === 'carril') {
      const key = roadKeyOf(e)
      if (!key) return
      checkpoint()
      drag.current = { type: 'lane' }
      const d = setLane(docRef.current, key, variant || 'tranvia')
      if (d !== docRef.current) commit(d)
    } else if (tool === 'cambiar') {
      const key = roadKeyOf(e)
      const P0 = docRef.current.places || {}
      const q0 = u.placeId && P0[u.placeId]
      const isLine = q0 && (PLACES[q0.type]?.line || PLACES[q0.type]?.zone)
      const add = e.metaKey || e.ctrlKey || (e.shiftKey && q0 && !isLine)
      const h = !e.shiftKey && !add && lineHit(e)
      if (add && q0) {
        // ⌘/Ctrl/Shift + clic: suma o saca de la selección (solo del mismo tipo de objeto)
        const cur = selRef.current.filter((id) => P0[id]?.type === q0.type)
        const next = cur.includes(u.placeId) ? cur.filter((id) => id !== u.placeId) : [...cur, u.placeId]
        setSel(next)
        setPickedLot(null)
        onPick(next.length ? { kind: 'place', id: next.includes(u.placeId) ? u.placeId : next[0] } : null)
        const p = rayTerrain(docRef.current.terrain, e.ray) || (e.point && { x: e.point.x, z: e.point.z })
        if (p && next.includes(u.placeId)) startMove(next, p)
      } else if (e.shiftKey && !q0) {
        // Shift + arrastrar en un lugar vacío: rectángulo de selección
        const p = rayTerrain(docRef.current.terrain, e.ray) || (e.point && { x: e.point.x, z: e.point.z })
        if (p) drag.current = { type: 'selBox', start: p }
      } else if (h) startCut(h, 'edit')
      else if (u.placeId && selRef.current.length > 1 && selRef.current.includes(u.placeId)) {
        // Tocar uno de la selección = arrastrar mueve a todos
        onPick({ kind: 'place', id: u.placeId })
        const p = rayTerrain(docRef.current.terrain, e.ray) || (e.point && { x: e.point.x, z: e.point.z })
        if (p) startMove(selRef.current, p)
      }
      else if (u.placeId) {
        setPickedLot(null)
        onPick({ kind: 'place', id: u.placeId })
        // Arrastrar con el mouse = moverlo (sin ir al menú)
        const q = docRef.current.places?.[u.placeId]
        const p = rayTerrain(docRef.current.terrain, e.ray) || (e.point && { x: e.point.x, z: e.point.z })
        if (q && p) {
          setSel([u.placeId])
          startMove([u.placeId], p)
        }
      }
      else if (u.blockId && docRef.current.blocks[u.blockId]?.loose) {
        // Lote suelto: tocarlo lo elige y arrastrarlo lo mueve entero
        onPick({ kind: 'block', id: u.blockId })
        setSel([])
        setPickedLot(u.blockId)
        const b = docRef.current.blocks[u.blockId]
        const p = rayTerrain(docRef.current.terrain, e.ray) || (e.point && { x: e.point.x, z: e.point.z })
        if (p) drag.current = { type: 'moveLot', id: u.blockId, start: p, orig: b.n.map((k) => [k, docRef.current.nodes[k]]), moved: false }
      }
      else if (roundAt(rayTerrain(docRef.current.terrain, e.ray) || e.point)) onPick({ kind: 'roundabout', id: roundAt(rayTerrain(docRef.current.terrain, e.ray) || e.point) })
      else if (key) onPick({ kind: 'street', id: key })
      else if (u.blockId) onPick({ kind: 'block', id: u.blockId })
    } else if (tool === 'nombrar') {
      const key = roadKeyOf(e)
      if (u.placeId) onName('place', u.placeId)
      else if (key) onName('street', key)
      else if (u.blockId) onName('block', u.blockId)
    } else if (tool === 'borrar') {
      const h = !e.shiftKey && lineHit(e)
      if (h) return startCut(h, 'erase')
      checkpoint()
      drag.current = { type: 'erase' }
      applyErase(e)
    } else if (tool === 'altura') {
      // Altura: arrastrá un rectángulo (sobre lo que sea) para levantarlo o hundirlo; clic en una manzana = solo esa
      const p = u.blockId ? { x: e.point.x, z: e.point.z } : rayTerrain(docRef.current.terrain, e.ray)
      if (p) drag.current = { type: 'lift', start: p, blockId: u.blockId, invert: e.shiftKey }
    } else if (blockTools) {
      if (!u.blockId) {
        // Parque sobre el pasto: se arrastra el tamaño como una plaza libre (no hace falta manzana)
        if (toolDef.use === 'parque') {
          const p = rayTerrain(docRef.current.terrain, e.ray)
          if (p) drag.current = { type: 'park', place: 'parque', variant, start: p }
          return
        }
        // Pasto: lote suelto (arrastrando, una hilera)
        if (!LOT_SIZES[toolDef.use]) return
        startLotRow(e)
        return
      }
      checkpoint()
      drag.current = { type: 'paint' }
      applyBlockTool(u.blockId, true)
    } else if (tool === 'agua' || tool === 'montana' || tool === 'playa') {
      checkpoint()
      // Copia nueva del terreno, así el deshacer conserva la anterior
      const d = docRef.current
      // waterKind: qué tipo de agua se pintó en cada punto (lago, laguna, río, mar)
      const next = { ...d, terrain: d.terrain.slice(), waterKind: d.waterKind ? d.waterKind.slice() : new Uint8Array(d.terrain.length), terrainRev: d.terrainRev + 1 }
      docRef.current = next
      drag.current = { type: 'brush' }
      brushAt(e.ray)
    }
  }

  const onPointerMove = (e) => {
    if (!active) {
      // Fuera de la herramienta (Mirar o moviendo la cámara) no queda nada resaltado
      if (hoverId) setHoverId(null)
      return
    }
    e.stopPropagation()
    const d = drag.current
    const u = pickTools && !d ? pickTarget(docRef.current, e, rayTerrain(docRef.current.terrain, e.ray)) : e.object.userData
    if (blockTools || pickTools) {
      let id = u.blockId ?? null
      if (pickTools && u.placeId) id = u.placeId
      if ((tool === 'borrar' || tool === 'cambiar') && !id) {
        const key = roadKeyOf(e)
        const st = key && docRef.current.streets?.[key]
        if (st && (tool === 'borrar' || st.bridge)) id = `s:${key}`
      }
      if (blockTools && u.placeId) id = null
      if (id !== hoverId) setHoverId(id)
    }
    // Herramientas que no resaltan nada: si quedó algo resaltado de antes, se borra
    if (!blockTools && !pickTools && tool !== 'carril' && hoverId) setHoverId(null)
    if (tool === 'carril') {
      const key = roadKeyOf(e)
      const id = key ? `e:${key}` : null
      if (id !== hoverId) setHoverId(id)
    }
    if (tool === 'medir') {
      const p = groundPoint(e)
      if (p) setMeasHover({ x: p.x, y: p.y, z: p.z })
    }
    if (tool === 'rotonda') {
      const p = groundPoint(e)
      const id = p && nodeNear(docRef.current, p.x, p.z, 15)
      const n = id && docRef.current.nodes[id]
      setJoinHover(p ? { x: n ? n.x : p.x, y: n ? n.y + (n.lv || 0) : p.y, z: n ? n.z : p.z, R: options.roundR?.[variant || 'calle'] || (ROUNDABOUT[variant] || ROUNDABOUT.calle).R } : null)
    }
    if (tool === 'unir') {
      const p = hitPoint(e)
      const id = p && nodeNear(docRef.current, p.x, p.z, joinFrom ? 10 : 15, joinFrom?.id)
      setJoinHover(id ? { id, ...docRef.current.nodes[id] } : p ? { x: p.x, y: p.y, z: p.z, free: true } : null)
    }
    if (tool === 'agua' || tool === 'montana' || tool === 'playa') setCursor(rayTerrain(docRef.current.terrain, e.ray))
    // Lote suelto (casas, edificios…): fantasma del lote con el giro elegido
    if (blockTools && LOT_SIZES[toolDef.use] && !drag.current?.lot && !(u.blockId && !docRef.current.blocks[u.blockId]?.loose)) {
      const p = u.blockId ? e.point : rayTerrain(docRef.current.terrain, e.ray)
      if (p) {
        const size = lotSize(toolDef.use, options.lotScale)
        const ang = ((options.turn || 0) * Math.PI) / 180
        const c = lotCell(p.x, p.z, size, ang, null)
        setGhost({ x: c.x, y: Math.max(0, heightAt(docRef.current.terrain, c.x, c.z)), z: c.z, w: size.w, d: size.d, h: 2, ry: ang })
      }
    } else if (blockTools && ghost) setGhost(null)
    if (placeDef) {
      const p0 = groundPoint(e)
      const p = p0 && snapPt(p0)
      if (p) setGhost(turned({ y: p.y, ...placePose(p, u.blockId ?? (u.placeId ? blockAt(p) : null), placeSize(toolDef.place, variant)) }))
    }
    if (tool === 'barrio' && zoneRef.current.length) {
      const p = groundPoint(e)
      if (p) setLineEnd(p)
    }
    if ((streetTool || placeDef?.line) && chain) {
      const p = groundPoint(e)
      if (p) setLineEnd(placeDef?.line ? p : snapPoint(p))
    }
    if (!d) return
    if (d.type === 'cut') {
      const p = e.point || groundPoint(e)
      if (!p) return
      d.b = lineProject(d.pts, p.x, p.z)
      setCutRange({ id: d.id, a: d.a, b: d.b })
      return
    }
    if (d.type === 'row') {
      const p = groundPoint(e)
      if (!p) return
      d.poses = d.lot ? lotRowPoses(d, p) : rowPoses(d, p)
      setRowGhosts(d.poses.length > 1 ? d.poses : null)
      if (d.poses.length > 1) setGhost(null)
      return
    }
    if (d.type === 'moveLot') {
      const p = rayTerrain(docRef.current.terrain, e.ray)
      if (!p) return
      const dx = p.x - d.start.x
      const dz = p.z - d.start.z
      if (!d.moved && Math.hypot(dx, dz) < 0.8) return
      if (!d.moved) {
        checkpoint()
        d.moved = true
      }
      d.dx = dx
      d.dz = dz
      {
        // Silueta del lote en su lugar nuevo (liviano: no rearma la ciudad)
        const P = d.orig.map(([, n]) => n)
        const cx = P.reduce((s0, n) => s0 + n.x, 0) / 4 + dx
        const cz = P.reduce((s0, n) => s0 + n.z, 0) / 4 + dz
        const gy = Math.max(0, heightAt(docRef.current.terrain, cx, cz))
        setRowGhosts([{ x: cx, y: gy, z: cz, w: Math.hypot(P[2].x - P[1].x, P[2].z - P[1].z), d: Math.hypot(P[1].x - P[0].x, P[1].z - P[0].z), h: 8, ry: Math.atan2(P[1].x - P[0].x, P[1].z - P[0].z) }])
      }
      return
    }
    if (d.type === 'move') {
      const p = rayTerrain(docRef.current.terrain, e.ray)
      if (!p) return
      const dx = p.x - d.start.x
      const dz = p.z - d.start.z
      if (!d.moved && Math.hypot(dx, dz) < 0.8) return
      if (!d.moved) {
        checkpoint()
        d.moved = true
      }
      // El primero manda (cuadrícula); los demás se corren lo mismo
      const q0 = d.items[0].orig
      const step = snapStep || 0
      const ox = (step ? Math.round((q0.x + dx) / step) * step : q0.x + dx) - q0.x
      const oz = (step ? Math.round((q0.z + dz) / step) * step : q0.z + dz) - q0.z
      d.patches = d.items.map(({ id, orig: q }) => {
        const nx = q.x + ox
        const nz = q.z + oz
        const line = PLACES[q.type]?.line
        const gy = Math.max(0, heightAt(docRef.current.terrain, nx, nz))
        return [id, { x: nx, z: nz, ...(q.pts ? { pts: q.pts.map((c) => ({ x: +(c.x + ox).toFixed(2), z: +(c.z + oz).toFixed(2) })) } : {}), ...(line ? {} : { y: Math.max(gy, q.y - heightAt(docRef.current.terrain, q.x, q.z) + gy) }) }]
      })
      // Liviano: solo la silueta en el lugar nuevo; la ciudad se rearma al soltar
      const T = docRef.current.terrain
      setRowGhosts(
        d.items.flatMap(({ orig: q }, i) => {
          const pt = d.patches[i][1]
          if (pt.pts) return stripBoxes(pt.pts.map((c) => ({ ...c, y: Math.max(0, heightAt(T, c.x, c.z)) })), 2)
          const sz = { ...placeSize(q.type, q.variant), ...(q.w ? { w: q.w, d: q.d } : {}) }
          return [{ x: pt.x, y: pt.y ?? q.y, z: pt.z, w: sz.w + 0.6, d: sz.d + 0.6, h: Math.min(sz.h || 3, 8), ry: q.ry || 0 }]
        }),
      )
      return
    }
    if (d.type === 'lift') {
      const p = rayTerrain(docRef.current.terrain, e.ray) || (e.point && { x: e.point.x, z: e.point.z })
      if (!p) return
      d.end = p
      const x = (d.start.x + p.x) / 2
      const z = (d.start.z + p.z) / 2
      setParkRect({ x, z, y: Math.max(0, heightAt(docRef.current.terrain, x, z)), w: Math.abs(p.x - d.start.x), d: Math.abs(p.z - d.start.z), h: 3 })
    } else if (d.type === 'rect' || d.type === 'park' || d.type === 'zone' || d.type === 'barrioRect' || d.type === 'selBox') {
      const p = rayTerrain(docRef.current.terrain, e.ray)
      if (!p) return
      d.end = p
      if (d.type === 'rect') setRect(planGrid(docRef.current, d.start, p, options.blockSize))
      else {
        const x = (d.start.x + p.x) / 2
        const z = (d.start.z + p.z) / 2
        setParkRect({ x, z, y: Math.max(0, heightAt(docRef.current.terrain, x, z)), w: Math.abs(p.x - d.start.x), d: Math.abs(p.z - d.start.z), h: d.type === 'zone' ? 40 : 1, zone: d.type === 'zone' })
      }
    } else if (d.type === 'paint') {
      applyBlockTool(u.blockId, false)
    } else if (d.type === 'lot') {
      applyLot(e)
    } else if (d.type === 'erase') {
      applyErase(e)
    } else if (d.type === 'lane') {
      const key = roadKeyOf(e)
      if (key) {
        const nd = setLane(docRef.current, key, variant || 'tranvia')
        if (nd !== docRef.current) commit(nd)
      }
    } else if (d.type === 'brush') {
      brushAt(e.ray)
    } else if (d.type === 'node') {
      const base = docRef.current
      const n = base.nodes[d.id]
      const p = rayAtHeight(e.ray, n.y)
      if (!p) return
      let { x, z } = p
      // Se alinea con las esquinas vecinas (escuadra) salvo con Shift
      if (!e.shiftKey) {
        const near = []
        for (const ed of deriveEdges(base).values()) {
          if (ed.a === d.id) near.push(base.nodes[ed.b])
          else if (ed.b === d.id) near.push(base.nodes[ed.a])
        }
        const tol = 2.5
        let bx = null
        let bz = null
        for (const m of near) {
          if (Math.abs(m.x - x) < tol && (bx === null || Math.abs(m.x - x) < Math.abs(bx - x))) bx = m.x
          if (Math.abs(m.z - z) < tol && (bz === null || Math.abs(m.z - z) < Math.abs(bz - z))) bz = m.z
        }
        if (bx !== null) x = bx
        if (bz !== null) z = bz
      }
      const nd = moveNode(base, d.id, x, z)
      dragDocRef.current = nd
      setDragDoc(nd)
    } else if (d.type === 'curve') {
      const base = docRef.current
      const A = base.nodes[d.a]
      const B = base.nodes[d.b]
      const p = rayAtHeight(e.ray, (A.y + B.y) / 2)
      if (!p) return
      const mx = (A.x + B.x) / 2
      const mz = (A.z + B.z) / 2
      // Cerca de la recta, vuelve a ser recta (salvo con Shift)
      const straight = !e.shiftKey && Math.hypot(p.x - mx, p.z - mz) < 2
      const nd = setCurve(base, d.key, straight ? null : { x: 2 * p.x - mx, z: 2 * p.z - mz })
      dragDocRef.current = nd
      setDragDoc(nd)
    }
  }

  // Puntos para mover esquinas y curvar calles
  const handles = useMemo(() => {
    if (tool !== 'calles') return null
    const D = dragDoc || doc
    const nodes = Object.entries(D.nodes).filter(([, n]) => !n.lot).map(([id, n]) => ({ id, ...n, y: n.y + (n.lv || 0) }))
    const curves = [...deriveEdges(D).values()].map((e) => ({ ...e, ...edgeMidpoint(D, e.a, e.b) }))
    return { nodes, curves }
  }, [tool, doc, dragDoc])

  // Cuadrícula momentánea alrededor del cursor (solo mientras se pone algo con "Alinear")
  const gridLines = useMemo(() => {
    if (!snapStep || !ghost) return null
    const N = 8
    const cx = Math.round(ghost.x / snapStep) * snapStep
    const cz = Math.round(ghost.z / snapStep) * snapStep
    const y = (ghost.y ?? 0) + 0.12
    const pos = []
    const R = N * snapStep
    for (let k = -N; k <= N; k++) {
      pos.push(cx + k * snapStep, y, cz - R, cx + k * snapStep, y, cz + R)
      pos.push(cx - R, y, cz + k * snapStep, cx + R, y, cz + k * snapStep)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    return g
  }, [snapStep, ghost])

  const preview = useMemo(() => {
    const out = []
    if (rect) {
      const half = doc.road / 2
      for (let i = 0; i < rect.nx; i++) {
        for (let j = 0; j < rect.nz; j++) {
          const x = rect.x0 + rect.sx * (i + 0.5) * rect.pitch
          const z = rect.z0 + rect.sz * (j + 0.5) * rect.pitch
          out.push({ x, z, y: Math.max(0, heightAt(doc.terrain, x, z)), w: rect.pitch - half * 2, d: rect.pitch - half * 2 })
        }
      }
    }
    if (parkRect && !parkRect.zone) out.push(parkRect)
    const lineStrip = (q, pts) => {
      const w = (q.w || 0.5) + 0.8
      const h = q.type === 'muralla' ? 10 : 1.6
      return stripBoxes(pts.map((c) => ({ ...c, y: Math.max(0, heightAt(doc.terrain, c.x, c.z)) - 0.1 })), w).map((b) => ({ ...b, h }))
    }
    if (cutRange) {
      const q = doc.places?.[cutRange.id]
      if (q) {
        const pts = placeLinePts(q)
        const a = Math.min(cutRange.a, cutRange.b)
        const b = Math.max(cutRange.a, cutRange.b)
        out.push(...lineStrip(q, lineSlice(pts, a, Math.max(b, a + 0.6))))
      }
    }
    for (const id of sel) {
      const q = doc.places?.[id]
      if (!q) continue
      if (PLACES[q.type]?.line) {
        out.push(...lineStrip(q, placeLinePts(q)))
        continue
      }
      const sz = { ...placeSize(q.type, q.variant), ...(q.w ? { w: q.w, d: q.d } : {}) }
      out.push({ x: q.x, y: q.y, z: q.z, w: sz.w + 0.6, d: sz.d + 0.6, h: Math.min(sz.h || 3, 6), ry: q.ry || 0 })
    }
    const lb = pickedLot && !rowGhosts && doc.blocks?.[pickedLot]
    if (lb) {
      const P = lb.n.map((k) => doc.nodes[k])
      if (P.every(Boolean)) {
        const cx = P.reduce((s0, n) => s0 + n.x, 0) / 4
        const cz = P.reduce((s0, n) => s0 + n.z, 0) / 4
        out.push({ x: cx, y: Math.max(0, heightAt(doc.terrain, cx, cz)), z: cz, w: Math.hypot(P[2].x - P[1].x, P[2].z - P[1].z) + 0.6, d: Math.hypot(P[1].x - P[0].x, P[1].z - P[0].z) + 0.6, h: 3, ry: Math.atan2(P[1].x - P[0].x, P[1].z - P[0].z) })
      }
    }
    if (tool === 'barrio' && zone.length) {
      const ring = lineEnd ? [...zone, lineEnd] : zone
      out.push(...stripBoxes(ring.length > 2 ? [...ring, ring[0]] : ring, 2.5))
      for (const q of zone) out.push({ x: q.x, y: q.y, z: q.z, w: 5, d: 5, h: 2 })
    }
    if (rowGhosts) out.push(...rowGhosts)
    else if (ghost) out.push(ghost)
    const railPath = railTool && chain?.id && lineEnd?.id ? streetPath(doc, chain, lineEnd) : null
    if (railPath) for (const k of railPath.keys) out.push(...stripBoxes(sampleEdge(doc, ...k.split('|')), doc.road + 1))
    else if (chain && lineEnd && placeDef?.line) out.push(...stripBoxes(railAlongStreet(doc, chain, lineEnd) || [chain, lineEnd], tool === 'muralla' ? WALL_W[variant || 'medieval'] : tool === 'sendero' ? PATH_W[variant || 'austro'] : tool === 'costanera' ? COSTA_W[variant || 'paris'] : 0.5))
    else if (chain && lineEnd) out.push(...stripBoxes([chain, lineEnd], doc.road))
    if (chain) out.push({ x: chain.x, y: chain.y, z: chain.z, w: doc.road, d: doc.road, h: 0.6 })
    if (dragDoc) {
      const d = drag.current
      for (const ed of deriveEdges(dragDoc).values()) {
        if (d?.type === 'node' ? ed.a === d.id || ed.b === d.id : ed.key === d?.key) out.push(...stripBoxes(sampleEdge(dragDoc, ed.a, ed.b), doc.road + 1))
      }
    }
    if (hoverId?.startsWith('e:')) {
      const [a, b] = hoverId.slice(2).split('|')
      if (doc.nodes[a] && doc.nodes[b]) out.push(...stripBoxes(sampleEdge(doc, a, b), doc.road + 1))
    }
    if (hoverId?.startsWith('s:')) {
      const s = doc.streets[hoverId.slice(2)]
      if (s) out.push(...stripBoxes(sampleEdge(doc, s.a, s.b), doc.road + 1))
    }
    return out
  }, [rect, parkRect, ghost, rowGhosts, pickedLot, cutRange, sel, chain, lineEnd, hoverId, doc, dragDoc, railTool, zone, tool])

  return (
    <group
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onClick={(e) => {
        if (!navigating || e.delta > 5) return
        // Mirar: clic sobre una persona = ser esa persona (gana la que está más cerca que el auto)
        const pp = onPerson && personAt(e.ray, e.distance ?? Infinity)
        if (pp) {
          clearTimeout(driveTimer.current)
          return onPerson(pp.p)
        }
        // Mirar: clic sobre un auto (o un tranvía) = manejarlo
        if (!onDrive || !cars) return
        const tr = tramAt(e.ray, e.distance ?? Infinity)
        const tn = tr ? null : trainAt(e.ray, e.distance ?? Infinity)
        const c = tr ? { tram: tr } : tn ? { train: tn } : carAt(e)
        // Espera un instante: si es un doble clic, lo resuelve onDoubleClick
        if (c) {
          clearTimeout(driveTimer.current)
          driveTimer.current = setTimeout(() => onDrive(c), 260)
        }
      }}
      onDoubleClick={(e) => {
        clearTimeout(driveTimer.current)
        // Mirar: doble clic sobre un auto = subirse; si no hay auto, vuela hasta ese punto
        const tr = navigating && onDrive ? tramAt(e.ray, e.distance ?? Infinity) : null
        const tn = !tr && navigating && onDrive ? trainAt(e.ray, e.distance ?? Infinity) : null
        const c = tr ? { tram: tr } : tn ? { train: tn } : navigating && onDrive && cars ? carAt(e) : null
        if (c) onDrive(c)
        else if (navigating && onFly && e.point) onFly({ x: e.point.x, y: e.point.y, z: e.point.z })
        if (tool === 'medir') setMeas([])
        setChain(null)
        setLineEnd(null)
      }}
      onPointerLeave={() => {
        setHoverId(null)
        setGhost(null)
      }}
    >
      {children}
      {/* Superficie invisible bien abajo, para recibir el mouse en cualquier lugar */}
      <mesh rotation-x={-Math.PI / 2} position-y={-60} material={materials.catcher}>
        <planeGeometry args={[60000, 60000]} />
      </mesh>

      {tool === 'medir' && <Measure pts={meas} hover={measHover} />}
      {tool === 'linea' && <LinePreview doc={doc} />}
      {tool === 'unir' && <JoinMarks from={joinFrom} hover={joinHover} />}
      {flash && (
        <Html position={[flash.x, flash.y, flash.z]} center style={{ pointerEvents: 'none' }}>
          <div style={{ background: 'rgba(20,22,26,0.88)', color: '#fff', padding: '6px 10px', borderRadius: 8, fontSize: 13, width: 260, textAlign: 'center' }}>{flash.text}</div>
        </Html>
      )}
      {tool === 'rotonda' && joinHover?.R && (
        <mesh position={[joinHover.x, (joinHover.y || 0) + 0.8, joinHover.z]} rotation-x={-Math.PI / 2} scale={joinHover.R} renderOrder={6} raycast={() => null}>
          <ringGeometry args={[0.95, 1, 72]} />
          <meshBasicMaterial color="#facc15" depthTest={false} transparent opacity={0.9} />
        </mesh>
      )}
      {gridLines && (
        <lineSegments geometry={gridLines} raycast={() => null} renderOrder={5}>
          <lineBasicMaterial color="#ffffff" transparent opacity={0.55} depthWrite={false} />
        </lineSegments>
      )}

      {preview.length > 0 && (
        <Instanced items={preview} geometry={geometries.box} material={materials.preview} map={boxMap} castShadow={false} receiveShadow={false} />
      )}

      {parkRect?.zone && (
        <mesh position={[parkRect.x, parkRect.y + 20, parkRect.z]} material={materials.eraseZone} raycast={() => null}>
          <boxGeometry args={[parkRect.w, 40, parkRect.d]} />
        </mesh>
      )}

      {cursor && (
        <mesh position={[cursor.x, cursor.y + 0.6, cursor.z]} rotation-x={-Math.PI / 2} material={materials.brushRing} renderOrder={10}>
          <ringGeometry args={[options.brushSize * 0.96, options.brushSize, 64]} />
        </mesh>
      )}

      {handles && (
        <>
          <ScreenHandles
            items={handles.curves}
            size={0.006}
            far={550}
            material={materials.handleCurve}
            hover={hoverHandle?.kind === 'c' ? hoverHandle.i : -1}
            onHover={(i) => setHoverHandle(i < 0 ? null : { kind: 'c', i })}
            onPointerDown={(e) => {
              if (e.button !== 0 || navigating) return
              e.stopPropagation()
              const c = handles.curves[e.instanceId]
              checkpoint()
              drag.current = { type: 'curve', key: c.key, a: c.a, b: c.b }
            }}
            onDoubleClick={(e) => {
              e.stopPropagation()
              const c = handles.curves[e.instanceId]
              checkpoint()
              commit(setCurve(docRef.current, c.key, null))
            }}
          />
          <ScreenHandles
            items={handles.nodes}
            size={0.0085}
            material={materials.handleNode}
            hover={hoverHandle?.kind === 'n' ? hoverHandle.i : -1}
            onHover={(i) => setHoverHandle(i < 0 ? null : { kind: 'n', i })}
            onPointerDown={(e) => {
              if (e.button !== 0 || navigating) return
              e.stopPropagation()
              checkpoint()
              drag.current = { type: 'node', id: handles.nodes[e.instanceId].id }
            }}
          />
        </>
      )}
    </group>
  )
}
