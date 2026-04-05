import type { Warehouse } from '../entities/Warehouse'
import type { EventBus } from '../core/EventBus'
import type { Forklift } from '../entities/Forklift'
import { Pathfinder } from './Pathfinder'

/** Çarpışma önleme eşiği (metre) */
const COLLISION_THRESHOLD = 2.0

export class MovementSystem {
  private pathfinder: Pathfinder

  constructor(
    private warehouse: Warehouse,
    private events: EventBus,
  ) {
    this.pathfinder = new Pathfinder(warehouse)
  }

  update(deltaMs: number): void {
    const movingForklifts = this.warehouse.forklifts.filter(
      f => f.status === 'moving' && f.path,
    )

    // Hangi forkliftlerin bu tick'te beklemesi gerektiğini belirle
    const shouldWait = new Set<string>()
    for (let i = 0; i < movingForklifts.length; i++) {
      for (let j = i + 1; j < movingForklifts.length; j++) {
        const a = movingForklifts[i]
        const b = movingForklifts[j]
        if (this._willCollide(a, b)) {
          // Görev önceliği düşük olan (veya id'si büyük olan) beklesin
          const waitingForklift = (a.currentTaskId ?? '') < (b.currentTaskId ?? '') ? b : a
          shouldWait.add(waitingForklift.id)
        }
      }
    }

    for (const forklift of this.warehouse.forklifts) {
      if (forklift.status === 'moving' && forklift.path) {
        // Çarpışma riski varsa bu tick'te hareket etme
        if (shouldWait.has(forklift.id)) continue

        const arrived = forklift.moveToward(deltaMs)
        this.events.emit('forklift:moved', {
          forkliftId: forklift.id,
          x: forklift.x,
          z: forklift.z,
        })
        if (arrived) {
          forklift.status = 'idle'
          forklift.path = null
          if (forklift.currentTaskId) {
            this.events.emit('forklift:taskCompleted', {
              forkliftId: forklift.id,
              taskId: forklift.currentTaskId,
            })
          }
        }
      }
    }
  }

  /** İki forklift çarpışacak mı? (mesafe eşiği kontrolü) */
  private _willCollide(a: Forklift, b: Forklift): boolean {
    const dist = Math.hypot(a.x - b.x, a.z - b.z)
    return dist < COLLISION_THRESHOLD
  }

  /** A* pathfinding ile rota planla */
  planPath(forkliftId: string, targetX: number, targetZ: number): void {
    const forklift = this.warehouse.forklifts.find(f => f.id === forkliftId)
    if (!forklift) return

    const waypoints = this.pathfinder.findPath(forklift.x, forklift.z, targetX, targetZ)
    if (waypoints.length > 0) {
      forklift.setPath(waypoints)
    }
  }

  /** Forklifti doğrudan hedefe yönlendir */
  moveTo(forkliftId: string, x: number, z: number): void {
    this.planPath(forkliftId, x, z)
  }

  reset(): void {
    for (const forklift of this.warehouse.forklifts) {
      forklift.clearTask()
    }
    this.pathfinder.rebuild()
  }
}
