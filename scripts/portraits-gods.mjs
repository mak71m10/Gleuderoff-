// Облики и символы из scripts/lore/gods.mjs и Книг Света, Тьмы и Хаоса.
// Там, где лик не описан, это иконография по домену и культу.
export const godSubjects = new Map(Object.entries({
  oramey: 'primordial lord of Light, severe luminous face, white mantle over gilded armor, upright Sword of Light blazing white-gold, symmetrical dawn rays',
  nalla: 'primordial Mother of Darkness and mistress of demons, regal matron in black robes of shadow, hand shaping a clay figure, ruined black marble gate sealed behind her, deep burgundy rim light',
  'nalla-sisters': 'group icon of sister goddesses of the primordial sea, several distinct waist-up figures in wave-patterned robes, silver foam halos sinking into a midnight-blue abyss, distant new coastline above them',
  zinkamer: 'allegorical icon of pre-creation Void, faceless shoulder-shaped absence in pitch-black space, bent rings of cold light and violet wisps tracing the edges of nothingness',
  halshult: 'giant presence formed entirely of storm waves, face briefly visible in scattered sea spray, coral and shells in the surf, slate-green sea under lightning',
  vlastitel: 'kind grey-haired elder in flowing white robes, raised blessing hand, small offering of sweets, falcon on a branch with bear and horse silhouettes, soft amber woodland light',
  setilat: 'ancient deity of living water, massive translucent humanoid made of dark currents, one hand forming a school of fish, sealed stone temple on the ocean floor, cold blue-green glimmer',
  nilt: 'deepwater goddess with gill-like folds, pearly sea-green features and a mantle of fins, small mermaid and siren silhouettes in the depths, indigo water lit by bioluminescence',
  uktulalan: 'formless spirit of living breath given temporary shape by woven grass, reeds and stones from an orc shamanic rite, no flesh, pale gold wind sweeping through the green figure',
  tenemor: 'human guise of the god of pure Chaos, warrior in armor holding an upright sword, plates shifting into strange shapes, face obscured in the visor, amethyst light and black smoke',
  bodhisattva: 'serene male deity in ivory robes, restrained tension in the eyes, hands at rest, perfectly aligned gilded circles, clear steady dawn light',
  komosar: 'tall hollow figure wholly clothed in black, raven mask and a cloak opening into wings, shifting chaos within the folds, closed medical folio and two crossed blades, muted ivory sidelight',
  fatal: 'illusionist with a shifting face doubled by mirage, brocade robe in violet and brass, enchanted blade changing shape in one hand, disorienting labyrinth arches in the background',
  magnus: 'colossal smith made of dark stone and flowing magma, glowing fissures across shoulders, forge hammer beside an anvil, orange coals against black basalt',
  sharkhan: 'black smoke spirit with dark violet eyes inside black armor, giant sand serpent coiling behind him, ochre dust storm and violet edge light',
  argentu: 'serene star maiden in burnished dark armor reflecting the cosmos, fingers arranging a constellation, silver starlight across an indigo sky',
  foranif: 'heavily armored knight in battered black plate with venom-green ornament, horned mask and red eyes, ancestral sword held vertically, green glints in smoky darkness',
  moraun: 'unsettling god of the Blood Plane, gaunt silhouette in a dark crimson mantle, eternally burning sword illuminating his face from below, deep red mist',
  yunona: 'goddess of time at a loom, grave lucid gaze, silver-grey robes, fingers guiding three threads of fate in gold, silver and indigo, still light in the Plane of Forgotten Time',
  malal: 'lean humanoid with layered masks, black and white garments and a ritual drum, strictly monochrome palette, figure split between white light and black shadow',
  ihirihara: 'two-faced bone giant with exactly six arms holding puppet strings, two pairs of wings with one skeletal pair and one made of feathers, curled bone tendrils, ivory lit by violet stage light',
  untarmun: 'forest giant with a skull head, red eyes and branching deer antlers, moss across shoulders, pack of wild hounds in the gloom, deep pine green with red pinpoints',
  ditoremus: 'night demon made of solid darkness, layered masks hiding a scar except at one edge, velvet-like silhouette, cold blue and violet moonlit contours',
  floamoris: 'living sacred tree as a bust-like composition, trunk and crown flowing into a mantled silhouette, new blossoms, roots cradling a hearth ember, honey-gold and soft spring green',
  burdyak: 'portly laughing troll in a sumptuous brocade robe, small wooden ale barrel and cured meat, copper rings and warm firelight, deep amber and moss green',
  gurbgash: 'gigantic black troll with exactly six arms, necklace of stylized dried heads with intact features, rocky shoulders, fog turning into orange flames, glowing forge-red outlines',
  dagot: 'faceless judge in a polished gold mask and ornate draped ceremonial robes, hammer of justice and Dovod dagger held ceremonially, symmetrical bronze light',
  kalev: 'ascended human chieftain of the Vironian tribes, windblown travel cloak with a bronze clasp, broad sword held upright, pale light breaking through open skies',
  mormor: 'stern and fair goddess of the dead, deep charcoal funeral robes, an open hand weighing a small luminous soul, tombstones and old khan crypts receding in cold blue light',
  aelina: 'beautiful lady with Eastern features in a sumptuous layered gown, heartbroken gaze, a split heart jewel as a devotional emblem, wine-red and rose gold in soft twilight',
  grilinor: 'cursed demon burning from within, cracked charcoal skin lit by inner embers, shattered glass heart between his hands, ochre glow dimming into black',
  malakar: 'shapeshifting winged humanoid with a half-formed face, one side crisp and the other dissolving into smoke, ink-black wings, sickly yellow-green and violet sidelight',
  lernik: 'watchful humanoid in the rich embroidered clothes of a Kaltran merchant, coins passing from one palm to the other, amber candlelight on russet velvet and gold',
  kairi: 'composed battle goddess in pale steel armor and a grey mantle, a single fine white thread curved between her gauntlets, cold dawn against a dark sky',
  elu: 'quiet goddess of clarity in a pearly robe, holding an eye-shaped sphere that emits one clear ray, calm attentive face, soft white and silver-gold light',
  ubergal: 'shapeshifting scholar god in indigo robes with a doubled profile, suspended armillary sphere and an hourglass, vast levitating fortress in the distance, violet starlight',
  tur: 'hefty Kaltran god in impenetrable heavy armor, massive axe by his shoulder, convivial expression, sparks of the forge and warm bronze light',
  issikar: 'sea guardian with a humanlike torso and fish tail, waist-up pose with tail curling behind, trident and wooden ships wheel, dolphins in the surf, sea-blue with bright teal highlights',
  amaterasu: 'wise mother goddess of the Yut people emerging from the earth, layered robes in ochre and leaf green, flowering shoots in her hands, warm light among roots and soil',
  'cr-laentar': 'elder lightkeeper in a sea cloak holding a bronze lantern, lighthouse visible in pearl-grey fog, steady warm light guiding boats home',
  'cr-merissa': 'goddess of fair winds with one hand on a wooden helm, wind filling her sea-green mantle, carved prow and shipyard behind her, light from a stern candle',
  'cr-talvir': 'solemn sea judge in a dark blue robe, a coin and a votive candle before him, pale soul lights drifting across calm water through silvery mist',
  'tm-orian': 'steadfast guardian at a weathered doorway, one hand opening the door, candle on the threshold and a bowl of soup, dark blue dusk meeting amber hearth light',
  'ly-mnemea': 'grave keeper of names in ash-grey robes, chisel and small stone tablet, rows of plain memorial tablets in the background, quiet evening light',
  'kg-orken': 'gentle saint in a humble linen robe, round loaf cut into four pieces, offering one portion with three on the table, warm golden light on grain and wood',
}))

const style = 'old master oil painting, religious icon, divine half-length portrait, rich pigments, visible brushwork, plain unlettered background'

export function godPortrait(id, seed, humanNegative) {
  const subject = godSubjects.get(id)
  if (!subject) throw new Error(`Нет описания портрета божества: ${id}`)
  let negative = humanNegative.replace(
    ' (asian:1.5), (east asian, chinese, japanese, korean, mongolian:1.4), epicanthic fold, monolid eyes, narrow eyes,',
    '',
  )
  if (id === 'ihirihara' || id === 'gurbgash') negative = negative.replace(', extra limbs', '')
  return {
    id,
    seed,
    prompt: `${style}, ${subject}`,
    negative: `${negative}, modern outfit, lettering, captions, gore, graphic injury`,
    crop: false,
  }
}
