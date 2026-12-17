// WhatsApp chat in, ledger out. Recall reads, the owner confirms, and only then is anything saved.
import { useState } from 'react'
import { motion } from 'motion/react'
import { Upload } from 'lucide-react'
import { formatDate, openInvoice, rupees } from './advice.js'
import { post } from './api.js'
import { newCustomer, shop, today } from './store.js'
import { MOST_LINES, alreadySaved, guessCustomer, matchKnown, mergeChat, parseChat, readByRules, sampleChat, withMissed } from './whatsapp.js'

const KINDS = { promise: 'Promise', broken_promise: 'Missed', payment: 'Payment', reply: 'Reason', message: 'You asked' }

// AI when it is there, a short phrase list when it is not. Says which one was used.
export async function readLines(lines, ai) {
  if (ai) {
    try {
      return { events: (await post('chat', { today, lines }, 90000)).events, by: 'Read by Groq' }
    } catch {
      /* fall through to the phrase list */
    }
  }
  return { events: readByRules(lines), by: ai ? 'The AI did not answer, so this used a fixed phrase list' : 'Read with a fixed phrase list, not AI' }
}

const meaning = (e) =>
  e.type === 'payment' ? rupees(e.amount)
    : e.type === 'promise' ? (e.promise_date ? `Pays by ${formatDate(e.promise_date)}` : 'No day given')
      : e.type === 'message' ? e.strategy ?? ''
        : e.derived ? 'Worked out from the dates' : ''

export default function Import({ customers, backend, onSave }) {
  const [raw, setRaw] = useState('')
  const [fileName, setFileName] = useState('')
  const [who, setWho] = useState('')
  const [found, setFound] = useState(null) // { events, by, skipped: Set of indexes }
  const [busy, setBusy] = useState('')

  const chat = raw ? parseChat(raw) : []
  const senders = [...new Set(chat.map((l) => l.sender))]
  const sender = senders.includes(who) ? who : guessCustomer(chat, customers, { fileName, shop: shop.name })
  const known = sender && matchKnown(sender, customers)

  const load = (text, name = '') => {
    setRaw(text)
    setFileName(name)
    setWho('')
    setFound(null)
  }
  const read = async () => {
    setBusy('Reading the chat…')
    const lines = chat.slice(-MOST_LINES).map((l) => ({ date: l.date, sender: l.sender === sender ? 'customer' : 'owner', text: l.text }))
    const { events, by } = await readLines(lines, backend.ai)
    const all = withMissed(events, today).filter((e) => !alreadySaved(known, e))
    setFound({ events: all, by, skipped: new Set() })
    setBusy('')
  }
  const toggle = (i) => setFound((f) => {
    const skipped = new Set(f.skipped)
    if (!skipped.delete(i)) skipped.add(i)
    return { ...f, skipped }
  })

  const kept = found?.events.filter((_, i) => !found.skipped.has(i)) ?? []
  const save = async (e) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.target))
    const paid = kept.reduce((sum, x) => sum + (x.type === 'payment' ? x.amount : 0), 0)
    // The owner types what is still owed today, so payments in the chat are added back before they are taken off.
    const customer = known ?? newCustomer({ name: sender, business: f.business.trim() || sender, phone: '', amount: Number(f.owed) + paid, dueDate: f.dueDate })
    setBusy(backend.memory ? 'Saving to Hindsight…' : 'Saving…')
    await onSave(mergeChat(customer, kept))
  }

  if (!chat.length)
    return (
      <section className="drop">
        <h3>Paste a WhatsApp chat</h3>
        <p>In WhatsApp, open the chat, choose Export chat, then Without media. Recall finds the promises, payments and reasons.</p>
        <textarea rows="5" value={raw} onChange={(e) => load(e.target.value)} aria-label="WhatsApp chat" placeholder="12/12/26, 7:45 pm - Sanjay: Friday pakka bhai" />
        {raw.trim() && <p role="alert">This does not look like an exported chat. Each message should start with its date and time.</p>}
        <div className="actions">
          <label className="primary"><Upload size={18} /> Choose file<input type="file" accept=".txt,text/plain" onChange={async (e) => { const file = e.target.files?.[0]; if (file) load(await file.text(), file.name) }} /></label>
          <button className="secondary" onClick={() => load(sampleChat(today))}>Try a sample chat</button>
        </div>
      </section>
    )

  return (
    <form className="chat-in" onSubmit={save}>
      <div className="chat-who">
        <div>
          <h3>{sender}</h3>
          <p>{chat.length} messages{chat.length > MOST_LINES && `. Recall reads the newest ${MOST_LINES}`}. {known ? `Already in your ledger, owes ${openInvoice(known) ? rupees(known.invoices.reduce((s, i) => s + i.amount - i.paid, 0)) : 'nothing'}.` : 'New customer.'}</p>
        </div>
        {senders.length > 1 && (
          <label>Who owes you money?
            <select value={sender} onChange={(e) => { setWho(e.target.value); setFound(null) }}>{senders.map((s) => <option key={s}>{s}</option>)}</select>
          </label>
        )}
      </div>

      {!found && (
        <div className="actions">
          <button type="button" className="primary" onClick={read} disabled={!!busy}>{busy || 'Read this chat'}</button>
          <button type="button" className="secondary" onClick={() => load('')} disabled={!!busy}>Use another chat</button>
          <small>{backend.ai ? 'The messages go to Groq to be read. Nothing is saved until you confirm.' : 'Nothing is saved until you confirm.'}</small>
        </div>
      )}

      {found && (
        <>
          <p className="found-count" role="status"><strong>{found.events.length}</strong> {found.events.length === 1 ? 'thing' : 'things'} worth remembering <small>{found.by}</small></p>
          <ul className="found">
            {found.events.map((e, i) => (
              <motion.li key={i} className={`${e.type}${found.skipped.has(i) ? ' off' : ''}`} initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: Math.min(i, 12) * 0.07, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>
                <label>
                  <input type="checkbox" checked={!found.skipped.has(i)} onChange={() => toggle(i)} />
                  <time>{formatDate(e.date)}</time>
                  <b>{KINDS[e.type]}</b>
                  <span>{e.text}</span>
                  <em>{meaning(e)}</em>
                </label>
              </motion.li>
            ))}
          </ul>
          {!known && (
            <div className="chat-bill">
              <label>Shop name<input name="business" placeholder={sender} maxLength="120" /></label>
              <label>Still owed today (₹)<input name="owed" type="number" min="1" required /></label>
              <label>Bill due date<input name="dueDate" type="date" required /></label>
            </div>
          )}
          {known && kept.some((e) => e.type === 'payment') && <p>Ticked payments come off the bill. Untick any you have already taken off.</p>}
          <div className="actions">
            <button className="primary" disabled={!!busy || (known && kept.length === 0)}>{busy || (kept.length ? `Remember ${kept.length}` : 'Add customer')}</button>
            <button type="button" className="secondary" onClick={() => load('')} disabled={!!busy}>Start again</button>
          </div>
        </>
      )}
    </form>
  )
}
