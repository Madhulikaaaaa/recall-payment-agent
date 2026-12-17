import { useState, useCallback } from 'react'
import { Mic, MicOff, Check, X, AlertCircle, Loader } from 'lucide-react'
import { listen, parseVoice, speechSupported } from './voice.js'
import { rupees, openInvoice, formatDate } from './advice.js'
import { today } from './store.js'

const TYPE_LABELS = { payment: 'Payment', promise: 'Promise', reply: 'Reply', broken_promise: 'Missed promise' }

export default function VoiceAgent({ customers, onRecord, onNavigate }) {
  const [stage, setStage] = useState('idle') // idle | listening | confirm | saved | error
  const [parsed, setParsed] = useState(null)
  const [transcript, setTranscript] = useState('')
  const [error, setError] = useState('')
  const [stopFn, setStopFn] = useState(null)

  const startListening = useCallback(() => {
    setStage('listening')
    setError('')
    const stop = listen(
      (text, confidence) => {
        setTranscript(text)
        const result = parseVoice(text, customers, today)
        setParsed(result)
        setStage('confirm')
      },
      (err) => {
        setError(err)
        setStage('error')
      },
    )
    setStopFn(() => stop)
  }, [customers])

  const cancel = () => {
    if (stopFn) stopFn()
    setStage('idle')
    setParsed(null)
    setTranscript('')
  }

  const confirm = () => {
    if (!parsed || !parsed.customer) return
    const inv = openInvoice(parsed.customer)
    if (!inv) return

    // Record the main event
    const event = {
      date: parsed.date,
      type: parsed.type,
      invoice_id: inv.id,
      text: `[Voice] ${transcript}`,
      ...(parsed.type === 'payment' && parsed.amount ? { amount: parsed.amount } : {}),
      ...(parsed.type === 'promise' && (parsed.promiseDate || parsed.date) ? { promise_date: parsed.promiseDate || parsed.date } : {}),
    }
    onRecord(parsed.customer.id, event)

    // If there's also a promise in the same sentence
    if (parsed.promiseDate && parsed.type === 'payment') {
      const promiseEvent = {
        date: parsed.date,
        type: 'promise',
        invoice_id: inv.id,
        text: `[Voice] Will clear remaining by ${formatDate(parsed.promiseDate)}`,
        promise_date: parsed.promiseDate,
      }
      onRecord(parsed.customer.id, promiseEvent)
    }

    setStage('saved')
    setTimeout(() => {
      setStage('idle')
      setParsed(null)
      setTranscript('')
      if (onNavigate) onNavigate(parsed.customer.id)
    }, 1800)
  }

  if (!speechSupported) return null

  return (
    <div className="voice-agent">
      {stage === 'idle' && (
        <button className="voice-btn" onClick={startListening} title="Speak to record an event" aria-label="Voice entry">
          <Mic size={20} />
        </button>
      )}

      {stage === 'listening' && (
        <div className="voice-modal">
          <div className="voice-pulse">
            <Mic size={28} />
          </div>
          <p className="voice-status">Listening… speak now</p>
          <small className="muted">e.g. "Ramesh paid ten thousand today"</small>
          <button className="secondary" onClick={cancel}><MicOff size={14} /> Cancel</button>
        </div>
      )}

      {stage === 'confirm' && parsed && (
        <div className="voice-modal">
          <h3>Confirm what I heard</h3>
          <div className="voice-transcript">"{transcript}"</div>

          <div className="voice-extracted">
            <Row label="Customer" value={parsed.customer?.name} ok={!!parsed.customer} />
            <Row label="Event" value={TYPE_LABELS[parsed.type] || parsed.type} ok={!!parsed.type} />
            <Row label="Amount" value={parsed.amount ? rupees(parsed.amount) : '—'} ok={parsed.type !== 'payment' || !!parsed.amount} />
            <Row label="Date" value={formatDate(parsed.date)} ok={!!parsed.date} />
            {parsed.promiseDate && (
              <Row label="Also promises" value={formatDate(parsed.promiseDate)} ok />
            )}
            <Row label="Confidence" value={parsed.confidence} ok={parsed.confidence !== 'low'} />
          </div>

          {!parsed.customer && (
            <p className="voice-warn"><AlertCircle size={14} /> Could not match a customer name. Try again with their full name.</p>
          )}

          <div className="voice-actions">
            <button className="primary" onClick={confirm} disabled={!parsed.customer}>
              <Check size={14} /> Confirm & save
            </button>
            <button className="secondary" onClick={cancel}>
              <X size={14} /> Discard
            </button>
            <button className="secondary" onClick={startListening}>
              <Mic size={14} /> Re-record
            </button>
          </div>
        </div>
      )}

      {stage === 'saved' && (
        <div className="voice-modal voice-saved">
          <Check size={32} />
          <p>Saved to {parsed?.customer?.name}'s ledger</p>
        </div>
      )}

      {stage === 'error' && (
        <div className="voice-modal">
          <p className="voice-warn"><AlertCircle size={16} /> {error}</p>
          <div className="voice-actions">
            <button className="primary" onClick={startListening}><Mic size={14} /> Try again</button>
            <button className="secondary" onClick={cancel}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}

function Row({ label, value, ok }) {
  return (
    <div className={`voice-row ${ok ? '' : 'missing'}`}>
      <small>{label}</small>
      <span>{value || 'Not detected'}</span>
      <span className="voice-check">{ok ? '✓' : '?'}</span>
    </div>
  )
}
