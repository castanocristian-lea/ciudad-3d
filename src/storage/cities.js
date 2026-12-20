// Guardado de ciudades. Por ahora en el navegador (localStorage).
// Más adelante se reemplaza este archivo por la base de datos y el resto no cambia.

const KEY = 'ciudad3d.ciudades'
const LAST_KEY = 'ciudad3d.ultima'

export const newSeed = () => Math.floor(Math.random() * 1_000_000)

export function listCities() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

function writeAll(cities) {
  localStorage.setItem(KEY, JSON.stringify(cities))
}

export function createCity(name) {
  const city = {
    id: crypto.randomUUID(),
    name: name.trim() || 'Ciudad sin nombre',
    seed: newSeed(),
    createdAt: new Date().toISOString(),
  }
  writeAll([...listCities(), city])
  setLastCityId(city.id)
  return city
}

export function renameCity(id, name) {
  const clean = name.trim()
  if (!clean) return listCities()
  const cities = listCities().map((c) => (c.id === id ? { ...c, name: clean } : c))
  writeAll(cities)
  return cities
}

export function deleteCity(id) {
  const cities = listCities().filter((c) => c.id !== id)
  writeAll(cities)
  return cities
}

export const getLastCityId = () => localStorage.getItem(LAST_KEY)
export const setLastCityId = (id) => localStorage.setItem(LAST_KEY, id)
