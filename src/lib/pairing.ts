import { getKV, setKV } from '../db'
import type { Pairing, Pal } from '../types'
import { b64u, deriveKeys, open, seal, sha256, type Envelope, type Keys } from './pairCrypto'

// Talks to api/relay.ts. Every body the relay holds is sealed with the pairing key first.

export async function relay<T = { ok: true }>(body: object): Promise<T> {
  let r: Response
  try {
    r = await fetch('/api/relay', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  } catch {
    throw new Error("Can't reach the internet. Check the connection and try again.")
  }
  const data = await r.json().catch(() => ({}))
  if (!r.ok) throw Object.assign(new Error(data.error ?? `Relay error ${r.status}`), { status: r.status })
  return data as T
}

export const getPairing = () => getKV<Pairing | null>('pairing', null)
export const savePairing = (p: Pairing | null) => setKV('pairing', p)
export const newDeviceId = () => b64u(crypto.getRandomValues(new Uint8Array(12)))

/** The hello each phone sends during pairing: the name and buddy its owner chose. */
export interface Hello { type: 'hello'; name: string; deviceId: string; buddy?: Pal }

export interface Channel { mailbox: string; me: 'A' | 'B'; keys: Keys }

export async function channel(mailbox: string, secret: string, me: 'A' | 'B'): Promise<Channel> {
  return { mailbox, me, keys: await deriveKeys(mailbox, secret) }
}

const other = (me: 'A' | 'B') => (me === 'A' ? 'B' : 'A')

export async function createMailbox(c: Channel) {
  await relay({ op: 'create', mailbox: c.mailbox, tokenHash: await sha256(c.keys.token) })
}
export const joinMailbox = (c: Channel) => relay({ op: 'join', mailbox: c.mailbox, token: c.keys.token })

export async function send(c: Channel, body: unknown) {
  await relay({ op: 'send', mailbox: c.mailbox, token: c.keys.token, to: other(c.me), envelope: await seal(c.keys, c.mailbox, c.me, body) })
}

/** Fetch and decrypt what's waiting, hand each message to apply, then confirm so the relay deletes them.
 *  Messages that fail to decrypt are dropped, never applied. If apply throws, nothing is confirmed. */
export async function receive<T = unknown>(c: Channel, apply: (msg: T) => unknown): Promise<number> {
  const { envelopes } = await relay<{ envelopes: Envelope[] }>({ op: 'fetch', mailbox: c.mailbox, token: c.keys.token, me: c.me })
  if (!envelopes.length) return 0
  for (const e of envelopes) {
    if (e.from !== other(c.me)) continue
    let msg: T
    try { msg = await open<T>(c.keys, c.mailbox, e) } catch { continue }   // tampered or foreign
    await apply(msg)
  }
  await relay({ op: 'ack', mailbox: c.mailbox, token: c.keys.token, me: c.me, count: envelopes.length })
  return envelopes.length
}

export const removeMailbox = (c: Channel) => relay({ op: 'remove', mailbox: c.mailbox, token: c.keys.token }).catch(() => {})
