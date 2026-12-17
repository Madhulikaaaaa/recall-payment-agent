import { useEffect, useState } from 'react'
import data from '../../backend/data/sample_data.json'
import { balance, openInvoice } from './advice.js'

export const today = data.today
const KEY = 'recall-customers-v3'

// Changes are kept in this browser until the backend exists.
export function useCustomers() {
  const [customers, setCustomers] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY)) ?? data.customers
    } catch {
      return data.customers
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(customers))
    } catch {
      /* storage unavailable: keep changes in memory only */
    }
  }, [customers])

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

  const addCustomer = ({ name, business, amount, dueDate }) => {
    const id = 'c' + Date.now()
    const issued = dueDate < today ? dueDate : today
    const invoice = { id: 'INV-' + String(Date.now()).slice(-4), amount, due_date: dueDate, issued_date: issued, terms_days: daysLate(dueDate) * -1 + daysLate(issued), paid: 0, status: 'unpaid' }
    setCustomers((list) => [...list, { id, name, business, invoices: [invoice], events: [] }])
    return id
  }

  const reset = () => setCustomers(data.customers)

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
