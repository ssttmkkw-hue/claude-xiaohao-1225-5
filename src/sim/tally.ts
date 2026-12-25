import type { PlayerId } from '../engine/types';
import type { MatchResult } from './match';

export interface CardTally {
  /** Games in which the card was drawn, milled or otherwise reached. */
  seen: number;
  /** Games in which it was played or entered play at least once, and how many of those were won. */
  used: number;
  won: number;
  plays: number;
  /** Copies left in hand at the end. */
  stranded: number;
}
/** Results of one deck, from its own point of view. Tallies from parallel runs can be merged. */
export interface Tally {
  games: number;
  wins: number;
  draws: number;
  firstGames: number;
  firstWins: number;
  turns: number;
  lengths: number[];
  dealt: number;
  taken: number;
  idle: number;
  ownTurns: number;
  reasons: Record<string, number>;
  cards: Record<string, CardTally>;
}
export const emptyTally = (): Tally => ({
  games: 0, wins: 0, draws: 0, firstGames: 0, firstWins: 0, turns: 0, lengths: [], dealt: 0, taken: 0, idle: 0, ownTurns: 0, reasons: {}, cards: {},
});
const blank = (): CardTally => ({ seen: 0, used: 0, won: 0, plays: 0, stranded: 0 });

export function record(t: Tally, r: MatchResult, seat: PlayerId): Tally {
  const foe = (1 - seat) as PlayerId;
  const won = r.winner === seat;
  t.games++;
  if (won) t.wins++;
  if (r.winner === 'draw') t.draws++;
  if (r.first === seat) {
    t.firstGames++;
    if (won) t.firstWins++;
  }
  t.turns += r.turns;
  t.lengths.push(r.turns);
  t.dealt += r.dealt[seat];
  t.taken += r.dealt[foe];
  t.idle += r.idle[seat];
  t.ownTurns += r.ownTurns[seat];
  if (won) t.reasons[r.reason] = (t.reasons[r.reason] ?? 0) + 1;
  const at = (id: string) => (t.cards[id] ??= blank());
  for (const id of Object.keys(r.seen[seat])) at(id).seen++;
  for (const [id, n] of Object.entries(r.played[seat])) at(id).plays += n;
  for (const id of Object.keys(r.used[seat])) {
    const c = at(id);
    c.used++;
    if (won) c.won++;
  }
  for (const [id, n] of Object.entries(r.stranded[seat])) at(id).stranded += n;
  return t;
}

export function merge(a: Tally, b: Tally): Tally {
  for (const k of ['games', 'wins', 'draws', 'firstGames', 'firstWins', 'turns', 'dealt', 'taken', 'idle', 'ownTurns'] as const) a[k] += b[k];
  a.lengths.push(...b.lengths);
  for (const [k, n] of Object.entries(b.reasons)) a.reasons[k] = (a.reasons[k] ?? 0) + n;
  for (const [id, c] of Object.entries(b.cards)) {
    const x = (a.cards[id] ??= blank());
    for (const k of ['seen', 'used', 'won', 'plays', 'stranded'] as const) x[k] += c[k];
  }
  return a;
}
