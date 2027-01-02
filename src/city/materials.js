import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { WORLD } from './constants'

// Todos los materiales: la luz que sale se limita y un valor inválido (NaN/infinito) se vuelve 0.
// Un destello del sol en vidrio o agua muy pulidos podía pasar el máximo de los buffers del postproceso
// (half float); el Bloom lo desparramaba y ese cuadro salía NEGRO entero (la pantalla titilaba).
if (!THREE.ShaderChunk.opaque_fragment.includes('cityClamp')) {
  THREE.ShaderChunk.opaque_fragment =
    `// cityClamp
    if (any(isnan(outgoingLight)) || any(isinf(outgoingLight))) outgoingLight = vec3(0.0);
    outgoingLight = clamp(outgoingLight, 0.0, 2000.0);
    ` + THREE.ShaderChunk.opaque_fragment
}

// Valor compartido 0 = día, 1 = noche. Lo mueve <Environment />.
// ¿Es el auto que se está manejando? (29/12: al comprarlo, el layout se rehace y el auto pasa a ser otro objeto
// = quedaba uno idéntico estacionado). Por identidad, por número de auto propio o por mismo lugar y tipo.
export function sameCar(c, h) {
  if (!h || !c) return false
  if (c === h) return true
  if (h.mine && c.mine) return c.mineIdx === h.mineIdx
  if (h.dealerKey && c.dealerKey) return c.dealerKey === h.dealerKey
  return c.x === h.x && c.z === h.z && c.kind === h.kind
}
export const cityUniforms = { uNight: { value: 0 }, uTime: { value: 0 }, uSkyTop: { value: new THREE.Color('#3f7fd0') }, uSkyHor: { value: new THREE.Color('#f3e6cf') } }

// ---------- Luz real de los faroles (28/12, "las luces no iluminan realmente") ----------
// Cada farol (L.lamps) ilumina de verdad lo que tiene cerca: piso, paredes, autos, gente, interiores. No son luces de
// three (miles = imposible): una grilla de celdas de LAMP_CELL m guardada en una textura (LAMP_K faroles por celda:
// x, y, z del foco y radio con signo: + cálida, − blanca LED). En TODOS los materiales con luz (standard, physical,
// lambert, phong) el fragment shader recorre las 4 celdas más cercanas y suma la luz (caída suave + N·L). Se inyecta
// con un getter/setter de Material.onBeforeCompile (también envuelve los onBeforeCompile propios; toString devuelve
// el original para que el caché de programas de three siga separando materiales).
export const LAMP_CELL = 36
export const LAMP_K = 10
const emptyLamp = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType)
emptyLamp.needsUpdate = true
export const lampUniforms = {
  uLampTex: { value: emptyLamp },
  uLampBox: { value: new THREE.Vector4(0, 0, LAMP_CELL, 0) },
  uLampRows: { value: 0 },
}
// Techo transparente (2/1/2027): caminando con la cámara cerca, lo que está arriba del techo que tapa a la persona
// (x, y = altura del corte, z, w = radio; w 0 = apagado) no se dibuja en ningún material con luz/básico
export const cutawayUniform = { value: new THREE.Vector4(0, 0, 0, 0) }
const LAMP_GLSL = `
uniform sampler2D uLampTex;
uniform vec4 uLampBox;
uniform float uLampRows;
uniform float uLampOn;
uniform vec4 uCutaway;
varying vec3 vCityW;
vec3 cityLamps(vec3 p, vec3 n) {
  vec3 acc = vec3(0.0);
  if (uLampBox.w < 0.5) return acc;
  vec2 g = (p.xz - uLampBox.xy) / uLampBox.z - 0.5;
  ivec2 c0 = ivec2(floor(g));
  int cols = int(uLampBox.w);
  int rows = int(uLampRows);
  for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
    ivec2 c = c0 + ivec2(i, j);
    if (c.x < 0 || c.y < 0 || c.x >= cols || c.y >= rows) continue;
    for (int k = 0; k < ${LAMP_K}; k++) {
      vec4 L = texelFetch(uLampTex, ivec2(c.x * ${LAMP_K} + k, c.y), 0);
      if (L.w == 0.0) break;
      float R = abs(L.w);
      vec3 d = L.xyz - p;
      float dist = length(d);
      if (dist > R) continue;
      float a = 1.0 - dist / R;
      a = a * a * (1.0 + 2.5 / (1.0 + dist * dist * 0.08));
      float ndl = clamp(dot(n, d / max(dist, 0.01)) * 0.85 + 0.15, 0.0, 1.0);
      acc += (L.w > 0.0 ? vec3(1.0, 0.7, 0.4) : vec3(0.82, 0.9, 1.0)) * a * ndl;
    }
  }
  return acc;
}
`
if (!THREE.ShaderChunk.common.includes('cityLamps')) {
  THREE.ShaderChunk.common += '\n#ifndef CITY_NO_LAMPS\n' + LAMP_GLSL + '\n#endif\n'
  THREE.ShaderChunk.project_vertex += `
  #ifndef CITY_NO_LAMPS
  #ifdef USE_INSTANCING
  vCityW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  #else
  vCityW = (modelMatrix * vec4(transformed, 1.0)).xyz;
  #endif
  #endif
  `
  THREE.ShaderChunk.clipping_planes_fragment =
    `#ifndef CITY_NO_LAMPS
    if (uCutaway.w > 0.0 && vCityW.y > uCutaway.y && distance(vCityW.xz, uCutaway.xz) < uCutaway.w) discard;
    #endif
    ` + THREE.ShaderChunk.clipping_planes_fragment
  THREE.ShaderChunk.opaque_fragment =
    `#if !defined(CITY_NO_LAMPS) && (defined(STANDARD) || defined(LAMBERT) || defined(PHONG))
    if (uLampOn > 0.01) {
      vec3 nW = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
      outgoingLight += max(diffuseColor.rgb, vec3(0.16)) * cityLamps(vCityW, nW) * uLampOn * 1.6;
    }
    #endif
    ` + THREE.ShaderChunk.opaque_fragment
}
const lampInject = (sh) => {
  sh.uniforms.uLampTex = lampUniforms.uLampTex
  sh.uniforms.uLampBox = lampUniforms.uLampBox
  sh.uniforms.uLampRows = lampUniforms.uLampRows
  sh.uniforms.uLampOn = cityUniforms.uNight
  sh.uniforms.uCutaway = cutawayUniform
}
if (!Object.getOwnPropertyDescriptor(THREE.Material.prototype, 'onBeforeCompile')?.get) {
  const base = (sh) => lampInject(sh)
  Object.defineProperty(THREE.Material.prototype, 'onBeforeCompile', {
    configurable: true,
    get() {
      return this.__obc || base
    },
    set(f) {
      if (!f) {
        this.__obc = undefined
        return
      }
      const w = function (sh, r) {
        lampInject(sh)
        return f.call(this, sh, r)
      }
      w.toString = () => f.toString()
      this.__obc = w
    },
  })
}

// Faroles de la escena → textura de la grilla (CityView la arma con lampLights(layout.lamps))
export function setLampLights(lights) {
  if (!lights.length) {
    lampUniforms.uLampBox.value.set(0, 0, LAMP_CELL, 0)
    return
  }
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity
  for (const l of lights) {
    x0 = Math.min(x0, l.x); z0 = Math.min(z0, l.z); x1 = Math.max(x1, l.x); z1 = Math.max(z1, l.z)
  }
  x0 -= LAMP_CELL; z0 -= LAMP_CELL
  const cols = Math.ceil((x1 - x0) / LAMP_CELL) + 2
  const rows = Math.ceil((z1 - z0) / LAMP_CELL) + 2
  const data = new Float32Array(cols * LAMP_K * rows * 4)
  const fill = new Uint8Array(cols * rows)
  // Los de radio mayor primero (si una celda se llena, quedan los que más iluminan)
  const sorted = [...lights].sort((a, b) => Math.abs(b.r) - Math.abs(a.r))
  for (const l of sorted) {
    const cx = Math.floor((l.x - x0) / LAMP_CELL)
    const cz = Math.floor((l.z - z0) / LAMP_CELL)
    const c = cz * cols + cx
    if (fill[c] >= LAMP_K) continue
    const o = ((cz * cols + cx) * LAMP_K + fill[c]++) * 4
    data[o] = l.x; data[o + 1] = l.y; data[o + 2] = l.z; data[o + 3] = l.r
  }
  const old = lampUniforms.uLampTex.value
  const tex = new THREE.DataTexture(data, cols * LAMP_K, rows, THREE.RGBAFormat, THREE.FloatType)
  tex.needsUpdate = true
  lampUniforms.uLampTex.value = tex
  lampUniforms.uLampBox.value.set(x0, z0, LAMP_CELL, cols)
  lampUniforms.uLampRows.value = rows
  if (old !== emptyLamp) old.dispose()
}

// De noche se prenden los faros (blanco cálido) y las luces traseras (rojo) de todos los autos
function carLightsAtNight(m) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = cityUniforms.uNight
    sh.uniforms.uTime = cityUniforms.uTime
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight;\nuniform float uTime;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 lc = vColor.rgb;
        // vColor está en espacio LINEAL (three convierte los hex): #fff3cf = (1; 0,90; 0,62), #c0261d = (0,53; 0,02; 0,01)
        float head = step(0.9, lc.r) * step(0.8, lc.g) * step(lc.b, 0.78) * step(0.5, lc.b);
        float tail = step(0.4, lc.r) * step(lc.r, 0.9) * step(lc.g, 0.06) * step(lc.b, 0.06);
        totalEmissiveRadiance += uNight * (head * vec3(3.2, 2.9, 2.2) + tail * vec3(1.6, 0.1, 0.05));
        float fr = step(0.95, lc.r) * step(lc.g, 0.08) * step(lc.b, 0.1);
        float fb = step(0.95, lc.b) * step(lc.r, 0.08) * step(lc.g, 0.3);
        float ph = step(0.5, fract(uTime * 2.2));
        totalEmissiveRadiance += fr * ph * vec3(5.0, 0.2, 0.2) + fb * (1.0 - ph) * vec3(0.3, 0.6, 5.0);`,
      )
  }
  return m
}

// Huecos en el terreno y el agua (trincheras de calles bajo nivel): máscara sobre todo el mapa
export const CUT_N = 4096
export const cutUniforms = {
  uCut: { value: (() => { const t = new THREE.DataTexture(new Uint8Array(CUT_N * CUT_N), CUT_N, CUT_N, THREE.RedFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t })() },
  uCutOn: { value: 0 },
  // Mosaico (29/12, borde en serrucho junto a los muros): la máscara es un atlas de 16×16 parcelas de 256 px y
  // uCutIdx (128×128) dice qué parcela del atlas corresponde a cada celda de una grilla G×G sobre el recuadro (b > 0 =
  // hay hueco). Solo las celdas con trinchera usan parcela → ~0,4 m por píxel aunque las trincheras estén a km.
  uCutIdx: { value: (() => { const t = new THREE.DataTexture(new Uint8Array(128 * 128 * 4), 128, 128, THREE.RGBAFormat); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.needsUpdate = true; return t })() },
  uCutG: { value: 1 },
  // Recuadro que cubre la máscara (x0, z0, lado): solo la zona con trincheras → píxeles de centímetros, no de 7 m
  uCutBox: { value: new THREE.Vector3(-WORLD / 2, -WORLD / 2, WORLD) },
}
// Subte (29/12): volúmenes subterráneos (vestíbulos, pasillos, hueco de la boca) donde los faldones de calles y
// veredas (que bajan hasta BASE_Y) no se dibujan. CityView SubZones carga los SUB_N más cercanos a la cámara.
export const SUB_N = 48
export const subUniforms = {
  uSubN: { value: 0 },
  uSubTop: { value: -1e9 },
  uSubA: { value: Array.from({ length: SUB_N }, () => new THREE.Vector4()) },
  uSubB: { value: Array.from({ length: SUB_N }, () => new THREE.Vector4()) },
}
const SUB_GLSL = `uniform int uSubN; uniform float uSubTop; uniform vec4 uSubA[${SUB_N}]; uniform vec4 uSubB[${SUB_N}];`
const SUB_TEST = (pos) => `if (uSubN > 0 && ${pos}.y < uSubTop) { for (int si = 0; si < ${SUB_N}; si++) { if (si >= uSubN) break; vec4 sA = uSubA[si]; vec4 sB = uSubB[si]; vec2 sdd = ${pos}.xz - sA.xy; if (abs(sdd.x * sA.z - sdd.y * sA.w) < sB.x && abs(sdd.x * sA.w + sdd.y * sA.z) < sB.y && ${pos}.y > sB.z && ${pos}.y < sB.w) discard; } }`
const CUT_GLSL = `uniform sampler2D uCut; uniform sampler2D uCutIdx; uniform float uCutG; uniform float uCutOn; uniform vec3 uCutBox;`
const CUT_TEST = (pos) => `if (uCutOn > 0.5) { vec2 cuv = (${pos}.xz - uCutBox.xy) / uCutBox.z; if (cuv.x > 0.0 && cuv.y > 0.0 && cuv.x < 1.0 && cuv.y < 1.0) { vec2 ctg = cuv * uCutG; vec2 cti = floor(ctg); vec4 cix = texture2D(uCutIdx, (cti + 0.5) / 128.0); if (cix.b > 0.5) { vec2 cau = (floor(cix.rg * 255.0 + 0.5) + (1.0 + (ctg - cti) * 254.0) / 256.0) / 16.0; if (texture2D(uCut, cau).r > 0.5) discard; } } }`

// Material con ventanas dibujadas por shader según la posición en el mundo,
// así no se estiran aunque el edificio sea alto o ancho.
export function makeWindowMaterial({ spacing = 2.6, floor = 3.2, minY = 3.4, lit = 0.45, glass = '#2b3a4a' } = {}) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05 })
  const g = new THREE.Color(glass)
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = cityUniforms.uNight
    shader.uniforms.uSkyTop = cityUniforms.uSkyTop
    shader.uniforms.uSkyHor = cityUniforms.uSkyHor
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNormal;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 wp = vec4(transformed, 1.0);
        vec3 wn = objectNormal;
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
          wn = mat3(instanceMatrix) * wn;
        #endif
        wp = modelMatrix * wp;
        vWPos = wp.xyz;
        vWNormal = normalize(mat3(modelMatrix) * wn);`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNormal;\nuniform float uNight;\nuniform vec3 uSkyTop;\nuniform vec3 uSkyHor;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float side = 1.0 - step(0.5, abs(vWNormal.y));
        vec2 nxz = normalize(vWNormal.xz + vec2(1e-5));
        vec2 tng = vec2(-nxz.y, nxz.x);
        float facePos = dot(vWPos.xz, nxz);
        vec2 cell = vec2(dot(vWPos.xz, tng) / ${spacing.toFixed(2)}, vWPos.y / ${floor.toFixed(2)});
        vec2 f = fract(cell);
        float bWin = step(0.2, f.x) * step(f.x, 0.8) * step(0.25, f.y) * step(f.y, 0.78);
        bWin *= side * step(${minY.toFixed(2)}, vWPos.y);
        float bHash = fract(sin(dot(floor(cell) + floor(facePos * 0.37), vec2(12.9898, 78.233))) * 43758.5453);
        // Marco, alféizar, sombra del dintel y línea de piso: da relieve sin geometría
        float bFrame = step(0.14, f.x) * step(f.x, 0.86) * step(0.19, f.y) * step(f.y, 0.84) * side * step(${minY.toFixed(2)}, vWPos.y) * (1.0 - bWin);
        float bSill = step(0.12, f.x) * step(f.x, 0.88) * step(0.16, f.y) * step(f.y, 0.25) * side * step(${minY.toFixed(2)}, vWPos.y);
        float bLine = side * (1.0 - step(0.035, f.y)) * step(${minY.toFixed(2)}, vWPos.y);
        diffuseColor.rgb *= 1.0 - bLine * 0.12;
        diffuseColor.rgb = mix(diffuseColor.rgb, min(diffuseColor.rgb * 1.25 + 0.06, vec3(1.0)), bFrame * 0.8);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.92, 0.89), bSill * (1.0 - bWin) * 0.9);
        // Ventana hundida con el interior del ambiente (paredes, piso y techo) según desde dónde se mire
        vec3 bN3 = vec3(nxz.x, 0.0, nxz.y);
        vec3 bT3 = vec3(tng.x, 0.0, tng.y);
        vec3 bV = normalize(vWPos - cameraPosition);
        vec3 rd = vec3(dot(bV, bT3), bV.y, max(0.06, -dot(bV, bN3)));
        float bSW = ${spacing.toFixed(2)};
        float bFH = ${floor.toFixed(2)};
        float bRec = 0.28;
        vec2 bFs = f + (rd.xy / rd.z * bRec) / vec2(bSW, bFH);
        float bIn2 = step(0.2, bFs.x) * step(bFs.x, 0.8) * step(0.25, bFs.y) * step(bFs.y, 0.78);
        float bWinG = bWin * bIn2;
        // Parante y travesaño del marco sobre el vidrio (hundido), se apagan de lejos
        float bMw = fwidth(bFs.x) + fwidth(bFs.y);
        float bMul = min(1.0, (1.0 - step(0.011, abs(bFs.x - 0.5))) + (1.0 - step(0.012, abs(bFs.y - 0.64)))) * bWinG * (1.0 - smoothstep(0.01, 0.03, bMw));
        bWinG *= 1.0 - bMul;
        float bReveal = bWin * (1.0 - bIn2);
        vec3 pr = vec3((bFs.x - 0.5) * bSW, (bFs.y - 0.5) * bFH, 0.0);
        float bD = bSW * 0.9;
        vec3 rs = vec3(rd.x >= 0.0 ? 1.0 : -1.0, rd.y >= 0.0 ? 1.0 : -1.0, 1.0);
        vec3 tt = (rs * vec3(bSW * 0.5, bFH * 0.5, bD) - pr) / max(abs(rd), vec3(1e-4)) ;
        tt = abs(tt);
        float bt = min(min(tt.x, tt.y), tt.z);
        vec3 bHit = pr + rd * bt;
        float bh2 = fract(bHash * 7.31);
        vec3 bWall = mix(vec3(0.80, 0.74, 0.64), vec3(0.66, 0.71, 0.74), step(0.5, bh2));
        bWall = mix(bWall, vec3(0.72, 0.62, 0.55), step(0.82, bh2));
        vec3 room;
        if (bt == tt.z) room = bWall * 0.9;
        else if (bt == tt.x) room = bWall * 0.68;
        else room = rd.y < 0.0 ? vec3(0.45, 0.33, 0.22) : vec3(0.9, 0.89, 0.86);
        // Mueble contra la pared del fondo y sombra hacia adentro
        room = mix(room, room * 0.45, step(bt, tt.z) * step(tt.z, bt + 0.001) * step(bHit.y, -bFH * 0.18) * step(abs(bHit.x), bSW * 0.3));
        room *= 1.0 - clamp(bHit.z / bD, 0.0, 1.0) * 0.5;
        float bCurt = step(bHash, 0.18);
        room = mix(room, vec3(0.86, 0.82, 0.72), bCurt * (1.0 - smoothstep(0.0, 0.25, abs(bFs.x - 0.5) - 0.12)));
        // (30/12) Reflejo de verdad: el cielo del momento del día según hacia dónde rebota la mirada; cerca del
        // horizonte, los edificios de enfrente (más oscuros); cada hoja un poco torcida → no todas iguales
        vec3 bRn = normalize(bN3 + bT3 * (bHash - 0.5) * 0.07 + vec3(0.0, (fract(bHash * 3.7) - 0.5) * 0.06, 0.0));
        vec3 bR = reflect(bV, bRn);
        vec3 bSky = mix(uSkyHor, uSkyTop, smoothstep(0.0, 0.55, bR.y));
        float bSkyl = 0.05 + 0.16 * fract(sin(floor(dot(vWPos.xz, tng) / 9.0 + bR.x * 2.0) * 91.7) * 4375.3);
        vec3 bOpp = vec3(0.3, 0.29, 0.27) * (1.0 - uNight * 0.85);
        vec3 bRefl = mix(bOpp, bSky, smoothstep(bSkyl - 0.03, bSkyl + 0.03, bR.y));
        float bFres = 0.12 + pow(1.0 - rd.z, 3.0) * 0.6;
        vec3 bGlass = mix(room * 0.42, bRefl, bFres);
        bGlass = mix(bGlass, vec3(${g.r.toFixed(3)}, ${g.g.toFixed(3)}, ${g.b.toFixed(3)}), 0.25);
        // Desgaste: manchas suaves, base más oscura y chorreado bajo las ventanas
        vec2 bq = vec2(dot(vWPos.xz, tng), vWPos.y);
        float bn = fract(sin(dot(floor(bq * 0.35), vec2(41.3, 289.1))) * 9631.7);
        float bn2 = fract(sin(dot(floor(bq * 1.7 + 3.1), vec2(17.7, 91.3))) * 5211.3);
        diffuseColor.rgb *= (0.93 + bn * 0.1) * (0.97 + bn2 * 0.05) * mix(1.0, 0.94, side);
        diffuseColor.rgb *= mix(0.82, 1.0, smoothstep(0.0, 2.5, vWPos.y - floor(vWPos.y / 400.0) * 400.0 - 0.2));
        float bStreak = side * step(0.3, f.x) * step(f.x, 0.7) * step(f.y, 0.2) * (1.0 - bWin) * step(${minY.toFixed(2)}, vWPos.y);
        diffuseColor.rgb *= 1.0 - bStreak * 0.07;
        // Material de la pared (solo fuera de las ventanas, y se apaga de lejos para no titilar):
        // paredes rojizas = ladrillo con juntas; el resto = revoque/hormigón con grano fino
        vec2 bW = vec2(dot(vWPos.xz, tng), vWPos.y);
        float bPx = length(fwidth(bW));
        float bNear = 1.0 - smoothstep(0.04, 0.12, bPx);
        float bWall2 = side * (1.0 - bWin) * (1.0 - bFrame);
        vec3 bc0 = diffuseColor.rgb;
        float isBrick = step(0.42, bc0.r) * step(bc0.g * 1.28, bc0.r) * step(bc0.b * 1.45, bc0.r);
        vec2 bb = bW / vec2(0.25, 0.085);
        bb.x += step(1.0, mod(floor(bb.y), 2.0)) * 0.5;
        vec2 bbf = fract(bb);
        float bJoint = 1.0 - step(0.06, bbf.x) * step(bbf.x, 0.97) * step(0.12, bbf.y) * step(bbf.y, 0.94);
        float bBrickV = fract(sin(dot(floor(bb), vec2(12.7, 51.3))) * 7531.1);
        vec3 brick = bc0 * (0.86 + bBrickV * 0.22);
        brick = mix(brick, vec3(0.78, 0.76, 0.72), bJoint * 0.75);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(bc0, brick, bNear), isBrick * bWall2);
        float bPl = fract(sin(dot(floor(bW * 22.0), vec2(31.7, 17.3))) * 4113.9);
        diffuseColor.rgb *= 1.0 + (1.0 - isBrick) * bWall2 * bNear * (bPl - 0.5) * 0.07;
        diffuseColor.rgb *= 1.0 - bReveal * 0.42;
        diffuseColor.rgb = mix(diffuseColor.rgb, bGlass, bWinG * 0.95);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.79, 0.75), bMul * 0.85);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.05 + bHash * 0.08, bWinG);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        // Vidrio: refleja el cielo y lo que hay alrededor
        metalnessFactor = mix(metalnessFactor, 0.2, bWinG);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float bOn = step(1.0 - ${lit.toFixed(2)}, bHash);
        totalEmissiveRadiance += bWinG * bOn * uNight * (room * vec3(1.15, 0.9, 0.62) + vec3(0.25, 0.17, 0.08)) * 1.7;`,
      )
  }
  mat.customProgramCacheKey = () => `win-${spacing}-${floor}-${minY}-${lit}`
  return mat
}

// Textura procedural según la posición en el mundo (pasto, vereda, asfalto, tierra)
// Pasto de verdad (colores en espacio lineal): manchones verdes, secos y oscuros, matas de cerca; mask = cuánto es pasto
const GRASS_GLSL = (mask) => `{
  float gm = ${mask};
  float m1 = gNoise(gq * 0.0045);
  float m2 = gNoise(gq * 0.021 + 5.0);
  float m3 = mix(0.5, gNoise(gq * 0.12 + 9.0), GF(0.12));
  vec3 gc = mix(vec3(0.062, 0.13, 0.028), vec3(0.11, 0.19, 0.045), m1);
  gc = mix(gc, vec3(0.2, 0.19, 0.08), smoothstep(0.58, 0.85, m2) * 0.55);
  gc = mix(gc, vec3(0.045, 0.095, 0.024), smoothstep(0.62, 0.9, 1.0 - m2) * 0.45);
  gc *= (0.86 + m3 * 0.28) * 1.3;
  float bl = gNoise(gq * 3.2) * 0.5 + gNoise(gq * 8.5 + 2.0) * 0.5;
  gc *= mix(1.0, 0.78 + bl * 0.44, GF(8.5));
  float gk = clamp(dot(diffuseColor.rgb, vec3(0.3333)) / 0.18, 0.6, 1.35);
  diffuseColor.rgb = mix(diffuseColor.rgb, gc * gk, gm);
}`
function withGround(mat, kind) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCut = cutUniforms.uCut
    shader.uniforms.uCutOn = cutUniforms.uCutOn
    shader.uniforms.uCutBox = cutUniforms.uCutBox
    shader.uniforms.uCutIdx = cutUniforms.uCutIdx
    shader.uniforms.uCutG = cutUniforms.uCutG
    Object.assign(shader.uniforms, subUniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGPos;\nvarying vec3 vGNrm;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vGNrm = normalize(mat3(modelMatrix) * objectNormal);
        vec4 gp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          gp = instanceMatrix * gp;
        #endif
        vGPos = (modelMatrix * gp).xyz;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vGPos;
        varying vec3 vGNrm;
        ${CUT_GLSL}
        ${SUB_GLSL}
        float gHash(vec2 p){ p = mod(p, 1021.0); return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float gNoise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(gHash(i), gHash(i+vec2(1,0)), f.x), mix(gHash(i+vec2(0,1)), gHash(i+vec2(1,1)), f.x), f.y); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 gq = vGPos.xz;
        // Metros por píxel: cada detalle más chico que ~2 píxeles se apaga (si no, "chispea" al mover la cámara)
        float gPx = length(fwidth(gq));
        #define GF(f) (1.0 - smoothstep(0.2, 0.5, gPx * (f)))
        ${kind === 'terrain' ? CUT_TEST('vGPos') : SUB_TEST('vGPos')}
        ${
          kind === 'grass'
            ? `float gn = gNoise(gq * 0.08) * 0.6 + mix(0.5, gNoise(gq * 0.5), GF(0.5)) * 0.3 + mix(0.5, gNoise(gq * 3.0), GF(3.0)) * 0.1;
               ${GRASS_GLSL('0.85')}
               diffuseColor.rgb *= 0.85 + gn * 0.3;
               diffuseColor.rgb *= 0.99 + clamp(sin(dot(gq, vec2(0.7071, 0.7071)) * 1.047) / max(0.05, gPx * 1.047), -1.0, 1.0) * 0.03;
               diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.08, 0.78), smoothstep(0.62, 0.8, gNoise(gq * 0.03)) * 0.5);`
            : kind === 'tiles'
              ? `vec2 tf = fract(gq / 1.5);
                 float tl = (1.0 - step(0.05, tf.x) * step(0.05, tf.y)) * GF(6.0);
                 float tn = mix(0.5, gHash(floor(gq / 1.5)), GF(0.67));
                 diffuseColor.rgb *= (0.94 + tn * 0.1) * (1.0 - tl * 0.18);`
              : kind === 'cobble'
                ? `// Adoquines de granito en abanico (como en Praga); de lejos se funden en un gris parejo
                   vec2 cq = gq / 0.34;
                   float aw = 7.0;
                   float ax = fract(cq.x / aw) - 0.5;
                   cq.y += ax * ax * aw * 1.6;
                   float row = floor(cq.y);
                   cq.x += fract(row * 0.5) * 2.0 * 0.5 + gHash(vec2(row, 1.0)) * 0.3;
                   vec2 cf = fract(cq);
                   vec2 ci = floor(cq);
                   vec2 fw = fwidth(cq);
                   float far = smoothstep(0.25, 0.6, max(fw.x, fw.y));
                   float jx = smoothstep(0.04, 0.1 + fw.x, cf.x) * smoothstep(0.04, 0.1 + fw.x, 1.0 - cf.x);
                   float jy = smoothstep(0.04, 0.1 + fw.y, cf.y) * smoothstep(0.04, 0.1 + fw.y, 1.0 - cf.y);
                   float stone = mix(jx * jy, 0.72, far);
                   float h = gHash(ci);
                   // Granito gastado de verdad: gris oscuro azulado, alguno pardo, alguno casi negro
                   vec3 sc = mix(vec3(0.27, 0.27, 0.285), vec3(0.4, 0.385, 0.37), h);
                   float k2 = gHash(ci + 7.0);
                   sc = mix(sc, vec3(0.19, 0.19, 0.2), step(0.8, k2));
                   sc = mix(sc, vec3(0.38, 0.32, 0.27), step(0.93, gHash(ci + 13.0)));
                   // Lomo pulido por el paso (centro más claro) y bordes sucios
                   float dome = sin(cf.x * 3.14159) * sin(cf.y * 3.14159);
                   sc *= 0.7 + 0.38 * dome;
                   sc *= 0.92 + gNoise(gq * 6.0) * 0.16 * GF(6.0);
                   vec3 joint = diffuseColor.rgb * 0.22;
                   diffuseColor.rgb = mix(joint, mix(sc, vec3(0.3, 0.295, 0.29), far), stone);
                   // Manchas de humedad y desgaste a gran escala
                   diffuseColor.rgb *= 0.82 + gNoise(gq * 0.12) * 0.3;
                   diffuseColor.rgb *= 1.0 - smoothstep(0.6, 0.85, gNoise(gq * 0.04 + 3.0)) * 0.18;`
              : kind === 'asphalt'
                ? `float an = mix(0.5, gNoise(gq * 0.6), GF(0.6)) * 0.5 + mix(0.5, gNoise(gq * 4.0), GF(4.0)) * 0.5;
                   diffuseColor.rgb *= 0.88 + an * 0.22;
                   diffuseColor.rgb *= 1.0 - smoothstep(0.7, 0.85, gNoise(gq * 0.05 + 7.0)) * 0.12;
                   // Grano de piedra, parches de bacheo, fisuras y manchas de aceite
                   // Grano de piedra solo de cerca (de lejos titilaría): se apaga según el tamaño del píxel
                   // Ruido suave (no celdas cuadradas, que de cerca se veían como píxeles)
                   float grain = gNoise(gq * 22.0) * 0.6 + gNoise(gq * 47.0 + 3.1) * 0.4;
                   float gFar = smoothstep(0.012, 0.04, length(fwidth(gq)));
                   diffuseColor.rgb *= 1.0 + (1.0 - gFar) * (smoothstep(0.62, 0.8, grain) * 0.13 - smoothstep(0.38, 0.22, grain) * 0.09);
                   vec2 pc = floor(gq / 7.0);
                   vec2 pf = fract(gq / 7.0);
                   float ph = gHash(pc + 3.1);
                   float patchM = step(0.86, ph) * step(0.15, pf.x) * step(pf.x, 0.15 + 0.35 + gHash(pc) * 0.4) * step(0.2, pf.y) * step(pf.y, 0.6);
                   diffuseColor.rgb *= 1.0 - patchM * 0.22 * GF(0.6);
                   float cr = abs(gNoise(gq * 0.35 + 11.0) - 0.5);
                   diffuseColor.rgb *= 1.0 - (1.0 - smoothstep(0.0, 0.012, cr)) * step(0.55, gNoise(gq * 0.04 + 2.0)) * 0.35 * GF(10.0);
                   diffuseColor.rgb *= 1.0 - smoothstep(0.78, 0.9, gNoise(gq * 0.9 + 5.0)) * 0.12 * GF(1.5);`
                : `float tn2 = gNoise(gq * 0.02) * 0.5 + mix(0.5, gNoise(gq * 0.15), GF(0.15)) * 0.35 + mix(0.5, gNoise(gq * 1.2), GF(1.2)) * 0.15;
                   diffuseColor.rgb *= 0.84 + tn2 * 0.32;
                   ${GRASS_GLSL('smoothstep(0.012, 0.05, diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) * 0.9')}
                   // Detalle por píxel: roca con estratos en lo empinado, nieve con borde irregular, arena con ondas
                   vec3 gN = normalize(vGNrm);
                   float gSl = 1.0 - abs(gN.y);
                   float gy = vGPos.y;
                   float strata = 0.86 + 0.1 * smoothstep(0.2, 0.8, gNoise(vec2(gy * 0.6, dot(gq, vec2(0.02, 0.013))))) + gNoise(gq * 0.6) * 0.14;
                   vec3 rock = mix(vec3(0.33, 0.31, 0.29), vec3(0.45, 0.42, 0.38), gNoise(gq * 0.07)) * strata;
                   float rk = smoothstep(0.3, 0.52, gSl + (gNoise(gq * 0.25) - 0.5) * 0.18) * step(1.5, gy);
                   diffuseColor.rgb = mix(diffuseColor.rgb, rock, rk);
                   float sn = smoothstep(50.0, 56.0, gy + (gNoise(gq * 0.04) - 0.5) * 14.0) * (1.0 - smoothstep(0.42, 0.62, gSl));
                   diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.98) * (0.95 + gNoise(gq * 2.0) * 0.06), sn);
                   float sandy = (1.0 - smoothstep(-0.25, -0.15, gy)) * step(-0.62, gy);
                   diffuseColor.rgb *= 1.0 - sandy * GF(0.5) * (0.05 * sin(dot(gq, vec2(0.9, 0.45)) * 2.2 + gNoise(gq * 0.3) * 4.0));`
        }`,
      )
  }
  mat.customProgramCacheKey = () => `ground-${kind}`
  return mat
}
export { withGround }

// Agua: refleja el color del cielo cuando se la mira de costado (Fresnel) y brilla con el sol
export const waterUniforms = { uSky: { value: new THREE.Color('#bcd8f0') } }
function waterMat(opts) {
  const m = new THREE.MeshPhysicalMaterial(opts)
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uSky = waterUniforms.uSky
    shader.uniforms.uCut = cutUniforms.uCut
    shader.uniforms.uCutOn = cutUniforms.uCutOn
    shader.uniforms.uCutBox = cutUniforms.uCutBox
    shader.uniforms.uCutIdx = cutUniforms.uCutIdx
    shader.uniforms.uCutG = cutUniforms.uCutG
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSky;\nvarying vec3 vWPos;\n' + CUT_GLSL)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + CUT_TEST('vWPos'))
      .replace(
        '#include <opaque_fragment>',
        `float wFr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        outgoingLight = mix(outgoingLight, uSky, wFr * 0.75);
        diffuseColor.a = mix(diffuseColor.a, 1.0, wFr);
        #include <opaque_fragment>`,
      )
  }
  m.customProgramCacheKey = () => 'water-fresnel'
  return m
}

// ---------- Follaje con hojas (planos con textura recortada, como en los juegos actuales) ----------
function canvasTex(size, draw) {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas')
  c.width = c.height = size
  draw(c.getContext('2d'), size)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
// Racimo de hojas en grises (el color de cada árbol lo tiñe); más tupido en el centro
const leafTex = canvasTex(512, (g, S) => {
  let s = 7
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  // Hojas de ~25 cm (antes el doble: de cerca parecían óvalos gigantes); 4 veces más para que la copa quede igual de tupida
  for (let i = 0; i < 1040; i++) {
    const a = r() * Math.PI * 2
    const d = Math.sqrt(r()) * S * 0.47
    const x = S / 2 + Math.cos(a) * d
    const y = S / 2 + Math.sin(a) * d
    const v = 205 + Math.floor(r() * 50)
    g.fillStyle = `rgb(${v},${v},${v})`
    g.save()
    g.translate(x, y)
    g.rotate(r() * Math.PI * 2)
    g.beginPath()
    g.ellipse(0, 0, S * 0.024, S * 0.0105, 0, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = `rgb(${v * 0.7},${v * 0.7},${v * 0.7})`
    g.fillRect(-S * 0.021, -0.6, S * 0.042, 1.2)
    g.restore()
  }
})
// Hoja de palmera: nervio central con folíolos a los costados
const frondTex = canvasTex(256, (g, S) => {
  g.strokeStyle = 'rgb(150,150,150)'
  g.lineWidth = 3
  g.beginPath()
  g.moveTo(4, S / 2)
  g.lineTo(S - 4, S / 2)
  g.stroke()
  for (let x = 10; x < S - 8; x += 7) {
    const L = (S * 0.42) * Math.sin((x / S) * Math.PI) + 6
    for (const sd of [-1, 1]) {
      const v = 160 + ((x * 13) % 80)
      g.strokeStyle = `rgb(${v},${v},${v})`
      g.lineWidth = 3.2
      g.beginPath()
      g.moveTo(x, S / 2)
      g.lineTo(x + L * 0.35, S / 2 + sd * L)
      g.stroke()
    }
  }
})

// ---------- Superficies con detalle (cajas, cilindros y techos) ----------
// Piedra con sillares (si el color es piedra/revoque y la pieza es grande), variación de tono, suciedad al pie
// de las paredes y chorreaduras; techos con tejas/pizarra en hiladas. Todo se apaga de lejos (sin chispeo).
function surfaceMat(mat, kind) {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSWP;\nvarying vec3 vSSize;\nvarying float vSLY;\nvarying vec3 vSNrm;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 sp = vec4(transformed, 1.0);
        vSSize = vec3(1.0);
        vec3 sn0 = objectNormal;
        #ifdef USE_INSTANCING
          sp = instanceMatrix * sp;
          sn0 = mat3(instanceMatrix) * sn0;
          vSSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        #endif
        vSWP = (modelMatrix * sp).xyz;
        vSNrm = normalize(mat3(modelMatrix) * sn0);
        vSLY = position.y;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vSWP;
        varying vec3 vSSize;
        varying float vSLY;
        varying vec3 vSNrm;
        float sHash(vec2 p){ p = mod(p, 1021.0); return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float sNoise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(sHash(i), sHash(i+vec2(1,0)), f.x), mix(sHash(i+vec2(0,1)), sHash(i+vec2(1,1)), f.x), f.y); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 sN = normalize(vSNrm);
        float sPx = length(fwidth(vSWP));
        #define SF(f) (1.0 - smoothstep(0.2, 0.5, sPx * (f)))
        vec3 sC = sqrt(max(diffuseColor.rgb, vec3(0.0)));
        float sMx = max(sC.r, max(sC.g, sC.b));
        float sMn = min(sC.r, min(sC.g, sC.b));
        float sSat = (sMx - sMn) / max(sMx, 1e-3);
        float sLum = dot(sC, vec3(0.299, 0.587, 0.114));
        float sVert = 1.0 - abs(sN.y);
        vec2 sT = normalize(vec2(-sN.z, sN.x) + 1e-5);
        float sAlong = dot(vSWP.xz, sT);
        // Tono que varía de a poco (nada es de un color parejo en la vida real)
        float sN1 = sNoise(vSWP.xz * 0.09 + vSWP.y * 0.06) * 0.7 + sNoise(vSWP.xz * 0.6 + vSWP.y * 0.5) * 0.3;
        diffuseColor.rgb *= 0.92 + sN1 * 0.16;
        ${
          kind === 'roof'
            ? `// Tejas / pizarra en hiladas a lo largo de la pendiente
               float sFlat = smoothstep(0.93, 0.98, abs(sN.y));
               float rowC = vSWP.y / (0.3 * max(0.2, length(sN.xz)));
               float rr = floor(rowC);
               float rf = fract(rowC);
               float tx = sAlong / 0.27 + mod(rr, 2.0) * 0.5;
               float ti = floor(tx);
               float tf = fract(tx);
               vec2 tfw = fwidth(vec2(tx, rowC));
               float tFar = max(smoothstep(0.18, 0.45, max(tfw.x, tfw.y)), sFlat);
               float shade = 0.74 + 0.3 * smoothstep(0.0, 0.3, rf) - 0.06 * rf;
               float clay = smoothstep(0.18, 0.3, sSat) * step(sC.g, sC.r);
               float barrel = mix(1.0, 0.86 + 0.18 * sin(tf * 3.14159), clay);
               float tv = 0.85 + sHash(vec2(ti, rr)) * 0.28;
               float vj = mix(1.0, smoothstep(0.0, 0.07 + tfw.x, tf) * smoothstep(0.0, 0.07 + tfw.x, 1.0 - tf) * 0.3 + 0.7, 1.0 - clay * 0.6);
               vec3 tile = diffuseColor.rgb * shade * tv * barrel * vj;
               diffuseColor.rgb = mix(tile, diffuseColor.rgb * 0.93, tFar);
               // Manchas de musgo/hollín y cobre con pátina despareja
               float moss = smoothstep(0.62, 0.85, sNoise(vSWP.xz * 0.07 + 4.0));
               diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.78, 0.82, 0.7), moss * 0.45);
               float cu = step(sC.r, sC.g) * smoothstep(0.12, 0.25, sSat);
               diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(0.82, 0.9, 0.86), vec3(1.12, 1.08, 1.0), sNoise(vSWP.xz * 0.25 + vSWP.y)), cu * 0.6);`
            : `// Sillares en lo que es piedra o revoque claro (piezas grandes: muros, torres, puentes)
               // (30/12, realismo) Solo la piedra de verdad lleva sillares: tono cálido y medio (murallas, castillos,
               // basamentos, puentes). Gris frío = hormigón con paneles de encofrado y agujeros de los pasadores; revoque
               // claro = liso, con grano fino y manchones de pintura vieja/nueva (antes todo eran bloques de piedra).
               float big = step(0.3, min(vSSize.x, vSSize.z)) * step(1.6, max(vSSize.x, max(vSSize.y, vSSize.z)));
               float sWarm = smoothstep(0.035, 0.055, sC.r - sC.b);
               float sLow = big * (1.0 - smoothstep(0.3, 0.45, sSat)) * smoothstep(0.12, 0.26, sLum);
               float sLight = smoothstep(0.79, 0.83, sLum);
               float stoneM = sLow * sWarm * (1.0 - sLight);
               float concM = sLow * (1.0 - sWarm) * sVert;
               float stuccoM = sLow * sWarm * sLight * sVert;
               {
                 // Hormigón: paños de 2,4 × 1,2 m, juntas finas, pasadores, tono por paño
                 vec2 cq = vec2(sAlong / 2.4, vSWP.y / 1.2);
                 vec2 cf = fract(cq);
                 vec2 cfw = fwidth(cq);
                 float cFar = smoothstep(0.1, 0.3, max(cfw.x, cfw.y));
                 float cj = (1.0 - smoothstep(0.0, 0.012 + cfw.x, cf.x) * smoothstep(0.0, 0.012 + cfw.x, 1.0 - cf.x))
                          + (1.0 - smoothstep(0.0, 0.02 + cfw.y, cf.y) * smoothstep(0.0, 0.02 + cfw.y, 1.0 - cf.y));
                 vec2 ch = (cf - vec2(0.5)) * vec2(2.4, 1.2);
                 float tie = 1.0 - smoothstep(0.025, 0.045, length(vec2(abs(ch.x) - 0.85, abs(ch.y) - 0.3)));
                 vec3 conc = diffuseColor.rgb * (0.95 + sHash(floor(cq)) * 0.08) * (1.0 - min(cj, 1.0) * 0.16) * (1.0 - tie * 0.35);
                 diffuseColor.rgb = mix(diffuseColor.rgb, mix(conc, diffuseColor.rgb, cFar), concM);
                 // Revoque: manchones grandes (retoques de pintura) y grano fino de cerca
                 float pb = sNoise(vec2(sAlong, vSWP.y) * 0.18 + 7.0) * 0.6 + sNoise(vec2(sAlong, vSWP.y) * 0.05) * 0.4;
                 float gr = sNoise(vec2(sAlong, vSWP.y) * 9.0);
                 vec3 stu = diffuseColor.rgb * (0.94 + smoothstep(0.35, 0.75, pb) * 0.08) * (1.0 + (gr - 0.5) * 0.06 * SF(9.0));
                 diffuseColor.rgb = mix(diffuseColor.rgb, stu, stuccoM);
               }
               vec2 mq = abs(sN.y) > 0.6 ? vSWP.xz / vec2(1.2, 0.9) : vec2(sAlong / 0.95, vSWP.y / 0.44);
               float mr = floor(mq.y);
               mq.x += mod(mr, 2.0) * 0.5 + sHash(vec2(mr, 3.0)) * 0.25;
               vec2 mf = fract(mq);
               vec2 mi = floor(mq);
               vec2 mfw = fwidth(mq);
               float mFar = smoothstep(0.12, 0.35, max(mfw.x, mfw.y));
               float jx = smoothstep(0.015, 0.045 + mfw.x, mf.x) * smoothstep(0.015, 0.045 + mfw.x, 1.0 - mf.x);
               float jy = smoothstep(0.03, 0.08 + mfw.y, mf.y) * smoothstep(0.03, 0.08 + mfw.y, 1.0 - mf.y);
               float bh = sHash(mi);
               float edge = (1.0 - jx * jy);
               vec3 mas = diffuseColor.rgb * (0.8 + bh * 0.32) * mix(vec3(1.0), vec3(1.05, 1.0, 0.92), sHash(mi + 5.0)) * (1.0 - edge * 0.45);
               // Algún sillar más oscuro (piedra de otra cantera o más sucia)
               mas *= 1.0 - step(0.9, sHash(mi + 11.0)) * 0.18;
               // Cara de cada sillar un poco abombada (más clara al centro)
               mas *= 0.95 + 0.07 * sin(mf.x * 3.14159) * sin(mf.y * 3.14159);
               diffuseColor.rgb = mix(diffuseColor.rgb, mix(mas, diffuseColor.rgb * 0.97, mFar), stoneM);
               // Suciedad al pie de las paredes (salpicaduras, humedad) y chorreaduras verticales
               float hb = vSLY * vSSize.y;
               float tall = step(1.2, vSSize.y);
               diffuseColor.rgb *= 1.0 - (1.0 - smoothstep(0.0, 1.6, hb)) * tall * sVert * 0.26;
               float streak = sNoise(vec2(sAlong * 1.8, vSWP.y * 0.06));
               diffuseColor.rgb *= 1.0 - sVert * step(2.5, vSSize.y) * smoothstep(0.55, 0.9, streak) * 0.14 * SF(1.8);
               // Bordes de arriba más claros (gastados por el sol y la lluvia)
               diffuseColor.rgb *= 1.0 + (1.0 - sVert) * 0.04;`
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (sNoise(vSWP.xz * 0.4 + vSWP.y * 0.3) - 0.5) * 0.16, 0.05, 1.0);`,
      )
  }
  mat.customProgramCacheKey = () => `surface-${kind}`
  return mat
}

// Agua de fuentes en movimiento (28/12 "que todas las fuentes tengan movimiento de agua"): estanques con ondas que
// corren y brillitos; chorros y cortinas con franjas que bajan (uTime). Posición del mundo por instancia (vFwp).
function fountainWater(m, kind) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = cityUniforms.uTime
    sh.vertexShader = 'varying vec3 vFwp;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      #ifdef USE_INSTANCING
        vFwp = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
      #else
        vFwp = (modelMatrix * vec4(transformed, 1.0)).xyz;
      #endif`)
    const body = kind === 'pool'
      ? `float w1 = sin(vFwp.x * 1.7 + uTime * 1.9) * sin(vFwp.z * 1.9 - uTime * 1.6);
         float w2 = sin((vFwp.x + vFwp.z) * 3.1 + uTime * 3.3) * 0.5 + sin((vFwp.x - vFwp.z) * 4.3 - uTime * 2.7) * 0.35;
         float w = w1 + w2;
         diffuseColor.rgb *= 0.78 + 0.22 * w;
         diffuseColor.rgb += vec3(0.9, 0.97, 1.0) * pow(max(0.0, w - 0.8), 2.0) * 0.6;`
      : `float s = fract(vFwp.y * 1.4 + uTime * 2.4 + sin(vFwp.x * 5.0 + vFwp.z * 3.0) * 0.3);
         float s2 = fract(vFwp.y * 3.1 + uTime * 4.1 + vFwp.x * 0.7);
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), 0.35 * smoothstep(0.6, 1.0, s) + 0.25 * smoothstep(0.75, 1.0, s2));
         diffuseColor.a *= 0.55 + 0.3 * s + 0.15 * s2;`
    sh.fragmentShader = 'uniform float uTime;\nvarying vec3 vFwp;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + body)
  }
  m.customProgramCacheKey = () => 'fountain-' + kind
  return m
}

export const materials = {
  fountainPool: fountainWater(new THREE.MeshStandardMaterial({ roughness: 0.08, metalness: 0.1, envMapIntensity: 1.3 }), 'pool'),
  fountainJet: fountainWater(new THREE.MeshStandardMaterial({ roughness: 0.2, transparent: true, opacity: 0.85, depthWrite: false, emissive: '#5a7a8a', emissiveIntensity: 0.25 }), 'jet'),
  towers: makeWindowMaterial(),
  houses: makeWindowMaterial({ spacing: 2.2, floor: 2.8, minY: 1.1, lit: 0.6, glass: '#3a4654' }),
  shops: makeWindowMaterial({ spacing: 3.2, floor: 4.2, minY: 0.6, lit: 0.8, glass: '#33505f' }),
  terrain: withGround(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 'terrain'),
  waterPlane: waterMat({ vertexColors: true, color: '#ffffff', roughness: 0.12, metalness: 0.0, transparent: true, opacity: 0.82, clearcoat: 1, clearcoatRoughness: 0.05, ior: 1.33, reflectivity: 0.6, specularIntensity: 1, envMapIntensity: 1.4 }),
  sidewalkHover: new THREE.MeshStandardMaterial({ color: '#cfe6ff', roughness: 0.9, emissive: '#3a6ea5', emissiveIntensity: 0.35 }),
  preview: new THREE.MeshBasicMaterial({ color: '#4fb3ff', transparent: true, opacity: 0.35, depthWrite: false }),
  brushRing: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthTest: false }),
  handleNode: new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false }),
  handleCurve: new THREE.MeshBasicMaterial({ color: '#4fd1ff', depthTest: false }),
  catcher: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  eraseZone: new THREE.MeshBasicMaterial({ color: '#ff4d4d', transparent: true, opacity: 0.22, depthWrite: false }),
  placeHover: new THREE.MeshBasicMaterial({ color: '#4fb3ff', transparent: true, opacity: 0.3, depthWrite: false }),
  plain: surfaceMat(new THREE.MeshStandardMaterial({ roughness: 0.9 }), 'plain'),
  roof: surfaceMat(new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true }), 'roof'),
  cobble: withGround(new THREE.MeshStandardMaterial({ color: '#4a4744', roughness: 0.78, envMapIntensity: 0.35, side: THREE.DoubleSide }), 'cobble'),
  asphalt: withGround(new THREE.MeshStandardMaterial({ color: '#4a4845', roughness: 0.95, envMapIntensity: 0.2, side: THREE.DoubleSide }), 'asphalt'),
  sidewalk: withGround(new THREE.MeshStandardMaterial({ color: '#bcb8b0', roughness: 0.95, envMapIntensity: 0.35 }), 'tiles'),
  grass: withGround(new THREE.MeshStandardMaterial({ color: '#5f8f4a', roughness: 1 }), 'grass'),
  ground: withGround(new THREE.MeshStandardMaterial({ color: '#6d8a58', roughness: 1 }), 'terrain'),
  ballast: withGround(new THREE.MeshStandardMaterial({ color: '#8b8378', roughness: 1, envMapIntensity: 0.3 }), 'asphalt'),
  tramBed: withGround(new THREE.MeshStandardMaterial({ color: '#6c8f52', roughness: 1 }), 'grass'),
  dash: new THREE.MeshStandardMaterial({ color: '#e8e2c8', roughness: 0.8 }),
  pole: new THREE.MeshStandardMaterial({ color: '#2e3238', roughness: 0.6, metalness: 0.4 }),
  // Pintura de auto: base metalizada + barniz brillante que refleja el cielo
  carBody: new THREE.MeshPhysicalMaterial({ roughness: 0.42, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.7 }),
  // Vidrios: oscuros y muy lisos, reflejan el cielo y la ciudad
  carGlass: new THREE.MeshPhysicalMaterial({ color: '#2c3a46', roughness: 0.03, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
  carDetail: carLightsAtNight(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.3, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })),
  lampHead: new THREE.MeshStandardMaterial({ color: '#fff4d6', emissive: '#ffd98a', emissiveIntensity: 0 }),
  trunk: new THREE.MeshStandardMaterial({ color: '#6b4a32', roughness: 1 }),
  trunkLight: new THREE.MeshStandardMaterial({ color: '#e8e4dc', roughness: 0.9 }),
  leaves: new THREE.MeshStandardMaterial({ roughness: 0.85, vertexColors: true }),
  foliage: new THREE.MeshStandardMaterial({ roughness: 0.8, vertexColors: true, map: leafTex, alphaTest: 0.45, side: THREE.DoubleSide }),
  foliageDepth: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafTex, alphaTest: 0.45 }),
  // Copa invisible que solo proyecta sombra (las hojas sueltas hacen titilar la sombra)
  shadowOnly: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
  fronds: new THREE.MeshStandardMaterial({ roughness: 0.75, vertexColors: true, map: frondTex, alphaTest: 0.4, side: THREE.DoubleSide }),
  frondsDepth: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: frondTex, alphaTest: 0.4 }),
  water: new THREE.MeshStandardMaterial({ color: '#4f8fbf', roughness: 0.1, metalness: 0.2 }),
  stone: new THREE.MeshStandardMaterial({ color: '#cfc8ba', roughness: 0.9 }),
}

// Geometrías con la base en y = 0 para poder escalarlas por altura
// Oscurece la parte de abajo de la copa (sombra propia) y aclara la de arriba
function shaded(g, lo = 0.55, hi = 1.12) {
  g = g.index ? g.toNonIndexed() : g
  g.computeBoundingBox()
  const { min, max } = g.boundingBox
  const pos = g.attributes.position
  const col = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - min.y) / (max.y - min.y || 1)
    const k = lo + (hi - lo) * Math.pow(t, 0.8)
    col[i * 3] = k * 0.97
    col[i * 3 + 1] = k
    col[i * 3 + 2] = k * 0.92
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

// Copa hecha de varias bolas irregulares (parece follaje y no una pelota)
function clump(n, seed) {
  let s = seed
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const parts = []
  for (let i = 0; i < n; i++) {
    const g = new THREE.IcosahedronGeometry(i === 0 ? 0.75 : 0.45 + r() * 0.25, 1)
    const p = g.attributes.position
    for (let j = 0; j < p.count; j++) {
      const k = 0.88 + r() * 0.24
      p.setXYZ(j, p.getX(j) * k, p.getY(j) * k, p.getZ(j) * k)
    }
    const a = (i / n) * Math.PI * 2 + r()
    const rad = i === 0 ? 0 : 0.45 + r() * 0.2
    g.translate(Math.cos(a) * rad, i === 0 ? 0 : (r() - 0.35) * 0.6, Math.sin(a) * rad)
    parts.push(g.toNonIndexed())
  }
  const g = mergeGeometries(parts)
  g.scale(1 / 1.2, 1 / 1.2, 1 / 1.2)
  return shaded(g)
}

// Copa de hojas: planos al azar dentro de un elipsoide; normales hacia afuera (luz suave) y más oscuro abajo y adentro
function foliage(n, seed, { rx = 1, ry = 0.9, y0 = 0, card = 0.85 } = {}) {
  let s = seed
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const pos = []
  const nrm = []
  const uv = []
  const col = []
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  for (let i = 0; i < n; i++) {
    const u = r() * 2 - 1
    const th = r() * Math.PI * 2
    const rr = Math.cbrt(0.25 + r() * 0.75)
    const c = new THREE.Vector3(Math.sqrt(1 - u * u) * Math.cos(th) * rx * rr, y0 + u * ry * rr, Math.sqrt(1 - u * u) * Math.sin(th) * rx * rr)
    q.setFromEuler(e.set(r() * Math.PI, r() * Math.PI, r() * Math.PI))
    const sz = card * (0.75 + r() * 0.5)
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]
    const out = c.clone().sub(new THREE.Vector3(0, y0, 0)).normalize()
    for (const [a, b] of corners) {
      const v = new THREE.Vector3(a * sz * 0.5, b * sz * 0.5, 0).applyQuaternion(q).add(c)
      pos.push(v.x, v.y, v.z)
      const nn = v.clone().sub(new THREE.Vector3(0, y0 - ry * 0.3, 0)).normalize().lerp(out, 0.3).normalize()
      nrm.push(nn.x, nn.y, nn.z)
      uv.push((a + 1) / 2, (b + 1) / 2)
      const sh = 0.72 + 0.4 * Math.min(1, Math.max(0, (v.y - y0 + ry) / (2 * ry))) * (0.6 + 0.4 * rr)
      col.push(sh, sh, sh)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  return g
}
// Conífera de ramas: planos en pisos que se angostan hacia la punta (base en y = 0, punta en y = 1)
function coneFoliage(n, seed) {
  let s = seed
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const pos = []
  const nrm = []
  const uv = []
  const col = []
  for (let i = 0; i < n; i++) {
    const y = Math.pow(r(), 0.8) * 0.92
    const a = r() * Math.PI * 2
    const rad = (1 - y) * (0.35 + 0.65 * Math.sqrt(r()))
    const cx = Math.cos(a) * rad
    const cz = Math.sin(a) * rad
    // Rama: plano casi horizontal que cae un poco hacia afuera
    const L = 0.45 * (1 - y) + 0.12
    const W = 0.18 + 0.1 * (1 - y)
    const dx = Math.cos(a)
    const dz = Math.sin(a)
    const quad = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]
    for (const [u, v] of quad) {
      const t = (u + 1) / 2
      const px = cx + dx * (t - 0.5) * L * 2 - dz * v * W * 4 * (1 - y + 0.2)
      const pz = cz + dz * (t - 0.5) * L * 2 + dx * v * W * 4 * (1 - y + 0.2)
      const py = y + 0.06 - t * 0.12
      pos.push(px, py, pz)
      const nn = new THREE.Vector3(dx * 0.6, 0.8, dz * 0.6).normalize()
      nrm.push(nn.x, nn.y, nn.z)
      uv.push(t, (v + 1) / 2)
      const sh = 0.7 + 0.4 * Math.min(1, rad / Math.max(0.05, 1 - y)) * (0.6 + 0.4 * y)
      col.push(sh, sh, sh)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  return g
}

// Palmera: hojas largas que salen del centro y caen en arco
function palmFronds(n = 9) {
  const pos = []
  const nrm = []
  const uv = []
  const col = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (i % 2) * 0.2
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    const seg = 5
    const W = 0.45
    const pt = (t) => {
      const d = t * 1.25
      const y = 0.25 + Math.sin(t * Math.PI * 0.8) * 0.35 - t * t * 0.55 - (i % 3) * 0.05
      return [ca * d, y, sa * d]
    }
    for (let k = 0; k < seg; k++) {
      const t0 = k / seg
      const t1 = (k + 1) / seg
      const p0 = pt(t0)
      const p1 = pt(t1)
      const quad = [[p0, -1, t0], [p1, -1, t1], [p1, 1, t1], [p0, -1, t0], [p1, 1, t1], [p0, 1, t0]]
      for (const [p, sd, t] of quad) {
        pos.push(p[0] - sa * sd * W, p[1], p[2] + ca * sd * W)
        nrm.push(ca * 0.3, 0.95, sa * 0.3)
        uv.push(t, (sd + 1) / 2)
        const sh = 0.75 + 0.25 * (1 - t)
        col.push(sh, sh, sh)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  return g
}

// Conífera de tres pisos
function conifer() {
  const parts = [0, 0.3, 0.58].map((y, i) => new THREE.ConeGeometry(1 - i * 0.28, 0.5 - i * 0.05, 9, 1).translate(0, y + 0.25, 0).toNonIndexed())
  return shaded(mergeGeometries(parts), 0.5, 1.1)
}

// ---------- Autos ----------
// Perfil lateral (x = largo, y = alto) que se extruye a lo ancho con bordes redondeados.
// A-B = parabrisas, C-D = luneta: el vidrio se dibuja entre esos puntos.
export const CAR_KINDS = {
  sedan: { L: 4.5, W: 1.82, wy: 0.33, wx: 1.38, pts: [[-2.25, 0.3], [2.25, 0.3], [2.25, 0.74], [1.25, 0.95], [0.55, 1.42], [-0.85, 1.42], [-1.55, 1.0], [-2.25, 0.92]], A: 3, B: 4, C: 5, D: 6 },
  hatch: { L: 3.9, W: 1.74, wy: 0.31, wx: 1.25, pts: [[-1.95, 0.3], [1.95, 0.3], [1.95, 0.72], [1.2, 0.9], [0.4, 1.45], [-1.55, 1.45], [-1.95, 1.15], [-1.95, 0.7]], A: 3, B: 4, C: 5, D: 6 },
  suv: { L: 4.7, W: 1.95, wy: 0.4, wx: 1.45, pts: [[-2.35, 0.42], [2.35, 0.42], [2.35, 1.0], [1.45, 1.16], [0.75, 1.78], [-2.05, 1.8], [-2.35, 1.5], [-2.35, 0.95]], A: 3, B: 4, C: 5, D: 6 },
  van: { L: 5.2, W: 2.0, wy: 0.38, wx: 1.7, pts: [[-2.6, 0.38], [2.6, 0.38], [2.6, 0.95], [2.25, 1.25], [1.55, 2.2], [-2.5, 2.22], [-2.6, 2.0], [-2.6, 0.95]], A: 3, B: 4, C: 5, D: 6 },
  // Auto chiquito de ciudad
  mini: { L: 3.2, W: 1.6, wy: 0.28, wx: 1.0, pts: [[-1.6, 0.28], [1.6, 0.28], [1.6, 0.68], [1.05, 0.85], [0.45, 1.42], [-1.3, 1.42], [-1.6, 1.12], [-1.6, 0.66]], A: 3, B: 4, C: 5, D: 6 },
  // Camión con caja
  camion: { L: 7.6, W: 2.4, wy: 0.5, wx: 2.7, pts: [[-3.8, 0.55], [3.8, 0.55], [3.8, 1.45], [3.55, 2.5], [2.4, 2.6], [2.3, 3.5], [-3.8, 3.5], [-3.8, 1.2]], A: 2, B: 3, C: 4, D: 2 },
  // Patrullero (sedán con balizas) y ambulancia (furgón con balizas y franja)
  policia: { L: 4.6, W: 1.84, wy: 0.33, wx: 1.4, pts: [[-2.3, 0.3], [2.3, 0.3], [2.3, 0.74], [1.28, 0.95], [0.56, 1.42], [-0.88, 1.42], [-1.58, 1.0], [-2.3, 0.92]], A: 3, B: 4, C: 5, D: 6, extra: 'policia' },
  ambulancia: { L: 5.6, W: 2.1, wy: 0.4, wx: 1.85, pts: [[-2.8, 0.4], [2.8, 0.4], [2.8, 1.0], [2.45, 1.3], [1.8, 2.25], [-2.75, 2.45], [-2.8, 2.25], [-2.8, 1.0]], A: 3, B: 4, C: 5, D: 6, extra: 'ambulancia' },
  moto: { L: 2.1, W: 0.8, moto: true },
  // Taxi (2/1/2027): sedán con el cartel TAXI en el techo y franja a cuadros
  taxi: { L: 4.5, W: 1.82, wy: 0.33, wx: 1.38, pts: [[-2.25, 0.3], [2.25, 0.3], [2.25, 0.74], [1.25, 0.95], [0.55, 1.42], [-0.85, 1.42], [-1.55, 1.0], [-2.25, 0.92]], A: 3, B: 4, C: 5, D: 6, extra: 'taxi' },
  // Moto estacionada (sin conductor): Cars la usa para toda moto parada (concesionarias, estacionamientos)
  motoP: { L: 2.1, W: 0.8, moto: true, noRider: true },
  // Autobomba: cabina roja y caja con escalera
  bomberos: { L: 8.2, W: 2.5, wy: 0.52, wx: 3.0, pts: [[-4.1, 0.55], [4.1, 0.55], [4.1, 1.5], [3.85, 2.55], [2.7, 2.7], [2.6, 3.0], [-4.1, 3.0], [-4.1, 1.2]], A: 2, B: 3, C: 4, D: 2, extra: 'bomberos' },
}
// Vehículos con balizas y sirena; la versión "E" (en emergencia) tiene las balizas prendidas
export const EMERGENCY = ['policia', 'ambulancia', 'bomberos']
export const CAR_KIND_LIST = Object.keys(CAR_KINDS)
const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
function painted(g, color) {
  const c = new THREE.Color(color)
  const n = g.attributes.position.count
  const arr = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3))
  return g.index ? g.toNonIndexed() : g
}
// Moto con su conductor (casco y campera); el color de la moto va en el cuerpo
function motoGeometries(lo, rider = true) {
  const body = mergeGeometries([
    new THREE.BoxGeometry(0.9, 0.32, 0.34).translate(0.15, 0.78, 0),
    new THREE.BoxGeometry(0.55, 0.22, 0.3).translate(0.65, 0.95, 0).rotateZ(0),
    new THREE.BoxGeometry(0.5, 0.18, 0.3).translate(-0.55, 0.72, 0),
  ].map((g) => g.toNonIndexed()))
  const parts = []
  for (const x of [-0.72, 0.72]) {
    parts.push(painted(new THREE.CylinderGeometry(0.33, 0.33, 0.12, 16).rotateX(Math.PI / 2).translate(x, 0.33, 0), '#141516'))
    parts.push(painted(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 10).rotateX(Math.PI / 2).translate(x, 0.33, 0), '#9aa0a6'))
  }
  parts.push(painted(new THREE.BoxGeometry(0.06, 0.6, 0.06).translate(0.72, 0.7, 0).rotateZ(0), '#2a2d31'))
  parts.push(painted(new THREE.BoxGeometry(0.06, 0.06, 0.7).translate(0.78, 1.12, 0), '#2a2d31'))
  parts.push(painted(new THREE.BoxGeometry(0.06, 0.12, 0.16).translate(1.02, 0.98, 0), '#fff3cf'))
  parts.push(painted(new THREE.BoxGeometry(0.06, 0.1, 0.14).translate(-0.82, 0.86, 0), '#c0261d'))
  parts.push(painted(new THREE.BoxGeometry(0.6, 0.1, 0.32).translate(-0.15, 0.98, 0), '#1b1c1e'))
  // Conductor
  if (rider) {
    parts.push(painted(new THREE.BoxGeometry(0.34, 0.62, 0.42).translate(-0.12, 1.32, 0), '#2d3a4a'))
    parts.push(painted(new THREE.BoxGeometry(0.5, 0.14, 0.14).translate(0.3, 1.42, 0.17), '#2d3a4a'))
    parts.push(painted(new THREE.BoxGeometry(0.5, 0.14, 0.14).translate(0.3, 1.42, -0.17), '#2d3a4a'))
    parts.push(painted(new THREE.BoxGeometry(0.5, 0.16, 0.16).translate(0.1, 0.95, 0.2), '#22262b'))
    parts.push(painted(new THREE.BoxGeometry(0.5, 0.16, 0.16).translate(0.1, 0.95, -0.2), '#22262b'))
    parts.push(painted(new THREE.SphereGeometry(0.17, 12, 8).translate(-0.08, 1.8, 0), '#d9dde1'))
    parts.push(painted(new THREE.BoxGeometry(0.06, 0.1, 0.24).translate(0.08, 1.8, 0), '#1d2731'))
  }
  const detail = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))
  for (const g of [body, detail]) {
    g.rotateY(-Math.PI / 2)
    g.computeVertexNormals()
  }
  return { body, detail }
}

// Corre cada lado de un polígono convexo en paralelo: d = metros hacia afuera (un número o uno por lado)
function offsetPoly(pts, d) {
  const D = Array.isArray(d) ? d : pts.map(() => d)
  const n = pts.length
  let area = 0
  for (let i = 0; i < n; i++) area += pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1]
  const sg = area > 0 ? 1 : -1
  const nrm = (a, b) => {
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const l = Math.hypot(dx, dy) || 1
    return [(dy / l) * sg, (-dx / l) * sg]
  }
  // Cada vértice = cruce de los dos lados corridos
  return pts.map((p, i) => {
    const j = (i - 1 + n) % n
    const a = pts[j]
    const b = pts[(i + 1) % n]
    const n1 = nrm(a, p)
    const n2 = nrm(p, b)
    const p1 = [p[0] + n1[0] * D[j], p[1] + n1[1] * D[j]]
    const d1 = [p[0] - a[0], p[1] - a[1]]
    const p2 = [p[0] + n2[0] * D[i], p[1] + n2[1] * D[i]]
    const d2 = [b[0] - p[0], b[1] - p[1]]
    const den = d1[0] * d2[1] - d1[1] * d2[0]
    if (Math.abs(den) < 1e-6) return p1
    const t = ((p2[0] - p1[0]) * d2[1] - (p2[1] - p1[1]) * d2[0]) / den
    return [p1[0] + d1[0] * t, p1[1] + d1[1] * t]
  })
}
// lo = versión para lejos (> CAR_LOD_D m, el auto mide pocos píxeles): misma silueta, colores y vidrios, con menos
// segmentos en curvas y ruedas y sin los detalles de centímetros (rayos, manijas, líneas de puertas, parrilla)
function carGeometries(kind, lit, lo = false) {
  const RED = lit ? '#ff0a12' : '#5e1418'
  const BLUE = lit ? '#0a3cff' : '#1b2a5e'
  const K = CAR_KINDS[kind]
  if (K.moto) return motoGeometries(lo, !K.noRider)
  const P = K.pts
  const big = ['van', 'ambulancia', 'camion', 'bomberos'].includes(kind)
  const y0 = P[0][1]
  const belt = Math.min(P[K.A][1], P[K.D][1])
  const roofY = Math.max(...P.map((p) => p[1]))
  // Silueta con los huecos de las ruedas recortados en la chapa
  const r = K.wy * 1.2
  const shape = new THREE.Shape()
  shape.moveTo(P[0][0], P[0][1])
  for (const cx of [-K.wx, K.wx]) {
    shape.lineTo(cx - r, y0)
    shape.absarc(cx, y0, r, Math.PI, 0, true)
  }
  // Esquinas redondeadas (capó, parabrisas, techo, baúl): curvas en vez de quiebres
  shape.lineTo(P[1][0], P[1][1])
  const n = P.length
  for (let i = 2; i < n; i++) {
    const p = P[i]
    const a = P[i - 1]
    const b = P[(i + 1) % n]
    const la = Math.hypot(p[0] - a[0], p[1] - a[1])
    const lb = Math.hypot(b[0] - p[0], b[1] - p[1])
    const rr = Math.min(big ? 0.12 : i === K.A ? 0.15 : 0.32, la * 0.4, lb * 0.4)
    const s0 = [p[0] + ((a[0] - p[0]) * rr) / la, p[1] + ((a[1] - p[1]) * rr) / la]
    const s1 = [p[0] + ((b[0] - p[0]) * rr) / lb, p[1] + ((b[1] - p[1]) * rr) / lb]
    shape.lineTo(s0[0], s0[1])
    shape.quadraticCurveTo(p[0], p[1], s1[0], s1[1])
  }
  shape.closePath()
  const bev = 0.1
  const body = new THREE.ExtrudeGeometry(shape, { depth: K.W - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: 0.07, bevelSegments: lo ? 1 : 3, curveSegments: lo ? 3 : 10 })
  body.translate(0, 0, -(K.W - bev * 2) / 2)
  // Forma real: la cabina se angosta hacia el techo y la trompa y la cola se redondean vistas desde arriba
  const tumble = big ? 0.05 : 0.15
  const sculpt = (g) => {
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const up = Math.min(1, Math.max(0, (y - belt) / Math.max(0.3, roofY - belt)))
      const ax = Math.abs(x) / (K.L / 2)
      const t = Math.min(1, Math.max(0, (ax - 0.72) / 0.28))
      const nose = big ? 0.04 : 0.11
      pos.setZ(i, pos.getZ(i) * (1 - tumble * up) * (1 - nose * t * t))
      // Techo apenas curvo (más bajo en los bordes)
      if (y > roofY - 0.05 && !big) pos.setY(i, y - Math.abs(pos.getZ(i)) * 0.04)
    }
    pos.needsUpdate = true
    return g
  }
  sculpt(body)
  // Vidrios: laterales, parabrisas y luneta (geometría aparte, con reflejo)
  const glassPts = [lerp2(P[K.A], P[K.B], 0.14), lerp2(P[K.A], P[K.B], 0.8), lerp2(P[K.D], P[K.C], 0.8), lerp2(P[K.D], P[K.C], 0.12)]
  // El bisel de la chapa la agranda 7 cm: el vidrio se corre 9 cm hacia afuera para asomar (parabrisas y luneta)
  const gp = offsetPoly(glassPts, [0.09, -0.08, 0.09, 0])
  const glass = new THREE.ExtrudeGeometry(new THREE.Shape(gp.map(([x, y]) => new THREE.Vector2(x, y))), { depth: K.W + 0.03, bevelEnabled: false })
  glass.translate(0, 0, -(K.W + 0.03) / 2)
  sculpt(glass)
  const parts = []
  const side = (sz, off = 0.035) => sz * (K.W / 2 + off)
  // Parantes y marco negro de las ventanas
  if (K.A !== K.D) {
    const mid = (P[K.B][0] + P[K.C][0]) / 2 - 0.15
    // Solo en los costados (si cruzaran el auto, desde adentro serían paredes negras)
    for (const sz of [-1, 1]) {
      parts.push(painted(new THREE.BoxGeometry(0.14, P[K.B][1] - P[K.A][1] - 0.02, 0.06).translate(mid, (P[K.A][1] + P[K.B][1]) / 2, sz * (K.W / 2 + 0.0)), '#121417'))
      parts.push(painted(new THREE.BoxGeometry(Math.abs(P[K.A][0] - P[K.D][0]) - 0.1, 0.05, 0.06).translate((P[K.A][0] + P[K.D][0]) / 2, belt + 0.02, sz * (K.W / 2 + 0.0)), '#121417'))
    }
  }
  // Ruedas: cubierta, llanta con rayos y maza; adentro, el pasaruedas oscuro
  for (const sx of [-1, 1]) {
    parts.push(painted(new THREE.CylinderGeometry(r * 0.98, r * 0.98, K.W - 0.34, lo ? 6 : 16, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(sx * K.wx, y0, 0), '#0b0c0d'))
    for (const sz of [-1, 1]) {
      const z = sz * (K.W / 2 - 0.15)
      if (lo) {
        parts.push(painted(new THREE.CylinderGeometry(K.wy, K.wy, 0.27, 10).rotateX(Math.PI / 2).translate(sx * K.wx, K.wy, z), '#151618'))
        parts.push(painted(new THREE.CylinderGeometry(K.wy * 0.62, K.wy * 0.62, 0.285, 8).rotateX(Math.PI / 2).translate(sx * K.wx, K.wy, z), big ? '#9a9fa5' : '#c3c8cd'))
        continue
      }
      parts.push(painted(new THREE.CylinderGeometry(K.wy, K.wy, 0.27, 20).rotateX(Math.PI / 2).translate(sx * K.wx, K.wy, z), '#151618'))
      parts.push(painted(new THREE.CylinderGeometry(K.wy * 0.82, K.wy * 0.82, 0.275, 20).rotateX(Math.PI / 2).translate(sx * K.wx, K.wy, z), '#1c1d1f'))
      parts.push(painted(new THREE.CylinderGeometry(K.wy * 0.62, K.wy * 0.62, 0.285, 18).rotateX(Math.PI / 2).translate(sx * K.wx, K.wy, z), big ? '#9a9fa5' : '#c3c8cd'))
      parts.push(painted(new THREE.CylinderGeometry(K.wy * 0.5, K.wy * 0.5, 0.29, 18).rotateX(Math.PI / 2).translate(sx * K.wx, K.wy, z), '#2a2c2f'))
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2
        parts.push(painted(new THREE.BoxGeometry(0.07, K.wy * 0.95, 0.03).translate(0, K.wy * 0.25, 0).rotateZ(a).translate(sx * K.wx, K.wy, z + sz * 0.145), big ? '#9a9fa5' : '#c3c8cd'))
      }
      parts.push(painted(new THREE.CylinderGeometry(K.wy * 0.16, K.wy * 0.16, 0.3, 10).rotateX(Math.PI / 2).translate(sx * K.wx, K.wy, z), '#8d9196'))
    }
  }
  // Paragolpes envolventes, zócalos, parrilla, faros, luces traseras, espejos y manijas
  const fy = P[2][1]
  const hl = big ? 0.1 : 0.12
  for (const sx of [-1, 1]) parts.push(painted(new THREE.BoxGeometry(0.2, 0.24, K.W - 0.1).translate(sx * (K.L / 2 - 0.02), y0 + 0.12, 0), '#202225'))
  for (const sz of [-1, 1]) parts.push(painted(new THREE.BoxGeometry(K.wx * 2 - r * 2 - 0.1, 0.12, 0.04).translate(0, y0 + 0.07, side(sz, -0.02)), '#1a1c1f'))
  parts.push(painted(new THREE.BoxGeometry(0.06, 0.18, K.W * 0.42).translate(K.L / 2 + 0.02, fy - 0.2, 0), '#0f1012'))
  if (!lo) for (let i = 0; i < 3; i++) parts.push(painted(new THREE.BoxGeometry(0.065, 0.015, K.W * 0.4).translate(K.L / 2 + 0.025, fy - 0.26 + i * 0.06, 0), '#6b6f74'))
  for (const sz of [-1, 1]) {
    parts.push(painted(new THREE.BoxGeometry(0.08, hl, 0.42).translate(K.L / 2 - 0.01, fy - 0.13, sz * (K.W / 2 - 0.3)), '#fff3cf'))
    parts.push(painted(new THREE.BoxGeometry(0.06, 0.05, 0.3).translate(K.L / 2 - 0.005, fy - 0.24, sz * (K.W / 2 - 0.3)), '#e8930f'))
    parts.push(painted(new THREE.BoxGeometry(0.08, 0.14, 0.42).translate(-K.L / 2 + 0.005, P[7][1] - 0.2, sz * (K.W / 2 - 0.28)), '#c0261d'))
    parts.push(painted(new THREE.BoxGeometry(0.2, 0.13, 0.05).translate(-K.L / 2 + 0.12, P[7][1] - 0.2, side(sz, -0.08)), '#c0261d'))
    // Espejo con pie
    parts.push(painted(new THREE.BoxGeometry(0.2, 0.13, 0.2).translate(P[K.A][0] - 0.12, belt + 0.1, side(sz, 0.1)), '#141619'))
    if (!lo) parts.push(painted(new THREE.BoxGeometry(0.05, 0.12, 0.02).translate(P[K.A][0] - 0.17, belt + 0.11, side(sz, 0.2)), '#9fb3c2'))
    // Líneas de puertas y manijas
    if (!lo && (!big || kind === 'van')) {
      const xs = kind === 'van' ? [P[K.A][0] - 0.05, P[K.A][0] - 1.0] : [P[K.A][0] - 0.05, (P[K.B][0] + P[K.C][0]) / 2 - 0.15, ...(kind === 'hatch' || kind === 'mini' ? [] : [P[K.D][0] + 0.25])]
      for (const x of xs) parts.push(painted(new THREE.BoxGeometry(0.018, belt - y0 - 0.12, 0.012).translate(x, (belt + y0) / 2 + 0.04, side(sz, -0.003)), '#1a1c1f'))
      for (const x of xs.slice(1)) parts.push(painted(new THREE.BoxGeometry(0.16, 0.035, 0.03).translate(x + 0.22, belt - 0.15, side(sz, 0.0)), '#c8ccd0'))
    }
  }
  // Patente
  parts.push(painted(new THREE.BoxGeometry(0.04, 0.12, 0.5).translate(-K.L / 2 - 0.02, y0 + 0.36, 0), '#f2f2f2'))
  const roofX = (P[K.C][0] + P[K.B][0]) / 2
  if (K.extra === 'policia') {
    // Balizas roja y azul (titilan), franja azul y letras en la puerta
    parts.push(painted(new THREE.BoxGeometry(0.34, 0.14, 0.62).translate(roofX, roofY + 0.04, -0.33), RED))
    parts.push(painted(new THREE.BoxGeometry(0.34, 0.14, 0.62).translate(roofX, roofY + 0.04, 0.33), BLUE))
    for (const sz of [-1, 1]) parts.push(painted(new THREE.BoxGeometry(K.L * 0.72, 0.16, 0.02).translate(-0.05, 0.72, side(sz, 0.0)), '#1f3f8f'))
  }
  if (K.extra === 'taxi') {
    parts.push(painted(new THREE.BoxGeometry(0.3, 0.05, 0.86).translate(roofX, roofY + 0.025, 0), '#1a1a1a'))
    parts.push(painted(new THREE.BoxGeometry(0.26, 0.2, 0.8).translate(roofX, roofY + 0.15, 0), '#fff4b0'))
    for (const sz of [-1, 1])
      for (let i = 0; i < (lo ? 0 : 14); i++)
        for (let r = 0; r < 2; r++) parts.push(painted(new THREE.BoxGeometry(0.2, 0.07, 0.012).translate(-1.4 + i * 0.2, 0.62 + r * 0.07, side(sz, 0.0)), (i + r) % 2 ? '#f4f4f2' : '#141414'))
  }
  if (K.extra === 'ambulancia') {
    parts.push(painted(new THREE.BoxGeometry(0.3, 0.16, 0.5).translate(P[K.B][0] - 0.2, P[K.B][1] + 0.12, -0.45), RED))
    parts.push(painted(new THREE.BoxGeometry(0.3, 0.16, 0.5).translate(P[K.B][0] - 0.2, P[K.B][1] + 0.12, 0.45), BLUE))
    for (const sz of [-1, 1]) {
      parts.push(painted(new THREE.BoxGeometry(K.L * 0.92, 0.22, 0.02).translate(0, 1.05, side(sz)), '#d32f2f'))
      // Cruz en el costado
      parts.push(painted(new THREE.BoxGeometry(0.62, 0.18, 0.02).translate(-1.1, 1.65, side(sz, 0.0)), '#d32f2f'))
      parts.push(painted(new THREE.BoxGeometry(0.18, 0.62, 0.02).translate(-1.1, 1.65, side(sz, 0.0)), '#d32f2f'))
    }
  }
  if (K.extra === 'bomberos') {
    // Balizas sobre la cabina, escalera arriba, franja blanca y persianas laterales
    parts.push(painted(new THREE.BoxGeometry(0.3, 0.16, 0.55).translate(P[K.B][0] - 0.3, P[K.C][1] + 0.1, -0.55), RED))
    parts.push(painted(new THREE.BoxGeometry(0.3, 0.16, 0.55).translate(P[K.B][0] - 0.3, P[K.C][1] + 0.1, 0.55), BLUE))
    for (const sz of [-0.45, 0.45]) parts.push(painted(new THREE.BoxGeometry(6.4, 0.08, 0.08).translate(-0.9, 3.25, sz), '#c9ccd0'))
    for (let i = 0; i < (lo ? 0 : 13); i++) parts.push(painted(new THREE.BoxGeometry(0.06, 0.06, 0.9).translate(-4 + i * 0.52, 3.25, 0), '#c9ccd0'))
    for (const x of [-3.6, 1.6]) parts.push(painted(new THREE.BoxGeometry(0.12, 0.25, 0.12).translate(x, 3.1, 0), '#3a3d42'))
    for (const sz of [-1, 1]) {
      parts.push(painted(new THREE.BoxGeometry(K.L * 0.96, 0.14, 0.02).translate(0, 1.3, side(sz)), '#f2f2f2'))
      for (let i = 0; i < 4; i++) parts.push(painted(new THREE.BoxGeometry(1.2, 1.1, 0.02).translate(-3.3 + i * 1.4, 2.1, side(sz, 0.03)), '#a8adb3'))
    }
  }
  if (kind === 'camion') {
    // Separación entre cabina y caja, y puertas traseras
    parts.push(painted(new THREE.BoxGeometry(0.08, 2.9, K.W + 0.02).translate(2.25, 2.0, 0), '#3a3d42'))
    parts.push(painted(new THREE.BoxGeometry(0.04, 2.6, 0.04).translate(-K.L / 2 - 0.03, 2.1, 0), '#3a3d42'))
  }
  const detail = sculpt(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))))
  // El frente del auto mira a +z (igual que las cajas)
  for (const g of [body, detail, glass]) {
    g.rotateY(-Math.PI / 2)
    g.computeVertexNormals()
  }
  return { body, detail, glass }
}
export const carGeos = Object.fromEntries([...CAR_KIND_LIST.map((k) => [k, carGeometries(k, false)]), ...EMERGENCY.map((k) => [k + 'E', carGeometries(k, true)])])
// Autos de lejos (ver carGeometries lo): a más de CAR_LOD_D m de la cámara
export const CAR_LOD_D = 220
export const carGeosLo = Object.fromEntries([...CAR_KIND_LIST.map((k) => [k, carGeometries(k, false, true)]), ...EMERGENCY.map((k) => [k + 'E', carGeometries(k, true, true)])])
export const DRAW_KINDS = [...CAR_KIND_LIST, ...EMERGENCY.map((k) => k + 'E')]

// Farol: poste fino con base y farola tipo linterna
const lampPole = mergeGeometries([
  new THREE.CylinderGeometry(0.24, 0.3, 0.5, 8).translate(0, 0.25, 0),
  new THREE.CylinderGeometry(0.07, 0.12, 5.1, 8).translate(0, 2.95, 0),
  new THREE.CylinderGeometry(0.22, 0.1, 0.25, 6).translate(0, 5.45, 0),
  new THREE.ConeGeometry(0.45, 0.4, 6).translate(0, 6.3, 0),
  new THREE.SphereGeometry(0.08, 6, 4).translate(0, 6.55, 0),
].map((g) => (g.index ? g.toNonIndexed() : g)))
const lampLantern = new THREE.CylinderGeometry(0.36, 0.22, 0.6, 6).translate(0, 5.85, 0)
// Columna moderna (avenidas, autopistas): caño cónico de 9 m + brazo hacia la calle (+z) + luminaria LED plana
const lampPoleModern = mergeGeometries([
  new THREE.CylinderGeometry(0.2, 0.26, 0.6, 8).translate(0, 0.3, 0),
  new THREE.CylinderGeometry(0.07, 0.13, 8.9, 8).translate(0, 4.75, 0),
  new THREE.BoxGeometry(0.09, 0.09, 2.3).translate(0, 9.12, 1.05),
  new THREE.BoxGeometry(0.42, 0.16, 0.95).translate(0, 9.08, 2.25),
].map((g) => (g.index ? g.toNonIndexed() : g)))
const lampLED = new THREE.BoxGeometry(0.36, 0.05, 0.85).translate(0, 8.98, 2.25)

// Techo a cuatro aguas con cumbrera (largo en x)
function hipRoof(r = 0.24) {
  const v = [
    [-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5], [-r, 1, 0], [r, 1, 0],
  ]
  const tris = [[3, 2, 5], [3, 5, 4], [1, 0, 4], [1, 4, 5], [2, 1, 5], [0, 3, 4], [0, 1, 2], [0, 2, 3]]
  const pos = []
  for (const t of tris) for (const i of t) pos.push(...v[i])
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  return g
}

export const geometries = {
  // Edificios con aristas apenas redondeadas: agarran la luz y no se ven como cajas
  building: new RoundedBoxGeometry(1, 1, 1, 2, 0.025).translate(0, 0.5, 0),
  lampPole,
  lampLantern,
  lampPoleModern,
  lampLED,
  hipRoof: hipRoof(),
  box: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
  disc: new THREE.CylinderGeometry(1, 1, 1, 24).translate(0, 0.5, 0),
  sphere: new THREE.SphereGeometry(1, 12, 8),
  roof: new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0),
  trunk: new THREE.CylinderGeometry(0.18, 0.25, 1, 6).translate(0, 0.5, 0),
  crown: foliage(34, 5, { rx: 0.95, ry: 0.8, card: 0.9 }),
  crownRound: foliage(52, 11, { rx: 1.0, ry: 0.85, card: 0.8 }),
  cone: coneFoliage(90, 23),
  crownShadow: new THREE.IcosahedronGeometry(0.85, 1),
  coneShadow: new THREE.ConeGeometry(0.85, 1, 8).translate(0, 0.5, 0),
  coneSolid: conifer(),
  palm: palmFronds(),
}
