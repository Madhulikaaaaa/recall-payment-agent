// Memory Conflict Detection — catches contradictions, duplicates and
// suspicious data before the agent blindly trusts everything it stores.
//
// Each detector returns an array of { type, severity, title, detail, events }.
// severity: 'warning' (ask human to verify) or 'info' (flag for awareness).

import { balance } from './advice.js'

// ── 1. Conflicting promise dates ─────────────────────────────────────
// Two or more open promises on the same invoice with different dates.
function conflictingPromises(customer) {
  const promises = customer.events.filter((e) => e.type === 'promise' && e.promise_date)
  const byInvoice = {}
  for (const p of promises) {
    ;(byInvoice[p.invoice_id] ??= []).push(p)
  }

  const conflicts = []
  for (const [inv, list] of Object.entries(byInvoice)) {
    if (list.length < 2) continue
    // Compare consecutive promises — later one overrides earlier, but flag it
    for (let i = 1; i < list.length; i++) {
      const prev = list[i - 1]
      const curr = list[i]
      if (prev.promise_date !== curr.promise_date) {
        conflicts.push({
          type: 'conflicting_promise',
          severity: 'warning',
          title: `Promise date changed on ${inv}`,
          detail: `${customer.name} first promised ${fmtDate(prev.promise_date)}, then changed to ${fmtDate(curr.promise_date)}. Verify which commitment is current.`,
          events: [prev, curr],
        })
      }
    }
  }
  return conflicts
}

// ── 2. Duplicate payment events ──────────────────────────────────────
// Same invoice, same amount, same day — likely entered twice.
function duplicatePayments(customer) {
  const payments = customer.events.filter((e) => e.type === 'payment' && e.amount)
  const seen = new Map()
  const conflicts = []

  for (const p of payments) {
    const key = `${p.invoice_id}|${p.amount}|${p.date}`
    if (seen.has(key)) {
      conflicts.push({
        type: 'duplicate_payment',
        severity: 'warning',
        title: `Possible duplicate payment on ${p.invoice_id}`,
        detail: `₹${p.amount.toLocaleString('en-IN')} recorded twice on ${fmtDate(p.date)}. If this was a single payment, remove the duplicate.`,
        events: [seen.get(key), p],
      })
    } else {
      seen.set(key, p)
    }
  }
  return conflicts
}

// ── 3. Overpayment / incorrect balance ───────────────────────────────
// Total payments on an invoice exceed the invoice amount.
function balanceErrors(customer) {
  const conflicts = []
  for (const inv of customer.invoices) {
    const totalPaid = customer.events
      .filter((e) => e.type === 'payment' && e.invoice_id === inv.id)
      .reduce((sum, e) => sum + (e.amount || 0), 0)

    if (totalPaid > inv.amount) {
      conflicts.push({
        type: 'overpayment',
        severity: 'warning',
        title: `Overpayment on ${inv.id}`,
        detail: `Invoice is ₹${inv.amount.toLocaleString('en-IN')} but total payments add up to ₹${totalPaid.toLocaleString('en-IN')}. Check for duplicate entries or incorrect amounts.`,
        events: customer.events.filter((e) => e.type === 'payment' && e.invoice_id === inv.id),
      })
    }
  }
  return conflicts
}

// ── 4. Changed payment dates ─────────────────────────────────────────
// A promise was recorded, then a payment on the same invoice came on a
// very different date (>7 days off). The timeline may not match what
// was agreed.
function changedPaymentDates(customer) {
  const conflicts = []
  for (const inv of customer.invoices) {
    const promise = [...customer.events].reverse().find(
      (e) => e.type === 'promise' && e.invoice_id === inv.id && e.promise_date
    )
    if (!promise) continue

    const payments = customer.events.filter(
      (e) => e.type === 'payment' && e.invoice_id === inv.id && e.date
    )
    for (const pay of payments) {
      const diff = daysBetween(promise.promise_date, pay.date)
      if (Math.abs(diff) > 7) {
        conflicts.push({
          type: 'date_mismatch',
          severity: 'info',
          title: `Payment date differs from promise on ${inv.id}`,
          detail: `Promised ${fmtDate(promise.promise_date)} but payment came ${fmtDate(pay.date)} (${Math.abs(diff)} days ${diff > 0 ? 'late' : 'early'}). Timeline may need updating.`,
          events: [promise, pay],
        })
      }
    }
  }
  return conflicts
}

// ── 5. Reversed / negative transactions ──────────────────────────────
// A payment with a negative amount or a note containing "reverse",
// "refund", "cancel".
function reversedTransactions(customer) {
  const REVERSE_WORDS = /\b(reverse|refund|cancel|chargeback|returned)\b/i
  return customer.events
    .filter(
      (e) =>
        e.type === 'payment' &&
        ((e.amount != null && e.amount < 0) || REVERSE_WORDS.test(e.text || '')),
    )
    .map((e) => ({
      type: 'reversed',
      severity: 'warning',
      title: `Possible reversed transaction on ${e.invoice_id}`,
      detail: e.amount < 0
        ? `Negative amount ₹${e.amount.toLocaleString('en-IN')} recorded on ${fmtDate(e.date)}. Verify the invoice balance is correct.`
        : `Payment note mentions a reversal: "${(e.text || '').slice(0, 80)}". Confirm the net amount is accurate.`,
      events: [e],
    }))
}

// ── 6. Unverified promises ───────────────────────────────────────────
// A promise with no follow-up event within 2 days of the promise_date.
// The agent should not trust it without verification.
function unverifiedPromises(customer, today) {
  const conflicts = []
  const promises = customer.events.filter(
    (e) => e.type === 'promise' && e.promise_date,
  )

  for (const p of promises) {
    // Check if there's any follow-up event (payment, broken_promise, or
    // another message) around the promise date.
    // A follow-up is any event on the same invoice that came after the
    // promise was made (not after the promise_date — a payment that
    // arrives early still counts).
    const followUps = customer.events.filter(
      (e) =>
        e !== p &&
        e.invoice_id === p.invoice_id &&
        e.date >= p.date &&
        (e.type === 'payment' || e.type === 'broken_promise' || e.type === 'reply'),
    )

    // If the promise date has passed and there's zero follow-up, it's
    // unverified — we don't know what actually happened.
    if (p.promise_date < today && followUps.length === 0) {
      conflicts.push({
        type: 'unverified',
        severity: 'info',
        title: `Unverified promise on ${p.invoice_id}`,
        detail: `${customer.name} promised ${fmtDate(p.promise_date)} but there is no follow-up recorded. Did they pay, miss, or is the record incomplete?`,
        events: [p],
      })
    }
  }
  return conflicts
}

// ── Public API ───────────────────────────────────────────────────────

/** Run all detectors on one customer. Returns [] when clean. */
export function detectConflicts(customer, today) {
  return [
    ...conflictingPromises(customer),
    ...duplicatePayments(customer),
    ...balanceErrors(customer),
    ...changedPaymentDates(customer),
    ...reversedTransactions(customer),
    ...unverifiedPromises(customer, today),
  ]
}

/** Quick count for the sidebar badge. */
export const conflictCount = (customer, today) =>
  detectConflicts(customer, today).filter((c) => c.severity === 'warning').length

// ── Helpers ──────────────────────────────────────────────────────────

function daysBetween(a, b) {
  return Math.round((new Date(b) - new Date(a)) / 86400000)
}

function fmtDate(d) {
  if (!d) return '—'
  return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  })
}
