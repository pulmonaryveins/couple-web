// Data model from PLAN.md section 7. Pairing types arrive with milestone 3.
export const CRITTERS = ['mochi', 'pip', 'biscuit', 'clover'] as const
export type Critter = (typeof CRITTERS)[number]

/** What a buddy wears: keys into src/wear.tsx. Anything missing or unknown shows as plain. */
export interface CritterStyle { color?: string; eyes?: string; hat?: string; face?: string; neck?: string }
export type Pal = { kind: Critter } & CritterStyle

export type Feeling = 'love' | 'like' | 'dislike' | 'no'
export type Source = 'said' | 'guess'
export const TOPICS = ['Food', 'Places', 'Music', 'Personality', 'Love language', 'Dates', 'Boundaries', 'Other'] as const
export type Topic = (typeof TOPICS)[number]

export interface Owned {
  id: string
  shared: boolean
  rev: number
  createdAt: string
  updatedAt: string
}

export interface Note extends Owned {
  text: string
  feeling: Feeling
  topic: Topic
  source: Source
  happenedOn?: string   // older notes only: no longer asked for, shown or sent
  happenedAt?: string
  entryId?: string
  photoIds: string[]
  banner?: string   // see src/banners.tsx
}
/** The photo a note uses as its banner, if any. It is not in photoIds, so it doesn't show in the note's photos. */
export const bannerPhoto = (n: { banner?: string }) => (n.banner?.startsWith('photo:') ? n.banner.slice(6) : undefined)

export interface Breakdown {
  happened: string[]
  reaction: string[]
  tellsYou: string[]
  nextTime: string[]
}

export interface Entry {
  id: string
  original: string
  cleaned?: string
  useOriginal: boolean
  breakdown?: Breakdown
  aiState: 'none' | 'waiting' | 'ready' | 'failed'
  createdAt: string
}

export interface PlannedDate extends Owned { title: string; date: string; time?: string; photoIds: string[] }
export interface ImportantDay extends Owned { title: string; month: number; day: number; photoIds: string[] }  // month 1-12
export interface DateLog { id: string; place: string; date: string; enjoyed?: string; lesson?: string; photoIds: string[] }
export interface FollowUp { id: string; text: string; done: boolean; kind: 'mentioned' | 'promise'; createdAt: string }
export interface Photo { id: string; blob: Blob; width: number; height: number }

// The only shapes sync may send (PLAN.md rule 2). Built by naming each field, never by copying.
export interface SharedNote { id: string; rev: number; text: string; feeling: Feeling; topic: Topic; happenedOn?: string; happenedAt?: string; photoIds: string[]; banner?: string; updatedAt: string }
export interface SharedDate { id: string; rev: number; title: string; date: string; time?: string; photoIds: string[]; updatedAt: string }
export interface SharedDay { id: string; rev: number; title: string; month: number; day: number; photoIds: string[]; updatedAt: string }
export interface SharedProfile { name: string; status?: string; photoId?: string; buddy?: Pal }

export interface Pairing {
  mailbox: string
  secret: string
  role: 'A' | 'B'            // A showed the code, B scanned it
  deviceId: string
  partnerDeviceId: string
  partnerName: string        // the name they chose for themselves
  pairedAt: string
}

export type Theme = 'blush' | 'lavender' | 'peach' | 'night'
export type Pronoun = 'she' | 'he' | 'they'

export interface Profile {
  name: string
  photoId?: string
  status?: string
}

export interface Settings {
  partnerName: string           // what you call them. Only you see it
  pronoun: Pronoun
  defaultNoteShared: boolean
  defaultDateShared: boolean
  reminderMinutesBefore: number | null
  aiEnabled: boolean
  aiAccessCode?: string
  // Look and feel. Kept on this phone, never synced, except your own buddy (critter, critterStyle)
  theme: Theme
  critter: Critter
  partnerCritter: Critter               // your pick for them, shown until their own arrives
  critterStyle?: CritterStyle
  partnerCritterStyle?: CritterStyle
  animations: boolean
  sounds: boolean
  textSize: 'normal' | 'large'
}

export const DEFAULT_SETTINGS: Settings = {
  partnerName: '',
  pronoun: 'she',
  defaultNoteShared: false,
  defaultDateShared: true,
  reminderMinutesBefore: 1440,
  aiEnabled: false,
  theme: 'blush',
  critter: 'mochi',
  partnerCritter: 'pip',
  animations: true,
  sounds: false,
  textSize: 'normal',
}
