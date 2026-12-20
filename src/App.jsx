import { useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import City from './city/City'
import Environment from './city/Environment'
import { generateCity } from './city/generateCity'
import CityPanel from './CityPanel'
import {
  createCity,
  deleteCity,
  getLastCityId,
  listCities,
  renameCity,
  setLastCityId,
} from './storage/cities'

// La primera vez que se abre, crea una ciudad para empezar
function loadInitial() {
  let cities = listCities()
  if (!cities.length) {
    createCity('Mi primera ciudad')
    cities = listCities()
  }
  const last = getLastCityId()
  const current = cities.find((c) => c.id === last) || cities[0]
  return { cities, currentId: current.id }
}

export default function App() {
  const [{ cities, currentId }, setState] = useState(loadInitial)
  const [night, setNight] = useState(false)

  const current = cities.find((c) => c.id === currentId) || cities[0]
  const city = useMemo(() => generateCity(current.seed), [current.seed])

  const open = (id) => {
    setLastCityId(id)
    setState((s) => ({ ...s, currentId: id }))
  }

  const create = (name) => {
    const c = createCity(name)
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
    <div className="relative h-full w-full bg-slate-900">
      <Canvas shadows dpr={[1, 2]} camera={{ position: [320, 230, 320], fov: 42, near: 1, far: 5000 }}>
        <Environment night={night} />
        <City key={current.id} city={city} />
        <OrbitControls makeDefault enableDamping maxPolarAngle={Math.PI / 2.15} minDistance={15} maxDistance={1100} />
      </Canvas>

      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4">
        <CityPanel
          cities={cities}
          current={current}
          night={night}
          onCreate={create}
          onOpen={open}
          onRename={rename}
          onDelete={remove}
          onToggleNight={() => setNight((n) => !n)}
        />
        <p className="w-fit rounded-lg bg-black/40 px-3 py-1.5 text-xs text-white/80 backdrop-blur">
          Arrastrá para girar · rueda para acercar · clic derecho para moverte
        </p>
      </div>
    </div>
  )
}
