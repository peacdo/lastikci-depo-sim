import { OrbitControls } from '@react-three/drei'
import { useSimulationStore } from '../store/simulationStore'

export function Camera() {
  const engine = useSimulationStore(s => s.engine)
  const w = engine.warehouse.width
  const d = engine.warehouse.depth

  return (
    <OrbitControls
      makeDefault
      target={[0, 0, d / 2]}
      maxPolarAngle={Math.PI / 2.1}
      minDistance={5}
      maxDistance={Math.max(w, d) * 1.5}
    />
  )
}
