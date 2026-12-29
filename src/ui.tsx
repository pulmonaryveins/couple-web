import type { ReactNode } from 'react'
import { FEEL } from './lib/rules'
import { savePhotos, usePhotoUrls } from './lib/photos'
import { useApp } from './store'
import type { Breakdown, Feeling } from './types'

/** The four-part breakdown of a story. */
export function BreakdownView({ b }: { b: Breakdown }) {
  const { w } = useApp()
  const parts: [string, string[]][] = [
    ['What happened', b.happened],
    [`How ${w.subj} reacted`, b.reaction.length ? b.reaction : b.happened.length ? ["You didn't say. Add it if you remember."] : []],
    ['What it tells you', b.tellsYou],
    ['Next time', b.nextTime],
  ]
  return (
    <>
      {parts.filter(([, lines]) => lines.length).map(([title, lines]) => (
        <div key={title} className="stack gap6" style={{ paddingTop: 12, borderTop: '1px solid var(--line)', gap: 4 }}>
          <h3 className="h3">{title}</h3>
          {lines.map((l, i) => <p key={i}>{l}</p>)}
        </div>
      ))}
    </>
  )
}

const svg = { 'aria-hidden': true, fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export const Icon = {
  home: <svg {...svg} width="24" height="24" viewBox="0 0 24 24" strokeWidth="2"><path d="M12 20s-8-4.7-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.3 12 20 12 20z" /></svg>,
  notes: <svg {...svg} width="24" height="24" viewBox="0 0 24 24" strokeWidth="2"><path d="M5 6h14M5 12h14M5 18h9" /></svg>,
  add: <svg {...svg} width="24" height="24" viewBox="0 0 24 24" strokeWidth="2"><path d="M12 5v14M5 12h14" /></svg>,
  dates: <svg {...svg} width="24" height="24" viewBox="0 0 24 24" strokeWidth="2"><path d="M4 6h16v14H4zM4 11h16M8 3v4M16 3v4" /></svg>,
  ask: <svg {...svg} width="24" height="24" viewBox="0 0 24 24" strokeWidth="2"><path d="M4 5h16v11H11l-5 4v-4H4z" /></svg>,
  camera: <svg {...svg} width="20" height="20" viewBox="0 0 20 20" strokeWidth="1.8"><path d="M2 6h4l1.5-2h5L14 6h4v10H2z" /><circle cx="10" cy="10.5" r="3" /></svg>,
  upload: <svg {...svg} width="20" height="20" viewBox="0 0 20 20" strokeWidth="1.8"><path d="M10 13V3M6 7l4-4 4 4M3 13v4h14v-4" /></svg>,
  x: <svg {...svg} width="14" height="14" viewBox="0 0 14 14" stroke="#FFFFFF" strokeWidth="2"><path d="M3 3l8 8M11 3l-8 8" /></svg>,
  close: <svg {...svg} width="20" height="20" viewBox="0 0 20 20" stroke="#5B5375" strokeWidth="2"><path d="M5 5l10 10M15 5L5 15" /></svg>,
  prev: <svg {...svg} width="22" height="22" viewBox="0 0 22 22" strokeWidth="2"><path d="M13 5l-6 6 6 6" /></svg>,
  next: <svg {...svg} width="22" height="22" viewBox="0 0 22 22" strokeWidth="2"><path d="M9 5l6 6-6 6" /></svg>,
  send: <svg {...svg} width="22" height="22" viewBox="0 0 22 22" stroke="#FFFFFF" strokeWidth="2.2"><path d="M11 18V4M5 10l6-6 6 6" /></svg>,
}

export function Avatar({ photoId, name, size, bg }: { photoId?: string; name: string; size: number; bg: string }) {
  const [p] = usePhotoUrls(photoId ? [photoId] : [])
  return (
    <span className="avatar" style={{ width: size, height: size, background: bg, fontSize: size * 0.42 }}>
      {p ? <img src={p.url} alt="" /> : (name.trim() || '?').charAt(0).toUpperCase()}
    </span>
  )
}

export function FeelingBadge({ feeling }: { feeling: Feeling }) {
  const f = FEEL[feeling]
  return <span className="badge" style={{ background: f.bg, color: f.fg }}>{f.label}</span>
}

export function FeelingPicker({ value, onPick, white }: { value: Feeling; onPick: (f: Feeling) => void; white?: boolean }) {
  return (
    <div className="grid4" role="group" aria-label="How they feel about it">
      {(Object.keys(FEEL) as Feeling[]).map((k) => {
        const on = k === value
        return (
          <button key={k} type="button" className="feel" aria-pressed={on} onClick={() => onPick(k)}
            style={on ? { background: FEEL[k].bg, color: FEEL[k].fg } : white ? { background: '#fff' } : undefined}>{FEEL[k].label}</button>
        )
      })}
    </div>
  )
}

/** Only me / Shared. Before pairing, the help text says when it takes effect. */
export function ShareToggle({ shared, onChange, kind }: { shared: boolean; onChange: (v: boolean) => void; kind: 'note' | 'date' }) {
  const { w, paired } = useApp()
  const sees = kind === 'note' ? 'this note, its date and photos. Your story and first draft stay on your phone.' : 'this and its photos on the calendar.'
  return (
    <section className="stack gap8">
      <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Who can see this?</h2>
      <div className="grid2" style={{ gap: 6 }} role="group" aria-label="Who can see this">
        <button type="button" className="pick private" aria-pressed={!shared} onClick={() => onChange(false)}>Only me</button>
        <button type="button" className="pick share" aria-pressed={shared} onClick={() => onChange(true)}>Shared</button>
      </div>
      <p className="small muted">{!shared ? 'Stays on this phone.' : paired ? `${w.Name} sees ${sees}` : `After you pair, ${w.name} sees ${sees}`}</p>
    </section>
  )
}

export function Switch({ on, label, onToggle }: { on: boolean; label: string; onToggle: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className="switch" onClick={onToggle}>
      <span><span /></span>
    </button>
  )
}

export function PhotoGrid({ ids, cols = 2 }: { ids: string[]; cols?: 2 | 3 }) {
  const urls = usePhotoUrls(ids)
  if (!urls.length) return null
  return (
    <div className={cols === 2 ? 'grid2' : 'grid3'} style={{ gap: 8 }}>
      {urls.map((u, i) => <img key={u.id} className="thumb" style={{ borderRadius: 16 }} src={u.url} alt={`Photo ${i + 1}`} />)}
    </div>
  )
}

/** Take or upload photos, with removable thumbnails. Removed photos are deleted by the caller on save or cancel. */
export function PhotoPicker({ ids, onChange }: { ids: string[]; onChange: (ids: string[]) => void }) {
  const { say } = useApp()
  const urls = usePhotoUrls(ids)
  const add = async (list: FileList | null) => {
    const { ids: got, failed } = await savePhotos(Array.from(list ?? []))
    if (got.length) onChange([...ids, ...got])
    if (failed) say("That photo couldn't be opened. Try another one.")
  }
  return (
    <div className="stack gap10">
      <div className="grid2">
        <label className="photo-pick">{Icon.camera}Take photo
          <input type="file" accept="image/*" capture="environment" onChange={(e) => { add(e.target.files); e.target.value = '' }} />
        </label>
        <label className="photo-pick">{Icon.upload}Upload
          <input type="file" accept="image/*" multiple onChange={(e) => { add(e.target.files); e.target.value = '' }} />
        </label>
      </div>
      {urls.length > 0 && (
        <div className="grid3">
          {urls.map((u, i) => (
            <div key={u.id} className="thumb-wrap">
              <img className="thumb" src={u.url} alt={`Photo ${i + 1}`} />
              <button type="button" className="thumb-x" aria-label={`Remove photo ${i + 1}`} onClick={() => onChange(ids.filter((x) => x !== u.id))}><span>{Icon.x}</span></button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function Confirm({ text, yes, onYes, onNo }: { text: ReactNode; yes: string; onYes: () => void; onNo: () => void }) {
  return (
    <div role="alert" className="card">
      {typeof text === 'string' ? <p>{text}</p> : <div>{text}</div>}
      <div className="grid2">
        <button type="button" className="btn md outline" onClick={onNo}>Cancel</button>
        <button type="button" className="btn md" onClick={onYes}>{yes}</button>
      </div>
    </div>
  )
}
