import type { Warehouse } from '../entities/Warehouse'

/** Grid hücre tipleri */
const BLOCKED = 0
const OPEN = 1
const AISLE = 2

/** Grid çözünürlüğü (metre/hücre) */
const CELL_SIZE = 0.5

/** Yürüme maliyetleri */
const COST_AISLE = 1.0
const COST_OPEN = 1.5

interface GridNode {
  x: number
  z: number
  g: number
  h: number
  f: number
  parent: GridNode | null
}

export class Pathfinder {
  private grid: Uint8Array
  private gridW: number
  private gridH: number

  constructor(private warehouse: Warehouse) {
    this.gridW = Math.ceil(warehouse.width / CELL_SIZE)
    this.gridH = Math.ceil(warehouse.depth / CELL_SIZE)
    this.grid = new Uint8Array(this.gridW * this.gridH)
    this._buildGrid()
  }

  /** Depo layout'unu grid'e çevir */
  private _buildGrid(): void {
    // Tüm hücreleri OPEN olarak başlat
    this.grid.fill(OPEN)

    // Raf ayak izlerini BLOCKED olarak işaretle
    for (const rack of this.warehouse.racks) {
      const halfW = rack.widthM / 2
      const halfD = rack.depthM / 2
      const minGX = Math.floor((rack.x - halfW) / CELL_SIZE)
      const maxGX = Math.ceil((rack.x + halfW) / CELL_SIZE)
      const minGZ = Math.floor((rack.z - halfD) / CELL_SIZE)
      const maxGZ = Math.ceil((rack.z + halfD) / CELL_SIZE)

      for (let gz = minGZ; gz <= maxGZ; gz++) {
        for (let gx = minGX; gx <= maxGX; gx++) {
          if (gx >= 0 && gx < this.gridW && gz >= 0 && gz < this.gridH) {
            this.grid[gz * this.gridW + gx] = BLOCKED
          }
        }
      }
    }

    // Koridorları (raflar arası boşluklar) AISLE olarak işaretle
    // Koridorlar raf sıraları arasındaki alanlar
    // Raf sıralarını X pozisyonlarına göre grupla
    const rackXPositions = [...new Set(this.warehouse.racks.map(r => r.x))].sort((a, b) => a - b)

    for (let i = 0; i < rackXPositions.length - 1; i++) {
      const rack1X = rackXPositions[i]
      const rack2X = rackXPositions[i + 1]
      const rack1 = this.warehouse.racks.find(r => r.x === rack1X)!
      const rack2 = this.warehouse.racks.find(r => r.x === rack2X)!

      const aisleLeftEdge = rack1X + rack1.widthM / 2
      const aisleRightEdge = rack2X - rack2.widthM / 2

      // Eğer aralarında yeterli boşluk varsa koridor olarak işaretle
      if (aisleRightEdge - aisleLeftEdge > 1.0) {
        const minGX = Math.floor(aisleLeftEdge / CELL_SIZE)
        const maxGX = Math.ceil(aisleRightEdge / CELL_SIZE)

        for (let gz = 0; gz < this.gridH; gz++) {
          for (let gx = minGX; gx <= maxGX; gx++) {
            if (gx >= 0 && gx < this.gridW && gz >= 0 && gz < this.gridH) {
              const idx = gz * this.gridW + gx
              if (this.grid[idx] !== BLOCKED) {
                this.grid[idx] = AISLE
              }
            }
          }
        }
      }
    }
  }

  /** Dünya koordinatlarından grid koordinatlarına */
  private _worldToGrid(wx: number, wz: number): { gx: number; gz: number } {
    return {
      gx: Math.round(wx / CELL_SIZE),
      gz: Math.round(wz / CELL_SIZE),
    }
  }

  /** Grid koordinatlarından dünya koordinatlarına */
  private _gridToWorld(gx: number, gz: number): { x: number; z: number } {
    return {
      x: gx * CELL_SIZE,
      z: gz * CELL_SIZE,
    }
  }

  /** Hücre geçilebilir mi? */
  private _isPassable(gx: number, gz: number): boolean {
    if (gx < 0 || gx >= this.gridW || gz < 0 || gz >= this.gridH) return false
    return this.grid[gz * this.gridW + gx] !== BLOCKED
  }

  /** Hücre yürüme maliyeti */
  private _cost(gx: number, gz: number): number {
    const cell = this.grid[gz * this.gridW + gx]
    return cell === AISLE ? COST_AISLE : COST_OPEN
  }

  /** Manhattan heuristic */
  private _heuristic(ax: number, az: number, bx: number, bz: number): number {
    return Math.abs(ax - bx) + Math.abs(az - bz)
  }

  /** A* pathfinding - dünya koordinatlarıyla çalışır */
  findPath(fromX: number, fromZ: number, toX: number, toZ: number): { x: number; z: number }[] {
    const start = this._worldToGrid(fromX, fromZ)
    const end = this._worldToGrid(toX, toZ)

    // Clamp grid sınırları içine
    start.gx = Math.max(0, Math.min(this.gridW - 1, start.gx))
    start.gz = Math.max(0, Math.min(this.gridH - 1, start.gz))
    end.gx = Math.max(0, Math.min(this.gridW - 1, end.gx))
    end.gz = Math.max(0, Math.min(this.gridH - 1, end.gz))

    // Başlangıç veya bitiş noktası BLOCKED ise en yakın geçilebilir hücreyi bul
    if (!this._isPassable(start.gx, start.gz)) {
      const alt = this._findNearestPassable(start.gx, start.gz)
      if (alt) { start.gx = alt.gx; start.gz = alt.gz }
    }
    if (!this._isPassable(end.gx, end.gz)) {
      const alt = this._findNearestPassable(end.gx, end.gz)
      if (alt) { end.gx = alt.gx; end.gz = alt.gz }
    }

    // Aynı hücre
    if (start.gx === end.gx && start.gz === end.gz) {
      return [{ x: toX, z: toZ }]
    }

    // A* araması
    const openSet: GridNode[] = []
    const closedSet = new Set<number>()
    const key = (gx: number, gz: number) => gz * this.gridW + gx

    const startNode: GridNode = {
      x: start.gx, z: start.gz,
      g: 0,
      h: this._heuristic(start.gx, start.gz, end.gx, end.gz),
      f: 0,
      parent: null,
    }
    startNode.f = startNode.g + startNode.h
    openSet.push(startNode)

    // 4 yönlü komşuluk
    const dirs = [
      { dx: 1, dz: 0 },
      { dx: -1, dz: 0 },
      { dx: 0, dz: 1 },
      { dx: 0, dz: -1 },
    ]

    let iterations = 0
    const maxIterations = this.gridW * this.gridH // Güvenlik sınırı

    while (openSet.length > 0 && iterations++ < maxIterations) {
      // En düşük f skorlu düğümü bul
      let bestIdx = 0
      for (let i = 1; i < openSet.length; i++) {
        if (openSet[i].f < openSet[bestIdx].f) bestIdx = i
      }
      const current = openSet[bestIdx]
      openSet.splice(bestIdx, 1)

      if (current.x === end.gx && current.z === end.gz) {
        // Yolu geri izle
        return this._reconstructPath(current, toX, toZ)
      }

      const currentKey = key(current.x, current.z)
      if (closedSet.has(currentKey)) continue
      closedSet.add(currentKey)

      for (const { dx, dz } of dirs) {
        const nx = current.x + dx
        const nz = current.z + dz

        if (!this._isPassable(nx, nz)) continue
        const nKey = key(nx, nz)
        if (closedSet.has(nKey)) continue

        const ng = current.g + this._cost(nx, nz)
        const nh = this._heuristic(nx, nz, end.gx, end.gz)

        // Eğer open set'te daha iyi bir yol varsa atla
        const existing = openSet.find(n => n.x === nx && n.z === nz)
        if (existing && existing.g <= ng) continue

        openSet.push({
          x: nx, z: nz,
          g: ng, h: nh, f: ng + nh,
          parent: current,
        })
      }
    }

    // Yol bulunamadı — fallback: direkt düz çizgi
    return [{ x: toX, z: toZ }]
  }

  /** Yolu geri izle ve dünya koordinatlarına çevir + smooth */
  private _reconstructPath(endNode: GridNode, finalX: number, finalZ: number): { x: number; z: number }[] {
    const gridPath: { gx: number; gz: number }[] = []
    let node: GridNode | null = endNode
    while (node) {
      gridPath.unshift({ gx: node.x, gz: node.z })
      node = node.parent
    }

    // Path smoothing: gereksiz ara noktaları kaldır
    const smoothed = this._smoothPath(gridPath)

    // Dünya koordinatlarına çevir
    const worldPath = smoothed.map(p => this._gridToWorld(p.gx, p.gz))

    // Son noktayı tam hedef koordinatıyla değiştir
    if (worldPath.length > 0) {
      worldPath[worldPath.length - 1] = { x: finalX, z: finalZ }
    }

    // Başlangıç noktasını kaldır (forklift zaten orada)
    if (worldPath.length > 1) {
      worldPath.shift()
    }

    return worldPath
  }

  /** Yolda gereksiz waypoint'leri kaldır (aynı yönde devam eden noktalar) */
  private _smoothPath(path: { gx: number; gz: number }[]): { gx: number; gz: number }[] {
    if (path.length <= 2) return path

    const result = [path[0]]
    for (let i = 1; i < path.length - 1; i++) {
      const prev = result[result.length - 1]
      const next = path[i + 1]
      // Eğer yön değişiyorsa bu noktayı ekle
      const dx1 = path[i].gx - prev.gx
      const dz1 = path[i].gz - prev.gz
      const dx2 = next.gx - path[i].gx
      const dz2 = next.gz - path[i].gz
      if (dx1 !== dx2 || dz1 !== dz2) {
        result.push(path[i])
      }
    }
    result.push(path[path.length - 1])
    return result
  }

  /** En yakın geçilebilir hücreyi bul (spiral arama) */
  private _findNearestPassable(gx: number, gz: number): { gx: number; gz: number } | null {
    for (let r = 1; r <= 10; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (const dz of [-r, r]) {
          const nx = gx + dx
          const nz = gz + dz
          if (this._isPassable(nx, nz)) return { gx: nx, gz: nz }
        }
      }
      for (let dz = -r + 1; dz <= r - 1; dz++) {
        for (const dx of [-r, r]) {
          const nx = gx + dx
          const nz = gz + dz
          if (this._isPassable(nx, nz)) return { gx: nx, gz: nz }
        }
      }
    }
    return null
  }

  /** Grid'i yeniden oluştur (warehouse rebuild sonrası) */
  rebuild(): void {
    this.gridW = Math.ceil(this.warehouse.width / CELL_SIZE)
    this.gridH = Math.ceil(this.warehouse.depth / CELL_SIZE)
    this.grid = new Uint8Array(this.gridW * this.gridH)
    this._buildGrid()
  }
}
