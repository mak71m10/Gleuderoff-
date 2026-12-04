import type { WorldData } from '../renderer/src/types'
import { migrateCountryLore } from './countryLoreMigration'

export function migrateVeka(installed: WorldData, shipped: WorldData): void {
  migrateCountryLore(installed, shipped, {
    stateId: '1267a158-7', prefix: 'gv', authority: 'roadVow', organ: 'road-vow',
  })
}
