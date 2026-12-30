import { useState, type ButtonHTMLAttributes, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { FEEL } from './lib/rules'
import { savePhotos, usePhotoUrls } from './lib/photos'
import { Buddy, Icon, type IconName } from './art'
import { HEART } from './wear'
import { useApp } from './store'
import type { Breakdown, Feeling, Pal } from './types'

/* ---- Waiting ---- */

/** Every wait: one heart, beating softly. It only appears if the wait is long enough to notice. */
export const Loading = ({ label, now }: { label: string; now?: boolean }) => (
  <div role="status" className={`loading${now ? ' now' : ''}`}>
    <svg viewBox="0 0 100 92" width="44" aria-hidden="true"><path d={HEART} fill="currentColor" /></svg>
    <p>{label}</p>
  </div>
)

export const Dots = () => <span className="dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span>

/** A button that shows it is working while its handler's promise runs, and can't be pressed twice. */
export function Btn({ onClick, busy, working, children, className = 'btn', disabled, ...rest }:
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> & { onClick?: (e: MouseEvent) => unknown; busy?: boolean; working?: string }) {
  const [own, setOwn] = useState(false)
  const on = busy || own
  const click = async (e: MouseEvent) => {
    const r = onClick?.(e)
    if (!(r instanceof Promise)) return
    setOwn(true)
    try { await r } finally { setOwn(false) }
  }
  return (
    <button type="button" {...rest} className={className} disabled={disabled || on} aria-busy={on || undefined} onClick={click}>
      {on ? <span className="btn-busy"><Icon name="love" size={17} />{working ?? 'Working'}<Dots /></span> : children}
    </button>
  )
}

/** Hearts and sparkles bursting from the middle of the screen when something is saved. */
export function Burst() {
  return (
    <div className="burst" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => {
        const angle = (i / 12) * Math.PI * 2
        const far = i % 2 ? 150 : 100
        return <Icon key={i} name={i % 3 ? 'love' : 'sparkle'} size={i % 2 ? 26 : 34}
          style={{ '--dx': `${Math.round(Math.cos(angle) * far)}px`, '--dy': `${Math.round(Math.sin(angle) * far)}px` } as CSSProperties} />
      })}
    </div>
  )
}

/** An empty list: what goes here and how to add it. */
export const Empty = ({ children }: { children: ReactNode }) => {
  const { me } = useApp()
  return <div className="empty"><Buddy {...me} mood="sleepy" size={58} /><p className="muted">{children}</p></div>
}

export const BackButton = ({ onClick, children = 'Back' }: { onClick: () => void; children?: ReactNode }) => (
  <button type="button" className="back" onClick={onClick}><Icon name="prev" />{children}</button>
)

/* ---- App pieces ---- */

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
        <div key={title} className="stack part">
          <h3 className="h3">{title}</h3>
          {lines.map((l, i) => <p key={i}>{l}</p>)}
        </div>
      ))}
    </>
  )
}

/** The person's photo, or their companion when there is none. */
export function Avatar({ photoId, pal, size }: { photoId?: string; pal: Pal; size: number }) {
  const [p] = usePhotoUrls(photoId ? [photoId] : [])
  return (
    <span className="avatar" style={{ width: size, height: size }}>
      {p ? <img src={p.url} alt="" /> : <Buddy {...pal} size={size * 0.8} />}
    </span>
  )
}

export const FeelingBadge = ({ feeling }: { feeling: Feeling }) => (
  <span className={`badge is-${feeling}`}><Icon name={feeling} size={18} />{FEEL[feeling].label}</span>
)

export function FeelingPicker({ value, onPick }: { value: Feeling; onPick: (f: Feeling) => void }) {
  return (
    <div className="grid4" role="group" aria-label="How they feel about it">
      {(Object.keys(FEEL) as Feeling[]).map((k) => (
        <button key={k} type="button" className={`feel${k === value ? ` is-${k}` : ''}`} aria-pressed={k === value} onClick={() => onPick(k)}>
          <Icon name={k} size={28} />{FEEL[k].label}
        </button>
      ))}
    </div>
  )
}

/** A row of choices where exactly one is picked. */
export function Choice<T extends string>({ label, value, options, onPick, hideLabel }: { label: string; value: T; options: [T, ReactNode][]; onPick: (v: T) => void; hideLabel?: boolean }) {
  return (
    <div className="stack gap8">
      {!hideLabel && <span className="label">{label}</span>}
      <div className="choices" role="group" aria-label={label} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map(([v, text]) => <button key={v} type="button" className="pick" aria-pressed={v === value} onClick={() => onPick(v)}>{text}</button>)}
      </div>
    </div>
  )
}

export const ShareChoice = ({ label, shared, onChange }: { label: string; shared: boolean; onChange: (v: boolean) => void }) => (
  <Choice label={label} value={shared ? 'shared' : 'me'} onPick={(v) => onChange(v === 'shared')}
    options={[['me', <><Icon name="lock" size={17} />Only me</>], ['shared', <><Icon name="mail" size={17} />Shared</>]]} />
)

/** Only me / Shared. Before pairing, the help text says when it takes effect. */
export function ShareToggle({ shared, onChange, kind, many }: { shared: boolean; onChange: (v: boolean) => void; kind: 'note' | 'date'; many?: boolean }) {
  const { w, paired } = useApp()
  const sees = kind === 'note' ? `${many ? 'these notes, their' : 'this note, its'} date and photos. Your story and first draft stay on your phone.` : 'this and its photos on the calendar.'
  return (
    <section className="stack gap8">
      <ShareChoice label={many ? 'Who can see these?' : 'Who can see this?'} shared={shared} onChange={onChange} />
      <p className="small muted">{!shared ? (many ? 'They stay on this phone. You can share one later from Notes.' : 'Stays on this phone.') : paired ? `${w.Name} sees ${sees}` : `After you pair, ${w.name} sees ${sees}`}</p>
    </section>
  )
}

export function Switch({ on, label, help, onToggle }: { on: boolean; label: string; help?: ReactNode; onToggle: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="switch" onClick={onToggle}>
      <span className="stack"><span className="label">{label}</span>{help && <span className="small muted">{help}</span>}</span>
      <span className="track"><span /></span>
    </button>
  )
}

export function PhotoGrid({ ids, cols = 2 }: { ids: string[]; cols?: 2 | 3 }) {
  const urls = usePhotoUrls(ids)
  if (!urls.length) return null
  return (
    <div className={cols === 2 ? 'grid2' : 'grid3'}>
      {urls.map((u, i) => <img key={u.id} className="thumb" src={u.url} alt={`Photo ${i + 1}`} />)}
    </div>
  )
}

/** Take or upload photos, with removable thumbnails. Removed photos are deleted by the caller on save or cancel. */
export function PhotoPicker({ ids, onChange }: { ids: string[]; onChange: (ids: string[]) => void }) {
  const { say } = useApp()
  const urls = usePhotoUrls(ids)
  const [busy, setBusy] = useState(false)
  const add = async (list: FileList | null) => {
    const files = Array.from(list ?? [])
    if (!files.length) return
    setBusy(true)
    try {
      const { ids: got, failed } = await savePhotos(files)
      if (got.length) onChange([...ids, ...got])
      if (failed) say("That photo couldn't be opened. Try another one.", 'bad')
    } finally { setBusy(false) }
  }
  return (
    <div className="stack gap12">
      {busy ? <Loading label="Developing your photo" now /> : (
        <div className="grid2">
          <label className="photo-pick"><Icon name="camera" />Take photo
            <input type="file" accept="image/*" capture="environment" onChange={(e) => { add(e.target.files); e.target.value = '' }} />
          </label>
          <label className="photo-pick"><Icon name="picture" />Upload
            <input type="file" accept="image/*" multiple onChange={(e) => { add(e.target.files); e.target.value = '' }} />
          </label>
        </div>
      )}
      {urls.length > 0 && (
        <div className="grid3">
          {urls.map((u, i) => (
            <div key={u.id} className="thumb-wrap">
              <img className="thumb" src={u.url} alt={`Photo ${i + 1}`} />
              <button type="button" className="thumb-x" aria-label={`Remove photo ${i + 1}`} disabled={busy} onClick={() => onChange(ids.filter((x) => x !== u.id))}><span><Icon name="x" size={17} /></span></button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function Confirm({ text, yes, working, onYes, onNo }: { text: ReactNode; yes: string; working?: string; onYes: () => unknown; onNo: () => void }) {
  return (
    <div role="alert" className="card ask">
      {typeof text === 'string' ? <p>{text}</p> : <div>{text}</div>}
      <div className="grid2">
        <button type="button" className="btn plain" onClick={onNo}>Cancel</button>
        <Btn working={working} onClick={onYes}>{yes}</Btn>
      </div>
    </div>
  )
}
