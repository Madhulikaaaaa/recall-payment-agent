import { ArrowRight } from 'lucide-react'
import Headline from './Headline.jsx'
import { formatDate, rupees } from './advice.js'
import { collectedInMonth, promises } from './history.js'
import { outlook, pakka } from './pakka.js'
import { alerts } from './promises.js'
import { planRound } from './round.js'
import { isOverdue, owed, today } from './store.js'

const sum = (list) => list.reduce((s, c) => s + owed(c), 0)

export default function Today({ customers, onOpen, onRound }) {
  const open = customers.filter((c) => owed(c) > 0)
  const plan = planRound(customers, today)
  const doing = (action) => plan.filter((p) => p.decision.action === action).length
  const contact = plan.length - doing('wait')

  // Dates that slipped by first, then the ones still ahead.
  const late = alerts(customers, today).filter((a) => a.type === 'overdue').map((a) => ({ ...a.promise, customer: a.customer, late: true }))
  const ahead = customers
    .flatMap((c) => promises(c, today).filter((p) => p.status === 'Upcoming' && owed(c) > 0).map((p) => ({ ...p, customer: c })))
    .sort((a, b) => (a.promise_date ?? '').localeCompare(b.promise_date ?? ''))
  const promised = [...late, ...ahead].slice(0, 5)

  const next = outlook(customers, today)

  return (
    <>
      <Headline
        title="Money waiting"
        value={rupees(sum(customers))}
        text={`${open.length} open bills. ${rupees(sum(customers.filter(isOverdue)))} is overdue, and ${rupees(collectedInMonth(customers, today))} came in this month.`}
      />

      {plan.length > 0 && (
        <button className="round-call" onClick={onRound}>
          <span>
            <strong>{contact ? `${contact} ${contact === 1 ? 'person' : 'people'} to contact today` : 'Nobody to chase today'}</strong>
            <small>Recall says leave the other {doing('wait')} alone for now.</small>
          </span>
          <ArrowRight size={44} />
        </button>
      )}

      <section className="plain-list">
        <h3>Promised next</h3>
        {next.promised > 0 && (
          <p className="outlook">
            {rupees(next.promised)} is promised. Going by past promises, expect <strong>{rupees(next.likely)}</strong>.
            {next.untested > 0 && ` ${rupees(next.untested)} is from people whose word is still untested.`}
          </p>
        )}
        {promised.length === 0 && <p className="muted">No open promises.</p>}
        {promised.map((p, i) => (
          <button className="task" key={i} onClick={() => onOpen(p.customer.id)}>
            <span className="who"><strong>{p.customer.name}</strong><small>{p.customer.business}</small></span>
            <span className="word-for">{pakka(p.customer, today)?.word ?? 'First promise'}</span>
            <span className={p.late ? 'when late' : 'when'}>{!p.promise_date ? 'No date given' : p.late ? `${formatDate(p.promise_date)}, not paid` : formatDate(p.promise_date)}</span>
            <span className="money"><strong>{rupees(owed(p.customer))}</strong></span>
          </button>
        ))}
      </section>
    </>
  )
}
