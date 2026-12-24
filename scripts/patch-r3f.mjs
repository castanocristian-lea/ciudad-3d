// Parche a @react-three/fiber: React 19 guarda en fiber.refCleanup lo que devuelve un ref
// callback (aunque no sea función) y R3F lo llama al reconstruir un objeto (cambian sus args)
// → "refCleanup is not a function" y se rompe parte de la escena. Solo llamamos si es función.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const BAD = '_fiber.refCleanup == null ? void 0 : _fiber.refCleanup();'
const GOOD = 'typeof _fiber.refCleanup === "function" && _fiber.refCleanup();'
let n = 0
for (const dir of ['node_modules/@react-three/fiber/dist', 'node_modules/.vite/deps']) {
  if (!existsSync(dir)) continue
  for (const f of readdirSync(dir)) {
    if (!/\.(c?js|mjs)$/.test(f)) continue
    const p = join(dir, f)
    const s = readFileSync(p, 'utf8')
    if (s.includes(BAD)) {
      writeFileSync(p, s.split(BAD).join(GOOD))
      n++
    }
  }
}
console.log(`patch-r3f: ${n} archivo(s)`)
