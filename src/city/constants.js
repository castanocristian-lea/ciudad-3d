// Medidas generales (en metros, más o menos)
export const WORLD = 30000 // lado del terreno (30 km; antes 12 y 6 km)
export const SEG = 1500 // divisiones del terreno por lado (celda de 20 m)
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
  zoologico: { label: 'Zoológico', icon: '🦒' },
  industria: { label: 'Industria', icon: '🏭' },
  parqueIndustrial: { label: 'Parque industrial', icon: '🏗️' },
  carcel: { label: 'Cárcel', icon: '⛓️' },
}

// Lugares sueltos: se ponen con un clic, mirando a la calle más cercana.
// w = frente, d = fondo, h = alto (metros)
export const PLACES = {
  mala: { label: 'Malá Argenta', icon: '🥟', w: 10, d: 12, h: 5 },
  restaurante: { label: 'Restaurante', icon: '🍽️', w: 10, d: 12, h: 4.5 },
  supermercado: { label: 'Súper', icon: '🛒', w: 30, d: 36, h: 7 },
  shopping: { label: 'Shopping', icon: '🏬', w: 100, d: 120, h: 16 },
  concesionaria: { label: 'Concesionaria', icon: '🚘', w: 40, d: 36, h: 8 },
  peluqueria: { label: 'Peluquería', icon: '💈', w: 6, d: 8, h: 4 },
  kiosco: { label: 'Kiosco', icon: '🍬', w: 4.5, d: 4.5, h: 3 },
  farmacia: { label: 'Farmacia', icon: '💊', w: 9, d: 10, h: 4.5 },
  banco: { label: 'Banco', icon: '🏦', w: 14, d: 16, h: 8 },
  teatro: { label: 'Teatro', icon: '🎭', w: 24, d: 32, h: 16 },
  cine: { label: 'Cine', icon: '🎬', w: 18, d: 26, h: 11 },
  cajero: { label: 'Cajero', icon: '🏧', w: 2.4, d: 1.6, h: 2.8 },
  bar: { label: 'Bar', icon: '🍺', w: 9, d: 11, h: 4.5 },
  disco: { label: 'Discoteca', icon: '🪩', w: 18, d: 22, h: 8 },
  tren: { label: 'Tren', icon: '🚆', w: 60, d: 44, h: 18 },
  subte: { label: 'Subte', icon: 'Ⓜ️', w: 24, d: 20, h: 7 },
  colectivo: { label: 'Colectivo', icon: '🚌', w: 40, d: 30, h: 6 },
  tranvia: { label: 'Tranvía', icon: '🚋', w: 40, d: 30, h: 8 },
  comisaria: { label: 'Comisaría', icon: '🚓', w: 22, d: 20, h: 9 },
  salud: { label: 'Salud', icon: '🏥', w: 18, d: 14, h: 5 },
  hotel: { label: 'Hotel', icon: '🏨', w: 22, d: 24, h: 24 },
  estadio: { label: 'Estadio', icon: '🏟️', w: 220, d: 170, h: 30, spot: true },
  club: { label: 'Club deportivo', icon: '⚽', w: 70, d: 55, h: 8, spot: true },
  servicio: { label: 'Estación de servicio', icon: '⛽', w: 40, d: 32, h: 6 },
  taxi: { label: 'Parada de taxis', icon: '🚕', w: 30, d: 8, h: 3, spot: true },
  tallerTren: { label: 'Taller de trenes', icon: '🛠️', w: 46, d: 112, h: 13, spot: true },
  tallerSubte: { label: 'Taller de subte', icon: '🔧', w: 34, d: 84, h: 10, spot: true },
  bomberos: { label: 'Bomberos', icon: '🚒', w: 22, d: 24, h: 9 },
  obelisco: { label: 'Obelisco', icon: '🗼', w: 10, d: 10, h: 30, spot: true },
  torre: { label: 'Torre', icon: '🏰', w: 14, d: 14, h: 45, spot: true },
  puerta: { label: 'Puerta', icon: '⛩️', w: 9, d: 22, h: 18, mid: true },
  estatua: { label: 'Monumento', icon: '🗿', w: 12, d: 12, h: 10, spot: true },
  barrio: { label: 'Barrio', icon: '🏘️', w: 10, d: 10, h: 1, line: true, zone: true },
  mastil: { label: 'Mástil con bandera', icon: '🚩', w: 2.5, d: 2.5, h: 12, spot: true },
  fuente: { label: 'Fuente', icon: '⛲', w: 14, d: 14, h: 5, spot: true },
  sendero: { label: 'Sendero peatonal', icon: '🚶', w: 3, d: 2, h: 1, spot: true, line: true },
  costanera: { label: 'Costanera', icon: '⚓', w: 10, d: 2, h: 2, spot: true, line: true },
  muralla: { label: 'Muralla', icon: '🧱', w: 3, d: 2, h: 8, spot: true, line: true },
  castillo: { label: 'Castillo / palacio', icon: '👑', w: 210, d: 100, h: 90, spot: true },
  senal: { label: 'Señales', icon: '🛑', w: 0.9, d: 0.5, h: 3, walk: true },
  semaforo: { label: 'Semáforo', icon: '🚦', w: 1, d: 1, h: 5, walk: true },
  luminaria: { label: 'Luminaria', icon: '💡', w: 1, d: 1, h: 6, walk: true },
  barrera: { label: 'Barreras', icon: '🚧', w: 3, d: 12, h: 1.2, mid: true },
  baranda: { label: 'Baranda', icon: '🚧', w: 0.4, d: 2, h: 1.1, spot: true, line: true },
  pasoNivel: { label: 'Paso a nivel', icon: '🚸', w: 14, d: 16, h: 4, mid: true },
  pasoBajo: { label: 'Puente sobre la calle', icon: '🌁', w: 18, d: 30, h: 8, mid: true },
  aeropuerto: { label: 'Aeropuerto', icon: '✈️', w: 1200, d: 520, h: 70, spot: true },
  parque: { label: 'Plaza', icon: '⛲', free: true },
  bosque: { label: 'Bosque', icon: '🌲', free: true },
  estacionamiento: { label: 'Estacionamiento', icon: '🅿️', free: true },
  puesto: { label: 'Puestos de mercado', icon: '🎪', w: 4, d: 3, h: 3.5, spot: true },
  carruaje: { label: 'Carruajes y jinetes', icon: '🐎', w: 10, d: 3, h: 3.5, spot: true },
  puerto: { label: 'Puerto', icon: '⚓', w: 300, d: 140, h: 40, spot: true },
  barco: { label: 'Botes y barcos', icon: '⛵', w: 3, d: 9, h: 10, spot: true },
  arbol: { label: 'Árbol suelto', icon: '🌳', w: 3, d: 3, h: 8, spot: true },
  selva: { label: 'Selva', icon: '🌴', free: true },
}

// Épocas de estilo, iguales para manzanas, locales y monumentos
// Cada cuánto una muralla pone torre o pilar (m), por época
export const WALL_TOWER = { medieval: 34, austro: 55, paris: 9, ochenta: 0, noventa: 3, dosmil: 4, actual: 2.5 }

// Techo de pasarelas y senderos: sin techo o el de una época
export const ROOF_ERAS = [{ id: 'sin', label: 'Sin techo' }]
export const STYLE_ERAS = [
    { id: 'medieval', label: 'Medieval' },
    { id: 'austro', label: 'Austrohúngara (Praga)' },
    { id: 'paris', label: 'París y Buenos Aires' },
    { id: 'ochenta', label: 'Años 80' },
    { id: 'noventa', label: 'Años 90' },
    { id: 'dosmil', label: '2000' },
    { id: 'actual', label: '2026' },
  ]
ROOF_ERAS.push(...STYLE_ERAS)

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
    { id: 'medieval', label: '🏰 Medieval (arcos ojivales, almenas y torre)' },
  ],
  concesionaria: [
    { id: 'autos', label: 'Autos', w: 40, d: 36, h: 8 },
    { id: 'motos', label: 'Motos', w: 22, d: 24, h: 6 },
    { id: 'camiones', label: 'Camiones y utilitarios', w: 64, d: 56, h: 11 },
  ],
  peluqueria: [
    { id: 'unisex', label: 'Peluquería', w: 6, d: 8, h: 4 },
    { id: 'barberia', label: 'Barbería', w: 6, d: 8, h: 4 },
  ],
  shopping: [
    { id: 'barrio', label: 'Shopping de barrio', w: 60, d: 72, h: 12 },
    { id: 'mediano', label: 'Shopping', w: 100, d: 120, h: 16 },
    { id: 'grande', label: 'Shopping grande', w: 160, d: 180, h: 22 },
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
    { id: 'estacion', label: 'Estación subterránea (boca en la vereda, escaleras fijas y mecánicas, ascensores)', w: 13, d: 2.6, h: 1.1, walk: true },
    { id: 'central', label: 'Estación central', w: 24, d: 20, h: 7 },
    { id: 'entrada', label: 'Boca de subte', w: 5, d: 3, h: 1.1, walk: true },
  ],
  colectivo: [
    { id: 'central', label: 'Terminal', w: 40, d: 30, h: 6 },
    { id: 'parada', label: 'Parada en la vereda', w: 4.5, d: 1.8, h: 2.6, walk: true },
    { id: 'centro', label: 'Parada en el medio de la calle', w: 18, d: 3, h: 2.6, mid: true },
  ],
  tranvia: [
    { id: 'central', label: 'Cochera central', w: 40, d: 30, h: 8 },
    { id: 'parada', label: 'Parada en la vereda', w: 14, d: 2.6, h: 2.6, walk: true },
    { id: 'centro', label: 'Parada en el medio de la calle', w: 24, d: 3.2, h: 2.6, mid: true },
  ],
  taxi: [
    { id: 'corta', label: 'Corta (2 taxis, 18 m)', w: 18, d: 8, h: 3 },
    { id: 'mediana', label: 'Mediana (4 taxis, 30 m)', w: 30, d: 8, h: 3 },
    { id: 'larga', label: 'Larga (6 taxis, 42 m)', w: 42, d: 8, h: 3 },
  ],
  servicio: [
    { id: 'nafta_chica', label: '⛽ Nafta (chica: 2 surtidores)', w: 26, d: 24, h: 6 },
    { id: 'nafta_mediana', label: '⛽ Nafta (mediana: 3 islas + minimercado)', w: 40, d: 32, h: 6 },
    { id: 'nafta_grande', label: '⛽ Nafta (grande: 5 islas, lavadero, mercado)', w: 64, d: 46, h: 6.5 },
    { id: 'electrica_chica', label: '⚡ Eléctrica (chica: 4 cargadores)', w: 26, d: 22, h: 5 },
    { id: 'electrica_mediana', label: '⚡ Eléctrica (mediana: 8 cargadores)', w: 40, d: 30, h: 5.5 },
    { id: 'electrica_grande', label: '⚡ Eléctrica (grande: 16 cargadores + café)', w: 64, d: 44, h: 6 },
    { id: 'mixta_chica', label: '⛽⚡ Nafta y eléctrica (chica)', w: 28, d: 24, h: 6 },
    { id: 'mixta_mediana', label: '⛽⚡ Nafta y eléctrica (mediana)', w: 44, d: 34, h: 6 },
    { id: 'mixta_grande', label: '⛽⚡ Nafta y eléctrica (grande)', w: 68, d: 48, h: 6.5 },
  ],
  estadio: [
    { id: 'futbol_grande', label: '⚽ Fútbol grande (60.000, con techo)', w: 220, d: 170, h: 30 },
    { id: 'futbol_chico', label: '⚽ Fútbol de barrio (15.000)', w: 150, d: 112, h: 14 },
    { id: 'rugby', label: '🏉 Rugby', w: 190, d: 140, h: 22 },
    { id: 'atletismo', label: '🏃 Atletismo (pista + fútbol)', w: 210, d: 150, h: 20 },
    { id: 'tenis', label: '🎾 Tenis (cancha central)', w: 92, d: 80, h: 18 },
    { id: 'arena', label: '🏀 Arena techada (básquet, vóley, shows)', w: 110, d: 110, h: 28 },
    { id: 'beisbol', label: '⚾ Béisbol', w: 170, d: 170, h: 16 },
  ],
  club: [
    { id: 'barrio', label: '⚽ Club de barrio (fútbol 5, básquet, quincho)', w: 70, d: 55, h: 8 },
    { id: 'tenis', label: '🎾 Club de tenis (polvo de ladrillo)', w: 80, d: 62, h: 7 },
    { id: 'natacion', label: '🏊 Club de natación (pileta olímpica)', w: 75, d: 50, h: 8 },
    { id: 'hockey', label: '🏑 Club de hockey (sintético)', w: 115, d: 80, h: 8 },
    { id: 'polideportivo', label: '🏐 Polideportivo (gimnasio + canchas)', w: 85, d: 62, h: 12 },
    { id: 'golf', label: '⛳ Club de golf', w: 300, d: 200, h: 7 },
  ],
  hotel: [
    { id: 'hostal_clasico', label: '🏛 Clásico hostal (4 pisos)', w: 14, d: 18, h: 12 },
    { id: 'hostal_artdeco', label: '🌃 Art déco hostal (4 pisos)', w: 14, d: 18, h: 12 },
    { id: 'hostal_moderno', label: '🏙 Moderno hostal (4 pisos)', w: 14, d: 18, h: 12 },
    { id: 'hostal_boutique', label: '🧱 Boutique hostal (4 pisos)', w: 14, d: 18, h: 12 },
    { id: 'mediano_clasico', label: '🏛 Clásico mediano (8 pisos)', w: 22, d: 24, h: 24 },
    { id: 'mediano_artdeco', label: '🌃 Art déco mediano (8 pisos)', w: 22, d: 24, h: 24 },
    { id: 'mediano_moderno', label: '🏙 Moderno mediano (8 pisos)', w: 22, d: 24, h: 24 },
    { id: 'mediano_boutique', label: '🧱 Boutique mediano (8 pisos)', w: 22, d: 24, h: 24 },
    { id: 'grande_clasico', label: '🏛 Clásico grande (14 pisos)', w: 34, d: 30, h: 42 },
    { id: 'grande_artdeco', label: '🌃 Art déco grande (14 pisos)', w: 34, d: 30, h: 42 },
    { id: 'grande_moderno', label: '🏙 Moderno grande (14 pisos)', w: 34, d: 30, h: 42 },
    { id: 'grande_boutique', label: '🧱 Boutique grande (14 pisos)', w: 34, d: 30, h: 42 },
    { id: 'torre_clasico', label: '🏛 Clásico torre (30 pisos)', w: 30, d: 30, h: 90 },
    { id: 'torre_artdeco', label: '🌃 Art déco torre (30 pisos)', w: 30, d: 30, h: 90 },
    { id: 'torre_moderno', label: '🏙 Moderno torre (30 pisos)', w: 30, d: 30, h: 90 },
    { id: 'torre_boutique', label: '🧱 Boutique torre (30 pisos)', w: 30, d: 30, h: 90 },
    { id: 'resort', label: '🌴 Resort (pileta y jardín)', w: 80, d: 60, h: 18 },
  ],
  salud: [
    { id: 'salita', label: '🩺 Salita (centro de salud barrial)', w: 18, d: 14, h: 5 },
    { id: 'consultorio', label: '👩‍⚕️ Consultorios médicos', w: 12, d: 12, h: 9 },
    { id: 'odontologia', label: '🦷 Odontología', w: 10, d: 10, h: 6 },
    { id: 'laboratorio', label: '🧪 Laboratorio de análisis', w: 14, d: 12, h: 7 },
    { id: 'vacunatorio', label: '💉 Vacunatorio', w: 14, d: 10, h: 5 },
    { id: 'veterinaria', label: '🐾 Veterinaria', w: 10, d: 10, h: 5 },
    { id: 'ambulancias', label: '🚑 Base de ambulancias', w: 26, d: 20, h: 7 },
    { id: 'clinica', label: '🏨 Clínica privada', w: 26, d: 22, h: 14 },
    { id: 'maternidad', label: '👶 Maternidad', w: 34, d: 26, h: 18 },
    { id: 'sanatorio', label: '🛏️ Sanatorio (internación)', w: 40, d: 30, h: 26 },
    { id: 'hospital', label: '🏥 Hospital general (guardia y helipuerto)', w: 70, d: 50, h: 34 },
  ],
  comisaria: [
    { id: 'chica', label: 'Comisaría de barrio', w: 16, d: 14, h: 7 },
    { id: 'central', label: 'Jefatura central', w: 34, d: 28, h: 16 },
  ],
  parque: [
    { id: 'verde', label: '🌳 Plaza verde' },
    { id: 'praga', label: '🏰 Plaza empedrada vacía (Praga)' },
    { id: 'pragaAmueblada', label: '⛲ Plaza de Praga amueblada (columna, fuente, mercado)' },
    { id: 'jardinFrances', label: '⚜️ Jardín de palacio a la francesa (parterres y fuente)' },
    { id: 'jardinIngles', label: '🦢 Jardín inglés (lago, templete y sendero)' },
    { id: 'jardinItaliano', label: '🏛️ Jardín italiano en terrazas (cipreses y escalinata)' },
    { id: 'laberinto', label: '🌀 Laberinto de ligustro' },
  ],
  obelisco: [
    { id: 'buenosaires', label: 'Obelisco de Buenos Aires', w: 30, d: 30, h: 68 },
    ...STYLE_ERAS,
  ],
  torre: STYLE_ERAS,
  puerta: [
    { id: 'medievalPrincipal', label: '🏰 Medieval principal (barbacana, puente levadizo, rastrillo)', w: 34, d: 30, h: 36 },
    { id: 'medievalSecundario', label: '🚪 Medieval secundaria (poterna en torre)', w: 9, d: 10, h: 15 },
    { id: 'austroPrincipal', label: '👑 Austrohúngara principal (portal barroco con frontón)', w: 10, d: 24, h: 19 },
    { id: 'austroSecundario', label: '🚪 Austrohúngara secundaria (arco con marco de piedra)', w: 6, d: 8, h: 8 },
    { id: 'parisPrincipal', label: '⚜️ París principal (reja dorada con corona)', w: 4, d: 18, h: 11 },
    { id: 'parisSecundario', label: '🚪 París secundaria (portón peatonal de hierro)', w: 3, d: 6, h: 6 },
    { id: 'ochentaPrincipal', label: '▦ Años 80 principal (portón corredizo y garita)', w: 8, d: 14, h: 5 },
    { id: 'ochentaSecundario', label: '🚪 Años 80 secundaria (puerta de chapa)', w: 3, d: 4, h: 3.5 },
    { id: 'noventaPrincipal', label: '🧱 Años 90 principal (pilares de ladrillo y reja)', w: 3, d: 12, h: 4 },
    { id: 'noventaSecundario', label: '🚪 Años 90 secundaria (puertita de ladrillo)', w: 2, d: 4, h: 3 },
    { id: 'dosmilPrincipal', label: '🔲 2000 principal (pórtico de acero, garita vidriada y barrera)', w: 8, d: 14, h: 6 },
    { id: 'dosmilSecundario', label: '🚪 2000 secundaria (molinete vidriado)', w: 3, d: 4, h: 3 },
    { id: 'actualPrincipal', label: '✨ 2026 principal (portón de listones)', w: 3, d: 12, h: 3.5 },
    { id: 'actualSecundario', label: '🚪 2026 secundaria (puerta de madera)', w: 2, d: 4, h: 3 },
    ...STYLE_ERAS.map((e) => ({ ...e, label: `Arco de ciudad · ${e.label}` })),
  ],
  estatua: STYLE_ERAS,
  fuente: [
    { id: 'imperial', label: '👑 Imperial de tres tazas (estatuas doradas, 32 m)', w: 40, d: 40, h: 14 },
    { id: 'imperialObelisco', label: '⚜️ Imperial con obelisco sobre rocas (30 m)', w: 34, d: 34, h: 24 },
    { id: 'imperialCascada', label: '🏛️ Imperial en cascada con fachada (44 m)', w: 46, d: 34, h: 26 },
    ...STYLE_ERAS,
  ],
  costanera: [
    { id: 'medieval', label: '🏰 Medieval (muelle de piedra con postes de madera)' },
    { id: 'austro', label: '👑 Austrohúngara (granito, baranda de hierro y tilos)' },
    { id: 'paris', label: '⚜️ París (muro de piedra, plátanos y bancos)' },
    { id: 'ochenta', label: '▦ Años 80 (hormigón y baranda de caño)' },
    { id: 'noventa', label: '🧱 Años 90 (ladrillo, palmeras y baranda azul)' },
    { id: 'dosmil', label: '🪵 2000 (deck de madera, vidrio y pontones)' },
    { id: 'actual', label: '✨ 2026 (deck ancho, canteros, gradas y pontones)' },
  ],
  sendero: [
    { id: 'medieval', label: '🏰 Medieval (tierra y lajas de piedra)' },
    { id: 'austro', label: '👑 Austrohúngaro (adoquín con cordón de granito)' },
    { id: 'paris', label: '⚜️ París (paseo de balasto con árboles y bancos)' },
    { id: 'ochenta', label: '▦ Años 80 (losetas de hormigón)' },
    { id: 'noventa', label: '🧱 Años 90 (ladrillo con guardas)' },
    { id: 'dosmil', label: '🪵 2000 (pasarela de madera)' },
    { id: 'actual', label: '✨ 2026 (hormigón claro, pasto y balizas)' },
  ],
  muralla: [
    { id: 'medieval', label: '🏰 Medieval (almenas y torres)' },
    { id: 'austro', label: '⭐ Fortaleza barroca (ladrillo y pasto)' },
    { id: 'paris', label: '⚜️ Reja de palacio (París)' },
    { id: 'ochenta', label: '🧱 Muro de hormigón (años 80)' },
    { id: 'noventa', label: '🧱 Pared de ladrillo con pilares (años 90)' },
    { id: 'dosmil', label: '🛣️ Barrera acústica (2000)' },
    { id: 'actual', label: '🪵 Cerco de madera y hormigón (2026)' },
  ],
  castillo: [
    { id: 'praga', label: '🏰 Castillo-palacio (estilo Praga)', w: 216, d: 104, h: 95 },
    { id: 'medieval', label: '🛡️ Castillo medieval', w: 84, d: 84, h: 40 },
    { id: 'palacio', label: '👑 Palacio barroco con jardín', w: 150, d: 124, h: 40 },
  ],
  bomberos: [
    { id: 'chica', label: 'Cuartel de barrio', w: 16, d: 20, h: 8 },
    { id: 'central', label: 'Cuartel central', w: 26, d: 26, h: 10 },
  ],
  senal: [
    { id: 'pare', label: 'Stop' },
    { id: 'ceda', label: 'Ceda el paso' },
    { id: 'velocidad', label: 'Velocidad máxima' },
    { id: 'noEstacionar', label: 'Prohibido estacionar' },
    { id: 'contramano', label: 'Prohibido ingresar (contramano)' },
    { id: 'prohibido', label: 'Prohibido el paso de vehículos' },
    { id: 'unico', label: 'Sentido único' },
    { id: 'peatonal', label: 'Paso de peatones' },
    { id: 'escuela', label: 'Zona escolar' },
    { id: 'nombreCalle', label: 'Nombre de calle' },
  ],
  semaforo: [
    { id: 'brazo', label: 'Con brazo sobre la calle' },
    { id: 'poste', label: 'En poste' },
    { id: 'peatonal', label: 'Peatonal' },
  ],
  luminaria: [
    { id: 'clasica', label: 'Farol clásico (Praga)' },
    { id: 'moderna', label: 'LED moderna' },
    { id: 'doble', label: 'LED doble (dos brazos)' },
    { id: 'imperial', label: '👑 Candelabro imperial (5 faroles, 10 m)' },
    { id: 'imperial3', label: '⚜️ Candelabro imperial de 3 faroles (7,5 m)' },
  ],
  barrera: [
    { id: 'hormigon', label: 'Hormigón (New Jersey)' },
    { id: 'valla', label: 'Valla de obra' },
    { id: 'levadiza', label: 'Barrera levadiza (peaje)' },
    { id: 'conos', label: 'Conos' },
    { id: 'lomo', label: 'Lomo de burro' },
  ],
  aeropuerto: [
    { id: 'chico', label: 'Aeródromo (avionetas)', w: 320, d: 150, h: 20 },
    { id: 'regional', label: 'Regional (1 pista, terminal chica)', w: 700, d: 300, h: 26 },
    { id: 'internacional', label: 'Central (2 pistas, muelles, carga)', w: 1200, d: 520, h: 70 },
  ],
  pasoBajo: [
    { id: 'tren', label: 'El tren pasa por arriba' },
    { id: 'calle', label: 'Otra calle pasa por arriba' },
  ],
  pasoTipo: [
    { id: 'calle', label: '🛣️ Calle' },
    { id: 'tranviaCalle', label: '🚋 Calle con tranvía' },
    { id: 'tren', label: '🚆 Vía de tren' },
    { id: 'autopista', label: '🛣️ Autopista' },
    { id: 'autovia', label: '🛣️ Autovía' },
  ],
  rotonda: [
    { id: 'calle', label: '🛣️ Para calles (chica)' },
    { id: 'avenida', label: '🏙️ Para avenidas (grande)' },
    { id: 'tranvia', label: '🚋 Bucle de tranvía (para dar la vuelta)' },
    { id: 'tren', label: '🚆 Bucle de tren (grande)' },
  ],
  calle: [
    { id: 'calle', label: '🛣️ Calle' },
    { id: 'tranviaCalle', label: '🚋 Calle con tranvía' },
    { id: 'empedrado', label: '🪨 Calle empedrada (adoquines)' },
    { id: 'empedradoTram', label: '🪨🚋 Empedrada con tranvía' },
    { id: 'avenida', label: '🏙️ Avenida (2 por lado + estacionamiento)' },
    { id: 'bulevar', label: '🌳 Bulevar (cantero verde en el medio)' },
    { id: 'bulevarTram', label: '🚋 Bulevar con tranvía por el cantero' },
    { id: 'bulevarEmpedrado', label: '🪨🌳 Bulevar empedrado (doble mano, cantero con faroles)' },
    { id: 'tranvia', label: '🛤️ Vía de tranvía sola' },
    { id: 'tren', label: '🚆 Vía de tren' },
    { id: 'autopista', label: '🛣️ Autopista (3 carriles por lado)' },
    { id: 'autovia', label: '🛣️ Autovía (2 por lado, cantero)' },
  ],
  via: [
    { id: 'calle', label: '🛣️ Calle' },
    { id: 'tranviaCalle', label: '🚋 Calle con tranvía' },
    { id: 'empedrado', label: '🪨 Calle empedrada (adoquines)' },
    { id: 'empedradoTram', label: '🪨🚋 Empedrada con tranvía' },
    { id: 'avenida', label: '🏙️ Avenida (2 por lado + estacionamiento)' },
    { id: 'bulevar', label: '🌳 Bulevar (cantero verde en el medio)' },
    { id: 'bulevarTram', label: '🚋 Bulevar con tranvía por el cantero' },
    { id: 'bulevarEmpedrado', label: '🪨🌳 Bulevar empedrado (doble mano, cantero con faroles)' },
    { id: 'tranvia', label: '🛤️ Vía de tranvía sola' },
    { id: 'tren', label: '🚆 Vía de tren' },
    { id: 'autopista', label: '🛣️ Autopista (3 carriles por lado)' },
    { id: 'autovia', label: '🛣️ Autovía (2 por lado, cantero)' },
  ],
  carril: [
    { id: 'tranvia', label: 'Rieles de tranvía en la calle' },
    { id: 'bus', label: 'Carril exclusivo bus' },
    { id: 'emergencia', label: 'Carril policía y ambulancia' },
    { id: 'busEmergencia', label: 'Bus + policía y ambulancia' },
    { id: 'taxi', label: 'Carril exclusivo taxi' },
    { id: 'busTaxi', label: 'Bus + taxi' },
    { id: 'taxiEmergencia', label: 'Taxi + policía y ambulancia' },
    { id: 'publico', label: 'Bus + taxi + policía y ambulancia' },
    { id: 'bici', label: 'Bicisenda' },
    { id: 'quitar', label: 'Quitar (calle normal)' },
  ],
  mastil: [
    { id: 'ar', label: '🇦🇷 Argentina' },
    { id: 'cz', label: '🇨🇿 República Checa' },
    { id: 'uy', label: '🇺🇾 Uruguay' },
    { id: 'br', label: '🇧🇷 Brasil' },
    { id: 'cl', label: '🇨🇱 Chile' },
    { id: 'py', label: '🇵🇾 Paraguay' },
    { id: 'bo', label: '🇧🇴 Bolivia' },
    { id: 'pe', label: '🇵🇪 Perú' },
    { id: 'co', label: '🇨🇴 Colombia' },
    { id: 've', label: '🇻🇪 Venezuela' },
    { id: 'mx', label: '🇲🇽 México' },
    { id: 'us', label: '🇺🇸 Estados Unidos' },
    { id: 'ca', label: '🇨🇦 Canadá' },
    { id: 'es', label: '🇪🇸 España' },
    { id: 'it', label: '🇮🇹 Italia' },
    { id: 'fr', label: '🇫🇷 Francia' },
    { id: 'de', label: '🇩🇪 Alemania' },
    { id: 'at', label: '🇦🇹 Austria' },
    { id: 'uk', label: '🇬🇧 Reino Unido' },
    { id: 'ie', label: '🇮🇪 Irlanda' },
    { id: 'pt', label: '🇵🇹 Portugal' },
    { id: 'nl', label: '🇳🇱 Países Bajos' },
    { id: 'be', label: '🇧🇪 Bélgica' },
    { id: 'ch', label: '🇨🇭 Suiza' },
    { id: 'gr', label: '🇬🇷 Grecia' },
    { id: 'pl', label: '🇵🇱 Polonia' },
    { id: 'sk', label: '🇸🇰 Eslovaquia' },
    { id: 'hu', label: '🇭🇺 Hungría' },
    { id: 'ua', label: '🇺🇦 Ucrania' },
    { id: 'se', label: '🇸🇪 Suecia' },
    { id: 'no', label: '🇳🇴 Noruega' },
    { id: 'dk', label: '🇩🇰 Dinamarca' },
    { id: 'fi', label: '🇫🇮 Finlandia' },
    { id: 'jp', label: '🇯🇵 Japón' },
    { id: 'cn', label: '🇨🇳 China' },
    { id: 'in', label: '🇮🇳 India' },
    { id: 'il', label: '🇮🇱 Israel' },
    { id: 'eu', label: '🇪🇺 Unión Europea' },
  ],
  teatro: [
    { id: 'medieval', label: 'Medieval' },
    { id: 'austro', label: 'Austrohúngara (Praga)' },
    { id: 'paris', label: 'París y Buenos Aires' },
    { id: 'ochenta', label: 'Años 80' },
    { id: 'noventa', label: 'Años 90' },
    { id: 'dosmil', label: '2000' },
    { id: 'actual', label: '2026' },
  ],
  cine: [
    { id: 'medieval', label: 'Medieval' },
    { id: 'austro', label: 'Austrohúngara (Praga)' },
    { id: 'paris', label: 'París y Buenos Aires' },
    { id: 'ochenta', label: 'Años 80' },
    { id: 'noventa', label: 'Años 90' },
    { id: 'dosmil', label: '2000' },
    { id: 'actual', label: '2026' },
  ],
  banco: [
    { id: 'clasico', label: 'Clásico (columnas)' },
    { id: 'moderno', label: 'Moderno (vidrio)' },
  ],
  bar: [
    { id: 'cerveceria', label: 'Cervecería' },
    { id: 'pub', label: 'Pub irlandés' },
    { id: 'notable', label: 'Bar notable' },
    { id: 'chiringuito', label: '🏖️ Chiringuito de playa', w: 12, d: 10, h: 4.5, spot: true },
  ],
  agua: [
    { id: 'lago', label: '🏞️ Lago' },
    { id: 'laguna', label: '🦆 Laguna (poco honda)' },
    { id: 'rio', label: '🌊 Río' },
    { id: 'mar', label: '🌊 Mar (hondo)' },
  ],
  montana: [
    { id: 'rocosa', label: '🏔️ Rocosa' },
    { id: 'suave', label: '⛰️ Colinas suaves' },
  ],
  puesto: [
    { id: 'mercado', label: '🧺 Puesto de madera con techo rojo', w: 4, d: 3, h: 3.6 },
    { id: 'navidad', label: '🎄 Casita de mercado navideño (con lucecitas)', w: 4, d: 3, h: 4 },
    { id: 'frutas', label: '🍎 Frutas y verduras con toldo a rayas', w: 4, d: 3, h: 3 },
    { id: 'flores', label: '💐 Puesto de flores con sombrilla', w: 3.5, d: 3, h: 3 },
    { id: 'trdelnik', label: '🥨 Carrito de trdelník / castañas', w: 3, d: 2, h: 3 },
    { id: 'cafe', label: '☕ Mesitas de café con sombrillas', w: 8, d: 5, h: 3 },
  ],
  carruaje: [
    { id: 'carroza', label: '👑 Carroza imperial dorada (4 caballos blancos)', w: 13, d: 3.4, h: 4 },
    { id: 'fiacre', label: '🎩 Fiacre de Viena / Praga (2 caballos, capota)', w: 7.5, d: 2.6, h: 3.2 },
    { id: 'diligencia', label: '📯 Diligencia (4 caballos, equipaje arriba)', w: 12, d: 3, h: 3.8 },
    { id: 'carreta', label: '🌾 Carreta medieval con heno', w: 6.5, d: 2.6, h: 3 },
    { id: 'jinetes', label: '🛡️ Caballeros a caballo con estandarte', w: 4.5, d: 4.5, h: 4.5 },
  ],
  puerto: [
    { id: 'cruceros', label: '🛳️ Terminal de cruceros (llegan y salen cruceros)', w: 300, d: 140, h: 30 },
    { id: 'comercial', label: '🏗️ Puerto comercial (grúas, contenedores, carguero)', w: 360, d: 160, h: 50 },
    { id: 'deportivo', label: '⛵ Puerto deportivo (marina con veleros)', w: 180, d: 120, h: 10 },
  ],
  barco: [
    { id: 'barcaReal', label: '👑 Barca real imperial (dosel rojo y remeros)', w: 5, d: 20, h: 7 },
    { id: 'vapor', label: '⚓ Vapor de ruedas imperial (dos cubiertas)', w: 9, d: 40, h: 12 },
    { id: 'galeon', label: '🏴 Galeón con tres mástiles', w: 11, d: 42, h: 36 },
    { id: 'gondola', label: '🛶 Góndola con gondolero', w: 1.6, d: 11, h: 2.5 },
    { id: 'velero', label: '⛵ Velero', w: 3, d: 9, h: 12 },
    { id: 'remos', label: '🚣 Bote de remos', w: 1.6, d: 4.5, h: 1.6 },
  ],
  arbol: [
    { id: 'redondo', label: '🌳 Tilo / plátano (copa redonda)' },
    { id: 'copa', label: '🌳 Roble (copa ancha)' },
    { id: 'conifera', label: '🌲 Abeto' },
    { id: 'pinoPinonero', label: '🌲 Pino piñonero' },
    { id: 'cipres', label: '🌲 Ciprés' },
    { id: 'alamo', label: '🌲 Álamo' },
    { id: 'abedul', label: '🤍 Abedul' },
    { id: 'arce', label: '🍁 Arce de otoño' },
    { id: 'jacaranda', label: '💜 Jacarandá' },
    { id: 'cerezo', label: '🌸 Cerezo' },
    { id: 'sauce', label: '🌿 Sauce llorón' },
    { id: 'olivo', label: '🫒 Olivo' },
    { id: 'palmera', label: '🌴 Palmera' },
  ],
  estacionamiento: [
    { id: 'abierto', label: '🅿️ Playa abierta' },
    { id: 'arbolado', label: '🌳 Con árboles' },
    { id: 'techado', label: '☀️ Con techos solares' },
  ],
  bosque: [
    { id: 'mixto', label: '🌳 Mixto' },
    { id: 'pinar', label: '🌲 Pinar' },
    { id: 'abedules', label: '🤍 Abedules' },
    { id: 'otono', label: '🍁 Otoño (arces)' },
    { id: 'jacarandas', label: '💜 Jacarandás' },
    { id: 'cerezos', label: '🌸 Cerezos' },
    { id: 'palmar', label: '🌴 Palmeras' },
    { id: 'mediterraneo', label: '🫒 Olivos y pinos piñoneros' },
    { id: 'sauces', label: '🌿 Sauces llorones' },
  ],
  disco: [
    { id: 'latino', label: 'Latina' },
    { id: 'techno', label: 'Techno' },
    { id: 'rock', label: 'Rock' },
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

// Separación lógica entre los de una fila (arrastrar): luminarias como en una calle real (28/12: "quedan una pegada a
// la otra"). model.spaceLampRows aplica lo mismo a las filas ya puestas.
export const ROW_SPACING = { luminaria: { moderna: 28, doble: 30, clasica: 16, imperial: 24, imperial3: 20 }, semaforo: 12, mastil: 8 }
export const rowSpacing = (type, variant) => {
  const v = ROW_SPACING[type]
  if (v == null) return 0
  return typeof v === 'number' ? v : v[variant || DEFAULT_VARIANTS[type]] || Math.max(...Object.values(v))
}
export const DEFAULT_VARIANTS = { casas: 'mezcla', edificios: 'mezcla', comercios: 'mezcla', restaurante: 'parrilla', banco: 'clasico', teatro: 'austro', cine: 'paris', mastil: 'ar', bar: 'cerveceria', disco: 'latino', supermercado: 'super', shopping: 'mediano', concesionaria: 'autos', peluqueria: 'unisex', mala: 'mediano', industria: 'mezcla', puente: 'arco', comisaria: 'chica', salud: 'salita', hotel: 'mediano_clasico', estadio: 'futbol_grande', club: 'barrio', servicio: 'nafta_mediana', estacionamiento: 'abierto', bomberos: 'chica', obelisco: 'buenosaires', parque: 'verde', agua: 'lago', montana: 'rocosa', bosque: 'mixto', arbol: 'redondo', puesto: 'mercado', carruaje: 'carroza', barco: 'barcaReal', torre: 'austro', puerta: 'medievalPrincipal', estatua: 'austro', fuente: 'imperial', castillo: 'praga', muralla: 'medieval', sendero: 'austro', costanera: 'paris', rotonda: 'calle', senal: 'pare', semaforo: 'brazo', luminaria: 'clasica', barrera: 'hormigon', pasoBajo: 'tren', calle: 'calle', via: 'tranviaCalle', pasoTipo: 'calle', aeropuerto: 'internacional', puerto: 'cruceros', carril: 'tranvia', tren: 'central', subte: 'estacion', colectivo: 'central', tranvia: 'central', taxi: 'mediana' }

// Épocas para cualquier manzana con edificios
export const ERAS = [{ id: 'mezcla', label: 'Mezcla' }, ...STYLE_ERAS, { id: 'original', label: 'Original' }]
// Cada época nueva usa la arquitectura base de su familia y le suma lo propio
export const ERA_FAMILY = { medieval: 'austro', paris: 'austro', noventa: 'ochenta', dosmil: 'actual' }
export const eraBase = (e) => ERA_FAMILY[e] || e
// Pisos que se pueden elegir al construir (0 = automático, como hasta ahora)
export const FLOOR_CHOICES = {
  casas: [0, 1, 2, 3, 4],
  edificios: [0, 3, 5, 8, 12, 20, 30, 45, 60],
  comercios: [0, 1, 2, 3, 5],
}
export const floorChips = (use) => (FLOOR_CHOICES[use] || []).map((n) => ({ id: n, label: n ? `${n}` : 'Auto' }))
// Lotes sueltos (sin barrio): clic en el pasto con Casas/Edificios/Comercios. Medida base por uso (ancho × fondo, m)
// y la grilla invisible es del mismo tamaño, así los lotes vecinos quedan en fila
export const LOT_SIZES = { casas: [12, 14], edificios: [18, 20], comercios: [14, 16], colegio: [50, 40], universidad: [100, 80], hospital: [60, 50], industria: [50, 40], parqueIndustrial: [120, 100], carcel: [90, 90], zoologico: [130, 110] }
export const LOT_SCALES = [
  { id: 'chico', label: 'Chico', k: 0.75 },
  { id: 'normal', label: 'Normal', k: 1 },
  { id: 'grande', label: 'Grande', k: 1.6 },
]
export const lotSize = (use, scale) => {
  const k = (LOT_SCALES.find((s) => s.id === scale) || LOT_SCALES[1]).k
  const [w, d] = LOT_SIZES[use] || [16, 16]
  return { w: Math.round(w * k), d: Math.round(d * k) }
}

// Ancho de cada muralla (vista previa y huella)
// Ancho de cada costanera (de la baranda al cordón de tierra)
export const COSTA_W = { medieval: 7, austro: 10, paris: 12, ochenta: 9, noventa: 10, dosmil: 9, actual: 14 }
// Ancho de cada sendero peatonal
export const PATH_W = { medieval: 3, austro: 4, paris: 6, ochenta: 3, noventa: 3.5, dosmil: 2.8, actual: 3.5 }

export const WALL_W = { medieval: 3, austro: 6, paris: 1.8, ochenta: 0.6, noventa: 0.6, dosmil: 0.4, actual: 0.6 }

// Para quién es el puente (chip "Uso" de la herramienta Puente)
// Usos del puente: se pueden marcar varios a la vez (ej. autos + peatones + tranvía)
export const BRIDGE_USES = [
  { id: 'autos', label: '🚗 Autos' },
  { id: 'peatones', label: '🚶 Peatones (veredas a los costados)' },
  { id: 'tranvia', label: '🚋 Tranvía' },
  { id: 'tren', label: '🚆 Tren' },
]
// Lo que se elige (lista) → cómo queda la calle del puente
export function bridgeSetup(uses) {
  const u = new Set(uses?.length ? uses : ['autos'])
  const train = u.has('tren')
  const tram = u.has('tranvia') && !train
  if (u.has('autos')) return { rail: undefined, kind: undefined, lane: train ? 'tren' : tram ? 'tranvia' : null, foot: u.has('peatones') }
  if (train || tram) return { rail: train ? 'tren' : 'tranvia', kind: undefined, lane: null, foot: u.has('peatones') }
  return { rail: undefined, kind: 'peatonal', lane: null, foot: false, pave: true }
}

export const ERA_USES = ['casas', 'edificios', 'comercios', 'colegio', 'universidad', 'hospital']
// Locales sueltos que también se pueden hacer en otra época (p.era)
export const ERA_PLACES = ['semaforo', 'tren', 'subte', 'colectivo', 'tranvia', 'comisaria', 'bomberos', 'supermercado', 'mala', 'restaurante', 'kiosco', 'farmacia']
export const PLACE_ERAS = ERAS.filter((e) => e.id !== 'mezcla')

// Medida de un local según el tamaño elegido (si tiene tamaños)
export function placeSize(type, variant) {
  const v = VARIANTS[type]?.find((x) => x.id === variant)
  const def = PLACES[type]
  if (v?.w) return { w: v.w, d: v.d, h: v.h, walk: !!v.walk, mid: !!(def.mid || v.mid), spot: !!(def.spot || v.spot) }
  return { w: def.w, d: def.d, h: def.h, walk: !!def.walk, mid: !!def.mid, spot: !!def.spot }
}

export const LEVELS = [
  { id: 'nivel', label: 'A nivel' },
  { id: 'bajo', label: '⬇️ Bajo nivel (trinchera)' },
  { id: 'alto', label: '⬆️ Elevada (viaducto)' },
]
export const LEVEL_Y = { nivel: 0, bajo: -6.5, alto: 7 }

const useTool = (id) => ({
  id,
  icon: USES[id].icon,
  label: USES[id].label,
  use: id,
  variantKey: VARIANTS[id] ? id : null,
  hint:
    id === 'vacio'
      ? 'Clic en una manzana (o arrastrá) para vaciarla'
      : id === 'parque'
        ? 'Clic en una manzana para hacerla parque, o en el pasto: arrastrá el tamaño (no hace falta barrio)'
        : `Clic en una manzana (arrastrá para varias) o en el pasto sin barrio: ${USES[id].label.toLowerCase()} suelto`,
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
  { id: 'manzanas', icon: '▦', label: 'Barrio nuevo', hint: 'Arrastrá sobre el terreno: se crea una cuadrícula de manzanas con sus calles. Después pintalas desde Zonas' },
  { id: 'retorno', icon: '↩️', label: 'Retorno', hint: 'Clic al costado de una autopista o autovía (tramo recto): arma un retorno de mano única de ese lado (sale por la derecha, da la vuelta, cruza por arriba y entra a la otra mano). Sin rotonda.' },
  { id: 'rotonda', icon: '⭕', label: 'Rotonda', variantKey: 'rotonda', hint: 'Clic en un cruce: lo cambia por una rotonda y engancha ahí las calles que llegaban (los autos giran en un solo sentido). Clic en la punta de una vía de tranvía o tren: le hace un bucle para que pegue la vuelta. Clic en el pasto: rotonda suelta.' },
  { id: 'calle', icon: '🛣️', label: 'Calle o vía', variantKey: 'calle', hint: 'Calle: clic donde empieza y clic donde termina (con Shift seguís). Vías: cuadra por cuadra, clic en cada esquina; la vía sigue hasta Esc o doble clic. Tranvía sobre calles que ya existen = rieles en esas cuadras.' },
  { id: 'puente', icon: '🌉', label: 'Puente', variantKey: 'puente', hint: 'Elegí el estilo, clic en una orilla y clic en la otra · Esc cancela' },
  { id: 'calles', icon: '〰️', label: 'Esquinas y curvas', hint: 'Mové las esquinas (puntos blancos) · curvá las calles (puntos celestes) · doble clic en un celeste la endereza' },
  ...['casas', 'edificios', 'comercios', 'parque', 'colegio', 'universidad', 'hospital', 'industria', 'parqueIndustrial', 'carcel', 'zoologico', 'vacio'].map(useTool),
  placeTool('mala', 'Elegí el tamaño y hacé clic en una manzana: se acomoda mirando a la calle y nunca se sale de la manzana'),
  placeTool('restaurante', 'Elegí el tipo y hacé clic en una manzana (si cae sobre otro local, lo reemplaza)'),
  placeTool('supermercado', 'Elegí el tamaño, de minimercado a hipermercado, y hacé clic en una manzana (se achica si no entra)'),
  placeTool('shopping', 'Centro comercial con hall de vidrio, tiendas, patio de comidas y estacionamiento: elegí el tamaño y hacé clic junto a una calle'),
  placeTool('kiosco', 'Clic en una manzana para poner un kiosco'),
  placeTool('farmacia', 'Clic en una manzana para poner una farmacia'),
  placeTool('peluqueria', 'Peluquería o barbería: clic en una manzana'),
  placeTool('concesionaria', 'Concesionaria de autos, motos o camiones: showroom y playa con precios; subite a uno y tocá Comprar'),
  placeTool('banco', 'Clic en una manzana para poner un banco (trae cajero en la fachada)'),
  placeTool('teatro', 'Elegí la época y hacé clic en una manzana: teatro con marquesina y cartel con su nombre'),
  placeTool('cine', 'Elegí la época y hacé clic en una manzana: cine con marquesina iluminada y afiches'),
  placeTool('cajero', 'Clic en una manzana para poner un cajero automático suelto'),
  placeTool('bar', 'Elegí el estilo y hacé clic en una manzana'),
  placeTool('disco', 'Elegí el estilo y hacé clic en una manzana: al acercarte se escucha la música'),
  placeTool('tren', 'Elegí central o chica y hacé clic en una manzana (se acomoda a la calle)'),
  placeTool('subte', 'Estación subterránea: poné la boca en la vereda; después armá la línea en 🧭 Líneas › Subte tocando las estaciones en orden (los túneles se hacen solos)'),
  placeTool('colectivo', 'Terminal en una manzana, parada en la vereda, o parada en el medio de la calle (clic sobre la calle)'),
  placeTool('tranvia', 'Cochera central en una manzana, parada en la vereda, o parada en el medio de la calle (clic sobre la calle)'),
  { id: 'via', icon: '🛤️', label: 'Vías', variantKey: 'via', hint: 'Cuadra por cuadra: clic en cada esquina y la vía va siguiendo; Esc o doble clic termina. Tranvía sobre calles que ya existen = rieles en esas cuadras.' },
  { id: 'carril', icon: '🚌', label: 'Carriles', variantKey: 'carril', hint: 'Elegí el tipo y hacé clic (o arrastrá) sobre las calles: rieles de tranvía, carril bus o de emergencias' },
  placeTool('estacionamiento', 'Arrastrá un rectángulo (clic = 120 m): cocheras, pasillos, faroles y autos; hacé llegar calles hasta el borde o adentro y se unen solas'),
  placeTool('tallerTren', 'Taller y cochera de trenes: hacé clic donde quieras (mejor cerca de una vía de tren): se engancha solo a la vía más cercana y los trenes pueden entrar'),
  placeTool('tallerSubte', 'Taller de subte en la superficie: ponelo cerca de una cabecera de subte (≤ 600 m) y el túnel sube por una rampa hasta el taller'),
  placeTool('taxi', 'Hacé clic junto al cordón de la calle donde la querés: la dársena se arrima sola a esa calle, del lado del clic'),
  placeTool('servicio', 'Elegí el tipo (nafta, eléctrica o las dos) y el tamaño, y hacé clic en una manzana: mira a la calle'),
  placeTool('estadio', 'Elegí el deporte y hacé clic donde lo quieras (queda donde hacés clic, G gira): cancha con líneas, tribunas con público, torres de luz y carteles'),
  placeTool('club', 'Elegí el tipo de club y hacé clic donde lo quieras (G gira): canchas, sede, alambrado, luces y socios'),
  placeTool('hotel', 'Elegí tamaño y estilo y hacé clic en una manzana: hotel mirando a la calle, con marquesina, cartel y ventanas'),
  placeTool('salud', 'Elegí qué (salita, consultorios, laboratorio, ambulancias, clínica, maternidad, sanatorio, hospital…) y hacé clic en una manzana: mira a la calle'),
  placeTool('comisaria', 'Elegí el tamaño y hacé clic en una manzana (mira a la calle)'),
  placeTool('obelisco', 'Elegí la época y hacé clic donde quieras: en una plaza, una manzana o un parque'),
  placeTool('torre', 'Austrohúngara: torre gótica como la de la Pólvora · 80: torre de TV · 2026: mirador de vidrio'),
  placeTool('puerta', 'Sobre una calle la cruza (los autos pasan por debajo); junto a una muralla se mete en ella y le abre paso; si no, queda donde hagas clic. G gira'),
  placeTool('barrio', 'Arrastrá un rectángulo con la zona del barrio (clic solo = 300 m) y ponele nombre. Los huecos entre barrios se reparten solos, mitad para cada uno. Con barrios con nombre, avenidas y autopistas llevan carteles que indican cómo llegar.'),
  placeTool('mastil', 'Elegí el país y hacé clic donde quieras: mástil con su bandera flameando (arrastrando, una fila de mástiles)'),
  placeTool('estatua', 'Austrohúngara: estatua ecuestre · 80: escultura de hormigón · 2026: escultura de acero'),
  placeTool('fuente', 'Elegí la época y hacé clic en una plaza o una manzana'),
  placeTool('sendero', 'Clic donde empieza y clic donde termina (Shift sigue desde ahí). Sigue el terreno; solo para peatones'),
  placeTool('costanera', 'Trazala por la orilla de un río, lago o laguna: clic donde empieza y clic donde termina (Shift sigue). Tapa la playa y tiene bitas para amarrar barcos'),
  placeTool('muralla', 'Clic donde empieza y clic donde termina (Shift sigue desde ahí). Sigue el terreno: sirve para rodear un pueblo o un castillo'),
  placeTool('castillo', 'Elegí el tipo y hacé clic donde quieras (lucen sobre una loma o junto al río): castillo-palacio con catedral gótica, castillo medieval amurallado o palacio barroco con jardín'),
  placeTool('bomberos', 'Elegí el tamaño y hacé clic en una manzana: los portones miran a la calle'),
  placeTool('senal', 'Elegí la señal y hacé clic cerca de la calle: va sobre la vereda'),
  placeTool('semaforo', 'Hacé clic en una esquina: va sobre la vereda, mirando a la calle'),
  placeTool('luminaria', 'Elegí el estilo y hacé clic sobre la vereda'),
  placeTool('barrera', 'Elegí el tipo y hacé clic sobre una calle: cruza la calzada'),
  placeTool('baranda', 'Clic donde empieza y clic donde termina (Shift sigue desde ahí): costaneras, puentes, plazas'),
  placeTool('pasoNivel', 'Clic sobre la calle donde la cruza el tren: rieles, barreras y luces'),
  placeTool('pasoBajo', 'Clic sobre la calle: el tren u otra calle pasa por arriba con un puente'),
  { id: 'bajoNivel', icon: '⬇️', label: 'Paso bajo nivel', variantKey: 'pasoTipo', hint: 'Trazá lo que pasa POR ABAJO (calle, vía o autopista): va en trinchera bajo tierra. Clic donde empieza y donde termina (Shift sigue). Después conectale calles a las puntas y se arman solas las bajadas y subidas.' },
  { id: 'elevado', icon: '⬆️', label: 'Paso elevado', variantKey: 'pasoTipo', hint: 'Trazá lo que pasa POR ARRIBA (calle, vía o autopista): va en viaducto sobre pilares. Conectale calles a las puntas y se arman solas las rampas.' },
  placeTool('aeropuerto', 'Elegí el tamaño y hacé clic en un terreno grande y plano: pista, terminal, torre de control, hangares y aviones'),
  { ...placeTool('parque', 'Clic para una plaza, o arrastrá para elegir el tamaño (no necesita manzana)'), id: 'parqueLibre' },
  placeTool('puesto', 'Elegí el puesto y hacé clic donde quieras (plazas, veredas, parques): queda de frente a la calle más cercana; G gira'),
  placeTool('carruaje', 'Elegí el carruaje y hacé clic: sobre una calle queda a lo largo de ella; G gira'),
  placeTool('puerto', 'Elegí el tipo y hacé clic en la orilla del mar, un río o un lago: el muelle sale solo hacia el agua. En el de cruceros llegan, amarran y salen cruceros'),
  placeTool('barco', 'Elegí el barco y hacé clic sobre el agua (río, lago o mar): flota en la superficie; G gira'),
  placeTool('arbol', 'Elegí la especie y hacé clic: un árbol por clic, donde quieras (veredas, plazas, jardines). Alinear a cuadrícula ayuda a armar hileras'),
  placeTool('bosque', 'Clic para un bosque mediano, o arrastrá para elegir el tamaño (sigue las montañas, no entra al agua)'),
  placeTool('selva', 'Clic para una selva mediana, o arrastrá para elegir el tamaño (bien tupida)'),
  { id: 'agua', icon: '💧', label: 'Agua', variantKey: 'agua', hint: 'Elegí lago, laguna, río o mar y pintá (el mar es hondo y azul oscuro; para un río, pincel chico y arrastrá). Con Shift (⇧) lo volvés a tierra' },
  { id: 'playa', icon: '🏖️', label: 'Playa', hint: 'Pintá a la orilla del agua: queda arena con bajada suave. Con Shift (⇧) vuelve a pasto' },
  { id: 'montana', icon: '⛰️', label: 'Montaña', variantKey: 'montana', hint: 'Pintá para levantar montañas (rocosa = crestas y quebradas, con nieve arriba). Con Shift (⇧) las bajás' },
  { id: 'altura', icon: '↕️', label: 'Altura', hint: 'Arrastrá un rectángulo para levantar o hundir el terreno con todo lo que tenga encima; clic en una manzana = solo esa. Shift (⇧) invierte' },
  { id: 'cambiar', icon: '✋', label: 'Editar', hint: 'Tocá cualquier cosa: a la derecha aparece todo su menú (nombre, girar, duplicar, borrar, tamaño, tipo, estilo, época, pisos). Arrastrándola la movés. Murallas, senderos y barandas: arrastrá a lo largo para elegir solo ese tramo y cambiarlo (Supr lo borra; Shift+arrastrar mueve la línea entera)' },
  { id: 'nombrar', icon: '🏷️', label: 'Nombrar', hint: 'Clic en una calle, una manzana, un lugar o una estación para ponerle nombre. Las calles ya tienen nombre automático (Praga y Buenos Aires): si lo borrás, vuelve el automático.' },
  { id: 'linea', icon: '🧭', label: 'Líneas', hint: 'Armá los recorridos de trenes, tranvías y colectivos: elegí el tipo, tocá ＋ Nueva línea y hacé clic en el mapa por dónde pasa (sigue solo las vías). Trenes: rápido (para solo en estaciones centrales), regional o local.' },
  { id: 'unir', icon: '🔗', label: 'Unir', hint: 'Clic en la punta de una calle o vía y después en la esquina, calle o vía donde la querés enganchar: quedan unidas en un cruce prolijo. El botón Ordenar todo une solo las puntas sueltas que quedaron cerca y funde las calles encimadas.' },
  { id: 'medir', icon: '📏', label: 'Medir', hint: 'Clic en un punto y después en otro: te muestra los metros. Seguí haciendo clic para medir un recorrido (muestra cada tramo y el total). Doble clic empieza de nuevo; Esc sale.' },
  { id: 'borrar', icon: '🗑', label: 'Borrar', hint: 'Clic en una manzana, un lugar o una calle suelta para borrarla. Murallas, senderos y barandas: arrastrá a lo largo para borrar solo ese tramo; clic = un pedazo (de torre a torre); Shift+clic = la línea entera' },
  { id: 'borrarZona', icon: '⬚', label: 'Borrar zona', hint: 'Arrastrá un rectángulo: se borra todo lo que toque (se puede deshacer)' },
]

export const TOOL_BY_ID = Object.fromEntries(TOOLS.map((t) => [t.id, t]))

// Menú de abajo, agrupado
export const GROUPS = [
  { id: 'calles', icon: '🛣️', label: 'Calles', desc: 'Barrios, calles, avenidas, rotondas, puentes y niveles', tools: ['§Trazar', 'manzanas', 'calle', 'rotonda', 'retorno', 'puente', 'calles', '§Arriba o abajo', 'elevado', 'bajoNivel', '§Ordenar', 'unir'] },
  { id: 'transporte', icon: '🚉', label: 'Transporte', desc: 'Vías, carriles, estaciones, aeropuerto, carruajes y barcos', tools: ['§Vías', 'via', 'carril', 'linea', '§Estaciones', 'tren', 'tallerTren', 'subte', 'tallerSubte', 'colectivo', 'tranvia', 'aeropuerto', 'puerto', 'taxi', 'servicio', 'estacionamiento', '§Vehículos', 'carruaje', 'barco'] },
  { id: 'vialidad', icon: '🚦', label: 'Vialidad', desc: 'Señales, semáforos, luces, barreras, barandas y cruces', tools: ['§En la calle', 'senal', 'semaforo', 'luminaria', 'barrera', 'baranda', '§Cruces con el tren', 'pasoNivel', 'pasoBajo'] },
  { id: 'peatones', icon: '🚶', label: 'Peatones', desc: 'Senderos, costaneras y plazas', tools: ['sendero', 'costanera', 'parqueLibre'] },
  { id: 'zonas', icon: '🏘️', label: 'Edificios', desc: 'Casas, edificios y comercios; escuelas, salud, seguridad, deporte e industria', tools: ['§Barrio', 'casas', 'edificios', 'comercios', 'vacio', '§Servicios', 'colegio', 'universidad', 'hospital', 'salud', 'hotel', 'comisaria', 'bomberos', 'carcel', '§Deporte', 'estadio', 'club', '§Industria', 'industria', 'parqueIndustrial'] },
  { id: 'lugares', icon: '🛍️', label: 'Locales', desc: 'Negocios que miran a la calle y puestos', tools: ['mala', 'restaurante', 'bar', 'disco', 'teatro', 'cine', 'supermercado', 'shopping', 'kiosco', 'farmacia', 'peluqueria', 'concesionaria', 'banco', 'cajero', 'puesto'] },
  { id: 'monumentos', icon: '🗽', label: 'Monumentos', desc: 'Obeliscos, torres, portones, estatuas, fuentes, castillos y murallas', tools: ['obelisco', 'torre', 'puerta', 'estatua', 'mastil', 'fuente', 'castillo', 'muralla'] },
  { id: 'verde', icon: '🌳', label: 'Verde', desc: 'Parques, jardines, árboles, bosques y zoológico', tools: ['parque', 'arbol', 'bosque', 'selva', 'zoologico'] },
  { id: 'terreno', icon: '⛰️', label: 'Terreno', desc: 'Agua (lago, laguna, río, mar), playas, montañas y altura', tools: ['agua', 'playa', 'montana', 'altura'] },
  { id: 'editar', icon: '✏️', label: 'Editar', desc: 'Editar todo (mover, girar, cambiar, borrar), nombres, medir y borrar', tools: ['cambiar', 'nombrar', 'barrio', 'medir', 'borrar', 'borrarZona'] },
]
