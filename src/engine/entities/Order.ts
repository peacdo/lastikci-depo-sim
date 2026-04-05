export type OrderStatus = 'pending' | 'processing' | 'picking' | 'ready' | 'shipping' | 'completed'
export type OrderType = 'inbound' | 'outbound'

export interface OrderLine {
  sku: string
  quantity: number
  pickedCount: number
}

let orderSeq = 0

export class Order {
  readonly id: string
  readonly type: OrderType
  readonly lines: OrderLine[]
  readonly createdAt: number  // simülasyon zamanı (ms)

  status: OrderStatus = 'pending'
  assignedDockId: string | null = null
  completedAt: number | null = null

  constructor(params: {
    type: OrderType
    lines: OrderLine[]
    createdAt: number
  }) {
    this.id = `order-${orderSeq++}`
    this.type = params.type
    this.lines = params.lines
    this.createdAt = params.createdAt
  }

  get totalQuantity(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity, 0)
  }

  get totalPicked(): number {
    return this.lines.reduce((sum, l) => sum + l.pickedCount, 0)
  }

  get isFullyPicked(): boolean {
    return this.lines.every(l => l.pickedCount >= l.quantity)
  }

  get progress(): number {
    const total = this.totalQuantity
    return total === 0 ? 1 : this.totalPicked / total
  }
}

export function resetOrderSeq(): void {
  orderSeq = 0
}
