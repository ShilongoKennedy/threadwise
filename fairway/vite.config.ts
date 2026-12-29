import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const apiTarget = process.env.FAIRWAY_API_ORIGIN ?? 'http://127.0.0.1:8080'

/** Fairway is a static sub-app inside Threadwise. Keep its asset root isolated. */
export default defineConfig({
  base: '/fairway/',
  plugins: [react()],
  build: {
    outDir: '../public/fairway',
    emptyOutDir: true,
  },
  server: {
    host: '127.0.0.1',
    port: 4173,
    proxy: {
      '/api/fairway': apiTarget,
    },
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    proxy: {
      '/api/fairway': apiTarget,
    },
  },
})
