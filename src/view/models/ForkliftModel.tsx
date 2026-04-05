import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import type { Forklift } from '../../engine/entities/Forklift'
import { MODEL_PATHS } from './useModels'

interface ForkliftModelProps {
  forklift: Forklift
  warehouseWidth: number
}

const idleColor = new THREE.Color('#22c55e')
const busyColor = new THREE.Color('#f59e0b')
const loadedColor = new THREE.Color('#22c55e')

export function ForkliftModel({ forklift, warehouseWidth }: ForkliftModelProps) {
  const groupRef = useRef<THREE.Group>(null)
  const lightRef = useRef<THREE.PointLight>(null)
  const loadRef = useRef<THREE.Mesh>(null)

  const { scene } = useGLTF(MODEL_PATHS.forklift)
  const model = useMemo(() => {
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
    if (!groupRef.current) return

    const targetX = forklift.x - warehouseWidth / 2
    const targetZ = forklift.z

    const lerpFactor = 0.2
    groupRef.current.position.x += (targetX - groupRef.current.position.x) * lerpFactor
    groupRef.current.position.z += (targetZ - groupRef.current.position.z) * lerpFactor
    groupRef.current.rotation.y = forklift.rotation

    if (lightRef.current) {
      lightRef.current.color = forklift.isIdle ? idleColor : busyColor
    }

    if (loadRef.current) {
      loadRef.current.visible = forklift.isLoaded
    }
  })

  const posX = forklift.x - warehouseWidth / 2

  return (
    <group ref={groupRef} position={[posX, 0, forklift.z]}>
      {/* GLTF Model — Kenney tractor-shovel: 1.46x2.20x2.00, Y min=-0.68 */}
      <primitive object={model} scale={[1.2, 1.2, 1.2]} position={[0, 0.82, 0]} />

      {/* Yüklü göstergesi */}
      <mesh ref={loadRef} position={[0, 0.5, 1.5]} visible={false}>
        <boxGeometry args={[0.8, 0.6, 0.6]} />
        <meshStandardMaterial color={loadedColor} transparent opacity={0.7} />
      </mesh>

      {/* Durum ışığı */}
      <pointLight
        ref={lightRef}
        position={[0, 2.0, 0]}
        intensity={0.5}
        distance={3}
        color="#22c55e"
      />
    </group>
  )
}
