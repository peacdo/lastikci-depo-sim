import type { Warehouse } from '../entities/Warehouse'
import type { EventBus } from '../core/EventBus'
import type { Tire } from '../entities/Tire'

export class InventorySystem {
  /** Tüm lastikler (depodaki + hareket halindeki) */
  readonly allTires: Map<string, Tire> = new Map()

  /** Bir task'a atanmış (reserved) lastikler — pick için ayrılmış */
  private _allocatedTireIds = new Set<string>()

  constructor(
    private warehouse: Warehouse,
    private events: EventBus,
  ) {}

  /** Yeni lastik kaydet (kabul aşamasında) */
  registerTire(tire: Tire): void {
    this.allTires.set(tire.id, tire)
    this.events.emit('tire:received', { tireId: tire.id, dockId: '' })
  }

  /** Lastik rafa yerleştir */
  storeTire(tireId: string, rackId: string, level?: number): boolean {
    const tire = this.allTires.get(tireId)
    const rack = this.warehouse.racks.find(r => r.id === rackId)
    if (!tire || !rack) return false
    const success = rack.addTire(tire, level)
    if (success) {
      this.events.emit('tire:added', { tireId, rackId, level: tire.rackLevel! })
    }
    return success
  }

  /** Lastik raftan çıkar */
  retrieveTire(rackId: string, tireId?: string): Tire | null {
    const rack = this.warehouse.racks.find(r => r.id === rackId)
    if (!rack) return null
    const tire = rack.removeTire(tireId)
    if (tire) {
      tire.status = 'picking'
      this.events.emit('tire:removed', { tireId: tire.id, rackId })
    }
    return tire
  }

  /** SKU'ya göre lastik bul (FIFO: en eski önce, reserved hariç) */
  findTireBySku(sku: string): { tire: Tire; rackId: string } | null {
    for (const rack of this.warehouse.racks) {
      const tires = rack.findTiresBySku(sku)
        .filter(t => !this._allocatedTireIds.has(t.id))
      if (tires.length > 0) {
        tires.sort((a, b) => a.receivedAt - b.receivedAt)
        return { tire: tires[0], rackId: rack.id }
      }
    }
    return null
  }

  /** Lastik'i bir task için ayır (reserve) */
  allocateTire(tireId: string): void {
    this._allocatedTireIds.add(tireId)
  }

  /** Lastik reservation'ını kaldır */
  deallocateTire(tireId: string): void {
    this._allocatedTireIds.delete(tireId)
  }

  /** Toplam stok sayısı */
  get totalStock(): number {
    return this.warehouse.racks.reduce((sum, r) => sum + r.tireCount, 0)
  }

  /** Toplam kapasite */
  get totalCapacity(): number {
    return this.warehouse.racks.reduce((sum, r) => sum + r.totalCapacity, 0)
  }

  /** Genel doluluk oranı */
  get occupancyRate(): number {
    const cap = this.totalCapacity
    return cap === 0 ? 0 : this.totalStock / cap
  }

  /** SKU bazında stok */
  getStockBySku(): Map<string, number> {
    const map = new Map<string, number>()
    for (const rack of this.warehouse.racks) {
      for (const slot of rack.slots) {
        for (const tire of slot.tires) {
          map.set(tire.sku, (map.get(tire.sku) ?? 0) + 1)
        }
      }
    }
    return map
  }

  update(_deltaMs: number, _simTime: number): void {
    // Periyodik işlemler (gelecekte: yaşlanma kontrolü vs.)
  }

  reset(): void {
    this.allTires.clear()
    this._allocatedTireIds.clear()
    this.warehouse.racks.forEach(r => r.clear())
  }
}
