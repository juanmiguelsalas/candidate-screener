import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  define: {
    __AMPLIFY_BACKEND_URL__: JSON.stringify(
      process.env.AMPLIFY_BACKEND_URL || process.env.VITE_AMPLIFY_BACKEND_URL || ''
    ),
    __AMPLIFY_BACKEND_PUBLISHABLE_KEY__: JSON.stringify(
      process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY || process.env.VITE_AMPLIFY_BACKEND_PUBLISHABLE_KEY || ''
    ),
  },
  optimizeDeps: {
    exclude: ['pdfjs-dist'],
  },
})
