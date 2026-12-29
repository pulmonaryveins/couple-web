import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Buddy, Icon, type IconName } from './art'
import { clock, fromIso, isoOf, longDate, nowTime, shift, today } from './lib/dates'
import { useApp } from './store'

// Date, time and list pickers in the app's own style. Dates and times are the same strings the native inputs used:
// YYYY-MM-DD and HH:MM, with '' for none.

/** A bottom sheet. <dialog> keeps focus inside, closes on Escape and sits above everything. */
export function PickerSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null)
  // Layout effect: close() must run while the dialog is still in the page, or focus does not go back to the field.
  useLayoutEffect(() => {
    const d = box.current!
    if (!d.open) d.showModal()
    d.querySelector<HTMLElement>("[aria-pressed='true']")?.focus()
    return () => d.close()
  }, [])
  return (
    <dialog ref={box} className="picker" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose() }} onClick={(e) => { if (e.target === box.current) onClose() }}>
      <div className="picker-body">{children}</div>
    </dialog>
  )
}

function PickerButton({ label, text, icon, bare, onOpen }: { label: string; text: string; icon: IconName; bare?: boolean; onOpen: () => void }) {
  return (
    <div className="stack gap8">
      {!bare && <span className="label" aria-hidden="true">{label}</span>}
      <button type="button" className={`field picker-button${text ? '' : ' none'}`} aria-haspopup="dialog" aria-label={`${label}: ${text || 'not set'}`} onClick={onOpen}>
        <span>{text || 'Not set'}</span><Icon name={icon} className={icon === 'next' ? 'down' : undefined} size={icon === 'next' ? 18 : 22} />
      </button>
    </div>
  )
}

/** Replaces a native <select>. `bare` hides the label above the field; it still titles the sheet. */
export function SelectField<T extends string | number | null>({ label, value, options, onChange, bare }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; bare?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <PickerButton label={label} text={options.find(([v]) => v === value)?.[1] ?? ''} icon="next" bare={bare} onOpen={() => setOpen(true)} />
      {open && (
        <PickerSheet title={label} onClose={() => setOpen(false)}>
          <h2 className="h2">{label}</h2>
          <div className="options" role="group" aria-label={label}>
            {options.map(([v, name]) => (
              <button key={String(v)} type="button" className="option" aria-pressed={v === value} onClick={() => { onChange(v); setOpen(false) }}>
                <span>{name}</span>{v === value && <Icon name="check" size={20} />}
              </button>
            ))}
          </div>
        </PickerSheet>
      )}
    </>
  )
}

interface FieldProps { label: string; value: string; onChange: (v: string) => void; optional?: boolean }

export function DateField({ label, value, onChange, optional }: FieldProps) {
  const [open, setOpen] = useState(false)
  const text = value && fromIso(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  return (
    <>
      <PickerButton label={label} text={text} icon="dates" onOpen={() => setOpen(true)} />
      {open && <PickerSheet title={label} onClose={() => setOpen(false)}><Calendar value={value} optional={optional} onPick={(v) => { onChange(v); setOpen(false) }} /></PickerSheet>}
    </>
  )
}

const ARROWS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }

function Calendar({ value, optional, onPick }: { value: string; optional?: boolean; onPick: (v: string) => void }) {
  const now = today()
  const [month, setMonth] = useState((value || now).slice(0, 7))
  const [months, setMonths] = useState(false)   // choosing a month instead of a day
  const [target, setTarget] = useState('')      // day to focus after an arrow key
  const grid = useRef<HTMLDivElement>(null)
  useEffect(() => { if (target) grid.current?.querySelector<HTMLElement>(`[data-iso="${target}"]`)?.focus() }, [target])

  const [y, m] = month.split('-').map(Number)
  const move = (n: number) => setMonth(isoOf(new Date(y, m - 1 + n, 1, 12)).slice(0, 7))
  const cells = Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)
  const onKey = (e: KeyboardEvent) => {
    const by = ARROWS[e.key], from = (e.target as HTMLElement).dataset.iso
    if (!by || !from) return
    e.preventDefault()
    const to = shift(by, fromIso(from))
    setMonth(to.slice(0, 7))
    setTarget(to)
  }
  const quick: [string, string][] = [['Yesterday', shift(-1)], ['Today', now], ['Tomorrow', shift(1)]]

  return (
    <>
      <div className="row">
        <button type="button" className="month-name" aria-expanded={months} onClick={() => setMonths(!months)}>
          {months ? y : new Date(y, m - 1, 1, 12).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}<Icon name="next" size={18} className={months ? 'up' : 'down'} />
        </button>
        <div className="start" style={{ gap: 8 }}>
          <button type="button" className="round" aria-label={months ? 'Previous year' : 'Previous month'} onClick={() => move(months ? -12 : -1)}><Icon name="prev" /></button>
          <button type="button" className="round" aria-label={months ? 'Next year' : 'Next month'} onClick={() => move(months ? 12 : 1)}><Icon name="next" /></button>
        </div>
      </div>
      {months ? (
        <div className="grid3 pop picker-main">
          {Array.from({ length: 12 }, (_, i) => (
            <button key={i} type="button" className="pick" aria-pressed={i + 1 === m} onClick={() => { setMonth(`${y}-${String(i + 1).padStart(2, '0')}`); setMonths(false) }}>
              {new Date(2024, i, 1).toLocaleDateString('en-US', { month: 'short' })}
            </button>
          ))}
        </div>
      ) : (
        <div className="stack gap8 picker-main">
          <div className="cal-head" aria-hidden="true">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <span key={d}>{d}</span>)}</div>
          <div key={month} ref={grid} className="cal pop" onKeyDown={onKey}>
            {cells.map((iso, i) => (
              <button key={iso} type="button" data-iso={iso} aria-label={longDate(fromIso(iso))} aria-pressed={iso === value} aria-current={iso === now ? 'date' : undefined} className={iso === now ? 'today' : undefined}
                style={i === 0 ? { gridColumnStart: new Date(y, m - 1, 1).getDay() + 1 } : undefined} onClick={() => onPick(iso)}>{i + 1}</button>
            ))}
          </div>
        </div>
      )}
      <div className="grid3">{quick.map(([name, iso]) => <button key={name} type="button" className="pick" aria-pressed={iso === value} onClick={() => onPick(iso)}>{name}</button>)}</div>
      {optional && value && <button type="button" className="link center" onClick={() => onPick('')}>Clear date</button>}
    </>
  )
}

export function TimeField({ label, value, onChange, optional = true }: FieldProps) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <PickerButton label={label} text={clock(value)} icon="clock" onOpen={() => setOpen(true)} />
      {open && <PickerSheet title={label} onClose={() => setOpen(false)}><Clock value={value} optional={optional} onPick={(v) => { onChange(v); setOpen(false) }} /></PickerSheet>}
    </>
  )
}

const two = (n: number) => String(n).padStart(2, '0')

function Clock({ value, optional, onPick }: { value: string; optional?: boolean; onPick: (v: string) => void }) {
  const { me } = useApp()
  const [t, setT] = useState(value || '18:00')
  const [h, min] = t.split(':').map(Number)
  const pm = h >= 12
  const set = (hour: number, minute: number) => setT(`${two(hour)}:${two(minute)}`)
  const nudge = (by: number) => { const all = (h * 60 + min + by + 1440) % 1440; set(Math.floor(all / 60), all % 60) }
  return (
    <>
      <div className="clock-face">
        <Buddy {...me} size={64} mood={h < 6 || h >= 22 ? 'sleepy' : h >= 17 ? 'happy' : 'calm'} />
        <span className="clock-time" role="status">{clock(t)}</span>
        <div className="start" style={{ gap: 8 }}>
          <button type="button" className="round" aria-label="One minute earlier" onClick={() => nudge(-1)}><Icon name="minus" size={18} /></button>
          <button type="button" className="round" aria-label="One minute later" onClick={() => nudge(1)}><Icon name="plus" size={18} /></button>
        </div>
      </div>
      <div className="seg" role="group" aria-label="Morning or evening">
        <button type="button" aria-pressed={!pm} onClick={() => set(h % 12, min)}>AM</button>
        <button type="button" aria-pressed={pm} onClick={() => set(h % 12 + 12, min)}>PM</button>
      </div>
      <div className="stack gap8">
        <span className="label">Hour</span>
        <div className="grid6" role="group" aria-label="Hour">
          {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((x) => <button key={x} type="button" className="pick" aria-pressed={h % 12 === x % 12} onClick={() => set(x % 12 + (pm ? 12 : 0), min)}>{x}</button>)}
        </div>
      </div>
      <div className="stack gap8">
        <span className="label">Minute</span>
        <div className="grid6" role="group" aria-label="Minute">
          {Array.from({ length: 12 }, (_, i) => i * 5).map((x) => <button key={x} type="button" className="pick" aria-pressed={min === x} onClick={() => set(h, x)}>{two(x)}</button>)}
        </div>
      </div>
      <div className="grid2">
        {optional && value
          ? <button type="button" className="btn plain" onClick={() => onPick('')}>Clear time</button>
          : <button type="button" className="btn plain" onClick={() => setT(nowTime())}>Now</button>}
        <button type="button" className="btn" onClick={() => onPick(t)}>Set time</button>
      </div>
    </>
  )
}
