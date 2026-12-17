import { useState } from 'react'
import { isOverdue, ledger, missedCount, owed, useCustomers } from './store.js'
import { post, useBackend } from './api.js'
import Sidebar from './Sidebar.jsx'
import Today from './Today.jsx'
import Round from './Round.jsx'
import Learn from './Learn.jsx'
import Customers from './Customers.jsx'
import Customer from './Customer.jsx'
import AddCustomer from './AddCustomer.jsx'
import Analytics from './Analytics.jsx'
import MemoryTest from './MemoryTest.jsx'
import VoiceAgent from './VoiceAgent.jsx'

const FILTERS = {
  All: () => true,
  Overdue: isOverdue,
  Missed: (c) => missedCount(c) > 0,
}

export default function App() {
  const { customers, addEvent, addCustomer, reset } = useCustomers()
  // A page name or a customer id. #desk/learn opens a page directly.
  const [view, setView] = useState(() => window.location.hash.split('/')[1] || (customers.length ? 'today' : 'add'))
  const [round, setRound] = useState(null) // kept here so leaving the page does not lose the approvals
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All')
  const [memory, setMemory] = useState(true)
  const backend = useBackend()
  const [synced, setSynced] = useState(0) // bumps when Hindsight has new memories
  const [savedToMemory, setSavedToMemory] = useState(null) // the count from the last sync, if there has been one
  const [notice, setNotice] = useState('')

  const record = (id, event) => {
    addEvent(id, event)
    if (!backend.memory) return
    post('events', { customer: customers.find((c) => c.id === id), event }).then(
      () => setSynced((n) => n + 1),
      () => setNotice('Not saved to memory. Press Sync memory.'),
    )
  }
  // One customer at a time: saving takes a while, and this shows how far it has got.
  const sync = async () => {
    let saved = 0
    try {
      for (const [n, c] of customers.entries()) {
        setNotice(`Syncing ${n + 1} of ${customers.length}…`)
        saved += (await post('sync', { customers: [c] }, 600000)).saved
      }
      setNotice(`${saved} memories in Hindsight`)
      setSavedToMemory(saved)
    } catch {
      setNotice(`Sync stopped after ${saved} memories. Check the backend.`)
      if (saved > 0) setSavedToMemory(saved)
    }
    setSynced((n) => n + 1)
  }

  const startOver = () => {
    if (!window.confirm(ledger === 'demo' ? 'Reset the demo ledger?' : 'Remove every customer from your ledger? This cannot be undone.')) return
    reset()
    setRound(null)
    setView(ledger === 'demo' ? 'today' : 'add')
  }

  const customer = customers.find((c) => c.id === view)
  const shown = customers
    .filter(FILTERS[filter])
    .filter((c) => `${c.name} ${c.business}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => owed(b) - owed(a))

  return (
    <div className="app">
      <Sidebar
        view={view} setView={setView} customers={customers} shown={shown}
        query={query} setQuery={setQuery} filters={Object.keys(FILTERS)} filter={filter} setFilter={setFilter}
        backend={backend} notice={notice} onSync={sync} onReset={startOver}
      />

      <main className="content" key={view}>
        <div className="sweep" aria-hidden="true"><i /><i /><i /></div>
        <VoiceAgent customers={customers} onRecord={record} onNavigate={setView} />
        {view === 'list' ? (
          <Customers customers={customers} onOpen={setView} />
        ) : view === 'add' ? (
          <AddCustomer onAdd={addCustomer} onOpen={setView} onCancel={() => setView('today')} />
        ) : view === 'round' ? (
          <Round customers={customers} backend={backend} round={round} setRound={setRound} onRecord={record} onOpen={setView} />
        ) : view === 'learn' ? (
          <Learn customers={customers} backend={backend} />
        ) : view === 'analytics' ? (
          <Analytics customers={customers} memories={savedToMemory} />
        ) : view === 'memorytest' ? (
          <MemoryTest customers={customers} backend={backend} />
        ) : customer ? (
          <Customer key={customer.id} customer={customer} customers={customers} memory={memory} setMemory={setMemory} onAdd={(e) => record(customer.id, e)} backend={backend} synced={synced} />
        ) : (
          <Today customers={customers} onOpen={setView} onRound={() => setView('round')} />
        )}
        <footer>{backend.ai ? 'AI suggestions can be wrong. Read before you send.' : 'Offline preview: suggestions come from fixed rules, not AI.'}</footer>
      </main>
    </div>
  )
}
