import { liveQuery } from 'dexie'
import { z } from 'zod'
import { db, getKV, setKV } from '../db'
import { TOPICS, type ImportantDay, type Note, type Pairing, type PlannedDate, type Profile, type SharedDate, type SharedDay, type SharedNote, type SharedProfile } from '../types'
import { b64u, sha256, unb64u } from './pairCrypto'
import { channel, getPairing, receive, removeMailbox, send, type Channel } from './pairing'

// Sync (PLAN.md section 8). Each phone sends a full snapshot of what it shares; the other phone
// replaces its partner tables with it. Photos travel once each, in their own messages.
// ponytail: whole snapshot per change; switch to per-item deltas if shared data grows past a few hundred KB.

export interface Snapshot { type: 'snap'; seq: number; profile: SharedProfile; notes: SharedNote[]; plans: SharedDate[]; days: SharedDay[] }

/** The only place shared data is built. Every field is named on purpose (rule 2): no story, source, entry, logs or follow-ups. */
export function toSnapshot(notes: Note[], plans: PlannedDate[], days: ImportantDay[], profile: Profile): Omit<Snapshot, 'type' | 'seq'> {
  return {
    profile: { name: profile.name, status: profile.status || undefined, photoId: profile.photoId },
    notes: notes.filter((n) => n.shared).map((n) => ({ id: n.id, rev: n.rev, text: n.text, feeling: n.feeling, topic: n.topic, happenedOn: n.happenedOn, happenedAt: n.happenedAt, photoIds: n.photoIds, updatedAt: n.updatedAt })),
    plans: plans.filter((p) => p.shared).map((p) => ({ id: p.id, rev: p.rev, title: p.title, date: p.date, time: p.time, photoIds: p.photoIds, updatedAt: p.updatedAt })),
    days: days.filter((d) => d.shared).map((d) => ({ id: d.id, rev: d.rev, title: d.title, month: d.month, day: d.day, photoIds: d.photoIds, updatedAt: d.updatedAt })),
  }
}

export const photoIdsOf = (s: Omit<Snapshot, 'type' | 'seq'>) =>
  [...new Set([s.profile.photoId, ...s.notes.flatMap((n) => n.photoIds), ...s.plans.flatMap((p) => p.photoIds), ...s.days.flatMap((d) => d.photoIds)].filter((x): x is string => !!x))]

// Incoming data is checked field by field; anything extra is refused.
const str = (max: number) => z.string().max(max)
const opt = (max: number) => str(max).optional()
const ids = z.array(str(64)).max(20)
const base = { id: str(64), rev: z.number().int(), updatedAt: str(40), photoIds: ids }
const Snap = z.object({
  type: z.literal('snap'),
  seq: z.number(),
  profile: z.object({ name: str(80), status: opt(80), photoId: opt(64) }).strict(),
  notes: z.array(z.object({ ...base, text: str(2000), feeling: z.enum(['love', 'like', 'dislike', 'no']), topic: z.enum(TOPICS), happenedOn: opt(10), happenedAt: opt(5) }).strict()).max(5000),
  plans: z.array(z.object({ ...base, title: str(200), date: str(10), time: opt(5) }).strict()).max(5000),
  days: z.array(z.object({ ...base, title: str(200), month: z.number().int().min(1).max(12), day: z.number().int().min(1).max(31) }).strict()).max(1000),
}).strict()
const PhotoMsg = z.object({ type: z.literal('photo'), id: str(64), data: str(1_000_000), width: z.number(), height: z.number() }).strict()
const Unpair = z.object({ type: z.literal('unpair') }).strict()

export function parseIncoming(msg: unknown) {
  const t = (msg as { type?: string })?.type
  if (t === 'snap') return Snap.parse(msg)
  if (t === 'photo') return PhotoMsg.parse(msg)
  if (t === 'unpair') return Unpair.parse(msg)
  return null   // hello and unknown types are ignored
}

/** Apply one message. Writes only partner tables and partner keys (rule 4). Returns true for unpair. */
export async function apply(raw: unknown): Promise<boolean> {
  let msg
  try { msg = parseIncoming(raw) } catch { return false }   // malformed: drop
  if (!msg) return false
  if (msg.type === 'unpair') return true
  if (msg.type === 'photo') {
    const blob = new Blob([unb64u(msg.data)], { type: 'image/jpeg' })
    await db.partnerPhotos.put({ id: msg.id, blob, width: msg.width, height: msg.height })
    return false
  }
  if (msg.seq <= (await getKV('partnerSeq', 0))) return false   // older than what we have
  const keep = new Set(photoIdsOf(msg))
  await db.transaction('rw', [db.partnerNotes, db.partnerPlans, db.partnerDays, db.partnerPhotos, db.kv], async () => {
    await Promise.all([db.partnerNotes.clear(), db.partnerPlans.clear(), db.partnerDays.clear()])
    await db.partnerNotes.bulkPut(msg.notes)
    await db.partnerPlans.bulkPut(msg.plans)
    await db.partnerDays.bulkPut(msg.days)
    await db.partnerPhotos.where('id').noneOf([...keep]).delete()   // unshared photos go too
    await setKV('partnerProfile', msg.profile)
    await setKV('partnerSeq', msg.seq)
  })
  return false
}

/** Drop everything that came from the partner, and the pairing itself. Your own items stay. */
export async function forget() {
  await db.transaction('rw', [db.partnerNotes, db.partnerPlans, db.partnerDays, db.partnerPhotos, db.kv], async () => {
    await Promise.all([db.partnerNotes.clear(), db.partnerPlans.clear(), db.partnerDays.clear(), db.partnerPhotos.clear()])
    await db.kv.bulkDelete(['pairing', 'partnerProfile', 'partnerSeq', 'sentHash', 'sentPhotos', 'sentSeq'])
  })
}

/** Unpair from this phone: tell the other phone, then forget. */
export async function unpair() {
  const p = await getPairing()
  if (p) {
    const c = await channel(p.mailbox, p.secret, p.role)
    await send(c, { type: 'unpair' }).catch(() => {})   // offline: the other phone finds out when the mailbox expires
  }
  await forget()
}

async function sendChanges(c: Channel, snap: Omit<Snapshot, 'type' | 'seq'>) {
  const hash = await sha256(JSON.stringify(snap))
  if (hash === (await getKV('sentHash', ''))) return
  // Photos first, so they're there when the snapshot that names them arrives.
  const sent = new Set(await getKV<string[]>('sentPhotos', []))
  const want = photoIdsOf(snap)
  for (const id of want) {
    if (sent.has(id)) continue
    const p = await db.photos.get(id)
    // ponytail: photos over 800 KB don't fit one relay message and are skipped; chunk them if that shows up.
    if (!p || p.blob.size > 800_000) continue
    await send(c, { type: 'photo', id, data: b64u(new Uint8Array(await p.blob.arrayBuffer())), width: p.width, height: p.height })
    sent.add(id)
    await setKV('sentPhotos', [...sent])
  }
  const seq = Math.max(Date.now(), (await getKV('sentSeq', 0)) + 1)
  await send(c, { type: 'snap', seq, ...snap } satisfies Snapshot)
  await setKV('sentSeq', seq)
  await setKV('sentHash', hash)
  await setKV('sentPhotos', want.filter((id) => sent.has(id)))   // a re-shared photo is sent again
}

const POLL_MS = 15_000

/** Run while paired: send when shared items change, fetch on open, focus, reconnect and every 15 s. */
export function startSync(p: Pairing, onUnpaired: () => void) {
  let stopped = false
  let c: Channel | undefined
  let busy = Promise.resolve()
  const queue = (job: (c: Channel) => Promise<unknown>) => {
    busy = busy.then(async () => {
      if (stopped || !(await getPairing())) return   // unpaired meanwhile: send nothing more
      c ??= await channel(p.mailbox, p.secret, p.role)
      try { await job(c) } catch (e) {
        if ((e as { status?: number }).status === 404) { await forget(); onUnpaired() }   // mailbox removed by the other phone
      }
    })
  }

  const pull = () => {
    if (!navigator.onLine || document.visibilityState !== 'visible') return
    queue(async (c) => {
      let gone = false
      await receive(c, async (m) => { if (await apply(m)) gone = true })
      if (gone) { await removeMailbox(c); await forget(); onUnpaired() }
    })
  }
  let debounce: number | undefined
  const sub = liveQuery(async () => toSnapshot(await db.notes.toArray(), await db.plans.toArray(), await db.days.toArray(), await getKV<Profile>('profile', { name: '' })))
    .subscribe((snap) => { clearTimeout(debounce); debounce = window.setTimeout(() => queue((c) => sendChanges(c, snap)), 1500) })

  const onVis = () => pull()
  document.addEventListener('visibilitychange', onVis)
  window.addEventListener('online', onVis)
  const timer = window.setInterval(pull, POLL_MS)
  pull()

  return () => {
    stopped = true
    sub.unsubscribe()
    clearTimeout(debounce)
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onVis)
    window.removeEventListener('online', onVis)
  }
}
