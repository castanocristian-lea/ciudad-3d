// Medidas generales (en metros, más o menos)
export const WORLD = 6000 // lado del terreno
export const SEG = 600 // divisiones del terreno por lado
export const CELL = WORLD / SEG
export const WATER_Y = -0.6 // nivel del agua
export const BASE_Y = -8 // hasta dónde bajan las losas y calles (tapa huecos al subir cuadras)
export const SIDEWALK_H = 0.25
export const SIDEWALK_W = 3
export const DEFAULT_ROAD = 12
export const DEFAULT_BLOCK = 36

// Usos que ocupan una manzana entera
export const USES = {
  vacio: { label: 'Vaciar', icon: '⬜' },
  casas: { label: 'Casas', icon: '🏠' },
  edificios: { label: 'Edificios', icon: '🏢' },
  comercios: { label: 'Comercios', icon: '🏪' },
  parque: { label: 'Parque', icon: '🌳' },
  colegio: { label: 'Colegio', icon: '🏫' },
  universidad: { label: 'Universidad', icon: '🎓' },
  hospital: { label: 'Hospital', icon: '🏥' },
}

// Lugares sueltos: se ponen con un clic, mirando a la calle más cercana.
// w = frente, d = fondo, h = alto (metros)
export const PLACES = {
  mala: { label: 'Malá Argenta', icon: '🥟', w: 10, d: 12, h: 5 },
  restaurante: { label: 'Restaurante', icon: '🍽️', w: 10, d: 12, h: 4.5 },
  supermercado: { label: 'Súper', icon: '🛒', w: 30, d: 36, h: 7 },
  kiosco: { label: 'Kiosco', icon: '🍬', w: 4.5, d: 4.5, h: 3 },
  farmacia: { label: 'Farmacia', icon: '💊', w: 9, d: 10, h: 4.5 },
  parque: { label: 'Plaza', icon: '⛲', free: true },
  bosque: { label: 'Bosque', icon: '🌲', free: true },
  selva: { label: 'Selva', icon: '🌴', free: true },
}

// Estilos para elegir (para que no sea todo igual)
export const VARIANTS = {
  casas: [
    { id: 'mezcla', label: 'Mezcla' },
    { id: 'clasica', label: 'Con techo' },
    { id: 'modernas', label: 'Modernas' },
    { id: 'adosadas', label: 'Adosadas' },
    { id: 'chalets', label: 'Chalets con pileta' },
  ],
  edificios: [
    { id: 'mezcla', label: 'Mezcla' },
    { id: 'clasicos', label: 'Variados' },
    { id: 'torres', label: 'Torres de vidrio' },
    { id: 'departamentos', label: 'Departamentos' },
    { id: 'historicos', label: 'Históricos (Praga)' },
    { id: 'oficinas', label: 'Oficinas' },
  ],
  comercios: [
    { id: 'mezcla', label: 'Mezcla' },
    { id: 'locales', label: 'Locales' },
    { id: 'galeria', label: 'Shopping' },
    { id: 'mercado', label: 'Mercado' },
  ],
  restaurante: [
    { id: 'parrilla', label: 'Parrilla' },
    { id: 'pizzeria', label: 'Pizzería' },
    { id: 'cafe', label: 'Café' },
    { id: 'sushi', label: 'Sushi' },
    { id: 'hamburguesas', label: 'Hamburguesas' },
    { id: 'heladeria', label: 'Heladería' },
  ],
}

export const DEFAULT_VARIANTS = { casas: 'mezcla', edificios: 'mezcla', comercios: 'mezcla', restaurante: 'parrilla' }

const useTool = (id) => ({
  id,
  icon: USES[id].icon,
  label: USES[id].label,
  use: id,
  variantKey: VARIANTS[id] ? id : null,
  hint:
    id === 'vacio'
      ? 'Clic en una manzana (o arrastrá) para vaciarla'
      : `Clic en una manzana, o arrastrá para pintar varias, con ${USES[id].label.toLowerCase()}`,
})

const placeTool = (id, hint) => ({
  id,
  icon: PLACES[id].icon,
  label: PLACES[id].label,
  place: id,
  variantKey: VARIANTS[id] ? id : null,
  hint,
})

export const TOOLS = [
  { id: 'mirar', icon: '🖐', label: 'Mirar', hint: 'Arrastrá para girar · clic derecho para moverte · rueda para acercar' },
  { id: 'manzanas', icon: '▦', label: 'Manzanas', hint: 'Arrastrá sobre el terreno para crear muchas manzanas de una vez' },
  { id: 'calle', icon: '🛣️', label: 'Calle', hint: 'Clic donde empieza y clic donde termina · con Shift apretado seguís la calle desde ahí · Esc cancela' },
  { id: 'puente', icon: '🌉', label: 'Puente', hint: 'Clic en una orilla y clic en la otra · Esc cancela' },
  { id: 'calles', icon: '〰️', label: 'Esquinas', hint: 'Mové las esquinas (puntos blancos) · curvá las calles (puntos celestes) · doble clic en un celeste la endereza' },
  ...['casas', 'edificios', 'comercios', 'parque', 'colegio', 'universidad', 'hospital', 'vacio'].map(useTool),
  placeTool('mala', 'Clic cerca de una calle para abrir un local de Malá Argenta (mira solo a la vereda)'),
  placeTool('restaurante', 'Elegí el tipo de restaurante y hacé clic cerca de una calle'),
  placeTool('supermercado', 'Clic cerca de una calle para poner un supermercado con estacionamiento'),
  placeTool('kiosco', 'Clic cerca de una calle para poner un kiosco'),
  placeTool('farmacia', 'Clic cerca de una calle para poner una farmacia'),
  { ...placeTool('parque', 'Clic para una plaza, o arrastrá para elegir el tamaño (no necesita manzana)'), id: 'parqueLibre' },
  placeTool('bosque', 'Clic para un bosque mediano, o arrastrá para elegir el tamaño (sigue las montañas, no entra al agua)'),
  placeTool('selva', 'Clic para una selva mediana, o arrastrá para elegir el tamaño (bien tupida)'),
  { id: 'agua', icon: '💧', label: 'Agua', hint: 'Pintá ríos, lagos o mar. Con Shift (⇧) lo volvés a tierra' },
  { id: 'montana', icon: '⛰️', label: 'Montaña', hint: 'Pintá para levantar montañas. Con Shift (⇧) las bajás' },
  { id: 'altura', icon: '↕️', label: 'Altura', hint: 'Clic en una manzana para subirla. Con Shift (⇧) la bajás' },
  { id: 'nombrar', icon: '🏷️', label: 'Nombrar', hint: 'Clic en una manzana o en un lugar para ponerle nombre (por ejemplo, una universidad)' },
  { id: 'borrar', icon: '🗑', label: 'Uno por uno', hint: 'Clic en una manzana, un lugar o una calle suelta para borrarla' },
  { id: 'borrarZona', icon: '⬚', label: 'Zona', hint: 'Arrastrá un rectángulo: se borra todo lo que toque (se puede deshacer)' },
]

export const TOOL_BY_ID = Object.fromEntries(TOOLS.map((t) => [t.id, t]))

// Menú de abajo, agrupado
export const GROUPS = [
  { id: 'mirar', icon: '🖐', label: 'Mirar', tools: ['mirar'] },
  { id: 'calles', icon: '🛣️', label: 'Calles', tools: ['manzanas', 'calle', 'puente', 'calles'] },
  { id: 'zonas', icon: '🏘️', label: 'Manzanas', tools: ['casas', 'edificios', 'comercios', 'colegio', 'universidad', 'hospital', 'vacio'] },
  { id: 'lugares', icon: '📍', label: 'Locales', tools: ['mala', 'restaurante', 'supermercado', 'kiosco', 'farmacia'] },
  { id: 'verde', icon: '🌳', label: 'Verde', tools: ['parque', 'parqueLibre', 'bosque', 'selva'] },
  { id: 'terreno', icon: '⛰️', label: 'Terreno', tools: ['agua', 'montana', 'altura'] },
  { id: 'nombrar', icon: '🏷️', label: 'Nombrar', tools: ['nombrar'] },
  { id: 'borrar', icon: '🗑', label: 'Borrar', tools: ['borrar', 'borrarZona'] },
]
