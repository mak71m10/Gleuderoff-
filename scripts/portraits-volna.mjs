// Портреты волны А (подключается в scripts/portraits.mjs). Стиль — по стране, внешность расы — по лору:
// люди — европейские лица (в пустыне — загорелые, на островах пиратов — южане и северяне), другие расы — как есть.
const BASE = 'oil painting on canvas, old master style, chiaroscuro, visible brush strokes, craquelure, half-length portrait, detailed face'

export const VOLNA_STYLE = {
  'Церковь Тьмы': `${BASE}, dark desert night shrine, a single violet lamp, deep shadows, muted purple, charcoal and sand tones`,
  'Великая Восточная Башня': `${BASE}, jungle island university observatory, brass astrolabes and a night sky through an arched window, deep blue and brass tones`,
  "О'Ндар Хаэль": `${BASE}, black volcanic glass hall in a jungle, thin red threads hanging behind, moonlight, black, crimson and silver tones`,
  'Пираты': `${BASE}, pirate island tavern with a torn sea chart pinned to a plank wall, warm lantern light, tarred wood, sea green and rust tones`,
  'Пустошь Наллы': `${BASE}, scorched desert with ruins of a black marble temple behind, harsh evening sun, dust, ochre and black tones`,
}

export function volnaRace(race, female, age) {
  const who = age < 16 ? (female ? 'girl' : 'boy') : female ? 'woman' : 'man'
  if (/Тёмн/.test(race)) return `a (dark elf ${who}:1.4), (obsidian black skin, pure white hair, pale lilac or silver eyes, long pointed elf ears, slender:1.35)`
  if (/Полуорк/.test(race)) return `a (half-orc ${who}:1.35), (greenish-grey skin, small lower tusks, heavy brow:1.3)`
  if (/Орк/.test(race)) return `an (orc ${who}:1.4), (green-grey skin, prominent lower tusks, heavy jaw:1.35)`
  if (/Тифлинг/.test(race)) return `a (tiefling ${who}:1.4), (curved horns, dusky red-violet skin, solid golden eyes:1.35)`
  if (/Гном/.test(race)) return `a (small gnome ${who}:1.35), (big round nose, bright eyes, weathered skin, no pointy hat:1.3)`
  if (/Дварф/.test(race)) return `a (dwarf ${female ? 'woman, female, no beard' : 'man'}:1.45), (short stout broad-shouldered dwarf, big nose, heavy brow:1.35)`
  if (/Голиаф/.test(race)) return `a (huge goliath ${who}:1.4), (stone-grey mottled skin, bald, dark tribal markings, massive build:1.35)`
  if (/Драконорожд/.test(race)) return `a (dragonborn ${who}:1.45), (reptilian dragon head, metallic scales, no hair:1.4)`
  if (/Людоящ/.test(race)) return `a (lizardfolk ${who}:1.45), (lizard head, grey-green scales, no hair:1.4)`
  if (/Полуэльф/.test(race)) return `a (${age} year old half-elf ${who}:1.35), (european features, slightly pointed ears:1.25)`
  if (/эльф/i.test(race)) return `an (elf ${who}:1.35), (european features, long pointed elf ears, tall slender:1.3)`
  if (/пустын/i.test(race)) return `a (${age} year old ${who}:1.35), (european features, deeply sun-tanned weathered skin, dark hair:1.2)`
  if (/южан|остров/i.test(race)) return `a (${age} year old ${who}:1.35), (southern european features, olive sunburnt skin:1.2)`
  return `a (${age} year old ${who}:1.35), (northern european features, pale weathered skin:1.25)`
}

export const VOLNA_CUSTOM = {
  // ---------- Церковь Тьмы ----------
  'ct-ash': 'gaunt old priest, face smeared with grey ash, hands grey from soot, plain black robe, a half mask held in the hand, stern fervent mood',
  'ct-salt': 'old priestess with salt-white fingertips, horns capped with silver, black hooded robe with salt crystals on the hem, calm commanding mood',
  'ct-mute': 'massive silent priest with a scarred closed mouth, big knuckles resting on a wooden screen, dark wool mantle, grave mood',
  'ct-night': 'completely hidden figure behind a painted leather screen, only a woman silhouette and one hand holding a clay cup of water, no face visible, mysterious',
  'ct-hadiya': 'wiry water carrier woman, wooden yoke with two leather waterskins, headscarf, kind tired eyes',
  'ct-nura': 'plump grumbling woman stitching a leather waterskin with a big needle, brown shawl, worried mood',
  'ct-merak': 'lean secretary with ink stains on the lips, chewed quill, black clerk robe, a heavy seal in the hand, watchful mood',
  'ct-grum': 'giant stonemason holding a block of black marble, leather apron, chalk drawing of a stepped temple behind',
  'ct-vetria': 'woman with a clean shaved head, a black band tied on the throat, dark confessor robe, cold gentle smile',
  'ct-yuvin': 'tiny physician with a lens on a strap, rolled sleeves, tweezers holding a splinter, nervous mood',
  'ct-hakim': 'old hunchbacked water carrier with a toothless smile, patched robe, a copper ladle',
  'ct-damir': 'young acolyte with protruding ears, black thread tied on the wrist, holding a bundle of candles, frightened eyes',
  'ct-ezra': 'heavy innkeeper in a greasy apron, counting on thick fingers, a row of boots behind, shrewd mood',
  'ct-sihra': 'old professional mourner, black veil pushed back, a handful of salt in the open palm, sorrowful mood',
  'ct-varg': 'caravan captain with a copper-capped broken tusk, very clean polished boots, travel cloak, curved sword, confident mood',
  'ct-yasim': 'very old blind seeress with milky white eyes, a small live lizard peeking from under the headscarf, bone amulets',
  'ct-lilit': 'dance house mistress with horns painted scarlet, loud laugh, silk shawl to the chin, gold earrings',
  'ct-oren': 'well engineer with a long beard tucked into the belt, a coil of rope over the shoulder, wooden winch parts',
  'ct-nerea': 'fisherwoman with a necklace of fish vertebrae, a net over the shoulder, night sea behind',
  'ct-treas': 'bald treasurer with a bone abacus and two ledgers, fine dark coat, suspicious mood',
  'ct-keeper': 'blind old scholar reading raised letters with fingertips in a huge black book, serene mood',
  'ct-tessa': 'pale blonde woman soldier, worn imperial leather armor with a scratched-off eagle, short sword, hard mood',
  'ct-morvein': 'ancient priestess with a white braid down to the knees, black silk robe, one finger raised as if whispering',
  'ct-ssarr': 'copper scaled priest with green patina on the scale edges, wide cheerful grin, blessing a stone block',
  'ct-elder': 'village elder-priest with a palm wood staff, simple robe, grumpy mood',
  'ct-karim': 'good-natured fat pilgrim with prayer beads of date stones, a basket of sweets, warm smile with cold eyes',
  'ct-asiya': 'woman with a grey streak in dark hair, a knife scar on the open palm, ragged desert cloak, haunted mood',
  'ct-nassir': 'foreign envoy with a henna-dyed red beard, rich silk robe, rings, a small chest of gold',
  'ct-tarik': 'stone dealer with rust stained leather gloves, camels behind, greedy cheerful mood',
  'ct-girta': 'woman miner with short singed hair, squinting at the light, a closed flask, soot on the cheeks',
}
