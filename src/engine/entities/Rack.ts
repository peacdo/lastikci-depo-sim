import type { Tire } from './Tire'

export interface RackSlot {
  level: number
  tires: Tire[]
  maxTires: number
}

export class Rack {
  readonly id: string
  readonly locationCode: string
  readonly x: number
  readonly z: number
  readonly widthM: number
  readonly depthM: number
  readonly heightM: number
  readonly levels: number
  readonly tiresPerLevel: number
  readonly slots: RackSlot[]

  constructor(params: {
    id: string
    locationCode: string
    x: number
    z: number
    widthM: number
    depthM: number
    heightM: number
    levels: number
    tiresPerLevel: number
  }) {
    this.id = params.id
    this.locationCode = params.locationCode
    this.x = params.x
    this.z = params.z
    this.widthM = params.widthM
    this.depthM = params.depthM
    this.heightM = params.heightM
    this.levels = params.levels
    this.tiresPerLevel = params.tiresPerLevel

    this.slots = Array.from({ length: params.levels }, (_, i) => ({
      level: i,
      tires: [],
      maxTires: params.tiresPerLevel,
    }))
  }

  /** Toplam lastik sayısı */
  get tireCount(): number {
    return this.slots.reduce((sum, s) => sum + s.tires.length, 0)
  }

  /** Toplam kapasite */
  get totalCapacity(): number {
    return this.levels * this.tiresPerLevel
  }

  /** Doluluk oranı (0-1) */
  get occupancy(): number {
    return this.tireCount / this.totalCapacity
  }

  /** Boş yer var mı? */
  hasSpace(): boolean {
    return this.tireCount < this.totalCapacity
  }

  /** İlk boş seviyeyi bul */
  findAvailableLevel(): number | null {
    for (const slot of this.slots) {
      if (slot.tires.length < slot.maxTires) return slot.level
    }
    return null
  }

  /** Lastik ekle */
  addTire(tire: Tire, level?: number): boolean {
    const targetLevel = level ?? this.findAvailableLevel()
    if (targetLevel === null) return false
    const slot = this.slots[targetLevel]
    if (!slot || slot.tires.length >= slot.maxTires) return false
    slot.tires.push(tire)
    tire.rackId = this.id
    tire.rackLevel = targetLevel
    tire.status = 'stored'
    // Fiziksel konum ayarla
    tire.x = this.x
    tire.y = targetLevel * this.heightM + 0.3
    tire.z = this.z
    return true
  }

  /** Lastik çıkar (FIFO: en eski lastik önce) */
  removeTire(tireId?: string): Tire | null {
    for (const slot of this.slots) {
      if (tireId) {
        const idx = slot.tires.findIndex(t => t.id === tireId)
        if (idx >= 0) return slot.tires.splice(idx, 1)[0]
      } else {
        // FIFO: ilk eklenen (receivedAt en düşük) lastiği çıkar
        if (slot.tires.length > 0) {
          slot.tires.sort((a, b) => a.receivedAt - b.receivedAt)
          return slot.tires.shift()!
        }
      }
    }
    return null
  }

  /** Belirli bir SKU'ya ait lastikleri bul */
  findTiresBySku(sku: string): Tire[] {
    return this.slots.flatMap(s => s.tires.filter(t => t.sku === sku))
  }

  /** Tüm lastikleri temizle */
  clear(): void {
    this.slots.forEach(s => { s.tires = [] })
  }
}
