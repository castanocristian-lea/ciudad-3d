import { memo, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Html } from '@react-three/drei'
import { materials, geometries, withGround } from './materials'
import { BASE_Y, SEG, WATER_Y, WORLD } from './constants'

const noRaycast = () => null

// Muchas cajas iguales en una sola llamada de dibujo
export function Instanced({ items, geometry, material, map, castShadow = true, receiveShadow = true, ...rest }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const o = new THREE.Object3D()
    const c = new THREE.Color()
    items.forEach((item, i) => {
      const t = map(item)
      o.position.set(t.x, t.y ?? 0, t.z)
      o.rotation.set(0, t.ry ?? 0, 0)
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

const boxMap = (b) => ({ x: b.x, y: b.y, z: b.z, ry: b.ry, sx: b.w, sy: b.h, sz: b.d, color: b.color })
const dashMap = (d) => ({ x: d.x, y: d.y, z: d.z, ry: d.ry, sx: 0.25, sy: 0.02, sz: 2.2 })
const discMap = (n) => ({ x: n.x, y: BASE_Y, z: n.z, sx: n.r, sy: n.y + 0.05 - BASE_Y, sz: n.r })
const cylMap = (c) => ({ x: c.x, y: c.y, z: c.z, sx: c.r, sy: c.h, sz: c.r, color: c.color })
const trunkMap = (t) => ({ x: t.x, z: t.z, y: t.y, sx: t.s, sy: 3 * t.s, sz: t.s })
const crownMap = (t) => ({ x: t.x, z: t.z, y: t.y + 4 * t.s, sx: 2.2 * t.s, sy: 2.6 * t.s, sz: 2.2 * t.s, ry: t.x * 0.37, color: t.color })
// Especies: copa redonda, conífera (cono en capas), álamo (alto y fino) y palmera
const treeKind = (t) => {
  if (t.kind) return t.kind
  const h = Math.abs(Math.sin(t.x * 12.9898 + t.z * 78.233) * 43758.5453) % 1
  return h < 0.5 ? 'redondo' : h < 0.68 ? 'copa' : h < 0.86 ? 'conifera' : 'alamo'
}
const tint = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString()
const roundMap = (t) => ({ x: t.x, z: t.z, y: t.y + 3.6 * t.s, sx: 2.5 * t.s, sy: 2.2 * t.s, sz: 2.5 * t.s, ry: t.z, color: t.color })
const roundTopMap = (t) => ({ x: t.x + 0.6 * t.s, z: t.z - 0.4 * t.s, y: t.y + 5.2 * t.s, sx: 1.6 * t.s, sy: 1.5 * t.s, sz: 1.6 * t.s, ry: t.x, color: tint(t.color, 1.15) })
const coneLowMap = (t) => ({ x: t.x, z: t.z, y: t.y + 1.5 * t.s, sx: 2 * t.s, sy: 4.2 * t.s, sz: 2 * t.s, ry: t.x, color: tint(t.color, 0.8) })
const coneTopMap = (t) => ({ x: t.x, z: t.z, y: t.y + 4 * t.s, sx: 1.4 * t.s, sy: 3.6 * t.s, sz: 1.4 * t.s, ry: t.z, color: tint(t.color, 0.85) })
const poplarMap = (t) => ({ x: t.x, z: t.z, y: t.y + 5 * t.s, sx: 1.1 * t.s, sy: 4.2 * t.s, sz: 1.1 * t.s, ry: t.x, color: tint(t.color, 1.05) })
const palmTrunkMap = (t) => ({ x: t.x, z: t.z, y: t.y, sx: 0.7 * t.s, sy: 7 * t.s, sz: 0.7 * t.s })
const palmMap = (t) => ({ x: t.x, z: t.z, y: t.y + 7 * t.s, sx: 3 * t.s, sy: 2.2 * t.s, sz: 3 * t.s, ry: t.x, color: t.color })
const tallTrunkMap = (t) => ({ x: t.x, z: t.z, y: t.y, sx: t.s * 0.8, sy: 5 * t.s, sz: t.s * 0.8 })

function Trees({ trees }) {
  const g = useMemo(() => {
    const out = { redondo: [], copa: [], conifera: [], alamo: [], palmera: [] }
    for (const t of trees) out[treeKind(t)].push(t)
    return out
  }, [trees])
  const short = useMemo(() => [...g.redondo, ...g.copa, ...g.conifera], [g])
  return (
    <>
      <Instanced items={short} geometry={geometries.trunk} material={materials.trunk} map={trunkMap} />
      <Instanced items={g.alamo} geometry={geometries.trunk} material={materials.trunk} map={tallTrunkMap} />
      <Instanced items={g.copa} geometry={geometries.crown} material={materials.leaves} map={crownMap} />
      <Instanced items={g.redondo} geometry={geometries.crownRound} material={materials.leaves} map={roundMap} />
      <Instanced items={g.redondo} geometry={geometries.crownRound} material={materials.leaves} map={roundTopMap} />
      <Instanced items={g.conifera} geometry={geometries.cone} material={materials.leaves} map={coneLowMap} />
      <Instanced items={g.conifera} geometry={geometries.cone} material={materials.leaves} map={coneTopMap} />
      <Instanced items={g.alamo} geometry={geometries.crownRound} material={materials.leaves} map={poplarMap} />
      <Instanced items={g.palmera} geometry={geometries.trunk} material={materials.trunk} map={palmTrunkMap} />
      <Instanced items={g.palmera} geometry={geometries.palm} material={materials.leaves} map={palmMap} />
    </>
  )
}
const poleMap = (l) => ({ x: l.x, z: l.z, y: l.y, sx: 0.18, sy: 5.5, sz: 0.18 })
const headMap = (l) => ({ x: l.x, z: l.z, y: l.y + 5.4, sx: 0.6, sy: 0.25, sz: 0.6 })

// ---------- Terreno y agua ----------
const LOW = new THREE.Color('#c9b98a')
const GRASS = new THREE.Color('#6d8a58')
const ROCK = new THREE.Color('#7f776c')
const SNOW = new THREE.Color('#f1f1f1')
const tmp = new THREE.Color()

export function Terrain({ terrain, rev }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(WORLD, WORLD, SEG, SEG)
    g.rotateX(-Math.PI / 2)
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3))
    return g
  }, [])
  useLayoutEffect(() => {
    const pos = geo.attributes.position
    const col = geo.attributes.color
    for (let i = 0; i < pos.count; i++) {
      const h = terrain[i]
      pos.setY(i, h)
      if (h < 0.05) tmp.copy(GRASS).lerp(LOW, Math.min(1, (0.05 - h) / 0.8))
      else if (h < 25) tmp.copy(GRASS).lerp(ROCK, h / 25)
      else tmp.copy(ROCK).lerp(SNOW, Math.min(1, Math.max(0, (h - 55) / 25)))
      col.setXYZ(i, tmp.r, tmp.g, tmp.b)
    }
    pos.needsUpdate = true
    col.needsUpdate = true
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
  }, [geo, terrain, rev])
  return <mesh geometry={geo} material={materials.terrain} receiveShadow raycast={noRaycast} />
}

export function Water() {
  // Pasto alrededor del mapa, para que no se vea el borde
  const F = 30000
  const side = (F - WORLD) / 2
  const strips = [
    [0, -(WORLD / 2 + side / 2), F, side],
    [0, WORLD / 2 + side / 2, F, side],
    [-(WORLD / 2 + side / 2), 0, side, WORLD],
    [WORLD / 2 + side / 2, 0, side, WORLD],
  ]
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position-y={WATER_Y} material={materials.waterPlane} raycast={noRaycast}>
        <planeGeometry args={[WORLD, WORLD]} />
      </mesh>
      {strips.map(([x, z, w, d], i) => (
        <mesh key={i} rotation-x={-Math.PI / 2} position={[x, 0, z]} material={materials.ground} receiveShadow raycast={noRaycast}>
          <planeGeometry args={[w, d]} />
        </mesh>
      ))}
    </>
  )
}

// ---------- Calles ----------
function Roads({ roads, width }) {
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
        L.push({ x: p.x - tz * half, y: p.y + 0.04, z: p.z + tx * half })
        R.push({ x: p.x + tz * half, y: p.y + 0.04, z: p.z - tx * half })
      }
      // Los puentes son una losa de 1,2 m; las calles bajan hasta el fondo para tapar huecos
      const down = (p) => ({ ...p, y: bridge ? p.y - 1.2 : BASE_Y })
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
        if (bridge) {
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
  }, [roads, width])
  useLayoutEffect(() => () => geo.dispose(), [geo])
  return <mesh geometry={geo} material={materials.asphalt} receiveShadow castShadow userData={{ road: true }} />
}

// ---------- Carteles con texto ----------
const signCache = new Map()
function signTexture({ text, bg, fg, sun, w, h }) {
  const key = `${text}|${bg}|${fg}|${sun}|${(w / h).toFixed(1)}`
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

function Sign({ s }) {
  const tex = signTexture(s)
  return (
    <mesh position={[s.x, s.y, s.z]} rotation-y={s.ry} raycast={noRaycast}>
      <planeGeometry args={[s.w, s.h]} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  )
}

function Label({ l }) {
  return (
    <Html position={[l.x, l.y, l.z]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <div className="whitespace-nowrap rounded-full bg-black/70 px-2.5 py-0.5 text-xs font-semibold text-white shadow">{l.text}</div>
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

export function CityView({ layout, road, hoverId, showNames }) {
  return (
    <group>
      {layout.hits.map((h) => (
        <mesh
          key={h.id}
          position={[h.x, h.y + h.h / 2, h.z]}
          rotation-y={h.ry}
          material={h.id === hoverId ? materials.placeHover : materials.catcher}
          userData={{ placeId: h.id }}
        >
          <boxGeometry args={[h.w + 0.4, h.h + 0.4, h.d + 0.4]} />
        </mesh>
      ))}
      {layout.signs.map((s, i) => (
        <Sign key={i} s={s} />
      ))}
      {showNames && layout.labels.map((l) => (
        <Label key={l.id} l={l} />
      ))}
      <Roads roads={layout.roads} width={road} />
      <Instanced items={layout.discs} geometry={geometries.disc} material={materials.asphalt} map={discMap} castShadow={false} />
      <Instanced items={layout.dashes} geometry={geometries.box} material={materials.dash} map={dashMap} castShadow={false} />
      {layout.slabs.map((s) => (
        <BlockSlab key={s.id} slab={s} hovered={s.id === hoverId} />
      ))}
      <Instanced items={layout.towers} geometry={geometries.box} material={materials.towers} map={boxMap} />
      <Instanced items={layout.shops} geometry={geometries.box} material={materials.shops} map={boxMap} />
      <Instanced items={layout.houses} geometry={geometries.box} material={materials.houses} map={boxMap} />
      <Instanced items={layout.roofs} geometry={geometries.roof} material={materials.roof} map={boxMap} />
      <Instanced items={layout.boxes} geometry={geometries.box} material={materials.plain} map={boxMap} />
      <Instanced items={layout.cyls} geometry={geometries.disc} material={materials.plain} map={cylMap} />
      <Trees trees={layout.trees} />
      <Instanced items={layout.lamps} geometry={geometries.box} material={materials.pole} map={poleMap} />
      <Instanced items={layout.lamps} geometry={geometries.box} material={materials.lampHead} map={headMap} castShadow={false} />
    </group>
  )
}
