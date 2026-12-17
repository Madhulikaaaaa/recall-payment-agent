// The interlocking block of headline figures on Today and Analytics.
// Only the shapes between the figures move; the figures themselves stay still.
import { Bars, Calendar, Loop, Quarter } from './Shapes.jsx'

export default function Mosaic({ label, value, text, facts, tiles }) {
  return (
    <div className="mosaic">
      <section className="hero">
        <div className="rings" aria-hidden="true"><i /><i /><i /></div>
        <span className="mono">{label}</span>
        <strong>{value}</strong>
        <p>{text}</p>
        <div className="facts">{facts.map((f) => <span key={f}>{f}</span>)}</div>
      </section>
      {tiles.map(({ tone, icon: Icon, label: name, value: figure, note }, i) => (
        <section className={`tile ${tone} t${i + 1}`} key={name}>
          <span className="mono">{name}</span>
          <span className="badge"><Icon size={18} /></span>
          <strong>{figure}</strong>
          <small>{note}</small>
        </section>
      ))}
      <Quarter className="s1" />
      <Calendar className="s2" />
      <Loop className="s3" />
      <Bars className="s4" />
    </div>
  )
}
