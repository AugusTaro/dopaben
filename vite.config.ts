import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(({ command }) => ({
  base: command === 'serve' ? '/' : process.env.VITE_BASE_PATH || './',
  plugins: [react()],
}))
