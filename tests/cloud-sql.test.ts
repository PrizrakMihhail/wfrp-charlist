import { PGlite } from '@electric-sql/pglite'
import { exampleFourth } from '../src/fourth'
import { example } from '../src/library'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import migration from '../supabase/migrations/20261215000000_wfrp_characters.sql?raw'

// PostgreSQL in memory. Only the Supabase role and session context are stubbed.
const db = new PGlite()
const alice = crypto.randomUUID()
const bob = crypto.randomUUID()
const id = crypto.randomUUID()
const sheet = { id, name: 'Эльза', updatedAt: new Date().toISOString() }

beforeAll(async () => {
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    grant usage on schema auth to authenticated;
    grant usage on schema public to anon, authenticated;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql as $$
      select current_setting('request.jwt.claim.sub', true)::uuid
    $$;
  `)
  await db.exec(migration)
}, 30_000)

afterAll(async () => { await db.close() })

async function login(user: string) {
  await db.exec('set role authenticated')
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user])
}

beforeEach(async () => {
  await db.exec('reset role; truncate auth.users cascade;')
  await db.query('insert into auth.users values ($1), ($2)', [alice, bob])
  await login(alice)
})

const list = async () => (await db.query('select * from public.wfrp_characters')).rows
const insert = async (owner: string, value: unknown = sheet) => (await db.query<{ revision: string }>(
  'insert into public.wfrp_characters (owner_id, id, sheet) values ($1, $2, $3) returning revision',
  [owner, id, JSON.stringify(value)],
)).rows[0].revision
const edit = async (version: string) => (await db.query<{ revision: string }>(
  'update public.wfrp_characters set sheet = $1 where id = $2 and revision = $3 returning revision',
  [JSON.stringify({ ...sheet, name: 'Карл' }), id, version],
)).rows
const remove = async (version: string) => (await db.query(
  'delete from public.wfrp_characters where id = $1 and revision = $2 returning id', [id, version],
)).rows

it('хранит два формата листа одного игрока и скрывает оба от другого игрока', async () => {
  const sheets = [example(), exampleFourth()]
  for (const c of sheets) {
    await db.query('insert into public.wfrp_characters (owner_id, id, sheet) values ($1, $2, $3)',
      [alice, c.id, JSON.stringify(c)])
  }
  const result = await db.query<{ sheet: unknown }>('select sheet from public.wfrp_characters')
  expect(result.rows.map(r => r.sheet)).toEqual(expect.arrayContaining(sheets))
  await login(bob)
  expect(await list()).toHaveLength(0)
})

it('denies access to anonymous users', async () => {
  await insert(alice)
  await db.exec('set role anon')
  await expect(list()).rejects.toMatchObject({ code: '42501' })
  await expect(insert(bob)).rejects.toMatchObject({ code: '42501' })
})

it('isolates two players even if they share a character ID and know the revision', async () => {
  await expect(insert(bob)).rejects.toMatchObject({ code: '42501' })
  const version = await insert(alice)
  await expect(db.query('update public.wfrp_characters set owner_id = $1', [bob]))
    .rejects.toMatchObject({ code: '42501' })
  await login(bob)
  expect(await list()).toHaveLength(0)
  expect(await edit(version)).toHaveLength(0)
  expect(await remove(version)).toHaveLength(0)
  await insert(bob)
  expect(await list()).toMatchObject([{ owner_id: bob }])
  await login(alice)
  expect(await list()).toMatchObject([{ owner_id: alice, sheet }])
  await db.exec('reset role')
  await db.query('delete from auth.users where id = $1', [alice])
  expect(await list()).toMatchObject([{ owner_id: bob }])
})

it('changes revision on update and rejects stale writes and deletes', async () => {
  const old = await insert(alice)
  await expect(insert(alice)).rejects.toMatchObject({ code: '23505' })
  const next = (await edit(old))[0].revision
  expect(next).not.toBe(old)
  expect(await edit(old)).toHaveLength(0)
  expect(await remove(old)).toHaveLength(0)
  expect(await list()).toMatchObject([{ sheet: { name: 'Карл' } }])
  expect(await remove(next)).toHaveLength(1)
  expect(await list()).toHaveLength(0)
})

it('rejects invalid IDs, malformed sheets and oversized JSON', async () => {
  const invalid = { code: '23514' }
  await expect(insert(alice, { ...sheet, id: bob })).rejects.toMatchObject(invalid)
  await expect(insert(alice, {})).rejects.toMatchObject(invalid)
  await expect(insert(alice, { ...sheet, notes: 'x'.repeat(2 * 1024 * 1024) }))
    .rejects.toMatchObject(invalid)
})
