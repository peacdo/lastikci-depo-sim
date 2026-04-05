import { useSimulationStore } from '../../store/simulationStore'

export function OrderPanel() {
  const engine = useSimulationStore(s => s.engine)
  useSimulationStore(s => s.tick)

  const { orders } = engine
  const pending = orders.pendingOrders
  const active = orders.activeOrders
  const completed = orders.completedOrders

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wide">Siparişler</h3>

      <div className="grid grid-cols-3 gap-2">
        <div className="bg-slate-700/50 rounded p-2 text-center">
          <div className="text-lg font-bold text-amber-400">{pending.length}</div>
          <div className="text-xs text-slate-500">Bekleyen</div>
        </div>
        <div className="bg-slate-700/50 rounded p-2 text-center">
          <div className="text-lg font-bold text-blue-400">{active.length}</div>
          <div className="text-xs text-slate-500">Aktif</div>
        </div>
        <div className="bg-slate-700/50 rounded p-2 text-center">
          <div className="text-lg font-bold text-emerald-400">{completed.length}</div>
          <div className="text-xs text-slate-500">Tamamlanan</div>
        </div>
      </div>

      {/* Aktif siparişler listesi */}
      <div className="space-y-1 max-h-48 overflow-y-auto">
        {[...pending, ...active].map(order => (
          <div key={order.id} className="bg-slate-700/30 rounded p-2 text-xs">
            <div className="flex justify-between items-center">
              <span className="font-mono text-slate-300">{order.id}</span>
              <span className={`px-1.5 py-0.5 rounded text-[10px] uppercase font-bold ${
                order.type === 'inbound'
                  ? 'bg-blue-500/20 text-blue-400'
                  : 'bg-orange-500/20 text-orange-400'
              }`}>
                {order.type === 'inbound' ? 'Gelen' : 'Giden'}
              </span>
            </div>
            <div className="flex justify-between mt-1 text-slate-500">
              <span>{order.totalQuantity} lastik</span>
              <span>{order.status}</span>
            </div>
            {/* Progress bar */}
            <div className="h-1 bg-slate-600 rounded-full mt-1 overflow-hidden">
              <div
                className="h-full bg-blue-500 rounded-full transition-all"
                style={{ width: `${order.progress * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
