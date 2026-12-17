// Run: node src/round.test.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { decide, planRound } from './round.js'

const data = JSON.parse(readFileSync(new URL('../../backend/data/sample_data.json', import.meta.url)))
const on = (id, today = data.today) => decide(data.customers.find((c) => c.id === id), today)

assert.equal(on('sunita').action, 'wait', 'never chase before a promised date')
assert.equal(on('sunita').until, '2026-12-20')
assert.equal(on('sunita', '2026-12-21').action, 'send', 'the promise date has passed')
assert.equal(on('meena').action, 'call', 'she only answers the phone')
assert.equal(on('mahesh').action, 'visit', 'three missed promises and no payment')
assert.equal(on('ramesh').action, 'send', 'he has paid in parts, so a message is worth it')
assert.equal(on('geeta').action, 'wait', 'not due yet')
assert.equal(on('kavita').action, 'wait', 'messaged yesterday')
assert.equal(on('harpreet').until, '2026-12-19', 'wait for Saturday')
assert.equal(on('harpreet', '2026-12-19').action, 'send')
assert.equal(on('anita').action, 'send', 'no history: a plain reminder')
assert.equal(on('priya'), null, 'nothing owed')

const vikram = structuredClone(data.customers.find((c) => c.id === 'vikram'))
vikram.events = vikram.events.slice(0, 3)
assert.equal(decide(vikram, '2026-10-20').action, 'call', 'an open dispute is settled first')

const plan = planRound(data.customers, data.today)
assert.equal(plan.length, 17, 'everyone who owes money gets a decision')
console.log('Round checks passed.', plan.map((p) => `${p.customer.id}:${p.decision.action}`).join(' '))
