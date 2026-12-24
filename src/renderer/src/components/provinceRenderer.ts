import L from 'leaflet'
import { softwareGraphics } from './graphics'
import { SETTLEMENT_MIN_PX, SETTLEMENT_SCALE, SPRITE_LOGICAL, type SettlementType } from '../settlements3d'
import { dropMinis, miniAnchor, miniKey, wantMinis } from '../settlementPlans'
import { LiveLayer, pace, type LiveView } from './liveMap'
import type { CityPlan } from '../city3d'
import { loadPlan } from './ui'

/**
 * WebGL-слой провинций в духе Paradox: каждый пиксель берёт номер провинции из текстуры карты провинций,
 * цвет — из маленькой таблицы (меняется при смене даты или режима), границы и свечение
 * считаются в шейдере сравнением соседних пикселей.
 * Войны: таблица знает, когда и у кого провинцию отняли. Между шагами даты время течёт непрерывно (uShift),
 * захваченная провинция перекрашивается «чернилами» за uTrans дней, граница с прежним владельцем первый
 * год рисуется линией фронта, а свежезахваченная земля — штриховкой в цвет прежнего хозяина.
 */

const VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`

const FRAG = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uProv;    // RGBA: R*256+G = номер провинции, A = суша
uniform sampler2D uLut;     // строки: 0 цвет, 1 ключ группы + выделение, 2 ключ владельца
uniform vec2 uOrigin;       // логические координаты левого верхнего угла холста
uniform float uScale;       // логических единиц на пиксель холста
uniform vec2 uMapSize;      // логический размер карты
uniform vec2 uRaster;       // размер растра провинций
uniform float uHeight;      // высота холста в пикселях
uniform float uOpacity;     // сила заливки
uniform float uBorders;     // 1 — рисовать границы
uniform float uProvLines;   // 0..1 — тонкие линии провинций
uniform float uGlowPx;      // ширина свечения у границы, пиксели экрана
uniform float uPixel;       // пикселей холста на пиксель экрана
uniform float uShift;       // дней от даты таблицы до показываемого момента (во время перехода между датами < 0)
uniform float uTrans;       // за сколько дней захваченная провинция перекрашивается
uniform float uFront;       // сколько дней после захвата держится линия фронта и штриховка
uniform float uHover;       // ключ группы под мышкой (-1 — нет)
out vec4 outColor;

int idAt(vec2 rp) {
  ivec2 ip = ivec2(clamp(rp, vec2(0.0), uRaster - 1.0));
  vec4 t = texelFetch(uProv, ip, 0);
  if (t.a < 0.5) return 0;
  return int(t.r * 255.0 + 0.5) * 256 + int(t.g * 255.0 + 0.5);
}
vec4 lut(int id, int row) { return texelFetch(uLut, ivec2(id, row), 0); }
float keyOf(int id, int row) { if (id == 0) return -1.0; vec4 v = lut(id, row); return v.r * 255.0 + v.g * 255.0 * 256.0; }
// дней с последней смены владельца на показываемый момент (огромное — смены не было)
float ageOf(int id) {
  if (id == 0) return 1e6;
  vec4 v = lut(id, 4);
  float d = floor(v.r * 255.0 + 0.5) + floor(v.g * 255.0 + 0.5) * 256.0;
  if (d >= 32768.0) d -= 65536.0;
  if (d <= -32767.0) return 1e6;
  return uShift - d;
}
float prevKeyOf(int id) { vec4 v = lut(id, 4); return floor(v.b * 255.0 + 0.5) + floor(v.a * 255.0 + 0.5) * 256.0; }
// группа провинции на показываемый момент: до середины перехода — прежний владелец
float grpOf(int id) {
  if (id == 0) return -1.0;
  float age = ageOf(id);
  if (age < uTrans * 0.5) return prevKeyOf(id);
  return keyOf(id, 1);
}
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x), u.y);
}

// «голосование» соседних точек: принадлежность пикселя считается по кругу вокруг него —
// границы получаются плавными кривыми без ступенек растра, а доля голосов даёт расстояние до границы
const int NS = 19;
const vec2 DISK[19] = vec2[19](
  vec2(0.0, 0.0),
  vec2(0.5, 0.0), vec2(0.25, 0.433), vec2(-0.25, 0.433), vec2(-0.5, 0.0), vec2(-0.25, -0.433), vec2(0.25, -0.433),
  vec2(1.0, 0.0), vec2(0.866, 0.5), vec2(0.5, 0.866), vec2(0.0, 1.0), vec2(-0.5, 0.866), vec2(-0.866, 0.5),
  vec2(-1.0, 0.0), vec2(-0.866, -0.5), vec2(-0.5, -0.866), vec2(0.0, -1.0), vec2(0.5, -0.866), vec2(0.866, -0.5)
);
float wOf(int i) { return i == 0 ? 1.6 : i < 7 ? 1.2 : 0.6; }

void main() {
  vec2 frag = vec2(gl_FragCoord.x, uHeight - gl_FragCoord.y);
  vec2 logical = uOrigin + frag * uScale;
  vec2 k = uRaster / uMapSize;
  vec2 rp = logical * k;
  float texPx = uScale * k.x;          // пикселей растра на пиксель холста
  float rad = max(0.9, texPx * 1.7);   // радиус голосования, пиксели растра

  int ids[NS];
  float grp[NS];
  float total = 0.0, land = 0.0;
  bool same = true;
  for (int i = 0; i < NS; i++) {
    ids[i] = idAt(rp + DISK[i] * rad);
    if (ids[i] != ids[0]) same = false;
  }
  float bestKey = -1.0, bestW = 0.0, own = -1.0;
  float wId = 0.0, wOwn = 0.0, wSel = 0.0;
  int id = 0;
  if (same) {
    // середина провинции или открытое море: голосовать не о чем (таких точек большинство)
    id = ids[0];
    total = 1.0;
    if (id != 0) {
      land = 1.0; bestW = 1.0; wId = 1.0; wOwn = 1.0;
      bestKey = grpOf(id);
      own = keyOf(id, 2);
      wSel = lut(id, 1).b > 0.5 ? 1.0 : 0.0;
    }
  } else {
    for (int i = 0; i < NS; i++) {
      grp[i] = grpOf(ids[i]);
      total += wOf(i);
      if (ids[i] != 0) land += wOf(i);
    }
    // группа-победитель (страна в политическом режиме) и её самая близкая к центру провинция
    for (int i = 0; i < NS; i++) {
      if (ids[i] == 0 || grp[i] == bestKey) continue;
      float w = 0.0;
      for (int j = 0; j < NS; j++) if (grp[j] == grp[i]) w += wOf(j);
      if (w > bestW + 0.001) { bestW = w; bestKey = grp[i]; }
    }
    for (int i = 0; i < NS; i++) if (id == 0 && ids[i] != 0 && grp[i] == bestKey) id = ids[i];
    own = keyOf(id, 2);
    for (int i = 0; i < NS; i++) {
      if (ids[i] == id) wId += wOf(i);
      if (ids[i] != 0 && keyOf(ids[i], 2) == own) wOwn += wOf(i);
      if (ids[i] != 0 && lut(ids[i], 1).b > 0.5) wSel += wOf(i);
    }
  }
  float fSel = wSel / max(land, 0.001);
  float dSel = (fSel - 0.5) / max(fwidth(fSel), 0.004);
  // доли «своих» среди суши: 1 — глубоко внутри, 0.5 — на границе
  float fGrp = bestW / max(land, 0.001);
  float fOwn = wOwn / max(land, 0.001);
  float fId = wId / max(land, 0.001);
  // расстояние до границы в пикселях холста — через производные экрана
  float dGrp = (fGrp - 0.5) / max(fwidth(fGrp), 0.004);
  float dOwn = (fOwn - 0.5) / max(fwidth(fOwn), 0.004);
  float dId = (fId - 0.5) / max(fwidth(fId), 0.004);
  float fLand = land / total;
  float coast = clamp((fLand - 0.5) / max(fwidth(fLand), 0.004) + 0.5, 0.0, 1.0);

  // мягкое свечение внутрь от границы страны (без моря): доля чужих на большом круге
  float glow = 0.0, selNear = 0.0;
  if (id != 0 && uGlowPx > 0.0) {
    float gr = uGlowPx * texPx * uPixel;
    float foreign = 0.0, cnt = 0.0, selCnt = 0.0;
    bool deep = same;
    if (deep) for (int i = 7; i < NS; i += 2) if (idAt(rp + DISK[i] * gr) != id) { deep = false; break; }
    if (deep) { cnt = 1.0; selCnt = wSel > 0.5 ? 1.0 : 0.0; }
    else for (int i = 1; i < NS; i++) {
      for (int s = 0; s < 2; s++) {
        vec2 o = DISK[i] * gr * (s == 0 ? 1.0 : 0.55);
        int n = idAt(rp + o);
        if (n == 0) continue;
        cnt += 1.0;
        if (grpOf(n) != bestKey) foreign += 1.0;
        if (lut(n, 1).b > 0.5) selCnt += s == 0 ? 0.6 : 1.4;
      }
    }
    glow = cnt > 0.0 ? smoothstep(0.0, 0.5, foreign / cnt) : 0.0;
    selNear = cnt > 0.0 ? smoothstep(0.0, 0.6, selCnt / cnt) : 0.0;
  }

  if (id == 0 || coast <= 0.0 || logical.x < 0.0 || logical.y < 0.0 || logical.x > uMapSize.x || logical.y > uMapSize.y) {
    outColor = vec4(0.0);
    return;
  }
  vec4 fill = lut(id, 0);
  vec4 meta = lut(id, 1);
  // захват: новый цвет растекается пятнами, как чернила, за uTrans дней
  float age = ageOf(id);
  vec4 prevFill = lut(id, 3);
  if (age < uTrans) {
    float n = vnoise(logical / 26.0) * 0.65 + vnoise(logical / 7.0) * 0.35;
    float p = clamp(age / uTrans, 0.0, 1.0) * 1.3 - 0.15;
    fill = mix(prevFill, fill, smoothstep(n - 0.12, n + 0.12, p));
  }
  vec3 col = fill.rgb;
  float a = uOpacity * fill.a;
  // свежезахваченная земля — косая штриховка в цвет прежнего владельца, гаснет за uFront дней
  float fresh = age >= 0.0 && age < uFront ? 1.0 - age / uFront : 0.0;
  if (fresh > 0.0 && age >= uTrans) {
    float stripe = smoothstep(0.42, 0.5, abs(fract((frag.x + frag.y) / (11.0 * uPixel)) - 0.5) * 2.0);
    col = mix(col, prevFill.rgb, stripe * 0.4 * fresh);
  }
  bool selected = meta.b > 0.5;
  bool hovered = uHover >= 0.0 && abs(floor(keyOf(id, 1) + 0.5) - uHover) < 0.5;
  if (hovered) { a += 0.07; col = mix(col, vec3(1.0), 0.1); }
  vec3 gold = vec3(0.98, 0.84, 0.45);
  if (selected) { a = max(a + 0.16, 0.3); col = mix(col, vec3(1.0, 0.92, 0.7), 0.22); }
  vec3 glowCol = mix(col, vec3(1.0), 0.18);
  col = mix(col, glowCol, glow * 0.5);
  a = max(a, glow * min(0.5, uOpacity * 1.3 + 0.12));
  // ореол выделения: золотое сияние по обе стороны его границы (внутри — тише)
  float halo = selected ? (1.0 - selNear) * 0.8 : selNear;
  if (halo > 0.0) {
    col = mix(col, gold, halo * 0.55);
    a = max(a, halo * 0.55);
  }

  float px = uPixel; // пикселей холста на пиксель экрана
  // линии провинций — едва заметные, тоньше волоса
  if (uProvLines > 0.0) {
    float l = 1.0 - smoothstep(0.35 * px, 0.95 * px, abs(dId));
    col = mix(col, col * 0.35, l * 0.55);
    a = max(a, l * 0.3 * uProvLines);
  }
  if (uBorders > 0.5) {
    // граница группы: тонкая тёмная линия с мягкой тенью
    float lg = 1.0 - smoothstep(0.55 * px, 1.25 * px, abs(dGrp));
    float sh = 1.0 - smoothstep(1.0 * px, 3.0 * px, abs(dGrp));
    // граница владельцев (в режимах культур и т. п. — страны)
    float lo = 1.0 - smoothstep(0.6 * px, 1.4 * px, abs(dOwn));
    vec3 dark = mix(fill.rgb, vec3(0.04, 0.03, 0.02), 0.72);
    // линия фронта: граница с тем, у кого провинцию недавно отняли (или кто отнял у соседа)
    float front = 0.0;
    if (!same && abs(dGrp) < 4.0 * px) {
      for (int i = 1; i < NS; i++) {
        if (ids[i] == 0 || grp[i] == bestKey) continue;
        float ai = ageOf(ids[i]);
        if (fresh > 0.0 && prevKeyOf(id) == grp[i]) front = max(front, fresh);
        if (ai >= 0.0 && ai < uFront && prevKeyOf(ids[i]) == bestKey) front = max(front, 1.0 - ai / uFront);
      }
    }
    if (front > 0.0) {
      float fl = 1.0 - smoothstep(0.9 * px, 2.1 * px, abs(dGrp));
      float fg = 1.0 - smoothstep(1.5 * px, 6.0 * px, abs(dGrp));
      vec3 red = vec3(0.62, 0.09, 0.07);
      col = mix(col, red, fg * 0.35 * front);
      a = max(a, fg * 0.4 * front);
      lg = max(lg, fl * front);
      dark = mix(dark, red, front);
    }
    col = mix(col, dark, sh * 0.35);
    a = max(a, sh * 0.32);
    float line = max(lg, lo);
    col = mix(col, dark, line);
    a = mix(a, 0.88, line);
  }
  // граница выделения: яркая золотая линия с тёмной каймой — поверх всех прочих линий
  if (wSel > 0.0 && wSel < land) {
    float ls = 1.0 - smoothstep(0.9 * px, 2.0 * px, abs(dSel));
    float lk = 1.0 - smoothstep(2.0 * px, 3.2 * px, abs(dSel));
    col = mix(col, vec3(0.12, 0.08, 0.02), (lk - ls) * 0.6);
    col = mix(col, gold, ls);
    a = max(a, max(ls * 0.97, lk * 0.7));
  }
  a *= coast;
  outColor = vec4(col * a, a);
}`

interface Uniforms {
  [k: string]: WebGLUniformLocation | null
}

export interface ProvinceView {
  opacity: number
  borders: boolean
  provLines: number
  glowPx: number
}

export const ProvinceRenderer = (LiveLayer as any).extend({
  options: { maxDpr: 1.5, adaptive: true, className: 'province-canvas' },

  initialize(this: any, mapW: number, mapH: number, image: HTMLImageElement, options?: L.LayerOptions) {
    L.setOptions(this, options)
    this._mapW = mapW
    this._mapH = mapH
    this._image = image
    this._view = { opacity: 0.35, borders: true, provLines: 0, glowPx: 10 } as ProvinceView
  },

  _start(this: any, c: HTMLCanvasElement) {
    const gl = (this._gl = c.getContext('webgl2', { premultipliedAlpha: true, antialias: false })) as WebGL2RenderingContext
    if (!gl) throw new Error('WebGL2 недоступен')
    if (gl.getParameter(gl.MAX_TEXTURE_SIZE) < this._image.naturalWidth) throw new Error('Карта больше, чем умеет видеокарта')
    softwareGraphics(gl)
    const sh = (type: number, src: string): WebGLShader => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
      return s
    }
    const prog = gl.createProgram()!
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT))
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG))
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'link')
    this._prog = prog
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'aPos')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const u: Uniforms = {}
    for (const n of ['uProv', 'uLut', 'uOrigin', 'uScale', 'uMapSize', 'uRaster', 'uHeight', 'uOpacity', 'uBorders', 'uProvLines', 'uGlowPx', 'uPixel', 'uShift', 'uTrans', 'uFront', 'uHover'])
      u[n] = gl.getUniformLocation(prog, n)
    this._u = u
    const tex = (unit: number): WebGLTexture => {
      const t = gl.createTexture()!
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      return t
    }
    this._provTex = tex(0)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, this._image)
    this._lutTex = tex(1)
    this._lutReady = false
  },

  _stop(this: any) {
    const gl = this._gl as WebGL2RenderingContext | undefined
    cancelAnimationFrame(this._raf ?? 0)
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    this._gl = null
  },

  /** видеопамять вернули: таблица цветов заливается снова */
  _again(this: any) { if (this._last) this.setLut(...this._last) },

  /**
   * Новая таблица цветов (при смене даты, режима, выделения). date — дата таблицы: если она недалеко от прежней,
   * показываемое время плавно доезжает до неё за долю секунды, и захваты растекаются, а не прыгают.
   */
  setLut(this: any, data: Uint8Array, width: number, rows: number, date: number) {
    this._last = [data, width, rows, date]
    const gl = this._gl as WebGL2RenderingContext
    if (!gl) return
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, this._lutTex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, data)
    this._lutReady = true
    const from = this._now ?? date
    this._lutDate = date
    cancelAnimationFrame(this._raf ?? 0)
    if (Math.abs(date - from) > 400 || date === from) {
      this._now = date
      this.redraw()
      return
    }
    // шаг проигрывания (0,12 с) — доезжаем чуть дольше, чтобы между шагами не было остановок
    const t0 = performance.now(), dur = 160
    const step = (): void => {
      const k = Math.min(1, (performance.now() - t0) / dur)
      this._now = from + (date - from) * k
      this.paintNow()
      if (k < 1) this._raf = requestAnimationFrame(step)
    }
    step()
  },

  setView(this: any, view: Partial<ProvinceView>) {
    this._view = { ...this._view, ...view }
    this.redraw()
  },

  /** Подсветка группы под мышкой: k — номер ключа из buildLut (-1 — нет). Перерисовка — не чаще кадра. */
  setHover(this: any, k: number) {
    if (this._hover === k) return
    this._hover = k
    this.redraw()
  },

  _paint(this: any, c: HTMLCanvasElement, view: LiveView) {
    const gl = this._gl as WebGL2RenderingContext
    if (!gl || !this._lutReady) return
    gl.viewport(0, 0, c.width, c.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.useProgram(this._prog)
    const u = this._u as Uniforms
    const v = this._view as ProvinceView
    gl.uniform1i(u.uProv, 0)
    gl.uniform1i(u.uLut, 1)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this._provTex)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, this._lutTex)
    gl.uniform2f(u.uOrigin, view.left, view.top)
    gl.uniform1f(u.uScale, 1 / view.scale / view.dpr)
    gl.uniform2f(u.uMapSize, this._mapW, this._mapH)
    gl.uniform2f(u.uRaster, this._image.naturalWidth, this._image.naturalHeight)
    gl.uniform1f(u.uHeight, c.height)
    gl.uniform1f(u.uOpacity, v.opacity)
    gl.uniform1f(u.uBorders, v.borders ? 1 : 0)
    gl.uniform1f(u.uProvLines, v.provLines)
    gl.uniform1f(u.uGlowPx, v.glowPx)
    gl.uniform1f(u.uPixel, view.dpr)
    gl.uniform1f(u.uShift, (this._now ?? this._lutDate ?? 0) - (this._lutDate ?? 0))
    gl.uniform1f(u.uTrans, 45)
    gl.uniform1f(u.uFront, 420)
    gl.uniform1f(u.uHover, this._hover ?? -1)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
}) as unknown as new (mapW: number, mapH: number, image: HTMLImageElement, options?: L.LayerOptions) => L.Layer & {
  setLut: (data: Uint8Array, width: number, rows: number, date: number) => void
  setView: (v: Partial<ProvinceView>) => void
  setHover: (k: number) => void
}

/** Запасной слой стран без видеокарты: та же таблица цветов, картинка вдвое мельче. Хуже вблизи, зато есть на любом телефоне */
export const FlatProvinces = (LiveLayer as any).extend({
  options: { maxDpr: 1, className: 'province-canvas' },
  initialize(this: any, mapW: number, mapH: number, raster: { width: number; height: number; ids: Uint16Array }, options?: L.LayerOptions) {
    L.setOptions(this, options)
    Object.assign(this, { _mapW: mapW, _mapH: mapH, _raster: raster, _view: { opacity: 0.35, borders: true } })
  },
  _start(this: any, c: HTMLCanvasElement) { this._ctx = c.getContext('2d') },
  _stop(this: any) { this._ctx = null; this._pic = null },
  setLut(this: any, data: Uint8Array, width: number) {
    const { width: W, height: H, ids } = this._raster, w = W >> 1, h = H >> 1
    const pic = (this._pic ??= document.createElement('canvas')) as HTMLCanvasElement
    pic.width = w; pic.height = h
    const g = pic.getContext('2d')!, img = g.createImageData(w, h), out = new Uint32Array(img.data.buffer), at = (row: number, id: number): number => (row * width + id) * 4
    // цвет провинции и чья она: один проход по таблице вместо миллионов чтений
    const n = Math.min(width, 65536), fill = new Uint32Array(n), whose = new Uint32Array(n)
    for (let id = 1; id < n; id++) {
      const a = at(0, id), k = at(2, id), alpha = data[a + 3]
      fill[id] = alpha ? ((alpha << 24) | (data[a + 2] << 16) | (data[a + 1] << 8) | data[a]) >>> 0 : 0
      whose[id] = (data[k] << 16) | (data[k + 1] << 8) | data[k + 2]
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * 2 * W + x * 2, id = ids[i]
      if (!id) continue
      const r = x + 1 < w ? ids[i + 2] : id, b = y + 1 < h ? ids[i + 2 * W] : id
      out[y * w + x] = (r && whose[r] !== whose[id]) || (b && whose[b] !== whose[id]) ? 0xff0a1218 : fill[id]
    }
    g.putImageData(img, 0, 0)
    this.redraw()
  },
  setView(this: any, v: Partial<ProvinceView>) { this._view = { ...this._view, ...v }; this.redraw() },
  setHover() { /* подсветка под пальцем не нужна */ },
  _paint(this: any, c: HTMLCanvasElement, v: LiveView) {
    const g = this._ctx as CanvasRenderingContext2D
    if (!g) return
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, c.width, c.height)
    if (!this._pic) return
    const k = v.scale * v.dpr
    g.globalAlpha = Math.min(1, this._view.opacity)
    g.drawImage(this._pic, -v.left * k, -v.top * k, this._mapW * k, this._mapH * k)
  }
}) as unknown as new (mapW: number, mapH: number, raster: { width: number; height: number; ids: Uint16Array }, options?: L.LayerOptions) => InstanceType<typeof ProvinceRenderer>

const sizeOf = (it: SettlementItem): number => SPRITE_LOGICAL * SETTLEMENT_SCALE[it.type] * (it.scale ?? 1)

/** Объёмные поселения: спрайты-миниатюры в своей точке карты, растут вместе с масштабом */
export interface SettlementItem {
  x: number
  y: number
  type: SettlementType
  culture: string
  variant: number
  /** 'prov:<id>' или 'place:<id>' — что выбрать по клику */
  key?: string
  /** множитель размера (в горах селения мельче) */
  scale?: number
  /** вода ли в стольких единицах карты от поселения */
  wet?: (dx: number, dy: number) => boolean
  /** план поселения: миниатюра строится по нему, как в 3D-виде */
  plan?: string
  /** местность провинции: цвет поляны под поселением */
  terrain?: number
  /** с какого масштаба карты видно и нажимается (точки интереса) */
  /** доля роста на дату (growth.ts) и карта города */
  g?: number
  id?: string
  minZoom?: number
}

const SPRITE_PX = 256
const LEVELS = [256, 128, 64, 32, 16]
const SVERT = `#version 300 es
in vec2 aQuad;
in vec4 aBox;    // x, y точки земли; размер; прозрачность
in float aLayer;
uniform vec4 uView;   // лево, верх, масштаб в пикселях холста, 0
uniform vec2 uSize;
uniform vec2 uAnchor;
out vec3 vUv;
out float vA;
void main() {
  vec2 p = (aBox.xy - uView.xy + (aQuad - uAnchor) * aBox.z) * uView.z;
  gl_Position = vec4(p.x / uSize.x * 2.0 - 1.0, 1.0 - p.y / uSize.y * 2.0, 0.0, 1.0);
  vUv = vec3(aQuad, aLayer);
  vA = aBox.w;
}`
const SFRAG = `#version 300 es
precision mediump float;
precision mediump sampler2DArray;
in vec3 vUv;
in float vA;
uniform sampler2DArray uTex;
out vec4 outColor;
void main() { outColor = texture(uTex, vUv) * vA; }`

interface Slot { layer: number; seen: number; born: number }

/** Все поселения рисует видеокарта одним вызовом; картинок в памяти не больше CAP, давно не виденные уступают место */
export const SettlementRenderer = (LiveLayer as any).extend({
  options: { maxDpr: 2, className: 'settlement-canvas' },
  initialize(this: any, options?: L.LayerOptions) {
    L.setOptions(this, options)
    this._items = [] as SettlementItem[]
    this._slots = new Map<string, Slot>()
    this._tick = 0
  },
  _start(this: any, c: HTMLCanvasElement) {
    const gl = (this._gl = c.getContext('webgl2', { premultipliedAlpha: true, antialias: false })) as WebGL2RenderingContext | null
    if (!gl) return
    const cap = (this._cap = window.matchMedia('(pointer: coarse)').matches ? 160 : 320)
    const prog = (this._prog = gl.createProgram()!)
    for (const [type, src] of [[gl.VERTEX_SHADER, SVERT], [gl.FRAGMENT_SHADER, SFRAG]] as const) {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
      gl.attachShader(prog, s)
    }
    gl.linkProgram(prog)
    gl.useProgram(prog)
    const quad = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
    const q = gl.getAttribLocation(prog, 'aQuad')
    gl.enableVertexAttribArray(q)
    gl.vertexAttribPointer(q, 2, gl.FLOAT, false, 0, 0)
    this._buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, this._buf)
    for (const [name, n, off] of [['aBox', 4, 0], ['aLayer', 1, 16]] as const) {
      const at = gl.getAttribLocation(prog, name)
      gl.enableVertexAttribArray(at)
      gl.vertexAttribPointer(at, n, gl.FLOAT, false, 20, off)
      gl.vertexAttribDivisor(at, 1)
    }
    this._u = Object.fromEntries(['uView', 'uSize', 'uAnchor'].map((n) => [n, gl.getUniformLocation(prog, n)]))
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture())
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, LEVELS.length, gl.RGBA8, SPRITE_PX, SPRITE_PX, cap)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    this._slots.clear()
  },
  _stop(this: any) {
    this._gl?.getExtension('WEBGL_lose_context')?.loseContext()
    this._gl = null
    dropMinis()
  },
  setItems(this: any, items: SettlementItem[]) {
    this._items = [...items].sort((a, b) => a.y - b.y) // дальние раньше: ближние перекрывают
    this.redraw()
  },
  _put(this: any, key: string, sprite: HTMLCanvasElement) {
    const gl = this._gl as WebGL2RenderingContext | null
    if (!gl || this._slots.has(key)) return
    const slots = this._slots as Map<string, Slot>
    let layer = slots.size
    if (layer >= this._cap) {
      let oldest = '', seen = Infinity
      for (const [k, s] of slots) if (s.seen < seen) { seen = s.seen; oldest = k }
      if (seen >= this._tick - 1) return // всё место занято тем, что сейчас на экране
      layer = slots.get(oldest)!.layer
      slots.delete(oldest)
    }
    let from: HTMLCanvasElement = sprite
    LEVELS.forEach((px, level) => {
      if (from.width !== px) {
        const s = document.createElement('canvas')
        s.width = s.height = px
        const g = s.getContext('2d')!
        g.imageSmoothingQuality = 'high'
        g.drawImage(from, 0, 0, px, px)
        from = s
      }
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, level, 0, 0, layer, px, px, 1, gl.RGBA, gl.UNSIGNED_BYTE, from)
    })
    slots.set(key, { layer, seen: this._tick, born: performance.now() })
    this.redraw()
  },
  /** Какое видимое поселение под точкой (логические координаты): ближние перекрывают дальние */
  hit(this: any, x: number, y: number): SettlementItem | null {
    const scale = Math.pow(2, this._map?.getZoom() ?? 0)
    const items = this._items as SettlementItem[]
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i], logical = sizeOf(it)
      if (logical * scale < SETTLEMENT_MIN_PX[it.type] || (it.minZoom != null && scale < Math.pow(2, it.minZoom))) continue
      if (Math.abs(x - it.x) < logical * 0.28 && y - it.y > -logical * 0.3 && y - it.y < logical * 0.16) return it
    }
    return null
  },
  _paint(this: any, c: HTMLCanvasElement, v: LiveView) {
    const gl = this._gl as WebGL2RenderingContext | null
    if (!gl) return
    const tick = ++this._tick, now = performance.now()
    const slots = this._slots as Map<string, Slot>
    const right = v.left + v.w / v.scale, bottom = v.top + v.h / v.scale
    const cx = (v.left + right) / 2, cy = (v.top + bottom) / 2
    // запас вокруг окна: соседние города готовим заранее, до того как до них доедут
    const mx = (right - v.left) * 0.4, my = (bottom - v.top) * 0.4
    const out: number[] = []
    const want: [number, string, SettlementItem][] = []
    let growing = false
    for (const it of this._items as SettlementItem[]) {
      const logical = sizeOf(it), size = logical * v.scale
      if (size < SETTLEMENT_MIN_PX[it.type] * 0.8 || (it.minZoom != null && v.scale < Math.pow(2, it.minZoom))) continue
      if (it.x + logical < v.left - mx || it.x - logical > right + mx || it.y + logical < v.top - my || it.y - logical > bottom + my) continue
      const key = miniKey(it), slot = slots.get(key)
      if (!slot) { want.push([Math.hypot(it.x - cx, it.y - cy), key, it]); continue }
      slot.seen = tick
      const age = Math.min(1, (now - slot.born) / 220)
      if (age < 1) growing = true
      const alpha = age * Math.max(0, Math.min(1, (size - SETTLEMENT_MIN_PX[it.type]) / 7))
      if (alpha > 0) out.push(it.x, it.y, logical, alpha, slot.layer)
    }
    wantMinis(want.sort((a, b) => a[0] - b[0]).slice(0, this._cap / 2).map(([, key, o]) => ({ key, o })), (rel) => loadPlan<CityPlan>(rel), (key, cv) => this._put(key, cv))
    gl.viewport(0, 0, c.width, c.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    if (out.length) {
      const an = miniAnchor()
      gl.uniform4f(this._u.uView, v.left, v.top, v.scale * v.dpr, 0)
      gl.uniform2f(this._u.uSize, c.width, c.height)
      gl.uniform2f(this._u.uAnchor, an.x, an.y)
      gl.bindBuffer(gl.ARRAY_BUFFER, this._buf)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.DYNAMIC_DRAW)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, out.length / 5)
    }
    if (growing) this.redraw()
  }
}) as unknown as new (options?: L.LayerOptions) => L.Layer & {
  setItems: (i: SettlementItem[]) => void
  redraw: () => void
  hit: (x: number, y: number) => SettlementItem | null
}
