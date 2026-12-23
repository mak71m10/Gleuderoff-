/** Запоминаем только режим для оформления холстов. Используем уже открытый контекст. */
export function softwareGraphics(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const software = !!info && /SwiftShader|llvmpipe|Software Rasterizer|Microsoft Basic Render/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  if (software) document.documentElement.dataset.softwareGraphics = 'true'
  return software
}
