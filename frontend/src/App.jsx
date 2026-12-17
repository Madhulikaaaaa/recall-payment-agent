import { useState } from 'react'
import { BarChart3, BookOpen, Brain, Download, FlaskConical, LayoutDashboard, Plus, RefreshCw, RotateCcw, Search, Users } from 'lucide-react'
import { rupees } from './advice.js'
import { exportCsv, isOverdue, missedCount, owed, useCustomers } from './store.js'
import { post, useBackend } from './api.js'
import Today from './Today.jsx'
import Customers from './Customers.jsx'
import Customer from './Customer.jsx'
import AddCustomer from './AddCustomer.jsx'
import Analytics from './Analytics.jsx'
import MemoryTest from './MemoryTest.jsx'
import Playbook from './Playbook.jsx'
import { status } from './advice.js'
import { today } from './store.js'
import VoiceAgent from './VoiceAgent.jsx'
import MemoryBrain from './MemoryBrain.jsx'

const FILTERS = {
  All: () => true,
  Overdue: isOverdue,
  Missed: (c) => missedCount(c) > 0,
}

export default function App() {
  const { customers, addEvent, addCustomer, reset } = useCustomers()
  const [view, setView] = useState('today') // 'today', 'list', 'add' or a customer id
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

  const customer = customers.find((c) => c.id === view)
  const shown = customers
    .filter(FILTERS[filter])
    .filter((c) => `${c.name} ${c.business}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => owed(b) - owed(a))

  return (
    <div className="app">
      <aside>
        <a className="brand" href="#" title="Back to the home page">
          <span className="logo"><RotateCcw size={20} strokeWidth={2.4} /></span>
          <div>
            <h1>Recall</h1>
            <span className="mono">Follow-up desk</span>
          </div>
        </a>
        <span className="mono section">Workspace</span>
        <button className={view === 'today' ? 'nav active' : 'nav'} onClick={() => setView('today')}>
          <LayoutDashboard size={17} /> Today
        </button>
        <button className={view === 'list' ? 'nav active' : 'nav'} onClick={() => setView('list')}>
          <Users size={17} /> Customers
        </button>
        <button className={view === 'add' ? 'nav active' : 'nav'} onClick={() => setView('add')}>
          <Plus size={17} /> Add customer
        </button>
        <button className={view === 'analytics' ? 'nav active' : 'nav'} onClick={() => setView('analytics')}>
          <BarChart3 size={17} /> Analytics
        </button>
        <button className={view === 'playbook' ? 'nav active' : 'nav'} onClick={() => setView('playbook')}>
          <BookOpen size={17} /> Playbook
        </button>
        <button className={view === 'memorytest' ? 'nav active' : 'nav'} onClick={() => setView('memorytest')}>
          <FlaskConical size={17} /> Memory test
        </button>
        <button className={view === 'brain' ? 'nav active' : 'nav'} onClick={() => setView('brain')}>
          <Brain size={17} /> Memory Brain
        </button>
        <span className="mono section">Accounts</span>
        <label className="search">
          <Search size={15} />
          <input type="search" placeholder="Search" aria-label="Search customers" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="chips">
          {Object.keys(FILTERS).map((f) => (
            <button key={f} className={filter === f ? 'on' : ''} aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {f}
            </button>
          ))}
        </div>
        <nav>
          {shown.map((c) => {
            const s = status(c, today)
            return (
              <button key={c.id} className={c.id === view ? 'row active' : 'row'} onClick={() => setView(c.id)}>
                <span className={'avatar c' + (c.name.charCodeAt(0) % 5)}>{c.name[0]}</span>
                <span className="who">
                  <strong>{c.name}</strong>
                  <small>{c.business}</small>
                </span>
                <span className="money">
                  <strong>{rupees(owed(c))}</strong>
                  <small className={'tag ' + s.tone}>{s.label}</small>
                </span>
              </button>
            )
          })}
          {shown.length === 0 && <p className="muted pad">No customers match.</p>}
        </nav>
        <div className="tools">
          <strong>Sample data</strong>
          <small>All customers are made up.</small>
          <small role="status">{notice || (backend.memory ? 'Hindsight connected' : 'Memory offline')}</small>
          <div>
            {backend.memory && <button onClick={sync}><RefreshCw size={13} /> Sync memory</button>}
            <button onClick={() => exportCsv(customers)}><Download size={13} /> Export</button>
            <button onClick={() => window.confirm('Reset to the sample data?') && (reset(), setView('today'))}>
              <RotateCcw size={13} /> Reset
            </button>
          </div>
        </div>
      </aside>

      <div className="content">
        <VoiceAgent customers={customers} onRecord={record} onNavigate={setView} />
        {view === 'list' ? (
          <Customers customers={customers} onOpen={setView} />
        ) : view === 'add' ? (
          <AddCustomer onAdd={(values) => setView(addCustomer(values))} onCancel={() => setView('today')} />
        ) : view === 'analytics' ? (
          <Analytics customers={customers} memories={savedToMemory} />
        ) : view === 'playbook' ? (
          <Playbook customers={customers} />
        ) : view === 'memorytest' ? (
          <MemoryTest customers={customers} backend={backend} />
        ) : view === 'brain' ? (
          <MemoryBrain customers={customers} onNavigate={setView} />
        ) : customer ? (
          <Customer key={customer.id} customer={customer} customers={customers} memory={memory} setMemory={setMemory} onAdd={(e) => record(customer.id, e)} backend={backend} synced={synced} />
        ) : (
          <Today customers={customers} onOpen={setView} />
        )}
        <footer>{backend.ai ? 'AI suggestions can be wrong. Read before you send.' : 'Offline preview: suggestions come from fixed rules, not AI.'}</footer>
      </div>
    </div>
  )
}
