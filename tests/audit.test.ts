/** Regressions for mismatches between printed text and behaviour that an independent review turned up. */
import { describe, expect, it } from 'vitest';
import { KW } from '../src/engine/types';
import { Match } from '../src/ui/match';
import { EN, ME, answer, duel, end, find, ids, play, stats, use } from './helpers';

const FULL = ['mouse', 'mouse', 'mouse', 'mouse', 'mouse', 'mouse'];

describe('auras', () => {
  it('apply at once after a card without an effect of its own', () => {
    const g = duel({ hp: 5, hand: ['debt-collector', 'alpha-tusker', 'thermal-drake'], board: ['burrow-mouse', 'pack-howler'] });
    expect(stats(g, play(g, 'debt-collector'))).toBe('7/7');
    const tusker = play(g, 'alpha-tusker');
    expect(g.atk(tusker)).toBeGreaterThan(3);
    const h = duel({ hand: ['thermal-drake'] });
    expect(h.has(play(h, 'thermal-drake', [], { slot: 0 }), KW.guard)).toBe(true);
  });
  it('unlock attacks at once', () => {
    const g = duel({ hand: ['den-matron'], board: ['', '', '', 'pack-howler'] });
    expect(g.canAttack(find(g, 'pack-howler', 0))).toBe(false);
    play(g, 'den-matron');
    expect(g.canAttack(find(g, 'pack-howler', 0))).toBe(true);
  });
  it('are seen by traps', () => {
    const g = duel({ hand: ['alpha-tusker'], board: ['mouse', 'mouse'] }, { support: ['pitfall'] });
    play(g, 'alpha-tusker');
    expect(ids(g, 0)).toEqual(['mouse', 'mouse']);
  });
});

describe('loops and early wins', () => {
  it('Encore never copies Encore', () => {
    const g = duel({ hand: ['ember', 'encore', 'encore'], support: ['echoing-loom'] });
    play(g, 'ember', [EN]); play(g, 'encore'); play(g, 'encore');
    expect(g.winner).toBeNull();
    expect(g.players[1].hp).toBe(22);
    const h = duel({ hand: ['encore'] });
    h.players[0].spellIds.push('encore');
    expect(h.whyNot(h.players[0].hand[0])).toMatch(/condition/);
  });
  it('the Keeper gives the opponent a turn', () => {
    const g = duel({ hand: ['keeper-of-the-last-page', 'quick-study', 'quick-study'], deck: [] });
    play(g, 'keeper-of-the-last-page'); play(g, 'quick-study');
    expect(g.winner).toBeNull();
    end(g); end(g);
    expect(g.winner).toBe(0);
  });
  it('The Long Siege notices every loss, also with the Resonance Chamber', () => {
    const g = duel({ hand: ['blood-price', 'the-long-siege'], support: ['resonance-chamber'] });
    const marks = () => g.i(find(g, 'the-long-siege', 0, 'support')).counters;
    play(g, 'blood-price'); play(g, 'the-long-siege'); end(g);
    expect(marks()).toBe(0);
    g.damage(0, ME, 1); end(g); end(g);
    expect(marks()).toBe(0);
    end(g); end(g);
    expect(marks()).toBe(2);
  });
});

describe('printed text', () => {
  it('Mimics learn keywords gained in play', () => {
    const g = duel({ hand: ['bulwark-plating', 'hollow-mimic'], board: ['cogling'] });
    play(g, 'bulwark-plating', [], { bolt: find(g, 'cogling', 0) });
    expect(g.has(play(g, 'hollow-mimic', ['cogling']), KW.guard)).toBe(true);
  });
  it('banished cards stay banished', () => {
    const g = duel({ hand: ['cull-the-weak'], gy: ['restless-bones'] }, {}, { field: 'river-of-return' });
    play(g, 'restless-bones', [], { from: 'gy' });
    play(g, 'cull-the-weak');
    expect([ids(g, 0, 'banished'), ids(g, 0, 'hand').includes('restless-bones')]).toEqual([['restless-bones'], false]);
  });
  it('a part played by the Lich is used up when bolted on', () => {
    const g = duel({ board: ['lich-of-the-ledger', 'cogling'], gy: ['arc-cannon'] });
    play(g, 'arc-cannon', [], { from: 'gy', bolt: find(g, 'cogling', 0) });
    expect(ids(g, 0, 'banished')).toEqual(['arc-cannon']);
  });
  it.each(['shallow-grave', 'open-the-barrow', 'afterimage', 'litter', 'thousandfold', 'procession-of-candles', 'call-the-winds', 'muster-the-forgotten', 'wake-the-workshop'])('%s needs a free slot', (id) => {
    const g = duel({ hand: [id], board: FULL, gy: ['burrow-mouse'] });
    expect(g.whyNot(g.players[0].hand[0])).toBe('Your board is full.');
  });
  it('removal is not offered when every target is veiled', () => {
    for (const id of ['oubliette', 'rite-of-unmaking']) {
      const g = duel({ hand: [id], board: ['mouse'] }, { board: ['inkwyrm'] });
      expect(g.whyNot(g.players[0].hand[0]), id).toMatch(/condition/);
    }
  });
  it('Reckless Gamble draws as many as it says', () => {
    const g = duel({ hand: ['reckless-gamble', ...Array(9).fill('molt')], deck: Array(20).fill('ember') });
    play(g, 'reckless-gamble');
    expect(g.players[0].hand.length).toBe(10);
  });
  it('Carrion Flock counts deaths at the very end of a turn', () => {
    const g = duel({ board: ['mouse', 'mouse', 'pack-howler'], gy: ['carrion-flock'], hand: ['afterimage', 'cull-the-weak', 'cull-the-weak'] });
    play(g, 'afterimage', ['pack-howler']);
    play(g, 'cull-the-weak', ['mouse']); play(g, 'cull-the-weak', ['mouse']);
    end(g);
    expect(ids(g, 0)).toContain('carrion-flock');
  });
  it('the Priestess returns only your own creatures, and only while she stands', () => {
    const g = duel({ hand: ['borrowed-face', 'cull-the-weak'], board: ['high-priestess-ninurai'] }, { board: ['worldscar-dragon'] });
    play(g, 'borrowed-face');
    play(g, 'cull-the-weak', ['worldscar-dragon']);
    end(g);
    expect(ids(g, 0)).not.toContain('worldscar-dragon');
    const h = duel({ hand: ['cull-the-weak', 'cull-the-weak'], board: ['high-priestess-ninurai', 'burrow-mouse'] });
    play(h, 'cull-the-weak', ['burrow-mouse']);
    play(h, 'cull-the-weak');
    end(h);
    expect(ids(h, 0)).toEqual([]);
  });
  it('board wipes do not depend on slots', () => {
    const left = (board: string[]) => {
      const g = duel({ hand: ['reset-the-table'], board });
      play(g, 'reset-the-table');
      return ids(g, 0).length;
    };
    expect(left(['skitterqueen', 'mouse', 'mouse', 'mouse'])).toBe(left(['mouse', 'mouse', 'mouse', 'skitterqueen']));
  });
  it('the Acolyte pays alone or in company, in either order', () => {
    const top = (order: string[]) => {
      const g = duel({ hand: ['the-black-invocation'], board: ['twofold-acolyte', 'ashen-matriarch', 'mouse'], deck: ['azhkar-the-maw-beneath', 'worldscar-dragon'] });
      play(g, 'the-black-invocation', order);
      return ids(g, 0).length + g.pending!.options.length;
    };
    expect(top(['twofold-acolyte', 'ashen-matriarch'])).toBe(top(['ashen-matriarch', 'twofold-acolyte']));
    const h = duel({ hand: ['the-black-invocation'], board: ['twofold-acolyte', 'mouse'], deck: ['nesting-ghoul'] });
    play(h, 'the-black-invocation', ['twofold-acolyte', 'done']);
    if (h.pending) answer(h, ['nesting-ghoul']);
    expect(ids(h, 0).sort()).toEqual(['mouse', 'nesting-ghoul']);
  });
  it('Drain and Overrun heal once per point of damage', () => {
    const g = duel({ hp: 5, hand: ['siphon-coil'], board: ['debt-collector'] }, { board: ['mouse'] });
    const r = find(g, 'debt-collector', 0);
    g.addKw(r, KW.drain);
    const hit = g.atk(r);
    g.apply({ t: 'attack', i: r, tgt: find(g, 'mouse', 1) });
    expect(g.players[0].hp).toBe(5 + hit);
  });
  it('a Fleeting copy stays Fleeting when it becomes something else', () => {
    const g = duel({ hand: ['afterimage'], board: ['mirror-shade'] }, { board: ['worldscar-dragon'] });
    play(g, 'afterimage', ['mirror-shade', 'worldscar-dragon'].slice(g.creatures(0).length > 1 ? 0 : 1));
    end(g);
    // The copy died as a Worldscar Dragon, so all that remains of it is the egg.
    expect(ids(g, 0)).toEqual(['mirror-shade', 'clutch-egg']);
  });
  it('the Foreman pays double for the Acolyte', () => {
    const g = duel({ energy: 1, hand: ['cull-the-weak'], board: ['boiler-foreman', 'twofold-acolyte'] });
    play(g, 'cull-the-weak', ['twofold-acolyte']);
    expect(g.players[0].energy).toBe(2);
  });
  it('"first each turn" means first each turn', () => {
    const g = duel({ hand: ['pack-howler', 'hall-of-mirrors', 'thornback-boar'] });
    play(g, 'pack-howler'); play(g, 'hall-of-mirrors'); play(g, 'thornback-boar');
    expect(ids(g, 0)).toEqual(['pack-howler', 'thornback-boar']);
    const h = duel({ hand: ['blood-price', 'the-red-ledger', 'blood-price'] });
    play(h, 'blood-price'); play(h, 'the-red-ledger'); play(h, 'blood-price');
    expect(h.players[1].hp).toBe(25);
  });
  it('nobody attacks after Vigil', () => {
    const g = duel({ hand: ['vigil', 'afterimage'], board: ['pack-howler'] });
    play(g, 'vigil'); play(g, 'afterimage');
    expect(g.creatures(0).some((r) => g.canAttack(r))).toBe(false);
    end(g); end(g);
    expect(g.canAttack(find(g, 'pack-howler', 0))).toBe(true);
  });
  it('the Idol stays in hand when there is nowhere to put it', () => {
    const g = duel({ hand: ['cursed-idol'] }, { support: Array(5).fill('loaded-dice') });
    expect(g.whyNot(g.players[0].hand[0])).toMatch(/condition/);
  });
  it('Uses work once per turn', () => {
    const g = duel({ board: ['mouse', 'mouse'], support: ['butchers-altar'] });
    use(g, 'butchers-altar', ['mouse']);
    expect(g.canUse(find(g, 'butchers-altar', 0, 'support'))).toBe(false);
  });
});

describe('hidden information', () => {
  it('searching a deck does not reveal its order', () => {
    const g = duel({ hand: ['brood-tender'], deck: ['worldscar-dragon', 'ashen-matriarch', 'twinhead-regent'] });
    play(g, 'brood-tender');
    expect(g.pending!.options.map((r) => g.i(r).def.id)).toEqual(['ashen-matriarch', 'twinhead-regent', 'worldscar-dragon']);
  });
  it('a random look at the deck cannot be taken back', () => {
    const m = new Match({ mode: 'lab', seed: 3, names: ['You', 'Opponent'], seats: [{ kind: 'human' }, { kind: 'idle' }], scenario: { me: { hand: ['index-owl'], deck: ['ember', 'arc-bolt', 'skybreak', 'quick-study', 'molt'] }, foe: {} } });
    m.act({ t: 'play', i: m.g.players[0].hand[0], slot: 0 });
    expect([m.g.pending !== null, m.canCancel]).toEqual([true, false]);
  });
});
