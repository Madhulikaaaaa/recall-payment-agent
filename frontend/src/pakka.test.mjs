// Run: node src/pakka.test.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { expected, means, outlook, pakka } from './pakka.js'

const data = JSON.parse(readFileSync(new URL('../../backend/data/sample_data.json', import.meta.url)))
const by = (id) => data.customers.find((c) => c.id === id)
const meter = (id) => pakka(by(id), data.today)

assert.deepEqual([meter('rukhsana').score, meter('rukhsana').word], [100, 'Pakka'])
assert.deepEqual([meter('nilesh').score, meter('nilesh').word], [50, 'Half pakka'])
assert.equal(meter('mahesh').word, 'Hawa')
assert.equal(meter('sunita'), null, 'a first promise is not judged')

// Ramesh: two past bills, 8 and 6 days late, half each time. Then two promises with nothing.
const ramesh = meter('ramesh')
assert.deepEqual([ramesh.count, ramesh.part, ramesh.followed], [4, 0.5, 2])
assert.match(means(by('ramesh'), data.today), /^2 of 4 promises brought money\. When it comes, it is about 8 days late and half of it\.$/)
assert.match(means(by('mahesh'), data.today), /^All 3 days Mahesh promised went by with no money\.$/)
assert.match(means(by('rukhsana'), data.today), /Expect ₹38,500 on 18 Dec/)

// A new promise from Ramesh is translated into a later day and a smaller amount.
const again = { ...by('ramesh'), events: [...by('ramesh').events, { date: data.today, type: 'promise', invoice_id: 'INV-1042', promise_date: '2026-12-31', text: 'Month end' }] }
assert.deepEqual([expected(again, data.today).amount, expected(again, data.today).date], [31000, '2027-01-08'])
assert.match(means(again, data.today), /^2 of 4 promises brought money\. If this one does, expect ₹31,000 around 8 Jan, not ₹62,000 on 31 Dec\.$/)

// Breaking one promise and keeping the next is not a clean record, even inside a week.
const bill = { id: 'A', amount: 100, paid: 100, due_date: '2026-12-01' }
const second = { id: 'x', name: 'X', business: 'X', invoices: [bill], events: [
  { date: '2026-12-01', type: 'promise', invoice_id: 'A', promise_date: '2026-12-02', text: 'a' },
  { date: '2026-12-03', type: 'promise', invoice_id: 'A', promise_date: '2026-12-04', text: 'b' },
  { date: '2026-12-04', type: 'payment', invoice_id: 'A', amount: 100, text: 'c' },
] }
assert.deepEqual([pakka(second, '2026-12-10').score, pakka(second, '2026-12-10').word], [50, 'Half pakka'])

// Judged only on what had happened by then.
assert.equal(pakka({ ...by('ramesh'), events: by('ramesh').events.slice(0, 3) }, '2026-05-26'), null)

const shop = outlook(data.customers, data.today)
assert.deepEqual(shop, { promised: 231000, likely: 38500, untested: 192500 })
console.log('Pakka Meter checks passed.')
