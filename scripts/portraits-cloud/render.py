# Ячейка 1. Видеокарта и зависимости
import subprocess
import sys

import torch

if not torch.cuda.is_available():
    raise RuntimeError("Включите GPU в настройках блокнота и запустите его снова.")
print("Видеокарта:", torch.cuda.get_device_name(0), flush=True)
subprocess.run([
    sys.executable, "-m", "pip", "install", "-q",
    "diffusers==0.35.2", "transformers==4.57.1", "accelerate==1.11.0",
], check=True)

# ---
# Ячейка 3. DreamShaper 8 и кодирование длинных запросов с весами
import re

from diffusers import DPMSolverMultistepScheduler, StableDiffusionImg2ImgPipeline, StableDiffusionPipeline

pipe = StableDiffusionPipeline.from_pretrained(
    "Lykon/dreamshaper-8", torch_dtype=torch.float16, variant="fp16", use_safetensors=True,
).to("cuda")
pipe.scheduler = DPMSolverMultistepScheduler.from_config(
    pipe.scheduler.config, use_karras_sigmas=True, algorithm_type="dpmsolver++",
)
hires = StableDiffusionImg2ImgPipeline.from_pipe(pipe)
pipe.set_progress_bar_config(disable=True)
hires.set_progress_bar_config(disable=True)

WEIGHT_TOKEN = re.compile(r"\\[()\[\]\\]|\\|\(|\[|:\s*([+-]?[.\d]+)\s*\)|\)|]|[^\\()\[\]:]+|:")


def parse_weights(text):
    chunks, round_brackets, square_brackets = [], [], []

    def multiply(start, weight):
        for chunk in chunks[start:]:
            chunk[1] *= weight

    for match in WEIGHT_TOKEN.finditer(text):
        token, weight = match.group(0, 1)
        if token.startswith("\\"):
            chunks.append([token[1:], 1.0])
        elif token == "(":
            round_brackets.append(len(chunks))
        elif token == "[":
            square_brackets.append(len(chunks))
        elif weight is not None and round_brackets:
            multiply(round_brackets.pop(), float(weight))
        elif token == ")" and round_brackets:
            multiply(round_brackets.pop(), 1.1)
        elif token == "]" and square_brackets:
            multiply(square_brackets.pop(), 1 / 1.1)
        else:
            chunks.append([token, 1.0])
    for start in round_brackets:
        multiply(start, 1.1)
    for start in square_brackets:
        multiply(start, 1 / 1.1)
    return chunks


@torch.no_grad()
def encode(text):
    tokenizer, encoder = pipe.tokenizer, pipe.text_encoder
    ids, weights = [], []
    for chunk, weight in parse_weights(text):
        chunk_ids = tokenizer(chunk, add_special_tokens=False, verbose=False).input_ids
        ids.extend(chunk_ids)
        weights.extend([weight] * len(chunk_ids))
    encoded = []
    size = tokenizer.model_max_length
    for start in range(0, max(len(ids), 1), size - 2):
        end = start + size - 2
        tokens = [tokenizer.bos_token_id, *ids[start:end], tokenizer.eos_token_id]
        padded = tokens + [tokenizer.pad_token_id] * (size - len(tokens))
        chunk_weights = [1.0, *weights[start:end]] + [1.0] * (size - len(tokens) + 1)
        embedding = encoder(torch.tensor([padded], device=encoder.device))[0]
        weighted = embedding * embedding.new_tensor(chunk_weights).unsqueeze(-1)
        encoded.append(weighted * (embedding.float().mean() / weighted.float().mean()))
    return torch.cat(encoded, dim=1)


empty_embedding = encode("")


def prompt_args(positive, negative):
    pos, neg = encode(positive), encode(negative)
    while pos.shape[1] < neg.shape[1]:
        pos = torch.cat([pos, empty_embedding], dim=1)
    while neg.shape[1] < pos.shape[1]:
        neg = torch.cat([neg, empty_embedding], dim=1)
    return dict(prompt_embeds=pos, negative_prompt_embeds=neg)

# ---
# Ячейка 4. Рисование. Готовые PNG сохраняются между перезапусками ячейки.
from PIL import Image

for index, q in enumerate(PROMPTS, 1):
    dest = OUT / q["file"]
    if dest.exists():
        continue
    generator = torch.Generator("cuda").manual_seed(q["seed"])
    kwargs = prompt_args(q["prompt"], q["negative"])
    first = pipe(**kwargs, width=512, height=640, num_inference_steps=28, guidance_scale=6.5, generator=generator)
    if any(first.nsfw_content_detected or []):
        print(f"[{index}/{len(PROMPTS)}] {q['id']} — пропущен фильтром", flush=True)
        continue
    scaled = first.images[0].resize((768, 960), Image.Resampling.LANCZOS)
    final = hires(**kwargs, image=scaled, strength=0.4, num_inference_steps=30, guidance_scale=6.5, generator=generator)
    if any(final.nsfw_content_detected or []):
        print(f"[{index}/{len(PROMPTS)}] {q['id']} — пропущен фильтром", flush=True)
        continue
    pending = dest.with_suffix(".tmp")
    final.images[0].save(pending, format="PNG")
    pending.replace(dest)
    print(f"[{index}/{len(PROMPTS)}] {q['id']} — готов", flush=True)

# ---
# Ячейка 5. Упаковка готовых кадров
from zipfile import ZipFile

finished = [q["file"] for q in PROMPTS if (OUT / q["file"]).is_file()]
if not finished:
    raise RuntimeError("В этой сессии ещё нет готовых кадров.")
archive = WORK / "portraits.zip"
partial = archive.with_suffix(".tmp")
with ZipFile(partial, "w") as bundle:
    bundle.writestr("batch.txt", BATCH_ID)
    for name in finished:
        bundle.write(OUT / name, name)
partial.replace(archive)
print(f"В архиве {len(finished)} из {len(PROMPTS)} портретов: {archive}", flush=True)
