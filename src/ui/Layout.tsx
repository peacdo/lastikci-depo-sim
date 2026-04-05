import { Scene } from '../view/Scene'
import { TimeControls } from './controls/TimeControls'
import { InventoryPanel } from './panels/InventoryPanel'
import { OrderPanel } from './panels/OrderPanel'
import { ForkliftPanel } from './panels/ForkliftPanel'
import { DockPanel } from './panels/DockPanel'
import { StatsPanel } from './panels/StatsPanel'
import { useUIStore, type ActivePanel } from '../store/uiStore'
import { useSimulationStore } from '../store/simulationStore'

const PANEL_TABS: { id: ActivePanel; label: string }[] = [
  { id: 'inventory', label: 'Envanter' },
  { id: 'orders', label: 'Siparişler' },
  { id: 'forklifts', label: 'Forkliftler' },
  { id: 'docks', label: 'Rampalar' },
  { id: 'stats', label: 'İstatistikler' },
]

function ActivePanelContent() {
  const panel = useUIStore(s => s.activePanel)
  switch (panel) {
    case 'inventory': return <InventoryPanel />
    case 'orders': return <OrderPanel />
    case 'forklifts': return <ForkliftPanel />
    case 'docks': return <DockPanel />
    case 'stats': return <StatsPanel />
    default: return <InventoryPanel />
  }
}

export function Layout() {
  const activePanel = useUIStore(s => s.activePanel)
  const setActivePanel = useUIStore(s => s.setActivePanel)
  const { showZones, showGrid, showLabels, toggleZones, toggleGrid, toggleLabels } = useUIStore()
  const reset = useSimulationStore(s => s.reset)

  return (
    <div className="w-full h-full flex flex-col bg-slate-800">
      {/* Üst bar */}
      <header className="flex items-center justify-between px-4 py-2 bg-slate-900 border-b border-slate-700">
        <h1 className="text-lg font-bold text-white tracking-tight">
          Lastik Deposu Simülasyonu
        </h1>
        <TimeControls />
        <div className="flex items-center gap-2">
          <button
            onClick={() => toggleGrid()}
            className={`px-2 py-1 rounded text-xs ${showGrid ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-400'}`}
          >
            Grid
          </button>
          <button
            onClick={() => toggleZones()}
            className={`px-2 py-1 rounded text-xs ${showZones ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-400'}`}
          >
            Bölgeler
          </button>
          <button
            onClick={() => toggleLabels()}
            className={`px-2 py-1 rounded text-xs ${showLabels ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-400'}`}
          >
            Etiketler
          </button>
          <button
            onClick={() => reset()}
            className="px-2 py-1 rounded text-xs bg-red-600/20 text-red-400 hover:bg-red-600/30"
          >
            Sıfırla
          </button>
        </div>
      </header>

      {/* Ana içerik */}
      <div className="flex flex-1 overflow-hidden">
        {/* 3D Sahne */}
        <div className="flex-1 relative">
          <Scene />
        </div>

        {/* Sağ panel */}
        <aside className="w-80 bg-slate-800 border-l border-slate-700 flex flex-col">
          {/* Tab'lar */}
          <div className="flex border-b border-slate-700">
            {PANEL_TABS.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActivePanel(tab.id)}
                className={`flex-1 px-2 py-2 text-xs font-medium transition-colors ${
                  activePanel === tab.id
                    ? 'text-blue-400 border-b-2 border-blue-400 bg-slate-700/30'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Panel içeriği */}
          <div className="flex-1 overflow-y-auto p-3">
            <ActivePanelContent />
          </div>
        </aside>
      </div>
    </div>
  )
}
