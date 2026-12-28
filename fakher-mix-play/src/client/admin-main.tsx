/** مدخل لوحة الإدارة: صفحة مستقلة لا يشير إليها موقع الضيوف، ومسارها يحدده ADMIN_PATH على الخادم. */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './tajawal.css'; import '@fontsource/lalezar/arabic-400.css'; import '@fontsource/lalezar/latin-400.css'; import '@fontsource-variable/readex-pro/wght.css';
import './style.css';
import Admin from './admin';
createRoot(document.getElementById('root')!).render(<StrictMode><Admin /></StrictMode>);
