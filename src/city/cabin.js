import * as THREE from 'three'
import { createElement as h, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { mulberry32 } from './random'

// Interiores de tranvía y tren (28/12, "muy de la edición anterior"): cabina del conductor con parabrisas
// transparente (manejando desde adentro la caja de afuera de ese módulo no se dibuja), salón con asientos tapizados,
// caños, pasamanos, puertas, luces LED y pantalla de próxima parada, y pasajeros con el mismo cuerpo que la gente de
// la calle (torso, cabeza con pelo, brazos con manos, piernas dobladas al sentarse, zapatos).
// Coordenadas locales del módulo/coche: +z = adelante, +x = izquierda mirando adelante (como el resto).

const box = new THREE.BoxGeometry(1, 1, 1)
const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 12)

// Tapizado tipo "moquette": fondo + figuritas de colores
function fabricTex(base, dots) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  g.fillStyle = base
  g.fillRect(0, 0, 128, 128)
  const R = mulberry32(base.length * 977 + dots.length)
  for (let i = 0; i < 260; i++) {
    g.fillStyle = dots[i % dots.length]
    const x = R() * 128
    const y = R() * 128
    if (i % 3) g.fillRect(x, y, 3 + R() * 5, 2)
    else {
      g.beginPath()
      g.arc(x, y, 1.6, 0, 7)
      g.fill()
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(2, 2)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
// Piso de goma antideslizante (granulado)
function floorTex(base) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  g.fillStyle = base
  g.fillRect(0, 0, 128, 128)
  const R = mulberry32(17)
  for (let i = 0; i < 900; i++) {
    const v = 40 + R() * 70
    g.fillStyle = `rgba(${v},${v},${v + 6},0.5)`
    g.fillRect(R() * 128, R() * 128, 1.5, 1.5)
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(3, 12)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

let MATS = null
function mats() {
  if (MATS) return MATS
  const S = (o) => new THREE.MeshStandardMaterial({ roughness: 0.7, ...o })
  MATS = {
    floorTram: S({ map: floorTex('#3b3e42'), roughness: 0.95 }),
    floorTrain: S({ map: floorTex('#4b4842'), roughness: 0.95 }),
    wall: S({ color: '#e6e6e1', roughness: 0.45 }),
    wallDark: S({ color: '#9aa0a6', roughness: 0.5 }),
    ceil: S({ color: '#f2f2ef', roughness: 0.55 }),
    frame: S({ color: '#2a2d31', roughness: 0.6 }),
    rubber: S({ color: '#141516', roughness: 0.95 }),
    pole: S({ color: '#e8b91c', roughness: 0.3, metalness: 0.5 }),
    steel: S({ color: '#c3c8cd', roughness: 0.22, metalness: 0.85 }),
    seatTram: S({ map: fabricTex('#24324f', ['#c9353f', '#e3b341', '#5b78b5', '#d8d8d8']), roughness: 0.95 }),
    seatTrain: S({ map: fabricTex('#2c3f66', ['#7fa0d6', '#1b2440', '#c8c8c8']), roughness: 0.95 }),
    shell: S({ color: '#b8bcc2', roughness: 0.5 }),
    head: S({ color: '#e9e6df', roughness: 0.8 }),
    table: S({ color: '#6b5844', roughness: 0.5 }),
    led: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff7ea', emissiveIntensity: 1.6 }),
    red: S({ color: '#c62828', emissive: '#7a0000', emissiveIntensity: 0.4 }),
    green: S({ color: '#2e9e4a', emissive: '#0c5a20', emissiveIntensity: 0.6 }),
    screen: S({ color: '#0d1620', emissive: '#2a6ea8', emissiveIntensity: 0.55, roughness: 0.25 }),
    dash: S({ color: '#33363b', roughness: 0.65 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#d7ecf4', transparent: true, opacity: 0.1, roughness: 0.04, metalness: 0, depthWrite: false, side: THREE.DoubleSide }),
    shade: new THREE.MeshStandardMaterial({ color: '#1d2a33', transparent: true, opacity: 0.55, depthWrite: false }),
    yellow: S({ color: '#f2c318', roughness: 0.5 }),
    carpet: S({ color: '#3a3550', roughness: 1 }),
    bag1: S({ color: '#2b2f3a', roughness: 0.6 }),
    bag2: S({ color: '#8a2d3b', roughness: 0.6 }),
    bag3: S({ color: '#4a6a8a', roughness: 0.6 }),
  }
  return MATS
}

// ---------- Pasajeros ----------
const COATS = ['#2b2f3a', '#3b5a7a', '#8a4b6b', '#5e3a24', '#6b1420', '#2f4f3a', '#c9a24a', '#e8e2d6', '#1c1c1c', '#7a5a8a', '#b03a2e', '#4a6a8a', '#d9d4c7', '#3f6b8f']
const PANTS = ['#1f2a33', '#2b2f3a', '#3a3a3a', '#5a4a3a', '#1c1c1c', '#2f3b55', '#6b6358']
const SKIN = ['#f1c9a5', '#e0b48f', '#c68a5e', '#8d5a3b', '#f6d5b8', '#d9a47c', '#5e3a26']
const HAIR = ['#1b1512', '#2e2119', '#4a3222', '#6b4a2e', '#a07a4a', '#d8c08a', '#8a8580', '#c9c5bf', '#7a2e1a']
const SHOES = ['#1c1c1c', '#2b2420', '#4a3426', '#e8e6e0', '#3a3f48', '#6b2a20']
const BAGS = ['#1c1c1c', '#5e3a24', '#8a2d3b', '#2f3b55']

let PG = null
function paxGeos() {
  if (PG) return PG
  const prof = [[0.001, 0], [0.165, 0.0], [0.172, 0.09], [0.152, 0.24], [0.168, 0.38], [0.19, 0.5], [0.185, 0.56], [0.12, 0.6], [0.05, 0.62], [0.001, 0.625]]
  const body = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 16).scale(1, 1, 0.62)
  const skull = new THREE.SphereGeometry(1, 16, 12).scale(0.092, 0.115, 0.105)
  const neck = new THREE.CylinderGeometry(0.048, 0.055, 0.14, 8).translate(0, -0.13, -0.005)
  const nose = new THREE.ConeGeometry(0.016, 0.045, 6).rotateX(-0.35).translate(0, -0.028, 0.1)
  const eyes = [-1, 1].map((s) => new THREE.SphereGeometry(1, 6, 5).scale(0.013, 0.009, 0.006).translate(s * 0.034, 0.012, 0.094).toNonIndexed())
  const ears = [-1, 1].map((s) => new THREE.SphereGeometry(1, 6, 5).scale(0.014, 0.03, 0.02).translate(s * 0.09, -0.005, 0).toNonIndexed())
  const head = mergeGeometries([skull.toNonIndexed(), neck.toNonIndexed(), nose.toNonIndexed(), ...ears])
  const eye = mergeGeometries(eyes)
  const hair = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56).rotateX(-0.42).scale(0.1, 0.122, 0.114).translate(0, 0.02, -0.016)
  // Pierna parada (cadera → tobillo), muslo y pantorrilla para sentarse, zapato al final de cada una
  const leg = new THREE.CylinderGeometry(0.078, 0.05, 0.86, 9).translate(0, -0.43, 0)
  const thigh = new THREE.CylinderGeometry(0.08, 0.064, 0.44, 9).translate(0, -0.22, 0)
  const shin = new THREE.CylinderGeometry(0.06, 0.047, 0.44, 9).translate(0, -0.22, 0)
  const shoeS = new THREE.BoxGeometry(0.105, 0.075, 0.27).translate(0, -0.86, 0.05)
  const shoeK = new THREE.BoxGeometry(0.105, 0.075, 0.27).translate(0, -0.46, 0.05)
  // Brazo en dos partes (hombro → codo, codo → mano) para doblarlo
  const upper = new THREE.CylinderGeometry(0.052, 0.046, 0.3, 8).translate(0, -0.15, 0)
  const fore = new THREE.CylinderGeometry(0.046, 0.04, 0.28, 8).translate(0, -0.14, 0)
  const hand = new THREE.SphereGeometry(1, 8, 6).scale(0.04, 0.065, 0.03).translate(0, -0.32, 0)
  const phone = new THREE.BoxGeometry(0.075, 0.14, 0.012)
  const bag = new THREE.BoxGeometry(0.32, 0.26, 0.12)
  PG = { body, head, eye, hair, leg, thigh, shin, shoeS, shoeK, upper, fore, hand, phone, bag }
  return PG
}

// Arma las matrices de cada parte. p = { x, y (piso), z, ry, pose: 'sit' | 'stand', seat (altura del asiento),
// hold (altura del pasamanos, parado), phone, seed }
function buildPax(list) {
  const out = {}
  const push = (k, m, c) => (out[k] ||= []).push([m.clone(), c])
  const o = new THREE.Object3D()
  const root = new THREE.Object3D()
  const node = (parent, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const n = new THREE.Object3D()
    n.position.set(x, y, z)
    n.rotation.set(rx, ry, rz, 'YXZ')
    parent.add(n)
    return n
  }
  const mat = (n, sx = 1, sy = 1, sz = 1) => {
    n.updateWorldMatrix(true, false)
    o.matrix.copy(n.matrixWorld).multiply(new THREE.Matrix4().makeScale(sx, sy, sz))
    return o.matrix
  }
  list.forEach((p, i) => {
    const R = mulberry32((p.seed ?? i) * 7919 + 13)
    const s = 0.92 + R() * 0.12
    const wide = 0.95 + R() * 0.2
    const coat = COATS[Math.floor(R() * COATS.length)]
    const pants = PANTS[Math.floor(R() * PANTS.length)]
    const skin = SKIN[Math.floor(R() * SKIN.length)]
    const hairC = HAIR[Math.floor(R() * HAIR.length)]
    const shoe = SHOES[Math.floor(R() * SHOES.length)]
    const bald = R() < 0.08
    const long = R() < 0.35
    const look = p.phone ? 0.42 : (R() - 0.5) * 0.25
    const turn = p.phone ? 0 : (R() - 0.5) * 0.9
    while (root.children.length) root.remove(root.children[0])
    const base = node(root, p.x, p.y, p.z, 0, p.ry || 0)
    const sit = p.pose === 'sit'
    const hipY = sit ? p.seat - p.y + 0.05 : 0.9 * s
    const hip = node(base, 0, hipY, sit ? -0.02 : 0, sit ? -0.08 : 0)
    push('body', mat(hip, s * wide, s, s), coat)
    const head = node(hip, 0, 0.765 * s, 0.01, look, turn)
    push('head', mat(head, s, s, s), skin)
    push('eye', mat(head, s, s, s), '#1a1410')
    if (!bald) push('hair', mat(head, s * (long ? 1.06 : 1), s * (long ? 1.1 : 1), s * (long ? 1.12 : 1)), hairC)
    for (const sd of [-1, 1]) {
      if (sit) {
        // Muslo hacia adelante, pantorrilla hacia abajo (piernas un poco abiertas)
        const th = node(hip, sd * 0.09 * s, 0.02, 0, -Math.PI / 2 + 0.08, sd * 0.06)
        push('thigh', mat(th, s, s, s), pants)
        const kn = node(th, 0, -0.44 * s, 0, Math.PI / 2 - 0.08 + (R() - 0.5) * 0.3)
        push('shin', mat(kn, s, s, s), pants)
        push('shoeK', mat(kn, s, s, s), shoe)
      } else {
        const lg = node(hip, sd * 0.09 * s, 0.02, 0, sd * 0.04)
        push('leg', mat(lg, s, s, s), pants)
        push('shoeS', mat(lg, s, s, s), shoe)
      }
      // Brazos: sentado sobre las piernas (o con el celular), parado uno arriba en el pasamanos
      const sh = node(hip, sd * 0.2 * s * wide, 0.57 * s, 0)
      let a1, a2
      if (!sit && p.hold && sd === (p.holdSide || 1)) {
        const up = Math.max(0.4, p.hold - p.y - (hipY + 0.57 * s))
        const ang = Math.PI - Math.min(0.5, Math.max(0.05, 0.6 - up))
        a1 = node(sh, 0, 0, 0, 0, 0, sd * ang)
        a2 = node(a1, 0, -0.3 * s, 0, 0, 0, sd * -0.2)
      } else if (p.phone) {
        a1 = node(sh, 0, 0, 0, -0.35, 0, sd * -0.12)
        a2 = node(a1, 0, -0.3 * s, 0, -1.35 + sd * 0.05, 0, sd * 0.25)
      } else if (sit) {
        // Codo al costado y antebrazo sobre el muslo
        a1 = node(sh, 0, 0, 0, -0.18, 0, sd * 0.12)
        a2 = node(a1, 0, -0.3 * s, 0, -1.2, 0, sd * -0.22)
      } else {
        a1 = node(sh, 0, 0, 0, (R() - 0.5) * 0.2, 0, sd * 0.08)
        a2 = node(a1, 0, -0.3 * s, 0, -0.15)
      }
      push('upper', mat(a1, s, s, s), coat)
      push('fore', mat(a2, s, s, s), R() < 0.25 ? skin : coat)
      push('hand', mat(a2, s, s, s), skin)
      if (p.phone && sd === 1) {
        const ph = node(a2, -0.06, -0.34 * s, 0.03, 0.6)
        push('phone', mat(ph), '#111317')
      }
    }
    if (!sit && R() < 0.3) {
      const bg = node(hip, -0.26 * s, 0.05, 0)
      push('bag', mat(bg, 1, 1, 1), BAGS[Math.floor(R() * BAGS.length)])
    }
  })
  return out
}

function Passengers({ list }) {
  const G = paxGeos()
  const parts = useMemo(() => buildPax(list), [list])
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 }), [])
  return Object.entries(parts).map(([k, arr]) => h(PaxPart, { key: k, geo: G[k], mat, arr }))
}
function PaxPart({ geo, mat, arr }) {
  const ref = useRef(null)
  const col = useMemo(() => new THREE.Color(), [])
  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    arr.forEach(([mx, c], i) => {
      m.setMatrixAt(i, mx)
      m.setColorAt(i, col.set(c))
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
  }, [arr, col])
  return h('instancedMesh', { ref, args: [geo, mat, arr.length], frustumCulled: false, raycast: () => null })
}

// ---------- Piezas ----------
// [mat, x, y, z, w, h, d, rx?, geo?]
// Hojas de las puertas (ex.slide): se corren con door() (0…1, el vehículo abre las puertas en cada parada; 30/12
// "desde adentro no se abren las puertas para bajar"); la junta del medio (ex.closed) se esconde abierta
function Pieces({ list, door }) {
  const M = mats()
  const refs = useRef([])
  useFrame(() => {
    if (!door) return
    list.forEach((e, i) => {
      const ex = e[9]
      const o = refs.current[i]
      if (!ex || !o) return
      // (cada costado: door(lado) da 0 en el que no es el del andén)
      const dv = door(Math.sign(e[1])) || 0
      if (ex.slide) o.position.z = e[3] + ex.slide * ex.amt * dv
      if (ex.closed) o.visible = dv < 0.05
    })
  })
  return list.map(([m, x, y, z, w, hh, d, rx = 0, g, ex], i) =>
    h('mesh', { key: i, ref: ex ? (o) => { refs.current[i] = o } : undefined, geometry: g === 'cyl' ? cyl : box, material: M[m], position: [x, y, z], rotation: [rx, 0, 0], scale: [w, hh, d], raycast: () => null, renderOrder: m === 'glass' || m === 'shade' ? 2 : 0 }),
  )
}

// Pantalla de próxima parada (texto naranja sobre negro), se actualiza cuando cambia
function StopScreen({ position, rotation, width = 1.1, text }) {
  const { tex, ctx, canvas } = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 96
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    return { tex, ctx: canvas.getContext('2d'), canvas }
  }, [])
  const last = useRef(null)
  useFrame(() => {
    const t = text() || ''
    if (t === last.current) return
    last.current = t
    ctx.fillStyle = '#050505'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#ffae2b'
    ctx.font = 'bold 30px monospace'
    ctx.fillText(t ? 'Próxima:' : 'Bienvenidos', 14, 38)
    ctx.font = 'bold 34px monospace'
    ctx.fillText(t.slice(0, 26), 14, 80)
    tex.needsUpdate = true
  })
  return h('mesh', { position, rotation, raycast: () => null }, h('planeGeometry', { args: [width, width * (96 / 512)] }), h('meshBasicMaterial', { map: tex, toneMapped: false }))
}

// Afiche/cartel del interior (publicidad, avisos): canvas dibujado una vez
function Poster({ position, rotation, w, h: hh, bg, fg, lines }) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = Math.round((256 * hh) / w)
    const x = c.getContext('2d')
    x.fillStyle = bg
    x.fillRect(0, 0, c.width, c.height)
    x.fillStyle = fg
    x.textAlign = 'center'
    const n = lines.length
    lines.forEach((t, i) => {
      const big = i === 0
      x.font = `bold ${big ? 30 : 20}px sans-serif`
      x.fillText(t, c.width / 2, ((i + 1) * c.height) / (n + 1) + (big ? 8 : 6), c.width - 16)
    })
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [w, hh, bg, fg, lines])
  return h('mesh', { position, rotation, raycast: () => null }, h('planeGeometry', { args: [w, hh] }), h('meshStandardMaterial', { map: tex, roughness: 0.6 }))
}
const ADS = [
  { bg: '#74acdf', fg: '#ffffff', lines: ['MALÁ ARGENTA', 'Empanadas argentinas', '6 = precio de 4 · sábados'] },
  { bg: '#1d1d1f', fg: '#ffffff', lines: ['SHOPPING GOVINDA', '120 locales · cines', 'Patio de comidas'] },
  { bg: '#c62828', fg: '#ffffff', lines: ['GOVINDA MOTORS', 'Tu 0 km', 'financiado'] },
  { bg: '#f2c318', fg: '#1d1d1f', lines: ['TNG', 'Validá tu boleto', 'al subir'] },
  { bg: '#2e7d32', fg: '#ffffff', lines: ['PLAZA PRAGA', 'Mercado de los sábados', '10 a 18 h'] },
  { bg: '#ffffff', fg: '#1d5c96', lines: ['Cediendo el asiento', 'ayudás a quien', 'más lo necesita'] },
]

// ---------- Pasajero que camina adentro (29/12) ----------
// parts.walk = { F, aisle (medio pasillo), end (±z), doors [[z0, z1]], doorW (medio ancho del vestíbulo), seats
// [{x, z, y (ojos), face (0 = mirando adelante, π = atrás), taken}] }. R = { seat | null, x, z, yaw, look, act }.
// Sentado: ← → mira, W/↑ se levanta. Parado: W/S camina, A/D o ← → gira; Enter/E se sienta en el asiento libre
// más cercano o, en una puerta con el vehículo detenido, baja.
export function riderStart(parts, eye) {
  const S = parts.walk.seats
  let best = 0
  S.forEach((s, i) => {
    if (s.taken) return
    if (Math.hypot(s.x - eye.x, s.z - eye.z) < Math.hypot(S[best].x - eye.x, S[best].z - eye.z) || S[best].taken) best = i
  })
  return { seat: best, x: 0, z: 0, yaw: 0, look: 0, act: false, hint: '' }
}
export function riderStep(R, parts, K, k, stopped) {
  const W = parts.walk
  const act = R.act
  R.act = false
  const left = K.has('ArrowLeft') || K.has('KeyA')
  const right = K.has('ArrowRight') || K.has('KeyD')
  const fwd = K.has('ArrowUp') || K.has('KeyW')
  const back = K.has('ArrowDown') || K.has('KeyS')
  if (R.seat != null) {
    const s = W.seats[R.seat]
    if (left) R.look = Math.min(1.9, R.look + 1.4 * k)
    if (right) R.look = Math.max(-1.9, R.look - 1.4 * k)
    if (fwd && !R.hold) {
      // Se levanta: queda en el pasillo junto al asiento, mirando hacia donde miraba
      R.seat = null
      R.x = 0
      R.z = s.z
      R.yaw = s.face + R.look
      R.hold = true
    }
    if (!fwd) R.hold = false
    R.hint = 'W / ↑ levantarte y caminar · ← → mirar'
    return { x: s.x, y: s.y, z: s.z - (s.face ? -0.1 : 0.1), yaw: s.face + R.look }
  }
  if (!fwd) R.hold = false
  if (left) R.yaw += 1.8 * k
  if (right) R.yaw -= 1.8 * k
  const inDoor = (z) => W.doors.some(([a, b]) => z > a - 0.15 && z < b + 0.15)
  const ok = (x, z) => Math.abs(z) < W.end && (Math.abs(x) < W.aisle || (inDoor(z) && Math.abs(x) < W.doorW))
  const mv = (fwd && !R.hold ? 1.3 : 0) - (back ? 1 : 0)
  if (mv) {
    const nx = R.x + Math.sin(R.yaw) * mv * k
    const nz = R.z + Math.cos(R.yaw) * mv * k
    if (ok(nx, nz)) (R.x = nx), (R.z = nz)
    else if (ok(R.x, nz)) R.z = nz
    else if (ok(nx, R.z)) R.x = nx
  }
  let near = -1
  W.seats.forEach((s, i) => {
    if (s.taken) return
    const d = Math.hypot(s.x - R.x, s.z - R.z)
    if (d < 1.1 && (near < 0 || d < Math.hypot(W.seats[near].x - R.x, W.seats[near].z - R.z))) near = i
  })
  const door = inDoor(R.z)
  const mach = (W.machines || []).some((m) => Math.hypot(m.x - R.x, m.z - R.z) < 1.0)
  if (mach && R.buy) window.dispatchEvent(new CustomEvent('ciudad-boleto'))
  R.buy = false
  if (door && stopped) {
    R.hint = '⏎ Enter: bajar acá'
    if (act) return { exit: true }
  } else if (near >= 0) {
    R.hint = '⏎ Enter: sentarte'
    if (act) {
      R.seat = near
      R.look = 0
    }
  } else R.hint = door ? 'Esperá que pare para bajar' : 'W/S caminar · A/D girar · Enter sentarte o bajar'
  if (mach) R.hint = 'T: comprar boleto · ' + R.hint
  return { x: R.x, y: W.F + 1.62, z: R.z, yaw: R.yaw }
}

// ---------- Tranvía ----------
// Módulo de 9,4 m con piso bajo; puerta doble en z = −SEC/4 (como afuera)
export const TRAM_FLOOR = 0.45
export const TRAM_EYE = { x: 0.66, y: TRAM_FLOOR + 1.24, z: 0.72 }
export const TRAM_CAB_EYE = { x: 0, y: 2.02, z: 4.35 }

function tramShell(SEC, z0, z1, door) {
  const L = []
  const b = (...a) => L.push(a)
  const F = TRAM_FLOOR
  const zc = (z0 + z1) / 2
  const len = z1 - z0
  b('floorTram', 0, F - 0.04, zc, 2.36, 0.08, len)
  b('ceil', 0, 3.0, zc, 2.36, 0.06, len)
  for (const sx of [-1, 1]) {
    // Pared en tramos (sin la puerta): abajo de las ventanas, arriba, vidrio y parantes
    const runs = door ? [[z0, door[0]], [door[1], z1]] : [[z0, z1]]
    for (const [a, c] of runs) {
      if (c - a < 0.05) continue
      const m = (a + c) / 2
      b('shell', sx * 1.2, (F + 1.37) / 2, m, 0.05, 1.37 - F, c - a)
      b('wall', sx * 1.17, (F + 1.37) / 2 + 0.05, m, 0.02, 1.37 - F - 0.1, c - a)
      b('frame', sx * 1.18, 1.38, m, 0.07, 0.05, c - a)
      b('glass', sx * 1.2, 2.03, m, 0.02, 1.3, c - a)
      b('wall', sx * 1.17, 2.85, m, 0.05, 0.3, c - a)
      for (let z = a + 0.04; z <= c - 0.03; z += Math.max(0.6, (c - a) / Math.max(1, Math.round((c - a) / 1.55)))) b('frame', sx * 1.19, 2.03, z, 0.06, 1.32, 0.08)
      b('frame', sx * 1.19, 2.03, c - 0.04, 0.06, 1.32, 0.08)
      // Luz LED corrida a lo largo del techo
      b('led', sx * 0.72, 2.965, m, 0.14, 0.02, c - a - 0.2)
    }
    if (door) {
      const dz = (door[0] + door[1]) / 2
      const dw = door[1] - door[0]
      // Puerta doble: dos hojas de vidrio con marco, burlete al medio, botón verde de abrir
      for (const s of [-1, 1]) {
        b('frame', sx * 1.2, (F + 2.65) / 2, dz + s * dw * 0.25, 0.05, 2.65 - F, dw * 0.48, 0, undefined, { slide: s, amt: dw * 0.47 })
        b('glass', sx * 1.18, 1.75, dz + s * dw * 0.25, 0.03, 1.55, dw * 0.38, 0, undefined, { slide: s, amt: dw * 0.47 })
      }
      b('rubber', sx * 1.17, (F + 2.65) / 2, dz, 0.04, 2.65 - F, 0.04, 0, undefined, { closed: true })
      b('pole', sx * 1.16, (F + 2.65) / 2, door[0] + 0.03, 0.05, 2.65 - F, 0.05)
      b('pole', sx * 1.16, (F + 2.65) / 2, door[1] - 0.03, 0.05, 2.65 - F, 0.05)
      b('green', sx * 1.15, 1.25, door[1] + 0.12, 0.02, 0.09, 0.09)
      b('wall', sx * 1.17, 2.83, dz, 0.05, 0.34, dw)
      b('pole', sx * 0.95, 1.7, dz, 0.035, 2.5, 0.035, 0, 'cyl')
    }
  }
  return L
}

// seed cambia quién va sentado (en cada parada suben y bajan); mine = asiento del usuario (queda libre)
export function tramInteriorParts(SEC, seed = 0, mine = null) {
  const L = []
  const b = (...a) => L.push(a)
  const F = TRAM_FLOOR
  const H = SEC
  const door = [-SEC / 4 - 0.65, -SEC / 4 + 0.65]
  L.push(...tramShell(SEC, -H / 2, H / 2, door))
  // Asientos de a dos de cada lado mirando adelante (sobre las ruedas, en tarima)
  const rows = []
  for (let z = door[1] + 0.75; z < H / 2 - 0.4; z += 0.9) rows.push(z)
  for (let z = door[0] - 0.55; z > -H / 2 + 0.4; z -= 0.9) rows.push(z)
  const seats = []
  for (const z of rows)
    for (const sx of [-1, 1]) {
      const podium = Math.abs(z) < 1.4 ? 0.14 : 0
      if (podium) b('shell', sx * 0.68, F + podium / 2, z, 0.96, podium, 0.78)
      const sy = F + podium + 0.44
      b('steel', sx * 0.68, F + podium + 0.2, z, 0.06, 0.4, 0.06)
      b('seatTram', sx * 0.68, sy, z, 0.92, 0.1, 0.46)
      b('seatTram', sx * 0.68, sy + 0.36, z - 0.25, 0.92, 0.66, 0.07, -0.12)
      b('pole', sx * 0.68, sy + 0.72, z - 0.29, 0.86, 0.035, 0.035)
      b('frame', sx * 1.08, sy + 0.04, z, 0.12, 0.14, 0.4)
      seats.push({ sx, z, sy })
    }
  // Caños verticales en el pasillo y la puerta, pasamanos arriba con manijas
  for (const z of [door[0] - 0.2, door[1] + 0.2, 0.9, 2.9, -H / 2 + 0.6]) for (const sx of [-1, 1]) b('pole', sx * 0.24, 1.72, z, 0.035, 2.56, 0.035, 0, 'cyl')
  for (const sx of [-1, 1]) {
    b('pole', sx * 0.3, 2.4, 0, 0.032, 0.032, H - 0.4)
    for (let z = -H / 2 + 0.6; z < H / 2 - 0.3; z += 0.7) {
      b('frame', sx * 0.3, 2.3, z, 0.02, 0.18, 0.02)
      b('frame', sx * 0.3, 2.19, z, 0.1, 0.03, 0.03)
    }
  }
  // Botones rojos de parada en los caños
  for (const z of [0.9, 2.9]) for (const sx of [-1, 1]) b('red', sx * 0.24, 1.35, z + 0.03, 0.05, 0.07, 0.03)
  // Puntas: fuelle con paso al módulo vecino
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) b('wall', sx * 0.98, 1.75, (sz * H) / 2, 0.44, 2.6, 0.05)
    b('wall', 0, 2.82, (sz * H) / 2, 1.5, 0.36, 0.05)
    b('rubber', 0, F + 0.01, (sz * H) / 2, 1.5, 0.02, 0.3)
  }
  // Detalles (29/12): validadoras amarillas y borde amarillo en la puerta, matafuegos, cesto, cámara en el techo,
  // zona para sillas de ruedas con barra
  for (const sx of [-1, 1]) {
    b('yellow', sx * 0.85, F + 0.005, (door[0] + door[1]) / 2, 0.5, 0.01, door[1] - door[0])
    b('yellow', sx * 0.4, F + 1.1, door[1] + 0.32, 0.18, 0.3, 0.12)
    b('screen', sx * 0.4, F + 1.2, door[1] + 0.25, 0.12, 0.08, 0.01)
  }
  b('red', -1.05, F + 0.35, H / 2 - 0.35, 0.16, 0.5, 0.16, 0, 'cyl')
  b('frame', 1.02, F + 0.3, H / 2 - 0.35, 0.28, 0.6, 0.28)
  b('frame', 0, 2.93, -H / 2 + 0.5, 0.16, 0.1, 0.16, 0, 'cyl')
  b('steel', -1.02, F + 0.85, (door[0] + door[1]) / 2 - 1.5, 0.04, 0.04, 1.2)
  // Máquina de boletos junto a la puerta (mira al pasillo)
  b('yellow', 0.98, F + 0.8, door[1] + 0.3, 0.34, 1.6, 0.58)
  b('screen', 0.8, F + 1.25, door[1] + 0.3, 0.02, 0.3, 0.4)
  b('frame', 0.8, F + 0.85, door[1] + 0.3, 0.03, 0.12, 0.3)
  // Pasajeros: sentados (algunos con el celular) y dos o tres parados en la puerta. Asientos: dos lugares por
  // banco (x 0,45 y 0,9); los libres los puede usar el usuario
  const pax = []
  const spots = []
  let i = 0
  for (const st of seats) {
    i++
    const px = (i + seed) % 2 ? 0.45 : 0.9
    const user = mine ? Math.abs(st.sx * px - mine.x) < 0.2 && Math.abs(st.z - mine.z) < 0.2 : st.sx === 1 && Math.abs(st.z - TRAM_EYE.z - 0.13) < 0.3
    const busy = !user && (i * 37 + seed * 61) % 10 >= 4
    for (const ix of [0.45, 0.9]) spots.push({ x: st.sx * ix, z: st.z, y: st.sy + 0.8, face: 0, taken: busy && ix === px })
    if (!busy) continue
    pax.push({ x: st.sx * px, y: F, z: st.z + 0.04, ry: 0, pose: 'sit', seat: st.sy + 0.05, phone: i % 4 === 1, seed: i })
  }
  const dz = (door[0] + door[1]) / 2
  pax.push({ x: 0.15, y: F, z: dz - 0.4, ry: 2.6, pose: 'stand', hold: 2.4, holdSide: 1, seed: 91 })
  pax.push({ x: -0.55, y: F, z: dz + 0.3, ry: -1.2, pose: 'stand', phone: true, seed: 92 })
  pax.push({ x: 0.5, y: F, z: 2.3, ry: 3.0, pose: 'stand', hold: 2.4, holdSide: -1, seed: 93 })
  // Publicidad sobre las ventanas (franja de arriba), mirando adentro
  const posters = []
  let a = 0
  for (const sx of [-1, 1])
    for (const z of [-H / 2 + 1.2, 1.4, H / 2 - 1.2]) {
      const ad = ADS[a++ % ADS.length]
      posters.push({ position: [sx * 1.14, 2.84, z], rotation: [0, sx > 0 ? -Math.PI / 2 : Math.PI / 2, 0], w: 0.9, h: 0.26, ...ad })
    }
  return { list: L, pax, posters, walk: { F, aisle: 0.2, end: H / 2 - 0.35, doors: [door], doorW: 1.0, seats: spots, machines: [{ x: 0.55, z: door[1] + 0.3 }] } }
}

export function tramCabParts(SEC) {
  const L = []
  const b = (...a) => L.push(a)
  const F = TRAM_FLOOR
  const zF = SEC / 2
  const z0 = zF - 1.9
  // Salón detrás de la mampara (corto) y la cabina adelante
  L.push(...tramShell(SEC, -SEC / 2, z0, [-SEC / 4 - 0.65, -SEC / 4 + 0.65]))
  b('floorTram', 0, F - 0.04, (z0 + zF + 0.55) / 2, 2.36, 0.08, zF + 0.55 - z0)
  b('ceil', 0, 3.0, (z0 + zF + 0.4) / 2, 2.36, 0.06, zF + 0.4 - z0)
  for (const sx of [-1, 1]) {
    b('shell', sx * 1.2, (F + 1.37) / 2, (z0 + zF + 0.6) / 2, 0.05, 1.37 - F, zF + 0.6 - z0)
    b('glass', sx * 1.2, 2.03, (z0 + zF + 0.5) / 2, 0.02, 1.3, zF + 0.5 - z0)
    b('wall', sx * 1.17, 2.85, (z0 + zF + 0.4) / 2, 0.05, 0.3, zF + 0.4 - z0)
    b('frame', sx * 1.19, 2.03, z0 + 0.9, 0.06, 1.32, 0.08)
    // Parantes del parabrisas
    b('frame', sx * 1.1, 2.12, zF + 0.72, 0.12, 1.4, 0.1)
    // Espejo retrovisor (afuera)
    b('frame', sx * 1.38, 2.25, zF + 0.4, 0.3, 0.05, 0.05)
    b('frame', sx * 1.53, 2.15, zF + 0.4, 0.05, 0.3, 0.16)
  }
  // Mampara con puerta de vidrio detrás del conductor
  for (const sx of [-1, 1]) b('wall', sx * 0.85, 1.75, z0, 0.7, 2.6, 0.05)
  b('glass', 0, 1.75, z0, 1.0, 2.5, 0.03)
  // Frente: panel bajo, tablero inclinado, pantallas, botones y palanca
  b('shell', 0, (F + 1.3) / 2, zF + 0.62, 2.3, 1.3 - F, 0.08)
  b('dash', 0, 0.95, zF + 0.32, 2.2, 0.75, 0.55)
  b('dash', 0, 1.36, zF + 0.32, 2.2, 0.08, 0.66, 0.22)
  b('screen', -0.3, 1.43, zF + 0.3, 0.42, 0.01, 0.26, 0.22)
  b('screen', 0.32, 1.43, zF + 0.3, 0.42, 0.01, 0.26, 0.22)
  for (let k = 0; k < 6; k++) b(k % 3 ? 'green' : 'red', -0.85 + k * 0.08, 1.41, zF + 0.12, 0.04, 0.02, 0.04)
  b('frame', 0.62, 1.47, zF + 0.05, 0.05, 0.14, 0.05)
  b('steel', 0.62, 1.56, zF + 0.05, 0.08, 0.05, 0.08)
  b('frame', 0, 2.9, zF + 0.58, 2.2, 0.26, 0.2)
  b('shade', 0, 2.68, zF + 0.6, 1.9, 0.18, 0.02)
  // Parabrisas (vidrio de verdad, transparente) y limpiaparabrisas
  b('glass', 0, 2.12, zF + 0.78, 2.1, 1.38, 0.02, -Math.atan2(0.12, 1.45))
  b('frame', 0.2, 1.55, zF + 0.81, 0.8, 0.025, 0.02, 0, null)
  // Asiento del conductor
  b('frame', 0, F + 0.25, zF - 0.55, 0.12, 0.5, 0.12)
  b('seatTram', 0, F + 0.55, zF - 0.55, 0.55, 0.1, 0.5)
  b('seatTram', 0, F + 0.95, zF - 0.85, 0.55, 0.75, 0.1, -0.15)
  return { list: L, pax: [] }
}

// ---------- Tren ----------
export const TRAIN_FLOOR = 1.6
export const TRAIN_EYE = { x: -1.08, y: TRAIN_FLOOR + 1.2, z: -0.62 }
export const TRAIN_CAB_EYE = { x: 0, y: 3.3, z: 9.55 }

function trainShell(z0, z1, doors, opt = {}) {
  const L = []
  const b = (...a) => L.push(a)
  const F = TRAIN_FLOOR
  const zc = (z0 + z1) / 2
  const len = z1 - z0
  b('floorTrain', 0, F - 0.05, zc, 2.86, 0.1, len)
  b('ceil', 0, F + 2.45, zc, 2.7, 0.08, len)
  const wy0 = 2.73
  const wy1 = 3.51
  const runs = []
  let a = z0
  for (const [d0, d1] of doors) {
    if (d0 > a) runs.push([a, d0])
    a = d1
  }
  if (z1 > a) runs.push([a, z1])
  for (const sx of [-1, 1]) {
    for (const [p, q] of runs) {
      const m = (p + q) / 2
      b('wall', sx * 1.4, (F + wy0) / 2, m, 0.05, wy0 - F, q - p)
      b('frame', sx * 1.41, wy0, m, 0.08, 0.05, q - p)
      b('glass', sx * 1.43, (wy0 + wy1) / 2, m, 0.02, wy1 - wy0, q - p)
      b('wall', sx * 1.38, (wy1 + F + 2.45) / 2, m, 0.05, F + 2.45 - wy1, q - p)
      const n = Math.max(1, Math.round((q - p) / 2.3))
      for (let k = 0; k <= n; k++) b('frame', sx * 1.42, (wy0 + wy1) / 2, p + ((q - p) * k) / n, 0.06, wy1 - wy0 + 0.02, 0.12)
      // Portaequipajes de vidrio y caño (el subte no tiene)
      if (!opt.subte) {
        b('steel', sx * 1.18, F + 2.05, m, 0.03, 0.03, q - p)
        b('shade', sx * 1.22, F + 2.08, m, 0.42, 0.015, q - p)
      }
      b('led', sx * 0.8, F + 2.41, m, 0.16, 0.02, q - p - 0.2)
    }
    for (const [d0, d1] of doors) {
      const dz = (d0 + d1) / 2
      const dw = d1 - d0
      for (const s of [-1, 1]) {
        b('frame', sx * 1.42, F + 1.1, dz + s * dw * 0.25, 0.05, 2.2, dw * 0.48, 0, undefined, { slide: s, amt: dw * 0.47 })
        b('glass', sx * 1.4, F + 1.45, dz + s * dw * 0.25, 0.03, 0.95, dw * 0.36, 0, undefined, { slide: s, amt: dw * 0.47 })
      }
      b('rubber', sx * 1.39, F + 1.1, dz, 0.04, 2.2, 0.04, 0, undefined, { closed: true })
      b('wall', sx * 1.38, F + 2.33, dz, 0.05, 0.26, dw)
      b('green', sx * 1.36, F + 1.2, d1 + 0.12, 0.02, 0.1, 0.1)
      // Mamparas de vidrio entre el vestíbulo y el salón
      for (const e of [d0 - 0.25, d1 + 0.25]) {
        b('frame', sx * 1.0, F + 1.1, e, 0.7, 0.05, 0.05)
        b('glass', sx * 1.0, F + 1.6, e, 0.7, 1.2, 0.02)
      }
      b('pole', 0, F + 1.22, dz, 0.04, 2.45, 0.04, 0, 'cyl')
    }
  }
  return L
}

// Subte por dentro (30/12, realismo): bancos largos contra las paredes mirando al pasillo, caños amarillos verticales
// en las puertas y en las puntas de los bancos, barrales en el techo con manijas colgando, sin portaequipajes ni
// mesas; más gente parada. El usuario se sienta de costado mirando a la ventana de enfrente.
export const SUBTE_EYE = { x: -1.08, y: TRAIN_FLOOR + 1.2, z: -2.2 }
export function subteInteriorParts(SEC, seed = 0, mine = null) {
  const L = []
  const b = (...a) => L.push(a)
  const F = TRAIN_FLOOR
  const H = SEC - 0.4
  const doors = [[-SEC / 4 - 0.8, -SEC / 4 + 0.8], [SEC / 4 - 0.8, SEC / 4 + 0.8]]
  L.push(...trainShell(-H / 2, H / 2, doors, { subte: true }))
  const runs = []
  let a = -H / 2 + 0.3
  for (const [d0, d1] of doors) {
    runs.push([a, d0 - 0.25])
    a = d1 + 0.25
  }
  runs.push([a, H / 2 - 0.3])
  const seats = []
  for (const sx of [-1, 1]) {
    for (const [p, q] of runs) {
      const m = (p + q) / 2
      const len = q - p
      // Banco corrido: base de acero, asiento y respaldo tapizados, separadores cada 3 lugares
      b('steel', sx * 1.12, F + 0.2, m, 0.4, 0.4, len - 0.1)
      const n = Math.max(1, Math.floor(len / 0.5))
      // De a 3 lugares: almohadón y respaldo por tramo (la tela no se estira) con un separador entre tramos
      for (let k0 = 0; k0 < n; k0 += 3) {
        const k1 = Math.min(n, k0 + 3)
        const za = p + (len * k0) / n
        const zb = p + (len * k1) / n
        b('seatTrain', sx * 1.1, F + 0.46, (za + zb) / 2, 0.48, 0.1, zb - za - 0.04)
        b('seatTrain', sx * 1.32, F + 0.8, (za + zb) / 2, 0.08, 0.56, zb - za - 0.04)
        if (k0) b('frame', sx * 1.08, F + 0.66, za, 0.42, 0.3, 0.04)
      }
      for (let k = 0; k < n; k++) seats.push({ sx, z: p + (len * (k + 0.5)) / n })
      // Caño vertical amarillo en cada punta del banco
      for (const e of [p, q]) b('yellow', sx * 0.86, F + 1.2, e, 0.045, 2.4, 0.045, 0, 'cyl')
    }
    // Barral del techo con manijas colgando
    b('steel', sx * 0.72, F + 2.05, 0, 0.035, 0.035, H - 0.6)
    for (let z = -H / 2 + 0.6; z < H / 2 - 0.4; z += 0.55) {
      if (doors.some(([d0, d1]) => z > d0 && z < d1)) continue
      b('frame', sx * 0.72, F + 1.93, z, 0.012, 0.22, 0.012)
      b('yellow', sx * 0.72, F + 1.8, z, 0.03, 0.09, 0.11)
    }
  }
  // Caño en el medio de cada puerta (se agarra el que viaja parado)
  for (const [d0, d1] of doors) b('yellow', 0, F + 1.2, (d0 + d1) / 2, 0.05, 2.4, 0.05, 0, 'cyl')
  // Puntas con puerta de intercomunicación
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) b('wall', sx * 0.95, F + 1.2, (sz * H) / 2, 0.95, 2.4, 0.06)
    b('wall', 0, F + 2.25, (sz * H) / 2, 1.0, 0.4, 0.06)
    b('glass', 0, F + 1.05, (sz * H) / 2, 0.96, 2.0, 0.03)
  }
  for (const [d0, d1] of doors) for (const sx of [-1, 1]) b('yellow', sx * 1.15, F + 0.006, (d0 + d1) / 2, 0.45, 0.012, d1 - d0)
  b('red', 1.3, F + 0.32, doors[0][0] - 0.4, 0.15, 0.48, 0.15, 0, 'cyl')
  // Pasajeros: sentados de costado y bastantes parados en el pasillo y en las puertas
  const pax = []
  const spots = []
  let i = 0
  const me = mine || SUBTE_EYE
  for (const st of seats) {
    i++
    const x = st.sx * 1.06
    const face = st.sx < 0 ? Math.PI / 2 : -Math.PI / 2
    const user = Math.abs(x - me.x) < 0.2 && Math.abs(st.z - me.z) < 0.3
    const busy = !user && (i * 53 + seed * 37) % 10 >= 4
    spots.push({ x, z: st.z, y: F + 1.18, face, taken: busy })
    if (busy) pax.push({ x: x - st.sx * 0.05, y: F, z: st.z, ry: face, pose: 'sit', seat: F + 0.52, phone: i % 4 === 1, seed: i + 300 })
  }
  for (let k = 0; k < 9; k++) {
    if ((k * 7 + seed * 3) % 10 < 3) continue
    const dz = doors[k % 2]
    const z = k < 4 ? (dz[0] + dz[1]) / 2 + ((k % 3) - 1) * 0.5 : -H / 2 + 1.2 + ((k * 2.37) % (H - 2.4))
    const x = k < 4 ? (k % 2 ? 0.45 : -0.45) : ((k % 3) - 1) * 0.3
    pax.push({ x, y: F, z, ry: (k * 1.7) % 6.28, pose: 'stand', hold: F + 1.85, holdSide: k % 2 ? 1 : -1, phone: k % 3 === 0, seed: 400 + k })
  }
  const posters = []
  let ad = 0
  for (const [d0, d1] of doors)
    for (const e of [d0 - 0.4, d1 + 0.4]) posters.push({ position: [1.37, F + 2.05, e], rotation: [0, -Math.PI / 2, 0], w: 0.55, h: 0.32, ...ADS[ad++ % ADS.length] })
  return { list: L, pax, posters, walk: { F, aisle: 0.6, end: H / 2 - 0.35, doors, doorW: 1.25, seats: spots, machines: [] } }
}

export function trainInteriorParts(SEC, seed = 0, mine = null) {
  const L = []
  const b = (...a) => L.push(a)
  const F = TRAIN_FLOOR
  const H = SEC - 0.4
  const doors = [[-SEC / 4 - 0.75, -SEC / 4 + 0.75], [SEC / 4 - 0.75, SEC / 4 + 0.75]]
  L.push(...trainShell(-H / 2, H / 2, doors))
  // Asientos de a dos de cada lado: en el medio un "box" de 4 con mesa (donde va el usuario), el resto mirando
  // hacia el centro del coche
  const seats = []
  const seat = (sx, z, face) => {
    const x = sx * 0.88
    b('steel', x, F + 0.22, z, 0.08, 0.44, 0.08)
    b('seatTrain', x, F + 0.48, z, 0.98, 0.12, 0.5)
    b('seatTrain', x, F + 0.9, z - face * 0.27, 0.98, 0.78, 0.1, face * -0.1)
    b('head', x, F + 1.36, z - face * 0.3, 0.86, 0.16, 0.12, face * -0.1)
    b('frame', sx * 0.4, F + 0.62, z, 0.06, 0.14, 0.44)
    seats.push({ sx, z, face })
  }
  for (const sx of [-1, 1]) {
    seat(sx, -0.6, 1)
    seat(sx, 0.6, -1)
    b('table', sx * 1.12, F + 0.74, 0, 0.5, 0.04, 0.62)
    b('frame', sx * 1.32, F + 0.37, 0, 0.06, 0.74, 0.06)
    for (const z of [-1.6, -2.5, -3.4]) seat(sx, z, 1)
    for (const z of [1.6, 2.5, 3.4]) seat(sx, z, -1)
    for (const z of [6.6, 7.5, 8.4, 9.2]) seat(sx, z, -1)
    for (const z of [-6.6, -7.5, -8.4, -9.2]) seat(sx, z, 1)
  }
  // Puntas con puerta de intercomunicación
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) b('wall', sx * 0.95, F + 1.2, (sz * H) / 2, 0.95, 2.4, 0.06)
    b('wall', 0, F + 2.25, (sz * H) / 2, 1.0, 0.4, 0.06)
    b('glass', 0, F + 1.05, (sz * H) / 2, 0.96, 2.0, 0.03)
    b('frame', 0, F + 1.05, (sz * H) / 2 - sz * 0.03, 0.04, 0.5, 0.02)
  }
  // Detalles (29/12): alfombra en el pasillo, borde amarillo en las puertas, valijas y bolsos en el portaequipajes,
  // matafuegos, cestos, baño en una punta con su cartel
  b('carpet', 0, F + 0.004, 0, 0.7, 0.01, H - 0.6)
  for (const [d0, d1] of doors) for (const sx of [-1, 1]) b('yellow', sx * 1.15, F + 0.006, (d0 + d1) / 2, 0.45, 0.012, d1 - d0)
  for (let z = -H / 2 + 1.5, j = 0; z < H / 2 - 1; z += 2.1, j++) {
    if (doors.some(([d0, d1]) => z > d0 - 0.6 && z < d1 + 0.6) || j % 3 === 2) continue
    const sx = j % 2 ? 1 : -1
    b(['bag1', 'bag2', 'bag3'][j % 3], sx * 1.2, F + 2.24, z, 0.36, 0.28 + (j % 2) * 0.1, 0.55)
  }
  for (const [d0] of doors) {
    b('red', 1.3, F + 0.32, d0 - 0.4, 0.15, 0.48, 0.15, 0, 'cyl')
    b('frame', -1.25, F + 0.32, d0 - 0.4, 0.26, 0.6, 0.26)
  }
  b('wallDark', 0.95, F + 1.2, H / 2 - 0.7, 0.9, 2.4, 1.2)
  // Máquina de boletos en la otra punta del coche (mira al pasillo)
  b('yellow', -0.95, F + 0.8, -H / 2 + 0.28, 0.62, 1.6, 0.34)
  b('screen', -0.95, F + 1.25, -H / 2 + 0.46, 0.4, 0.3, 0.02)
  b('frame', 0.47, F + 1.05, H / 2 - 0.7, 0.04, 2.0, 0.85)
  // Pasajeros (los lugares libres los puede usar el usuario)
  const pax = []
  const spots = []
  let i = 0
  for (const st of seats) {
    for (const ix of [0.62, 1.12]) {
      i++
      const x = st.sx * ix
      const me = mine || TRAIN_EYE
      const user = Math.abs(x - me.x) < 0.2 && Math.abs(st.z - me.z) < 0.2
      const busy = !user && (i * 53 + seed * 37) % 10 >= 4
      spots.push({ x, z: st.z, y: F + 1.2, face: st.face > 0 ? 0 : Math.PI, taken: busy })
      if (!busy) continue
      pax.push({ x, y: F, z: st.z + st.face * 0.05, ry: st.face > 0 ? 0 : Math.PI, pose: 'sit', seat: F + 0.55, phone: i % 5 === 2, seed: i + 300 })
    }
  }
  pax.push({ x: 0.2, y: F, z: SEC / 4 + 0.2, ry: -2.2, pose: 'stand', hold: F + 2.0, holdSide: -1, seed: 401 })
  pax.push({ x: -0.3, y: F, z: -SEC / 4 - 0.1, ry: 0.9, pose: 'stand', phone: true, seed: 402 })
  const posters = [{ position: [0.95, F + 2.0, H / 2 - 1.32], rotation: [0, Math.PI, 0], w: 0.5, h: 0.3, bg: '#1d5c96', fg: '#ffffff', lines: ['WC', '♿ libre'] }]
  let a = 0
  for (const [d0, d1] of doors)
    for (const e of [d0 - 0.28, d1 + 0.28]) {
      const ad = ADS[a++ % ADS.length]
      posters.push({ position: [-1.0, F + 1.65, e + (e < d0 ? -0.02 : 0.02)], rotation: [0, e < d0 ? Math.PI : 0, 0], w: 0.6, h: 0.42, ...ad })
    }
  return { list: L, pax, posters, walk: { F, aisle: 0.36, end: H / 2 - 0.35, doors, doorW: 1.25, seats: spots, machines: [{ x: -0.5, z: -H / 2 + 0.6 }] } }
}

export function trainCabParts(SEC) {
  const L = []
  const b = (...a) => L.push(a)
  const F = TRAIN_FLOOR
  const zF = SEC / 2
  const z0 = zF - 2.3
  // Coche detrás de la mampara (asientos y paredes, se ven por la puerta) y la cabina adelante
  L.push(...trainShell(-SEC / 2 + 0.2, z0, [[-SEC / 4 - 0.75, -SEC / 4 + 0.75], [SEC / 4 - 0.75, SEC / 4 + 0.75]]))
  b('floorTrain', 0, F - 0.05, (z0 + zF + 1.3) / 2, 2.86, 0.1, zF + 1.3 - z0)
  b('ceil', 0, 4.02, (z0 + zF + 0.5) / 2, 2.8, 0.08, zF + 0.5 - z0)
  for (const sx of [-1, 1]) {
    b('shell', sx * 1.42, (F + 2.7) / 2, (z0 + zF + 1.2) / 2, 0.05, 2.7 - F, zF + 1.2 - z0)
    b('glass', sx * 1.43, 3.12, (z0 + zF + 0.6) / 2, 0.02, 0.8, zF + 0.6 - z0)
    b('wall', sx * 1.4, 3.78, (z0 + zF + 0.5) / 2, 0.05, 0.52, zF + 0.5 - z0)
    b('frame', sx * 1.42, 3.12, z0 + 1.0, 0.06, 0.82, 0.1)
    // Parantes del parabrisas (siguen la inclinación)
    b('frame', sx * 1.3, 3.2, zF + 1.12, 0.14, 2.06, 0.12, -Math.atan2(1.0, 1.8))
    b('frame', sx * 1.62, 3.0, zF + 0.9, 0.05, 0.36, 0.2)
  }
  for (const sx of [-1, 1]) b('wall', sx * 0.95, 2.8, z0, 0.95, 2.4, 0.06)
  b('glass', 0, 2.8, z0, 1.0, 2.4, 0.03)
  // Pupitre: cuerpo hasta el parabrisas, tapa inclinada, pantallas, botonera y manipulador
  b('shell', 0, (F + 2.3) / 2, zF + 1.4, 2.7, 2.3 - F, 0.1)
  b('dash', 0, 2.05, zF + 0.9, 2.6, 0.9, 0.8)
  b('dash', 0, 2.55, zF + 0.95, 2.6, 0.08, 0.95, 0.3)
  for (const sx of [-0.55, 0, 0.55]) b('screen', sx, 2.63, zF + 0.9, 0.46, 0.01, 0.3, 0.3)
  for (let k = 0; k < 8; k++) b(k % 3 ? 'green' : 'red', -0.9 + k * 0.1, 2.6, zF + 0.55, 0.05, 0.03, 0.05)
  b('frame', -0.7, 2.68, zF + 0.5, 0.06, 0.18, 0.06)
  b('steel', -0.7, 2.79, zF + 0.5, 0.1, 0.06, 0.1)
  b('shade', 0, 3.95, zF + 0.55, 2.4, 0.03, 0.5)
  // Parabrisas transparente y limpiaparabrisas
  b('glass', 0, 3.2, zF + 1.12, 2.5, 2.06, 0.02, -Math.atan2(1.0, 1.8))
  b('frame', 0.35, 2.55, zF + 1.48, 1.0, 0.03, 0.02)
  // Butaca del maquinista
  b('frame', 0, F + 0.3, zF - 0.5, 0.14, 0.6, 0.14)
  b('seatTrain', 0, F + 0.65, zF - 0.5, 0.6, 0.12, 0.55)
  b('seatTrain', 0, F + 1.1, zF - 0.82, 0.6, 0.85, 0.12, -0.15)
  return { list: L, pax: [] }
}

// Grupo listo para poner en un módulo/coche (lo mueve quien lo usa con ref). parts = { list, pax }; text() =
// próxima parada para las pantallas
export function RailRoom({ ref, parts, light, screens = [], text, door, children }) {
  return h(
    'group',
    { ref, visible: false },
    h(Pieces, { list: parts.list, door }),
    h(Passengers, { list: parts.pax }),
    ...(parts.posters || []).map((p, i) => h(Poster, { key: 'p' + i, ...p })),
    ...screens.map((s, i) => h(StopScreen, { key: 's' + i, ...s, text })),
    light && h('pointLight', { position: light, intensity: 3.5, distance: 12, decay: 1.6, color: '#fff4e4' }),
    children,
  )
}
