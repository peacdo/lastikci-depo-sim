import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import type { Dock } from '../../engine/entities/Dock'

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

      {/* Kamyon — useFrame ile toggle */}
      <group ref={truckRef} position={[0, 0, -3]} visible={false}>
        <mesh position={[0, 1.5, -2]}>
          <boxGeometry args={[2.4, 2.8, 6]} />
          <meshStandardMaterial color="#374151" metalness={0.4} roughness={0.5} />
        </mesh>
        <mesh position={[0, 1.2, 1.5]}>
          <boxGeometry args={[2.2, 2, 2]} />
          <meshStandardMaterial color="#1e40af" metalness={0.3} roughness={0.6} />
        </mesh>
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
