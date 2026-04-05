import { useMemo, memo } from 'react'
import * as THREE from 'three'
import { Text } from '@react-three/drei'
import type { Rack } from '../../engine/entities/Rack'
import { useUIStore } from '../../store/uiStore'
import { TireRow } from './TireModel'

interface RackModelProps {
  rack: Rack
  warehouseWidth: number
}

// Paylaşılan materyaller (tüm raklar aynısını kullanır)
const frameMat = new THREE.MeshStandardMaterial({
  color: '#3b82f6',
  metalness: 0.5,
  roughness: 0.35,
})

const shelfMat = new THREE.MeshStandardMaterial({
  color: '#64748b',
  metalness: 0.4,
  roughness: 0.6,
})

// Paylaşılan geometriler (cache)
const geoCache = new Map<string, THREE.BufferGeometry>()

function getCachedBox(w: number, h: number, d: number): THREE.BoxGeometry {
  const key = `box-${w}-${h}-${d}`
  if (!geoCache.has(key)) {
    geoCache.set(key, new THREE.BoxGeometry(w, h, d))
  }
  return geoCache.get(key)! as THREE.BoxGeometry
}

/** Tek bir raf çerçevesinin tüm kirişlerini merged geometry olarak oluştur */
function buildRackFrame(W: number, D: number, H: number, levels: number): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = []
  const post = 0.06
  const beam = 0.05
  const totalH = H * levels

  // 4 dikey direk
  const postGeo = new THREE.BoxGeometry(post, totalH, post)
  const hw = W / 2 - post / 2
  const hd = D / 2 - post / 2
  for (const [px, pz] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]]) {
    const g = postGeo.clone().applyMatrix4(new THREE.Matrix4().makeTranslation(px, totalH / 2, pz))
    geos.push(g)
  }

  // Her seviyede 4 yatay kiriş + üst seviye kirişler
  for (let lvl = 0; lvl <= levels; lvl++) {
    const y = lvl * H + beam / 2
    // Ön
    geos.push(new THREE.BoxGeometry(W, beam, post).applyMatrix4(
      new THREE.Matrix4().makeTranslation(0, y, -D / 2 + post / 2)))
    // Arka
    geos.push(new THREE.BoxGeometry(W, beam, post).applyMatrix4(
      new THREE.Matrix4().makeTranslation(0, y, D / 2 - post / 2)))
    // Sol
    geos.push(new THREE.BoxGeometry(post, beam, D).applyMatrix4(
      new THREE.Matrix4().makeTranslation(-W / 2 + post / 2, y, 0)))
    // Sağ
    geos.push(new THREE.BoxGeometry(post, beam, D).applyMatrix4(
      new THREE.Matrix4().makeTranslation(W / 2 - post / 2, y, 0)))
  }

  // Çapraz destekler (ön ve arka yüzde, her seviye arası)
  for (let lvl = 0; lvl < levels; lvl++) {
    const yBot = lvl * H
    const yTop = (lvl + 1) * H
    const braceLen = Math.hypot(W, H)
    const angle = Math.atan2(H, W)

    // Ön çapraz
    const brace1 = new THREE.BoxGeometry(braceLen, 0.02, 0.02)
    const m1 = new THREE.Matrix4()
      .makeTranslation(0, (yBot + yTop) / 2, -D / 2 + post / 2)
      .multiply(new THREE.Matrix4().makeRotationZ(angle))
    geos.push(brace1.applyMatrix4(m1))

    // Arka çapraz (ters yön)
    const brace2 = new THREE.BoxGeometry(braceLen, 0.02, 0.02)
    const m2 = new THREE.Matrix4()
      .makeTranslation(0, (yBot + yTop) / 2, D / 2 - post / 2)
      .multiply(new THREE.Matrix4().makeRotationZ(-angle))
    geos.push(brace2.applyMatrix4(m2))
  }

  // Merge
  return mergeGeometries(geos)
}

function mergeGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = new THREE.BufferGeometry()
  const positions: number[] = []
  const normals: number[] = []
  const indices: number[] = []
  let offset = 0

  for (const g of geos) {
    const pos = g.getAttribute('position')
    const norm = g.getAttribute('normal')
    const idx = g.getIndex()
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i))
      normals.push(norm!.getX(i), norm!.getY(i), norm!.getZ(i))
    }
    if (idx) {
      for (let i = 0; i < idx.count; i++) {
        indices.push(idx.getComponent(i) + offset)
      }
    }
    offset += pos.count
    g.dispose()
  }

  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  merged.setIndex(indices)
  return merged
}

export const RackModel = memo(function RackModel({ rack, warehouseWidth }: RackModelProps) {
  const showLabels = useUIStore(s => s.showLabels)

  const posX = rack.x - warehouseWidth / 2
  const posZ = rack.z
  const totalH = rack.heightM * rack.levels

  // Tek merged geometri (tüm çerçeve)
  const frameGeo = useMemo(
    () => buildRackFrame(rack.widthM, rack.depthM, rack.heightM, rack.levels),
    [rack.widthM, rack.depthM, rack.heightM, rack.levels],
  )

  // Raf tabanları (her seviye) - tek shared geo
  const shelfGeo = useMemo(
    () => getCachedBox(rack.widthM - 0.08, 0.02, rack.depthM - 0.08),
    [rack.widthM, rack.depthM],
  )

  return (
    <group position={[posX, 0, posZ]}>
      {/* Tek merged çerçeve mesh */}
      <mesh geometry={frameGeo} material={frameMat} castShadow />

      {/* Raf tabanları + lastikler */}
      {Array.from({ length: rack.levels }, (_, lvl) => {
        const shelfY = lvl * rack.heightM + 0.05
        const slot = rack.slots[lvl]
        const tireCount = slot.tires.length
        const sampleTire = slot.tires[0]

        return (
          <group key={lvl}>
            {/* Raf tabanı */}
            <mesh
              geometry={shelfGeo}
              material={shelfMat}
              position={[0, shelfY, 0]}
            />

            {/* Lastikler */}
            {tireCount > 0 && (
              <TireRow
                count={tireCount}
                maxCount={slot.maxTires}
                shelfWidth={rack.widthM}
                shelfY={shelfY}
                outerDiameter={sampleTire?.outerDiameterM ?? 0.63}
                tireWidth={sampleTire?.widthM ?? 0.205}
              />
            )}
          </group>
        )
      })}

      {/* Konum etiketi */}
      {showLabels && (
        <Text
          position={[0, totalH + 0.3, 0]}
          fontSize={0.3}
          color="#93c5fd"
          anchorX="center"
          anchorY="bottom"
          outlineWidth={0.015}
          outlineColor="#000"
        >
          {rack.locationCode}
        </Text>
      )}
    </group>
  )
})
