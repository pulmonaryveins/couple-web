import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { bump, db, newId, nowIso } from '../db'
import { deletePhotos } from '../lib/photos'
import { improveWithRules } from '../lib/improve'
import { useApp, type Route } from '../store'
import { BannerPicker, SceneCard } from '../banners'
import { Icon } from '../art'
import { bannerPhoto, type Note as NoteT } from '../types'
import { BackButton, BreakdownView, Btn, Loading, FeelingBadge, FeelingPicker, PhotoGrid, PhotoPicker, ShareToggle } from '../ui'

/** The card fits about four lines. Longer notes are also shown in full below it. */
const LONG = 45

/** Delete a note, plus its photos and story when no other note uses them. */
export async function deleteNote(n: NoteT) {
  await db.transaction('rw', db.notes, db.entries, db.photos, async () => {
    await db.notes.delete(n.id)
    const rest = await db.notes.toArray()
    await deletePhotos([...n.photoIds, bannerPhoto(n) ?? ''].filter((p) => p && !rest.some((r) => r.photoIds.includes(p))))
    if (n.entryId && !rest.some((r) => r.entryId === n.entryId)) await db.entries.delete(n.entryId)
  })
}

export function Note({ id, from }: { id: string; from: Route['name'] }) {
  const { go, say, w, paired } = useApp()
  const n = useLiveQuery(async () => (await db.notes.get(id)) ?? null, [id])
  const entry = useLiveQuery(() => (n?.entryId ? db.entries.get(n.entryId) : undefined), [n?.entryId])
  const [edit, setEdit] = useState<{ raw: string; photoIds: string[]; initial: string[] } | null>(null)
  const [picking, setPicking] = useState(false)
  const back = () => go({ name: from } as Route)

  if (!n) return <main className="screen tight"><BackButton onClick={back} />{n === null ? <p className="card">This note was deleted.</p> : <Loading label="Opening the note" />}</main>

  const patch = (p: Partial<NoteT>) => db.notes.put(bump(n, p))
  const story = entry ? (entry.useOriginal ? entry.original : entry.cleaned ?? entry.original) : undefined
  const facts = `${n.topic}, ${n.source === 'said' ? `${w.subj} said it` : 'my guess'}`

  const saveBanner = async (banner: string | undefined) => {
    const old = bannerPhoto(n)
    if (banner === n.banner) return
    await patch({ banner })
    if (old) await deletePhotos([old])
    say('Banner saved', 'ok')
  }

  const startEdit = () => setEdit({ raw: entry?.original ?? '', photoIds: n.photoIds, initial: n.photoIds })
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
    await patch({ photoIds: e.photoIds, entryId: raw ? entryId : n.entryId })
    setEdit(null)
    say('Note saved', 'ok', 'note')
  }

  return (
    <main className="screen tight">
      <BackButton onClick={back} />
      <SceneCard n={n} big>
        <header className="scene-text">
          <h1 className="scene-title">{n.text}</h1>
          <p className="small">{facts}</p>
        </header>
        <span className="scene-end"><button type="button" className="banner-edit" onClick={() => setPicking(true)}><Icon name="picture" size={18} />Banner</button></span>
      </SceneCard>
      {n.text.length > LONG && <p className="card big-text">{n.text}</p>}
      {picking && <BannerPicker n={n} meta={facts} onSave={saveBanner} onClose={() => setPicking(false)} />}
      {!edit && <PhotoGrid ids={n.photoIds} />}
      <section className="card">
      <FeelingPicker value={n.feeling} onPick={(feeling) => patch({ feeling })} />
      <ShareToggle kind="note" shared={n.shared} onChange={(shared) => { if (shared === n.shared) return; patch({ shared }); say(!paired ? (shared ? `It will show for ${w.name} after you pair.` : 'Only on this phone.') : shared ? `Shared. ${w.Name} can see it now.` : `Removed from the other phone. ${w.Name} may have already seen it.`, shared ? 'ok' : 'info') }} />
      </section>

      {!edit ? (
        <div className="stack gap18">
          {story ? (
            <section className="card">
              <h2 className="h2 sm">The story</h2>
              <p className="big-text">{story}</p>
              {entry?.breakdown && <BreakdownView b={entry.breakdown} />}
            </section>
          ) : <p className="card">You haven't written how you found this out. Add the moment and it will be broken down for you.</p>}
          {entry && story !== entry.original && (
            <section className="card" style={{ gap: 4 }}>
              <h2 className="h3">What you first wrote</h2>
              <p className="muted">{entry.original}</p>
            </section>
          )}
          {entry && entry.cleaned && entry.cleaned !== entry.original && (
            <button className="link center" onClick={() => db.entries.update(entry.id, { useOriginal: !entry.useOriginal })}>
              {entry.useOriginal ? 'Use the cleaned up version' : 'Keep my own words'}
            </button>
          )}
          <button className="btn" onClick={startEdit}>{story ? 'Edit this note' : 'Add what happened'}</button>
          <button className="btn plain" onClick={() => patch({ source: n.source === 'said' ? 'guess' : 'said' })}>
            {n.source === 'said' ? 'Mark as my guess' : `${w.Subj} confirmed it`}
          </button>
          <Btn className="link center" working="Deleting" onClick={async () => { await deleteNote(n); back(); say('Note deleted') }}>Delete note</Btn>
        </div>
      ) : (
        <div className="card pop">
          <label className="lbl">What happened?
            <textarea className="field" value={edit.raw} onChange={(e) => setEdit({ ...edit, raw: e.target.value })} />
          </label>
          <PhotoPicker ids={edit.photoIds} onChange={(photoIds) => setEdit({ ...edit, photoIds })} />
          <Btn working="Saving" onClick={saveEdit}>Improve and save</Btn>
          <button className="btn plain" onClick={cancelEdit}>Cancel</button>
        </div>
      )}
    </main>
  )
}

/** A note the partner shared: read only (rule 5). Only the fields they chose to share exist here. */
export function TheirNote({ id, from }: { id: string; from: Route['name'] }) {
  const { go, w } = useApp()
  const n = useLiveQuery(async () => (await db.partnerNotes.get(id)) ?? null, [id])
  const back = () => go({ name: from } as Route)
  if (!n) return <main className="screen tight"><BackButton onClick={back} />{n === null ? <p className="card">{w.Name} no longer shares this note.</p> : <Loading label="Opening the note" />}</main>
  return (
    <main className="screen tight">
      <BackButton onClick={back} />
      <SceneCard n={n} big>
        <header className="scene-text">
          <h1 className="scene-title">{n.text}</h1>
          <p className="small">{n.topic}, shared by {w.name}</p>
        </header>
      </SceneCard>
      {n.text.length > LONG && <p className="card big-text">{n.text}</p>}
      <PhotoGrid ids={n.photoIds} />
      <section className="card" style={{ alignItems: 'flex-start' }}>
        <FeelingBadge feeling={n.feeling} />
        <p>{w.Name} added this note. Only {w.name} can edit or delete it.</p>
      </section>
    </main>
  )
}
