import react from '@vitejs/plugin-react'
import { copyFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

// The admin panel talks only to MV-Admin/backend (port 5001).
const API = process.env.VITE_API_TARGET ?? 'http://localhost:5001'

// Sub-path the site is served from. GitHub Pages project sites live at /<repo-name>/,
// so the deploy workflow sets VITE_BASE=/<repo-name>/. Locally it stays "/".
const base = process.env.VITE_BASE ?? '/'

/** GitHub Pages has no SPA fallback: serving index.html as 404.html makes deep links work. */
const spaFallback = (): Plugin => ({
  name: 'spa-404-fallback',
  apply: 'build',
  closeBundle() {
    const out = (file: string) => fileURLToPath(new URL(`./dist/${file}`, import.meta.url))
    copyFileSync(out('index.html'), out('404.html'))
  },
})

export default defineConfig({
  base,
  plugins: [react(), spaFallback()],
  server: {
    port: 5174,
    proxy: {
      '/api': API,
      '/uploads': API,
    },
  },
})
