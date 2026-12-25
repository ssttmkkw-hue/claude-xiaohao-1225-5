import type { Game } from './game';

export type PlayerId = 0 | 1;
export type CardType = 'creature' | 'spell' | 'trap' | 'artifact' | 'field';
export type Zone = 'deck' | 'hand' | 'board' | 'support' | 'field' | 'gy' | 'banished' | 'limbo' | 'void';
export type Tribe =
  | 'Dragon' | 'Undead' | 'Machine' | 'Beast' | 'Elemental' | 'Demon'
  | 'Phantom' | 'Mage' | 'Warden' | 'Fey' | 'Cultist';
export type Archetype =
  | 'dragon' | 'undead' | 'machine' | 'spell' | 'beast' | 'trap'
  | 'weather' | 'blood' | 'illusion' | 'artifact' | 'chaos' | 'ritual' | 'neutral';
export type Subtype = 'Weather' | 'Ritual' | 'Seal';

/** Keywords are a bitmask so that thousands of simulated boards stay cheap to clone. */
export const KW = {
  swift: 1, guard: 2, reach: 4, shield: 8, drain: 16, venom: 32,
  overrun: 64, veil: 128, fleeting: 256, twinstrike: 512, bolton: 1024,
} as const;
export type Keyword = keyof typeof KW;

/** Card instance ids are positive. Heroes are addressed as -1 (player 0) and -2 (player 1). */
export type Ref = number;
export const heroRef = (p: PlayerId): Ref => -1 - p;
export const isHero = (r: Ref) => r < 0;
export const heroOwner = (r: Ref): PlayerId => (-1 - r) as PlayerId;

export interface Ctx {
  /** Source card instance id. */
  src: Ref;
  /** Controller of the effect. */
  p: PlayerId;
  /** Chosen targets of the latest `choose`. */
  t: Ref[];
  /** Named earlier choices. */
  named: Record<string, Ref[]>;
  /** Cards touched by the previous op (summoned, created, sacrificed...). */
  last: Ref[];
  /** Current element inside `each`. */
  each: Ref;
  /** Chosen card definitions from a `discover`. */
  defs: string[];
  vars: Record<string, number>;
  /** The event that caused this effect. */
  ev?: Ev;
  /** Resolve choices automatically (copied spells, off-turn effects). */
  auto?: boolean;
}

export type EvType =
  | 'turnStart' | 'turnEnd' | 'play' | 'spell' | 'spellDeclare' | 'summon' | 'death' | 'sacrifice'
  | 'attack' | 'damaged' | 'heroDamaged' | 'loseHp' | 'heal' | 'discard' | 'draw' | 'toGy' | 'leaveGy'
  | 'shuffle' | 'evolve' | 'transform' | 'fieldChange' | 'trapSprung' | 'energy' | 'bolt' | 'create'
  | 'activate' | 'roll' | 'freeze' | 'leaveBoard' | 'move' | 'overheal'
  /** After everything has died that dies at the end of a turn. */
  | 'dusk';

export interface Ev {
  type: EvType;
  /** Player the event belongs to: whoever played, drew, lost health, controls the creature... */
  p: PlayerId;
  /** Card the event is about. */
  i: Ref;
  /** Amount, roll result, or similar. */
  n: number;
  from?: Zone;
  /** Attack target. */
  tgt?: Ref;
}

export type NumFn = (g: Game, c: Ctx) => number;
export type Num = number | NumFn;
export type Cond = (g: Game, c: Ctx) => boolean;
export type Who = 'me' | 'opp' | 'any';

export interface Filter {
  type?: CardType | CardType[];
  tribe?: Tribe;
  sub?: Subtype;
  arch?: Archetype;
  maxCost?: Num;
  minCost?: Num;
  cost?: Num;
  kw?: Keyword;
  token?: boolean;
  /** Excludes the source card. */
  other?: boolean;
  /** Excludes everything already chosen by this effect. */
  fresh?: boolean;
  row?: 0 | 1;
  id?: string;
  damaged?: boolean;
  fn?: (g: Game, i: Ref, c: Ctx) => boolean;
}

export type Pick = 'all' | 'random' | 'top' | 'maxCost' | 'minCost' | 'maxAtk';
export interface Query {
  /** `library` is hand and deck together, `permanents` is creatures and artifacts. */
  zone: 'board' | 'hand' | 'deck' | 'gy' | 'support' | 'artifacts' | 'traps' | 'chars' | 'hero' | 'library' | 'permanents';
  who: Who;
  is?: Filter;
  pick?: Pick;
  n?: Num;
}
/** `self` source card, `t` chosen, `it` event card, `each` loop card, `last` previous result. */
export type Sel = 'self' | 't' | 'it' | 'each' | 'last' | 'attackTarget' | 'ahead' | 'behind' | { named: string } | Query;

export type Intent = 'harm' | 'help' | 'fodder' | 'best';

export type Op =
  | { op: 'draw'; n: Num; who: Who }
  | { op: 'dmg'; n: Num; to: Sel; split?: boolean }
  | { op: 'heal'; n: Num; to: Sel }
  | { op: 'lose'; n: Num; who: Who }
  | { op: 'buff'; to: Sel; atk: Num; hp: Num; kw: number; temp: boolean }
  | { op: 'setStats'; to: Sel; atk: Num; hp: Num }
  | { op: 'destroy'; to: Sel }
  | { op: 'sac'; to: Sel }
  | { op: 'banish'; to: Sel }
  | { op: 'bounce'; to: Sel; cost: number; temp?: boolean }
  | { op: 'token'; id: string | ((g: Game, c: Ctx) => string); n: Num; who: Who; row?: 0 | 1; kw: number; atk: Num; hp: Num }
  | { op: 'put'; from: Sel; kw: number; atk: Num; hp: Num }
  | { op: 'toHand'; from: Sel; cost: number }
  | { op: 'toDeck'; from: Sel; copies?: Num }
  | { op: 'mill'; n: Num; who: Who }
  | { op: 'toGy'; from: Sel }
  | { op: 'discard'; from: Sel }
  | { op: 'create'; id: string | ((g: Game, c: Ctx) => string | null); n: Num; to: 'hand' | 'deck'; cost: number; who: Who }
  | { op: 'copyCard'; from: Sel; n: Num; to: 'hand' | 'deck' | 'board'; cost: number; kw: number; stats?: [number, number]; asIs?: boolean }
  | { op: 'transform'; to: Sel; id: string | ((g: Game, c: Ctx, i: Ref) => string | null) }
  | { op: 'become'; to: Sel; like: Sel }
  | { op: 'evolve'; to: Sel; n: Num }
  | { op: 'energy'; n: Num }
  | { op: 'store'; n: Num }
  | { op: 'cost'; to: Sel; n: Num; set?: boolean; temp?: boolean }
  | { op: 'freeze'; to: Sel }
  | { op: 'silence'; to: Sel }
  | { op: 'steal'; to: Sel; temp: boolean }
  | { op: 'setField'; id: (g: Game, c: Ctx) => string | null }
  | { op: 'choose'; from: Query; n: Num; optional: boolean; prompt: string; as?: string; intent: Intent; sample?: number }
  | { op: 'discover'; pool: (g: Game, c: Ctx) => string[]; n: number; prompt: string }
  | { op: 'modes'; prompt: string; opts: { label: string; ops: Op[]; when?: Cond }[] }
  | { op: 'if'; cond: Cond; then: Op[]; else?: Op[] }
  | { op: 'times'; n: Num; ops: Op[] }
  | { op: 'each'; of: Sel; ops: Op[] }
  | { op: 'counter'; to: Sel; n: Num }
  | { op: 'roll' }
  | { op: 'later'; when: 'myTurnStart' | 'turnEnd'; ops: Op[] }
  | { op: 'grant'; to: Sel; from: Sel | { id: string } }
  | { op: 'negate' }
  | { op: 'endTurn' }
  | { op: 'win' }
  | { op: 'ready'; to: Sel }
  | { op: 'moveRow'; to: Sel }
  | { op: 'swapStats'; to: Sel }
  | { op: 'fight'; a: Sel; b: Sel }
  | { op: 'setTrap'; from: Sel }
  | { op: 'encore' }
  /** Resolves `ops` as the player the event belongs to. Shared fields use this to serve both sides. */
  | { op: 'as'; ops: Op[] }
  | { op: 'do'; fn: (g: Game, c: Ctx) => void }
  // Internal steps used by the turn structure.
  | { op: '_spellStart' } | { op: '_spellEnd' } | { op: '_strike' } | { op: '_attackStart' }
  | { op: '_cleanup' } | { op: '_nextTurn' } | { op: '_turnDraw' } | { op: '_emit'; ev: EvType };

export interface Trigger {
  on: EvType;
  /** Whose event: relative to this card's controller. Default 'me'. */
  who?: Who;
  /** Event card must be this card / must not be this card. */
  self?: boolean;
  other?: boolean;
  is?: Filter;
  cond?: Cond;
  /** Maximum number of times per turn. */
  max?: number;
  /** Zones this trigger works from. Default: in play. */
  zone?: 'gy' | 'hand';
  do: Op[];
}

export interface Ability {
  /** Short button label. */
  label: string;
  cost: number;
  cond?: Cond;
  do: Op[];
  /** Destroying the artifact is part of the effect, so the UI and AI treat it as one-shot. */
  oneShot?: boolean;
}

export type Flag =
  | 'doubleArrival' | 'doubleLastBreath' | 'doubleRelics' | 'alwaysSurge' | 'luckyRolls' | 'keepFleeting'
  | 'healthForFirst' | 'gyCreatures' | 'emptyDeckWins' | 'allReach' | 'twilight' | 'smallBlades' | 'evolveInherit' | 'secondHeart' | 'secondMove';

export type Static =
  | { k: 'aura'; who: Who; is?: Filter; scope?: 'self' | 'behind' | 'ahead'; atk?: Num; hp?: Num; kw?: number; cond?: Cond }
  | { k: 'cost'; who: Who; is?: Filter; n: Num; cond?: Cond }
  /** `settled`: only once the card has been in play since the start of the turn. */
  | { k: 'flag'; f: Flag; who?: Who; settled?: boolean };

export type Role =
  | 'starter' | 'extender' | 'search' | 'draw' | 'ramp' | 'sac outlet' | 'graveyard filler' | 'revival'
  | 'tokens' | 'defense' | 'disruption' | 'removal' | 'transform' | 'copy' | 'cost control' | 'recycling'
  | 'finisher' | 'build-around' | 'high risk' | 'tech' | 'bridge' | 'buff' | 'healing' | 'alt win' | 'control' | 'burn';

export interface CardDef {
  id: string;
  name: string;
  cost: number;
  type: CardType;
  atk: number;
  hp: number;
  tribes: Tribe[];
  sub?: Subtype;
  kw: number;
  text: string;
  arch: Archetype;
  /** Secondary archetypes this card deliberately supports. */
  also: Archetype[];
  legendary: boolean;
  token: boolean;
  echo?: number;
  /** Spell effect, or the effect of a creature/artifact/field entering play. */
  play?: Op[];
  /** Pointless without a free creature slot, so it can't be played on a full board. */
  needsRoom?: boolean;
  lastBreath?: Op[];
  triggers: Trigger[];
  trap?: Trigger;
  active?: Ability;
  statics: Static[];
  /** Change to this card's own cost. */
  selfCost?: (g: Game, p: PlayerId, i: Ref) => number;
  /** Extra condition for playing the card. */
  can?: (g: Game, p: PlayerId) => boolean;
  roles: Role[];
  /** Design notes: why you might build with it, and what keeps it honest. */
  use: string;
  risk: string;
  /** Extra worth the AI assigns to having this in play. */
  aiValue?: number;
  /** AI keeps the card in hand unless this returns true. */
  aiWhen?: (g: Game, p: PlayerId) => boolean;
  /** 0..1 progress towards an alternative victory. */
  aiProgress?: (g: Game, p: PlayerId) => number;
  /** Triggers grouped by event, filled in by the registry. */
  byEvent: Partial<Record<EvType, Trigger[]>>;
}

export interface Inst {
  iid: Ref;
  def: CardDef;
  owner: PlayerId;
  ctrl: PlayerId;
  zone: Zone;
  /** Board slot 0-2 frontline, 3-5 backline. */
  slot: number;
  atkMod: number;
  hpMod: number;
  tAtk: number;
  tHp: number;
  setAtk: number;
  setHp: number;
  dmg: number;
  kw: number;
  tKw: number;
  silenced: boolean;
  /** Turn number at whose end the creature thaws. 0 when not frozen. */
  frozen: number;
  attacks: number;
  /** Turn on which it came under its current controller. */
  since: number;
  /** Turn on which this card entered play. */
  born: number;
  counters: number;
  costMod: number;
  tCost: number;
  /** Absolute cost override, -1 when unused. */
  costSet: number;
  grants: CardDef[];
  isToken: boolean;
  /** Banished instead of going anywhere else once it leaves play. */
  exile: boolean;
  /** Returned to this player at end of turn. -1 when unused. */
  returnTo: number;
  usedActive: boolean;
  trig: number;
  trigBy: number;
  aAtk: number;
  aHp: number;
  aKw: number;
  /** Scratch value that survives zone changes (used by a few cards for long memory). */
  memo: number;
  /** While banished: the artifact holding this creature. 0 when free. */
  jail: Ref;
  /** Turn this creature last died. */
  diedOn: number;
  /** Stats when it last left the board. */
  lastAtk: number;
  lastHp: number;
}

export interface Player {
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  stored: number;
  deck: Ref[];
  hand: Ref[];
  gy: Ref[];
  banished: Ref[];
  slots: Ref[];
  support: Ref[];
  fatigue: number;
  /** Free moves already used this turn. */
  moved: number;
  usedGyCreature: boolean;
  usedHealth: boolean;
  nextCreatureDiscount: number;
  mulliganed: boolean;
  /** Per-turn tallies. */
  cards: number;
  spells: number;
  spellIds: string[];
  /** Creatures played as cards this turn. */
  bodies: number;
  /** Set while this player's creatures may not attack this turn. */
  truce: boolean;
  /** Turn of the most recent health loss. */
  hurtOn: number;
  lost: number;
  sacs: number;
  /** Whole-game tallies. */
  evolved: number;
  dealt: number;
}

export type Action =
  | { t: 'mulligan'; ids: Ref[] }
  | { t: 'play'; i: Ref; slot?: number; bolt?: Ref }
  | { t: 'attack'; i: Ref; tgt: Ref }
  | { t: 'use'; i: Ref }
  | { t: 'move'; i: Ref; slot: number }
  | { t: 'pick'; v: number }
  | { t: 'end' }
  | { t: 'concede' };

export interface Pending {
  p: PlayerId;
  prompt: string;
  kind: 'cards' | 'defs' | 'modes';
  /** Card refs, or indexes into defs/modes. */
  options: number[];
  labels: string[];
  optional: boolean;
  intent: Intent;
  src: Ref;
  /** Nothing hidden has been revealed yet, so the UI may take the play back. */
  cancelable: boolean;
}

export interface Frame {
  ops: Op[];
  pc: number;
  c: Ctx;
  kind?: 'spell' | 'attack' | 'trigger';
}

export interface LogEntry {
  turn: number;
  p: PlayerId;
  kind: 'turn' | 'play' | 'attack' | 'effect' | 'damage' | 'heal' | 'death' | 'summon' | 'trap' | 'draw' | 'win' | 'roll' | 'warn' | 'move';
  text: string;
  src?: Ref;
  tgt?: Ref;
  n?: number;
  /** Hidden from the given player (for example what the opponent drew). */
  secret?: PlayerId;
}
