// Side-by-side view: same customer, same bill, memory off and memory on.
// Lets a judge see at a glance what Hindsight adds.
import { useEffect, useMemo, useState } from 'react'
import { ArrowLeftRight } from 'lucide-react'
import { advise, balance, formatDate, openInvoice, rupees } from './advice.js'
import { post } from './api.js'
import { today } from './store.js'

const tidy = (memory) => {
  const [text, ...details] = memory.split(' | ')
  const date = details.join(' ').match(/When: (\d{4}-\d{2}-\d{2})/)?.[1]
  return { text, date }
}

export default function MemoryTest({ customers, backend }) {
  // The most interesting customer to start with is the one with the most history.
  const withHistory = customers.filter((c) => c.events.length > 0 && openInvoice(c))
  const [id, setId] = useState(() => withHistory.sort((a, b) => b.events.length - a.events.length)[0]?.id)
  const customer = customers.find((c) => c.id === id)
  const invoice = customer && openInvoice(customer)

  return (
    <>
      <header className="title">
        <div>
          <span className="mono">The memory test</span>
          <h2>Memory off vs memory on</h2>
          <p className="muted">Same customer. Same bill. Only the memory changes.</p>
        </div>
        <div className="segment">
          <select value={id || ''} onChange={(e) => setId(e.target.value)} aria-label="Customer">
            {withHistory.map((c) => (
              <option key={c.id} value={c.id}>{c.name} — {c.business}</option>
            ))}
          </select>
        </div>
      </header>

      {!customer || !invoice ? (
        <section className="panel muted">Pick a customer with an open bill to compare.</section>
      ) : (
        <>
          <section className="panel">
            <h3>{customer.business}</h3>
            <p className="muted">
              {invoice.id} · {rupees(balance(invoice))} unpaid, due {formatDate(invoice.due_date)} ·
              {' '}{customer.events.filter((e) => e.type === 'broken_promise').length} missed promises ·
              {' '}{customer.events.filter((e) => e.type === 'payment').length} payments on record
            </p>
          </section>

          <div className="split even">
            <Side customer={customer} invoice={invoice} backend={backend} useMemory={false} />
            <Side customer={customer} invoice={invoice} backend={backend} useMemory={true} />
          </div>

          <section className="panel muted">
            <ArrowLeftRight size={14} /> Left side has no history to draw on, so it falls back to a plain reminder. Right side uses Hindsight: reflect synthesises the past, recall finds the exact events, Groq writes the message.
          </section>
        </>
      )}
    </>
  )
}

function Side({ customer, invoice, backend, useMemory }) {
  const live = useMemory ? backend?.memory : backend?.ai
  const [result, setResult] = useState(null)
  const key = useMemo(() => JSON.stringify([customer.id, useMemory]), [customer, useMemory])

  useEffect(() => {
    if (!live) { setResult(null); return }
    let current = true
    setResult(null)
    post('advice', { customer, today, use_memory: useMemory }, 120000).then(
      (a) => current && setResult({ ...a, evidence: a.evidence.map(tidy) }),
      () => current && setResult({ offline: true }),
    )
    return () => { current = false }
  }, [key, live])

  const fallback = advise(customer, today, useMemory)
  const advice = result && !result.offline ? result : {
    title: fallback.title, message: fallback.message, reason: fallback.reason,
    amount: null, follow_up_date: null, evidence: [], confidence: 'low', basis: 'rules only',
  }
  const source = useMemory
    ? (result && !result.offline ? 'Hindsight reflect on this history, written by Groq' : 'Offline preview: fixed rules')
    : (result && !result.offline ? 'Written by Groq with no memory' : 'Offline preview: fixed rules')

  return (
    <section className={useMemory ? 'panel advice smart' : 'panel advice'}>
      <small className="label">{useMemory ? 'Memory ON' : 'Memory OFF'}</small>
      <h3>{advice.title}</h3>
      <small className="source">{source}</small>
      <p className="message">{advice.message}</p>
      <p className="muted">{advice.reason}</p>
      <div className="plan">
        {advice.amount != null && <span>Ask for <strong>{rupees(advice.amount)}</strong></span>}
        {advice.follow_up_date && <span>Check again <strong>{formatDate(advice.follow_up_date)}</strong></span>}
        <span>Confidence <strong>{advice.confidence}</strong></span>
      </div>
      {useMemory && (
        <div className="evidence">
          <small className="label">Memories used</small>
          {advice.evidence.length === 0 && <p className="muted">No memories retrieved yet.{' '}
            {live ? 'Press Sync memory first.' : 'Backend offline.'}
          </p>}
          {advice.evidence.map((e, i) => (
            <p key={i}>
              {e.date && <time>{formatDate(e.date)}</time>}
              {e.text}
            </p>
          ))}
        </div>
      )}
    </section>
  )
}
