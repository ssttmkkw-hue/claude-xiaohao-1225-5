import { RULES } from '../engine/game';
import { card } from '../engine/registry';
import { Rng } from '../engine/rng';
import type { CardDef } from '../engine/types';
import { listOf } from './deck';

/** Replace what can't be played early. The same rule of thumb the AI uses. */
export function mulligan(hand: string[]): number[] {
  const cheap = hand.filter((id) => card(id).cost <= 3).length;
  return hand.map((id, k) => (card(id).cost >= 6 || (card(id).cost >= 4 && cheap < 3) ? k : -1)).filter((k) => k >= 0);
}

export interface Opening { hand: string[]; next: string[] }
export function sampleOpening(cards: Record<string, number>, rng: Rng, second = false, draws = 4): Opening {
  const deck = rng.shuffle(listOf(cards));
  const n = RULES.hand + (second ? 1 : 0);
  return { hand: deck.slice(0, n), next: deck.slice(n, n + draws) };
}

export interface Odds {
  runs: number;
  /** Share of openings with something to play on turns 1 to 5. */
  turn: number[];
  /** Share of energy spent over the first five turns. */
  spent: number;
  /** Openings with nothing to play before turn 3. */
  slow: number;
  /** Openings in which three or more cards cost 6 or more. */
  heavy: number;
  /** Chance to have drawn a card with this job by turn 4. */
  jobs: { name: string; p: number; n: number }[];
}

const JOBS: [string, (d: CardDef) => boolean][] = [
  ['Starter or search', (d) => d.roles.includes('starter') || d.roles.includes('search')],
  ['Card draw', (d) => d.roles.includes('draw')],
  ['Removal or disruption', (d) => d.roles.includes('removal') || d.roles.includes('disruption')],
  ['Build-around card', (d) => d.roles.includes('build-around')],
  ['Finisher', (d) => d.roles.includes('finisher')],
];

/** Plays thousands of solitary openings with a sensible mulligan. Draw effects and search are left out, so real hands are a little better. */
export function openings(cards: Record<string, number>, runs = 3000, seed = 7): Odds {
  const list = listOf(cards);
  const rng = new Rng(seed);
  const turn = [0, 0, 0, 0, 0];
  const jobs = JOBS.map(([name, is]) => ({ name, p: 0, n: list.filter((id) => is(card(id))).length, is }));
  let spent = 0;
  let slow = 0;
  let heavy = 0;
  for (let k = 0; k < runs; k++) {
    const deck = rng.shuffle(list.slice());
    const n = RULES.hand + (k & 1);
    const hand = deck.splice(0, n);
    const out = mulligan(hand);
    const fresh = deck.splice(0, out.length);
    out.forEach((i, j) => {
      const back = hand[i];
      if (fresh[j] === undefined) return;
      hand[i] = fresh[j];
      deck.push(back);
    });
    rng.shuffle(deck);
    if (hand.filter((id) => card(id).cost >= 6).length >= 3) heavy++;
    const seen = new Set(hand);
    let early = false;
    for (let t = 1; t <= 5; t++) {
      if ((t > 1 || k & 1) && deck.length) {
        const c = deck.pop()!;
        hand.push(c);
        if (t <= 4) seen.add(c);
      }
      let energy = t;
      let any = false;
      hand.sort((a, b) => card(b).cost - card(a).cost);
      for (let j = 0; j < hand.length; j++) {
        const c = card(hand[j]).cost;
        if (c > energy) continue;
        energy -= c;
        any = true;
        hand.splice(j--, 1);
      }
      if (any) turn[t - 1]++;
      if (any && t < 3) early = true;
      spent += t - energy;
    }
    if (!early) slow++;
    for (const j of jobs) if ([...seen].some((id) => j.is(card(id)))) j.p++;
  }
  return {
    runs, turn: turn.map((v) => v / runs), spent: spent / (15 * runs), slow: slow / runs, heavy: heavy / runs,
    jobs: jobs.filter((j) => j.n).map(({ name, p, n }) => ({ name, n, p: p / runs })),
  };
}

/** Chance to have drawn at least one of `copies` cards after seeing `seen` of 30. */
export function chance(copies: number, seen: number, deck: number = RULES.deck): number {
  let miss = 1;
  for (let k = 0; k < seen; k++) miss *= Math.max(0, deck - copies - k) / (deck - k);
  return 1 - miss;
}
