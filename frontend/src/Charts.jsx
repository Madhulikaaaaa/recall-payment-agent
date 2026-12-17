import { useState } from 'react'
import { rupees } from './advice.js'
import { missedCount, owed } from './store.js'

const RAMP = ['var(--ramp1)', 'var(--ramp2)', 'var(--ramp3)'] // light to dark: the later, the darker

export function Donut({ data }) {
  const [hover, setHover] = useState(null)
  const total = data.reduce((s, [, v]) => s + v, 0)
  const R = 64
  const C = 2 * Math.PI * R
  let start = 0
  const shown = hover === null ? ['Overdue', total] : data[hover]

  return (
    <div className="donut">
      <svg viewBox="0 0 160 160" role="img" aria-label={data.map(([l, v]) => `${l}: ${rupees(v)}`).join(', ')}>
        <circle cx="80" cy="80" r={R} fill="none" stroke="var(--wash)" strokeWidth="20" />
        {data.map(([label, value], i) => {
          const length = total ? (value / total) * C : 0
          const arc = (
            <circle key={label} cx="80" cy="80" r={R} fill="none" stroke={RAMP[i]} strokeWidth={hover === i ? 25 : 20}
              strokeDasharray={`${Math.max(0, length - 2)} ${C}`} strokeDashoffset={-start} transform="rotate(-90 80 80)"
              onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <title>{`${label}: ${rupees(value)}`}</title>
            </circle>
          )
          start += length
          return arc
        })}
        <text x="80" y="76" textAnchor="middle" className="donut-label">{shown[0]}</text>
        <text x="80" y="96" textAnchor="middle" className="donut-value">{rupees(shown[1])}</text>
      </svg>
      <ul>
        {data.map(([label, value], i) => (
          <li key={label} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <i style={{ background: RAMP[i] }} />
            <span>{label}</span>
            <strong>{rupees(value)}</strong>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Columns({ customers, onOpen }) {
  const rows = customers.filter((c) => owed(c) > 0).sort((a, b) => owed(b) - owed(a)).slice(0, 10)
  const max = Math.max(1, ...rows.map(owed))
  return (
    <>
      <div className="legend">
        <span><i className="kept" /> No missed promise</span>
        <span><i className="missed" /> Missed a promise</span>
      </div>
      <div className="columns">
        {rows.map((c, i) => (
          <button key={c.id} onClick={() => onOpen(c.id)} title={`${c.business}: ${rupees(owed(c))}, ${missedCount(c)} missed`}>
            <small>₹{(owed(c) / 1000).toFixed(owed(c) % 1000 ? 1 : 0)}k</small>
            <span><b className={missedCount(c) ? 'missed' : 'kept'} style={{ height: `${(owed(c) / max) * 100}%`, animationDelay: `${0.25 + i * 0.06}s` }} /></span>
            <em>{c.name}</em>
          </button>
        ))}
      </div>
    </>
  )
}
