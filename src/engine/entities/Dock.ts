export type DockStatus = 'empty' | 'truck-waiting' | 'loading' | 'unloading'

export interface TruckManifestLine {
  sku: string
  quantity: number
}

export interface TruckInfo {
  id: string
  type: 'inbound' | 'outbound'
  tireCount: number
  tiresRemaining: number
  arrivalTime: number
  manifest: TruckManifestLine[]
}

let truckSeq = 0

export class Dock {
  readonly id: string
  readonly x: number
  readonly z: number
  readonly widthM: number

  status: DockStatus = 'empty'
  truck: TruckInfo | null = null

  constructor(params: {
    id: string
    x: number
    z: number
    widthM: number
  }) {
    this.id = params.id
    this.x = params.x
    this.z = params.z
    this.widthM = params.widthM
  }

  get isEmpty(): boolean { return this.status === 'empty' }
  get hasTruck(): boolean { return this.truck !== null }

  assignTruck(type: 'inbound' | 'outbound', tireCount: number, simTime: number, manifest: TruckManifestLine[] = []): TruckInfo {
    const truck: TruckInfo = {
      id: `truck-${truckSeq++}`,
      type,
      tireCount,
      tiresRemaining: tireCount,
      arrivalTime: simTime,
      manifest,
    }
    this.truck = truck
    this.status = type === 'inbound' ? 'unloading' : 'loading'
    return truck
  }

  releaseTruck(): TruckInfo | null {
    const truck = this.truck
    this.truck = null
    this.status = 'empty'
    return truck
  }

  clear(): void {
    this.truck = null
    this.status = 'empty'
  }
}

export function resetTruckSeq(): void {
  truckSeq = 0
}
