// Watch it learn: scrub through one customer's history and see the suggestion change.
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Pause, Play, Radio } from 'lucide-react'
import { advise, formatDate } from './advice.js'
import { post } from './api.js'
import { ledger, switchLedger } from './store.js'
import { YourShop, YourStyle } from './ShopLessons.jsx'
import PakkaMeter from './PakkaMeter.jsx'
import { adviceAt, chapters, checkpoints, ledgerAt } from './learn.js'

const KINDS = { promise: 'Promised', broken_promise: 'Missed', payment: 'Paid', reply: 'Replied', message: 'You asked', feedback: 'Feedback' }
const EASE = [0.16, 1, 0.3, 1]

const TOPICS = { customer: 'One customer', shop: 'Your shop', style: 'Your style' }
const INTRO = {
  shop: 'What gets this shop paid, worked out across every customer.',
  style: 'How you change its drafts, so the next ones sound like you.',
}

export default function Learn({ customers, backend, edits, onRound, onCompare }) {
  const [topic, setTopic] = useState('customer')
  return (
    <>
      <div className="lane-tabs topics" role="group" aria-label="What it learns">
        {Object.entries(TOPICS).map(([id, label]) => <button key={id} className={topic === id ? 'on' : ''} aria-pressed={topic === id} onClick={() => setTopic(id)}>{label}</button>)}
      </div>
      {topic === 'customer' && <OneCustomer customers={customers} backend={backend} onCompare={onCompare} />}
      {topic !== 'customer' && <header className="title"><div><h2>{TOPICS[topic]}</h2><p className="muted">{INTRO[topic]}</p></div></header>}
      {topic === 'shop' && <YourShop customers={customers} backend={backend} />}
      {topic === 'style' && <YourStyle edits={edits} backend={backend} onRound={onRound} />}
    </>
  )
}

function OneCustomer({ customers, backend, onCompare }) {
  const known = customers.filter((c) => c.events.length >= 3).sort((a, b) => b.events.length - a.events.length)
  const [id, setId] = useState(known[0]?.id)
  const customer = known.find((c) => c.id === id)
  if (!customer)
    return (
      <>
        <header className="title"><div><h2>Watch it learn</h2></div></header>
        <section className="panel">
          <h3>Not enough history yet</h3>
          <p className="muted">Record at least three interactions with one customer, then come back to replay them.</p>
          {ledger === 'mine' && <button className="secondary" onClick={() => switchLedger('demo')}>See it on the demo ledger</button>}
        </section>
      </>
    )
  return (
    <>
      <header className="title">
        <div>
          <h2>Watch it learn</h2>
          <p className="muted">Drag through {customer.name.split(' ')[0]}’s history. Recall only sees what had happened by then.</p>
        </div>
        <select value={id} onChange={(e) => setId(e.target.value)} aria-label="Customer">
          {known.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.events.length} interactions)</option>)}
        </select>
      </header>
      <Replay key={id} customer={customer} />
      <button className="deeper" onClick={onCompare}>Compare memory off and memory on</button>
      {backend.memory && <LiveRun key={'live-' + id} customer={customer} backend={backend} />}
    </>
  )
}

function Replay({ customer }) {
  const still = useReducedMotion()
  const total = customer.events.length
  const [count, setCount] = useState(0)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    if (!playing) return
    if (count >= total) { setPlaying(false); return }
    const timer = setTimeout(() => setCount(count + 1), 1100)
    return () => clearTimeout(timer)
  }, [playing, count, total])

  const past = ledgerAt(customer, count)
  const now = adviceAt(customer, count)
  const plain = advise(past.customer, past.today, false)
  const seek = (n) => { setPlaying(false); setCount(n) }
  const play = () => {
    if (count >= total) setCount(0)
    setPlaying(!playing)
  }

  return (
    <>
      <section className="replay-bar">
        <button className="go" onClick={play}>{playing ? <Pause size={20} /> : <Play size={20} />} {playing ? 'Pause' : 'Play'}</button>
        <label>
          <span>Interaction <b>{count}</b> of {total}</span>
          <input type="range" min="0" max={total} value={count} onChange={(e) => seek(Number(e.target.value))} aria-label="Interaction" style={{ '--at': `${(count / total) * 100}%` }} />
        </label>
      </section>

      <ol className="chapters" aria-label="How the suggestion changed">
        {chapters(customer).map((run) => {
          const on = count >= run.from && count <= run.to
          return (
            <li key={run.from} style={{ flexGrow: run.to - run.from + 1.4 }}>
              <button className={on ? 'on' : count > run.to ? 'past' : ''} aria-current={on ? 'step' : undefined} aria-label={`From interaction ${run.from}: ${run.title}`} title={run.title} onClick={() => seek(run.from)}>
              </button>
            </li>
          )
        })}
      </ol>

      <div className="replay">
        <section className="stack">
          <h3>What it remembers</h3>
          {count === 0 && <p>Nothing yet. This is a customer it has never met.</p>}
          <ul>
            <AnimatePresence initial={false}>
              {past.customer.events.slice(-3).reverse().map((e, i) => (
                <motion.li key={count - i} className={e.type} layout={!still} initial={{ y: -70, rotate: -5, opacity: 0 }} animate={{ y: 0, rotate: 0, opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45, ease: EASE }}>
                  <span><b>{KINDS[e.type]}</b><time>{formatDate(e.date)}</time></span>
                  <p>{e.text}</p>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          {count > 3 && <p>and {count - 3} earlier</p>}
        </section>

        <div className="says">
          <section className={now ? 'now' : 'now settled'} aria-live="polite">
            <motion.div key={now?.title ?? 'paid'} initial={{ x: 50, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.45, ease: EASE }}>
              <h3>{now?.title ?? 'Bill paid'}</h3>
              {now ? <blockquote>{now.message}</blockquote> : <p>Nothing to ask for. What worked is kept for the next bill.</p>}
              {now && <p>{now.reason}</p>}
            </motion.div>
          </section>
          {plain && (
            <section className="plain">
              <h4>Without memory, every time</h4>
              <p>{plain.message}</p>
            </section>
          )}
        </div>
      </div>
      <PakkaMeter customer={past.customer} today={past.today} />
      <p className="muted">This replay uses Recall’s fixed rules, so it runs without a server.</p>
    </>
  )
}

// The same story with nothing scripted: a fresh customer in Hindsight, taught one event at a time.
function LiveRun({ customer, backend }) {
  const [steps, setSteps] = useState([])
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const here = useRef(true) // leaving the page stops the run
  useEffect(() => { here.current = true; return () => { here.current = false } }, [])

  const run = async () => {
    setBusy(true)
    setSteps([])
    // A new id has its own tag, so this run starts with no memories and leaves the real ones alone.
    const id = `replay-${customer.id}-${Date.now().toString(36)}`
    const as = (n) => ({ ...ledgerAt(customer, n).customer, id })
    let saved = 0
    try {
      if (backend.ai) {
        setStatus('Asking with no memories…')
        const past = ledgerAt(customer, 0)
        const first = await post('advice', { customer: as(0), today: past.today, use_memory: false }, 120000)
        setSteps([{ ...first, count: 0 }])
      }
      for (const count of checkpoints(customer)) {
        // Each memory carries its own date, so the ones between two questions can be saved together.
        setStatus(saved + 1 === count ? `Saving interaction ${count} to Hindsight…` : `Saving interactions ${saved + 1} to ${count} to Hindsight…`)
        await Promise.all(customer.events.slice(saved, count).map((event, i) => post('events', { customer: as(saved + i), event }, 120000)))
        saved = count
        if (!here.current) return
        setStatus(`Thinking with ${count} ${count === 1 ? 'memory' : 'memories'}…`)
        const advice = await post('advice', { customer: as(count), today: ledgerAt(customer, count).today, use_memory: true }, 120000)
        if (!here.current) return
        setSteps((list) => [...list, { ...advice, count }])
      }
      setStatus('Done. Nothing here was scripted: these answers were written during this run.')
    } catch {
      setStatus(`Stopped after ${saved} interactions: the server did not answer. Run it again.`)
    }
    setBusy(false)
  }

  return (
    <section className="live-run">
      <div className="live-head">
        <div>
          <h3>Now do it for real</h3>
          <p>Teach a brand-new Hindsight memory the same history, one interaction at a time, and ask it again along the way.</p>
        </div>
        <button className="go" onClick={run} disabled={busy}><Radio size={20} /> {busy ? 'Learning…' : 'Run live'}</button>
      </div>
      <p role="status">{status}</p>
      {steps.length > 0 && (
        <ol>
          {steps.map((s) => (
            <motion.li key={s.count} initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.5, ease: EASE }}>
              <small>{s.count === 0 ? 'No memory' : `After ${s.count}`}</small>
              <h4>{s.title}</h4>
              <p>{s.message}</p>
              <p className="why">{s.reason}</p>
            </motion.li>
          ))}
        </ol>
      )}
    </section>
  )
}
