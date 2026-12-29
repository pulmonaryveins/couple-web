import type { CSSProperties } from 'react'
import { Buddy, Icon } from './art'
import type { Pal } from './types'
import { HEART, INK } from './wear'

// Little motion scenes. Every shape sits where it ends up and the keyframes only say where it comes from,
// so with animations off each scene is still a finished picture.

const Cloud = () => <g className="cloud"><ellipse cx="110" cy="138" rx="104" ry="15" /><ellipse cx="60" cy="129" rx="36" ry="14" /><ellipse cx="160" cy="130" rx="40" ry="14" /></g>

/** Waiting: the two buddies toss a heart back and forth. */
export const TossScene = ({ me, them }: { me: Pal; them: Pal }) => (
  <svg className="scene" viewBox="0 0 220 152" aria-hidden="true">
    <Cloud />
    <g className="catch"><Buddy {...me} size={82} x={10} y={52} /></g>
    <g className="catch other"><Buddy {...them} size={82} x={128} y={52} /></g>
    <g className="toss-x"><g className="toss-y"><g transform="translate(97 40) scale(.26)"><path className="toss-spin" d={HEART} fill="#F0427C" stroke="#fff" strokeWidth="9" paintOrder="stroke" /></g></g></g>
  </svg>
)

/** Working on a note: a buddy reads while the lines are written out and tidied. */
export const WriteScene = ({ me }: { me: Pal }) => (
  <svg className="scene" viewBox="0 0 220 152" aria-hidden="true">
    <Cloud />
    <g className="catch"><Buddy {...me} size={92} x={8} y={42} /></g>
    <g transform="rotate(5 152 78)">
      <rect x="108" y="24" width="88" height="106" rx="12" fill="#fff" stroke="#F3C3D6" strokeWidth="2" />
      <g fill="none" stroke="#F0427C" strokeWidth="6" strokeLinecap="round"><path className="ink" pathLength="1" d="M124 48h56" /><path className="ink two" pathLength="1" d="M124 68h42" /><path className="ink three" pathLength="1" d="M124 88h52" /><path className="ink four" pathLength="1" d="M124 108h26" /></g>
      <g className="pencil"><path d="M150 108l5-15 28-28 10 10-28 28z" fill="#FFC93C" /><path d="M150 108l5-15 10 10z" fill="#FFE9C9" /><path d="M150 108l2-6 4 4z" fill={INK} /><path d="M178 70l5-5 10 10-5 5z" fill="#FF86AE" /></g>
    </g>
  </svg>
)

export type SavedKind = 'note' | 'date' | 'look' | 'done'

const Tick = ({ x, y }: { x: number; y: number }) => <g transform={`translate(${x} ${y})`}><g className="tick"><circle r="17" fill="#1F8A5B" stroke="#fff" strokeWidth="4" /><path d="M-7 0l5 5.500L7.500-5.500" fill="none" stroke="#fff" strokeWidth="4.500" strokeLinecap="round" strokeLinejoin="round" /></g></g>

/** Saved: what just happened, acted out in under two seconds. */
export function SavedScene({ kind, me, them }: { kind: SavedKind; me: Pal; them: Pal }) {
  return (
    <svg className="scene" viewBox="0 0 220 152" aria-hidden="true">
      <Cloud />
      {kind === 'note' && <>
        <g className="cheer"><Buddy {...me} mood="happy" size={78} x={2} y={60} /></g>
        <g transform="translate(92 24) scale(1.16)">
          <path d={HEART} fill="#B51F55" />
          <g className="tuck"><rect x="24" y="2" width="52" height="58" rx="6" fill="#fff" /><path d="M33 16h34M33 27h26" stroke="#FF9CBB" strokeWidth="4" strokeLinecap="round" /></g>
          <path d="M4.500 33C7 50 20 67 50 88c30-21 43-38 45.500-55Q50 56 4.500 33z" fill="#F0427C" />
        </g>
        <Tick x={186} y={112} />
      </>}
      {kind === 'date' && <>
        <g className="cheer"><Buddy {...me} mood="happy" size={78} x={2} y={60} /></g>
        <rect x="92" y="28" width="98" height="98" rx="14" fill="#fff" stroke="#F3C3D6" strokeWidth="2" />
        <path d="M92 52V42a14 14 0 0 1 14-14h70a14 14 0 0 1 14 14v10z" fill="#D8336C" /><path d="M116 20v16M166 20v16" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        <g fill="#F8DCE6">{[62, 80, 98].flatMap((y) => [104, 123, 142, 161].map((x) => <rect key={`${x}${y}`} x={x} y={y} width="14" height="12" rx="4" />))}</g>
        <g transform="translate(116 60) scale(.5)"><path className="stamp" d={HEART} fill="#F0427C" stroke="#fff" strokeWidth="7" paintOrder="stroke" /></g>
        <Tick x={188} y={122} />
      </>}
      {kind === 'look' && <>
        <g className="cheer"><Buddy {...me} mood="happy" size={98} x={8} y={36} /></g>
        <g className="cheer other"><Buddy {...them} mood="happy" size={98} x={114} y={36} /></g>
      </>}
      {kind === 'done' && <>
        <g className="cheer"><Buddy {...me} mood="happy" size={110} x={50} y={26} /></g>
        <Tick x={158} y={112} />
      </>}
    </svg>
  )
}

/** Shown over the screen after a save. It lets taps through, so nobody has to wait for it. */
export const Saved = ({ text, kind, me, them }: { text: string; kind: SavedKind; me: Pal; them: Pal }) => (
  <div className="saved" role="status">
    <div className="card">
      <SavedScene kind={kind} me={me} them={them} />
      <p className="h2 sm">{text}</p>
    </div>
    <div className="burst" aria-hidden="true">
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2, far = i % 2 ? 190 : 145
        return <Icon key={i} name={i % 3 ? 'love' : 'sparkle'} size={i % 2 ? 22 : 30} style={{ '--dx': `${Math.round(Math.cos(a) * far)}px`, '--dy': `${Math.round(Math.sin(a) * far)}px` } as CSSProperties} />
      })}
    </div>
  </div>
)
