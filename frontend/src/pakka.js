// The Pakka Meter: what a customer's promise has been worth so far. Counted from their own records.
import { balance, formatDate, openInvoice, rupees } from './advice.js'
import { promiseState } from './promises.js'

const DAY = 86400000
export const GRACE = 7 // days after the promised day that still count
const later = (date, n) => new Date(Date.parse(date) + n * DAY).toISOString().slice(0, 10)
const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]
const first = (customer) => customer.name.split(' ')[0]

export const WORDS = [
  [80, 'Pakka'],
  [40, 'Half pakka'],
  [15, 'Kaccha'],
  [0, 'Hawa'],
]

// Every promise whose day has passed: how much was owed, and what came after it.
function track(customer, today) {
  return customer.events.flatMap((promise, at) => {
    if (promise.type !== 'promise' || !promise.promise_date || promise.promise_date >= today) return []
    const invoice = customer.invoices.find((i) => i.id === promise.invoice_id)
    const paid = (events) => events.filter((e) => e.type === 'payment' && e.invoice_id === promise.invoice_id)
    const owed = (invoice?.amount ?? 0) - paid(customer.events.slice(0, at)).reduce((sum, e) => sum + (e.amount || 0), 0)
    if (owed <= 0) return []
    // Once a new promise was needed, the old one had failed. Money after that belongs to the new one.
    const rest = customer.events.slice(at + 1)
    const renewed = rest.findIndex((e) => e.type === 'promise' && e.invoice_id === promise.invoice_id)
    const after = paid(renewed < 0 ? rest : rest.slice(0, renewed))
    const inTime = after.filter((e) => e.date <= later(promise.promise_date, GRACE)).reduce((sum, e) => sum + (e.amount || 0), 0)
    const money = after[0] ?? null
    return [{
      share: Math.min(1, inTime / owed),
      late: money && Math.max(0, Math.round((Date.parse(money.date) - Date.parse(promise.promise_date)) / DAY)),
      part: money && Math.min(1, (money.amount || 0) / owed),
    }]
  })
}

// { score, word, count, followed, late, part } or null when no promised day has passed yet.
export function pakka(customer, today) {
  const past = track(customer, today)
  if (!past.length) return null
  const score = Math.round((past.reduce((sum, p) => sum + p.share, 0) / past.length) * 100)
  const followed = past.filter((p) => p.part !== null)
  return {
    score,
    word: WORDS.find(([from]) => score >= from)[1],
    count: past.length,
    late: followed.length ? middle(followed.map((p) => p.late)) : null,
    part: followed.length ? middle(followed.map((p) => p.part)) : null,
    followed: followed.length, // promises that brought any money
  }
}

const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`
const share = (part) => (part >= 0.95 ? 'all of it' : part >= 0.45 && part <= 0.55 ? 'half of it' : `about ${Math.round(part * 100)}% of it`)

// The promise still ahead, and what it is likely to bring. Null when nothing is promised.
export function expected(customer, today) {
  const invoice = openInvoice(customer)
  const promise = invoice && customer.events.findLast((e) => e.type === 'promise' && e.invoice_id === invoice.id)
  if (!promise?.promise_date || promise.promise_date < today || promiseState(customer, promise, today).status === 'paid') return null
  const owed = balance(invoice)
  const meter = pakka(customer, today)
  if (!meter) return { promise, owed, amount: null, date: null }
  if (meter.part === null) return { promise, owed, amount: 0, date: null }
  return { promise, owed, amount: Math.round(owed * meter.part), date: later(promise.promise_date, meter.late) }
}

// The translation, in plain words.
export function means(customer, today) {
  const meter = pakka(customer, today)
  const name = first(customer)
  if (!meter) return null
  const next = expected(customer, today)
  if (meter.part === null)
    return `${meter.count === 1 ? 'The only day' : `All ${meter.count} days`} ${name} promised went by with no money.${next ? ` Do not count on ${formatDate(next.promise.promise_date)}.` : ''}`
  const often = meter.followed < meter.count ? `${meter.followed} of ${meter.count} promises brought money. ` : ''
  if (next && often)
    return `${often}If this one does, expect ${rupees(next.amount)} around ${formatDate(next.date)}, not ${rupees(next.owed)} on ${formatDate(next.promise.promise_date)}.`
  if (next)
    return next.amount === next.owed && next.date === next.promise.promise_date
      ? `${name} has paid in full on the promised day before. Expect ${rupees(next.amount)} on ${formatDate(next.date)}.`
      : `Expect ${rupees(next.amount)} around ${formatDate(next.date)}, not ${rupees(next.owed)} on ${formatDate(next.promise.promise_date)}.`
  const usual = `${meter.late ? `about ${days(meter.late)} late` : 'on the day'}, and it is ${share(meter.part)}.`
  return often ? `${often}When it comes, it is ${usual.replace(', and it is', ' and')}` : `When ${name} names a day, money comes ${usual}`
}

// For the shop: what is promised next, and how much of it has a record behind it.
export function outlook(customers, today) {
  const next = customers.map((c) => expected(c, today)).filter(Boolean)
  return {
    promised: next.reduce((sum, e) => sum + e.owed, 0),
    likely: next.reduce((sum, e) => sum + (e.amount ?? 0), 0),
    untested: next.filter((e) => e.amount === null).reduce((sum, e) => sum + e.owed, 0),
  }
}
