import Dexie from 'dexie'
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { handle } from '../../api/relay'
import { memoryStore } from './memoryStore'
import type { Note, Pairing } from '../types'

// Two phones, each with its own database and copy of the app's modules, talking through the real relay handler.

const VERCEL_LIMIT = 4_500_000   // request and response bodies
const t = '2026-12-29T10:00:00.000Z'
const note = (id: string, photoIds: string[] = []): Note =>
  ({ id, rev: 1, createdAt: t, updatedAt: t, shared: true, text: `Note ${id}`, feeling: 'love', topic: 'Food', source: 'said', photoIds })

let online = true
let win: EventTarget
let stops: (() => void)[] = []

async function phone() {
  vi.resetModules()
  Dexie.dependencies.indexedDB = new IDBFactory()
  Dexie.dependencies.IDBKeyRange = IDBKeyRange
  const { db, setKV, getKV } = await import('../db')
  const { startSync } = await import('./sync')
  const crypto = await import('./pairCrypto')
  return {
    db, setKV, getKV, crypto,
    start: async (p: Pairing) => { await setKV('pairing', p); stops.push(startSync(p, () => {})) },
  }
}

async function pairOfPhones() {
  const a = await phone()
  const b = await phone()
  const inv = a.crypto.newInvite()
  const keys = await a.crypto.deriveKeys(inv.mailbox, inv.secret)
  const relay = (body: object) => fetch('/api/relay', { method: 'POST', body: JSON.stringify(body) })
  await relay({ op: 'create', mailbox: inv.mailbox, tokenHash: await a.crypto.sha256(keys.token) })
  await relay({ op: 'join', mailbox: inv.mailbox, token: keys.token })
  const as = (role: 'A' | 'B'): Pairing =>
    ({ mailbox: inv.mailbox, secret: inv.secret, role, deviceId: role, partnerDeviceId: role === 'A' ? 'B' : 'A', partnerName: 'x', pairedAt: t })
  return { a, b, as }
}

const reconnect = () => win.dispatchEvent(new Event('online'))
const soon = (check: () => Promise<void>) => vi.waitFor(check, { timeout: 8000, interval: 50 })

beforeEach(() => {
  online = true
  win = Object.assign(new EventTarget(), {
    setTimeout: globalThis.setTimeout.bind(globalThis),
    setInterval: globalThis.setInterval.bind(globalThis),
  })
  vi.stubGlobal('window', win)
  vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }))
  vi.stubGlobal('navigator', { get onLine() { return online } })
  const store = memoryStore()
  vi.stubGlobal('fetch', async (_url: string, init: { body: string }) => {
    if (!online) throw new TypeError('offline')
    if (init.body.length > VERCEL_LIMIT) return Response.json({ error: 'too large' }, { status: 413 })
    const r = await handle(JSON.parse(init.body), store)
    const text = await r.text()
    return text.length > VERCEL_LIMIT ? Response.json({ error: 'too large' }, { status: 500 }) : new Response(text, { status: r.status })
  })
})
afterEach(() => { stops.forEach((s) => s()); stops = []; vi.unstubAllGlobals() })

test('realistic photos and their notes arrive intact, even with several queued', async () => {
  const { a, b, as } = await pairOfPhones()
  const sizes = [300_000, 500_000, 700_000, 780_000, 800_000]
  const photos = sizes.map((size, n) => ({ id: `p${n}`, bytes: Uint8Array.from({ length: size }, (_, i) => (i * 31 + (i >> 8) + n) & 255) }))
  await a.db.photos.bulkAdd(photos.map((p) => ({ id: p.id, blob: new Blob([p.bytes], { type: 'image/jpeg' }), width: 1600, height: 1200 })))
  await a.db.notes.add(note('n1', photos.map((p) => p.id)))

  await a.start(as('A'))
  await soon(async () => expect(await a.getKV('sentHash', '')).not.toBe(''))   // everything is queued before B connects
  await b.start(as('B'))
  await soon(async () => expect(await b.db.partnerNotes.count()).toBe(1))

  for (const p of photos) {
    const got = await b.db.partnerPhotos.get(p.id)
    expect(got, p.id).toBeTruthy()
    expect(Buffer.from(await got!.blob.arrayBuffer()).equals(Buffer.from(p.bytes)), p.id).toBe(true)
  }
}, 25_000)

test('an edit made offline is sent on reconnect, without another edit', async () => {
  const { a, b, as } = await pairOfPhones()
  await a.start(as('A'))
  await b.start(as('B'))
  await soon(async () => expect(await a.getKV('sentHash', '')).not.toBe(''))
  const before = await a.getKV('sentHash', '')

  online = false
  await a.db.notes.add(note('n1'))
  await new Promise((r) => setTimeout(r, 2200))   // past the 1.5 s debounce, so the send has failed
  expect(await a.getKV('sentHash', '')).toBe(before)

  online = true
  reconnect()
  await soon(async () => expect(await a.getKV('sentHash', '')).not.toBe(before))
  reconnect()   // B fetches
  await soon(async () => expect(await b.db.partnerNotes.count()).toBe(1))
}, 25_000)

test('overlong text is shortened instead of the partner dropping the whole snapshot', async () => {
  const { a, b, as } = await pairOfPhones()
  await a.setKV('profile', { name: 'M'.repeat(100) })
  await a.db.notes.add({ ...note('n1'), text: 'x'.repeat(3000) })
  await a.start(as('A'))
  await soon(async () => expect(await a.getKV('sentHash', '')).not.toBe(''))
  await b.start(as('B'))
  await soon(async () => expect((await b.db.partnerNotes.get('n1'))?.text).toHaveLength(2000))
  expect((await b.getKV<{ name: string }>('partnerProfile', { name: '' })).name).toHaveLength(80)
}, 25_000)

test("each phone gets the other's buddy, and later outfit changes", async () => {
  const { a, b, as } = await pairOfPhones()
  const buddyOn = async (p: typeof a) => (await p.getKV<{ buddy?: object }>('partnerProfile', {})).buddy
  await a.setKV('settings', { critter: 'biscuit', critterStyle: { hat: 'cap', face: 'glasses' }, partnerCritter: 'mochi' })
  await b.setKV('settings', { critter: 'clover', critterStyle: { color: 'mint' } })
  await a.start(as('A'))
  await b.start(as('B'))
  await soon(async () => { reconnect(); expect(await buddyOn(b)).toEqual({ kind: 'biscuit', hat: 'cap', face: 'glasses' }) })
  await soon(async () => { reconnect(); expect(await buddyOn(a)).toEqual({ kind: 'clover', color: 'mint' }) })

  await a.setKV('settings', { critter: 'pip', critterStyle: { neck: 'bell' } })
  await soon(async () => { reconnect(); expect(await buddyOn(b)).toEqual({ kind: 'pip', neck: 'bell' }) })
  expect(await b.getKV('settings', {})).toEqual({ critter: 'clover', critterStyle: { color: 'mint' } })   // own settings untouched
}, 25_000)
