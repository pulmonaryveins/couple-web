import { liveQuery } from 'dexie'
import { getKV } from './db'
import { DEFAULT_SETTINGS, type Settings, type Theme } from './types'

// Turns the look settings into attributes on <html>; styles.css does the rest.

export const THEMES: { id: Theme; name: string; sky: string; bg: string; primary: string }[] = [
  { id: 'blush', name: 'Blush', sky: '#FFEFE9', bg: '#FFDDEA', primary: '#D8336C' },
  { id: 'lavender', name: 'Lavender', sky: '#FBEFFF', bg: '#E6DDFF', primary: '#7A4FD0' },
  { id: 'peach', name: 'Peach', sky: '#FFF6E0', bg: '#FFE3CF', primary: '#C44A2E' },
  { id: 'night', name: 'Night', sky: '#2B1B3D', bg: '#35203F', primary: '#FF8DB4' },
]

type Look = Pick<Settings, 'theme' | 'animations' | 'sounds' | 'textSize'>
let sounds = false

function apply(l: Look) {
  const d = document.documentElement.dataset
  d.theme = l.theme
  d.motion = l.animations ? 'on' : 'off'
  d.text = l.textSize
  sounds = l.sounds
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', (THEMES.find((t) => t.id === l.theme) ?? THEMES[0]).sky)
}

/** Apply the last look straight away (so there is no flash of another theme), then follow the saved settings. */
export function startLook() {
  try { apply({ ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('look') ?? '{}') }) } catch { apply(DEFAULT_SETTINGS) }
  liveQuery(() => getKV<Partial<Settings>>('settings', {})).subscribe((s) => {
    const { theme, animations, sounds, textSize } = { ...DEFAULT_SETTINGS, ...s }
    const look: Look = { theme, animations, sounds, textSize }
    apply(look)
    try { localStorage.setItem('look', JSON.stringify(look)) } catch { /* private mode: only the flash-free start is lost */ }
  })
  document.addEventListener('click', (e) => { if ((e.target as Element).closest?.('button, label, select')) blip('tap') })
}

const TUNES = { tap: [520], ok: [523, 659, 784], bad: [220, 165] }
let audio: AudioContext | undefined

/** Short soft blips, off unless turned on in Preferences. */
export function blip(kind: keyof typeof TUNES) {
  if (!sounds) return
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') audio.resume()
    TUNES[kind].forEach((hz, i) => {
      const t = audio!.currentTime + i * 0.08
      const osc = audio!.createOscillator()
      const gain = audio!.createGain()
      osc.type = 'sine'
      osc.frequency.value = hz
      gain.gain.setValueAtTime(kind === 'tap' ? 0.04 : 0.09, t)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09)
      osc.connect(gain).connect(audio!.destination)
      osc.start(t)
      osc.stop(t + 0.1)
    })
  } catch { /* no audio: stay silent */ }
}
