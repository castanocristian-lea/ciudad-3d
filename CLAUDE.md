# Ciudad 3D — guía rápida (leer esto antes de abrir archivos)

Vite + React 19 + @react-three/fiber 9 + drei 10 + three 0.170 + Tailwind 3 + idb-keyval. Solo local, gratis.
Dev: `npm run dev -- --port 5180 --strictPort` → http://localhost:5180. Chequeo: `npx vite build`.
Usuario habla español (rioplatense); textos de la UI en español. Diseño en conjunto: proponer, no imponer.

## Mapa de archivos (src/)
- `App.jsx` — estado global: ciudades (lista + doc abierto), undo/redo (checkpoint), opciones (blockSize, brushSize, step, variants), diálogo de nombre, Canvas + OrbitControls (zoomToCursor, maxDistance 5000, far 40000).
- `EditPanel.jsx` — contenido de la herramienta Cambiar (cambiar uso/estilo de manzana, tipo/tamaño de local o estación, estilo de puente). Locales guardan sx,sz (punto de la calle), maxW/maxD (lo que entra en la manzana).
- `CityPanel.jsx` — parte de arriba del panel izquierdo: nombre de ciudad, nueva ciudad, noche, "Mis ciudades". El contenedor del panel está en App.jsx.
- `Toolbar.jsx` — menú ABAJO: barra de categorías (GROUPS, teclas 1…0, Esc = Mirar) → fila de herramientas → panel de opciones a la derecha (tipo, época, sliders, EditPanel). El panel izquierdo (App.jsx) solo tiene CityPanel.
- `city/constants.js` — WORLD 6000 m, SEG 600 (celda 10 m), USES (zonas de manzana), PLACES (locales sueltos con w/d/h), VARIANTS, TOOLS, TOOL_BY_ID, GROUPS. **Agregar herramientas acá primero.**
- `city/model.js` — doc puro (sin React): emptyDoc, upgradeDoc, createGrid/planGrid, setUse, raiseBlock, moveNode, setCurve, addStreet/deleteStreet, addPlace/deletePlace, setName, deleteBlock, brush (terreno), rayTerrain, heightAt, deriveEdges, sampleEdge, nearestNode.
- `city/layout.js` — doc → listas para dibujar (towers, shops, houses, roofs, boxes, trees, lamps, dashes, discs, roads{key,pts,bridge}, slabs, signs, hits, labels). GENERATORS por uso de manzana (casas/edificios/comercios con variantes, hospital, parque, colegio, universidad…); HOUSE/BUILDINGS/SHOPS = estilos; SHOP_STYLES = locales (mala, kiosco, farmacia, parrilla, pizzeria, cafe, sushi, hamburguesas, heladeria); supermarket, freePark; puentes en bridgeProfile.
- `city/CityView.jsx` — dibuja el layout con InstancedMesh (`Instanced`), Terrain, Water (+ pasto exterior sin borde), Roads (faceEdge por triángulo para borrar), Sign (CanvasTexture), Label (drei Html), hits invisibles con userData.placeId.
- `city/Editor.jsx` — eventos del mouse por herramienta (manzanas drag, calle/puente cadena con Esc/doble clic, locales con placePose mirando a la calle, parqueLibre drag, nombrar, borrar, pintar zonas, pinceles de terreno, handles de esquinas/curvas).
- `city/Environment.jsx` — cielo degradé (shader), sol cuya sombra sigue a la cámara, reflejos con Lightformer (sin niebla, a pedido). `city/Effects.jsx` — postproceso (@react-three/postprocessing): N8AO, Bloom, SMAA, Vignette. Autos: addCars en layout.js. `city/materials.js` — materiales/geometrías compartidas.
- `Search.jsx` — buscador arriba al centro (/ o ⌘K): searchIndex(doc) junta locales y manzanas con nombre, tipo, estilo, época y sinónimos (EXTRA); SearchPins = marcadores; CameraFly = vuelo de cámara.
- Guardado: IndexedDB con idb-keyval (en src/storage/cities.js ): lista de ciudades + `doc:<id>`. `city/fromSeed.js` = ciudad inicial generada; `city/random.js` = azar con semilla.

## Modelo del doc (v2)
nodes {id:{x,y,z}} · blocks {id:{n:[4 nodos], use, variant, seed, dens, name}} · curves {"a|b": ctrl} · streets {"a|b": {a,b,bridge}} (calles sueltas) · places {pN:{type, variant, x,y,z, ry, w?,d?, name, seed}} · terrain Float32Array (SEG+1)², terrainRev · road (ancho) · v:2.
Cajas: {x,y,z,w,d,h,ry,color}; ry = atan2(dx,dz); frente de un place = local +z.

## Catálogo actual
Manzanas: casas, edificios, comercios (con estilos; y Época: austro/ochenta/actual/mezcla/original vía block.era + applyEra en layout.js), parque, colegio, universidad, hospital, industria (fábricas/galpones/tanques), parque industrial.
Locales (en manzana, mirando a la calle): Malá Argenta (3 tamaños), restaurantes (6 cocinas), súper (mini→hiper), kiosco, farmacia.
Seguridad/servicios: comisaría, bomberos (places), cárcel (uso de manzana, prison()). Vialidad (ROADWORKS en layout.js): señales, semáforos, luminarias, barreras, paso a nivel, paso bajo nivel; places con mid:true van sobre el eje de la calle. Vías: streets[k].rail = tren/tranvia (RoadSets en CityView, addRailTrack). Carriles: doc.lanes[edgeKey] = tranvia/bus/emergencia/busEmergencia/bici (setLane, addLane). Malá Argenta: empanadaShop().
Época de locales sueltos: ERA_PLACES (estaciones, comisaría, bomberos, súper, locales) → p.era, applyPlaceEra en layout.js; se elige al poner (options.placeEra) o en Cambiar. Calle y Vías comparten tipos (VARIANTS.calle/via: calle, tranviaCalle, tranvia, tren); las vías se ponen cuadra por cuadra (railKind en Editor: la cadena sigue sin Shift, ajuste a esquinas de 16 m). Lo que tenga keep:true (rieles, carriles) no lo borra la huella de un place.
Niveles: nodes[id].lv (bajo nivel −6.5 / elevada +7; LEVEL_Y), nodeY(n) en model; la arista interpola el nivel = rampas solas al conectar calles. layout.levelWork: trinchera (muros + L.cuts → máscara uCut que hace discard en terreno y agua, useCuts en CityView) o viaducto (pilares, barandas, road.bridge para el faldón). Herramientas bajoNivel/elevado (Vialidad) y chip Nivel en Calle o vía. Autopista/autovía: streets[k].kind, ROAD_W/HW + addHighway; Roads por ancho en RoadSets. Aeropuerto: place spot (airport(), plane()). Zoológico: uso de manzana (zoo(), animal()). Autos: L.cars con carGeos (materials.js).
Monumentos (MONUMENTS en layout.js, places spot:true que quedan donde se hace clic; puerta es mid:true y cruza la calle): obelisco, torre, puerta, estatua, fuente; variante = época austro/ochenta/actual. Vía de tranvía dibujada sobre calles existentes → setLane tranvia (streetPath en Editor).
Transporte: tren, subte, colectivo, tranvía (paradas también en el medio de la calle: variante centro); cada uno "central" o chico (paradas y bocas van sobre la vereda: variante walk).
Verde (libres): plaza, bosque, selva. Puentes: arco, plano, colgante, atirantado, piedra (calles sueltas con bridge = estilo).
Detalle: roofTop (tanques de agua, aire acondicionado, salida de escalera, antenas, paneles) en terrazas sin techo inclinado; addSidewalkLife (árboles con cantero, bancos, cestos en veredas, SIDEWALK_LIFE por uso); autos con ruedas y luces, la mitad estacionados; líneas de borde blancas en calles; HueSaturation + BrightnessContrast en Effects. detailBlock en layout.js (puertas, balcones, toldos, chimeneas, postigos, cornisas, zócalos); ventanas con marco/alféizar en materials.makeWindowMaterial; agua: waterMat (Fresnel con color de cielo, olas por normal map procedural, color por profundidad); terreno colorea por pendiente/altura; MountainTrees siembra bosques en laderas (no en manzanas/calles); withGround = textura procedural (grass/tiles/asphalt/terrain); árboles por especie (Trees en CityView: redondo, copa, conífera, álamo, palmera; t.kind opcional); addCrossings = sendas + semáforos (cruces de 3+/4+ calles).
Vista: botón de momento del día (Día → Atardecer → Noche, PRESETS en Environment.jsx), botón Nombres (localStorage ciudad3d.nombres), menú lateral escondible, Mirar = arrastrar mueve / derecho o Shift gira.

## Reglas
- GitHub: repo PRIVADO castanocristian-lea/ciudad-3d (rama main). gh está en ~/.local/bin/gh. Commit local tras cada cambio; push cuando el usuario lo pida.
- Hay UNA sola ciudad: "Govinda City". Probar ahí (no crear ciudades de prueba) y deshacer lo que se pruebe. Backups ocultos en IndexedDB: backup:govinda-2026-12-21, backup:prueba-2026-12-21.
- Para cambios: tocar constants → model → layout → Editor/Toolbar, en ese orden; no releer archivos enteros, usar grep.
