import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { bump, db, newId, nowIso } from '../db'
import { nowTime, today, whenText } from '../lib/dates'
import { deletePhotos } from '../lib/photos'
import { improveWithRules } from '../lib/improve'
import { useApp, type Route } from '../store'
import type { Note as NoteT } from '../types'
import { BreakdownView, FeelingBadge, FeelingPicker, PhotoGrid, PhotoPicker, ShareToggle } from '../ui'

/** Delete a note, plus its photos and story when no other note uses them. */
export async function deleteNote(n: NoteT) {
  await db.transaction('rw', db.notes, db.entries, db.photos, async () => {
    await db.notes.delete(n.id)
    const rest = await db.notes.toArray()
    await deletePhotos(n.photoIds.filter((p) => !rest.some((r) => r.photoIds.includes(p))))
    if (n.entryId && !rest.some((r) => r.entryId === n.entryId)) await db.entries.delete(n.entryId)
  })
}

export function Note({ id, from }: { id: string; from: Route['name'] }) {
  const { go, say, w, paired } = useApp()
  const n = useLiveQuery(() => db.notes.get(id), [id])
  const entry = useLiveQuery(() => (n?.entryId ? db.entries.get(n.entryId) : undefined), [n?.entryId])
  const [edit, setEdit] = useState<{ raw: string; date: string; time: string; photoIds: string[]; initial: string[] } | null>(null)
  const back = () => go({ name: from } as Route)

  if (!n) return <main className="screen tight"><button className="back" onClick={back}>Back</button></main>

  const patch = (p: Partial<NoteT>) => db.notes.put(bump(n, p))
  const story = entry ? (entry.useOriginal ? entry.original : entry.cleaned ?? entry.original) : undefined
  const facts = `${n.topic}, ${n.source === 'said' ? `${w.subj} said it` : 'my guess'}`

  const startEdit = () => setEdit({ raw: entry?.original ?? '', date: n.happenedOn ?? today(), time: n.happenedOn ? n.happenedAt ?? '' : nowTime(), photoIds: n.photoIds, initial: n.photoIds })
  const cancelEdit = async () => { await deletePhotos(edit!.photoIds.filter((p) => !edit!.initial.includes(p))); setEdit(null) }
  const saveEdit = async () => {
    const e = edit!
    const raw = e.raw.trim()
    const entryId = n.entryId ?? newId()
    if (raw) {
      const r = improveWithRules(raw)
      await db.entries.put({ id: entryId, original: raw, cleaned: r.cleaned, useOriginal: entry?.useOriginal ?? false, breakdown: r.breakdown, aiState: 'none', createdAt: entry?.createdAt ?? nowIso() })
    }
    await deletePhotos(e.initial.filter((p) => !e.photoIds.includes(p)))
    await patch({ happenedOn: e.date || undefined, happenedAt: e.time || undefined, photoIds: e.photoIds, entryId: raw ? entryId : n.entryId })
    setEdit(null)
    say('Note saved')
  }

  return (
    <main className="screen tight">
      <button className="back" onClick={back}>Back</button>
      <header>
        <h1 className="h1" style={{ fontSize: 32, lineHeight: 1.1 }}>{n.text}</h1>
        <p className="muted" style={{ marginTop: 8 }}>{facts}</p>
        <p className="muted" style={{ marginTop: 2 }}>{n.happenedOn ? whenText(n.happenedOn, n.happenedAt) : 'No date added'}</p>
      </header>
      {!edit && <PhotoGrid ids={n.photoIds} />}
      <FeelingPicker value={n.feeling} onPick={(feeling) => patch({ feeling })} white />
      <ShareToggle kind="note" shared={n.shared} onChange={(shared) => { if (shared === n.shared) return; patch({ shared }); say(!paired ? (shared ? `It will show for ${w.name} after you pair.` : 'Only on this phone.') : shared ? `Shared. ${w.Name} can see it now.` : `Removed from the other phone. ${w.Name} may have already seen it.`) }} />

      {!edit ? (
        <div className="stack gap14">
          {story ? (
            <section className="card">
              <h2 className="h2 sm">The story</h2>
              <p style={{ fontSize: 17 }}>{story}</p>
              {entry?.breakdown && <BreakdownView b={entry.breakdown} />}
            </section>
          ) : <p className="muted">You haven't written how you found this out. Add the moment and it will be broken down for you.</p>}
          {entry && story !== entry.original && (
            <section className="stack" style={{ padding: '0 18px', gap: 4 }}>
              <h2 className="h3">What you first wrote</h2>
              <p className="muted">{entry.original}</p>
            </section>
          )}
          {entry && entry.cleaned && entry.cleaned !== entry.original && (
            <button className="link center" onClick={() => db.entries.update(entry.id, { useOriginal: !entry.useOriginal })}>
              {entry.useOriginal ? 'Use the cleaned up version' : 'Keep my own words'}
            </button>
          )}
          <button className="btn md" onClick={startEdit}>{story ? 'Edit this note' : 'Add what happened'}</button>
          <button className="btn md outline" onClick={() => patch({ source: n.source === 'said' ? 'guess' : 'said' })}>
            {n.source === 'said' ? 'Mark as my guess' : `${w.Subj} confirmed it`}
          </button>
          <button className="link center" onClick={async () => { await deleteNote(n); back(); say('Note deleted') }}>Delete note</button>
        </div>
      ) : (
        <div className="stack gap14">
          <label className="lbl">What happened?
            <textarea className="field" style={{ height: 150, fontSize: 17 }} value={edit.raw} onChange={(e) => setEdit({ ...edit, raw: e.target.value })} />
          </label>
          <div className="grid2">
            <label className="lbl">Date<input className="field" type="date" value={edit.date} onChange={(e) => setEdit({ ...edit, date: e.target.value })} /></label>
            <label className="lbl">Time<input className="field" type="time" value={edit.time} onChange={(e) => setEdit({ ...edit, time: e.target.value })} /></label>
          </div>
          <PhotoPicker ids={edit.photoIds} onChange={(photoIds) => setEdit({ ...edit, photoIds })} />
          <button className="btn md" onClick={saveEdit}>Improve and save</button>
          <button className="btn md outline" onClick={cancelEdit}>Cancel</button>
        </div>
      )}
    </main>
  )
}

/** A note the partner shared: read only (rule 5). Only the fields they chose to share exist here. */
export function TheirNote({ id, from }: { id: string; from: Route['name'] }) {
  const { go, w } = useApp()
  const n = useLiveQuery(() => db.partnerNotes.get(id), [id])
  const back = () => go({ name: from } as Route)
  if (!n) return <main className="screen tight"><button className="back" onClick={back}>Back</button><p className="muted">{w.Name} no longer shares this note.</p></main>
  return (
    <main className="screen tight">
      <button className="back" onClick={back}>Back</button>
      <header>
        <h1 className="h1" style={{ fontSize: 32, lineHeight: 1.1 }}>{n.text}</h1>
        <p className="muted" style={{ marginTop: 8 }}>{n.topic}, shared by {w.name}</p>
        <p className="muted" style={{ marginTop: 2 }}>{n.happenedOn ? whenText(n.happenedOn, n.happenedAt) : 'No date added'}</p>
      </header>
      <PhotoGrid ids={n.photoIds} />
      <section className="card" style={{ alignItems: 'flex-start', gap: 10 }}>
        <FeelingBadge feeling={n.feeling} />
        <p>{w.Name} added this note. Only {w.name} can edit or delete it.</p>
      </section>
    </main>
  )
}
