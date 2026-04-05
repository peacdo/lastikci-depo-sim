import type { Warehouse } from '../entities/Warehouse'
import type { EventBus } from '../core/EventBus'
import type { WarehouseConfig } from '../config/WarehouseConfig'
import type { TruckManifestLine } from '../entities/Dock'
import { resetTruckSeq } from '../entities/Dock'
import { Tire } from '../entities/Tire'

export interface TruckRequest {
  type: 'inbound' | 'outbound'
  tireCount: number
  manifest: TruckManifestLine[]
  queuedAt: number
}

export class DockSystem {
  /** Boş dock bekleyen kamyon kuyruğu */
  readonly truckQueue: TruckRequest[] = []

  private _timeSinceLastTruck = 0
  private _nextArrivalMs = 0

  constructor(
    private warehouse: Warehouse,
    private events: EventBus,
    private config: WarehouseConfig,
  ) {
    // İlk kamyon hemen gelsin (5sn içinde)
    this._nextArrivalMs = 5000
  }

  /** Poisson dağılımıyla bir sonraki kamyon varış süresini hesapla */
  private _scheduleNextArrival(): void {
    // orderFrequencyPerMin kullanarak kamyon varış aralığını belirle
    // Her sipariş ~ 1 kamyon. Default: 2/dk = 30sn aralıkla kamyon
    const trucksPerMin = Math.max(this.config.orderFrequencyPerMin, 0.1)
    const meanInterArrivalMs = (60 * 1000) / trucksPerMin
    this._nextArrivalMs = -Math.log(1 - Math.random()) * meanInterArrivalMs
  }

  /** Rastgele bir kamyon manifest'i oluştur */
  private _generateManifest(): { manifest: TruckManifestLine[]; totalTires: number } {
    const types = this.config.tireTypes
    if (types.length === 0) return { manifest: [], totalTires: 0 }

    const lineCount = Math.floor(Math.random() * 2) + 1
    const manifest: TruckManifestLine[] = []
    let totalTires = 0

    for (let i = 0; i < lineCount; i++) {
      const tireType = types[Math.floor(Math.random() * types.length)]
      const qty = Math.floor(Math.random() * 4) + 2 // 2-5 lastik per line
      manifest.push({ sku: tireType.sizeCode, quantity: qty })
      totalTires += qty
    }

    return { manifest, totalTires }
  }

  /** Boş bir dock'a kamyon yanaştır */
  assignTruck(type: 'inbound' | 'outbound', tireCount: number, simTime: number, manifest: TruckManifestLine[] = []): string | null {
    const dock = this.warehouse.docks.find(d => d.isEmpty)
    if (!dock) return null

    const truck = dock.assignTruck(type, tireCount, simTime, manifest)
    this.events.emit('dock:truckArrived', { dockId: dock.id, truckId: truck.id })
    return dock.id
  }

  /** Kamyon tamamlandı, rampa boşalt */
  releaseTruck(dockId: string): void {
    const dock = this.warehouse.docks.find(d => d.id === dockId)
    if (!dock) return
    const truck = dock.releaseTruck()
    if (truck) {
      this.events.emit('dock:truckDeparted', { dockId, truckId: truck.id })
    }
  }

  /** Inbound kamyondan bir lastik indir */
  unloadOneTire(dockId: string, simTime: number): Tire | null {
    const dock = this.warehouse.docks.find(d => d.id === dockId)
    if (!dock?.truck || dock.truck.type !== 'inbound') return null
    if (dock.truck.tiresRemaining <= 0) return null

    // Manifest'ten sırayla lastik tipi seç
    const manifest = dock.truck.manifest
    let selectedSku: string | null = null
    for (const line of manifest) {
      if (line.quantity > 0) {
        selectedSku = line.sku
        line.quantity--
        break
      }
    }
    if (!selectedSku) return null

    const typeConfig = this.config.tireTypes.find(t => t.sizeCode === selectedSku)
    if (!typeConfig) return null

    dock.truck.tiresRemaining--
    const tire = new Tire({ typeConfig, sku: selectedSku, receivedAt: simTime })

    // Kamyon boşaldıysa otomatik gönder
    if (dock.truck.tiresRemaining <= 0) {
      this.releaseTruck(dockId)
    }

    return tire
  }

  /** Outbound kamyona bir lastik yükle */
  loadOneTire(dockId: string, tire: Tire): boolean {
    const dock = this.warehouse.docks.find(d => d.id === dockId)
    if (!dock?.truck || dock.truck.type !== 'outbound') return false

    tire.status = 'shipped'
    dock.truck.tiresRemaining--

    // Kamyon doluysa otomatik gönder
    if (dock.truck.tiresRemaining <= 0) {
      this.releaseTruck(dockId)
    }

    return true
  }

  update(deltaMs: number, simTime: number): void {
    // 1. Kuyruktan bekleyen kamyonları boş dock'lara ata
    this._processQueue(simTime)

    // 2. Yeni kamyon varışı zamanlaması
    this._timeSinceLastTruck += deltaMs
    if (this._timeSinceLastTruck >= this._nextArrivalMs) {
      this._timeSinceLastTruck -= this._nextArrivalMs
      this._spawnTruck(simTime)
      this._scheduleNextArrival()
    }
  }

  private _spawnTruck(simTime: number): void {
    const isInbound = Math.random() < 0.4  // %40 inbound, %60 outbound
    const { manifest, totalTires } = this._generateManifest()
    const type = isInbound ? 'inbound' : 'outbound'

    // Boş dock var mı?
    const dockId = this.assignTruck(type, totalTires, simTime, manifest)
    if (!dockId) {
      // Kuyruğa ekle
      this.truckQueue.push({ type, tireCount: totalTires, manifest, queuedAt: simTime })
    }
  }

  private _processQueue(simTime: number): void {
    let i = 0
    while (i < this.truckQueue.length) {
      const request = this.truckQueue[i]
      const dockId = this.assignTruck(request.type, request.tireCount, simTime, request.manifest)
      if (dockId) {
        this.truckQueue.splice(i, 1)
      } else {
        break // Boş dock yok, durmalıyız
      }
    }
  }

  get availableDockCount(): number {
    return this.warehouse.docks.filter(d => d.isEmpty).length
  }

  get activeDocks(): typeof this.warehouse.docks {
    return this.warehouse.docks.filter(d => !d.isEmpty)
  }

  reset(): void {
    this.warehouse.docks.forEach(d => d.clear())
    this.truckQueue.length = 0
    this._timeSinceLastTruck = 0
    this._scheduleNextArrival()
    resetTruckSeq()
  }
}
