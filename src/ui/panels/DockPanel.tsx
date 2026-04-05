import { useSimulationStore } from '../../store/simulationStore'

export function DockPanel() {
  const engine = useSimulationStore(s => s.engine)
  useSimulationStore(s => s.tick)

  const docks = engine.warehouse.docks

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wide">Rampalar</h3>

      <div className="space-y-2">
        {docks.map(dock => (
          <div key={dock.id} className="bg-slate-700/50 rounded-lg p-2">
            <div className="flex justify-between items-center">
              <span className="font-mono text-sm text-white">{dock.id}</span>
              <span className={`text-xs px-1.5 py-0.5 rounded font-bold ${
                dock.isEmpty
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : 'bg-red-500/20 text-red-400'
              }`}>
                {dock.isEmpty ? 'Boş' : dock.status}
              </span>
            </div>
            {dock.truck && (
              <div className="mt-1 text-xs text-slate-400">
                <div className="flex justify-between">
                  <span>Kamyon: {dock.truck.id}</span>
                  <span className={dock.truck.type === 'inbound' ? 'text-blue-400' : 'text-orange-400'}>
                    {dock.truck.type === 'inbound' ? 'Gelen' : 'Giden'}
                  </span>
                </div>
                <div className="flex justify-between mt-0.5">
                  <span>Kalan: {dock.truck.tiresRemaining}/{dock.truck.tireCount}</span>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
