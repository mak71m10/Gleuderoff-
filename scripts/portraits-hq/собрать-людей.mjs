// looks.json (краткие описания по публичным биографиям) + облик расы → люди.json для рисования
import fs from 'node:fs'
const R0 = 'E:/AI-data/portraits-new/', L = Object.assign({}, ...['looks.json', 'looks-люди.json'].filter((f) => fs.existsSync(R0 + f)).map((f) => JSON.parse(fs.readFileSync(R0 + f, 'utf8')))), w = JSON.parse(fs.readFileSync('resources/default-world/world.json', 'utf8'))
const out = {}
for (const e of w.entries) {
  const k = e.id.replace(/^lore-/, ''), t = L[k]; if (!t || e.kind !== 'character') continue
  const r = e.base.props.race, f = /жен/i.test(e.base.props.gender || ''), s = f ? 'female' : 'male'
  const orc = (x = '') => `${s} ORC, not a human${f ? ' and not an elf' : ''}: ${x || 'grey-green'} rough skin, ${f ? 'strong heavy jaw' : 'heavy sloping brow'}, broad flat green orc nose of the same colour as the face, lower tusks jutting over the lip, wolf-like ears, reddish eyes, no horns`
  const R = /полуорк/i.test(r) ? `${s} HALF-ORC: greenish skin, short lower tusks, heavy jaw, human eyes`
    : /степной/i.test(r) ? orc('olive') : /орк/i.test(r) ? orc()
    : /тролл/i.test(r) ? `${s} TROLL, a huge monster, not a human: grey stone-like cracked skin, big drooping nose, tiny dull eyes, wide mouth with uneven lower tusks, big ears, massive arms${f ? ', coarse long tangled hair' : ''}`
    : /огр/i.test(r) ? `${s} OGRE, a huge brute, not a human: grey-brown warty skin, small eyes, heavy jaw with underbite tusks, almost bald`
    : /гоблин/i.test(r) ? `${s} GOBLIN: small creature, olive-green skin, huge pointed ears, long nose, sharp teeth`
    : /кальтр/i.test(r) ? `${s} KALTRAN, tall non-human being: smooth pale bone-white chitin shell instead of skin, ridged plated face without nose and hair, crest of chitin horns on the head, deep dark eyes${f ? ', slender build' : ''}`
    : /высш|скугг/i.test(r) ? `${s} ${/высш/i.test(r) ? 'HIGH ' : ''}SKUGGA, not a human: very pale ashen skin, sharp cheekbones, long black claws on the fingers${/высш/i.test(r) ? ', large dark leathery bat-like wings folded behind the shoulders like a cloak' : ''}`
    : /рейг/i.test(r) ? `${s} REIG-ZIROG, not a human: dark violet skin, glowing green eyes, long pointed ears, lean sinewy build`
    : /сильва/i.test(r) ? `${s} SYLVA, a plant being: skin of bark and green leaves, hair of twigs, leaves and flowers, body of woven stems`
    : /ящер/i.test(r) ? `${s} LIZARDFOLK: full head of a lizard, green scales, slit eyes, no hair`
    : /драконорож/i.test(r) ? `${s} DRAGONBORN: full head of a dragon, bronze scales, small horns`
    : /табакси/i.test(r) ? `${s} TABAXI: full head of a leopard, spotted fur, amber cat eyes`
    : /илутс/i.test(r) ? null
    : /крылат/i.test(r) ? `${s} WINGED ELF: small delicate figure, long pointed ears, soft grey feathered wings behind the shoulders`
    : /тёмн|дроу/i.test(r) ? `${s} DARK ELF, not a human: skin black as polished obsidian, pure white hair, pale lilac eyes, long pointed ears`
    : /сумер/i.test(r) ? `${s} DUSK ELF, not a human: ashen charcoal-grey skin, silver-white or black hair, almost white eyes, long pointed ears`
    : /солнечн/i.test(r) ? `${s} SUN ELF: bronze skin, copper or golden hair, eyes like liquid gold, long pointed ears`
    : /кровав/i.test(r) ? `${s} BLOOD ELF: fair skin, dark red hair, bright green eyes, long pointed ears, gloves`
    : /полуэльф|элеон/i.test(r) ? `${s} HALF-ELF, Northern European face, slightly pointed ears${/элеон/i.test(r) && !f ? ', black hair and thick black beard' : ''}`
    : /эльф|ладэс|элуин/i.test(r) ? `${s} ELF, fine elegant face, long pointed ears`
    : /дварф/i.test(r) ? `${s} DWARF, short and very stocky, broad face${f ? ', thick braids' : ', big long braided beard'}, rounded ears`
    : /гном/i.test(r) ? `${s} GNOME, tiny person, very large prominent nose, tanned face, bright eyes, sticking-out hair`
    : /златай/i.test(r) ? `${s} ordinary human, Northern European face, small round human ears, golden-blond hair, amber eyes, fair skin`
    : /человек|норд|момит/i.test(r) ? `${s} human, Northern European face, rounded ears` : null
  if (!R) continue
  const hairless = /кальтр|ящер|драконорож|табакси/i.test(r)
  out[k] = `${R}. ${hairless ? t.replace(/,?\s*(with|and)?\s*[^,.]*\b(hair|beard|moustache|braids?|eyebrows)\b[^,.]*/gi, '') : t} Medieval clothes closed up to the neck`
}
fs.writeFileSync(new URL('./люди.json', import.meta.url), JSON.stringify(out, null, 1)); console.log(Object.keys(out).length)
