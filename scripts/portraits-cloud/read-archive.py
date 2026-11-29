"""Извлекает только PNG, перечисленные в исходной пачке."""
import json
import sys
from pathlib import Path
from zipfile import BadZipFile, ZipFile

archive, manifest, scratch, batch_id = sys.argv[1:]
rows = json.loads(Path(manifest).read_text(encoding="utf-8"))
expected = {(q["tree"] + "__" if "tree" in q else "") + q["id"] + ".png" for q in rows}

try:
    with ZipFile(archive) as bundle:
        names = bundle.namelist()
        if len(names) != len(set(names)):
            raise ValueError("В архиве повторяются имена файлов.")
        unexpected = set(names) - expected - {"batch.txt"}
        if unexpected:
            raise ValueError("В архиве есть лишние файлы: " + ", ".join(sorted(unexpected)))
        tag = bundle.getinfo("batch.txt")
        if tag.file_size != len(batch_id) or bundle.read(tag) != batch_id.encode():
            raise ValueError("Архив собран из другой пачки.")
        files = sorted(set(names) & expected)
        if not files:
            raise ValueError("Архив не содержит готовых портретов.")
        for name in files:
            entry = bundle.getinfo(name)
            if not 0 < entry.file_size <= 8 * 1024 * 1024:
                raise ValueError(f"Недопустимый размер PNG: {name}")
            (Path(scratch) / name).write_bytes(bundle.read(entry))
    print(json.dumps(files))
except KeyError:
    sys.exit("В архиве отсутствует идентификатор пачки (batch.txt).")
except (BadZipFile, OSError, ValueError, RuntimeError) as error:
    sys.exit(f"Не удалось прочитать архив: {error}")
