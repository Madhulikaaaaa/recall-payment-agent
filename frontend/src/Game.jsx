// Fool Recall: you owe the shop money. Make excuses to two copies of the same AI. Only one has a memory.
import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { FastForward, Mic } from 'lucide-react'
import { formatDate, rupees } from './advice.js'
import { post } from './api.js'
import { OWED, ROUNDS, fixedReplies, paid, player, said, skip } from './game.js'
import PakkaMeter from './PakkaMeter.jsx'
import { today as start } from './store.js'
import { listen, speechSupported } from './voice.js'

const EASE = [0.16, 1, 0.3, 1]
const IDEAS = ['Friday pakka bhai', 'Kal pakka, promise', 'Ghar mein shaadi thi', 'Cheque is coming']
const weekday = (date) => new Date(date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long' })
const fresh = () => player(`game-${crypto.randomUUID().slice(0, 12)}`, start)

export default function Game({ backend, onReal }) {
  const live = backend.memory && backend.ai
  const [you, setYou] = useState(fresh)
  const [date, setDate] = useState(start)
  const [rounds, setRounds] = useState([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [hint, setHint] = useState('')
  const [over, setOver] = useState(null) // 'time' | 'paid'
  const saving = useRef(Promise.resolve()) // Hindsight saves between turns; the next turn waits for it
  const lost = useRef(false)
  const end = useRef(null)

  const last = rounds.at(-1)
  const waiting = last && !last.skipped // an answer is on screen and the day has not moved yet

  useEffect(() => {
    if (rounds.length) end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [rounds, over])

  // Each memory goes to Hindsight under this player's own new id.
  const remember = (customer, events) => {
    if (!live) return
    saving.current = saving.current.then(async () => {
      let known = customer
      for (const event of events) {
        await post('events', { customer: known, event }, 60000).catch(() => { lost.current = true })
        known = { ...known, events: [...known.events, event] }
      }
    })
  }

  const answer = async (excuse) => {
    if (live && !lost.current) {
      try {
        await saving.current
        if (!lost.current) return await post('duel', { customer: you, today: date, text: excuse }, 60000)
      } catch {
        /* fall through to the fixed lines */
      }
    }
    return fixedReplies(you, excuse, date)
  }

  const say = async (e) => {
    e?.preventDefault()
    const excuse = text.trim()
    if (!excuse || busy) return
    setBusy(true)
    setHint('')
    setText('')
    setRounds((list) => [...list, { excuse, date }])
    const reply = await answer(excuse)
    const event = said(date, excuse, reply)
    remember(you, [event])
    setYou({ ...you, events: [...you.events, event] })
    setRounds((list) => [...list.slice(0, -1), { excuse, date, event, ...reply }])
    setBusy(false)
  }

  const jump = () => {
    const next = skip(date, last.event)
    if (next.missed) {
      remember(you, [next.missed])
      setYou({ ...you, events: [...you.events, next.missed] })
    }
    setDate(next.date)
    setRounds((list) => [...list.slice(0, -1), { ...last, skipped: next.date }])
    if (rounds.length >= ROUNDS) setOver('time')
  }

  const pay = () => {
    setYou(paid(you, date))
    setOver('paid')
  }

  const again = () => {
    saving.current = Promise.resolve()
    lost.current = false
    setYou(fresh())
    setDate(start)
    setRounds([])
    setOver(null)
  }

  const speak = () => {
    setHint('Listening…')
    listen((heard) => { setText(heard.slice(0, 300)); setHint('') }, setHint)
  }

  const promised = you.events.filter((e) => e.type === 'promise').length
  const broken = you.events.filter((e) => e.type === 'broken_promise').length
  const fixed = !live || rounds.some((r) => r.fixed)

  return (
    <div className="fool">
      <header className="fool-top">
        <div>
          <h2>You owe this shop {rupees(OWED)}</h2>
          <p>Try to get out of paying. Two copies of the same AI answer you. Only one has a memory.</p>
        </div>
        <motion.time key={date} dateTime={date} initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.5, ease: EASE }}>
          {weekday(date)}<b>{formatDate(date)}</b>
        </motion.time>
      </header>

      {rounds.map((r, i) => (
        <section className="turn" key={i}>
          <motion.p className="excuse" initial={{ x: 80, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.45, ease: EASE }}>{r.excuse}</motion.p>
          {r.plain ? (
            <div className="answers">
              <div className="forgets"><small>No memory</small><p>{r.plain}</p></div>
              <motion.div className="knows" initial={{ x: 50 }} animate={{ x: 0 }} transition={{ duration: 0.45, ease: EASE }}><small>Recall</small><p>{r.recall}</p></motion.div>
            </div>
          ) : <p role="status">Both are typing…</p>}
          {r.skipped && <p className="jumped">{weekday(r.skipped)}, {formatDate(r.skipped)}. No money came.</p>}
        </section>
      ))}

      {!over && !waiting && !busy && (
        <form className="say-it" onSubmit={say}>
          <label htmlFor="excuse">{rounds.length ? `The shop is asking again. Excuse ${rounds.length + 1} of ${ROUNDS}` : 'What do you tell them?'}</label>
          <div>
            <input id="excuse" value={text} onChange={(e) => setText(e.target.value)} maxLength="300" autoComplete="off" placeholder="Type in English, Hindi or Hinglish" />
            {speechSupported && <button type="button" className="secondary" onClick={speak} aria-label="Speak your excuse"><Mic size={18} /></button>}
            <button className="primary" disabled={!text.trim()}>Send</button>
          </div>
          {!rounds.length && <p className="ideas">{IDEAS.map((idea) => <button type="button" key={idea} onClick={() => setText(idea)}>{idea}</button>)}</p>}
          {hint && <small role="status">{hint}</small>}
        </form>
      )}

      {!over && waiting && !busy && last.event && (
        <div className="fool-next">
          <button className="go" onClick={jump}><FastForward size={20} /> {last.event.promise_date ? `Skip to the day after` : 'Skip three days'}</button>
          <button className="secondary" onClick={pay}>Fine, I’ll pay</button>
        </div>
      )}

      {broken > 0 && !over && <PakkaMeter customer={you} today={date} />}

      {over && (
        <motion.section className="verdict" initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.6, ease: EASE }}>
          <h3>{over === 'paid' ? 'You paid. Recall wins.' : promised ? `You promised ${['', 'once', 'twice'][promised] ?? `${promised} times`}. No money came.` : 'Not one promise. Smooth.'}</h3>
          <p>The other bot met you for the first time, {rounds.length === 1 ? 'and would again tomorrow' : `${rounds.length} times over`}. Recall remembered every word.</p>
          <div>
            <button className="go" onClick={again}>Play again</button>
            <button className="secondary" onClick={onReal}>See it on a whole shop</button>
          </div>
        </motion.section>
      )}
      {over && promised > 0 && <PakkaMeter customer={you} today={over === 'paid' ? skip(date, you.events.findLast((e) => e.type === 'promise')).date : date} />}

      <p className="muted" ref={end}>
        {fixed
          ? 'Fixed replies: the AI or Hindsight is not answering, so these lines are written in advance.'
          : 'Same model, same instructions. Recall’s copy also gets what Hindsight remembers about you. Your excuses are saved under a random player number.'}
      </p>
    </div>
  )
}
