# Stable Diffusion и FLUX: промпты для портретов маслом

## Суть

1. Начни с персонажа: возраст, черты лица, выражение и одна примета. Роль покажи через предмет или костюм: например, архивариус в шерстяном камзоле с латунной застёжкой в форме ключа.
2. Задай кадр и свет: вертикальный портрет по грудь, разворот в три четверти, лицо в верхней части кадра, мягкий свет слева. Для серии закрепи ракурс и кадрирование, чтобы лица читались в карточках.
3. Опиши живопись через видимые признаки: масло на холсте, плотные мазки на освещённой стороне лица, мягкий край тени, два-три цвета и приглушённый фон. По музейному референсу выбери конкретный приём — например, рельеф краски у Рембрандта или яркий акцент у Вермеера.
4. В Stable Diffusion начни с коротких фраз. Пример: `older northern European archivist, crooked nose, brass key clasp on a dark wool doublet, chest-up three-quarter portrait, oil on canvas, visible brushstrokes, soft light from the left, muted umber background`. Если повторяется конкретный дефект, проверь отдельное поле `negative_prompt` (например, `watermark`). Поддержка весов вида `(слово:1.2)` зависит от реализации.
5. Для FLUX.2 [pro]/[max] начни с героя и позы, затем опиши технику и окружение связным текстом. Пример: `An older northern European archivist with a crooked nose turns slightly toward the viewer. In this chest-up oil painting on canvas, soft light from the left picks out the brass key clasp on his dark wool doublet. Visible brushstrokes model his face against a plain umber background.` Для этих моделей формулируй желаемый результат в основном промпте: отдельного поля для негативного промпта нет.
6. При сравнении двух формулировок в одной модели оставь одинаковые seed, размер, число шагов и настройки, меняй один признак за раз. Удачную формулировку проверь на нескольких других seed. При сравнении моделей используй один бриф и одинаковые критерии оценки.

## Референсы

- Рембрандт, «Автопортрет» (1660): рельефные мазки подчёркивают возраст и строение лица. [The Met](https://www.metmuseum.org/art/collection/search/437397)
- Ян Вермеер, «Девушка в красной шляпе»: разворот к зрителю и яркий цветовой акцент на фоне приглушённого гобелена. [National Gallery of Art](https://www.nga.gov/artworks/60-girl-red-hat)
- Diffusers: параметры промпта, негативного промпта и генератора случайных чисел для SDXL. [Документация SDXL](https://huggingface.co/docs/diffusers/main/api/pipelines/stable_diffusion/stable_diffusion_xl)
- Black Forest Labs: порядок описания и примеры изображений с промптами. [Руководство FLUX.2](https://docs.bfl.ai/guides/prompting_guide_flux2)
- Black Forest Labs: примеры формулировок для портрета и масляной живописи. [Text-to-Image Prompting](https://github.com/black-forest-labs/skills/blob/master/skills/flux-image-best-practices/rules/t2i-prompting.md)

## Как применить в Gleuderoff

1. В `scripts/portraits.mjs` разделить описания на приметы героя и стиль страны. Зафиксировать для страны ракурс, направление света и палитру, а у героя менять лицо, костюм и знак должности.
2. В `scripts/portraits-cloud.mjs` при подготовке `prompts.json` записывать модель, текст и seed для каждого ID. Для сравнения в облаке собрать две версии одного брифа: текущий вариант SD для `scripts/portraits-cloud/render.py` и связный промпт для отдельного прогона FLUX.2.
3. Перед `place` просматривать контактный лист пробной пачки в размере карточки и в полном кадре: узнаваемость героя, читаемость лица и знака должности, сходство света и палитры внутри страны. Повторно ставить в очередь только ID с отмеченной причиной брака.
