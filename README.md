# Ciudad 3D

Ciudad en 3D generada por semilla. Hecha con la misma base que Cerebro (Vite + React + Tailwind), más Three.js con React Three Fiber.

## Usar en la compu

```bash
npm install     # solo la primera vez
npm run dev     # abre en http://localhost:5173
```

## Estructura

- `src/city/generateCity.js`: arma el plano (manzanas, zonas, edificios, casas, parques, faroles, calles).
- `src/city/City.jsx`: dibuja todo en 3D.
- `src/city/materials.js`: colores, materiales y ventanas que se prenden de noche.
- `src/city/Environment.jsx`: luces, cielo, día/noche.
- `src/App.jsx`: pantalla y botones.

## Próximos pasos

- Diseñar la ciudad juntos (zonas, río, monumentos, etc.).
- Autos y vida en general.
- Publicar en Vercel (plan gratis), y base de datos más adelante.
