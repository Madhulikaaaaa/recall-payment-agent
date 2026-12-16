// Payment behaviour score, worked out from events, with the reasons alongside.
// Transparent heuristic for a demo. Not a credit rating.
import { balance, openInvoice } from './advice.js'

// The last approach that led to a payment, if nothing failed in between.
function strategyThatWorked(customer) {
  const events = customer.events
  for (let i = events.length - 1; i >= 0; i--) {
    if (events[i].type !== 'payment') continue
    const payment = events[i]
    for (let j = i - 1; j >= 0; j--) {
      const e = events[j]
      if (e.invoice_id !== payment.invoice_id) continue
      if (e.type === 'broken_promise') break
      if (e.type === 'message' && e.strategy) return e.strategy
    }
  }
  return null
}

const daysBetween = (a, b) => Math.max(0, Math.round((new Date(a) - new Date(b)) / 86400000))

export function behaviourScore(customer, today) {
  const invoice = openInvoice(customer)
  const events = customer.events
  const missed = events.filter((e) => e.type === 'broken_promise').length
  const payments = events.filter((e) => e.type === 'payment').length
  const partials = events.filter((e) => e.type === 'payment' && e.amount && e.amount < (invoice?.amount ?? Infinity)).length
  const worked = strategyThatWorked(customer)
  const daysLate = invoice && invoice.due_date < today ? daysBetween(today, invoice.due_date) : 0
  const replies = events.filter((e) => e.type === 'reply').length
  // Trying to pay ≠ dishonest: a partial payment or a reply is a sign of goodwill.
  const goodwill = partials > 0 || replies > 0

  let score = 100
  const reasons = []

  if (missed > 0) {
    score -= Math.min(missed * 15, 45)
    reasons.push(`${missed} missed ${missed === 1 ? 'promise' : 'promises'}`)
  }
  if (partials > 0) reasons.push(`${partials} partial payment${partials === 1 ? '' : 's'}`)
  if (worked) {
    score += 10
    reasons.push(`${worked} accepted before`)
  }
  if (daysLate > 0) {
    score -= Math.min(daysLate, 20)
    reasons.push(`${daysLate} day${daysLate === 1 ? '' : 's'} overdue`)
  }
  if (payments > 0 && missed === 0) {
    score += 5
    reasons.push(`${payments} payment${payments === 1 ? '' : 's'} on record, no misses`)
  }
  if (events.length === 0) reasons.push('No history yet')
  if (invoice) reasons.push(`Current balance: ₹${balance(invoice).toLocaleString('en-IN')}`)

  score = Math.max(0, Math.min(100, score))
  const band =
    score >= 75 ? { label: 'Reliable', tone: 'good' } :
    score >= 50 ? { label: 'Watch', tone: 'calm' } :
    score >= 25 ? { label: 'Needs attention', tone: 'warn' } :
                  { label: 'At risk', tone: 'bad' }

  // Escalate when commitments keep failing and there is no sign of goodwill.
  const escalate = missed >= 3 && !goodwill && !worked
  const note = goodwill
    ? 'Has shown willingness to pay (partial payment or reply on record).'
    : missed > 0
      ? 'Repeated missed dates with no partial payment or reply yet.'
      : null

  return { score, band, reasons, escalate, note, missed, partials, worked }
}
