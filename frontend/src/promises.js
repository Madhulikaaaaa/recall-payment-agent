// Autonomous Promise Tracker
// Detects promise deadlines, auto-flags overdue ones, and generates proactive alerts.
// No manual "mark as missed" needed: the system checks the calendar.

import { openInvoice, balance } from './advice.js'

// A promise with a date that has passed without a payment after it → auto-missed.
export function promiseState(customer, promise, today) {
  const after = customer.events
    .slice(customer.events.indexOf(promise) + 1)
    .filter((e) => e.invoice_id === promise.invoice_id)

  // Stop at the next promise (a renewed commitment replaces this one)
  const nextPromise = after.findIndex((e) => e.type === 'promise')
  const window = nextPromise < 0 ? after : after.slice(0, nextPromise)

  const paid = window.find((e) => e.type === 'payment')
  const explicitMiss = window.some((e) => e.type === 'broken_promise')

  if (paid) return { status: 'paid', label: 'Paid', tone: 'good' }
  if (explicitMiss) return { status: 'missed', label: 'Promise broken', tone: 'bad' }
  if (!promise.promise_date) return { status: 'open', label: 'No date set', tone: 'calm' }

  const daysUntil = Math.round((new Date(promise.promise_date) - new Date(today)) / 86400000)

  if (daysUntil < 0) return { status: 'overdue', label: `${Math.abs(daysUntil)}d overdue`, tone: 'bad' }
  if (daysUntil === 0) return { status: 'due_today', label: 'Due today', tone: 'warn' }
  if (daysUntil <= 2) return { status: 'soon', label: `Due in ${daysUntil}d`, tone: 'warn' }
  return { status: 'upcoming', label: `Due ${promise.promise_date.slice(5)}`, tone: 'calm' }
}

// All promises for a customer, enriched with computed state
export function customerPromises(customer, today) {
  return customer.events
    .filter((e) => e.type === 'promise')
    .map((e) => ({
      ...e,
      state: promiseState(customer, e, today),
      customer,
    }))
    .reverse() // newest first
}

// Proactive alerts across all customers — the system spots what needs attention
export function alerts(customers, today) {
  const items = []

  for (const c of customers) {
    const invoice = openInvoice(c)
    if (!invoice) continue

    const promises = customerPromises(c, today)
    for (const p of promises) {
      if (p.state.status === 'due_today') {
        items.push({
          urgency: 1,
          type: 'due_today',
          icon: '⏰',
          title: `${c.name}'s promise expires today`,
          detail: `Said "${p.text}" — watch for payment on ${c.business}'s account`,
          customer: c,
          promise: p,
        })
      }
      if (p.state.status === 'overdue') {
        items.push({
          urgency: 0,
          type: 'overdue',
          icon: '🚨',
          title: `${c.name} missed a promised date`,
          detail: `Promised "${p.text}" by ${p.promise_date} — no payment received`,
          customer: c,
          promise: p,
        })
      }
      if (p.state.status === 'soon') {
        items.push({
          urgency: 2,
          type: 'soon',
          icon: '📋',
          title: `${c.name}'s deadline is ${p.state.label.toLowerCase()}`,
          detail: `Promised "${p.text}" — follow up if nothing arrives`,
          customer: c,
          promise: p,
        })
      }
    }
  }

  // Most urgent first: overdue → due today → soon
  return items.sort((a, b) => a.urgency - b.urgency)
}

// What the agent recommends after a promise is missed — no need for the owner to explain
export function nextStep(customer, promise, today) {
  const missed = customer.events.filter((e) => e.type === 'broken_promise').length
  const overdue = promiseState(customer, promise, today).status === 'overdue'
  const partials = customer.events.filter((e) => e.type === 'payment' && e.amount > 0)

  if (!overdue) return null

  if (missed >= 3)
    return {
      action: 'Escalate: call or visit',
      reason: `${missed} promises missed with no follow-through. Text messages alone are not working.`,
    }

  if (partials.length > 0)
    return {
      action: 'Offer a structured instalment plan',
      reason: `They have made partial payments before (${partials.length} times). Breaking the amount down works with this customer.`,
    }

  if (missed >= 1)
    return {
      action: 'Ask for a smaller part payment today',
      reason: 'A new open-ended promise is unlikely to hold. Asking for part today creates accountability.',
    }

  return {
    action: 'Send a firm follow-up',
    reason: 'The promised date has passed. A direct reminder shows this is being tracked.',
  }
}
