import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// During development the browser talks to Vite, which passes server paths on to
// Spring Boot. autoRewrite keeps the server's redirects (after sign-in) on Vite's address.
const server = { target: 'http://localhost:8080', autoRewrite: true }

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { '/api': server, '/login': server, '/logout': server, '/v3': server },
  },
})
