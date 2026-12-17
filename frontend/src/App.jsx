import { useState } from 'react'
import { ledger, newCustomer, shopId, useCustomers, useEdits, today, writerId } from './store.js'
import { forMemory, lessons } from './lessons.js'
import { post, useBackend } from './api.js'
import Sidebar from './Sidebar.jsx'
import Today from './Today.jsx'
import Round from './Round.jsx'
import Learn from './Learn.jsx'
import Customers from './Customers.jsx'
import Customer from './Customer.jsx'
import AddCustomer from './AddCustomer.jsx'
import Analytics from './Analytics.jsx'
import MemoryTest from './MemoryTest.jsx'
import Game from './Game.jsx'
import VoiceAgent from './VoiceAgent.jsx'

export default function App() {
  const { customers, addEvent, saveCustomer, reset } = useCustomers()
  const { edits, addEdit, forget } = useEdits()
  // A page name or a customer id. #desk/learn opens a page directly.
  const [view, setView] = useState(() => window.location.hash.split('/')[1] || (customers.length ? 'today' : 'add'))
  const [round, setRound] = useState(null) // kept here so leaving the page does not lose the approvals
  const [memory, setMemory] = useState(true)
  const backend = useBackend()
  const [synced, setSynced] = useState(0) // bumps when Hindsight has new memories
  const [notice, setNotice] = useState('')

  const record = (id, event) => {
    addEvent(id, event)
    if (!backend.memory) return
    const before = customers.find((c) => c.id === id)
    post('events', { customer: before, event }).then(
      () => setSynced((n) => n + 1),
      () => setNotice('Not saved to memory. Press Sync memory.'),
    )
    // A payment or a missed date settles whether the last message worked.
    const after = customers.map((c) => (c.id === id ? { ...c, events: [...c.events, event] } : c))
    saveLessons(after, customers).catch(() => setNotice('Not saved to memory. Press Sync memory.'))
  }
  // Sends the counts that changed, or all of them when there is nothing to compare with.
  const saveLessons = async (now, before = []) => {
    const old = new Set(forMemory(lessons(before)).map((l) => JSON.stringify(l)))
    const changed = forMemory(lessons(now)).filter((l) => !old.has(JSON.stringify(l)))
    if (changed.length) await post('lessons', { shop: shopId, lessons: changed }, 600000)
    return changed.length
  }

  // The owner changed a draft before sending it: that is how Recall learns to write like them.
  const learnStyle = (draft, sent) => {
    const tidy = (text) => text.replace(/\s+/g, ' ').trim().slice(0, 600)
    if (!tidy(sent) || tidy(draft) === tidy(sent)) return
    const edit = { date: today, draft: tidy(draft), sent: tidy(sent) }
    addEdit(edit)
    if (backend.memory) post('style', { writer: writerId(), ...edit }).catch(() => setNotice('Your edit was not saved to memory.'))
  }

  const addCustomer = (details) => {
    const customer = newCustomer(details)
    saveCustomer(customer)
    return customer.id
  }
  // Waits for Hindsight, so the first suggestion already knows the chat.
  const importChat = async (customer) => {
    saveCustomer(customer)
    if (backend.memory && customer.events.length) {
      try {
        const { saved } = await post('sync', { customers: [customer] }, 180000)
        setNotice(`${saved} memories saved`)
        await saveLessons([...customers.filter((c) => c.id !== customer.id), customer], customers)
      } catch {
        setNotice('Not saved to memory. Press Sync memory.')
      }
    }
    setView(customer.id)
  }
  // One customer at a time: saving takes a while, and this shows how far it has got.
  const sync = async () => {
    let saved = 0
    try {
      for (const [n, c] of customers.entries()) {
        setNotice(`Syncing ${n + 1} of ${customers.length}…`)
        saved += (await post('sync', { customers: [c] }, 600000)).saved
      }
      setNotice('Saving what works in your shop…')
      const learned = await saveLessons(customers)
      setNotice(`${saved + learned} memories in Hindsight`)
    } catch {
      setNotice(`Sync stopped after ${saved} memories. Check the backend.`)
    }
    setSynced((n) => n + 1)
  }

  const startOver = () => {
    if (!window.confirm(ledger === 'demo' ? 'Reset the demo ledger?' : 'Remove every customer from your ledger? This cannot be undone.')) return
    reset()
    forget()
    setRound(null)
    setView(ledger === 'demo' ? 'today' : 'add')
  }

  const customer = customers.find((c) => c.id === view)

  return (
    <div className="app">
      <Sidebar view={view} setView={setView} customers={customers} backend={backend} notice={notice} onSync={sync} onReset={startOver} />

      <main className="content" key={view}>
        <div className="sweep" aria-hidden="true"><i /><i /><i /></div>
        <VoiceAgent customers={customers} onRecord={record} onNavigate={setView} />
        {view === 'list' ? (
          <Customers customers={customers} onOpen={setView} />
        ) : view === 'add' ? (
          <AddCustomer customers={customers} backend={backend} onImport={importChat} onAdd={addCustomer} onOpen={setView} onCancel={() => setView('today')} />
        ) : view === 'round' ? (
          <Round customers={customers} backend={backend} round={round} setRound={setRound} onRecord={record} onEdit={learnStyle} onOpen={setView} />
        ) : view === 'learn' ? (
          <Learn customers={customers} backend={backend} edits={edits} onRound={() => setView('round')} onCompare={() => setView('memorytest')} />
        ) : view === 'analytics' ? (
          <Analytics customers={customers} onOpen={setView} />
        ) : view === 'fool' ? (
          <Game backend={backend} onReal={() => setView('today')} />
        ) : view === 'memorytest' ? (
          <MemoryTest customers={customers} backend={backend} />
        ) : customer ? (
          <Customer key={customer.id} customer={customer} customers={customers} memory={memory} setMemory={setMemory} onAdd={(e) => record(customer.id, e)} onEdit={learnStyle} backend={backend} synced={synced} />
        ) : (
          <Today customers={customers} onOpen={setView} onRound={() => setView('round')} />
        )}
        <footer>{backend.ai ? 'AI suggestions can be wrong. Read before you send.' : 'Offline preview: suggestions come from fixed rules, not AI.'}</footer>
      </main>
    </div>
  )
}
