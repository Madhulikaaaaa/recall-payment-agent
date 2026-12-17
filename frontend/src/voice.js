// Voice-to-Memory — parse a spoken sentence into a structured event.
//
// "Ramesh paid ten thousand today, he will clear remaining next Monday"
//   → { customer: 'Ramesh', amount: 10000, date: '2025-04-15',
//        type: 'payment', promise: { date: '2025-04-21' } }

// ── Amount parsing ───────────────────────────────────────────────────
const WORDS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
  seventy: 70, eighty: 80, ninety: 90,
}
const MULT = { hundred: 100, thousand: 1000, lakh: 100000, lac: 100000, crore: 10000000 }

export function parseAmount(text) {
  // Try digit-based first: "10,000" or "10000" or "₹10000"
  const digits = text.match(/(?:₹|rs\.?|rupees?)\s*([\d,]+)/i) || text.match(/([\d,]{3,})/i)
  if (digits) {
    const n = Number(digits[1].replace(/,/g, ''))
    if (n > 0) return n
  }

  // Word-based: "ten thousand" "fifty thousand"
  const lower = text.toLowerCase()
  let total = 0, current = 0, found = false
  for (const word of lower.split(/[\s,]+/)) {
    if (WORDS[word] != null) { current += WORDS[word]; found = true }
    else if (MULT[word]) { current = (current || 1) * MULT[word]; total += current; current = 0; found = true }
  }
  total += current
  return found && total > 0 ? total : null
}

// ── Date parsing ─────────────────────────────────────────────────────
const DAYS = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 }

export function parseDate(text, base = new Date().toISOString().slice(0, 10)) {
  const lower = text.toLowerCase()
  const d = new Date(base + 'T00:00:00')

  if (/\bday after tomorrow\b/.test(lower)) { d.setDate(d.getDate() + 2); return fmt(d) }
  if (/\btomorrow\b/.test(lower)) { d.setDate(d.getDate() + 1); return fmt(d) }
  if (/\btoday\b/.test(lower)) return base

  // "next Monday", "this Friday", "on Wednesday"
  for (const [name, dow] of Object.entries(DAYS)) {
    if (lower.includes(name)) {
      const isNext = lower.includes('next ' + name)
      let diff = dow - d.getDay()
      if (diff <= 0 || isNext) diff += 7
      d.setDate(d.getDate() + diff)
      return fmt(d)
    }
  }

  // "next week"
  if (/\bnext week\b/.test(lower)) { d.setDate(d.getDate() + 7); return fmt(d) }

  // "in X days"
  const inDays = lower.match(/in (\d+) days?/)
  if (inDays) { d.setDate(d.getDate() + Number(inDays[1])); return fmt(d) }

  // Explicit date: "15 April", "April 15", "15/04", "2025-04-15"
  const explicit = text.match(/(\d{4}-\d{2}-\d{2})/)
  if (explicit) return explicit[1]

  return null
}

// ── Event type ───────────────────────────────────────────────────────
export function parseType(text) {
  const lower = text.toLowerCase()
  if (/\b(paid|payment|received|collected|got)\b/.test(lower)) return 'payment'
  if (/\b(promis\w*|will pay|will clear|will settle|will give|assured|committed|guarantee\w*)\b/.test(lower)) return 'promise'
  if (/\b(said|replied|responded|told|mentioned|called|messaged)\b/.test(lower)) return 'reply'
  if (/\b(miss\w*|broke\w*|didn'?t pay|not paid|fail\w*|default\w*)\b/.test(lower)) return 'broken_promise'
  return null
}

// ── Customer matching ────────────────────────────────────────────────
export function matchCustomer(text, customers) {
  const lower = text.toLowerCase()
  // Exact name match first
  for (const c of customers) {
    if (lower.includes(c.name.toLowerCase())) return c
  }
  // First-name match
  for (const c of customers) {
    const first = c.name.split(' ')[0].toLowerCase()
    if (first.length >= 3 && lower.includes(first)) return c
  }
  return null
}

// ── Full parse ───────────────────────────────────────────────────────
// Returns { customer, amount, date, type, promiseDate, raw, confidence }
export function parseVoice(text, customers, today = new Date().toISOString().slice(0, 10)) {
  const customer = matchCustomer(text, customers)
  const amount = parseAmount(text)
  const type = parseType(text)

  // Split into clauses to find the promise date separately from the payment date
  // "paid today ... will clear next Monday"
  const clauses = text.split(/[,.]|and\s|but\s/i)
  let eventDate = null
  let promiseDate = null

  if (clauses.length > 1) {
    // First clause: the main action
    eventDate = parseDate(clauses[0])
    // Later clauses may contain a promise
    for (let i = 1; i < clauses.length; i++) {
      const d = parseDate(clauses[i])
      if (d && /\b(will|promis|clear|settle|remaining|rest|balance)\b/i.test(clauses[i])) {
        promiseDate = d
      }
    }
  }

  if (!eventDate) eventDate = parseDate(text)

  // Confidence: how many fields were we able to extract?
  let conf = 0
  if (customer) conf++
  if (amount) conf++
  if (type) conf++
  if (eventDate) conf++
  const confidence = ['low', 'low', 'medium', 'high', 'high'][conf]

  return {
    customer,
    amount,
    date: eventDate || today,
    type: type || 'reply',
    promiseDate,
    raw: text,
    confidence,
  }
}

// ── Speech recognition ──────────────────────────────────────────────
const SpeechRecognition = typeof window !== 'undefined'
  ? window.SpeechRecognition || window.webkitSpeechRecognition
  : null

export const speechSupported = !!SpeechRecognition

export function listen(onResult, onError, lang = 'en-IN') {
  if (!SpeechRecognition) {
    onError('Speech recognition is not supported in this browser.')
    return () => {}
  }

  const recognition = new SpeechRecognition()
  recognition.lang = lang
  recognition.interimResults = false
  recognition.maxAlternatives = 1
  recognition.continuous = false

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript
    onResult(transcript, event.results[0][0].confidence)
  }

  recognition.onerror = (event) => {
    const msgs = {
      'not-allowed': 'Microphone access denied. Please allow mic access.',
      'no-speech': 'No speech detected. Try again.',
      'network': 'Network error. Speech recognition needs internet.',
    }
    onError(msgs[event.error] || `Speech error: ${event.error}`)
  }

  recognition.onend = () => {} // handled by component

  recognition.start()
  return () => recognition.abort()
}

// ── Helpers ──────────────────────────────────────────────────────────
function fmt(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
