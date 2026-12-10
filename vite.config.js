import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  css: { preprocessorOptions: { scss: { api: 'modern-compiler', quietDeps: true, silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'if-function', 'legacy-js-api'] } } },
  server: { port: 5173 },
  preview: {
    host: '0.0.0.0',
    // Railway sirve el sitio desde un subdominio .up.railway.app; sin esto Vite bloquea la peticion.
    allowedHosts: ['.up.railway.app']
  }
})
