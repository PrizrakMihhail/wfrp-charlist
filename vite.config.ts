import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './',
  plugins: [react()],
  server: { watch: { ignored: ['**/docs/**'] } },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          supabase: ['@supabase/supabase-js'],
          react: ['react', 'react-dom'],
          magic: ['./src/data/4e/magic.json','./src/data/4e/magic-rules.json'],
          talents: ['./src/data/4e/talent-rules.json','./src/data/4e/talents.json'],
          careers: ['./src/data/4e/levels.json', './src/data/4e/peoples.json', './src/data/4e/tables.json'],
          reference: ['./src/data/4e/items.json', './src/data/4e/reference.json'],
        },
      },
    },
  },
})
