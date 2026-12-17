import { parseAmount, parseDate, parseType, matchCustomer, parseVoice } from './voice.js'
import assert from 'node:assert/strict'

// ── Amount parsing ───────────────────────────────────────────────────
assert.equal(parseAmount('paid ten thousand'), 10000)
assert.equal(parseAmount('Rs 50,000 received'), 50000)
assert.equal(parseAmount('₹15000'), 15000)
assert.equal(parseAmount('twenty five thousand'), 25000)
assert.equal(parseAmount('fifty thousand rupees'), 50000)
assert.equal(parseAmount('one lakh'), 100000)
assert.equal(parseAmount('five hundred'), 500)
assert.equal(parseAmount('no amount mentioned'), null)
console.log('✓ amount parsing works')

// ── Date parsing ─────────────────────────────────────────────────────
const base = '2025-04-15' // Tuesday
assert.equal(parseDate('paid today', base), '2025-04-15')
assert.equal(parseDate('will pay tomorrow', base), '2025-04-16')
assert.equal(parseDate('day after tomorrow', base), '2025-04-17')
assert.equal(parseDate('next Monday', base), '2025-04-21')
assert.equal(parseDate('next week', base), '2025-04-22')
assert.equal(parseDate('in 3 days', base), '2025-04-18')
assert.equal(parseDate('nothing here', base), null)
console.log('✓ date parsing works')

// ── Type detection ───────────────────────────────────────────────────
assert.equal(parseType('Ramesh paid ten thousand'), 'payment')
assert.equal(parseType('he promised to pay Friday'), 'promise')
assert.equal(parseType('he will pay next week'), 'promise')
assert.equal(parseType('Ramesh said he needs more time'), 'reply')
assert.equal(parseType('he missed the deadline'), 'broken_promise')
assert.equal(parseType('some random text'), null)
console.log('✓ type detection works')

// ── Customer matching ────────────────────────────────────────────────
const customers = [
  { id: 'c1', name: 'Ramesh Patel', business: 'R Traders' },
  { id: 'c2', name: 'Sunita Verma', business: 'S Corp' },
  { id: 'c3', name: 'Joseph Thomas', business: 'J Inc' },
]
assert.equal(matchCustomer('Ramesh paid today', customers)?.id, 'c1')
assert.equal(matchCustomer('Sunita called me', customers)?.id, 'c2')
assert.equal(matchCustomer('Joseph will pay', customers)?.id, 'c3')
assert.equal(matchCustomer('unknown person', customers), null)
console.log('✓ customer matching works')

// ── Full parse ───────────────────────────────────────────────────────
const result = parseVoice('Ramesh paid ten thousand today, he will clear remaining next Monday', customers, '2025-04-15')
assert.equal(result.customer?.id, 'c1')
assert.equal(result.amount, 10000)
assert.equal(result.type, 'payment')
assert.ok(result.date, 'has a date')
assert.ok(result.promiseDate, 'detected the promise date too')
assert.equal(result.confidence, 'high')
console.log('✓ full voice parse works')

// Edge: promise only
const p = parseVoice('Sunita promised to pay twenty thousand next Friday', customers, '2025-04-15')
assert.equal(p.customer?.id, 'c2')
assert.equal(p.type, 'promise')
assert.equal(p.amount, 20000)
console.log('✓ promise-only parse works')

console.log('\nAll voice agent tests pass ✓')
