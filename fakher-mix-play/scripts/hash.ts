/* هاش كلمة مرور المدير لنسخة الحافة: npm run hash -- "كلمة المرور" */
import { hashPassword } from '../src/server/auth';
const p = process.argv[2] ?? ''; if (p.length < 10) { console.error('10 أحرف فأكثر'); process.exit(1); } console.log(await hashPassword(p));
