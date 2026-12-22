import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { ERAS, PLACES, USES, VARIANTS } from './city/constants'
import { sampleEdge, streetLines } from './city/model'

// Palabras extra para encontrar cosas aunque no se escriba el nombre exacto
const EXTRA = {
  mala: 'empanadas empanada argentina argentino comida',
  restaurante: 'comida comer resto',
  supermercado: 'super mercado compras',
  kiosco: 'golosinas',
  farmacia: 'remedios',
  tren: 'estacion ferrocarril',
  subte: 'metro estacion',
  colectivo: 'bus autobus parada terminal',
  tranvia: 'tram parada',
  comisaria: 'policia seguridad',
  bomberos: 'incendio cuartel',
  senal: 'señal cartel transito',
  semaforo: 'transito',
  luminaria: 'farol luz',
  barrera: 'obra corte',
  pasoNivel: 'tren vias cruce',
  pasoBajo: 'puente tunel',
  parque: 'plaza verde',
  obelisco: 'monumento',
  torre: 'monumento mirador',
  puerta: 'monumento arco portal',
  estatua: 'monumento escultura',
  fuente: 'monumento agua',
  bosque: 'arboles verde',
  selva: 'arboles verde',
  hospital: 'salud clinica',
  colegio: 'escuela',
  universidad: 'facultad',
  carcel: 'prision penal',
  industria: 'fabrica',
  zoologico: 'zoo animales jirafa elefante leon',
  aeropuerto: 'avion aviones vuelos pista',
}

export const norm = (s) =>
  (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')

const variantLabel = (key, id) => VARIANTS[key]?.find((v) => v.id === id)?.label || ''

// Todo lo que se puede buscar en la ciudad, con su ubicación
export function searchIndex(doc) {
  const out = []
  for (const [id, p] of Object.entries(doc.places || {})) {
    const def = PLACES[p.type]
    if (!def) continue
    const kind = [variantLabel(p.type, p.variant), ERAS.find((e) => e.id === p.era)?.label].filter(Boolean).join(' · ')
    out.push({
      id,
      icon: def.icon,
      title: p.name || def.label,
      sub: [p.name ? def.label : '', kind].filter(Boolean).join(' · '),
      x: p.x,
      y: p.y,
      z: p.z,
      text: norm([p.name, def.label, kind, EXTRA[p.type], p.type].join(' ')),
    })
  }
  for (const [id, b] of Object.entries(doc.blocks || {})) {
    const def = USES[b.use]
    if (!def || b.use === 'vacio') continue
    const P = b.n.map((k) => doc.nodes[k]).filter(Boolean)
    if (P.length < 4) continue
    const era = ERAS.find((e) => e.id === b.era)?.label
    const kind = variantLabel(b.use, b.variant)
    out.push({
      id,
      icon: def.icon,
      title: b.name || def.label,
      sub: [b.name ? def.label : 'Manzana', kind, era && b.era !== 'original' ? era : ''].filter(Boolean).join(' · '),
      x: P.reduce((s, q) => s + q.x, 0) / 4,
      y: P.reduce((s, q) => s + q.y, 0) / 4,
      z: P.reduce((s, q) => s + q.z, 0) / 4,
      text: norm([b.name, def.label, kind, era, EXTRA[b.use], b.use].join(' ')),
      block: true,
    })
  }
  // Calles con su nombre (automático o propio)
  const { lines } = streetLines(doc)
  lines.forEach((ln, i) => {
    const mid = ln.keys[Math.floor(ln.keys.length / 2)]
    const [a, b] = mid.split('|')
    if (!doc.nodes[a] || !doc.nodes[b]) return
    const pts = sampleEdge(doc, a, b)
    const p = pts[Math.floor(pts.length / 2)]
    out.push({ id: `calle-${i}`, icon: '🪧', title: ln.name, sub: `${ln.kind === 'autopista' ? 'Autopista' : ln.kind === 'autovia' ? 'Autovía' : 'Calle'} · ${ln.keys.length} cuadra${ln.keys.length > 1 ? 's' : ''}`, x: p.x, y: p.y, z: p.z, text: norm(`${ln.name} calle avenida`), street: true })
  })
  return out
}

export function runSearch(index, q) {
  const words = norm(q).split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const hits = index.filter((it) => words.every((w) => it.text.includes(w)))
  // Primero lo que tiene nombre propio y los locales; después las manzanas
  return hits.sort((a, b) => (b.title !== a.title) - (a.title !== b.title) || (a.block ? 1 : 0) - (b.block ? 1 : 0))
}

// Caja de búsqueda arriba al centro (atajo: / o ⌘K)
export function SearchBox({ index, onResults, onGo, onShowAll }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const ref = useRef()
  const results = useMemo(() => runSearch(index, q), [index, q])
  useEffect(() => onResults(q ? results : []), [results, q, onResults])
  useEffect(() => {
    const k = (e) => {
      if ((e.key === '/' && e.target.tagName !== 'INPUT') || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault()
        ref.current?.focus()
      }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])
  const shown = results.slice(0, 60)
  return (
    <div className="pointer-events-auto absolute left-1/2 top-3 z-20 w-[26rem] max-w-[calc(100%-38rem)] min-w-[16rem] -translate-x-1/2 text-white">
      <div className="flex items-center gap-2 rounded-2xl bg-black/60 px-3 py-2 shadow-xl backdrop-blur focus-within:ring-2 focus-within:ring-sky-400">
        <span className="text-white/60">🔍</span>
        <input
          ref={ref}
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setQ('')
              setOpen(false)
              e.currentTarget.blur()
            }
            if (e.key === 'Enter' && results.length) {
              if (results.length === 1) onGo(results[0])
              else onShowAll(results)
              setOpen(false)
            }
          }}
          placeholder="Buscar: Malá Argenta, Corrientes, Národní, hospital…  ( / )"
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-white/45"
        />
        {q && (
          <button onClick={() => setQ('')} title="Borrar la búsqueda y los marcadores" className="rounded px-1 text-white/60 hover:text-white">
            ✕
          </button>
        )}
      </div>
      {open && q && (
        <div className="mt-2 max-h-80 overflow-y-auto rounded-2xl bg-black/70 p-1.5 shadow-xl backdrop-blur">
          {results.length === 0 ? (
            <div className="px-3 py-2 text-sm text-white/60">No encontré nada con “{q}”.</div>
          ) : (
            <>
              <button onClick={() => (onShowAll(results), setOpen(false))} className="mb-1 w-full rounded-xl px-3 py-1.5 text-left text-xs text-sky-300 hover:bg-white/10">
                {results.length === 1 ? '1 lugar' : `${results.length} lugares`} · ver todos en el mapa (Enter)
              </button>
              {shown.map((r) => (
                <button key={r.id} onClick={() => (onGo(r), setOpen(false))} className="flex w-full items-center gap-3 rounded-xl px-3 py-1.5 text-left hover:bg-white/15">
                  <span className="text-lg">{r.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{r.title}</span>
                    {r.sub && <span className="block truncate text-[11px] text-white/55">{r.sub}</span>}
                  </span>
                </button>
              ))}
              {results.length > shown.length && <div className="px-3 py-1 text-[11px] text-white/50">y {results.length - shown.length} más…</div>}
            </>
          )}
        </div>
      )}
    </div>
  )
}

// Marcadores sobre el mapa para cada resultado
export function SearchPins({ results, onGo }) {
  return results.slice(0, 200).map((r) => (
    <Html key={r.id} position={[r.x, r.y + 14, r.z]} center zIndexRange={[15, 5]}>
      <button
        onClick={() => onGo(r)}
        title={r.title}
        className="flex -translate-y-1/2 flex-col items-center"
        style={{ pointerEvents: 'auto' }}
      >
        <span className="rounded-full bg-sky-500 px-2 py-0.5 text-sm text-white shadow-lg ring-2 ring-white">{r.icon}</span>
        <span className="h-3 w-0.5 bg-white" />
      </button>
    </Html>
  ))
}

// Lleva la cámara suave hasta un punto (o encuadra varios)
export function CameraFly({ target }) {
  const { camera, controls } = useThree()
  const goal = useRef(null)
  useEffect(() => {
    if (!target || !controls) return
    const pts = target.points
    const box = new THREE.Box3()
    for (const p of pts) box.expandByPoint(new THREE.Vector3(p.x, p.y, p.z))
    const center = box.getCenter(new THREE.Vector3())
    const size = box.getSize(new THREE.Vector3())
    const now = camera.position.distanceTo(controls.target)
    const dist = target.zoom ? Math.max(40, now * target.zoom) : Math.min(4500, Math.max(90, Math.max(size.x, size.z) * 1.3))
    const dir = camera.position.clone().sub(controls.target).normalize()
    if (dir.y < 0.35) dir.setY(0.55).normalize()
    goal.current = { target: center, pos: center.clone().addScaledVector(dir, dist) }
  }, [target, camera, controls])
  // Si la persona mueve la cámara, se deja de volar
  useEffect(() => {
    if (!controls) return
    const stop = () => (goal.current = null)
    controls.addEventListener('start', stop)
    return () => controls.removeEventListener('start', stop)
  }, [controls])
  useFrame((_, dt) => {
    const g = goal.current
    if (!g || !controls) return
    const a = Math.min(1, dt * 3)
    controls.target.lerp(g.target, a)
    camera.position.lerp(g.pos, a)
    controls.update()
    if (camera.position.distanceTo(g.pos) < 0.5) goal.current = null
  })
  return null
}
