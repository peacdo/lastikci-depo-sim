export interface TireTypeConfig {
  id: string
  label: string
  category: 'passenger' | 'suv' | 'commercial'
  sizeCode: string       // e.g. "P225/70R16"
  weightKg: number
  outerDiameterM: number // metre
  widthM: number         // metre
}

export interface WarehouseConfig {
  // Depo boyutları (metre)
  width: number
  depth: number
  height: number

  // Bölge derinlikleri (metre)
  dockDepth: number
  receivingDepth: number
  stagingDepth: number
  shippingStagingDepth: number

  // Raf konfigürasyonu
  aisleCount: number
  aisleWidth: number            // metre
  racksPerAisle: number         // koridor başına (her iki tarafta toplam)
  rackType: 'selective' | 'double-deep' | 'flow'
  rackLevels: number            // istifleme katı (1-5)
  rackWidthM: number            // sepet genişliği (metre)
  rackDepthM: number            // sepet derinliği (metre)
  rackHeightM: number           // sepet yüksekliği (metre)
  tiresPerRackLevel: number     // her sepet katında max lastik

  // Ekipman
  forkliftCount: number
  forkliftType: 'counterbalanced' | 'reach' | 'vna'
  forkliftSpeedMps: number      // metre/saniye
  forkliftCapacityKg: number
  dockCount: number

  // Lastik tipleri
  tireTypes: TireTypeConfig[]

  // Simülasyon
  timeMode: 'realtime' | 'step' | 'event'
  timeScale: number             // hız çarpanı
  orderFrequencyPerMin: number  // dakikada ortalama sipariş
}

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P]
}
