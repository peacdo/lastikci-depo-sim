import { useSimulationStore } from '../../store/simulationStore'

export function InventoryPanel() {
  const engine = useSimulationStore(s => s.engine)
  useSimulationStore(s => s.tick)

  const { inventory } = engine
  const stockBySku = inventory.getStockBySku()
  const occupancy = inventory.occupancyRate

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wide">Envanter</h3>

      {/* Genel doluluk */}
      <div className="bg-slate-700/50 rounded-lg p-3">
        <div className="flex justify-between text-sm mb-1">
          <span className="text-slate-400">Doluluk</span>
          <span className="text-white font-mono">{(occupancy * 100).toFixed(1)}%</span>
        </div>
        <div className="h-2 bg-slate-600 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${occupancy * 100}%`,
              backgroundColor: occupancy > 0.9 ? '#ef4444' : occupancy > 0.7 ? '#f59e0b' : '#22c55e',
            }}
          />
        </div>
        <div className="flex justify-between text-xs text-slate-500 mt-1">
          <span>{inventory.totalStock} lastik</span>
          <span>/ {inventory.totalCapacity} kapasite</span>
        </div>
      </div>

      {/* SKU bazında stok */}
      <div className="space-y-1">
        <div className="text-xs text-slate-500 uppercase tracking-wide">SKU Dağılımı</div>
        {stockBySku.size === 0 ? (
          <div className="text-xs text-slate-600 italic">Henüz stok yok</div>
        ) : (
          [...stockBySku.entries()].map(([sku, count]) => (
            <div key={sku} className="flex justify-between text-sm bg-slate-700/30 rounded px-2 py-1">
              <span className="text-slate-300 font-mono text-xs">{sku}</span>
              <span className="text-white font-semibold">{count}</span>
            </div>
          ))
        )}
      </div>

      {/* Raf durumları */}
      <div className="space-y-1">
        <div className="text-xs text-slate-500 uppercase tracking-wide">
          Raflar ({engine.warehouse.racks.length})
        </div>
        <div className="grid grid-cols-6 gap-1 max-h-32 overflow-y-auto">
          {engine.warehouse.racks.map(rack => {
            const occ = rack.occupancy
            const bg = occ >= 0.9 ? 'bg-red-500' : occ >= 0.5 ? 'bg-amber-500' : occ > 0 ? 'bg-emerald-500' : 'bg-slate-600'
            return (
              <div
                key={rack.id}
                className={`w-full aspect-square rounded-sm ${bg} opacity-70`}
                title={`${rack.locationCode}: ${rack.tireCount}/${rack.totalCapacity}`}
              />
            )
          })}
        </div>
      </div>
    </div>
  )
}
