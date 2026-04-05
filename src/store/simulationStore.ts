import { create } from 'zustand'
import { SimulationEngine } from '../engine/core/SimulationEngine'
import { Tire } from '../engine/entities/Tire'
import type { WarehouseConfig, DeepPartial } from '../engine/config/WarehouseConfig'
import type { TimeMode } from '../engine/core/Clock'

interface SimulationState {
  engine: SimulationEngine
  isRunning: boolean
  tick: number              // her tick'te artar, React re-render tetikler
  timeMode: TimeMode
  timeScale: number
  simTimeFormatted: string

  // Actions
  start: () => void
  pause: () => void
  toggle: () => void
  step: () => void
  reset: (config?: DeepPartial<WarehouseConfig>) => void
  setTimeMode: (mode: TimeMode) => void
  setTimeScale: (scale: number) => void
  seedDemo: () => void
  notifyTick: () => void    // engine'den çağrılır
}

/** Başlangıçta depoya örnek lastikler ekle */
function seedDemoData(engine: SimulationEngine): void {
  const { warehouse, inventory } = engine
  const tireTypes = engine.config.tireTypes
  if (tireTypes.length === 0 || warehouse.racks.length === 0) return

  // Rafların ~%40'ını rastgele doldur
  const racksToFill = Math.floor(warehouse.racks.length * 0.4)
  for (let i = 0; i < racksToFill; i++) {
    const rack = warehouse.racks[i]
    const tiresForRack = Math.floor(Math.random() * rack.totalCapacity * 0.8) + 1
    for (let j = 0; j < tiresForRack; j++) {
      const typeConfig = tireTypes[Math.floor(Math.random() * tireTypes.length)]
      const tire = new Tire({ typeConfig, receivedAt: Math.random() * 100000 })
      inventory.registerTire(tire)
      inventory.storeTire(tire.id, rack.id)
    }
  }

  // Kamyon varışları artık DockSystem tarafından otomatik yönetiliyor
}

export const useSimulationStore = create<SimulationState>((set, get) => {
  const engine = new SimulationEngine()

  // Engine tick olduğunda store'u güncelle
  engine.events.on('simulation:tick', () => {
    get().notifyTick()
  })

  return {
    engine,
    isRunning: false,
    tick: 0,
    timeMode: engine.config.timeMode,
    timeScale: engine.config.timeScale,
    simTimeFormatted: '00:00:00',

    start: () => {
      get().engine.start()
      set({ isRunning: true })
    },

    pause: () => {
      get().engine.pause()
      set({ isRunning: false })
    },

    toggle: () => {
      const { engine } = get()
      engine.toggle()
      set({ isRunning: !engine.clock.paused })
    },

    step: () => {
      get().engine.step()
    },

    reset: (config) => {
      const { engine } = get()
      engine.reset(config as Partial<WarehouseConfig>)
      set({
        isRunning: false,
        tick: 0,
        simTimeFormatted: '00:00:00',
        timeMode: engine.config.timeMode,
        timeScale: engine.config.timeScale,
      })
    },

    setTimeMode: (mode) => {
      const { engine } = get()
      engine.clock.timeMode = mode
      set({ timeMode: mode })
    },

    setTimeScale: (scale) => {
      const { engine } = get()
      engine.clock.timeScale = scale
      set({ timeScale: scale })
    },

    seedDemo: () => {
      seedDemoData(get().engine)
      set(s => ({ tick: s.tick + 1 }))
    },

    notifyTick: () => {
      const { engine } = get()
      set(state => ({
        tick: state.tick + 1,
        simTimeFormatted: engine.clock.formattedTime,
      }))
    },
  }
})
