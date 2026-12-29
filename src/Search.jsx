import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { ERAS, PLACES, USES, VARIANTS } from './city/constants'
import { addressBook, addressOf, crossing, locate } from './city/addresses'

// Palabras extra para encontrar cosas aunque no se escriba el nombre exacto
const EXTRA = {
  mala: 'empanadas empanada argentina argentino comida',
  restaurante: 'comida comer resto',
  supermercado: 'super mercado compras',
  concesionaria: 'concesionaria agencia autos motos camiones comprar vehiculo',
  peluqueria: 'peluqueria barberia corte pelo barba',
  shopping: 'shopping centro comercial mall galeria compras tiendas patio de comidas',
  kiosco: 'golosinas',
  farmacia: 'remedios',
  banco: 'banco plata dinero',
  puerto: 'puerto muelle crucero cruceros barco contenedores marina',
  estacionamiento: 'estacionamiento parking playa cocheras autos garage',
  servicio: 'estacion de servicio estación de servicio nafta gasolina combustible surtidor ypf shell axion cargador electrico eléctrico carga electrica tesla',
  estadio: 'estadio estadios cancha futbol fútbol rugby atletismo tenis arena basquet básquet voley vóley beisbol béisbol tribuna deporte',
  club: 'club clubes deportivo deporte futbol fútbol tenis natacion natación pileta hockey polideportivo gimnasio golf socios',
  hotel: 'hotel hoteles hostal hostel alojamiento hospedaje resort torre boutique art deco',
  salud: 'salud hospital salita centro de salud clinica clínica sanatorio maternidad guardia ambulancia ambulancias laboratorio consultorio medico médico odontologia dentista vacunatorio veterinaria',
  barrio: 'barrio barrios zona vecindario',
  mastil: 'mastil mástil bandera banderas pais país',
  teatro: 'teatro opera obra funcion espectaculo',
  cine: 'cine pelicula peliculas funcion multiplex',
  cajero: 'cajero atm plata efectivo',
  bar: 'bar cerveza tragos birra pub',
  disco: 'disco boliche discoteca bailar musica fiesta latino techno rock',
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
  const book = addressBook(doc)
  out.book = book
  for (const [id, p] of Object.entries(doc.places || {})) {
    const def = PLACES[p.type]
    if (!def) continue
    const kind = [variantLabel(p.type, p.variant), ERAS.find((e) => e.id === p.era)?.label].filter(Boolean).join(' · ')
    const addr = addressOf(book, p.x, p.z)
    out.push({
      id,
      icon: def.icon,
      title: p.name || def.label,
      sub: [p.name ? def.label : '', kind, addr?.text].filter(Boolean).join(' · '),
      addr,
      x: p.x,
      y: p.y,
      z: p.z,
      text: norm([p.name, def.label, kind, EXTRA[p.type], p.type, addr?.text].join(' ')),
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
  // Calles con su nombre (automático o propio) y su numeración
  book.streets.forEach((st, i) => {
    const p = locate(st, Math.round(st.length / 2))
    const k = { autopista: 'Autopista', autovia: 'Autovía', avenida: 'Avenida', bulevar: 'Bulevar' }[st.kind] || 'Calle'
    out.push({ id: `calle-${i}`, icon: '🪧', title: st.name, sub: `${k} · del 1 al ${Math.round(st.length)}`, x: p.x, y: p.y, z: p.z, text: norm(`${st.name} calle avenida`), street: true, st })
  })
  return out
}

const tokens = (t) => norm(t).split(/\s+/).filter(Boolean)
const nameHas = (name, words) => words.length > 0 && words.every((w) => norm(name).includes(w))

export function runSearch(index, q) {
  const raw = norm(q).trim()
  const words = raw.split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const book = index.book
  // Esquina: "Corrientes y Národní", "Corrientes esq Národní", "Corrientes & Národní"
  const cm = raw.match(/^(?:esquina\s+(?:de\s+)?)?(.+?)\s+(?:y|esq\.?|esquina|&|con)(?:\s+(.*))?$/)
  if (book && cm) {
    const A = tokens(cm[1])
    const B = tokens(cm[2] || '')
    const found = []
    for (const c of book.corners) {
      for (const [x, y, nx] of [[c.a, c.b, c.na], [c.b, c.a, c.nb]]) {
        if (nameHas(x, A) && (!B.length || nameHas(y, B))) {
          found.push({ id: `esq-${c.id}-${x}-${y}`, icon: '✚', title: `${x} y ${y}`, sub: `Esquina · ${x} ${nx}`, x: c.x, y: c.y, z: c.z, corner: true })
          break
        }
      }
    }
    // Calles que se cruzan en el dibujo sin compartir esquina
    if (B.length) {
      const SA = book.streets.filter((x) => nameHas(x.name, A))
      const SB = book.streets.filter((x) => nameHas(x.name, B))
      for (const sa of SA)
        for (const sb of SB) {
          if (sa === sb || found.some((f) => f.title === `${sa.name} y ${sb.name}`)) continue
          const c = crossing(sa, sb)
          if (c) found.push({ id: `cruce-${sa.name}-${sb.name}`, icon: '✚', title: `${sa.name} y ${sb.name}`, sub: c.gap ? 'Pasan cerca (no se conectan)' : `Esquina · ${sa.name} ${c.na}`, x: c.x, y: c.y, z: c.z, corner: true })
        }
    }
    if (found.length) return found
    if (B.length) return [{ id: 'sin-cruce', icon: '⚠️', title: 'Esas calles no se cruzan', sub: 'Probá con otra esquina', x: 0, y: 0, z: 0, none: true }]
  }
  // Calle y número: "Corrientes 1234"
  const nm = raw.match(/^(.+?)\s+(\d+)$/)
  if (book && nm) {
    const A = tokens(nm[1])
    const n = Number(nm[2])
    const found = []
    for (const st of book.streets) {
      if (!nameHas(st.name, A)) continue
      const p = locate(st, n)
      const over = n > st.length + 1
      found.push({ id: `dir-${st.name}-${n}`, icon: '📍', title: `${st.name} ${n}`, sub: over ? `La calle llega hasta el ${Math.round(st.length)}` : `Vereda ${n % 2 ? 'impar' : 'par'}`, x: p.x, y: p.y, z: p.z, address: true })
    }
    // Lo que está en esa dirección (a menos de 40 números)
    const near = index.filter((it) => it.addr && nameHas(it.addr.street, A) && Math.abs(it.addr.number - n) <= 40)
    if (found.length) return [...found, ...near]
  }
  const hits = index.filter((it) => words.every((w) => it.text.includes(w)))
  // Primero lo que tiene nombre propio y los locales; después las manzanas
  return hits.sort((a, b) => (b.title !== a.title) - (a.title !== b.title) || (a.block ? 1 : 0) - (b.block ? 1 : 0))
}

// Caja de búsqueda arriba al centro (atajo: / o ⌘K)
export function SearchBox({ index, onResults, onGo, onShowAll, onRoute }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const ref = useRef()
  const results = useMemo(() => runSearch(index, q), [index, q])
  useEffect(() => onResults(q ? results.filter((r) => !r.none) : []), [results, q, onResults])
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
            if (e.key === 'Enter' && results.length && !results[0].none) {
              if (results.length === 1 || results[0].address || results[0].corner) onGo(results[0])
              else onShowAll(results)
              setOpen(false)
            }
          }}
          placeholder="Buscar: Malá Argenta, Corrientes 1200, Corrientes y Národní…  ( / )"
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
                <div key={r.id} role="button" onMouseDown={(e) => e.preventDefault()} onClick={() => (r.none || onGo(r), setOpen(false))} className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-1.5 text-left hover:bg-white/15">
                  <span className="text-lg">{r.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{r.title}</span>
                    {r.sub && <span className="block truncate text-[11px] text-white/55">{r.sub}</span>}
                  </span>
                  {!r.none && onRoute && (
                    <button
                      title="Cómo llegar desde donde estás"
                      onClick={(e) => {
                        e.stopPropagation()
                        onRoute(r)
                        setOpen(false)
                      }}
                      className="shrink-0 rounded-full bg-sky-500/80 px-2.5 py-1 text-[11px] font-semibold hover:bg-sky-500"
                    >
                      🧭 Cómo llegar
                    </button>
                  )}
                </div>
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
