import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, RotateCcw } from 'lucide-react'
import { motion, useReducedMotion, useScroll, useSpring, useTransform, useVelocity } from 'motion/react'
import data from '../../backend/data/sample_data.json'
import { advise, formatDate, rupees } from './advice.js'
import { missedCount, owed } from './store.js'
import { Bars, Calendar, Coin, Eyes, Halves, Loop, Quarter, Ring } from './Shapes.jsx'
import './landing.css'

const ramesh = data.customers[0]
const EASE = [0.16, 1, 0.3, 1]
const SPRING = { type: 'spring', stiffness: 130, damping: 19 }

const EXCUSES = ['Friday pakka', 'Kal pakka', 'Next week, sure', 'Month end', 'Half now, half later', 'Cheque is coming']
const KINDS = { promise: 'Promised', broken_promise: 'Missed', payment: 'Paid', reply: 'Replied', message: 'You asked', feedback: 'Feedback' }

const STEPS = [
  ['Retain', 'Every promise, reply and payment is saved to Hindsight, tagged to the customer who made it.'],
  ['Recall', 'Before you ask again, that customer’s history is brought back and given to the AI model.'],
  ['Reflect', 'Ask a question such as “What works with him?” and get an answer from his own record.'],
]

// One block of the headline: letters rise out of the block, then a wave of weight runs through them.
function Word({ text, className, delay }) {
  return (
    <span className={'word ' + className}>
      <span className="sr">{text} </span>
      <span className="letters" aria-hidden="true">
        {[...text].map((letter, i) => (
          <motion.span key={i} initial={{ y: '115%' }} animate={{ y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: delay + i * 0.035 }}>
            <i style={{ animationDelay: `${1.6 + delay + i * 0.11}s` }}>{letter}</i>
          </motion.span>
        ))}
      </span>
    </span>
  )
}

function Excuses() {
  const { scrollY } = useScroll()
  const speed = useSpring(useVelocity(scrollY), { stiffness: 220, damping: 40 })
  const skewX = useTransform(speed, [-2500, 2500], [16, -16])
  const strip = [...EXCUSES, ...EXCUSES]
  return (
    <section className="excuses" aria-label="Things customers say">
      {['one', 'two'].map((name) => (
        <div className={'strip ' + name} key={name} aria-hidden={name === 'two'}>
          <motion.div style={{ skewX }}>
            <div className="run">
              {strip.map((text, i) => <span key={i} aria-hidden={i >= EXCUSES.length}>{text}<b /></span>)}
            </div>
          </motion.div>
        </div>
      ))}
    </section>
  )
}

// Scrolling down pulls one customer's real sample history sideways, along a thread that draws itself.
const STEP = 350
const HEIGHTS = [6, 50, 22, 62, 2, 42]
const TILTS = [-5, 4, -2, 6, 3, -6]

function Film() {
  const still = useReducedMotion()
  const section = useRef(null)
  const track = useRef(null)
  const [travel, setTravel] = useState(0)
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end end'] })
  const eased = useSpring(scrollYProgress, { stiffness: 120, damping: 28 })
  const x = useTransform(eased, [0, 1], [0, -travel])

  useEffect(() => {
    const measure = () => setTravel(Math.max(0, track.current.scrollWidth - window.innerWidth))
    const watch = new ResizeObserver(measure)
    watch.observe(track.current)
    window.addEventListener('resize', measure)
    return () => { watch.disconnect(); window.removeEventListener('resize', measure) }
  }, [])

  // The thread is uncovered from left to right, a little ahead of the cards.
  const reveal = useTransform(eased, (p) => `inset(-50% ${Math.max(0, 96 - p * 112)}% -50% -400px)`)

  const events = ramesh.events.slice(-11) // his last two bills
  const width = events.length * STEP
  const points = events.map((_, i) => [i * STEP + 150, HEIGHTS[i % HEIGHTS.length] + 18])
  const thread = points.reduce((d, [px, py], i) => {
    if (i === 0) return `M -200 60 C -60 60, ${px - 140} ${py}, ${px} ${py}`
    const [qx, qy] = points[i - 1]
    return `${d} C ${qx + 175} ${qy}, ${px - 175} ${py}, ${px} ${py}`
  }, '')

  return (
    <section id="film" className={still ? 'film still' : 'film'} ref={section} style={still ? undefined : { height: `calc(100svh + ${travel}px)` }}>
      <div className="frame">
        <motion.div className="track" ref={track} style={still ? undefined : { x }}>
          <div className="opening">
            <h2>So what happened to Friday?</h2>
            <p>{ramesh.business}. Every message, promise and payment, in order.</p>
          </div>
          <ol className="reel" style={{ width }}>
            <motion.svg viewBox={`0 0 ${width} 100`} preserveAspectRatio="none" aria-hidden="true" style={still ? undefined : { clipPath: reveal }}>
              <path d={thread} vectorEffect="non-scaling-stroke" />
            </motion.svg>
            {events.map((e, i) => (
              <motion.li
                key={i}
                className={'shot ' + e.type}
                style={{ left: i * STEP, top: `${HEIGHTS[i % HEIGHTS.length]}%` }}
                initial={{ rotate: TILTS[i % TILTS.length] * 5 }}
                whileInView={{ rotate: TILTS[i % TILTS.length] }}
                whileHover={{ rotate: 0 }}
                transition={SPRING}
              >
                <span><b>{KINDS[e.type]}</b><time>{formatDate(e.date)}</time></span>
                <p>{e.text}</p>
              </motion.li>
            ))}
          </ol>
          <div className="closing">
            <div className="owed"><strong>{rupees(owed(ramesh))}</strong><p>still waiting from {ramesh.business}</p></div>
            <div className="misses"><strong>{missedCount(ramesh)}</strong><p>promises missed since May, so asking the same way again is not enough</p></div>
            <Coin /><Eyes />
          </div>
        </motion.div>
      </div>
    </section>
  )
}

// Memory off: the history is scattered and blank. Memory on: it snaps into line.
const SCATTER = [
  { x: -70, y: 46, rotate: -17 },
  { x: 92, y: -22, rotate: 13 },
  { x: -34, y: 62, rotate: 21 },
  { x: 60, y: 8, rotate: -11 },
]

function TryIt() {
  const [memory, setMemory] = useState(true)
  const advice = advise(ramesh, data.today, memory)
  const history = advise(ramesh, data.today, true).evidence

  return (
    <section id="try" className={memory ? 'try on' : 'try'}>
      <div className="ask">
        <h2>Same customer. Different message.</h2>
        <p>Switch memory off and on to see what Recall would tell you to send.</p>
        <div className="switch" role="group" aria-label="Memory">
          {[false, true].map((on) => (
            <button key={String(on)} aria-pressed={memory === on} onClick={() => setMemory(on)}>
              {memory === on && <motion.i layoutId="switch" transition={SPRING} />}
              <span>{on ? 'With memory' : 'Without memory'}</span>
            </button>
          ))}
        </div>
        <a className="deeper" href="#desk/learn">Watch it learn, one interaction at a time <ArrowUpRight size={20} /></a>
      </div>
      <div className="stage">
        <motion.div className="say" animate={memory ? { rotate: 0, x: 0 } : { rotate: -4, x: -14 }} transition={SPRING} aria-live="polite">
          <h3>{advice.title}</h3>
          <blockquote>{advice.message}</blockquote>
          <p>{advice.reason}</p>
        </motion.div>
        <ul>
          {history.map((e, i) => (
            <motion.li key={i} initial={false} aria-hidden={!memory} transition={{ ...SPRING, delay: i * 0.05 }}
              animate={memory ? { x: 0, y: 0, rotate: 0 } : SCATTER[i % SCATTER.length]}>
              <time>{formatDate(e.date)}</time><span>{e.text}</span>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  )
}

const SCENES = [
  <div className="scene retain" aria-hidden="true" key="retain"><i /><i /><i /><i /><i /><b /></div>,
  <div className="scene recall" aria-hidden="true" key="recall"><Loop /><i /><i /><i /></div>,
  <div className="scene reflect" aria-hidden="true" key="reflect"><i /><i /><i /><i /></div>,
]

export default function Landing() {
  const go = (id) => document.getElementById(id).scrollIntoView({ behavior: 'smooth' })
  const { scrollYProgress } = useScroll()

  return (
    <div className="site">
      <motion.div className="progress" style={{ scaleX: scrollYProgress }} aria-hidden="true" />
      <header>
        <span className="name"><i><RotateCcw size={20} strokeWidth={2.6} /></i><b>Recall</b></span>
        <nav>
          <button onClick={() => go('try')}>Try it</button>
          <button onClick={() => go('how')}>How it works</button>
          <a href="#desk">Open the desk</a>
        </nav>
      </header>

      <section className="wall">
        <h1>
          <Word text="Every" className="w1" delay={0.25} />
          <Word text="promise," className="w2" delay={0.4} />
          <Word text="remembered." className="w3" delay={0.55} />
        </h1>
        <div className="pitch">
          <p>“Friday pakka” is easy to say. Recall remembers which Friday, and what happened next.</p>
          <small>For shops that sell on credit</small>
        </div>
        <a className="enter" href="#desk"><span>Open the desk</span><ArrowUpRight strokeWidth={2.2} /></a>
        <Calendar className="a" /><Quarter className="b" /><Eyes className="c" /><Loop className="d" />
        <Ring className="e" /><Coin className="f" /><Halves className="g" />
      </section>

      <Excuses />
      <Film />
      <TryIt />

      <section id="how" className="how">
        {STEPS.map(([title, text], i) => (
          <article key={title} style={{ '--n': i }}>
            <div><h3>{title}</h3><p>{text}</p></div>
            {SCENES[i]}
          </article>
        ))}
      </section>

      <section className="finale">
        <h2>Know before you ask.</h2>
        <a className="enter" href="#desk"><span>Open the desk</span><ArrowUpRight strokeWidth={2.2} /></a>
        <Bars /><Quarter /><Halves />
      </section>
      <footer>Made-up customers. The demo on this page uses fixed rules; the desk uses Hindsight and Groq when its server is running.</footer>
    </div>
  )
}
