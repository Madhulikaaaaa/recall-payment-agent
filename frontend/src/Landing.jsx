import { useState } from 'react'
import { ArrowRight, RotateCcw } from 'lucide-react'
import data from '../../backend/data/sample_data.json'
import { advise, formatDate } from './advice.js'
import './landing.css'

const ramesh = data.customers[0]

const STEPS = [
  ['Retain', 'Every promise, reply and payment is saved to Hindsight, tagged to the customer who made it.'],
  ['Recall', 'Before you ask again, that customer’s history is brought back and given to the AI model.'],
  ['Reflect', 'Ask a question such as “What works with him?” and get an answer from his own record.'],
]

export default function Landing() {
  const [memory, setMemory] = useState(true)
  const advice = advise(ramesh, data.today, memory)
  const go = (id) => document.getElementById(id).scrollIntoView({ behavior: 'smooth' })

  return (
    <div className="site">
      <header>
        <span className="name">
          <i><RotateCcw size={20} strokeWidth={2.4} /></i>
          <span><b>Recall</b><small>Follow-up desk</small></span>
        </span>
        <nav>
          <button onClick={() => go('try')}>Try it</button>
          <button onClick={() => go('how')}>How it works</button>
          <a href="#desk">Open the desk</a>
        </nav>
      </header>

      <section className="top">
        <div className="card dark">
          <span className="label">For shops that sell on credit</span>
          <h1>Every promise, <em>remembered.</em></h1>
          <p>“Friday pakka” is easy to say. Recall remembers which Friday, and what happened next.</p>
          <a className="button" href="#desk">Open the desk <ArrowRight size={18} /></a>
        </div>
        <div className="card lime">
          <span className="label">Sample customer</span>
          <strong>₹62,000</strong>
          <p>waiting from Agarwal Cloth House</p>
        </div>
        <div className="card pink">
          <span className="label">Promises missed</span>
          <strong>3</strong>
          <p>so asking the same way again is not enough</p>
        </div>
      </section>

      <section id="try" className="try">
        <div className="card">
          <span className="label">Try it</span>
          <h2>Same customer. Different message.</h2>
          <p>Switch memory off and on to see what Recall would tell you to send.</p>
          <div className="switch" role="group" aria-label="Memory">
            <button className={memory ? '' : 'on'} onClick={() => setMemory(false)}>Without memory</button>
            <button className={memory ? 'on' : ''} onClick={() => setMemory(true)}>With memory</button>
          </div>
        </div>
        <div className="card dark">
          <span className="label">{memory ? 'Based on his history' : 'No history used'}</span>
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
          <article className="card" key={title}>
            <span className="number">0{i + 1}</span>
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
      </section>

      <footer>Made-up customers. The demo on this page uses fixed rules; the desk uses Hindsight and Groq when its server is running.</footer>
    </div>
  )
}
