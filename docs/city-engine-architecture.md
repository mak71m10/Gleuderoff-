# Архитектура процедурного 3D-движка городов (Gleuderoff)

## 1. Технический аудит существующей системы

### Хранение данных и 2D-карты
- **База городов:** ~2790 планов поселений в `resources/default-world/maps/cities/<slug>.plan.json` (ссылки в `world.json` через `maps[].plan`, `provinces[].cityMapId` и `places[].innerMapId`).
- **Формат данных:** векторно-растровый гибрид:
  - 2D-подложка: `resources/default-world/maps/cities/<slug>.webp` (показ в Leaflet в 2D-режиме).
  - Векторный план (`CityPlan`):
    - `w, h` — размеры плана;
    - `buildings: number[][]` — плоские массивы `[districtIdx, specialFlag, x0, y0, x1, y1, ...]`;
    - `districts: { name, x, y }[]`, `landmarks: { b, name }[]`;
    - `scene: PlanScene`: `s` (масштаб), `style`, `forest`, `hills`, `rocky`, `tower`, `droof`, `citadel`, `dist` (полигоны кварталов), `water`, `fields`, `greens`, `squares`, `walls`, `roads`, `rivers`, `planks`, `bridges`, `earth`, `terrain` (патч высот `33×33` из карты мира `terrain.png`), `kranz` (террасы/подъёмники/ступени для Химмельскранца).
- **Ограничения исходных данных:**
  - В `.plan.json` **нет** явной высоты каждого отдельного здания, типа крыши, этажности и материалов по конкретному дому. Эти параметры выводятся детерминированно по площади/форме контура, району, роли (`landmarks`), стилю страны/культуры и версии генератора — с поддержкой ручных переопределений (`CityOverrides`).

### Текущая 3D-визуализация и переключение 2D ↔ 3D
- **Стек:** Electron + React + Three.js (`THREE.WebGLRenderer`, `ACESFilmicToneMapping`, `PCFSoftShadowMap`, `OrbitControls`).
- **Переключение 2D → 3D:** `MapView.tsx` рендерит `<City3D mapDef={...} mode={view3d} />` поверх 2D-карты, а `City3D.tsx` загружает `mapDef.plan` через `loadPlan<CityPlan>` и вызывает `buildProceduralCity(...)` из `src/renderer/src/city3d/index.ts` (с безопасным fallback на `buildCity` из `src/renderer/src/city3d.ts`).
- **Рендер и оптимизация:** основная 3D-сцена, рельеф, вода, мосты, стены, ворота, уникальные памятники (`city3dMonuments.ts`), культурные стили домов и пространственные чанки (`cells` с поэтапной достройкой фасадов `upgradeNear` вблизи камеры) реализованы в `src/renderer/src/city3d.ts`.

---

## 2. Модульная обвязка (`src/renderer/src/city3d/`)

Обвязка работает поверх `CityPlan` и `buildCity`, не изменяя исходные `.plan.json` и `world.json`:

1. **`parser.ts` — City Map Parser**
   - Читает `CityPlan` без мутации исходных данных.
   - Очищает и валидирует полигоны (удаление дублирующихся вершин, проверка площади, нормализация ориентации контуров).
   - Вычисляет метры (`k`), центр, радиус, OBB (ориентированный прямоугольник) каждого здания, классифицирует здания (обычные и особые/памятники).
   - Формирует детерминированный `seed = hash(cityId + '@' + GENERATOR_VERSION)`.

2. **`styles.ts` — Architectural Style System**
   - Определяет архитектурный профиль города (`ArchProfile`: `id`, `era`, `wealth`, `baseStyle`) по стилю плана и количеству зданий, с поддержкой переопределения `CityOverrides.styleId`.

3. **`diagnostics.ts` — Diagnostics & Layers**
   - Считает и отображает в реальном времени (`CityDiagnostics`): ID города, стиль/эпоху, число зданий, объектов, треугольников, draw calls, активный уровень детализации (LOD 0 / LOD 1 / LOD 2–3), время генерации и загрузки, текстуры, память JS, замечания парсера, а также переключатели слоёв (`LayerToggles`: здания, крыши, дороги, растительность, декор/люди, освещение).

4. **`index.ts` — Orchestrator (`buildProceduralCity`)**
   - Кэширует разобранные планы (`parsedCache`, LRU до 16 городов), подбирает профиль, строит сцену через `buildCity` из `city3d.ts`, навешивает послойное управление `setLayers` и сбор метрик `getDiagnostics` для панели «Диагностика» в `City3D.tsx`, сохраняя полную совместимость со всеми функциями 3D-вида (орбита, прогулка, время суток, жители, выбор зданий, локации, расы).
