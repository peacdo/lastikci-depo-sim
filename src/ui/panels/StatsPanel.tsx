import { useSimulationStore } from '../../store/simulationStore'

export function StatsPanel() {
  const engine = useSimulationStore(s => s.engine)
  useSimulationStore(s => s.tick)

  const { inventory, tasks, orders, docks, metrics } = engine
  const warehouse = engine.warehouse
  const m = metrics.getMetrics()

  const stats = [
    // Depo durumu
    { label: 'Toplam Lastik (Stok)', value: inventory.totalStock, color: 'text-white' },
    { label: 'Doluluk Oranı', value: `${(inventory.occupancyRate * 100).toFixed(1)}%`, color: 'text-emerald-400' },
    { label: 'Toplam Kapasite', value: inventory.totalCapacity, color: 'text-slate-400' },
  ]

  const throughputStats = [
    { label: 'Giriş Hızı (lastik/saat)', value: m.throughputInbound.toFixed(1), color: 'text-emerald-400' },
    { label: 'Çıkış Hızı (lastik/saat)', value: m.throughputOutbound.toFixed(1), color: 'text-blue-400' },
    { label: 'Toplam Giren', value: m.totalTiresReceived, color: 'text-emerald-400' },
    { label: 'Toplam Çıkan', value: m.totalTiresShipped, color: 'text-blue-400' },
  ]

  const timeStats = [
    { label: 'Ort. Yerleştirme (sn)', value: m.avgPutAwayTimeSec > 0 ? m.avgPutAwayTimeSec.toFixed(1) : '—', color: 'text-amber-400' },
    { label: 'Ort. Toplama (sn)', value: m.avgPickTimeSec > 0 ? m.avgPickTimeSec.toFixed(1) : '—', color: 'text-amber-400' },
    { label: 'Ort. Sipariş Süresi (sn)', value: m.avgOrderCycleTimeSec > 0 ? m.avgOrderCycleTimeSec.toFixed(1) : '—', color: 'text-amber-400' },
  ]

  const utilizationStats = [
    { label: 'Forklift Kullanım', value: `${(m.forkliftUtilization * 100).toFixed(1)}%`, color: 'text-amber-400' },
    { label: 'Rampa Kullanım', value: `${(m.dockUtilization * 100).toFixed(1)}%`, color: 'text-purple-400' },
    { label: 'Kamyon Kuyruğu', value: docks.truckQueue.length, color: 'text-red-400' },
  ]

  const taskStats = [
    { label: 'Bekleyen Görevler', value: tasks.pendingCount, color: 'text-amber-400' },
    { label: 'Aktif Görevler', value: tasks.activeCount, color: 'text-blue-400' },
    { label: 'Tamamlanan Görevler', value: tasks.completedCount, color: 'text-emerald-400' },
    { label: 'Tamamlanan Siparişler', value: m.totalOrdersCompleted, color: 'text-emerald-400' },
  ]

  return (
    <div className="space-y-4">
      <StatGroup title="Depo Durumu" stats={stats} />
      <StatGroup title="Verimlilik" stats={throughputStats} />
      <StatGroup title="Ortalama Süreler" stats={timeStats} />
      <StatGroup title="Kullanım Oranları" stats={utilizationStats} />
      <StatGroup title="Görevler & Siparişler" stats={taskStats} />
    </div>
  )
}

function StatGroup({ title, stats }: {
  title: string
  stats: { label: string; value: string | number; color: string }[]
}) {
  return (
    <div className="space-y-1">
      <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{title}</h3>
      {stats.map(stat => (
        <div key={stat.label} className="flex justify-between text-sm bg-slate-700/30 rounded px-2 py-1.5">
          <span className="text-slate-400">{stat.label}</span>
          <span className={`font-mono font-semibold ${stat.color}`}>{stat.value}</span>
        </div>
      ))}
    </div>
  )
}
