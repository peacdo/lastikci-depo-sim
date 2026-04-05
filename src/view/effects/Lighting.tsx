import { useSimulationStore } from '../../store/simulationStore'

export function Lighting() {
  const engine = useSimulationStore(s => s.engine)
  const w = engine.warehouse.width
  const d = engine.warehouse.depth
  const h = engine.warehouse.height

  return (
    <>
      {/* Yüksek ambient — depo iç mekan genel aydınlatma */}
      <ambientLight intensity={1.2} color="#f0ece4" />

      {/* Güneş (dock tarafından gelen, gölge için) */}
      <directionalLight
        position={[w * 0.4, 30, -5]}
        intensity={1.5}
        color="#fff8e7"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-far={120}
        shadow-camera-left={-w * 0.6}
        shadow-camera-right={w * 0.6}
        shadow-camera-top={d * 0.7}
        shadow-camera-bottom={-5}
      />

      {/* Dolgu ışığı */}
      <directionalLight
        position={[-w * 0.3, 20, d * 0.5]}
        intensity={0.5}
        color="#dce8f5"
      />

      {/* Gökyüzü/zemin geçişi */}
      <hemisphereLight color="#87ceeb" groundColor="#a09880" intensity={0.5} />

      {/* Depo iç tavan — sadece 4 büyük ışık (performans için) */}
      <pointLight position={[-w / 4, h - 1, d * 0.25]} intensity={60} distance={40} decay={1.5} color="#fff5e0" />
      <pointLight position={[w / 4, h - 1, d * 0.25]} intensity={60} distance={40} decay={1.5} color="#fff5e0" />
      <pointLight position={[-w / 4, h - 1, d * 0.75]} intensity={60} distance={40} decay={1.5} color="#fff5e0" />
      <pointLight position={[w / 4, h - 1, d * 0.75]} intensity={60} distance={40} decay={1.5} color="#fff5e0" />
    </>
  )
}
