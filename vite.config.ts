import react from '@vitejs/plugin-react'
import { join } from 'node:path'
import { defineConfig } from 'vite'

// Keep the browser's Host header: the Worker compares it with Origin to refuse writes from other websites.
const worker = { target: 'http://127.0.0.1:4870', changeOrigin: false }

// `npm run dev` gives hot reload for the app while `npm start` or `npm run demo` runs the Worker.
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@shared': join(import.meta.dirname, 'shared') } },
  server: { host: '127.0.0.1', port: 4871, proxy: { '/api': worker, '/files': worker } },
})
