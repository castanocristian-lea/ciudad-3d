// Guardado de ciudades.
// - La lista (nombre, fecha) va en localStorage.
// - El contenido de cada ciudad (manzanas, calles, terreno) va en IndexedDB, que aguanta archivos grandes.
// Más adelante se reemplaza este archivo por la base de datos y el resto no cambia.
import { del, get, set } from 'idb-keyval'

const KEY = 'ciudad3d.ciudades'
const LAST_KEY = 'ciudad3d.ultima'

export function listCities() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

const writeAll = (cities) => localStorage.setItem(KEY, JSON.stringify(cities))

// mode: 'vacia' o 'armada' (se arma sola a partir de un número)
export function createCity(name, mode = 'vacia') {
  const city = {
    id: crypto.randomUUID(),
    name: name.trim() || 'Ciudad sin nombre',
    createdAt: new Date().toISOString(),
  }
  if (mode === 'armada') city.seed = Math.floor(Math.random() * 1_000_000)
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
  del(`doc:${id}`)
  return cities
}

export const loadDoc = (id) => get(`doc:${id}`)
export const saveDoc = (id, doc) => set(`doc:${id}`, doc)

export const getLastCityId = () => localStorage.getItem(LAST_KEY)
export const setLastCityId = (id) => localStorage.setItem(LAST_KEY, id)
