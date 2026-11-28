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
  // ---------- Пираты ----------
  'pi-rocco': 'heavy pirate lord in a lace collar from someone else, leather chest pouch with torn map pieces, rings, calculating smile',
  'pi-sabina': 'young swordswoman captain with a thin scar from ear to lip, two rapiers, red sash',
  'pi-nando': 'dry old quartermaster with grey stubble and three knotted counting cords on the belt',
  'pi-gianni': 'red bearded giant with a red cloth over one eye, cutlass',
  'pi-marta': 'old woman captain with brown teeth, mending a sail with a big needle, weathered',
  'pi-isabo': 'tanned woman clan leader with an anchor tattoo on the back of the hand, black widow sash',
  'pi-guccio': 'broad bald oarsman chief with huge shoulders and a drum mallet',
  'pi-dina': 'navigator woman with a short black braid and salt-watering eyes, sounding line',
  'pi-bianca': 'small woman in eternal mourning dress with pearl buttons, hard eyes',
  'pi-lucia': 'young woman in an old altered mourning dress with pearl buttons, knowing smile',
  'pi-tancred': 'half-elf former galley slave with an ash-grey mane and ring scars, a broken chain',
  'pi-olaf': 'northern deserter with a shaved nape and a brand on the forehead',
  'pi-gharza': 'huge orc woman captain with a silver capped left tusk, sitting on a powder keg, axe',
  'pi-mogu': 'old orc gunner deaf in one ear, sooty, holding a cannonball',
  'pi-pietro': 'wrinkled old fisherman smoking a pipe with a rain lid, oar',
  'pi-benno': 'thin old judge in a worn robe from captured cargo, oilcloth bound book',
  'pi-carla': 'gnome cartographer woman with a magnifying glass on a copper arm, parchment scraps',
  'pi-joris': 'foreign accountant with white cuffs stained by tavern soot, a small chest of silver',
  'pi-bruno': 'ruddy friar in a white habit with a greasy hem, purse and prayer beads',
  'pi-zelda': 'tiefling tavern keeper with filed horns and a loud laugh, mug in hand',
  'pi-nero': 'barefoot cabin boy with a bag over one shoulder, a torn map piece under the shirt',
  'pi-agata': 'ship healer woman with a grey braid and an amputation knife in a leather case',
  'pi-viggo': 'red haired pirate poet with a lute missing two strings',
  'pi-ferrante': 'one-legged castle warden with a wooden leg capped in brass, spyglass',
  'pi-raffa': 'lithe wet smuggler captain, rope coil, sly grin',
  'pi-xiss': 'dark elf trader woman in a deep hood against the sun, vials and pearls',
  'pi-orso': 'silent executioner carrying a plank on the shoulder',
  'pi-elena': 'impatient young woman captain with an ornate gnome-made pistol',
  // ---------- О'Ндар Хаэль ----------
  'od-siareth': 'tall queen with white hair in eleven braids, six crimson threads tied on the wrists, black glass crown pin, high-collared black and crimson gown, cold watchful mood',
  'od-nerys': 'thin-lipped princess with old burn marks on the lips, a silver spoon on a chain, dark dress, wary mood',
  'od-velka': 'very old priestess with ash-dark eyes, soft smile, violet and black temple robe, an embroidered belt with names',
  'od-irhaal': 'woman with cropped hair of mourning, a grey thread on the throat, plain grey dress, proud bitter mood',
  'od-thessra': 'wiry huntress with three claw scars on the cheek, a spear, dark green leathers',
  'od-nimue': 'diver matriarch with pale salt marks on the dark skin, strings of black pearls, wet hair',
  'od-ravena': 'captain matriarch with a golden anchor earring and shoulder-length hair, loud grin, sea coat',
  'od-isvara': 'poisoner matriarch wearing ray-skin gloves, a small green vial, calm dangerous smile',
  'od-ildra': 'glassmaker with a burn over half the face, a shard of black mirror on the neck, forge glow',
  'od-yllia': 'short-sighted astrologer with a pale star tattooed on the eyelid, midwife bag',
  'od-maelis': 'spinner with pricked fingers, a silk dress too fine for her, tired eyes',
  'od-sorre': 'ancient judge woman blind in one eye, a black board with eleven hooks and red threads on her knees',
  'od-zayl': 'old huntress queen sitting astride a saddle, sun-faded leather, regretful mood',
  'od-iriss': 'motionless deposed queen with hands folded in the lap, simple grey shift, silent mood',
  'od-kaelen': 'silent male bodyguard with shaved head and a red stripe across the forehead, two curved blades',
  'od-dreven': 'broad shouldered male smith with soot on the hands, a thread hidden under the belt, defiant mood',
  'od-saiva': 'young priestess with a faint greenish tint to the skin under smeared ash, fervent eyes',
  'od-quilla': 'old healer with a basket of leeches, counting a pulse, black apron',
  'od-vessa': 'sea captain with salt crusted face, crooked obsidian knife, dark sails behind',
  'od-talin': 'stooped mirror maker polishing a black obsidian mirror with chamois, leather bib',
  'od-miraen': 'young pearl diver with a pearl string in wet white hair, curious eyes',
  'od-ashka': 'night guard commander with a narrow black cloth over the face, two curved swords on her back',
  'od-orrin': 'soft male musician with a bone flute, silk shirt, fearful gentle mood',
  'od-hesk': 'young record keeper with ink stained fingers and a skein of thread on the elbow',
  'od-liatar': 'stone statue of an ancient woman holding a broken thread, weathered, harbour mist',
  'od-elatir': 'captive pale-skinned surface elf with fair hair and a cut braid, ship carpentry tools',
  'od-morra': 'round faced laughing midwife with an instrument bag and letters tucked in the belt',
  'od-nasha': 'girl with scraped knees, a thread on the little finger, holding a throwing dart',
  // ---------- Великая Восточная Башня ----------
  'et-sennet': 'young seer with puffy eyelids, resin-stained fingers, a smoking censer, soft threatening smile, dark violet student robe',
  'et-ilvara': 'old astronomer woman with cropped silver hair, a copper sighting ring on the thumb, high-collared blue robe, severe mood',
  'et-maro': 'weathered barefoot water seer with a flask of sea water on the neck, rough linen, sea wind in the hair',
  'et-tessel': 'small mathematician woman with three quills behind the ear, a thick table of rainfall under the arm, sharp look',
  'et-korin': 'scholar with an acid scar on the cheek, a leather apron over the robe, a glass retort in hand',
  'et-aurel': 'ancient elf with one clouded eye, looking through a bronze tube, deep blue mantle',
  'et-nivia': 'broad loud woman with a long braid smelling of seaweed, shell necklace, weathered face',
  'et-brann': 'stooped bookkeeper with an ink callus, an abacus, a single bone lot in the fingers',
  'et-oda': 'old woman who sleeps sitting, dried wormwood threads woven in white hair, grey shawl',
  'et-hanna': 'stout baker woman with flour on the eyebrows, rolled sleeves, a loaf under the arm, loud mood',
  'et-udo': 'dark tanned boatman missing one finger, a coil of rope, sun-bleached shirt',
  'et-reslin': 'thin university rector with a small lens on a chain, black gown, pale and coughing',
  'et-mirta': 'young fisherwoman with a harpoon scar on the forearm, direct stare, net',
  'et-fenn': 'potter with dry clay on the fingers, tapping a jug to hear the crack',
  'et-karsa': 'strict money changer woman in a black dress, coin scales on the belt',
  'et-oll': 'very old rice farmer in a straw cape, a hoe used as a staff',
  'et-keeper': 'slender record keeper with black cuttlefish ink on the fingers, a huge leather book',
  'et-liran': 'upright old elder with a sickle in the belt, plain undyed clothes, grim mood',
  'et-dara': 'tall guard captain woman in a night-blue gambeson with brass star buttons, spear',
  'et-rhem': 'harbour master with a braided beard and a brass spyglass, blue sail behind',
  'et-lia': 'young student girl with bitten nails and charcoal drawings on the cuffs, frightened determined eyes',
  'et-gart': 'quiet stocky attendant with burned hands, carrying a water jug, avoiding eyes',
  'et-bodil': 'heavy cook woman with red hands, a ladle and a pot of broth, proud smile',
  'et-pimm': 'bald instrument maker with three pairs of spectacles on the forehead, brass quadrant, tools',
  'et-ingrid': 'quick young woman with an iron hair net, northern grey wool robe, a sealed letter',
  'et-amadu': 'polite envoy in a dark blue turban with a cane topped by a rotating sphere, silk robe',
  'et-ivo': 'hungry boy student counting on fingers, oversized hand-me-down robe',
  'et-celeb': 'elf physician in a grey apron with a row of vials on the belt, calm mood',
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
