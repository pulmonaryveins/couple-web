import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { getKV } from './db'
import { AppCtx, usePairing, usePartnerProfile, useProfile, useSettings, wordsFor, type FormState, type Route } from './store'
import { startSync } from './lib/sync'
import { Icon } from './ui'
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
  ['home', 'Home', Icon.home],
  ['notes', 'Notes', Icon.notes],
  ['add', 'Add', Icon.add],
  ['dates', 'Dates', Icon.dates],
  ['ask', 'Ask', Icon.ask],
] as const

// Which tab is lit for screens that aren't tabs.
const TAB_OF: Partial<Record<Route['name'], Route['name']>> = { settings: 'home', brief: 'dates' }

export default function App() {
  const onboarded = useLiveQuery(() => getKV('onboarded', false), [])
  const settings = useSettings()
  const profile = useProfile()
  const [route, setRoute] = useState<Route>({ name: 'home' })
  const [form, setForm] = useState<FormState | null>(null)
  const [toast, setToast] = useState('')
  const timer = useRef<number>(undefined)
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW()

  const say = (text: string) => {
    clearTimeout(timer.current)
    setToast(text)
    timer.current = window.setTimeout(() => setToast(''), 2600)
  }
  useEffect(() => () => clearTimeout(timer.current), [])

  const pairing = usePairing()
  const partner = usePartnerProfile()
  useEffect(() => {
    if (!pairing) return
    return startSync(pairing, () => say('You were unpaired. Your own notes are still here.'))
  }, [pairing?.mailbox])

  if (onboarded === undefined) return null
  const ctx = { go: (r: Route) => setRoute(r), say, openForm: setForm, route, settings, profile, w: wordsFor(settings, partner?.name), paired: !!pairing, partner: pairing ? partner : null }
  if (!onboarded) return <AppCtx.Provider value={ctx}><div className="app"><Onboarding /></div></AppCtx.Provider>
  if (route.name === 'pair') return <AppCtx.Provider value={ctx}><div className="app"><Pair onDone={() => setRoute({ name: 'home' })} />{toast && <div role="status" className="toast">{toast}</div>}</div></AppCtx.Provider>
  if (route.name === 'checks') return <div className="app"><Checks onBack={() => setRoute({ name: 'settings' })} /></div>

  const lit = route.name === 'note' ? route.from : TAB_OF[route.name] ?? route.name
  const screens: Partial<Record<Route['name'], ReactNode>> = {
    home: <Home />,
    notes: <Notes />,
    dates: <Dates />,
    brief: <Brief />,
    ask: <Ask />,
    settings: <Settings />,
    add: route.name === 'add' && <Add key={route.draft ?? 'add'} prefill={route.draft} prefillDate={route.date} />,
    note: route.name === 'note' && (route.theirs ? <TheirNote key={route.id} id={route.id} from={route.from} /> : <Note key={route.id} id={route.id} from={route.from} />),
  }

  return (
    <AppCtx.Provider value={ctx}>
      <div className="app">
        {screens[route.name]}
        <nav className="tabbar" aria-label="Main">
          {TABS.map(([name, label, icon]) => (
            <button key={name} aria-current={lit === name ? 'page' : undefined} onClick={() => ctx.go({ name } as Route)}>{icon}{label}</button>
          ))}
        </nav>
        {toast && <div role="status" className="toast">{toast}</div>}
        {needRefresh && !toast && (
          <div role="status" className="toast"><span>New version ready</span><button onClick={() => updateServiceWorker(true)}>Reload</button></div>
        )}
        {form && <Sheet form={form} onClose={() => setForm(null)} />}
      </div>
    </AppCtx.Provider>
  )
}
