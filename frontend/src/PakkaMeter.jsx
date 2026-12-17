// A dial from hawa (hot air) to pakka, with the promise translated underneath.
import { GRACE, means, pakka } from './pakka.js'

export default function PakkaMeter({ customer, today }) {
  const meter = pakka(customer, today)
  if (!meter)
    return (
      <section className="pakka new">
        <div>
          <h3>Pakka Meter: too early to say</h3>
          <p>No day {customer.name.split(' ')[0]} promised has passed yet. The meter starts with the first one.</p>
        </div>
      </section>
    )
  return (
    <section className="pakka">
      <svg viewBox="0 0 220 128" role="img" aria-label={`Pakka Meter: ${meter.word}, ${meter.score} out of 100`}>
        <path className="hawa" d="M20 112 A90 90 0 0 1 61 36" />
        <path className="kaccha" d="M69 31 A90 90 0 0 1 151 31" />
        <path className="solid" d="M159 36 A90 90 0 0 1 200 112" />
        <path className="needle" d="M104 112 L110 40 L116 112 Z" style={{ transform: `rotate(${-78 + meter.score * 1.56}deg)` }} />
        <circle cx="110" cy="112" r="12" />
      </svg>
      <div aria-live="polite">
        <small>Pakka Meter</small>
        <h3>{meter.word}</h3>
        <p>{means(customer, today)}</p>
        <small>{meter.score}%: the share of the money that came within {GRACE} days, before a new promise was needed. Averaged over {meter.count} {meter.count === 1 ? 'promise' : 'promises'}.</small>
      </div>
    </section>
  )
}
