// v114: что поправлено в мире после 0.53 — отпечатки прежних текстов и размеры прежних портретов.
// Поле или картинка меняются, только если у мастера лежит именно прежнее: свои правки мастера остаются.
import { createHash } from 'crypto'

export const print = (v: unknown): string => createHash('sha1').update(JSON.stringify(v) ?? '').digest('hex').slice(0, 10)
export const OLD_TEXT: Record<string, Record<string, string>> = {
  'lore-elves': { body: '43500094ef', props: 'c282c749fb' },
  'lore-dark-elves': { title: 'dd29ecf524', tags: 'ef008ac5f3', props: '2e1ca5338b' },
  'lore-eluins': { props: '6f134a6701' },
  'lore-dalorians': { props: 'a37d06b192' },
  'lore-vampires': { props: '00378b6147' },
  'lore-skugga': { body: 'dd29ecf524' },
  'lore-goliaths': { props: 'a94970fbdd' },
  'lore-orcs': { body: 'dd29ecf524' },
  'lore-gremlins': { props: '61858704bc', links: 'bf21a9e8fb' },
  'lore-dragonborn': { props: 'd9c03b96d8' },
  'lore-lizardfolk': { props: '234c575ca3' },
  'lore-tabaxi': { props: '98a0a038cc' },
  'lore-aarakocra': { props: '132b2bb657' },
  'lore-fn-iso': { sheet: '8ddd919f1b' },
  'lore-fm-fM-sa': { body: '30415c21dd' }
}
export const OLD_PORTRAIT: Record<string, number> = {
  'el-illendel.webp': 20784,
  'el-karmel.webp': 22380,
  'el-serelin.webp': 28866
}
