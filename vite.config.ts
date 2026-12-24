import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// Rutas relativas para que funcione en GitHub Pages bajo /<repo>/.
export default defineConfig({
  base: './',
  // Solo las pruebas de la app: apps-script/ y supabase/ tienen las suyas, con node.
  test: { include: ['src/**/*.test.ts'] },
  build: {
    rolldownOptions: {
      // Supabase aparte: cambia poco y así ningún archivo pasa de 500 kB.
      output: { codeSplitting: { groups: [{ name: 'supabase', test: /node_modules[\\/]@supabase/ }] } },
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: 'Larper Calories',
        short_name: 'Calorías',
        description: 'Calorías de tu comida a partir de una foto',
        lang: 'es-PE',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#191919',
        theme_color: '#191919',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,png}'] },
    }),
  ],
})
