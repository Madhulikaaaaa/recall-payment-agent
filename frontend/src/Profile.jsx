// The facts about one customer: bills, promises, payments and the full timeline.
import { balance, formatDate, rupees } from './advice.js'
import { outcome, promises } from './history.js'
import { today } from './store.js'

const KINDS = { invoice: 'Invoice created', promise: 'Promise', broken_promise: 'Missed promise', payment: 'Payment', reply: 'Reply', message: 'You sent' }
const TONES = { Paid: 'good', Worked: 'good', Missed: 'bad', 'No payment': 'bad', 'Paid late': 'warn', Upcoming: 'calm', Waiting: 'calm' }

const Chip = ({ label }) => <span className={'chip ' + TONES[label]}>{label}</span>

export function Bills({ customer }) {
  return (
    <section className="panel scroll">
      <h3>Bills</h3>
      <table>
        <thead>
          <tr><th>Invoice</th><th>Amount</th><th>Terms</th><th>Due</th><th>Unpaid</th></tr>
        </thead>
        <tbody>
          {customer.invoices.map((i) => (
            <tr key={i.id}>
              <td>{i.id}</td>
              <td>{rupees(i.amount)}</td>
              <td>{i.terms_days != null ? `${i.terms_days} days` : '–'}</td>
              <td>{formatDate(i.due_date)}</td>
              <td>{balance(i) ? rupees(balance(i)) : 'Paid'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

export function Records({ customer }) {
  const made = promises(customer, today).reverse()
  const paid = customer.events.filter((e) => e.type === 'payment').reverse()
  return (
    <div className="split even">
      <section className="panel">
        <h3>Promise history</h3>
        {made.length === 0 && <p className="muted">No promises recorded.</p>}
        {made.map((p, i) => (
          <p className="record" key={i}>
            <span>{p.promise_date ? `For ${formatDate(p.promise_date)}` : `Made ${formatDate(p.date)}`}</span>
            <Chip label={p.status} />
          </p>
        ))}
      </section>
      <section className="panel">
        <h3>Payment history</h3>
        {paid.length === 0 && <p className="muted">No payments recorded.</p>}
        {paid.map((p, i) => (
          <p className="record" key={i}>
            <span>{formatDate(p.date)} · {p.invoice_id}</span>
            <strong>{p.amount ? rupees(p.amount) : '–'}</strong>
          </p>
        ))}
      </section>
    </div>
  )
}

export function Timeline({ customer }) {
  const bills = customer.invoices
    .filter((i) => i.issued_date)
    .map((i) => ({ date: i.issued_date, type: 'invoice', text: `${i.id}: ${rupees(i.amount)} credit given, ${i.terms_days}-day terms.` }))
  // Stable sort: a bill comes before anything recorded on the same day.
  const entries = [...bills, ...customer.events].sort((a, b) => a.date.localeCompare(b.date))
  return (
    <section className="panel">
      <h3>Timeline</h3>
      <ol>
        {entries.map((e, i) => (
          <li key={i}>
            <time>{formatDate(e.date)}</time>
            <span className={'kind ' + e.type}>{KINDS[e.type]}</span>
            <p>
              {e.text}
              {e.type === 'message' && e.strategy && (
                <span className="strategy">{e.strategy} <Chip label={outcome(customer, e)} /></span>
              )}
            </p>
          </li>
        ))}
      </ol>
    </section>
  )
}
