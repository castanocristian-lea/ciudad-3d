import * as THREE from 'three'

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
        bool alongZ = abs(vWNormal.x) > 0.5;
        vec2 fc = alongZ ? vec2(vWPos.z, vWPos.y) : vec2(vWPos.x, vWPos.y);
        float facePos = alongZ ? vWPos.x : vWPos.z;
        vec2 cell = vec2(fc.x / ${spacing.toFixed(2)}, fc.y / ${floor.toFixed(2)});
        vec2 f = fract(cell);
        float bWin = step(0.2, f.x) * step(f.x, 0.8) * step(0.25, f.y) * step(f.y, 0.78);
        bWin *= side * step(${minY.toFixed(2)}, vWPos.y);
        float bHash = fract(sin(dot(floor(cell) + floor(facePos * 0.37), vec2(12.9898, 78.233))) * 43758.5453);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${g.r.toFixed(3)}, ${g.g.toFixed(3)}, ${g.b.toFixed(3)}), bWin * 0.85);`,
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

export const materials = {
  towers: makeWindowMaterial(),
  houses: makeWindowMaterial({ spacing: 2.2, floor: 2.8, minY: 1.1, lit: 0.6, glass: '#3a4654' }),
  plain: new THREE.MeshStandardMaterial({ roughness: 0.9 }),
  roof: new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true }),
  asphalt: new THREE.MeshStandardMaterial({ color: '#3b3d42', roughness: 0.95 }),
  sidewalk: new THREE.MeshStandardMaterial({ color: '#b9b5ad', roughness: 0.95 }),
  grass: new THREE.MeshStandardMaterial({ color: '#5f8f4a', roughness: 1 }),
  ground: new THREE.MeshStandardMaterial({ color: '#6d8a58', roughness: 1 }),
  dash: new THREE.MeshStandardMaterial({ color: '#e8e2c8', roughness: 0.8 }),
  pole: new THREE.MeshStandardMaterial({ color: '#2e3238', roughness: 0.6, metalness: 0.4 }),
  lampHead: new THREE.MeshStandardMaterial({ color: '#fff4d6', emissive: '#ffd98a', emissiveIntensity: 0 }),
  trunk: new THREE.MeshStandardMaterial({ color: '#6b4a32', roughness: 1 }),
  leaves: new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }),
  water: new THREE.MeshStandardMaterial({ color: '#4f8fbf', roughness: 0.1, metalness: 0.2 }),
  stone: new THREE.MeshStandardMaterial({ color: '#cfc8ba', roughness: 0.9 }),
}

// Geometrías con la base en y = 0 para poder escalarlas por altura
export const geometries = {
  box: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
  roof: new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0),
  trunk: new THREE.CylinderGeometry(0.18, 0.25, 1, 6).translate(0, 0.5, 0),
  crown: new THREE.IcosahedronGeometry(1, 0),
}
