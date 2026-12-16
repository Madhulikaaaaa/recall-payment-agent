// Rule-based preview of the suggestion engine.
// It will be replaced by the backend (Hindsight + Groq).

export const rupees = (n) => '₹' + n.toLocaleString('en-IN')

export const formatDate = (d) =>
  new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

export const balance = (invoice) => invoice.amount - invoice.paid

export const openInvoice = (customer) => customer.invoices.find((i) => balance(i) > 0)

export function status(customer, today) {
  const invoice = openInvoice(customer)
  if (!invoice) return { label: 'Paid', tone: 'good' }
  const broken = customer.events.filter((e) => e.type === 'broken_promise' && e.invoice_id === invoice.id).length
  if (broken) return { label: `${broken} missed`, tone: 'bad' }
  if (invoice.due_date < today) return { label: 'Overdue', tone: 'warn' }
  return { label: 'Not due yet', tone: 'calm' }
}

export function advise(customer, today, useMemory) {
  const invoice = openInvoice(customer)
  if (!invoice) return null
  const due = rupees(balance(invoice))
  const name = customer.name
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
  const current = events.filter((e) => e.invoice_id === invoice.id)
  const broken = current.filter((e) => e.type === 'broken_promise')
  const find = (pattern) => events.filter((e) => pattern.test(e.text))

  const dispute = find(/disput/i)
  if (dispute.length)
    return {
      title: 'Settle the dispute before asking again',
      message: `Hi ${name}, you raised a question about the quantity on this bill. Can we go through the delivery note together this week and close it?`,
      reason: 'A reminder will not work while the bill is disputed.',
      evidence: dispute,
    }

  const parts = find(/instalment|in parts|three parts/i)
  if (parts.length && (broken.length || current.some((e) => /parts/i.test(e.text)))) {
    const half = rupees(Math.ceil(balance(invoice) / 2))
    return {
      title: 'Offer two instalments',
      message: `Hi ${name}, to make this easier, could you pay ${half} now and the rest in 15 days?`,
      reason: broken.length
        ? `${broken.length} promised dates were missed on this bill. Paying in parts has worked before.`
        : 'This customer prefers paying in parts.',
      evidence: [...broken, ...parts],
    }
  }

  if (broken.length)
    return {
      title: 'Ask for part payment today',
      message: `Hi ${name}, the date we agreed has passed. Can you send part of the ${due} today and confirm when the rest follows?`,
      reason: 'A promised date was missed, so another open date is unlikely to help.',
      evidence: broken,
    }

  const phone = find(/phone/i)
  if (phone.length)
    return {
      title: 'Call instead of texting',
      message: `Call script: "Hi ${name}, I'm calling about the ${due}. Which day can you send it?"`,
      reason: 'Text reminders went unanswered, and a phone call led to payment.',
      evidence: phone,
    }

  const habit = find(/on the 10th|UPI link|discount|afternoon/i)
  if (habit.length) {
    const text = habit.map((e) => e.text).join(' ')
    const [title, extra] = /UPI/.test(text)
      ? ['Send a UPI link with the reminder', 'Here is a UPI link to make it quick.']
      : /discount/.test(text)
        ? ['Offer a small early-payment discount', 'Pay within three days and take 2% off.']
        : /10th/.test(text)
          ? ['Time it around their cash flow', 'Could you confirm the transfer date?']
          : ['Send a polite message after noon', 'Whenever convenient this week is fine.']
    return {
      title,
      message: `Hi ${name}, a gentle reminder about ${due}. ${extra}`,
      reason: 'Based on what got this customer to pay before.',
      evidence: habit,
    }
  }

  return {
    ...generic,
    title: 'Keep it short and friendly',
    reason: events.length ? 'No missed promises so far.' : 'No history yet for this customer.',
    evidence: events.slice(-2),
  }
}
