import * as THREE from 'three'
import { cityUniforms } from './materials'

// Banderas de países dibujadas en un canvas (300×200) para los mástiles (place 'mastil', variante = país).
// La lista con nombres está en constants (VARIANTS.mastil); acá solo el dibujo de cada una.
const W = 300
const H = 200

const hs = (g, cols, weights) => {
  const tot = (weights || cols.map(() => 1)).reduce((a, b) => a + b, 0)
  let y = 0
  cols.forEach((c, i) => {
    const h = (H * (weights ? weights[i] : 1)) / tot
    g.fillStyle = c
    g.fillRect(0, Math.floor(y), W, Math.ceil(h) + 1)
    y += h
  })
}
const vs = (g, cols, weights) => {
  const tot = (weights || cols.map(() => 1)).reduce((a, b) => a + b, 0)
  let x = 0
  cols.forEach((c, i) => {
    const w = (W * (weights ? weights[i] : 1)) / tot
    g.fillStyle = c
    g.fillRect(Math.floor(x), 0, Math.ceil(w) + 1, H)
    x += w
  })
}
const star = (g, cx, cy, r, c, n = 5, k = 0.38, rot = -Math.PI / 2) => {
  g.fillStyle = c
  g.beginPath()
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i * Math.PI) / n
    const rr = i % 2 ? r * k : r
    g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr)
  }
  g.closePath()
  g.fill()
}
const circle = (g, cx, cy, r, c) => {
  g.fillStyle = c
  g.beginPath()
  g.arc(cx, cy, r, 0, Math.PI * 2)
  g.fill()
}
const sun = (g, cx, cy, r, c) => {
  star(g, cx, cy, r * 1.9, c, 16, 0.55)
  circle(g, cx, cy, r, c)
  circle(g, cx, cy, r * 0.82, shadeHex(c))
  circle(g, cx, cy, r * 0.7, c)
}
const shadeHex = (c) => (c === '#f6b40e' ? '#e0a000' : c)
const nordic = (g, bg, cross, inner) => {
  g.fillStyle = bg
  g.fillRect(0, 0, W, H)
  const cx = W * 0.36
  const t = inner ? 50 : 36
  g.fillStyle = cross
  g.fillRect(cx - t / 2, 0, t, H)
  g.fillRect(0, H / 2 - t / 2, W, t)
  if (inner) {
    g.fillStyle = inner
    g.fillRect(cx - 12, 0, 24, H)
    g.fillRect(0, H / 2 - 12, W, 24)
  }
}
const poly = (g, pts, c) => {
  g.fillStyle = c
  g.beginPath()
  pts.forEach(([x, y]) => g.lineTo(x, y))
  g.closePath()
  g.fill()
}

const DRAW = {
  ar: (g) => {
    hs(g, ['#74acdf', '#ffffff', '#74acdf'])
    sun(g, W / 2, H / 2, 17, '#f6b40e')
  },
  cz: (g) => {
    hs(g, ['#ffffff', '#d7141a'])
    poly(g, [[0, 0], [W / 2, H / 2], [0, H]], '#11457e')
  },
  uy: (g) => {
    hs(g, ['#fff', '#0038a8', '#fff', '#0038a8', '#fff', '#0038a8', '#fff', '#0038a8', '#fff'])
    g.fillStyle = '#fff'
    g.fillRect(0, 0, 110, (H * 5) / 9)
    sun(g, 55, 55, 17, '#fcd116')
  },
  br: (g) => {
    g.fillStyle = '#009c3b'
    g.fillRect(0, 0, W, H)
    poly(g, [[25, H / 2], [W / 2, 17], [W - 25, H / 2], [W / 2, H - 17]], '#ffdf00')
    circle(g, W / 2, H / 2, 52, '#002776')
    g.strokeStyle = '#fff'
    g.lineWidth = 7
    g.beginPath()
    g.arc(W / 2 + 40, H / 2 + 120, 150, -2.3, -1.3)
    g.stroke()
  },
  cl: (g) => {
    hs(g, ['#ffffff', '#d52b1e'])
    g.fillStyle = '#0039a6'
    g.fillRect(0, 0, 100, 100)
    star(g, 50, 52, 26, '#fff')
  },
  py: (g) => {
    hs(g, ['#d52b1e', '#ffffff', '#0038a8'])
    circle(g, W / 2, H / 2, 22, '#1d7a3a')
    circle(g, W / 2, H / 2, 17, '#fff')
    star(g, W / 2, H / 2, 10, '#f9d71c')
  },
  bo: (g) => hs(g, ['#d52b1e', '#f9e300', '#007934']),
  pe: (g) => vs(g, ['#d91023', '#ffffff', '#d91023']),
  co: (g) => hs(g, ['#fcd116', '#003893', '#ce1126'], [2, 1, 1]),
  ve: (g) => {
    hs(g, ['#ffcc00', '#00247d', '#cf142b'])
    for (let i = 0; i < 8; i++) {
      const a = Math.PI + 0.35 + (i * (Math.PI - 0.7)) / 7
      star(g, W / 2 + Math.cos(a) * 55, H / 2 + 28 + Math.sin(a) * 55, 7, '#fff')
    }
  },
  mx: (g) => {
    vs(g, ['#006847', '#ffffff', '#ce1126'])
    circle(g, W / 2, H / 2, 26, '#8a5a2b')
    circle(g, W / 2, H / 2 + 14, 16, '#3c7a32')
  },
  us: (g) => {
    hs(g, Array.from({ length: 13 }, (_, i) => (i % 2 ? '#ffffff' : '#b22234')))
    g.fillStyle = '#3c3b6e'
    g.fillRect(0, 0, 120, (H * 7) / 13)
    for (let r = 0; r < 9; r++) for (let c = 0; c < (r % 2 ? 5 : 6); c++) star(g, 10 + c * 20 + (r % 2 ? 10 : 0), 8 + r * 11.8, 4.6, '#fff')
  },
  ca: (g) => {
    vs(g, ['#d52b1e', '#ffffff', '#d52b1e'], [1, 2, 1])
    star(g, W / 2, H / 2 - 4, 46, '#d52b1e', 11, 0.55)
    g.fillStyle = '#d52b1e'
    g.fillRect(W / 2 - 4, H / 2 + 20, 8, 34)
  },
  es: (g) => hs(g, ['#aa151b', '#f1bf00', '#aa151b'], [1, 2, 1]),
  it: (g) => vs(g, ['#009246', '#ffffff', '#ce2b37']),
  fr: (g) => vs(g, ['#0055a4', '#ffffff', '#ef4135']),
  de: (g) => hs(g, ['#000000', '#dd0000', '#ffce00']),
  at: (g) => hs(g, ['#ed2939', '#ffffff', '#ed2939']),
  uk: (g) => {
    g.fillStyle = '#012169'
    g.fillRect(0, 0, W, H)
    g.lineCap = 'butt'
    for (const [c, w] of [['#ffffff', 40], ['#c8102e', 13]]) {
      g.strokeStyle = c
      g.lineWidth = w
      g.beginPath()
      g.moveTo(0, 0)
      g.lineTo(W, H)
      g.moveTo(W, 0)
      g.lineTo(0, H)
      g.stroke()
    }
    g.fillStyle = '#fff'
    g.fillRect(W / 2 - 33, 0, 66, H)
    g.fillRect(0, H / 2 - 33, W, 66)
    g.fillStyle = '#c8102e'
    g.fillRect(W / 2 - 20, 0, 40, H)
    g.fillRect(0, H / 2 - 20, W, 40)
  },
  ie: (g) => vs(g, ['#169b62', '#ffffff', '#ff883e']),
  pt: (g) => {
    vs(g, ['#006600', '#ff0000'], [2, 3])
    circle(g, 120, H / 2, 34, '#ffe000')
    circle(g, 120, H / 2, 22, '#ff0000')
    g.fillStyle = '#fff'
    g.fillRect(110, H / 2 - 14, 20, 26)
  },
  nl: (g) => hs(g, ['#ae1c28', '#ffffff', '#21468b']),
  be: (g) => vs(g, ['#000000', '#fdda24', '#ef3340']),
  ch: (g) => {
    g.fillStyle = '#da291c'
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#fff'
    g.fillRect(W / 2 - 16, H / 2 - 56, 32, 112)
    g.fillRect(W / 2 - 56, H / 2 - 16, 112, 32)
  },
  gr: (g) => {
    hs(g, Array.from({ length: 9 }, (_, i) => (i % 2 ? '#ffffff' : '#0d5eaf')))
    const s = (H * 5) / 9
    g.fillStyle = '#0d5eaf'
    g.fillRect(0, 0, s, s)
    g.fillStyle = '#fff'
    g.fillRect(s / 2 - H / 18, 0, H / 9, s)
    g.fillRect(0, s / 2 - H / 18, s, H / 9)
  },
  pl: (g) => hs(g, ['#ffffff', '#dc143c']),
  sk: (g) => {
    hs(g, ['#ffffff', '#0b4ea2', '#ee1c25'])
    g.fillStyle = '#fff'
    g.fillRect(64, 44, 72, 116)
    g.fillStyle = '#ee1c25'
    g.fillRect(68, 48, 64, 92)
    poly(g, [[68, 140], [132, 140], [100, 158]], '#ee1c25')
    g.fillStyle = '#fff'
    g.fillRect(96, 58, 8, 70)
    g.fillRect(84, 72, 32, 7)
    g.fillRect(80, 90, 40, 7)
    circle(g, 100, 136, 14, '#0b4ea2')
  },
  hu: (g) => hs(g, ['#ce2939', '#ffffff', '#477050']),
  ua: (g) => hs(g, ['#0057b7', '#ffd700']),
  se: (g) => nordic(g, '#006aa7', '#fecc00'),
  no: (g) => nordic(g, '#ba0c2f', '#ffffff', '#00205b'),
  dk: (g) => nordic(g, '#c8102e', '#ffffff'),
  fi: (g) => nordic(g, '#ffffff', '#002f6c'),
  jp: (g) => {
    g.fillStyle = '#fff'
    g.fillRect(0, 0, W, H)
    circle(g, W / 2, H / 2, 60, '#bc002d')
  },
  cn: (g) => {
    g.fillStyle = '#de2910'
    g.fillRect(0, 0, W, H)
    star(g, 50, 50, 30, '#ffde00')
    for (const [x, y] of [[100, 20], [120, 40], [120, 70], [100, 90]]) star(g, x, y, 10, '#ffde00', 5, 0.38, Math.atan2(50 - y, 50 - x))
  },
  in: (g) => {
    hs(g, ['#ff9933', '#ffffff', '#138808'])
    g.strokeStyle = '#000080'
    g.lineWidth = 4
    g.beginPath()
    g.arc(W / 2, H / 2, 26, 0, Math.PI * 2)
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12
      g.moveTo(W / 2, H / 2)
      g.lineTo(W / 2 + Math.cos(a) * 26, H / 2 + Math.sin(a) * 26)
    }
    g.stroke()
  },
  il: (g) => {
    g.fillStyle = '#fff'
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#0038b8'
    g.fillRect(0, 20, W, 26)
    g.fillRect(0, H - 46, W, 26)
    g.strokeStyle = '#0038b8'
    g.lineWidth = 7
    for (const s of [1, -1]) {
      g.beginPath()
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 * s + (i * Math.PI * 2) / 3
        g.lineTo(W / 2 + Math.cos(a) * 40, H / 2 + Math.sin(a) * 40)
      }
      g.closePath()
      g.stroke()
    }
  },
  eu: (g) => {
    g.fillStyle = '#003399'
    g.fillRect(0, 0, W, H)
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      star(g, W / 2 + Math.cos(a) * 66, H / 2 + Math.sin(a) * 66, 11, '#ffcc00')
    }
  },
}

const cache = new Map()
export function flagTexture(id) {
  if (cache.has(id)) return cache.get(id)
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  ;(DRAW[id] || DRAW.ar)(g)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  cache.set(id, tex)
  return tex
}

// Tela que flamea: el borde del mástil queda quieto y la ola crece hacia la punta (shader con uTime)
const matCache = new Map()
export function flagMaterial(id) {
  if (matCache.has(id)) return matCache.get(id)
  const m = new THREE.MeshStandardMaterial({ map: flagTexture(id), side: THREE.DoubleSide, roughness: 0.85 })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = cityUniforms.uTime
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float fx = clamp(uv.x, 0.0, 1.0);
        float ph = position.x * 1.6 - uTime * 4.2 + position.y * 0.5;
        transformed.z += sin(ph) * 0.22 * fx + sin(ph * 0.47 + 1.3) * 0.1 * fx;
        transformed.y -= fx * fx * 0.12;`,
      )
  }
  m.customProgramCacheKey = () => 'flag'
  matCache.set(id, m)
  return m
}
