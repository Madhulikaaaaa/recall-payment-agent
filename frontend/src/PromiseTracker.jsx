import { AlertTriangle, CheckCircle, Clock, ArrowRight } from 'lucide-react'
import { customerPromises, nextStep } from './promises.js'
import { formatDate, rupees, balance, openInvoice } from './advice.js'
import { today } from './store.js'

const ICONS = { paid: CheckCircle, missed: AlertTriangle, overdue: AlertTriangle, due_today: Clock, soon: Clock, upcoming: Clock, open: Clock }

export default function PromiseTracker({ customer }) {
  const promises = customerPromises(customer, today)
  if (promises.length === 0) return null

  const invoice = openInvoice(customer)
  const active = promises.find((p) => p.state.status === 'overdue' || p.state.status === 'due_today')
  const step = active ? nextStep(customer, active, today) : null

  return (
    <section className="panel promise-tracker">
      <h3>Promise tracker</h3>
      <p className="muted">
        The system tracks every commitment. When a deadline passes without payment, it flags automatically — no manual check needed.
      </p>

      {step && (
        <div className="auto-step">
          <AlertTriangle size={16} />
          <div>
            <strong>{step.action}</strong>
            <small>{step.reason}</small>
          </div>
        </div>
      )}

      <ol className="promise-list">
        {promises.map((p, i) => {
          const Icon = ICONS[p.state.status] || Clock
          return (
            <li key={i} className={'promise-item ' + p.state.tone}>
              <span className="promise-icon"><Icon size={16} /></span>
              <div className="promise-body">
                <div className="promise-head">
                  <strong>{p.text || 'Promise recorded'}</strong>
                  <span className={'tag ' + p.state.tone}>{p.state.label}</span>
                </div>
                <small className="muted">
                  Logged {formatDate(p.date)}
                  {p.promise_date && <> · deadline {formatDate(p.promise_date)}</>}
                  {p.invoice_id && invoice && <> · {p.invoice_id} ({rupees(balance(invoice))})</>}
                </small>
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
