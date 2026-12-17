// Turns a WhatsApp chat into ledger events. The words and the dates always come from the chat itself.
import { parseAmount, parseDate } from './voice.js'
import { formatDate } from './advice.js'

export const MOST_LINES = 120 // the newest messages sent to the AI in one go

// "12/12/26, 7:45 pm - Name: text" on Android, "[12/12/26, 7:45:12 PM] Name: text" on iPhone.
const ANDROID = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4}),?\s+\d{1,2}[:.]\d{2}(?:[:.]\d{2})?\s*(?:[ap]\.?\s?m\.?)?\s+-\s+(.*)$/i
const IPHONE = /^\[(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4}),?\s+\d{1,2}[:.]\d{2}(?:[:.]\d{2})?\s*(?:[ap]\.?\s?m\.?)?\]\s*(.*)$/i
const NOISE = /^(<media omitted>|<attached: .*>|(image|video|audio|sticker|document|gif|contact card) omitted|this message was deleted\.?|you deleted this message\.?|missed (voice|video) call.*|null)$/i

const pad = (n) => String(n).padStart(2, '0')
const isoDate = (y, m, d) => {
  const year = Number(y) < 100 ? 2000 + Number(y) : Number(y)
  const date = `${year}-${pad(m)}-${pad(d)}`
  const real = new Date(date + 'T00:00:00Z')
  return !Number.isNaN(real.getTime()) && real.toISOString().slice(0, 10) === date ? date : null
}
export const addDays = (date, n) => new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10)

// Returns the messages in order: [{ date, sender, text }]. Empty when this is not an exported chat.
export function parseChat(raw) {
  const rows = []
  for (const line of raw.replace(/[‎‏‪-‮﻿]/g, '').replace(/[  ]/g, ' ').split(/\r?\n/)) {
    const start = line.match(ANDROID) ?? line.match(IPHONE)
    if (start) rows.push({ first: Number(start[1]), second: Number(start[2]), year: start[3], body: start[4] })
    else if (rows.length && line.trim()) rows.at(-1).body += '\n' + line
  }
  // India writes the day first. Read it the other way only if the chat itself proves it.
  const monthFirst = rows.some((r) => r.second > 12) && !rows.some((r) => r.first > 12)
  return rows.flatMap((r) => {
    const date = monthFirst ? isoDate(r.year, r.first, r.second) : isoDate(r.year, r.second, r.first)
    const said = r.body.match(/^([^:\n]{1,60}): ([\s\S]+)$/) // notices from WhatsApp itself have no sender
    const text = said?.[2].replace(/<this message was edited>/i, '').trim()
    return date && text && !NOISE.test(text) ? [{ date, sender: said[1].trim(), text: text.slice(0, 500) }] : []
  })
}

// Who owes the money? Someone already in the ledger, or the name WhatsApp gave the file, or whoever
// makes the promises. Never the shop itself. The owner sees the answer and can change it.
export function guessCustomer(chat, customers, { fileName = '', shop = '' } = {}) {
  const all = [...new Set(chat.map((l) => l.sender))]
  const others = all.filter((s) => s.toLowerCase() !== shop.toLowerCase())
  const senders = others.length ? others : all
  const promised = (s) => chat.filter((l) => l.sender === s && PROMISE.test(l.text)).length
  return senders.find((s) => matchKnown(s, customers))
    ?? senders.find((s) => fileName.toLowerCase().includes(s.toLowerCase()))
    ?? senders.sort((x, y) => promised(y) - promised(x))[0]
}
export const matchKnown = (sender, customers) =>
  customers.find((c) => [c.name, c.business].some((n) => n.toLowerCase() === sender.toLowerCase()))

// ── Reading without AI: a short list of the phrases that matter, in English and Hinglish ──
const HINDI_DAYS = { somvar: 'monday', mangalvar: 'tuesday', budhvar: 'wednesday', guruvar: 'thursday', shukravar: 'friday', shanivar: 'saturday', ravivar: 'sunday' }
const PROMISE = /\b(pakka|promise|will (pay|send|clear|transfer|give)|(de|bhej|kar|clear kar|transfer kar) ?(dunga|doonga|denge|dungi|deta hu|deta hoon)|dunga|doonga|ho jayega|mil jayega)\b/i
const PAID = /\b(paid|sent|transferred|received|credited|bhej diya|bhej di|bhej diye|kar diya|de diya|mil gaya|mil gaye|aa gaya|jama)\b/i
const EXCUSE = /\b(part|parts|instal\w*|disput\w*|quantity|short|damaged|gst|busy|shaadi|wedding|slow|mandi|cash nahi|paisa nahi|paise nahi|call me|later|thoda time|kharab|hospital)\b/i
const ASK = /\b(payment|pending|due|bill|baki|baaki|balance|overdue|reminder|instal\w*|upi|amount|paise|paisa)\b/i

export function dayMeant(text, said) {
  let t = text.toLowerCase()
  for (const [hindi, day] of Object.entries(HINDI_DAYS)) t = t.replace(hindi, day)
  const days = t.match(/\b(\d{1,2}) din\b/)
  if (days) return addDays(said, Number(days[1]))
  if (/\bparso\b/.test(t)) return addDays(said, 2)
  if (/\bkal\b/.test(t)) return addDays(said, 1)
  if (/\baaj\b/.test(t)) return said
  if (/\bmonth end\b|\bmahine ke (end|aakhir)\b/.test(t)) return new Date(Date.UTC(Number(said.slice(0, 4)), Number(said.slice(5, 7)), 0)).toISOString().slice(0, 10)
  const nth = t.match(/\b(\d{1,2})(?:st|nd|rd|th| tarikh| tareekh)\b/)
  if (nth) {
    const [y, m] = said.split('-').map(Number)
    const here = isoDate(y, m, nth[1])
    return here && here >= said ? here : isoDate(m === 12 ? y + 1 : y, (m % 12) + 1, nth[1])
  }
  return parseDate(t, said)
}

export function rupeesIn(text) {
  const short = text.match(/\b(\d+(?:\.\d+)?)\s*(k|hazar|hazaar|lakh|lac)\b/i)
  if (short) return Math.round(Number(short[1]) * (/^[kh]/i.test(short[2]) ? 1000 : 100000))
  return parseAmount(text)
}

export function readByRules(lines) {
  return lines.flatMap(({ date, sender, text }, line) => {
    const base = { line, date, text }
    if (PAID.test(text) && !PROMISE.test(text) && rupeesIn(text)) return [{ ...base, type: 'payment', amount: rupeesIn(text) }]
    if (sender === 'customer' && PROMISE.test(text)) return [{ ...base, type: 'promise', promise_date: dayMeant(text, date) }]
    if (sender === 'customer' && EXCUSE.test(text)) return [{ ...base, type: 'reply' }]
    if (sender === 'owner' && ASK.test(text)) return [{ ...base, type: 'message', strategy: /instal|part/i.test(text) ? 'Instalment plan' : /\bupi\b/i.test(text) ? 'UPI link' : 'WhatsApp reminder' }]
    return []
  })
}

// A promised day that went by with no payment in the chat. Worked out, so the owner is asked to confirm it.
export function withMissed(events, today) {
  const missed = events.flatMap((e) => {
    if (e.type !== 'promise' || !e.promise_date || e.promise_date >= today) return []
    const after = events.filter((x) => x.line > e.line && x.date <= e.promise_date)
    if (after.some((x) => x.type === 'payment' || x.type === 'promise')) return []
    return [{ line: e.line + 0.5, date: addDays(e.promise_date, 1), type: 'broken_promise', text: `No payment by ${formatDate(e.promise_date)} in the WhatsApp chat.`, derived: true }]
  })
  return [...events, ...missed].sort((a, b) => a.date.localeCompare(b.date) || a.line - b.line)
}

const sameEvent = (a, b) =>
  a.type === b.type && a.date === b.date && (a.type === 'payment' ? a.amount === b.amount : a.type === 'message' || a.type === 'reply' ? a.text === b.text : true)
export const alreadySaved = (customer, event) => !!customer?.events.some((e) => sameEvent(e, event))

// The bill that was running when something was said.
const billAt = (invoices, date) => {
  const byStart = [...invoices].sort((a, b) => (a.issued_date ?? a.due_date).localeCompare(b.issued_date ?? b.due_date))
  return byStart.findLast((i) => (i.issued_date ?? i.due_date) <= date) ?? byStart[0]
}

// Adds confirmed events to a customer, oldest first. A payment also comes off its bill.
export function mergeChat(customer, found) {
  const paid = {}
  const events = found.filter((e) => !alreadySaved(customer, e)).map(({ line, derived, ...event }) => {
    const bill = billAt(customer.invoices, event.date)
    if (event.type === 'payment') paid[bill.id] = (paid[bill.id] ?? 0) + event.amount
    return { ...event, invoice_id: bill.id }
  })
  return {
    ...customer,
    events: [...customer.events, ...events].sort((a, b) => a.date.localeCompare(b.date)),
    invoices: customer.invoices.map((i) => (paid[i.id] ? { ...i, paid: Math.min(i.amount, i.paid + paid[i.id]) } : i)),
  }
}

// A short invented chat, dated back from the ledger's own "today".
export function sampleChat(today) {
  const at = (ago, time, who, text) => {
    const [y, m, d] = addDays(today, -ago).split('-')
    return `${d}/${m}/${y.slice(2)}, ${time} - ${who}: ${text}`
  }
  const me = 'Mauli Textiles', him = 'Sanjay Kadam'
  return [
    at(24, '11:02 am', me, 'Sanjay bhai, 48,000 ka bill pending hai. Payment kab tak hoga?'),
    at(24, '1:40 pm', him, 'Haan bhai, 4 din mein pakka bhej dunga'),
    at(24, '1:41 pm', me, '👍'),
    at(18, '10:15 am', me, 'Bhai payment nahi aaya abhi tak'),
    at(18, '6:52 pm', him, 'Shaadi season slow chal raha hai. Ek saath nahi hoga, do parts mein de sakta hu?'),
    at(17, '10:05 am', me, 'Theek hai, 2 instalment mein kar do. Aadha abhi, aadha baad mein'),
    at(16, '8:20 pm', him, '20,000 GPay kar diya bhai, check karo'),
    at(16, '8:31 pm', me, 'Mil gaya, thank you 🙏'),
    at(9, '12:10 pm', him, 'Naya stock kab aa raha hai?'),
    at(3, '7:30 pm', him, 'Baki ka kal de dunga pakka'),
  ].join('\n')
}
