// Grid artık gerekli değil - beton zemin derzleri WarehouseFloor'da
// Boş export bırakıyoruz çünkü Scene.tsx import ediyor

import { useUIStore } from '../../store/uiStore'

export function WarehouseGrid() {
  const showGrid = useUIStore(s => s.showGrid)
  if (!showGrid) return null

  // Zemin üzerinde hafif yardımcı grid (opsiyonel)
  return null
}
