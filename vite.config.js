import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// En GitHub Pages el sitio vive en /ciudad-3d/ (en la compu sigue en /)
export default defineConfig(({ command }) => ({
  base: command === 'build' && process.env.GH_PAGES ? '/ciudad-3d/' : '/',
  plugins: [react()],
}))
