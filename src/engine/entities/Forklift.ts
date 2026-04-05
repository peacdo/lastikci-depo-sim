import type { Tire } from './Tire'

export type ForkliftStatus = 'idle' | 'moving' | 'loading' | 'unloading' | 'charging'

export interface ForkliftPath {
  waypoints: { x: number; z: number }[]
  currentIndex: number
}

export class Forklift {
  readonly id: string
  readonly type: 'counterbalanced' | 'reach' | 'vna'
  readonly speedMps: number
  readonly capacityKg: number

  x: number
  z: number
  rotation: number = 0   // radyan

  status: ForkliftStatus = 'idle'
  carriedTires: Tire[] = []
  currentTaskId: string | null = null
  path: ForkliftPath | null = null

  // Animasyon
  targetX: number
  targetZ: number

  constructor(params: {
    id: string
    type: 'counterbalanced' | 'reach' | 'vna'
    x: number
    z: number
    speedMps: number
    capacityKg: number
  }) {
    this.id = params.id
    this.type = params.type
    this.x = params.x
    this.z = params.z
    this.targetX = params.x
    this.targetZ = params.z
    this.speedMps = params.speedMps
    this.capacityKg = params.capacityKg
  }

  get isIdle(): boolean { return this.status === 'idle' }
  get isLoaded(): boolean { return this.carriedTires.length > 0 }

  get currentWeight(): number {
    return this.carriedTires.reduce((sum, t) => sum + t.weightKg, 0)
  }

  canCarry(tire: Tire): boolean {
    return this.currentWeight + tire.weightKg <= this.capacityKg
  }

  pickup(tire: Tire): boolean {
    if (!this.canCarry(tire)) return false
    this.carriedTires.push(tire)
    return true
  }

  dropAll(): Tire[] {
    const tires = [...this.carriedTires]
    this.carriedTires = []
    return tires
  }

  /** Bir sonraki waypoint'e doğru hareket et (birden fazla waypoint geçebilir) */
  moveToward(deltaMs: number): boolean {
    if (!this.path || this.path.currentIndex >= this.path.waypoints.length) {
      this.status = 'idle'
      return true // hedefe ulaştı
    }

    let remaining = this.speedMps * (deltaMs / 1000)

    while (remaining > 0 && this.path.currentIndex < this.path.waypoints.length) {
      const wp = this.path.waypoints[this.path.currentIndex]
      const dx = wp.x - this.x
      const dz = wp.z - this.z
      const dist = Math.hypot(dx, dz)

      if (dist <= remaining) {
        // Bu waypoint'e ulaştık, kalan mesafeyle devam et
        this.x = wp.x
        this.z = wp.z
        remaining -= dist
        this.rotation = Math.atan2(dx, dz)
        this.path.currentIndex++
      } else {
        // Waypoint'e ulaşamadık, araya yerleş
        const ratio = remaining / dist
        this.x += dx * ratio
        this.z += dz * ratio
        this.rotation = Math.atan2(dx, dz)
        remaining = 0
      }
    }

    return this.path.currentIndex >= this.path.waypoints.length
  }

  setPath(waypoints: { x: number; z: number }[]): void {
    this.path = { waypoints, currentIndex: 0 }
    this.status = 'moving'
  }

  clearTask(): void {
    this.currentTaskId = null
    this.path = null
    this.status = 'idle'
  }
}
