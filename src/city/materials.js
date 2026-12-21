import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Valor compartido 0 = día, 1 = noche. Lo mueve <Environment />.
export const cityUniforms = { uNight: { value: 0 } }

// Material con ventanas dibujadas por shader según la posición en el mundo,
// así no se estiran aunque el edificio sea alto o ancho.
export function makeWindowMaterial({ spacing = 2.6, floor = 3.2, minY = 3.4, lit = 0.45, glass = '#2b3a4a' } = {}) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05 })
  const g = new THREE.Color(glass)
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = cityUniforms.uNight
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
        '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNormal;\nuniform float uNight;',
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
        vec3 bGlass = vec3(${g.r.toFixed(3)}, ${g.g.toFixed(3)}, ${g.b.toFixed(3)});
        bGlass = mix(bGlass, vec3(0.55, 0.68, 0.8), step(0.72, bHash) * 0.45);
        bGlass = mix(bGlass, vec3(0.86, 0.82, 0.74), step(bHash, 0.12) * 0.6);
        bGlass *= mix(0.5, 1.0, smoothstep(0.0, 0.12, 0.78 - f.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, bGlass, bWin * 0.9);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.2, bWin);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float bOn = step(1.0 - ${lit.toFixed(2)}, bHash);
        totalEmissiveRadiance += bWin * bOn * uNight * vec3(1.0, 0.78, 0.45) * 1.6;`,
      )
  }
  mat.customProgramCacheKey = () => `win-${spacing}-${floor}-${minY}-${lit}`
  return mat
}

// Textura procedural según la posición en el mundo (pasto, vereda, asfalto, tierra)
function withGround(mat, kind) {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGPos;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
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
        float gHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float gNoise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(gHash(i), gHash(i+vec2(1,0)), f.x), mix(gHash(i+vec2(0,1)), gHash(i+vec2(1,1)), f.x), f.y); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 gq = vGPos.xz;
        ${
          kind === 'grass'
            ? `float gn = gNoise(gq * 0.08) * 0.6 + gNoise(gq * 0.5) * 0.3 + gNoise(gq * 3.0) * 0.1;
               diffuseColor.rgb *= 0.72 + gn * 0.5;
               diffuseColor.rgb *= 0.96 + step(0.5, fract(dot(gq, vec2(0.7071, 0.7071)) / 6.0)) * 0.06;
               diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.08, 0.78), smoothstep(0.62, 0.8, gNoise(gq * 0.03)) * 0.5);`
            : kind === 'tiles'
              ? `vec2 tf = fract(gq / 1.5);
                 float tl = 1.0 - step(0.05, tf.x) * step(0.05, tf.y);
                 float tn = gHash(floor(gq / 1.5));
                 diffuseColor.rgb *= (0.94 + tn * 0.1) * (1.0 - tl * 0.18);`
              : kind === 'asphalt'
                ? `float an = gNoise(gq * 0.6) * 0.5 + gNoise(gq * 4.0) * 0.5;
                   diffuseColor.rgb *= 0.88 + an * 0.22;
                   diffuseColor.rgb *= 1.0 - smoothstep(0.7, 0.85, gNoise(gq * 0.05 + 7.0)) * 0.12;`
                : `float tn2 = gNoise(gq * 0.02) * 0.5 + gNoise(gq * 0.15) * 0.35 + gNoise(gq * 1.2) * 0.15;
                   diffuseColor.rgb *= 0.84 + tn2 * 0.32;`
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
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSky;')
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

export const materials = {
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
  plain: new THREE.MeshStandardMaterial({ roughness: 0.9 }),
  roof: new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true }),
  asphalt: withGround(new THREE.MeshStandardMaterial({ color: '#3b3d42', roughness: 0.95, side: THREE.DoubleSide }), 'asphalt'),
  sidewalk: withGround(new THREE.MeshStandardMaterial({ color: '#bcb8b0', roughness: 0.95 }), 'tiles'),
  grass: withGround(new THREE.MeshStandardMaterial({ color: '#5f8f4a', roughness: 1 }), 'grass'),
  ground: withGround(new THREE.MeshStandardMaterial({ color: '#6d8a58', roughness: 1 }), 'terrain'),
  ballast: withGround(new THREE.MeshStandardMaterial({ color: '#8b8378', roughness: 1 }), 'asphalt'),
  tramBed: withGround(new THREE.MeshStandardMaterial({ color: '#6c8f52', roughness: 1 }), 'grass'),
  dash: new THREE.MeshStandardMaterial({ color: '#e8e2c8', roughness: 0.8 }),
  pole: new THREE.MeshStandardMaterial({ color: '#2e3238', roughness: 0.6, metalness: 0.4 }),
  lampHead: new THREE.MeshStandardMaterial({ color: '#fff4d6', emissive: '#ffd98a', emissiveIntensity: 0 }),
  trunk: new THREE.MeshStandardMaterial({ color: '#6b4a32', roughness: 1 }),
  leaves: new THREE.MeshStandardMaterial({ roughness: 0.85, vertexColors: true }),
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

// Conífera de tres pisos
function conifer() {
  const parts = [0, 0.3, 0.58].map((y, i) => new THREE.ConeGeometry(1 - i * 0.28, 0.5 - i * 0.05, 9, 1).translate(0, y + 0.25, 0).toNonIndexed())
  return shaded(mergeGeometries(parts), 0.5, 1.1)
}

export const geometries = {
  box: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
  disc: new THREE.CylinderGeometry(1, 1, 1, 24).translate(0, 0.5, 0),
  sphere: new THREE.SphereGeometry(1, 12, 8),
  roof: new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0),
  trunk: new THREE.CylinderGeometry(0.18, 0.25, 1, 6).translate(0, 0.5, 0),
  crown: clump(3, 5),
  crownRound: clump(5, 11),
  cone: conifer(),
  palm: shaded(new THREE.ConeGeometry(1, 0.35, 8, 1).translate(0, 0.17, 0), 0.7, 1.15),
}
