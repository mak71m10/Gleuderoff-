import type { Bone } from 'three'
import { Tailor, Surface as S } from './peopleMesh'
import type { Look } from './wardrobe'

export function sculpt(m: Tailor, head: Bone, l: Look): Bone {
  const { race, role, skin, hair, cloth, trim, sash, cut } = l
  const f = race.feats ?? [], child = role === 'child', guard = role === 'guard'
  const tusks = f.includes('tusks'), goblin = race.id === 'goblins', elf = f.includes('earsLong')
  const jaw = tusks ? .109 : elf || role === 'woman' ? .067 : .081
  const w = .094 + (l.seed % 6) * .002
  const eye = m.joint(head, 0, .009, 0)
  const brow = race.bald ? '#513628' : hair
  const nose = goblin || race.id === 'gnomes' || race.id === 'trolls' ? .164 : .138
  m.loft(head, skin, S.Face, [
    [-.13, .028, .036, .045], [-.118, jaw * .69, .076, .023], [-.084, jaw, .094, tusks ? .035 : .014],
    [-.048, w * .95, .106, .008], [-.021, w, .115], [.01, w, .11], [.038, w, .118],
    [.079, w * .95, .113, -.009], [.111, .071, .088, -.01], [.138, .002, .002]
  ], 26)
  if (f.includes('snout')) m.oval(head, skin, S.Skin, 0, -.048, .132, .071, .056, .1)
  else if (f.includes('beak')) m.loft(head, '#dfad49', S.Plain, [[-.066, .001, .001, .235], [-.024, .054, .063, .154], [.009, .039, .035, .088]])
  else {
    m.loft(head, skin, S.Skin, [[-.042, .011, .009, .113], [-.031, tusks ? .033 : .02, .018, nose - .017], [-.014, .014, .018, .113], [.035, .009, .01, .109]], 12)
    m.oval(head, tusks ? '#423732' : '#985448', S.Plain, 0, -.065, tusks ? .128 : .108, tusks ? .053 : .027, .005, .006)
    if (m.fine) for (const s of [-1, 1]) m.oval(head, '#794934', S.Plain, s * .011, -.035, nose - .009, .004, .002, .003, 6)
  }
  for (const s of [-1, 1]) {
    const x = s * .037, z = .103
    if (m.fine) {
      m.oval(eye, '#e3dace', S.Plain, x, 0, z, .019, .008, .007)
      m.oval(eye, race.id === 'dark-elves' ? '#d07bad' : tusks ? '#ceb053' : l.seed % 2 ? '#4a7076' : '#475441', S.Plain, x, 0, .109, .007, .0075, .0025)
      m.oval(eye, '#231d22', S.Plain, x, .0005, .111, .004, .005, .0015, 6)
      m.oval(eye, '#ffffff', S.Plain, x - .002, .0035, .112, .0015, .0016, .001, 6)
      m.oval(eye, '#4b3029', S.Plain, x, .007, .106, .018, .0017, .003)
      m.loft(head, brow, S.Hair, [[.025, .02, .003, .109, s * .037], [.029, .026, .005, .109, s * .038], [.034, .012, .003, .108, s * .04]], 8)
    } else m.oval(eye, '#38241c', S.Plain, x, 0, z, .014, .008, .006)
    if (elf || f.includes('earsBig') || tusks) {
      const big = f.includes('earsBig')
      m.loft(head, skin, S.Skin, [[-.043, .012, .012, 0, s * .094], [.002, big ? .056 : .027, .021, -.009, s * .12], [big ? .06 : .105, 0, 0, -.063, s * (big ? .242 : .18)]])
    } else if (f.includes('earsCat')) m.loft(head, hair, S.Hair, [[.07, .034, .032, 0, s * .07], [.195, 0, 0, 0, s * .099]])
    else m.oval(head, skin, S.Skin, s * w, -.012, -.006, .019, .035, .017)
    if (tusks) m.loft(head, '#f4e3ba', S.Plain, [[-.09, .013, .014, .117, s * .047], [-.055, .012, .011, .138, s * .05], [-.016, 0, 0, .145, s * .045]])
    if (f.includes('horns') || f.includes('hornsBig')) m.loft(head, '#ceb894', S.Leather, [[.08, .036, .04, 0, .07 * s], [.157, .025, .02, -.022, .115 * s], [f.includes('hornsBig') ? .29 : .208, 0, 0, -.075, .096 * s]])
  }

  if (!race.bald && !f.includes('beak')) {
    m.loft(head, hair, S.Hair, [[-.078, .08, .051, -.066], [.014, .112, .093, -.042], [.072, .113, .132, -.013], [.118, .097, .112, -.013], [.151, .048, .057], [.157, 0, 0]], 20, .004)
    if (m.fine && !guard) {
      for (const s of [-1, 1]) {
        m.loft(head, hair, S.Hair, [[-.022, .007, .01, .042, s * .089], [.053, .026, .048, .052, s * .075], [.099, .032, .046, .046, s * .065]])
      }
      if (l.seed % 3 !== 2) m.loft(head, hair, S.Hair, [[.046, .004, .003, .096, -.066], [.073, .058, .026, .096, -.027], [.121, .068, .04, .058, .014], [.147, .024, .023, .013, .021]], 16)
    }
    if (role === 'woman' || elf) {
      if (l.seed % 2 && !guard) m.oval(head, hair, S.Hair, 0, .094, -.126, .065, .072, .07)
      else for (const s of [-1, 1]) m.loft(head, hair, S.Hair, [[-.31, .012, .014, -.071, s * .098], [-.19, .046, .044, -.084, s * .086], [.046, .061, .082, -.052, s * .064]], 12, .005)
    }
    const big = f.includes('beardBig')
    if (!child && role !== 'woman' && !tusks && !elf && (big || f.includes('beard') || l.seed % 4 === 1)) {
      m.loft(head, hair, S.Hair, [[big ? -.385 : -.184, .018, .016, .129], [big ? -.27 : -.128, .078, .055, .097], [-.086, .09, .071, .052], [-.053, .088, .054, .037]], 20, .006)
      for (const s of [-1, 1]) m.oval(head, hair, S.Hair, s * .026, -.055, .106, .031, .011, .011)
      if (big) m.loft(head, trim, S.Steel, [[-.35, .042, .031, .119], [-.322, .056, .044, .111]])
    }
  }
  if (f.includes('leaves')) {
    for (let i = 0; i < 7; i++) m.oval(head, i % 2 ? '#527337' : '#78974c', S.Linen, Math.cos(i * .9) * .089, .106, Math.sin(i * .9) * .09, .059, .081, .049)
  } else if (guard) {
    m.loft(head, '#b7bdc2', S.Steel, [[.038, .151, .161], [.055, .149, .159], [.064, .127, .149], [.148, .097, .108], [.211, 0, 0]], 20)
    m.loft(head, trim, S.Steel, [[.056, .137, .155], [.071, .13, .148]])
  } else if (cut === 'south' || cut === 'coast') {
    m.oval(head, cut === 'south' ? '#edd5aa' : sash, S.Linen, 0, .117, -.025, .147, cut === 'south' ? .105 : .065, .159, 18)
    m.loft(head, sash, S.Linen, [[.049, .128, .144], [.068, .149, .159], [.107, .147, .154]], 18)
    m.loft(head, trim, S.Braid, [[.064, .15, .16], [.079, .152, .163]], 20)
  } else if (cut === 'east' && !child) {
    m.loft(head, '#c6a360', S.Linen, [[.049, .115, .135], [.084, .32, .32], [.105, .303, .303], [.245, .018, .018]], 28)
    m.loft(head, sash, S.Braid, [[.08, .321, .321], [.092, .322, .322]], 28)
  } else if (l.calling === 'жрица' || l.calling === 'священник' || (l.seed % 5 === 3 && !child)) {
    // Затылок и две полы обрамляют лицо. Сплошной купол начинается над бровями.
    m.loft(head, cloth, S.Linen, [[-.194, .164, .103, -.07], [-.051, .132, .099, -.055], [.071, .145, .121, -.041]], 20, .008)
    for (const s of [-1, 1]) {
      m.loft(head, cloth, S.Linen, [[-.17, .054, .091, .009, .102*s], [-.056, .031, .092, .021, .112*s], [.072, .039, .107, .026, .094*s]], 12)
      m.loft(head, sash, S.Braid, [[-.162, .025, .014, .094, .073*s], [-.05, .012, .012, .11, .1*s], [.068, .015, .012, .131, .083*s]], 8)
    }
    m.loft(head, cloth, S.Linen, [[.052, .148, .169], [.091, .145, .172], [.166, .103, .131, -.03], [.203, 0, 0, -.091]], 20, .005)
    m.loft(head, sash, S.Braid, [[.051, .15, .171], [.067, .149, .173]], 20)
  } else if (role === 'vendor' || l.calling === 'знать' || (!child && l.seed % 3 === 0)) {
    m.loft(head, cloth, S.Linen, [[.058, .123, .14], [.074, .216, .214], [.099, .212, .21], [.101, .141, .149], [.187, .116, .129], [.193, 0, 0]], 20)
    m.loft(head, trim, S.Braid, [[.108, .142, .15], [.132, .136, .146]], 20)
  }
  return eye
}
