import { useEffect, useState } from 'react'
import { Download, LayoutDashboard, Plus, RotateCcw, Search } from 'lucide-react'
import { rupees } from './advice.js'
import { exportCsv, isOverdue, missedCount, owed, useCustomers } from './store.js'
import Today from './Today.jsx'
import Customer from './Customer.jsx'
import AddCustomer from './AddCustomer.jsx'
import { status } from './advice.js'
import { today } from './store.js'

const THEMES = { rose: 'Rose navy', emerald: 'Blush green', berry: 'Berry peach' }

function useTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('recall-pink')
      return saved in THEMES ? saved : 'rose'
    } catch {
      return 'rose'
    }
  })
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('recall-pink', theme)
    } catch {
      /* theme just won't be remembered */
    }
  }, [theme])
  return [theme, setTheme]
}

const FILTERS = {
  All: () => true,
  Overdue: isOverdue,
  Missed: (c) => missedCount(c) > 0,
}

export default function App() {
  const { customers, addEvent, addCustomer, reset } = useCustomers()
  const [view, setView] = useState('today') // 'today', 'add' or a customer id
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All')
  const [memory, setMemory] = useState(true)
  const [theme, setTheme] = useTheme()

  const customer = customers.find((c) => c.id === view)
  const shown = customers
    .filter(FILTERS[filter])
    .filter((c) => `${c.name} ${c.business}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => owed(b) - owed(a))

  return (
    <div className="app">
      <aside>
        <div className="brand">
          <span className="logo"><RotateCcw size={20} strokeWidth={2.4} /></span>
          <div>
            <h1>Recall</h1>
            <span className="mono">Follow-up desk</span>
          </div>
        </div>
        <span className="mono section">Workspace</span>
        <button className={view === 'today' ? 'nav active' : 'nav'} onClick={() => setView('today')}>
          <LayoutDashboard size={17} /> Today
        </button>
        <button className={view === 'add' ? 'nav active' : 'nav'} onClick={() => setView('add')}>
          <Plus size={17} /> Add customer
        </button>
        <span className="mono section">Customers</span>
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
        <div className="themes" role="group" aria-label="Colour theme">
          {Object.entries(THEMES).map(([key, label]) => (
            <button key={key} className={theme === key ? 'on' : ''} aria-pressed={theme === key} onClick={() => setTheme(key)}>
              {label}
            </button>
          ))}
        </div>
        <div className="tools">
          <strong>Sample data</strong>
          <small>All customers are made up.</small>
          <div>
            <button onClick={() => exportCsv(customers)}><Download size={13} /> Export</button>
            <button onClick={() => window.confirm('Reset to the sample data?') && (reset(), setView('today'))}>
              <RotateCcw size={13} /> Reset
            </button>
          </div>
        </div>
      </aside>

      <div className="content">
        {view === 'add' ? (
          <AddCustomer onAdd={(values) => setView(addCustomer(values))} onCancel={() => setView('today')} />
        ) : customer ? (
          <Customer key={customer.id} customer={customer} memory={memory} setMemory={setMemory} onAdd={(e) => addEvent(customer.id, e)} />
        ) : (
          <Today customers={customers} onOpen={setView} />
        )}
        <footer>Suggestions are rule-based previews. AI is not connected yet.</footer>
      </div>
    </div>
  )
}
