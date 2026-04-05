import { useEffect, useRef, useMemo } from 'react'
import * as THREE from 'three'

// Paylaşılan lastik materyali - koyu gri ama ışık yansıtan
const tireMaterial = new THREE.MeshStandardMaterial({
  color: '#2d2d2d',
  roughness: 0.65,
  metalness: 0.15,
})

/**
 * Bir raf seviyesinde yan yana dizili lastik grubu.
 * InstancedMesh ile yüksek performans.
 */
interface TireRowProps {
  count: number
  maxCount: number
  shelfWidth: number        // raf genişliği (metre)
  shelfY: number            // raf taban Y pozisyonu
  outerDiameter?: number    // lastik dış çapı (metre)
  tireWidth?: number        // lastik genişliği (metre)
}

export function TireRow({
  count,
  maxCount,
  shelfWidth,
  shelfY,
  outerDiameter = 0.63,
  tireWidth = 0.205,
}: TireRowProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null)

  const outerRadius = outerDiameter / 2
  const tubeRadius = tireWidth / 2.5  // torus tube biraz daha ince olsun

  const geometry = useMemo(
    () => new THREE.TorusGeometry(outerRadius - tubeRadius, tubeRadius, 10, 20),
    [outerRadius, tubeRadius],
  )

  useEffect(() => {
    if (!meshRef.current || count === 0) return

    const dummy = new THREE.Object3D()
    const spacing = Math.min(tireWidth * 1.1, (shelfWidth - 0.15) / maxCount)
    const totalRowWidth = count * spacing
    const startX = -totalRowWidth / 2 + spacing / 2

    for (let i = 0; i < count; i++) {
      dummy.position.set(
        startX + i * spacing,
        shelfY + outerRadius,
        0,
      )
      // Lastik dikey, Z eksenine bakan şekilde (on-tread)
      dummy.rotation.set(0, Math.PI / 2, 0)
      dummy.updateMatrix()
      meshRef.current.setMatrixAt(i, dummy.matrix)
    }
    meshRef.current.instanceMatrix.needsUpdate = true
  }, [count, maxCount, shelfWidth, shelfY, outerRadius, tireWidth])

  if (count === 0) return null

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, tireMaterial, count]}
      castShadow
      receiveShadow
    />
  )
}
