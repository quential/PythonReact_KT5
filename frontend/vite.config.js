import { defineConfig } from 'vite'

const proxy = {
  '/ws': { target: 'ws://127.0.0.1:8765', ws: true },
}

export default defineConfig({
  server: { host: '127.0.0.1', port: 5185, strictPort: true, proxy },
  preview: { proxy },
})
