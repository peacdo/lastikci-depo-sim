import type { Warehouse } from '../entities/Warehouse'
import type { EventBus } from '../core/EventBus'

export interface SimMetrics {
  // Throughput (lastik/saat) — son 5 dk rolling window
  throughputInbound: number
  throughputOutbound: number

  // Ortalama süre (saniye)
  avgPutAwayTimeSec: number
  avgPickTimeSec: number
  avgOrderCycleTimeSec: number

  // Kullanım oranları (0-1)
  forkliftUtilization: number
  dockUtilization: number

  // Kuyruk
  truckQueueLength: number

  // Toplam sayaçlar
  totalTiresReceived: number
  totalTiresShipped: number
  totalOrdersCompleted: number
}

/** Rolling window süresi (ms) */
const WINDOW_MS = 5 * 60 * 1000 // 5 dakika

interface TimestampedEvent {
  time: number
}

export class MetricsSystem {
  // Rolling window event kayıtları
  private _inboundEvents: TimestampedEvent[] = []
  private _outboundEvents: TimestampedEvent[] = []

  // Süre ölçümleri (son N değer ortalaması)
  private _putAwayTimes: number[] = []
  private _pickTimes: number[] = []
  private _orderCycleTimes: number[] = []

  // Forklift aktif süre takibi
  private _forkliftActiveMs = 0
  private _forkliftTotalMs = 0

  // Dock aktif süre takibi
  private _dockActiveMs = 0
  private _dockTotalMs = 0

  // Toplam sayaçlar
  private _totalTiresReceived = 0
  private _totalTiresShipped = 0
  private _totalOrdersCompleted = 0

  // Task başlangı�� zamanları (taskId → simTime)
  private _taskStartTimes = new Map<string, number>()

  // Order başlangıç zamanları (orderId → simTime)
  private _orderStartTimes = new Map<string, number>()

  constructor(
    private warehouse: Warehouse,
    private events: EventBus,
  ) {
    this._wireEvents()
  }

  private _wireEvents(): void {
    this.events.on('tire:received', () => {
      this._totalTiresReceived++
    })

    this.events.on('task:assigned', ({ taskId }) => {
      this._taskStartTimes.set(taskId, Date.now()) // placeholder, simTime ayrıca geçilecek
    })

    this.events.on('order:created', ({ orderId }) => {
      this._orderStartTimes.set(orderId, Date.now())
    })
  }

  /** Her tick'te çağrılır — kullanım oranlarını güncelle */
  update(deltaMs: number, simTime: number): void {
    // Forklift kullanım oranı
    const totalForklifts = this.warehouse.forklifts.length
    if (totalForklifts > 0) {
      const activeForklifts = this.warehouse.forklifts.filter(f => !f.isIdle).length
      this._forkliftActiveMs += activeForklifts * deltaMs
      this._forkliftTotalMs += totalForklifts * deltaMs
    }

    // Dock kullanım oranı
    const totalDocks = this.warehouse.docks.length
    if (totalDocks > 0) {
      const activeDocks = this.warehouse.docks.filter(d => !d.isEmpty).length
      this._dockActiveMs += activeDocks * deltaMs
      this._dockTotalMs += totalDocks * deltaMs
    }

    // Eski rolling window event'lerini temizle
    const cutoff = simTime - WINDOW_MS
    this._inboundEvents = this._inboundEvents.filter(e => e.time > cutoff)
    this._outboundEvents = this._outboundEvents.filter(e => e.time > cutoff)
  }

  /** Inbound lastik kaydı (put-away tamamlandığında) */
  recordInbound(simTime: number): void {
    this._inboundEvents.push({ time: simTime })
  }

  /** Outbound lastik kaydı (pick tamamlandığında) */
  recordOutbound(simTime: number): void {
    this._outboundEvents.push({ time: simTime })
    this._totalTiresShipped++
  }

  /** Task süresi kaydet */
  recordTaskDuration(taskId: string, type: 'put-away' | 'pick', durationMs: number): void {
    this._taskStartTimes.delete(taskId)
    const arr = type === 'put-away' ? this._putAwayTimes : this._pickTimes
    arr.push(durationMs)
    // Son 50 kayıt tut
    if (arr.length > 50) arr.shift()
  }

  /** Order süresi kaydet */
  recordOrderComplete(orderId: string, durationMs: number): void {
    this._orderStartTimes.delete(orderId)
    this._orderCycleTimes.push(durationMs)
    this._totalOrdersCompleted++
    if (this._orderCycleTimes.length > 50) this._orderCycleTimes.shift()
  }

  /** Mevcut metrikleri hesapla */
  getMetrics(): SimMetrics {
    // Throughput: rolling window'daki event sayısı → saat başına
    const windowHours = WINDOW_MS / (3600 * 1000)
    const throughputInbound = this._inboundEvents.length / windowHours
    const throughputOutbound = this._outboundEvents.length / windowHours

    return {
      throughputInbound: Math.round(throughputInbound * 10) / 10,
      throughputOutbound: Math.round(throughputOutbound * 10) / 10,
      avgPutAwayTimeSec: this._avg(this._putAwayTimes) / 1000,
      avgPickTimeSec: this._avg(this._pickTimes) / 1000,
      avgOrderCycleTimeSec: this._avg(this._orderCycleTimes) / 1000,
      forkliftUtilization: this._forkliftTotalMs > 0
        ? this._forkliftActiveMs / this._forkliftTotalMs
        : 0,
      dockUtilization: this._dockTotalMs > 0
        ? this._dockActiveMs / this._dockTotalMs
        : 0,
      truckQueueLength: 0, // DockSystem'den alınacak
      totalTiresReceived: this._totalTiresReceived,
      totalTiresShipped: this._totalTiresShipped,
      totalOrdersCompleted: this._totalOrdersCompleted,
    }
  }

  private _avg(arr: number[]): number {
    if (arr.length === 0) return 0
    return arr.reduce((a, b) => a + b, 0) / arr.length
  }

  reset(): void {
    this._inboundEvents = []
    this._outboundEvents = []
    this._putAwayTimes = []
    this._pickTimes = []
    this._orderCycleTimes = []
    this._forkliftActiveMs = 0
    this._forkliftTotalMs = 0
    this._dockActiveMs = 0
    this._dockTotalMs = 0
    this._totalTiresReceived = 0
    this._totalTiresShipped = 0
    this._totalOrdersCompleted = 0
    this._taskStartTimes.clear()
    this._orderStartTimes.clear()
  }
}
