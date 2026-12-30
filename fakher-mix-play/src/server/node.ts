import { serve } from './http';
import { Platform } from './platform';
import { MemoryStore, type Store } from './store';
import { PgStore } from './pg';
import { TennisHub } from './tennis';

const env = process.env, PORT = Number(env.PORT ?? 3000);
let store: Store;
if (env.DATABASE_URL) store = await new PgStore(env.DATABASE_URL).init();
else { console.warn('تنبيه: DATABASE_URL غير موجود، البيانات بالذاكرة وتضيع عند الإيقاف.'); store = new MemoryStore(); }
const hub = new TennisHub(), app = new Platform(store, { live: hub, adminPassword: env.ADMIN_PASSWORD, adminUser: env.ADMIN_USER, preview: env.PREVIEW !== '0', onAdminCreated: (u, p) => console.log(`\nحساب المدير (يظهر مرة واحدة)\n  المستخدم: ${u}\n  كلمة المرور: ${p}\n`) });
await app.init();

serve(app, PORT, hub);
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, async () => { await app.flush(); await store.close?.(); process.exit(0); });
