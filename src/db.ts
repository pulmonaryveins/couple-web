import Dexie, { type EntityTable } from 'dexie'

// Milestone 0 test data only. The real data model (PLAN.md section 7) replaces this.
export interface KV { key: string; value: unknown }
export interface Photo { id: string; blob: Blob; width: number; height: number; createdAt: string }

export const db = new Dexie('probe') as Dexie & {
  kv: EntityTable<KV, 'key'>
  photos: EntityTable<Photo, 'id'>
}

db.version(1).stores({ kv: 'key', photos: 'id, createdAt' })

export const getKV = async <T,>(key: string, fallback: T): Promise<T> =>
  ((await db.kv.get(key))?.value as T | undefined) ?? fallback

export const setKV = (key: string, value: unknown) => db.kv.put({ key, value })
