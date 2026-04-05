import type { WarehouseConfig } from './WarehouseConfig'

export const DEFAULT_TIRE_TYPES: WarehouseConfig['tireTypes'] = [
  {
    id: 'passenger-standard',
    label: 'Binek Standart',
    category: 'passenger',
    sizeCode: 'P205/55R16',
    weightKg: 9,
    outerDiameterM: 0.63,
    widthM: 0.205,
  },
  {
    id: 'passenger-wide',
    label: 'Binek Geniş',
    category: 'passenger',
    sizeCode: 'P225/45R17',
    weightKg: 10.5,
    outerDiameterM: 0.63,
    widthM: 0.225,
  },
  {
    id: 'suv-standard',
    label: 'SUV / Hafif Kamyonet',
    category: 'suv',
    sizeCode: 'LT265/70R17',
    weightKg: 18,
    outerDiameterM: 0.80,
    widthM: 0.265,
  },
  {
    id: 'commercial-truck',
    label: 'Ticari Kamyon',
    category: 'commercial',
    sizeCode: '11R22.5',
    weightKg: 55,
    outerDiameterM: 1.05,
    widthM: 0.28,
  },
]

export const DEFAULT_CONFIG: WarehouseConfig = {
  // Orta ölçekli depo
  width: 60,              // 60m genişlik
  depth: 80,              // 80m derinlik
  height: 10,             // 10m tavan

  // Bölge derinlikleri
  dockDepth: 6,
  receivingDepth: 8,
  stagingDepth: 5,
  shippingStagingDepth: 6,

  // Raf konfigürasyonu
  aisleCount: 6,
  aisleWidth: 3.5,        // standart forklift koridoru
  racksPerAisle: 10,      // kullanılmıyor artık (Z boyunca otomatik hesaplanıyor)
  rackType: 'selective',
  rackLevels: 4,          // 4 kat (fotoğraftaki gibi)
  rackWidthM: 2.4,        // raf modülü genişliği (lastikler bu yönde dizili)
  rackDepthM: 2.5,        // raf modülü derinliği (Z, birkaç lastik sıra arkaya)
  rackHeightM: 0.85,      // kat yüksekliği (lastik çapı + boşluk)
  tiresPerRackLevel: 10,  // her katta ~10 lastik yan yana

  // Ekipman
  forkliftCount: 3,
  forkliftType: 'counterbalanced',
  forkliftSpeedMps: 2.5,  // ~9 km/h
  forkliftCapacityKg: 2500,
  dockCount: 4,

  // Lastikler
  tireTypes: DEFAULT_TIRE_TYPES,

  // Simülasyon
  timeMode: 'realtime',
  timeScale: 1,
  orderFrequencyPerMin: 2,
}
