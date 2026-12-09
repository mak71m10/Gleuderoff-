import { OrganContext, type OrganInfo } from './PowerFrame'
import { TingView } from './Ting'
import { BroodView } from './Brood'
import { VaultView } from './Vault'
import { HeightsView } from './Heights'
import { UrnView } from './Urn'
import { FleetView } from './Fleet'
import { LanternView } from './Lantern'
import { RazryadView } from './Razryad'
import { ThresholdView } from './Threshold'
import { AshView } from './Ash'
import { ChaliceView } from './Chalice'
import { BeltView } from './Belt'
import { SentenceView } from './Sentence'
import { SilenceView } from './Silence'
import { LedgerView } from './Ledger'
import { KeysView } from './Keys'
import { WallView } from './Wall'
import { AuctionView } from './Auction'
import { RidgeView } from './Ridge'
import { PledgeView } from './Pledge'
import { ReserveView } from './Reserve'
import { StarView } from './Star'
import { CartView } from './Cart'
import { FordsView } from './Fords'
import { WillowView } from './Willow'
import { BansView } from './Bans'
import { KnotsView } from './Knots'
import { SmokeView } from './Smoke'
import { IceView } from './Ice'
import { ExamView } from './Exam'
import { WellView } from './Well'
import { StavkaView } from './Stavka'
import { StandingView } from './Standing'
import { DiscView } from './Disc'
import { SacksView } from './Sacks'
import { PrimerView } from './Primer'
import { AnvilView } from './Anvil'
import { MouthsView } from './Mouths'
import { RoadView } from './Road'
import { ParishesView } from './Parishes'
import type { Entry } from '../types'

const KEYS = ['stavka', 'ting', 'brood', 'vault', 'heights', 'urn', 'fleet', 'lantern', 'razryad', 'threshold', 'wall', 'auction', 'ridge', 'pledge', 'reserve', 'star', 'cart', 'ford', 'willow', 'bans', 'knots', 'smoke', 'ice', 'tower', 'descent', 'ash', 'chalice', 'belt', 'sentence', 'silence', 'ledger', 'keys', 'standing', 'disc', 'bags', 'primer', 'anvil', 'mouths', 'road', 'parishes', 'veils', 'sky', 'threads', 'hoard', 'oases', 'mandate', 'dryMeasure', 'khutba', 'stipend', 'tideWindows', 'roadVow', 'consignment', 'reversePrint', 'adit', 'priceBook', 'casket', 'wound', 'charters', 'mercy', 'witness', 'blade', 'cauldrons', 'quietStores', 'bloodNote', 'seals', 'feasts', 'gates', 'flotsam', 'tourney', 'ageRanks', 'teeth', 'councilFire', 'covenant', 'borderGrants', 'benches', 'oathStones'] as const
import { VeilsView } from './Veils'
import { SkyView } from './Sky'
import { ThreadsView } from './Threads'
import { HoardView } from './Hoard'
import { OasesView } from './Oases'
import { MandateView } from './Mandate'
import { DryMeasureView } from './DryMeasure'
import { KhutbaView } from './Khutba'
import { StipendView } from './Stipend'
import { TideWindowsView } from './TideWindows'
import { RoadVowView } from './RoadVow'
import { ConsignmentView } from './Consignment'
import { ReversePrintView } from './ReversePrint'
import { AditView } from './Adit'
import { StoresView } from './Stores'
import { BloodNoteView } from './BloodNote'
import { SealsView } from './Seals'
import { PriceBookView } from './PriceBook'
import { CasketView } from './Casket'
import { WoundView } from './Wound'
import { ChartersView } from './Charters'
import { MercyView } from './Mercy'
import { WitnessView } from './Witness'
import { BladeView } from './WarmBlade'
import { CauldronsView } from './Cauldrons'
import { CouncilFireView } from './CouncilFire'
import { CovenantView } from './Covenant'
import { BorderGrantsView } from './BorderGrants'
import { BenchesView } from './Benches'
import { OathStonesView } from './OathStones'
import { FeastsView } from './Feasts'
import { GatesView } from './Gates'
import { FlotsamView } from './Flotsam'
import { TourneyView } from './Tourney'
import { AgeRanksView } from './AgeRanks'
import { TeethView } from './Teeth'


/** есть ли у организации свой экран-механика власти */
export const hasPowerScreen = (f: Entry['base']): boolean => KEYS.some((k) => !!f[k])

/** Экран власти организации: у каждой страны свой рисунок, каркас общий (PowerFrame) */
export function PowerScreens({ f, organ, onOpen }: { f: Entry['base']; organ: OrganInfo; onOpen: (id: string) => void }) {
  return (
    <OrganContext.Provider value={organ}>
      {f.stavka && <StavkaView data={f.stavka} onOpen={onOpen} />}
      {f.ting && <TingView data={f.ting} onOpen={onOpen} />}
      {f.brood && <BroodView data={f.brood} onOpen={onOpen} />}
      {f.vault && <VaultView data={f.vault} onOpen={onOpen} />}
      {f.heights && <HeightsView data={f.heights} onOpen={onOpen} />}
      {f.urn && <UrnView data={f.urn} onOpen={onOpen} />}
      {f.fleet && <FleetView data={f.fleet} onOpen={onOpen} />}
      {f.lantern && <LanternView data={f.lantern} onOpen={onOpen} />}
      {f.razryad && <RazryadView data={f.razryad} onOpen={onOpen} />}
      {f.threshold && <ThresholdView data={f.threshold} onOpen={onOpen} />}
      {f.wall && <WallView data={f.wall} onOpen={onOpen} />}
      {f.auction && <AuctionView data={f.auction} onOpen={onOpen} />}
      {f.ridge && <RidgeView data={f.ridge} onOpen={onOpen} />}
      {f.pledge && <PledgeView data={f.pledge} onOpen={onOpen} />}
      {f.reserve && <ReserveView data={f.reserve} onOpen={onOpen} />}
      {f.star && <StarView data={f.star} onOpen={onOpen} />}
      {f.cart && <CartView data={f.cart} onOpen={onOpen} />}
      {f.ford && <FordsView data={f.ford} onOpen={onOpen} />}
      {f.willow && <WillowView data={f.willow} onOpen={onOpen} />}
      {f.bans && <BansView data={f.bans} onOpen={onOpen} />}
      {f.knots && <KnotsView data={f.knots} onOpen={onOpen} />}
      {f.smoke && <SmokeView data={f.smoke} onOpen={onOpen} />}
      {f.ice && <IceView data={f.ice} onOpen={onOpen} />}
      {f.tower && <ExamView data={f.tower} onOpen={onOpen} />}
      {f.descent && <WellView data={f.descent} onOpen={onOpen} />}
      {f.ash && <AshView data={f.ash} onOpen={onOpen} />}
      {f.chalice && <ChaliceView data={f.chalice} onOpen={onOpen} />}
      {f.belt && <BeltView data={f.belt} onOpen={onOpen} />}
      {f.sentence && <SentenceView data={f.sentence} onOpen={onOpen} />}
      {f.silence && <SilenceView data={f.silence} onOpen={onOpen} />}
      {f.ledger && <LedgerView data={f.ledger} onOpen={onOpen} />}
      {f.keys && <KeysView data={f.keys} onOpen={onOpen} />}
      {f.standing && <StandingView data={f.standing} onOpen={onOpen} />}
      {f.disc && <DiscView data={f.disc} onOpen={onOpen} />}
      {f.bags && <SacksView data={f.bags} onOpen={onOpen} />}
      {f.primer && <PrimerView data={f.primer} onOpen={onOpen} />}
      {f.anvil && <AnvilView data={f.anvil} onOpen={onOpen} />}
      {f.mouths && <MouthsView data={f.mouths} onOpen={onOpen} />}
      {f.road && <RoadView data={f.road} onOpen={onOpen} />}
      {f.parishes && <ParishesView data={f.parishes} onOpen={onOpen} />}
      {f.veils && <VeilsView data={f.veils} onOpen={onOpen} />}
      {f.sky && <SkyView data={f.sky} onOpen={onOpen} />}
      {f.threads && <ThreadsView data={f.threads} onOpen={onOpen} />}
      {f.hoard && <HoardView data={f.hoard} onOpen={onOpen} />}
      {f.oases && <OasesView data={f.oases} onOpen={onOpen} />}
      {f.mandate && <MandateView data={f.mandate} onOpen={onOpen} />}
      {f.dryMeasure && <DryMeasureView data={f.dryMeasure} onOpen={onOpen} />}
      {f.khutba && <KhutbaView data={f.khutba} onOpen={onOpen} />}
      {f.stipend && <StipendView data={f.stipend} onOpen={onOpen} />}
      {f.tideWindows && <TideWindowsView data={f.tideWindows} onOpen={onOpen} />}
      {f.roadVow && <RoadVowView data={f.roadVow} onOpen={onOpen} />}
      {f.reversePrint && <ReversePrintView data={f.reversePrint} onOpen={onOpen} />}
      {f.adit && <AditView data={f.adit} onOpen={onOpen} />}
      {f.quietStores && <StoresView data={f.quietStores} onOpen={onOpen} />}
      {f.bloodNote && <BloodNoteView data={f.bloodNote} onOpen={onOpen} />}
      {f.seals && <SealsView data={f.seals} onOpen={onOpen} />}
      {f.priceBook && <PriceBookView data={f.priceBook} onOpen={onOpen} />}
      {f.casket && <CasketView data={f.casket} onOpen={onOpen} />}
      {f.wound && <WoundView data={f.wound} onOpen={onOpen} />}
      {f.charters && <ChartersView data={f.charters} onOpen={onOpen} />}
      {f.mercy && <MercyView data={f.mercy} onOpen={onOpen} />}
      {f.witness && <WitnessView data={f.witness} onOpen={onOpen} />}
      {f.blade && <BladeView data={f.blade} onOpen={onOpen} />}
      {f.cauldrons && <CauldronsView data={f.cauldrons} onOpen={onOpen} />}
      {f.feasts && <FeastsView data={f.feasts} onOpen={onOpen} />}
      {f.councilFire && <CouncilFireView data={f.councilFire} onOpen={onOpen} />}
      {f.covenant && <CovenantView data={f.covenant} onOpen={onOpen} />}
      {f.borderGrants && <BorderGrantsView data={f.borderGrants} onOpen={onOpen} />}
      {f.benches && <BenchesView data={f.benches} onOpen={onOpen} />}
      {f.oathStones && <OathStonesView data={f.oathStones} onOpen={onOpen} />}
      {f.gates && <GatesView data={f.gates} onOpen={onOpen} />}
      {f.flotsam && <FlotsamView data={f.flotsam} onOpen={onOpen} />}
      {f.tourney && <TourneyView data={f.tourney} onOpen={onOpen} />}
      {f.ageRanks && <AgeRanksView data={f.ageRanks} onOpen={onOpen} />}
      {f.teeth && <TeethView data={f.teeth} onOpen={onOpen} />}
      {f.consignment && <ConsignmentView data={f.consignment} onOpen={onOpen} />}
    </OrganContext.Provider>
  )
}
