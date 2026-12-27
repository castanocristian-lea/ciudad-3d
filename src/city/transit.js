import * as THREE from 'three'

// Transportes Nacionales Govinda: colores de cada línea, cartel con el número y logo de la empresa.
// Lo usan los tranvías (y después colectivos, subtes y trenes).
export const LINE_COLORS = ['#d62828', '#1d6fb8', '#2a9d3c', '#f2a900', '#7b2cbf', '#e8590c', '#00a0a0', '#c2185b', '#6d4c41', '#3f51b5', '#8bc34a', '#ff7043', '#009688', '#9c27b0', '#607d8b', '#cddc39']
export const lineColor = (num) => (num ? LINE_COLORS[(num - 1) % LINE_COLORS.length] : '#b3141c')

const signCache = new Map()
// Cartel de destino: número de línea en naranja LED, con un cuadrito del color de la línea
export function lineSignTexture(num) {
  if (signCache.has(num)) return signCache.get(num)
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
  g.fillText(num ? String(num) : '·', 32, 34)
  g.fillStyle = '#ffa31a'
  g.font = 'bold 40px "Courier New", monospace'
  g.textAlign = 'left'
  g.fillText(num ? `LÍNEA ${num}` : 'GOVINDA', 68, 35)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  signCache.set(num, t)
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
