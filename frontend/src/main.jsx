import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/instrument-sans'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/jetbrains-mono'
import '@fontsource-variable/inter-tight'
import App from './App.jsx'
import Landing from './Landing.jsx'
import './styles.css'

function Root() {
  const [hash, setHash] = useState(window.location.hash)
  useEffect(() => {
    const update = () => { setHash(window.location.hash); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  return hash === '#desk' ? <App /> : <Landing />
}

createRoot(document.getElementById('root')).render(<Root />)
