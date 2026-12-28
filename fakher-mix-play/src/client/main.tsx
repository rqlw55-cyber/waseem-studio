import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './tajawal.css'; import '@fontsource/lalezar/arabic-400.css'; import '@fontsource/lalezar/latin-400.css'; import '@fontsource-variable/readex-pro/wght.css';
import './style.css';
import { App } from './app';
import { boot } from './net';
void boot();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => void navigator.serviceWorker.register('/sw.js').catch(() => {}));
