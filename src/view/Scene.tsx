import { memo, Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { Lighting } from './effects/Lighting'
import { WarehouseGrid } from './effects/Grid'
import { WarehouseFloor } from './models/WarehouseFloor'
import { RackModel } from './models/RackModel'
import { ForkliftModel } from './models/ForkliftModel'
import { DockModel } from './models/DockModel'
import { Camera } from './Camera'
import { useSimulationStore } from '../store/simulationStore'

// Preload all GLTF models
import './models/useModels'

/**
 * Statik sahne: raflar, zemin, ışıklar — sadece warehouse rebuild'de değişir.
 * React.memo ile gereksiz re-render önlenir.
 */
const StaticScene = memo(function StaticScene() {
  const engine = useSimulationStore(s => s.engine)
  const warehouse = engine.warehouse

  return (
    <>
      <Camera />
      <Lighting />
      <WarehouseGrid />
      <WarehouseFloor />

      {/* Raflar — statik pozisyonlar, sadece lastik sayısı tick ile değişir */}
      {warehouse.racks.map(rack => (
        <RackModel
          key={rack.id}
          rack={rack}
          warehouseWidth={warehouse.width}
        />
      ))}

      {/* Dock'lar */}
      {warehouse.docks.map(dock => (
        <DockModel
          key={dock.id}
          dock={dock}
          warehouseWidth={warehouse.width}
        />
      ))}
    </>
  )
})

/**
 * Dinamik sahne: forkliftler — her frame güncellenir (useFrame ile).
 * Bu component hiç re-render olmasına gerek yok, useFrame kendi başına çalışır.
 */
function DynamicScene() {
  const engine = useSimulationStore(s => s.engine)
  const warehouse = engine.warehouse

  // Forkliftler mount'ta oluşturulur, useFrame ile animate edilir
  return (
    <>
      {warehouse.forklifts.map(forklift => (
        <ForkliftModel
          key={forklift.id}
          forklift={forklift}
          warehouseWidth={warehouse.width}
        />
      ))}
    </>
  )
}

function SceneContent() {
  // tick'e subscribe olarak dock/rack değişikliklerinde re-render et
  useSimulationStore(s => s.tick)

  return (
    <>
      <StaticScene />
      <DynamicScene />
    </>
  )
}

export function Scene() {
  return (
    <Canvas
      shadows
      camera={{
        position: [40, 25, -5],
        fov: 50,
        near: 0.1,
        far: 400,
      }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      dpr={[1, 1.5]}
    >
      <color attach="background" args={['#b4cde6']} />
      <fog attach="fog" args={['#b4cde6', 120, 300]} />
      <Suspense fallback={null}>
        <SceneContent />
      </Suspense>
    </Canvas>
  )
}
