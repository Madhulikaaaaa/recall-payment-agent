// Run: node src/lessons.test.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { adviseWithShop, forMemory, headlines, lessons, patterns, shopTip } from './lessons.js'

const data = JSON.parse(readFileSync(new URL('../../backend/data/sample_data.json', import.meta.url)))
const all = lessons(data.customers)
const missed = patterns(all).find((p) => p.key === 'missed').rows[0]
assert.deepEqual(missed, { approach: 'Instalment plan', tried: 3, worked: 3 })
const { best, waste } = headlines(all)
assert.equal(best.approach, 'Instalment plan')
assert.equal(waste.approach, 'WhatsApp reminder')

// Nothing that leaves for the shop's memory names a customer.
const sent = JSON.stringify(forMemory(all))
for (const c of data.customers) for (const name of [c.name, c.name.split(' ')[0], c.business]) assert.ok(!sent.includes(name), name)
const owner = { ...data.customers[0], events: [{ date: '2026-06-01', type: 'message', invoice_id: 'INV-0871', text: 'x', strategy: "Call Ramesh's brother" }, { date: '2026-06-03', type: 'payment', invoice_id: 'INV-0871', text: 'y', amount: 1 }] }
assert.equal(lessons([owner])[0].approach, 'Call brother')
assert.equal(lessons([owner])[0].days, 2)

assert.deepEqual(forMemory(all).find((l) => l.worked === 3 && l.situation.startsWith('After one')), { situation: 'After one missed promise', approach: 'Instalment plan', tried: 3, worked: 3, date: '2026-11-23', days: 2 })

// A new customer gets the shop's advice; one with history keeps their own.
const anita = data.customers.find((c) => c.events.length === 0)
const tip = adviseWithShop(anita, data.customers, data.today)
assert.ok(tip.shop_evidence.length === 1 && tip.message.includes('Anita'))
assert.ok(!adviseWithShop(data.customers[0], data.customers, data.today).shop_evidence)
assert.equal(shopTip(anita, [anita], data.today), null)
console.log('Lesson checks passed.')
