import type { WorldData } from '../../src/renderer/src/types'
export interface PartsOptions { site?: boolean; calc: unknown; faces?: string[]; override?: unknown }
export function playerParts(w: WorldData, o: PartsOptions): { open: Record<string, unknown>; blocks: Map<string, Record<string, unknown>>; cut: number; domain: (id: string) => unknown }
