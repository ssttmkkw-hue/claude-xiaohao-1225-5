import { step } from './rng';
import { card } from './registry';
import {
  KW, heroOwner, heroRef, isHero,
  type Action, type CardDef, type Ctx, type Ev, type EvType, type Filter, type Flag, type Frame, type Inst,
  type Intent, type LogEntry, type Num, type Op, type Pending, type Player, type PlayerId, type Query, type Ref,
  type Sel, type Static, type Trigger, type Who, type Zone,
} from './types';

export const RULES = {
  /** Extra energy for the second player's first turn. */
  secondEnergy: 1,
  hp: 25, deck: 30, hand: 5, maxHand: 10, maxEnergy: 10, front: 3, slots: 6, support: 5,
  /** One card's abilities can trigger this many times per turn: the visible guard against infinite loops. */
  triggerCap: 8,
  /** Hard stop for a single action's chain, counted in resolved steps. */
  stepCap: 900,
  turnCap: 80,
};

export interface GameConfig {
  decks: [string[], string[]];
  seed: number;
  first?: PlayerId;
  hp?: [number, number];
  /** Skip the mulligan and begin turn one at once. */
  skipMulligan?: boolean;
  log?: boolean;
  names?: [string, string];
}

type Delayed = { when: 'myTurnStart' | 'turnEnd'; p: PlayerId; ops: Op[]; c: Ctx };

const blankPlayer = (hp: number): Player => ({
  hp, maxHp: hp, energy: 0, maxEnergy: 0, stored: 0, deck: [], hand: [], gy: [], banished: [],
  slots: [0, 0, 0, 0, 0, 0], support: [], fatigue: 0, moved: 0, usedGyCreature: false, usedHealth: false,
  nextCreatureDiscount: 0, mulliganed: false, cards: 0, spells: 0, spellIds: [], bodies: 0, truce: false, hurtOn: -9, lost: 0, sacs: 0, evolved: 0, dealt: 0,
});

export const other = (p: PlayerId): PlayerId => (1 - p) as PlayerId;

export class Game {
  insts: Inst[] = [null as unknown as Inst];
  players: [Player, Player] = [blankPlayer(RULES.hp), blankPlayer(RULES.hp)];
  field: Ref = 0;
  turn = 0;
  active: PlayerId = 0;
  first: PlayerId = 0;
  rng = 1;
  queue: Frame[] = [];
  /** Turn structure steps, run only once the queue is empty. */
  steps: Op[] = [];
  delayed: Delayed[] = [];
  pending: Pending | null = null;
  /** How many picks are still wanted for the pending choice, and where they go. */
  want = 0;
  wantAs = '';
  winner: PlayerId | 'draw' | null = null;
  winReason = '';
  fieldChanges = 0;
  deathsThisTurn = 0;
  effects = 0;
  spent = 0;
  logs: LogEntry[] | null = null;
  names: [string, string] = ['Player 1', 'Player 2'];

  static create(cfg: GameConfig): Game {
    const g = new Game();
    g.rng = cfg.seed | 0;
    if (cfg.log) g.logs = [];
    if (cfg.names) g.names = cfg.names;
    g.players = [blankPlayer(cfg.hp?.[0] ?? RULES.hp), blankPlayer(cfg.hp?.[1] ?? RULES.hp)];
    for (const p of [0, 1] as PlayerId[]) {
      for (const id of cfg.decks[p]) g.players[p].deck.push(g.make(card(id), p, 'deck').iid);
      g.shuffleDeck(p);
    }
    g.first = cfg.first ?? (g.int(2) as PlayerId);
    g.active = g.first;
    for (const p of [0, 1] as PlayerId[]) {
      const n = RULES.hand + (p === g.first ? 0 : 1);
      for (let k = 0; k < n && g.players[p].deck.length; k++) g.toZone(g.players[p].deck[g.players[p].deck.length - 1], 'hand');
    }
    // Going second: one more card (above) and one extra energy on the first turn.
    g.players[other(g.first)].stored = RULES.secondEnergy;
    if (cfg.skipMulligan) {
      g.players[0].mulliganed = g.players[1].mulliganed = true;
      g.begin();
    }
    return g;
  }

  private begin() {
    this.active = other(this.first);
    this.steps.push({ op: '_nextTurn' }, { op: '_emit', ev: 'turnStart' }, { op: '_turnDraw' });
    this.run();
  }

  clone(): Game {
    const g = Object.create(Game.prototype) as Game;
    const n = this.insts.length;
    const insts = new Array<Inst>(n);
    insts[0] = null as unknown as Inst;
    for (let i = 1; i < n; i++) insts[i] = { ...this.insts[i] };
    g.insts = insts;
    const cp = (p: Player): Player => ({
      ...p, deck: p.deck.slice(), hand: p.hand.slice(), gy: p.gy.slice(), banished: p.banished.slice(),
      slots: p.slots.slice(), support: p.support.slice(), spellIds: p.spellIds.slice(),
    });
    g.players = [cp(this.players[0]), cp(this.players[1])];
    g.field = this.field;
    g.turn = this.turn;
    g.active = this.active;
    g.first = this.first;
    g.rng = this.rng;
    if (this.queue.length) {
      const seen = new Map<Ctx, Ctx>();
      g.queue = this.queue.map((f) => {
        let c = seen.get(f.c);
        if (!c) seen.set(f.c, (c = cloneCtx(f.c)));
        return { ops: f.ops, pc: f.pc, c, kind: f.kind };
      });
    } else g.queue = [];
    g.steps = this.steps.slice();
    g.delayed = this.delayed.length ? this.delayed.map((d) => ({ ...d, c: cloneCtx(d.c) })) : [];
    g.pending = this.pending ? { ...this.pending, options: this.pending.options.slice() } : null;
    g.want = this.want;
    g.wantAs = this.wantAs;
    g.winner = this.winner;
    g.winReason = this.winReason;
    g.fieldChanges = this.fieldChanges;
    g.deathsThisTurn = this.deathsThisTurn;
    g.effects = this.effects;
    g.spent = this.spent;
    g.logs = null;
    g.names = this.names;
    return g;
  }

  // ---------- randomness ----------
  rand(): number {
    const [v, s] = step(this.rng);
    this.rng = s;
    return v;
  }
  int(n: number) {
    return Math.floor(this.rand() * n);
  }
  sample<T>(a: T[], n: number): T[] {
    const pool = a.slice();
    const out: T[] = [];
    while (out.length < n && pool.length) out.push(pool.splice(this.int(pool.length), 1)[0]);
    return out;
  }
  shuffleDeck(p: PlayerId) {
    const d = this.players[p].deck;
    for (let i = d.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      const x = d[i];
      d[i] = d[j];
      d[j] = x;
    }
  }

  // ---------- reading the state ----------
  i(r: Ref): Inst {
    return this.insts[r];
  }
  name(r: Ref): string {
    return isHero(r) ? this.names[heroOwner(r)] : this.insts[r].def.name;
  }
  creatures(p: PlayerId): Ref[] {
    const s = this.players[p].slots;
    const out: Ref[] = [];
    for (let k = 0; k < 6; k++) if (s[k]) out.push(s[k]);
    return out;
  }
  row(r: Ref): 0 | 1 {
    return this.insts[r].slot < 3 ? 0 : 1;
  }
  atk(r: Ref): number {
    const c = this.insts[r];
    if (c.zone !== 'board') return c.def.atk;
    return Math.max(0, (c.setAtk >= 0 ? c.setAtk : c.def.atk) + c.atkMod + c.tAtk + c.aAtk);
  }
  maxHp(r: Ref): number {
    const c = this.insts[r];
    if (c.zone !== 'board') return c.def.hp;
    return (c.setHp >= 0 ? c.setHp : c.def.hp) + c.hpMod + c.tHp + c.aHp;
  }
  hp(r: Ref): number {
    return isHero(r) ? this.players[heroOwner(r)].hp : this.maxHp(r) - this.insts[r].dmg;
  }
  kws(r: Ref): number {
    const c = this.insts[r];
    return c.kw | c.tKw | c.aKw;
  }
  has(r: Ref, k: number): boolean {
    const c = this.insts[r];
    return ((c.kw | c.tKw | c.aKw) & k) !== 0;
  }
  freeSlot(p: PlayerId, row?: 0 | 1): number {
    const s = this.players[p].slots;
    if (row !== 1) for (let k = 0; k < 3; k++) if (!s[k]) return k;
    if (row !== 0) for (let k = 3; k < 6; k++) if (!s[k]) return k;
    return -1;
  }
  hasRoom(p: PlayerId) {
    return this.freeSlot(p) >= 0;
  }
  /** Automatic placement: fighters go forward, fragile engines and Reach creatures go behind. */
  autoSlot(p: PlayerId, d: CardDef): number {
    const back = !(d.kw & KW.guard) && ((d.kw & KW.reach) !== 0 || (d.atk <= 2 && (d.aiValue ?? 0) >= 1.5));
    const a = this.freeSlot(p, back ? 1 : 0);
    return a >= 0 ? a : this.freeSlot(p, back ? 0 : 1);
  }
  artifacts(p: PlayerId): Ref[] {
    return this.players[p].support.filter((r) => this.insts[r].def.type === 'artifact');
  }
  traps(p: PlayerId): Ref[] {
    return this.players[p].support.filter((r) => this.insts[r].def.type === 'trap');
  }
  weather(): string | null {
    return this.field && this.insts[this.field].def.sub === 'Weather' ? this.insts[this.field].def.id : null;
  }
  num(n: Num, c: Ctx): number {
    return typeof n === 'number' ? n : n(this, c);
  }
  /** Cards whose static abilities are live for the whole table. */
  private *permanents(): Generator<Inst> {
    for (const pl of this.players) {
      for (const r of pl.slots) if (r) yield this.insts[r];
      for (const r of pl.support) yield this.insts[r];
    }
    if (this.field) yield this.insts[this.field];
  }
  private staticsOf(c: Inst): Static[] {
    if (c.silenced || c.def.type === 'trap') return NONE;
    if (!c.grants.length) return c.def.statics;
    let s = c.def.statics;
    for (const d of c.grants) if (d.statics.length) s = s.concat(d.statics);
    return s;
  }
  flag(p: PlayerId, f: Flag, notFrom: Ref = 0): boolean {
    for (const c of this.permanents()) {
      if (c.iid === notFrom) continue;
      for (const s of this.staticsOf(c)) {
        if (s.k === 'flag' && s.f === f && !(s.settled && c.born >= this.turn) && (s.who === 'any' || (s.who === 'opp' ? c.ctrl !== p : c.ctrl === p))) return true;
      }
    }
    return false;
  }
  rel(owner: PlayerId, p: PlayerId, who: Who): boolean {
    return who === 'any' || (who === 'me' ? owner === p : owner !== p);
  }

  match(r: Ref, f: Filter | undefined, c: Ctx): boolean {
    if (!f) return true;
    if (isHero(r)) return !f.type && !f.tribe && (!f.fn || f.fn(this, r, c));
    const x = this.insts[r];
    const d = x.def;
    if (f.type && (Array.isArray(f.type) ? !f.type.includes(d.type) : d.type !== f.type)) return false;
    if (f.tribe && !d.tribes.includes(f.tribe)) return false;
    if (f.sub && d.sub !== f.sub) return false;
    if (f.arch && d.arch !== f.arch && !d.also.includes(f.arch)) return false;
    if (f.id && d.id !== f.id) return false;
    if (f.maxCost !== undefined && d.cost > this.num(f.maxCost, c)) return false;
    if (f.minCost !== undefined && d.cost < this.num(f.minCost, c)) return false;
    if (f.cost !== undefined && d.cost !== this.num(f.cost, c)) return false;
    if (f.kw && !(x.zone === 'board' ? this.has(r, KW[f.kw]) : d.kw & KW[f.kw])) return false;
    if (f.token !== undefined && x.isToken !== f.token) return false;
    if (f.other && r === c.src) return false;
    if (f.fresh && (c.t.includes(r) || Object.values(c.named).some((l) => l.includes(r)))) return false;
    if (f.row !== undefined && (x.zone !== 'board' || this.row(r) !== f.row)) return false;
    if (f.damaged && !(x.zone === 'board' && x.dmg > 0)) return false;
    return !f.fn || f.fn(this, r, c);
  }

  /** Every card a query can see, before `pick` narrows it. */
  candidates(q: Query, c: Ctx): Ref[] {
    const out: Ref[] = [];
    for (let k = 0; k < 2; k++) {
      const p = (k === 0 ? c.p : 1 - c.p) as PlayerId;
      if (!this.rel(p, c.p, q.who)) continue;
      const pl = this.players[p];
      let list: Ref[];
      switch (q.zone) {
        case 'hero': list = [heroRef(p)]; break;
        case 'chars': list = [...this.creatures(p), heroRef(p)]; break;
        case 'board': list = this.creatures(p); break;
        case 'artifacts': list = this.artifacts(p); break;
        case 'traps': list = this.traps(p); break;
        case 'permanents': list = [...this.creatures(p), ...this.artifacts(p)]; break;
        case 'library': list = [...pl.hand, ...pl.deck]; break;
        default: list = pl[q.zone];
      }
      for (const r of list) if (this.match(r, q.is, c)) out.push(r);
    }
    return out;
  }

  sel(s: Sel, c: Ctx): Ref[] {
    if (typeof s === 'string') {
      switch (s) {
        case 'self': return [c.src];
        case 't': return c.t.slice();
        case 'it': return c.ev && c.ev.i ? [c.ev.i] : [];
        case 'each': return [c.each];
        case 'last': return c.last.slice();
        case 'attackTarget': return c.ev?.tgt ? [c.ev.tgt] : [];
        case 'ahead':
        case 'behind': {
          const me = this.insts[c.src];
          if (me.zone !== 'board') return [];
          const k = s === 'ahead' ? me.slot - 3 : me.slot + 3;
          const r = k >= 0 && k < 6 ? this.players[me.ctrl].slots[k] : 0;
          return r ? [r] : [];
        }
      }
    }
    if ('named' in s) return (c.named[s.named] ?? []).slice();
    const all = this.candidates(s, c);
    const n = s.n === undefined ? 1 : this.num(s.n, c);
    switch (s.pick ?? 'all') {
      case 'all': return s.n === undefined ? all : all.slice(0, n);
      case 'random': return this.sample(all, n);
      case 'top': return all.slice(-n).reverse();
      case 'maxCost': return this.extreme(all, n, (r) => this.insts[r].def.cost);
      case 'minCost': return this.extreme(all, n, (r) => -this.insts[r].def.cost);
      case 'maxAtk': return this.extreme(all, n, (r) => this.atk(r));
    }
  }
  private extreme(all: Ref[], n: number, key: (r: Ref) => number): Ref[] {
    const mixed = this.sample(all, all.length);
    return mixed.sort((a, b) => key(b) - key(a)).slice(0, n);
  }

  // ---------- costs and legality ----------
  cost(r: Ref): number {
    const x = this.insts[r];
    const d = x.def;
    const p = x.zone === 'hand' || x.zone === 'gy' ? x.owner : x.ctrl;
    const pl = this.players[p];
    let n = x.zone === 'gy' && d.echo !== undefined ? d.echo : x.costSet >= 0 ? x.costSet : d.cost;
    n += x.costMod + x.tCost;
    if (d.selfCost) n += d.selfCost(this, p, r);
    if (d.type === 'creature') n -= pl.nextCreatureDiscount;
    for (const s of this.permanents()) {
      for (const st of this.staticsOf(s)) {
        if (st.k !== 'cost' || !this.rel(p, s.ctrl, st.who)) continue;
        const c = ctxFor(s.iid, s.ctrl);
        c.each = r;
        if (!this.match(r, st.is, c) || (st.cond && !st.cond(this, c))) continue;
        n += this.num(st.n, c);
      }
    }
    return Math.max(0, n);
  }
  paysHealth(p: PlayerId) {
    return !this.players[p].usedHealth && this.players[p].cards === 0 && this.flag(p, 'healthForFirst');
  }
  /** Why a card can't be played right now, or null when it can. */
  whyNot(r: Ref): string | null {
    const x = this.insts[r];
    const d = x.def;
    const p = x.owner;
    const pl = this.players[p];
    if (this.winner !== null) return 'The duel is over.';
    if (this.pending) return 'Finish the current choice first.';
    if (p !== this.active) return 'Wait for your turn.';
    if (x.zone === 'gy') {
      const lich = d.type === 'creature' && !pl.usedGyCreature && this.flag(p, 'gyCreatures');
      if (d.echo === undefined && !lich) return 'This card has no Echo.';
    } else if (x.zone !== 'hand') return 'Not in your hand.';
    const cost = this.cost(r);
    if (this.paysHealth(p)) {
      if (pl.hp <= cost) return 'Not enough health to pay.';
    } else if (pl.energy < cost) return `Needs ${cost} energy.`;
    if (d.type === 'creature' && !this.hasRoom(p) && !this.boltTargets(r).length) return 'Your board is full.';
    if ((d.type === 'artifact' || d.type === 'trap') && pl.support.length >= RULES.support) return 'All 5 support slots are full.';
    if (d.type === 'field' && this.field && this.insts[this.field].def.id === d.id) return 'That field is already active.';
    if (d.needsRoom && !this.hasRoom(p)) return 'Your board is full.';
    if (d.can && !d.can(this, p)) return 'Its condition is not met.';
    const f = d.type === 'spell' ? d.play?.[0] : undefined;
    if (f?.op === 'choose' && !f.optional) {
      const c = ctxFor(r, p);
      if (!this.candidates(f.from, c).some((q) => this.choosable(q, c) && q !== r)) return 'No legal target.';
    }
    return null;
  }
  boltTargets(r: Ref): Ref[] {
    const x = this.insts[r];
    if (!(x.def.kw & KW.bolton)) return [];
    return this.creatures(x.owner).filter((q) => this.insts[q].def.tribes.includes('Machine'));
  }
  choosable(r: Ref, c: Ctx): boolean {
    if (isHero(r)) return true;
    const x = this.insts[r];
    return !(x.zone === 'board' && x.ctrl !== c.p && this.has(r, KW.veil));
  }
  /** Any reason besides having no target that this creature can't attack now. */
  canAttack(r: Ref): boolean {
    const x = this.insts[r];
    if (x.zone !== 'board' || x.ctrl !== this.active || x.frozen || this.players[x.ctrl].truce) return false;
    if (x.since >= this.turn && !this.has(r, KW.swift)) return false;
    if (x.attacks >= (this.has(r, KW.twinstrike) ? 2 : 1)) return false;
    const a = this.atk(r);
    if (a <= 0) return false;
    if (x.slot >= 3 && !this.has(r, KW.reach) && !this.flag(x.ctrl, 'allReach')) return false;
    if (a >= 5 && this.flag(x.ctrl, 'smallBlades')) return false;
    return true;
  }
  attackTargets(r: Ref): Ref[] {
    const foe = other(this.insts[r].ctrl);
    const s = this.players[foe].slots;
    let list = s.slice(0, 3).filter(Boolean);
    if (!list.length) list = s.slice(3).filter(Boolean);
    const guards = list.filter((q) => this.has(q, KW.guard));
    return guards.length ? guards : [...list, heroRef(foe)];
  }
  canUse(r: Ref): boolean {
    const x = this.insts[r];
    const a = this.ability(r);
    if (!a || x.usedActive || x.silenced || this.pending || this.winner !== null) return false;
    if (x.ctrl !== this.active || (x.zone !== 'board' && x.zone !== 'support')) return false;
    if (x.zone === 'board' && x.since >= this.turn && !this.has(r, KW.swift)) return false;
    if (this.players[x.ctrl].energy < a.cost) return false;
    const c = ctxFor(r, x.ctrl);
    if (a.cond && !a.cond(this, c)) return false;
    const f = a.do[0];
    if (f.op === 'choose' && !f.optional && !this.candidates(f.from, c).some((q) => this.choosable(q, c))) return false;
    return true;
  }
  ability(r: Ref) {
    const x = this.insts[r];
    if (x.def.active) return x.def.active;
    for (const g of x.grants) if (g.active) return g.active;
    return undefined;
  }
  /** Who has to act now. */
  actor(): PlayerId {
    if (this.pending) return this.pending.p;
    if (!this.players[this.first].mulliganed) return this.first;
    if (!this.players[other(this.first)].mulliganed) return other(this.first);
    return this.active;
  }
  inMulligan() {
    return !(this.players[0].mulliganed && this.players[1].mulliganed);
  }

  legal(): Action[] {
    if (this.winner !== null) return [];
    if (this.pending) {
      const a: Action[] = this.pending.options.map((v) => ({ t: 'pick', v }) as Action);
      if (this.pending.optional) a.push({ t: 'pick', v: 0 });
      return a;
    }
    if (this.inMulligan()) return [{ t: 'mulligan', ids: [] }];
    const p = this.active;
    const pl = this.players[p];
    const out: Action[] = [];
    const seen = new Set<string>();
    const consider = (r: Ref) => {
      const x = this.insts[r];
      if (this.whyNot(r) !== null) return;
      const key = `${x.def.id}/${x.zone}/${this.cost(r)}`;
      if (seen.has(key)) return;
      seen.add(key);
      if (x.def.type === 'creature') {
        const f = this.freeSlot(p, 0);
        const b = this.freeSlot(p, 1);
        if (f >= 0) out.push({ t: 'play', i: r, slot: f });
        if (b >= 0) out.push({ t: 'play', i: r, slot: b });
        for (const m of this.boltTargets(r)) out.push({ t: 'play', i: r, bolt: m });
      } else out.push({ t: 'play', i: r });
    };
    for (const r of pl.hand) consider(r);
    for (const r of pl.gy) if (this.insts[r].def.echo !== undefined || this.insts[r].def.type === 'creature') consider(r);
    for (const r of this.creatures(p)) {
      if (this.canAttack(r)) for (const tgt of this.attackTargets(r)) out.push({ t: 'attack', i: r, tgt });
      if (this.canUse(r)) out.push({ t: 'use', i: r });
    }
    for (const r of pl.support) if (this.canUse(r)) out.push({ t: 'use', i: r });
    if (this.movesLeft(p) > 0) {
      for (const r of this.creatures(p)) {
        const to = this.freeSlot(p, this.row(r) === 0 ? 1 : 0);
        if (to >= 0) out.push({ t: 'move', i: r, slot: to });
      }
      // Trading places is only worth listing for whoever is paid to move.
      if (this.flag(p, 'secondMove')) for (let k = 0; k < 3; k++) if (pl.slots[k] && pl.slots[k + 3]) out.push({ t: 'move', i: pl.slots[k], slot: k + 3 });
    }
    out.push({ t: 'end' });
    return out;
  }

  // ---------- actions ----------
  /** Applies an action. Throws on illegal ones, so the UI, AI and replays share one referee. */
  apply(a: Action): this {
    if (this.winner !== null) throw new Error('The duel is over.');
    if (a.t === 'concede') {
      this.finish(other(this.actor()), 'concession');
      return this;
    }
    if (a.t === 'pick') {
      this.pick(a.v);
      this.run();
      return this;
    }
    if (this.pending) throw new Error('A choice is pending.');
    if (a.t === 'mulligan') {
      this.mulligan(a.ids);
      return this;
    }
    if (this.inMulligan()) throw new Error('Choose opening hands first.');
    this.effects = 0;
    this.spent = 0;
    const p = this.active;
    const pl = this.players[p];
    switch (a.t) {
      case 'play': this.play(a.i, a.slot, a.bolt); break;
      case 'attack': {
        if (!this.canAttack(a.i) || !this.attackTargets(a.i).includes(a.tgt)) throw new Error('Illegal attack.');
        this.insts[a.i].attacks++;
        const c = ctxFor(a.i, p);
        c.t = [a.tgt];
        if (this.logs) this.note('attack', `${this.name(a.i)} attacks ${this.name(a.tgt)}.`, a.i, a.tgt);
        this.queue.push({ ops: ATTACK_START, pc: 0, c }, { ops: STRIKE, pc: 0, c, kind: 'attack' });
        break;
      }
      case 'use': {
        if (!this.canUse(a.i)) throw new Error('Ability not available.');
        const x = this.insts[a.i];
        const ab = this.ability(a.i)!;
        pl.energy -= ab.cost;
        x.usedActive = true;
        if (this.logs) this.note('play', `${this.names[p]} uses ${x.def.name}: ${ab.label}.`, a.i);
        const c = ctxFor(a.i, p);
        this.queue.push({ ops: ab.do, pc: 0, c });
        if (x.def.type === 'artifact' && this.flag(p, 'doubleRelics', a.i) && !ab.oneShot) this.queue.push({ ops: ab.do, pc: 0, c: cloneCtx(c) });
        this.emit('activate', p, a.i, 0);
        break;
      }
      case 'move': {
        const x = this.insts[a.i];
        if (this.movesLeft(p) <= 0 || x.zone !== 'board' || x.ctrl !== p || a.slot < 0 || a.slot > 5 || a.slot === x.slot) throw new Error('Illegal move.');
        pl.moved++;
        const partner = pl.slots[a.slot];
        this.swapSlots(p, x.slot, a.slot);
        if (this.logs) this.note('move', `${x.def.name} moves to the ${a.slot < 3 ? 'Frontline' : 'Backline'}.`, a.i);
        this.emit('move', p, a.i, 1);
        if (partner) this.emit('move', p, partner, 1);
        this.settle();
        break;
      }
      case 'end': this.endTurn(); break;
    }
    this.run();
    return this;
  }

  private mulligan(ids: Ref[]) {
    const p = this.actor();
    const pl = this.players[p];
    const back = ids.filter((r) => pl.hand.includes(r));
    for (const r of back) this.toZone(r, 'deck');
    const drawn: Ref[] = [];
    // Draw the replacements first so the returned cards can't come straight back.
    const fresh = pl.deck.filter((r) => !back.includes(r));
    for (let k = 0; k < back.length && fresh.length; k++) drawn.push(fresh.pop()!);
    for (const r of drawn) this.toZone(r, 'hand');
    this.shuffleDeck(p);
    pl.mulliganed = true;
    if (this.logs) this.note('turn', back.length ? `${this.names[p]} replaces ${back.length} card${back.length > 1 ? 's' : ''}.` : `${this.names[p]} keeps the opening hand.`);
    if (!this.inMulligan()) this.begin();
  }

  private play(r: Ref, slot?: number, bolt?: Ref) {
    const why = this.whyNot(r);
    if (why) throw new Error(why);
    const x = this.insts[r];
    const d = x.def;
    const p = this.active;
    const pl = this.players[p];
    const fromGy = x.zone === 'gy';
    if (d.type === 'creature' && !bolt) {
      slot ??= this.autoSlot(p, d);
      if (slot < 0 || slot > 5 || pl.slots[slot]) throw new Error('That slot is not free.');
    }
    if (bolt && !this.boltTargets(r).includes(bolt)) throw new Error('Illegal Bolt-On target.');
    const cost = this.cost(r);
    const health = this.paysHealth(p);
    if (fromGy && d.echo === undefined) pl.usedGyCreature = true;
    if (d.type === 'creature') pl.nextCreatureDiscount = 0;
    if (!health) pl.energy -= cost;
    this.spent = cost;
    pl.cards++;
    if (this.logs) {
      if (d.type === 'trap') this.note('play', `${this.names[p]} sets a card face-down.`, r);
      else if (bolt) this.note('play', `${this.names[p]} bolts ${d.name} onto ${this.name(bolt)}.`, r, bolt);
      else this.note('play', `${this.names[p]} plays ${d.name}${fromGy ? ' from the graveyard' : ''}${health ? ` for ${cost} health` : ''}.`, r);
    }
    if (fromGy) x.exile = true;
    const c = ctxFor(r, p);
    c.vars.paid = cost;
    switch (d.type) {
      case 'creature':
        if (bolt) {
          this.toZone(r, fromGy ? 'banished' : 'gy');
          this.attach(bolt, d);
          this.emit('bolt', p, bolt, 1);
        } else {
          pl.bodies++;
          this.enter(r, p, slot!, fromGy ? 'gy' : 'hand');
        }
        break;
      case 'artifact':
        this.toZone(r, 'support');
        if (d.play) this.queue.push({ ops: d.play, pc: 0, c });
        break;
      case 'trap':
        this.toZone(r, 'support');
        break;
      case 'field':
        this.placeField(r, p);
        if (d.play) this.queue.push({ ops: d.play, pc: 0, c });
        break;
      case 'spell':
        this.toZone(r, 'limbo');
        pl.spells++;
        this.queue.push({ ops: SPELL_START, pc: 0, c }, { ops: d.play ?? [], pc: 0, c, kind: 'spell' }, { ops: SPELL_END, pc: 0, c, kind: 'spell' });
        break;
    }
    this.emit('play', p, r, cost, fromGy ? 'gy' : 'hand');
    if (health) {
      pl.usedHealth = true;
      this.loseHp(p, cost);
      this.settle();
    }
  }

  endTurn() {
    if (this.steps.length) return;
    this.steps.push({ op: '_emit', ev: 'turnEnd' }, { op: '_cleanup' }, { op: '_emit', ev: 'dusk' }, { op: '_nextTurn' }, { op: '_emit', ev: 'turnStart' }, { op: '_turnDraw' });
  }

  private pick(v: number) {
    const pd = this.pending;
    if (!pd) throw new Error('Nothing to choose.');
    const done = v === 0 && pd.optional && !pd.options.includes(0);
    if (!done && !pd.options.includes(v)) throw new Error('Illegal choice.');
    const f = this.queue[0];
    if (pd.kind === 'modes') {
      const op = f.ops[f.pc - 1] as Extract<Op, { op: 'modes' }>;
      this.pending = null;
      this.queue.unshift({ ops: op.opts[v].ops, pc: 0, c: f.c });
      return;
    }
    if (pd.kind === 'defs') {
      if (!done) f.c.defs = [pd.labels[v]];
      this.pending = null;
      return;
    }
    if (!done) {
      f.c.t.push(v);
      pd.options = pd.options.filter((o) => o !== v);
      this.want--;
    }
    if (done || this.want <= 0 || !pd.options.length) {
      if (this.wantAs) f.c.named[this.wantAs] = f.c.t.slice();
      this.pending = null;
    }
  }

  // ---------- resolution ----------
  run() {
    let guard = 0;
    while (this.winner === null && !this.pending) {
      if (!this.queue.length) {
        // Playing something without an effect still changes auras.
        this.settle();
        if (this.queue.length || this.winner !== null) continue;
        const s = this.steps.shift();
        if (!s) return;
        this.exec(s, ctxFor(0, this.active));
        this.settle();
        continue;
      }
      if (++guard > RULES.stepCap) {
        if (this.logs) this.note('warn', 'The chain burns itself out.');
        this.queue.length = 0;
        continue;
      }
      const f = this.queue[0];
      if (f.pc >= f.ops.length) {
        this.queue.shift();
        continue;
      }
      const op = f.ops[f.pc++];
      this.exec(op, f.c);
      if (!this.pending) this.settle();
    }
  }

  /** Recomputes auras, buries the dead and checks for a winner. */
  settle() {
    for (let k = 0; k < 12; k++) {
      this.refresh();
      const dead: Ref[] = [];
      for (const pl of this.players) for (const r of pl.slots) if (r && this.maxHp(r) - this.insts[r].dmg <= 0) dead.push(r);
      if (!dead.length) break;
      this.kill(dead, false);
    }
    if (this.winner === null) {
      for (const p of [0, 1] as PlayerId[]) if (this.players[p].hp <= 0) this.lastChance(p);
      const a = this.players[0].hp <= 0;
      const b = this.players[1].hp <= 0;
      if (a && b) this.finish('draw', 'both heroes fall');
      else if (a || b) this.finish(a ? 1 : 0, 'damage');
    }
  }

  private lastChance(p: PlayerId) {
    const r = this.artifacts(p).find((q) => this.insts[q].def.statics.some((s) => s.k === 'flag' && s.f === 'secondHeart'));
    if (!r) return;
    this.players[p].hp = Math.min(6, this.players[p].maxHp);
    if (this.logs) this.note('effect', `${this.name(r)} shatters. ${this.names[p]} survives with ${this.players[p].hp} health.`, r);
    this.toZone(r, 'gy');
  }

  private refresh() {
    let any = false;
    for (const pl of this.players) for (const r of pl.slots) if (r) {
      const x = this.insts[r];
      x.aAtk = x.aHp = x.aKw = 0;
      any = true;
    }
    if (!any) return;
    for (const s of this.permanents()) {
      const st = this.staticsOf(s);
      for (const a of st) {
        if (a.k !== 'aura') continue;
        const c = ctxFor(s.iid, s.ctrl);
        if (a.cond && !a.cond(this, c)) continue;
        const atk = a.atk === undefined ? 0 : this.num(a.atk, c);
        const hp = a.hp === undefined ? 0 : this.num(a.hp, c);
        const add = (r: Ref) => {
          const x = this.insts[r];
          x.aAtk += atk;
          x.aHp += hp;
          if (a.kw) x.aKw |= a.kw;
        };
        if (a.scope) for (const r of this.sel(a.scope, c)) add(r);
        else for (const p of [0, 1] as PlayerId[]) {
          if (!this.rel(p, s.ctrl, a.who)) continue;
          for (const r of this.players[p].slots) if (r && this.match(r, a.is, c)) add(r);
        }
      }
    }
  }

  finish(w: PlayerId | 'draw', reason: string) {
    if (this.winner !== null) return;
    this.winner = w;
    this.winReason = reason;
    this.pending = null;
    this.queue.length = 0;
    this.steps.length = 0;
    if (this.logs) this.note('win', w === 'draw' ? `Draw: ${reason}.` : `${this.names[w]} wins by ${reason}.`);
  }

  /** Queues every ability that answers an event. */
  emit(type: EvType, p: PlayerId, i: Ref, n: number, from?: Zone, tgt?: Ref) {
    const ev: Ev = { type, p, i, n, from, tgt };
    const now = type === 'attack' || type === 'spellDeclare';
    const frames: Frame[] = [];
    for (let k = 0; k < 2; k++) {
      const q = (k === 0 ? this.active : 1 - this.active) as PlayerId;
      const pl = this.players[q];
      for (const r of pl.slots) if (r) this.listen(this.insts[r], ev, undefined, frames);
      let trapUsed = false;
      for (const r of pl.support.slice()) {
        const x = this.insts[r];
        if (x.def.type === 'trap') {
          if (!trapUsed && q !== this.active) trapUsed = this.spring(x, ev, frames);
        } else this.listen(x, ev, undefined, frames);
      }
      for (const r of pl.gy) if (this.insts[r].def.byEvent[type]) this.listen(this.insts[r], ev, 'gy', frames);
      for (const r of pl.hand) if (this.insts[r].def.byEvent[type]) this.listen(this.insts[r], ev, 'hand', frames);
    }
    if (this.field) this.listen(this.insts[this.field], ev, undefined, frames);
    if (!frames.length) return;
    if (now) this.queue.unshift(...frames);
    else this.queue.push(...frames);
  }

  private listen(x: Inst, ev: Ev, zone: 'gy' | 'hand' | undefined, out: Frame[], from: Trigger[] | undefined = undefined) {
    if (x.silenced) return;
    let idx = 0;
    const scan = (list: Trigger[] | undefined, offset: number) => {
      if (!list) return;
      for (let k = 0; k < list.length; k++) {
        const t = list[k];
        if (t.zone !== zone) continue;
        if (!this.rel(ev.p, x.ctrl, t.who ?? 'me')) continue;
        if (t.self && ev.i !== x.iid) continue;
        if (t.other && ev.i === x.iid) continue;
        const c = ctxFor(x.iid, x.ctrl);
        c.ev = ev;
        if (t.is && !(ev.i && this.match(ev.i, t.is, c))) continue;
        if (t.cond && !t.cond(this, c)) continue;
        const bit = ((offset + k) % 10) * 3;
        const used = (x.trigBy >> bit) & 7;
        if (t.max && used >= t.max) continue;
        if (x.trig >= RULES.triggerCap) continue;
        if (used < 7) x.trigBy += 1 << bit;
        x.trig++;
        out.push({ ops: t.do, pc: 0, c, kind: 'trigger' });
        if (x.def.type === 'artifact' && this.flag(x.ctrl, 'doubleRelics', x.iid)) out.push({ ops: t.do, pc: 0, c: cloneCtx(c), kind: 'trigger' });
      }
    };
    scan(from ?? x.def.byEvent[ev.type], 0);
    if (x.grants.length && zone === undefined) for (const g of x.grants) scan(g.byEvent[ev.type], (idx += 2));
  }

  private spring(x: Inst, ev: Ev, out: Frame[]): boolean {
    const t = x.def.trap!;
    if (t.on !== ev.type || !this.rel(ev.p, x.ctrl, t.who ?? 'opp')) return false;
    const c = ctxFor(x.iid, x.ctrl);
    c.ev = ev;
    if (t.is && !(ev.i && this.match(ev.i, t.is, c))) return false;
    if (t.cond && !t.cond(this, c)) return false;
    this.springTrap(x, c, out);
    return true;
  }
  springTrap(x: Inst, c: Ctx, out: Frame[]) {
    if (this.logs) this.note('trap', `${this.names[x.ctrl]}'s trap springs: ${x.def.name}!`, x.iid);
    const p = x.ctrl;
    this.toZone(x.iid, 'gy');
    out.push({ ops: x.def.trap!.do, pc: 0, c, kind: 'trigger' });
    this.emit('trapSprung', p, x.iid, 1);
  }

  // ---------- zones ----------
  make(d: CardDef, owner: PlayerId, zone: Zone, isToken = d.token): Inst {
    const x: Inst = {
      iid: this.insts.length, def: d, owner, ctrl: owner, zone, slot: 0, atkMod: 0, hpMod: 0, tAtk: 0, tHp: 0,
      setAtk: -1, setHp: -1, dmg: 0, kw: d.kw, tKw: 0, silenced: false, frozen: 0, attacks: 0, since: 0,
      born: 0, counters: 0, costMod: 0, tCost: 0, costSet: -1, grants: NO_GRANTS, isToken, exile: false, returnTo: -1,
      usedActive: false, trig: 0, trigBy: 0, aAtk: 0, aHp: 0, aKw: 0, memo: 0, jail: 0, diedOn: 0, lastAtk: 0, lastHp: 0,
    };
    this.insts.push(x);
    return x;
  }

  private reset(x: Inst) {
    x.atkMod = x.hpMod = x.tAtk = x.tHp = x.dmg = x.tKw = x.aAtk = x.aHp = x.aKw = 0;
    x.setAtk = x.setHp = -1;
    x.kw = x.def.kw;
    x.silenced = false;
    x.frozen = 0;
    x.attacks = 0;
    x.counters = 0;
    x.costMod = x.tCost = 0;
    x.costSet = -1;
    x.grants = NO_GRANTS;
    x.returnTo = -1;
    x.usedActive = false;
    x.trig = x.trigBy = 0;
  }

  /** Moves a card between zones and announces graveyard traffic. Tokens cease to exist off the board. */
  toZone(r: Ref, zone: Zone) {
    const x = this.insts[r];
    const from = x.zone;
    const ctrl = x.ctrl;
    if (from === 'void') return;
    const pl = this.players[x.owner];
    const cut = (a: Ref[]) => {
      const k = a.indexOf(r);
      if (k >= 0) a.splice(k, 1);
    };
    switch (from) {
      case 'deck': cut(pl.deck); break;
      case 'hand': cut(pl.hand); break;
      case 'gy': cut(pl.gy); break;
      case 'banished': cut(pl.banished); break;
      case 'support': cut(this.players[ctrl].support); break;
      case 'field': if (this.field === r) this.field = 0; break;
      case 'board':
        x.lastAtk = this.atk(r);
        x.lastHp = this.maxHp(r);
        this.players[ctrl].slots[x.slot] = 0;
        break;
    }
    const inPlay = from === 'board' || from === 'support' || from === 'field' || from === 'limbo';
    if (x.exile && inPlay && zone !== 'board' && zone !== 'support' && zone !== 'limbo') zone = 'banished';
    if (x.isToken && zone !== 'board' && zone !== 'support' && zone !== 'field' && zone !== 'hand' && zone !== 'limbo' && zone !== 'deck') zone = 'void';
    const enters = zone === 'support' || zone === 'board' || zone === 'field' || zone === 'limbo';
    if (!enters) {
      // Discounts earned in hand or deck stay with the card until it is used up.
      const keep = zone === 'hand' && from === 'deck' ? [x.costMod, x.costSet] : null;
      this.reset(x);
      if (keep) [x.costMod, x.costSet] = keep;
      x.ctrl = x.owner;
      if (zone === 'banished') x.exile = false;
    } else x.trig = x.trigBy = 0;
    if (zone === 'hand' && pl.hand.length >= RULES.maxHand) {
      if (this.logs) this.note('warn', `${this.names[x.owner]}'s hand is full: ${x.def.name} goes to the graveyard.`, r);
      zone = x.isToken ? 'void' : 'gy';
    }
    x.zone = zone;
    x.since = x.born = this.turn;
    switch (zone) {
      case 'deck': pl.deck.push(r); break;
      case 'hand': pl.hand.push(r); break;
      case 'gy': pl.gy.push(r); break;
      case 'banished': pl.banished.push(r); break;
      case 'support': this.players[x.ctrl].support.push(r); break;
    }
    if (from === 'support' && x.def.type === 'artifact') this.release(r);
    if (from === 'board') this.emit('leaveBoard', ctrl, r, 1, from);
    if (zone === 'gy' && from !== 'gy') this.emit('toGy', x.owner, r, 1, from);
    else if (from === 'gy' && zone !== 'gy') this.emit('leaveGy', x.owner, r, 1, from);
  }

  /** Frees whatever an artifact was holding "until this leaves play". */
  private release(jailer: Ref) {
    for (let k = 1; k < this.insts.length; k++) {
      const x = this.insts[k];
      if (x.jail !== jailer || x.zone !== 'banished') continue;
      x.jail = 0;
      const slot = this.autoSlot(x.owner, x.def);
      if (this.logs) this.note('effect', `${x.def.name} is released.`, k);
      if (slot >= 0) this.enter(k, x.owner, slot, 'banished');
      else this.toZone(k, 'hand');
    }
  }

  /** Puts a creature into a slot and queues its Arrival. */
  enter(r: Ref, p: PlayerId, slot: number, from?: Zone): boolean {
    const x = this.insts[r];
    from ??= x.zone;
    if (this.players[p].slots[slot]) slot = this.autoSlot(p, x.def);
    if (slot < 0) return false;
    this.toZone(r, 'limbo');
    x.ctrl = p;
    x.zone = 'board';
    x.slot = slot;
    x.since = x.born = this.turn;
    x.attacks = 0;
    x.usedActive = false;
    x.costMod = x.tCost = 0;
    x.costSet = -1;
    this.players[p].slots[slot] = r;
    if (x.def.play) {
      this.queue.push({ ops: x.def.play, pc: 0, c: ctxFor(r, p) });
      if (this.flag(p, 'doubleArrival', r)) this.queue.push({ ops: x.def.play, pc: 0, c: ctxFor(r, p) });
    }
    // Traps and triggers that look at Attack have to see auras.
    this.refresh();
    this.emit('summon', p, r, 1, from);
    return true;
  }

  movesLeft(p: PlayerId): number {
    return (this.flag(p, 'secondMove') ? 2 : 1) - this.players[p].moved;
  }
  /** The whole Frontline trades places with the whole Backline. */
  flipRows(p: PlayerId) {
    for (let k = 0; k < 3; k++) this.swapSlots(p, k, k + 3);
    if (this.logs) this.note('move', `${this.names[p]}'s Frontline and Backline trade places.`);
    for (const r of this.creatures(p)) this.emit('move', p, r, 1);
    this.settle();
  }

  private swapSlots(p: PlayerId, a: number, b: number) {
    const s = this.players[p].slots;
    const x = s[a];
    const y = s[b];
    s[a] = y;
    s[b] = x;
    if (x) this.insts[x].slot = b;
    if (y) this.insts[y].slot = a;
  }

  placeField(r: Ref, p: PlayerId) {
    if (this.field) this.toZone(this.field, 'gy');
    this.toZone(r, 'field');
    this.insts[r].ctrl = p;
    this.field = r;
    this.fieldChanges++;
    if (this.logs) this.note('effect', `The field becomes ${this.name(r)}.`, r);
    this.emit('fieldChange', p, r, 1);
  }

  attach(host: Ref, d: CardDef) {
    const h = this.insts[host];
    h.atkMod += d.atk;
    h.hpMod += d.hp;
    this.addKw(host, d.kw & ~KW.bolton);
    if (d.triggers.length || d.statics.length || d.active || d.lastBreath) h.grants = h.grants.concat(d);
  }
  addKw(r: Ref, kw: number) {
    this.insts[r].kw |= kw;
  }

  // ---------- verbs ----------
  /** Removes creatures from the board as deaths. Everything in `list` dies at the same moment. */
  kill(list: Ref[], sacrificed: boolean): Ref[] {
    const done: Ref[] = [];
    const breaths: Frame[] = [];
    for (const r of list) {
      const x = this.insts[r];
      if (x.zone !== 'board' || done.includes(r)) continue;
      done.push(r);
      if (x.silenced) continue;
      const twice = this.flag(x.ctrl, 'doubleLastBreath', r) ? 2 : 1;
      for (const d of [x.def, ...x.grants]) {
        if (d.lastBreath) for (let k = 0; k < twice; k++) {
          const c = ctxFor(r, x.ctrl);
          c.vars.sac = sacrificed ? 1 : 0;
          breaths.push({ ops: d.lastBreath, pc: 0, c, kind: 'trigger' });
        }
      }
    }
    // Everyone leaves first, so nobody who dies here reacts to the others, whatever slot they stood in.
    const owners = done.map((r) => this.insts[r].ctrl);
    for (const r of done) {
      const x = this.insts[r];
      if (this.logs) this.note('death', sacrificed ? `${x.def.name} is sacrificed.` : `${x.def.name} dies.`, r);
      x.diedOn = this.turn;
      this.toZone(r, 'gy');
      this.deathsThisTurn++;
    }
    done.forEach((r, k) => {
      const x = this.insts[r];
      const p = owners[k];
      if (sacrificed) {
        const n = x.def.id === 'twofold-acolyte' ? 2 : 1;
        this.players[p].sacs += n;
        this.emit('sacrifice', p, r, n);
      }
      this.emit('death', p, r, 1);
    });
    this.queue.push(...breaths);
    return done;
  }

  damage(src: Ref, to: Ref, n: number): number {
    if (n <= 0) return 0;
    const s = src > 0 ? this.insts[src] : null;
    if (isHero(to)) {
      const p = heroOwner(to);
      const pl = this.players[p];
      pl.hp -= n;
      pl.lost += n;
      pl.hurtOn = this.turn;
      if (s && s.ctrl !== p) this.players[s.ctrl].dealt += n;
      if (this.logs) this.note('damage', `${this.names[p]} takes ${n} damage.`, src, to, n);
      this.emit('heroDamaged', p, src, n);
      this.emit('loseHp', p, src, n);
    } else {
      const x = this.insts[to];
      if (x.zone !== 'board') return 0;
      if (this.has(to, KW.shield)) {
        x.kw &= ~KW.shield;
        x.tKw &= ~KW.shield;
        if (this.logs) this.note('effect', `${x.def.name}'s Shield absorbs the hit.`, src, to);
        return 0;
      }
      x.dmg += n;
      if (this.logs) this.note('damage', `${x.def.name} takes ${n} damage.`, src, to, n);
      this.emit('damaged', x.ctrl, to, n);
      if (s && s.zone === 'board' && s.def.type === 'creature' && this.has(src, KW.venom)) x.dmg += 999;
    }
    if (s && s.zone === 'board' && s.def.type === 'creature' && this.has(src, KW.drain)) this.heal(heroRef(s.ctrl), n);
    return n;
  }

  loseHp(p: PlayerId, n: number) {
    if (n <= 0) return;
    const pl = this.players[p];
    pl.hp -= n;
    pl.lost += n;
    pl.hurtOn = this.turn;
    if (this.logs) this.note('damage', `${this.names[p]} loses ${n} health.`, 0, heroRef(p), n);
    this.emit('loseHp', p, 0, n);
  }

  heal(to: Ref, n: number): number {
    let got: number;
    if (isHero(to)) {
      const pl = this.players[heroOwner(to)];
      got = Math.max(0, Math.min(n, pl.maxHp - pl.hp));
      pl.hp += got;
      if (n > got) this.emit('overheal', heroOwner(to), to, n - got);
    } else {
      const x = this.insts[to];
      if (x.zone !== 'board') return 0;
      got = Math.min(n, x.dmg);
      x.dmg -= got;
    }
    if (got > 0) {
      if (this.logs) this.note('heal', `${this.name(to)} heals ${got}.`, 0, to, got);
      this.emit('heal', isHero(to) ? heroOwner(to) : this.insts[to].ctrl, to, got);
    }
    return got;
  }

  draw(p: PlayerId, n: number): Ref[] {
    const got: Ref[] = [];
    const pl = this.players[p];
    for (let k = 0; k < n && this.winner === null; k++) {
      const r = pl.deck[pl.deck.length - 1];
      if (!r) {
        if (this.flag(p, 'emptyDeckWins')) {
          this.finish(p, 'reading the last page');
          break;
        }
        pl.fatigue++;
        if (this.logs) this.note('warn', `${this.names[p]} has no cards left and loses ${pl.fatigue} health.`);
        this.loseHp(p, pl.fatigue);
        continue;
      }
      this.toZone(r, 'hand');
      if (this.logs) this.note('draw', `${this.names[p]} draws ${this.name(r)}.`, r, undefined, undefined, other(p));
      if (this.insts[r].zone === 'hand') got.push(r);
      this.emit('draw', p, r, 1);
    }
    return got;
  }

  gain(p: PlayerId, n: number) {
    if (n <= 0) return;
    const pl = this.players[p];
    const got = Math.min(n, RULES.maxEnergy - pl.energy);
    pl.energy += got;
    if (this.logs && got) this.note('effect', `${this.names[p]} gains ${got} energy.`);
    if (got) this.emit('energy', p, 0, got);
  }

  /** Places a freshly made token. Returns 0 when the board is full. */
  token(d: CardDef, p: PlayerId, row?: 0 | 1): Ref {
    let slot = row === undefined ? this.autoSlot(p, d) : this.freeSlot(p, row);
    if (slot < 0) slot = this.freeSlot(p);
    if (slot < 0) return 0;
    const x = this.make(d, p, 'limbo', true);
    if (this.logs) this.note('summon', `${this.names[p]} summons ${d.name}.`, x.iid);
    this.enter(x.iid, p, slot, 'void');
    return x.iid;
  }

  evolve(r: Ref, n: number): Ref {
    const x = this.insts[r];
    if (x.zone !== 'board') return 0;
    const p = x.ctrl;
    const pool = this.players[p].deck.filter((q) => {
      const d = this.insts[q].def;
      return d.type === 'creature' && d.cost > x.def.cost && d.cost <= x.def.cost + n && d.tribes.some((t) => x.def.tribes.includes(t));
    });
    this.players[p].evolved++;
    if (!pool.length) {
      x.atkMod += n;
      x.hpMod += n;
      if (this.logs) this.note('effect', `${x.def.name} has no higher form left and gains +${n}/+${n}.`, r);
      this.emit('evolve', p, r, n);
      return r;
    }
    const next = this.extreme(pool, 1, (q) => this.insts[q].def.cost)[0];
    const [a, h, slot, since, attacks] = [this.atk(r), this.maxHp(r), x.slot, x.since, x.attacks];
    const inherit = this.flag(p, 'evolveInherit');
    if (this.logs) this.note('effect', `${x.def.name} evolves into ${this.name(next)}.`, r, next);
    this.toZone(r, 'gy');
    this.enter(next, p, slot, 'deck');
    const y = this.insts[next];
    y.since = since;
    y.attacks = attacks;
    if (inherit) {
      y.atkMod += a;
      y.hpMod += h;
    }
    this.emit('evolve', p, next, n);
    return next;
  }

  transform(r: Ref, d: CardDef) {
    const x = this.insts[r];
    if (x.zone !== 'board') return;
    if (this.logs) this.note('effect', `${x.def.name} turns into ${d.name}.`, r);
    const { slot, since, attacks, returnTo, exile } = x;
    x.def = d;
    this.reset(x);
    Object.assign(x, { slot, since, attacks, returnTo, exile, born: this.turn });
    this.emit('transform', x.ctrl, r, 1);
  }

  steal(r: Ref, p: PlayerId, temp: boolean) {
    const x = this.insts[r];
    if (x.zone !== 'board' || x.ctrl === p) return;
    const slot = this.freeSlot(p);
    if (slot < 0) return;
    const from = x.ctrl;
    this.players[from].slots[x.slot] = 0;
    x.ctrl = p;
    x.slot = slot;
    x.since = this.turn;
    x.attacks = 0;
    this.players[p].slots[slot] = r;
    if (temp) x.returnTo = from;
    else x.returnTo = -1;
    if (this.logs) this.note('effect', `${this.names[p]} takes control of ${x.def.name}.`, r);
  }

  worth(r: Ref): number {
    if (isHero(r)) return 0;
    const x = this.insts[r];
    if (x.zone !== 'board') return x.def.cost + (x.def.aiValue ?? 0) * 0.5;
    let kw = 0;
    for (let k = this.kws(r) & ~KW.fleeting; k; k &= k - 1) kw++;
    return this.atk(r) + this.hp(r) + kw * 0.7 + (x.silenced ? 0 : (x.def.aiValue ?? 0));
  }

  /** Stand-in decision for choices made outside a player's own turn, and for copied spells. */
  autoPick(options: Ref[], intent: Intent, p: PlayerId): Ref {
    let best = options[0];
    let top = -Infinity;
    for (const r of options) {
      const mine = isHero(r) ? heroOwner(r) === p : this.insts[r].ctrl === p;
      const w = isHero(r) ? 3 : this.worth(r);
      const v = intent === 'harm' ? (mine ? -10 - w : w) : intent === 'fodder' ? -w : intent === 'help' ? (mine ? w : -10 - w) : w;
      if (v > top) {
        top = v;
        best = r;
      }
    }
    return best;
  }

  addCard(d: CardDef, p: PlayerId, to: 'hand' | 'deck', cost: number): Ref {
    const x = this.make(d, p, 'limbo');
    this.toZone(x.iid, to);
    x.costMod = cost;
    this.emit('create', p, x.iid, 1);
    return x.iid;
  }

  note(kind: LogEntry['kind'], text: string, src?: Ref, tgt?: Ref, n?: number, secret?: PlayerId) {
    this.logs!.push({ turn: this.turn, p: this.active, kind, text, src, tgt, n, secret });
  }

  exec(op: Op, c: Ctx) {
    if (op.op !== 'choose' && op.op !== 'if' && op.op !== 'modes' && op.op !== '_emit') this.effects++;
    execute(this, op, c);
  }
}

const NONE: Static[] = [];
const NO_GRANTS: CardDef[] = [];
const ATTACK_START: Op[] = [{ op: '_attackStart' }];
const STRIKE: Op[] = [{ op: '_strike' }];
const SPELL_START: Op[] = [{ op: '_spellStart' }];
const SPELL_END: Op[] = [{ op: '_spellEnd' }];

export function ctxFor(src: Ref, p: PlayerId): Ctx {
  return { src, p, t: [], named: {}, last: [], each: 0, defs: [], vars: {} };
}
export function cloneCtx(c: Ctx): Ctx {
  return { ...c, t: c.t.slice(), named: { ...c.named }, last: c.last.slice(), defs: c.defs.slice(), vars: { ...c.vars } };
}

import { execute } from './execute';
