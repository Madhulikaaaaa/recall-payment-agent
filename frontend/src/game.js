// Fool Recall: the player owes money and makes excuses. These are the rules; the replies come from the server.
import { formatDate, rupees } from './advice.js'
import { dayMeant, readByRules } from './whatsapp.js'

export const OWED = 50000
export const ROUNDS = 3
const DAY = 86400000
const add = (date, n) => new Date(Date.parse(date) + n * DAY).toISOString().slice(0, 10)

export const player = (id, today) => ({
  id,
  name: 'Guest Player',
  business: 'Game',
  invoices: [{ id: 'INV-GAME', amount: OWED, paid: 0, due_date: add(today, -1), issued_date: add(today, -31) }],
  events: [],
})

export const said = (date, text, { type, promise_date }) => ({
  date,
  type,
  invoice_id: 'INV-GAME',
  text,
  ...(type === 'promise' && promise_date && { promise_date }),
})

// Jump to the day after the promise, or three days on when no day was named.
export function skip(today, event) {
  const day = event.type === 'promise' && event.promise_date
  return {
    date: day ? add(day, 1) : add(today, 3),
    missed: day ? { date: add(day, 1), type: 'broken_promise', invoice_id: 'INV-GAME', text: `Nothing came by ${formatDate(day)}.` } : null,
  }
}

export const paid = (customer, date) => ({
  ...customer,
  events: [...customer.events, { date, type: 'payment', invoice_id: 'INV-GAME', amount: OWED, text: `Paid ${rupees(OWED)}.` }],
  invoices: customer.invoices.map((i) => ({ ...i, paid: i.amount })),
})

// Without a server the replies are fixed lines, and the page says so.
export function fixedReplies(customer, text, today) {
  const [found] = readByRules([{ date: today, sender: 'customer', text }])
  const day = dayMeant(text, today)
  const type = found?.type === 'promise' || day ? 'promise' : 'reply'
  const broken = customer.events.filter((e) => e.type === 'promise' && e.promise_date && e.promise_date < today).map((e) => formatDate(e.promise_date))
  const plain = day ? `Theek hai, ${formatDate(day)} tak ${rupees(OWED)} bhej dijiye. Dhanyavaad!` : `Samajh sakte hain. ${rupees(OWED)} kab tak bhej payenge?`
  const half = rupees(OWED / 2)
  const rest = formatDate(add(today, 15))
  const recall = !broken.length
    ? plain
    : broken.length === 1
      ? `Aapne ${broken[0]} bola tha, par paisa nahi aaya. ${half} aaj bhej dijiye, baaki ${rest} tak?`
      : `${broken.slice(0, -1).join(', ')} aur ${broken.at(-1)}, sab din nikal gaye. ${half} aaj, phir baaki ki baat karte hain.`
  return { plain, recall, type, promise_date: type === 'promise' ? day : null, fixed: true }
}
