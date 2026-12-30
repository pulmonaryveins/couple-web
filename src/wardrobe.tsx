import { useState } from 'react'
import { BUDDIES, Buddy, Icon } from './art'
import { PickerSheet } from './pickers'
import { saveSettings, useApp } from './store'
import { CRITTERS, type Pal } from './types'
import { COLORS, EYES, FACEWEAR, HATS, NECKWEAR } from './wear'

type Slot = keyof Pal
const named = (set: Record<string, { name: string }>, none?: string): [string | undefined, string][] =>
  [...(none ? [[undefined, none] as [undefined, string]] : []), ...Object.entries(set).map(([k, v]) => [k, v.name] as [string, string])]

const SLOTS: { slot: Slot; label: string; options: [string | undefined, string][] }[] = [
  { slot: 'kind', label: 'Buddy', options: CRITTERS.map((c) => [c, BUDDIES[c].name]) },
  { slot: 'color', label: 'Color', options: named(COLORS, 'Natural') },
  { slot: 'eyes', label: 'Eyes', options: named(EYES) },
  { slot: 'hat', label: 'Hat', options: named(HATS, 'None') },
  { slot: 'face', label: 'Face', options: named(FACEWEAR, 'None') },
  { slot: 'neck', label: 'Neck', options: named(NECKWEAR, 'None') },
]
const any = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]

/** Shows a buddy and opens the sheet to change it. */
export function BuddyField({ who }: { who: 'me' | 'them' }) {
  const { me, them, w, partner } = useApp()
  const [open, setOpen] = useState(false)
  const pal = who === 'me' ? me : them
  const label = who === 'me' ? 'Your buddy' : `${w.Name}'s buddy`
  return (
    <div className="start buddy-field">
      <span className="stage small"><Buddy {...pal} size={84} /></span>
      <div className="stack gap8" style={{ flex: 1 }}>
        <span className="label">{label}</span>
        {who === 'them' && partner?.buddy
          ? <span className="small muted">{w.Name} dresses this one up. Changes show here on their own.</span>
          : <button type="button" className="btn plain" onClick={() => setOpen(true)}><Icon name="sparkle" />Dress up</button>}
      </div>
      {open && <Wardrobe who={who} title={label} start={pal} onClose={() => setOpen(false)} />}
    </div>
  )
}

function Wardrobe({ who, title, start, onClose }: { who: 'me' | 'them'; title: string; start: Pal; onClose: () => void }) {
  const { say } = useApp()
  const [pal, setPal] = useState(start)
  const [slot, setSlot] = useState<Slot>('kind')
  const [hop, setHop] = useState(0)
  const change = (p: Pal) => { setPal(p); setHop(hop + 1) }
  const open = SLOTS.find((s) => s.slot === slot)!

  const shuffle = () => change(Object.fromEntries(SLOTS.map((s) => [s.slot, any(s.options)[0]])) as unknown as Pal)
  const save = async () => {
    const { kind, ...style } = pal
    await saveSettings(who === 'me' ? { critter: kind, critterStyle: style } : { partnerCritter: kind, partnerCritterStyle: style })
    onClose()
    say('Looking good', 'ok', 'look')
  }

  return (
    <PickerSheet title={title} onClose={onClose}>
      <button type="button" className="stage" aria-label="Make them hop" onClick={() => setHop(hop + 1)}>
        <span key={hop} className={hop ? 'hop' : undefined}><Buddy {...pal} size={150} /></span>
      </button>
      <div className="slots" role="group" aria-label="What to change">
        {SLOTS.map((s) => <button key={s.slot} type="button" className="chip" aria-pressed={s.slot === slot} onClick={() => setSlot(s.slot)}>{s.label}</button>)}
      </div>
      <div key={slot} className="grid4 closet pop" role="group" aria-label={open.label}>
        {open.options.map(([v, name]) => (
          <button key={name} type="button" className="pick tall" aria-pressed={(pal[slot] ?? (slot === 'eyes' ? 'round' : undefined)) === v} onClick={() => change({ ...pal, [slot]: v })}>
            <Buddy {...pal} {...{ [slot]: v }} size={50} />{name}
          </button>
        ))}
      </div>
      <div className="grid2 picker-actions">
        <button type="button" className="btn plain" onClick={shuffle}>Surprise me</button>
        <button type="button" className="btn" onClick={save}>Save look</button>
      </div>
    </PickerSheet>
  )
}
