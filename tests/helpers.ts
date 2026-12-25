import '../src/cards';
import { scenario, find, type Scenario, type Side } from '../src/engine/scenario';
import type { Game } from '../src/engine/game';
import type { PlayerId, Ref } from '../src/engine/types';

export { find };
export const FILL = Array(10).fill('burrow-mouse');
export function duel(me: Side, foe: Side = {}, more: Partial<Scenario> = {}): Game {
  return scenario({ me: { deck: FILL, ...me }, foe: { deck: FILL, ...foe }, log: true, ...more });
}
export const EN = -2;
export const ME = -1;

/** Plays a card from hand by id, answering choices with the given card ids (or refs, or 'done'). */
export function play(g: Game, id: string, picks: (string | number)[] = [], o: { slot?: number; bolt?: Ref; from?: 'hand' | 'gy' } = {}) {
  const p = g.active;
  const r = find(g, id, p, o.from ?? 'hand');
  if (!r) throw new Error(`${id} is not in ${o.from ?? 'hand'}`);
  g.apply({ t: 'play', i: r, slot: o.slot, bolt: o.bolt });
  answer(g, picks);
  return r;
}
export function use(g: Game, id: string, picks: (string | number)[] = []) {
  const p = g.active;
  const r = find(g, id, p, 'support') || find(g, id, p, 'board');
  g.apply({ t: 'use', i: r });
  answer(g, picks);
  return r;
}
export function answer(g: Game, picks: (string | number)[]) {
  for (const x of picks) {
    if (!g.pending) throw new Error(`No choice pending for "${x}"`);
    if (x === 'done') g.apply({ t: 'pick', v: 0 });
    else if (typeof x === 'number') g.apply({ t: 'pick', v: x });
    else if (g.pending.kind !== 'cards') {
      const k = g.pending.options.find((o) => g.pending!.labels[o] === x);
      if (k === undefined) throw new Error(`"${x}" not offered: ${g.pending.labels}`);
      g.apply({ t: 'pick', v: k });
    } else {
      const v = g.pending.options.find((o) => o > 0 && g.i(o).def.id === x);
      if (!v) throw new Error(`"${x}" not offered: ${g.pending.options.map((o) => g.name(o))}`);
      g.apply({ t: 'pick', v });
    }
  }
}
export const end = (g: Game) => g.apply({ t: 'end' });
export const ids = (g: Game, p: PlayerId, zone: 'hand' | 'board' | 'gy' | 'deck' | 'support' | 'banished' = 'board') =>
  (zone === 'board' ? g.creatures(p) : g.players[p][zone]).map((r) => g.i(r).def.id);
export const stats = (g: Game, r: Ref) => `${g.atk(r)}/${g.hp(r)}`;
