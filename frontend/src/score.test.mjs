// Run: node src/score.test.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { behaviourScore } from './score.js'

const data = JSON.parse(readFileSync(new URL('../../backend/data/sample_data.json', import.meta.url)))
const today = data.today
const by = (id) => data.customers.find((c) => c.id === id)

// Ramesh: four missed promises, part payments on earlier bills, installments worked, current bill overdue.
const ramesh = behaviourScore(by('ramesh'), today)
assert.ok(ramesh.score > 0 && ramesh.score < 100, 'Ramesh score is bounded')
assert.equal(ramesh.band.label, 'Needs attention', `Ramesh band: ${ramesh.band.label} (${ramesh.score})`)
assert.ok(ramesh.reasons.some((r) => r.includes('4 missed')), 'Ramesh reasons mention 4 missed')
assert.ok(ramesh.reasons.some((r) => r.includes('accepted before')), 'Ramesh reasons mention the approach that worked')
assert.ok(ramesh.note && ramesh.note.includes('willingness'), 'Ramesh gets the goodwill note from partial payments')
assert.equal(ramesh.escalate, false, 'Ramesh does not escalate: he has paid in parts before')

// Farah: not due yet, no misses, no payments.
const farah = behaviourScore(by('farah'), today)
assert.ok(farah.score >= 75, 'Farah has no misses so she is reliable')
assert.equal(farah.escalate, false)

// Vikram: dispute on record with one missed promise.
const vikram = behaviourScore(by('vikram'), today)
assert.ok(vikram.score < 100, 'Vikram has issues on record')

// Build a fake customer with three misses and no partial payment and no reply: should escalate.
const silent = {
  id: 'silent',
  name: 'Silent',
  business: 'Shop',
  invoices: [{ id: 'INV-S', amount: 10000, paid: 0, due_date: '2026-11-01' }],
  events: [
    { date: '2026-11-05', type: 'broken_promise', invoice_id: 'INV-S', text: 'missed' },
    { date: '2026-11-15', type: 'broken_promise', invoice_id: 'INV-S', text: 'missed' },
    { date: '2026-12-01', type: 'broken_promise', invoice_id: 'INV-S', text: 'missed' },
  ],
}
const s = behaviourScore(silent, today)
assert.equal(s.escalate, true, 'Three misses with no reply or partial should escalate')
assert.ok(s.band.tone === 'bad' || s.band.tone === 'warn', `Silent band tone: ${s.band.tone}`)

// Unknown customer: no history.
const fresh = { id: 'f', name: 'F', business: 'Shop', invoices: [{ id: 'INV-F', amount: 1000, paid: 0, due_date: '2027-06-01' }], events: [] }
const h = behaviourScore(fresh, today)
assert.equal(h.band.label, 'Reliable')
assert.ok(h.reasons.some((r) => r.includes('No history yet')))

console.log('Score checks passed.', { ramesh: ramesh.score, farah: farah.score, vikram: vikram.score, silent: s.score, fresh: h.score })
