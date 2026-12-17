import { detectConflicts, conflictCount } from './conflicts.js'
import assert from 'node:assert/strict'

const today = '2025-04-15'

// ── Conflicting promises ─────────────────────────────────────────────
const conflictCustomer = {
  id: 'c1', name: 'Ramesh', business: 'R Traders',
  invoices: [{ id: 'INV-001', amount: 50000, paid: 0 }],
  events: [
    { date: '2025-04-01', type: 'promise', invoice_id: 'INV-001', promise_date: '2025-04-10', text: 'Will pay Friday' },
    { date: '2025-04-05', type: 'promise', invoice_id: 'INV-001', promise_date: '2025-04-14', text: 'Actually Monday' },
  ],
}
const c1 = detectConflicts(conflictCustomer, today)
assert.ok(c1.some((c) => c.type === 'conflicting_promise'), 'detects conflicting promise dates')
console.log('✓ conflicting promises detected')

// ── Duplicate payments ───────────────────────────────────────────────
const dupeCustomer = {
  id: 'c2', name: 'Suresh', business: 'S Corp',
  invoices: [{ id: 'INV-002', amount: 30000, paid: 20000 }],
  events: [
    { date: '2025-04-10', type: 'payment', invoice_id: 'INV-002', amount: 10000 },
    { date: '2025-04-10', type: 'payment', invoice_id: 'INV-002', amount: 10000 },
  ],
}
const c2 = detectConflicts(dupeCustomer, today)
assert.ok(c2.some((c) => c.type === 'duplicate_payment'), 'detects duplicate payment')
console.log('✓ duplicate payments detected')

// ── Overpayment ──────────────────────────────────────────────────────
const overCustomer = {
  id: 'c3', name: 'Neha', business: 'N Store',
  invoices: [{ id: 'INV-003', amount: 20000, paid: 25000 }],
  events: [
    { date: '2025-04-05', type: 'payment', invoice_id: 'INV-003', amount: 15000 },
    { date: '2025-04-08', type: 'payment', invoice_id: 'INV-003', amount: 10000 },
  ],
}
const c3 = detectConflicts(overCustomer, today)
assert.ok(c3.some((c) => c.type === 'overpayment'), 'detects overpayment')
console.log('✓ overpayment detected')

// ── Reversed transaction ─────────────────────────────────────────────
const reverseCustomer = {
  id: 'c4', name: 'Vikram', business: 'V Ltd',
  invoices: [{ id: 'INV-004', amount: 40000, paid: 0 }],
  events: [
    { date: '2025-04-10', type: 'payment', invoice_id: 'INV-004', amount: -5000, text: 'Refund issued' },
  ],
}
const c4 = detectConflicts(reverseCustomer, today)
assert.ok(c4.some((c) => c.type === 'reversed'), 'detects reversed transaction')
console.log('✓ reversed transaction detected')

// ── Unverified promise ───────────────────────────────────────────────
const unverifiedCustomer = {
  id: 'c5', name: 'Farah', business: 'F Shop',
  invoices: [{ id: 'INV-005', amount: 15000, paid: 0 }],
  events: [
    { date: '2025-04-01', type: 'promise', invoice_id: 'INV-005', promise_date: '2025-04-05', text: 'Will pay Saturday' },
    // No follow-up at all — promise date passed, nothing recorded
  ],
}
const c5 = detectConflicts(unverifiedCustomer, today)
assert.ok(c5.some((c) => c.type === 'unverified'), 'detects unverified promise')
console.log('✓ unverified promise detected')

// ── Clean customer — no conflicts ────────────────────────────────────
const cleanCustomer = {
  id: 'c6', name: 'Joseph', business: 'J Inc',
  invoices: [{ id: 'INV-006', amount: 10000, paid: 10000 }],
  events: [
    { date: '2025-04-01', type: 'promise', invoice_id: 'INV-006', promise_date: '2025-04-05', text: 'Friday' },
    { date: '2025-04-04', type: 'payment', invoice_id: 'INV-006', amount: 10000, text: 'Paid in full' },
  ],
}
const c6 = detectConflicts(cleanCustomer, today)
assert.equal(c6.length, 0, 'clean customer has no conflicts')
console.log('✓ clean customer passes integrity check')

// ── conflictCount helper ─────────────────────────────────────────────
assert.ok(conflictCount(conflictCustomer, today) >= 1, 'conflictCount returns warning count')
assert.equal(conflictCount(cleanCustomer, today), 0, 'conflictCount is 0 for clean customer')
console.log('✓ conflictCount helper works')

console.log('\nAll conflict detection tests pass ✓')
