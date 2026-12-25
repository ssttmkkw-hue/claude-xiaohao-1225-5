import {
  anyone, anything, artifact, buff, choose, create, creature, dmg, draw, enemies, enemyHero, energy, foes, iff, pack, q, spell, surged, toHand, transform, counter,
} from './dsl';

/** Surge is on once you have cast another spell this turn. Small spells matter because of when, not what. */
export const spells = pack('spell', [
  creature('Spark Scribe', 1, 1, 1, 'Mage', 'Arrival: Add an Ember to your hand. (0: Deal 1 damage.)', {
    play: [create('ember')],
    roles: ['starter', 'extender'], also: ['chaos', 'dragon'],
    use: 'The Ember is a free spell to switch Surge on whenever you need it.',
    risk: 'Both halves are small.',
  }),
  spell('Arc Bolt', 1, 'Deal 2 damage to a creature. Surge: Also deal 2 damage to the enemy hero.', [
    choose(anyone(), 'harm', 'Deal 2 damage to…'), dmg(2, 't'), iff(surged, [dmg(2, enemyHero)]),
  ], {
    roles: ['removal', 'burn'],
    use: 'Cheap interaction early, reach late.',
    risk: 'Needs a creature to target.',
  }),
  spell('Quick Study', 1, 'Draw a card. Surge: Draw 2 instead.', [draw((g, c) => (surged(g, c) ? 2 : 1))], {
    roles: ['draw', 'extender'], also: ['neutral'],
    use: 'Cast it second. Any deck with a few free spells can run it.',
    risk: 'A slow cantrip on its own.',
  }),
  spell('Borrowed Spark', 0, 'Gain 1 energy. Surge: Draw a card.', [energy(1), iff(surged, [draw(1)])], {
    roles: ['extender', 'ramp'], also: ['ritual', 'dragon'],
    use: 'Pays for the next link in the chain. With Echoing Loom it comes back every turn.',
    risk: 'A wasted card outside of a chain.',
  }),
  spell('Rune Recall', 2, 'Return up to 2 spells that cost 1 or less from your graveyard to your hand.', [
    choose(q('gy', 'me', { type: 'spell', maxCost: 1 }), 'best', 'Return up to 2 spells', { n: 2, opt: true }), toHand('t'),
  ], {
    roles: ['recycling', 'extender'], also: ['undead', 'blood'],
    use: 'Doubles the chain. Milled spells are fair game, and each one leaving the graveyard is a trigger.',
    risk: 'Needs a stocked graveyard.',
  }),
  creature('Adept of the Second Verse', 2, 2, 2, 'Mage', 'After you cast your second spell in a turn, gain +1/+1.', {
    triggers: [{ on: 'spell', max: 1, cond: (_, c) => c.ev!.n === 2, do: [buff('self', 1, 1)] }],
    aiValue: 1, roles: ['starter', 'buff'],
    use: 'Grows every turn you manage two spells. Demands an answer early.',
    risk: 'Runs your hand dry.',
  }),
  creature('Kindlestorm Magus', 3, 2, 2, 'Mage', 'After you cast a spell, deal 1 damage to a random enemy.', {
    triggers: [{ on: 'spell', do: [dmg(1, enemies, true)] }],
    aiValue: 2.5, roles: ['build-around', 'burn', 'removal'], also: ['machine', 'chaos'],
    use: 'Every free spell becomes damage: Embers, Spare Parts, Borrowed Sparks.',
    risk: 'Random targets and a fragile body. Capped at 8 triggers per turn.',
  }),
  spell('Encore', 3, 'Cast copies of up to 3 other spells you cast this turn. Their targets are chosen for you.', [{ op: 'encore' }], {
    legendary: true, can: (g, p) => g.players[p].spellIds.some((s) => s !== 'encore'),
    aiWhen: (g, p) => g.players[p].spellIds.length >= 2,
    roles: ['finisher', 'build-around', 'copy'], also: ['blood', 'chaos'],
    use: 'The payoff for one gigantic turn. It copies the last three spells, so order matters: rituals, card draw, burn or worse ideas.',
    risk: 'Needs setup in the same turn, copies choose their own targets, and it never copies another Encore.',
  }),
  artifact('Echoing Loom', 3, 'The second spell you cast each turn returns to your hand (not tokens).', {
    triggers: [{ on: 'spell', max: 1, cond: (g, c) => c.ev!.n === 2 && g.i(c.ev!.i).zone === 'gy', do: [toHand('it')] }],
    aiValue: 2.5, roles: ['recycling', 'build-around'], also: ['artifact'],
    use: 'Sequence matters: cast a filler first and the spell you love second, every single turn.',
    risk: 'Only one spell per turn and two casts required.',
  }),
  creature('Index Owl', 3, 2, 2, ['Beast', 'Mage'], 'Arrival: Look at 3 spells in your deck and add one to your hand.', {
    play: [choose(q('deck', 'me', { type: 'spell' }), 'best', 'Take which spell?', { sample: 3 }), toHand('t')],
    roles: ['search', 'draw', 'bridge'], also: ['beast', 'ritual'],
    use: 'Consistency for any deck built around a few key spells.',
    risk: 'Shows three at random, so it is no perfect tutor.',
  }),
  creature('Unwritten Dragon', 2, 1, 4, ['Dragon', 'Mage'], 'After you cast 5 spells with this in play, it becomes a 7/7 Inkwyrm with Veil.', {
    triggers: [{ on: 'spell', do: [counter(1), iff((g, c) => g.i(c.src).counters >= 5, [transform('self', 'inkwyrm')])] }],
    aiValue: 2, roles: ['build-around', 'transform', 'bridge'], also: ['dragon'],
    use: 'A quest with a body. Free spells finish the story in two or three turns.',
    risk: 'Silence or removal erases the progress.',
  }),
  spell('Ruinous Thesis', 9, 'Deal 6 damage to any target. Costs 1 less for each different spell in your graveyard.', [
    choose(anything, 'harm', 'Deal 6 damage to…'), dmg(6, 't'),
  ], {
    selfCost: (g, p) => -new Set(g.players[p].gy.filter((r) => g.i(r).def.type === 'spell').map((r) => g.i(r).def.id)).size,
    roles: ['finisher', 'burn', 'cost control'], also: ['undead'],
    use: 'Rewards variety in your spell list instead of three copies of everything. Self-mill cites sources quickly.',
    risk: 'Dead for the first several turns.',
  }),
  creature('Professor Loophole', 3, 2, 4, 'Mage', 'Your Surge bonuses are always on. After you cast your third spell in a turn, draw a card.', {
    statics: [{ k: 'flag', f: 'alwaysSurge' }],
    triggers: [{ on: 'spell', max: 1, cond: (_, c) => c.ev!.n === 3, do: [draw(1)] }],
    legendary: true, aiValue: 2, roles: ['build-around', 'extender'],
    use: 'Every Surge card becomes simply better on its own.',
    risk: 'One copy, four health.',
  }),
  creature('Rune-Fed Toad', 3, 2, 3, 'Beast', 'Whenever any player casts a spell, gain +1/+1.', {
    triggers: [{ on: 'spell', who: 'any', do: [buff('self', 1, 1)] }],
    aiValue: 1.5, roles: ['buff', 'build-around', 'bridge'], also: ['beast', 'blood'],
    use: 'Grows on the enemy\'s spells too. Evolve or fuse it once it is fat.',
    risk: 'Dies to the first removal spell, which at least feeds it.',
  }),
  spell('Pages Aflame', 3, 'Deal 2 damage to all creatures. Surge: Only to enemy creatures.', [
    iff(surged, [dmg(2, foes())], [dmg(2, anyone())]),
  ], {
    roles: ['removal', 'control'], also: ['blood', 'weather'],
    use: 'Hitting your own creatures is sometimes the plan.',
    risk: 'Symmetrical when you are out of cheap spells.',
  }),
]);
