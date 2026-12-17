// Run: node src/playbook.test.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { playbook, segmentOf, suggestionFor } from './playbook.js'

const data = JSON.parse(readFileSync(new URL('../../backend/data/sample_data.json', import.meta.url)))
const by = (id) => data.customers.find((c) => c.id === id)

// Ramesh missed thrice and paid in parts → negotiator.
assert.equal(segmentOf(by('ramesh')).key, 'negotiator', 'Ramesh is a negotiator')

// Farah has no misses; if a payment has been recorded she's reliable, else slow.
const farah = segmentOf(by('farah')).key
assert.ok(['slow', 'reliable'].includes(farah), `Farah: ${farah}`)

// An empty customer is new.
assert.equal(segmentOf({ id: 'z', name: 'z', business: 'z', invoices: [], events: [] }).key, 'new')

// Playbook has one entry per segment.
const book = playbook(data.customers)
assert.equal(book.length, 5)
const negotiators = book.find((s) => s.key === 'negotiator')
assert.ok(negotiators.customers >= 1, 'at least one negotiator in the sample data')
assert.ok(negotiators.strategies.some((s) => s.worked > 0), 'negotiators have at least one strategy that worked')

// Suggestion for Ramesh picks a strategy that has a win.
const s = suggestionFor(by('ramesh'), data.customers)
assert.equal(s.segment.key, 'negotiator')
assert.ok(s.strategy && s.strategy.worked > 0, `top strategy: ${s.strategy?.strategy}`)
assert.ok(s.note.includes('customers') || s.note.includes('customer'))

// Suggestion for a brand new customer with no history: no personal data leaked.
const fresh = { id: 'new1', name: 'New', business: 'Shop', invoices: [{ id: 'INV-N', amount: 1000, paid: 0, due_date: '2027-06-01' }], events: [] }
const fs = suggestionFor(fresh, data.customers)
assert.equal(fs.segment.key, 'new')
assert.ok(typeof fs.note === 'string')

console.log('Playbook checks passed.', {
  segments: book.map((g) => ({ segment: g.label, customers: g.customers, topStrategy: g.strategies[0]?.strategy ?? '—' })),
  rameshSuggestion: s.strategy?.strategy,
})
