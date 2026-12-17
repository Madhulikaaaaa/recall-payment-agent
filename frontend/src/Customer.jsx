import { useEffect, useState } from 'react'
import { AlertTriangle, Footprints, Hourglass, Zap, TrendingUp, Clock, FileText } from 'lucide-react'
import { advise, balance, formatDate, openInvoice, rupees } from './advice.js'
import { decide } from './round.js'
import { fromShop, missedCount, today } from './store.js'
import { adviseWithShop } from './lessons.js'
import { readLines } from './Import.jsx'
import { post } from './api.js'
import { behaviourScore } from './score.js'
import { whatIf, worksFor } from './analytics.js'
import { stages } from './evolution.js'
import Ask from './Ask.jsx'
import PromiseTracker from './PromiseTracker.jsx'
import ConflictBanner from './ConflictBanner.jsx'
import { Bills, Records, Timeline } from './Profile.jsx'

const KINDS = { promise: 'Promise', broken_promise: 'Missed promise', payment: 'Payment', reply: 'Reply', message: 'You sent', feedback: 'Feedback' }

const TABS = [
  { id: 'action', label: 'Action', icon: Zap },
  { id: 'insights', label: 'Insights', icon: TrendingUp },
  { id: 'history', label: 'History', icon: Clock },
  { id: 'details', label: 'Details', icon: FileText },
]

// The daily round can say "not today". Show that before any message to send.
function PlanNote({ decision }) {
  if (decision?.action !== 'wait' && decision?.action !== 'visit') return null
  const wait = decision.action === 'wait'
  return (
    <section className={'plan-note ' + decision.action}>
      {wait ? <Hourglass size={30} /> : <Footprints size={30} />}
      <div>
        <strong>{wait ? `Leave alone until ${formatDate(decision.until)}` : 'Go in person'}</strong>
        <p>{decision.reason} {wait ? 'The suggestion below is for after that.' : 'The message below is a fallback.'}</p>
      </div>
    </section>
  )
}

export default function Customer({ customer, customers, memory, setMemory, onAdd, onEdit, backend, synced }) {
  const invoice = openInvoice(customer)
  const { advice, source } = useAdvice(customer, customers, memory, backend, synced)
  const promises = customer.events.filter((e) => e.type === 'promise').length
  const payments = customer.events.filter((e) => e.type === 'payment').length
  const [tab, setTab] = useState('action')

  return (
    <>
      {/* ── Header ─────────────────────────────────────── */}
      <div className="cust-header">
        <div className="cust-header-left">
          <span className="mono">Customer · {customer.name}</span>
          <h2>{customer.business}</h2>
          <p className="muted">
            {invoice ? `${invoice.id} · ${rupees(balance(invoice))} · due ${formatDate(invoice.due_date)}` : 'Fully paid'}
          </p>
        </div>
        <div className="segment" role="group" aria-label="Memory">
          {[false, true].map((on) => (
            <button key={String(on)} className={memory === on ? 'on' : ''} aria-pressed={memory === on} onClick={() => setMemory(on)}>
              {on ? 'With memory' : 'Without memory'}
            </button>
          ))}
        </div>
      </div>

      {/* ── Stats strip ────────────────────────────────── */}
      <div className="cust-stats">
        {[['Promises made', promises, 'amber'], ['Promises missed', missedCount(customer), 'red'], ['Payments made', payments, 'green']].map(([label, value, tone]) => (
          <div className={'cust-stat ' + tone} key={label}>
            <small>{label}</small>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      {/* ── Tabs ───────────────────────────────────────── */}
      <div className="cust-tabs" role="tablist">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            className={'cust-tab' + (tab === id ? ' on' : '')}
            onClick={() => setTab(id)}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>

      {/* ── Tab panels ─────────────────────────────────── */}
      <div className="cust-panel" role="tabpanel">

        {tab === 'action' && (
          <>
            {memory && <PlanNote decision={decide(customer, today)} />}
            {invoice && !advice && <section className="panel muted">Recall is thinking…</section>}
            {advice && <Advice key={`${memory} ${advice.message}`} source={source} advice={advice} memory={memory} onSent={onAdd} onEdit={onEdit} invoiceId={invoice.id} />}
            {invoice && <ReplyForm invoiceId={invoice.id} onAdd={onAdd} ai={backend.ai} />}
            {backend.memory && <Ask key={customer.id} customer={customer} />}
          </>
        )}

        {tab === 'insights' && (
          <>
            <Score customer={customer} />
            <WhatIf customer={customer} />
            <Evolution customer={customer} />
          </>
        )}

        {tab === 'history' && (
          <>
            <PromiseTracker customer={customer} />
            <Records customer={customer} />
            <Bills customer={customer} />
            <Timeline customer={customer} />
            <ConflictBanner customer={customer} />
          </>
        )}

        {tab === 'details' && (
          <>
            <section className="panel">
              <h3>Customer info</h3>
              <div className="cust-info-grid">
                <div className="cust-info-row">
                  <small>Name</small>
                  <span>{customer.name}</span>
                </div>
                <div className="cust-info-row">
                  <small>Business</small>
                  <span>{customer.business}</span>
                </div>
                {customer.phone && (
                  <div className="cust-info-row">
                    <small>Phone</small>
                    <span>{customer.phone}</span>
                  </div>
                )}
                {customer.city && (
                  <div className="cust-info-row">
                    <small>City</small>
                    <span>{customer.city}</span>
                  </div>
                )}
                {customer.segment && (
                  <div className="cust-info-row">
                    <small>Segment</small>
                    <span>{customer.segment}</span>
                  </div>
                )}
                {customer.since && (
                  <div className="cust-info-row">
                    <small>Customer since</small>
                    <span>{new Date(customer.since + '-01').toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</span>
                  </div>
                )}
                {invoice && (
                  <>
                    <div className="cust-info-row">
                      <small>Invoice</small>
                      <span>{invoice.id}</span>
                    </div>
                    <div className="cust-info-row">
                      <small>Balance</small>
                      <span>{rupees(balance(invoice))}</span>
                    </div>
                    <div className="cust-info-row">
                      <small>Due date</small>
                      <span>{formatDate(invoice.due_date)}</span>
                    </div>
                    <div className="cust-info-row">
                      <small>Original amount</small>
                      <span>{rupees(invoice.amount)}</span>
                    </div>
                  </>
                )}
                <div className="cust-info-row">
                  <small>Total events</small>
                  <span>{customer.events.length}</span>
                </div>
              </div>
            </section>
            <ConflictBanner customer={customer} />
          </>
        )}
      </div>
    </>
  )
}

// Hindsight adds "| When: … | Involving: …" to a memory. Keep the sentence and the date.
const tidy = (memory) => {
  const [text, ...details] = memory.split(' | ')
  const date = details.join(' ').match(/When: (\d{4}-\d{2}-\d{2})/)?.[1]
  return { text, date }
}

// Asks the backend for a suggestion. Falls back to fixed rules, and says so.
function useAdvice(customer, customers, memory, backend, synced) {
  const live = memory ? backend.memory : backend.ai
  const key = JSON.stringify([customer, memory, synced])
  const [result, setResult] = useState({})
  const rules = () => ({ advice: memory ? adviseWithShop(customer, customers, today) : advise(customer, today, false), source: 'Offline preview: fixed rules, not AI' })

  useEffect(() => {
    if (!live || !openInvoice(customer)) return
    let current = true
    post('advice', { customer, today, use_memory: memory, ...(memory && fromShop()) }, 120000).then(
      (a) => current && setResult({
        key,
        advice: { ...a, evidence: a.evidence.map(tidy), shop_evidence: a.shop_evidence?.map((e) => tidy(e).text) },
        source: a.source === 'reflect+groq'
          ? 'Hindsight reflect on this history, written by Groq'
          : a.source === 'reflect' ? "Hindsight reflect on this customer\u2019s history" : 'Written by Groq with no memory',
      }),
      () => current && setResult({ key, ...rules() }),
    )
    return () => { current = false }
  }, [key, live])

  if (!openInvoice(customer)) return { advice: null }
  if (!live) return rules()
  return result.key === key ? result : { advice: null }
}

function Advice({ advice, source, memory, invoiceId, onSent, onEdit }) {
  const [tone, setTone] = useState('Friendly')
  const [text, setText] = useState(advice.message)
  const [note, setNote] = useState('')

  const pick = (next) => {
    setTone(next)
    setText(next === 'Firm' ? `${advice.message.replace(/^Hi /, 'Dear ')} Please confirm by today.` : advice.message)
  }
  const copy = () => navigator.clipboard.writeText(text).then(() => setNote('Copied'), () => setNote('Could not copy'))
  const subject = `${invoiceId}: ${advice.title}`
  const mailto = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`
  const sent = () => {
    if (memory) onEdit(advice.message, text)
    onSent({ date: today, type: 'message', invoice_id: invoiceId, text: `Sent: ${text}`, strategy: (advice.strategy ?? advice.title).slice(0, 60) })
    setNote('Saved to history')
  }
  const dismiss = () => {
    onSent({ date: today, type: 'feedback', invoice_id: invoiceId, text: `Dismissed suggestion: ${advice.title}` })
    setNote('Dismissed and recorded. Nothing was sent.')
  }

  return (
    <section className={memory ? 'panel advice smart' : 'panel advice'}>
      <div className="title">
        <div>
          <small className="label">{!memory ? 'Generic reminder' : advice.evidence.length ? "Based on this customer\u2019s history" : advice.shop_evidence?.length ? 'From similar customers in your shop' : 'No history used'}</small>
          <h3>{advice.title}</h3>
        </div>
        <div className="segment small">
          {['Friendly', 'Firm'].map((t) => (
            <button key={t} className={tone === t ? 'on' : ''} aria-pressed={tone === t} onClick={() => pick(t)}>
              {t}
            </button>
          ))}
        </div>
      </div>
      <small className="source">{source}{advice.style_edits > 0 && `. In your style, from ${advice.style_edits} ${advice.style_edits === 1 ? 'edit' : 'edits'}`}</small>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows="3" aria-label="Message" />
      <p className="muted">{advice.reason}</p>
      {advice.confidence && (
        <div className="plan">
          {advice.amount != null && <span>Ask for <strong>{rupees(advice.amount)}</strong></span>}
          {advice.follow_up_date && <span>Check again <strong>{formatDate(advice.follow_up_date)}</strong></span>}
          <span title={advice.basis}>Confidence <strong>{advice.confidence}</strong> · {advice.basis}</span>
        </div>
      )}
      {advice.evidence.length > 0 && (
        <div className="evidence">
          <small className="label">Why Recall knows this · exact past events</small>
          {advice.evidence.map((e, i) => (
            <p key={i}>
              {e.date && <time>{formatDate(e.date)}</time>}
              {e.text}
            </p>
          ))}
        </div>
      )}
      {advice.shop_evidence?.length > 0 && (
        <div className="evidence">
          <small className="label">What works in your shop · no names</small>
          {advice.shop_evidence.slice(0, 3).map((e, i) => <p key={i}>{e}</p>)}
        </div>
      )}
      <div className="actions">
        <button className="primary" onClick={copy}>Copy</button>
        <a className="secondary" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
          Open in WhatsApp
        </a>
        <a className="secondary" href={mailto}>Open in email</a>
        <button className="secondary" onClick={sent}>Mark as sent</button>
        <button className="secondary" onClick={dismiss} title="Does not send anything. Records that you did not use this suggestion.">Dismiss</button>
        <small>{note}</small>
      </div>
    </section>
  )
}

function Evolution({ customer }) {
  const steps = stages(customer, today)
  if (steps.length <= 1) return null
  return (
    <section className="panel">
      <h3>Memory evolution</h3>
      <p className="muted">How Recall's understanding of {customer.name} has grown — one stage per real event.</p>
      <ol className="evo">
        {steps.map((s, i) => (
          <li key={i}>
            <span className="date">{formatDate(s.date)}</span>
            <strong>{s.label}</strong>
            <p>{s.learned}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

function WhatIf({ customer }) {
  const options = whatIf(customer)
  const works = worksFor(customer)
  const anyTried = options.some((o) => o.tried > 0)
  if (!anyTried && works.length === 0) return null
  return (
    <section className="panel">
      <h3>What-if: which ask fits this customer?</h3>
      <p className="muted">Counted from their own history — never a predicted probability.</p>
      <div className="whatif">
        {options.map((o) => (
          <div className={'whatif-option ' + (o.worked > 0 ? 'won' : o.tried > 0 ? 'lost' : 'none')} key={o.label}>
            <strong>{o.label}</strong>
            <span className="score">{o.worked} <small>of {o.tried || 0} tries led to payment</small></span>
            {o.examples.length === 0 && <small className="muted">Not tried on this customer yet</small>}
            {o.examples.map((e, i) => (
              <small key={i} className="muted">
                {new Date(e.date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · {e.strategy} · {e.outcome === 'win' ? 'worked' : e.outcome === 'loss' ? 'no payment' : 'waiting'}
              </small>
            ))}
          </div>
        ))}
      </div>
    </section>
  )
}

function Score({ customer }) {
  const { score, band, reasons, escalate, note } = behaviourScore(customer, today)
  return (
    <section className={'panel score ' + band.tone}>
      <div className="score-head">
        <div>
          <small className="label">Payment behaviour</small>
          <strong className="big">{score}<span>/100</span></strong>
        </div>
        <span className={'tag ' + band.tone}>{band.label}</span>
      </div>
      <ul className="reasons">
        {reasons.map((r, i) => <li key={i}>{r}</li>)}
      </ul>
      {note && <p className="muted">{note}</p>}
      {escalate && (
        <p className="escalate"><AlertTriangle size={14} /> Owner review suggested: commitments keep failing without any partial payment or reply.</p>
      )}
      <small className="muted disclaimer">Illustrative demo score, not a validated credit-risk score.</small>
    </section>
  )
}

function ReplyForm({ invoiceId, onAdd, ai }) {
  const [hint, setHint] = useState('')
  const [type, setType] = useState('reply')
  const [text, setText] = useState('')
  const [amount, setAmount] = useState('')
  const [due, setDue] = useState('')
  const paying = type === 'payment'
  const promising = type === 'promise'
  const ready = paying ? Number(amount) > 0 : text.trim() !== '' && (!promising || due !== '')

  // Works out what a pasted reply means and fills in the form. The owner still presses Save.
  const read = async () => {
    setHint('Reading…')
    const { events: [found], by } = await readLines([{ date: today, sender: 'customer', text: text.trim() }], ai)
    if (!found) return setHint('No promise, payment or reason found. Choose the type yourself.')
    setType(found.type)
    setAmount(found.amount ? String(found.amount) : '')
    setDue(found.promise_date ?? '')
    setHint(`${found.type === 'promise' && !found.promise_date ? 'A promise with no day. Add one, or save it as a reply' : KINDS[found.type]}. ${by}.`)
  }

  const submit = (e) => {
    e.preventDefault()
    if (!ready) return
    setHint('')
    const note = paying ? [`Paid ${rupees(Number(amount))}.`, text.trim()].join(' ').trim() : text.trim()
    onAdd({ date: today, type, invoice_id: invoiceId, text: note, ...(paying && { amount: Number(amount) }), ...(promising && { promise_date: due }) })
    setText('')
    setAmount('')
    setDue('')
  }

  return (
    <form className="panel" onSubmit={submit}>
      <h3>What did they say?</h3>
      <div className="reply-line">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength="450" placeholder="Paste their reply, e.g. kal pakka bhej dunga" aria-label="Details" />
        <button type="button" className="secondary" onClick={read} disabled={!text.trim() || hint === 'Reading…'}>Read it</button>
      </div>
      <div className="fields">
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Type">
          {['reply', 'promise', 'broken_promise', 'payment'].map((k) => (
            <option key={k} value={k}>{KINDS[k]}</option>
          ))}
        </select>
        {paying && <input className="amount" type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount ₹" aria-label="Amount paid" />}
        {promising && <input type="date" min={today} value={due} onChange={(e) => setDue(e.target.value)} aria-label="Promised date" />}
        <button className="primary" disabled={!ready}>Save</button>
      </div>
      {hint && <small role="status">{hint}</small>}
    </form>
  )
}
