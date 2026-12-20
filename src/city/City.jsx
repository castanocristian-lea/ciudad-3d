import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { materials, geometries } from './materials'
import { BLOCK, CITY_SIZE, ROAD, SIDEWALK_H } from './generateCity'

// Dibuja muchas cajas iguales en una sola llamada (rápido aunque sean miles)
function Instanced({ items, geometry, material, map, castShadow = true, receiveShadow = true }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const mesh = ref.current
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
      ref={ref}
      args={[geometry, material, items.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  )
}

const boxMap = (b) => ({ x: b.x, y: b.y, z: b.z, sx: b.w, sy: b.h, sz: b.d, color: b.color })

export default function City({ city }) {
  const sidewalkBlocks = city.blocks
  const trunks = useMemo(() => city.trees, [city])

  return (
    <group>
      {/* Terreno alrededor y asfalto de toda la ciudad */}
      <mesh rotation-x={-Math.PI / 2} position-y={-0.05} material={materials.ground} receiveShadow>
        <planeGeometry args={[6000, 6000]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0} material={materials.asphalt} receiveShadow>
        <planeGeometry args={[CITY_SIZE + ROAD, CITY_SIZE + ROAD]} />
      </mesh>

      {/* Veredas (cada manzana es una losa un poco más alta) */}
      <Instanced
        items={sidewalkBlocks}
        geometry={geometries.box}
        material={materials.sidewalk}
        castShadow={false}
        map={(b) => ({ x: b.x, z: b.z, sx: BLOCK, sy: SIDEWALK_H, sz: BLOCK })}
      />

      {/* Pasto de los parques */}
      <Instanced
        items={city.parks}
        geometry={geometries.box}
        material={materials.grass}
        castShadow={false}
        map={(p) => ({ x: p.x, z: p.z, y: SIDEWALK_H, sx: BLOCK - 4, sy: 0.08, sz: BLOCK - 4 })}
      />
      {city.parks.filter((p) => p.plaza).map((p) => <Fountain key={`${p.x}-${p.z}`} x={p.x} z={p.z} />)}

      {/* Líneas de las calles */}
      <Instanced
        items={city.dashes}
        geometry={geometries.box}
        material={materials.dash}
        castShadow={false}
        map={(d) => ({ x: d.x, z: d.z, y: 0.01, ry: d.ry, sx: 0.25, sy: 0.02, sz: 2.2 })}
      />

      {/* Edificios */}
      <Instanced items={city.buildings} geometry={geometries.box} material={materials.towers} map={boxMap} />
      <Instanced items={city.roofUnits} geometry={geometries.box} material={materials.plain} map={boxMap} />

      {/* Casas */}
      <Instanced items={city.houses} geometry={geometries.box} material={materials.houses} map={boxMap} />
      <Instanced items={city.houseRoofs} geometry={geometries.roof} material={materials.roof} map={boxMap} />

      {/* Árboles */}
      <Instanced
        items={trunks}
        geometry={geometries.trunk}
        material={materials.trunk}
        map={(t) => ({ x: t.x, z: t.z, y: SIDEWALK_H, sx: t.s, sy: 3 * t.s, sz: t.s })}
      />
      <Instanced
        items={trunks}
        geometry={geometries.crown}
        material={materials.leaves}
        map={(t) => ({ x: t.x, z: t.z, y: SIDEWALK_H + 4 * t.s, sx: 2.2 * t.s, sy: 2.6 * t.s, sz: 2.2 * t.s, color: t.color })}
      />

      {/* Faroles */}
      <Instanced
        items={city.lamps}
        geometry={geometries.box}
        material={materials.pole}
        map={(l) => ({ x: l.x, z: l.z, y: SIDEWALK_H, sx: 0.18, sy: 5.5, sz: 0.18 })}
      />
      <Instanced
        items={city.lamps}
        geometry={geometries.box}
        material={materials.lampHead}
        castShadow={false}
        map={(l) => ({ x: l.x, z: l.z, y: SIDEWALK_H + 5.4, ry: l.ry, sx: 0.5, sy: 0.25, sz: 0.9 })}
      />
    </group>
  )
}

function Fountain({ x, z }) {
  return (
    <group position={[x, SIDEWALK_H, z]}>
      <mesh material={materials.stone} castShadow receiveShadow position-y={0.4}>
        <cylinderGeometry args={[6, 6.4, 0.8, 32]} />
      </mesh>
      <mesh material={materials.water} position-y={0.75}>
        <cylinderGeometry args={[5.5, 5.5, 0.1, 32]} />
      </mesh>
      <mesh material={materials.stone} castShadow position-y={1.6}>
        <cylinderGeometry args={[0.6, 0.9, 2.4, 12]} />
      </mesh>
      <mesh material={materials.water} position-y={3}>
        <sphereGeometry args={[0.9, 16, 12]} />
      </mesh>
    </group>
  )
}
