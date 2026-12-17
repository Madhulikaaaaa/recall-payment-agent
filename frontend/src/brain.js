// Business Memory Brain — build a graph of nodes and edges from the entire customer dataset.
// The graph connects: customers, invoices, promises, payments, strategies, and outcomes.
// It is a VISUALIZATION of Hindsight memory, not a replacement.

import { balance, openInvoice } from './advice.js'
import { segmentOf } from './playbook.js'
import { behaviourScore } from './score.js'
import { today } from './store.js'

// ── Node types ──────────────────────────────────────────────────────
// customer  — central hub
// invoice   — an unpaid or paid bill
// promise   — a payment promise event
// payment   — a payment event
// strategy  — a follow-up strategy used
// outcome   — result: payment received, missed, partial, escalate

const COLORS = {
  customer:  { bg: '#e8e0f0', border: '#7c5cbf', text: '#3a2068' },
  invoice:   { bg: '#dde8f8', border: '#4a7ec2', text: '#1a3a6c' },
  promise:   { bg: '#fef3d0', border: '#c4960a', text: '#6b5100' },
  payment:   { bg: '#d4f4dd', border: '#2d9a4e', text: '#0e4a1f' },
  strategy:  { bg: '#fde0e8', border: '#c24a6e', text: '#6c1a30' },
  outcome:   { bg: '#f0e8d4', border: '#9a7a2d', text: '#4a3a0e' },
  missed:    { bg: '#fdd', border: '#c44', text: '#600' },
}

export function buildGraph(customers) {
  const nodes = []
  const edges = []
  const strategySet = new Set()

  // Central "Business Memory" node
  nodes.push({ id: 'brain', type: 'brain', label: 'Business Memory', sub: `${customers.length} customers tracked` })

  for (const c of customers) {
    const seg = segmentOf(c)
    const sc = behaviourScore(c, today)
    const inv = openInvoice(c)
    const owing = inv ? balance(inv) : 0

    // Customer node
    const cid = `c-${c.id}`
    nodes.push({
      id: cid, type: 'customer', label: c.name, sub: c.business,
      segment: seg, score: sc, owing,
      customerId: c.id,
    })
    edges.push({ from: 'brain', to: cid, label: seg.label, tone: seg.tone })

    // Invoice nodes
    for (const inv of c.invoices) {
      const iid = `inv-${c.id}-${inv.id}`
      const paid = inv.paid || 0
      const remaining = Math.max(0, inv.amount - paid)
      nodes.push({
        id: iid, type: 'invoice', label: inv.id,
        sub: `₹${inv.amount.toLocaleString('en-IN')} — due ${inv.due_date}`,
        paid, remaining, dueDate: inv.due_date,
      })
      edges.push({ from: cid, to: iid, label: remaining > 0 ? `₹${remaining.toLocaleString('en-IN')} due` : 'Paid' })
    }

    // Event-based nodes
    const promises = c.events.filter(e => e.type === 'promise')
    const payments = c.events.filter(e => e.type === 'payment')
    const missed   = c.events.filter(e => e.type === 'broken_promise')
    const messages  = c.events.filter(e => e.type === 'message' && e.strategy)

    for (const [i, p] of promises.entries()) {
      const pid = `prom-${c.id}-${i}`
      nodes.push({
        id: pid, type: 'promise', label: 'Promise',
        sub: `${p.promise_date || p.date}${p.amount ? ' — ₹' + p.amount.toLocaleString('en-IN') : ''}`,
        date: p.date,
      })
      edges.push({ from: cid, to: pid, label: p.date })
    }

    for (const [i, p] of payments.entries()) {
      const pid = `pay-${c.id}-${i}`
      nodes.push({
        id: pid, type: 'payment', label: 'Payment',
        sub: `₹${(p.amount || 0).toLocaleString('en-IN')} on ${p.date}`,
        date: p.date, amount: p.amount,
      })
      edges.push({ from: cid, to: pid, label: `₹${(p.amount || 0).toLocaleString('en-IN')}` })
    }

    for (const [i, m] of missed.entries()) {
      const mid = `miss-${c.id}-${i}`
      nodes.push({
        id: mid, type: 'missed', label: 'Missed',
        sub: m.date,
        date: m.date,
      })
      edges.push({ from: cid, to: mid, label: m.date })
    }

    // Strategy nodes (deduplicated across customers)
    for (const m of messages) {
      const sid = `str-${m.strategy.replace(/\s+/g, '-').toLowerCase()}`
      if (!strategySet.has(sid)) {
        strategySet.add(sid)
        nodes.push({ id: sid, type: 'strategy', label: m.strategy, sub: 'Follow-up strategy' })
      }
      edges.push({ from: cid, to: sid, label: m.date })
    }

    // Outcome node per customer
    if (sc.escalate) {
      const oid = `out-${c.id}`
      nodes.push({ id: oid, type: 'outcome', label: 'Owner review', sub: 'Escalation suggested' })
      edges.push({ from: cid, to: oid, label: 'escalate', tone: 'bad' })
    }
  }

  return { nodes, edges }
}

// Summary stats for the legend / sidebar
export function brainStats(customers) {
  let totalPromises = 0, totalPayments = 0, totalMissed = 0, totalStrategies = new Set()
  for (const c of customers) {
    for (const e of c.events) {
      if (e.type === 'promise') totalPromises++
      if (e.type === 'payment') totalPayments++
      if (e.type === 'broken_promise') totalMissed++
      if (e.type === 'message' && e.strategy) totalStrategies.add(e.strategy)
    }
  }
  return {
    customers: customers.length,
    promises: totalPromises,
    payments: totalPayments,
    missed: totalMissed,
    strategies: totalStrategies.size,
    memories: totalPromises + totalPayments + totalMissed + customers.reduce((s, c) => s + c.events.length, 0),
  }
}
