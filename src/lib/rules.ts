// Rule-based clean-up, ported from the prototype. English only. Used when AI is off or fails,
// and for Ask's quick buttons (PLAN.md section 9).
import type { Breakdown, Feeling, Note, Source, Topic } from '../types'
import { TOPICS } from '../types'

export const FEEL: Record<Feeling, { label: string; bg: string; fg: string }> = {
  love: { label: 'Loves', bg: '#C4205E', fg: '#FFFFFF' },
  like: { label: 'Likes', bg: '#F6C9DA', fg: '#6B0F35' },
  dislike: { label: 'Dislikes', bg: '#D3CDE2', fg: '#2A2145' },
  no: { label: 'Hard no', bg: '#1F1833', fg: '#FFFFFF' },
}

export const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

export function guessFeel(s: string): Feeling | null {
  const t = s.toLowerCase().replace(/love languages?/g, '')
  if (/hard no|never again|can't stand|allergic|hate|deal ?breaker/.test(t)) return 'no'
  if (/dislike|(doesn't|does not|don't|not) (really )?(like|enjoy|want|love|into)|not a fan|annoy|upset|\bmad\b|avoid/.test(t)) return 'dislike'
  if (/love|favou?rite|obsess|adore/.test(t)) return 'love'
  if (/enjoy|prefer|\b(is|really|she's|he's|they're) into |happy|smiled|excited|laughed/.test(t) || /like/.test(t.replace(/(looks?|felt|feels?|seems?|was|sounds?) like/g, ''))) return 'like'
  return null
}

export function guessCat(s: string): Topic {
  const t = s.toLowerCase()
  const rules: [Topic, RegExp][] = [
    ['Love language', /love language|quality time|words of|gift|acts of|physical touch|\bhugs?\b|letter|flowers?|compliment/],
    ['Boundaries', /last.minute|pressure|pushed|rushed|jealous|space|alone|\blate\b|lying|liar|ghost|boundar/],
    ['Music', /music|song|r&b|concert|band|singer|playlist|k-?pop|jazz|rock|album/],
    ['Food', /food|\beat|matcha|coffee|tea\b|spicy|sushi|ramen|pizza|cake|chocolate|seafood|dessert|drink|noodle|chicken|fruit|cook/],
    ['Places', /place|beach|caf[eé]|mall|bar\b|bars\b|crowd|museum|park|city|club|mountain|travel|restaurant/],
    ['Dates', /date|walk|movie|picnic|drive|dinner|arcade|sunset/],
    ['Personality', /people|person|funny|humou?r|honest|direct|\bkind\b|confident|shy|calm|patient|rude|arrogan/],
  ]
  return rules.find((r) => r[1].test(t))?.[0] ?? 'Other'
}

const FIXES: Record<string, string> = { u: 'you', ur: 'your', dont: "don't", doesnt: "doesn't", didnt: "didn't", cant: "can't", wont: "won't", isnt: "isn't", wasnt: "wasn't", im: "I'm", ive: "I've", shes: "she's", hes: "he's", thats: "that's", cuz: 'because', coz: 'because', cos: 'because', bc: 'because', abt: 'about', rly: 'really', smth: 'something', tmrw: 'tomorrow', resto: 'restaurant', fav: 'favourite', mins: 'minutes', i: 'I' }

export function tidy(raw: string) {
  let t = raw.replace(/[‘’]/g, "'").replace(/\bw\/ ?/gi, 'with ').replace(/[ \t]+/g, ' ').replace(/ ([,.!?;])/g, '$1').trim()
  t = t.replace(/[A-Za-z']+/g, (w) => (FIXES[w.toLowerCase()] && !/^[A-Z]{2,}$/.test(w) ? FIXES[w.toLowerCase()] : w))
  t = t.split(/\n+/).map((p) => p.trim()).filter(Boolean).map((p) => (/[.!?]$/.test(p) ? p : p + '.')).join(' ')
  return t.replace(/(^|[.!?] +)([a-z])/g, (_, a, b) => a + b.toUpperCase())
}

const REACT = /annoy|enjoyed|upset|\bmad\b|happy|smil|laugh|excited|quiet about|cried|sad\b|tired|angry|surprised|bored|blush|thank/i

const clausesOf = (raw: string) => raw.replace(/[‘’]/g, "'").split(/[.;!?\n]+/)
  .map((s) => s.split(/,|\bbut\b|\band (?=(?:(?:[a-z]+ ){1,2}(?:loves?|loved|likes?|liked|hates?|hated|enjoys?|enjoyed)|she|he|they|her|him|them|we|i|also|really|loves?|loved|likes?|liked|hates?|hated|dislikes?|enjoy(?:s|ed)?|adores?|doesn't|can't)\b)/i).map((c) => (c || '').trim()).filter((c) => c.length > 1))
  .filter((s) => s.length)

export interface Learned { text: string; topic: Topic; feeling: Feeling; source: Source }

function learn(raw: string): Learned[] {
  const out: Learned[] = []
  clausesOf(raw).forEach((sentence) => {
    let last: Feeling | null = null
    sentence.forEach((c) => {
      let feel = guessFeel(c)
      if (!feel && last && c.split(' ').length <= 5 && !/^(and |so )?(we|i|so|because|then|it|he|they|after|she|when)\b/i.test(c)) feel = last
      if (!feel) return
      last = feel
      const t = c.replace(/^(?!(?:we|i|everyone|they|it) )[a-z]+ (?=(?:loved?s?|liked?s?|hated?s?|enjoy(?:s|ed)|prefers) )/i, '')
        .replace(/^(and |also )*((she|he|they)('s)? |(my|your) partner )?((also|really|absolutely|just|is) )*(loved?s?|liked?s?|hated?s?|dislikes?|enjoy(s|ed)?|adores?|prefers?|into|(doesn't|does not|didn't) (really )?(like|enjoy|want|love)|can't stand) +/i, '')
        .replace(/^(and |also )*(?:she|he|they|(?:my|your) partner|[a-z]+) (was |got |felt |seemed )?(so |really )?(annoyed|upset|mad|happy|excited|smiled|laughed) (because|when|that) /i, 'When ')
        .replace(/^the (?=[a-z])/, '').trim() || c
      out.push({ text: cap(t), topic: guessCat(t), feeling: feel, source: REACT.test(c) ? 'guess' : 'said' })
    })
  })
  return out
}

/** Turn free writing into suggested notes. Never empty for non-empty input. */
export function parseNotes(raw: string): Learned[] {
  const got = learn(raw)
  const whole = raw.trim().replace(/[.!?]+$/, '')
  return got.length || whole.length < 2 ? got : [{ text: cap(whole), topic: guessCat(whole), feeling: 'like', source: 'guess' }]
}

export function breakdown(text: string): Breakdown {
  const all = clausesOf(text).flat().map((c) => c.replace(/^and /i, ''))
  const got = learn(text)
  const lower = (t: string) => (/^I\b/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1))
  return {
    happened: all.filter((c) => !guessFeel(c) && !REACT.test(c) && !/^(her|his|their) /i.test(c) && !got.some((g) => g.text === cap(c))).map(cap),
    reaction: all.filter((c) => REACT.test(c)).map(cap),
    tellsYou: got.map((g) => `${FEEL[g.feeling].label}: ${lower(g.text)}`),
    nextTime: got.map((g) => (g.feeling === 'no' || g.feeling === 'dislike' ? 'Avoid: ' : 'Do again: ') + lower(g.text)),
  }
}

export interface Answer { lines: string[]; noteIds: string[] }
export interface AskContext {
  obj: string                                     // her / him / them
  days: { title: string; when: string; away: string }[]
  plans: { title: string; when: string; away: string }[]
  follow: { text: string; done: boolean }[]
  lastLog?: { place: string; enjoyed?: string; lesson?: string }
}

/** Answer from notes only. Says so when the notes don't hold the answer (rule 9). */
export function answer(q: string, notes: Note[], ctx: AskContext): Answer {
  const t = q.toLowerCase().replace(/[‘’]/g, "'")
  const none = (lines: string[]): Answer => ({ lines, noteIds: [] })
  if (/birthday|anniversar|important day/.test(t)) {
    const d = ctx.days.filter((x) => !/birthday|anniversar/.test(t) || (/birthday/.test(t) && /birthday/i.test(x.title)) || (/anniversar/.test(t) && /anniversar/i.test(x.title)))
    if (d.length) return none(d.map((x) => `${x.title}: ${x.when}, ${x.away}.`))
  }
  if (/next date|upcoming|when.*(date|see)/.test(t)) return none(ctx.plans.length ? ctx.plans.map((x) => `${x.title}: ${x.when}, ${x.away}.`) : ['No date is planned yet.'])
  if (/follow|promise|mention|bring up|talk about/.test(t)) {
    const open = ctx.follow.filter((x) => !x.done)
    return none(open.length ? ['Still open:', ...open.map((x) => x.text)] : ["Nothing is open. You've followed up on everything."])
  }
  if (/last date|last time|how did|went/.test(t) && ctx.lastLog) {
    const p = ctx.lastLog
    return none([p.place + '.', p.enjoyed && `Enjoyed: ${p.enjoyed}.`, p.lesson && `Next time: ${p.lesson}.`].filter(Boolean) as string[])
  }
  const by = (...f: Feeling[]) => notes.filter((n) => f.includes(n.feeling))
  const names = (list: Note[]) => list.map((n) => n.text).join('; ')
  const out = (lines: string[], cites: Note[]): Answer => {
    const g = cites.filter((n) => n.source === 'guess').length
    if (g) lines.push(g === 1 ? `One of these is your guess, so check it with ${ctx.obj}.` : `${g} of these are your guesses, so check them with ${ctx.obj}.`)
    return { lines, noteIds: cites.map((n) => n.id) }
  }
  const unknown = none([`You haven't noted that yet, so I won't guess. Ask ${ctx.obj}, then add what you learn.`])
  if (!notes.length) return unknown
  const bad = [...by('no'), ...by('dislike')]
  const good = [...by('love'), ...by('like')]
  if (/avoid|hate|dislike|not do|don't|careful|hard no/.test(t)) return bad.length ? out([`Hard no: ${names(by('no')) || 'none noted'}`, `Dislikes: ${names(by('dislike')) || 'none noted'}`], bad) : unknown
  if (/\bdates?\b|plan|saturday|sunday|weekend|take (her|him|them)|tonight/.test(t)) {
    const pick = (['Places', 'Food', 'Dates', 'Music'] as Topic[]).map((c) => good.find((n) => n.topic === c)).filter((n): n is Note => !!n)
    if (!pick.length) return unknown
    const no = by('no').slice(0, 2)
    const lines = [`Build it around what they already enjoy: ${names(pick)}.`]
    if (no.length) lines.push(`Stay clear of: ${names(no)}.`)
    return out(lines, [...pick, ...no])
  }
  if (/gift|surprise|give|buy/.test(t)) return by('love').length ? out([`Start from what they love: ${names(by('love'))}.`, 'Something small that shows you remembered fits best.'], by('love')) : unknown
  if (/summar|everything|overview|about (her|him|them)|tell me/.test(t)) {
    return out((Object.keys(FEEL) as Feeling[]).filter((f) => by(f).length).map((f) => `${FEEL[f].label}: ${names(by(f))}`), notes.filter((n) => n.source === 'guess'))
  }
  const cat = TOPICS.find((c) => t.includes(c.toLowerCase().replace(/s$/, '')))
  const words = t.split(/[^a-zé&]+/).filter((w) => w.length > 3 && !/^(does|like|likes|love|loves|what|when|which|about|with|would|should|enjoy|kind|favou?rite)$/.test(w))
  let hits = notes.filter((n) => words.some((w) => n.text.toLowerCase().includes(w)))
  if (!hits.length && cat) hits = notes.filter((n) => n.topic === cat)
  if (!hits.length && /what.*(love|like)/.test(t) && !words.length) hits = good
  return hits.length ? out(hits.map((n) => `${FEEL[n.feeling].label}: ${n.text}`), hits) : unknown
}
