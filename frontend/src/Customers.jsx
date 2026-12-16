import { openInvoice, rupees } from './advice.js'
import { promises } from './history.js'
import { daysLate, isOverdue, missedCount, owed, today } from './store.js'
import { formatDate } from './advice.js'

export default function Customers({ customers, onOpen }) {
  const rows = [...customers].sort((a, b) => owed(b) - owed(a))
  return (
    <>
      <header>
        <span className="mono">Workspace</span>
        <h2>Customers</h2>
      </header>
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
      </section>
    </>
  )
}
