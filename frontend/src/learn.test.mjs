// Run: node src/learn.test.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { advise, openInvoice } from './advice.js'
import { adviceAt, chapters, checkpoints, ledgerAt } from './learn.js'

const data = JSON.parse(readFileSync(new URL('../../backend/data/sample_data.json', import.meta.url)))
const ramesh = data.customers.find((c) => c.id === 'ramesh')

assert.equal(adviceAt(ramesh, 0).title, 'Send a standard reminder', 'generic before anything is known')
assert.equal(adviceAt(ramesh, ramesh.events.length).title, 'Offer two instalments')
assert.equal(adviceAt(ramesh, 9), null, 'the first bill is settled')
assert.ok(chapters(ramesh).length >= 5, 'the advice keeps changing as history grows')

const past = ledgerAt(ramesh, 8)
assert.equal(past.customer.invoices.length, 1, 'later bills are not visible yet')
assert.equal(past.customer.invoices[0].paid, 19000, 'only payments up to that point count')

for (const c of data.customers) {
  const now = ledgerAt(c, c.events.length).customer
  for (const i of now.invoices) assert.equal(i.paid, c.invoices.find((x) => x.id === i.id).paid, `${c.name} ${i.id}`)
  for (const n of checkpoints(c)) assert.ok(openInvoice(ledgerAt(c, n).customer), `${c.name} has an open bill at ${n}`)
}
// Doing what Recall said and getting paid makes it trust that approach more next time.
const meena = structuredClone(data.customers.find((c) => c.id === 'meena'))
const before = advise(meena, data.today, true)
meena.events.push({ date: data.today, type: 'message', invoice_id: 'INV-1050', text: 'Called: hello', strategy: before.strategy })
meena.events.push({ date: data.today, type: 'payment', invoice_id: 'INV-1050', text: 'Paid', amount: 1000 })
assert.match(before.reason, /2 of 2/)
assert.match(advise(meena, data.today, true).reason, /3 of 3/)

console.log('Learning checks passed.', chapters(ramesh).map((r) => `${r.from}-${r.to} ${r.title}`))
