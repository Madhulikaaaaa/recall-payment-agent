import { useEffect, useState } from 'react'

export async function post(path, body, timeout = 60000) {
  const response = await fetch(`/api/${path}`, {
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
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((b) => setBackend({ memory: !!b.memory, ai: !!b.ai }))
      .catch(() => {})
  }, [])
  return backend
}
