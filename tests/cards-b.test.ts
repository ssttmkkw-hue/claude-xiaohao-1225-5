import { expect } from 'vitest';
import { KW } from '../src/engine/types';
import { EN, ME, duel, end, find, ids, play, stats, use } from './helpers';
import { t } from './coverage';

type G = ReturnType<typeof duel>;
const hp = (g: G) => [g.players[0].hp, g.players[1].hp];
const hand = (g: G, p: 0 | 1 = 0) => g.players[p].hand.length;
/** Runs a check over many seeds and returns the distinct outcomes. */
const outcomes = <T>(n: number, fn: (seed: number) => T) => [...new Set(Array.from({ length: n }, (_, k) => fn(k + 1)))];

// ---------- Weather ----------
t('scorching-sun', () => {
  const g = duel({ hand: ['scorching-sun'], board: ['ashen-matriarch', 'stormcaller', '', 'mouse'] }, { board: ['mouse'] });
  play(g, 'scorching-sun');
  end(g);
  expect(g.creatures(0).map((r) => g.i(r).dmg).slice(0, 3)).toEqual([1, 0, 0]);
  expect(ids(g, 1)).toEqual([]);
});
t('deep-frost', () => {
  const g = duel({ board: ['pack-howler', 'stormcaller', '', 'pack-howler'] }, {}, { field: 'deep-frost' });
  expect(g.creatures(0).map((r) => g.atk(r))).toEqual([0, 2, 2]);
});
t('thunderhead', () => {
  const g = duel({ board: ['ashen-matriarch'] }, { board: ['worldscar-dragon'] }, { field: 'thunderhead' });
  end(g);
  expect([g.creatures(0)[0], g.creatures(1)[0]].map((r) => g.i(r).dmg)).toEqual([0, 2]);
});
t('gentle-rain', () => {
  const g = duel({ hp: 10 }, { hp: 10 }, { field: 'gentle-rain' });
  end(g);
  expect(hp(g)).toEqual([10, 12]);
  end(g);
  expect(hp(g)).toEqual([12, 12]);
});
t('weathervane-sprite', () => {
  const g = duel({ hand: ['weathervane-sprite'] });
  play(g, 'weathervane-sprite', ['deep-frost']);
  expect(ids(g, 0, 'hand')).toEqual(['deep-frost']);
});
t('stormcaller', () => {
  const g = duel({ hand: ['deep-frost'], board: ['stormcaller'] });
  play(g, 'deep-frost');
  expect(hp(g)[1]).toBe(23);
});
t('rimeback-colossus', () => {
  const g = duel({ hand: ['rimeback-colossus', 'deep-frost'] });
  const r = find(g, 'rimeback-colossus', 0, 'hand');
  expect(g.cost(r)).toBe(6);
  play(g, 'deep-frost');
  expect(g.cost(r)).toBe(4);
});
t('sunflare-phoenix', () => {
  const g = duel({ gy: ['sunflare-phoenix'] }, {}, { field: 'scorching-sun' });
  end(g); end(g);
  expect(ids(g, 0)).toEqual(['sunflare-phoenix']);
  expect(g.canAttack(g.creatures(0)[0])).toBe(true);
  const h = duel({ gy: ['sunflare-phoenix'] }, {}, { field: 'deep-frost' });
  end(h); end(h);
  expect(ids(h, 0)).toEqual([]);
});
t('rainsinger', () => {
  const g = duel({ hp: 10, hand: ['siphon-soul', 'siphon-soul'], board: ['rainsinger'] }, { board: ['worldscar-dragon'] });
  play(g, 'siphon-soul', ['worldscar-dragon']); play(g, 'siphon-soul', ['worldscar-dragon']);
  expect([hand(g), hp(g)[0]]).toEqual([1, 16]);
});
t('the-wandering-storm', () => {
  const g = duel({ hand: ['cull-the-weak'], board: ['the-wandering-storm', 'mouse'] });
  play(g, 'cull-the-weak', ['mouse']);
  expect(g.weather()).not.toBeNull();
});
t('barometer', () => {
  const g = duel({ support: ['barometer'], board: ['stormcaller'] }, {}, { field: 'gentle-rain' });
  use(g, 'barometer', ['Scorching Sun']);
  expect([g.weather(), g.players[0].energy, hp(g)[1]]).toEqual(['scorching-sun', 9, 23]);
  expect(g.canUse(find(g, 'barometer', 0, 'support'))).toBe(false);
});
t('eye-of-the-storm', () => {
  const g = duel({ hand: ['deep-frost', 'gentle-rain', 'eye-of-the-storm'] }, { board: ['worldscar-dragon'] });
  play(g, 'deep-frost'); play(g, 'gentle-rain'); play(g, 'eye-of-the-storm');
  expect(stats(g, g.creatures(1)[0])).toBe('7/5');
});
t('avatar-of-four-winds', () => {
  const go = (field: string) => {
    const g = duel({ hp: 10, hand: ['avatar-of-four-winds'] }, { board: ['pack-howler'] }, { field });
    play(g, 'avatar-of-four-winds');
    return [hp(g)[0], hp(g)[1], hand(g), g.creatures(1).filter((r) => g.i(r).frozen).length, g.creatures(1).length];
  };
  expect(go('scorching-sun')).toEqual([10, 22, 0, 0, 0]);
  expect(go('deep-frost')).toEqual([10, 25, 0, 1, 1]);
  expect(go('thunderhead')).toEqual([10, 25, 3, 0, 1]);
  expect(go('gentle-rain')).toEqual([20, 25, 0, 0, 1]);
});
t('call-the-winds', () => {
  const kws = (field?: string) => {
    const g = duel({ hand: ['call-the-winds'] }, {}, { field });
    play(g, 'call-the-winds');
    expect(g.creatures(0).length).toBe(2);
    return g.kws(g.creatures(0)[1]);
  };
  expect([undefined, 'scorching-sun', 'deep-frost', 'thunderhead', 'gentle-rain'].map(kws)).toEqual([0, KW.swift, KW.guard, KW.reach, KW.drain]);
});
t('stormfront-drake', () => {
  const g = duel({ hand: ['deep-frost'], board: ['stormfront-drake'], deck: ['rimeback-colossus', 'mouse'] });
  play(g, 'deep-frost');
  expect(ids(g, 0)).toEqual(['rimeback-colossus']);
});
t('skywell-monk', () => {
  const g = duel({ energy: 4, board: ['skywell-monk'] }, {}, { field: 'deep-frost' });
  end(g); end(g);
  expect(g.players[0].energy).toBe(6);
});

// ---------- Blood ----------
t('eager-imp', () => {
  const g = duel({ hand: ['eager-imp'] });
  play(g, 'eager-imp');
  expect(hp(g)).toEqual([23, 25]);
});
t('blood-price', () => {
  const g = duel({ hand: ['blood-price'] });
  play(g, 'blood-price');
  expect([hp(g)[0], hand(g)]).toEqual([22, 2]);
});
t('crimson-tithe', () => {
  const g = duel({ hand: ['crimson-tithe'], energy: 3 });
  play(g, 'crimson-tithe');
  expect([hp(g)[0], g.players[0].energy]).toEqual([22, 5]);
});
t('scarred-zealot', () => {
  const g = duel({ hand: ['blood-price', 'crimson-tithe'], board: ['scarred-zealot'] }, { board: ['pack-howler'] });
  play(g, 'blood-price'); play(g, 'crimson-tithe');
  expect(stats(g, g.creatures(0)[0])).toBe('4/4');
  end(g);
  g.apply({ t: 'attack', i: g.creatures(1)[0], tgt: ME });
  expect(stats(g, g.creatures(0)[0])).toBe('4/4');
});
t('sanguine-duelist', () => {
  const g = duel({ hand: ['sanguine-duelist', 'crimson-tithe'] });
  const r = find(g, 'sanguine-duelist', 0, 'hand');
  expect(g.cost(r)).toBe(5);
  play(g, 'crimson-tithe');
  expect(g.cost(r)).toBe(3);
  play(g, 'sanguine-duelist');
  g.apply({ t: 'attack', i: r, tgt: EN });
  expect(hp(g)).toEqual([25, 21]);
});
t('butchers-altar', () => {
  const g = duel({ support: ['butchers-altar'], board: ['mouse', 'mouse'] });
  use(g, 'butchers-altar', [g.creatures(0)[0]]);
  expect([g.creatures(0).length, hand(g), hp(g)[0]]).toEqual([1, 1, 24]);
  expect(g.canUse(find(g, 'butchers-altar', 0, 'support'))).toBe(false);
});
t('dread-pact', () => {
  const g = duel({ hand: ['dread-pact'] }, { board: ['worldscar-dragon'] });
  play(g, 'dread-pact');
  expect([hp(g)[0], ids(g, 1)]).toEqual([17, ['clutch-egg']]);
});
t('abyssal-broker', () => {
  const g = duel({ energy: 5, hand: ['worldscar-dragon', 'pack-howler'], board: ['abyssal-broker'] });
  play(g, 'worldscar-dragon');
  expect([hp(g)[0], g.players[0].energy]).toEqual([17, 5]);
  play(g, 'pack-howler');
  expect([hp(g)[0], g.players[0].energy]).toEqual([17, 3]);
});
t('debt-collector', () => {
  const g = duel({ hp: 10, board: ['debt-collector'] });
  expect(stats(g, g.creatures(0)[0])).toBe('6/6');
});
t('phlebotomist', () => {
  const g = duel({ board: ['phlebotomist'] });
  end(g);
  expect([hp(g)[0], hand(g)]).toEqual([23, 1]);
});
t('the-red-ledger', () => {
  const g = duel({ hand: ['blood-price', 'blood-price'], support: ['the-red-ledger'] });
  play(g, 'blood-price'); play(g, 'blood-price');
  expect(hp(g)).toEqual([19, 22]);
});
t('exchange-of-fates', () => {
  const g = duel({ hp: 3, hand: ['exchange-of-fates'] }, { hp: 20 });
  play(g, 'exchange-of-fates');
  expect(hp(g)).toEqual([20, 3]);
});
t('gorging-fiend', () => {
  const g = duel({ hand: ['gorging-fiend', 'gorging-fiend'], board: ['alpha-tusker'] });
  const r = play(g, 'gorging-fiend', ['alpha-tusker']);
  expect([stats(g, r), g.canAttack(r), g.creatures(0).length]).toEqual(['7/8', true, 1]);
  const h = duel({ hand: ['gorging-fiend'], board: ['mouse'] });
  const s = play(h, 'gorging-fiend', ['done']);
  expect([stats(h, s), h.canAttack(s)]).toEqual(['4/4', false]);
});
t('second-heart', () => {
  const g = duel({ hp: 2, hand: ['blood-price'], support: ['second-heart'] });
  play(g, 'blood-price');
  expect([g.winner, hp(g)[0], ids(g, 0, 'support')]).toEqual([null, 6, []]);
});
t('siphon-soul', () => {
  const g = duel({ hp: 10, hand: ['siphon-soul'] }, { board: ['thornback-boar'] });
  play(g, 'siphon-soul');
  expect([hp(g)[0], ids(g, 1)]).toEqual([11, []]);
});
t('red-moon', () => {
  const g = duel({}, {}, { field: 'red-moon' });
  end(g);
  expect([hp(g), hand(g, 1)]).toEqual([[25, 24], 2]);
});

// ---------- Illusion ----------
t('pickpocket-wisp', () => {
  const g = duel({ hand: ['pickpocket-wisp'] }, { deck: ['skybreak'] });
  play(g, 'pickpocket-wisp');
  expect([ids(g, 0, 'hand'), ids(g, 1, 'deck')]).toEqual([['skybreak'], ['skybreak']]);
});
t('afterimage', () => {
  const g = duel({ hand: ['spare-part', 'afterimage'], board: ['hoardfire-drake'] }, { board: ['worldscar-dragon'] });
  play(g, 'spare-part');
  play(g, 'afterimage');
  const copy = g.creatures(0)[1];
  expect([stats(g, copy), g.canAttack(copy), g.has(copy, KW.fleeting)]).toEqual(['4/4', true, true]);
  expect(stats(g, g.creatures(1)[0])).toBe('7/5');
  end(g);
  expect(g.creatures(0).length).toBe(1);
});
t('mirror-shade', () => {
  const g = duel({ hand: ['spare-part', 'mirror-shade'], board: ['pack-howler'] });
  play(g, 'spare-part');
  const r = play(g, 'mirror-shade', ['pack-howler']);
  expect([g.i(r).def.id, stats(g, r)]).toEqual(['pack-howler', '3/3']);
});
t('hollow-mimic', () => {
  const g = duel({ hand: ['hollow-mimic'], board: ['warren-mother'] }, { board: ['sanguine-duelist'] });
  const r = play(g, 'hollow-mimic', ['warren-mother']);
  end(g); end(g);
  expect(ids(g, 0).filter((x) => x === 'mouse').length).toBe(2);
  expect(stats(g, r)).toBe('3/4');
  const h = duel({ hand: ['hollow-mimic'] }, { board: ['sanguine-duelist'] });
  const s = play(h, 'hollow-mimic', ['sanguine-duelist']);
  expect([h.has(s, KW.drain), h.canAttack(s)]).toEqual([true, true]);
});
t('the-mimic-king', () => {
  const g = duel({ hand: ['burrow-mouse'], board: ['the-mimic-king'] });
  play(g, 'burrow-mouse');
  expect(ids(g, 0).filter((x) => x === 'mouse').length).toBe(2);
});
t('borrowed-face', () => {
  const g = duel({ hand: ['borrowed-face'] }, { board: ['ashen-matriarch'] });
  play(g, 'borrowed-face');
  const r = g.creatures(0)[0];
  expect(g.canAttack(r)).toBe(true);
  g.apply({ t: 'attack', i: r, tgt: EN });
  end(g);
  expect(hp(g)[1]).toBe(22);
  expect([ids(g, 0), ids(g, 1)]).toEqual([['whelp'], ['ashen-matriarch']]);
  const h = duel({ hand: ['borrowed-face', 'cull-the-weak'] }, { board: ['pack-howler'] });
  play(h, 'borrowed-face'); play(h, 'cull-the-weak');
  expect(ids(h, 1, 'gy')).toEqual(['pack-howler']);
});
t('turncoat-mask', () => {
  const g = duel({ hand: ['turncoat-mask'] }, { board: ['worldscar-dragon'] });
  play(g, 'turncoat-mask');
  end(g); end(g);
  expect([ids(g, 0), ids(g, 1)]).toEqual([['worldscar-dragon'], []]);
});
t('recurring-dream', () => {
  const g = duel({ hand: ['recurring-dream'], board: ['pack-howler'], deck: ['mouse'] });
  play(g, 'recurring-dream');
  expect([...ids(g, 0, 'deck'), ...ids(g, 0, 'hand')].sort()).toEqual(['mouse', 'pack-howler', 'pack-howler', 'pack-howler']);
});
t('dreamkeeper', () => {
  const g = duel({ hand: ['afterimage'], board: ['dreamkeeper', 'pack-howler'] });
  play(g, 'afterimage', ['pack-howler']);
  end(g);
  expect(ids(g, 0).filter((x) => x === 'pack-howler').length).toBe(2);
  end(g); end(g);
  expect(ids(g, 0).filter((x) => x === 'pack-howler').length).toBe(2);
});
t('hall-of-mirrors', () => {
  const g = duel({ hand: ['burrow-mouse', 'pack-howler'] }, { hand: ['thornback-boar'] }, { field: 'hall-of-mirrors' });
  play(g, 'burrow-mouse');
  expect(ids(g, 0).sort()).toEqual(['burrow-mouse', 'burrow-mouse', 'mouse', 'mouse']);
  play(g, 'pack-howler');
  expect(g.creatures(0).length).toBe(5);
  end(g);
  expect(g.creatures(0).length).toBe(4);
  play(g, 'thornback-boar');
  expect(g.creatures(1).map((r) => stats(g, r))).toEqual(['3/3', '1/1']);
});
t('paper-decoy', () => {
  const g = duel({ hand: ['cull-the-weak', 'cull-the-weak'], board: ['paper-decoy'], deck: [] });
  play(g, 'cull-the-weak');
  expect(g.cost(find(g, 'paper-decoy', 0, 'hand'))).toBe(2);
  play(g, 'paper-decoy'); play(g, 'cull-the-weak');
  expect(g.cost(find(g, 'paper-decoy', 0, 'hand'))).toBe(3);
});
t('identity-theft', () => {
  const g = duel({ hand: ['identity-theft'], board: ['mouse'] }, { board: ['worldscar-dragon'] });
  play(g, 'identity-theft');
  const r = g.creatures(0)[0];
  expect([g.i(r).def.id, stats(g, r), g.canAttack(r)]).toEqual(['worldscar-dragon', '7/7', true]);
});
t('copycat-familiar', () => {
  const g = duel({ board: ['copycat-familiar'] }, { hand: ['skybreak', 'skybreak'] });
  end(g);
  g.players[1].energy = 10;
  play(g, 'skybreak', [ME]); play(g, 'skybreak', [ME]);
  expect(ids(g, 0, 'hand')).toEqual(['skybreak']);
});
t('thousandfold', () => {
  const g = duel({ hand: ['thousandfold'], board: ['pack-howler'] });
  play(g, 'thousandfold');
  expect(ids(g, 0)).toEqual(Array(6).fill('pack-howler'));
  expect(stats(g, g.players[0].slots[0])).toBe('7/2');
});
t('inversion', () => {
  const g = duel({ hand: ['inversion', 'inversion'], board: ['warren-mother'] }, { board: ['static-dynamo'] });
  play(g, 'inversion', ['warren-mother']);
  expect(stats(g, g.creatures(0)[0])).toBe('4/1');
  play(g, 'inversion', ['static-dynamo']);
  expect(ids(g, 1)).toEqual([]);
});
t('dream-harvester', () => {
  const g = duel({ hand: ['cull-the-weak', 'skybreak'], board: ['dream-harvester', 'mouse', 'pack-howler'] });
  play(g, 'cull-the-weak', ['mouse']);
  expect(hand(g)).toBe(1 + 2 + 1);
  play(g, 'skybreak', ['pack-howler']);
  expect(hand(g)).toBe(3);
});
t('false-opening', () => {
  const g = duel({ board: ['worldscar-dragon'] }, { support: ['false-opening'] });
  g.apply({ t: 'attack', i: g.creatures(0)[0], tgt: EN });
  expect([ids(g, 1), hp(g)[1]]).toEqual([['worldscar-dragon'], 18]);
});

// ---------- Artifact ----------
t('tinkers-apprentice', () => {
  const g = duel({ hand: ['tinkers-apprentice'], deck: ['resonance-chamber', 'loaded-dice', 'molt'] });
  play(g, 'tinkers-apprentice');
  expect(ids(g, 0, 'hand')).toEqual(['loaded-dice']);
});
t('grand-orrery', () => {
  const go = (n: number) => {
    const g = duel({ energy: 4, support: ['grand-orrery', ...Array(n).fill('loaded-dice')] });
    end(g); end(g);
    return [hand(g), g.players[0].energy];
  };
  expect([go(0), go(1), go(2)]).toEqual([[1, 5], [2, 6], [2, 6]]);
});
t('clay-kiln', () => {
  const g = duel({ support: ['clay-kiln'] });
  use(g, 'clay-kiln');
  expect([ids(g, 0), g.players[0].energy]).toEqual([['clay-golem'], 9]);
});
t('resonance-chamber', () => {
  const g = duel({ support: ['resonance-chamber', 'clay-kiln', 'dragons-hoard'] });
  use(g, 'clay-kiln');
  expect(ids(g, 0)).toEqual(['clay-golem', 'clay-golem']);
  end(g); end(g);
  expect(g.i(find(g, 'dragons-hoard', 0, 'support')).counters).toBe(2);
});
t('wake-the-workshop', () => {
  const g = duel({ hand: ['wake-the-workshop'], support: ['resonance-chamber', 'clay-kiln', 'censer-of-quiet'] });
  play(g, 'wake-the-workshop');
  expect(g.creatures(0).map((r) => stats(g, r))).toEqual(['4/4', '2/2', '1/1']);
  expect(g.players[0].support.length).toBe(3);
});
t('relic-golem', () => {
  const g = duel({ hand: ['relic-golem'], support: ['loaded-dice', 'loaded-dice', 'snarewire'] });
  expect(g.cost(find(g, 'relic-golem', 0, 'hand'))).toBe(4);
});
t('the-complete-catalogue', () => {
  const nine = ['ember', 'arc-bolt', 'pack-howler', 'thornback-boar', 'verdict', 'gravewing', 'elder-grove-stag', 'runescale-wyrm', 'worldscar-dragon'];
  const g = duel({ support: ['the-complete-catalogue'], gy: nine.slice(1) });
  end(g); end(g);
  expect(g.winner).toBeNull();
  const h = duel({ support: ['the-complete-catalogue'], gy: [...nine.slice(1), 'crimson-tithe'] });
  end(h); end(h);
  expect([h.winner, h.winReason]).toEqual([0, 'The Complete Catalogue']);
});
t('cursed-idol', () => {
  const g = duel({ hand: ['cursed-idol'] });
  play(g, 'cursed-idol');
  expect([ids(g, 0, 'support'), ids(g, 1, 'support')]).toEqual([[], ['cursed-idol']]);
  end(g);
  expect(hp(g)).toEqual([25, 24]);
  end(g);
  expect(hp(g)).toEqual([25, 24]);
});
t('twilight-hourglass', () => {
  const g = duel({ board: ['', '', '', 'warren-mother', 'clutch-egg'], support: ['twilight-hourglass'], deck: ['thermal-drake'] });
  end(g);
  expect(ids(g, 0).sort()).toEqual(['mouse', 'thermal-drake', 'warren-mother']);
});
t('automaton-librarian', () => {
  const g = duel({ hand: ['loaded-dice', 'loaded-dice', 'loaded-dice'], board: ['automaton-librarian'] });
  for (let k = 0; k < 3; k++) play(g, 'loaded-dice');
  expect(hand(g)).toBe(2);
});
t('melt-down', () => {
  const g = duel({ energy: 2, hand: ['melt-down'], support: ['resonance-chamber'] });
  play(g, 'melt-down');
  expect([g.players[0].energy, hand(g), ids(g, 0, 'support')]).toEqual([5, 1, []]);
});
t('blank-relic', () => {
  const g = duel({ hand: ['blank-relic'] }, { support: ['clay-kiln'] });
  play(g, 'blank-relic');
  use(g, 'clay-kiln');
  expect(ids(g, 0)).toEqual(['clay-golem']);
});
t('warranty-clerk', () => {
  const g = duel({ hand: ['melt-down'], board: ['warranty-clerk'], support: ['oubliette'] });
  play(g, 'melt-down');
  expect(ids(g, 0, 'hand')).toContain('oubliette');
});
t('stair-of-ages', () => {
  const g = duel({ board: ['pack-howler'], support: ['stair-of-ages'], deck: ['thornback-boar', 'verdict', 'alpha-tusker'] });
  use(g, 'stair-of-ages');
  expect([ids(g, 0), g.players[0].energy]).toEqual([['thornback-boar'], 10]);
});
t('slingshot-tower', () => {
  const g = duel({ board: ['worldscar-dragon'], support: ['slingshot-tower'] });
  use(g, 'slingshot-tower', [EN]);
  expect(hp(g)[1]).toBe(18);
});

// ---------- Chaos ----------
t('gremlin-bookmaker', () => {
  expect(outcomes(40, (seed) => {
    const g = duel({ hand: ['gremlin-bookmaker'] }, {}, { seed });
    play(g, 'gremlin-bookmaker');
    const n = g.logs!.find((l) => l.kind === 'roll')!.n!;
    return hand(g) === (n >= 4 ? 1 : 0);
  })).toEqual([true]);
});
t('dicebound-gremlin', () => {
  const seen = outcomes(60, (seed) => {
    const g = duel({ hand: ['dicebound-gremlin'] }, {}, { seed });
    return stats(g, play(g, 'dicebound-gremlin'));
  });
  expect(seen.sort()).toEqual(['1/2', '2/3', '3/4', '4/5']);
});
t('high-roller', () => {
  expect(outcomes(40, (seed) => {
    const g = duel({ hand: ['high-roller'] }, { board: ['worldscar-dragon'] }, { seed });
    play(g, 'high-roller');
    const n = g.logs!.find((l) => l.kind === 'roll')!.n!;
    return g.hp(g.creatures(1)[0]) === 7 - n && hand(g) === (n >= 5 ? 1 : 0);
  })).toEqual([true]);
});
t('loaded-dice', () => {
  const avg = (support: string[]) => {
    let sum = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const g = duel({ hand: ['gremlin-bookmaker'], support }, {}, { seed });
      play(g, 'gremlin-bookmaker');
      sum += g.logs!.find((l) => l.kind === 'roll')!.n!;
    }
    return sum / 400;
  };
  expect(avg([])).toBeCloseTo(3.5, 0);
  expect(avg(['loaded-dice'])).toBeGreaterThan(4.1);
});
t('wheel-of-oddities', () => {
  expect(outcomes(60, (seed) => {
    const g = duel({ energy: 4, support: ['wheel-of-oddities'] }, {}, { seed });
    end(g); end(g);
    const n = g.logs!.find((l) => l.kind === 'roll')!.n!;
    const got = [hp(g)[0] - 25, g.creatures(0).length, hand(g) - 1, g.players[0].energy - 5].join();
    return got === (n === 1 ? '-3,0,0,0' : n <= 3 ? '0,1,0,0' : n <= 5 ? '0,0,1,0' : '0,0,0,3');
  })).toEqual([true]);
});
t('wild-mutation', () => {
  expect(outcomes(20, (seed) => {
    const g = duel({ hand: ['wild-mutation'], board: ['thornback-boar'] }, {}, { seed });
    play(g, 'wild-mutation');
    return g.i(g.creatures(0)[0]).def.cost;
  })).toEqual([5]);
});
t('toadstool-hex', () => {
  const g = duel({ hand: ['toadstool-hex'] }, { board: ['worldscar-dragon'] });
  play(g, 'toadstool-hex');
  expect(ids(g, 1)).toEqual(['toad']);
});
t('carnival-of-masks', () => {
  const g = duel({ hand: ['carnival-of-masks'], board: ['mouse', 'mouse'] }, { board: ['worldscar-dragon', 'mouse'] });
  play(g, 'carnival-of-masks');
  expect([0, 1].map((p) => g.creatures(p as 0 | 1).map((r) => g.i(r).def.cost))).toEqual([[3, 3], [6, 1]]);
});
t('reckless-gamble', () => {
  const g = duel({ hand: ['reckless-gamble', 'molt', 'skybreak'] });
  play(g, 'reckless-gamble');
  expect([hand(g), ids(g, 0, 'gy').sort()]).toEqual([3, ['molt', 'reckless-gamble', 'skybreak']]);
});
t('topsy-turvy-hat', () => {
  const seen = outcomes(80, (seed) => {
    const g = duel({ hand: ['worldscar-dragon', 'molt'], support: ['topsy-turvy-hat'] }, {}, { seed });
    end(g); end(g);
    expect(g.cost(find(g, 'molt', 0, 'hand'))).toBe(2);
    return g.cost(find(g, 'worldscar-dragon', 0, 'hand'));
  });
  expect([Math.min(...seen), Math.max(...seen)]).toEqual([0, 8]);
});
t('lady-sixfold', () => {
  const g = duel({ hand: Array(8).fill('gremlin-bookmaker'), board: ['lady-sixfold'] });
  const lady = g.creatures(0)[0];
  g.i(lady).counters = 3;
  g.emit('roll', 0, 0, 5); g.run();
  expect(g.winner).toBeNull();
  g.emit('roll', 0, 0, 6); g.run();
  expect([g.winner, g.winReason]).toEqual([0, 'Lady Sixfold']);
});
t('unfair-trade', () => {
  const g = duel({ hand: ['unfair-trade', 'mouse', 'molt'] }, { hand: ['skybreak'] });
  play(g, 'unfair-trade', ['mouse']);
  expect([ids(g, 0, 'hand').sort(), ids(g, 1, 'hand')]).toEqual([['molt', 'skybreak'], ['mouse']]);
  expect(g.cost(find(g, 'skybreak', 0, 'hand'))).toBe(2);
  play(g, 'skybreak', [EN]);
  expect(hp(g)[1]).toBe(20);
});
t('fickle-muse', () => {
  expect(outcomes(40, (seed) => {
    const g = duel({ energy: 5, hand: ['ember'], board: ['fickle-muse'] }, {}, { seed });
    play(g, 'ember', [EN]);
    const n = g.logs!.find((l) => l.kind === 'roll')!.n!;
    return g.players[0].energy === (n >= 5 ? 6 : 5);
  })).toEqual([true]);
});
t('wishing-well', () => {
  expect(outcomes(40, (seed) => {
    const g = duel({}, {}, { seed, field: 'wishing-well' });
    end(g);
    const n = g.logs!.find((l) => l.kind === 'roll')!.n!;
    return hand(g, 1) === (n >= 4 ? 2 : 1) && hand(g) === 0;
  })).toEqual([true]);
});
t('mystery-parcel', () => {
  const g = duel({ hand: ['mystery-parcel'] });
  play(g, 'mystery-parcel');
  expect(g.pending!.options.length).toBe(3);
  g.apply({ t: 'pick', v: 1 });
  const r = g.players[0].hand[0];
  expect(g.i(r).costMod).toBe(-1);
});
t('rewrite-fate', () => {
  const g = duel({ hand: ['rewrite-fate'], board: ['worldscar-dragon'] });
  play(g, 'rewrite-fate');
  const [a, b] = g.logs!.filter((l) => l.kind === 'roll').map((l) => l.n);
  expect(stats(g, g.creatures(0)[0])).toBe(`${a}/${b}`);
});

// ---------- Ritual ----------
t('twofold-acolyte', () => {
  const g = duel({ hand: ['the-black-invocation'], board: ['twofold-acolyte'], deck: ['alpha-tusker', 'worldscar-dragon'] });
  play(g, 'the-black-invocation');
  expect([ids(g, 0), g.players[0].sacs]).toEqual([['alpha-tusker'], 2]);
});
t('willing-victim', () => {
  const g = duel({ hand: ['cull-the-weak', 'skybreak'], board: ['willing-victim', 'willing-victim'] });
  play(g, 'skybreak', ['willing-victim']);
  expect(hand(g)).toBe(1);
  play(g, 'cull-the-weak');
  expect(hand(g)).toBe(4);
});
t('the-black-invocation', () => {
  const g = duel({ hand: ['the-black-invocation', 'mouse'], board: ['thornback-boar', 'hoardfire-drake', 'mouse'], deck: ['azhkar-the-maw-beneath', 'molt', 'ashen-matriarch'] }, { board: ['mouse', 'worldscar-dragon'] });
  play(g, 'the-black-invocation', ['thornback-boar', 'hoardfire-drake', 'azhkar-the-maw-beneath']);
  expect([ids(g, 0).sort(), ids(g, 1)]).toEqual([['azhkar-the-maw-beneath', 'mouse'], ['worldscar-dragon']]);
  const h = duel({ hand: ['the-black-invocation'], board: ['mouse'] });
  expect(h.whyNot(h.players[0].hand[0])).toMatch(/condition/);
});
t('rite-of-unmaking', () => {
  const g = duel({ hand: ['rite-of-unmaking'], board: ['mouse'] }, { board: ['pack-howler', 'thornback-boar', 'mouse'] });
  play(g, 'rite-of-unmaking', ['pack-howler', 'thornback-boar']);
  expect([ids(g, 0), ids(g, 1)]).toEqual([[], ['mouse']]);
});
t('the-hungry-chalice', () => {
  const g = duel({ hand: ['cull-the-weak', 'cull-the-weak', 'thornback-boar', 'worldscar-dragon'], board: ['twofold-acolyte', 'mouse'], support: ['the-hungry-chalice'], deck: [] });
  play(g, 'cull-the-weak', ['twofold-acolyte']);
  play(g, 'cull-the-weak');
  use(g, 'the-hungry-chalice');
  expect(ids(g, 0)).toEqual(['thornback-boar']);
  expect(g.i(find(g, 'the-hungry-chalice', 0, 'support')).counters).toBe(0);
});
t('herald-of-the-rite', () => {
  const g = duel({ hand: ['herald-of-the-rite'], deck: ['mouse', 'final-sermon', 'seal-of-night'] });
  play(g, 'herald-of-the-rite', ['seal-of-night']);
  expect(ids(g, 0, 'hand')).toEqual(['seal-of-night']);
});
t('seal-of-bone', () => {
  const g = duel({ hand: ['cull-the-weak'], board: ['seal-of-bone'], gy: ['seal-of-flame'] });
  play(g, 'cull-the-weak');
  expect(hp(g)[1]).toBe(23);
});
t('seal-of-flame', () => {
  const g = duel({ hand: ['seal-of-flame'], gy: ['seal-of-bone', 'seal-of-night'] });
  play(g, 'seal-of-flame', [EN]);
  expect(hp(g)[1]).toBe(21);
});
t('seal-of-brass', () => {
  const g = duel({ support: ['seal-of-brass'], gy: ['seal-of-bone'] });
  use(g, 'seal-of-brass');
  expect([hand(g), ids(g, 0, 'gy')]).toEqual([2, ['seal-of-bone', 'seal-of-brass']]);
});
t('seal-of-night', () => {
  const g = duel({ board: ['ashen-matriarch', 'worldscar-dragon'] }, { support: ['seal-of-night'] });
  g.apply({ t: 'attack', i: find(g, 'worldscar-dragon', 0), tgt: EN });
  expect([hp(g)[1], hand(g, 1)]).toEqual([21, 1]);
});
t('the-unsealed-god', () => {
  const seals = ['seal-of-bone', 'seal-of-flame', 'seal-of-brass', 'seal-of-night'];
  const g = duel({ hand: ['the-unsealed-god'], gy: seals.slice(1) });
  play(g, 'the-unsealed-god');
  expect(g.winner).toBeNull();
  const h = duel({ hand: ['the-unsealed-god'], gy: seals });
  play(h, 'the-unsealed-god');
  expect([h.winner, h.winReason]).toEqual([0, 'The Unsealed God']);
});
t('moonlit-altar', () => {
  const g = duel({ hand: ['cull-the-weak', 'cull-the-weak'], board: ['mouse', 'mouse'] }, { hand: ['cull-the-weak'], board: ['mouse'] }, { field: 'moonlit-altar' });
  play(g, 'cull-the-weak', [g.creatures(0)[0]]); play(g, 'cull-the-weak');
  expect(hand(g)).toBe(5);
  end(g);
  play(g, 'cull-the-weak');
  expect([hand(g), hand(g, 1)]).toEqual([5, 4]);
});
t('high-priestess-ninurai', () => {
  const g = duel({ hand: ['cull-the-weak'], board: ['high-priestess-ninurai', 'burrow-mouse'] });
  play(g, 'cull-the-weak', ['burrow-mouse']);
  expect(ids(g, 0)).toEqual(['high-priestess-ninurai']);
  end(g);
  expect(ids(g, 0).sort()).toEqual(['burrow-mouse', 'high-priestess-ninurai', 'mouse']);
});
t('azhkar-the-maw-beneath', () => {
  const g = duel({ hand: ['azhkar-the-maw-beneath'], board: ['mouse'] }, { board: ['pack-howler', 'alpha-tusker', 'ashen-matriarch'] });
  play(g, 'azhkar-the-maw-beneath');
  expect([ids(g, 0).length, ids(g, 1)]).toEqual([2, ['ashen-matriarch']]);
});
t('procession-of-candles', () => {
  const g = duel({ hand: ['procession-of-candles'] });
  play(g, 'procession-of-candles');
  expect(ids(g, 0)).toEqual(['candlebearer', 'candlebearer', 'candlebearer']);
});
t('final-sermon', () => {
  const g = duel({ hand: ['final-sermon'], board: ['mouse', 'cogling', 'twofold-acolyte', 'pack-howler'] }, { board: ['den-wolf'] });
  play(g, 'final-sermon', ['mouse', 'cogling', 'twofold-acolyte', 'done']);
  expect([hp(g)[1], ids(g, 0)]).toEqual([25 - 9, ['pack-howler']]);
});
t('choir-of-open-mouths', () => {
  const g = duel({ hp: 20, hand: ['cull-the-weak'], board: ['choir-of-open-mouths', 'twofold-acolyte'] });
  play(g, 'cull-the-weak', ['twofold-acolyte']);
  expect(hp(g)).toEqual([22, 23]);
});

// ---------- Neutral ----------
t('old-gatekeeper', () => {
  const g = duel({ hand: ['verdict'] }, { board: ['old-gatekeeper', '', '', 'static-dynamo', 'warren-mother'] });
  g.apply({ t: 'play', i: g.players[0].hand[0] });
  expect(g.pending!.options.map((r) => g.name(r)).sort()).toEqual(['Old Gatekeeper', 'Warren Mother']);
});
t('wandering-cartographer', () => {
  const g = duel({ hand: ['wandering-cartographer'], deck: ['molt', 'skybreak', 'verdict'] });
  play(g, 'wandering-cartographer', ['skybreak']);
  expect([ids(g, 0, 'hand'), g.players[0].deck.length]).toEqual([['skybreak'], 2]);
});
t('night-smuggler', () => {
  const g = duel({ hand: ['night-smuggler', 'skybreak'], deck: ['molt'] });
  play(g, 'night-smuggler', ['skybreak']);
  expect([hand(g), g.players[0].deck.length]).toEqual([1, 1]);
});
t('the-overdue-library', () => {
  const g = duel({ hand: ['recurring-dream'], board: ['pack-howler'], support: ['the-overdue-library'], deck: Array(9).fill('pack-howler') });
  play(g, 'recurring-dream');
  expect(g.players[0].hand.map((r) => g.cost(r)).sort()).toEqual([1, 1, 2]);
  const h = duel({ hand: ['the-overdue-library', 'molt', 'worldscar-dragon', 'skybreak'], deck: Array(20).fill('pack-howler') });
  play(h, 'the-overdue-library', ['worldscar-dragon', 'skybreak']);
  expect(h.players[0].hand.length).toBe(3);
  expect(h.players[0].deck.length).toBe(20);
});
t('maestro-of-small-steps', () => {
  const g = duel({ board: ['maestro-of-small-steps', 'mouse', '', '', 'pack-howler'] });
  const [maestro, mouse, howler] = [find(g, 'maestro-of-small-steps', 0), find(g, 'mouse', 0), find(g, 'pack-howler', 0)];
  g.apply({ t: 'move', i: mouse, slot: 4 });
  expect([stats(g, mouse), stats(g, howler), g.i(howler).slot]).toEqual(['2/2', '3/3', 1]);
  g.apply({ t: 'move', i: maestro, slot: 5 });
  expect(stats(g, maestro)).toBe('4/5');
  expect(g.legal().some((a) => a.t === 'move')).toBe(false);
});
t('about-face', () => {
  const g = duel({ hand: ['about-face'] }, { board: ['old-gatekeeper', '', '', 'kindlestorm-magus', 'mouse'] });
  play(g, 'about-face');
  expect(g.creatures(1).map((r) => [g.i(r).def.id, g.i(r).slot])).toEqual([['kindlestorm-magus', 0], ['mouse', 1], ['old-gatekeeper', 3]]);
});
t('the-overflowing-cup', () => {
  const g = duel({ hp: 24, hand: ['travelling-apothecary', 'travelling-apothecary'], support: ['the-overflowing-cup'] });
  play(g, 'travelling-apothecary', [ME]);
  expect([hp(g)[0], g.i(g.players[0].support[0]).counters]).toEqual([25, 3]);
  play(g, 'travelling-apothecary', [ME]);
  use(g, 'the-overflowing-cup', [EN]);
  expect([hp(g)[1], g.i(g.players[0].support[0]).counters]).toEqual([18, 0]);
});
t('judge-of-small-errors', () => {
  const g = duel({ board: ['judge-of-small-errors'], support: ['snarewire'] }, { board: ['mouse'] });
  end(g);
  g.apply({ t: 'attack', i: g.creatures(1)[0], tgt: ME });
  expect(hp(g)).toEqual([25, 22]);
});
t('vacant-crown', () => {
  const g = duel({ hand: ['ember'], board: ['mouse'], support: ['vacant-crown'] });
  expect(stats(g, g.creatures(0)[0])).toBe('1/1');
  play(g, 'ember', [EN]);
  expect(stats(g, g.creatures(0)[0])).toBe('3/2');
});
t('motley-captain', () => {
  const g = duel({ hand: ['motley-captain'], board: ['tin-pup', 'cogling'] });
  play(g, 'motley-captain');
  expect(hand(g)).toBe(2);
});
t('the-shapeless', () => {
  const g = duel({ hand: ['tin-pup'], board: ['the-shapeless', 'alpha-tusker'] }, {}, { field: 'deep-frost' });
  const r = g.creatures(0)[0];
  expect([g.boltTargets(g.players[0].hand[0]), g.atk(r), stats(g, g.creatures(0)[1])]).toEqual([[r], 2, '2/4']);
});
t('nullblade-courier', () => {
  const g = duel({ hand: ['nullblade-courier'] }, { support: ['pitfall', 'loaded-dice'] });
  play(g, 'nullblade-courier', ['pitfall']);
  expect(ids(g, 1, 'support')).toEqual(['loaded-dice']);
});
t('censer-of-quiet', () => {
  const g = duel({ support: ['censer-of-quiet'], gy: ['mouse'] }, { gy: ['molt', 'skybreak'] });
  use(g, 'censer-of-quiet');
  expect([g.players[1].gy.length, g.players[1].banished.length, g.players[0].gy.length, hand(g)]).toEqual([0, 2, 2, 1]);
});
t('skybreak', () => {
  const g = duel({ hand: ['skybreak'] });
  play(g, 'skybreak', [EN]);
  expect(hp(g)[1]).toBe(20);
});
t('reset-the-table', () => {
  const g = duel({ hand: ['reset-the-table'], board: ['mouse'] }, { board: ['inkwyrm', 'ashen-matriarch'] });
  play(g, 'reset-the-table');
  expect([ids(g, 0), ids(g, 1)]).toEqual([[], []]);
});
t('singular-sage', () => {
  const g = duel({ hand: ['singular-sage'], deck: ['molt', 'skybreak', 'verdict', 'mouse'] });
  play(g, 'singular-sage');
  expect(hand(g)).toBe(3);
  const h = duel({ hand: ['singular-sage'], deck: ['molt', 'molt', 'verdict', 'mouse'] });
  play(h, 'singular-sage');
  expect(hand(h)).toBe(0);
});
t('verdict', () => {
  const g = duel({ hand: ['verdict'] }, { board: ['azhkar-the-maw-beneath'] });
  play(g, 'verdict');
  expect([ids(g, 1), hand(g, 1)]).toEqual([[], 1]);
});
t('keeper-of-the-last-page', () => {
  const g = duel({ hand: ['blood-price'], board: ['keeper-of-the-last-page'], deck: ['molt'] });
  play(g, 'blood-price');
  expect(g.winner).toBe(0);
});
t('travelling-apothecary', () => {
  const g = duel({ hp: 10, hand: ['travelling-apothecary'] });
  play(g, 'travelling-apothecary', [ME]);
  expect(hp(g)[0]).toBe(14);
});
t('vanguard-drummer', () => {
  const g = duel({ board: ['mouse', 'mouse', '', 'vanguard-drummer'] });
  expect(g.creatures(0).map((r) => stats(g, r))).toEqual(['3/2', '1/1', '1/3']);
});
t('the-lone-reed', () => {
  const g = duel({ board: ['the-lone-reed'] });
  const r = g.creatures(0)[0];
  g.apply({ t: 'attack', i: r, tgt: EN });
  g.apply({ t: 'attack', i: r, tgt: EN });
  expect([stats(g, r), hp(g)[1]]).toEqual(['5/6', 15]);
  const h = duel({ board: ['the-lone-reed', 'mouse'] });
  expect(stats(h, h.creatures(0)[0])).toBe('2/3');
});
t('open-market', () => {
  const g = duel({ hand: ['pack-howler', 'thornback-boar'] }, { hand: ['verdict'] }, { field: 'open-market' });
  const cost = () => g.players[0].hand.map((r) => g.cost(r));
  expect(cost()).toEqual([1, 2]);
  play(g, 'pack-howler');
  expect(cost()).toEqual([3]);
  expect(g.cost(g.players[1].hand[0])).toBe(3);
});
t('static-dynamo', () => {
  const g = duel({ hand: ['static-dynamo'], energy: 5 });
  play(g, 'static-dynamo');
  expect(g.players[0].energy).toBe(3);
});
t('dragons-hoard', () => {
  const g = duel({ hand: ['dragons-hoard'], energy: 2 });
  play(g, 'dragons-hoard');
  use(g, 'dragons-hoard');
  expect(g.players[0].energy).toBe(2);
});
t('red-moon', () => {
  const g = duel({ hand: ['red-moon'] });
  play(g, 'red-moon');
  expect([hp(g)[0], hand(g)]).toEqual([24, 1]);
});
t('open-market', () => {
  const g = duel({ hand: ['open-market'] });
  play(g, 'open-market');
  expect(hand(g)).toBe(1);
});
t('moonlit-altar', () => {
  const g = duel({ hand: ['moonlit-altar'] });
  play(g, 'moonlit-altar');
  expect(ids(g, 0)).toEqual(['candlebearer']);
});
t('wishing-well', () => {
  expect([...outcomes(30, (seed) => {
    const g = duel({ hand: ['wishing-well'] }, {}, { seed });
    play(g, 'wishing-well');
    return hand(g);
  })].sort()).toEqual([0, 1]);
});
