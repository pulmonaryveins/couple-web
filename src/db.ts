import Dexie, { type EntityTable } from 'dexie'
import type { DateLog, Entry, FollowUp, ImportantDay, Note, Photo, PlannedDate, SharedDate, SharedDay, SharedNote } from './types'

interface KV { key: string; value: unknown }

export const db = new Dexie('couple-notes') as Dexie & {
  notes: EntityTable<Note, 'id'>
  entries: EntityTable<Entry, 'id'>
  plans: EntityTable<PlannedDate, 'id'>
  days: EntityTable<ImportantDay, 'id'>
  logs: EntityTable<DateLog, 'id'>
  follow: EntityTable<FollowUp, 'id'>
  photos: EntityTable<Photo, 'id'>
  kv: EntityTable<KV, 'key'>
  partnerNotes: EntityTable<SharedNote, 'id'>
  partnerPlans: EntityTable<SharedDate, 'id'>
  partnerDays: EntityTable<SharedDay, 'id'>
  partnerPhotos: EntityTable<Photo, 'id'>
}

// Every schema change adds a new version with a migration. Never edit a released version.
db.version(1).stores({
  notes: 'id, feeling, topic, createdAt',
  entries: 'id',
  plans: 'id, date',
  days: 'id',
  logs: 'id, date',
  follow: 'id, createdAt',
  photos: 'id',
  kv: 'key',
})

// v2: the partner's shared items, kept apart so incoming data can never touch your own (rule 4).
db.version(2).stores({
  partnerNotes: 'id',
  partnerPlans: 'id, date',
  partnerDays: 'id',
  partnerPhotos: 'id',
})

export const PARTNER_TABLES = ['partnerNotes', 'partnerPlans', 'partnerDays', 'partnerPhotos'] as const

export const DATA_TABLES = ['notes', 'entries', 'plans', 'days', 'logs', 'follow', 'photos'] as const

export const getKV = async <T,>(key: string, fallback: T): Promise<T> =>
  ((await db.kv.get(key))?.value as T | undefined) ?? fallback
export const setKV = (key: string, value: unknown) => db.kv.put({ key, value })

export const newId = () => crypto.randomUUID()
export const nowIso = () => new Date().toISOString()
export const stamp = () => { const t = nowIso(); return { rev: 1, createdAt: t, updatedAt: t } }
/** Use for every edit of an Owned item, so sync can order changes by rev. */
export const bump = <T extends { rev: number }>(item: T, patch: Partial<T>): T =>
  ({ ...item, ...patch, rev: item.rev + 1, updatedAt: nowIso() })
