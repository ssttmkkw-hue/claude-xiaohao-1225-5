import { AI } from '../ai/ai';
import type { Difficulty, Personality } from '../ai/types';
import { Game, RULES } from '../engine/game';
import { card } from '../engine/registry';
import { scenario, type Scenario } from '../engine/scenario';
import { heroRef, type Action, type LogEntry, type PlayerId, type Ref } from '../engine/types';
import { persist } from '../store/store';

export type SeatSetup = { kind: 'human' } | { kind: 'ai'; difficulty: Difficulty; personality: Personality } | { kind: 'idle' };
export interface MatchSetup {
  mode: 'duel' | 'lab' | 'watch';
  seed: number;
  names: [string, string];
  seats: [SeatSetup, SeatSetup];
  decks?: [string[], string[]];
  deckIds?: [string, string];
  first?: PlayerId;
  scenario?: Scenario;
}
/** Laboratory adjustments. They live in the same history as real actions, so undo and replay just work. */
export type Edit = { t: 'give'; p: PlayerId; id: string } | { t: 'refill' } | { t: 'wake' } | { t: 'drawOne' };
export type Step = Action | Edit;
function applyStep(g: Game, a: Step) {
  switch (a.t) {
    case 'give': g.addCard(card(a.id), a.p, 'hand', 0); break;
    case 'refill': g.players[g.active].energy = g.players[g.active].maxEnergy = RULES.maxEnergy; break;
    case 'drawOne': g.draw(g.active, 1); g.settle(); break;
    case 'wake':
      g.players[g.active].moved = false;
      for (const r of [...g.creatures(g.active), ...g.artifacts(g.active)]) Object.assign(g.i(r), { since: 0, attacks: 0, frozen: 0, usedActive: false });
      break;
    default: g.apply(a);
  }
}

export interface Fx {
  key: number;
  /** Health changes by character. */
  hits: Map<Ref, number>;
  /** Card the opponent just showed. */
  spot: Ref;
  attack: [Ref, Ref] | null;
}

const SAVE = 'deckwright.match';
const freshSeed = () => Math.floor(Math.random() * 2 ** 30) + 1;
export { freshSeed };

/** One duel on screen: the game, whoever sits at it, and enough history to undo, resume or replay. */
export class Match {
  g: Game;
  actions: Step[] = [];
  fx: Fx = { key: 0, hits: new Map(), spot: 0, attack: null };
  version = 0;
  onChange: () => void = () => {};
  private ai: (AI | null)[];
  private back: { g: Game; logs: LogEntry[]; n: number } | null = null;

  constructor(readonly setup: MatchSetup, actions: Step[] = []) {
    this.ai = setup.seats.map((s, p) => (s.kind === 'ai' ? new AI(p as PlayerId, s.difficulty, s.personality, setup.seed * 13 + p) : null));
    this.g = this.create();
    for (const a of actions) {
      applyStep(this.g, a);
      this.actions.push(a);
    }
  }
  private create(): Game {
    const s = this.setup;
    if (s.scenario) return scenario({ ...s.scenario, seed: s.seed, log: true, names: s.names });
    return Game.create({ decks: s.decks!, seed: s.seed, first: s.first, log: true, names: s.names });
  }
  static resume(): Match | null {
    const s = persist.read<{ setup: MatchSetup; actions: Step[] }>(SAVE);
    if (!s?.setup || !Array.isArray(s.actions)) return null;
    try {
      const m = new Match(s.setup, s.actions);
      return m.g.winner === null ? m : null;
    } catch {
      persist.write(SAVE, null);
      return null;
    }
  }
  static forget() {
    persist.write(SAVE, null);
  }

  get logs(): LogEntry[] {
    return this.g.logs ?? [];
  }
  seat(p: PlayerId): SeatSetup {
    return this.setup.seats[p];
  }
  /** Whether a person has to act now. */
  get humanTurn(): boolean {
    return this.g.winner === null && this.seat(this.g.actor()).kind === 'human';
  }

  act(a: Step) {
    const g = this.g;
    const me = g.actor();
    const before = new Map<Ref, number>([[heroRef(0), g.players[0].hp], [heroRef(1), g.players[1].hp]]);
    for (const p of [0, 1] as PlayerId[]) for (const r of g.creatures(p)) before.set(r, g.hp(r));
    const from = this.logs.length;
    if (!g.pending) this.back = this.seat(me).kind === 'human' ? { g: g.clone(), logs: this.logs.slice(), n: this.actions.length } : null;
    applyStep(g, a);
    this.actions.push(a);

    const hits = new Map<Ref, number>();
    for (const [r, hp] of before) {
      const now = r < 0 ? g.players[(-1 - r) as PlayerId].hp : g.i(r).zone === 'board' ? g.hp(r) : hp;
      if (now !== hp) hits.set(r, now - hp);
    }
    let spot = 0;
    for (const e of this.logs.slice(from)) {
      const shown = e.kind === 'trap' || (e.kind === 'play' && e.p !== undefined && this.seat(e.p).kind !== 'human');
      if (shown && e.src && e.src > 0 && !(e.kind === 'play' && g.i(e.src).def.type === 'trap')) spot = e.src;
    }
    this.fx = { key: this.fx.key + 1, hits, spot, attack: a.t === 'attack' ? [a.i, a.tgt] : null };
    if (this.setup.mode === 'duel') persist.write(SAVE, g.winner === null ? { setup: this.setup, actions: this.actions } : null);
    this.changed();
  }

  get canCancel(): boolean {
    return !!this.back && !!this.g.pending?.cancelable;
  }
  /** Takes back the current play while nothing hidden has been revealed. */
  cancel() {
    if (this.canCancel) this.restore();
  }
  private restore() {
    const b = this.back!;
    this.g = b.g;
    this.g.logs = b.logs;
    this.actions.length = b.n;
    this.back = null;
    this.fx = { key: this.fx.key + 1, hits: new Map(), spot: 0, attack: null };
    this.changed();
  }
  /** Laboratory only: rewinds to before the previous decision of a person. */
  undo() {
    const list = this.actions.slice();
    if (!list.length) return;
    list.pop();
    while (list.length) {
      const m = new Match(this.setup, list);
      if (m.humanTurn && !m.g.pending) break;
      list.pop();
    }
    this.replay(list);
  }
  replay(list: Step[]) {
    this.g = this.create();
    this.actions = [];
    for (const a of list) {
      applyStep(this.g, a);
      this.actions.push(a);
    }
    this.back = null;
    this.changed();
  }

  /** One decision of whichever computer player is up. */
  step() {
    const g = this.g;
    if (g.winner !== null || this.humanTurn) return;
    const p = g.actor();
    const ai = this.ai[p];
    if (ai) this.act(ai.decide(g));
    else if (g.pending) this.act(g.legal()[0]);
    else this.act(g.inMulligan() ? { t: 'mulligan', ids: [] } : { t: 'end' });
  }
  changed() {
    this.version++;
    this.onChange();
  }
}
