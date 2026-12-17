import { useState } from 'react'
import { Search } from 'lucide-react'
import { openInvoice, rupees } from './advice.js'
import { promises } from './history.js'
import { daysLate, isOverdue, missedCount, owed, today } from './store.js'
import { formatDate } from './advice.js'

const FILTERS = {
  Everyone: () => true,
  Overdue: isOverdue,
  'Missed a promise': (c) => missedCount(c) > 0,
}

export default function Customers({ customers, onOpen }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('Everyone')
  const rows = customers
    .filter(FILTERS[filter])
    .filter((c) => `${c.name} ${c.business}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => owed(b) - owed(a))
  return (
    <>
      <header>
        <h2>Customers</h2>
      </header>
      <div className="finder">
        <label><Search size={18} /><input type="search" placeholder="Find a customer" aria-label="Search customers" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <div className="segment" role="group" aria-label="Show">
          {Object.keys(FILTERS).map((f) => <button key={f} className={filter === f ? 'on' : ''} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</button>)}
        </div>
      </div>
      <section className="panel scroll">
        <table>
          <thead>
            <tr><th>Customer</th><th>Outstanding</th><th>Days overdue</th><th>Missed promises</th><th>Next promise</th></tr>
          </thead>
          <tbody>
            {rows.map((c) => {
              const next = promises(c, today).find((p) => p.status === 'Upcoming' && p.invoice_id === openInvoice(c)?.id)
              return (
                <tr key={c.id}>
                  <td><button className="link" onClick={() => onOpen(c.id)}>{c.name}</button><small>{c.business}</small></td>
                  <td>{rupees(owed(c))}</td>
                  <td>{isOverdue(c) ? daysLate(openInvoice(c).due_date) : '–'}</td>
                  <td>{missedCount(c) || '–'}</td>
                  <td>{next?.promise_date ? formatDate(next.promise_date) : '–'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {rows.length === 0 && <p className="muted">{customers.length ? 'No customers match.' : 'No customers yet.'}</p>}
      </section>
    </>
  )
}
