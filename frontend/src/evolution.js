// Memory-evolution stages for one customer: how Recall's understanding grew over time.
// Built from the recorded events, not from a template.
const LABEL = {
  Unknown: 'Unknown customer',
  FirstBill: 'First bill opened',
  FirstPromise: 'First promise recorded',
  FirstMiss: 'First missed promise',
  FirstPart: 'First part payment',
  StrategyWorked: 'Strategy that worked',
  Current: 'What Recall knows today',
}

const same = (a, b) => a.invoice_id === b.invoice_id

export function stages(customer, today) {
  const events = customer.events
  const out = []
  if (events.length === 0) {
    out.push({ key: 'Unknown', label: LABEL.Unknown, date: today, learned: `No history yet for ${customer.name}. Recall would send a plain reminder.` })
    return out
  }

  const first = events[0]
  out.push({
    key: 'Unknown', label: LABEL.Unknown, date: first.date,
    learned: `Before this, Recall knew nothing about ${customer.name}. Any suggestion would be a plain reminder.`,
  })

  const promise = events.find((e) => e.type === 'promise')
  if (promise) {
    out.push({
      key: 'FirstPromise', label: LABEL.FirstPromise, date: promise.date,
      learned: `${customer.name} committed to a date${promise.promise_date ? ` (${formatIso(promise.promise_date)})` : ''}. Recall starts tracking reliability for this customer.`,
    })
  }

  const miss = events.find((e) => e.type === 'broken_promise')
  if (miss) {
    const before = events.slice(0, events.indexOf(miss))
    const missesBefore = before.filter((e) => e.type === 'broken_promise').length
    out.push({
      key: 'FirstMiss', label: missesBefore ? 'Another missed promise' : LABEL.FirstMiss, date: miss.date,
      learned: 'Reliability drops. From now on Recall will not trust the next open promise alone — it will suggest a different ask.',
    })
  }

  // The first payment that followed a strategy, with no broken promise in between — the first "approach that worked".
  for (let i = 0; i < events.length; i++) {
    const e = events[i]
    if (e.type !== 'payment') continue
    for (let j = i - 1; j >= 0; j--) {
      const x = events[j]
      if (!same(x, e)) continue
      if (x.type === 'broken_promise') break
      if (x.type === 'message' && x.strategy) {
        out.push({
          key: 'StrategyWorked', label: LABEL.StrategyWorked, date: e.date,
          learned: `The owner tried “${x.strategy}” and the money came in. Recall now has evidence of an approach that works with this customer, and will suggest it again when promises fail.`,
        })
        i = events.length
        break
      }
    }
  }

  const part = events.find((e, i) => {
    if (e.type !== 'payment' || !e.amount) return false
    const invoice = customer.invoices.find((inv) => inv.id === e.invoice_id)
    return invoice && e.amount < invoice.amount
  })
  if (part && !out.some((s) => s.key === 'StrategyWorked')) {
    out.push({
      key: 'FirstPart', label: LABEL.FirstPart, date: part.date,
      learned: `A part payment arrived — ${formatMoney(part.amount)} of ${formatMoney(customer.invoices.find((i) => i.id === part.invoice_id)?.amount || 0)}. A sign of willingness to pay, not refusal.`,
    })
  }

  // Current state: what the latest advice would draw on.
  const missesTotal = events.filter((e) => e.type === 'broken_promise').length
  const payTotal = events.filter((e) => e.type === 'payment').length
  const strategies = Array.from(new Set(events.filter((e) => e.type === 'message' && e.strategy).map((e) => e.strategy)))
  out.push({
    key: 'Current', label: LABEL.Current, date: today,
    learned: `${missesTotal} missed promise${missesTotal === 1 ? '' : 's'}, ${payTotal} payment${payTotal === 1 ? '' : 's'}${strategies.length ? `, approaches tried: ${strategies.slice(0, 3).join('; ')}` : ''}. The next recommendation uses all of this.`,
  })

  return out
}

const formatIso = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
const formatMoney = (n) => '₹' + Number(n || 0).toLocaleString('en-IN')
