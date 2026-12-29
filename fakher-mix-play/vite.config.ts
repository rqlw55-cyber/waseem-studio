import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { licensedFonts } from './scripts/fonts-plugin';
export default defineConfig({
  plugins: [react(), licensedFonts()],
  build: { target: 'es2022', rolldownOptions: { input: ['index.html', 'admin.html'] }, chunkSizeWarningLimit: 700 },
  server: { proxy: { '/api': 'http://localhost:3000', '/ws': { target: 'ws://localhost:3000', ws: true } } },
});
