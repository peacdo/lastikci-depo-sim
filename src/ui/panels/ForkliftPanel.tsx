import { useSimulationStore } from '../../store/simulationStore'
import { useUIStore } from '../../store/uiStore'

export function ForkliftPanel() {
  const engine = useSimulationStore(s => s.engine)
  useSimulationStore(s => s.tick)
  const setFollowTarget = useUIStore(s => s.setFollowTarget)

  const forklifts = engine.warehouse.forklifts

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wide">Forkliftler</h3>

      <div className="space-y-2">
        {forklifts.map(fl => {
          const statusColor = {
            idle: 'text-emerald-400',
            moving: 'text-amber-400',
            loading: 'text-blue-400',
            unloading: 'text-purple-400',
            charging: 'text-red-400',
          }[fl.status]

          const statusLabel = {
            idle: 'Boşta',
            moving: 'Hareket',
            loading: 'Yükleniyor',
            unloading: 'Boşaltılıyor',
            charging: 'Şarjda',
          }[fl.status]

          return (
            <div
              key={fl.id}
              className="bg-slate-700/50 rounded-lg p-2 cursor-pointer hover:bg-slate-700/70 transition-colors"
              onClick={() => setFollowTarget(fl.id)}
            >
              <div className="flex justify-between items-center">
                <span className="font-mono text-sm text-white">{fl.id}</span>
                <span className={`text-xs font-bold ${statusColor}`}>{statusLabel}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500 mt-1">
                <span>Konum: ({fl.x.toFixed(1)}, {fl.z.toFixed(1)})</span>
                <span>{fl.carriedTires.length > 0 ? `${fl.carriedTires.length} lastik taşıyor` : 'Boş'}</span>
              </div>
              {fl.currentTaskId && (
                <div className="text-xs text-blue-400 mt-1">Görev: {fl.currentTaskId}</div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
