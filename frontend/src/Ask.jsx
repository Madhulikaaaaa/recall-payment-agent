import { useState } from 'react'
import { post } from './api.js'

const IDEAS = ['What works with this customer?', 'Can I trust their next promise?']

export default function Ask({ customer }) {
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [busy, setBusy] = useState(false)

  const ask = async (text) => {
    if (busy || !text.trim()) return
    setQuestion(text)
    setBusy(true)
    setAnswer('')
    try {
      setAnswer((await post('ask', { customer, question: text })).answer)
    } catch {
      setAnswer('Recall could not answer just now. Please try again.')
    }
    setBusy(false)
  }

  return (
    <form className="panel" onSubmit={(e) => { e.preventDefault(); ask(question) }}>
      <h3>Ask Recall</h3>
      <div className="fields">
        <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask about this customer" aria-label="Question" maxLength="300" />
        <button className="primary" disabled={busy || !question.trim()}>{busy ? 'Thinking…' : 'Ask'}</button>
      </div>
      <div className="pills ideas">
        {IDEAS.map((idea) => (
          <button type="button" className="pill violet" key={idea} onClick={() => ask(idea)}>{idea}</button>
        ))}
      </div>
      {answer && <p className="answer" aria-live="polite">{answer}</p>}
    </form>
  )
}
