// What the whole shop teaches: which approach led to payment in which situation.
// Only the situation, the approach and the result cross between customers. Never a name, a bill or a quote.
import { messageOutcome } from './analytics.js'
import { REPEAT, advise, balance, openInvoice, rupees } from './advice.js'

export const SITUATIONS = {
  early: 'Before the bill is due',
  late: 'Late, no promise missed',
  missed: 'After one missed promise',
  repeat: 'After two or more missed promises',
}

const situation = (invoice, date, events) => {
  const missed = events.filter((e) => e.invoice_id === invoice.id && e.type === 'broken_promise').length
  if (missed) return missed > 1 ? 'repeat' : 'missed'
  return invoice.due_date >= date ? 'early' : 'late'
}

export const situationNow = (customer, today) => {
  const invoice = openInvoice(customer)
  return invoice ? situation(invoice, today, customer.events) : null
}

// An owner can name an approach themselves, so take the customer's own name out of it.
const nameless = (approach, customer) => {
  const names = customer.name.toLowerCase().split(/\s+/)
  return approach
    .replace(customer.business, '')
    .split(/\s+/)
    .filter((word) => !names.includes(word.toLowerCase().replace(/['’]s$|[^\p{L}\p{N}]+$/gu, '')))
    .join(' ')
    .trim()
}

// One lesson per message whose result is known.
export function lessons(customers) {
  return customers.flatMap((c) =>
    c.events.flatMap((e, at) => {
      const invoice = c.invoices.find((i) => i.id === e.invoice_id)
      if (e.type !== 'message' || !e.strategy || !invoice) return []
      const result = messageOutcome(c, e)
      const approach = nameless(e.strategy, c)
      if (result === 'pending' || !approach) return []
      const worked = result === 'win'
      const paid = worked && c.events.slice(at + 1).find((n) => n.type === 'payment' && n.invoice_id === e.invoice_id)
      const days = worked ? Math.round((Date.parse(paid.date) - Date.parse(e.date)) / 86400000) : null
      return [{ customer: c.id, date: e.date, situation: situation(invoice, e.date, c.events.slice(0, at)), approach, worked, days }]
    }),
  )
}

// For each situation, the approaches tried, best first.
export function patterns(list) {
  return Object.entries(SITUATIONS).map(([key, label]) => {
    const rows = {}
    for (const l of list.filter((x) => x.situation === key)) {
      const row = (rows[l.approach] ||= { approach: l.approach, tried: 0, worked: 0 })
      row.tried += 1
      row.worked += l.worked ? 1 : 0
    }
    return { key, label, rows: Object.values(rows).sort((a, b) => b.worked - a.worked || a.tried - b.tried) }
  })
}

const CALL = /\bcall\b/i

// For a customer with no history: what has worked most for others in the same spot. Needs two successes.
export function shopTip(customer, customers, today) {
  const now = situationNow(customer, today)
  const others = lessons(customers).filter((l) => l.customer !== customer.id)
  const best = patterns(others).find((p) => p.key === now)?.rows.find((r) => !CALL.test(r.approach))
  return best && best.worked >= 2 ? { ...best, label: SITUATIONS[now] } : null
}

export function adviseWithShop(customer, customers, today) {
  const own = advise(customer, today, true)
  const tip = own && customer.events.length === 0 ? shopTip(customer, customers, today) : null
  const script = tip && REPEAT[tip.approach]
  if (!script) return own
  const due = balance(openInvoice(customer))
  const [title, message] = script(customer.name.split(' ')[0], rupees(due), rupees(Math.ceil(due / 2)))
  return {
    ...own,
    title,
    message,
    strategy: tip.approach,
    reason: 'No history with this customer yet, so this uses what worked for similar customers in your shop.',
    shop_evidence: [`${tip.label}: “${tip.approach}” led to payment ${tip.worked} of ${tip.tried} times.`],
  }
}

// The strongest approach, and the plain reminders that rarely work, for the headline of the shop page.
export function headlines(list) {
  const rows = patterns(list).flatMap((p) => p.rows.map((r) => ({ ...r, key: p.key, label: p.label })))
  const best = rows.filter((r) => r.tried >= 2 && r.worked / r.tried > 0.5).sort((a, b) => b.worked / b.tried - a.worked / a.tried || (b.key === 'missed') - (a.key === 'missed') || b.worked - a.worked)[0]
  const waste = rows.filter((r) => r.tried >= 3 && r.worked / r.tried <= 0.25).sort((a, b) => b.tried - b.worked - (a.tried - a.worked))[0]
  return { best, waste }
}

// What goes to Hindsight: one running count per situation and approach.
export function forMemory(list) {
  const middle = (days) => days.sort((a, b) => a - b)[Math.floor(days.length / 2)] ?? null
  return patterns(list).flatMap((p) =>
    p.rows.map((row) => {
      const same = list.filter((l) => l.situation === p.key && l.approach === row.approach)
      return { ...row, situation: p.label, date: same.map((l) => l.date).sort().at(-1), days: middle(same.filter((l) => l.worked).map((l) => l.days)) }
    }),
  )
}
