// Run: node src/analytics.test.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { acceptedCount, recoveredAfterMessages, strategyLeaderboard, totals, whatIf, worksFor } from './analytics.js'

const data = JSON.parse(readFileSync(new URL('../../backend/data/sample_data.json', import.meta.url)))
const by = (id) => data.customers.find((c) => c.id === id)

const t = totals(data.customers)
assert.ok(t.interactions > 0, 'interactions counted')
assert.equal(t.payments, 26, '26 payment events across the sample customers')
assert.equal(t.misses, 10, '10 missed promises total')

// Leaderboard: at least one strategy counted as having worked.
const board = strategyLeaderboard(data.customers)
const inst = board.find((r) => /Instalment|instal/i.test(r.strategy))
assert.ok(inst && inst.worked >= 1, 'Two instalments led to a payment at least once')

// Per customer: Ramesh had instalments work.
const ramesh = worksFor(by('ramesh'))
const rameshInst = ramesh.find((r) => /instal/i.test(r.strategy))
assert.ok(rameshInst && rameshInst.worked >= 1, 'Ramesh paid after instalments were offered')

// What-if for Ramesh: the two-instalments option should have at least one win.
const options = whatIf(by('ramesh'))
const twoPart = options.find((o) => /instal/i.test(o.label))
assert.ok(twoPart && twoPart.worked >= 1, 'What-if two-instalments option shows a win for Ramesh')

// Recovered amount after messages: any positive total.
const r = recoveredAfterMessages(data.customers)
assert.ok(r >= 7500, `recovered after messages: Rs ${r}`)

// No sample event is tagged "Sent:" in the seed, so accepted is zero.
assert.equal(acceptedCount(data.customers), 0)

console.log('Analytics checks passed.', { totals: t, boardRows: board.length, recovered: r })
