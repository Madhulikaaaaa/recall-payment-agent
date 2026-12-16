import { ArrowRight, Clock, HandCoins, Users, XCircle } from 'lucide-react'
import { Columns, Donut } from './Charts.jsx'
import { advise, openInvoice, rupees } from './advice.js'
import { daysLate, isOverdue, missedCount, owed, today } from './store.js'

const sum = (list) => list.reduce((s, c) => s + owed(c), 0)

export default function Today({ customers, onOpen }) {
  // Missed promises first, then the largest overdue amounts.
  const queue = customers.filter(isOverdue).sort((a, b) => missedCount(b) - missedCount(a) || owed(b) - owed(a))
  const late = (c) => daysLate(openInvoice(c).due_date)
  const ageing = [
    ['1–15 days', 1, 15],
    ['16–45 days', 16, 45],
    ['Over 45 days', 46, Infinity],
  ].map(([label, from, to]) => [label, sum(queue.filter((c) => late(c) >= from && late(c) <= to))])
  const events = customers.flatMap((c) => c.events)
  const count = (type) => events.filter((e) => e.type === type).length

  return (
    <>
      <header className="title">
        <div>
          <span className="mono">Workspace</span>
          <h2>Today</h2>
        </div>
        <div className="pills">
          <span className="pill">{customers.length} customers</span>
          <span className="pill violet">Sample data</span>
        </div>
      </header>

      <div className="bento">
        <section className="hero">
          <span className="mono">Money waiting</span>
          <strong>{rupees(sum(customers))}</strong>
          <p>in unpaid bills. Recall keeps every promise made against it, so you know who to ask and how.</p>
          <div>
            <span>{customers.filter((c) => owed(c) > 0).length} open accounts</span>
            <span>{count('promise')} promises logged</span>
          </div>
        </section>
        <Tile tone="lime" icon={Clock} label="Overdue" value={rupees(sum(queue))} note="past the due date" />
        <Tile tone="pink" icon={XCircle} label="Missed promises" value={count('broken_promise')} note="dates agreed, not paid" />
        <Tile icon={Users} label="To contact" tone="violet" value={queue.length} note="customers today" />
        <Tile icon={HandCoins} label="Payments" value={count('payment')} note="recorded so far" />
      </div>

      <section className="panel">
        <h3>Who owes the most</h3>
        <Columns customers={customers} onOpen={onOpen} />
      </section>

      <div className="split">
        <section className="panel">
          <h3>Who to contact first</h3>
          {queue.length === 0 && <p className="muted">Nothing is overdue.</p>}
          {queue.map((c) => (
            <button className="task" key={c.id} onClick={() => onOpen(c.id)}>
              <span className="who">
                <strong>{c.business}</strong>
                <small>{advise(c, today, true).title}</small>
              </span>
              <span className="money">
                <strong>{rupees(owed(c))}</strong>
                <small>{late(c)} {late(c) === 1 ? 'day' : 'days'} late</small>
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

function Tile({ tone = '', icon: Icon, label, value, note }) {
  return (
    <section className={'tile ' + tone}>
      <span className="mono">{label}</span>
      <span className="badge"><Icon size={17} /></span>
      <strong>{value}</strong>
      <small>{note}</small>
    </section>
  )
}
