/** فلترة إساءة بسيطة قابلة للتوسعة من الإدارة. تُطبّع الحروف قبل المقارنة. */
const BASE = ['كلب', 'حمار', 'حيوان', 'غبي', 'تيس', 'خنزير', 'زباله', 'لعن', 'يلعن', 'قذر', 'حقير', 'وسخ', 'منيوك', 'شرموط', 'قحب', 'عاهر', 'زق', 'خرا', 'كسمك', 'كس امك', 'طيز', 'fuck', 'shit', 'bitch', 'asshole', 'bastard', 'dick'];
const map = (t: string) => t.replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/(.)\1{2,}/g, '$1').toLowerCase();
export function hasAbuse(text: string, extra: string[] = []): boolean {
  const words = map(text).split(/[^\p{L}\p{N}]+/u), joined = ` ${words.join(' ')} `;
  return [...BASE, ...extra].map(map).filter(Boolean).some((b) => (b.includes(' ') || b.length > 4 ? joined.includes(b) : words.some((w) => w === b || w === `ال${b}` || w === `يا${b}` || w === `${b}ه`)));
}
export function cleanText(raw: unknown, max: number): string {
  return typeof raw !== 'string' ? '' : raw.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}
/** يخفي أرقام الجوالات والروابط والحسابات حفاظًا على الخصوصية. */
export function maskPrivate(t: string): string {
  return t.replace(/(?:https?:\/\/|www\.)\S+/gi, '[رابط محذوف]').replace(/\S+@\S+\.\S+/g, '[بريد محذوف]').replace(/[+٠-٩0-9][٠-٩0-9\s\-().]{5,}[٠-٩0-9]/g, (m) => ((m.match(/[٠-٩0-9]/g)?.length ?? 0) >= 7 ? '[رقم محذوف]' : m));
}
