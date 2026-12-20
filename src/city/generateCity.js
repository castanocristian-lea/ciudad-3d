import { mulberry32, pick, range } from './random'

// Medidas de la ciudad (en metros, más o menos)
export const GRID = 11 // manzanas por lado
export const BLOCK = 36 // tamaño de cada manzana
export const ROAD = 12 // ancho de las calles
export const PITCH = BLOCK + ROAD
export const SIDEWALK_H = 0.25 // alto de la vereda
export const CITY_SIZE = GRID * PITCH

const TOWER_COLORS = ['#8fa3b8', '#6f8296', '#a9b4bf', '#5d6b7a', '#b8c2cc', '#7c8fa6', '#9aa6a0', '#c9c3b6']
const MID_COLORS = ['#c9a27e', '#b5866a', '#d8c3a5', '#a3a3a3', '#c2b8a3', '#9e7b65', '#d6cfc4', '#b9a48c']
const HOUSE_COLORS = ['#f2e4c9', '#e8d5b5', '#f5efe6', '#dfe8e1', '#efd9d0', '#e6e0f0', '#f3e7b9']
const ROOF_COLORS = ['#8c3b2e', '#6e3b2a', '#4a4a4a', '#7a4b3a', '#5b3a30']
const TREE_COLORS = ['#3f7d3a', '#4d8a3f', '#356b34', '#5a9442', '#2f6230']

export function generateCity(seed) {
  const rnd = mulberry32(seed)
  const half = (GRID - 1) / 2
  const inner = BLOCK - 4 // lo que queda adentro de la vereda

  const blocks = []
  const parks = []
  const buildings = []
  const roofUnits = []
  const houses = []
  const houseRoofs = []
  const trees = []
  const lamps = []

  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      const cx = (i - half) * PITCH
      const cz = (j - half) * PITCH
      blocks.push({ x: cx, z: cz })
      addLamps(lamps, cx, cz)

      const isCenter = i === half && j === half
      const dist = Math.hypot(i - half, j - half) / (half * Math.SQRT2)
      const zone = dist + (rnd() - 0.5) * 0.22

      // Plazas y parques
      if (isCenter || rnd() < 0.07) {
        parks.push({ x: cx, z: cz, plaza: isCenter })
        const count = isCenter ? 14 : 22
        for (let t = 0; t < count; t++) {
          const tx = cx + range(rnd, -inner / 2 + 2, inner / 2 - 2)
          const tz = cz + range(rnd, -inner / 2 + 2, inner / 2 - 2)
          if (isCenter && Math.hypot(tx - cx, tz - cz) < 9) continue
          trees.push(makeTree(rnd, tx, tz, range(rnd, 0.9, 1.5)))
        }
        continue
      }

      if (zone < 0.33) {
        // Centro: torres altas
        if (rnd() < 0.18) {
          const w = inner * range(rnd, 0.55, 0.75)
          addTower(rnd, buildings, roofUnits, cx, cz, w, w * range(rnd, 0.8, 1), range(rnd, 70, 140), TOWER_COLORS)
        } else {
          subdivide(cx, cz, inner, 2, (lx, lz, lot) => {
            const h = 22 + Math.pow(rnd(), 1.6) * 95 * (1 - zone)
            addTower(rnd, buildings, roofUnits, lx, lz, lot * range(rnd, 0.7, 0.9), lot * range(rnd, 0.7, 0.9), h, TOWER_COLORS)
          })
        }
      } else if (zone < 0.68) {
        // Barrio intermedio: edificios de departamentos
        subdivide(cx, cz, inner, 3, (lx, lz, lot) => {
          const h = range(rnd, 8, 30)
          addTower(rnd, buildings, roofUnits, lx, lz, lot * range(rnd, 0.78, 0.95), lot * range(rnd, 0.78, 0.95), h, MID_COLORS)
        })
      } else {
        // Afueras: casas con techo a dos aguas y árboles en el jardín
        subdivide(cx, cz, inner, 4, (lx, lz, lot) => {
          const w = lot * range(rnd, 0.55, 0.72)
          const d = lot * range(rnd, 0.55, 0.72)
          const h = range(rnd, 3.4, 6.2)
          houses.push({ x: lx, y: SIDEWALK_H, z: lz, w, h, d, color: pick(rnd, HOUSE_COLORS) })
          houseRoofs.push({ x: lx, y: SIDEWALK_H + h, z: lz, w: w * 1.08, h: range(rnd, 1.8, 3), d: d * 1.08, color: pick(rnd, ROOF_COLORS) })
          if (rnd() < 0.55) {
            const side = rnd() < 0.5 ? -1 : 1
            trees.push(makeTree(rnd, lx + side * lot * 0.38, lz + (rnd() - 0.5) * lot * 0.6, range(rnd, 0.6, 0.95)))
          }
        })
      }
    }
  }

  const dashes = makeDashes()
  return { seed, blocks, parks, buildings, roofUnits, houses, houseRoofs, trees, lamps, dashes }
}

function subdivide(cx, cz, inner, n, cb) {
  const lot = inner / n
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < n; b++) {
      cb(cx - inner / 2 + lot * (a + 0.5), cz - inner / 2 + lot * (b + 0.5), lot)
    }
  }
}

function addTower(rnd, buildings, roofUnits, x, z, w, d, h, palette) {
  const color = pick(rnd, palette)
  buildings.push({ x, y: SIDEWALK_H, z, w, h, d, color })
  // Algunos edificios tienen un segundo cuerpo más angosto arriba
  if (h > 45 && rnd() < 0.45) {
    const h2 = h * range(rnd, 0.15, 0.35)
    buildings.push({ x, y: SIDEWALK_H + h, z, w: w * 0.7, h: h2, d: d * 0.7, color })
    h += h2
    w *= 0.7
    d *= 0.7
  }
  // Máquinas y tanques en la terraza
  if (rnd() < 0.7) {
    const units = 1 + Math.floor(rnd() * 3)
    for (let u = 0; u < units; u++) {
      roofUnits.push({
        x: x + (rnd() - 0.5) * w * 0.5,
        y: SIDEWALK_H + h,
        z: z + (rnd() - 0.5) * d * 0.5,
        w: w * range(rnd, 0.12, 0.3),
        h: range(rnd, 1.2, 3.5),
        d: d * range(rnd, 0.12, 0.3),
        color: '#9a9a9a',
      })
    }
  }
  // Antena en los más altos
  if (h > 90 && rnd() < 0.6) {
    roofUnits.push({ x, y: SIDEWALK_H + h, z, w: 0.6, h: range(rnd, 8, 18), d: 0.6, color: '#d0d0d0' })
  }
}

function makeTree(rnd, x, z, s) {
  return { x, z, s, color: pick(rnd, TREE_COLORS) }
}

// Faroles en las cuatro veredas de cada manzana
function addLamps(lamps, cx, cz) {
  const edge = BLOCK / 2 - 0.8
  for (let t = -12; t <= 12; t += 12) {
    lamps.push({ x: cx + t, z: cz - edge, ry: 0 })
    lamps.push({ x: cx + t, z: cz + edge, ry: Math.PI })
    lamps.push({ x: cx - edge, z: cz + t, ry: Math.PI / 2 })
    lamps.push({ x: cx + edge, z: cz + t, ry: -Math.PI / 2 })
  }
}

// Líneas punteadas en el medio de cada calle, salteando los cruces
function makeDashes() {
  const dashes = []
  const halfCity = CITY_SIZE / 2
  const roadLines = []
  for (let k = 0; k <= GRID; k++) roadLines.push(-halfCity + k * PITCH)
  const inIntersection = (v) => roadLines.some((r) => Math.abs(v - r) < ROAD / 2 + 0.5)
  for (const line of roadLines) {
    for (let p = -halfCity; p <= halfCity; p += 5) {
      if (inIntersection(p)) continue
      dashes.push({ x: line, z: p, ry: 0 })
      dashes.push({ x: p, z: line, ry: Math.PI / 2 })
    }
  }
  return dashes
}
