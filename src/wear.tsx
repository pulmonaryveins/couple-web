import type { ReactNode } from 'react'

// Everything a buddy can wear. Drawn on the same 120 x 120 grid as the body: head top (60, 28), eyes at y 70, neck near y 102.
// The keys are saved in settings, so don't rename them.

export const INK = '#3A2233'
export const HEART = 'M50 88C18 66 4 48 4 29 4 13 16 4 28 4c10 0 18 5 22 14C54 9 62 4 72 4c12 0 24 9 24 25 0 19-14 37-46 59z'

interface Item { name: string; art: ReactNode }

export const COLORS: Record<string, { name: string; light: string; deep: string }> = {
  lilac: { name: 'Lilac', light: '#E6D4FF', deep: '#B48CF2' },
  pink: { name: 'Pink', light: '#FFD3E1', deep: '#FF86AE' },
  peach: { name: 'Peach', light: '#FFE2BF', deep: '#FFB06B' },
  mint: { name: 'Mint', light: '#D3F5DF', deep: '#7FD3A4' },
  sky: { name: 'Sky', light: '#D2EAFF', deep: '#7DB8F5' },
  butter: { name: 'Butter', light: '#FFF3BF', deep: '#F7CB4D' },
  coral: { name: 'Coral', light: '#FFD0C4', deep: '#FF7E66' },
  cocoa: { name: 'Cocoa', light: '#E3C4AE', deep: '#A87858' },
  cloud: { name: 'Cloud', light: '#FFFFFF', deep: '#CFC3DC' },
}

const curve = { fill: 'none', stroke: INK, strokeWidth: 4, strokeLinecap: 'round' } as const
const round = (x: number) => <><ellipse cx={x} cy="70" rx="6" ry="9" fill={INK} /><circle cx={x + 2} cy="66" r="2.400" fill="#fff" /></>
const big = (x: number) => <><ellipse cx={x} cy="70" rx="8.500" ry="11" fill={INK} /><circle cx={x + 3} cy="65" r="3.600" fill="#fff" /><circle cx={x - 3} cy="75" r="2" fill="#fff" /></>

/** Open eyes. Happy, sad and sleepy faces keep their own. */
export const EYES: Record<string, Item> = {
  round: { name: 'Round', art: <>{round(45)}{round(75)}</> },
  sparkle: { name: 'Sparkle', art: <>{big(45)}{big(75)}</> },
  lashes: { name: 'Lashes', art: <>{round(45)}{round(75)}<path d="M39 64l-6-4M38 69l-7-1M81 64l6-4M82 69l7-1" {...curve} strokeWidth="3" /></> },
  wink: { name: 'Wink', art: <>{round(45)}<path d="M68 71q7-8 14 0" {...curve} /></> },
}

const bow = (a: string, b: string) => <><path d="M60 30C50 15 34 17 34 30s16 15 26 0zM60 30c10-15 26-13 26 0s-16 15-26 0z" fill={a} /><circle cx="60" cy="30" r="6" fill={b} /></>

export const HATS: Record<string, Item> = {
  bow: { name: 'Bow', art: bow('#FF5C8D', '#C4245A') },
  flower: { name: 'Flower', art: <g transform="translate(84 36)"><g fill="#fff" stroke="#F3C3D6" strokeWidth="1">{[0, 72, 144, 216, 288].map((a) => <circle key={a} cx="0" cy="-9" r="7.500" transform={`rotate(${a})`} />)}</g><circle r="5.500" fill="#FFC93C" /></g> },
  cap: { name: 'Cap', art: <><path d="M29 43C29 13 91 13 91 43z" fill="#4F7DF0" /><path d="M58 43c4-9 34-10 46-3 7 4 5 8-2 8-14 0-28-1-44-5z" fill="#2F5BC9" /><circle cx="60" cy="20" r="3.500" fill="#2F5BC9" /></> },
  beanie: { name: 'Beanie', art: <><circle cx="60" cy="13" r="9" fill="#FFF1F7" /><path d="M29 42C29 12 91 12 91 42z" fill="#7A4FD0" /><rect x="24" y="36" width="72" height="13" rx="6.500" fill="#9D78E8" /></> },
  crown: { name: 'Crown', art: <><path d="M34 41L29 15l17 11L60 7l14 19 17-11-5 26q-26 7-52 0z" fill="#FFC93C" /><circle cx="60" cy="33" r="4" fill="#D8336C" /><circle cx="44" cy="34" r="3" fill="#7DB8F5" /><circle cx="76" cy="34" r="3" fill="#7DB8F5" /></> },
  party: { name: 'Party hat', art: <><path d="M60 7L39 40q21 7 42 0z" fill="#FF7FA6" /><path d="M52 20l19 5 4 7-28-5zM44 32l36 6 1 2q-9 3-20 3l-20-5z" fill="#FFE27A" /><circle cx="60" cy="8" r="6" fill="#7DB8F5" /></> },
}

export const FACEWEAR: Record<string, Item> = {
  glasses: { name: 'Glasses', art: <g fill="rgba(255,255,255,.28)" stroke={INK} strokeWidth="3"><circle cx="44" cy="70" r="13.500" /><circle cx="76" cy="70" r="13.500" /><path d="M57.500 69q2.500-3 5 0" fill="none" /></g> },
  shades: { name: 'Heart shades', art: <>{[29, 61].map((x) => <g key={x} transform={`translate(${x} 56) scale(.3)`}><path d={HEART} fill="#D8336C" stroke="#fff" strokeWidth="6" /><path d="M16 30c0-9 5-14 12-15" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" /></g>)}<path d="M57 68h6" stroke="#fff" strokeWidth="3" /></> },
  freckles: { name: 'Freckles', art: <g fill={INK} opacity=".5"><circle cx="27" cy="82" r="1.800" /><circle cx="33" cy="80" r="1.800" /><circle cx="32" cy="86" r="1.800" /><circle cx="93" cy="82" r="1.800" /><circle cx="87" cy="80" r="1.800" /><circle cx="88" cy="86" r="1.800" /></g> },
  stars: { name: 'Star cheeks', art: <g fill="#FFC93C">{[31, 89].map((x) => <path key={x} transform={`translate(${x} 83)`} d="M0-8l2.400 5 5.600.700-4 3.900 1 5.500-5-2.700-5 2.700 1-5.500-4-3.900 5.600-.700z" />)}</g> },
  moustache: { name: 'Mustache', art: <path d="M60 82c-5-6-18-5-20 3 8 4 16 3 20 0 4 3 12 4 20 0-2-8-15-9-20-3z" fill={INK} /> },
}

const collar = <path d="M19 91c24 15 58 15 82 0" fill="none" stroke="#C4245A" strokeWidth="5" strokeLinecap="round" />

export const NECKWEAR: Record<string, Item> = {
  scarf: { name: 'Scarf', art: <><path d="M75 100h15l3 15q-9 4-16 1z" fill="#C4245A" /><path d="M16 88c26 15 62 15 88 0l1 10c-28 15-62 15-90 0z" fill="#E5486D" /></> },
  tie: { name: 'Bow tie', art: <g transform="translate(18 82) scale(.7)">{bow('#4F7DF0', '#2F5BC9')}</g> },
  bell: { name: 'Bell', art: <>{collar}<circle cx="60" cy="107" r="7.500" fill="#FFC93C" /><path d="M54 107h12M60 108v5" stroke="#8A5A00" strokeWidth="2" /></> },
  locket: { name: 'Heart locket', art: <>{collar}<path d={HEART} transform="translate(50 98) scale(.2)" fill="#FFC93C" stroke="#8A5A00" strokeWidth="6" /></> },
}
