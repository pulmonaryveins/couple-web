import { createContext, useContext } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, getKV, setKV } from './db'
import type { SavedKind } from './scenes'
import { DEFAULT_SETTINGS, type Pairing, type Pal, type Profile, type Pronoun, type Settings, type SharedProfile } from './types'
import { cap } from './lib/rules'

export function useSettings(): Settings {
  const s = useLiveQuery(() => getKV<Partial<Settings>>('settings', {}), [])
  return { ...DEFAULT_SETTINGS, ...s }
}
export async function saveSettings(patch: Partial<Settings>) {
  await setKV('settings', { ...(await getKV<Partial<Settings>>('settings', {})), ...patch })
}

export function useProfile(): Profile {
  return useLiveQuery(() => getKV<Profile>('profile', { name: '' }), []) ?? { name: '' }
}
export async function saveProfile(patch: Partial<Profile>) {
  await setKV('profile', { ...(await getKV<Profile>('profile', { name: '' })), ...patch })
}

/** null when not paired, undefined while loading. */
export const usePairing = () => useLiveQuery(() => getKV<Pairing | null>('pairing', null), [])

/** What the partner shares about themselves; null until their first sync. */
export const usePartnerProfile = () => useLiveQuery(() => getKV<SharedProfile | null>('partnerProfile', null), []) ?? null

const PRON: Record<Pronoun, { subj: string; obj: string; poss: string }> = {
  she: { subj: 'she', obj: 'her', poss: 'her' },
  he: { subj: 'he', obj: 'him', poss: 'his' },
  they: { subj: 'they', obj: 'them', poss: 'their' },
}

/** Words for the partner: your nickname for them, else the name they chose, plus the pronouns you picked. */
export function wordsFor(s: Settings, theirName = '') {
  const p = PRON[s.pronoun]
  const name = s.partnerName.trim() || theirName.trim() || 'your partner'
  return { name, Name: cap(name), ...p, Subj: cap(p.subj) }
}
export type Words = ReturnType<typeof wordsFor>

export type SettingsTab = 'profile' | 'prefs' | 'partner' | 'data'

export type Route =
  | { name: 'home' | 'notes' | 'dates' | 'ask' | 'brief' | 'checks' | 'pair' }
  | { name: 'settings'; tab?: SettingsTab }
  | { name: 'add'; draft?: string; date?: string; photoIds?: string[] }
  | { name: 'note'; id: string; from: Route['name']; theirs?: boolean }

export type FormKind = 'follow' | 'plan' | 'day' | 'log'
export interface FormState { kind: FormKind; id?: string; vals: Record<string, string>; shared?: boolean; photoIds?: string[] }

export type Mood = 'ok' | 'bad' | 'info'

export interface Ctx {
  go: (r: Route) => void
  /** Message from the companion. 'ok' plays the saved scene for that kind, 'bad' shakes. */
  say: (text: string, mood?: Mood, kind?: SavedKind) => void
  me: Pal     // your buddy and what it wears
  them: Pal   // your partner's
  /** Cover the screen with the loading animation while a slow job runs. */
  work: <T>(label: string, job: () => Promise<T>) => Promise<T>
  openForm: (f: FormState) => void
  route: Route
  settings: Settings
  profile: Profile
  w: Words
  paired: boolean
  partner: SharedProfile | null   // set once paired and synced
}
export const AppCtx = createContext<Ctx>(null!)
export const useApp = () => useContext(AppCtx)

/** Questions for "You don't know this yet". The answer starts a note. */
export const QUIZ = (w: Words): [string, string][] => [
  ['What meal reminds you of home?', `The meal that reminds ${w.obj} of home is `],
  ['What song have you had on repeat lately?', `The song ${w.subj} has on repeat is `],
  ['Do you like surprises, or knowing the plan?', `${w.Subj} prefers `],
  ["What helps when you've had a bad day?", `On a bad day ${w.subj} likes `],
  ['Which flowers do you like, if any?', `${cap(w.poss)} favourite flowers are `],
  ['What is something you have always wanted to try?', `${w.Subj} has always wanted to try `],
  ['Where would you go if you had a free weekend?', `On a free weekend ${w.subj} would go to `],
]

export const allNotes = () => db.notes.orderBy('createdAt').reverse().toArray()
