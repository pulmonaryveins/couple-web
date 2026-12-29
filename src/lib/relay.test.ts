import { expect, test } from 'vitest'
import { handle, type Store } from '../../api/relay'
import { deriveKeys, newInvite, seal, sha256 } from './pairCrypto'

// In-memory stand-in for Redis with the few commands the relay uses.
function memoryStore(): Store & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>()
  return {
    data,
    async get<T>(k: string) { return (data.get(k) as T) ?? null },
    async set(k, v, o) { if (o.nx && data.has(k)) return null; data.set(k, v); return 'OK' },
    async expire() { return 1 },
    async rpush(k, v) { const l = (data.get(k) as unknown[]) ?? []; l.push(v); data.set(k, l); return l.length },
    async lrange<T>(k: string, a: number, b: number) { return (((data.get(k) as T[]) ?? []).slice(a, b + 1)) },
    async ltrim(k, a) { data.set(k, ((data.get(k) as unknown[]) ?? []).slice(a)); return 'OK' },
    async del(...ks) { ks.forEach((k) => data.delete(k)); return ks.length },
  }
}

const call = async (db: Store, body: object) => { const r = await handle(body, db); return { status: r.status, body: await r.json() } }

test('pair, send, fetch, ack, unpair', async () => {
  const db = memoryStore()
  const inv = newInvite()
  const keys = await deriveKeys(inv.mailbox, inv.secret)
  const base = { mailbox: inv.mailbox, token: keys.token }

  expect((await call(db, { op: 'create', mailbox: inv.mailbox, tokenHash: await sha256(keys.token) })).status).toBe(200)
  expect((await call(db, { op: 'send', ...base, to: 'A', envelope: await seal(keys, inv.mailbox, 'B', {}) })).status).toBe(409)  // not joined yet
  expect((await call(db, { op: 'join', ...base })).status).toBe(200)
  expect((await call(db, { op: 'join', ...base })).status).toBe(409)                                                          // QR works once

  const env = await seal(keys, inv.mailbox, 'B', { hello: 'Sam' })
  await call(db, { op: 'send', ...base, to: 'A', envelope: env })
  const got = await call(db, { op: 'fetch', ...base, me: 'A' })
  expect(got.body.envelopes).toEqual([env])
  expect((await call(db, { op: 'fetch', ...base, me: 'B' })).body.envelopes).toEqual([])                                     // own queue only
  await call(db, { op: 'ack', ...base, me: 'A', count: 1 })
  expect((await call(db, { op: 'fetch', ...base, me: 'A' })).body.envelopes).toEqual([])

  await call(db, { op: 'remove', ...base })
  expect(db.data.size).toBe(0)
})

test('wrong token and malformed requests are refused', async () => {
  const db = memoryStore()
  const inv = newInvite()
  const keys = await deriveKeys(inv.mailbox, inv.secret)
  await call(db, { op: 'create', mailbox: inv.mailbox, tokenHash: await sha256(keys.token) })
  const other = await deriveKeys(inv.mailbox, newInvite().secret)
  expect((await call(db, { op: 'join', mailbox: inv.mailbox, token: other.token })).status).toBe(404)
  expect((await call(db, { op: 'send', mailbox: inv.mailbox, token: keys.token, to: 'A', envelope: { id: 'x', from: 'B', iv: 'x', ct: 'x', text: 'plain' } })).status).toBe(400)
  expect((await call(db, { op: 'nope' })).status).toBe(400)
})
