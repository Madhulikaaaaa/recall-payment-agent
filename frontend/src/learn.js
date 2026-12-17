// Rewinds a customer's record, to show what Recall would have said at any point in it.
import { advise, openInvoice } from './advice.js'

// The ledger as it stood after the first `count` interactions.
export function ledgerAt(customer, count) {
  const events = customer.events.slice(0, count)
  const first = customer.invoices[0]
  const today = events.at(-1)?.date ?? new Date(Date.parse(first.due_date) + 86400000).toISOString().slice(0, 10)
  const invoices = customer.invoices
    .filter((i) => i === first || !i.issued_date || i.issued_date <= today)
    .map((i) => ({
      ...i,
      paid: events.filter((e) => e.type === 'payment' && e.invoice_id === i.id).reduce((sum, e) => sum + (e.amount || 0), 0),
    }))
  return { today, customer: { ...customer, events, invoices } }
}

export function adviceAt(customer, count) {
  const past = ledgerAt(customer, count)
  return advise(past.customer, past.today, true)
}

// Runs of interactions that lead to the same suggestion: each new run is something Recall learned.
export function chapters(customer) {
  const runs = []
  for (let n = 0; n <= customer.events.length; n++) {
    const title = adviceAt(customer, n)?.title ?? 'Bill paid'
    if (runs.at(-1)?.title === title) runs.at(-1).to = n
    else runs.push({ title, from: n, to: n })
  }
  return runs
}

// Up to four points with an open bill, spread over the record, for the live run on Hindsight.
export function checkpoints(customer) {
  const open = customer.events.map((_, i) => i + 1).filter((n) => openInvoice(ledgerAt(customer, n).customer))
  if (open.length <= 4) return open
  return [0, 1, 2, 3].map((i) => open[Math.round((i * (open.length - 1)) / 3)])
}
