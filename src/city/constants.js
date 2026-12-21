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
  industria: { label: 'Industria', icon: '🏭' },
  parqueIndustrial: { label: 'Parque industrial', icon: '🏗️' },
}

// Lugares sueltos: se ponen con un clic, mirando a la calle más cercana.
// w = frente, d = fondo, h = alto (metros)
export const PLACES = {
  mala: { label: 'Malá Argenta', icon: '🥟', w: 10, d: 12, h: 5 },
  restaurante: { label: 'Restaurante', icon: '🍽️', w: 10, d: 12, h: 4.5 },
  supermercado: { label: 'Súper', icon: '🛒', w: 30, d: 36, h: 7 },
  kiosco: { label: 'Kiosco', icon: '🍬', w: 4.5, d: 4.5, h: 3 },
  farmacia: { label: 'Farmacia', icon: '💊', w: 9, d: 10, h: 4.5 },
  tren: { label: 'Tren', icon: '🚆', w: 60, d: 44, h: 18 },
  subte: { label: 'Subte', icon: 'Ⓜ️', w: 24, d: 20, h: 7 },
  colectivo: { label: 'Colectivo', icon: '🚌', w: 40, d: 30, h: 6 },
  tranvia: { label: 'Tranvía', icon: '🚋', w: 40, d: 30, h: 8 },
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
  industria: [
    { id: 'mezcla', label: 'Mezcla' },
    { id: 'fabricas', label: 'Fábricas con chimenea' },
    { id: 'galpones', label: 'Galpones y camiones' },
    { id: 'tanques', label: 'Tanques y cañerías' },
  ],
  puente: [
    { id: 'arco', label: 'En arco' },
    { id: 'plano', label: 'Recto (viga)' },
    { id: 'colgante', label: 'Colgante' },
    { id: 'atirantado', label: 'Atirantado' },
    { id: 'piedra', label: 'De piedra (estilo Praga)' },
  ],
  supermercado: [
    { id: 'mini', label: 'Minimercado', w: 12, d: 14, h: 4.5 },
    { id: 'super', label: 'Súper', w: 26, d: 32, h: 6.5 },
    { id: 'grande', label: 'Súper grande', w: 40, d: 46, h: 8 },
    { id: 'hiper', label: 'Hipermercado', w: 70, d: 80, h: 11 },
  ],
  mala: [
    { id: 'chico', label: 'Chico (take away)', w: 6, d: 8, h: 4 },
    { id: 'mediano', label: 'Mediano', w: 10, d: 12, h: 5 },
    { id: 'grande', label: 'Grande', w: 16, d: 18, h: 6 },
  ],
  tren: [
    { id: 'central', label: 'Estación central', w: 60, d: 44, h: 18 },
    { id: 'chica', label: 'Estación chica', w: 20, d: 14, h: 6 },
  ],
  subte: [
    { id: 'central', label: 'Estación central', w: 24, d: 20, h: 7 },
    { id: 'entrada', label: 'Boca de subte', w: 5, d: 3, h: 1.1, walk: true },
  ],
  colectivo: [
    { id: 'central', label: 'Terminal', w: 40, d: 30, h: 6 },
    { id: 'parada', label: 'Parada', w: 4.5, d: 1.8, h: 2.6, walk: true },
  ],
  tranvia: [
    { id: 'central', label: 'Cochera central', w: 40, d: 30, h: 8 },
    { id: 'parada', label: 'Parada', w: 14, d: 2.6, h: 2.6, walk: true },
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

export const DEFAULT_VARIANTS = { casas: 'mezcla', edificios: 'mezcla', comercios: 'mezcla', restaurante: 'parrilla', supermercado: 'super', mala: 'mediano', industria: 'mezcla', puente: 'arco', tren: 'central', subte: 'central', colectivo: 'central', tranvia: 'central' }

// Épocas para cualquier manzana con edificios
export const ERAS = [
  { id: 'mezcla', label: 'Mezcla' },
  { id: 'austro', label: 'Austrohúngara (Praga)' },
  { id: 'ochenta', label: 'Años 80' },
  { id: 'actual', label: '2026' },
  { id: 'original', label: 'Original' },
]
export const ERA_USES = ['casas', 'edificios', 'comercios', 'colegio', 'universidad', 'hospital']

// Medida de un local según el tamaño elegido (si tiene tamaños)
export function placeSize(type, variant) {
  const v = VARIANTS[type]?.find((x) => x.id === variant)
  const def = PLACES[type]
  return v?.w ? { w: v.w, d: v.d, h: v.h, walk: !!v.walk } : { w: def.w, d: def.d, h: def.h }
}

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
  { id: 'mirar', icon: '🖐', label: 'Mirar', hint: 'Arrastrá para moverte · clic derecho o Shift + arrastrar para girar · rueda o pellizco para acercar · flechas del teclado para moverte' },
  { id: 'manzanas', icon: '▦', label: 'Manzanas', hint: 'Arrastrá sobre el terreno para crear muchas manzanas de una vez' },
  { id: 'calle', icon: '🛣️', label: 'Calle', hint: 'Clic donde empieza y clic donde termina · con Shift apretado seguís la calle desde ahí · Esc cancela' },
  { id: 'puente', icon: '🌉', label: 'Puente', variantKey: 'puente', hint: 'Elegí el estilo, clic en una orilla y clic en la otra · Esc cancela' },
  { id: 'calles', icon: '〰️', label: 'Esquinas', hint: 'Mové las esquinas (puntos blancos) · curvá las calles (puntos celestes) · doble clic en un celeste la endereza' },
  ...['casas', 'edificios', 'comercios', 'parque', 'colegio', 'universidad', 'hospital', 'industria', 'parqueIndustrial', 'vacio'].map(useTool),
  placeTool('mala', 'Elegí el tamaño y hacé clic en una manzana: se acomoda mirando a la calle y nunca se sale de la manzana'),
  placeTool('restaurante', 'Elegí el tipo y hacé clic en una manzana (si cae sobre otro local, lo reemplaza)'),
  placeTool('supermercado', 'Elegí el tamaño, de minimercado a hipermercado, y hacé clic en una manzana (se achica si no entra)'),
  placeTool('kiosco', 'Clic en una manzana para poner un kiosco'),
  placeTool('farmacia', 'Clic en una manzana para poner una farmacia'),
  placeTool('tren', 'Elegí central o chica y hacé clic en una manzana (se acomoda a la calle)'),
  placeTool('subte', 'Estación central en una manzana, o boca de subte sobre la vereda'),
  placeTool('colectivo', 'Terminal en una manzana, o parada sobre la vereda'),
  placeTool('tranvia', 'Cochera central en una manzana, o parada sobre la vereda'),
  { ...placeTool('parque', 'Clic para una plaza, o arrastrá para elegir el tamaño (no necesita manzana)'), id: 'parqueLibre' },
  placeTool('bosque', 'Clic para un bosque mediano, o arrastrá para elegir el tamaño (sigue las montañas, no entra al agua)'),
  placeTool('selva', 'Clic para una selva mediana, o arrastrá para elegir el tamaño (bien tupida)'),
  { id: 'agua', icon: '💧', label: 'Agua', hint: 'Pintá ríos, lagos o mar. Con Shift (⇧) lo volvés a tierra' },
  { id: 'montana', icon: '⛰️', label: 'Montaña', hint: 'Pintá para levantar montañas. Con Shift (⇧) las bajás' },
  { id: 'altura', icon: '↕️', label: 'Altura', hint: 'Clic en una manzana para subirla. Con Shift (⇧) la bajás' },
  { id: 'cambiar', icon: '🔄', label: 'Cambiar', hint: 'Clic en una manzana, un local, un parque o un puente y elegí abajo otro estilo' },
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
  { id: 'industria', icon: '🏭', label: 'Industria', tools: ['industria', 'parqueIndustrial'] },
  { id: 'transporte', icon: '🚉', label: 'Transporte', tools: ['tren', 'subte', 'colectivo', 'tranvia'] },
  { id: 'cambiar', icon: '🔄', label: 'Cambiar', tools: ['cambiar'] },
  { id: 'nombrar', icon: '🏷️', label: 'Nombrar', tools: ['nombrar'] },
  { id: 'borrar', icon: '🗑', label: 'Borrar', tools: ['borrar', 'borrarZona'] },
]
