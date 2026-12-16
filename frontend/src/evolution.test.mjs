// Run: node src/evolution.test.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stages } from './evolution.js'

const data = JSON.parse(readFileSync(new URL('../../backend/data/sample_data.json', import.meta.url)))
const today = data.today
const by = (id) => data.customers.find((c) => c.id === id)

// Ramesh: has promise, miss, payments and a strategy that worked.
const r = stages(by('ramesh'), today)
const keys = r.map((s) => s.key)
assert.ok(keys.includes('FirstPromise'), 'Ramesh has a first promise stage')
assert.ok(keys.includes('FirstMiss'), 'Ramesh has a first miss stage')
assert.ok(keys.includes('StrategyWorked'), 'Ramesh has a strategy-worked stage')
assert.equal(r.at(-1).key, 'Current', 'Last stage is the current snapshot')

// Farah: not due yet, no misses. Should still have at least first-bill-opened stage.
const f = stages(by('farah'), today)
assert.ok(f.length >= 1)

// Blank customer: one Unknown stage.
const blank = { id: 'b', name: 'Blank', business: 'Shop', invoices: [], events: [] }
const b = stages(blank, today)
assert.equal(b.length, 1)
assert.equal(b[0].key, 'Unknown')

console.log('Evolution checks passed.', { ramesh: r.length, farah: f.length })
