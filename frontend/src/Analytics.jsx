import Headline from './Headline.jsx'
import { Columns, Donut } from './Charts.jsx'
import { promises } from './history.js'
import { daysLate, isOverdue, owed, today } from './store.js'
import { openInvoice, rupees } from './advice.js'
import { recoveredAfterMessages, strategyLeaderboard, totals } from './analytics.js'

export default function Analytics({ customers, memories, onOpen }) {
  const t = totals(customers)
  const recovered = recoveredAfterMessages(customers)
  const board = strategyLeaderboard(customers).slice(0, 6)
  const kept = customers.flatMap((c) => promises(c, today)).filter((p) => p.status === 'Paid').length
  const topWorked = board[0]?.worked ?? 0

  const late = (c) => daysLate(openInvoice(c).due_date)
  const ageing = [
    ['1–15 days', 1, 15],
    ['16–45 days', 16, 45],
    ['Over 45 days', 46, Infinity],
  ].map(([label, from, to]) => [label, customers.filter((c) => isOverdue(c) && late(c) >= from && late(c) <= to).reduce((s, c) => s + owed(c), 0)])

  return (
    <>
      <Headline
        title={memories != null ? 'Memories in Hindsight' : 'Interactions recorded'}
        value={memories ?? t.interactions}
        text={`${rupees(recovered)} was paid after a reminder or an offer. ${kept} of ${t.promises} promises were kept, and ${t.misses} were missed.`}
      />

      <section className="panel">
        <h3>Which approaches have led to payment</h3>
        {board.length === 0 && <p className="muted">No messages with a tagged approach yet. Send a reminder to start the record.</p>}
        {board.map((row) => (
          <div className="task" key={row.strategy}>
            <span className="who">
              <strong>{row.strategy}</strong>
              <small>tried {row.tried} {row.tried === 1 ? 'time' : 'times'}</small>
            </span>
            <span className="bar"><span style={{ width: `${topWorked ? (row.worked / topWorked) * 100 : 0}%` }} /></span>
            <span className="money"><strong>{row.worked}</strong><small>led to payment</small></span>
          </div>
        ))}
      </section>

      <section className="panel chart">
        <h3>Who owes the most</h3>
        <Columns customers={customers} onOpen={onOpen} />
      </section>

      <section className="panel">
        <h3>How late is the money?</h3>
        <Donut data={ageing} />
      </section>
    </>
  )
}
