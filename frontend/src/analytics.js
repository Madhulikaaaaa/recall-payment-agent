// Everything on the analytics page is worked out from the events you can see, not invented.
// A "win" means a payment followed the message before any other message or broken promise on that bill.
import { balance } from './advice.js'

const laterOn = (events, event) =>
  events.slice(events.indexOf(event) + 1).filter((e) => e.invoice_id === event.invoice_id)

// Did this message lead to a payment? Returns 'win', 'loss' or 'pending'.
export function messageOutcome(customer, message) {
  const rest = laterOn(customer.events, message)
  for (const e of rest) {
    if (e.type === 'payment') return 'win'
    if (e.type === 'broken_promise' || (e.type === 'message' && e.date !== message.date)) return 'loss'
  }
  return 'pending'
}

// How many promises, misses, payments, messages across every customer.
export function totals(customers) {
  const events = customers.flatMap((c) => c.events)
  const by = (type) => events.filter((e) => e.type === type).length
  const recovered = events
    .filter((e) => e.type === 'payment' && e.amount)
    .reduce((sum, e) => sum + e.amount, 0)
  return {
    interactions: events.length,
    promises: by('promise'),
    misses: by('broken_promise'),
    payments: by('payment'),
    messages: by('message'),
    replies: by('reply'),
    recovered,
  }
}

// For each strategy the owner has used, count how often a payment followed.
export function strategyLeaderboard(customers) {
  const table = {}
  for (const c of customers) {
    for (const e of c.events) {
      if (e.type !== 'message' || !e.strategy) continue
      const row = table[e.strategy] ||= { strategy: e.strategy, tried: 0, worked: 0 }
      row.tried += 1
      if (messageOutcome(c, e) === 'win') row.worked += 1
    }
  }
  return Object.values(table).sort((a, b) => b.worked - a.worked || b.tried - a.tried)
}

// Recommendations the owner marked as sent (message events with a strategy and "Sent:" prefix).
export function acceptedCount(customers) {
  return customers.flatMap((c) => c.events)
    .filter((e) => e.type === 'message' && e.strategy && /^Sent: /.test(e.text)).length
}

// Amount recovered where a payment came in after one of our messages, with no later message or broken promise in between.
export function recoveredAfterMessages(customers) {
  let total = 0
  for (const c of customers) {
    for (const e of c.events) {
      if (e.type !== 'message') continue
      const next = laterOn(c.events, e)
      const payment = next.find((n) => n.type === 'payment')
      const blocker = next.find((n) => n.type === 'broken_promise' || n.type === 'message')
      if (payment && (!blocker || payment.date <= blocker.date)) total += payment.amount || 0
    }
  }
  return total
}

// For one customer: which approaches have led to payment, and which have not.
export function worksFor(customer) {
  const table = {}
  for (const e of customer.events) {
    if (e.type !== 'message' || !e.strategy) continue
    const row = table[e.strategy] ||= { strategy: e.strategy, tried: 0, worked: 0 }
    row.tried += 1
    if (messageOutcome(customer, e) === 'win') row.worked += 1
  }
  return Object.values(table).sort((a, b) => b.worked - a.worked)
}

// What-if: for three shapes of ask, how often have they worked on this customer?
const KINDS = [
  { label: 'Ask for the full amount', match: (s) => /remind|full|standard|polite|short|time|cash flow|discount|UPI/i.test(s) && !/instal|part/i.test(s) },
  { label: 'Offer two instalments', match: (s) => /instal|parts|two/i.test(s) },
  { label: 'Ask for part today', match: (s) => /part\b|partial|half|small/i.test(s) && !/instal|two/i.test(s) },
]

export function whatIf(customer) {
  const outcome = Object.fromEntries(KINDS.map((k) => [k.label, { label: k.label, worked: 0, tried: 0, examples: [] }]))
  for (const e of customer.events) {
    if (e.type !== 'message' || !e.strategy) continue
    const kind = KINDS.find((k) => k.match(e.strategy))
    if (!kind) continue
    const row = outcome[kind.label]
    row.tried += 1
    const o = messageOutcome(customer, e)
    if (o === 'win') row.worked += 1
    if (row.examples.length < 2) row.examples.push({ date: e.date, strategy: e.strategy, outcome: o })
  }
  return Object.values(outcome)
}
