// Looping motion graphics used as mosaic cells. All decorative, so all hidden from screen readers.
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'

const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

const Cell = ({ name, className = '', children }) => (
  <div className={`shape ${name} ${className}`} aria-hidden="true">{children}</div>
)

// Tear-off calendar: each day rips away. Friday is the one that was promised.
export function Calendar({ className }) {
  const still = useReducedMotion()
  const [day, setDay] = useState(4)
  useEffect(() => {
    if (still) return
    const timer = setInterval(() => setDay((d) => (d + 1) % DAYS.length), 1300)
    return () => clearInterval(timer)
  }, [still])
  return (
    <Cell name="calendar" className={className}>
      <div className="pad-stack">
        <AnimatePresence initial={false}>
          <motion.div
            key={day}
            className={DAYS[day] === 'FRI' ? 'page friday' : 'page'}
            style={{ zIndex: DAYS.length - day }}
            exit={{ y: '130%', x: '30%', rotate: 38, transition: { duration: 0.7, ease: [0.6, 0, 0.9, 0.5] } }}
          >
            {DAYS[day]}
          </motion.div>
        </AnimatePresence>
      </div>
    </Cell>
  )
}

export const Loop = ({ className }) => (
  <Cell name="loop" className={className}>
    <svg viewBox="0 0 100 100">
      <path d="M50 16 A34 34 0 1 1 18 39" />
      <path d="M14 18 L17 41 L39 36" />
    </svg>
  </Cell>
)

export const Quarter = ({ className }) => <Cell name="quarter" className={className}><i /></Cell>
export const Halves = ({ className }) => <Cell name="halves" className={className}><i /><i /></Cell>
export const Bars = ({ className }) => <Cell name="bars" className={className}><i /><i /><i /><i /><i /></Cell>
export const Coin = ({ className }) => <Cell name="coin" className={className}><i>₹</i></Cell>

export function Ring({ className, text = 'promise made · promise missed · ' }) {
  return (
    <Cell name="ring" className={className}>
      <svg viewBox="0 0 200 200">
        <defs><path id="ring-path" d="M100 100 m-74 0 a74 74 0 1 1 148 0 a74 74 0 1 1 -148 0" /></defs>
        <text textLength="455"><textPath href="#ring-path">{text}</textPath></text>
      </svg>
      <i />
    </Cell>
  )
}

// Recall keeps an eye on things: the pupils follow the pointer.
export function Eyes({ className }) {
  const ref = useRef(null)
  useEffect(() => {
    const look = (e) => {
      const box = ref.current.getBoundingClientRect()
      const dx = e.clientX - (box.left + box.width / 2)
      const dy = e.clientY - (box.top + box.height / 2)
      const far = Math.hypot(dx, dy) || 1
      const reach = Math.min(1, far / 200) * 24
      ref.current.style.setProperty('--dx', `${(dx / far) * reach}%`)
      ref.current.style.setProperty('--dy', `${(dy / far) * reach}%`)
    }
    window.addEventListener('pointermove', look, { passive: true })
    return () => window.removeEventListener('pointermove', look)
  }, [])
  return <Cell name="eyes" className={className}><span ref={ref}><i /><i /></span></Cell>
}

// Colour shutters that clear the screen whenever a page opens.
export const Shutters = () => (
  <div className="shutters" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} style={{ '--i': i }} />)}</div>
)
