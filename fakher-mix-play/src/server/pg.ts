import pg from 'pg';
import { KINDS, type Kind, type Store } from './store';

/** جدول لكل نوع: معرّف، فرع، وقت، وبيانات JSONB. الكتابة فورية والذاكرة نسخة العمل. */
export class PgStore implements Store {
  private pool: pg.Pool;
  constructor(url: string) { this.pool = new pg.Pool({ connectionString: url, max: 5 }); this.pool.on('error', (e) => console.error('قاعدة البيانات: انقطع اتصال خامل، نفتح غيره', e.message)); }
  async init() {
    for (const k of KINDS) {
      await this.pool.query(`create table if not exists ${k} (id text primary key, branch_id text, at timestamptz not null default now(), data jsonb not null)`);
      await this.pool.query(`create index if not exists ${k}_branch_at on ${k} (branch_id, at desc)`);
    }
    return this;
  }
  async load(k: Kind, since = 0) { return (await this.pool.query(`select data from ${k} where at >= to_timestamp($1 / 1000.0) order by at`, [since])).rows.map((r) => r.data); }
  async put(k: Kind, id: string, d: any) { await this.pool.query(`insert into ${k} (id, branch_id, data) values ($1, $2, $3) on conflict (id) do update set data = excluded.data, branch_id = excluded.branch_id`, [id, d.branchId ?? null, JSON.stringify(d)]); }
  async del(k: Kind, id: string) { await this.pool.query(`delete from ${k} where id = $1`, [id]); }
  async close() { await this.pool.end(); }
}
