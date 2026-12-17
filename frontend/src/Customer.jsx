import { useEffect, useState } from 'react'
import { AlertTriangle, Brain, ChevronRight, FileText, History, MessageSquare, Sparkles, Target, TrendingUp, Zap } from 'lucide-react'
import { advise, balance, formatDate, openInvoice, rupees } from './advice.js'
import { missedCount, today } from './store.js'
import { post } from './api.js'
import { behaviourScore } from './score.js'
import { whatIf, worksFor } from './analytics.js'
import { stages } from './evolution.js'
import { suggestionFor } from './playbook.js'
import Ask from './Ask.jsx'
import PromiseTracker from './PromiseTracker.jsx'
import ConflictBanner from './ConflictBanner.jsx'
import { Bills, Records, Timeline } from './Profile.jsx'

const KINDS = { promise: 'Promise', broken_promise: 'Missed promise', payment: 'Payment', reply: 'Reply', message: 'You sent', feedback: 'Feedback' }

const TABS = [
  { key: 'action', label: 'Action', icon: Zap },
  { key: 'insights', label: 'Insights', icon: TrendingUp },
  { key: 'history', label: 'History', icon: History },
  { key: 'details', label: 'Details', icon: FileText },
]

export default function Customer({ customer, customers, memory, setMemory, onAdd, backend, synced }) {
  const invoice = openInvoice(customer)
  const { advice, source } = useAdvice(customer, memory, backend, synced)
  const promisesMade = customer.events.filter((e) => e.type === 'promise').length
  const payments = customer.events.filter((e) => e.type === 'payment').length
  const missed = missedCount(customer)
  const { score, band } = behaviourScore(customer, today)
  const [tab, setTab] = useState('action')

  return (
    <div className="cust-page">
      {/* ── Hero header ── */}
      <div className="cust-hero">
        <div className="cust-hero-left">
          <div className="cust-avatar-big">
            <span>{customer.name[0]}</span>
          </div>
          <div>
            <span className="mono">Customer</span>
            <h2 className="cust-name">{customer.business}</h2>
            <p className="muted">
              {invoice ? `${invoice.id} · ${rupees(balance(invoice))} · due ${formatDate(invoice.due_date)}` : 'Fully paid'}
            </p>
          </div>
        </div>
        <div className="cust-hero-right">
          <div className="segment" role="group" aria-label="Memory">
            {[false, true].map((on) => (
              <button key={String(on)} className={memory === on ? 'on' : ''} aria-pressed={memory === on} onClick={() => setMemory(on)}>
                {on ? 'With memory' : 'Without memory'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Quick stats strip ── */}
      <div className="cust-stats-strip">
        <div className="cust-stat-card glow-lime">
          <span className="cust-stat-n">{promisesMade}</span>
          <span className="cust-stat-l">Promises</span>
        </div>
        <div className="cust-stat-card glow-pink">
          <span className="cust-stat-n">{missed}</span>
          <span className="cust-stat-l">Missed</span>
        </div>
        <div className="cust-stat-card glow-violet">
          <span className="cust-stat-n">{payments}</span>
          <span className="cust-stat-l">Payments</span>
        </div>
        <div className={'cust-score-card cust-score-' + band.tone}>
          <span className="cust-score-n">{score}</span>
          <span className="cust-score-label">{band.label}</span>
          <span className="cust-score-bar"><span style={{ width: score + '%' }} /></span>
        </div>
      </div>

      <ConflictBanner customer={customer} />

      {/* ── Tab nav ── */}
      <div className="cust-tabs">
        {TABS.map((t) => (
          <button key={t.key} className={tab === t.key ? 'cust-tab on' : 'cust-tab'} onClick={() => setTab(t.key)}>
            <t.icon size={15} />
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Tab panels ── */}
      <div className="cust-tab-panel">
        {tab === 'action' && (
          <>
            {customers && <PlaybookHint customer={customer} customers={customers} />}
            {invoice && !advice && <section className="panel muted cust-thinking">Recall is thinking<span className="dots"><span>.</span><span>.</span><span>.</span></span></section>}
            {advice && <Advice key={`${memory} ${advice.message}`} source={source} advice={advice} memory={memory} onSent={onAdd} invoiceId={invoice.id} />}
            {invoice && <ReplyForm invoiceId={invoice.id} onAdd={onAdd} />}
            {backend.memory && <Ask key={customer.id} customer={customer} />}
          </>
        )}

        {tab === 'insights' && (
          <>
            <Score customer={customer} />
            <PromiseTracker customer={customer} />
            <WhatIf customer={customer} />
            <Evolution customer={customer} />
          </>
        )}

        {tab === 'history' && (
          <>
            <Records customer={customer} />
            <Timeline customer={customer} />
          </>
        )}

        {tab === 'details' && (
          <Bills customer={customer} />
        )}
      </div>
    </div>
  )
}

// Hindsight adds "| When: … | Involving: …" to a memory. Keep the sentence and the date.
const tidy = (memory) => {
  const [text, ...details] = memory.split(' | ')
  const date = details.join(' ').match(/When: (\d{4}-\d{2}-\d{2})/)?.[1]
  return { text, date }
}

// Asks the backend for a suggestion. Falls back to fixed rules, and says so.
function useAdvice(customer, memory, backend, synced) {
  const live = memory ? backend.memory : backend.ai
  const key = JSON.stringify([customer, memory, synced])
  const [result, setResult] = useState({})
  const rules = () => ({ advice: advise(customer, today, memory), source: 'Offline preview: fixed rules, not AI' })

  useEffect(() => {
    if (!live || !openInvoice(customer)) return
    let current = true
    post('advice', { customer, today, use_memory: memory }, 120000).then(
      (a) => current && setResult({
        key,
        advice: { ...a, evidence: a.evidence.map(tidy) },
        source: a.source === 'reflect+groq'
          ? 'Hindsight reflect on this history, written by Groq'
          : a.source === 'reflect' ? 'Hindsight reflect on this customer\u2019s history' : 'Written by Groq with no memory',
      }),
      () => current && setResult({ key, ...rules() }),
    )
    return () => { current = false }
  }, [key, live])

  if (!openInvoice(customer)) return { advice: null }
  if (!live) return rules()
  return result.key === key ? result : { advice: null }
}

function Advice({ advice, source, memory, invoiceId, onSent }) {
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
    onSent({ date: today, type: 'message', invoice_id: invoiceId, text: `Sent: ${text}`, strategy: advice.title.slice(0, 60) })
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
          <small className="label">{!memory ? 'Generic reminder' : advice.evidence.length ? 'Based on this customer\u2019s history' : 'No history used'}</small>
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
      <small className="source">{source}</small>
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

function PlaybookHint({ customer, customers }) {
  const suggestion = suggestionFor(customer, customers)
  const seg = suggestion.segment
  return (
    <section className={'panel playbook-hint ' + seg.tone}>
      <div className="playbook-head">
        <small className="label"><Sparkles size={12} /> Playbook for your business</small>
        <span className={'tag ' + seg.tone}>{seg.label}</span>
      </div>
      {suggestion.strategy ? (
        <p><strong>{suggestion.strategy.strategy}</strong> is the approach that has worked most with customers in this segment.</p>
      ) : (
        <p className="muted">No proven approach for this segment yet.</p>
      )}
      <small className="muted">{suggestion.note}</small>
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

function ReplyForm({ invoiceId, onAdd }) {
  const [type, setType] = useState('reply')
  const [text, setText] = useState('')
  const [amount, setAmount] = useState('')
  const [due, setDue] = useState('')
  const paying = type === 'payment'
  const promising = type === 'promise'
  const ready = paying ? Number(amount) > 0 : text.trim() !== '' && (!promising || due !== '')

  const submit = (e) => {
    e.preventDefault()
    if (!ready) return
    const note = paying ? [`Paid ${rupees(Number(amount))}.`, text.trim()].join(' ').trim() : text.trim()
    onAdd({ date: today, type, invoice_id: invoiceId, text: note, ...(paying && { amount: Number(amount) }), ...(promising && { promise_date: due }) })
    setText('')
    setAmount('')
    setDue('')
  }

  return (
    <form className="panel" onSubmit={submit}>
      <h3>What happened?</h3>
      <div className="fields">
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Type">
          {['reply', 'promise', 'broken_promise', 'payment'].map((k) => (
            <option key={k} value={k}>{KINDS[k]}</option>
          ))}
        </select>
        {paying && <input className="amount" type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount" aria-label="Amount paid" />}
        {promising && <input type="date" min={today} value={due} onChange={(e) => setDue(e.target.value)} aria-label="Promised date" />}
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Can I pay in parts?" aria-label="Details" />
        <button className="primary" disabled={!ready}>Save</button>
      </div>
    </form>
  )
}
