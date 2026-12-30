import { useEffect, useState } from 'react'
import { db, newId, nowIso, stamp } from '../db'
import { improve, type Improved } from '../lib/improve'
import { deletePhotos } from '../lib/photos'
import { FEEL, type Learned } from '../lib/rules'
import { SelectField } from '../pickers'
import { useApp } from '../store'
import { TOPICS, type Source } from '../types'
import { Icon } from '../art'
import { BreakdownView, Btn, FeelingPicker, Loading, PhotoGrid, PhotoPicker, ShareToggle } from '../ui'

const TOPIC_OPTIONS = TOPICS.map((t) => [t, t] as const)

type Pending = Learned & { shared: boolean }
interface Draft { draft: string; photoIds: string[]; review: (Improved & { raw: string; own: boolean }) | null; pending: Pending[] | null }

// Kept between tab switches, like the prototype. ponytail: lost if the app is closed mid-draft; persist to kv if that bites.
let kept: Draft | null = null
const fresh = (): Draft => ({ draft: '', photoIds: [], review: null, pending: null })

export function Add({ prefill }: { prefill?: string }) {
  const { go, say, w, settings } = useApp()
  const [d, setD] = useState<Draft>(() => (prefill !== undefined ? { ...fresh(), draft: prefill } : kept ?? fresh()))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [editing, setEditing] = useState<number | null>(null)   // which found note is open
  const [unfinished, setUnfinished] = useState(prefill === undefined && !!kept)
  const example = `we went to a small resto and ${w.subj} loved the ramen, but ${w.subj} got annoyed cuz i was 20 mins late`
  // Only your own words or photos are worth keeping: not the example, or a starter line nobody finished.
  useEffect(() => { kept = d.photoIds.length || (d.draft.trim() && d.draft !== example && d.draft !== prefill) ? d : null }, [d])
  const startNew = () => { deletePhotos(d.photoIds); setD(fresh()); setUnfinished(false); setEditing(null); setError(false) }
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }))

  const run = async () => {
    const raw = d.draft.trim()
    if (!raw) return setError(true)
    setEditing(null)
    setBusy(true)
    const r = await improve(raw, settings)
    setBusy(false)
    if (r.aiError) say(`AI unavailable (${r.aiError}). Used basic clean-up.`, 'bad')
    set({ review: { ...r, raw, own: !r.usedAi && !settings.aiEnabled }, pending: r.notes.map((n) => ({ ...n, shared: settings.defaultNoteShared })) })
  }

  const edit = (i: number, p: Partial<Pending>) => set({ pending: d.pending!.map((x, j) => (j === i ? { ...x, ...p } : x)) })

  const save = async () => {
    const rv = d.review!
    const list = d.pending!.filter((p) => p.text.trim())
    const entryId = newId()
    await db.transaction('rw', db.entries, db.notes, async () => {
      await db.entries.add({ id: entryId, original: rv.raw, cleaned: rv.cleaned, useOriginal: rv.own, breakdown: rv.breakdown, aiState: rv.usedAi ? 'ready' : 'none', createdAt: nowIso() })
      await db.notes.bulkAdd(list.map((p) => ({
        id: newId(), ...stamp(), text: p.text.trim(), feeling: p.feeling, topic: p.topic, source: p.source, shared: p.shared,
        entryId, photoIds: d.photoIds,
      })))
    })
    kept = null
    say(list.length === 1 ? '1 note saved' : `${list.length} notes saved`, 'ok', 'note')
    go({ name: 'notes' })
  }

  const rv = d.review
  const pending = d.pending
  return (
    <main className="screen tight">
      <h1 className="h1">What did you learn?</h1>
      {unfinished && !busy && (
        <div className="card" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: '8px 18px' }}>
          <span>You didn't save this one yet.</span>
          <button type="button" className="link" onClick={startNew}>Start a new one</button>
        </div>
      )}
      {busy ? (
        <div className="card pop"><Loading label={settings.aiEnabled ? 'Reading your note' : 'Tidying your note'} now /><p className="small muted" style={{ textAlign: 'center' }}>Your words are safe. This can take a few seconds.</p></div>
      ) : !pending || !rv ? (
        <div className="card">
          <label htmlFor="learned">
            Write it however it comes out. {settings.aiEnabled ? 'AI' : 'The app'} cleans it up and breaks it down, and you check it before it saves.
          </label>
          <textarea id="learned" className="field" value={d.draft} onChange={(e) => { set({ draft: e.target.value }); setError(false) }}
            placeholder={`${w.subj} got annoyed cuz i was late, but ${w.subj} loved the ramen`} />
          <PhotoPicker ids={d.photoIds} onChange={(photoIds) => set({ photoIds })} />
          <button className="btn" onClick={run}><Icon name="sparkle" />Improve my note</button>
          <button className="link center" onClick={() => { set({ draft: example }); setError(false) }}>Try an example</button>
          {error && <p role="alert" className="alert">Write something about {w.obj} first.</p>}
        </div>
      ) : (
        <div className="stack gap18 pop">
          <section className="card">
            <h2 className="h2 sm">{rv.own ? 'Your words' : rv.usedAi ? 'Cleaned up by AI' : 'Cleaned up'}</h2>
            <p className="big-text">{rv.own ? rv.raw : rv.cleaned}</p>
            <PhotoGrid ids={d.photoIds} />
            <button className="link" onClick={() => set({ review: { ...rv, own: !rv.own } })}>{rv.own ? 'Use the cleaned up version' : 'Keep my own words'}</button>
            <BreakdownView b={rv.breakdown} />
          </section>
          <div className="stack gap6" style={{ marginTop: 8 }}>
            <h2 className="h2">{pending.length === 1 ? `1 note about ${w.obj}, ready to save` : `${pending.length} notes about ${w.obj}, ready to save`}</h2>
            <p className="small on-bg">{pending.length === 1 ? 'Picked out from what you wrote. Tap it to change it.' : `You wrote about ${pending.length} things, so each one gets its own note. Tap ✕ to leave one out.`}</p>
          </div>
          <div className="card found divided">
            {pending.map((p, i) => (
              <div key={i}>
                <div className="found-row">
                  <button type="button" className="found-open" aria-expanded={editing === i} onClick={() => setEditing(editing === i ? null : i)}>
                    <Icon name={p.feeling} size={30} />
                    <span className="stack">
                      <span className="found-text">{p.text.trim() || 'Empty note'}</span>
                      <span className="small muted">{FEEL[p.feeling].label}, {p.topic.toLowerCase()}{p.source === 'guess' && ', my guess'}</span>
                    </span>
                    <span className="found-edit">{editing === i ? 'Done' : 'Edit'}</span>
                  </button>
                  <button className="icon-btn" aria-label={`Remove ${p.text}`} onClick={() => { const left = pending.filter((_, j) => j !== i); setEditing(null); set(left.length ? { pending: left } : { pending: null, review: null }) }}><Icon name="x" size={18} /></button>
                </div>
                {editing === i && (
                  <div className="found-form pop">
                    <input className="field" aria-label="Note" value={p.text} onChange={(e) => edit(i, { text: e.target.value })} />
                    <FeelingPicker value={p.feeling} onPick={(feeling) => edit(i, { feeling })} />
                    <div className="grid2 fields">
                      <SelectField bare label="Topic" value={p.topic} options={TOPIC_OPTIONS} onChange={(topic) => edit(i, { topic })} />
                      <SelectField<Source> bare label="How you know" value={p.source} options={[['said', `${w.Subj} said it`], ['guess', 'My guess']]} onChange={(source) => edit(i, { source })} />
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="card"><ShareToggle kind="note" many={pending.length > 1} shared={pending[0].shared} onChange={(shared) => set({ pending: pending.map((p) => ({ ...p, shared })) })} /></div>
          <Btn working="Saving" onClick={save}>{pending.length === 1 ? 'Save note' : pending.length === 2 ? 'Save both notes' : `Save all ${pending.length} notes`}</Btn>
          <button className="link center" onClick={() => set({ pending: null, review: null })}>Edit what I wrote</button>
        </div>
      )}
    </main>
  )
}
