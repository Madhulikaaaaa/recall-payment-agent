import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The sample data lives in ../backend/data, so allow reading one level up.
export default defineConfig({ plugins: [react()], server: { fs: { allow: ['..'] }, proxy: { '/api': 'http://localhost:8000' } } })
