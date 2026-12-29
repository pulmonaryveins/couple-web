import { useId, type CSSProperties, type ReactNode } from 'react'
import type { Critter, Pal } from './types'
import { COLORS, EYES, FACEWEAR, HATS, HEART, INK, NECKWEAR } from './wear'

// Original characters and icons, drawn as SVG so they stay sharp and can move. All decorative: pair them with text.

export type Mood = 'calm' | 'happy' | 'sad' | 'sleepy'

export const BUDDIES: Record<Critter, { name: string; light: string; deep: string; ears: ReactNode }> = {
  mochi: { name: 'Mochi', light: '#E6D4FF', deep: '#B48CF2', ears: <><path d="M22 58C14 34 18 12 27 12c9 0 21 11 27 22z" /><path d="M98 58c8-24 4-46-5-46-9 0-21 11-27 22z" /></> },
  pip: { name: 'Pip', light: '#FFD3E1', deep: '#FF86AE', ears: <><ellipse cx="42" cy="25" rx="11" ry="25" transform="rotate(-10 42 25)" /><path d="M66 38C64 14 74 2 85 5c12 3 25 16 20 25-4 7-13-1-20 2-3 2-4 6-5 10z" /></> },
  biscuit: { name: 'Biscuit', light: '#FFE2BF', deep: '#FFB06B', ears: <><circle cx="30" cy="36" r="16" /><circle cx="90" cy="36" r="16" /></> },
  clover: { name: 'Clover', light: '#D3F5DF', deep: '#7FD3A4', ears: <><path d="M59 32C38 32 29 20 31 8c16-2 28 7 28 24z" /><path d="M61 32c0-15 10-24 26-21 1 13-9 22-26 21z" /></> },
}

const line = { fill: 'none', stroke: INK, strokeWidth: 4, strokeLinecap: 'round' } as const

const FACE: Record<Exclude<Mood, 'calm'>, ReactNode> = {
  happy: <><path d="M38 72q7-10 14 0M68 72q7-10 14 0" {...line} /><path d="M51 80h18q-1 13-9 13t-9-13z" fill={INK} /><path d="M55 89q5-4 10 0-2 4-5 4t-5-4z" fill="#FF7FA6" /></>,
  sad: <><ellipse cx="45" cy="73" rx="5.5" ry="7.5" fill={INK} /><ellipse cx="75" cy="73" rx="5.5" ry="7.5" fill={INK} /><path d="M36 61l12-5M84 61l-12-5" {...line} /><path d="M53 90q7-7 14 0" {...line} /><path d="M86 80q7 10 0 13-7-3 0-13z" fill="#8CC9FF" /></>,
  sleepy: <><path d="M38 71q7 7 14 0M68 71q7 7 14 0" {...line} /><ellipse cx="60" cy="86" rx="4" ry="5" fill={INK} /></>,
}

export function Buddy({ kind, color, eyes, hat, face, neck, size, mood = 'calm', className, style, x, y }: Pal & { size: number; mood?: Mood; className?: string; style?: CSSProperties; x?: number; y?: number }) {
  const id = useId()
  const b = BUDDIES[kind] ?? BUDDIES.mochi
  const c = COLORS[color ?? ''] ?? b
  return (
    <svg className={`buddy ${className ?? ''}`} style={style} x={x} y={y} width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <radialGradient id={id} cx=".35" cy=".2" r=".95"><stop offset="0" stopColor={c.light} /><stop offset="1" stopColor={c.deep} /></radialGradient>
      <g fill={`url(#${id})`}>
        <g className="ears">{b.ears}</g>
        <path d="M60 28c31 0 47 23 47 50 0 27-16 36-47 36S13 105 13 78c0-27 16-50 47-50z" />
      </g>
      <ellipse cx="60" cy="104" rx="24" ry="8" fill="#fff" opacity=".35" />
      <path d="M27 58c4-12 13-19 24-20" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".65" />
      <ellipse cx="31" cy="83" rx="8" ry="5" fill="#FF5C8D" opacity=".38" /><ellipse cx="89" cy="83" rx="8" ry="5" fill="#FF5C8D" opacity=".38" />
      {mood === 'calm' ? <><g className="blink">{(EYES[eyes ?? ''] ?? EYES.round).art}</g><path d="M54 83q6 6 12 0" {...line} /></> : FACE[mood]}
      {FACEWEAR[face ?? '']?.art}{NECKWEAR[neck ?? '']?.art}{HATS[hat ?? '']?.art}
    </svg>
  )
}

const FULL = 12

const pawColor = (p: Pal) => (COLORS[p.color ?? ''] ?? BUDDIES[p.kind] ?? BUDDIES.mochi).deep
const Spark = ({ x, y, s, late }: { x: number; y: number; s: number; late?: boolean }) => <g transform={`translate(${x} ${y}) scale(${s})`}><path className={late ? 'twinkle late' : 'twinkle'} d="M0-10C1-3 3-1 10 0 3 1 1 3 0 10-1 3-3 1-10 0-3-1-1-3 0-10z" /></g>

// Cloud banks as [x, y, radius]: uneven on purpose, piled up at the sides and low in the middle.
const BACK = [[-2, 226, 30], [36, 238, 24], [118, 244, 24], [150, 238, 30], [186, 246, 24], [216, 240, 27], [250, 246, 25], [352, 236, 25], [392, 222, 31]]
const FRONT = [[-6, 250, 37], [104, 262, 21], [30, 262, 27], [68, 268, 35], [180, 278, 21], [140, 274, 31], [288, 266, 20], [216, 280, 26], [250, 272, 32], [362, 262, 25], [324, 270, 36], [398, 250, 38]]
const Puffs = ({ at }: { at: number[][] }) => <g className="cloud"><rect x="-30" y="272" width="450" height="60" />{at.map(([x, y, rad]) => <circle key={x} cx={x} cy={y} r={rad} />)}</g>

/** Home centrepiece: both buddies cuddle a heart that fills up as you note things they love. */
export function HeartHero({ loves, caption, me, them, paired }: { loves: number; caption: string; me: Pal; them: Pal; paired: boolean }) {
  const id = useId()
  const level = 92 - Math.min(1, loves / FULL) * 82   // y of the liquid's surface, in heart units
  return (
    <svg className="hero" viewBox="0 0 390 250" role="img" aria-label={loves ? `${loves} ${caption}` : 'Nothing noted yet'}>
      <defs>
        <clipPath id={`${id}c`}><path d={HEART} /></clipPath>
        <clipPath id={`${id}t`}><rect width="390" height="260" y={10 + (level + 3) * 2.2} /></clipPath>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2=".2" y2="1"><stop offset="0" stopColor="#FF7FAB" /><stop offset=".35" stopColor="#E23E79" /><stop offset="1" stopColor="#C4245A" /></linearGradient>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stopColor="#FFF6FA" /><stop offset="1" stopColor="#FFBBD3" /></linearGradient>
        <linearGradient id={`${id}f`} gradientUnits="userSpaceOnUse" x1="0" y1="256" x2="0" y2="326"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <mask id={`${id}m`} maskUnits="userSpaceOnUse" x="-10" y="180" width="410" height="150"><rect x="-10" y="180" width="410" height="150" fill={`url(#${id}f)`} /></mask>
        <radialGradient id={`${id}h`}><stop offset="0" stopColor="#FF8DB4" stopOpacity=".6" /><stop offset=".55" stopColor="#FF8DB4" stopOpacity=".22" /><stop offset="1" stopColor="#FF8DB4" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse className="halo" cx="195" cy="110" rx="190" ry="130" fill={`url(#${id}h)`} />
      <g className="sparks"><Spark x={44} y={64} s={.8} /><Spark x={82} y={26} s={.5} late /><Spark x={342} y={44} s={.9} late /><Spark x={312} y={14} s={.45} /><Spark x={24} y={116} s={.4} late /><Spark x={368} y={98} s={.5} /></g>
      <g className="floaters" fill="#FF8DB4">{[[60, 78, .17], [318, 72, .2], [186, 4, .16]].map(([x, y, s], i) => <g key={i} transform={`translate(${x} ${y}) scale(${s})`}><path d={HEART} /></g>)}</g>
      <g className="big-heart">
        <g transform="translate(85 10) scale(2.2)">
          <path d={HEART} fill={`url(#${id}g)`} stroke="#fff" strokeWidth="3.500" />
          <g clipPath={`url(#${id}c)`}>
            <g style={{ transform: `translateY(${level}px)` }} className="level"><path className="wave" d="M-100 3q12.5-6 25 0t25 0 25 0 25 0 25 0 25 0 25 0 25 0V110H-100z" fill={`url(#${id}l)`} /></g>
            <path d="M13 31C13 19 20 13 29 12.500" fill="none" stroke="#fff" strokeWidth="4.500" strokeLinecap="round" opacity=".9" /><circle cx="37" cy="13" r="2.200" fill="#fff" opacity=".9" />
          </g>
        </g>
        {loves ? <>{[false, true].map((wet) => (   // drawn twice so the number turns white where the liquid covers it
          <g key={String(wet)} className={wet ? 'hero-text wet' : 'hero-text'} clipPath={wet ? `url(#${id}t)` : undefined}>
            <text x="195" y="93" className="hero-number">{loves}</text>
          </g>
        ))}<g className={loves >= 7 ? 'hero-text wet' : 'hero-text'}><text x="195" y="116" className="hero-caption">{caption}</text></g></> : (
          <g className="hero-text">
            <circle cx="195" cy="77" r="23" fill="#D8336C" /><path d="M195 67v20M185 77h20" stroke="#fff" strokeWidth="4.500" strokeLinecap="round" />
            <text x="195" y="122" className="hero-caption">{caption}</text>
          </g>
        )}
      </g>
      <g mask={`url(#${id}m)`} opacity=".5"><Puffs at={BACK} /></g>
      {/* Leaning in, one paw each on the heart */}
      <g transform="rotate(9 84 240)"><g className="sway"><Buddy {...me} mood="happy" size={134} x={10} y={110} /><ellipse cx="131" cy="192" rx="13" ry="10" fill={pawColor(me)} transform="rotate(-22 131 192)" /></g></g>
      <g transform="rotate(-9 306 240)"><g className="sway late"><Buddy {...them} mood={paired ? 'happy' : 'calm'} size={134} x={248} y={110} /><ellipse cx="261" cy="192" rx="13" ry="10" fill={pawColor(them)} transform="rotate(22 261 192)" /></g></g>
      <g mask={`url(#${id}m)`}><Puffs at={FRONT} /></g>
    </svg>
  )
}

/** Pairing: both buddies on their own cloud, joined by a dotted line with a heart. */
export function PairScene({ me, them, mood = 'calm', only }: { me: Pal; them: Pal; mood?: Mood; only?: 'me' }) {
  if (only) return (
    <svg className="pair-scene" viewBox="0 0 390 200" aria-hidden="true">
      <g className="cloud" opacity=".6"><ellipse cx="62" cy="62" rx="36" ry="12" /><ellipse cx="72" cy="53" rx="18" ry="13" /><ellipse cx="330" cy="44" rx="32" ry="10" /><ellipse cx="321" cy="36" rx="16" ry="12" /></g>
      <Buddy key={me.kind} {...me} mood={mood} size={156} x={117} y={14} className="sway" />
      <g className="cloud"><ellipse cx="195" cy="174" rx="100" ry="19" /><ellipse cx="150" cy="163" rx="38" ry="16" /><ellipse cx="240" cy="165" rx="36" ry="14" /></g>
    </svg>
  )
  return (
    <svg className="pair-scene" viewBox="0 0 390 250" aria-hidden="true">
      <g className="cloud" opacity=".6"><ellipse cx="52" cy="50" rx="36" ry="12" /><ellipse cx="62" cy="41" rx="18" ry="13" /></g>
      <g className="cloud late" opacity=".6"><ellipse cx="342" cy="34" rx="32" ry="10" /><ellipse cx="333" cy="26" rx="16" ry="12" /></g>
      <path className="link-line" d="M112 88C130 24 260 24 278 88" />
      <g transform="translate(167 12) scale(.56)"><g className="heartbeat"><path d={HEART} fill="#F0427C" stroke="#fff" strokeWidth="9" paintOrder="stroke" strokeLinejoin="round" /><path d="M15 31c0-10 6-16 14-17" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity=".75" /></g></g>
      <Buddy {...me} mood={mood} size={142} x={38} y={84} className="sway" />
      <Buddy {...them} mood={mood} size={142} x={210} y={84} className="sway late" />
      <g className="cloud"><ellipse cx="109" cy="226" rx="84" ry="18" /><ellipse cx="72" cy="216" rx="34" ry="15" /><ellipse cx="146" cy="218" rx="32" ry="13" /><ellipse cx="281" cy="226" rx="84" ry="18" /><ellipse cx="246" cy="218" rx="32" ry="13" /><ellipse cx="320" cy="216" rx="34" ry="15" /></g>
    </svg>
  )
}

const face = (mouth: string, bg: string) => <><circle cx="12" cy="12" r="10" fill={bg} /><circle cx="8.500" cy="10" r="1.500" fill={INK} /><circle cx="15.500" cy="10" r="1.500" fill={INK} /><path d={mouth} fill="none" stroke={INK} strokeWidth="1.800" strokeLinecap="round" /></>
const s = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const tint = { fill: 'currentColor', opacity: .22 }

const ICONS = {
  home: <><path d="M4 11l8-7 8 7v7a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 18z" {...tint} /><path d="M4 11l8-7 8 7v7a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 18zM9.500 20v-4a2.500 2.500 0 0 1 5 0v4" {...s} /></>,
  notes: <><rect x="4.500" y="3.500" width="15" height="17" rx="4" {...tint} /><rect x="4.500" y="3.500" width="15" height="17" rx="4" {...s} /><path d="M8.500 9h7M8.500 13h7M8.500 16.800h3.500" {...s} /></>,
  dates: <><rect x="3.500" y="5" width="17" height="15.500" rx="4" {...tint} /><path d="M8 3v4M16 3v4M4 10.500h16" {...s} /><rect x="3.500" y="5" width="17" height="15.500" rx="4" {...s} /><circle cx="12" cy="15.300" r="1.600" fill="currentColor" /></>,
  ask: <><path d="M12 4c5 0 8.500 3 8.500 7.200S17 18.500 12 18.500c-1 0-2-.1-2.900-.4L5 20.500l.7-4.200c-1.400-1.300-2.200-3-2.200-5.100C3.500 7 7 4 12 4z" {...tint} /><path d="M12 4c5 0 8.500 3 8.500 7.200S17 18.500 12 18.500c-1 0-2-.1-2.900-.4L5 20.500l.7-4.200c-1.400-1.300-2.200-3-2.200-5.100C3.500 7 7 4 12 4zM8.500 11.300h0M12 11.300h0M15.500 11.300h0" {...s} /></>,
  gear: <><path d="M5 7h7M17 7h2M5 12h2M12 12h7M5 17h7M17 17h2" {...s} /><g fill="currentColor"><circle cx="14.500" cy="7" r="2.500" /><circle cx="9.500" cy="12" r="2.500" /><circle cx="14.500" cy="17" r="2.500" /></g></>,
  chest: <><rect x="3.500" y="4" width="17" height="6" rx="2.500" {...tint} /><path d="M5 10v7.500A2.500 2.500 0 0 0 7.500 20h9a2.500 2.500 0 0 0 2.500-2.500V10M10 14h4" {...s} /><rect x="3.500" y="4" width="17" height="6" rx="2.500" {...s} /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="4" {...tint} /><rect x="3" y="5" width="18" height="14" rx="4" {...s} /><path d="M4 8l8 5.500L20 8" {...s} /></>,
  lock: <><rect x="5" y="10.500" width="14" height="10" rx="3.500" {...tint} /><rect x="5" y="10.500" width="14" height="10" rx="3.500" {...s} /><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500" {...s} /></>,
  camera: <><path d="M3 10a3 3 0 0 1 3-3h1.500l1.300-2h6.400l1.300 2H18a3 3 0 0 1 3 3v6.500a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" {...s} /><circle cx="12" cy="13" r="3.500" {...tint} /><circle cx="12" cy="13" r="3.500" {...s} /></>,
  picture: <><rect x="3" y="4" width="18" height="16" rx="4" {...s} /><path d="M4 17l4.500-5 3.500 3.500 3-2.500 5 4.500c-.5 1-1.500 1.800-3 1.800H7c-1.500 0-2.700-1-3-2.300z" {...tint} /><path d="M4 17l4.500-5 3.500 3.500 3-2.500 5 4" {...s} /><circle cx="15.500" cy="8.800" r="1.500" fill="currentColor" /></>,
  love: <g transform="translate(1 1.500) scale(.22 .235)"><path d={HEART} fill="#F0427C" /><path d="M16 32c0-10 6-16 14-17" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" opacity=".75" /></g>,
  like: face('M8 14.500q4 4 8 0', '#FFD36E'),
  dislike: face('M8.500 16.500q3.500-3.500 7 0', '#B9C6F2'),
  no: <><circle cx="12" cy="12" r="10" fill="#A24BC4" /><path d="M8 12h8" stroke="#fff" strokeWidth="3" strokeLinecap="round" /></>,
  plus: <path d="M12 5v14M5 12h14" {...s} strokeWidth="3" />,
  minus: <path d="M5 12h14" {...s} strokeWidth="3" />,
  clock: <><circle cx="12" cy="12" r="8.5" {...tint} /><circle cx="12" cy="12" r="8.5" {...s} /><path d="M12 7.5V12l3 2" {...s} /></>,
  x: <path d="M6 6l12 12M18 6L6 18" {...s} strokeWidth="3" />,
  check: <path d="M5 12.500l4.500 4.500L19 7.500" {...s} strokeWidth="3" />,
  prev: <path d="M14.500 5l-7 7 7 7" {...s} strokeWidth="2.600" />,
  next: <path d="M9.500 5l7 7-7 7" {...s} strokeWidth="2.600" />,
  send: <path d="M12 19V5M6 11l6-6 6 6" {...s} strokeWidth="2.800" />,
  sparkle: <path d="M11 3c1 5 3 7 8 8-5 1-7 3-8 8-1-5-3-7-8-8 5-1 7-3 8-8zM19 2c.4 1.900 1.100 2.600 3 3-1.900.4-2.600 1.100-3 3-.4-1.900-1.100-2.600-3-3 1.900-.4 2.600-1.100 3-3z" fill="currentColor" />,
}
export type IconName = keyof typeof ICONS

export const Icon = ({ name, size = 22, className, style }: { name: IconName; size?: number; className?: string; style?: CSSProperties }) => (
  <svg className={`icon ${className ?? ''}`} style={style} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">{ICONS[name]}</svg>
)
