// The daily round: Recall goes through every open bill, decides, drafts, and waits for the owner's yes.
import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowRight, Check, Footprints, Hourglass, Phone, Play, Send } from 'lucide-react'
import { advise, formatDate, openInvoice, rupees } from './advice.js'
import { post } from './api.js'
import { owedLabel, planRound } from './round.js'
import { isOverdue, today } from './store.js'
import { Eyes, Loop } from './Shapes.jsx'

const ACTIONS = {
  send: { label: 'Message', icon: Send },
  call: { label: 'Call', icon: Phone },
  visit: { label: 'Go in person', icon: Footprints },
  wait: { label: 'Leave alone', icon: Hourglass },
}
const PACE = 420 // ms on each customer when no server is doing the thinking
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function draft(customer, live) {
  if (live) {
    try {
      const advice = await post('advice', { customer, today, use_memory: true }, 120000)
      return { ...advice, source: advice.source === 'reflect' ? 'Hindsight' : 'Hindsight + Groq' }
    } catch {
      /* fall through to the rules */
    }
  }
  return { ...advise(customer, today, true), source: 'Fixed rules' }
}

export default function Round({ customers, backend, round, setRound, onRecord, onOpen }) {
  const still = useReducedMotion()
  const [current, setCurrent] = useState(null)
  const running = useRef(false)
  useEffect(() => () => { running.current = false }, [])

  const start = async () => {
    running.current = true
    // Two drafts are written at a time: faster than one by one, without tripping Groq's per-minute limit.
    const writers = [Promise.resolve(), Promise.resolve()]
    let next = 0
    const write = (customer) => {
      const turn = next++ % writers.length
      writers[turn] = writers[turn].then(() => (running.current ? draft(customer, backend.memory) : null))
      return writers[turn]
    }
    const plan = planRound(customers, today).map((item) => ({
      ...item,
      writing: ['send', 'call'].includes(item.decision.action) ? write(item.customer) : null,
    }))
    const items = []
    for (const { writing, ...item } of plan) {
      setCurrent(item.customer)
      const [advice] = await Promise.all([writing, pause(still ? 0 : PACE)])
      if (!running.current) return
      items.push({ ...item, advice })
      setRound({ items: [...items], total: plan.length })
    }
    running.current = false
    setCurrent(null)
  }

  const approve = (item) => {
    const { customer, advice, decision } = item
    const call = decision.action === 'call'
    const said = advice.message.replace(/^Call script: "(.*)"$/, '$1')
    onRecord(customer.id, { date: today, type: 'message', invoice_id: openInvoice(customer).id, text: `${call ? 'Called' : 'Sent'}: ${said}`.slice(0, 500), strategy: (advice.strategy ?? advice.title).slice(0, 60) })
    setRound((r) => ({ ...r, items: r.items.map((i) => (i.customer.id === customer.id ? { ...i, done: true } : i)) }))
  }

  const overdue = customers.filter(isOverdue).length
  const items = round?.items ?? []
  const finished = round && !current
  const of = (action) => items.filter((i) => i.decision.action === action)

  return (
    <>
      <header className="title">
        <div>
          <h2>Daily round</h2>
          <p className="muted">Recall goes through every open bill, decides what to do, and writes the message. You say yes or no.</p>
        </div>
      </header>

      <section className={'round-stage' + (current ? ' busy' : '')}>
        <div className="round-copy" aria-live="polite">
          {current ? (
            <motion.div key={current.id} initial={{ x: 80, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.25 }}>
              <span>Remembering</span>
              <strong>{current.name}</strong>
              <p>{current.events.length} past interactions, {owedLabel(current)} open</p>
            </motion.div>
          ) : finished ? (
            <div>
              <strong>{overdue} reminders became {of('send').length} messages</strong>
              <p>
                A reminder app would send all {overdue} overdue customers the same text. Out of {items.length} open bills, Recall writes to {of('send').length}, asks you to call {of('call').length},
                visit {of('visit').length}, and leaves {of('wait').length} alone for now.
              </p>
              <button className="secondary" onClick={start}>Run it again</button>
            </div>
          ) : (
            <div>
              <strong>{planRound(customers, today).length} open bills to think about</strong>
              <button className="go" onClick={start}><Play size={20} /> Start today’s round</button>
            </div>
          )}
        </div>
        <Eyes /><Loop />
        {round && (
          <ol className="track-cells" aria-label={`${items.length} of ${round.total} decided`}>
            {Array.from({ length: round.total }, (_, i) => <li key={i} className={items[i]?.decision.action ?? ''} />)}
          </ol>
        )}
      </section>

      {round && (
        <div className="lanes">
          {Object.entries(ACTIONS).map(([action, { label, icon: Icon }]) => (
            <section className={'lane ' + action} key={action}>
              <h3><Icon size={20} /> {label} <b>{of(action).length}</b></h3>
              {of(action).map((item) => <Card key={item.customer.id} item={item} onApprove={() => approve(item)} onOpen={() => onOpen(item.customer.id)} />)}
            </section>
          ))}
        </div>
      )}
    </>
  )
}

function Card({ item, onApprove, onOpen }) {
  const { customer, decision, advice, done } = item
  const text = encodeURIComponent(advice?.message ?? '')
  const phone = (customer.phone ?? '').replace(/\D/g, '')
  return (
    <motion.article className={done ? 'done' : ''} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}>
      <button className="lane-name" onClick={onOpen}>
        <span><strong>{customer.name}</strong><small>{customer.business}</small></span>
        <b>{owedOrPaid(customer)}</b><ArrowRight size={15} />
      </button>
      {advice && <h4>{advice.title}</h4>}
      {advice && <blockquote>{advice.message}</blockquote>}
      <p>{advice?.reason ?? decision.reason}</p>
      {decision.because && (
        <p className="because"><time>{formatDate(decision.because.date)}</time>{decision.because.text}</p>
      )}
      {decision.until && <p className="until">Next look: {formatDate(decision.until)}</p>}
      {advice && (done ? (
        <p className="approved"><Check size={16} /> {decision.action === 'call' ? 'Call recorded' : 'Recorded as sent'}. Recall will learn from what happens next.</p>
      ) : decision.action === 'call' ? (
        <div className="lane-actions">
          {phone && <a className="secondary" href={`tel:${phone}`}>Dial</a>}
          <button className="primary" onClick={onApprove}>I called</button>
        </div>
      ) : (
        <div className="lane-actions">
          <a className="primary" href={`https://wa.me/${whatsapp(phone)}?text=${text}`} target="_blank" rel="noreferrer" onClick={onApprove}>Approve in WhatsApp</a>
          <small>{advice.source}</small>
        </div>
      ))}
    </motion.article>
  )
}

const owedOrPaid = (customer) => (openInvoice(customer) ? owedLabel(customer) : rupees(0))
// WhatsApp needs the country code; ten digits alone means an Indian mobile.
const whatsapp = (phone) => (phone.length === 10 ? '91' + phone : phone)
