// The left wall: every destination is a block that grows when you point at it.
import { BarChart3, Download, FlaskConical, LayoutDashboard, Plus, RefreshCw, RotateCcw, Route, Search, Sparkles, Users } from 'lucide-react'
import { rupees, status } from './advice.js'
import { exportCsv, ledger, owed, shop, switchLedger, today } from './store.js'
import { Eyes } from './Shapes.jsx'

const ROWS = [
  [['today', 'Today', LayoutDashboard, 'lime'], ['round', 'Daily round', Route, 'pink']],
  [['learn', 'Watch it learn', Sparkles, 'violet'], ['memorytest', 'Memory test', FlaskConical, 'orange']],
  [['list', 'Customers', Users, 'orange'], ['analytics', 'Analytics', BarChart3, 'lime'], ['add', 'Add', Plus, 'pink']],
]

export default function Sidebar({ view, setView, customers, shown, query, setQuery, filters, filter, setFilter, backend, notice, onSync, onReset }) {
  const most = Math.max(1, ...customers.map(owed))
  return (
    <aside>
      <div className="side-top">
        <a className="brand" href="#" title="Back to the home page">
          <RotateCcw size={22} strokeWidth={2.8} />
          <h1>Recall</h1>
        </a>
        <Eyes />
      </div>

      <div className="side-nav" role="navigation" aria-label="Main">
        {ROWS.map((row, i) => (
          <div key={i}>
            {row.map(([id, label, Icon, tone]) => (
              <button key={id} className={`${tone}${view === id ? ' on' : ''}`} aria-current={view === id ? 'page' : undefined} onClick={() => setView(id)}>
                <Icon size={20} /><span>{label}</span>
              </button>
            ))}
          </div>
        ))}
      </div>

      <section className="side-accounts" aria-label="Accounts">
        <label className="search">
          <Search size={15} />
          <input type="search" placeholder="Find a customer" aria-label="Search customers" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="chips">
          {filters.map((f) => (
            <button key={f} className={filter === f ? 'on' : ''} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</button>
          ))}
        </div>
        <nav aria-label="Customers">
          {shown.map((c) => {
            const s = status(c, today)
            return (
              <button key={c.id} className={`account ${s.tone}${c.id === view ? ' on' : ''}`} style={{ '--owed': owed(c) / most }} onClick={() => setView(c.id)}>
                <span><strong>{c.name}</strong><small>{s.label}</small></span>
                <b>{rupees(owed(c))}</b>
              </button>
            )
          })}
          {shown.length === 0 && <p>{customers.length ? 'No customers match.' : 'No customers yet.'}</p>}
        </nav>
      </section>

      <section className="side-ledger">
        <div className="which" role="group" aria-label="Ledger">
          <button aria-pressed={ledger === 'demo'} onClick={() => switchLedger('demo')}>Demo ledger</button>
          <button aria-pressed={ledger === 'mine'} onClick={() => switchLedger('mine')}>My shop</button>
        </div>
        <strong>{shop.name}</strong>
        <small role="status">
          <i className={backend.memory ? 'live' : ''} /> {notice || (backend.memory ? 'Hindsight connected' : 'Hindsight offline, using rules')}
        </small>
        <div className="side-tools">
          {backend.memory && <button onClick={onSync}><RefreshCw size={14} /> Sync</button>}
          <button onClick={() => exportCsv(customers)}><Download size={14} /> Export</button>
          <button onClick={onReset}><RotateCcw size={14} /> {ledger === 'demo' ? 'Reset' : 'Clear'}</button>
        </div>
      </section>
    </aside>
  )
}
