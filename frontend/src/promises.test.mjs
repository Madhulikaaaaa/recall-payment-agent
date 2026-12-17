import assert from 'node:assert/strict'
import { promiseState, customerPromises, alerts, nextStep } from './promises.js'

const today = '2025-04-15'

const ramesh = {
  id: 'c1', name: 'Ramesh', business: 'Sharma Steel',
  invoices: [{ id: 'INV-001', amount: 20000, due_date: '2025-03-20', paid: 5000 }],
  events: [
    { date: '2025-03-25', type: 'promise', invoice_id: 'INV-001', text: 'Will pay next week', promise_date: '2025-04-01' },
    { date: '2025-04-02', type: 'broken_promise', invoice_id: 'INV-001', text: 'Did not pay' },
    { date: '2025-04-05', type: 'promise', invoice_id: 'INV-001', text: 'Will pay in parts by Friday', promise_date: '2025-04-10' },
    { date: '2025-04-08', type: 'payment', invoice_id: 'INV-001', amount: 5000, text: 'Paid 5000' },
  ],
}

const suresh = {
  id: 'c3', name: 'Suresh', business: 'Quick Traders',
  invoices: [{ id: 'INV-003', amount: 10000, due_date: '2025-04-01', paid: 0 }],
  events: [
    { date: '2025-04-10', type: 'promise', invoice_id: 'INV-003', text: 'Will pay Monday', promise_date: '2025-04-14' },
  ],
}

const neha = {
  id: 'c4', name: 'Neha', business: 'Neha Fabrics',
  invoices: [{ id: 'INV-004', amount: 5000, due_date: '2025-04-20', paid: 0 }],
  events: [
    { date: '2025-04-12', type: 'promise', invoice_id: 'INV-004', text: 'Will pay before due date', promise_date: '2025-04-18' },
  ],
}

// 1. Promise state detection
const first = ramesh.events[0]
const s1 = promiseState(ramesh, first, today)
assert.equal(s1.status, 'missed', 'First promise should be missed (explicit broken_promise)')

const second = ramesh.events[2]
const s2 = promiseState(ramesh, second, today)
assert.equal(s2.status, 'paid', 'Second promise should be paid (payment followed)')

const sureshP = suresh.events[0]
const s3 = promiseState(suresh, sureshP, today)
assert.equal(s3.status, 'overdue', 'Suresh promise should be overdue (date passed, no payment)')

const nehaP = neha.events[0]
const s4 = promiseState(neha, nehaP, today)
assert.equal(s4.status, 'upcoming', 'Neha promise should be upcoming (date not passed)')

// 2. Customer promises list
const rp = customerPromises(ramesh, today)
assert.equal(rp.length, 2, 'Ramesh has 2 promises')
assert.equal(rp[0].state.status, 'paid', 'Most recent promise is paid (reversed order)')

// 3. Proactive alerts
const all = [ramesh, suresh, neha]
const a = alerts(all, today)
assert.ok(a.length >= 1, 'At least one alert (Suresh overdue)')
assert.ok(a.some((x) => x.type === 'overdue' && x.customer.id === 'c3'), 'Suresh triggers overdue alert')
// Neha's promise is 3 days away — upcoming but not "soon" (≤2d), so no alert for her. That's correct.

// 4. Next step recommendation
const step = nextStep(suresh, sureshP, today)
assert.ok(step, 'Should recommend a next step for overdue promise')
assert.ok(step.action.length > 0, 'Action text is not empty')
assert.ok(step.reason.length > 0, 'Reason text is not empty')

// 5. Escalation for serial missers
const serial = {
  id: 'c5', name: 'Ghost', business: 'Ghost Co',
  invoices: [{ id: 'INV-005', amount: 50000, due_date: '2025-03-01', paid: 0 }],
  events: [
    { date: '2025-03-05', type: 'promise', invoice_id: 'INV-005', text: 'P1', promise_date: '2025-03-10' },
    { date: '2025-03-11', type: 'broken_promise', invoice_id: 'INV-005', text: 'M1' },
    { date: '2025-03-15', type: 'promise', invoice_id: 'INV-005', text: 'P2', promise_date: '2025-03-20' },
    { date: '2025-03-21', type: 'broken_promise', invoice_id: 'INV-005', text: 'M2' },
    { date: '2025-03-25', type: 'promise', invoice_id: 'INV-005', text: 'P3', promise_date: '2025-04-01' },
    { date: '2025-04-02', type: 'broken_promise', invoice_id: 'INV-005', text: 'M3' },
    { date: '2025-04-05', type: 'promise', invoice_id: 'INV-005', text: 'P4', promise_date: '2025-04-12' },
  ],
}
const escStep = nextStep(serial, serial.events[6], today)
assert.ok(escStep.action.includes('Escalate'), 'Serial misser should get escalation')

console.log('✓ All promise tracker tests passed')
