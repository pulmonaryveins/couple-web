import { createHash, timingSafeEqual } from 'node:crypto'
import { Redis } from '@upstash/redis'
import { z } from 'zod'

// Encrypted message relay (PLAN.md section 8). Stores only opaque envelopes, deletes them once
// the other phone confirms, and expires anything unclaimed. It can't read any content.
//
// mb:<id>      { tokenHash, joined }       the mailbox; created by phone A, joined once by phone B
// q:<id>:A|B   list of envelopes           messages waiting for phone A or B

const PAIR_SECONDS = 10 * 60
const MAILBOX_SECONDS = 180 * 24 * 3600   // refreshed on every use
const QUEUE_SECONDS = 30 * 24 * 3600      // unclaimed messages expire after 30 days
const MAX_ENVELOPE = 1_500_000
const MAX_FETCH = 4_000_000               // Vercel refuses responses over about 4.5 MB
const MAX_COUNT = 50
const FETCH_STEP = 4                      // read a few at a time, so one Redis reply stays small too

export interface Store {
  get<T>(key: string): Promise<T | null>
  set(key: string, value: unknown, opts: { ex: number; nx?: boolean }): Promise<unknown>
  expire(key: string, seconds: number): Promise<unknown>
  rpush(key: string, value: unknown): Promise<unknown>
  lrange<T>(key: string, start: number, stop: number): Promise<T[]>
  ltrim(key: string, start: number, stop: number): Promise<unknown>
  del(...keys: string[]): Promise<unknown>
}

const Id = z.string().regex(/^[A-Za-z0-9_-]{22}$/)          // 16 bytes, base64url
const Token = z.string().regex(/^[A-Za-z0-9_-]{43}$/)       // 32 bytes, base64url
const Role = z.enum(['A', 'B'])
const Envelope = z.object({ id: z.string().max(64), from: z.string().max(64), iv: z.string().max(32), ct: z.string().max(MAX_ENVELOPE) }).strict()

const Body = z.discriminatedUnion('op', [
  z.object({ op: z.literal('create'), mailbox: Id, tokenHash: Token }),
  z.object({ op: z.literal('join'), mailbox: Id, token: Token }),
  z.object({ op: z.literal('send'), mailbox: Id, token: Token, to: Role, envelope: Envelope }),
  z.object({ op: z.literal('fetch'), mailbox: Id, token: Token, me: Role }),
  z.object({ op: z.literal('ack'), mailbox: Id, token: Token, me: Role, count: z.number().int().min(1).max(MAX_COUNT) }),
  z.object({ op: z.literal('remove'), mailbox: Id, token: Token }),
])

interface Mailbox { tokenHash: string; joined: boolean }
const hash = (token: string) => createHash('sha256').update(token).digest('base64url')
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))
const res = (body: unknown, status = 200) => Response.json(body, { status })

export async function handle(raw: unknown, db: Store): Promise<Response> {
  const parsed = Body.safeParse(raw)
  if (!parsed.success) return res({ error: 'Bad request' }, 400)
  const b = parsed.data
  const mb = `mb:${b.mailbox}`

  if (b.op === 'create') {
    const ok = await db.set(mb, { tokenHash: b.tokenHash, joined: false } satisfies Mailbox, { ex: PAIR_SECONDS, nx: true })
    return ok ? res({ ok: true }) : res({ error: 'Mailbox exists' }, 409)
  }

  const rec = await db.get<Mailbox>(mb)
  if (!rec || !same(rec.tokenHash, hash(b.token))) return res({ error: 'Unknown mailbox' }, 404)

  if (b.op === 'join') {
    if (rec.joined) return res({ error: 'This code was already used. Show a new one.' }, 409)
    await db.set(mb, { ...rec, joined: true }, { ex: MAILBOX_SECONDS })
    return res({ ok: true })
  }
  if (!rec.joined) return res({ error: 'Not paired yet' }, 409)
  await db.expire(mb, MAILBOX_SECONDS)

  if (b.op === 'send') {
    const q = `q:${b.mailbox}:${b.to}`
    await db.rpush(q, b.envelope)
    await db.expire(q, QUEUE_SECONDS)
    return res({ ok: true })
  }
  if (b.op === 'fetch') return res({ envelopes: await nextBatch(db, `q:${b.mailbox}:${b.me}`) })
  if (b.op === 'ack') {
    await db.ltrim(`q:${b.mailbox}:${b.me}`, b.count, -1)
    return res({ ok: true })
  }
  await db.del(mb, `q:${b.mailbox}:A`, `q:${b.mailbox}:B`)   // remove: unpair
  return res({ ok: true })
}

/** The oldest waiting messages that fit in one response. The phone confirms them, then asks for the rest. */
async function nextBatch(db: Store, q: string) {
  const batch: z.infer<typeof Envelope>[] = []
  let size = 0
  while (batch.length < MAX_COUNT) {
    const start = batch.length
    const want = Math.min(FETCH_STEP, MAX_COUNT - start)
    const some = await db.lrange<z.infer<typeof Envelope>>(q, start, start + want - 1)
    for (const e of some) {
      size += JSON.stringify(e).length + 1
      if (batch.length && size > MAX_FETCH) return batch
      batch.push(e)
    }
    if (some.length < want) break
  }
  return batch
}

let redis: Redis | undefined

export default {
  async fetch(request: Request) {
    if (request.method !== 'POST') return res({ error: 'POST only' }, 405)
    if (Number(request.headers.get('content-length') ?? 0) > MAX_ENVELOPE + 4096) return res({ error: 'Too large' }, 413)
    redis ??= Redis.fromEnv()   // KV_REST_API_URL / KV_REST_API_TOKEN from the Vercel marketplace integration
    return handle(await request.json().catch(() => null), redis as unknown as Store)
  },
}
