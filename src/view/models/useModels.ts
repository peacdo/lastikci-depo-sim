import { useGLTF } from '@react-three/drei'

export const MODEL_PATHS = {
  forklift: '/models/tractor-shovel.glb',
  truck: '/models/delivery.glb',
  tire: '/models/wheel-truck.glb',
} as const

// Preload all models at import time
Object.values(MODEL_PATHS).forEach(path => useGLTF.preload(path))
