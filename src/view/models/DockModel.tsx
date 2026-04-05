import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import type { Dock } from '../../engine/entities/Dock'
import { MODEL_PATHS } from './useModels'

interface DockModelProps {
  dock: Dock
  warehouseWidth: number
}

const dockEmptyColor = new THREE.Color('#3b82f6')
const dockActiveColor = new THREE.Color('#ef4444')

export function DockModel({ dock, warehouseWidth }: DockModelProps) {
  const posX = dock.x - warehouseWidth / 2
  const posZ = dock.z
  const platformRef = useRef<THREE.Mesh>(null)
  const truckRef = useRef<THREE.Group>(null)

  const { scene } = useGLTF(MODEL_PATHS.truck)
  const truckModel = useMemo(() => {
    const clone = scene.clone()
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh
        mesh.castShadow = true
        mesh.receiveShadow = true
      }
    })
    return clone
  }, [scene])

  useFrame(() => {
    const hasTruck = dock.hasTruck
    if (platformRef.current) {
      const mat = platformRef.current.material as THREE.MeshStandardMaterial
      mat.color = hasTruck ? dockActiveColor : dockEmptyColor
    }
    if (truckRef.current) {
      truckRef.current.visible = hasTruck
    }
  })

  return (
    <group position={[posX, 0, posZ]}>
      {/* Rampa platformu */}
      <mesh ref={platformRef} position={[0, 0.1, 0]}>
        <boxGeometry args={[dock.widthM, 0.2, 4]} />
        <meshStandardMaterial color="#3b82f6" metalness={0.3} roughness={0.7} />
      </mesh>

      {/* Kamyon — Kenney delivery: 1.5x2.5x3.25, Y min=-1.0 */}
      <group ref={truckRef} position={[0, 0, -5]} visible={false}>
        <primitive
          object={truckModel}
          scale={[2.5, 2.5, 2.5]}
          position={[0, 2.5, 0]}
          rotation={[0, Math.PI, 0]}
        />
      </group>

      {/* Dock etiketi */}
      <Text
        position={[0, 0.5, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.5}
        color="#3b82f6"
        anchorX="center"
        anchorY="middle"
      >
        {dock.id.toUpperCase()}
      </Text>
    </group>
  )
}
