import { AlertTriangle, Info, ShieldAlert, CheckCircle } from 'lucide-react'
import { detectConflicts } from './conflicts.js'
import { today } from './store.js'
import { useState } from 'react'

export default function ConflictBanner({ customer }) {
  const conflicts = detectConflicts(customer, today)
  const [dismissed, setDismissed] = useState(new Set())

  if (conflicts.length === 0) return (
    <section className="panel conflict-clean">
      <CheckCircle size={16} />
      <span>Memory integrity check: <strong>no conflicts found</strong></span>
    </section>
  )

  const visible = conflicts.filter((_, i) => !dismissed.has(i))
  const warnings = conflicts.filter((c) => c.severity === 'warning').length
  const infos = conflicts.filter((c) => c.severity === 'info').length

  return (
    <section className="panel conflict-banner">
      <div className="conflict-head">
        <ShieldAlert size={18} />
        <div>
          <strong>Memory conflict detection</strong>
          <small className="muted">
            {warnings > 0 && `${warnings} conflict${warnings > 1 ? 's' : ''} need verification`}
            {warnings > 0 && infos > 0 && ' · '}
            {infos > 0 && `${infos} info`}
          </small>
        </div>
      </div>

      {visible.map((c, i) => {
        const realIndex = conflicts.indexOf(c)
        return (
          <div className={`conflict-item ${c.severity}`} key={realIndex}>
            <div className="conflict-icon">
              {c.severity === 'warning' ? <AlertTriangle size={16} /> : <Info size={16} />}
            </div>
            <div className="conflict-body">
              <strong>{c.title}</strong>
              <p>{c.detail}</p>
              {c.events.length > 0 && (
                <small className="conflict-events">
                  {c.events.map((e, j) => (
                    <span key={j} className="conflict-event">
                      {e.date} · {e.type}{e.promise_date ? ` → ${e.promise_date}` : ''}{e.amount != null ? ` · ₹${e.amount.toLocaleString('en-IN')}` : ''}
                    </span>
                  ))}
                </small>
              )}
            </div>
            <button
              className="conflict-dismiss"
              onClick={() => setDismissed((s) => new Set([...s, realIndex]))}
              title="Acknowledge — I've verified this"
              aria-label="Dismiss"
            >
              ✓
            </button>
          </div>
        )
      })}

      {dismissed.size > 0 && dismissed.size === conflicts.length && (
        <p className="conflict-resolved">
          <CheckCircle size={14} /> All conflicts reviewed and acknowledged.
        </p>
      )}
    </section>
  )
}
