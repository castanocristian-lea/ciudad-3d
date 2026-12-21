// Arma una ciudad completa a partir de un número (como las primeras ciudades).
import { mulberry32 } from './random'
import { createGrid, emptyDoc, planGrid } from './model'
import { DEFAULT_BLOCK } from './constants'

export function fromSeed(seed) {
  const rnd = mulberry32(seed)
  const G = 11
  let doc = emptyDoc()
  const pitch = DEFAULT_BLOCK + doc.road
  const half = (G * pitch) / 2
  doc = createGrid(doc, planGrid(doc, { x: -half, z: -half }, { x: half, z: half }, DEFAULT_BLOCK))
  const blocks = { ...doc.blocks }
  const maxD = half * Math.SQRT2
  const ids = Object.keys(blocks)
  for (const id of ids) {
    const b = blocks[id]
    const pts = b.n.map((n) => doc.nodes[n])
    const cx = pts.reduce((s, p) => s + p.x, 0) / 4
    const cz = pts.reduce((s, p) => s + p.z, 0) / 4
    const zone = Math.hypot(cx, cz) / maxD + (rnd() - 0.5) * 0.22
    let use = 'casas'
    let dens = 0.6
    if (Math.hypot(cx, cz) < pitch * 0.6 || rnd() < 0.07) use = 'parque'
    else if (zone < 0.33) {
      use = 'edificios'
      dens = 0.8 + rnd() * 0.2
    } else if (zone < 0.68) {
      use = rnd() < 0.3 ? 'comercios' : 'edificios'
      dens = 0.2 + rnd() * 0.15
    }
    blocks[id] = { ...b, use, dens, seed: Math.floor(rnd() * 2 ** 31) }
  }
  // Algunos colegios y una universidad
  const candidates = ids.filter((id) => blocks[id].use === 'casas' || blocks[id].use === 'comercios')
  for (let k = 0; k < 4 && candidates.length; k++) {
    const id = candidates.splice(Math.floor(rnd() * candidates.length), 1)[0]
    blocks[id] = { ...blocks[id], use: k === 0 ? 'universidad' : 'colegio' }
  }
  return { ...doc, blocks }
}
