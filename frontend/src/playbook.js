// Business-wide learning: group customers by behaviour, aggregate which strategies worked in each group.
// Only counts cross between customers — never their names, bills or messages.
import { balance, openInvoice } from './advice.js'
import { messageOutcome } from './analytics.js'

const SEGMENTS = [
  { key: 'new',        label: 'New customer',     tone: 'calm', note: 'No history yet. The playbook will fill in as events pile up.' },
  { key: 'reliable',   label: 'Reliable',         tone: 'good', note: 'No missed promises. Pays what is owed.' },
  { key: 'slow',       label: 'Slow but present', tone: 'warn', note: 'Pays, but often after follow-up. No missed promises so far.' },
  { key: 'negotiator', label: 'Negotiator',       tone: 'warn', note: 'Misses dates but does pay — often in parts.' },
  { key: 'avoider',    label: 'Hard to reach',    tone: 'bad',  note: 'Misses dates and no payment on record for the current bill.' },
]
const info = (key) => SEGMENTS.find((s) => s.key === key)

export function segmentOf(customer) {
  const events = customer.events
  if (events.length === 0) return info('new')
  const misses = events.filter((e) => e.type === 'broken_promise').length
  const payments = events.filter((e) => e.type === 'payment').length
  const partials = events.filter((e) => {
    if (e.type !== 'payment' || !e.amount) return false
    const invoice = customer.invoices.find((i) => i.id === e.invoice_id)
    return invoice && e.amount < invoice.amount
  }).length
  if (misses === 0 && payments > 0) return info('reliable')
  if (misses > 0 && (partials > 0 || payments > 0)) return info('negotiator')
  if (misses > 0) return info('avoider')
  return info('slow')
}

// For each segment: which strategies worked how often, across every customer in that segment.
export function playbook(customers) {
  const groups = Object.fromEntries(SEGMENTS.map((s) => [s.key, { ...s, customers: 0, strategies: {} }]))
  for (const c of customers) {
    const seg = segmentOf(c)
    const bucket = groups[seg.key]
    bucket.customers += 1
    for (const e of c.events) {
      if (e.type !== 'message' || !e.strategy) continue
      const row = bucket.strategies[e.strategy] ||= { strategy: e.strategy, tried: 0, worked: 0 }
      row.tried += 1
      if (messageOutcome(c, e) === 'win') row.worked += 1
    }
  }
  return Object.values(groups).map((g) => ({
    ...g,
    strategies: Object.values(g.strategies).sort((a, b) => b.worked - a.worked || b.tried - a.tried),
  }))
}

// The playbook suggestion for one customer, based on what has worked for similar customers in this business.
export function suggestionFor(customer, customers) {
  const seg = segmentOf(customer)
  const row = playbook(customers).find((g) => g.key === seg.key)
  if (!row || row.customers === 0) return { segment: seg, strategy: null, note: 'No similar customers to learn from yet.' }
  const peerCount = seg.key === 'new' ? row.customers : Math.max(0, row.customers - 1) // don't count this customer
  const top = row.strategies.find((s) => s.worked > 0)
  if (!top) {
    return {
      segment: seg,
      strategy: null,
      peers: peerCount,
      note: peerCount === 0
        ? 'This is the first customer in this segment. No peer data yet.'
        : `${peerCount} other ${peerCount === 1 ? 'customer' : 'customers'} in this segment, but no strategy has a confirmed win here yet.`,
    }
  }
  return {
    segment: seg,
    strategy: top,
    peers: peerCount,
    note: `"${top.strategy}" led to payment ${top.worked} of ${top.tried} times across ${row.customers} ${row.customers === 1 ? 'customer' : 'customers'} in this segment.`,
  }
}
