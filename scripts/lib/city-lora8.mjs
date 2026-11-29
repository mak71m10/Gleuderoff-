export const LORA8_STYLES = {
  'Республика Шеша': 'she',
  'Вуфинская Республика': 'vuf',
  'Тоскана': 'tos',
  'Кальтранская Республика': 'kalt',
  'Архиепископия Окрупия': 'okr',
  'Архиепархия Бувезеона': 'buv',
  'Архиепархия Луправена': 'lup',
  'Архиепархия Ошоморида': 'osh',
}

export function patchLora8(c, _p, _world) {
  if (LORA8_STYLES[c.state]) c.style = LORA8_STYLES[c.state]
}
