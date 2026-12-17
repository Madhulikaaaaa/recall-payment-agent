import { useState } from 'react'
import Import from './Import.jsx'

const SAMPLE = `name,business,amount,due_date
Priya,Priya Textiles,25000,2026-12-10
Arun,Arun Hardware,8000,2026-12-20`

// Minimal, dependency-free CSV parse. Handles quoted fields with commas and "".
function parseCsv(text) {
  const rows = []
  let row = [], cell = '', inQuotes = false
  const push = () => { row.push(cell); cell = '' }
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (ch === '"') inQuotes = false
      else cell += ch
    } else {
      if (ch === '"') inQuotes = true
      else if (ch === ',') push()
      else if (ch === '\n') { push(); rows.push(row); row = [] }
      else if (ch !== '\r') cell += ch
    }
  }
  if (cell || row.length) { push(); rows.push(row) }
  return rows.filter((r) => r.some((c) => c.trim()))
}

function readRows(text) {
  const rows = parseCsv(text)
  if (rows.length < 2) return []
  const header = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'))
  const idx = (names) => names.map((n) => header.indexOf(n)).find((i) => i >= 0) ?? -1
  const nameI = idx(['name', 'customer', 'customer_name'])
  const busI = idx(['business', 'business_name', 'shop'])
  const amtI = idx(['amount', 'amount_due', 'balance', 'outstanding'])
  const phoneI = idx(['phone', 'mobile', 'whatsapp'])
  const dueI = idx(['due_date', 'due', 'date'])
  if (nameI < 0 || amtI < 0 || dueI < 0) return []
  return rows.slice(1).map((r) => ({
    name: (r[nameI] || '').trim(),
    business: (busI >= 0 ? r[busI] : '').trim() || (r[nameI] || '').trim(),
    phone: (phoneI >= 0 ? r[phoneI] || '' : '').trim(),
    amount: Number(String(r[amtI] || '').replace(/[,₹\s]/g, '')),
    dueDate: (r[dueI] || '').trim(),
  })).filter((r) => r.name && r.amount > 0 && /^\d{4}-\d{2}-\d{2}$/.test(r.dueDate))
}

const WAYS = { chat: 'WhatsApp chat', form: 'Type it in', csv: 'CSV file' }

export default function AddCustomer({ customers, backend, onImport, onAdd, onOpen, onCancel }) {
  const [way, setWay] = useState('chat')
  const [csv, setCsv] = useState('')
  const [notice, setNotice] = useState('')
  const preview = csv ? readRows(csv) : []

  const submit = (e) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.target))
    onOpen(onAdd({ name: f.name.trim(), business: f.business.trim(), phone: f.phone.trim(), amount: Number(f.amount), dueDate: f.dueDate }))
  }

  const importAll = () => {
    for (const row of preview) onAdd(row)
    setNotice(`${preview.length} customer${preview.length === 1 ? '' : 's'} added.`)
    setCsv('')
  }

  const onFile = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => setCsv(String(reader.result || ''))
    reader.readAsText(file)
  }

  return (
    <>
      <header className="title">
        <h2>Add customer</h2>
        <div className="segment" role="group" aria-label="How to add">
          {Object.entries(WAYS).map(([id, label]) => <button key={id} className={way === id ? 'on' : ''} aria-pressed={way === id} onClick={() => setWay(id)}>{label}</button>)}
        </div>
      </header>
      {way === 'chat' && <Import customers={customers} backend={backend} onSave={onImport} />}
      {way === 'form' && <form className="panel form full" onSubmit={submit}>
        <h3>New customer</h3>
        <label>Customer name<input name="name" required pattern=".*\S.*" /></label>
        <label>Business name<input name="business" required pattern=".*\S.*" /></label>
        <label>WhatsApp number (optional)<input name="phone" type="tel" pattern="[0-9+ \-]{10,16}" /></label>
        <label>Amount due (₹)<input name="amount" type="number" min="1" required /></label>
        <label>Due date<input name="dueDate" type="date" required /></label>
        <div className="actions">
          <button className="primary">Add</button>
          <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
        </div>
      </form>}

      {way === 'csv' && <section className="panel form full">
        <h3>Import a CSV</h3>
        <p className="muted">Columns: <code>name, business, amount, due_date</code> (YYYY-MM-DD), and <code>phone</code> if you have it. One customer per row.</p>
        <label>Pick a file<input type="file" accept=".csv,text/csv" onChange={onFile} /></label>
        <label>Or paste the CSV<textarea rows="5" value={csv} onChange={(e) => setCsv(e.target.value)} placeholder={SAMPLE} /></label>
        {csv && preview.length === 0 && (
          <p className="muted">No valid rows found. Check the headers and the date format (YYYY-MM-DD).</p>
        )}
        {preview.length > 0 && (
          <>
            <p className="muted">Ready to add {preview.length} customer{preview.length === 1 ? '' : 's'}:</p>
            <ul className="csv-preview">
              {preview.slice(0, 5).map((r, i) => (
                <li key={i}>{r.name} ({r.business}) — ₹{r.amount.toLocaleString('en-IN')} due {r.dueDate}</li>
              ))}
              {preview.length > 5 && <li className="muted">and {preview.length - 5} more…</li>}
            </ul>
            <div className="actions">
              <button type="button" className="primary" onClick={importAll}>Import {preview.length}</button>
              <button type="button" className="secondary" onClick={() => setCsv('')}>Clear</button>
            </div>
          </>
        )}
        {notice && <small role="status">{notice}</small>}
      </section>}
    </>
  )
}
