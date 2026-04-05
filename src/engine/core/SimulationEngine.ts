import { Clock } from './Clock'
import { EventBus } from './EventBus'
import type { WarehouseConfig } from '../config/WarehouseConfig'
import { DEFAULT_CONFIG } from '../config/defaults'
import { Warehouse } from '../entities/Warehouse'
import { InventorySystem } from '../systems/InventorySystem'
import { TaskSystem } from '../systems/TaskSystem'
import { MovementSystem } from '../systems/MovementSystem'
import { OrderSystem } from '../systems/OrderSystem'
import { DockSystem } from '../systems/DockSystem'
import { MetricsSystem } from '../systems/MetricsSystem'

export class SimulationEngine {
  readonly clock: Clock
  readonly events: EventBus
  readonly warehouse: Warehouse
  readonly inventory: InventorySystem
  readonly tasks: TaskSystem
  readonly movement: MovementSystem
  readonly orders: OrderSystem
  readonly docks: DockSystem
  readonly metrics: MetricsSystem

  private _animFrameId: number | null = null
  private _config: WarehouseConfig

  constructor(config: Partial<WarehouseConfig> = {}) {
    this._config = { ...DEFAULT_CONFIG, ...config }
    this.clock = new Clock(this._config.timeMode, this._config.timeScale)
    this.events = new EventBus()
    this.warehouse = new Warehouse(this._config)

    // Sistem oluşturma sırası: bağımlılıkları önce
    this.inventory = new InventorySystem(this.warehouse, this.events)
    this.movement = new MovementSystem(this.warehouse, this.events)
    this.docks = new DockSystem(this.warehouse, this.events, this._config)
    this.orders = new OrderSystem(this.warehouse, this.events, this._config)
    this.tasks = new TaskSystem(this.warehouse, this.events, this.inventory, this.movement, this.docks)
    this.metrics = new MetricsSystem(this.warehouse, this.events)

    this._wireEvents()
  }

  /** Sistemler arası event bağlantılarını kur */
  private _wireEvents(): void {
    // Kamyon geldiğinde → sipariş oluştur → görevler oluştur
    this.events.on('dock:truckArrived', ({ dockId, truckId: _ }) => {
      const dock = this.warehouse.docks.find(d => d.id === dockId)
      if (!dock?.truck) return
      const simTime = this.clock.totalSimTimeMs

      if (dock.truck.type === 'inbound') {
        // Inbound: sipariş oluştur, put-away görevleri oluştur
        const order = this.orders.createInboundOrderForTruck(dockId, dock.truck, simTime)
        this.tasks.generateTasksForOrder(order, simTime)
        this.orders.markAsPicking(order.id)
      } else {
        // Outbound: stoktan sipariş oluştur, pick görevleri oluştur
        const order = this.orders.createOutboundOrder(
          dock.truck.manifest.map(m => ({ sku: m.sku, quantity: m.quantity })),
          dockId,
          simTime,
        )
        const tasks = this.tasks.generateTasksForOrder(order, simTime)
        if (tasks.length > 0) {
          this.orders.markAsPicking(order.id)
        }
      }
    })

    // Görev tamamlandığında → metrik kaydet, sipariş durumunu kontrol et
    this.events.on('task:completed', ({ taskId }) => {
      const task = this.tasks.tasks.get(taskId)
      if (!task) return
      const simTime = this.clock.totalSimTimeMs

      // Metrik: task süresi
      const durationMs = simTime - task.createdAt
      if (task.type === 'put-away') {
        this.metrics.recordInbound(simTime)
        this.metrics.recordTaskDuration(taskId, 'put-away', durationMs)
      } else if (task.type === 'pick') {
        this.metrics.recordOutbound(simTime)
        this.metrics.recordTaskDuration(taskId, 'pick', durationMs)
      }

      if (!task.orderId) return
      const order = this.orders.orders.get(task.orderId)
      if (!order) return

      // Bu siparişe ait tüm görevler tamamlandı mı?
      const orderTasks = [...this.tasks.tasks.values()].filter(t => t.orderId === order.id)
      const allDone = orderTasks.every(t => t.status === 'completed')

      if (allDone) {
        const orderDuration = simTime - order.createdAt
        this.metrics.recordOrderComplete(order.id, orderDuration)
        this.orders.completeOrder(order.id, simTime)
      }
    })
  }

  get config(): WarehouseConfig { return this._config }

  start(): void {
    this.clock.start()
    this.events.emit('simulation:resumed', {})
    if (this.clock.timeMode === 'realtime') {
      this._loop()
    }
  }

  pause(): void {
    this.clock.pause()
    this.events.emit('simulation:paused', {})
    if (this._animFrameId !== null) {
      cancelAnimationFrame(this._animFrameId)
      this._animFrameId = null
    }
  }

  toggle(): void {
    if (this.clock.paused) this.start()
    else this.pause()
  }

  /** Step mode: bir adım ilerlet */
  step(stepMs = 1000): void {
    const delta = this.clock.tickStep(stepMs)
    this._update(delta)
  }

  /** Event mode: belirli bir süre ilerlet */
  advanceByEvent(deltaMs: number): void {
    const delta = this.clock.tickEvent(deltaMs)
    this._update(delta)
  }

  reset(newConfig?: Partial<WarehouseConfig>): void {
    this.pause()
    if (newConfig) {
      this._config = { ...DEFAULT_CONFIG, ...newConfig }
    }
    this.clock.reset()
    this.clock.timeMode = this._config.timeMode
    this.clock.timeScale = this._config.timeScale
    this.warehouse.rebuild(this._config)
    this.inventory.reset()
    this.tasks.reset()
    this.movement.reset()
    this.orders.reset()
    this.docks.reset()
    this.metrics.reset()
    this.events.emit('simulation:reset', {})
  }

  private _loop = (): void => {
    const delta = this.clock.tickRealtime()
    if (delta > 0) {
      this._update(delta)
    }
    this._animFrameId = requestAnimationFrame(this._loop)
  }

  private _update(deltaMs: number): void {
    const simTime = this.clock.totalSimTimeMs
    this.docks.update(deltaMs, simTime)
    this.orders.update(deltaMs, simTime)
    this.tasks.update(deltaMs, simTime)
    this.movement.update(deltaMs)
    this.inventory.update(deltaMs, simTime)
    this.metrics.update(deltaMs, simTime)
    this.events.emit('simulation:tick', {
      deltaMs,
      totalMs: simTime,
    })
  }

  dispose(): void {
    this.pause()
    this.events.clear()
  }
}
