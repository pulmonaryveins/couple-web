import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, newId } from '../db'

/** Shrink and re-encode. Loading through <img> handles HEIC and rotation on iPhone; re-encoding drops location data. */
export async function shrink(file: Blob, max = 1600): Promise<{ blob: Blob; width: number; height: number }> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('encode failed'))), 'image/jpeg', 0.85))
    return { blob, width: canvas.width, height: canvas.height }
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Save picked files. Returns the new photo ids and how many failed to open. */
export async function savePhotos(files: File[]) {
  const ids: string[] = []
  let failed = 0
  for (const f of files) {
    try {
      const p = await shrink(f)
      const id = newId()
      await db.photos.add({ id, ...p })
      ids.push(id)
    } catch {
      failed++
    }
  }
  return { ids, failed }
}

export const deletePhotos = (ids: string[]) => db.photos.bulkDelete(ids)

/** Object URLs for photo ids, revoked when they change or the component goes away. */
export function usePhotoUrls(ids: string[] | undefined) {
  const key = (ids ?? []).join(',')
  // Your photos first, then the partner's (ids are random UUIDs, so they never collide).
  const rows = useLiveQuery(async () => {
    if (!key) return []
    const list = key.split(',')
    const mine = await db.photos.bulkGet(list)
    const theirs = await db.partnerPhotos.bulkGet(list)
    return mine.map((p, i) => p ?? theirs[i])
  }, [key])
  const [urls, setUrls] = useState<{ id: string; url: string }[]>([])
  useEffect(() => {
    const next = (rows ?? []).flatMap((r) => (r ? [{ id: r.id, url: URL.createObjectURL(r.blob) }] : []))
    setUrls(next)
    return () => next.forEach((u) => URL.revokeObjectURL(u.url))
  }, [rows])
  return urls
}
