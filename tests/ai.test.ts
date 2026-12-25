import { describe, expect, it } from 'vitest';
import '../src/cards';
import { AI, blind, fingerprint } from '../src/ai/ai';
import type { Difficulty } from '../src/ai/types';
import { listOf, parseDeck, problems, size, toJson, toText } from '../src/decks/deck';
import { PREMADE } from '../src/decks/premade';
import { Game } from '../src/engine/game';
import { Rng } from '../src/engine/rng';
import { scenario } from '../src/engine/scenario';
import { playMatch } from '../src/sim/match';

const seat = (k: number, difficulty: Difficulty) => ({ cards: listOf(PREMADE[k % PREMADE.length].cards), difficulty, personality: PREMADE[k % PREMADE.length].personality });

describe('preconstructed decks', () => {
  it('has at least 12, all legal, all different, all personalities used', () => {
    expect(PREMADE.length).toBeGreaterThanOrEqual(12);
    for (const d of PREMADE) expect(problems(d.cards), d.name).toEqual([]);
    expect(new Set(PREMADE.map((d) => d.id)).size).toBe(PREMADE.length);
    expect(new Set(PREMADE.map((d) => d.personality)).size).toBe(7);
  });
  it('covers every archetype', () => {
    expect(new Set(PREMADE.flatMap((d) => d.arch)).size).toBe(13);
  });
  it('round-trips through text and JSON', () => {
    for (const d of PREMADE) for (const f of [toText, toJson]) {
      const r = parseDeck(f(d));
      expect(r.errors).toEqual([]);
      expect(r.cards).toEqual(d.cards);
      expect(r.name).toBe(d.name);
      expect(size(r.cards)).toBe(30);
    }
  });
});

describe('AI', () => {
  for (const diff of ['casual', 'standard'] as Difficulty[]) {
    it(`${diff} finishes duels with only legal actions`, () => {
      for (let k = 0; k < PREMADE.length; k++) {
        const r = playMatch([seat(k, diff), seat(k + 5, diff)], 900 + k);
        expect(r.reason).not.toBe('step limit');
      }
    });
  }
  it('is deterministic for a seed', () => {
    const a = playMatch([seat(1, 'expert'), seat(3, 'standard')], 7);
    expect(playMatch([seat(1, 'expert'), seat(3, 'standard')], 7)).toEqual(a);
  });
  it('decides the same way whatever the hidden cards really are', () => {
    const mk = (hand: string[], trap: string[], deck: string[]) => scenario({
      me: { hand: ['arc-bolt', 'burrow-mouse', 'thornback-boar'], board: ['thornback-boar'], energy: 7 },
      foe: { hand, support: trap, deck, board: ['burrow-mouse', 'old-gatekeeper'] }, seed: 5, ready: true,
    } as never);
    const a = mk(['worldscar-dragon'], ['snarewire'], ['verdict', 'arc-bolt']);
    const b = mk(['skybreak'], ['pitfall'], ['molt', 'tin-pup']);
    for (const diff of ['standard', 'expert'] as Difficulty[]) for (let s = 1; s < 6; s++)
      expect(new AI(0, diff, 'balanced', s).decide(a)).toEqual(new AI(0, diff, 'balanced', s).decide(b));
  });
  it('blind copies carry no hidden definitions', () => {
    const g = Game.create({ decks: [listOf(PREMADE[0].cards), listOf(PREMADE[1].cards)], seed: 3, skipMulligan: true });
    const h = blind(g, 0, new Rng(1));
    for (const r of [...h.players[1].hand, ...h.players[1].deck]) expect(h.i(r).def.name).toBe('Hidden Card');
    expect(h.rng).not.toBe(g.rng);
    expect(fingerprint(h, 0)).toBe(fingerprint(g, 0));
  });
  it('takes a lethal attack', () => {
    const g = scenario({ me: { board: ['thornback-boar'], energy: 3 }, foe: { hp: 2 }, seed: 1, ready: true } as never);
    for (const diff of ['standard', 'expert'] as Difficulty[]) {
      const a = new AI(0, diff, 'defensive', 1).decide(g);
      expect(a.t).toBe('attack');
    }
  });
});
