import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Html } from '@react-three/drei'
import { CAR_KIND_LIST, CAR_LOD_D, CUT_N, carGeos, carGeosLo, cityUniforms, cutUniforms, materials, geometries, sameCar, setLampLights, subUniforms, SUB_N, withGround } from './materials'
import { BASE_Y, SEG, WATER_Y, WORLD } from './constants'
import { heightAt, terrainDirty } from './model'
import { Signals, Traffic, live } from './Traffic'
import { makeClub } from './music'
import { flagMaterial } from './flags'
import { CruiseShips } from './Ports'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Música de las discotecas: se escucha la más cercana a quien maneja, camina o mira (la cámara)
function ClubMusic({ spots }) {
  const club = useMemo(() => makeClub(), [])
  useEffect(() => () => club.stop(), [club])
  useFrame(({ camera }) => {
    const P = live.player ? { x: live.player.x, y: camera.position.y, z: live.player.z } : camera.position
    let best = null
    for (const m of spots || []) {
      const d = Math.hypot(m.x - P.x, (m.y - P.y) * 0.6, m.z - P.z)
      if (!best || d < best.d) best = { d, m }
    }
    if (!best || best.d > 110 || document.hidden) return club.update(null, 0, 0)
    // Adentro / en la puerta (< 16 m): fuerte y clara; más lejos se apaga y queda solo el bajo
    const d = best.d
    const vol = d < 16 ? 1 : Math.pow(1 - (d - 16) / 94, 1.6)
    const open = d < 16 ? 1 : Math.max(0, 1 - (d - 16) / 30) * 0.35
    club.update(best.m.kind, vol, open)
  })
  return null
}

const noRaycast = () => null

// Muchas cajas iguales en una sola llamada de dibujo
// Luz desde abajo sobre fachadas (portones del casco viejo): de noche, un baño de luz cálida que sube y se apaga,
// más el foquito en el piso. Planos con degradé y mezcla aditiva (no son luces reales: no cuestan nada)
const upTex = (() => {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 128
  const g = c.getContext('2d')
  const gr = g.createLinearGradient(0, 128, 0, 0)
  gr.addColorStop(0, 'rgba(255,214,150,1)')
  gr.addColorStop(0.12, 'rgba(255,205,140,0.6)')
  gr.addColorStop(0.45, 'rgba(255,195,125,0.22)')
  gr.addColorStop(1, 'rgba(255,190,120,0)')
  g.fillStyle = gr
  g.fillRect(0, 0, 64, 128)
  // Bordes laterales suaves (el haz se abre)
  const side = g.createLinearGradient(0, 0, 64, 0)
  side.addColorStop(0, 'rgba(0,0,0,1)')
  side.addColorStop(0.4, 'rgba(0,0,0,0)')
  side.addColorStop(0.6, 'rgba(0,0,0,0)')
  side.addColorStop(1, 'rgba(0,0,0,1)')
  g.globalCompositeOperation = 'destination-out'
  g.fillStyle = side
  g.fillRect(0, 0, 64, 128)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
})()
const upMat = new THREE.MeshBasicMaterial({ map: upTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })
const upGeo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0)
const upFixMat = new THREE.MeshBasicMaterial({ color: '#fff1c8', toneMapped: false })
const upFixGeo = new THREE.BoxGeometry(0.22, 0.08, 0.3)
// Pozo de luz de cada farol sobre el piso (de noche): disco aditivo con degradé, cálido en faroles clásicos,
// más blanco en columnas modernas (corrido hacia la calle, debajo del brazo)
const lampPoolTex = (() => {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  gr.addColorStop(0, 'rgba(255,255,255,1)')
  gr.addColorStop(0.35, 'rgba(255,255,255,0.55)')
  gr.addColorStop(0.7, 'rgba(255,255,255,0.15)')
  gr.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = gr
  g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
})()
const poolGeoUp = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
const mkPool = (color) => new THREE.MeshBasicMaterial({ map: lampPoolTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 })
const warmPool = mkPool('#ffcb8f')
const coolPool = mkPool('#e8eeff')
const warmPoolMap = (l) => ({ x: l.x, y: l.y + 0.04, z: l.z, sx: 13 * (l.s || 1), sy: 0.01, sz: 13 * (l.s || 1) })
const coolPoolMap = (l) => { const o = l.off ?? 2.3; return { x: l.x + Math.sin(l.ry || 0) * o, y: l.y + 0.04, z: l.z + Math.cos(l.ry || 0) * o, sx: 22, sy: 0.01, sz: 22 } }
// Luz real de los faroles: posición del foco y radio (+ cálida, − LED blanca) → materials.setLampLights (textura
// de grilla que leen todos los materiales). Reemplaza a las manchas pintadas (LampPools).
function LampLights({ lamps }) {
  useEffect(() => {
    const out = []
    for (const l of lamps) {
      if (l.modern || l.led) {
        const ry = l.ry || 0
        out.push({ x: l.x + Math.sin(ry) * 2.25, y: l.y + 8.9, z: l.z + Math.cos(ry) * 2.25, r: l.modern ? -22 : -15 })
      } else out.push({ x: l.x, y: l.y + 5.75, z: l.z, r: l.bare ? 13 : 17 })
    }
    setLampLights(out)
  }, [lamps])
  return null
}

function LampPools({ warm, cool }) {
  useFrame(() => {
    const n = cityUniforms.uNight.value
    warmPool.opacity = n * 0.3
    coolPool.opacity = n * 0.24
    warmPool.visible = coolPool.visible = n > 0.02
  })
  return (
    <>
      <Chunked items={warm} geometry={poolGeoUp} material={warmPool} map={warmPoolMap} castShadow={false} detail={900} />
      <Chunked items={cool} geometry={poolGeoUp} material={coolPool} map={coolPoolMap} castShadow={false} detail={900} />
    </>
  )
}

// Humo de chimeneas (L.smoke {x,y,z,s,dark}): bocanadas que suben, se agrandan, se corren con el viento y se
// desvanecen. Un solo InstancedBufferGeometry (8 bocanadas por chimenea) con billboard en el shader y uTime.
const SMOKE_N = 16
function Smoke({ items }) {
  const geo = useMemo(() => {
    if (!items.length) return null
    const g = new THREE.InstancedBufferGeometry()
    const q = new THREE.PlaneGeometry(1, 1)
    g.index = q.index
    g.setAttribute('position', q.attributes.position)
    g.setAttribute('uv', q.attributes.uv)
    const n = items.length * SMOKE_N
    const pos = new Float32Array(n * 3)
    const inf = new Float32Array(n * 4)
    items.forEach((it, i) => {
      for (let k = 0; k < SMOKE_N; k++) {
        const j = i * SMOKE_N + k
        pos.set([it.x, it.y, it.z], j * 3)
        const h = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
        inf.set([(k + (h - Math.floor(h)) * 0.6) / SMOKE_N, it.s || 1, it.dark ? 1 : 0, i * 0.37], j * 4)
      }
    })
    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(pos, 3))
    g.setAttribute('iInf', new THREE.InstancedBufferAttribute(inf, 4))
    g.instanceCount = n
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6)
    return g
  }, [items])
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: cityUniforms.uTime, uNight: cityUniforms.uNight },
        vertexShader: `
          attribute vec3 iPos; attribute vec4 iInf; uniform float uTime;
          varying vec2 vUv; varying float vLife; varying float vDark;
          void main() {
            float life = fract(uTime * 0.05 + iInf.x + iInf.w);
            vLife = life; vDark = iInf.z; vUv = uv;
            float sz = iInf.y * (2.2 + life * 11.0);
            vec3 c = iPos + vec3(life * life * 14.0 + sin(life * 6.0 + iInf.w) * 1.2, life * 30.0, life * 5.0 + cos(life * 5.0 + iInf.w));
            vec4 mv = modelViewMatrix * vec4(c, 1.0);
            mv.xy += position.xy * sz;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          uniform float uNight; varying vec2 vUv; varying float vLife; varying float vDark;
          void main() {
            vec2 d = vUv - 0.5;
            float r = length(d) * 2.0;
            float n = sin(d.x * 13.0 + vLife * 9.0) * sin(d.y * 11.0 - vLife * 7.0) * 0.12;
            float a = smoothstep(1.0, 0.25, r + n) * smoothstep(0.0, 0.08, vLife) * (1.0 - vLife) * (1.0 - vLife) * mix(0.5, 0.55, vDark);
            vec3 col = mix(vec3(0.93, 0.94, 0.95), vec3(0.42, 0.41, 0.40), vDark) * mix(1.0, 0.25, uNight);
            gl_FragColor = vec4(col, a);
          }`,
      }),
    [],
  )
  if (!geo) return null
  return <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={5} />
}

function Uplights({ items }) {
  const planes = useRef()
  const fixes = useRef()
  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    items.forEach((u, i) => {
      o.position.set(u.x, u.y, u.z)
      o.rotation.set(0, u.ry, 0)
      o.scale.set(u.w, u.h, 1)
      o.updateMatrix()
      planes.current?.setMatrixAt(i, o.matrix)
      o.position.set(u.fx.x, u.y + 0.28, u.fx.z)
      o.scale.set(1, 1, 1)
      o.updateMatrix()
      fixes.current?.setMatrixAt(i, o.matrix)
    })
    if (planes.current) planes.current.instanceMatrix.needsUpdate = true
    if (fixes.current) fixes.current.instanceMatrix.needsUpdate = true
  }, [items])
  useFrame(() => {
    const n = cityUniforms.uNight.value
    upMat.opacity = n * 0.7
    upFixMat.color.setRGB(0.25 + n * 2.5, 0.24 + n * 2.3, 0.2 + n * 1.8)
  })
  if (!items.length) return null
  return (
    <>
      <instancedMesh key={'up' + items.length} ref={planes} args={[upGeo, upMat, items.length]} frustumCulled={false} raycast={() => null} renderOrder={3} />
      <instancedMesh key={'fx' + items.length} ref={fixes} args={[upFixGeo, upFixMat, items.length]} frustumCulled={false} raycast={() => null} />
    </>
  )
}

// Subte: luces fijas (tubos y paneles, siempre prendidos) y zonas sin faldones (las más cercanas a la cámara)
const lightBoxMat = new THREE.MeshBasicMaterial({ color: '#fff3dc', toneMapped: false })
// Piezas del subte: material liso (sin los sillares/tejas que el material de la ciudad le pone a lo grande y gris)
const subMat = new THREE.MeshStandardMaterial({ roughness: 0.82, envMapIntensity: 0.3 })
// Bajo tierra la luz es siempre la misma (29/12: "de noche abajo se apaga; nunca llega el sol"): debajo de −1 m cada
// pieza suma su propio color como luz (como si la iluminaran los tubos), de día y de noche; en pisos, baldosas de 0,6 m
subMat.onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vSubW;\nvarying vec3 vSubN;')
    .replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
      {
        mat4 mm = modelMatrix;
        #ifdef USE_INSTANCING
          mm = modelMatrix * instanceMatrix;
        #endif
        vSubW = (mm * vec4(position, 1.0)).xyz;
        vSubN = normalize(mat3(mm) * normal);
      }`
    )
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vSubW;\nvarying vec3 vSubN;')
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      {
        float under = smoothstep(-0.6, -2.4, vSubW.y);
        if (abs(vSubN.y) > 0.6 && vSubN.y > 0.0) {
          vec2 g = abs(fract(vSubW.xz / 0.6) - 0.5);
          vec2 fw = fwidth(vSubW.xz / 0.6);
          float line = smoothstep(0.5 - max(fw.x, fw.y) * 1.5, 0.5, max(g.x, g.y));
          diffuseColor.rgb *= mix(1.0, 0.78, line * under);
        }
        totalEmissiveRadiance += diffuseColor.rgb * 0.62 * under;
      }`
    )
}
function SubZones({ zones }) {
  const last = useRef(-1)
  useFrame(({ camera, clock }) => {
    const t = clock.elapsedTime
    if (t - last.current < 0.5) return
    last.current = t
    const U = subUniforms
    if (!zones?.length) {
      U.uSubN.value = 0
      U.camIn = false
      return
    }
    const c = camera.position
    const near = zones.length <= SUB_N ? zones : [...zones].sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z)).slice(0, SUB_N)
    let top = -1e9
    near.forEach((z, i) => {
      U.uSubA.value[i].set(z.x, z.z, z.c, z.s)
      U.uSubB.value[i].set(z.hw, z.hd, z.y0, z.y1)
      top = Math.max(top, z.y1)
    })
    U.uSubN.value = near.length
    U.uSubTop.value = top
    // ¿La cámara está bajo tierra? (adentro de una estación/pasillo, o en un túnel: más de 6 m bajo el nivel 0) →
    // Environment deja la luz de ambiente como de día (30/12: "los subtes se oscurecen a la noche adentro")
    U.camIn = c.y < -6 || near.some((z) => {
      const dx = c.x - z.x, dz = c.z - z.z
      return c.y > z.y0 && c.y < z.y1 && Math.abs(dx * z.c - dz * z.s) < z.hw && Math.abs(dx * z.s + dz * z.c) < z.hd
    })
  })
  useEffect(() => () => void (subUniforms.uSubN.value = 0), [])
  return null
}

// Canchas iluminadas de noche (L.fieldLights {x,y,z,w,d,ry}): plano aditivo blanco con borde suave sobre el piso de
// la cancha, opacidad × uNight (las torres de luz de estadios y clubes)
const fieldTex = (() => {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  const im = g.createImageData(64, 64)
  for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) {
    const u = Math.abs(i / 31.5 - 1)
    const v = Math.abs(j / 31.5 - 1)
    const a = Math.max(0, 1 - Math.max(0, Math.max(u, v) - 0.8) / 0.2) * (0.85 + 0.15 * (1 - Math.hypot(u, v) / 1.42))
    const k = (j * 64 + i) * 4
    im.data[k] = im.data[k + 1] = 255
    im.data[k + 2] = 240
    im.data[k + 3] = Math.round(a * 255)
  }
  g.putImageData(im, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
})()
const fieldMat = new THREE.MeshBasicMaterial({ map: fieldTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
const fieldGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
function FieldLights({ items }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    items.forEach((f, i) => {
      o.position.set(f.x, f.y, f.z)
      o.rotation.set(0, f.ry || 0, 0)
      o.scale.set(f.w, 1, f.d)
      o.updateMatrix()
      ref.current?.setMatrixAt(i, o.matrix)
      ref.current?.setColorAt(i, new THREE.Color(f.tint || '#5f9f52'))
    })
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true
    if (ref.current?.instanceColor) ref.current.instanceColor.needsUpdate = true
  }, [items])
  useFrame(() => {
    fieldMat.opacity = cityUniforms.uNight.value * 0.55
  })
  if (!items.length) return null
  return <instancedMesh key={'fl' + items.length} ref={ref} args={[fieldGeo, fieldMat, items.length]} frustumCulled={false} raycast={() => null} renderOrder={3} />
}

// Listas grandes repartidas por la ciudad: en parcelas de INST_TILE m (cada una con su esfera). Se ve igual, pero la
// placa saltea las parcelas fuera de cámara y fuera de la sombra (antes los árboles, faroles y casas de toda la ciudad
// se dibujaban enteros en cada cuadro, también en la pasada de sombra que cubre solo lo que se mira). Solo sin
// eventos (con onPointerDown el instanceId tiene que ser el índice de items)
const INST_TILE = 800
export function Instanced({ items, map, ...rest }) {
  const tiles = useMemo(() => {
    if (items.length < 400 || Object.keys(rest).some((k) => k.startsWith('on'))) return null
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
    const T = items.map((it) => {
      const t = map(it)
      ;(x0 = Math.min(x0, t.x)), (x1 = Math.max(x1, t.x)), (z0 = Math.min(z0, t.z)), (z1 = Math.max(z1, t.z))
      return t
    })
    if (x1 - x0 < INST_TILE * 2 && z1 - z0 < INST_TILE * 2) return null
    const m = new Map()
    items.forEach((it, i) => {
      const k = Math.floor(T[i].x / INST_TILE) + ',' + Math.floor(T[i].z / INST_TILE)
      let a = m.get(k)
      if (!a) m.set(k, (a = []))
      a.push(it)
    })
    return [...m]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, map])
  if (!tiles) return <InstancedRaw items={items} map={map} {...rest} />
  return tiles.map(([k, its]) => <InstancedRaw key={k} items={its} map={map} {...rest} />)
}
function InstancedRaw({ items, geometry, material, map, castShadow = true, receiveShadow = true, ...rest }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const o = new THREE.Object3D()
    const c = new THREE.Color()
    items.forEach((item, i) => {
      const t = map(item)
      o.position.set(t.x, t.y ?? 0, t.z)
      o.rotation.order = 'YXZ'
      o.rotation.set(t.rx ?? 0, t.ry ?? 0, 0)
      o.scale.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1)
      o.updateMatrix()
      mesh.setMatrixAt(i, o.matrix)
      if (t.color) mesh.setColorAt(i, c.set(t.color))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [items, map])
  if (!items.length) return null
  return (
    <instancedMesh
      key={items.length}
      ref={ref}
      args={[geometry, material, items.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      raycast={rest.onPointerDown ? undefined : noRaycast}
      {...rest}
    />
  )
}

// Lo mismo que Instanced pero en parcelas de `tile` m: cada parcela es su propio InstancedMesh con su esfera →
// la placa saltea lo que queda fuera de cámara (y fuera de la sombra). Las piezas chicas (< 1,5 m: cordones, rayas,
// postes, ventanitas) se dibujan solo a menos de `detail` m (de más lejos miden menos de un píxel); las planas
// (pintura, ≤ 6 cm) no proyectan sombra (no se ve). Antes: 286.000 cajas dibujadas 2 veces por cuadro.
export function Chunked({ items, map, tile = 600, detail = 1600, castShadow = true, ...rest }) {
  const groups = useMemo(() => {
    const m = new Map()
    for (const it of items) {
      const t = map(it)
      const small = Math.max(Math.abs(t.sx ?? 1), Math.abs(t.sy ?? 1), Math.abs(t.sz ?? 1)) < 1.5
      const flat = Math.abs(t.sy ?? 1) <= 0.06
      const ix = Math.floor(t.x / tile)
      const iz = Math.floor(t.z / tile)
      const k = ix + ',' + iz + (small ? 's' : 'b') + (flat ? 'f' : '')
      let g = m.get(k)
      if (!g) m.set(k, (g = { k, x0: ix * tile, z0: iz * tile, small, flat, items: [] }))
      g.items.push(it)
    }
    return [...m.values()]
  }, [items, map, tile])
  const refs = useRef({})
  const tick = useRef(0)
  useFrame(({ camera }) => {
    if (tick.current++ % 12) return
    const p = camera.position
    for (const g of groups) {
      if (!g.small) continue
      const o = refs.current[g.k]
      if (!o) continue
      const dx = Math.max(g.x0 - p.x, 0, p.x - g.x0 - tile)
      const dz = Math.max(g.z0 - p.z, 0, p.z - g.z0 - tile)
      o.visible = Math.hypot(dx, dz, Math.max(0, p.y - 40)) < detail
    }
  })
  return groups.map((g) => (
    <group key={g.k} ref={(o) => { refs.current[g.k] = o }}>
      <Instanced items={g.items} map={map} castShadow={castShadow && !g.flat} {...rest} />
    </group>
  ))
}

// Vidrio transparente de verdad (ventanas y puertas de locales por dentro: L.glass)
const glassMat = new THREE.MeshPhysicalMaterial({ color: '#d6ecf5', transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0, depthWrite: false, envMapIntensity: 1.2 })
const boxMap = (b) => ({ x: b.x, y: b.y, z: b.z, rx: b.rx, ry: b.ry, sx: b.w, sy: b.h, sz: b.d, color: b.color })
const dashMap = (d) => ({ x: d.x, y: d.y, z: d.z, ry: d.ry, sx: 0.25, sy: 0.02, sz: 2.2 })
// top = losa de ese espesor (esquina elevada); si no, columna desde abajo (tapa el terreno)
const discMap = (n) => (n.top ? { x: n.x, y: n.y - n.top, z: n.z, sx: n.r, sy: n.top + 0.05, sz: n.r } : { x: n.x, y: BASE_Y, z: n.z, sx: n.r, sy: n.y + 0.05 - BASE_Y, sz: n.r })
const cylMap = (c) => ({ x: c.x, y: c.y, z: c.z, sx: c.r, sy: c.h, sz: c.r, rx: c.rx, ry: c.ry, color: c.color })
const trunkMap = (t) => ({ x: t.x, z: t.z, y: t.y, sx: t.s, sy: 3 * t.s, sz: t.s })
const crownMap = (t) => ({ x: t.x, z: t.z, y: t.y + 4 * t.s, sx: 2.2 * t.s, sy: 2.6 * t.s, sz: 2.2 * t.s, ry: t.x * 0.37, color: t.color })
// Especies: copa redonda, conífera (cono en capas), álamo (alto y fino) y palmera
const treeKind = (t) => {
  if (t.kind) return t.kind
  const h = Math.abs(Math.sin(t.x * 12.9898 + t.z * 78.233) * 43758.5453) % 1
  return h < 0.4 ? 'redondo' : h < 0.52 ? 'copa' : h < 0.65 ? 'conifera' : h < 0.75 ? 'alamo' : h < 0.81 ? 'abedul' : h < 0.87 ? 'arce' : h < 0.91 ? 'jacaranda' : h < 0.94 ? 'cerezo' : h < 0.97 ? 'cipres' : 'olivo'
}
// Especies nuevas: tronco [ancho, alto, claro?] y copa {forma, altura, ancho, alto, colores}
const SPECIES = {
  abedul: { trunk: [0.55, 6.5, true], crown: ['crownRound', 5.2, 1.7, 3.4, ['#8fbf4a', '#9ccc54', '#7fae42']] },
  sauce: { trunk: [1.1, 3], crown: ['crownRound', 2.4, 3.8, 3.8, ['#9ab84a', '#a8c45a', '#8aa840']] },
  cipres: { trunk: [0.6, 1.2], crown: ['cone', 0.6, 1.0, 10, ['#2f4a2a', '#34512d', '#2a4426']] },
  jacaranda: { trunk: [0.9, 3.4], crown: ['crownRound', 4.2, 3.4, 2.1, ['#8e6bc9', '#9a78d4', '#7f5fba', '#a585dc']] },
  cerezo: { trunk: [0.8, 2.8], crown: ['crownRound', 3.3, 2.7, 2.2, ['#f0a8c4', '#f6bcd2', '#e996b8']] },
  arce: { trunk: [0.9, 3.2], crown: ['crownRound', 4.0, 2.9, 2.8, ['#d9622b', '#e8a33a', '#b8322a', '#c77c2a', '#e2c04a']] },
  olivo: { trunk: [1.4, 1.7], crown: ['crown', 2.2, 2.5, 1.7, ['#8a9a6a', '#7f9160', '#94a476']] },
  pinoPinonero: { trunk: [0.9, 8], crown: ['crownRound', 7.6, 4.2, 1.5, ['#3f6a35', '#4a7540', '#365e2f']] },
}
const hash01 = (t) => Math.abs(Math.sin(t.x * 3.17 + t.z * 7.31) * 9137.5) % 1
const speciesTrunk = (sp) => (t) => ({ x: t.x, z: t.z, y: t.y, sx: sp.trunk[0] * t.s, sy: sp.trunk[1] * t.s, sz: sp.trunk[0] * t.s })
const speciesCrown = (sp) => (t) => ({ x: t.x, z: t.z, y: t.y + sp.crown[1] * t.s, sx: sp.crown[2] * t.s, sy: sp.crown[3] * t.s, sz: sp.crown[2] * t.s, ry: t.x, color: sp.crown[4][Math.floor(hash01(t) * sp.crown[4].length)] })
// Copas de hojas: material con hojas recortadas (y su sombra recortada); las coníferas siguen siendo conos
const leafMat = () => ({ material: materials.foliage, castShadow: false })
// Copa = hojas (sin sombra) + forma lisa invisible que proyecta una sombra estable
function Crown({ items, geo, map }) {
  return (
    <>
      <Instanced items={items} geometry={geometries[geo]} {...leafMat()} map={map} />
      <Instanced items={items} geometry={geo === 'cone' ? geometries.coneShadow : geometries.crownShadow} material={materials.shadowOnly} receiveShadow={false} map={map} />
    </>
  )
}
const SPECIES_MAPS = Object.fromEntries(Object.entries(SPECIES).map(([k, sp]) => [k, [speciesTrunk(sp), speciesCrown(sp)]]))
function SpeciesTrees({ kind, items }) {
  const sp = SPECIES[kind]
  const [tm, cm] = SPECIES_MAPS[kind]
  return (
    <>
      <Instanced items={items} geometry={geometries.trunk} material={sp.trunk[2] ? materials.trunkLight : materials.trunk} map={tm} />
      <Crown items={items} geo={sp.crown[0]} map={cm} />
    </>
  )
}
const tint = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString()
const roundMap = (t) => ({ x: t.x, z: t.z, y: t.y + 4.2 * t.s, sx: 2.9 * t.s, sy: 2.6 * t.s, sz: 2.9 * t.s, ry: t.z, color: t.color })
const coneLowMap = (t) => ({ x: t.x, z: t.z, y: t.y + 1.2 * t.s, sx: 2.1 * t.s, sy: 7.5 * t.s, sz: 2.1 * t.s, ry: t.x, color: tint(t.color, 0.78) })
const coneTopMap = (t) => ({ x: t.x, z: t.z, y: t.y + 4 * t.s, sx: 1.4 * t.s, sy: 3.6 * t.s, sz: 1.4 * t.s, ry: t.z, color: tint(t.color, 0.85) })
const poplarMap = (t) => ({ x: t.x, z: t.z, y: t.y + 5 * t.s, sx: 1.1 * t.s, sy: 4.2 * t.s, sz: 1.1 * t.s, ry: t.x, color: tint(t.color, 1.05) })
const palmTrunkMap = (t) => ({ x: t.x, z: t.z, y: t.y, sx: 0.7 * t.s, sy: 7 * t.s, sz: 0.7 * t.s })
const palmMap = (t) => ({ x: t.x, z: t.z, y: t.y + 7 * t.s, sx: 3 * t.s, sy: 2.2 * t.s, sz: 3 * t.s, ry: t.x, color: t.color })
const tallTrunkMap = (t) => ({ x: t.x, z: t.z, y: t.y, sx: t.s * 0.8, sy: 5 * t.s, sz: t.s * 0.8 })

export function Trees({ trees }) {
  const g = useMemo(() => {
    const out = { redondo: [], copa: [], conifera: [], alamo: [], palmera: [], ...Object.fromEntries(Object.keys(SPECIES).map((k) => [k, []])) }
    for (const t of trees) (out[treeKind(t)] || out.redondo).push(t)
    return out
  }, [trees])
  const short = useMemo(() => [...g.redondo, ...g.copa, ...g.conifera], [g])
  return (
    <>
      <Instanced items={short} geometry={geometries.trunk} material={materials.trunk} map={trunkMap} />
      <Instanced items={g.alamo} geometry={geometries.trunk} material={materials.trunk} map={tallTrunkMap} />
      <Crown items={g.copa} geo="crown" map={crownMap} />
      <Crown items={g.redondo} geo="crownRound" map={roundMap} />
      <Crown items={g.conifera} geo="cone" map={coneLowMap} />
      <Crown items={g.alamo} geo="crownRound" map={poplarMap} />
      <Instanced items={g.palmera} geometry={geometries.trunk} material={materials.trunk} map={palmTrunkMap} />
      <Instanced items={g.palmera} geometry={geometries.palm} material={materials.fronds} castShadow={false} map={palmMap} />
      {Object.keys(SPECIES).map((k) => g[k].length > 0 && <SpeciesTrees key={k} kind={k} items={g[k]} />)}
    </>
  )
}
const poleMap = (l) => ({ x: l.x, z: l.z, y: l.y })
const headMap = (l) => ({ x: l.x, z: l.z, y: l.y })
const ryMap = (l) => ({ x: l.x, z: l.z, y: l.y, ry: l.ry || 0 })
const carMap = (c) => ({ x: c.x, y: c.y, z: c.z, ry: c.ry, rx: c.rx, color: c.color })
const plainMap = (c) => ({ x: c.x, y: c.y, z: c.z, ry: c.ry, rx: c.rx })

// Autos con forma: carrocería (color de cada auto) + vidrios, ruedas y luces
// Estacionados en parcelas de CAR_TILE m (cada una con su esfera: la placa saltea las que quedan fuera de cámara).
// Las parcelas con algún punto a menos de CAR_LOD_D m de la cámara van con el auto completo; las demás con la
// versión de lejos (misma silueta y colores, sin detalles de centímetros)
const CAR_TILE = 250
function CarSet({ items, geos }) {
  return CAR_KIND_LIST.map((k) =>
    items[k].length ? (
      <group key={k}>
        <Instanced items={items[k]} geometry={geos[k].body} material={materials.carBody} map={carMap} />
        <Instanced items={items[k]} geometry={geos[k].detail} material={materials.carDetail} map={plainMap} castShadow={false} />
        {geos[k].glass && <Instanced items={items[k]} geometry={geos[k].glass} material={materials.carGlass} map={plainMap} castShadow={false} />}
      </group>
    ) : null,
  )
}
function Cars({ cars, hide }) {
  const tiles = useMemo(() => {
    const m = new Map()
    // Los que circulan los dibuja el tránsito (Traffic); acá quedan los estacionados
    for (const c of cars) {
      if (sameCar(c, hide) || !(c.parked || c.ri === undefined)) continue
      const ix = Math.floor(c.x / CAR_TILE)
      const iz = Math.floor(c.z / CAR_TILE)
      const key = ix + ',' + iz
      let t = m.get(key)
      if (!t) m.set(key, (t = { key, x0: ix * CAR_TILE, z0: iz * CAR_TILE, items: Object.fromEntries(CAR_KIND_LIST.map((k) => [k, []])) }))
      ;(t.items[c.kind === 'moto' ? 'motoP' : c.kind] || t.items.sedan).push(c)
    }
    return [...m.values()]
  }, [cars, hide])
  const refs = useRef({})
  const tick = useRef(0)
  useFrame(({ camera }) => {
    if (tick.current++ % 6) return
    const p = camera.position
    for (const t of tiles) {
      const r = refs.current[t.key]
      if (!r?.hi || !r?.lo) continue
      const dx = Math.max(t.x0 - p.x, 0, p.x - t.x0 - CAR_TILE)
      const dz = Math.max(t.z0 - p.z, 0, p.z - t.z0 - CAR_TILE)
      const near = Math.hypot(dx, dz, Math.max(0, p.y - 3)) < CAR_LOD_D + 10
      r.hi.visible = near
      r.lo.visible = !near
    }
  })
  return tiles.map((t) => (
    <group key={t.key}>
      <group ref={(o) => ((refs.current[t.key] ||= {}).hi = o)}>
        <CarSet items={t.items} geos={carGeos} />
      </group>
      <group visible={false} ref={(o) => ((refs.current[t.key] ||= {}).lo = o)}>
        <CarSet items={t.items} geos={carGeosLo} />
      </group>
    </group>
  ))
}

// Techos: a cuatro aguas (cumbrera sobre el lado largo) o pirámide si es casi cuadrado
const squareish = (r) => Math.abs(r.w - r.d) < 0.15 * Math.max(r.w, r.d)
const hipMap = (b) => (b.d > b.w ? { x: b.x, y: b.y, z: b.z, ry: (b.ry || 0) + Math.PI / 2, sx: b.d, sy: b.h, sz: b.w, color: b.color } : boxMap(b))
function Roofs({ roofs }) {
  const [pyr, hip] = useMemo(() => {
    const a = []
    const b = []
    for (const r of roofs) (squareish(r) ? a : b).push(r)
    return [a, b]
  }, [roofs])
  return (
    <>
      <Instanced items={pyr} geometry={geometries.roof} material={materials.roof} map={boxMap} />
      <Instanced items={hip} geometry={geometries.hipRoof} material={materials.roof} map={hipMap} />
    </>
  )
}

// ---------- Terreno y agua ----------
const SAND = new THREE.Color('#d2c290')
const DEEP = new THREE.Color('#1d4b5c')
const SHALLOW = new THREE.Color('#5aa39a')
const MEADOW = new THREE.Color('#6f9154')
const GRASS = new THREE.Color('#5c7f45')
const FORESTG = new THREE.Color('#3f5f34')
const DIRT = new THREE.Color('#8a7656')
const ROCK = new THREE.Color('#7a7268')
const ROCK2 = new THREE.Color('#5e5852')
const SNOW = new THREE.Color('#f4f6f8')
const tmp = new THREE.Color()
const tmp2 = new THREE.Color()
const hh = (x, z) => {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453
  return s - Math.floor(s)
}
export function Terrain({ terrain, rev }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(WORLD, WORLD, SEG, SEG)
    g.rotateX(-Math.PI / 2)
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3))
    return g
  }, [])
  // Parcelas de 150 × 150 celdas que COMPARTEN los mismos datos (posición, normal, color: un solo buffer en la placa;
  // la edición parcial sigue igual) con su propio índice y esfera → se dibuja solo lo que está a la vista (antes los
  // 2,25 millones de vértices iban enteros dos veces por cuadro: imagen y sombra)
  const chunks = useMemo(() => {
    const out = []
    const N = SEG + 1
    const CH = 150
    const P = geo.attributes.position
    for (let r0 = 0; r0 < SEG; r0 += CH)
      for (let c0 = 0; c0 < SEG; c0 += CH) {
        const r1 = Math.min(SEG, r0 + CH)
        const c1 = Math.min(SEG, c0 + CH)
        const idx = new Uint32Array((r1 - r0) * (c1 - c0) * 6)
        let k = 0
        for (let iy = r0; iy < r1; iy++)
          for (let ix = c0; ix < c1; ix++) {
            const a = ix + N * iy
            const b = ix + N * (iy + 1)
            const c = ix + 1 + N * (iy + 1)
            const d = ix + 1 + N * iy
            idx[k++] = a; idx[k++] = b; idx[k++] = d
            idx[k++] = b; idx[k++] = c; idx[k++] = d
          }
        const g = new THREE.BufferGeometry()
        for (const name of Object.keys(geo.attributes)) g.setAttribute(name, geo.attributes[name])
        g.setIndex(new THREE.BufferAttribute(idx, 1))
        const ax = P.getX(c0 + N * r0)
        const az = P.getZ(c0 + N * r0)
        const bx = P.getX(c1 + N * r1)
        const bz = P.getZ(c1 + N * r1)
        const hx = Math.abs(bx - ax) / 2
        const hz = Math.abs(bz - az) / 2
        // Alturas posibles: de −200 a 1500 m (generoso: la esfera solo sirve para saltear lo que no se ve)
        g.boundingSphere = new THREE.Sphere(new THREE.Vector3((ax + bx) / 2, 650, (az + bz) / 2), Math.hypot(hx, hz, 850))
        g.boundingBox = new THREE.Box3(new THREE.Vector3(Math.min(ax, bx), -200, Math.min(az, bz)), new THREE.Vector3(Math.max(ax, bx), 1500, Math.max(az, bz)))
        out.push(g)
      }
    return out
  }, [geo])
  const drawn = useRef(null)
  useLayoutEffect(() => {
    const pos = geo.attributes.position
    const col = geo.attributes.color
    const nrm = geo.attributes.normal
    const N = SEG + 1
    const C2 = (2 * WORLD) / SEG
    // Si solo cambió la zona del pincel (mismo terreno ya dibujado), se actualizan esas filas
    const D = terrainDirty
    let r0 = 0, r1 = SEG, c0 = 0, c1 = SEG
    // (también si el terreno es una copia nueva: la copia es igual a lo dibujado salvo la zona marcada)
    if (drawn.current && D.t === terrain) {
      r0 = Math.max(0, D.r0 - 1)
      r1 = Math.min(SEG, D.r1 + 1)
      c0 = Math.max(0, D.c0 - 1)
      c1 = Math.min(SEG, D.c1 + 1)
    } else if (drawn.current === terrain && D.t !== terrain) return
    D.t = null
    drawn.current = terrain
    const H = (r, c) => terrain[Math.min(SEG, Math.max(0, r)) * N + Math.min(SEG, Math.max(0, c))]
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const i = r * N + c
        const h = terrain[i]
        pos.array[i * 3 + 1] = h
        // Normal por diferencias (mucho más rápido que computeVertexNormals en todo el mapa)
        const nx = -(H(r, c + 1) - H(r, c - 1)) / C2
        const nz = -(H(r + 1, c) - H(r - 1, c)) / C2
        const l = Math.hypot(nx, 1, nz)
        nrm.array[i * 3] = nx / l
        nrm.array[i * 3 + 1] = 1 / l
        nrm.array[i * 3 + 2] = nz / l
        const slope = 1 - 1 / l
        const n = hh(pos.array[i * 3], pos.array[i * 3 + 2])
        if (h < WATER_Y) {
          // Fondo: arena cerca de la orilla, verde agua y después profundo
          tmp.copy(SAND).lerp(SHALLOW, Math.min(1, (WATER_Y - h) / 2.5)).lerp(DEEP, Math.min(1, Math.max(0, (WATER_Y - h - 2) / 10)))
        } else if (h < WATER_Y + 0.6) {
          // Orilla y playas: arena hasta 40 cm sobre el agua
          tmp.copy(SAND).lerp(MEADOW, Math.max(0, (h - WATER_Y - 0.4) / 0.2))
        } else {
          // Pasto en lo bajo, bosque oscuro en la ladera, tierra y roca arriba o donde es empinado
          tmp.copy(MEADOW).lerp(GRASS, Math.min(1, h / 8))
          tmp.lerp(FORESTG, Math.min(1, Math.max(0, (h - 6) / 18)) * 0.8)
          tmp.lerp(DIRT, Math.min(1, Math.max(0, (h - 28) / 12)) * 0.7)
          tmp2.copy(ROCK).lerp(ROCK2, n)
          tmp.lerp(tmp2, Math.min(1, Math.max(Math.max(0, (h - 34) / 14), (slope - 0.18) * 4)))
          const snow = Math.min(1, Math.max(0, (h - 52 + n * 6) / 8)) * (1 - Math.min(1, Math.max(0, (slope - 0.35) * 3)))
          tmp.lerp(SNOW, snow)
        }
        tmp.multiplyScalar(0.94 + n * 0.12)
        col.array[i * 3] = tmp.r
        col.array[i * 3 + 1] = tmp.g
        col.array[i * 3 + 2] = tmp.b
      }
    }
    // Subir a la placa solo las filas tocadas
    const start = r0 * N * 3
    const count = (r1 - r0 + 1) * N * 3
    for (const a of [pos, nrm, col]) {
      a.clearUpdateRanges()
      a.addUpdateRange(start, count)
      a.needsUpdate = true
    }
    if (r0 === 0 && r1 === SEG) geo.computeBoundingSphere()
  }, [geo, terrain, rev])
  return chunks.map((c, i) => <mesh key={i} geometry={c} material={materials.terrain} receiveShadow castShadow raycast={noRaycast} />)
}

// Normal map de olas hecho en el momento (sin descargar nada), repetible sin costuras
function makeWaveNormals(size = 256) {
  const H = new Float32Array(size * size)
  const waves = []
  let s = 7
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  for (let k = 0; k < 14; k++) waves.push({ fx: Math.round(r() * 8 - 4) || 1, fy: Math.round(r() * 8 - 4), a: 1 / (1 + k * 0.4), p: r() * 6.28 })
  for (let k = 0; k < 10; k++) waves.push({ fx: Math.round(r() * 30 - 15) || 2, fy: Math.round(r() * 30 - 15), a: 0.18, p: r() * 6.28 })
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let h = 0
      for (const w of waves) h += w.a * Math.sin(((w.fx * x + w.fy * y) / size) * Math.PI * 2 + w.p)
      H[y * size + x] = h
    }
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = H[y * size + ((x + 1) % size)] - H[y * size + ((x - 1 + size) % size)]
      const dy = H[((y + 1) % size) * size + x] - H[((y - 1 + size) % size) * size + x]
      const v = new THREE.Vector3(-dx * 0.6, -dy * 0.6, 1).normalize()
      const i = (y * size + x) * 4
      data[i] = (v.x * 0.5 + 0.5) * 255
      data[i + 1] = (v.y * 0.5 + 0.5) * 255
      data[i + 2] = (v.z * 0.5 + 0.5) * 255
      data[i + 3] = 255
    }
  const t = new THREE.DataTexture(data, size, size)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.needsUpdate = true
  return t
}

// Árboles en las laderas, salvo donde hay manzanas o calles
export function MountainTrees({ terrain, rev, slabs, roads }) {
  const trees = useMemo(() => {
    const G = 40
    const blocked = new Set()
    const mark = (x, z) => blocked.add(`${Math.floor(x / G)},${Math.floor(z / G)}`)
    for (const s of slabs) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
      for (const p of s.ring) {
        x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z)
      }
      for (let x = x0 - 20; x <= x1 + 20; x += G / 2) for (let z = z0 - 20; z <= z1 + 20; z += G / 2) mark(x, z)
    }
    for (const r of roads) for (const p of r.pts) for (const ox of [-15, 15]) for (const oz of [-15, 15]) mark(p.x + ox, p.z + oz)
    const out = []
    const step = 11
    const C = ['#3b6b34', '#2f5a2e', '#466f37', '#355f3a', '#4f7a3a', '#2b5230']
    // Zonas de 10×10 celdas sin nada alto se saltean (el mapa es grande: 30 km)
    const N = SEG + 1
    const TB = 10
    const NT = Math.ceil(N / TB)
    const tall = new Uint8Array(NT * NT)
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (terrain[r * N + c] > 2.5) tall[Math.floor(r / TB) * NT + Math.floor(c / TB)] = 1
    const CW = WORLD / SEG
    for (let x = -WORLD / 2 + 20; x < WORLD / 2 - 20; x += step) {
      const tc = Math.floor((x + WORLD / 2) / CW / TB)
      for (let z = -WORLD / 2 + 20; z < WORLD / 2 - 20; z += step) {
        const tr = Math.floor((z + WORLD / 2) / CW / TB)
        if (!tall[tr * NT + tc] && !tall[Math.min(NT - 1, tr + 1) * NT + tc] && !tall[tr * NT + Math.min(NT - 1, tc + 1)] && !tall[Math.max(0, tr - 1) * NT + tc] && !tall[tr * NT + Math.max(0, tc - 1)]) continue
        const jx = x + (hh(x, z) - 0.5) * step
        const jz = z + (hh(z, x) - 0.5) * step
        const h = heightAt(terrain, jx, jz)
        if (h < 2.5 || h > 50) continue
        const sl = Math.hypot(heightAt(terrain, jx + 4, jz) - heightAt(terrain, jx - 4, jz), heightAt(terrain, jx, jz + 4) - heightAt(terrain, jx, jz - 4)) / 8
        if (sl > 0.75) continue
        // Manchas de bosque: ruido suave por zonas
        const patch = Math.sin(jx * 0.011) * Math.cos(jz * 0.013) + Math.sin((jx + jz) * 0.006) * 0.8
        const dens = Math.min(0.85, 0.25 + patch * 0.4 + (h < 35 ? 0.2 : -(h - 35) / 20))
        if (hh(jx * 1.7, jz * 0.3) > dens) continue
        if (blocked.has(`${Math.floor(jx / G)},${Math.floor(jz / G)}`)) continue
        const k = hh(jx, jz * 1.3)
        out.push({
          x: jx,
          y: h - 0.2,
          z: jz,
          s: 0.8 + k * 0.9 - (h > 38 ? 0.25 : 0),
          color: C[Math.floor(k * C.length)],
          kind: h > 22 || k < 0.45 ? 'conifera' : k < 0.8 ? 'redondo' : 'alamo',
        })
        if (out.length > 22000) return out
      }
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terrain, rev, slabs.length, roads.length])
  return <Trees trees={trees} />
}

export function Water({ terrain, kinds, rev }) {
  // Pasto alrededor del mapa, para que no se vea el borde
  const F = 120000
  const side = (F - WORLD) / 2
  const strips = [
    [0, -(WORLD / 2 + side / 2), F, side],
    [0, WORLD / 2 + side / 2, F, side],
    [-(WORLD / 2 + side / 2), 0, side, WORLD],
    [WORLD / 2 + side / 2, 0, side, WORLD],
  ]
  const normals = useMemo(() => {
    const a = makeWaveNormals()
    a.repeat.set(WORLD / 60, WORLD / 60)
    const b = a.clone()
    b.repeat.set(WORLD / 23, WORLD / 23)
    b.needsUpdate = true
    return [a, b]
  }, [])
  const mat = useMemo(() => {
    const m = materials.waterPlane
    m.normalMap = normals[0]
    m.normalScale.set(0.45, 0.45)
    m.clearcoatNormalMap = normals[1]
    m.clearcoatNormalScale = new THREE.Vector2(0.6, 0.6)
    m.needsUpdate = true
    return m
  }, [normals])
  useFrame((_, dt) => {
    normals[0].offset.x += dt * 0.004
    normals[0].offset.y += dt * 0.0025
    normals[1].offset.x -= dt * 0.006
    normals[1].offset.y += dt * 0.005
  })
  // Color según profundidad: verde agua en la orilla, azul profundo lejos
  const geo = useMemo(() => {
    const n = 600
    const g = new THREE.PlaneGeometry(WORLD, WORLD, n, n)
    g.rotateX(-Math.PI / 2)
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3))
    return g
  }, [])
  useLayoutEffect(() => {
    const pos = geo.attributes.position
    const col = geo.attributes.color
    // Cada tipo de agua con su color: orilla → hondo (y cuántos metros tarda en oscurecer)
    const LOOK = [
      ['#4f9c9a', '#1c4f6e', 2], // sin tipo (pintada antes)
      ['#3f8f9c', '#1a4c6c', 4], // lago: azul verdoso
      ['#7c9a5a', '#4d6b3e', 1.6], // laguna: verde, turbia
      ['#8a8a62', '#5a6a55', 2.5], // río: pardo, con barro
      ['#38c0c4', '#0a2a55', 12], // mar: turquesa en la orilla, azul marino en lo hondo
    ].map(([a, b, d]) => [new THREE.Color(a), new THREE.Color(b), d])
    const foam = new THREE.Color('#f2f6f5')
    const c = new THREE.Color()
    const N = SEG + 1
    // El tipo de un punto: el que se pintó más cerca (busca en un radio chico, porque el borde no se pinta)
    const kindAt = (x, z) => {
      if (!kinds) return 0
      const cx = Math.round((x + WORLD / 2) / (WORLD / SEG))
      const cz = Math.round((z + WORLD / 2) / (WORLD / SEG))
      for (let r = 0; r <= 3; r++)
        for (let dz = -r; dz <= r; dz++)
          for (let dx = -r; dx <= r; dx++) {
            const k = kinds[Math.min(SEG, Math.max(0, cz + dz)) * N + Math.min(SEG, Math.max(0, cx + dx))]
            if (k) return k
          }
      return 0
    }
    const dryV = new Uint8Array(pos.count)
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const z = pos.getZ(i)
      const depth = WATER_Y - heightAt(terrain, x, z)
      const [a, b, d] = LOOK[kindAt(x, z)] || LOOK[0]
      c.copy(a).lerp(b, Math.min(1, Math.max(0, depth / d)))
      // Espuma blanca donde rompe la ola (mar) o borde claro en la orilla
      const k = kindAt(x, z)
      if (depth > -0.2 && depth < (k === 4 ? 0.9 : 0.25)) c.lerp(foam, (k === 4 ? 0.55 : 0.2) * (1 - Math.max(0, depth) / (k === 4 ? 0.9 : 0.25)))
      col.setXYZ(i, c.r, c.g, c.b)
      // Donde todo alrededor es tierra firme, el agua se hunde 40 m: si no, de lejos se pelea con el suelo (rayas azules)
      let dry = true
      for (const [ox, oz] of [[0, 0], [-30, 0], [30, 0], [0, -30], [0, 30], [-30, -30], [30, 30], [-30, 30], [30, -30]])
        if (heightAt(terrain, x + ox, z + oz) < WATER_Y + 0.6) {
          dry = false
          break
        }
      pos.setY(i, dry ? -3 : 0)
      dryV[i] = dry ? 1 : 0
    }
    // Triángulos con las 3 puntas en tierra firme no se dibujan (30/12): antes el agua hundida 40 m quedaba como un
    // plano inclinado bajo tierra que cruzaba los túneles del subte ("pared celeste"); el borde baja solo 3 m
    const src = geo.userData.idx0 || (geo.userData.idx0 = geo.index.array.slice())
    const keep = []
    for (let t = 0; t < src.length; t += 3) if (!(dryV[src[t]] && dryV[src[t + 1]] && dryV[src[t + 2]])) keep.push(src[t], src[t + 1], src[t + 2])
    geo.setIndex(keep.length ? keep : [0, 0, 0])
    geo.computeBoundingSphere()
    pos.needsUpdate = true
    col.needsUpdate = true
  }, [geo, terrain, rev])
  return (
    <>
      <mesh geometry={geo} position-y={WATER_Y} material={mat} receiveShadow raycast={noRaycast} />
      {strips.map(([x, z, w, d], i) => (
        <mesh key={i} rotation-x={-Math.PI / 2} position={[x, 0, z]} material={materials.ground} receiveShadow raycast={noRaycast}>
          <planeGeometry args={[w, d]} />
        </mesh>
      ))}
    </>
  )
}

// ---------- Calles ----------
// Calles comunes, vías de tren (balasto) y de tranvía (sobre pasto)
// Pinta en la máscara los huecos de las trincheras (terreno y agua no se dibujan ahí)
function useCuts(cuts) {
  useLayoutEffect(() => {
    const tex = cutUniforms.uCut.value
    const data = tex.image.data
    data.fill(0)
    // Recuadro justo alrededor de los huecos (+ 20 m), cuadrado, ≥ 300 m
    let bx0 = Infinity, bz0 = Infinity, bx1 = -Infinity, bz1 = -Infinity
    for (const c of cuts || []) {
      const r = Math.hypot(c.w, c.d) / 2 + 20
      bx0 = Math.min(bx0, c.x - r); bz0 = Math.min(bz0, c.z - r); bx1 = Math.max(bx1, c.x + r); bz1 = Math.max(bz1, c.z + r)
    }
    const side = cuts?.length ? Math.min(WORLD * 1.1, Math.max(300, bx1 - bx0, bz1 - bz0)) : WORLD
    const ox = cuts?.length ? (bx0 + bx1) / 2 - side / 2 : -WORLD / 2
    const oz = cuts?.length ? (bz0 + bz1) / 2 - side / 2 : -WORLD / 2
    cutUniforms.uCutBox.value.set(ox, oz, side)
    // Mosaico: la grilla más fina (128…8) cuyas celdas con hueco entran en las 256 parcelas del atlas
    const bb = (cuts || []).map((c) => {
      const r = Math.hypot(c.w, c.d) / 2
      return [c.x - r - ox, c.z - r - oz, c.x + r - ox, c.z + r - oz]
    })
    let G = 8
    let cells = new Map()
    for (const g of [128, 64, 32, 16, 8]) {
      const m = new Map()
      const ts = side / g
      for (const [x0, z0, x1, z1] of bb)
        for (let tz = Math.max(0, Math.floor(z0 / ts)); tz <= Math.min(g - 1, Math.floor(z1 / ts)); tz++)
          for (let tx = Math.max(0, Math.floor(x0 / ts)); tx <= Math.min(g - 1, Math.floor(x1 / ts)); tx++) if (!m.has(tz * g + tx)) m.set(tz * g + tx, m.size)
      if (m.size <= 256 || g === 8) {
        G = g
        cells = m
        break
      }
    }
    cutUniforms.uCutG.value = G
    const idx = cutUniforms.uCutIdx.value
    idx.image.data.fill(0)
    for (const [cell, slot] of cells) {
      if (slot >= 256) continue
      const o = ((Math.floor(cell / G)) * 128 + (cell % G)) * 4
      idx.image.data[o] = slot % 16
      idx.image.data[o + 1] = Math.floor(slot / 16)
      idx.image.data[o + 2] = 255
    }
    idx.needsUpdate = true
    const ts = side / G
    const TP = 256
    for (const c of cuts || []) {
      const co = Math.cos(c.ry)
      const si = Math.sin(c.ry)
      const r = Math.hypot(c.w, c.d) / 2
      for (let tz = Math.max(0, Math.floor((c.z - r - oz) / ts - 0.01)); tz <= Math.min(G - 1, Math.floor((c.z + r - oz) / ts + 0.01)); tz++)
        for (let tx = Math.max(0, Math.floor((c.x - r - ox) / ts - 0.01)); tx <= Math.min(G - 1, Math.floor((c.x + r - ox) / ts + 0.01)); tx++) {
          const slot = cells.get(tz * G + tx)
          if (slot == null || slot >= 256) continue
          const sx0 = (slot % 16) * TP
          const sz0 = Math.floor(slot / 16) * TP
          // píxel p (0…255) ↔ mundo: celda + ((p − 1 + 0,5) / 254)·ts (los bordes copian lo de la celda vecina)
          const pw = ts / (TP - 2)
          const wx0 = ox + tx * ts
          const wz0 = oz + tz * ts
          const px0 = Math.max(0, Math.floor((c.x - r - wx0) / pw + 0.5))
          const px1 = Math.min(TP - 1, Math.ceil((c.x + r - wx0) / pw + 1.5))
          const pz0 = Math.max(0, Math.floor((c.z - r - wz0) / pw + 0.5))
          const pz1 = Math.min(TP - 1, Math.ceil((c.z + r - wz0) / pw + 1.5))
          for (let pz = pz0; pz <= pz1; pz++)
            for (let px = px0; px <= px1; px++) {
              const dx = wx0 + (px - 0.5) * pw - c.x
              const dz = wz0 + (pz - 0.5) * pw - c.z
              if (Math.abs(dx * co - dz * si) < c.w / 2 && Math.abs(dx * si + dz * co) < c.d / 2) data[(sz0 + pz) * CUT_N + sx0 + px] = 255
            }
        }
    }
    tex.needsUpdate = true
    cutUniforms.uCutOn.value = cuts?.length ? 1 : 0
  }, [cuts])
}

function RoadSets({ roads: all, road, cuts }) {
  useCuts(cuts)
  const roads = useMemo(() => all.filter((r) => !r.hidden), [all])
  const sets = useMemo(() => ({
    calles: roads.filter((r) => !r.rail && !r.kind && !r.pave),
    empedradas: roads.filter((r) => !r.rail && !r.kind && r.pave),
    autopista: roads.filter((r) => r.kind === 'autopista'),
    autovia: roads.filter((r) => r.kind === 'autovia'),
    avenida: roads.filter((r) => r.kind === 'avenida'),
    bulevar: roads.filter((r) => r.kind === 'bulevar' && !r.pave),
    bulevarEmp: roads.filter((r) => r.kind === 'bulevar' && r.pave),
    peatonal: roads.filter((r) => r.kind === 'peatonal' && !r.rail),
    tren: roads.filter((r) => r.rail === 'tren'),
    // Lecho de pasto solo fuera del asfalto (r.bed = tramos; layout.tramBedRuns)
    tranvia: roads.filter((r) => r.rail === 'tranvia').flatMap((r) => (r.bed ? r.bed.map((pts) => ({ ...r, pts })) : [r])),
  }), [roads])
  return (
    <>
      <Roads roads={sets.calles} width={road} />
      {sets.empedradas.length > 0 && <Roads roads={sets.empedradas} width={road} material={materials.cobble} />}
      {sets.autopista.length > 0 && <Roads roads={sets.autopista} width={27} />}
      {sets.autovia.length > 0 && <Roads roads={sets.autovia} width={21} />}
      {sets.avenida.length > 0 && <Roads roads={sets.avenida} width={20} />}
      {sets.bulevar.length > 0 && <Roads roads={sets.bulevar} width={28} />}
      {sets.bulevarEmp.length > 0 && <Roads roads={sets.bulevarEmp} width={28} material={materials.cobble} />}
      {sets.peatonal.length > 0 && <Roads roads={sets.peatonal} width={6} material={materials.cobble} />}
      {sets.tren.length > 0 && <Roads roads={sets.tren} width={10.5} material={materials.ballast} />}
      {sets.tranvia.length > 0 && <Roads roads={sets.tranvia} width={7} material={materials.tramBed} lift={0.01} />}
    </>
  )
}

function Roads({ roads, width, material = materials.asphalt, lift = 0.04 }) {
  const geo = useMemo(() => {
    const v = []
    const faceEdge = []
    const push = (p) => v.push(p.x, p.y, p.z)
    const half = width / 2
    for (const { pts, bridge, key } of roads) {
      const L = []
      const R = []
      for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)]
        const b = pts[Math.min(pts.length - 1, i + 1)]
        let tx = b.x - a.x
        let tz = b.z - a.z
        const l = Math.hypot(tx, tz) || 1
        tx /= l
        tz /= l
        const p = pts[i]
        L.push({ x: p.x - tz * half, y: p.y + lift, z: p.z + tx * half, deck: p.deck })
        R.push({ x: p.x + tz * half, y: p.y + lift, z: p.z - tx * half, deck: p.deck })
      }
      // Los puentes son una losa de 1,2 m; las calles bajan hasta el fondo para tapar huecos
      // p.deck = calle a nivel que pasa por encima de una trinchera: losa (si no el faldón tapaba el bajo nivel)
      const down = (p) => ({ ...p, y: bridge || p.deck ? p.y - 1.2 : BASE_Y })
      for (let i = 0; i < pts.length - 1; i++) {
        push(L[i]); push(L[i + 1]); push(R[i])
        push(R[i]); push(L[i + 1]); push(R[i + 1])
        let tris = 2
        for (const S of [L, R]) {
          const a = S[i]
          const b = S[i + 1]
          const a0 = down(a)
          const b0 = down(b)
          push(a); push(a0); push(b)
          push(b); push(a0); push(b0)
          tris += 2
        }
        if (bridge || (L[i].deck && L[i + 1].deck)) {
          push(down(L[i])); push(down(R[i])); push(down(L[i + 1]))
          push(down(R[i])); push(down(R[i + 1])); push(down(L[i + 1]))
          tris += 2
        }
        for (let k = 0; k < tris; k++) faceEdge.push(key)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
    g.computeVertexNormals()
    g.userData.faceEdge = faceEdge
    return g
  }, [roads, width, lift])
  useLayoutEffect(() => () => geo.dispose(), [geo])
  return <mesh geometry={geo} material={material} receiveShadow castShadow userData={{ road: true }} />
}

// Esquinas con calles de anchos distintos: contorno de las bocas (en vez del disco), losa hasta el fondo como el disco
function JoinPolys({ polys }) {
  const geos = useMemo(() => {
    const mk = (list) => {
      const v = []
      for (const p of list) {
        const top = p.y + 0.05
        // Sobre una trinchera (p.deck): losa de 1,2 m con cara de abajo; si no, hasta el fondo
        const bot = p.deck ? top - 1.25 : BASE_Y
        const P = p.pts
        for (let i = 1; i < P.length - 1; i++) v.push(P[0][0], top, P[0][1], P[i + 1][0], top, P[i + 1][1], P[i][0], top, P[i][1])
        if (p.deck) for (let i = 1; i < P.length - 1; i++) v.push(P[0][0], bot, P[0][1], P[i][0], bot, P[i][1], P[i + 1][0], bot, P[i + 1][1])
        for (let i = 0; i < P.length; i++) {
          const a = P[i]
          const b = P[(i + 1) % P.length]
          v.push(a[0], top, a[1], b[0], top, b[1], a[0], bot, a[1])
          v.push(b[0], top, b[1], b[0], bot, b[1], a[0], bot, a[1])
        }
      }
      if (!v.length) return null
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
      g.computeVertexNormals()
      return g
    }
    return [mk(polys.filter((p) => !p.pave)), mk(polys.filter((p) => p.pave))]
  }, [polys])
  useLayoutEffect(() => () => geos.forEach((g) => g?.dispose()), [geos])
  return (
    <>
      {geos[0] && <mesh geometry={geos[0]} material={materials.asphalt} receiveShadow />}
      {geos[1] && <mesh geometry={geos[1]} material={materials.cobble} receiveShadow />}
    </>
  )
}

// ---------- Carteles con texto ----------
const signCache = new Map()
function signTexture({ text, bg, fg, sun, w, h, ba, badges }) {
  const key = `${text}|${bg}|${fg}|${sun}|${(w / h).toFixed(1)}|${ba ? 1 : 0}|${(badges || []).map((b) => b.l + b.c).join()}`
  if (signCache.has(key)) return signCache.get(key)
  const H = 128
  const W = Math.round((H * w) / h)
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  g.fillStyle = bg
  g.fillRect(0, 0, W, H)
  let x0 = 0
  // Estilo subte porteño (2/1/2027): panel negro con filete gris, letra blanca y cada línea = círculo de su color con la
  // letra en blanco (una sola letra sin texto = el círculo centrado)
  if (ba) {
    g.fillStyle = '#161718'
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#3a3c3f'
    g.fillRect(0, H * 0.9, W, H * 0.1)
    const circ = (cx, l, c) => {
      g.fillStyle = c
      g.beginPath()
      g.arc(cx, H * 0.45, H * 0.33, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#ffffff'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.font = `700 ${H * 0.42}px Helvetica, Arial, sans-serif`
      g.fillText(l, cx, H * 0.47)
    }
    if (!text && badges?.length === 1) {
      circ(W / 2, badges[0].l, badges[0].c)
      const tex = new THREE.CanvasTexture(c)
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = 4
      signCache.set(key, tex)
      return tex
    }
    for (const b of badges || []) {
      circ(x0 + H * 0.5, b.l, b.c)
      x0 += H * 0.78
    }
    if (badges?.length) x0 += H * 0.15
    g.fillStyle = '#ffffff'
    g.textAlign = 'left'
    g.textBaseline = 'middle'
    let size = H * 0.5
    g.font = `700 ${size}px Helvetica, Arial, sans-serif`
    const room = W - x0 - H * 0.3
    const tw = g.measureText(text).width
    if (tw > room) {
      size *= room / tw
      g.font = `700 ${size}px Helvetica, Arial, sans-serif`
    }
    g.fillText(text, badges?.length ? x0 : Math.max(H * 0.15, (W - Math.min(tw, room)) / 2), H * 0.45)
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    signCache.set(key, tex)
    return tex
  }
  if (sun) {
    // Sol de Mayo
    const cx = H * 0.6
    const cy = H / 2
    g.fillStyle = '#f6b40e'
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2
      g.beginPath()
      g.moveTo(cx + Math.cos(a - 0.12) * H * 0.2, cy + Math.sin(a - 0.12) * H * 0.2)
      g.lineTo(cx + Math.cos(a) * H * 0.4, cy + Math.sin(a) * H * 0.4)
      g.lineTo(cx + Math.cos(a + 0.12) * H * 0.2, cy + Math.sin(a + 0.12) * H * 0.2)
      g.fill()
    }
    g.beginPath()
    g.arc(cx, cy, H * 0.2, 0, Math.PI * 2)
    g.fill()
    x0 = H * 1.1
  }
  g.fillStyle = fg
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  let size = H * 0.62
  g.font = `800 ${size}px system-ui, sans-serif`
  const room = W - x0 - H * 0.3
  const tw = g.measureText(text).width
  if (tw > room) {
    size *= room / tw
    g.font = `800 ${size}px system-ui, sans-serif`
  }
  g.fillText(text, x0 + (W - x0) / 2, H / 2 + size * 0.04)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  signCache.set(key, tex)
  return tex
}

// Placas con el nombre de la calle: una textura por nombre y todas sus placas en una sola llamada
const nameCache = new Map()
function nameTexture(text, style) {
  const key = `${style}|${text}`
  if (nameCache.has(key)) return nameCache.get(key)
  const H = 64
  const W = 512
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  if (style === 'praga') {
    g.fillStyle = '#c8102e'
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#ffffff'
    g.fillRect(6, 6, W - 12, H - 12)
    g.fillStyle = '#1a1a1a'
  } else {
    g.fillStyle = '#111316'
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#ffffff'
  }
  let size = 40
  g.font = `bold ${size}px system-ui, sans-serif`
  while (g.measureText(text).width > W - 40 && size > 16) g.font = `bold ${--size}px system-ui, sans-serif`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, W / 2, H / 2 + 2)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  const mat = new THREE.MeshBasicMaterial({ map: t, toneMapped: false })
  nameCache.set(key, mat)
  return mat
}
const unitPlane = new THREE.PlaneGeometry(1, 1)
const signMap = (s) => ({ x: s.x, y: s.y, z: s.z, ry: s.ry, sx: s.w, sy: s.h, sz: 1 })
function StreetSigns({ signs }) {
  const groups = useMemo(() => {
    const m = new Map()
    for (const s of signs) {
      const k = `${s.style}|${s.text}`
      if (!m.has(k)) m.set(k, [])
      m.get(k).push(s)
    }
    return [...m.entries()]
  }, [signs])
  return groups.map(([k, items]) => <Instanced key={k} items={items} geometry={unitPlane} material={nameTexture(items[0].text, items[0].style)} map={signMap} castShadow={false} receiveShadow={false} />)
}

// Señales de tránsito europeas dibujadas a mano (imitación, con su forma; fondo transparente)
const euroCache = new Map()
function euroTexture(kind, text, back) {
  const key = kind + '|' + text + '|' + (back ? 1 : 0)
  if (euroCache.has(key)) return euroCache.get(key)
  const W = kind === 'unico' ? 288 : kind === 'ceda' || kind === 'escuela' ? 288 : 256
  const H = kind === 'unico' ? 128 : 256
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  const R = '#c8102e'
  const BL = '#0a4ea2'
  const path = () => {
    g.beginPath()
    if (kind === 'pare') {
      for (let i = 0; i < 8; i++) {
        const a = Math.PI / 8 + (i * Math.PI) / 4
        g.lineTo(128 + Math.cos(a) * 124, 128 + Math.sin(a) * 124)
      }
    } else if (kind === 'ceda') g.moveTo(8, 14), g.lineTo(W - 8, 14), g.lineTo(W / 2, H - 6)
    else if (kind === 'escuela') g.moveTo(W / 2, 8), g.lineTo(W - 8, H - 14), g.lineTo(8, H - 14)
    else if (kind === 'unico' || kind === 'peatonal') g.roundRect(4, 4, W - 8, H - 8, 18)
    else g.arc(128, 128, 124, 0, Math.PI * 2)
    g.closePath()
  }
  path()
  if (back) {
    g.fillStyle = '#8d9399'
    g.fill()
  } else {
    const fillIn = (col, k) => {
      g.save()
      g.translate(W / 2, H / 2 + (kind === 'ceda' ? -H * 0.08 : kind === 'escuela' ? H * 0.08 : 0))
      g.scale(k, k)
      g.translate(-W / 2, -H / 2)
      path()
      g.fillStyle = col
      g.fill()
      g.restore()
    }
    g.lineJoin = 'round'
    if (kind === 'pare') {
      g.fillStyle = '#ffffff'
      g.fill()
      fillIn(R, 0.92)
      g.fillStyle = '#ffffff'
      g.font = '800 78px Arial, sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText('STOP', 128, 132)
    } else if (kind === 'ceda') {
      g.fillStyle = R
      g.fill()
      fillIn('#ffffff', 0.62)
    } else if (kind === 'escuela') {
      g.fillStyle = R
      g.fill()
      fillIn('#ffffff', 0.68)
      // Dos chicos caminando
      g.fillStyle = '#111'
      const kid = (x, s2) => {
        g.beginPath()
        g.arc(x, 128 - 34 * s2, 11 * s2, 0, Math.PI * 2)
        g.fill()
        g.fillRect(x - 9 * s2, 128 - 20 * s2, 18 * s2, 40 * s2)
        g.beginPath()
        g.moveTo(x - 8 * s2, 128 + 18 * s2), g.lineTo(x - 18 * s2, 128 + 58 * s2), g.lineTo(x - 8 * s2, 128 + 58 * s2), g.lineTo(x, 128 + 25 * s2)
        g.moveTo(x + 8 * s2, 128 + 18 * s2), g.lineTo(x + 16 * s2, 128 + 58 * s2), g.lineTo(x + 6 * s2, 128 + 58 * s2), g.lineTo(x, 128 + 25 * s2)
        g.fill()
      }
      kid(W / 2 - 22, 1.05)
      kid(W / 2 + 24, 0.85)
    } else if (kind === 'velocidad') {
      g.fillStyle = R
      g.fill()
      fillIn('#ffffff', 0.78)
      g.fillStyle = '#111'
      g.font = `800 ${text.length > 2 ? 84 : 112}px Arial, sans-serif`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(text || '40', 128, 136)
    } else if (kind === 'contramano') {
      // Prohibido ingresar: disco rojo con barra blanca
      g.fillStyle = R
      g.fill()
      g.fillStyle = '#ffffff'
      g.fillRect(40, 108, 176, 40)
    } else if (kind === 'prohibido') {
      // Prohibido el paso de vehículos: aro rojo y centro blanco
      g.fillStyle = R
      g.fill()
      fillIn('#ffffff', 0.78)
    } else if (kind === 'noEstacionar') {
      g.fillStyle = R
      g.fill()
      fillIn(BL, 0.8)
      g.strokeStyle = R
      g.lineWidth = 26
      g.beginPath()
      g.moveTo(128 - 72, 128 - 72)
      g.lineTo(128 + 72, 128 + 72)
      g.stroke()
    } else if (kind === 'derecha') {
      // Giro obligatorio a la derecha (30/12, accesos a autopista): disco azul con flecha blanca que sube y dobla
      g.fillStyle = BL
      g.fill()
      g.strokeStyle = '#fff'
      g.lineWidth = 30
      g.lineCap = 'butt'
      g.beginPath()
      g.moveTo(98, 212)
      g.lineTo(98, 128)
      g.quadraticCurveTo(98, 98, 128, 98)
      g.lineTo(160, 98)
      g.stroke()
      g.fillStyle = '#fff'
      g.beginPath()
      g.moveTo(152, 56), g.lineTo(212, 98), g.lineTo(152, 140)
      g.closePath()
      g.fill()
    } else if (kind === 'unico') {
      g.fillStyle = BL
      g.fill()
      g.strokeStyle = '#fff'
      g.lineWidth = 5
      g.stroke()
      g.fillStyle = '#fff'
      g.beginPath()
      g.moveTo(40, 52), g.lineTo(190, 52), g.lineTo(190, 26), g.lineTo(252, 64), g.lineTo(190, 102), g.lineTo(190, 76), g.lineTo(40, 76)
      g.closePath()
      g.fill()
    } else if (kind === 'peatonal') {
      g.fillStyle = BL
      g.fill()
      g.fillStyle = '#fff'
      g.beginPath()
      g.moveTo(128, 30), g.lineTo(226, 214), g.lineTo(30, 214)
      g.closePath()
      g.fill()
      // Senda y peatón
      g.fillStyle = '#111'
      for (let i = 0; i < 5; i++) g.fillRect(70 + i * 26, 192, 16, 14)
      g.beginPath()
      g.arc(132, 92, 11, 0, Math.PI * 2)
      g.fill()
      g.fillRect(122, 106, 18, 46)
      g.beginPath()
      g.moveTo(124, 150), g.lineTo(104, 186), g.lineTo(116, 188), g.lineTo(134, 156)
      g.moveTo(136, 150), g.lineTo(156, 186), g.lineTo(144, 188), g.lineTo(128, 156)
      g.fill()
    }
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  euroCache.set(key, tex)
  return tex
}

// Banderas que flamean (mástiles): plano subdividido que arranca en el mástil (x = 0) y va hacia +x local
const flagGeos = new Map()
function flagGeo(w, h) {
  const k = w + 'x' + h
  if (!flagGeos.has(k)) {
    const g = new THREE.PlaneGeometry(w, h, 24, 8)
    g.translate(w / 2, -h / 2, 0)
    flagGeos.set(k, g)
  }
  return flagGeos.get(k)
}
function Flags({ flags }) {
  if (!flags?.length) return null
  return flags.map((f, i) => (
    <mesh key={i} position={[f.x, f.y, f.z]} rotation-y={f.ry} geometry={flagGeo(f.w, f.h)} material={flagMaterial(f.country)} castShadow raycast={noRaycast} />
  ))
}

// Corona de asfalto de cada rotonda de autos (layout.roundRings) con sus líneas pintadas
function RoundRings({ rings }) {
  const geos = useMemo(
    () =>
      (rings || []).map((r) => {
        // Ángulo del mundo a → theta de RingGeometry acostada (rotateX −90°): theta = −a
        const arc = (r1, r2, a0, a1) => new THREE.RingGeometry(r1, r2, Math.max(2, Math.ceil(((a1 - a0) * r2) / 1.2)), 1, -a1, a1 - a0)
        const base = new THREE.RingGeometry(r.rIn, r.rOut, 96, 1)
        const lines = []
        lines.push(arc(r.rIn + 0.25, r.rIn + 0.4, 0, Math.PI * 2))
        // Borde de afuera: sin pintar donde entra cada calle
        const gaps = r.entries.map((e) => ({ a: e.a, w: (e.half + 1.2) / r.rOut }))
        const N = 180
        let start = null
        for (let i = 0; i <= N; i++) {
          const a = (i / N) * Math.PI * 2
          const inGap = i < N && gaps.some((g) => Math.abs(((a - g.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < g.w)
          if (!inGap && start === null && i < N) start = a
          if ((inGap || i === N) && start !== null) {
            lines.push(arc(r.rOut - 0.4, r.rOut - 0.25, start, a))
            start = null
          }
        }
        // Discontinuas entre carriles (r.lanes carriles: lanes − 1 líneas)
        const nL = Math.max(2, r.lanes || 2)
        for (let q = 1; q < nL; q++) {
          const rm = r.rIn + ((r.rOut - r.rIn) * q) / nL
          const nd = Math.max(8, Math.round((Math.PI * 2 * rm) / 6))
          for (let i = 0; i < nd; i++) {
            const a0 = (i / nd) * Math.PI * 2
            lines.push(arc(rm - 0.08, rm + 0.08, a0, a0 + 3 / rm))
          }
        }
        const lg = mergeGeometries(lines)
        for (const g of [base, lg]) g.rotateX(-Math.PI / 2)
        lines.forEach((g) => g.dispose())
        return { base, lg }
      }),
    [rings],
  )
  return (rings || []).map((r, i) => (
    <group key={i} position={[r.x, r.y, r.z]}>
      <mesh geometry={geos[i].base} material={materials.asphalt} position-y={0.13} receiveShadow raycast={noRaycast} />
      <mesh geometry={geos[i].lg} material={materials.dash} position-y={0.145} raycast={noRaycast} />
    </group>
  ))
}

function Sign({ s }) {
  if (s.euro) {
    const front = euroTexture(s.euro, s.text, false)
    const back = euroTexture(s.euro, s.text, true)
    return (
      <group position={[s.x, s.y, s.z]} rotation-y={s.ry}>
        <mesh raycast={noRaycast}>
          <planeGeometry args={[s.w, s.h]} />
          <meshBasicMaterial map={front} transparent alphaTest={0.5} toneMapped={false} />
        </mesh>
        <mesh raycast={noRaycast} position-z={-0.015} rotation-y={Math.PI}>
          <planeGeometry args={[s.w, s.h]} />
          <meshStandardMaterial map={back} transparent alphaTest={0.5} roughness={0.6} metalness={0.4} />
        </mesh>
      </group>
    )
  }
  const tex = signTexture(s)
  return (
    <mesh position={[s.x, s.y, s.z]} rotation-y={s.ry} raycast={noRaycast}>
      <planeGeometry args={[s.w, s.h]} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  )
}

// Carteles de paso de peatones: miles → dos InstancedMesh (frente con la chapa, dorso gris)
function PedSigns({ list }) {
  const front = useRef()
  const back = useRef()
  const geo = useMemo(() => new THREE.PlaneGeometry(0.75, 0.75), [])
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    const one = new THREE.Vector3(1, 1, 1)
    list.forEach((s, i) => {
      e.set(0, s.ry, 0)
      q.setFromEuler(e)
      m.compose(new THREE.Vector3(s.x, s.y, s.z), q, one)
      front.current?.setMatrixAt(i, m)
      e.set(0, s.ry + Math.PI, 0)
      q.setFromEuler(e)
      m.compose(new THREE.Vector3(s.x - Math.sin(s.ry) * 0.015, s.y, s.z - Math.cos(s.ry) * 0.015), q, one)
      back.current?.setMatrixAt(i, m)
    })
    for (const r of [front, back])
      if (r.current) {
        r.current.instanceMatrix.needsUpdate = true
        r.current.computeBoundingSphere()
      }
  }, [list])
  if (!list?.length) return null
  return (
    <>
      <instancedMesh key={'f' + list.length} ref={(o) => { front.current = o }} args={[geo, undefined, list.length]} raycast={noRaycast}>
        <meshBasicMaterial map={euroTexture('peatonal', '', false)} transparent alphaTest={0.5} toneMapped={false} />
      </instancedMesh>
      <instancedMesh key={'b' + list.length} ref={(o) => { back.current = o }} args={[geo, undefined, list.length]} raycast={noRaycast}>
        <meshStandardMaterial map={euroTexture('peatonal', '', true)} transparent alphaTest={0.5} roughness={0.6} metalness={0.4} />
      </instancedMesh>
    </>
  )
}

function Label({ l }) {
  return (
    <Html position={[l.x, l.y, l.z]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      {l.big ? (
        <div className="whitespace-nowrap rounded-xl px-4 py-1 text-xl font-bold tracking-wide text-white shadow-lg" style={{ background: 'rgba(0,0,0,0.55)', border: `2px solid ${l.color || '#fff'}` }}>
          {l.text}
        </div>
      ) : (
        <div className="whitespace-nowrap rounded-full bg-black/70 px-2.5 py-0.5 text-xs font-semibold text-white shadow">{l.text}</div>
      )}
    </Html>
  )
}

// ---------- Manzanas ----------
const BlockSlab = memo(
  function BlockSlab({ slab, hovered }) {
    const { slabGeo, patchGeo } = useMemo(() => {
      const shape = new THREE.Shape(slab.ring.map((p) => new THREE.Vector2(p.x, p.z)))
      const slabGeo = new THREE.ExtrudeGeometry(shape, { depth: slab.top - BASE_Y, bevelEnabled: false })
      slabGeo.rotateX(Math.PI / 2)
      let patchGeo = null
      if (slab.patch) {
        const s2 = new THREE.Shape(slab.patch.ring.map((p) => new THREE.Vector2(p.x, -p.z)))
        patchGeo = new THREE.ShapeGeometry(s2)
        patchGeo.rotateX(-Math.PI / 2)
      }
      return { slabGeo, patchGeo }
    }, [slab])
    useLayoutEffect(() => () => {
      slabGeo.dispose()
      patchGeo?.dispose()
    }, [slabGeo, patchGeo])
    return (
      <group>
        <mesh
          geometry={slabGeo}
          position-y={slab.top}
          material={hovered ? materials.sidewalkHover : materials.sidewalk}
          userData={{ blockId: slab.id }}
          receiveShadow
        />
        {patchGeo && (
          <mesh geometry={patchGeo} position-y={slab.top + 0.03} material={patchMaterial(slab.patch.color)} receiveShadow raycast={noRaycast} />
        )}
      </group>
    )
  },
  (a, b) => a.slab.sig === b.slab.sig && a.hovered === b.hovered,
)

const patchCache = new Map()
function patchMaterial(color) {
  if (!patchCache.has(color)) {
    const green = new THREE.Color(color)
    const hsl = {}
    green.getHSL(hsl)
    const kind = hsl.h > 0.18 && hsl.h < 0.45 && hsl.s > 0.2 ? 'grass' : 'tiles'
    patchCache.set(color, withGround(new THREE.MeshStandardMaterial({ color, roughness: 1 }), kind))
  }
  return patchCache.get(color)
}

export function CityView({ layout, road, hoverId, showNames, hideCar }) {
  // Luces sueltas (bare) de monumentos y luminarias: solo la farola, sin poste
  const poles = useMemo(() => layout.lamps.filter((l) => !l.bare && !l.modern), [layout.lamps])
  const heads = useMemo(() => layout.lamps.filter((l) => !l.modern && !l.led), [layout.lamps])
  const modern = useMemo(() => layout.lamps.filter((l) => l.modern), [layout.lamps])
  // Luminarias puestas a mano (bare = solo el foco): su mancha de luz en el piso viene en L.lampPools (y = suelo)
  const coolPools = useMemo(() => [...modern, ...(layout.lampPools || []).filter((l) => l.cool)], [modern, layout.lampPools])
  const leds = useMemo(() => layout.lamps.filter((l) => l.modern || l.led), [layout.lamps])
  const warmPools = useMemo(() => [...layout.lamps.filter((l) => !l.bare && !l.modern), ...(layout.lampPools || []).filter((l) => !l.cool)], [layout.lamps, layout.lampPools])
  const discsPlain = useMemo(() => layout.discs.filter((d) => !d.pave), [layout.discs])
  const discsPaved = useMemo(() => layout.discs.filter((d) => d.pave), [layout.discs])
  return (
    <group>
      {layout.hits.map((h, i) => (
        <mesh
          key={`${h.id}-${i}`}
          position={[h.x, h.y + h.h / 2, h.z]}
          rotation-y={h.ry}
          material={h.id === hoverId ? materials.placeHover : materials.catcher}
          userData={{ placeId: h.id }}
        >
          <boxGeometry args={[h.w + 0.4, h.h + 0.4, h.d + 0.4]} />
        </mesh>
      ))}
      <Flags flags={layout.flags} />
      <CruiseShips ports={layout.ports} />
      <RoundRings rings={layout.roundRings} />
      <PedSigns list={layout.pedSigns || []} />
      {layout.signs.map((s, i) => (
        <Sign key={i} s={s} />
      ))}
      {showNames && layout.labels.map((l) => (
        <Label key={l.id} l={l} />
      ))}
      <RoadSets roads={layout.roads} road={road} cuts={layout.cuts} />
      <Instanced items={discsPlain} geometry={geometries.disc} material={materials.asphalt} map={discMap} castShadow={false} />
      <Uplights items={layout.uplights || []} />
      <FieldLights items={layout.fieldLights || []} />
      <SubZones zones={layout.subteZones} />
      {!!layout.subBoxes?.length && <Chunked items={layout.subBoxes} geometry={geometries.box} material={subMat} map={boxMap} castShadow={false} receiveShadow={false} />}
      {!!layout.lightBoxes?.length && <Instanced items={layout.lightBoxes} geometry={geometries.box} material={lightBoxMat} map={boxMap} castShadow={false} receiveShadow={false} />}
      <Smoke items={layout.smoke || []} />
      <LampLights lamps={layout.lamps} />
      <Instanced items={discsPaved} geometry={geometries.disc} material={materials.cobble} map={discMap} castShadow={false} />
      <JoinPolys polys={layout.joinPolys || []} />
      <Instanced items={layout.glass || []} geometry={geometries.box} material={glassMat} map={boxMap} castShadow={false} receiveShadow={false} />
      <Instanced items={layout.paved} geometry={geometries.box} material={materials.cobble} map={boxMap} castShadow={false} />
      <Chunked items={layout.dashes} geometry={geometries.box} material={materials.dash} map={dashMap} castShadow={false} detail={1e9} />
      {layout.slabs.map((s) => (
        <BlockSlab key={s.id} slab={s} hovered={s.id === hoverId} />
      ))}
      <Instanced items={layout.towers} geometry={geometries.building} material={materials.towers} map={boxMap} />
      <Instanced items={layout.shops} geometry={geometries.building} material={materials.shops} map={boxMap} />
      <Instanced items={layout.houses} geometry={geometries.building} material={materials.houses} map={boxMap} />
      <Roofs roofs={layout.roofs} />
      <Cars cars={layout.cars} hide={hideCar} />
      <Traffic roads={layout.roads} cars={layout.cars} hide={hideCar} signs={layout.trafficSigns} />
      <ClubMusic spots={layout.music} />
      <Signals signals={layout.signals} />
      <StreetSigns signs={layout.streetSigns} />
      <Chunked items={layout.boxes} geometry={geometries.box} material={materials.plain} map={boxMap} />
      <Chunked items={layout.cyls} geometry={geometries.disc} material={materials.plain} map={cylMap} />
      <Chunked items={layout.fxPoolBoxes || []} geometry={geometries.box} material={materials.fountainPool} map={boxMap} castShadow={false} />
      <Chunked items={layout.fxPoolCyls || []} geometry={geometries.disc} material={materials.fountainPool} map={cylMap} castShadow={false} />
      <Chunked items={layout.fxJets || []} geometry={geometries.disc} material={materials.fountainJet} map={cylMap} castShadow={false} />
      <Chunked items={layout.fxFallBoxes || []} geometry={geometries.box} material={materials.fountainJet} map={boxMap} castShadow={false} />
      <Trees trees={layout.trees} />
      <Chunked items={poles} geometry={geometries.lampPole} material={materials.pole} map={poleMap} detail={1e9} />
      <Chunked items={heads} geometry={geometries.lampLantern} material={materials.lampHead} map={headMap} castShadow={false} detail={1e9} />
      <Chunked items={modern} geometry={geometries.lampPoleModern} material={materials.pole} map={ryMap} detail={1e9} />
      <Chunked items={leds} geometry={geometries.lampLED} material={materials.lampHead} map={ryMap} castShadow={false} detail={1e9} />
    </group>
  )
}
