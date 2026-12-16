// Златайская Гетманщина: лор, поселения, места, гарнизоны, походы. Шаг конвейера перед books.
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import spec from './lore/hetmanate.mjs'
import { runZlatai } from './lore/zlatai-apply.mjs'

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) runZlatai(spec)
