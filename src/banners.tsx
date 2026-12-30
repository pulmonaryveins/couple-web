import { useId, useState, type CSSProperties, type ReactNode } from 'react'
import { deletePhotos, savePhotos, usePhotoUrls } from './lib/photos'
import { PickerSheet } from './pickers'
import { bannerPhoto, type Note, type SharedNote, type Topic } from './types'
import { Icon } from './art'
import { Loading } from './ui'
import { COLORS, HEART } from './wear'

// The scene a note card is painted with. A note stores one short string, so don't rename any key here:
//   nothing          picked to suit the topic
//   'ramen'          a ready-made scene (READY)
//   'own:pink:heart' made by the user: a color from TINTS and a drawing from DRAWINGS
//   'photo:<id>'     one of their photos
//   'none'           a plain card
// Scenes are 354 x 140. White text sits on the left half, so the first color must be dark enough for it, and the
// drawing stays right of x 170. The feeling sits in the bottom right corner: keep the main thing above y 105.

const pt = { strokeLinecap: 'round', strokeLinejoin: 'round' } as const

/** Small drawings, about 40 across with 0,0 in the middle. */
const DRAWINGS: Record<string, { name: string; art: ReactNode }> = {
  heart: { name: 'Hearts', art: <g transform="translate(-18 -16) scale(.36)"><path d={HEART} fill="#F0427C" stroke="#fff" strokeWidth="8" /></g> },
  star: { name: 'Stars', art: <path d="M0-18l5.300 11.400 12.500 1.500-9.200 8.600 2.400 12.300L0 9.700l-11 6.100 2.400-12.300-9.200-8.600 12.500-1.500z" fill="#FFC93C" stroke="#fff" strokeWidth="3" {...pt} /> },
  daisy: { name: 'Daisies', art: <><g fill="#fff">{[0, 60, 120, 180, 240, 300].map((a) => <ellipse key={a} cy="-11" rx="6" ry="9" transform={`rotate(${a})`} />)}</g><circle r="6.500" fill="#FFC93C" /></> },
  tulip: { name: 'Tulips', art: <><path d="M0 2v18M0 16C-9 15-12 9-12 4 -5 4 0 9 0 16zM0 16c9-1 12-7 12-12C5 4 0 9 0 16z" fill="#6CC08B" stroke="#4FA873" strokeWidth="2.500" {...pt} /><path d="M-10-17l5 5 5-7 5 7 5-5v10a10 10 0 0 1-20 0z" fill="#F0427C" /></> },
  leaf: { name: 'Leaves', art: <><path d="M-16 14C-20-8-4-18 17-17 18 4 6 18-16 14z" fill="#5DB583" /><path d="M-18 17L8-8M-6 5l1-10M-1 0l10-1" stroke="#EAF8EF" strokeWidth="2.200" fill="none" {...pt} /></> },
  paw: { name: 'Paws', art: <g fill="#A06B4E"><path d="M0 0c7 0 13 8 12 13S5 17 0 17s-11 1-12-4S-7 0 0 0z" /><ellipse cx="-14" cy="-3" rx="4.500" ry="6" transform="rotate(-24 -14 -3)" /><ellipse cx="-5.500" cy="-11" rx="4.500" ry="6.500" /><ellipse cx="5.500" cy="-11" rx="4.500" ry="6.500" /><ellipse cx="14" cy="-3" rx="4.500" ry="6" transform="rotate(24 14 -3)" /></g> },
  ramen: { name: 'Ramen', art: <><path d="M4-6L16-20M9-5L21-17" stroke="#8A5A3C" strokeWidth="2.500" {...pt} /><ellipse cy="-3" rx="20" ry="7" fill="#FFD98A" /><path d="M-13-4q4-4 7 0t7 0" stroke="#E8A93A" strokeWidth="2.200" fill="none" {...pt} /><circle cx="8" cy="-4" r="4.500" fill="#fff" /><circle cx="8" cy="-4" r="2.200" fill="#FF9F43" /><path d="M-21-3h42C20 10 12 17 0 17S-20 10-21-3z" fill="#E5486D" /><path d="M-17 5q17 7 34 0" stroke="#fff" strokeWidth="2.500" fill="none" opacity=".8" /></> },
  berry: { name: 'Berries', art: <><path d="M0 19C-12 14-18 2-14-6-9-13 9-13 14-6 18 2 12 14 0 19z" fill="#F2385F" /><path d="M0-7c-5 3-10 2-13-2 4-2 6-4 7-8 3 0 5 1 6 3 1-2 3-3 6-3 1 4 3 6 7 8-3 4-8 5-13 2z" fill="#58B37A" /><g fill="#FFE27A"><circle cx="-6" cy="1" r="1.500" /><circle cx="6" cy="1" r="1.500" /><circle cy="6" r="1.500" /><circle cx="-5" cy="10" r="1.500" /><circle cx="5" cy="10" r="1.500" /></g></> },
  cup: { name: 'Coffee', art: <><path d="M12-3h4a6 6 0 0 1 0 12h-5" fill="none" stroke="#fff" strokeWidth="4" /><path d="M-15-7h28v12c0 8-6 12-14 12S-15 13-15 5z" fill="#fff" /><ellipse cx="-1" cy="-7" rx="14" ry="4" fill="#A06B4E" /><path d="M-6-14q-3-3 0-6M3-14q-3-3 0-6" stroke="#fff" strokeWidth="2.500" fill="none" {...pt} /><g transform="translate(-6 0) scale(.1)"><path d={HEART} fill="#F0427C" /></g></> },
  record: { name: 'Records', art: <><circle r="19" fill="#3A2233" /><circle r="14.500" fill="none" stroke="#7A5870" strokeWidth="1.500" /><circle r="10.500" fill="none" stroke="#7A5870" strokeWidth="1.500" /><circle r="7" fill="#FF7FA6" /><circle r="1.800" fill="#fff" /></> },
  tape: { name: 'Mixtapes', art: <><rect x="-21" y="-14" width="42" height="28" rx="5" fill="#7A4FD0" /><rect x="-16" y="-10" width="32" height="15" rx="3" fill="#FFF3BF" /><circle cx="-8" cy="-2" r="4.500" fill="#3A2233" /><circle cx="8" cy="-2" r="4.500" fill="#3A2233" /><circle cx="-8" cy="-2" r="1.500" fill="#fff" /><circle cx="8" cy="-2" r="1.500" fill="#fff" /><path d="M-10 14l3-6H7l3 6z" fill="#5A35A8" /></> },
  tune: { name: 'Music', art: <><path d="M-8 11V-13L13-17V7" stroke="#5B2FC0" strokeWidth="4" fill="none" {...pt} /><ellipse cx="-13" cy="12" rx="6.500" ry="5" fill="#7A4FD0" transform="rotate(-18 -13 12)" /><ellipse cx="8" cy="8" rx="6.500" ry="5" fill="#7A4FD0" transform="rotate(-18 8 8)" /></> },
  letter: { name: 'Letters', art: <><rect x="-20" y="-14" width="40" height="28" rx="4" fill="#fff" /><path d="M-19-11L0 4l19-15" stroke="#F3B6CB" strokeWidth="2.500" fill="none" {...pt} /><g transform="translate(-7 -4) scale(.14)"><path d={HEART} fill="#F0427C" /></g></> },
  popcorn: { name: 'Popcorn', art: <><g fill="#FFF3BF" stroke="#F1CF73" strokeWidth="1.500"><circle cx="-9" cy="-9" r="6.500" /><circle cx="9" cy="-9" r="6.500" /><circle cy="-14" r="7" /></g><path d="M-15-6h30l-4 25h-22z" fill="#fff" /><path d="M-15-6h7l2 25h-5zM-3-6h6l-1 25h-4zM8-6h7l-4 25H6z" fill="#E5486D" /></> },
  gift: { name: 'Gifts', art: <><rect x="-15" y="-3" width="30" height="20" rx="3" fill="#7DB8F5" /><rect x="-18" y="-9" width="36" height="9" rx="3" fill="#5C9EE6" /><path d="M-3-9h6v26h-6z" fill="#FFE27A" /><path d="M0-9c-4-10-15-9-13-3 1 3 7 3 13 3zM0-9c4-10 15-9 13-3-1 3-7 3-13 3z" fill="none" stroke="#FFE27A" strokeWidth="3.500" {...pt} /></> },
  balloon: { name: 'Balloons', art: <><path d="M0 8q-5 6 0 13" stroke="#fff" strokeWidth="2" fill="none" /><path d="M0 9l-3 4h6z" fill="#D8336C" /><ellipse cy="-5" rx="12.500" ry="15" fill="#FF6E98" /><path d="M-6-9q1-6 6-7" stroke="#fff" strokeWidth="2.500" fill="none" {...pt} /></> },
}

const at = (key: string, x: number, y: number, s = 1, r = 0) => <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>{DRAWINGS[key].art}</g>
const cloud = (x: number, y: number, s = 1, opacity = 1) => <path transform={`translate(${x} ${y}) scale(${s})`} opacity={opacity} d="M-24 10a10 10 0 0 1 3-19 14 14 0 0 1 26-3A11 11 0 0 1 22 10z" fill="#fff" />
/** Soft rings of light around a sun, a moon or the main drawing. */
const glow = (x: number, y: number, r: number, fill = '#fff') => <g fill={fill} opacity=".16"><circle cx={x} cy={y} r={r * 1.45} /><circle cx={x} cy={y} r={r} /></g>
const sun = (x: number, y: number, r: number, fill = '#FFE100') => <circle cx={x} cy={y} r={r} fill={fill} />
const moon = (x: number, y: number, r: number, fill: string, spot: string) => <><circle cx={x} cy={y} r={r} fill={fill} /><g fill={spot}><circle cx={x - r * .35} cy={y - r * .25} r={r * .17} /><circle cx={x + r * .35} cy={y + r * .25} r={r * .19} /><circle cx={x - r * .12} cy={y + r * .5} r={r * .1} /></g></>
const back = (fill = '#000', opacity = .1) => <path d="M90 140C150 78 214 82 262 98S330 92 354 78v62z" fill={fill} opacity={opacity} />
const front = (fill = '#000', opacity = .16) => <path d="M130 140q110-40 224-20v20z" fill={fill} opacity={opacity} />
const specks = (fill = '#fff') => <g fill={fill}>{[[178, 26, 1.5], [200, 52, 2], [222, 18, 1.5], [336, 24, 1.8], [186, 80, 1.5], [246, 84, 1.5], [342, 74, 2], [318, 14, 1.3], [214, 74, 1.2]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>
const birds = (fill: string, list: number[][]) => <g fill={fill}>{list.map(([x, y, s]) => <path key={x} transform={`translate(${x} ${y}) scale(${s})`} d="M-9-4Q-3-5 0 1 3-5 9-4 4-1 0 5-4-1-9-4z" />)}</g>
const burst = (x: number, y: number, r: number, c: string) => <g transform={`translate(${x} ${y})`} stroke={c} strokeWidth="3" {...pt}>{Array.from({ length: 12 }, (_, i) => <path key={i} d={`M0 ${-r * .4}V${-r}`} transform={`rotate(${i * 30})`} />)}</g>

/** A little floating ball with its own shadow. */
function Ball({ x, y, r, c }: { x: number; y: number; r: number; c: string }) {
  const id = useId()
  return <>
    <defs>
      <linearGradient id={id} x2="1" y2="1"><stop stopColor="#fff" stopOpacity=".5" /><stop offset="1" stopOpacity=".28" /></linearGradient>
      <radialGradient id={id + 's'}><stop offset=".3" stopOpacity=".22" /><stop offset="1" stopOpacity="0" /></radialGradient>
    </defs>
    <circle cx={x + r * .35} cy={y + r * .6} r={r * 1.35} fill={`url(#${id}s)`} /><circle cx={x} cy={y} r={r} fill={c} /><circle cx={x} cy={y} r={r} fill={`url(#${id})`} />
  </>
}
const balls = (c: string) => <><Ball x={186} y={34} r={8} c={c} /><Ball x={212} y={112} r={5.5} c={c} /></>

const PALE = ['cup', 'letter', 'daisy', 'popcorn', 'ramen']   // these need the yellow disc to show up
/** One big drawing on a disc of light, with small ones floating round it. */
const stage = (key: string, c: string) => <>
  {glow(274, 56, 66)}{back()}{front()}{sun(274, 56, 45, PALE.includes(key) ? '#FFE100' : '#FFF8EE')}
  {at(key, 274, 57, 1.7, -6)}{at(key, 336, 20, .5, 14)}{at(key, 214, 24, .42, -16)}<Ball x={180} y={44} r={7} c={c} /><Ball x={222} y={110} r={5} c={c} />
</>

interface Ready { name: string; bg: [string, string]; art: ReactNode }
export const READY: Record<string, Ready> = {
  ramen: { name: 'Ramen night', bg: ['#C2410F', '#FFA63D'], art: <>{glow(276, 40, 68, '#FFE27A')}{sun(276, 40, 40)}{back('#C93F17', .5)}{front('#A8300F', .55)}{at('ramen', 270, 74, 2)}<path d="M252 44q-6-7 0-13t0-12M272 42q-6-7 0-13t0-12" stroke="#fff" strokeWidth="4" fill="none" opacity=".8" {...pt} />{balls('#F58A2E')}</> },
  berries: { name: 'Strawberries', bg: ['#C01A4B', '#FF8A9A'], art: <>{glow(278, 44, 70)}{sun(296, 34, 26)}{back('#A51240', .35)}{front('#8E0F38', .45)}{at('berry', 262, 66, 1.8, -10)}{at('berry', 312, 78, 1.15, 14)}{at('berry', 214, 88, .85, 8)}{at('daisy', 334, 30, .5)}{balls('#FF7D94')}</> },
  cafe: { name: 'Coffee date', bg: ['#7A4424', '#DBA06A'], art: <>{glow(270, 52, 70, '#FFE9C7')}{sun(270, 46, 42, '#FFD35A')}{back('#5C2F17', .35)}{front('#4A2412', .5)}{at('cup', 268, 70, 2)}{cloud(330, 34, .6, .7)}{at('heart', 206, 66, .5, -14)}{at('heart', 222, 34, .36, 12)}{balls('#C98A58')}</> },
  mountains: { name: 'Mountains', bg: ['#A3307C', '#FF9A6B'], art: <>{glow(284, 42, 66, '#FFE27A')}{sun(284, 42, 32)}<path d="M150 140l64-78 40 46 32-34 68 66z" fill="#7B2C86" /><path d="M214 62l-19 23 11 5 8-8 9 9 10-8zM286 74l-14 15 9 5 5-6 8 7 8-6z" fill="#fff" /><path d="M110 140q110-42 244-14v14z" fill="#4F1D66" />{birds('#7B2C86', [[196, 34, .8], [216, 24, .6], [232, 40, .5]])}{cloud(338, 72, .6, .85)}<Ball x={178} y={58} r={6} c="#E0588A" /></> },
  beach: { name: 'Beach day', bg: ['#1766C9', '#35B6E8'], art: <>{glow(268, 44, 64)}{sun(268, 44, 34)}<path d="M100 92Q190 66 250 80t104-6v66H100z" fill="#1E86D6" opacity=".7" /><path d="M90 108q50-16 94-4t86 0 84-4v40H90z" fill="#1467B8" opacity=".75" /><g transform="translate(276 82)"><path d="M-2-42V6" stroke="#0E4B8C" strokeWidth="3" /><path d="M2-40Q28-20 28 0H2z" fill="#fff" /><path d="M-5-32Q-22-14-24 0H-5z" fill="#D8F1FF" /><path d="M-30 5h64q-8 16-20 16h-26q-12 0-18-16z" fill="#F2385F" /></g><path d="M120 126q40-14 90-4t80 0 64-2v20H120z" fill="#0F55A0" opacity=".85" />{cloud(206, 32, .75, .95)}{cloud(332, 26, .6, .6)}<Ball x={176} y={66} r={7} c="#4DB4EE" /></> },
  city: { name: 'City lights', bg: ['#3A2380', '#D0509A'], art: <>{specks('#FFE9B8')}{glow(286, 38, 58, '#FFE27A')}{moon(286, 38, 28, '#FFE100', '#F2BE00')}<path d="M150 140V96h22V74h26v26h16V58h28v40h18V82h30v18h18V66h26v30h20v44z" fill="#2A1660" /><g fill="#FFD34E">{[[178, 82], [188, 94], [220, 68], [230, 80], [220, 92], [268, 90], [280, 102], [314, 76], [324, 88], [158, 104], [340, 104], [204, 108], [250, 108]].map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="5" height="6" rx="1" />)}</g><path d="M120 140q110-24 234-10v10z" fill="#1C0E47" /><Ball x={192} y={42} r={7} c="#8B4FD0" /></> },
  records: { name: 'Record shop', bg: ['#8A2BB8', '#6E55E8'], art: <>{glow(274, 60, 72)}<g transform="translate(274 58)"><circle r="48" fill="#2B1660" /><circle r="39" fill="none" stroke="#6B4BC0" strokeWidth="1.500" /><circle r="30" fill="none" stroke="#6B4BC0" strokeWidth="1.500" /><circle r="17" fill="#FFE100" /><circle r="4" fill="#2B1660" /></g>{back('#4A2CB0', .55)}{front('#35208A', .6)}<g transform="translate(204 44)" stroke="#fff" strokeWidth="4.500" fill="none" {...pt}><path d="M-8 11V-13L13-17V7" /><ellipse cx="-13" cy="12" rx="5" ry="3.500" fill="#fff" /><ellipse cx="8" cy="8" rx="5" ry="3.500" fill="#fff" /></g><Ball x={220} y={104} r={7} c="#C065E0" /><Ball x={334} y={20} r={5} c="#C065E0" /></> },
  mixtape: { name: 'Mixtape', bg: ['#0B7873', '#4FE0B8'], art: <>{glow(270, 56, 70)}{sun(300, 28, 24)}{back('#075E5B', .4)}{front('#064B4A', .5)}{at('tape', 264, 64, 2.1, -8)}{at('tune', 206, 48, .7, -8)}{at('star', 338, 58, .4, 10)}{balls('#3CC9A4')}</> },
  melody: { name: 'Melody', bg: ['#3D3AB8', '#5FB4FF'], art: <>{glow(286, 42, 62)}{sun(286, 42, 32)}<g fill="none" stroke="#fff" strokeWidth="2" opacity=".55">{[50, 62, 74, 86, 98].map((y) => <path key={y} d={`M120 ${y}q60-26 118 0t116-6`} />)}</g>{front('#24218A', .5)}<g fill="#fff" stroke="#fff" strokeWidth="4" {...pt}>{[[206, 66], [250, 84], [306, 76]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}><ellipse rx="6" ry="4.500" /><path d="M6-1v-28q8 3 9 12" fill="none" /></g>)}</g><Ball x={182} y={32} r={7} c="#6C8CF5" /><Ball x={226} y={114} r={5} c="#6C8CF5" /></> },
  sunny: { name: 'Sunny hill', bg: ['#1E7A30', '#A5DE2F'], art: <>{glow(284, 34, 62, '#FFF36B')}{sun(284, 34, 32)}{back('#5FC22D', .8)}{front('#2F9A35', .9)}<g transform="translate(232 82)"><path d="M0 24V-4" stroke="#7A4B24" strokeWidth="4" {...pt} /><circle cy="-14" r="20" fill="#1F8636" /><g fill="#FFE100"><circle cx="-7" cy="-18" r="2.500" /><circle cx="8" cy="-11" r="2.500" /><circle cx="4" cy="-24" r="2.500" /><circle cx="-4" cy="-6" r="2.500" /></g></g>{birds('#1F6B2C', [[186, 40, .8], [204, 28, .6], [174, 28, .5]])}{cloud(334, 72, .6, .9)}<Ball x={188} y={100} r={7} c="#7ED03A" /></> },
  rainbow: { name: 'Rainbow', bg: ['#2468C4', '#8FD8FF'], art: <><g fill="none" strokeWidth="9">{['#FF5E7A', '#FF9F43', '#FFE100', '#4FD08A', '#5AA8FF', '#9B6BF0'].map((c, i) => <circle key={c} cx="268" cy="104" r={84 - i * 9} stroke={c} />)}</g>{back('#1A55A8', .35)}{front('#134488', .5)}{cloud(196, 100, 1)}{cloud(330, 98, .9, .9)}{at('star', 334, 20, .45, 12)}<Ball x={184} y={36} r={7} c="#5AA8F0" /></> },
  stars: { name: 'Lucky stars', bg: ['#5A2FBE', '#C06BF0'], art: <>{specks()}{glow(272, 54, 66, '#FFE27A')}{back('#3C1E94', .4)}{front('#2B1578', .55)}{at('star', 272, 56, 2.2, -8)}{at('star', 214, 82, .8, 14)}{at('star', 326, 28, .7, 16)}{at('star', 218, 28, .5, -10)}{balls('#9A5AE6')}</> },
  hearts: { name: 'Big heart', bg: ['#C9195A', '#FF7E8A'], art: <>{glow(274, 54, 72)}<g transform="translate(230 10) scale(.88)"><path d={HEART} fill="#fff" /><path d="M20 30c0-7 4-11 10-12" stroke="#FFC2D3" strokeWidth="7" fill="none" {...pt} /></g>{back('#C2185B', .35)}{front('#9E0F48', .45)}{cloud(222, 98, 1, .95)}{cloud(332, 88, .9, .8)}<Ball x={196} y={34} r={8} c="#FF6F96" /><Ball x={336} y={24} r={5} c="#FF9DB5" /></> },
  letters: { name: 'Love letters', bg: ['#B8325A', '#FFB08A'], art: <>{glow(270, 54, 70, '#FFE9C7')}{sun(302, 28, 26)}{back('#96224A', .35)}{front('#7C193C', .5)}{at('letter', 262, 62, 2, -8)}{at('heart', 322, 60, .7, 14)}{at('heart', 208, 40, .55, -14)}{at('letter', 206, 86, .6, 12)}{balls('#F07E8A')}</> },
  tulips: { name: 'Tulip garden', bg: ['#0C7568', '#8BE38F'], art: <>{glow(290, 32, 58, '#FFF36B')}{sun(290, 32, 28)}{back('#2FAF6C', .85)}{at('tulip', 206, 84, 1, -6)}{at('tulip', 238, 72, 1.35, 4)}{at('tulip', 272, 82, 1.1, -4)}{at('tulip', 304, 76, 1.25, 6)}{at('tulip', 336, 84, 1, -5)}{front('#15804F', .95)}{cloud(212, 28, .7, .95)}<Ball x={180} y={52} r={6} c="#55C98C" /></> },
  movies: { name: 'Movie night', bg: ['#6B27B0', '#4B32C8'], art: <>{specks()}{glow(284, 42, 62, '#FFE100')}{moon(284, 42, 36, '#FFE100', '#F2BE00')}<path d="M140 140l46-46 24 24 34-40 34 38 26-24 50 40v8z" fill="#3A1F96" opacity=".8" />{front('#2B1578', 1)}{at('popcorn', 236, 78, 1.5, -8)}{cloud(318, 74, 1)}{cloud(204, 48, .7, .45)}<Ball x={178} y={44} r={7} c="#A45CE6" /></> },
  picnic: { name: 'Picnic', bg: ['#1D7A4A', '#C9E04A'], art: <>{glow(296, 32, 58, '#FFF36B')}{sun(296, 32, 28)}{back('#54B848', .85)}{front('#2B8F42', .95)}<g transform="translate(254 78)"><path d="M-22-8Q-20-38 0-38T22-8" fill="none" stroke="#8A4F24" strokeWidth="5" /><path d="M-32-10h64l-6 30q-26 6-52 0z" fill="#D98B45" /><path d="M-29 0h58M-27 10h54M-14-8l3 29M0-8v31M14-8l-3 29" stroke="#A9632B" strokeWidth="2" /><path d="M-34-14h68v9l-9 9-8-9-9 9-8-9-9 9-8-9-9 9-8-9z" fill="#F2385F" /></g>{at('daisy', 206, 104, .6)}{at('daisy', 196, 78, .4)}{at('daisy', 318, 88, .55)}{cloud(216, 28, .65, .95)}<Ball x={180} y={48} r={6} c="#6FC45A" /></> },
  fireworks: { name: 'Fireworks', bg: ['#2A1C78', '#A8359C'], art: <>{specks()}{glow(272, 50, 58, '#FFE100')}{burst(272, 50, 34, '#FFE100')}{burst(212, 40, 20, '#FF7FA6')}{burst(330, 78, 18, '#7DE0F5')}{burst(222, 90, 13, '#B79CF0')}{burst(328, 22, 13, '#8FF0B0')}{back('#1C1058', .5)}{front('#140A42', .8)}<Ball x={182} y={72} r={6} c="#7C48C8" /></> },
  clouds: { name: 'Soft clouds', bg: ['#2F62B8', '#A9D4FF'], art: <>{glow(290, 36, 60)}{sun(290, 36, 30)}{cloud(212, 36, .8, .55)}{cloud(250, 66, 1.5, .95)}{cloud(326, 74, 1.2, .8)}{cloud(202, 92, 1, .7)}{cloud(290, 112, 2, .45)}{cloud(222, 124, 1.6, .4)}<Ball x={182} y={60} r={7} c="#6AA6EC" /></> },
  moon: { name: 'Quiet night', bg: ['#1C3FA8', '#2C86DC'], art: <>{specks()}{glow(276, 30, 62)}{moon(276, 30, 32, '#CFE6FF', '#A9CDF5')}<path d="M150 140l58-70 38 42 34-38 74 66z" fill="#1A3690" /><path d="M208 70l-18 22 11 5 8-8 9 9 9-7zM280 74l-14 16 9 4 6-6 8 7 8-6z" fill="#fff" />{front('#122770', 1)}<Ball x={176} y={56} r={7} c="#4C8CE8" /></> },
  leaves: { name: 'Green leaves', bg: ['#1F6E52', '#7FD88A'], art: <>{glow(278, 48, 66, '#F3FFB8')}{sun(268, 54, 45, '#F6FFD0')}{back('#175A42', .4)}{front('#0F4633', .6)}<g transform="translate(262 60) rotate(-8) scale(2)">{DRAWINGS.leaf.art}</g>{at('leaf', 212, 80, .95, 24)}{at('leaf', 330, 74, .8, 60)}{at('leaf', 214, 28, .55, -20)}{balls('#58BE84')}</> },
  paws: { name: 'Paw prints', bg: ['#A34A1C', '#FFC078'], art: <>{glow(270, 54, 70, '#FFE9C7')}{sun(270, 54, 44, '#FFF1DA')}{back('#83380F', .35)}{front('#6B2C0A', .5)}{at('paw', 270, 56, 1.8, -10)}{at('paw', 206, 88, .7, 20)}{at('paw', 218, 38, .55, -8)}{at('paw', 332, 26, .55, 24)}{balls('#F09A55')}</> },
  gifts: { name: 'Little gifts', bg: ['#C2293F', '#FF9A5C'], art: <>{glow(270, 52, 70, '#FFE27A')}{sun(270, 42, 40)}{back('#A01C33', .35)}{front('#841427', .5)}{at('gift', 262, 68, 1.9, -5)}{at('gift', 318, 82, 1.1, 8)}{at('star', 212, 50, .55, -10)}{at('star', 332, 26, .5, 12)}{balls('#F5785C')}</> },
  party: { name: 'Balloons', bg: ['#0B7873', '#3BD3A8'], art: <>{glow(276, 56, 70)}{back('#0C8580', .5)}{front('#0A6C6C', .75)}<path d="M284 80q-8 16 0 44M240 78q6 14 0 40" stroke="#fff" strokeWidth="2" fill="none" opacity=".8" /><path d="M284 78l-5 7h10zM240 74l-4 6h8z" fill="#fff" opacity=".8" /><ellipse cx="284" cy="44" rx="29" ry="35" fill="#FFE100" /><ellipse cx="240" cy="49" rx="21" ry="26" fill="#FF6E6E" /><path d="M268 34q2-13 12-16M230 42q1-9 8-12" stroke="#fff" strokeWidth="4.500" fill="none" opacity=".9" {...pt} />{cloud(332, 92, .8, .9)}<Ball x={190} y={38} r={8} c="#4FD9B0" /><Ball x={204} y={106} r={5} c="#4FD9B0" /></> },
}

/** Card colors for "Make one": the same names as the buddy colors, but strong enough for white text. */
const TINTS: Record<string, [string, string]> = {
  lilac: ['#6638C4', '#B18CF5'], pink: ['#C2195C', '#FF8FB0'], peach: ['#AE4714', '#FFB066'], mint: ['#12714E', '#63D6A0'], sky: ['#1B5FB2', '#68BDF5'],
  butter: ['#8A5A00', '#FFCB3D'], coral: ['#B8331F', '#FF8F78'], cocoa: ['#6B3F28', '#C28C65'], cloud: ['#565069', '#B9B2CF'],
}

const BY_TOPIC: Record<Topic, string[]> = {
  Food: ['ramen', 'berries', 'cafe'], Places: ['beach', 'mountains', 'city'], Music: ['records', 'mixtape', 'melody'],
  Personality: ['sunny', 'rainbow', 'stars'], 'Love language': ['hearts', 'letters', 'tulips'], Dates: ['movies', 'picnic', 'fireworks'],
  Boundaries: ['moon', 'clouds', 'leaves'], Other: ['party', 'paws', 'gifts'],
}
type Bannered = Pick<Note | SharedNote, 'id' | 'topic' | 'banner'>
/** Same note, same scene, on both phones. */
const auto = ({ id, topic }: Bannered) => { const set = BY_TOPIC[topic]; return set[[...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % set.length] }
const has = (o: object, k: string) => Object.hasOwn(o, k)

/** The scene for a note, or undefined for a plain card or a photo. Unknown keys (from a newer version) get the topic's own. */
function sceneOf(n: Bannered): Ready | undefined {
  if (n.banner === 'none' || bannerPhoto(n)) return
  const [own, color, drawing] = (n.banner ?? '').split(':')
  if (own === 'own' && has(TINTS, color) && has(DRAWINGS, drawing)) return { name: '', bg: TINTS[color], art: stage(drawing, TINTS[color][1]) }
  return READY[n.banner && has(READY, n.banner) ? n.banner : auto(n)]
}
const paint = ([a, b]: [string, string]) => ({ '--scene': `linear-gradient(100deg, ${a} 42%, ${b})`, '--glow': a }) as CSSProperties
const Art = ({ children }: { children: ReactNode }) => <svg className="scene-art" viewBox="0 0 354 140" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">{children}</svg>

function PhotoArt({ id }: { id: string }) {
  const [p] = usePhotoUrls([id])
  return p ? <img className="scene-art" src={p.url} alt="" /> : null
}

/** A note card: the scene fills it and the children sit on top. */
export function SceneCard({ n, onClick, big, children }: { n: Bannered; onClick?: () => void; big?: boolean; children: ReactNode }) {
  const photo = bannerPhoto(n), scene = sceneOf(n)
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag className={`scene-card${big ? ' big' : ''}${photo ? ' photo' : scene ? '' : ' plain'}`} style={scene && paint(scene.bg)} onClick={onClick}>
      {photo ? <PhotoArt id={photo} /> : scene && <Art>{scene.art}</Art>}
      {children}
    </Tag>
  )
}

type Tab = 'ready' | 'own' | 'photo'
export function BannerPicker({ n, meta, onSave, onClose }: { n: Note; meta: string; onSave: (banner: string | undefined) => void; onClose: () => void }) {
  const [value, setValue] = useState(n.banner)
  const [tab, setTab] = useState<Tab>(n.banner?.startsWith('own:') ? 'own' : bannerPhoto(n) ? 'photo' : 'ready')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [added, setAdded] = useState<string[]>([])   // photos picked in this sheet
  const [, color = 'pink', drawing = 'heart'] = value?.startsWith('own:') ? value.split(':') : []
  const own = value?.startsWith('own:')

  const drop = (keep?: string) => deletePhotos(added.filter((id) => id !== keep))
  const cancel = () => { if (busy) return; drop(); onClose() }
  const save = () => { drop(bannerPhoto({ banner: value })); onSave(value); onClose() }
  const pickPhoto = async (f?: File) => {
    if (!f) return
    setBusy(true); setFailed(false)
    const { ids: [id] } = await savePhotos([f])
    setBusy(false)
    if (!id) return setFailed(true)
    setAdded((l) => [...l, id]); setValue(`photo:${id}`)
  }
  const choice = (v: string | undefined, name: string) => (
    <button key={name} type="button" className="banner-pick" aria-pressed={value === v} onClick={() => setValue(v)}>
      {v === 'none' ? <span className="mini-scene empty" /> : <span className="mini-scene" style={paint(sceneOf({ ...n, banner: v })!.bg)}><Art>{sceneOf({ ...n, banner: v })!.art}</Art></span>}{name}
    </button>
  )

  return (
    <PickerSheet title="Banner" onClose={cancel}>
      <h2 className="h2">Banner</h2>
      <SceneCard n={{ ...n, banner: value }}><span className="scene-text"><span className="scene-title">{n.text}</span><span className="small">{meta}</span></span></SceneCard>
      <div className="seg" role="group" aria-label="Kind of banner">
        {([['ready', 'Ready-made'], ['own', 'Make one'], ['photo', 'Photo']] as [Tab, string][]).map(([t, name]) => <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>{name}</button>)}
      </div>
      <div key={tab} className="banner-options pop">
        {tab === 'ready' && <div className="grid2">{choice(undefined, 'Match the topic')}{Object.entries(READY).map(([k, b]) => choice(k, b.name))}{choice('none', 'No banner')}</div>}
        {tab === 'own' && <>
          <span className="label">Color</span>
          <div className="swatches" role="group" aria-label="Color">
            {Object.entries(TINTS).map(([k, [a, b]]) => <button key={k} type="button" className="swatch" aria-label={COLORS[k].name} aria-pressed={!!own && color === k} style={{ background: `linear-gradient(135deg, ${a}, ${b})` }} onClick={() => setValue(`own:${k}:${drawing}`)} />)}
          </div>
          <span className="label">Drawing</span>
          <div className="grid4 closet" role="group" aria-label="Drawing">
            {Object.entries(DRAWINGS).map(([k, d]) => <button key={k} type="button" className="pick tall" aria-pressed={!!own && drawing === k} onClick={() => setValue(`own:${color}:${k}`)}><span className="drawing" style={{ background: TINTS[color]?.[1] }}><svg viewBox="-24 -24 48 48" aria-hidden="true">{d.art}</svg></span>{d.name}</button>)}
          </div>
        </>}
        {tab === 'photo' && (busy ? <Loading label="Preparing your photo" now /> : <>
          <label className="photo-pick"><Icon name="picture" />{bannerPhoto({ banner: value }) ? 'Choose another photo' : 'Choose a photo'}
            <input type="file" accept="image/*" onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = '' }} />
          </label>
          <p className="small muted">Wide photos fit best. It is darkened a little so the words stay easy to read.</p>
          {failed && <p role="alert" className="alert">That photo couldn't be opened. Try another one.</p>}
        </>)}
      </div>
      <div className="grid2 picker-actions">
        <button type="button" className="btn plain" onClick={cancel}>Cancel</button>
        <button type="button" className="btn" disabled={busy} onClick={save}>Save banner</button>
      </div>
    </PickerSheet>
  )
}
