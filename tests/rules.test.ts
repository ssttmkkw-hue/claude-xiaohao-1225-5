import { describe, expect, it } from 'vitest';
import { Game } from '../src/engine/game';
import { KW } from '../src/engine/types';
import { EN, duel, end, find, ids, play, stats } from './helpers';

const deck = Array(30).fill('burrow-mouse');

describe('setup and turns', () => {
  it('deals 5 and 6 cards, then starts after both mulligans', () => {
    const g = Game.create({ decks: [deck, deck], seed: 5, first: 0 });
    expect([g.players[0].hand.length, g.players[1].hand.length]).toEqual([5, 6]);
    expect(g.actor()).toBe(0);
    g.apply({ t: 'mulligan', ids: g.players[0].hand.slice(0, 2) });
    expect(g.actor()).toBe(1);
    g.apply({ t: 'mulligan', ids: [] });
    expect(g.turn).toBe(1);
    expect(g.active).toBe(0);
    // The first player skips the first draw. The second gets a sixth card and one extra energy.
    expect(g.players[0].hand.length).toBe(5);
    expect(g.players[0].energy).toBe(1);
    g.apply({ t: 'end' });
    expect(g.players[1].hand.length).toBe(7);
    expect(g.players[1].energy).toBe(2);
    expect(g.players[1].maxEnergy).toBe(1);
  });
  it('raises energy by one per own turn, capped at 10', () => {
    const g = Game.create({ decks: [deck, deck], seed: 5, first: 0, skipMulligan: true });
    end(g); end(g);
    expect(g.players[0].energy).toBe(2);
    for (let k = 0; k < 30; k++) { g.players[0].hp = g.players[1].hp = 25; end(g); }
    expect(g.players[0].maxEnergy).toBe(10);
  });
  it('replays identically from the same seed', () => {
    const run = () => {
      const g = Game.create({ decks: [deck, deck], seed: 99, skipMulligan: true, log: true });
      for (let k = 0; k < 40 && g.winner === null; k++) {
        const a = g.legal();
        g.apply(a[(k * 7) % a.length]);
      }
      return g.logs!.map((l) => l.text).join('|');
    };
    expect(run()).toBe(run());
  });
  it('cloning is independent', () => {
    const g = duel({ hand: ['skybreak'] });
    const h = g.clone();
    play(h, 'skybreak', [EN]);
    expect(h.players[1].hp).toBe(20);
    expect(g.players[1].hp).toBe(25);
    expect(g.players[0].hand.length).toBe(1);
  });
  it('deals growing damage when the deck is empty', () => {
    const g = duel({}, { deck: [] });
    end(g);
    expect(g.players[1].hp).toBe(24);
    end(g); end(g);
    expect(g.players[1].hp).toBe(22);
  });
  it('sends cards drawn over the hand limit to the graveyard', () => {
    const g = duel({}, { hand: Array(10).fill('ember') });
    end(g);
    expect(ids(g, 1, 'gy')).toEqual(['burrow-mouse']);
  });
});

describe('combat and rows', () => {
  it('trades damage simultaneously', () => {
    const g = duel({ board: ['thornback-boar'] }, { board: ['pack-howler'] });
    g.apply({ t: 'attack', i: find(g, 'thornback-boar', 0), tgt: find(g, 'pack-howler', 1) });
    expect(ids(g, 1)).toEqual([]);
    expect(stats(g, find(g, 'thornback-boar', 0))).toBe('3/1');
  });
  it('new creatures wait a turn unless they have Swift', () => {
    const g = duel({ hand: ['pack-howler', 'sunflare-phoenix'] });
    play(g, 'pack-howler');
    play(g, 'sunflare-phoenix');
    expect(g.canAttack(find(g, 'pack-howler', 0))).toBe(false);
    expect(g.canAttack(find(g, 'sunflare-phoenix', 0))).toBe(true);
  });
  it('Backline creatures cannot attack without Reach, and are safe behind a Frontline', () => {
    const g = duel({ board: ['pack-howler', '', '', 'pack-howler', 'arc-cannon'] }, { board: ['mouse', '', '', 'warren-mother'] });
    const [front, back, cannon] = [g.players[0].slots[0], g.players[0].slots[3], g.players[0].slots[4]];
    expect([g.canAttack(front), g.canAttack(back), g.canAttack(cannon)]).toEqual([true, false, true]);
    expect(g.attackTargets(front)).toEqual([find(g, 'mouse', 1), EN]);
    g.apply({ t: 'attack', i: front, tgt: find(g, 'mouse', 1) });
    expect(g.attackTargets(cannon)).toEqual([find(g, 'warren-mother', 1), EN]);
  });
  it('Guard must be attacked first', () => {
    const g = duel({ board: ['pack-howler'] }, { board: ['mouse', 'den-wolf'] });
    expect(g.attackTargets(find(g, 'pack-howler', 0))).toEqual([find(g, 'den-wolf', 1)]);
  });
  it('allows one move per turn, swapping when occupied', () => {
    const g = duel({ board: ['pack-howler', '', '', 'mouse'] });
    g.apply({ t: 'move', i: g.players[0].slots[3], slot: 0 });
    expect(g.i(g.players[0].slots[0]).def.id).toBe('mouse');
    expect(g.i(g.players[0].slots[3]).def.id).toBe('pack-howler');
    expect(() => g.apply({ t: 'move', i: g.players[0].slots[0], slot: 1 })).toThrow();
  });
  it('Shield absorbs one hit, Overrun spills over, Drain heals', () => {
    const g = duel({ board: ['worldscar-dragon', 'pack-howler'], hp: 10 }, { board: ['mouse', 'bulwark-plating'] });
    const plate = find(g, 'bulwark-plating', 1);
    g.apply({ t: 'attack', i: find(g, 'pack-howler', 0), tgt: plate });
    expect(stats(g, plate)).toBe('0/3');
    expect(g.has(plate, KW.shield)).toBe(false);
    g.apply({ t: 'attack', i: find(g, 'worldscar-dragon', 0), tgt: plate });
    expect(g.players[1].hp).toBe(21);
    const h = duel({ board: ['sanguine-duelist'], hp: 10 });
    h.apply({ t: 'attack', i: find(h, 'sanguine-duelist', 0), tgt: EN });
    expect([h.players[0].hp, h.players[1].hp]).toEqual([14, 21]);
  });
  it('Frozen creatures miss exactly one turn', () => {
    const g = duel({ board: ['pack-howler'] }, { support: ['snarewire'] });
    g.apply({ t: 'attack', i: find(g, 'pack-howler', 0), tgt: EN });
    expect(g.players[1].hp).toBe(25);
    end(g); end(g);
    expect(g.canAttack(find(g, 'pack-howler', 0))).toBe(false);
    end(g); end(g);
    expect(g.canAttack(find(g, 'pack-howler', 0))).toBe(true);
  });
});

describe('play rules', () => {
  it('rejects unaffordable, targetless and out-of-turn plays with a reason', () => {
    const g = duel({ hand: ['skybreak', 'verdict'], energy: 4 }, { hand: ['ember'] });
    expect(g.whyNot(find(g, 'verdict', 0, 'hand'))).toBe('No legal target.');
    expect(g.whyNot(find(g, 'ember', 1, 'hand'))).toBe('Wait for your turn.');
    play(g, 'skybreak', [EN]);
    expect(g.whyNot(find(g, 'verdict', 0, 'hand'))).toBe('Needs 4 energy.');
  });
  it('Echo plays from the graveyard once, then banishes', () => {
    const g = duel({ gy: ['restless-bones'], energy: 5 });
    const r = play(g, 'restless-bones', [], { from: 'gy' });
    expect(g.players[0].energy).toBe(3);
    g.kill([r], false);
    g.run();
    expect(ids(g, 0, 'banished')).toEqual(['restless-bones']);
  });
  it('Bolt-On adds stats, keywords and abilities, and leaves the part in the graveyard', () => {
    const g = duel({ hand: ['arc-cannon', 'arc-cannon'], board: ['', '', '', 'static-dynamo'] });
    const d = find(g, 'static-dynamo', 0);
    play(g, 'arc-cannon', [], { bolt: d });
    play(g, 'arc-cannon', [], { bolt: d });
    expect(stats(g, d)).toBe('4/6');
    g.apply({ t: 'attack', i: d, tgt: EN });
    expect(g.players[1].hp).toBe(25 - 4 - 2);
    expect(ids(g, 0, 'gy')).toEqual(['arc-cannon', 'arc-cannon']);
  });
  it('only one Trap answers each event, on the opponent\'s turn only', () => {
    const g = duel({ board: ['pack-howler'], support: ['snarewire'] }, { support: ['snarewire', 'ambush-den'] });
    g.apply({ t: 'attack', i: find(g, 'pack-howler', 0), tgt: EN });
    expect(ids(g, 1, 'support')).toEqual(['ambush-den']);
    expect(ids(g, 0, 'support')).toEqual(['snarewire']);
  });
  it('limits support cards to five', () => {
    const g = duel({ hand: ['loaded-dice'], support: Array(5).fill('loaded-dice') });
    expect(g.whyNot(find(g, 'loaded-dice', 0, 'hand'))).toMatch(/support/);
  });
  it('replaces the active Field and sends it to the graveyard', () => {
    const g = duel({ hand: ['scorching-sun', 'gentle-rain'] });
    play(g, 'scorching-sun');
    play(g, 'gentle-rain');
    expect(g.weather()).toBe('gentle-rain');
    expect(ids(g, 0, 'gy')).toEqual(['scorching-sun']);
  });
  it('caps one card at 8 triggers per turn', () => {
    const g = duel({ hand: Array(10).fill('ember'), board: ['rune-fed-toad'] });
    for (let k = 0; k < 10; k++) play(g, 'ember', [EN]);
    expect(stats(g, find(g, 'rune-fed-toad', 0))).toBe('10/11');
  });
  it('a sacrificed outlet and simultaneous deaths resolve', () => {
    const g = duel({ hand: ['reset-the-table'], board: ['banshee-choir', 'nesting-ghoul'], gy: ['pack-howler'] }, { board: ['worldscar-dragon'] });
    play(g, 'reset-the-table');
    expect(ids(g, 0)).toEqual(['banshee-choir']);
    expect(ids(g, 1)).toEqual(['clutch-egg']);
  });
});
