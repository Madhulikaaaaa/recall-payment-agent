// One dark shape, big words. The lime highlight is the only loud thing, and it breaks out of the edge.
import { motion } from 'motion/react'
import { ChevronUp, Download, Plus, RefreshCw, RotateCcw } from 'lucide-react'
import { exportCsv, ledger, shop, switchLedger } from './store.js'
import { Eyes } from './Shapes.jsx'

const NAV = [
  ['today', 'Today'],
  ['round', 'Daily round'],
  ['learn', 'Watch it learn'],
  ['list', 'Customers'],
  ['analytics', 'Analytics'],
  ['fool', 'Fool Recall'],
]

export default function Sidebar({ view, setView, customers, backend, notice, onSync, onReset }) {
  // The memory test opens from Watch it learn; a customer page belongs to Customers.
  const active = view === 'memorytest' ? 'learn' : NAV.some(([id]) => id === view) ? view : view === 'add' ? null : 'list'
  return (
    <aside>
      <a className="brand" href="#" title="Back to the home page"><h1>Recall</h1><Eyes /></a>

      <nav aria-label="Main">
        {NAV.map(([id, label]) => (
          <button key={id} className={active === id ? 'on' : ''} aria-current={active === id ? 'page' : undefined} onClick={() => setView(id)}>
            {active === id && <motion.i layoutId="nav" transition={{ type: 'spring', stiffness: 380, damping: 34 }} />}
            <span>{label}</span>
          </button>
        ))}
        <button className="add" onClick={() => setView('add')}><Plus size={18} /> Add customer</button>
      </nav>

      <details className="side-ledger">
        <summary>
          <span>
            <strong>{shop.name}</strong>
            <small role="status"><i className={backend.memory ? 'live' : ''} /> {notice || (backend.memory ? 'Hindsight connected' : 'Hindsight offline')}</small>
          </span>
          <ChevronUp size={18} />
        </summary>
        <div className="side-tools">
          <button onClick={() => switchLedger(ledger === 'demo' ? 'mine' : 'demo')}>{ledger === 'demo' ? 'Switch to My shop' : 'Switch to the demo ledger'}</button>
          {backend.memory && <button onClick={onSync}><RefreshCw size={15} /> Sync memory</button>}
          <button onClick={() => exportCsv(customers)}><Download size={15} /> Export</button>
          <button onClick={onReset}><RotateCcw size={15} /> {ledger === 'demo' ? 'Reset' : 'Clear'}</button>
        </div>
      </details>
    </aside>
  )
}
