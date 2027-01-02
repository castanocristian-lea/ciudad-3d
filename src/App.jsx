import { Boards } from './city/Boards'
import Mirrors from './city/Mirrors'
import { Lifts } from './city/lifts'
import { setLineRoutes } from './city/lineMap'
import { lineTimetable } from './city/timetable'
import { setClockPreset } from './city/clock'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

// Al recargar, la cámara vuelve al último lugar donde estabas en esa ciudad (localStorage)
function CameraMemory({ id, paused }) {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls)
  const loaded = useRef(null)
  useEffect(() => {
    if (!controls || loaded.current === id) return
    loaded.current = id
    try {
      const v = JSON.parse(localStorage.getItem('ciudad3d.camara.' + id) || 'null')
      if (v?.p?.length === 3 && v?.t?.length === 3 && v.p.every(Number.isFinite) && v.t.every(Number.isFinite)) {
        camera.position.set(...v.p)
        controls.target.set(...v.t)
        controls.update()
      }
    } catch {
      // nada guardado
    }
  }, [id, camera, controls])
  useEffect(() => {
    if (!controls || paused) return
    let last = ''
    const save = () => {
      if (loaded.current !== id) return
      const r = (n) => Math.round(n * 10) / 10
      const v = JSON.stringify({ p: camera.position.toArray().map(r), t: controls.target.toArray().map(r) })
      if (v !== last) localStorage.setItem('ciudad3d.camara.' + id, (last = v))
    }
    const t = setInterval(save, 1500)
    window.addEventListener('pagehide', save)
    return () => {
      clearInterval(t)
      window.removeEventListener('pagehide', save)
    }
  }, [id, camera, controls, paused])
  return null
}
import { Canvas, useThree } from '@react-three/fiber'

// Ritmo de cuadros: tope 60 por segundo (las Mac con pantalla de 120 Hz dibujaban 120 = el doble de trabajo y calor);
// 30 si hace 20 s que no se toca nada, 20 si la ventana no está al frente. La pestaña escondida no dibuja (rAF se frena).
function FrameLimiter() {
  const advance = useThree((s) => s.advance)
  useEffect(() => {
    let raf = 0
    let last = 0
    let input = performance.now()
    const poke = () => {
      input = performance.now()
    }
    const evs = ['pointermove', 'pointerdown', 'wheel', 'keydown', 'touchstart']
    for (const e of evs) window.addEventListener(e, poke, { capture: true, passive: true })
    const loop = (t) => {
      raf = requestAnimationFrame(loop)
      const fps = !document.hasFocus() ? 20 : t - input > 20000 ? 30 : 60
      if (t - last < 1000 / fps - 2) return
      last = t
      advance(t / 1000) // en segundos (frameloop never: el reloj de R3F toma este valor)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      for (const e of evs) window.removeEventListener(e, poke, { capture: true })
    }
  }, [advance])
  return null
}
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { MOUSE } from 'three'
import Environment from './city/Environment'
import Editor from './city/Editor'
import { CityView, MountainTrees, Terrain, Water } from './city/CityView'
import { buildLayout } from './city/layout'
import { clearSmart, emptyDoc, sampleEdge, setName, smartTraffic, streetLines, tidyNetwork, upgradeDoc } from './city/model'
import { useLineDraft } from './city/lineDraft'
import { fromSeed } from './city/fromSeed'
import { DEFAULT_BLOCK, DEFAULT_VARIANTS, PLACES, USES } from './city/constants'
import CityPanel from './CityPanel'
import Toolbar from './Toolbar'
import EditPanel from './EditPanel'
import LinesPanel from './LinesPanel'
import Effects from './city/Effects'
import { CameraFly, SearchBox, SearchPins, searchIndex } from './Search'
import { Compass, Help, NAV, Navigation, SPEEDS } from './Navigation'
import { StreetView, WalkButton } from './StreetView'
import { NetButton, NetOverlay } from './city/NetFilter'
import { Drive, DriveHud, TaxiHud } from './Drive'
import { live } from './city/Traffic'
import DriveThru from './DriveThru'
import TicketMachines from './TicketMachines'
import { People, buildWalkNet, crowd, standOn } from './city/People'
import { railEnv } from './city/railcar.js'
import { TramDrive, TramHud, Trams, tramLive } from './city/Trams'
import { TrainDrive, TrainHud, Trains, trainLive } from './city/Trains'
import { XingSignals } from './city/railXing'
import { DriveDirections, RouteLine, RoutePanel, routeOrigin } from './RouteView'
import { findRoute } from './city/route'
import {
  createCity,
  deleteCity,
  getLastCityId,
  listCities,
  loadDoc,
  renameCity,
  saveDoc,
  setLastCityId,
} from './storage/cities'

function loadInitial() {
  let cities = listCities()
  if (!cities.length) {
    createCity('Mi primera ciudad', 'armada')
    cities = listCities()
  }
  const last = getLastCityId()
  const current = cities.find((c) => c.id === last) || cities[0]
  return { cities, currentId: current.id }
}

// Flechas del teclado para mover la cámara
function KeyboardPan() {
  const controls = useThree((s) => s.controls)
  useEffect(() => {
    if (!controls) return
    controls.listenToKeyEvents(window)
    return () => controls.stopListenToKeyEvents()
  }, [controls])
  return null
}

// Mirar: arrastrar mueve el mapa (con Shift o clic derecho gira)
const NAV_BUTTONS = { LEFT: MOUSE.PAN, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.ROTATE }
const TOOL_BUTTONS = { LEFT: -1, MIDDLE: MOUSE.PAN, RIGHT: MOUSE.ROTATE }

// ¿El foco está en un campo de texto? (los sliders, casillas y botones no cuentan)
const writing = (el) => el?.tagName === 'TEXTAREA' || el?.isContentEditable || (el?.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button', 'color'].includes(el.type))

export default function App() {
  const [{ cities, currentId }, setState] = useState(loadInitial)
  const [time, setTime] = useState('dia')
  if (import.meta.env.DEV) window.__setTime = setTime
  useEffect(() => setClockPreset(time), [time])
  const night = time === 'noche'
  const [tool, setTool] = useState('mirar')
  const [extend, setExtend] = useState(null)
  const [options, setOptions] = useState({ blockSize: DEFAULT_BLOCK, brushSize: 60, step: 2, variants: DEFAULT_VARIANTS, era: 'mezcla', placeEra: 'original' })
  const [picked, setPicked] = useState(null) // lo elegido con Cambiar
  const [multiSel, setMultiSel] = useState([]) // varios elegidos a la vez (Editor sel)
  const [selReq, setSelReq] = useState(null) // EditPanel pide elegir varios (todos los iguales)
  const [menuOpen, setMenuOpen] = useState(true)
  const [net, setNet] = useState(null)
  const [showNames, setShowNames] = useState(() => localStorage.getItem('ciudad3d.nombres') !== 'no')
  const [naming, setNaming] = useState(null) // { kind, id, title, value }
  const [shift, setShift] = useState(false)
  const [space, setSpace] = useState(false)
  const [hoverId, setHoverId] = useState(null)
  const [found, setFound] = useState([])
  const [fly, setFly] = useState(null)
  // Clic en una línea (panel Líneas): la cámara vuela a mostrar el recorrido entero
  const lineShow = useLineDraft().show
  useEffect(() => {
    const l = lineShow && doc?.lines?.[lineShow]
    if (!l || driving || walking) return
    const pts = []
    if (l.kind === 'subte') for (const s of l.stations || []) if (doc.places?.[s]) pts.push({ x: doc.places[s].x, y: doc.places[s].y || 0, z: doc.places[s].z })
    for (const k of l.kind === 'subte' ? [] : l.keys) {
      const [a, b] = k.split('|')
      for (const q of sampleEdge(doc, a, b) || []) pts.push({ x: q.x, y: q.y || 0, z: q.z })
    }
    if (pts.length) setFly({ points: pts })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lineShow])
  const [walking, setWalking] = useState(false)
  const [driving, setDriving] = useState(null)
  if (import.meta.env.DEV) window.__setDriving = setDriving
  // Persona elegida: el usuario es esa persona (camina, maneja y al bajarse sigue con ella)
  const [avatar, setAvatar] = useState(null)
  const [walkStart, setWalkStart] = useState(null)
  const avatarRef = useRef(avatar)
  avatarRef.current = avatar
  const [route, setRoute] = useState(null)
  const [taxiToast, setTaxiToast] = useState(null)
  useEffect(() => {
    if (!taxiToast) return
    const t = setTimeout(() => setTaxiToast(null), 5000)
    return () => clearTimeout(t)
  }, [taxiToast])
  const [noRoute, setNoRoute] = useState(false)
  // Cómo llegar: desde el auto (si se maneja), la persona o el centro de la pantalla
  const goTo = (r) => {
    if (!r || r.none) return
    const from = routeOrigin(walking)
    const R = findRoute(doc, searchIdx.book, from, r)
    if (!R) {
      setNoRoute(true)
      return setTimeout(() => setNoRoute(false), 3000)
    }
    setRoute({ ...R, to: r.title, dest: { x: r.x, z: r.z, title: r.title } })
    if (!driving && !walking) setFly({ points: [from, r] })
  }
  if (import.meta.env.DEV) window.__goTo = goTo
  const drivingRef = useRef(null)
  const docNowRef = useRef(null)
  drivingRef.current = driving
  // Caminando con una persona: subirse de pasajero al tranvía/tren detenido al lado
  const boardVehicle = useCallback((c) => {
    // Taxi: de pasajero atrás; el destino se elige en el buscador
    if (c.taxi) {
      setWalking(false)
      setRoute(null)
      return setDriving({ ...c.taxi, ride: true, boarded: true })
    }
    if (c.tram) tramLive.ctl.mode = 'pasajero'
    if (c.train) trainLive.ctl.mode = 'pasajero'
    setWalking(false)
    setDriving({ ...c, boarded: true })
  }, [])
  const stopDrive = useCallback(() => {
    // Con una persona elegida, al bajarse del auto sigue caminando con ella al lado del auto
    const pl = live.player
    const dv = drivingRef.current
    setDriving(null)
    // Tu auto (comprado): queda guardado donde lo dejaste
    const d0 = docNowRef.current
    if (dv?.mine && pl && d0?.myCars?.[dv.mineIdx]) {
      const myCars = d0.myCars.slice()
      myCars[dv.mineIdx] = { ...myCars[dv.mineIdx], x: +pl.x.toFixed(2), y: +pl.y.toFixed(2), z: +pl.z.toFixed(2), ry: +(pl.ry || 0).toFixed(3) }
      setDoc({ ...d0, myCars })
    }
    // Bajando de un tranvía/tren: al costado del vehículo, donde paró
    const veh = dv?.tram || dv?.train
    if (avatarRef.current && veh?.secs?.length) {
      const sc = veh.secs[Math.floor(veh.secs.length / 2)]
      setWalkStart({ x: sc.x + Math.cos(sc.ry) * 4, y: sc.y, z: sc.z - Math.sin(sc.ry) * 4, ry: sc.ry, n: Date.now() })
      setWalking(true)
      return
    }
    if (avatarRef.current && pl) {
      // Del taxi se baja a la vereda (a la derecha)
      if (dv?.ride) return void (setWalkStart({ x: pl.x - Math.cos(pl.ry || 0) * 2.8, z: pl.z + Math.sin(pl.ry || 0) * 2.8, ry: pl.ry, n: Date.now() }), setWalking(true))
      setWalkStart({ x: pl.x, z: pl.z, n: Date.now() })
      setWalking(true)
    }
  }, [])
  const [speed, setSpeedState] = useState(NAV.speed)
  const setSpeed = useCallback((v) => {
    NAV.speed = v
    localStorage.setItem('ciudad3d.velocidad', String(v))
    setSpeedState(v)
    setSpeedToast(Date.now())
  }, [])
  const [speedToast, setSpeedToast] = useState(0)
  useEffect(() => {
    if (!speedToast) return
    const t = setTimeout(() => setSpeedToast(0), 1300)
    return () => clearTimeout(t)
  }, [speedToast])
  // [ y ] cambian la velocidad de navegación
  useEffect(() => {
    const k = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) return
      const i = SPEEDS.indexOf(NAV.speed)
      if (e.key === '[') setSpeed(SPEEDS[Math.max(0, (i < 0 ? 3 : i) - 1)])
      if (e.key === ']') setSpeed(SPEEDS[Math.min(SPEEDS.length - 1, (i < 0 ? 3 : i) + 1)])
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [setSpeed])
  const startWalk = useCallback(() => {
    const m = avatarRef.current && crowd.me
    setWalkStart(m ? { x: m.x, z: m.z, ry: m.ry, n: Date.now() } : null)
    setWalking(true)
  }, [])
  const pickPerson = useCallback((p) => {
    if (crowd.hidden && crowd.release && crowd.me) crowd.release(crowd.me.x, crowd.me.z)
    crowd.hidden = p
    crowd.me = { x: p.x, y: p.y, z: p.z, ry: p.ry, look: p, show: true }
    setAvatar({ coat: p.coat, pants: p.pants, skin: p.skin, h: p.h })
    setDriving(null)
    setWalkStart({ x: p.x, y: p.y, z: p.z, ry: p.ry, n: Date.now() })
    setWalking(true)
  }, [])
  if (import.meta.env.DEV) window.__pickPerson = pickPerson
  const releasePerson = useCallback(() => {
    const m = crowd.me
    if (m && crowd.release) crowd.release(m.x, m.z)
    crowd.me = null
    setAvatar(null)
    setWalking(false)
  }, [])
  const stopWalk = useCallback(() => setWalking(false), [])
  // La ciudad abierta: { id, doc } juntos para no guardar una en el lugar de otra
  const [open, setOpen] = useState(null)
  const history = useRef({ past: [], future: [] })
  const [, setHistRev] = useState(0)

  const current = cities.find((c) => c.id === currentId) || cities[0]
  const doc = open?.id === current.id ? open.doc : null

  // Cargar la ciudad elegida
  useEffect(() => {
    let alive = true
    ;(async () => {
      let d = await loadDoc(current.id)
      if (!d) {
        d = current.seed != null ? fromSeed(current.seed) : emptyDoc()
        await saveDoc(current.id, d)
      }
      d = upgradeDoc(d)
      if (!alive) return
      history.current = { past: [], future: [] }
      setHistRev((r) => r + 1)
      setOpen({ id: current.id, doc: d })
    })()
    return () => {
      alive = false
    }
  }, [current.id, current.seed])

  // Guardar los cambios (medio segundo después del último)
  useEffect(() => {
    if (!open) return
    const t = setTimeout(() => saveDoc(open.id, open.doc), 500)
    return () => clearTimeout(t)
  }, [open])

  const openRef = useRef(open)
  openRef.current = open
  const setDoc = useCallback((d) => setOpen((o) => (o ? { ...o, doc: d } : o)), [])
  const bump = () => setHistRev((r) => r + 1)
  const checkpoint = useCallback(() => {
    const o = openRef.current
    if (!o) return
    history.current.past.push(o.doc)
    if (history.current.past.length > 40) history.current.past.shift()
    history.current.future = []
    bump()
  }, [])
  const jump = useCallback((from, to) => {
    const o = openRef.current
    const target = history.current[from].pop()
    if (!o || !target) return
    history.current[to].push(o.doc)
    const next = { ...o, doc: target }
    openRef.current = next
    setOpen(next)
    bump()
  }, [])
  const undo = useCallback(() => jump('past', 'future'), [jump])
  const redo = useCallback(() => jump('future', 'past'), [jump])

  // Teclado: Shift, espacio para mirar, ⌘Z / ⇧⌘Z, Esc
  useEffect(() => {
    const down = (e) => {
      // Solo se ignora si se está escribiendo (la barra del pincel u otras no cuentan: si no, ⌘Z y Shift dejaban de andar)
      if (writing(e.target)) return
      if (e.key === 'Shift') setShift(true)
      if (e.code === 'Space') {
        setSpace(true)
        e.preventDefault()
      }
      if (e.key === 'Escape') setTool('mirar')
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
      }
    }
    const up = (e) => {
      if (e.key === 'Shift') setShift(false)
      if (e.code === 'Space') setSpace(false)
    }
    // Si la tecla se suelta fuera de la página (capturas, cambiar de app) no queda "apretada"
    const reset = () => {
      setShift(false)
      setSpace(false)
    }
    const sync = (e) => {
      if (!e.shiftKey) setShift(false)
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', reset)
    window.addEventListener('pointermove', sync)
    document.addEventListener('visibilitychange', reset)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', reset)
      window.removeEventListener('pointermove', sync)
      document.removeEventListener('visibilitychange', reset)
    }
  }, [undo, redo])

  const searchIdx = useMemo(() => (doc ? searchIndex(doc) : []), [doc])
  // Terreno "lento": sigue al doc con 350 ms de demora (mientras se pinta no se rehace el agua ni los bosques)
  const [slowTerrain, setSlowTerrain] = useState({ terrain: null, kinds: null, rev: -1 })
  useEffect(() => {
    if (!doc) return
    const t = setTimeout(() => setSlowTerrain({ terrain: doc.terrain, kinds: doc.waterKind, rev: doc.terrainRev }), slowTerrain.terrain && slowTerrain.terrain.length === doc.terrain.length ? 350 : 0)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc?.terrain, doc?.terrainRev, doc?.waterKind])
  const layout = useMemo(
    () => (doc ? buildLayout(doc) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [doc?.nodes, doc?.blocks, doc?.curves, doc?.road, doc?.streets, doc?.places, doc?.lanes, doc?.streetNames, doc?.pave, doc?.myCars, doc?.oneway, doc?.rampOneway, doc?.roundabouts],
  )
  const taxiCars = useMemo(() => (layout?.cars || []).filter((c) => c.taxi), [layout])
  if (import.meta.env.DEV) window.__taxiCars = taxiCars

  // Estaciones chicas donde no entra el andén del tren: layout pide correrlas por la vía (una sola vez, p.platMoved)
  useEffect(() => {
    const mv = layout?.stationMoves
    if (!mv?.length) return
    if (!doc) return
    const places = { ...doc.places }
    for (const { id, patch } of mv) if (places[id] && !places[id].platMoved) places[id] = { ...places[id], ...patch }
    setDoc({ ...doc, places })
  }, [layout]) // eslint-disable-line react-hooks/exhaustive-deps
  docNowRef.current = doc
  const navigating = tool === 'mirar' || space || walking || !!driving
  // Plano de la línea dentro de los vehículos: estaciones de cada línea en orden
  useMemo(() => doc && setLineRoutes(doc, lineTimetable), [doc?.lines, doc?.places]) // eslint-disable-line react-hooks/exhaustive-deps
  const walkNet = useMemo(() => (doc && layout ? buildWalkNet(doc, layout) : null), [layout]) // eslint-disable-line react-hooks/exhaustive-deps
  // Puertas de trenes/tranvías: se abren del lado del andén (railcar.platformSide mira la red de caminar)
  railEnv.net = walkNet
  railEnv.standOn = standOn
  // Paradas de tranvía (los tranvías frenan ahí)
  const trainStations = useMemo(() => Object.entries(doc?.places || {}).filter(([, q]) => q.type === 'tren').map(([id, q]) => ({ ...(layout?.platCenter?.[id] || { x: q.x, z: q.z }), id, name: q.name, xfer: [...(q.xfer || []), ...(layout?.subteNear?.[id] || [])], central: (q.variant || 'central') === 'central' })).concat(layout?.subteStops || []), [layout]) // eslint-disable-line react-hooks/exhaustive-deps
  const tramStops = useMemo(() => Object.values(doc?.places || {}).filter((q) => q.type === 'tranvia' && q.variant !== 'central').map((q) => ({ x: q.x, z: q.z, name: q.name })), [layout]) // eslint-disable-line react-hooks/exhaustive-deps

  const askName = useCallback((kind, id) => {
    const d = openRef.current?.doc
    if (kind === 'street') {
      const { lines, byKey } = streetLines(d)
      const ln = lines[byKey[id]]
      if (ln) setNaming({ kind, id, title: 'Calle', value: ln.name })
      return
    }
    const item = kind === 'block' ? d?.blocks[id] : d?.places[id]
    if (!item) return
    const title = kind === 'block' ? USES[item.use]?.label || 'Manzana' : PLACES[item.type]?.label || 'Lugar'
    setNaming({ kind, id, title, value: item.name || '' })
  }, [])
  const saveName = (value) => {
    const o = openRef.current
    if (!o || !naming) return
    checkpoint()
    setDoc(setName(o.doc, naming.kind, naming.id, value.trim()))
    setNaming(null)
  }

  const openCity = (id) => {
    setLastCityId(id)
    setState((s) => ({ ...s, currentId: id }))
  }
  const create = (name, mode) => {
    const c = createCity(name, mode)
    setState({ cities: listCities(), currentId: c.id })
  }
  const rename = (id, name) => setState((s) => ({ ...s, cities: renameCity(id, name) }))
  const remove = (id) => {
    const rest = deleteCity(id)
    const nextId = id === currentId ? rest[0].id : currentId
    setLastCityId(nextId)
    setState({ cities: rest, currentId: nextId })
  }

  return (
    <div className="relative h-full w-full select-none bg-slate-900" onContextMenu={(e) => e.preventDefault()}>
      <Canvas frameloop="never" shadows={{ type: THREE.PCFSoftShadowMap }} dpr={[1, 1.5]} gl={{ antialias: false, powerPreference: "high-performance" }} camera={{ position: [320, 230, 320], fov: 42, near: 1, far: 60000 }} onCreated={(s) => { if (import.meta.env.DEV) { window.__r3f = s } }}>
        <FrameLimiter />
        <Environment time={time} />
        <Effects time={time} />
        <KeyboardPan />
        <CameraFly target={fly} />
        <RouteLine route={route} />
        <Navigation terrain={doc?.terrain} walking={walking || !!driving} onWalk={startWalk} />
        <StreetView active={walking && !driving} roads={layout?.roads} onExit={stopWalk} net={walkNet} avatar={avatar} start={walkStart} onBoard={avatar ? boardVehicle : null} taxis={taxiCars} />
        {driving?.tram ? <TramDrive tram={driving.tram} onExit={stopDrive} /> : driving?.train ? <TrainDrive train={driving.train} onExit={stopDrive} /> : driving && <Drive car={driving} roads={layout?.roads} layout={layout} onExit={stopDrive} ride={driving.ride ? route : null} />}
        <SearchPins results={found} onGo={(r) => setFly({ points: [r] })} />
        {doc && layout && (
          <Editor
            doc={doc}
            setDoc={setDoc}
            checkpoint={checkpoint}
            tool={tool}
            options={options}
            shift={shift}
            navigating={navigating}
            hoverId={hoverId}
            setHoverId={setHoverId}
            onName={askName}
            onPick={setPicked}
            onSel={setMultiSel}
            selReq={selReq}
            extend={extend}
            onFly={(p) => !walking && !driving && setFly({ points: [p], zoom: 0.5 })}
            cars={layout?.cars}
            onPerson={pickPerson}
            onDrive={(c) => {
              setWalking(false)
              setDriving(c)
            }}
          >
            <Terrain terrain={doc.terrain} rev={doc.terrainRev} />
            {/* Agua y bosques de montaña se rehacen al terminar de pintar (no en cada paso del pincel) */}
            {slowTerrain.terrain && <Water terrain={slowTerrain.terrain} kinds={slowTerrain.kinds} rev={slowTerrain.rev} />}
            {slowTerrain.terrain && layout && <MountainTrees terrain={slowTerrain.terrain} rev={slowTerrain.rev} slabs={layout.slabs} roads={layout.roads} />}
            <People net={walkNet} enabled={navigating && !driving} look={avatar} />
            {layout && <Trains trainNet={layout.trainNet} lines={doc.lines} stations={trainStations} />}
            {layout?.boards && <Boards boards={layout.boards} doc={doc} />}
            {layout?.mirrors?.length ? <Mirrors mirrors={layout.mirrors} /> : null}
            {layout && (layout.escalators?.length || layout.elevators?.length) ? <Lifts layout={layout} /> : null}
            {layout && <XingSignals data={layout.railX} trainLive={trainLive} />}
            {layout && <Trams tramNet={layout.tramNet} lines={doc.lines} stops={tramStops} lightNodes={layout.lightNodes} lightSpots={layout.lightSpots} />}
            <CityView layout={layout} road={doc.road} hoverId={tool === 'mirar' || navigating ? null : hoverId} showNames={showNames} hideCar={driving?.mine ? { mine: true, mineIdx: driving.mineIdx } : driving?.src || driving} />
            {net && <NetOverlay layout={layout} places={doc.places} net={net} />}
          </Editor>
        )}
        <CameraMemory id={currentId} paused={walking || !!driving} />
        <OrbitControls
          makeDefault
          enableDamping
          keyPanSpeed={25 * speed}
          rotateSpeed={0.6 * Math.sqrt(speed)}
          panSpeed={1.2 * speed}
          minPolarAngle={0.05}
          zoomToCursor
          zoomSpeed={0.7 * Math.sqrt(speed)}
          dampingFactor={0.06}
          screenSpacePanning={false}
          mouseButtons={navigating ? NAV_BUTTONS : TOOL_BUTTONS}
          maxPolarAngle={Math.PI / 2.1}
          minDistance={15}
          maxDistance={45000}
        />
      </Canvas>

      <Compass />
      <RoutePanel route={driving ? null : route} onClose={() => setRoute(null)} onFly={(p) => !driving && !walking && setFly({ points: [p], zoom: 0.4 })} />
      <Help speed={speed} onSpeed={setSpeed} />
      {noRoute && (
        <div className="pointer-events-none absolute left-1/2 top-16 z-30 -translate-x-1/2 rounded-full bg-rose-600/90 px-4 py-1.5 text-sm font-semibold text-white shadow-xl backdrop-blur">
          No encontré un camino por las calles hasta ahí
        </div>
      )}
      {speedToast > 0 && (
        <div className="pointer-events-none absolute left-1/2 top-16 z-30 -translate-x-1/2 rounded-full bg-black/70 px-4 py-1.5 text-sm font-semibold text-white shadow-xl backdrop-blur">
          Velocidad {speed}×
        </div>
      )}
      {!walking && !driving && <NetButton net={net} onNet={setNet} />}
      <WalkButton walking={walking} onToggle={() => (walking ? setWalking(false) : startWalk())} avatar={avatar} onRelease={releasePerson} />
      <button
        onClick={() => {
          if (driving) return stopDrive()
          const v = live.view
          if (!v || !layout) return
          const pool = [...layout.cars.filter((c) => c.parked || c.ri === undefined), ...live.cars.map((l) => ({ ...l.c, x: l.x, y: l.y, z: l.z, ry: l.ry, src: l.c }))]
          let best = null
          for (const c of pool) {
            const d = Math.hypot(c.x - v.x, c.z - v.z)
            if (!best || d < best.d) best = { d, c }
          }
          if (best) {
            setWalking(false)
            setDriving(best.c)
          }
        }}
        title={driving ? 'Bajarse del auto (Esc)' : 'Manejar el auto más cercano al centro de la pantalla (o clic sobre un auto)'}
        className={`pointer-events-auto absolute bottom-[15.5rem] right-4 z-10 flex h-11 w-11 items-center justify-center rounded-full text-xl shadow-xl backdrop-blur ${driving ? 'bg-sky-500 text-white' : 'bg-black/60 text-white hover:bg-black/75'}`}
      >
        🚗
      </button>
      {driving && (driving.tram ? (
        <TramHud onExit={stopDrive} />
      ) : driving.train ? (
        <TrainHud onExit={stopDrive} />
      ) : driving.ride ? (
        <TaxiHud
          onPay={(fare) => {
            // Pago simbólico (plata de mentira, como el boleto) → doc.purchases
            const d0 = docNowRef.current
            if (d0 && fare > 0) setDoc({ ...d0, purchases: [...(d0.purchases || []), { t: Date.now(), kind: 'taxi', what: 'Viaje en taxi' + (route?.to ? ' a ' + route.to : ''), price: fare }] })
            setTaxiToast(`🚕 Pagaste ${fare} Kč · ¡gracias por viajar!`)
            setRoute(null)
            stopDrive()
          }}
          onDrive={() => {
            const pl = live.player
            setRoute(null)
            setDriving({ ...driving, ride: false, ...(pl ? { x: pl.x, y: pl.y, z: pl.z, ry: pl.ry } : {}) })
          }}
        />
      ) : (
        <DriveHud
          onRide={() => {
            const pl = live.player
            setRoute(null)
            setDriving({ ...driving, ride: true, ...(pl ? { x: pl.x, y: pl.y, z: pl.z, ry: pl.ry } : {}) })
          }}
          onExit={stopDrive}
          car={driving}
          onBuy={() => {
            // Compra simbólica en una concesionaria (29/12): pasa a doc.myCars (queda donde lo dejes) + doc.purchases
            const pl = live.player
            checkpoint()
            const pos = pl ? { x: +pl.x.toFixed(2), y: +pl.y.toFixed(2), z: +pl.z.toFixed(2), ry: +(pl.ry || 0).toFixed(3) } : { x: driving.x, y: driving.y, z: driving.z, ry: driving.ry }
            const myCars = [...(doc.myCars || []), { kind: driving.kind || 'sedan', color: driving.color, from: driving.dealerKey, price: driving.price, ...pos }]
            const purchases = [...(doc.purchases || []), { t: Date.now(), kind: 'vehiculo', place: driving.dealer, what: driving.kind, price: driving.price }]
            setDoc({ ...doc, myCars, purchases })
            setDriving({ ...driving, mine: true, mineIdx: myCars.length - 1, dealer: undefined })
          }}
        />
      ))}
      {taxiToast && <div className="pointer-events-none absolute left-1/2 top-28 z-30 -translate-x-1/2 rounded-full bg-black/75 px-4 py-1.5 text-sm text-white shadow-xl">{taxiToast}</div>}
      <TicketMachines layout={layout} walking={walking} getDoc={() => docNowRef.current} setDoc={setDoc} />
      {driving && !driving.tram && !driving.train && <DriveThru layout={layout} getDoc={() => docNowRef.current} setDoc={setDoc} />}
      {!driving && doc?.myCars?.length > 0 && layout && (
        <button
          onClick={() => {
            // El tuyo más cercano al centro de la pantalla
            const v = live.view
            let c = null
            for (const q of layout.cars) if (q.mine && (!c || (v && Math.hypot(q.x - v.x, q.z - v.z) < Math.hypot(c.x - v.x, c.z - v.z)))) c = q
            if (!c) return
            setWalking(false)
            setDriving(c)
          }}
          title="Subirte a tu vehículo (el más cercano de los que compraste)"
          className="pointer-events-auto absolute bottom-[22rem] right-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-600/80 text-xl text-white shadow-xl backdrop-blur hover:bg-emerald-600"
        >
          🔑
        </button>
      )}
      {driving && !driving.ride && route && <DriveDirections route={route} onClose={() => setRoute(null)} onReroute={() => goTo({ ...route.dest })} />}
      {doc && (
        <SearchBox
          index={searchIdx}
          onResults={setFound}
          onGo={(r) => (driving ? goTo(r) : setFly({ points: [r] }))}
          onShowAll={(rs) => (driving ? goTo(rs[0]) : setFly({ points: rs }))}
          onRoute={goTo}
        />
      )}

      {naming && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            saveName(naming.value)
          }}
          className="absolute left-1/2 top-24 z-10 w-80 -translate-x-1/2 rounded-2xl bg-black/70 p-4 text-white shadow-xl backdrop-blur"
        >
          <div className="mb-2 text-sm text-white/80">Nombre para {naming.title.toLowerCase()}</div>
          <input
            autoFocus
            value={naming.value}
            onChange={(e) => setNaming({ ...naming, value: e.target.value })}
            onKeyDown={(e) => e.key === 'Escape' && setNaming(null)}
            placeholder="Por ejemplo: Universidad Carolina"
            className="w-full rounded-lg bg-white/90 px-3 py-1.5 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-sky-400"
          />
          <div className="mt-3 flex justify-end gap-2 text-sm">
            {naming.value && (
              <button type="button" onClick={() => saveName('')} className="mr-auto rounded-lg px-3 py-1.5 text-white/70 hover:bg-white/15">
                Quitar nombre
              </button>
            )}
            <button type="button" onClick={() => setNaming(null)} className="rounded-lg bg-white/15 px-3 py-1.5 hover:bg-white/25">
              Cancelar
            </button>
            <button type="submit" className="rounded-lg bg-sky-500 px-3 py-1.5 hover:bg-sky-400">
              Guardar
            </button>
          </div>
        </form>
      )}

      {!doc && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-white/70">Cargando ciudad…</div>
      )}

      {/* Menú lateral: la ciudad arriba y las herramientas abajo */}
      {!menuOpen && (
        <button
          onClick={() => setMenuOpen(true)}
          title="Mostrar el menú"
          className="absolute left-3 top-3 flex items-center gap-2 rounded-xl bg-black/55 px-3 py-2 text-sm text-white shadow-xl backdrop-blur hover:bg-black/70"
        >
          ☰ <span className="font-semibold">{current?.name}</span>
        </button>
      )}
      <div className={`pointer-events-none absolute left-0 top-0 flex max-h-[calc(100%-6rem)] p-3 ${menuOpen ? '' : 'hidden'}`}>
        <div className="pointer-events-auto flex max-h-full w-64 flex-col overflow-y-auto rounded-2xl bg-black/55 text-white shadow-xl backdrop-blur">
          <CityPanel
            cities={cities}
            current={current}
            night={night}
            onCreate={create}
            onOpen={openCity}
            onRename={rename}
            onDelete={remove}
            time={time}
            onToggleNight={() => setTime((t) => (t === 'dia' ? 'atardecer' : t === 'atardecer' ? 'noche' : 'dia'))}
            onCollapse={() => setMenuOpen(false)}
            showNames={showNames}
            doc={doc}
            onSmart={
              doc
                ? () => {
                    checkpoint()
                    setDoc(doc.smart ? { ...clearSmart(doc), smart: false } : smartTraffic({ ...doc, smart: true }))
                  }
                : null
            }
            onImport={
              doc
                ? (d) => {
                    checkpoint()
                    setDoc(upgradeDoc(d))
                  }
                : null
            }
            onReset={
              doc
                ? () => {
                    checkpoint()
                    setDoc(emptyDoc())
                  }
                : null
            }
            onToggleNames={() =>
              setShowNames((v) => {
                localStorage.setItem('ciudad3d.nombres', v ? 'no' : 'si')
                return !v
              })
            }
          />
        </div>
      </div>
      <Toolbar
        tool={tool}
        setTool={(t) => {
          setTool(t)
          setPicked(null)
        }}
        options={options}
        setOptions={setOptions}
        canUndo={history.current.past.length > 0}
        canRedo={history.current.future.length > 0}
        onUndo={undo}
        onRedo={redo}
        onTidy={() => {
          const r = tidyNetwork(doc)
          if (r.doc !== doc) {
            checkpoint()
            setDoc(r.doc)
          }
          setOptions((o) => ({ ...o, tidyMsg: r.count ? `Listo: ${r.count} ${r.count === 1 ? 'unión' : 'uniones'}.` : 'No había nada para unir.' }))
        }}
        linesPanel={
          doc && (
            <LinesPanel
              doc={doc}
              apply={(fn) => {
                checkpoint()
                setDoc(fn(doc))
              }}
            />
          )
        }
        extra={
          doc && (
            <EditPanel
              doc={doc}
              sel={picked}
              multi={multiSel}
              onSelectMany={(ids) => setSelReq({ ids, n: Date.now() })}
              onExtend={(x) => {
                if (x.variantKey && x.variant) setOptions((o) => ({ ...o, variants: { ...o.variants, [x.variantKey]: x.variant } }))
                setTool(x.tool)
                setExtend({ ...x, n: Date.now() })
              }}
              apply={(fn) => {
                checkpoint()
                setDoc(fn(doc))
              }}
              onRepick={(id) => setPicked((p) => (p ? { ...p, id } : p))}
              onSelect={(s) => setPicked(s)}
            />
          )
        }
      />
    </div>
  )
}
