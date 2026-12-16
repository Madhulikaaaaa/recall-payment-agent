import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import data from '../../backend/data/sample_data.json'
import { advise, formatDate } from './advice.js'
import './landing.css'

const ramesh = data.customers[0]

// Ramesh's story, laid out along one thread
const MOMENTS = [
  { x: 70, y: 470, date: '28 Nov', text: '“Friday pakka.”' },
  { x: 250, y: 335, date: '5 Dec', text: 'Not paid.', missed: true },
  { x: 450, y: 250, date: '12 Dec', text: 'Missed again.', missed: true },
  { x: 610, y: 90, date: 'Today', text: 'Offer two parts.', next: true },
]

const STEPS = [
  ['Remember', 'Every promise, reply and payment is kept against the customer who made it.'],
  ['Decide', 'Before you ask again, Recall looks at what worked and what did not.'],
  ['Follow up', 'You get a message and the reason for it. You edit it and you send it.'],
]

function Thread() {
  return (
    <svg className="thread" viewBox="0 0 800 560" role="img" aria-label="Ramesh's promises on a timeline, ending with today's suggestion">
      <path className="halo" d="M10 540 C 90 450, 170 360, 250 335 S 380 300, 450 250 S 560 130, 610 90 S 720 40, 790 30" />
      <path className="stem" d="M10 540 C 90 450, 170 360, 250 335 S 380 300, 450 250 S 560 130, 610 90 S 720 40, 790 30" />
      {MOMENTS.map((m) => (
        <g key={m.date} className={m.next ? 'moment next' : m.missed ? 'moment missed' : 'moment'} transform={`translate(${m.x} ${m.y})`}>
          <circle className="bloom" r={m.next ? 46 : 30} />
          <circle className="dot" r={m.next ? 13 : 9} />
          <text className="when" x="24" y="30">{m.date}</text>
          <text className="what" x="24" y="56">{m.text}</text>
        </g>
      ))}
    </svg>
  )
}

export default function Landing() {
  const [memory, setMemory] = useState(true)
  const advice = advise(ramesh, data.today, memory)
  const go = (id) => document.getElementById(id).scrollIntoView({ behavior: 'smooth' })

  return (
    <div className="site">
      <header>
        <b className="mark">RECALL<br />FOLLOW-UP<br />DESK</b>
        <nav>
          <button onClick={() => go('try')}>Try it</button>
          <button onClick={() => go('how')}>How it works</button>
          <a href="#desk">Open the desk</a>
        </nav>
      </header>

      <section className="opening">
        <p className="label">For shops that sell on credit</p>
        <h1>
          <span>Every</span>
          <span>promise,</span>
          <span className="blur" data-text="remembered.">remembered.</span>
        </h1>
        <Thread />
        <p className="intro">“Friday pakka” is easy to say. Recall remembers which Friday, and what happened next.</p>
        <a className="go" href="#desk"><i><ArrowRight size={20} /></i>Open the desk</a>
        <p className="aside label">Sample story<br />Ramesh Cloth House<br />₹20,000 waiting</p>
      </section>

      <section id="try" className="try">
        <h2>Same customer.<br />Different <em>message.</em></h2>
        <div className="demo">
          <div className="switch" role="group" aria-label="Memory">
            <button className={memory ? '' : 'on'} onClick={() => setMemory(false)}>Without memory</button>
            <button className={memory ? 'on' : ''} onClick={() => setMemory(true)}>With memory</button>
          </div>
          <h3>{advice.title}</h3>
          <blockquote>{advice.message}</blockquote>
          <p>{advice.reason}</p>
          {advice.evidence.length > 0 && (
            <ul>
              {advice.evidence.map((e, i) => <li key={i}><time>{formatDate(e.date)}</time>{e.text}</li>)}
            </ul>
          )}
        </div>
      </section>

      <section id="how" className="how">
        {STEPS.map(([title, text], i) => (
          <article key={title}>
            <span className="label">0{i + 1}</span>
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
      </section>

      <section className="last">
        <h2>Ask once.<br />Ask <em>well.</em></h2>
        <a className="go" href="#desk"><i><ArrowRight size={20} /></i>Open the desk</a>
      </section>

      <footer className="label">Preview with made-up customers. Suggestions are rule-based for now.</footer>
    </div>
  )
}
