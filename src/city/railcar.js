import * as THREE from 'three'
import { cityUniforms } from './materials'

// Piezas de trenes y tranvías (28/12, tanda de realismo): geometrías compartidas + listas de piezas.
// Pieza = { m: material, x, y, z, w, h, l, geo?, rx?, per }
// per: 'all' (cada coche), 'cab' (las dos puntas; z se mide desde la punta, la de atrás espejada), 'front' / 'back'
// (solo esa punta, misma medida que cab), 'mid' (coche del medio), 'link' (fuelle entre coche y el de atrás),
// 'panto' (coches con pantógrafo).

const box = new THREE.BoxGeometry(1, 1, 1)
// Rueda: cilindro de radio 1 y ancho 1 con el eje en x
const wheel = new THREE.CylinderGeometry(1, 1, 1, 18).rotateZ(Math.PI / 2)
// Techo: medio cilindro (arriba), ancho 1, alto 1 (de 0 a 1), largo 1 en z
const roof = new THREE.CylinderGeometry(0.5, 0.5, 1, 20, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(1, 2, 1)
// Trompa: perfil (u = hacia adelante desde la punta, y) extruido en el ancho
function nose(profile, width) {
  const s = new THREE.Shape()
  profile.forEach(([u, y], i) => (i ? s.lineTo(u, y) : s.moveTo(u, y)))
  s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 4 })
  g.rotateY(-Math.PI / 2)
  g.translate(width / 2, 0, 0)
  g.computeVertexNormals()
  return g
}
const TRAIN_NOSE = [[-0.3, 1.15], [1.15, 1.15], [1.5, 1.45], [1.6, 2.3], [0.6, 4.1], [-0.3, 4.1]]
const TRAM_NOSE = [[-0.2, 0.42], [0.5, 0.42], [0.72, 0.85], [0.8, 1.4], [0.68, 2.85], [0.4, 3.05], [-0.2, 3.05]]
export const GEO = { box, wheel, roof, trainNose: nose(TRAIN_NOSE, 2.74), tramNose: nose(TRAM_NOSE, 2.36) }

// Vano de la puerta abierta (30/12 "al abrirse no se ve el interior, queda otra puerta"): textura del interior visto
// por la puerta (piso, asientos a los costados, caño amarillo, ventana de enfrente, luces del techo), iluminada
function gapMaterial() {
  let map = null
  try {
    const c = typeof document !== 'undefined' && document.createElement('canvas')
    const g = c && c.getContext && c.getContext('2d')
    if (g) {
      const W = 128, H = 256
      c.width = W
      c.height = H
      // Pared de enfrente y techo
      g.fillStyle = '#d9d6cf'
      g.fillRect(0, 0, W, H)
      g.fillStyle = '#eeeae2'
      g.fillRect(0, 0, W, 34)
      // Luz del techo
      g.fillStyle = '#fffbe8'
      g.fillRect(14, 10, W - 28, 9)
      // Ventana de enfrente (afuera: cielo / andén)
      g.fillStyle = '#41484f'
      g.fillRect(16, 60, W - 32, 92)
      g.fillStyle = '#8fb3cc'
      g.fillRect(20, 64, W - 40, 60)
      g.fillStyle = '#9a9a92'
      g.fillRect(20, 124, W - 40, 24)
      // Asientos a los dos costados (tapizado azul, en perspectiva)
      g.fillStyle = '#2f4f8f'
      g.beginPath()
      g.moveTo(0, 150), g.lineTo(26, 160), g.lineTo(26, 200), g.lineTo(0, 214), g.fill()
      g.beginPath()
      g.moveTo(W, 150), g.lineTo(W - 26, 160), g.lineTo(W - 26, 200), g.lineTo(W, 214), g.fill()
      g.fillStyle = '#24407a'
      g.fillRect(0, 196, 26, 10)
      g.fillRect(W - 26, 196, 26, 10)
      // Piso de goma
      g.fillStyle = '#5b5f63'
      g.beginPath()
      g.moveTo(0, 214), g.lineTo(26, 200), g.lineTo(W - 26, 200), g.lineTo(W, 214), g.lineTo(W, H), g.lineTo(0, H), g.fill()
      g.fillStyle = '#4d5155'
      for (let i = 0; i < 6; i++) g.fillRect(0, 212 + i * 8, W, 2)
      // Caños amarillos (vertical en el medio y pasamanos arriba)
      g.fillStyle = '#e8b923'
      g.fillRect(W / 2 - 3, 34, 6, 170)
      g.fillRect(0, 44, W, 4)
      map = new THREE.CanvasTexture(c)
      map.colorSpace = THREE.SRGBColorSpace
    }
  } catch {
    map = null
  }
  return map
    ? new THREE.MeshStandardMaterial({ map, roughness: 0.8, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.55 })
    : new THREE.MeshStandardMaterial({ color: '#1e2024', roughness: 0.8, emissive: '#fff2d8', emissiveIntensity: 0.12 })
}

// Materiales que agregan las piezas nuevas (los de cada vehículo tienen prioridad)
export const EXTRA_MATS = {
  steel: new THREE.MeshStandardMaterial({ color: '#5d6166', roughness: 0.35, metalness: 0.85 }),
  rubber: new THREE.MeshStandardMaterial({ color: '#16181a', roughness: 0.95 }),
  seam: new THREE.MeshStandardMaterial({ color: '#0e1012', roughness: 0.6 }),
  bogie: new THREE.MeshStandardMaterial({ color: '#2a2c2f', roughness: 0.7, metalness: 0.4 }),
  gap: gapMaterial(),
  doorLamp: new THREE.MeshStandardMaterial({ color: '#ff2a1a', emissive: '#ff2a1a', emissiveIntensity: 3 }),
}

// Puertas (30/12): en cada parada se abren (dos hojas corredizas que se separan; el vano muestra el interior
// iluminado), y antes de salir se cierran con una luz roja arriba de cada puerta y un pitido. tr.door 0…1,
// tr.doorWarn = cerrándose. Lo llaman las simulaciones de tranvías y trenes (también subte) en cada cuadro.
// tr.stopHere = la pausa es de una parada/cabecera (no un semáforo).
// Lado del andén (30/12 "las puertas solo se tienen que abrir del lado del andén"): al parar se mira a cada costado
// (±(medio ancho + 0,9) m, en cada módulo) qué tan alto queda el piso donde se puede pisar (railEnv.standOn sobre la red
// de caminar). El andén es el lado alto, cerca del piso del vehículo: tr.doorSide = 1 (derecha), −1 (izquierda) o 0
// (los dos, andén central o de los dos lados / no se sabe)
export const railEnv = { net: null, standOn: null }
function platformSide(tr, halfW, floorH) {
  // Parada conocida (tranvía): el andén/refugio queda del lado donde está el lugar de la parada
  if (tr.stopPos && tr.secs?.length && !tr.endAt) {
    const sc = tr.secs[Math.floor(tr.secs.length / 2)]
    const lat = (tr.stopPos.x - sc.x) * Math.cos(sc.ry) - (tr.stopPos.z - sc.z) * Math.sin(sc.ry)
    if (Math.abs(lat) > 0.6) return Math.sign(lat)
  }
  const N = railEnv.net
  if (!N || !railEnv.standOn || !tr.secs?.length) return 0
  const score = [0, 0]
  for (const sc of tr.secs) {
    const rx = Math.cos(sc.ry)
    const rz = -Math.sin(sc.ry)
    ;[1, -1].forEach((sd, i) => {
      let best = -9
      for (const ext of [0.9, 1.6]) {
        const x = sc.x + rx * sd * (halfW + ext)
        const z = sc.z + rz * sd * (halfW + ext)
        const h = railEnv.standOn(N, x, z, sc.y + floorH + 0.4, floorH + 1.2)
        if (h != null) best = Math.max(best, h - sc.y)
      }
      // piso a la altura de la puerta (± 0,6 m) = andén
      if (best > floorH * 0.5 && best < floorH + 0.6) score[i]++
    })
  }
  if (import.meta.env.DEV) tr.doorDbg = score.join('/') + ' n' + !!N
  if (score[0] && !score[1]) return 1
  if (score[1] && !score[0]) return -1
  return 0
}
export function doorStep(tr, k, cam, beep, halfW = 1.4, floorH = 1.0) {
  const open = tr.stopHere && tr.pause > 3.2 && Math.abs(tr.v || 0) < 0.05
  if (open && (tr.door || 0) <= 0.001) tr.doorSide = platformSide(tr, halfW, floorH)
  const d0 = tr.door || 0
  tr.door = Math.max(0, Math.min(1, d0 + (open ? 1 : -1) * k * (open ? 1.2 : 0.9)))
  tr.doorWarn = !open && tr.door > 0.001 && !!tr.stopHere
  if (tr.doorWarn && !tr.beeped) {
    tr.beeped = true
    const s = tr.secs?.[0]
    const dd = s && cam ? Math.hypot(s.x - cam.x, s.y - cam.y, s.z - cam.z) : 1e9
    if (beep && dd < 70) beep(Math.max(0, 1 - dd / 70))
  }
  if (open) tr.beeped = false
  // No arranca hasta que las puertas estén cerradas
  if (tr.door > 0.001 && (tr.pause || 0) <= 0) tr.pause = 0.02
  if (tr.door <= 0.001 && (tr.pause || 0) <= 0.02 && tr.stopHere) {
    tr.stopHere = false
    tr.endAt = false
  }
}
// Hojas de puerta: el vano oscuro detrás, dos hojas que se corren y la luz roja de cierre
// (30/12) cada costado por separado (side ±1 = x local): se abre solo el del andén (tr.doorSide)
export function doorParts(add, y, dz, W, H, L, glassY, glassH) {
  const t = 0.16
  for (const sd of [-1, 1]) {
    const x = sd * (W / 2 - t / 2)
    add('all', 'gap', x, y, dz, t - 0.005, H, L, 'box', 0, { gap: true, side: sd })
    for (const sl of [-1, 1]) {
      add('all', 'livery', x, y, dz + (sl * L) / 4, t, H, L / 2, 'box', 0, { slide: sl, side: sd })
      add('all', 'glass', sd * (W / 2 - t / 2 + 0.01), glassY, dz + (sl * L) / 4, t + 0.02, glassH, L / 2 - 0.15, 'box', 0, { slide: sl, side: sd })
    }
    add('all', 'seam', sd * (W / 2), y, dz, 0.03, H - 0.02, 0.04, 'box', 0, { closed: true, side: sd })
  }
  add('all', 'doorLamp', 0, y + H / 2 + 0.16, dz, W + 0.05, 0.1, 0.22, 'box', 0, { lamp: true })
}

export function trainParts(SEC) {
  const P = []
  const add = (per, m, x, y, z, w, h, l, geo, rx, ex) => P.push({ per, m, x, y, z, w, h, l, geo, rx, ...ex })
  // Bogies (2 por coche) con 4 ruedas cada uno
  for (const bz of [-SEC / 2 + 3, SEC / 2 - 3]) {
    add('all', 'bogie', 0, 0.78, bz, 2.4, 0.42, 3.0)
    add('all', 'bogie', 0, 0.55, bz, 0.5, 0.25, 2.2)
    for (const wz of [-1.15, 1.15]) for (const wx of [-0.76, 0.76]) add('all', 'steel', wx, 0.46, bz + wz, 0.14, 0.86, 0.86, 'wheel')
  }
  // Caja de equipos bajo el piso y pollera
  add('all', 'dark', 0, 0.95, 0, 2.3, 0.6, SEC - 8.2)
  add('all', 'dark', 0, 1.18, 0, 2.86, 0.12, SEC - 0.1)
  // Caja: cuerpo, franjas del color de la línea, banda de ventanas, parte de arriba y techo redondeado
  add('all', 'silver', 0, 1.95, 0, 2.86, 1.55, SEC)
  add('all', 'livery', 0, 1.32, 0, 2.88, 0.16, SEC - 0.05)
  add('all', 'livery', 0, 2.62, 0, 2.88, 0.18, SEC - 0.05)
  add('all', 'glass', 0, 3.12, 0, 2.88, 0.78, SEC - 0.9)
  add('all', 'silver', 0, 3.82, 0, 2.86, 0.62, SEC)
  add('all', 'roof', 0, 4.12, 0, 2.86, 0.34, SEC - 0.1, 'roof')
  // Equipos de aire acondicionado en el techo
  add('all', 'roof', 0, 4.42, -SEC / 4, 1.5, 0.28, 3.2)
  add('all', 'roof', 0, 4.42, SEC / 4, 1.5, 0.28, 3.2)
  // Puertas dobles (2 por lado) del color de la línea, con ventana y junta
  const DOORS = [-SEC / 4, SEC / 4]
  for (const dz of DOORS) doorParts(add, 2.38, dz, 2.9, 2.32, 1.5, 3.0, 0.95)
  // Parantes entre ventanas (cada ~2,3 m, no sobre las puertas)
  for (let z = -SEC / 2 + 1.1; z <= SEC / 2 - 1.0; z += 2.3) if (DOORS.every((d) => Math.abs(z - d) > 1.1)) add('all', 'silver', 0, 3.12, z, 2.9, 0.8, 0.2)
  // Fuelle entre coches
  add('link', 'rubber', 0, 2.55, -SEC / 2 - 0.5, 2.3, 2.7, 1.25)
  // Pantógrafo (Λ) en los coches 2 y 4
  add('panto', 'dark', 0, 4.36, 0, 1.3, 0.14, 1.8)
  for (const sx of [-0.35, 0.35]) {
    add('panto', 'dark', sx, 4.95, -0.35, 0.06, 0.06, 1.14, 'box', -0.91)
    add('panto', 'dark', sx, 4.95, 0.35, 0.06, 0.06, 1.14, 'box', 0.91)
  }
  add('panto', 'silver', 0, 5.42, 0, 1.9, 0.05, 0.12)
  // Cabina: trompa del color de la línea, parabrisas inclinado, enganche y faros
  add('cab', 'livery', 0, 0, 0, 1, 1, 1, 'trainNose')
  const a = Math.atan2(1.0, 1.8)
  add('cab', 'glass', 0, 3.2 + 0.05, 1.1 + 0.09, 2.4, 1.3, 0.04, 'box', -a)
  add('cab', 'dark', 0, 0.92, 1.25, 2.3, 0.45, 0.5)
  add('cab', 'steel', 0, 0.95, 1.6, 0.35, 0.3, 0.4)
  for (const sx of [-0.95, 0.95]) {
    add('front', 'head', sx, 1.85, 1.69, 0.42, 0.16, 0.06)
    add('back', 'tail', sx, 1.85, 1.69, 0.36, 0.14, 0.06)
  }
  return P
}

export function tramParts(SEC) {
  const P = []
  const add = (per, m, x, y, z, w, h, l, geo, rx, ex) => P.push({ per, m, x, y, z, w, h, l, geo, rx, ...ex })
  // Bogie de piso bajo y ruedas que asoman bajo la pollera
  add('all', 'bogie', 0, 0.3, 0, 2.0, 0.34, 2.6)
  for (const wz of [-0.95, 0.95]) for (const wx of [-0.72, 0.72]) add('all', 'steel', wx, 0.34, wz, 0.12, 0.66, 0.66, 'wheel')
  // Pollera del color de la línea, costados crema, ventanas bajas y grandes, franja de arriba y techo redondeado
  add('all', 'red', 0, 0.88, 0, 2.48, 0.92, SEC)
  add('all', 'cream', 0, 2.2, 0, 2.46, 1.75, SEC)
  add('all', 'glass', 0, 2.03, 0, 2.5, 1.32, SEC - 0.7)
  add('all', 'red', 0, 2.88, 0, 2.5, 0.24, SEC)
  add('all', 'roof', 0, 3.0, 0, 2.42, 0.26, SEC - 0.1, 'roof')
  add('all', 'roof', 0, 3.22, SEC / 4, 1.4, 0.3, 2.4)
  // Puerta doble por módulo
  const dz = -SEC / 4
  doorParts((per, m, ...r) => add(per, m === 'livery' ? 'red' : m, ...r), 1.64, dz, 2.52, 2.44, 1.3, 1.98, 1.5)
  for (let z = -SEC / 2 + 0.6; z <= SEC / 2 - 0.5; z += 1.55) if (Math.abs(z - dz) > 0.9) add('all', 'cream', 0, 2.03, z, 2.52, 1.32, 0.13)
  // Fuelle entre módulos
  add('link', 'rubber', 0, 1.8, -SEC / 2 - 0.25, 2.1, 2.4, 0.75)
  // Pantógrafo (Λ) en el módulo del medio
  add('mid', 'dark', 0, 3.2, 0, 1.0, 0.12, 1.4)
  for (const sx of [-0.3, 0.3]) {
    add('mid', 'dark', sx, 3.62, -0.28, 0.05, 0.05, 0.92, 'box', -0.98)
    add('mid', 'dark', sx, 3.62, 0.28, 0.05, 0.05, 0.92, 'box', 0.98)
  }
  add('mid', 'roof', 0, 4.02, 0, 1.6, 0.05, 0.1)
  // Cabina redondeada con parabrisas casi vertical y faros
  add('cab', 'red', 0, 0, 0, 1, 1, 1, 'tramNose')
  add('cab', 'glass', 0, 2.12, 0.83, 2.1, 1.3, 0.04, 'box', -Math.atan2(0.12, 1.45))
  for (const sx of [-0.8, 0.8]) {
    add('front', 'head', sx, 0.95, 0.8, 0.3, 0.14, 0.06)
    add('back', 'tail', sx, 0.95, 0.8, 0.26, 0.12, 0.06)
  }
  return P
}

// ¿Esta pieza va en el coche si (de N)? → null (no) o { mirror }
export function partOn(per, si, N, mid = 1) {
  if (per === 'all') return 0
  if (per === 'cab') return si === 0 ? 0 : si === N - 1 ? 1 : null
  if (per === 'front') return si === 0 ? 0 : null
  if (per === 'back') return si === N - 1 ? 1 : null
  if (per === 'mid') return si === mid ? 0 : null
  if (per === 'link') return si < N - 1 ? 0 : null
  if (per === 'panto') return si === 1 || si === 3 ? 0 : null
  return null
}
export function perCount(per, N) {
  return per === 'all' ? N : per === 'cab' ? 2 : per === 'link' ? N - 1 : per === 'panto' ? 2 : 1
}
// Matriz de la pieza p en el coche s ({x,y,z,ry,rx}); cabinas: z desde la punta (SEC/2), la de atrás espejada
export function partMatrix(o, s, p, SEC, mirror, door = 0, warn = false, side = 0) {
  // Puerta de un costado que no es el del andén: queda cerrada (side del vehículo; el coche espejado lo da vuelta)
  if (p.side && side && p.side * (mirror ? -1 : 1) !== side) door = 0
  o.position.set(s.x, s.y, s.z)
  o.rotation.order = 'YXZ'
  o.rotation.set(s.rx || 0, s.ry, 0)
  if (mirror) o.rotateY(Math.PI)
  const cab = p.per === 'cab' || p.per === 'front' || p.per === 'back'
  o.translateX(p.x)
  o.translateY(p.y)
  o.translateZ((cab ? SEC / 2 + p.z : p.z) + (p.slide ? p.slide * door * p.l * 0.92 : 0))
  if (p.rx) o.rotateX(p.rx)
  let l = p.l
  if (p.gap) l *= Math.max(0.001, door)
  if (p.closed && door > 0.02) l = 0.001
  if (p.lamp && !warn) l = 0.001
  o.scale.set(p.w, p.h, l)
  o.updateMatrix()
  return o.matrix
}

// Ventanas con interior de verdad (2/1/2027, captura x36 "se ve un tren abierto, hacele mejor profundidad"):
// interior mapping como las ventanas de los edificios. El rayo de la cámara entra por la cara lateral (x) de la pieza y
// choca con el salón del coche: pared de enfrente (depth m adentro) con ventanas y asientos, piso con asientos al
// costado y techo con la tira de luz; de lejos y al ras se mezcla el reflejo del cielo. Vale para la banda de ventanas,
// las ventanas de las puertas y el vano de la puerta abierta. o = { floor, ceil, win0, win1 } relativos al centro de la
// pieza, depth = ancho del coche
export function interiorGlass({ floor, ceil, win0, win1, depth, seat = '#2f4f8f', warm = '#fff2d2' }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uFloor: { value: floor },
      uCeil: { value: ceil },
      uWin: { value: new THREE.Vector2(win0, win1) },
      uDepth: { value: depth },
      uSeat: { value: new THREE.Color(seat) },
      uWarm: { value: new THREE.Color(warm) },
      uNight: cityUniforms.uNight,
      uSkyTop: cityUniforms.uSkyTop,
      uSkyHor: cityUniforms.uSkyHor,
    },
    vertexShader: `
      varying vec3 vP;
      varying vec3 vC;
      varying vec3 vN;
      varying vec3 vS;
      void main() {
        mat4 M = modelMatrix;
        #ifdef USE_INSTANCING
          M = modelMatrix * instanceMatrix;
        #endif
        vec3 S = vec3(length(M[0].xyz), length(M[1].xyz), length(M[2].xyz));
        vS = S;
        vP = position * S;
        vC = (inverse(M) * vec4(cameraPosition, 1.0)).xyz * S;
        vN = normal;
        gl_Position = projectionMatrix * viewMatrix * M * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uFloor, uCeil, uDepth, uNight;
      uniform vec2 uWin;
      uniform vec3 uSeat, uWarm, uSkyTop, uSkyHor;
      varying vec3 vP;
      varying vec3 vC;
      varying vec3 vN;
      varying vec3 vS;
      vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
      void main() {
        vec3 d = normalize(vP - vC);
        vec3 glassC = lin(vec3(0.2, 0.26, 0.31));
        vec3 col;
        float fres = pow(1.0 - abs(dot(-d, normalize(vN))), 3.0);
        if (abs(vN.x) < 0.5 || abs(d.x) < 1e-3) {
          col = glassC;
        } else {
          float sx = sign(vC.x);
          float xf = sx * vS.x * 0.5;
          float xb = xf - sx * uDepth;
          float tx = (xb - vP.x) / d.x;
          float ty = d.y < 0.0 ? (uFloor - vP.y) / d.y : (uCeil - vP.y) / d.y;
          float t = max(0.0, min(tx, ty));
          vec3 H = vP + d * t;
          float lights = 0.0;
          if (tx <= ty) {
            // Pared de enfrente: ventanas (afuera), asientos abajo, pared clara
            col = lin(vec3(0.85, 0.84, 0.81));
            float fz = fract(H.z / 2.3);
            if (H.y > uWin.x && H.y < uWin.y && fz > 0.08 && fz < 0.92) col = mix(lin(uSkyHor), lin(uSkyTop), 0.35) * (1.0 - 0.6 * uNight);
            else if (H.y < uFloor + 1.1 && H.y > uFloor + 0.45 && fract(H.z / 1.9) < 0.86) col = lin(uSeat);
            else if (H.y < uFloor + 0.45) col = lin(vec3(0.24, 0.26, 0.28));
          } else if (d.y < 0.0) {
            // Piso de goma; junto a la pared de enfrente, los asientos
            col = lin(vec3(0.36, 0.37, 0.39)) * (0.9 + 0.1 * step(0.5, fract(H.z * 2.0)));
            if (abs(H.x - xb) < 0.85 && fract(H.z / 1.9) < 0.86) col = lin(uSeat) * 0.85;
          } else {
            // Techo con la tira de luz al medio
            col = lin(vec3(0.93, 0.92, 0.89));
            if (abs(H.x - (xf + xb) * 0.5) < 0.22) lights = 1.0;
          }
          // Caño amarillo vertical cada 2,3 m cerca del medio del salón
          float zp = fract(H.z / 2.3 + 0.5);
          if (tx > ty && abs(zp - 0.5) * 2.3 < 0.03) col = lin(vec3(0.91, 0.72, 0.14));
          float fade = 1.0 - 0.35 * smoothstep(3.0, 30.0, length(vP - vC));
          vec3 lit = col * (0.78 + 0.55 * uNight) * lin(uWarm) + lights * lin(uWarm) * 2.2;
          col = mix(lit * fade, glassC, 0.18);
        }
        vec3 refl = mix(lin(uSkyHor), lin(uSkyTop), 0.5) * (1.0 - 0.75 * uNight);
        col = mix(col, refl, 0.08 + 0.55 * fres);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}
