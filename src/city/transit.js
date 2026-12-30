import * as THREE from 'three'

// Transportes Nacionales Govinda: colores de cada línea, cartel con el número y logo de la empresa.
// Lo usan los tranvías (y después colectivos, subtes y trenes).
export const LINE_COLORS = ['#d62828', '#1d6fb8', '#2a9d3c', '#f2a900', '#7b2cbf', '#e8590c', '#00a0a0', '#c2185b', '#6d4c41', '#3f51b5', '#8bc34a', '#ff7043', '#009688', '#9c27b0', '#607d8b', '#cddc39']
export const lineColor = (num) => (num ? LINE_COLORS[(num - 1) % LINE_COLORS.length] : '#b3141c')

const signCache = new Map()
// Cartel de destino: número de línea en naranja LED, con un cuadrito del color de la línea
// Avión de perfil (mirando a la derecha) en un contexto 2D: x, y = centro, s = largo
export function drawPlane(g, x, y, s, color) {
  g.save()
  g.translate(x, y)
  g.scale(s / 100, s / 100)
  g.fillStyle = color
  g.beginPath()
  // fuselaje
  g.moveTo(-48, -2)
  g.quadraticCurveTo(-50, -7, -42, -8)
  g.lineTo(38, -8)
  g.quadraticCurveTo(52, -6, 50, 0)
  g.quadraticCurveTo(48, 6, 36, 6)
  g.lineTo(-40, 6)
  g.closePath()
  g.fill()
  // ala (hacia abajo y atrás), estabilizador y deriva
  g.beginPath()
  g.moveTo(10, 2)
  g.lineTo(-14, 30)
  g.lineTo(-22, 30)
  g.lineTo(-6, 2)
  g.closePath()
  g.fill()
  g.beginPath()
  g.moveTo(8, -6)
  g.lineTo(-6, -22)
  g.lineTo(-12, -22)
  g.lineTo(-4, -6)
  g.closePath()
  g.fill()
  g.beginPath()
  g.moveTo(-34, -7)
  g.lineTo(-46, -30)
  g.lineTo(-52, -30)
  g.lineTo(-48, -4)
  g.closePath()
  g.fill()
  g.restore()
}

// Cartel LED del tren al aeropuerto: avión + AEROPUERTO
export function airportSignTexture(num) {
  const k = 'air' + num
  if (signCache.has(k)) return signCache.get(k)
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 64
  const g = c.getContext('2d')
  g.fillStyle = '#0c0c0c'
  g.fillRect(0, 0, 256, 64)
  g.fillStyle = lineColor(num)
  g.fillRect(6, 8, 56, 48)
  drawPlane(g, 34, 33, 46, '#ffffff')
  g.fillStyle = '#ffa31a'
  g.font = 'bold 30px "Courier New", monospace'
  g.textAlign = 'left'
  g.textBaseline = 'middle'
  g.fillText('AEROPUERTO', 70, 35)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  signCache.set(k, t)
  return t
}

const sidePlanes = {}
// Avión grande para el costado de los coches (fondo transparente, con estela); left = el avión mira a la izquierda
// (el texto se lee igual)
export function planeSideTexture(left = false) {
  if (sidePlanes[left]) return sidePlanes[left]
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 128
  const g = c.getContext('2d')
  g.fillStyle = 'rgba(255,255,255,0.9)'
  g.save()
  if (left) {
    g.translate(512, 0)
    g.scale(-1, 1)
  }
  for (let i = 0; i < 3; i++) g.fillRect(20 + i * 30, 52 + i * 8, 150 - i * 30, 5)
  drawPlane(g, 300, 62, 210, '#1b2a4a')
  g.restore()
  g.fillStyle = '#1b2a4a'
  g.font = 'bold 30px system-ui, sans-serif'
  g.textAlign = 'left'
  g.textBaseline = 'middle'
  g.fillText('AEROPUERTO', left ? 300 : 20, 108)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  sidePlanes[left] = t
  return t
}

// Subte = letras (A, B…), trenes y tranvías = números (30/12: "arriba letras, abajo números")
export const lineLetter = (num) => String.fromCharCode(65 + ((Math.max(1, num) - 1) % 26))
export const lineLabel = (l) => (!l?.num ? '' : l.sub || l.kind === 'subte' ? lineLetter(l.num) : String(l.num))
export function lineSignTexture(num, label = num ? String(num) : '') {
  const ck = num + ':' + label
  if (signCache.has(ck)) return signCache.get(ck)
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 64
  const g = c.getContext('2d')
  g.fillStyle = '#0c0c0c'
  g.fillRect(0, 0, 256, 64)
  g.fillStyle = lineColor(num)
  g.fillRect(8, 8, 48, 48)
  g.fillStyle = '#fff'
  g.font = 'bold 34px system-ui, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(num ? label : '·', 32, 34)
  g.fillStyle = '#ffa31a'
  g.font = 'bold 40px "Courier New", monospace'
  g.textAlign = 'left'
  g.fillText(num ? `LÍNEA ${label}` : 'GOVINDA', 68, 35)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  signCache.set(ck, t)
  return t
}

let logo = null
// Logo de Transportes Nacionales Govinda: escudo redondo con "TNG" y el nombre al lado (fondo transparente)
export function logoTexture() {
  if (logo) return logo
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 192
  const g = c.getContext('2d')
  const cx = 96
  const cy = 96
  g.fillStyle = '#ffffff'
  g.beginPath()
  g.arc(cx, cy, 84, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = '#c9a227'
  g.beginPath()
  g.arc(cx, cy, 74, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = '#12284c'
  g.beginPath()
  g.arc(cx, cy, 64, 0, Math.PI * 2)
  g.fill()
  // Rieles estilizados + estrella
  g.strokeStyle = '#ffffff'
  g.lineWidth = 6
  g.beginPath()
  g.moveTo(cx - 40, cy + 34)
  g.lineTo(cx + 40, cy + 34)
  g.moveTo(cx - 40, cy + 46)
  g.lineTo(cx + 40, cy + 46)
  g.stroke()
  g.fillStyle = '#ffffff'
  g.font = 'bold 46px Georgia, serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText('TNG', cx, cy - 4)
  g.textAlign = 'left'
  g.font = 'bold 54px Georgia, serif'
  g.fillText('Transportes Nacionales', 200, 70)
  g.font = 'bold 62px Georgia, serif'
  g.fillStyle = '#ffd766'
  g.fillText('GOVINDA', 200, 138)
  logo = new THREE.CanvasTexture(c)
  logo.colorSpace = THREE.SRGBColorSpace
  logo.anisotropy = 8
  return logo
}

// Carteles LED de "próxima estación" (29/12): un grupo fijo de n texturas que se reparte cada medio segundo entre
// los vehículos más cercanos a la cámara (v.__slot). Cada cartel = cuadrito con el número del color de la línea +
// "▸ Próxima estación" en ámbar; se redibuja solo si cambió el texto. Lo usan tranvías y trenes (adelante, atrás y
// costados); después colectivos, subtes y barcos.
export function makeNextPool(n = 12) {
  const slots = []
  for (let i = 0; i < n; i++) {
    const c = document.createElement('canvas')
    c.width = 640
    c.height = 96
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    slots.push({ c, t, mat: new THREE.MeshBasicMaterial({ map: t, toneMapped: false }), key: null, v: null })
  }
  let last = 0
  const draw = (s, num, name, label = num ? String(num) : '') => {
    const key = num + '|' + name + '|' + label
    if (s.key === key) return
    s.key = key
    const g = s.c.getContext('2d')
    g.fillStyle = '#060606'
    g.fillRect(0, 0, 640, 96)
    g.fillStyle = lineColor(num)
    g.fillRect(8, 10, 76, 76)
    g.fillStyle = '#fff'
    g.font = 'bold 50px system-ui, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(num ? label : '·', 46, 50)
    g.textAlign = 'left'
    g.fillStyle = '#ffa31a'
    const txt = name ? '▸ ' + name : num ? `LÍNEA ${label}` : 'GOVINDA'
    let fs = 54
    g.font = `bold ${fs}px "Courier New", monospace`
    while (fs > 26 && g.measureText(txt).width > 530) g.font = `bold ${(fs -= 2)}px "Courier New", monospace`
    g.fillText(txt, 100, 52, 530)
    s.t.needsUpdate = true
  }
  return {
    slots,
    // list = vehículos con secs; info(v) = { num, name } (name = próxima estación o '')
    update(list, cam, now, info) {
      if (now - last < 0.5) return
      last = now
      const near = []
      for (const v of list) {
        v.__slot = null
        const s = v.secs?.[0]
        if (!s) continue
        const d = Math.hypot(s.x - cam.x, s.z - cam.z)
        if (d < 320) near.push({ v, d })
      }
      near.sort((a, b) => a.d - b.d)
      near.slice(0, n).forEach(({ v }, i) => {
        v.__slot = i
        const { num, name, label } = info(v)
        draw(slots[i], num, name, label)
      })
    },
  }
}
