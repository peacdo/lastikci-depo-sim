import { useEffect } from 'react'
import { Layout } from './ui/Layout'
import { useSimulationStore } from './store/simulationStore'

function App() {
  const seedDemo = useSimulationStore(s => s.seedDemo)

  useEffect(() => {
    seedDemo()
  }, [seedDemo])

  return <Layout />
}

export default App
