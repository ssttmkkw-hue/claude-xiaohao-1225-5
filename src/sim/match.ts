import { AI } from '../ai/ai';
import type { Difficulty, Personality, Weights } from '../ai/types';
import { Game } from '../engine/game';
import type { PlayerId } from '../engine/types';

export interface Seat {
  cards: string[];
  difficulty: Difficulty;
  personality: Personality;
  /** Weight experiments for tuning runs. */
  tweak?: Partial<Weights>;
}
export interface MatchResult {
  winner: PlayerId | 'draw';
  reason: string;
  turns: number;
  first: PlayerId;
  /** Damage dealt to the enemy hero by cards. */
  dealt: [number, number];
  /** Card id → times played, per seat. */
  played: [Record<string, number>, Record<string, number>];
  /** Card id → copies that were played or reached the table some other way, such as evolving or rising from a graveyard. */
  used: [Record<string, number>, Record<string, number>];
  /** Card id → times left in hand when the duel ended. */
  stranded: [Record<string, number>, Record<string, number>];
  /** Turns on which the seat could play nothing at all. */
  idle: [number, number];
  ownTurns: [number, number];
  seen: [Record<string, number>, Record<string, number>];
}

const bump = (m: Record<string, number>, id: string, n = 1) => (m[id] = (m[id] ?? 0) + n);

/** One complete duel between two AIs. Same seed, same duel. */
export function playMatch(seats: [Seat, Seat], seed: number, first?: PlayerId): MatchResult {
  const g = Game.create({ decks: [seats[0].cards, seats[1].cards], seed, first });
  const ai = seats.map((s, p) => new AI(p as PlayerId, s.difficulty, s.personality, seed * 31 + p, s.tweak)) as [AI, AI];
  const r: MatchResult = {
    winner: 'draw', reason: '', turns: 0, first: g.first, dealt: [0, 0], played: [{}, {}], used: [{}, {}], stranded: [{}, {}], idle: [0, 0], ownTurns: [0, 0], seen: [{}, {}],
  };
  // Remembered by the name the card had on arrival, since cards may change shape later.
  const used = new Map<number, string>();
  let turn = 0;
  let acted = true;
  for (let steps = 0; g.winner === null && steps < 4000; steps++) {
    const p = g.actor();
    if (g.turn !== turn) {
      if (!acted) r.idle[1 - g.active]++;
      turn = g.turn;
      acted = false;
      r.ownTurns[g.active]++;
    }
    const a = ai[p].decide(g);
    if (a.t === 'play') {
      bump(r.played[p], g.i(a.i).def.id);
      if (!used.has(a.i)) used.set(a.i, g.i(a.i).def.id);
      acted = true;
    } else if (a.t === 'use') acted = true;
    g.apply(a);
    for (const pl of g.players) for (const i of pl.slots) if (i && !used.has(i)) used.set(i, g.i(i).def.id);
  }
  r.winner = g.winner ?? 'draw';
  r.reason = g.winReason || 'step limit';
  r.turns = g.turn;
  r.dealt = [g.players[0].dealt, g.players[1].dealt];
  for (const p of [0, 1] as PlayerId[]) {
    for (const [i, id] of used) if (g.i(i).owner === p && !g.i(i).isToken) bump(r.used[p], id);
    for (const i of g.players[p].hand) bump(r.stranded[p], g.i(i).def.id);
    for (let k = 1; k < g.insts.length; k++) {
      const x = g.i(k);
      if (x.owner === p && x.zone !== 'deck' && !x.isToken) bump(r.seen[p], used.get(k) ?? x.def.id);
    }
  }
  return r;
}
