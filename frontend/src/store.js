import { useEffect, useState } from 'react'
import data from '../../backend/data/sample_data.json'
import { balance, openInvoice } from './advice.js'

// Two ledgers: the demo shop, frozen on the day its story ends, and the owner's own, on today's date.
const read = (key) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
const write = (key, value) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* storage unavailable: keep changes in memory only */
  }
}

export const ledger = read('recall-ledger') === 'mine' ? 'mine' : 'demo'
export const shop = ledger === 'mine' ? { name: 'My shop' } : data.shop
export const today = ledger === 'mine' ? new Date().toLocaleDateString('en-CA') : data.today
const KEY = ledger === 'mine' ? 'recall-customers-mine' : 'recall-customers-v4'
const START = ledger === 'mine' ? [] : data.customers

// Everything reads the ledger once at start-up, so switching reloads the page.
export function switchLedger(next) {
  if (next === ledger) return
  write('recall-ledger', next)
  window.location.hash = '#desk'
  window.location.reload()
}

const shortId = () => crypto.randomUUID().slice(0, 8)

// Changes are kept in this browser; only the history goes to Hindsight.
export function useCustomers() {
  const [customers, setCustomers] = useState(() => {
    try {
      return JSON.parse(read(KEY)) ?? START
    } catch {
      return START
    }
  })
  useEffect(() => write(KEY, JSON.stringify(customers)), [customers])

  // A payment also reduces what is still owed on that bill.
  const addEvent = (id, event) =>
    setCustomers((list) =>
      list.map((c) =>
        c.id !== id
          ? c
          : {
              ...c,
              events: [...c.events, event],
              invoices: c.invoices.map((i) =>
                i.id === event.invoice_id ? { ...i, paid: Math.min(i.amount, i.paid + (event.amount || 0)) } : i,
              ),
            },
      ),
    )

  const addCustomer = ({ name, business, phone, amount, dueDate }) => {
    const id = 'c' + shortId()
    const issued = dueDate < today ? dueDate : today
    const invoice = { id: 'INV-' + shortId().slice(0, 5).toUpperCase(), amount, due_date: dueDate, issued_date: issued, terms_days: daysLate(dueDate) * -1 + daysLate(issued), paid: 0, status: 'unpaid' }
    setCustomers((list) => [...list, { id, name, business, ...(phone && { phone }), invoices: [invoice], events: [] }])
    return id
  }

  const reset = () => setCustomers(START)

  return { customers, addEvent, addCustomer, reset }
}

export const owed = (c) => c.invoices.reduce((sum, i) => sum + balance(i), 0)
export const missedCount = (c) => c.events.filter((e) => e.type === 'broken_promise').length
export const isOverdue = (c) => openInvoice(c)?.due_date < today
export const daysLate = (date) => Math.round((new Date(today) - new Date(date)) / 86400000)

export function exportCsv(customers) {
  const quote = (v) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`
  const rows = [['Customer', 'Business', 'Amount due', 'Due date', 'Missed promises']]
  for (const c of customers) rows.push([c.name, c.business, owed(c), openInvoice(c)?.due_date ?? '', missedCount(c)])
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([rows.map((r) => r.map(quote).join(',')).join('\n')], { type: 'text/csv' }))
  link.download = 'recall-unpaid-bills.csv'
  link.click()
  URL.revokeObjectURL(link.href)
}
