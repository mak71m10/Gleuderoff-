#!/bin/sh
# Полный конвейер сборки мира (порядок — по пометкам «после …» в скриптах).
# Запуск: sh scripts/rebuild-world.sh; с шага: FROM=history-provinces sh scripts/rebuild-world.sh
# city-maps здесь нет: без аргументов он перерисовывает все планы городов. Планы новых поселений: node scripts/city-maps.mjs gen <slug…>
# Перед запуском останови превью: оно держит world.json открытым.
run() { # шаг падает на записи, если world.json кто-то читает, — тогда повторяем
  for try in 1 2 3 4; do
    node --max-old-space-size=8192 --import ./scripts/lib/safe-write.mjs "scripts/$1.mjs" 2>/tmp/rw-err && return 0
    cat /tmp/rw-err
    grep -q "UNKNOWN: unknown error, open\|EBUSY" /tmp/rw-err || return 1
    echo "   файл занят, повтор $try"; sleep 5
  done; return 1
}
set -e
for s in seed-lore history-provinces empire-detail argus-detail legislatures republic-detail south-detail church-detail old-lora-detail styria-detail mangenium-detail exiles-detail north-detail kreit-detail farvol-detail highland-detail cheafaral-detail crydon-detail gareford-detail temeria-detail lyria-detail kogalym-detail kulagon-detail elfborn-detail silvland-detail harnmark-detail kagia-detail redania-detail pavilion-detail tavarvait-detail feinoko-detail olekoht-detail uunaash-detail greninsword-detail ntower-detail bezdna-detail boletaria-detail magnolia-detail kreccaka-detail reich-detail south-church-detail old-polish-detail darkchurch-detail wasteland-detail ondar-detail easttower-detail pirates-detail ozukawa-detail veka-detail dzan-qin-detail krostford-detail noronado-detail zlatai-detail zlatai-communes-detail langinat-detail hetmanate-detail concepts-detail orcs-a-detail orcs-b-detail elza-yana-detail liza-detail secret-detail armies-detail dynasties-detail econ-detail holes-detail tech-detail tech-tree-detail circles-detail sheet-detail books army-routes portraits-link world-fixes city-new-13 strip-draft; do
  [ -n "$FROM" ] && [ "$s" != "$FROM" ] && continue; FROM=
  echo "== $s"; run "$s"
done
echo "== ГОТОВО"
