import { ArrowRight, Bell, Clock, HandCoins, Users, XCircle } from 'lucide-react'
import Mosaic from './Mosaic.jsx'
import { Columns, Donut } from './Charts.jsx'
import { advise, formatDate, openInvoice, rupees } from './advice.js'
import { collectedInMonth, promises } from './history.js'
import { alerts } from './promises.js'
import { planRound } from './round.js'
import { daysLate, isOverdue, ledger, missedCount, owed, shop, today } from './store.js'

const sum = (list) => list.reduce((s, c) => s + owed(c), 0)

export default function Today({ customers, onOpen, onRound }) {
  const queue = customers.filter(isOverdue)
  const late = (c) => daysLate(openInvoice(c).due_date)
  const ageing = [
    ['1–15 days', 1, 15],
    ['16–45 days', 16, 45],
    ['Over 45 days', 46, Infinity],
  ].map(([label, from, to]) => [label, sum(queue.filter((c) => late(c) >= from && late(c) <= to))])
  const events = customers.flatMap((c) => c.events)
  const count = (type) => events.filter((e) => e.type === type).length

  const plan = planRound(customers, today)
  const doing = (action) => plan.filter((p) => p.decision.action === action).length
  const contact = plan.filter((p) => p.decision.action !== 'wait')
  const proactive = alerts(customers, today)

  const upcoming = customers
    .flatMap((c) => promises(c, today).filter((p) => p.status === 'Upcoming' && owed(c) > 0).map((p) => ({ ...p, customer: c })))
    .sort((a, b) => (a.promise_date ?? '').localeCompare(b.promise_date ?? ''))
  const repeat = customers.filter((c) => missedCount(c) >= 2 && owed(c) > 0)

  return (
    <>
      <header className="title">
        <div>
          <span className="mono">{[shop.name, shop.place].filter(Boolean).join(', ')}</span>
          <h2>Today</h2>
        </div>
        <div className="pills">
          <span className="pill">{customers.length} customers</span>
          <span className="pill violet">{ledger === 'demo' ? 'Demo ledger' : formatDate(today)}</span>
        </div>
      </header>

      <Mosaic
        label="Money waiting"
        value={rupees(sum(customers))}
        text="in unpaid bills. Recall keeps every promise made against it, so you know who to ask and how."
        facts={[`${customers.filter((c) => owed(c) > 0).length} open accounts`, `${count('promise')} promises logged`]}
        tiles={[
          { tone: 'lime', icon: Clock, label: 'Overdue', value: rupees(sum(queue)), note: 'past the due date' },
          { tone: 'pink', icon: XCircle, label: 'Missed promises', value: count('broken_promise'), note: 'dates agreed, not paid' },
          { tone: 'violet', icon: Users, label: 'To contact', value: contact.length, note: 'customers today' },
          { tone: 'plain', icon: HandCoins, label: 'Collected', value: rupees(collectedInMonth(customers, today)), note: 'received this month' },
        ]}
      />

      {plan.length > 0 && (
        <button className="round-call" onClick={onRound}>
          <span>
            <strong>Recall has a plan for today</strong>
            <small>{doing('send')} to message, {doing('call')} to call, {doing('visit')} to visit, {doing('wait')} to leave alone</small>
          </span>
          <ArrowRight size={34} />
        </button>
      )}

      {proactive.length > 0 && (
        <section className="panel proactive-alerts">
          <h3><Bell size={16} /> Agent alerts</h3>
          <p className="muted">The system spotted these — no manual check needed.</p>
          {proactive.map((a, i) => (
            <button className={'alert-row ' + a.type} key={i} onClick={() => onOpen(a.customer.id)}>
              <span className="alert-icon">{a.icon}</span>
              <span className="alert-body">
                <strong>{a.title}</strong>
                <small>{a.detail}</small>
              </span>
              <ArrowRight size={16} />
            </button>
          ))}
        </section>
      )}

      <div className="split even">
        <section className="panel">
          <h3>Promised payments coming up</h3>
          {upcoming.length === 0 && <p className="muted">No open promises.</p>}
          {upcoming.map((p, i) => (
            <button className="task" key={i} onClick={() => onOpen(p.customer.id)}>
              <span className="who"><strong>{p.customer.business}</strong><small>{p.promise_date ? `Due ${formatDate(p.promise_date)}` : 'No date given'}</small></span>
              <span className="money"><strong>{rupees(owed(p.customer))}</strong></span>
              <ArrowRight size={16} />
            </button>
          ))}
        </section>
        <section className="panel">
          <h3>Keeps missing promises</h3>
          {repeat.length === 0 && <p className="muted">Nobody has missed two or more.</p>}
          {repeat.map((c) => (
            <button className="task" key={c.id} onClick={() => onOpen(c.id)}>
              <span className="who"><strong>{c.business}</strong><small>{missedCount(c)} promises missed</small></span>
              <span className="money"><strong>{rupees(owed(c))}</strong></span>
              <ArrowRight size={16} />
            </button>
          ))}
        </section>
      </div>

      <section className="panel chart">
        <h3>Who owes the most</h3>
        <Columns customers={customers} onOpen={onOpen} />
      </section>

      <div className="split">
        <section className="panel">
          <h3>Who to contact first</h3>
          {contact.length === 0 && <p className="muted">Nobody needs chasing today.</p>}
          {contact.map(({ customer: c, decision }) => (
            <button className="task" key={c.id} onClick={() => onOpen(c.id)}>
              <span className="who">
                <strong>{c.business}</strong>
                <small>{decision.action === 'visit' ? 'Go in person' : advise(c, today, true).title}</small>
              </span>
              <span className="money">
                <strong>{rupees(owed(c))}</strong>
                <small>{late(c) > 0 ? `${late(c)} ${late(c) === 1 ? 'day' : 'days'} late` : `Due ${formatDate(openInvoice(c).due_date)}`}</small>
              </span>
              <ArrowRight size={16} />
            </button>
          ))}
        </section>
        <section className="panel">
          <h3>How late is the money?</h3>
          <Donut data={ageing} />
        </section>
      </div>
    </>
  )
}
