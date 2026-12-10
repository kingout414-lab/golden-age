import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(() => {
  const env = (globalThis as typeof globalThis & { process?: { env?: Record<string, string | undefined> } }).process?.env
  const repository = env?.GITHUB_REPOSITORY?.split('/')[1]
  const base = env?.GITHUB_ACTIONS === 'true' && repository ? `/${repository}/` : '/'
  return { base, plugins: [react()] }
})
