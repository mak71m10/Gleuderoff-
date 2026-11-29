import type * as THREE from 'three'

export interface LayerToggles {
  buildings: boolean
  roofs: boolean
  roads: boolean
  vegetation: boolean
  props: boolean
  lighting: boolean
}

export interface CityDiagnostics {
  cityId: string
  styleId: string
  era: string
  buildings: number
  objects: number
  triangles: number
  drawCalls: number
  activeLod: string
  genMs: number
  loadMs: number
  textures: number
  memoryMb: number | null
  errors: string[]
}

export const DEFAULT_LAYERS: LayerToggles = {
  buildings: true,
  roofs: true,
  roads: true,
  vegetation: true,
  props: true,
  lighting: true
}

export function collectDiagnostics(
  renderer: THREE.WebGLRenderer,
  base: Omit<CityDiagnostics, 'triangles' | 'drawCalls' | 'textures' | 'objects' | 'memoryMb'>
): CityDiagnostics {
  const info = renderer.info
  const perfMem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory
  return {
    ...base,
    objects: info.render.calls,
    triangles: info.render.triangles,
    drawCalls: info.render.calls,
    textures: info.memory.textures,
    memoryMb: perfMem ? Math.round(perfMem.usedJSHeapSize / (1024 * 1024)) : null
  }
}
