const PALE = ['#f0d2bc', '#ecc8ae', '#f3dac8', '#e8c6aa']
const BROWN = ['#5b4630', '#8a6a3c', '#c9a860', '#3a2a20', '#a8733c', '#6a5a48']
const FUR = ['#5a4630', '#6e5a40', '#7a6a50', '#4a3c2c']
export const RACES = [
  { id: 'humans', name: 'Люди', h: 1, w: 1, skin: PALE, hair: BROWN, mark: '#c9a45c' },
  { id: 'nords', name: 'Северяне', h: 1.09, w: 1.1, skin: ['#f5e2d4', '#f0d8c8'], hair: ['#14121a', '#14121a', '#c96a2e', '#d9c07a'], cloth: FUR, feats: ['beard'], mark: '#6fa8c9' },
  { id: 'southerners', name: 'Южане', h: 0.9, w: 0.88, skin: ['#8a5c3a', '#7a4f30'], hair: ['#3a2618', '#2a1c12'], cloth: ['#d9c4a0', '#c97a3a', '#a8553a'], mark: '#b8703a' },
  { id: 'halflings', name: 'Полурослики', h: 0.76, w: 0.92, skin: PALE, hair: BROWN, cloth: ['#3f5f7a', '#6a5a8a', '#7a6a3a'], mark: '#8a7ac9' },
  { id: 'dwarves', name: 'Дварфы', h: 0.74, w: 1.42, skin: ['#d9a48a', '#c98a70', '#8a5c44'], hair: ['#c9602a', '#3a2a20', '#7a7a7a', '#14121a'], cloth: ['#5a5048', '#6a4a30', '#4a4a52'], feats: ['beardBig'], mark: '#c9602a' },
  { id: 'gnomes', name: 'Гномы', h: 0.56, w: 0.9, skin: ['#b98a60', '#a87a50'], hair: ['#d9c07a', '#c9a860'], cloth: ['#4a6a5a', '#6a5a4a', '#3f5f7a'], feats: ['beard', 'earsBig'], mark: '#e8d040' },
  { id: 'high-elves', name: 'Высшие эльфы', h: 1.08, w: 0.82, skin: ['#c9965a', '#efe6e8', '#e2dcef'], hair: ['#e0c050', '#d8e0ef', '#3f5fb0', '#b0602a'], cloth: ['#e8e0c8', '#3f5f8a', '#c9b060'], feats: ['earsLong'], mark: '#f2f0a0' },
  { id: 'wood-elves', name: 'Лесные эльфы', h: 1.02, w: 0.82, skin: ['#b07a50', '#a87a4a', '#a08a50'], hair: ['#3a2a20', '#5b4630', '#3f7a3f'], cloth: ['#3f6a3a', '#5a6a30', '#6a5a30'], feats: ['earsLong'], mark: '#5fc05f' },
  { id: 'dark-elves', name: 'Тёмные эльфы', h: 0.94, w: 0.8, skin: ['#1e1a24', '#2a2430'], hair: ['#f4f4f4'], cloth: ['#2a1f3a', '#3a2a4a', '#1a1a22'], feats: ['earsLong'], mark: '#a060e0' },
  { id: 'treefolk', name: 'Древесный народ', h: 1, w: 0.9, skin: ['#6a5a30', '#5a6a30', '#7a5a2c'], hair: ['#6a5a30'], bald: true, cloth: ['#5a6a30', '#4a5a2c', '#6a5a30'], feats: ['leaves'], mark: '#7fe07f' },
  { id: 'tieflings', name: 'Тифлинги', h: 1, w: 0.95, skin: ['#b03a30', '#c9a080', '#9a2f2a'], hair: ['#14121a', '#5a1a20', '#2a2a6a'], cloth: ['#2a1f2a', '#4a1f2a'], feats: ['hornsBig', 'tail'], mark: '#e04030' },
  { id: 'vampires', name: 'Вампиры', h: 1.04, w: 0.9, skin: ['#f4f2f0', '#ece8ea'], hair: ['#0e0c10'], cloth: ['#120e14', '#2a0e14'], mark: '#e0e0f0' },
  { id: 'goliaths', name: 'Голиафы', h: 1.26, w: 1.4, skin: ['#f4f4f0', '#ececea'], hair: ['#f4f4f0'], bald: true, cloth: ['#4a4038', '#3a3a3a'], mark: '#ffffff' },
  { id: 'orcs', name: 'Орки', h: 1.03, w: 1.3, skin: ['#6a7a4a', '#5f7050', '#7a8a58'], hair: ['#1a1a14', '#2a2618'], cloth: ['#7a2020', '#a8862e', '#3a3020'], feats: ['tusks', 'earsCat'], mark: '#6fa030' },
  { id: 'ogres', name: 'Огры', h: 1.5, w: 1.6, skin: ['#9a8a60', '#8a7a58'], hair: ['#3a3020'], bald: true, cloth: ['#5a4630', '#4a3a28'], feats: ['tusks'], mark: '#a89a50' },
  { id: 'trolls', name: 'Тролли', h: 2.8, w: 2.2, skin: ['#827e75', '#6d716a', '#979286'], hair: ['#36332d', '#655c4d'], cloth: ['#685442', '#806747', '#897a68'], feats: ['tusks'], mark: '#989084' },
  { id: 'goblins', name: 'Гоблины', h: .63, w: .79, skin: ['#819450', '#738545', '#767b42'], hair: ['#382c1e'], bald: true, cloth: ['#5b402e', '#594232'], feats: ['earsBig'], mark: '#869542' },
  { id: 'dragonborn', name: 'Драконорождённые', h: 1.16, w: 1.22, skin: ['#b0703a', '#c9a040', '#a84a2a', '#5a8a5a'], hair: ['#8a5a2a'], bald: true, cloth: ['#4a3a30', '#6a2a20'], feats: ['snout', 'horns'], mark: '#e08020' },
  { id: 'lizardfolk', name: 'Людоящеры', h: 1.02, w: 1.02, skin: ['#4f7a3a', '#3f6a4a', '#5f8a3f'], hair: ['#3f6a3a'], bald: true, cloth: ['#5a4a2a', '#4a3a20'], feats: ['snout', 'tailThick'], mark: '#30a070' },
  { id: 'catfolk', name: 'Кошачий народ', h: 1.03, w: 0.9, skin: ['#d9a23c', '#c98a30', '#b87a2a'], hair: ['#7a4a18'], cloth: ['#3f6a5a', '#8a3f2a', '#6a5a30'], feats: ['earsCat', 'tail'], mark: '#f0a030' },
  { id: 'birdfolk', name: 'Птичий народ', h: 0.86, w: 0.86, skin: ['#d9402a', '#e08020', '#e0c030', '#8a6a4a'], hair: ['#c9402a', '#e09020', '#8a6a4a'], cloth: ['#7a6a4a'], feats: ['beak', 'wings'], mark: '#f05030' },
]
export const RACE_BY_ID = new Map(RACES.map((r) => [r.id, r]))
/** population — «id:доля,id:доля» из настроек города */
export function populationFor(i) {
  const list = String(i.population || 'humans:100').split(',').map((q) => q.split(':')).map(([id, w]) => ({ race: RACE_BY_ID.get(id), weight: +w || 0 })).filter((q) => q.race && q.weight > 0)
  return (list.length ? list : [{ race: RACES[0], weight: 100 }]).sort((a, b) => b.weight - a.weight)
}
