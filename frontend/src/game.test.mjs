// Run: node src/game.test.mjs
import assert from 'node:assert/strict'
import { OWED, fixedReplies, paid, player, said, skip } from './game.js'
import { pakka } from './pakka.js'

let you = player('game-1', '2026-12-17')
let today = '2026-12-17'
for (const [excuse, day] of [['Friday pakka bhai', '2026-12-18'], ['kal pakka', '2026-12-20']]) {
  const reply = fixedReplies(you, excuse, today)
  assert.equal(reply.promise_date, day)
  const event = said(today, excuse, reply)
  const next = skip(today, event)
  you = { ...you, events: [...you.events, event, next.missed] }
  today = next.date
}
assert.equal(today, '2026-12-21')
assert.equal(pakka(you, today).word, 'Hawa')
const last = fixedReplies(you, 'ghar mein shaadi thi', today)
assert.equal(last.type, 'reply')
assert.match(last.recall, /18 Dec aur 20 Dec/)
assert.ok(!last.plain.includes('18 Dec'), 'the other bot knows nothing of earlier days')
assert.deepEqual(skip(today, said(today, 'x', last)), { date: '2026-12-24', missed: null })

const good = player('game-2', '2026-12-17')
const kept = paid({ ...good, events: [said('2026-12-17', 'kal pakka', { type: 'promise', promise_date: '2026-12-18' })] }, '2026-12-18')
assert.equal(kept.invoices[0].paid, OWED)
assert.equal(pakka(kept, '2026-12-19').word, 'Pakka')
console.log('Game checks passed.')
