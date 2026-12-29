import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { licensedFonts } from './scripts/fonts-plugin';
/** المعاينة على جهاز واحد تُنشر تحت مسار فرعي، فتصير روابط الصور نسبية. */
export default defineConfig({
  root: 'deploy/solo', base: './', publicDir: '../../public',
  plugins: [{ name: 'relative-assets', enforce: 'pre', transform: (c, id) => (id.includes('/src/') && /\.tsx?$/.test(id) ? c.replace(/(["'`])\/(art|brand)\//g, '$1./$2/') : null) }, react(), licensedFonts()],
  build: { target: 'es2022', outDir: '../../dist-solo', emptyOutDir: true, assetsInlineLimit: 300_000, chunkSizeWarningLimit: 2500 },
});
