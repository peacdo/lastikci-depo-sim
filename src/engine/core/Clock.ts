export type TimeMode = 'realtime' | 'step' | 'event'

export class Clock {
  private _timeMode: TimeMode
  private _timeScale: number
  private _totalSimTimeMs = 0
  private _paused = true
  private _lastRealTimeMs = 0

  constructor(timeMode: TimeMode = 'realtime', timeScale = 1) {
    this._timeMode = timeMode
    this._timeScale = timeScale
  }

  get timeMode(): TimeMode { return this._timeMode }
  set timeMode(mode: TimeMode) { this._timeMode = mode }

  get timeScale(): number { return this._timeScale }
  set timeScale(scale: number) { this._timeScale = Math.max(0.1, Math.min(100, scale)) }

  get totalSimTimeMs(): number { return this._totalSimTimeMs }
  get paused(): boolean { return this._paused }

  start(): void {
    this._paused = false
    this._lastRealTimeMs = performance.now()
  }

  pause(): void {
    this._paused = true
  }

  toggle(): void {
    if (this._paused) this.start()
    else this.pause()
  }

  reset(): void {
    this._totalSimTimeMs = 0
    this._paused = true
    this._lastRealTimeMs = 0
  }

  /**
   * Realtime mode: gerçek zamana göre delta hesapla
   * Dönen değer simülasyon zamanındaki delta (ms)
   */
  tickRealtime(): number {
    if (this._paused) return 0
    const now = performance.now()
    const realDelta = now - this._lastRealTimeMs
    this._lastRealTimeMs = now
    const simDelta = realDelta * this._timeScale
    this._totalSimTimeMs += simDelta
    return simDelta
  }

  /**
   * Step mode: sabit bir adım ilerle (varsayılan 1 saniye simülasyon zamanı)
   */
  tickStep(stepMs = 1000): number {
    const simDelta = stepMs * this._timeScale
    this._totalSimTimeMs += simDelta
    return simDelta
  }

  /**
   * Event mode: belirtilen süre kadar ilerle
   */
  tickEvent(deltaMs: number): number {
    this._totalSimTimeMs += deltaMs
    return deltaMs
  }

  /** Toplam simülasyon zamanını okunabilir formata çevir */
  get formattedTime(): string {
    const totalSec = Math.floor(this._totalSimTimeMs / 1000)
    const hours = Math.floor(totalSec / 3600)
    const minutes = Math.floor((totalSec % 3600) / 60)
    const seconds = totalSec % 60
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
  }
}
