// The business's own collection playbook, built from recorded outcomes across all customers.
// No name or bill leaks between customers — only aggregated counts.
import { BookMarked, Lock } from 'lucide-react'
import { playbook } from './playbook.js'

export default function Playbook({ customers }) {
  const book = playbook(customers).filter((g) => g.customers > 0 || g.strategies.length > 0)

  return (
    <>
      <header className="title">
        <div>
          <span className="mono">Recovery strategy learning engine</span>
          <h2>Your business playbook</h2>
          <p className="muted">Grouped by behaviour, not by name. The agent uses this to recommend strategies for new customers in the same segment.</p>
        </div>
        <div className="pills">
          <span className="pill"><Lock size={12} /> Aggregate counts only, no cross-customer data</span>
        </div>
      </header>

      <div className="playbook-grid">
        {book.map((group) => (
          <section className={'panel segment ' + group.tone} key={group.key}>
            <div className="segment-head">
              <small className="label"><BookMarked size={12} /> {group.label}</small>
              <span className={'tag ' + group.tone}>{group.customers} {group.customers === 1 ? 'customer' : 'customers'}</span>
            </div>
            <p className="muted">{group.note}</p>
            {group.strategies.length === 0 ? (
              <p className="empty">No strategies tried yet in this segment.</p>
            ) : (
              <ul className="strategy-list">
                {group.strategies.slice(0, 4).map((s) => (
                  <li key={s.strategy}>
                    <div>
                      <strong>{s.strategy}</strong>
                      <small className="muted">{s.worked} of {s.tried} tries led to payment</small>
                    </div>
                    <div className="bar"><span style={{ width: `${s.tried > 0 ? (s.worked / s.tried) * 100 : 0}%` }} /></div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      <section className="panel muted">
        <Lock size={13} /> Privacy: the playbook never shows which customer paid or what they said. Only how often an approach succeeded for the segment as a whole.
      </section>
    </>
  )
}
