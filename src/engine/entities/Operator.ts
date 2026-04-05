export type OperatorStatus = 'idle' | 'working' | 'break'

let operatorSeq = 0

export class Operator {
  readonly id: string
  readonly name: string

  status: OperatorStatus = 'idle'
  assignedForkliftId: string | null = null
  currentTaskId: string | null = null

  constructor(name?: string) {
    this.id = `operator-${operatorSeq++}`
    this.name = name ?? `Operatör ${operatorSeq}`
  }

  get isAvailable(): boolean {
    return this.status === 'idle' && this.currentTaskId === null
  }
}

export function resetOperatorSeq(): void {
  operatorSeq = 0
}
