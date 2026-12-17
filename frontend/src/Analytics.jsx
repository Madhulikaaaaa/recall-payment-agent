import Headline from './Headline.jsx'
import { Columns, Donut } from './Charts.jsx'
import { promises } from './history.js'
import { daysLate, isOverdue, owed, today } from './store.js'
import { openInvoice, rupees } from './advice.js'
import { acceptedCount, recoveredAfterMessages, totals } from './analytics.js'
import { lessons } from './lessons.js'

export default function Analytics({ customers, onOpen }) {
  const t = totals(customers)
  const recovered = recoveredAfterMessages(customers)
  const days = lessons(customers).filter((l) => l.worked).map((l) => l.days).sort((a, b) => a - b)
  const usual = days[Math.floor(days.length / 2)]
  const approved = acceptedCount(customers)
  const kept = customers.flatMap((c) => promises(c, today)).filter((p) => p.status === 'Paid').length

  const late = (c) => daysLate(openInvoice(c).due_date)
  const ageing = [
    ['1–15 days', 1, 15],
    ['16–45 days', 16, 45],
    ['Over 45 days', 46, Infinity],
  ].map(([label, from, to]) => [label, customers.filter((c) => isOverdue(c) && late(c) >= from && late(c) <= to).reduce((s, c) => s + owed(c), 0)])

  return (
    <>
      <Headline
        title="Came in after your messages"
        value={rupees(recovered)}
        text={`${days.length} messages led to payment${days.length ? `, usually within ${usual} ${usual === 1 ? 'day' : 'days'}` : ''}. ${kept} of ${t.promises} promises were kept.${approved ? ` You approved ${approved} ${approved === 1 ? 'message' : 'messages'} here.` : ''}`}
      />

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
