import { Game, RULES } from './game';
import { card } from './registry';
import type { PlayerId, Ref } from './types';

export interface Side {
  hp?: number;
  /** Energy available right now. */
  energy?: number;
  hand?: string[];
  /** Up to six entries, slots 0-2 Frontline and 3-5 Backline. Empty string leaves a gap. */
  board?: string[];
  support?: string[];
  gy?: string[];
  deck?: string[];
}
export interface Scenario {
  me: Side;
  foe: Side;
  field?: string;
  seed?: number;
  log?: boolean;
  names?: [string, string];
  /** Creatures already in play may attack at once. Default true. */
  ready?: boolean;
}

/** Drops both players into an arbitrary position on player 0's turn. Used by the laboratory and the tests. */
export function scenario(s: Scenario): Game {
  const g = new Game();
  g.rng = (s.seed ?? 1) | 0;
  if (s.log) g.logs = [];
  if (s.names) g.names = s.names;
  g.turn = 9;
  g.active = 0;
  const sides: [Side, Side] = [s.me, s.foe];
  for (const p of [0, 1] as PlayerId[]) {
    const pl = g.players[p];
    const side = sides[p];
    pl.hp = side.hp ?? RULES.hp;
    pl.maxHp = Math.max(RULES.hp, pl.hp);
    pl.maxEnergy = pl.energy = Math.min(RULES.maxEnergy, side.energy ?? RULES.maxEnergy);
    pl.mulliganed = true;
    for (const id of side.deck ?? []) pl.deck.push(g.make(card(id), p, 'deck').iid);
    for (const id of side.hand ?? []) pl.hand.push(g.make(card(id), p, 'hand').iid);
    for (const id of side.gy ?? []) pl.gy.push(g.make(card(id), p, 'gy').iid);
    for (const id of side.support ?? []) pl.support.push(g.make(card(id), p, 'support').iid);
    (side.board ?? []).slice(0, 6).forEach((id, slot) => {
      if (!id) return;
      const x = g.make(card(id), p, 'board');
      x.slot = slot;
      x.since = s.ready === false ? g.turn : 0;
      pl.slots[slot] = x.iid;
    });
  }
  if (s.field) g.field = g.make(card(s.field), 0, 'field').iid;
  g.settle();
  return g;
}

/** First card with this id in the given places. Convenient for tests and lab scripts. */
export function find(g: Game, id: string, p: PlayerId, zone: 'hand' | 'board' | 'gy' | 'deck' | 'support' | 'banished' = 'board'): Ref {
  const pl = g.players[p];
  const list = zone === 'board' ? g.creatures(p) : pl[zone];
  return list.find((r) => g.i(r).def.id === id) ?? 0;
}
