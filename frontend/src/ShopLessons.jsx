// What Recall has learned beyond one customer: what works in this shop, and how its owner writes.
import { useEffect, useState } from 'react'
import { formatDate } from './advice.js'
import { post } from './api.js'
import { headlines, lessons, patterns } from './lessons.js'
import { shopId, writerId } from './store.js'

const times = (r) => `${r.worked} of ${r.tried}`

export function YourShop({ customers, backend }) {
  const list = lessons(customers)
  const { best, waste } = headlines(list)
  const rows = patterns(list).filter((p) => p.rows.length)
  if (!rows.length)
    return <section className="panel"><h3>Nothing to compare yet</h3><p className="muted">Once a few messages have led to payment, or failed to, the pattern shows here.</p></section>
  return (
    <>
      {best && (
        <section className="finding">
          <p>{best.label}</p>
          <h3>{best.approach} worked {times(best)} times</h3>
          {waste && <p>Least useful: {waste.approach}, {times(waste)} ({waste.label.toLowerCase()}).</p>}
        </section>
      )}
      <section className="plain-list">
        <h3>Best move in each situation</h3>
        {rows.map((p) => (
          <div className="task" key={p.key}>
            <span className="who"><strong>{p.label}</strong></span>
            <span className="move">{p.rows[0].worked ? p.rows[0].approach : 'Nothing has worked yet'}</span>
            <span className="money"><strong>{times(p.rows[0])}</strong></span>
          </div>
        ))}
        <p className="muted">Counted from {list.length} messages with a known result. Small numbers, so treat them as a guide. New customers get advice from this, and no customer is ever named.</p>
      </section>
      {backend.memory && <Conclusion topic="lessons" id={shopId} title="What Hindsight makes of it" empty="Press Sync memory first, so Hindsight has your shop’s results." />}
    </>
  )
}

export function YourStyle({ edits, backend, onRound }) {
  if (!edits.length)
    return (
      <section className="finding">
        <h3>Change a message and Recall learns how you write</h3>
        <p>Say “Namaste” instead of “Hi”, or switch to Hinglish. The next drafts follow.</p>
        <button className="go" onClick={onRound}>Open the daily round</button>
      </section>
    )
  return (
    <>
      {edits.slice(-2).reverse().map((e, i) => (
        <section className="edit" key={i}>
          <div><small>Recall wrote</small><p>{e.draft}</p></div>
          <div><small>You sent, {formatDate(e.date)}</small><p>{e.sent}</p></div>
        </section>
      ))}
      {backend.memory
        ? <Conclusion key={edits.length} topic="style" id={writerId()} title="What Hindsight learned about you" empty="Nothing learned yet." start />
        : <p className="muted">Your {edits.length === 1 ? 'edit is' : `${edits.length} edits are`} kept in this browser. New drafts follow your style once Hindsight and Groq are connected.</p>}
    </>
  )
}

function Conclusion({ topic, id, title, empty, start = false }) {
  const [state, setState] = useState({ status: 'idle' })
  const ask = () => {
    setState({ status: 'busy' })
    post('learned', { id, topic }, 120000).then(
      ({ answer }) => setState({ status: 'done', answer }),
      () => setState({ status: 'failed' }),
    )
  }
  useEffect(() => { if (start) ask() }, [])
  return (
    <section className="conclusion">
      <h3>{title}</h3>
      {state.status === 'done'
        ? (state.answer?.trim() || empty).split('\n').filter((l) => l.trim()).map((l, i) => <p key={i}>{l}</p>)
        : state.status === 'busy' ? <p role="status">Thinking over everything so far…</p>
          : <>
              {state.status === 'failed' && <p role="alert">Hindsight did not answer.</p>}
              <button className="secondary" onClick={ask}>Ask Hindsight</button>
            </>}
    </section>
  )
}
