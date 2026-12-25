import { expect } from 'vitest';
import { KW } from '../src/engine/types';
import { EN, ME, duel, end, find, ids, play, stats, use } from './helpers';
import { t } from './coverage';

const hp = (g: ReturnType<typeof duel>) => [g.players[0].hp, g.players[1].hp];

// ---------- Dragon ----------
t('clutch-egg', () => {
  const g = duel({ board: ['', '', '', 'clutch-egg'], deck: ['mouse', 'thermal-drake', 'brood-tender', 'hoardfire-drake'] });
  end(g); end(g);
  expect(ids(g, 0)).toEqual(['thermal-drake']);
  expect(g.canAttack(find(g, 'thermal-drake', 0))).toBe(true);
  expect(ids(g, 0, 'gy')).toContain('clutch-egg');
});
t('brood-tender', () => {
  const g = duel({ hand: ['brood-tender'], deck: ['runescale-wyrm', 'worldscar-dragon', 'thermal-drake'] });
  play(g, 'brood-tender', ['worldscar-dragon']);
  expect(ids(g, 0, 'hand')).toEqual(['worldscar-dragon']);
});
t('thermal-drake', () => {
  const g = duel({ board: ['thermal-drake', '', '', '', 'thermal-drake'] });
  const [f, b] = g.creatures(0);
  expect([g.has(f, KW.guard), g.has(f, KW.reach), stats(g, f)]).toEqual([true, false, '3/3']);
  expect([g.has(b, KW.guard), g.has(b, KW.reach), stats(g, b)]).toEqual([false, true, '2/3']);
});
t('molt', () => {
  const g = duel({ hand: ['molt', 'molt'], board: ['cogling', 'toad'], deck: ['overclocker', 'arc-cannon', 'colossus-frame'] });
  play(g, 'molt', ['cogling']);
  expect(ids(g, 0)).toEqual(['overclocker', 'toad']);
  play(g, 'molt', ['toad']);
  expect(stats(g, find(g, 'toad', 0))).toBe('3/3');
});
t('genealogist-of-flame', () => {
  const g = duel({ hand: ['molt', 'molt', 'molt'], board: ['genealogist-of-flame', 'toad'] });
  for (let k = 0; k < 3; k++) play(g, 'molt', ['toad']);
  expect(g.players[0].hand.length).toBe(2);
});
t('hoardfire-drake', () => {
  const g = duel({ hand: ['hoardfire-drake'], board: ['whelp', 'the-shapeless'] }, { board: ['worldscar-dragon'] });
  play(g, 'hoardfire-drake');
  expect(stats(g, find(g, 'worldscar-dragon', 1))).toBe('7/4');
});
t('ashen-matriarch', () => {
  const g = duel({ board: ['ashen-matriarch'] });
  end(g);
  expect(ids(g, 0)).toEqual(['ashen-matriarch', 'whelp']);
});
t('gravewing', () => {
  const g = duel({ hand: ['molt'], board: ['toad'], gy: ['gravewing'] });
  play(g, 'molt');
  expect(ids(g, 0, 'hand')).toEqual(['gravewing']);
});
t('ember-reliquary', () => {
  const g = duel({ hand: ['ashen-matriarch', 'pack-howler'], support: ['ember-reliquary'] });
  play(g, 'pack-howler');
  expect(g.players[0].stored).toBe(0);
  play(g, 'ashen-matriarch');
  expect(g.players[0].stored).toBe(2);
});
t('dragons-hoard', () => {
  const g = duel({ support: ['dragons-hoard'], energy: 1 });
  expect(g.canUse(find(g, 'dragons-hoard', 0, 'support'))).toBe(false);
  end(g); end(g); end(g); end(g);
  const before = g.players[0].energy;
  use(g, 'dragons-hoard');
  expect(g.players[0].energy).toBe(before + 3);
  expect(ids(g, 0, 'gy')).toContain('dragons-hoard');
});
t('wingshadow', () => {
  const g = duel({ hand: ['wingshadow', 'wingshadow'] }, { board: ['worldscar-dragon'] });
  play(g, 'wingshadow');
  expect(stats(g, find(g, 'worldscar-dragon', 1))).toBe('7/5');
  const h = duel({ hand: ['wingshadow'], board: ['worldscar-dragon'] }, { board: ['worldscar-dragon'] });
  play(h, 'wingshadow');
  expect(stats(h, find(h, 'worldscar-dragon', 1))).toBe('7/3');
});
t('keeper-of-old-skins', () => {
  const g = duel({ hand: ['molt'], board: ['keeper-of-old-skins', 'cogling'], deck: ['overclocker'] });
  play(g, 'molt', ['cogling']);
  expect(stats(g, find(g, 'overclocker', 0))).toBe('3/4');
});
t('runescale-wyrm', () => {
  const g = duel({ hand: ['runescale-wyrm', 'ember', 'ember'] });
  const w = find(g, 'runescale-wyrm', 0, 'hand');
  expect(g.cost(w)).toBe(7);
  play(g, 'ember', [EN]); play(g, 'ember', [EN]);
  expect(g.cost(w)).toBe(5);
});
t('twinhead-regent', () => {
  const g = duel({ hand: ['twinhead-regent'], board: ['whelp', 'whelp', 'mouse'], deck: ['thermal-drake', 'brood-tender'] });
  play(g, 'twinhead-regent');
  expect(ids(g, 0).sort()).toEqual(['brood-tender', 'mouse', 'thermal-drake', 'twinhead-regent']);
});
t('worldscar-dragon', () => {
  const g = duel({ hand: ['cull-the-weak'], board: ['worldscar-dragon'] });
  expect(g.has(find(g, 'worldscar-dragon', 0), KW.overrun)).toBe(true);
  play(g, 'cull-the-weak');
  expect(ids(g, 0)).toEqual(['clutch-egg']);
});
t('vharoth-the-first-flame', () => {
  const g = duel({ hand: ['vharoth-the-first-flame', 'molt', 'molt'], board: ['toad'] });
  play(g, 'molt'); play(g, 'molt');
  const v = find(g, 'vharoth-the-first-flame', 0, 'hand');
  expect(g.cost(v)).toBe(8);
  g.players[0].energy = 8;
  play(g, 'vharoth-the-first-flame');
  expect(g.canAttack(v)).toBe(true);
});

// ---------- Undead ----------
t('grave-tender', () => {
  const g = duel({ hand: ['grave-tender'] });
  play(g, 'grave-tender');
  expect([g.players[0].gy.length, g.players[0].deck.length]).toEqual([2, 8]);
});
t('restless-bones', () => {
  const g = duel({ gy: ['restless-bones'] });
  play(g, 'restless-bones', [], { from: 'gy' });
  expect(ids(g, 0)).toEqual(['restless-bones']);
  expect(g.players[0].energy).toBe(8);
});
t('corpse-cartographer', () => {
  const g = duel({ hand: ['corpse-cartographer'], deck: ['molt', 'azhkar-the-maw-beneath', 'mouse'] });
  play(g, 'corpse-cartographer', ['azhkar-the-maw-beneath']);
  expect(ids(g, 0, 'gy')).toEqual(['azhkar-the-maw-beneath']);
});
t('shallow-grave', () => {
  const g = duel({ hand: ['shallow-grave'], gy: ['burrow-mouse', 'worldscar-dragon'] });
  play(g, 'shallow-grave');
  expect(ids(g, 0).sort()).toEqual(['burrow-mouse', 'mouse']);
});
t('open-the-barrow', () => {
  const g = duel({ hand: ['open-the-barrow'], gy: ['worldscar-dragon'] });
  play(g, 'open-the-barrow');
  expect(ids(g, 0)).toEqual(['worldscar-dragon']);
  expect(hp(g)).toEqual([17, 25]);
});
t('marrow-collector', () => {
  const g = duel({ hand: ['cull-the-weak', 'cull-the-weak', 'ashen-matriarch', 'pack-howler'], board: ['marrow-collector', 'mouse', 'toad'] });
  play(g, 'cull-the-weak', ['mouse']); play(g, 'cull-the-weak', ['toad']);
  expect(g.cost(find(g, 'ashen-matriarch', 0, 'hand'))).toBe(3);
  play(g, 'ashen-matriarch');
  expect(g.cost(find(g, 'pack-howler', 0, 'hand'))).toBe(2);
});
t('barrow-architect', () => {
  const g = duel({ hand: ['shallow-grave'], board: ['barrow-architect'], gy: ['pack-howler', 'restless-bones'] });
  play(g, 'shallow-grave', ['pack-howler']);
  play(g, 'restless-bones', [], { from: 'gy' });
  expect(ids(g, 0).filter((x) => x === 'cogling').length).toBe(2);
});
t('lich-of-the-ledger', () => {
  const g = duel({ board: ['lich-of-the-ledger'], gy: ['pack-howler', 'thornback-boar'] });
  const r = play(g, 'pack-howler', [], { from: 'gy' });
  expect(g.players[0].energy).toBe(8);
  expect(g.whyNot(find(g, 'thornback-boar', 0, 'gy'))).not.toBeNull();
  g.kill([r], false);
  expect(ids(g, 0, 'banished')).toEqual(['pack-howler']);
});
t('banshee-choir', () => {
  const g = duel({ hand: ['cull-the-weak'], board: ['banshee-choir'] }, { board: ['warren-mother', '', '', 'warren-mother'] });
  play(g, 'cull-the-weak');
  expect(g.creatures(1).map((r) => g.hp(r))).toEqual([2, 4]);
});
t('twin-toll-bell', () => {
  const g = duel({ hand: ['cull-the-weak'], board: ['banshee-choir'], support: ['twin-toll-bell'] }, { board: ['ashen-matriarch'] });
  play(g, 'cull-the-weak');
  expect(stats(g, find(g, 'ashen-matriarch', 1))).toBe('3/2');
});
t('nesting-ghoul', () => {
  const g = duel({ hand: ['cull-the-weak'], board: ['nesting-ghoul'], gy: ['grave-tender', 'thornback-boar', 'worldscar-dragon'] });
  play(g, 'cull-the-weak');
  expect(ids(g, 0)).toEqual(['thornback-boar']);
});
t('muster-the-forgotten', () => {
  const g = duel({ hand: ['muster-the-forgotten'], gy: ['tin-pup', 'pack-howler', 'eager-imp', 'molt'] });
  play(g, 'muster-the-forgotten');
  expect(ids(g, 0)).toEqual(['revenant', 'revenant', 'revenant']);
});
t('grave-glutton', () => {
  const g = duel({ hand: ['grave-glutton'], gy: ['molt'] }, { gy: ['worldscar-dragon', 'ember'] });
  play(g, 'grave-glutton', ['worldscar-dragon', 'molt', 'done']);
  expect(stats(g, find(g, 'grave-glutton', 0))).toBe('4/5');
  expect(ids(g, 1, 'banished')).toEqual(['worldscar-dragon']);
});
t('river-of-return', () => {
  const g = duel({ hand: ['reset-the-table'], board: ['pack-howler', 'burrow-mouse'] }, { board: ['mouse', 'thornback-boar'] }, { field: 'river-of-return' });
  play(g, 'reset-the-table');
  expect(ids(g, 0, 'hand')).toEqual(['pack-howler']);
  expect(ids(g, 1, 'hand')).toEqual(['thornback-boar']);
  const h = duel({ hand: ['river-of-return'], gy: ['molt', 'worldscar-dragon', 'pack-howler'] });
  play(h, 'river-of-return', ['worldscar-dragon']);
  expect(ids(h, 0, 'hand')).toEqual(['worldscar-dragon']);
});
t('second-dawn', () => {
  const g = duel({ hand: ['reset-the-table', 'second-dawn'], board: ['pack-howler', 'thornback-boar'], gy: ['worldscar-dragon'] }, { board: ['mouse'] });
  g.players[0].energy = 20;
  expect(g.whyNot(find(g, 'second-dawn', 0, 'hand'))).toMatch(/condition/);
  play(g, 'reset-the-table'); play(g, 'second-dawn');
  expect(ids(g, 0).sort()).toEqual(['pack-howler', 'thornback-boar']);
  expect(ids(g, 1)).toEqual([]);
});
t('ossuary-titan', () => {
  const g = duel({ hand: ['ossuary-titan'], gy: ['mouse', 'mouse', 'pack-howler', 'molt'] });
  expect(g.cost(find(g, 'ossuary-titan', 0, 'hand'))).toBe(6);
  play(g, 'ossuary-titan');
  expect(g.has(find(g, 'ossuary-titan', 0), KW.guard)).toBe(true);
});

// ---------- Machine ----------
t('tin-pup', () => {
  const g = duel({ hand: ['cull-the-weak'], board: ['tin-pup'], deck: [] });
  play(g, 'cull-the-weak');
  expect(ids(g, 0, 'hand')).toEqual(['spare-part']);
});
t('arc-cannon', () => {
  const g = duel({ board: ['', '', '', 'arc-cannon'] }, { board: ['warren-mother'] });
  g.apply({ t: 'attack', i: find(g, 'arc-cannon', 0), tgt: find(g, 'warren-mother', 1) });
  expect(hp(g)[1]).toBe(24);
});
t('bulwark-plating', () => {
  const g = duel({ hand: ['bulwark-plating'], board: ['cogling'] });
  play(g, 'bulwark-plating', [], { bolt: find(g, 'cogling', 0) });
  const r = find(g, 'cogling', 0);
  expect([stats(g, r), g.has(r, KW.guard), g.has(r, KW.shield)]).toEqual(['1/4', true, true]);
});
t('siphon-coil', () => {
  const g = duel({ hp: 10, hand: ['siphon-coil'], board: ['relic-golem'] });
  const r = find(g, 'relic-golem', 0);
  play(g, 'siphon-coil', [], { bolt: r });
  g.apply({ t: 'attack', i: r, tgt: EN });
  expect(hp(g)).toEqual([16, 19]);
});
t('overclocker', () => {
  const g = duel({ hand: ['overclocker'], board: ['cogling', 'cogling', 'cogling', 'cogling'], energy: 5 });
  play(g, 'overclocker');
  expect(g.players[0].energy).toBe(5);
});
t('static-dynamo', () => {
  const g = duel({ board: ['', '', '', 'static-dynamo'], energy: 5 });
  end(g); end(g);
  expect(g.players[0].energy).toBe(7);
});
t('blueprint-wall', () => {
  const g = duel({ hand: ['tin-pup', 'tin-pup', 'tin-pup'], board: ['cogling'], support: ['blueprint-wall'] });
  for (let k = 0; k < 3; k++) play(g, 'tin-pup', [], { bolt: find(g, 'cogling', 0) });
  expect(g.players[0].hand.length).toBe(2);
});
t('junkyard-crane', () => {
  const g = duel({ hand: ['junkyard-crane'], gy: ['molt', 'loaded-dice', 'tin-pup', 'pack-howler'] });
  play(g, 'junkyard-crane', ['loaded-dice']);
  expect(ids(g, 0, 'hand')).toEqual(['loaded-dice']);
});
t('colossus-frame', () => {
  const g = duel({ hand: ['colossus-frame'], gy: ['arc-cannon', 'bulwark-plating', 'pack-howler'] });
  play(g, 'colossus-frame', ['arc-cannon', 'bulwark-plating']);
  const r = find(g, 'colossus-frame', 0);
  expect(stats(g, r)).toBe('6/10');
  expect([g.has(r, KW.reach), g.has(r, KW.shield)]).toEqual([true, true]);
  expect(ids(g, 0, 'banished').sort()).toEqual(['arc-cannon', 'bulwark-plating']);
});
t('strip-for-parts', () => {
  const g = duel({ hand: ['strip-for-parts'], support: ['loaded-dice'], board: ['mouse'], deck: ['molt'] });
  play(g, 'strip-for-parts', ['loaded-dice']);
  expect(ids(g, 0, 'hand').sort()).toEqual(['molt', 'spare-part', 'spare-part']);
  expect(ids(g, 0, 'support')).toEqual([]);
});
t('boiler-foreman', () => {
  const g = duel({ hand: ['cull-the-weak'], board: ['boiler-foreman', 'mouse'], energy: 3 });
  play(g, 'cull-the-weak', ['mouse']);
  expect(g.players[0].energy).toBe(3);
});
t('cogling-press', () => {
  const g = duel({ hand: ['bulwark-plating'], board: ['cogling-press'] });
  play(g, 'bulwark-plating', [], { bolt: find(g, 'cogling-press', 0) });
  end(g);
  const r = find(g, 'cogling', 0);
  expect([g.has(r, KW.guard), g.has(r, KW.shield), stats(g, r)]).toEqual([true, true, '1/1']);
});
t('gestalt-prime', () => {
  const g = duel({ hand: ['gestalt-prime'], board: ['arc-cannon', 'siphon-coil', 'mouse'] });
  play(g, 'gestalt-prime', ['arc-cannon', 'siphon-coil']);
  const r = find(g, 'gestalt-prime', 0);
  expect(stats(g, r)).toBe('5/6');
  expect([g.has(r, KW.reach), g.has(r, KW.drain)]).toEqual([true, true]);
  expect(ids(g, 0)).toEqual(['mouse', 'gestalt-prime']);
  end(g); end(g);
  g.apply({ t: 'attack', i: r, tgt: EN });
  expect(hp(g)[1]).toBe(25 - 5 - 1);
});
t('scrap-magnet', () => {
  const g = duel({ hand: ['scrap-magnet'] }, { support: ['static-dynamo', 'loaded-dice'].slice(1) });
  play(g, 'scrap-magnet');
  expect([ids(g, 0, 'support'), ids(g, 1, 'support')]).toEqual([['loaded-dice'], []]);
  expect(g.flag(0, 'luckyRolls')).toBe(true);
});
t('rush-order', () => {
  const g = duel({ hand: ['rush-order', 'overclocker', 'pack-howler'] });
  play(g, 'rush-order');
  expect(ids(g, 0)).toEqual(['cogling', 'cogling']);
  expect([g.cost(find(g, 'overclocker', 0, 'hand')), g.cost(find(g, 'pack-howler', 0, 'hand'))]).toEqual([2, 2]);
});

// ---------- Spell ----------
t('spark-scribe', () => {
  const g = duel({ hand: ['spark-scribe'] });
  play(g, 'spark-scribe');
  play(g, 'ember', [EN]);
  expect(hp(g)).toEqual([25, 24]);
});
t('arc-bolt', () => {
  const g = duel({ hand: ['arc-bolt', 'arc-bolt'] }, { board: ['ashen-matriarch'] });
  play(g, 'arc-bolt');
  expect(hp(g)[1]).toBe(25);
  play(g, 'arc-bolt');
  expect(hp(g)[1]).toBe(23);
  expect(stats(g, find(g, 'ashen-matriarch', 1))).toBe('3/2');
});
t('quick-study', () => {
  const g = duel({ hand: ['quick-study', 'quick-study'] });
  play(g, 'quick-study');
  expect(g.players[0].hand.length).toBe(2);
  play(g, 'quick-study');
  expect(g.players[0].hand.length).toBe(3);
});
t('borrowed-spark', () => {
  const g = duel({ hand: ['borrowed-spark', 'borrowed-spark'], energy: 3 });
  play(g, 'borrowed-spark');
  expect([g.players[0].energy, g.players[0].hand.length]).toEqual([4, 1]);
  play(g, 'borrowed-spark');
  expect([g.players[0].energy, g.players[0].hand.length]).toEqual([5, 1]);
});
t('rune-recall', () => {
  const g = duel({ hand: ['rune-recall'], gy: ['inversion', 'molt', 'arc-bolt', 'skybreak', 'quick-study'] });
  play(g, 'rune-recall', ['inversion', 'quick-study']);
  expect(ids(g, 0, 'hand')).toEqual(['inversion', 'quick-study']);
});
t('adept-of-the-second-verse', () => {
  const g = duel({ hand: ['ember', 'ember', 'ember'], board: ['adept-of-the-second-verse'] });
  for (let k = 0; k < 3; k++) play(g, 'ember', [EN]);
  expect(stats(g, find(g, 'adept-of-the-second-verse', 0))).toBe('3/3');
});
t('kindlestorm-magus', () => {
  const g = duel({ hand: ['ember', 'spare-part'], board: ['kindlestorm-magus'] });
  play(g, 'ember', [EN]); play(g, 'spare-part');
  expect(hp(g)[1]).toBe(22);
});
t('encore', () => {
  const g = duel({ hand: ['encore', 'ember', 'blood-price'] });
  play(g, 'ember', [EN]); play(g, 'blood-price'); play(g, 'encore');
  expect(hp(g)).toEqual([19, 23]);
  expect(g.players[0].hand.length).toBe(4);
});
t('echoing-loom', () => {
  const g = duel({ hand: ['molt', 'skybreak', 'arc-bolt'], board: ['toad'], support: ['echoing-loom'] });
  play(g, 'molt'); play(g, 'skybreak', [EN]);
  expect(ids(g, 0, 'hand')).toEqual(['arc-bolt', 'skybreak']);
});
t('index-owl', () => {
  const g = duel({ hand: ['index-owl'], deck: ['mouse', 'molt', 'skybreak', 'pack-howler'] });
  play(g, 'index-owl', ['skybreak']);
  expect(ids(g, 0, 'hand')).toEqual(['skybreak']);
});
t('unwritten-dragon', () => {
  const g = duel({ hand: Array(6).fill('ember'), board: ['unwritten-dragon'] });
  for (let k = 0; k < 6; k++) play(g, 'ember', [EN]);
  const r = find(g, 'inkwyrm', 0);
  expect([stats(g, r), g.has(r, KW.veil), g.canAttack(r)]).toEqual(['7/7', true, true]);
});
t('ruinous-thesis', () => {
  const g = duel({ hand: ['ruinous-thesis'], gy: ['molt', 'molt', 'arc-bolt', 'mouse'] });
  expect(g.cost(find(g, 'ruinous-thesis', 0, 'hand'))).toBe(7);
  play(g, 'ruinous-thesis', [EN]);
  expect(hp(g)[1]).toBe(19);
});
t('professor-loophole', () => {
  const g = duel({ hand: ['quick-study', 'ember', 'ember'], board: ['professor-loophole'] });
  play(g, 'quick-study');
  expect(g.players[0].hand.length).toBe(4);
  play(g, 'ember', [EN]); play(g, 'ember', [EN]);
  expect(g.players[0].hand.length).toBe(3);
});
t('rune-fed-toad', () => {
  const g = duel({ board: ['rune-fed-toad'] }, { hand: ['ember'] });
  end(g);
  play(g, 'ember', [ME]);
  expect(stats(g, find(g, 'rune-fed-toad', 0))).toBe('3/4');
});
t('pages-aflame', () => {
  const g = duel({ hand: ['pages-aflame', 'pages-aflame'], board: ['ashen-matriarch'] }, { board: ['ashen-matriarch'] });
  play(g, 'pages-aflame'); play(g, 'pages-aflame');
  expect([stats(g, g.creatures(0)[0]), stats(g, g.creatures(1)[0])]).toEqual(['3/4', '3/2']);
});

// ---------- Beast ----------
t('burrow-mouse', () => {
  const g = duel({ hand: ['burrow-mouse'] });
  play(g, 'burrow-mouse');
  expect(ids(g, 0).sort()).toEqual(['burrow-mouse', 'mouse']);
});
t('pack-howler', () => {
  const g = duel({ hand: ['pack-howler'], board: ['mouse', 'cogling'] });
  play(g, 'pack-howler');
  expect([stats(g, find(g, 'mouse', 0)), stats(g, find(g, 'cogling', 0)), stats(g, find(g, 'pack-howler', 0))]).toEqual(['2/1', '2/1', '2/2']);
  end(g);
  expect(stats(g, find(g, 'mouse', 0))).toBe('1/1');
});
t('warren-mother', () => {
  const g = duel({ board: ['', '', '', 'warren-mother'] });
  end(g); end(g);
  expect(ids(g, 0)).toEqual(['mouse', 'warren-mother']);
});
t('alpha-tusker', () => {
  const g = duel({ board: ['alpha-tusker', 'mouse', 'toad', 'cogling'] });
  expect(stats(g, find(g, 'alpha-tusker', 0))).toBe('5/4');
});
t('rat-kings-shadow', () => {
  const g = duel({ board: ['rat-kings-shadow', 'mouse', 'cogling'] });
  expect(stats(g, find(g, 'rat-kings-shadow', 0))).toBe('3/3');
});
t('skitterqueen', () => {
  const g = duel({ hand: ['cull-the-weak'], board: ['skitterqueen', 'cogling'] });
  play(g, 'cull-the-weak', ['cogling']);
  expect(ids(g, 0).sort()).toEqual(['mouse', 'skitterqueen']);
});
t('stampede', () => {
  const g = duel({ hand: ['stampede'], board: ['mouse', '', '', 'mouse'] });
  play(g, 'stampede');
  const back = g.players[0].slots[3];
  expect([stats(g, back), g.canAttack(back)]).toEqual(['3/1', true]);
});
t('cull-the-weak', () => {
  const g = duel({ hand: ['cull-the-weak'], board: ['mouse'] });
  play(g, 'cull-the-weak');
  expect([g.creatures(0).length, g.players[0].hand.length, g.players[0].sacs]).toEqual([0, 2, 1]);
});
t('litter', () => {
  const g = duel({ hand: ['litter'], board: ['grave-tender'] });
  play(g, 'litter');
  expect(g.creatures(0).map((r) => stats(g, r))).toEqual(['1/2', '1/1', '1/1']);
  expect(g.players[0].gy.length).toBe(1 + 4);
});
t('banner-of-the-nameless', () => {
  const g = duel({ hand: ['burrow-mouse'], support: ['banner-of-the-nameless'] });
  play(g, 'burrow-mouse');
  expect([stats(g, find(g, 'burrow-mouse', 0)), stats(g, find(g, 'mouse', 0))]).toEqual(['1/1', '2/2']);
});
t('great-migration', () => {
  const g = duel({ hand: ['great-migration'], board: ['pack-howler', 'thornback-boar', 'mouse'] });
  play(g, 'great-migration', ['pack-howler', 'thornback-boar']);
  expect(g.players[0].hand.map((r) => g.cost(r))).toEqual([0, 1]);
  end(g);
  expect(g.players[0].hand.map((r) => g.cost(r))).toEqual([2, 3]);
});
t('carrion-flock', () => {
  const g = duel({ hand: ['reset-the-table'], board: ['mouse', 'mouse'], gy: ['carrion-flock'] }, { board: ['mouse'] });
  play(g, 'reset-the-table');
  end(g);
  expect(ids(g, 0)).toEqual(['carrion-flock']);
});
t('elder-grove-stag', () => {
  const g = duel({ hand: ['elder-grove-stag'], board: ['mouse', 'cogling'], deck: ['pack-howler', 'arc-cannon', 'thornback-boar'] });
  play(g, 'elder-grove-stag', ['mouse', 'cogling']);
  expect(ids(g, 0).sort()).toEqual(['arc-cannon', 'elder-grove-stag', 'pack-howler']);
});
t('den-matron', () => {
  const g = duel({ board: ['den-matron', '', '', 'mouse'] });
  expect(g.canAttack(g.players[0].slots[3])).toBe(true);
});
t('wild-communion', () => {
  const g = duel({ hand: ['wild-communion'], board: ['mouse', 'mouse', 'mouse'] });
  play(g, 'wild-communion');
  expect(g.players[0].hand.length).toBe(3);
});
t('thornback-boar', () => {
  const g = duel({ hand: ['ember'], board: ['thornback-boar'] });
  play(g, 'ember', ['thornback-boar']);
  expect(hp(g)[1]).toBe(23);
});

// ---------- Trap ----------
t('snare-apprentice', () => {
  const g = duel({ hand: ['snare-apprentice'], deck: ['mouse', 'pitfall', 'snarewire'] });
  play(g, 'snare-apprentice', ['pitfall']);
  expect(ids(g, 0, 'hand')).toEqual(['pitfall']);
});
t('snarewire', () => {
  const g = duel({ board: ['worldscar-dragon'] }, { support: ['snarewire'] });
  g.apply({ t: 'attack', i: find(g, 'worldscar-dragon', 0), tgt: EN });
  expect(hp(g)[1]).toBe(25);
  expect(g.i(find(g, 'worldscar-dragon', 0)).frozen).toBeGreaterThan(0);
});
t('pitfall', () => {
  const g = duel({ hand: ['pack-howler', 'hoardfire-drake', 'azhkar-the-maw-beneath'] }, { support: ['pitfall'] });
  play(g, 'pack-howler');
  expect(ids(g, 1, 'support')).toEqual(['pitfall']);
  g.players[0].energy = 10;
  play(g, 'azhkar-the-maw-beneath');
  expect(ids(g, 0)).toEqual(['pack-howler']);
});
t('counterscript', () => {
  const g = duel({ hand: ['skybreak'] }, { support: ['counterscript'] });
  play(g, 'skybreak');
  expect(hp(g)[1]).toBe(25);
  expect(ids(g, 0, 'gy')).toEqual(['skybreak']);
  expect(g.players[0].energy).toBe(6);
});
t('mirrored-ward', () => {
  const g = duel({ board: ['ashen-matriarch', 'alpha-tusker', '', 'mouse'] }, { support: ['mirrored-ward'] });
  g.apply({ t: 'attack', i: find(g, 'ashen-matriarch', 0), tgt: EN });
  expect(hp(g)[1]).toBe(25);
  expect(g.creatures(0).map((r) => g.hp(r))).toEqual([3, 1, 1]);
});
t('border-patrol', () => {
  const g = duel({ hand: ['shallow-grave', 'pack-howler'], gy: ['thornback-boar'] }, { support: ['border-patrol'] });
  play(g, 'pack-howler');
  play(g, 'shallow-grave');
  expect(ids(g, 0)).toEqual(['pack-howler']);
  expect(ids(g, 0, 'banished')).toEqual(['thornback-boar']);
});
t('curfew', () => {
  const g = duel({ hand: ['ember', 'ember', 'ember', 'ember', 'ember'] }, { support: ['curfew'] });
  for (let k = 0; k < 4; k++) { expect(g.active).toBe(0); play(g, 'ember', [EN]); }
  expect(g.active).toBe(1);
  expect(hp(g)[1]).toBe(21);
});
t('sealed-letter', () => {
  const g = duel({}, { support: ['sealed-letter'] });
  end(g);
  expect(g.players[1].hand.length).toBe(3);
  expect(ids(g, 1, 'support')).toEqual([]);
});
t('ambush-den', () => {
  const g = duel({ board: ['pack-howler'] }, { support: ['ambush-den'] });
  g.apply({ t: 'attack', i: find(g, 'pack-howler', 0), tgt: EN });
  expect(ids(g, 1)).toEqual(['den-wolf', 'den-wolf']);
  expect(hp(g)[1]).toBe(23);
});
t('patient-sentinel', () => {
  const g = duel({ board: ['patient-sentinel'], support: ['pitfall', 'curfew', 'loaded-dice'] });
  expect(stats(g, find(g, 'patient-sentinel', 0))).toBe('3/5');
});
t('trapsmiths-ledger', () => {
  const g = duel({ board: ['pack-howler'] }, { support: ['trapsmiths-ledger', 'snarewire'], hp: 20 });
  g.apply({ t: 'attack', i: find(g, 'pack-howler', 0), tgt: EN });
  expect([g.players[1].hand.length, g.players[1].hp]).toEqual([1, 22]);
});
t('ysolde-keeper-of-keys', () => {
  const g = duel({ board: ['pack-howler'] }, { board: ['ysolde-keeper-of-keys'], support: ['snarewire'], deck: ['snarewire', 'pitfall', 'mouse'] });
  g.apply({ t: 'attack', i: find(g, 'pack-howler', 0), tgt: EN });
  expect(ids(g, 1, 'support')).toEqual(['pitfall']);
});
t('law-of-small-blades', () => {
  const g = duel({ board: ['worldscar-dragon', 'pack-howler'] }, {}, { field: 'law-of-small-blades' });
  expect(g.creatures(0).map((r) => g.canAttack(r))).toEqual([false, true]);
});
t('oubliette', () => {
  const g = duel({ hand: ['oubliette'] }, { board: ['pack-howler', 'mouse'], hand: ['nullblade-courier'] });
  play(g, 'oubliette', ['pack-howler']);
  expect(ids(g, 1)).toEqual(['mouse']);
  end(g);
  g.players[1].energy = 10;
  play(g, 'nullblade-courier');
  expect(ids(g, 1).sort()).toEqual(['mouse', 'nullblade-courier', 'pack-howler']);
});
t('vigil', () => {
  const g = duel({ hand: ['vigil'], board: ['pack-howler'] });
  play(g, 'vigil');
  expect(g.players[0].hand.length).toBe(2);
  expect(g.canAttack(find(g, 'pack-howler', 0))).toBe(false);
  end(g); end(g);
  expect(g.canAttack(find(g, 'pack-howler', 0))).toBe(true);
});
t('the-long-siege', () => {
  const g = duel({ support: ['the-long-siege'] });
  for (let k = 0; k < 3; k++) { end(g); end(g); }
  expect(g.i(find(g, 'the-long-siege', 0, 'support')).counters).toBe(3);
  g.damage(0, ME, 1);
  end(g);
  expect(g.winner).toBeNull();
  end(g); end(g);
  expect([g.winner, g.winReason]).toEqual([0, 'The Long Siege']);
});
t('tollkeeper', () => {
  const g = duel({ hand: ['pack-howler', 'ember'] }, { board: ['tollkeeper'] });
  expect(g.cost(find(g, 'pack-howler', 0, 'hand'))).toBe(2);
  play(g, 'ember', [EN]);
  expect(g.cost(find(g, 'pack-howler', 0, 'hand'))).toBe(3);
});
