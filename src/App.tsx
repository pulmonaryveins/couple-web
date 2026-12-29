import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { getKV } from './db'
import { AppCtx, usePairing, usePartnerProfile, useProfile, useSettings, wordsFor, type Ctx, type FormState, type Mood, type Route } from './store'
import type { Pal } from './types'
import { startSync } from './lib/sync'
import { blip } from './look'
import { Buddy, Icon, PairScene } from './art'
import { Btn, Loading } from './ui'
import { Saved, type SavedKind } from './scenes'
import { Onboarding } from './screens/Onboarding'
import { Home } from './screens/Home'
import { Sheet } from './screens/Sheet'
import { Notes } from './screens/Notes'
import { Dates } from './screens/Dates'
import { Brief } from './screens/Brief'
import { Ask } from './screens/Ask'
import { Settings } from './screens/Settings'
import { Add } from './screens/Add'
import { Note, TheirNote } from './screens/Note'
import { Pair } from './screens/Pair'
import Checks from './Checks'

const TABS = [
  ['home', 'Home', 'home'],
  ['notes', 'Notes', 'notes'],
  ['add', 'Add', 'plus'],
  ['dates', 'Dates', 'dates'],
  ['ask', 'Ask', 'ask'],
] as const

// Which tab is lit for screens that aren't tabs.
const TAB_OF: Partial<Record<Route['name'], Route['name']>> = { settings: 'home', brief: 'dates' }

export default function App() {
  const onboarded = useLiveQuery(() => getKV('onboarded', false), [])
  const settings = useSettings()
  const profile = useProfile()
  const [route, setRoute] = useState<Route>({ name: 'home' })
  const [form, setForm] = useState<FormState | null>(null)
  const [toast, setToast] = useState<{ text: string; mood: Mood; id: number; kind: SavedKind } | null>(null)
  const [job, setJob] = useState('')
  const [opening, setOpening] = useState(true)   // the short hello when the app is opened; tap to skip
  useEffect(() => { if (onboarded === undefined) return; const t = setTimeout(() => setOpening(false), 1500); return () => clearTimeout(t) }, [onboarded === undefined])
  const timer = useRef<number>(undefined)
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW()

  const say: Ctx['say'] = (text, mood = 'info', kind = 'done') => {
    clearTimeout(timer.current)
    setToast((t) => ({ text, mood, kind, id: (t?.id ?? 0) + 1 }))
    if (mood !== 'info') blip(mood)
    timer.current = window.setTimeout(() => setToast(null), mood === 'bad' ? 4200 : mood === 'ok' && kind !== 'done' ? 2100 : 2800)
  }
  const work: Ctx['work'] = async (label, run) => {
    setJob(label)
    try { return await run() } finally { setJob('') }
  }
  useEffect(() => () => clearTimeout(timer.current), [])

  const pairing = usePairing()
  const partner = usePartnerProfile()
  useEffect(() => {
    if (!pairing) return
    return startSync(pairing, () => say('You were unpaired. Your own notes are still here.'))
  }, [pairing?.mailbox])

  const me: Pal = { ...settings.critterStyle, kind: settings.critter }, them: Pal = { ...settings.partnerCritterStyle, kind: settings.partnerCritter }
  const ctx: Ctx = { me, them, go: (r: Route) => setRoute(r), say, work, openForm: setForm, route, settings, profile, w: wordsFor(settings, partner?.name), paired: !!pairing, partner: pairing ? partner : null }
  const overlays = (
    <>
      {toast && toast.mood !== 'ok' && (
        <div key={toast.id} role={toast.mood === 'bad' ? 'alert' : 'status'} className={`toast ${toast.mood}`}><Buddy {...me} mood={toast.mood === 'bad' ? 'sad' : 'calm'} size={48} /><span>{toast.text}</span></div>
      )}
      {toast?.mood === 'ok' && <Saved key={toast.id} text={toast.text} kind={toast.kind} me={me} them={them} />}
      {job && <div className="scrim centre"><div className="card"><Loading label={job} now /></div></div>}
    </>
  )
  if (onboarded === undefined) return <AppCtx.Provider value={ctx}><div className="app"><main className="screen onboard" style={{ justifyContent: 'center', alignItems: 'center' }}><img className="logo" src="/logo.svg" alt="Softspot" /><Loading label="Waking up" /></main></div></AppCtx.Provider>
  if (!onboarded) return <AppCtx.Provider value={ctx}><div className="app"><Onboarding />{overlays}</div></AppCtx.Provider>
  if (route.name === 'pair') return <AppCtx.Provider value={ctx}><div className="app"><Pair onDone={() => setRoute({ name: 'home' })} />{overlays}</div></AppCtx.Provider>
  if (route.name === 'checks') return <div className="app"><Checks onBack={() => setRoute({ name: 'settings', tab: 'data' })} /></div>

  const lit = route.name === 'note' ? route.from : TAB_OF[route.name] ?? route.name
  const screens: Partial<Record<Route['name'], ReactNode>> = {
    home: <Home />,
    notes: <Notes />,
    dates: <Dates />,
    brief: <Brief />,
    ask: <Ask />,
    settings: route.name === 'settings' && <Settings tab={route.tab} />,
    add: route.name === 'add' && <Add key={route.draft ?? 'add'} prefill={route.draft} prefillDate={route.date} />,
    note: route.name === 'note' && (route.theirs ? <TheirNote key={route.id} id={route.id} from={route.from} /> : <Note key={route.id} id={route.id} from={route.from} />),
  }

  return (
    <AppCtx.Provider value={ctx}>
      <div className="app">
        {screens[route.name]}
        <nav className="tabbar" aria-label="Main">
          {TABS.map(([name, label, sprite]) => (
            <button key={name} aria-label={label} aria-current={lit === name ? 'page' : undefined} onClick={() => ctx.go({ name } as Route)}>{name === 'add' ? <span className="add-tile"><Icon name={sprite} size={28} /></span> : <><Icon name={sprite} size={25} />{label}</>}</button>
          ))}
        </nav>
        {needRefresh && !toast && (
          <div role="status" className="toast"><Icon name="mail" size={32} /><span>New version ready</span><Btn working="Updating" onClick={() => updateServiceWorker(true)}>Reload</Btn></div>
        )}
        {opening && (
          <div className="opening" aria-hidden="true" onClick={() => setOpening(false)}>
            <PairScene me={me} them={them} mood="happy" />
            <div className="brand"><img className="logo" src="/logo.svg" alt="" /><span className="h1 big">Softspot</span></div>
          </div>
        )}
        {form && <Sheet form={form} onClose={() => setForm(null)} />}
        {overlays}
      </div>
    </AppCtx.Provider>
  )
}
