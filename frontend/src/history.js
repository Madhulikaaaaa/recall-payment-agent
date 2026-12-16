// What the records say happened: how promises ended and whether an approach worked.
// Events are kept oldest first.

const later = (events, event) =>
  events.slice(events.indexOf(event) + 1).filter((e) => e.invoice_id === event.invoice_id)

const upTo = (list, ...types) => {
  const end = list.findIndex((e) => types.includes(e.type))
  return end < 0 ? list : list.slice(0, end)
}

export function promiseStatus(customer, promise, today) {
  const after = upTo(later(customer.events, promise), 'promise')
  const paid = after.find((e) => e.type === 'payment')
  if (paid && (!promise.promise_date || paid.date <= promise.promise_date)) return 'Paid'
  if (after.some((e) => e.type === 'broken_promise')) return 'Missed'
  if (!promise.promise_date || promise.promise_date >= today) return 'Upcoming'
  return paid ? 'Paid late' : 'Missed'
}

export const promises = (customer, today) =>
  customer.events
    .filter((e) => e.type === 'promise')
    .map((e) => ({ ...e, status: promiseStatus(customer, e, today) }))

// An approach worked if money came in before we had to send anything else.
export function outcome(customer, message) {
  const rest = later(customer.events, message)
  if (upTo(rest, 'message', 'broken_promise').some((e) => e.type === 'payment')) return 'Worked'
  return rest.some((e) => e.type === 'message' || e.type === 'broken_promise') ? 'No payment' : 'Waiting'
}

export const collectedInMonth = (customers, today) =>
  customers
    .flatMap((c) => c.events)
    .filter((e) => e.type === 'payment' && e.date.slice(0, 7) === today.slice(0, 7))
    .reduce((sum, e) => sum + (e.amount || 0), 0)
