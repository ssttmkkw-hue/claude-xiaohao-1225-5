import { register } from '../engine/registry';
import type { Game } from '../engine/game';
import {
  KW, type Ability, type Archetype, type CardDef, type Cond, type Ctx, type Filter, type Intent, type Keyword, type Num,
  type Op, type PlayerId, type Query, type Ref, type Role, type Sel, type Static, type Subtype, type Tribe, type Trigger, type Who,
} from '../engine/types';

// ---------- queries ----------
type Zone = Query['zone'];
export const q = (zone: Zone, who: Who, is?: Filter, more: Partial<Query> = {}): Query => ({ zone, who, is, ...more });
export const mine = (is?: Filter, more?: Partial<Query>) => q('board', 'me', is, more);
export const foes = (is?: Filter, more?: Partial<Query>) => q('board', 'opp', is, more);
export const anyone = (is?: Filter, more?: Partial<Query>) => q('board', 'any', is, more);
export const anything = q('chars', 'any');
export const enemies = q('chars', 'opp');
export const enemyHero = q('hero', 'opp');
export const myHero = q('hero', 'me');
export const others = (is: Filter = {}) => mine({ ...is, other: true });

// ---------- numbers and conditions ----------
export const count = (sel: Query): ((g: Game, c: Ctx) => number) => (g, c) => g.candidates(sel, c).length;
export const plus = (a: Num, b: Num) => (g: Game, c: Ctx) => g.num(a, c) + g.num(b, c);
export const upTo = (max: number, n: Num) => (g: Game, c: Ctx) => Math.min(max, g.num(n, c));
export const rolled = (_: Game, c: Ctx) => c.vars.roll ?? 0;
export const eventN = (_: Game, c: Ctx) => c.ev?.n ?? 0;
/** Surge: active once another spell was cast this turn. */
export const surged: Cond = (g, c) => g.players[c.p].spells >= 2 || g.flag(c.p, 'alwaysSurge');
export const weatherIs = (id: string): Cond => (g) => g.weather() === id;
export const myTurn: Cond = (g, c) => g.active === c.p;
export const inGy = (is: Filter) => count(q('gy', 'me', is));

/** Enemy creatures a card may choose. */
export const exposed = (g: Game, p: PlayerId) => g.creatures((1 - p) as PlayerId).filter((r) => !g.has(r, KW.veil)).length;

// ---------- verbs ----------
export const kw = (...k: Keyword[]) => k.reduce((a, b) => a | KW[b], 0);
export const draw = (n: Num = 1, who: Who = 'me'): Op => ({ op: 'draw', n, who });
export const dmg = (n: Num, to: Sel, split = false): Op => ({ op: 'dmg', n, to, split });
export const heal = (n: Num, to: Sel = myHero): Op => ({ op: 'heal', n, to });
export const lose = (n: Num, who: Who = 'me'): Op => ({ op: 'lose', n, who });
export const buff = (to: Sel, atk: Num, hp: Num, k = 0): Op => ({ op: 'buff', to, atk, hp, kw: k, temp: false });
export const pump = (to: Sel, atk: Num, hp: Num, k = 0): Op => ({ op: 'buff', to, atk, hp, kw: k, temp: true });
export const setStats = (to: Sel, atk: Num, hp: Num): Op => ({ op: 'setStats', to, atk, hp });
export const destroy = (to: Sel): Op => ({ op: 'destroy', to });
export const sac = (to: Sel): Op => ({ op: 'sac', to });
export const banish = (to: Sel): Op => ({ op: 'banish', to });
export const bounce = (to: Sel, cost = 0, temp = false): Op => ({ op: 'bounce', to, cost, temp });
type TokenOpts = { who?: Who; row?: 0 | 1; kw?: number; atk?: Num; hp?: Num };
export const token = (id: string | ((g: Game, c: Ctx) => string), n: Num = 1, o: TokenOpts = {}): Op =>
  ({ op: 'token', id, n, who: o.who ?? 'me', row: o.row, kw: o.kw ?? 0, atk: o.atk ?? 0, hp: o.hp ?? 0 });
export const put = (from: Sel, o: { kw?: number; atk?: Num; hp?: Num } = {}): Op => ({ op: 'put', from, kw: o.kw ?? 0, atk: o.atk ?? 0, hp: o.hp ?? 0 });
export const toHand = (from: Sel, cost = 0): Op => ({ op: 'toHand', from, cost });
export const toDeck = (from: Sel): Op => ({ op: 'toDeck', from });
export const mill = (n: Num, who: Who = 'me'): Op => ({ op: 'mill', n, who });
export const toGy = (from: Sel): Op => ({ op: 'toGy', from });
export const discard = (from: Sel): Op => ({ op: 'discard', from });
export const create = (id: string | ((g: Game, c: Ctx) => string | null), n: Num = 1, o: { to?: 'hand' | 'deck'; cost?: number; who?: Who } = {}): Op =>
  ({ op: 'create', id, n, to: o.to ?? 'hand', cost: o.cost ?? 0, who: o.who ?? 'me' });
export const copy = (from: Sel, to: 'hand' | 'deck' | 'board', n: Num = 1, o: { cost?: number; kw?: number; stats?: [number, number]; asIs?: boolean } = {}): Op =>
  ({ op: 'copyCard', from, to, n, cost: o.cost ?? 0, kw: o.kw ?? 0, stats: o.stats, asIs: o.asIs });
export const transform = (to: Sel, id: string | ((g: Game, c: Ctx, i: Ref) => string | null)): Op => ({ op: 'transform', to, id });
export const become = (to: Sel, like: Sel): Op => ({ op: 'become', to, like });
export const evolve = (to: Sel, n: Num): Op => ({ op: 'evolve', to, n });
export const energy = (n: Num): Op => ({ op: 'energy', n });
export const store = (n: Num): Op => ({ op: 'store', n });
export const cheaper = (to: Sel, n: Num, temp = false): Op => ({ op: 'cost', to, n, temp });
export const setCost = (to: Sel, n: Num): Op => ({ op: 'cost', to, n, set: true });
export const freeze = (to: Sel): Op => ({ op: 'freeze', to });
export const silence = (to: Sel): Op => ({ op: 'silence', to });
export const steal = (to: Sel, temp = false): Op => ({ op: 'steal', to, temp });
export const setField = (id: (g: Game, c: Ctx) => string | null): Op => ({ op: 'setField', id });
export const choose = (from: Query, intent: Intent, prompt: string, o: { n?: Num; opt?: boolean; as?: string; sample?: number } = {}): Op =>
  ({ op: 'choose', from, n: o.n ?? 1, optional: o.opt ?? false, prompt, as: o.as, intent, sample: o.sample });
export const discover = (pool: (g: Game, c: Ctx) => string[], prompt: string, n = 3): Op => ({ op: 'discover', pool, n, prompt });
export const modes = (prompt: string, opts: { label: string; ops: Op[]; when?: Cond }[]): Op => ({ op: 'modes', prompt, opts });
export const iff = (cond: Cond, then: Op[], els?: Op[]): Op => ({ op: 'if', cond, then, else: els });
export const times = (n: Num, ops: Op[]): Op => ({ op: 'times', n, ops });
export const each = (of: Sel, ops: Op[]): Op => ({ op: 'each', of, ops });
export const counter = (n: Num, to: Sel = 'self'): Op => ({ op: 'counter', to, n });
export const roll: Op = { op: 'roll' };
export const later = (when: 'myTurnStart' | 'turnEnd', ops: Op[]): Op => ({ op: 'later', when, ops });
export const grant = (to: Sel, from: Sel | { id: string }): Op => ({ op: 'grant', to, from });
export const negate: Op = { op: 'negate' };
export const endTurn: Op = { op: 'endTurn' };
export const win: Op = { op: 'win' };
export const setTrap = (from: Sel): Op => ({ op: 'setTrap', from });
export const swapStats = (to: Sel): Op => ({ op: 'swapStats', to });
export const as = (ops: Op[]): Op => ({ op: 'as', ops });
export const run = (fn: (g: Game, c: Ctx) => void): Op => ({ op: 'do', fn });

// ---------- statics ----------
export const aura = (is: Filter | undefined, o: { atk?: Num; hp?: Num; kw?: number; who?: Who; cond?: Cond; scope?: 'self' | 'behind' | 'ahead' }): Static =>
  ({ k: 'aura', who: o.who ?? 'me', is, ...o });
export const costs = (is: Filter | undefined, n: Num, who: Who = 'me', cond?: Cond): Static => ({ k: 'cost', who, is, n, cond });

// ---------- card builders ----------
export interface Extra {
  use: string;
  risk: string;
  roles: Role[];
  also?: Archetype[];
  legendary?: boolean;
  sub?: Subtype;
  echo?: number;
  kw?: number;
  play?: Op[];
  lastBreath?: Op[];
  triggers?: Trigger[];
  active?: Ability;
  statics?: Static[];
  needsRoom?: boolean;
  selfCost?: (g: Game, p: PlayerId, i: Ref) => number;
  can?: (g: Game, p: PlayerId) => boolean;
  aiValue?: number;
  aiWhen?: (g: Game, p: PlayerId) => boolean;
  aiProgress?: (g: Game, p: PlayerId) => number;
}
export const slug = (name: string) => name.toLowerCase().replace(/['’,]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function base(name: string, cost: number, type: CardDef['type'], text: string, o: Partial<Extra>): Omit<CardDef, 'arch' | 'token'> {
  return {
    id: slug(name), name, cost, type, atk: 0, hp: 0, tribes: [], sub: o.sub, kw: o.kw ?? 0, text, also: o.also ?? [],
    legendary: o.legendary ?? false, echo: o.echo, play: o.play, lastBreath: o.lastBreath, triggers: o.triggers ?? [],
    active: o.active, statics: o.statics ?? [], selfCost: o.selfCost, can: o.can, needsRoom: o.needsRoom, roles: o.roles ?? [], use: o.use ?? '',
    risk: o.risk ?? '', aiValue: o.aiValue, aiWhen: o.aiWhen, aiProgress: o.aiProgress, byEvent: {},
  };
}
type Draft = Omit<CardDef, 'arch' | 'token'>;
export const creature = (name: string, cost: number, atk: number, hp: number, tribes: Tribe | Tribe[], text: string, o: Extra): Draft =>
  ({ ...base(name, cost, 'creature', text, o), atk, hp, tribes: Array.isArray(tribes) ? tribes : [tribes] });
export const spell = (name: string, cost: number, text: string, play: Op[], o: Extra): Draft => base(name, cost, 'spell', text, { ...o, play });
export const artifact = (name: string, cost: number, text: string, o: Extra): Draft => base(name, cost, 'artifact', text, o);
export const field = (name: string, cost: number, text: string, o: Extra): Draft => base(name, cost, 'field', text, o);
export const trap = (name: string, cost: number, text: string, t: Trigger, o: Extra): Draft => ({ ...base(name, cost, 'trap', text, o), trap: t });

export const pack = (arch: Archetype, drafts: Draft[]) => drafts.map((d) => register({ ...d, arch, token: false }));
export const tokens = (arch: Archetype, drafts: Draft[]) => drafts.map((d) => register({ ...d, arch, token: true }));
export const T: Extra = { use: '', risk: '', roles: [] };
