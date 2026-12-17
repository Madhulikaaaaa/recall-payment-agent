// Rule-based suggestions, used when the backend (Hindsight + Groq) is not running.
// They read the same events, so the app still shows what memory changes.
import { worksFor } from './analytics.js'

export const rupees = (n) => '₹' + n.toLocaleString('en-IN')

export const formatDate = (d) =>
  new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

export const balance = (invoice) => invoice.amount - invoice.paid

export const openInvoice = (customer) => customer.invoices.find((i) => balance(i) > 0)

export function status(customer, today) {
  const invoice = openInvoice(customer)
  if (!invoice) return { label: 'Paid', tone: 'good' }
  const missed = customer.events.filter((e) => e.type === 'broken_promise').length
  if (missed) return { label: `${missed} missed`, tone: 'bad' }
  if (invoice.due_date < today) return { label: 'Overdue', tone: 'warn' }
  return { label: 'Not due yet', tone: 'calm' }
}

// A dispute stops mattering once the customer promises or pays on that bill again.
export function openDispute(customer, invoice) {
  const events = customer.events.filter((e) => e.invoice_id === invoice.id)
  const at = events.findLastIndex((e) => e.type === 'reply' && /disput/i.test(e.text))
  if (at < 0) return null
  return events.slice(at + 1).some((e) => e.type === 'promise' || e.type === 'payment') ? null : events[at]
}

// What to say again once an approach has led to a payment.
export const REPEAT = {
  'Instalment plan': (name, due, half) => ['Open with two instalments', `Hi ${name}, to keep it easy, could you pay ${half} now and the rest of the ${due} in 15 days?`],
  'Phone call': (name, due) => ['Call instead of texting', `Call script: "Hi ${name}, I'm calling about the ${due}. Which day can you send it?"`],
  'Evening call': (name, due) => ['Call after 7 PM', `Call script: "Hi ${name}, hope the shop went well today. Can we settle the ${due} this week?"`],
  'UPI link': (name, due) => ['Send a UPI link', `Hi ${name}, ${due} is due on this bill. Here is a UPI link to make it quick.`],
  'GST invoice copy': (name, due) => ['Attach the GST invoice copy', `Hi ${name}, sharing the GST invoice copy for your accountant. Could the ${due} be released this week?`],
  'Saturday reminder': (name, due) => ['Ask on Saturday evening', `Hi ${name}, hope the bazaar went well. Could you send the ${due} tonight?`],
  'Afternoon message': (name, due) => ['Message after noon', `Hi ${name}, a gentle reminder about ${due}. Whenever convenient this week is fine.`],
  // The owner decides on discounts, so the message never offers one.
  'Early-payment discount': (name, due) => ['Ask for payment in three days', `Hi ${name}, could you clear the ${due} within the next three days?`],
  'Friendly reminder': (name, due) => ['Keep it short and friendly', `Hi ${name}, a small reminder about the ${due}. Thank you!`],
}

export function advise(customer, today, useMemory) {
  const invoice = openInvoice(customer)
  if (!invoice) return null
  const due = rupees(balance(invoice))
  const half = rupees(Math.ceil(balance(invoice) / 2))
  const name = customer.name.split(' ')[0]
  const notDue = invoice.due_date >= today
  const generic = {
    title: notDue ? 'Send a standard heads-up' : 'Send a standard reminder',
    message: notDue
      ? `Hi ${name}, a quick note that ${due} is due on ${formatDate(invoice.due_date)}. Thank you.`
      : `Hi ${name}, ${due} is overdue. Please pay at the earliest. Thank you.`,
    reason: 'No history used. Every customer gets this same message.',
    evidence: [],
  }
  if (!useMemory) return generic

  const events = customer.events
  if (events.length === 0) return { ...generic, reason: 'No history yet for this customer.' }
  const broken = events.filter((e) => e.invoice_id === invoice.id && e.type === 'broken_promise')
  const worked = worksFor(customer).find((row) => row.worked > 0)
  const proof = worked ? events.filter((e) => e.strategy === worked.strategy) : []

  const dispute = openDispute(customer, invoice)
  if (dispute)
    return {
      title: 'Settle the dispute before asking again',
      message: `Hi ${name}, you raised a question about the quantity on this bill. Can we go through the delivery note together this week and close it?`,
      reason: 'A reminder will not work while the bill is disputed.',
      evidence: [dispute],
    }

  const parts = events.filter((e) => e.type !== 'payment' && /instalment|in parts/i.test(e.text))
  if (parts.length && broken.length)
    return {
      strategy: 'Instalment plan',
      title: 'Offer two instalments',
      message: `Hi ${name}, to make this easier, could you pay ${half} now and the rest in 15 days?`,
      reason: worked?.strategy === 'Instalment plan'
        ? `${broken.length} promised ${broken.length === 1 ? 'date was' : 'dates were'} missed on this bill. Paying in parts has worked before.`
        : 'A promised date was missed, and this customer asked to pay in parts.',
      evidence: [...broken, ...parts].sort((a, b) => a.date.localeCompare(b.date)),
    }

  if (broken.length)
    return {
      title: 'Ask for part payment today',
      message: `Hi ${name}, the date we agreed has passed. Can you send part of the ${due} today and confirm when the rest follows?`,
      reason: 'A promised date was missed, so another open date is unlikely to help.',
      evidence: broken,
    }

  const payday = events.filter((e) => /on the 10th/i.test(e.text))
  if (payday.length)
    return {
      title: 'Time it around their cash flow',
      message: `Hi ${name}, a gentle reminder about ${due}. Could you confirm the transfer date?`,
      reason: 'Their own clients pay on the 10th, so money arrives just after that.',
      evidence: payday,
    }

  if (worked) {
    // An approach the owner named themselves has no script here, so repeat it with a plain message.
    const script = REPEAT[worked.strategy] ?? REPEAT['Friendly reminder']
    const [title, message] = script(name, due, half)
    const offer = worked.strategy === 'Early-payment discount' ? ' It is your call whether to offer it again.' : ''
    return {
      title: REPEAT[worked.strategy] ? title : worked.strategy,
      strategy: worked.strategy,
      message,
      reason: `“${worked.strategy}” led to payment ${worked.worked} of ${worked.tried} ${worked.tried === 1 ? 'time' : 'times'}.${offer}`,
      evidence: proof,
    }
  }

  return {
    ...generic,
    title: 'Keep it short and friendly',
    reason: events.some((e) => e.type === 'broken_promise') ? 'No approach has worked yet.' : 'No missed promises so far.',
    evidence: events.slice(-2),
  }
}
