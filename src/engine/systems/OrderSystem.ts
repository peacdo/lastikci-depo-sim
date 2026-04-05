import type { Warehouse } from '../entities/Warehouse'
import type { EventBus } from '../core/EventBus'
import type { WarehouseConfig } from '../config/WarehouseConfig'
import type { TruckInfo } from '../entities/Dock'
import { Order } from '../entities/Order'
import type { OrderType } from '../entities/Order'
import { resetOrderSeq } from '../entities/Order'

export class OrderSystem {
  readonly orders: Map<string, Order> = new Map()

  constructor(
    private warehouse: Warehouse,
    private events: EventBus,
    private config: WarehouseConfig,
  ) {}

  createOrder(type: OrderType, lines: { sku: string; quantity: number }[], simTime: number): Order {
    const order = new Order({
      type,
      lines: lines.map(l => ({ ...l, pickedCount: 0 })),
      createdAt: simTime,
    })
    this.orders.set(order.id, order)
    this.events.emit('order:created', { orderId: order.id, type })
    return order
  }

  /** İnbound kamyon geldiğinde otomatik sipariş oluştur */
  createInboundOrderForTruck(dockId: string, truck: TruckInfo, simTime: number): Order {
    const lines = truck.manifest.map(m => ({ sku: m.sku, quantity: m.quantity }))
    const order = this.createOrder('inbound', lines, simTime)
    order.assignedDockId = dockId
    order.status = 'processing'
    return order
  }

  /** Outbound sipariş oluştur (dock atanacak) */
  createOutboundOrder(lines: { sku: string; quantity: number }[], dockId: string, simTime: number): Order {
    const order = this.createOrder('outbound', lines, simTime)
    order.assignedDockId = dockId
    order.status = 'processing'
    return order
  }

  completeOrder(orderId: string, simTime: number): void {
    const order = this.orders.get(orderId)
    if (!order) return
    order.status = 'completed'
    order.completedAt = simTime
    this.events.emit('order:completed', { orderId })
  }

  /** Order'ın picking durumuna geçir */
  markAsPicking(orderId: string): void {
    const order = this.orders.get(orderId)
    if (order && order.status === 'processing') {
      order.status = 'picking'
    }
  }

  /** Order'ın shipping durumuna geçir */
  markAsShipping(orderId: string): void {
    const order = this.orders.get(orderId)
    if (order && (order.status === 'picking' || order.status === 'ready')) {
      order.status = 'shipping'
    }
  }

  update(_deltaMs: number, _simTime: number): void {
    // Order state machine ilerletmesi event-driven yapılıyor (SimulationEngine'den)
  }

  get pendingOrders(): Order[] {
    return [...this.orders.values()].filter(o => o.status === 'pending')
  }

  get activeOrders(): Order[] {
    return [...this.orders.values()].filter(o =>
      o.status !== 'completed' && o.status !== 'pending'
    )
  }

  get completedOrders(): Order[] {
    return [...this.orders.values()].filter(o => o.status === 'completed')
  }

  reset(): void {
    this.orders.clear()
    resetOrderSeq()
  }
}
