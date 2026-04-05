import { useMemo } from 'react'
import * as THREE from 'three'
import { Text } from '@react-three/drei'
import { useSimulationStore } from '../../store/simulationStore'
import { useUIStore } from '../../store/uiStore'

// Materyaller (static, paylaşımlı)
const concreteMat = new THREE.MeshStandardMaterial({
  color: '#b0b0a8',
  roughness: 0.92,
  metalness: 0.02,
})

const wallMat = new THREE.MeshStandardMaterial({
  color: '#d1d5db',
  roughness: 0.6,
  metalness: 0.3,
  side: THREE.DoubleSide,
})

const roofMat = new THREE.MeshStandardMaterial({
  color: '#9ca3af',
  roughness: 0.5,
  metalness: 0.4,
  side: THREE.DoubleSide,
})

const trussMat = new THREE.MeshStandardMaterial({
  color: '#71717a',
  roughness: 0.3,
  metalness: 0.7,
})

const outsideGroundMat = new THREE.MeshStandardMaterial({
  color: '#6b7280',
  roughness: 0.95,
  metalness: 0.0,
})

const lampMat = new THREE.MeshStandardMaterial({
  color: '#e5e7eb',
  emissive: '#fff5e0',
  emissiveIntensity: 2.0,
})

/** Beton derzlerini tek bir LineSegments ile çiz */
function buildFloorLines(w: number, d: number): THREE.BufferGeometry {
  const verts: number[] = []
  // X yönünde çizgiler
  for (let i = 0; i <= Math.floor(w / 5); i++) {
    const x = -w / 2 + i * 5
    verts.push(x, 0.005, 0, x, 0.005, d)
  }
  // Z yönünde çizgiler
  for (let i = 0; i <= Math.floor(d / 5); i++) {
    const z = i * 5
    verts.push(-w / 2, 0.005, z, w / 2, 0.005, z)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
  return geo
}

/** Çatı makaslarını tek bir merged mesh olarak oluştur */
function buildTrusses(w: number, d: number, h: number, roofThickness: number): THREE.BufferGeometry {
  const geos: THREE.BoxGeometry[] = []
  const matrices: THREE.Matrix4[] = []

  const trussCount = Math.floor(d / 10) + 1
  for (let i = 0; i < trussCount; i++) {
    const z = i * 10
    if (z > d) break

    const y = h - roofThickness

    // Ana yatay kiriş
    const main = new THREE.BoxGeometry(w, 0.12, 0.06)
    const m1 = new THREE.Matrix4().makeTranslation(0, y, z)
    geos.push(main)
    matrices.push(m1)

    // Alt kord
    const bottom = new THREE.BoxGeometry(w, 0.06, 0.05)
    const m2 = new THREE.Matrix4().makeTranslation(0, y - 0.5, z)
    geos.push(bottom)
    matrices.push(m2)

    // Dikey bağlantılar (her 5m'de bir)
    const vertCount = Math.floor(w / 5) + 1
    for (let j = 0; j < vertCount; j++) {
      const x = -w / 2 + j * 5
      const vert = new THREE.BoxGeometry(0.05, 0.5, 0.05)
      const m3 = new THREE.Matrix4().makeTranslation(x, y - 0.25, z)
      geos.push(vert)
      matrices.push(m3)
    }
  }

  // Hepsini merge et
  const merged = new THREE.BufferGeometry()
  const allPositions: number[] = []
  const allNormals: number[] = []
  const allIndices: number[] = []
  let indexOffset = 0

  for (let i = 0; i < geos.length; i++) {
    const g = geos[i].applyMatrix4(matrices[i])
    const pos = g.getAttribute('position')
    const norm = g.getAttribute('normal')
    const idx = g.getIndex()

    for (let j = 0; j < pos.count; j++) {
      allPositions.push(pos.getX(j), pos.getY(j), pos.getZ(j))
      allNormals.push(norm!.getX(j), norm!.getY(j), norm!.getZ(j))
    }
    if (idx) {
      for (let j = 0; j < idx.count; j++) {
        allIndices.push(idx.getComponent(j) + indexOffset)
      }
    }
    indexOffset += pos.count
    g.dispose()
  }

  merged.setAttribute('position', new THREE.Float32BufferAttribute(allPositions, 3))
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(allNormals, 3))
  merged.setIndex(allIndices)
  return merged
}

export function WarehouseFloor() {
  const engine = useSimulationStore(s => s.engine)
  const showZones = useUIStore(s => s.showZones)
  const warehouse = engine.warehouse

  const w = warehouse.width
  const d = warehouse.depth
  const h = warehouse.height
  const wallThickness = 0.25
  const roofThickness = 0.15

  const floorLines = useMemo(() => buildFloorLines(w, d), [w, d])
  const trussGeo = useMemo(() => buildTrusses(w, d, h, roofThickness), [w, d, h])

  const building = useMemo(() => (
    <group>
      {/* Beton zemin */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, d / 2]} receiveShadow material={concreteMat}>
        <planeGeometry args={[w, d]} />
      </mesh>

      {/* Beton derz çizgileri (tek LineSegments) */}
      <lineSegments geometry={floorLines}>
        <lineBasicMaterial color="#999990" />
      </lineSegments>

      {/* Dış zemin */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, d / 2]} receiveShadow material={outsideGroundMat}>
        <planeGeometry args={[w + 80, d + 80]} />
      </mesh>

      {/* Duvarlar (4 mesh) */}
      <mesh position={[-w / 2 - wallThickness / 2, h / 2, d / 2]} material={wallMat}>
        <boxGeometry args={[wallThickness, h, d]} />
      </mesh>
      <mesh position={[w / 2 + wallThickness / 2, h / 2, d / 2]} material={wallMat}>
        <boxGeometry args={[wallThickness, h, d]} />
      </mesh>
      <mesh position={[0, h / 2, d + wallThickness / 2]} material={wallMat}>
        <boxGeometry args={[w + wallThickness * 2, h, wallThickness]} />
      </mesh>
      <mesh position={[0, h * 0.8, -wallThickness / 2]} material={wallMat}>
        <boxGeometry args={[w + wallThickness * 2, h * 0.4, wallThickness]} />
      </mesh>

      {/* Tavan */}
      <mesh position={[0, h, d / 2]} material={roofMat}>
        <boxGeometry args={[w + wallThickness * 2, roofThickness, d + wallThickness * 2]} />
      </mesh>

      {/* Çatı makasları (tek merged mesh) */}
      <mesh geometry={trussGeo} material={trussMat} />
    </group>
  ), [w, d, h, floorLines, trussGeo])

  // Tavan lambaları - sadece emissive mesh, ışık kaynağı yok (performans)
  const lamps = useMemo(() => {
    const lampGeo = new THREE.BoxGeometry(1.2, 0.06, 0.25)
    const count = Math.floor(w / 15) * Math.floor(d / 15)
    const mesh = new THREE.InstancedMesh(lampGeo, lampMat, count)

    const dummy = new THREE.Object3D()
    let idx = 0
    const spacingX = w / (Math.floor(w / 15) + 1)
    const spacingZ = 15

    for (let x = -w / 2 + spacingX; x < w / 2; x += spacingX) {
      for (let z = spacingZ / 2; z < d; z += spacingZ) {
        dummy.position.set(x, h - 0.2, z)
        dummy.updateMatrix()
        mesh.setMatrixAt(idx++, dummy.matrix)
      }
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.count = idx
    return mesh
  }, [w, d, h])

  const zoneEdges = useMemo(() => {
    return warehouse.zones.map(zone => {
      const geo = new THREE.PlaneGeometry(zone.width - 0.2, zone.depth - 0.2)
      geo.rotateX(-Math.PI / 2)
      return new THREE.EdgesGeometry(geo)
    })
  }, [warehouse.zones])

  const zones = useMemo(() => {
    if (!showZones) return null
    return warehouse.zones.map((zone, i) => {
      const x = zone.x + zone.width / 2 - warehouse.width / 2
      const z = zone.z + zone.depth / 2
      return (
        <group key={zone.id}>
          <mesh position={[x, 0.008, z]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[zone.width - 0.3, zone.depth - 0.3]} />
            <meshStandardMaterial color={zone.color} transparent opacity={0.08} />
          </mesh>
          <lineSegments position={[x, 0.01, z]} geometry={zoneEdges[i]}>
            <lineBasicMaterial color={zone.color} transparent opacity={0.5} />
          </lineSegments>
          <Text
            position={[x, 0.02, z]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={1.5}
            color={zone.color}
            anchorX="center"
            anchorY="middle"
            fillOpacity={0.35}
          >
            {zone.label}
          </Text>
        </group>
      )
    })
  }, [warehouse.zones, showZones, warehouse.width, zoneEdges])

  return (
    <group>
      {building}
      <primitive object={lamps} />
      {zones}
    </group>
  )
}
