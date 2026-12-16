import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import data from '../../backend/data/sample_data.json'
import { advise, balance, formatDate, openInvoice, rupees, status } from './advice.js'

const ease = [0.25, 0.1, 0.25, 1]
const KINDS = { promise: 'Promise', broken_promise: 'Missed promise', payment: 'Payment', reply: 'Reply', message: 'You sent' }

const due = (c) => c.invoices.reduce((sum, i) => sum + balance(i), 0)

export default function App() {
  const [customers, setCustomers] = useState(data.customers)
  const [selectedId, setSelectedId] = useState(data.customers[0].id)
  const [memory, setMemory] = useState(false)

  const customer = customers.find((c) => c.id === selectedId)
  const invoice = openInvoice(customer)
  const advice = advise(customer, data.today, memory)
  const overdue = customers.filter((c) => openInvoice(c)?.due_date < data.today)
  const missed = customers.reduce((n, c) => n + c.events.filter((e) => e.type === 'broken_promise').length, 0)

  // A payment also reduces what is still owed on that bill.
  const addEvent = ({ amount = 0, ...event }) =>
    setCustomers((list) =>
      list.map((c) =>
        c.id !== selectedId
          ? c
          : {
              ...c,
              events: [...c.events, event],
              invoices: c.invoices.map((i) =>
                i.id === event.invoice_id ? { ...i, paid: Math.min(i.amount, i.paid + amount) } : i,
              ),
            },
      ),
    )

  return (
    <div className="app">
      <aside>
        <div className="brand">
          <span className="logo">R</span>
          <div>
            <h1>Recall</h1>
            <p>Remembers every promise.</p>
          </div>
        </div>
        <span className="eyebrow">Customers · by amount due</span>
        <nav>
          {[...customers].sort((a, b) => due(b) - due(a)).map((c) => {
            const s = status(c, data.today)
            return (
              <button key={c.id} className={c.id === selectedId ? 'row active' : 'row'} onClick={() => setSelectedId(c.id)}>
                {c.id === selectedId && <motion.span layoutId="selected" className="highlight" transition={{ duration: 0.35, ease }} />}
                <span className="avatar">{c.name[0]}</span>
                <span className="who">
                  <strong>{c.name}</strong>
                  <small>{c.business}</small>
                </span>
                <span className="money">
                  <strong>{rupees(due(c))}</strong>
                  <small className={'pill ' + s.tone}>{s.label}</small>
                </span>
              </button>
            )
          })}
        </nav>
        <footer>All customers and records are made up.</footer>
      </aside>

      <div className="content">
        <div className="stats">
          <Stat label="Money waiting" value={rupees(customers.reduce((s, c) => s + due(c), 0))} />
          <Stat label="Overdue customers" value={overdue.length} />
          <Stat label="Missed promises" value={missed} tone="bad" />
        </div>

        <main>
          <div className="title">
            <div>
              <h2>{customer.business}</h2>
              <Trail events={customer.events} />
              {invoice && (
                <p>
                  {invoice.id} · {rupees(balance(invoice))} · due {formatDate(invoice.due_date)}
                </p>
              )}
            </div>
            <div className="switch" role="group" aria-label="Memory">
              {[false, true].map((on) => (
                <button key={String(on)} className={memory === on ? 'on' : ''} aria-pressed={memory === on} onClick={() => setMemory(on)}>
                  {memory === on && <motion.span layoutId="thumb" className="thumb" transition={{ duration: 0.3, ease }} />}
                  <span>{on ? 'With memory' : 'Without memory'}</span>
                </button>
              ))}
            </div>
          </div>

          {advice && (
            <AnimatePresence mode="wait">
              <motion.section
                key={selectedId + memory + advice.title}
                className={memory ? 'card advice smart' : 'card advice'}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.22, ease }}
              >
                <span className="eyebrow">{memory ? '✦ Recalled from history' : 'Generic reminder'}</span>
                <h3>{advice.title}</h3>
                <blockquote>{advice.message}</blockquote>
                <p className="reason">{advice.reason}</p>
                {advice.evidence.length > 0 && (
                  <div className="evidence">
                    <span className="eyebrow">What it remembered</span>
                    {advice.evidence.map((e, i) => (
                      <div key={i}>
                        <time>{formatDate(e.date)}</time>
                        {e.text}
                      </div>
                    ))}
                  </div>
                )}
                <div className="actions">
                  <CopyButton text={advice.message} />
                  <small>Preview logic for now. AI is not connected yet.</small>
                </div>
              </motion.section>
            </AnimatePresence>
          )}

          {invoice && <ReplyBox key={selectedId} invoiceId={invoice.id} today={data.today} onAdd={addEvent} />}

          <section className="card">
            <span className="eyebrow">History</span>
            {customer.events.length === 0 && <p className="reason">Nothing recorded yet.</p>}
            <ol>
              {[...customer.events].reverse().map((e, i) => (
                <motion.li key={customer.events.length - i} className={e.type} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <time>{formatDate(e.date)}</time>
                  <div>
                    <strong>{KINDS[e.type]}</strong>
                    <p>{e.text}</p>
                  </div>
                </motion.li>
              ))}
            </ol>
          </section>
        </main>
      </div>
    </div>
  )
}

// One dot per promise, missed promise and payment, oldest first.
function Trail({ events }) {
  const marks = events.filter((e) => ['promise', 'broken_promise', 'payment'].includes(e.type))
  if (!marks.length) return null
  return (
    <div className="trail" aria-label="Payment history at a glance">
      {marks.map((e, i) => (
        <motion.i key={i} className={e.type} title={`${formatDate(e.date)}: ${e.text}`} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: i * 0.05, ease }} />
      ))}
      <span><i className="promise" /> promised <i className="broken_promise" /> missed <i className="payment" /> paid</span>
    </div>
  )
}

function Stat({ label, value, tone = '' }) {
  return (
    <div className={'stat ' + tone}>
      <small>{label}</small>
      <strong>{value}</strong>
    </div>
  )
}

function CopyButton({ text }) {
  const [done, setDone] = useState(false)
  const copy = () => navigator.clipboard.writeText(text).then(() => setDone(true), () => {})
  return (
    <button className="primary" onClick={copy}>
      {done ? 'Copied' : 'Copy message'}
    </button>
  )
}

function ReplyBox({ invoiceId, today, onAdd }) {
  const [type, setType] = useState('reply')
  const [text, setText] = useState('')
  const [amount, setAmount] = useState('')
  const paying = type === 'payment'
  const ready = paying ? Number(amount) > 0 : text.trim() !== ''
  const submit = (e) => {
    e.preventDefault()
    if (!ready) return
    const note = paying ? [`Paid ${rupees(Number(amount))}.`, text.trim()].join(' ').trim() : text.trim()
    onAdd({ date: today, type, invoice_id: invoiceId, text: note, amount: paying ? Number(amount) : 0 })
    setText('')
    setAmount('')
  }
  return (
    <form className="card reply" onSubmit={submit}>
      <span className="eyebrow">What happened?</span>
      <div>
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Type">
          {['reply', 'promise', 'broken_promise', 'payment'].map((k) => (
            <option key={k} value={k}>{KINDS[k]}</option>
          ))}
        </select>
        {paying && (
          <input className="amount" type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount ₹" aria-label="Amount paid" />
        )}
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Can I pay in parts?" aria-label="Details" />
        <button className="primary" disabled={!ready}>Remember</button>
      </div>
    </form>
  )
}
