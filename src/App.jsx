import { useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import City from './city/City'
import Environment from './city/Environment'
import { generateCity } from './city/generateCity'

const newSeed = () => Math.floor(Math.random() * 1_000_000)

export default function App() {
  const [seed, setSeed] = useState(newSeed)
  const [night, setNight] = useState(false)
  const city = useMemo(() => generateCity(seed), [seed])

  return (
    <div className="relative h-full w-full bg-slate-900">
      <Canvas shadows dpr={[1, 2]} camera={{ position: [320, 230, 320], fov: 42, near: 1, far: 5000 }}>
        <Environment night={night} />
        <City key={seed} city={city} />
        <OrbitControls
          makeDefault
          enableDamping
          maxPolarAngle={Math.PI / 2.15}
          minDistance={15}
          maxDistance={1100}
        />
      </Canvas>

      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4 text-white">
        <div className="pointer-events-auto w-fit rounded-2xl bg-black/45 p-4 shadow-lg backdrop-blur">
          <h1 className="text-lg font-semibold">Ciudad 3D</h1>
          <p className="text-xs text-white/70">Semilla {seed}</p>
          <div className="mt-3 flex gap-2">
            <button
              onClick={() => setSeed(newSeed())}
              className="rounded-lg bg-white/15 px-3 py-1.5 text-sm hover:bg-white/25"
            >
              Nueva ciudad
            </button>
            <button
              onClick={() => setNight((n) => !n)}
              className="rounded-lg bg-white/15 px-3 py-1.5 text-sm hover:bg-white/25"
            >
              {night ? '☀️ Día' : '🌙 Noche'}
            </button>
          </div>
        </div>
        <p className="w-fit rounded-lg bg-black/40 px-3 py-1.5 text-xs text-white/80 backdrop-blur">
          Arrastrá para girar · rueda para acercar · clic derecho para moverte
        </p>
      </div>
    </div>
  )
}
