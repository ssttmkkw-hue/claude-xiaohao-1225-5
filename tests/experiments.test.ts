import { describe, expect, it } from 'vitest';
import { EXPERIMENTS } from '../src/decks/experiments';
import { collectible, card } from '../src/engine/registry';
import { scenario } from '../src/engine/scenario';
import { EN, answer, end, find, ids, play } from './helpers';

const open = (name: string) => scenario({ ...EXPERIMENTS.find((e) => e.name === name)!.s, log: true });

describe('laboratory experiments', () => {
  it('only use real cards in places they fit', () => {
    const real = new Set(collectible().map((d) => d.id));
    for (const { s } of EXPERIMENTS) for (const side of [s.me, s.foe]) {
      for (const id of [...(side.hand ?? []), ...(side.deck ?? []), ...(side.gy ?? []), ...(side.support ?? []), ...(side.board ?? []).filter(Boolean)]) expect(real.has(id), id).toBe(true);
      for (const id of (side.board ?? []).filter(Boolean)) expect(card(id).type).toBe('creature');
      for (const id of side.support ?? []) expect(['artifact', 'trap']).toContain(card(id).type);
    }
  });
  it('steals a dragon, attacks with it and never gives it back', () => {
    const g = open('Thank you, we will keep it');
    play(g, 'borrowed-face');
    g.apply({ t: 'attack', i: find(g, 'worldscar-dragon', 0), tgt: EN });
    play(g, 'cull-the-weak', ['worldscar-dragon']);
    expect(g.players[1].hp).toBe(11);
    expect(ids(g, 1, 'gy')).toContain('worldscar-dragon');
  });
  it('hatches the egg at the end of the turn', () => {
    const g = open('The egg that hatches tonight');
    play(g, 'twilight-hourglass');
    play(g, 'clutch-egg');
    play(g, 'molt', ['thermal-drake']);
    end(g);
    expect(ids(g, 0)).not.toContain('clutch-egg');
    expect(g.creatures(0).length).toBe(3);
  });
  it('builds the Colossus', () => {
    const g = open('One very large Colossus');
    play(g, 'arc-cannon', [], { bolt: find(g, 'tin-pup', 0) });
    play(g, 'gestalt-prime');
    while (g.pending) g.apply({ t: 'pick', v: g.pending.options[0] ?? 0 });
    expect(g.creatures(0).length).toBe(1);
    expect(g.atk(g.creatures(0)[0])).toBeGreaterThanOrEqual(8);
  });
  it('lets a Stag evolve everyone twice', () => {
    const g = open('Everyone arrives twice');
    play(g, 'elder-grove-stag');
    let n = 0;
    while (g.pending && n++ < 20) g.apply({ t: 'pick', v: g.pending.options[0] ?? 0 });
    // Mouse 1 → 2 → 3 and Drake 3 → 4 → 5.
    expect(ids(g, 0).map((id) => card(id).cost).sort()).toEqual([3, 5, 6, 6]);
  });
  it('clears the table and keeps its own half', () => {
    const g = open('Clear the table, keep your seat');
    play(g, 'reset-the-table');
    play(g, 'crimson-tithe');
    play(g, 'second-dawn');
    play(g, 'tin-pup');
    expect(g.creatures(1).length).toBe(0);
    expect(g.creatures(0).length).toBeGreaterThanOrEqual(4);
  });
  it('chains six spells in one turn', () => {
    const g = open('One long sentence');
    play(g, 'borrowed-spark');
    play(g, 'arc-bolt', ['thornback-boar']);
    play(g, 'quick-study');
    play(g, 'encore');
    play(g, 'ruinous-thesis', [EN]);
    expect(g.players[1].hp).toBeLessThanOrEqual(9);
  });
  it('turns the formation around and blows up the engines', () => {
    const g = open('Which way is forward?');
    play(g, 'about-face');
    play(g, 'cull-the-weak', ['banshee-choir']);
    expect(ids(g, 1).sort()).toEqual(['old-gatekeeper', 'old-gatekeeper', 'patient-sentinel', 'warren-mother']);
  });
  it('pays for every step of the dance', () => {
    const g = open('Dancing lesson');
    play(g, 'maestro-of-small-steps', [], { slot: 2 });
    g.apply({ t: 'move', i: find(g, 'thornback-boar', 0), slot: 1 });
    expect(['thornback-boar', 'burrow-mouse'].map((id) => g.atk(find(g, id, 0)))).toEqual([4, 2]);
    g.apply({ t: 'move', i: find(g, 'maestro-of-small-steps', 0), slot: 5 });
    expect(g.atk(find(g, 'maestro-of-small-steps', 0))).toBe(4);
  });
  it('unseals the God', () => {
    const g = open('Four small Seals');
    play(g, 'cull-the-weak');
    if (g.pending) answer(g, ['seal-of-bone']);
    play(g, 'the-unsealed-god');
    expect([g.winner, g.winReason]).toEqual([0, expect.any(String)]);
  });
  it('changes the sky several times', () => {
    const g = open('Dress for the weather');
    play(g, 'deep-frost');
    play(g, 'rimeback-colossus');
    play(g, 'scorching-sun');
    expect(ids(g, 0)).toContain('rimeback-colossus');
    expect(ids(g, 0)).not.toContain('stormfront-drake');
  });
});
