import { Game, other } from '../engine/game';
import { collectible, register } from '../engine/registry';
import { Rng } from '../engine/rng';
import { KW, isHero, type Action, type CardDef, type Inst, type PlayerId, type Ref } from '../engine/types';
import { spell, trap, T } from '../cards/dsl';
import { evaluate, profile, type Profile } from './evaluate';
import { PERSONALITIES, type Difficulty, type Personality, type Weights } from './types';

/** Stand-ins for cards the AI is not allowed to know. */
const HIDDEN = register({ ...spell('Hidden Card', 3, '', [], T), arch: 'neutral', token: true });
const HIDDEN_TRAP = register({ ...trap('Hidden Trap', 2, '', { on: 'roll', cond: () => false, do: [] }, T), arch: 'neutral', token: true });

interface Tuning {
  width: number;
  depth: number;
  /** Finalists whose plans are played out against an imagined enemy turn. */
  finalists: number;
  /** Guesses at the enemy's hidden cards to test each finalist in. */
  worlds: number;
  picks: number;
}
const TUNING: Record<Difficulty, Tuning> = {
  casual: { width: 1, depth: 1, finalists: 0, worlds: 0, picks: 5 },
  standard: { width: 2, depth: 5, finalists: 0, worlds: 0, picks: 7 },
  expert: { width: 8, depth: 12, finalists: 8, worlds: 5, picks: 10 },
};

interface Node {
  g: Game;
  path: Action[];
  /** Fingerprint of the position before each action of the path. */
  marks: number[];
  score: number;
  /** Score plus what the rest of the turn still promises. Only used to decide which lines to look at further. */
  rank?: number;
}

/**
 * Removes everything `me` could not know: the order of its own deck, the enemy hand and deck,
 * face-down cards and future dice. The search only ever sees this copy.
 */
export function blind(g: Game, me: PlayerId, rng: Rng): Game {
  const h = g.clone();
  h.rng = rng.int(2 ** 31);
  rng.shuffle(h.players[me].deck);
  const foe = h.players[other(me)];
  for (const r of foe.hand) mask(h.i(r), HIDDEN);
  for (const r of foe.deck) mask(h.i(r), HIDDEN);
  for (const r of foe.support) if (h.i(r).def.type === 'trap') mask(h.i(r), HIDDEN_TRAP);
  return h;
}
function mask(x: Inst, d: CardDef) {
  x.def = d;
  x.costMod = x.tCost = 0;
  x.costSet = -1;
}

let index: Map<CardDef, number> | null = null;
const numberOf = (d: CardDef) => {
  if (!index) index = new Map();
  let n = index.get(d);
  if (n === undefined) index.set(d, (n = index.size + 1));
  return n;
};
/** Fingerprint of everything visible to `me`. Equal positions reached in a different order match. */
export function fingerprint(g: Game, me: PlayerId): number {
  let a = 17;
  let b = 31;
  const add = (n: number) => {
    a = Math.imul(a ^ n, 0x01000193);
    b = Math.imul(b ^ (n + 0x9e37), 0x85ebca6b) ^ (b >>> 13);
  };
  for (const p of [0, 1] as PlayerId[]) {
    const pl = g.players[p];
    add(pl.hp); add(pl.energy); add(pl.stored); add(pl.hand.length); add(pl.deck.length); add(pl.gy.length); add(pl.spells); add(pl.cards); add(pl.moved * 32 + pl.bodies * 2 + (pl.truce ? 1 : 0));
    for (const r of pl.slots) {
      if (!r) {
        add(0);
        continue;
      }
      const x = g.i(r);
      add(numberOf(x.def)); add(g.atk(r) * 64 + g.hp(r)); add(g.kws(r)); add(x.attacks * 4 + (x.usedActive ? 2 : 0) + (x.since >= g.turn ? 1 : 0)); add(x.frozen); add(x.counters); add(x.grants.length);
    }
    for (const r of pl.support) {
      const x = g.i(r);
      add(x.def.type === 'trap' && p !== me ? 7 : numberOf(x.def)); add(x.counters * 2 + (x.usedActive ? 1 : 0));
    }
    if (p === me) {
      let sum = 0;
      for (const r of pl.hand) sum += Math.imul(numberOf(g.i(r).def) + 7, 0x9e3779b1) ^ (g.cost(r) * 977);
      add(sum);
    }
  }
  add(g.field ? numberOf(g.i(g.field).def) : 0);
  add(g.turn);
  if (g.pending) for (const o of g.pending.options) add(o);
  return (a >>> 0) * 4096 + ((b >>> 0) & 4095);
}

export class AI {
  readonly w: Weights;
  private rng: Rng;
  private prof: Profile | null = null;
  private plan: { mark: number; a: Action }[] = [];
  constructor(readonly me: PlayerId, readonly difficulty: Difficulty, readonly personality: Personality, seed = 1, tweak: Partial<Weights> = {}) {
    this.w = { ...PERSONALITIES[personality].w, ...tweak };
    this.rng = new Rng(seed ^ 0x5bd1e995);
  }

  /** The next action for the current state. Call again after applying it. */
  decide(g: Game): Action {
    if (g.actor() !== this.me) throw new Error('Not this player\'s decision.');
    this.prof ??= profile(g.insts.slice(1).filter((x) => x.owner === this.me && !x.isToken).map((x) => x.def));
    if (g.inMulligan()) return this.mulligan(g);
    const legal = g.legal();
    if (legal.length === 1) return legal[0];
    // Follow the plan while reality matches what was foreseen.
    const next = this.plan[0];
    if (next && next.mark === fingerprint(g, this.me) && legal.some((a) => same(a, next.a))) {
      this.plan.shift();
      return next.a;
    }
    this.plan = [];
    const path = this.search(g);
    this.plan = path.slice(1);
    return path[0]?.a ?? { t: 'end' };
  }

  private mulligan(g: Game): Action {
    const hand = g.players[this.me].hand;
    if (this.difficulty === 'casual') return { t: 'mulligan', ids: hand.filter((r) => g.i(r).def.cost >= 7) };
    const early = hand.filter((r) => g.i(r).def.cost <= 3).length;
    const out: Ref[] = [];
    const kept = new Map<string, number>();
    for (const r of hand) {
      const d = g.i(r).def;
      const n = (kept.get(d.id) ?? 0) + 1;
      kept.set(d.id, n);
      const starter = d.roles.includes('starter') || d.roles.includes('search') || d.roles.includes('ramp');
      if (d.cost >= 6 || (d.cost >= 4 && early < 3) || (d.aiWhen && d.cost >= 3) || (n > 2 && !starter) || (d.type === 'spell' && d.sub === 'Ritual' && n > 1)) out.push(r);
    }
    return { t: 'mulligan', ids: out };
  }

  /** Rough worth of the cards that could still be cast with the energy left. Rewards ramp, discounts and refunds. */
  private promise(g: Game): number {
    const pl = g.players[this.me];
    if (g.winner !== null || g.active !== this.me || !this.w.plan) return 0;
    let left = pl.energy;
    let sum = 0;
    const list = pl.hand.map((r) => [g.cost(r), Math.max(1, g.i(r).isToken ? 1 : g.i(r).def.cost)]).sort((a, b) => b[1] - b[0] - (a[1] - a[0]) || b[1] - a[1]);
    for (const [cost, worth] of list) {
      if (cost > left) continue;
      left -= cost;
      sum += worth;
    }
    return sum * this.w.plan;
  }

  private score(g: Game): number {
    return evaluate(g, this.me, this.w, this.prof!);
  }

  /** Positions reachable with one action, with every follow-up choice already made well. */
  private expand(n: Node, tune: Tuning): Node[] {
    const out: Node[] = [];
    const g = n.g;
    const mark = fingerprint(g, this.me);
    for (const a of this.candidates(g, tune.picks)) {
      if (a.t === 'end') continue;
      const h = g.clone().apply(a);
      const child: Node = { g: h, path: [...n.path, a], marks: [...n.marks, mark], score: 0 };
      this.resolve(child, tune, tune.picks, out);
    }
    return out;
  }
  private resolve(n: Node, tune: Tuning, limit: number, out: Node[]) {
    if (!n.g.pending || n.g.winner !== null) {
      n.score = this.score(n.g);
      n.rank = n.score + this.promise(n.g);
      out.push(n);
      return;
    }
    const mark = fingerprint(n.g, this.me);
    const local: Node[] = [];
    for (const a of this.candidates(n.g, limit)) {
      const h = n.g.clone().apply(a);
      this.resolve({ g: h, path: [...n.path, a], marks: [...n.marks, mark], score: 0 }, tune, Math.max(2, limit - 3), local);
    }
    local.sort((a, b) => b.rank! - a.rank!);
    out.push(...local.slice(0, tune.width > 2 ? 2 : 1));
  }

  /** Legal actions minus obvious nonsense, with long choice lists trimmed to the promising ones. */
  private candidates(g: Game, limit: number): Action[] {
    const legal = g.legal();
    if (g.pending) {
      const pd = g.pending;
      if (pd.kind !== 'cards' || legal.length <= limit) return legal;
      const rank = (a: Action) => {
        const v = (a as { v: number }).v;
        if (v === 0) return 1e9;
        if (isHero(v)) return 1e8;
        const mine = g.i(v).ctrl === this.me;
        const w = g.worth(v);
        if (pd.intent === 'harm') return mine ? -w : w;
        return pd.intent === 'fodder' ? -w : w;
      };
      return legal.sort((a, b) => rank(b) - rank(a)).slice(0, limit);
    }
    const foe = other(this.me);
    const hp = g.players[foe].hp;
    return legal.filter((a) => {
      if (a.t === 'play') {
        const d = g.i(a.i).def;
        if (d.aiWhen && !d.aiWhen(g, this.me)) return false;
        // Reach and engines go behind, plain fighters go in front, unless there is no room.
        if (d.type === 'creature' && a.slot !== undefined && this.difficulty !== 'expert') {
          const wantBack = a.slot >= 3;
          const fits = !(d.kw & KW.guard) && ((d.kw & KW.reach) !== 0 || (d.aiValue ?? 0) >= 1.5 || d.atk === 0);
          if (wantBack !== fits && g.freeSlot(this.me, fits ? 1 : 0) >= 0) return false;
        }
        return true;
      }
      if (a.t === 'attack') {
        if (isHero(a.tgt)) return true;
        const mine = g.atk(a.i);
        const theirs = g.i(a.tgt);
        // Pointless pokes: no kill, and the attacker dies.
        return mine >= g.hp(a.tgt) || g.has(a.i, KW.venom) || g.atk(a.tgt) < g.hp(a.i) || g.has(a.tgt, KW.shield) || theirs.def.atk === 0 || hp <= 8;
      }
      if (a.t === 'move') return this.difficulty !== 'casual';
      return true;
    });
  }

  private search(g: Game): { mark: number; a: Action }[] {
    const tune = TUNING[this.difficulty];
    const root: Node = { g: blind(g, this.me, this.rng), path: [], marks: [], score: 0 };
    const steps = (n: Node) => n.path.map((a, k) => ({ a, mark: n.marks[k] }));
    if (root.g.pending) {
      const out: Node[] = [];
      this.resolve(root, tune, tune.picks + 3, out);
      out.sort((a, b) => b.score - a.score);
      // A choice with random consequences still has to be answered, even if every option looks bad.
      return out.length ? steps(this.pick(out)) : [{ a: g.legal()[0], mark: 0 }];
    }
    root.score = this.score(root.g);
    if (this.difficulty === 'casual') return steps(this.casual(root, tune));

    let beam = [root];
    const all: Node[] = [root];
    const seen = new Set<number>([fingerprint(root.g, this.me)]);
    for (let d = 0; d < tune.depth && beam.length; d++) {
      const kids: Node[] = [];
      for (const n of beam) {
        for (const c of this.expand(n, tune)) {
          if (c.g.winner === this.me) return steps(c);
          if (c.g.winner !== null || c.g.active !== this.me) {
            all.push(c);
            continue;
          }
          const f = fingerprint(c.g, this.me);
          if (seen.has(f)) continue;
          seen.add(f);
          kids.push(c);
        }
      }
      kids.sort((a, b) => b.rank! - a.rank!);
      beam = this.diverse(kids, tune.width);
      all.push(...beam);
    }
    all.sort((a, b) => b.score - a.score);
    let best = this.pick(all);
    if (tune.finalists) {
      const top = all.slice(0, tune.finalists);
      if (!top.includes(root)) top.push(root);
      this.foresee(root.g, top, tune.worlds);
      top.sort((a, b) => b.score - a.score);
      best = this.pick(top);
    }
    return steps(best);
  }

  /** Keeps the beam from filling up with near-identical lines that start the same way. */
  private diverse(kids: Node[], width: number): Node[] {
    if (kids.length <= width) return kids;
    const out: Node[] = [];
    const first = new Map<string, number>();
    for (const k of kids) {
      const key = JSON.stringify(k.path[0]);
      const n = first.get(key) ?? 0;
      if (n >= Math.max(1, width - 2)) continue;
      first.set(key, n + 1);
      out.push(k);
      if (out.length >= width) break;
    }
    return out;
  }

  private pick(sorted: Node[]): Node {
    if (!this.w.noise || sorted.length < 2 || sorted[0].score > 5e5) return sorted[0];
    let best = sorted[0];
    let top = -Infinity;
    for (const n of sorted.slice(0, 6)) {
      const v = n.score + this.rng.next() * this.w.noise;
      if (v > top) {
        top = v;
        best = n;
      }
    }
    return best;
  }

  private casual(root: Node, tune: Tuning): Node {
    const kids = this.expand(root, tune).filter((k) => k.g.winner === null || k.g.winner === this.me);
    let best = root;
    let top = root.score + 0.6;
    for (const k of kids) {
      const v = k.score + (this.rng.next() - 0.5) * 5;
      if (v > top) {
        top = v;
        best = k;
      }
    }
    return best;
  }

  /**
   * Fills everything hidden with plausible guesses. Enemy cards are drawn from the whole collection,
   * leaning toward the families the enemy has shown so far, just as a person would guess.
   */
  private imagine(root: Game, rng: Rng): Game {
    const h = root.clone();
    const foe = other(this.me);
    const shown = new Set<string>();
    for (let k = 1; k < h.insts.length; k++) {
      const x = h.i(k);
      if (x.owner === foe && !x.isToken && x.def !== HIDDEN && x.def !== HIDDEN_TRAP) shown.add(x.def.arch);
    }
    const all = collectible();
    const near = all.filter((d) => shown.has(d.arch));
    const draw = (is: (d: CardDef) => boolean) => {
      const from = near.length && rng.next() < 0.75 ? near : all;
      for (let k = 0; k < 12; k++) {
        const d = from[rng.int(from.length)];
        if (is(d)) return d;
      }
      const rest = all.filter(is);
      return rest[rng.int(rest.length)];
    };
    const pl = h.players[foe];
    for (const r of [...pl.hand, ...pl.deck]) if (h.i(r).def === HIDDEN) h.i(r).def = draw((d) => !d.roles.includes('alt win'));
    for (const r of pl.support) if (h.i(r).def === HIDDEN_TRAP) h.i(r).def = draw((d) => d.type === 'trap');
    h.rng = rng.int(2 ** 31);
    return h;
  }

  /** Plays out the rest of a turn one good-looking action at a time. Used for the imagined enemy. */
  private rush(g: Game): Game {
    let h = g;
    this.prof ??= profile([]);
    for (let step = 0; step < 14 && h.winner === null && h.actor() === this.me; step++) {
      let top = h.pending ? -Infinity : this.score(h) + 0.1;
      let next: Game | null = null;
      for (const a of this.candidates(h, 4)) {
        if (a.t === 'end' || a.t === 'move') continue;
        const c = h.clone().apply(a);
        const s = this.score(c);
        if (s > top) {
          top = s;
          next = c;
        }
      }
      if (!next) break;
      h = next;
    }
    return h;
  }

  /** Expert finish: play each finalist through the same imagined worlds, including the enemy's next turn. */
  private foresee(root: Game, top: Node[], worlds: number) {
    const foe = new AI(other(this.me), 'standard', 'balanced', 1);
    const sums = top.map(() => 0);
    for (let k = 0; k < worlds; k++) {
      const world = this.imagine(root, this.rng);
      top.forEach((n, j) => {
        let h = world.clone();
        try {
          for (const a of n.path) if (h.winner === null) h.apply(a);
        } catch {
          // A sprung trap made the rest of the plan impossible. Judge what is left.
        }
        if (h.winner === null && !h.pending && h.active === this.me) h.apply({ t: 'end' });
        if (h.winner === null) h = foe.rush(h);
        sums[j] += Math.max(-400, Math.min(400, this.score(h)));
      });
    }
    top.forEach((n, j) => {
      if (n.g.winner === null) n.score = 0.25 * Math.max(-400, Math.min(400, n.score)) + (0.75 * sums[j]) / worlds;
    });
  }
}

const same = (a: Action, b: Action) => JSON.stringify(a) === JSON.stringify(b) || (a.t === b.t && a.t === 'play' && b.t === 'play' && a.i === b.i && a.bolt === b.bolt);

