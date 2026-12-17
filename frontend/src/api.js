import { useEffect, useState } from 'react'

// In development the Vite proxy sends /api to the local backend.
// In production set VITE_API_URL to the backend's URL (no trailing slash) in Vercel's env.
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
const url = (path) => `${BASE}/api/${path}`

export async function post(path, body, timeout = 60000) {
  const response = await fetch(url(path), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeout),
  })
  if (!response.ok) throw new Error(`Request failed (${response.status})`)
  return response.json()
}

// Which parts of the backend are running. Both false when it is not there at all.
export function useBackend() {
  const [backend, setBackend] = useState({ memory: false, ai: false })
  useEffect(() => {
    fetch(url('health'))
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((b) => setBackend({ memory: !!b.memory, ai: !!b.ai }))
      .catch(() => {})
  }, [])
  return backend
}
