import { z } from 'zod'
import { db, DATA_TABLES, getKV, setKV } from '../db'
import type { Profile, Settings } from '../types'

// Backup file (PLAN.md section 8): own items, photos, profile and settings, encrypted with a password.
// Never the pairing secret or the partner's items. The AI access code is left out too.
const FORMAT = 1
const ITERATIONS = 600_000

const b64 = (bytes: Uint8Array) => {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

async function keyFrom(password: string, salt: Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

export async function encryptJson(data: unknown, password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const plain = new TextEncoder().encode(JSON.stringify(data))
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFrom(password, salt), plain))
  return JSON.stringify({ app: 'couple-notes', format: FORMAT, kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: ITERATIONS, salt: b64(salt) }, iv: b64(iv), data: b64(cipher) })
}

const Envelope = z.object({ app: z.literal('couple-notes'), format: z.number().int().min(1).max(FORMAT), kdf: z.object({ salt: z.string() }), iv: z.string(), data: z.string() })

export async function decryptJson(file: string, password: string): Promise<unknown> {
  let env
  try { env = Envelope.parse(JSON.parse(file)) } catch { throw new Error("This isn't a backup from this app.") }
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(env.iv) }, await keyFrom(password, unb64(env.kdf.salt)), unb64(env.data))
    return JSON.parse(new TextDecoder().decode(plain))
  } catch {
    throw new Error('Wrong password, or the file is damaged.')
  }
}

const Contents = z.object({
  format: z.number(),
  profile: z.object({ name: z.string() }).passthrough(),
  settings: z.object({}).passthrough(),
  quiz: z.number().optional(),
  notes: z.array(z.object({ id: z.string(), text: z.string() }).passthrough()),
  entries: z.array(z.object({ id: z.string() }).passthrough()),
  plans: z.array(z.object({ id: z.string() }).passthrough()),
  days: z.array(z.object({ id: z.string() }).passthrough()),
  logs: z.array(z.object({ id: z.string() }).passthrough()),
  follow: z.array(z.object({ id: z.string() }).passthrough()),
  photos: z.array(z.object({ id: z.string(), width: z.number(), height: z.number(), type: z.string(), data: z.string() })),
})

export async function makeBackup(password: string): Promise<File> {
  const settings = await getKV<Partial<Settings>>('settings', {})
  const { aiAccessCode: _skip, ...safeSettings } = settings
  const photos = await Promise.all((await db.photos.toArray()).map(async (p) => ({
    id: p.id, width: p.width, height: p.height, type: p.blob.type || 'image/jpeg', data: b64(new Uint8Array(await p.blob.arrayBuffer())),
  })))
  const data = {
    format: FORMAT, exportedAt: new Date().toISOString(),
    profile: await getKV<Profile>('profile', { name: '' }), settings: safeSettings, quiz: await getKV('quiz', 0),
    notes: await db.notes.toArray(), entries: await db.entries.toArray(), plans: await db.plans.toArray(),
    days: await db.days.toArray(), logs: await db.logs.toArray(), follow: await db.follow.toArray(), photos,
  }
  const stampDay = new Date().toISOString().slice(0, 10)
  return new File([await encryptJson(data, password)], `couple-notes-backup-${stampDay}.json`, { type: 'application/json' })
}

/** Replace everything on this phone with the backup. Checks the whole file before touching anything. */
export async function restoreBackup(file: File, password: string) {
  const raw = await decryptJson(await file.text(), password)
  const parsed = Contents.safeParse(raw)
  if (!parsed.success) throw new Error('The backup is incomplete or from a newer version of the app.')
  const d = parsed.data
  const current = await getKV<Partial<Settings>>('settings', {})
  await db.transaction('rw', [...DATA_TABLES.map((t) => db[t]), db.kv], async () => {
    await Promise.all(DATA_TABLES.map((t) => db[t].clear()))
    await db.notes.bulkAdd(d.notes as never[])
    await db.entries.bulkAdd(d.entries as never[])
    await db.plans.bulkAdd(d.plans as never[])
    await db.days.bulkAdd(d.days as never[])
    await db.logs.bulkAdd(d.logs as never[])
    await db.follow.bulkAdd(d.follow as never[])
    await db.photos.bulkAdd(d.photos.map((p) => ({ id: p.id, width: p.width, height: p.height, blob: new Blob([unb64(p.data)], { type: p.type }) })))
    await setKV('profile', d.profile)
    await setKV('settings', { ...d.settings, aiAccessCode: current.aiAccessCode })
    await setKV('quiz', d.quiz ?? 0)
    await setKV('onboarded', true)
  })
  return d.notes.length
}

export async function eraseAll() {
  await db.transaction('rw', [...DATA_TABLES.map((t) => db[t]), db.kv], async () => {
    await Promise.all(DATA_TABLES.map((t) => db[t].clear()))
    await setKV('quiz', 0)
  })
}

/** Save a file: share sheet on iPhone (Save to Files), else a download. */
export async function saveFile(file: File) {
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true } catch { return false }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
  return true
}
