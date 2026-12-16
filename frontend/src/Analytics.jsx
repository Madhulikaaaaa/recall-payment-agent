import { Activity, CheckCircle2, HandCoins, MessageSquare, TrendingUp, XCircle } from 'lucide-react'
import { rupees } from './advice.js'
import { acceptedCount, recoveredAfterMessages, strategyLeaderboard, totals } from './analytics.js'

export default function Analytics({ customers, memories }) {
  const t = totals(customers)
  const accepted = acceptedCount(customers)
  const recovered = recoveredAfterMessages(customers)
  const board = strategyLeaderboard(customers)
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

      <div className="bento">
        <section className="hero">
          <span className="mono">In Hindsight</span>
          <strong>{memories ?? t.interactions}</strong>
          <p>{memories != null ? 'memories saved in Hindsight after your last sync' : 'customer interactions recorded (press Sync memory to save them to Hindsight)'}</p>
          <div>
            <span>{t.messages} messages sent</span>
            <span>{t.replies} replies received</span>
          </div>
        </section>
        <Tile tone="lime" icon={CheckCircle2} label="Promises kept" value={t.payments} note={`out of ${t.promises} made`} />
        <Tile tone="pink" icon={XCircle} label="Promises missed" value={t.misses} note="dates agreed, not paid" />
        <Tile tone="violet" icon={HandCoins} label="Recovered after a message" value={rupees(recovered)} note="paid after a reminder or offer" />
        <Tile icon={MessageSquare} label="Recommendations sent" value={accepted} note="marked as sent by the owner" />
      </div>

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
        <table>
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
        </table>
      </section>

      <section className="panel muted">
        <Activity size={14} /> Figures are counted from the recorded events. Only sync the sample data to see them in Hindsight too.
      </section>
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
