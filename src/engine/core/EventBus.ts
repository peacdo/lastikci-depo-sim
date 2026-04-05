export type EventHandler<T = unknown> = (payload: T) => void

export interface SimulationEvents {
  'tire:added': { tireId: string; rackId: string; level: number }
  'tire:removed': { tireId: string; rackId: string }
  'tire:received': { tireId: string; dockId: string }
  'forklift:taskStarted': { forkliftId: string; taskId: string }
  'forklift:taskCompleted': { forkliftId: string; taskId: string }
  'forklift:moved': { forkliftId: string; x: number; z: number }
  'order:created': { orderId: string; type: 'inbound' | 'outbound' }
  'order:completed': { orderId: string }
  'dock:truckArrived': { dockId: string; truckId: string }
  'dock:truckDeparted': { dockId: string; truckId: string }
  'task:created': { taskId: string; type: string }
  'task:assigned': { taskId: string; forkliftId: string }
  'task:completed': { taskId: string }
  'simulation:tick': { deltaMs: number; totalMs: number }
  'simulation:paused': Record<string, never>
  'simulation:resumed': Record<string, never>
  'simulation:reset': Record<string, never>
}

export type SimEventKey = keyof SimulationEvents

export class EventBus {
  private handlers = new Map<string, Set<EventHandler<never>>>()

  on<K extends SimEventKey>(event: K, handler: EventHandler<SimulationEvents[K]>): () => void {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, new Set())
    }
    this.handlers.get(event)!.add(handler as EventHandler<never>)
    return () => this.off(event, handler)
  }

  off<K extends SimEventKey>(event: K, handler: EventHandler<SimulationEvents[K]>): void {
    this.handlers.get(event)?.delete(handler as EventHandler<never>)
  }

  emit<K extends SimEventKey>(event: K, payload: SimulationEvents[K]): void {
    this.handlers.get(event)?.forEach(handler => {
      try {
        handler(payload as never)
      } catch (e) {
        console.error(`EventBus error in handler for ${event}:`, e)
      }
    })
  }

  clear(): void {
    this.handlers.clear()
  }
}
