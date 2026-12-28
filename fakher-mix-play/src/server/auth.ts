/** تشفير بواجهة WebCrypto فقط، فيعمل على Node وعلى بيئات الحافة. */
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export const randomRng = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 4294967296;
const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789';
export const randomId = (n = 12, alpha = ALPHA) => { let o = ''; while (o.length < n) for (const v of crypto.getRandomValues(new Uint8Array(n * 2))) if (o.length < n && v < Math.floor(256 / alpha.length) * alpha.length) o += alpha[v % alpha.length]; return o; };
export const visitCode = () => randomId(5, '0123456789');
export const newSecret = () => b64(crypto.getRandomValues(new Uint8Array(32)));

const hmacKey = (secret: string) => crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
export async function sign(data: object, secret: string): Promise<string> {
  const p = b64(enc.encode(JSON.stringify(data)));
  return `${p}.${b64(await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(p)))}`;
}
export async function verify<T extends { exp: number }>(token: unknown, secret: string): Promise<T | null> {
  if (typeof token !== 'string' || token.length > 2000) return null;
  const [p, s] = token.split('.'); if (!p || !s) return null;
  try {
    if (!(await crypto.subtle.verify('HMAC', await hmacKey(secret), unb64(s), enc.encode(p)))) return null;
    const d = JSON.parse(dec.decode(unb64(p))) as T; return d.exp > Date.now() ? d : null;
  } catch { return null; }
}
async function derive(pw: string, salt: Uint8Array) {
  const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: 100_000 }, k, 256));
}
export async function hashPassword(pw: string) { const salt = crypto.getRandomValues(new Uint8Array(16)); return `${b64(salt)}:${b64(await derive(pw, salt))}`; }
export async function checkPassword(pw: string, stored: string) {
  const [s, h] = stored.split(':'); if (!s || !h) return false;
  const a = await derive(pw, unb64(s)), b = unb64(h); let d = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) d |= a[i]! ^ (b[i] ?? 0);
  return d === 0;
}
export async function shortHash(t: string, secret: string) { return b64(await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(t))).slice(0, 16); }
