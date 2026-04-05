import type { Warehouse } from '../entities/Warehouse'
import type { EventBus } from '../core/EventBus'
import type { InventorySystem } from './InventorySystem'
import type { MovementSystem } from './MovementSystem'
import type { DockSystem } from './DockSystem'
import type { Order } from '../entities/Order'

export type SimTaskType = 'put-away' | 'pick' | 'count' | 'relocate'
export type SimTaskStatus = 'pending' | 'assigned' | 'in-progress' | 'completed'
export type SimTaskPhase = 'go-to-source' | 'pickup' | 'go-to-target' | 'dropoff' | 'done'

/** Yükleme/boşaltma bekleme süreleri (ms sim time) */
const PICKUP_DURATION_MS = 5_000
const DROPOFF_DURATION_MS = 5_000

export interface SimTask {
  id: string
  type: SimTaskType
  status: SimTaskStatus
  phase: SimTaskPhase
  phaseTimer: number
  assignedForkliftId: string | null
  // Kaynak ve hedef
  sourceDockId?: string
  sourceRackId?: string
  targetRackId?: string
  targetDockId?: string
  // ��lgili lastik/sipariş
  tireId?: string
  tireIds: string[]
  orderId?: string
  sku?: string
  quantity: number
  completedCount: number
  createdAt: number
}

let taskSeq = 0

export class TaskSystem {
  readonly tasks: Map<string, SimTask> = new Map()
  readonly pendingQueue: SimTask[] = []

  constructor(
    private warehouse: Warehouse,
    private events: EventBus,
    private inventory: InventorySystem,
    private movement: MovementSystem,
    private docks: DockSystem,
  ) {}

  createTask(params: Omit<SimTask, 'id' | 'status' | 'assignedForkliftId' | 'completedCount' | 'phase' | 'phaseTimer' | 'tireIds'>): SimTask {
    const task: SimTask = {
      ...params,
      id: `task-${taskSeq++}`,
      status: 'pending',
      phase: 'go-to-source',
      phaseTimer: 0,
      assignedForkliftId: null,
      completedCount: 0,
      tireIds: [],
    }
    this.tasks.set(task.id, task)
    this.pendingQueue.push(task)
    this.events.emit('task:created', { taskId: task.id, type: task.type })
    return task
  }

  /** Siparişten görevler oluştur */
  generateTasksForOrder(order: Order, simTime: number): SimTask[] {
    const tasks: SimTask[] = []

    if (order.type === 'inbound') {
      // Her satır için put-away görevleri
      // Raf kapasitesini takip et: kaç lastik bu batch'te bu rafa atandı
      const rackPendingCount = new Map<string, number>()

      for (const line of order.lines) {
        for (let i = 0; i < line.quantity; i++) {
          const dock = this.warehouse.docks.find(d => d.id === order.assignedDockId)
          const dockX = dock?.x ?? this.warehouse.width / 2
          const dockZ = dock?.z ?? 0

          // Mevcut kapasite + bu batch'te atananları dikkate al
          const targetRack = this.warehouse.getAvailableRacks()
            .filter(r => {
              const pending = rackPendingCount.get(r.id) ?? 0
              return (r.totalCapacity - r.tireCount - pending) > 0
            })
            .sort((a, b) => {
              const distA = Math.hypot(a.x - dockX, a.z - dockZ)
              const distB = Math.hypot(b.x - dockX, b.z - dockZ)
              return distA - distB
            })[0]

          if (!targetRack) continue

          rackPendingCount.set(targetRack.id, (rackPendingCount.get(targetRack.id) ?? 0) + 1)

          const task = this.createTask({
            type: 'put-away',
            sourceDockId: order.assignedDockId ?? undefined,
            targetRackId: targetRack.id,
            orderId: order.id,
            sku: line.sku,
            quantity: 1,
            createdAt: simTime,
          })
          tasks.push(task)
        }
      }
    } else {
      // Outbound: her satır için pick görevleri
      for (const line of order.lines) {
        for (let i = 0; i < line.quantity; i++) {
          const found = this.inventory.findTireBySku(line.sku)
          if (!found) continue

          // Lastik'i ayır (başka task'a atanmasın)
          this.inventory.allocateTire(found.tire.id)

          const task = this.createTask({
            type: 'pick',
            sourceRackId: found.rackId,
            tireId: found.tire.id,
            targetDockId: order.assignedDockId ?? undefined,
            orderId: order.id,
            sku: line.sku,
            quantity: 1,
            createdAt: simTime,
          })
          tasks.push(task)
        }
      }
    }

    return tasks
  }

  /** Bekleyen görevi uygun forklifte ata */
  assignToForklift(taskId: string, forkliftId: string): boolean {
    const task = this.tasks.get(taskId)
    if (!task || task.status !== 'pending') return false

    const forklift = this.warehouse.forklifts.find(f => f.id === forkliftId)
    if (!forklift || !forklift.isIdle) return false

    task.status = 'assigned'
    task.assignedForkliftId = forkliftId
    forklift.currentTaskId = taskId
    this.events.emit('task:assigned', { taskId, forkliftId })

    // Pending kuyruğundan kaldır
    const idx = this.pendingQueue.indexOf(task)
    if (idx >= 0) this.pendingQueue.splice(idx, 1)

    // Forklifti kaynağa yönlendir
    const sourcePos = this._getSourcePosition(task)
    if (sourcePos) {
      this.movement.planPath(forkliftId, sourcePos.x, sourcePos.z)
    }

    return true
  }

  completeTask(taskId: string): void {
    const task = this.tasks.get(taskId)
    if (!task) return
    task.status = 'completed'
    task.phase = 'done'
    if (task.assignedForkliftId) {
      const forklift = this.warehouse.forklifts.find(f => f.id === task.assignedForkliftId)
      if (forklift) forklift.clearTask()
    }
    this.events.emit('task:completed', { taskId })
  }

  update(deltaMs: number, simTime: number): void {
    // 1. Aktif görevlerin phase state machine'ini ilerlet
    for (const task of this.tasks.values()) {
      if (task.status === 'assigned' || task.status === 'in-progress') {
        this._advanceTaskPhase(task, deltaMs, simTime)
      }
    }

    // 2. Bekleyen görevleri boş forkliftlere ata
    for (const task of [...this.pendingQueue]) {
      const idleForklift = this._findBestForklift(task)
      if (!idleForklift) break
      this.assignToForklift(task.id, idleForklift.id)
    }
  }

  private _advanceTaskPhase(task: SimTask, deltaMs: number, simTime: number): void {
    const forklift = this.warehouse.forklifts.find(f => f.id === task.assignedForkliftId)
    if (!forklift) return

    switch (task.phase) {
      case 'go-to-source': {
        // Forklift kaynağa ulaştı mı?
        if (forklift.status === 'idle' && !forklift.path) {
          task.phase = 'pickup'
          task.phaseTimer = PICKUP_DURATION_MS
          task.status = 'in-progress'
          forklift.status = 'loading'
        }
        break
      }

      case 'pickup': {
        task.phaseTimer -= deltaMs
        if (task.phaseTimer <= 0) {
          // Lastik al
          if (task.type === 'put-away' && task.sourceDockId) {
            const tire = this.docks.unloadOneTire(task.sourceDockId, simTime)
            if (tire) {
              this.inventory.registerTire(tire)
              forklift.pickup(tire)
              task.tireIds.push(tire.id)
            }
          } else if (task.type === 'pick' && task.sourceRackId) {
            const tire = this.inventory.retrieveTire(task.sourceRackId, task.tireId)
            if (tire) {
              this.inventory.deallocateTire(tire.id)
              forklift.pickup(tire)
              task.tireIds.push(tire.id)
            }
          }

          // Hedefe yönlendir
          task.phase = 'go-to-target'
          forklift.status = 'moving'
          const targetPos = this._getTargetPosition(task)
          if (targetPos) {
            this.movement.planPath(forklift.id, targetPos.x, targetPos.z)
          }
        }
        break
      }

      case 'go-to-target': {
        // Forklift hedefe ulaştı mı?
        if (forklift.status === 'idle' && !forklift.path) {
          task.phase = 'dropoff'
          task.phaseTimer = DROPOFF_DURATION_MS
          forklift.status = 'unloading'
        }
        break
      }

      case 'dropoff': {
        task.phaseTimer -= deltaMs
        if (task.phaseTimer <= 0) {
          // Lastik bırak
          const tires = forklift.dropAll()
          if (task.type === 'put-away' && task.targetRackId) {
            for (const tire of tires) {
              this.inventory.storeTire(tire.id, task.targetRackId)
            }
          } else if (task.type === 'pick' && task.targetDockId) {
            for (const tire of tires) {
              this.docks.loadOneTire(task.targetDockId, tire)
            }
            // Order line picked count güncelle
            if (task.orderId) {
              this._updateOrderPickedCount(task)
            }
          }

          task.completedCount = task.quantity
          this.completeTask(task.id)
        }
        break
      }
    }
  }

  /** Order'ın pickedCount'unu güncelle */
  private _updateOrderPickedCount(task: SimTask): void {
    // Bu event üzerinden SimulationEngine'de handle edilecek
    // Burada sadece task tamamlandı sinyali gönderiyoruz
  }

  /** Task'ın kaynak konumunu hesapla */
  private _getSourcePosition(task: SimTask): { x: number; z: number } | null {
    if (task.sourceDockId) {
      const dock = this.warehouse.docks.find(d => d.id === task.sourceDockId)
      return dock ? { x: dock.x, z: dock.z } : null
    }
    if (task.sourceRackId) {
      const rack = this.warehouse.racks.find(r => r.id === task.sourceRackId)
      return rack ? { x: rack.x, z: rack.z } : null
    }
    return null
  }

  /** Task'ın hedef konumunu hesapla */
  private _getTargetPosition(task: SimTask): { x: number; z: number } | null {
    if (task.targetDockId) {
      const dock = this.warehouse.docks.find(d => d.id === task.targetDockId)
      return dock ? { x: dock.x, z: dock.z } : null
    }
    if (task.targetRackId) {
      const rack = this.warehouse.racks.find(r => r.id === task.targetRackId)
      return rack ? { x: rack.x, z: rack.z } : null
    }
    return null
  }

  /** Task source'a en yakın idle forklifti bul */
  private _findBestForklift(task: SimTask): typeof this.warehouse.forklifts[number] | undefined {
    const sourcePos = this._getSourcePosition(task)
    if (!sourcePos) {
      return this.warehouse.forklifts.find(f => f.isIdle)
    }

    return this.warehouse.forklifts
      .filter(f => f.isIdle)
      .sort((a, b) => {
        const distA = Math.hypot(a.x - sourcePos.x, a.z - sourcePos.z)
        const distB = Math.hypot(b.x - sourcePos.x, b.z - sourcePos.z)
        return distA - distB
      })[0]
  }

  get pendingCount(): number { return this.pendingQueue.length }
  get activeCount(): number {
    return [...this.tasks.values()].filter(t => t.status === 'assigned' || t.status === 'in-progress').length
  }
  get completedCount(): number {
    return [...this.tasks.values()].filter(t => t.status === 'completed').length
  }

  reset(): void {
    this.tasks.clear()
    this.pendingQueue.length = 0
    taskSeq = 0
  }
}
