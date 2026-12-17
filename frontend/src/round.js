// The daily round: for every open bill, decide what to do today and why.
// The interesting answers are the ones a reminder app cannot give: wait, call, or go in person.
import { advise, balance, formatDate, openDispute, openInvoice, rupees } from './advice.js'
import { worksFor } from './analytics.js'
import { promiseState } from './promises.js'

const DAY = 86400000
export const addDays = (date, n) => new Date(Date.parse(date) + n * DAY).toISOString().slice(0, 10)
const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY)

const QUIET_DAYS = 2 // leave people alone this long after a message
const HEADS_UP_DAYS = 3 // how early to mention a bill that is not due yet

const nextSaturday = (today) => addDays(today, (6 - new Date(today).getUTCDay() + 7) % 7)

// Returns { action: 'send' | 'call' | 'visit' | 'wait', reason, until?, because? } or null when nothing is owed.
export function decide(customer, today) {
  const invoice = openInvoice(customer)
  if (!invoice) return null
  const events = customer.events.filter((e) => e.invoice_id === invoice.id)
  const wait = (until, reason, because) => ({ action: 'wait', until, reason, because })

  const promise = events.findLast((e) => e.type === 'promise')
  const state = promise && promiseState(customer, promise, today).status
  if (['upcoming', 'soon', 'due_today'].includes(state))
    return wait(addDays(promise.promise_date, 1), `Promised for ${formatDate(promise.promise_date)}. Chasing before then costs goodwill.`, promise)

  const missed = events.filter((e) => e.type === 'broken_promise').length + (state === 'overdue' ? 1 : 0)
  const paidSomething = customer.events.some((e) => e.type === 'payment')
  if (missed >= 2 && !paidSomething)
    return {
      action: 'visit',
      reason: `${missed} promises missed and nothing ever paid. Another message will not change that.`,
      because: events.findLast((e) => e.type === 'broken_promise') ?? promise,
    }

  const dispute = openDispute(customer, invoice)
  if (dispute) return { action: 'call', reason: 'The bill is disputed. Settle that before asking for money.', because: dispute }

  if (invoice.due_date > addDays(today, HEADS_UP_DAYS))
    return wait(addDays(invoice.due_date, -HEADS_UP_DAYS), `Not due until ${formatDate(invoice.due_date)}.`)

  const last = events.findLast((e) => e.type === 'message')
  if (last && daysBetween(last.date, today) < QUIET_DAYS)
    return wait(addDays(last.date, QUIET_DAYS), `Messaged on ${formatDate(last.date)}. Give them time to answer.`, last)

  const worked = worksFor(customer).find((row) => row.worked > 0)
  const proof = worked && customer.events.findLast((e) => e.strategy === worked.strategy)
  if (worked?.strategy === 'Saturday reminder' && nextSaturday(today) !== today)
    return wait(nextSaturday(today), 'Has cash after the Saturday bazaar. Asking midweek went unanswered.', proof)

  const reason = advise(customer, today, true).reason
  if (missed === 0 && ['Phone call', 'Evening call'].includes(worked?.strategy)) return { action: 'call', reason, because: proof }
  return { action: 'send', reason, because: proof }
}

// Largest amounts first inside each action.
export function planRound(customers, today) {
  return customers
    .map((customer) => ({ customer, decision: decide(customer, today) }))
    .filter((item) => item.decision)
    .sort((a, b) => balance(openInvoice(b.customer)) - balance(openInvoice(a.customer)))
}

export const owedLabel = (customer) => rupees(balance(openInvoice(customer)))
