// Pairing and message encryption (PLAN.md section 8). Web Crypto only; no custom cryptography.
// The relay sees mailbox ids, message sizes and times, never content.

/** Encodes in chunks: spreading a whole photo into one call overflows the stack. */
export const b64u = (b: Uint8Array) => {
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

const PREFIX = 'CN1'
export const PAIR_TTL_MS = 10 * 60 * 1000

export interface Invite { mailbox: string; secret: string; expires: number }

export function newInvite(now = Date.now()): Invite {
  return { mailbox: b64u(crypto.getRandomValues(new Uint8Array(16))), secret: b64u(crypto.getRandomValues(new Uint8Array(32))), expires: now + PAIR_TTL_MS }
}

export const inviteToQr = (i: Invite) => `${PREFIX}.${i.mailbox}.${i.secret}.${Math.floor(i.expires / 1000).toString(36)}`

/** Parse a scanned code. Throws a readable error for anything that isn't a fresh invite from this app. */
export function qrToInvite(text: string, now = Date.now()): Invite {
  const [p, mailbox, secret, exp] = text.trim().split('.')
  if (p !== PREFIX || !mailbox || !secret || !exp) throw new Error("That isn't a pairing code from this app.")
  if (unb64u(mailbox).length !== 16 || unb64u(secret).length !== 32) throw new Error("That code looks damaged. Show a new one.")
  const expires = parseInt(exp, 36) * 1000
  if (!(expires > now)) throw new Error('That code has expired. Show a new one on the other phone.')
  return { mailbox, secret, expires }
}

export interface Keys { enc: CryptoKey; token: string }

/** One encryption key and one relay access token, both derived from the shared secret with HKDF. */
export async function deriveKeys(mailbox: string, secret: string): Promise<Keys> {
  const base = await crypto.subtle.importKey('raw', unb64u(secret), 'HKDF', false, ['deriveKey', 'deriveBits'])
  const salt = unb64u(mailbox)
  const info = (s: string) => new TextEncoder().encode(`couple-notes/v1/${s}`)
  const enc = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: info('enc') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
  const token = b64u(new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info: info('relay') }, base, 256)))
  return { enc, token }
}

export async function sha256(s: string) {
  return b64u(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))))
}

/** What travels through the relay. Everything meaningful is inside ct. */
export interface Envelope { id: string; from: string; iv: string; ct: string }

const aad = (mailbox: string, from: string, id: string) => new TextEncoder().encode(`${mailbox}|${from}|${id}`)

export async function seal(keys: Keys, mailbox: string, from: string, body: unknown): Promise<Envelope> {
  const id = crypto.randomUUID()
  const iv = crypto.getRandomValues(new Uint8Array(12))   // new random nonce for every message
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(mailbox, from, id) }, keys.enc, new TextEncoder().encode(JSON.stringify(body)))
  return { id, from, iv: b64u(iv), ct: b64u(new Uint8Array(ct)) }
}

/** Decrypt, or throw if the message was changed, moved between mailboxes or relabelled. */
export async function open<T = unknown>(keys: Keys, mailbox: string, env: Envelope): Promise<T> {
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64u(env.iv), additionalData: aad(mailbox, env.from, env.id) }, keys.enc, unb64u(env.ct))
  return JSON.parse(new TextDecoder().decode(plain)) as T
}
