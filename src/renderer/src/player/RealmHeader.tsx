import { useLayoutEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { CoatOfArms } from '../components/Heraldry'
import { assetUrl } from '../components/ui'
import { useStore } from '../store'
import type { WorldData } from '../types'
import { PLAYER, playerHome } from './full'
import { signOf } from './signs'
import { useDomain } from '../domain'
import { applyTheme, themeFor, themeOf, type Family, type RealmTheme } from './theme'
import './theme.css'

/** Большая картинка страны из её статьи: своя у каждой */
const arts = import.meta.glob<string>('../articles/img/*.webp', { query: '?url', import: 'default', eager: true })
export const artOf = (id: string) => arts[`../articles/img/${id}.webp`]

export function useRealmTheme(world: WorldData | null) {
  const id = PLAYER ? playerHome() : null, own = useDomain(s => s.own), part = useDomain(s => s.state)
  const date = useStore(s => id || own ? s.date : 0)
  const theme = useMemo(() => !world ? null : own && part ? themeFor(world, part, date, own.stateId) : id ? themeOf(world, id, date) : null, [world, id, own, part, date])
  useLayoutEffect(() => {
    if (!theme) return
    applyTheme(theme)
    return () => applyTheme(null)
  }, [theme])
  return theme
}

// Левая половина навершия. Справа от щита тот же рисунок в отражении.
const tracery: Record<Family, string> = {
  imperial: 'M6 9Q29 19 75 13L69 19Q28 24 6 9ZM16 19Q34 25 68 23L61 29Q36 30 16 19ZM31 29L59 33L53 38Z',
  republic: 'M7 28H76M15 24V14L41 6L67 14V24M11 14H71M21 17V24M29 17V24M53 17V24M61 17V24M8 32H72M34 36H48',
  north: 'M4 23L24 9L46 31L62 15L76 23M4 29L24 15L46 37L62 21L76 29M20 31L43 8L64 32M43 3V23',
  forge: 'M3 17H17V10H32V4H46V10H60V17H75V27H60V34H46V40H32V34H17V27H3ZM21 22L39 9L57 22L39 35ZM31 22L39 16L47 22L39 28Z',
  clan: 'M3 15L30 19L23 5L44 20L40 2L58 17L76 12L61 25L67 35L46 26L50 40L33 26L17 32L23 24ZM9 8L17 12M57 7L61 11',
  elven: 'M3 29C19 28 24 5 41 9S52 36 76 25M8 32C42 37 36 1 61 5Q58 22 40 22C53 13 64 36 72 35M14 24Q22 6 34 8Q28 20 14 24Z',
  oasis: 'M4 22H76M41 3L47 16L60 22L47 28L41 41L35 28L22 22L35 16ZM28 9L41 14L54 9L49 22L54 35L41 30L28 35L33 22ZM4 22L14 12L24 22L14 32Z',
  east: 'M2 32H63V22H49V27H57M11 26H43V16H30V21H37M16 20H23V12H53C53 2 69 2 69 12V17H60V12H64M68 26H77',
  river: 'M2 18Q12 8 22 18T42 18T62 18T82 18M2 24Q12 14 22 24T42 24T62 24T82 24M2 30Q12 20 22 30T42 30T62 30T82 30',
  forest: 'M5 32Q39 28 76 9M12 30Q29 30 12 13Q9 21 24 27M28 25Q40 20 28 6Q21 14 35 23M39 21Q54 18 48 4Q38 9 46 20M24 27Q36 41 47 28Q33 24 24 27M43 21Q61 34 67 19Q58 16 43 21',
  steppe: 'M2 23L16 11L30 23L44 11L58 23L72 11M2 31L16 19L30 31L44 19L58 31L72 19M23 10L30 4L37 10L30 16ZM37 32L44 26L51 32L44 38Z',
  sanctuary: 'M4 34H76M14 34V22Q14 15 22 10Q30 15 30 22V34V16Q30 9 42 3Q54 9 54 16V34V22Q54 15 62 10Q70 15 70 22V34M42 11L47 21L42 31L37 21Z',
  golden: 'M2 22H76M41 3V41M28 9L54 35M28 35L54 9M41 7L56 22L41 37L26 22ZM9 22V12H20V17H14M69 22V32H58V27H64',
  tide: 'M4 31Q25 23 43 31T76 31M26 27Q42 18 41 4L22 20ZM46 5Q58 11 62 25L46 22ZM9 36Q24 29 43 36T76 36',
  arcane: 'M3 22Q40 -8 77 22Q40 52 3 22ZM17 22H63M40 3L45 17L59 22L45 27L40 41L35 27L21 22L35 17ZM27 22A13 13 0 1 0 53 22A13 13 0 1 0 27 22',
  night: 'M3 12L19 32L26 14L40 40L54 14L61 32L77 12M10 10Q40 32 70 10M32 6Q40 16 48 6A9 9 0 1 1 32 6Z'
}

function Crest({ theme, size }: { theme: RealmTheme; size: number }) {
  const heraldry = theme.heraldry ?? {
    layout: 'plain', colors: [theme.color], emblem: 'none', emblemColor: '#ffffff'
  }
  return (
    <div className="realm-crest" aria-hidden="true">
      <svg viewBox="0 0 240 44" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
        <path d={tracery[theme.family]} />
        <path d={tracery[theme.family]} transform="translate(240 0) scale(-1 1)" />
      </svg>
      <CoatOfArms heraldry={heraldry} size={size} />
    </div>
  )
}

function Divider({ theme }: { theme: RealmTheme }) {
  return (
    <svg className="realm-rule" viewBox="0 0 240 18" aria-hidden="true" fill="none" stroke="currentColor">
      <path d="M0 9H54M186 9H240" />
      <path d={signOf(theme.id)} transform="translate(111 0) scale(.75)" strokeWidth="1.7" strokeLinejoin="round" />
      {theme.ornament.map((v, i) => {
        const x = 60 + i * 11
        const h = 2 + (v & 3)
        return <path key={i} fill={v < 4 ? 'currentColor' : 'none'}
          d={`M${x} 9l4 -${h} 4 ${h} -4 ${h}Z M${240 - x} 9l-4 -${h} -4 ${h} 4 ${h}Z`} />
      })}
    </svg>
  )
}

export function RealmHeader({ theme }: { theme: RealmTheme }) {
  const [intro, setIntro] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const art = artOf(theme.art)
  const [missing, setMissing] = useState<string>()
  return (
    <div className="realm-header" title={theme.name}>
      {art && <img className="realm-art" src={art} alt="" />}
      <Crest theme={theme} size={68} />
      <div className="realm-name">{theme.name}</div>
      {theme.motto && <div className="realm-motto">{theme.motto}</div>}
      <Divider theme={theme} />
      <div className="realm-ruler">
        {theme.portrait && missing !== theme.portrait && (
          <img src={assetUrl(theme.portrait)} alt="" onError={() => setMissing(theme.portrait)} />
        )}
        <div>
          {theme.title && <div className="realm-title">{theme.title}</div>}
          <strong>{theme.ruler || 'Нет единого правителя'}</strong>
        </div>
      </div>
      {intro && createPortal(
        <div className="realm-intro" aria-hidden="true" onAnimationEnd={(e) => e.target === e.currentTarget && setIntro(false)}>
          {art && <img className="realm-intro-art" src={art} alt="" />}
          <Crest theme={theme} size={104} />
          <div className="realm-name">{theme.name}</div>
          <Divider theme={theme} />
          {theme.motto && <div className="realm-motto">{theme.motto}</div>}
        </div>, document.body
      )}
    </div>
  )
}
