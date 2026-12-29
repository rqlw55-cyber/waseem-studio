import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './fonts';
import './style.css';
import { App } from './app';
import { boot } from './net';
void boot();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => void navigator.serviceWorker.register('/sw.js').catch(() => {}));
