// Run: node src/history.test.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { collectedInMonth, outcome, promises } from './history.js'

const data = JSON.parse(readFileSync(new URL('../../backend/data/sample_data.json', import.meta.url)))
const by = (id) => data.customers.find((c) => c.id === id)
const statuses = (id) => promises(by(id), data.today).map((p) => p.status)
const results = (id) => by(id).events.filter((e) => e.type === 'message').map((e) => outcome(by(id), e))

assert.deepEqual(statuses('ramesh'), ['Missed', 'Missed', 'Missed', 'Missed'])
assert.deepEqual(statuses('joseph'), ['Upcoming'])
assert.deepEqual(results('ramesh'), ['No payment', 'No payment', 'No payment', 'Worked', 'No payment', 'Worked', 'No payment'])
assert.deepEqual(results('meena'), ['No payment', 'No payment', 'Worked', 'No payment', 'Worked', 'Waiting'])
assert.equal(collectedInMonth(data.customers, data.today), 72500)
const ramesh = structuredClone(by('ramesh'))
ramesh.events.push({ date: data.today, type: 'payment', invoice_id: 'INV-118', text: 'Paid.', amount: 1 })
assert.equal(outcome(ramesh, ramesh.events.findLast((e) => e.type === 'message')), 'No payment')

console.log('History checks passed.')
