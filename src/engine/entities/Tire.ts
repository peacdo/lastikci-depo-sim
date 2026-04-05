import type { TireTypeConfig } from '../config/WarehouseConfig'

export type TireStatus = 'receiving' | 'staging' | 'stored' | 'picking' | 'shipping' | 'shipped'

let tireSeq = 0

export class Tire {
  readonly id: string
  readonly typeConfig: TireTypeConfig
  readonly sku: string
  readonly lotNumber: string
  readonly receivedAt: number  // simülasyon zamanı (ms)

  status: TireStatus = 'receiving'
  rackId: string | null = null
  rackLevel: number | null = null
  orderId: string | null = null

  // Fiziksel konum (3D sahne için)
  x = 0
  y = 0
  z = 0

  constructor(params: {
    typeConfig: TireTypeConfig
    sku?: string
    lotNumber?: string
    receivedAt: number
  }) {
    this.id = `tire-${tireSeq++}`
    this.typeConfig = params.typeConfig
    this.sku = params.sku ?? params.typeConfig.sizeCode
    this.lotNumber = params.lotNumber ?? `LOT-${Date.now().toString(36).toUpperCase()}`
    this.receivedAt = params.receivedAt
  }

  get weightKg(): number { return this.typeConfig.weightKg }
  get category(): string { return this.typeConfig.category }
  get sizeCode(): string { return this.typeConfig.sizeCode }
  get outerDiameterM(): number { return this.typeConfig.outerDiameterM }
  get widthM(): number { return this.typeConfig.widthM }
}

export function resetTireSeq(): void {
  tireSeq = 0
}
