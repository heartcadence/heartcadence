// Preview shares one database with other apps' dev copies, so its tables carry TABLE_PREFIX (KB-294).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getPlatformProxy } from 'wrangler';
import { prefixSql } from '../../functions/_lib/table-prefix.js';
import { onRequestGet } from '../../functions/api/booking/slots.ts';
import { baseEnv, fakeWorld, SCHEMA } from './helpers.ts';

test('with TABLE_PREFIX set, booking works on the prefixed table only', async () => {
  const proxy = await getPlatformProxy<{ BOOKING_DB: any }>({ configPath: new URL('./wrangler.jsonc', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), persist: false });
  const world = fakeWorld();
  try {
    const db = proxy.env.BOOKING_DB;
    const schema = prefixSql(SCHEMA.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n'), 'scorecards_');
    for (const s of schema.split(';').map((s) => s.trim()).filter(Boolean)) await db.prepare(s).run();
    const env = baseEnv(db, { TABLE_PREFIX: 'scorecards_' });
    const res = await onRequestGet({ request: new Request('https://example.invalid/api/booking/slots'), env });
    assert.equal(res.status, 200);
    const tables = await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE '%bookings%'").all();
    assert.deepEqual(tables.results.map((r: { name: string }) => r.name), ['scorecards_bookings']);
  } finally {
    world.restore();
    await proxy.dispose();
  }
});
