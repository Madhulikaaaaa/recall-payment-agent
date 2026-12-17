// Run: node src/whatsapp.test.mjs
import assert from 'node:assert/strict'
import { alreadySaved, dayMeant, guessCustomer, mergeChat, parseChat, readByRules, rupeesIn, sampleChat, withMissed } from './whatsapp.js'

const android = parseChat('12/12/26, 7:45 pm - Messages and calls are end-to-end encrypted.\n12/12/26, 7:45 pm - Asha: Friday pakka\nsecond line\n13/12/26, 08:00 - You: <Media omitted>\n13/12/26, 08:01 - You: ok: noted')
assert.deepEqual(android, [
  { date: '2026-12-12', sender: 'Asha', text: 'Friday pakka\nsecond line' },
  { date: '2026-12-13', sender: 'You', text: 'ok: noted' },
])
assert.equal(parseChat('‎[05/11/2026, 7:45:12 PM] Asha: hi')[0].date, '2026-11-05', 'iPhone, day first')
assert.equal(parseChat('11/05/26, 7:45 PM - A: x\n11/25/26, 7:45 PM - A: y')[0].date, '2026-11-05', 'month first when the chat proves it')
assert.deepEqual(parseChat('just a note with no dates'), [])
assert.deepEqual(parseChat('31/02/26, 7:45 pm - A: no such day'), [])

// 2026-12-16 is a Wednesday.
assert.equal(dayMeant('kal pakka', '2026-12-16'), '2026-12-17')
assert.equal(dayMeant('shukravar ko dunga', '2026-12-16'), '2026-12-18')
assert.equal(dayMeant('10 tarikh ko', '2026-12-16'), '2027-01-10')
assert.equal(dayMeant('month end tak', '2026-12-16'), '2026-12-31')
assert.equal(dayMeant('4 din mein pakka', '2026-12-16'), '2026-12-20')
assert.equal(dayMeant('dekhte hai', '2026-12-16'), null)
assert.equal(rupeesIn('10k bheja'), 10000)
assert.equal(rupeesIn('1.5 lakh'), 150000)
assert.equal(rupeesIn('20,000 GPay'), 20000)

const today = '2026-12-17'
const chat = parseChat(sampleChat(today))
// The shop writes first in this chat, and must never be taken for the customer.
assert.equal(guessCustomer(chat, []), 'Sanjay Kadam', 'by who makes the promises')
assert.equal(guessCustomer(chat, [], { shop: 'Mauli Textiles' }), 'Sanjay Kadam', 'by the shop name')
const quiet = [{ sender: 'Me', text: 'hi' }, { sender: 'Asha', text: 'hi' }]
assert.equal(guessCustomer(quiet, [], { fileName: 'WhatsApp Chat with Asha.txt' }), 'Asha', 'by the file name')
assert.equal(guessCustomer(quiet, [{ name: 'Asha', business: 'Asha Stores' }]), 'Asha', 'by the ledger')
const lines = chat.map((l) => ({ ...l, sender: l.sender === 'Sanjay Kadam' ? 'customer' : 'owner' }))
const found = withMissed(readByRules(lines), today)
assert.deepEqual(found.filter((e) => e.type === 'payment').map((e) => e.amount), [20000])
assert.equal(found.filter((e) => e.type === 'promise').length, 2)
assert.equal(found.at(-1).type, 'broken_promise', '"kal" said three days ago has passed')

// Two promises, and a payment in time: only the broken one counts.
const kept = withMissed([{ line: 0, date: '2026-12-01', type: 'promise', promise_date: '2026-12-05', text: 'x' }, { line: 1, date: '2026-12-04', type: 'payment', amount: 5, text: 'y' }], today)
assert.equal(kept.length, 2)

const customer = { id: 'c', name: 'S', business: 'S', events: [], invoices: [{ id: 'A', amount: 100, paid: 100, due_date: '2026-10-30', issued_date: '2026-10-01' }, { id: 'B', amount: 48000, paid: 0, due_date: '2026-11-30', issued_date: '2026-11-01' }] }
const merged = mergeChat(customer, found)
assert.equal(merged.invoices[1].paid, 20000)
assert.ok(merged.events.every((e) => e.invoice_id === 'B' && !('line' in e)))
assert.deepEqual(mergeChat(merged, found), merged, 'importing the same chat twice changes nothing')
assert.ok(alreadySaved(merged, found[0]))
console.log('WhatsApp checks passed.')
