# Облачные портреты Gleuderoff

Выполняйте команды из корня рабочей копии проекта. Для раскладки нужны установленные зависимости проекта (в том числе `sharp`) и Python 3. Имя или путь к исполняемому файлу Python можно указать в `PORTRAITS_PYTHON`.

1. Соберите пачку одной командой. ID через пробел выбирают персонажей и богов, включая тех, у кого уже есть портрет. Можно указать ID с префиксом `lore-` или без него. Без ID команда берёт недостающие портреты персонажей из стандартной подборки `portraits.mjs`.

   ```powershell
   node scripts/portraits-cloud.mjs prepare adalbert-osterveld jakasta lore-oramey
   ```

   Команда выведет путь к новой папке `tools/sd/cloud/batch-…`. В ней лежат `Colab.ipynb`, `Kaggle.ipynb` и `prompts.json`. Запросы уже встроены в оба блокнота. Оставьте папку на компьютере до импорта.

2. Загрузите один блокнот в выбранный сервис. В Colab выберите GPU и нажмите **Среда выполнения → Выполнить всё**. Браузер предложит скачать `portraits.zip`. На Kaggle включите **GPU** и **Internet**, затем нажмите **Save Version → Save & Run All** и скачайте `portraits.zip` из **Output** сохранённой версии. [Справка Colab](https://research.google.com/colaboratory/faq.html), [справка Kaggle](https://www.kaggle.com/docs/notebooks).

3. Разложите готовые кадры одной командой. Подставьте путь к папке, выведенный на первом шаге, и путь к скачанному архиву.

   ```powershell
   node scripts/portraits-cloud.mjs place "tools/sd/cloud/batch-…" "C:/Users/…/Downloads/portraits.zip"
   ```

   Команда сверит архив с пачкой, подготовит WebP с нужной обрезкой и заменит одноимённые портреты в `resources/default-world/portraits/`. При следующей сборке мира `seed-lore.mjs` проставит `base.image` у персонажей и богов по наличию WebP. При частичном архиве команда перечислит недостающие кадры. Пока облачная сессия жива, можно снова запустить ячейку рисования для остальных или запустить последнюю ячейку для выгрузки готовых.

## Существующий экспорт из рабочих копий Claude

Для старого файла `prompts.json` с полями `tree` используйте `--prompts`. В аргументах укажите фактические пути и сохраните новую папку пачки.

```powershell
node scripts/portraits-cloud.mjs prepare --prompts "tools/sd/cloud/prompts-all.json"
node scripts/portraits-cloud.mjs place "tools/sd/cloud/batch-…" "portraits.zip" --worktrees ".claude/worktrees"
```

Если нужна одна ветка, добавьте `--tree <имя>` к подготовке. Для раскладки прямо в эту рабочую копию запустите `place` из неё без `--worktrees`. Для архивов нового конвейера используется идентификатор пачки внутри ZIP.
