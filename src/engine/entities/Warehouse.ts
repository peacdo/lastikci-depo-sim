import type { WarehouseConfig } from '../config/WarehouseConfig'
import { Rack } from './Rack'
import { Forklift } from './Forklift'
import { Dock } from './Dock'

export interface Zone {
  id: string
  label: string
  x: number      // sol üst köşe x (metre)
  z: number      // sol üst köşe z (metre)
  width: number   // metre
  depth: number   // metre
  color: string   // hex
}

export interface Vec3 {
  x: number
  y: number
  z: number
}

export class Warehouse {
  zones: Zone[] = []
  racks: Rack[] = []
  forklifts: Forklift[] = []
  docks: Dock[] = []
  width = 0
  depth = 0
  height = 0

  constructor(config: WarehouseConfig) {
    this.rebuild(config)
  }

  rebuild(config: WarehouseConfig): void {
    this.width = config.width
    this.depth = config.depth
    this.height = config.height

    this._buildZones(config)
    this._buildRacks(config)
    this._buildForklifts(config)
    this._buildDocks(config)
  }

  private _buildZones(c: WarehouseConfig): void {
    let zOffset = 0

    this.zones = [
      {
        id: 'dock',
        label: 'Yükleme/Boşaltma Rampası',
        x: 0, z: zOffset,
        width: c.width, depth: c.dockDepth,
        color: '#ef4444',
      },
      {
        id: 'receiving',
        label: 'Kabul Alanı',
        x: 0, z: (zOffset += c.dockDepth),
        width: c.width, depth: c.receivingDepth,
        color: '#f59e0b',
      },
      {
        id: 'staging-in',
        label: 'Giriş Hazırlık',
        x: 0, z: (zOffset += c.receivingDepth),
        width: c.width, depth: c.stagingDepth,
        color: '#eab308',
      },
      {
        id: 'storage',
        label: 'Ana Depolama Alanı',
        x: 0, z: (zOffset += c.stagingDepth),
        width: c.width,
        depth: c.depth - c.dockDepth - c.receivingDepth - c.stagingDepth - c.shippingStagingDepth,
        color: '#22c55e',
      },
      {
        id: 'staging-out',
        label: 'Sevkiyat Hazırlık',
        x: 0,
        z: c.depth - c.shippingStagingDepth,
        width: c.width, depth: c.shippingStagingDepth,
        color: '#3b82f6',
      },
    ]
  }

  /**
   * Raf yerleşimi: Fotoğraftaki gibi koridorlar boyunca uzun sıralar.
   *
   * Yapı:
   *   [raf sırası] | koridor | [raf sırası] | koridor | [raf sırası] ...
   *
   * Her raf sırası Z ekseni boyunca uzanır.
   * rackWidthM = tek bir raf modülünün genişliği (X ekseni, lastikler bu yönde dizili)
   * rackDepthM = tek bir raf modülünün derinliği (Z ekseni)
   */
  private _buildRacks(c: WarehouseConfig): void {
    this.racks = []
    const storageZone = this.zones.find(z => z.id === 'storage')!
    const storageStart = storageZone.z
    const storageEnd = storageZone.z + storageZone.depth

    // Raf sırası sayısı = koridor sayısı + 1
    // Örn: 6 koridor -> 7 raf sırası (her koridorun iki yanında birer sıra, paylaşımlı)
    const rowCount = c.aisleCount + 1

    // Toplam genişlik hesabı:
    // rowCount * rackWidthM + aisleCount * aisleWidth = toplam
    // Kenar boşlukları bırak
    const edgeMargin = 2.0 // duvardan mesafe
    const usableWidth = c.width - edgeMargin * 2
    const totalRackWidth = rowCount * c.rackWidthM
    const totalAisleWidth = c.aisleCount * c.aisleWidth
    const scale = usableWidth / (totalRackWidth + totalAisleWidth)
    const effectiveAisleWidth = c.aisleWidth * scale
    const effectiveRackWidth = c.rackWidthM * scale

    // Z ekseni boyunca kaç raf modülü sığar
    const storageDepth = storageEnd - storageStart
    const zMargin = 1.5 // ön-arka boşluk
    const usableDepth = storageDepth - zMargin * 2
    const rackSpacingZ = c.rackDepthM + 0.15 // raflar arası küçük boşluk
    const racksAlongZ = Math.floor(usableDepth / rackSpacingZ)

    let rackId = 0

    for (let rowIdx = 0; rowIdx < rowCount; rowIdx++) {
      // Bu raf sırasının X merkezi
      const rowX = edgeMargin
        + rowIdx * (effectiveRackWidth + effectiveAisleWidth)
        + effectiveRackWidth / 2

      // Koridor etiketi: sol koridorun harfi
      const aisleLabel = rowIdx < c.aisleCount
        ? String.fromCharCode(65 + rowIdx)
        : String.fromCharCode(64 + rowIdx) // son sıra önceki koridora ait

      const sideLabel = rowIdx < c.aisleCount ? 'L' : 'R'

      for (let zIdx = 0; zIdx < racksAlongZ; zIdx++) {
        const rackZ = storageStart + zMargin + zIdx * rackSpacingZ + c.rackDepthM / 2
        const locationCode = `${aisleLabel}-${String(zIdx + 1).padStart(2, '0')}-${sideLabel}`

        this.racks.push(new Rack({
          id: `rack-${rackId++}`,
          locationCode,
          x: rowX,
          z: rackZ,
          widthM: effectiveRackWidth,
          depthM: c.rackDepthM,
          heightM: c.rackHeightM,
          levels: c.rackLevels,
          tiresPerLevel: c.tiresPerRackLevel,
        }))
      }
    }
  }

  private _buildForklifts(c: WarehouseConfig): void {
    this.forklifts = []
    const storageZone = this.zones.find(z => z.id === 'storage')!

    for (let i = 0; i < c.forkliftCount; i++) {
      // Forkliftleri koridorlara dağıt
      const aisleIdx = i % c.aisleCount
      const rowCount = c.aisleCount + 1
      const edgeMargin = 2.0
      const usableWidth = c.width - edgeMargin * 2
      const totalRackWidth = rowCount * c.rackWidthM
      const totalAisleWidth = c.aisleCount * c.aisleWidth
      const scale = usableWidth / (totalRackWidth + totalAisleWidth)
      const effectiveAisleWidth = c.aisleWidth * scale
      const effectiveRackWidth = c.rackWidthM * scale

      // Koridorun X merkezi: raf sırası ile bir sonraki arasında
      const aisleX = edgeMargin
        + (aisleIdx + 1) * effectiveRackWidth
        + aisleIdx * effectiveAisleWidth
        + effectiveAisleWidth / 2

      this.forklifts.push(new Forklift({
        id: `forklift-${i}`,
        type: c.forkliftType,
        x: aisleX,
        z: storageZone.z + storageZone.depth / 2,
        speedMps: c.forkliftSpeedMps,
        capacityKg: c.forkliftCapacityKg,
      }))
    }
  }

  private _buildDocks(c: WarehouseConfig): void {
    this.docks = []
    const dockZone = this.zones.find(z => z.id === 'dock')!
    for (let i = 0; i < c.dockCount; i++) {
      const spacing = c.width / (c.dockCount + 1)
      this.docks.push(new Dock({
        id: `dock-${i}`,
        x: spacing * (i + 1),
        z: dockZone.z + dockZone.depth / 2,
        widthM: 3.5,
      }))
    }
  }

  getRackByLocation(locationCode: string): Rack | undefined {
    return this.racks.find(r => r.locationCode === locationCode)
  }

  getAvailableRacks(): Rack[] {
    return this.racks.filter(r => r.hasSpace())
  }

  findNearestAvailableRack(x: number, z: number): Rack | undefined {
    return this.getAvailableRacks()
      .sort((a, b) => {
        const distA = Math.hypot(a.x - x, a.z - z)
        const distB = Math.hypot(b.x - x, b.z - z)
        return distA - distB
      })[0]
  }
}
