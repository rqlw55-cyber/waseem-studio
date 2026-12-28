/**
 * معاينة على جهاز واحد: نفس منصة الخادم (Platform) تعمل داخل المتصفح، فتُجرَّب الألعاب ضد الكمبيوتر ولوحة الإدارة بلا استضافة.
 * ليست للتشغيل الفعلي: لا لعب بين الأجهزة، والبيانات وحساب الإدارة تجريبيان ومحليان في هذا المتصفح.
 */
import { useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/client/tajawal.css'; import '@fontsource/lalezar/arabic-400.css'; import '@fontsource-variable/readex-pro/wght.css';
import '../../src/client/style.css'; import './solo.css';
import { App } from '../../src/client/app';
import Admin from '../../src/client/admin';
import { boot, transport, toast } from '../../src/client/net';
import { Platform, type Conn } from '../../src/server/platform';
import { MemoryStore, KINDS, type Kind } from '../../src/server/store';

const KEY = 'fmp.solo.v1';
class LocalStore extends MemoryStore {
  private t = 0;
  constructor() { super(); try { const d = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (d) for (const k of KINDS) this.data.set(k, new Map(d[k] ?? [])); } catch { /* تخزين محجوب: تعمل من الذاكرة */ } }
  private later() { clearTimeout(this.t); this.t = window.setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(KINDS.map((k) => [k, [...this.data.get(k)!]])))); } catch { /* ممتلئ أو محجوب */ } }, 400); }
  override async put(k: Kind, id: string, d: any) { await super.put(k, id, d); this.later(); }
  override async del(k: Kind, id: string) { await super.del(k, id); this.later(); }
}
const app = new Platform(new LocalStore(), { adminUser: 'demo', adminPassword: 'demo-fakher', preview: true, demoTables: 4 });
const ready = app.init(); setInterval(() => app.tick(), 150);
transport.fetch = async (path, method, body, auth) => { await ready; const r = await app.handle({ method, path, body: body ? JSON.parse(JSON.stringify(body)) : null, auth: auth ? `Bearer ${auth}` : '', ip: 'local' }); return { ok: r.status < 400, status: r.status, body: JSON.parse(JSON.stringify(r.body)) }; };
transport.open = () => {
  const s: any = { readyState: 0, send: (t: string) => { void app.message(conn, t); }, close: () => { if (s.readyState > 1) return; s.readyState = 3; app.closed(conn); setTimeout(() => s.onclose?.()); } };
  const conn: Conn = { ip: 'local', send: (t) => setTimeout(() => s.readyState === 1 && s.onmessage?.({ data: t })), close: () => setTimeout(() => s.close(), 20) };
  void ready.then(() => { s.readyState = 1; s.onopen?.(); }); return s;
};
transport.save = () => toast('التنزيل يعمل في النسخة المستضافة', true);

const useHash = () => useSyncExternalStore((f) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, () => location.hash);
function Root() {
  const admin = useHash() === '#admin';
  return <>{admin ? <><div className="solo">إدارة تجريبية. المستخدم demo، كلمة المرور demo-fakher <a href="#play">الصالة</a></div><Admin /></> : <><div className="solo">معاينة على جهاز واحد، ضد الكمبيوتر <a href="#admin">لوحة الإدارة</a></div><App /></>}</>;
}
void boot(); createRoot(document.getElementById('root')!).render(<Root />);
