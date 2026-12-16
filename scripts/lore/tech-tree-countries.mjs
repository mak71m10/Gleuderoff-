/** Национальные узлы и исключения стран для «Древа познаний» (сборка из трёх частей света). */
import { parseNode } from './tech-tree-parse.mjs'
import * as lora from './tech-tree-lora.mjs'
import * as isles from './tech-tree-isles.mjs'
import * as liza from './tech-tree-liza.mjs'

const CODES = { K: 'знают', O: 'осваивают', S: 'слышали', N: 'не знают', Z: 'запрет', T: 'тайна', U: 'утрачено', R: 'отвергли' }
const PARTS = [lora, isles, liza]

export const NATIONAL = PARTS.flatMap((p) => p.NAT).map(([id, only, line, k, tier, name, what, gives, needs, extra]) =>
  ({ ...parseNode(line, [id, k, tier, name, what, gives, needs, extra]), only: only.split(';') }))

/** страна → [{ id, s, how, who?, since? }] */
export const EXCEPTIONS = Object.fromEntries(PARTS.flatMap((p) => Object.entries(p.EX)).map(([country, list]) =>
  [country, list.map(([id, code, how, who, since]) => ({ id, s: CODES[code], how, ...(who ? { who } : {}), ...(since ? { since } : {}) }))]))
