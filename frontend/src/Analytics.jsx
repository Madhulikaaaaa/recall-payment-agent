import { Activity, CheckCircle2, HandCoins, MessageSquare, XCircle } from 'lucide-react'
import Mosaic from './Mosaic.jsx'
import { promises } from './history.js'
import { today } from './store.js'
import { rupees } from './advice.js'
import { acceptedCount, recoveredAfterMessages, strategyLeaderboard, totals } from './analytics.js'

export default function Analytics({ customers, memories }) {
  const t = totals(customers)
  const accepted = acceptedCount(customers)
  const recovered = recoveredAfterMessages(customers)
  const board = strategyLeaderboard(customers)
  const kept = customers.flatMap((c) => promises(c, today)).filter((p) => p.status === 'Paid').length
  const topWorked = board[0]?.worked ?? 0

  return (
    <>
      <header className="title">
        <div>
          <span className="mono">Learning loop</span>
          <h2>Analytics</h2>
        </div>
        <div className="pills">
          <span className="pill">{customers.length} customers</span>
          <span className="pill violet">Figures from the recorded events</span>
        </div>
      </header>

      <Mosaic
        label="In Hindsight"
        value={memories ?? t.interactions}
        text={memories != null ? 'memories saved in Hindsight after your last sync' : 'customer interactions recorded (press Sync memory to save them to Hindsight)'}
        facts={[`${t.messages} messages sent`, `${t.replies} replies received`]}
        tiles={[
          { tone: 'lime', icon: HandCoins, label: 'Recovered after a message', value: rupees(recovered), note: 'paid after a reminder or offer' },
          { tone: 'pink', icon: XCircle, label: 'Promises missed', value: t.misses, note: 'dates agreed, not paid' },
          { tone: 'violet', icon: MessageSquare, label: 'Sent by you', value: accepted, note: 'recommendations marked as sent' },
          { tone: 'plain', icon: CheckCircle2, label: 'Promises kept', value: kept, note: `out of ${t.promises} made` },
        ]}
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

      <section className="panel">
        <h3>Who responds to what</h3>
        <p className="muted">The shape of the message that led to payment for each customer, from their own history.</p>
        <div className="scroll"><table>
          <thead><tr><th>Customer</th><th>Approach that worked</th><th>Tries</th></tr></thead>
          <tbody>
            {customers.map((c) => {
              const first = strategyLeaderboard([c])[0]
              return (
                <tr key={c.id}>
                  <td><strong>{c.name}</strong><small>{c.business}</small></td>
                  <td>{first ? first.strategy : <span className="muted">No message with a tagged approach yet</span>}</td>
                  <td>{first ? `${first.worked} of ${first.tried}` : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table></div>
      </section>

      <section className="panel muted">
        <Activity size={14} /> Figures are counted from the recorded events. Press Sync to store them in Hindsight too.
      </section>
    </>
  )
}
