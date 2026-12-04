import type { WorldData } from '../renderer/src/types'
import { migrateCountryLore } from './countryLoreMigration'

export function migrateOzukawa(installed: WorldData, shipped: WorldData): void {
  migrateCountryLore(installed, shipped, {
    stateId: '42e6717e-b', prefix: 'oz', authority: 'tideWindows', organ: 'tide-office',
  })
}
