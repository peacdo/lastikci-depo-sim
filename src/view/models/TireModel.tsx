import { useEffect, useRef, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { MODEL_PATHS } from './useModels'

/**
 * Bir raf seviyesinde yan yana dizili lastik grubu.
 * GLTF modelinden geometry çıkarılıp InstancedMesh ile kullanılır.
 */
interface TireRowProps {
  count: number
  maxCount: number
  shelfWidth: number
  shelfY: number
  outerDiameter?: number
  tireWidth?: number
}

// Fallback material (GLTF material yoksa)
const fallbackMaterial = new THREE.MeshStandardMaterial({
  color: '#2d2d2d',
  roughness: 0.65,
  metalness: 0.15,
})

export function TireRow({
  count,
  maxCount,
  shelfWidth,
  shelfY,
  outerDiameter = 0.63,
  tireWidth = 0.205,
}: TireRowProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const { scene } = useGLTF(MODEL_PATHS.tire)

  // Extract geometry and material from GLTF model
  const { geometry, material, scaleFactor } = useMemo(() => {
    let foundGeo: THREE.BufferGeometry | undefined
    let foundMat: THREE.Material | undefined

    scene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh && !foundGeo) {
        const mesh = child as THREE.Mesh
        foundGeo = mesh.geometry.clone()
        foundMat = (mesh.material as THREE.Material).clone()
      }
    })

    if (!foundGeo) {
      // Fallback to torus if GLTF has no mesh
      const outerRadius = outerDiameter / 2
      const tubeRadius = tireWidth / 2.5
      const fallbackGeo = new THREE.TorusGeometry(outerRadius - tubeRadius, tubeRadius, 10, 20)
      return { geometry: fallbackGeo, material: fallbackMaterial, scaleFactor: 1 }
    }

    // Calculate scale to match expected tire size
    const posAttr = foundGeo.getAttribute('position') as THREE.BufferAttribute
    const bbox = new THREE.Box3().setFromBufferAttribute(posAttr)
    const size = new THREE.Vector3()
    bbox.getSize(size)
    const currentMaxDim = Math.max(size.x, size.y, size.z)
    const sf = outerDiameter / currentMaxDim

    return {
      geometry: foundGeo,
      material: foundMat ?? fallbackMaterial,
      scaleFactor: sf,
    }
  }, [scene, outerDiameter, tireWidth])

  useEffect(() => {
    if (!meshRef.current || count === 0) return

    const dummy = new THREE.Object3D()
    const spacing = Math.min(tireWidth * 1.1, (shelfWidth - 0.15) / maxCount)
    const totalRowWidth = count * spacing
    const startX = -totalRowWidth / 2 + spacing / 2

    for (let i = 0; i < count; i++) {
      dummy.position.set(
        startX + i * spacing,
        shelfY + outerDiameter / 2,
        0,
      )
      dummy.rotation.set(0, 0, 0)
      dummy.scale.setScalar(scaleFactor)
      dummy.updateMatrix()
      meshRef.current.setMatrixAt(i, dummy.matrix)
    }
    meshRef.current.instanceMatrix.needsUpdate = true
  }, [count, maxCount, shelfWidth, shelfY, outerDiameter, tireWidth, scaleFactor])

  if (count === 0) return null

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, count]}
      castShadow
      receiveShadow
    />
  )
}
