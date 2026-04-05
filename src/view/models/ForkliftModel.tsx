import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Forklift } from '../../engine/entities/Forklift'

interface ForkliftModelProps {
  forklift: Forklift
  warehouseWidth: number
}

const BODY_COLOR = '#f59e0b'
const FORK_COLOR = '#6b7280'

const idleColor = new THREE.Color('#22c55e')
const busyColor = new THREE.Color('#f59e0b')
const loadedColor = new THREE.Color('#22c55e')

export function ForkliftModel({ forklift, warehouseWidth }: ForkliftModelProps) {
  const groupRef = useRef<THREE.Group>(null)
  const lightRef = useRef<THREE.PointLight>(null)
  const loadRef = useRef<THREE.Mesh>(null)

  useFrame(() => {
    if (!groupRef.current) return

    const targetX = forklift.x - warehouseWidth / 2
    const targetZ = forklift.z

    // Daha hızlı ve responsive interpolation
    const lerpFactor = 0.2
    groupRef.current.position.x += (targetX - groupRef.current.position.x) * lerpFactor
    groupRef.current.position.z += (targetZ - groupRef.current.position.z) * lerpFactor
    groupRef.current.rotation.y = forklift.rotation

    // Status ışığı güncelle (her frame)
    if (lightRef.current) {
      lightRef.current.color = forklift.isIdle ? idleColor : busyColor
    }

    // Yük göstergesi
    if (loadRef.current) {
      loadRef.current.visible = forklift.isLoaded
    }
  })

  const posX = forklift.x - warehouseWidth / 2

  return (
    <group ref={groupRef} position={[posX, 0, forklift.z]}>
      {/* Gövde */}
      <mesh position={[0, 0.6, 0]} castShadow>
        <boxGeometry args={[1.0, 0.8, 1.8]} />
        <meshStandardMaterial color={BODY_COLOR} metalness={0.4} roughness={0.6} />
      </mesh>

      {/* Kabin */}
      <mesh position={[0, 1.2, -0.2]}>
        <boxGeometry args={[0.9, 0.6, 1.0]} />
        <meshStandardMaterial color="#78716c" metalness={0.3} roughness={0.5} />
      </mesh>

      {/* Mast */}
      <mesh position={[0, 1.5, 0.85]}>
        <boxGeometry args={[0.1, 2.5, 0.1]} />
        <meshStandardMaterial color={FORK_COLOR} metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0.3, 1.5, 0.85]}>
        <boxGeometry args={[0.1, 2.5, 0.1]} />
        <meshStandardMaterial color={FORK_COLOR} metalness={0.7} roughness={0.3} />
      </mesh>

      {/* Çatallar */}
      <mesh position={[-0.2, 0.15, 1.2]}>
        <boxGeometry args={[0.12, 0.06, 1.0]} />
        <meshStandardMaterial color={FORK_COLOR} metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0.2, 0.15, 1.2]}>
        <boxGeometry args={[0.12, 0.06, 1.0]} />
        <meshStandardMaterial color={FORK_COLOR} metalness={0.7} roughness={0.3} />
      </mesh>

      {/* Tekerlekler */}
      {[[-0.5, -0.7], [0.5, -0.7], [-0.4, 0.6], [0.4, 0.6]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.15, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.15, 0.15, 0.12, 12]} />
          <meshStandardMaterial color="#1f2937" />
        </mesh>
      ))}

      {/* Yüklü göstergesi — useFrame ile toggle */}
      <mesh ref={loadRef} position={[0, 0.5, 1.5]} visible={false}>
        <boxGeometry args={[0.8, 0.6, 0.6]} />
        <meshStandardMaterial color={loadedColor} transparent opacity={0.7} />
      </mesh>

      {/* Durum ışığı — useFrame ile renk güncelleme */}
      <pointLight
        ref={lightRef}
        position={[0, 1.6, 0]}
        intensity={0.5}
        distance={3}
        color="#22c55e"
      />
    </group>
  )
}
