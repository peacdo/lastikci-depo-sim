import { useSimulationStore } from '../../store/simulationStore'

export function TimeControls() {
  const { isRunning, toggle, step, simTimeFormatted, timeScale, setTimeScale, timeMode, setTimeMode } =
    useSimulationStore()

  return (
    <div className="flex items-center gap-2 bg-slate-800 rounded-lg px-3 py-2 text-sm">
      {/* Play / Pause */}
      <button
        onClick={toggle}
        className="w-8 h-8 flex items-center justify-center rounded bg-slate-700 hover:bg-slate-600 text-white"
        title={isRunning ? 'Durdur' : 'Başlat'}
      >
        {isRunning ? '⏸' : '▶'}
      </button>

      {/* Step */}
      <button
        onClick={step}
        className="w-8 h-8 flex items-center justify-center rounded bg-slate-700 hover:bg-slate-600 text-white"
        title="Bir adım ilerle"
        disabled={isRunning}
      >
        ⏭
      </button>

      {/* Sim time */}
      <span className="font-mono text-emerald-400 min-w-[70px] text-center">
        {simTimeFormatted}
      </span>

      {/* Speed */}
      <div className="flex items-center gap-1">
        <span className="text-slate-400 text-xs">Hız:</span>
        {[1, 2, 5, 10].map(s => (
          <button
            key={s}
            onClick={() => setTimeScale(s)}
            className={`px-2 py-0.5 rounded text-xs ${
              timeScale === s
                ? 'bg-blue-600 text-white'
                : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
            }`}
          >
            {s}x
          </button>
        ))}
      </div>

      {/* Time mode */}
      <div className="flex items-center gap-1 ml-2">
        {(['realtime', 'step', 'event'] as const).map(m => (
          <button
            key={m}
            onClick={() => setTimeMode(m)}
            className={`px-2 py-0.5 rounded text-xs ${
              timeMode === m
                ? 'bg-purple-600 text-white'
                : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
            }`}
          >
            {m === 'realtime' ? 'Gerçek Zamanlı' : m === 'step' ? 'Adım' : 'Event'}
          </button>
        ))}
      </div>
    </div>
  )
}
