import { advise, openInvoice, rupees } from './advice.js'
import { daysLate, isOverdue, missedCount, owed, today } from './store.js'

export default function Today({ customers, onOpen }) {
  // Missed promises first, then the largest overdue amounts.
  const queue = customers
    .filter(isOverdue)
    .sort((a, b) => missedCount(b) - missedCount(a) || owed(b) - owed(a))
  const total = (list) => rupees(list.reduce((s, c) => s + owed(c), 0))
  const ageing = [
    ['1 to 15 days late', 1, 15],
    ['16 to 45 days late', 16, 45],
    ['Over 45 days late', 46, Infinity],
  ].map(([label, from, to]) => [
    label,
    total(queue.filter((c) => daysLate(openInvoice(c).due_date) >= from && daysLate(openInvoice(c).due_date) <= to)),
  ])

  return (
    <>
      <h2>Today’s follow-ups</h2>
      <div className="stats">
        <Stat tone="accent" label="Money waiting" value={total(customers)} />
        <Stat tone="amber" label="Overdue" value={total(queue)} />
        <Stat tone="red" label="Missed promises" value={customers.reduce((n, c) => n + missedCount(c), 0)} />
      </div>
      <section className="panel">
        <h3>How late is the money?</h3>
        <div className="ageing">
          {ageing.map(([label, value]) => (
            <div key={label}>
              <small>{label}</small>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      </section>
      <section className="panel">
        <h3>Who to contact first</h3>
        {queue.length === 0 && <p className="muted">Nothing is overdue.</p>}
        {queue.map((c, i) => (
          <button className="task" key={c.id} onClick={() => onOpen(c.id)}>
            <span className="rank">{i + 1}</span>
            <span className="who">
              <strong>{c.business}</strong>
              <small>{advise(c, today, true).title}</small>
            </span>
            <span className="money">
              <strong>{rupees(owed(c))}</strong>
              <small>{daysLate(openInvoice(c).due_date)} {daysLate(openInvoice(c).due_date) === 1 ? 'day' : 'days'} late</small>
            </span>
          </button>
        ))}
      </section>
    </>
  )
}

function Stat({ label, value, tone }) {
  return (
    <div className={'panel stat ' + tone}>
      <small>{label}</small>
      <strong>{value}</strong>
    </div>
  )
}
