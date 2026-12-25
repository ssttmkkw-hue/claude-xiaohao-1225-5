import {
  anyone, become, choose, copy, creature, draw, exposed, field, foes, grant, kw, mine, pack, q, run, spell, steal, swapStats, toHand, as, pump, trap,
} from './dsl';

/** Phantoms borrow. Nothing they do is original, and that is why they fit in every deck. */
export const illusion = pack('illusion', [
  creature('Pickpocket Wisp', 2, 2, 2, 'Phantom', 'Arrival: Add a copy of a random card in your opponent\'s deck to your hand.', {
    play: [copy(q('deck', 'opp', undefined, { pick: 'random', n: 1 }), 'hand')],
    roles: ['starter', 'draw', 'copy'], also: ['chaos', 'neutral'],
    use: 'A card is a card. Seeing part of the enemy deck is a bonus.',
    risk: 'Stolen combo pieces may be useless alone.',
  }),
  spell('Afterimage', 2, 'Summon a Fleeting copy of a friendly creature with Swift. (Fleeting: dies at end of turn.)', [
    choose(mine(), 'best', 'Copy which creature?'), copy('t', 'board', 1, { asIs: true, kw: kw('swift', 'fleeting') }),
  ], {
    needsRoom: true, roles: ['copy', 'extender', 'burn'], also: ['ritual', 'undead', 'spell', 'dragon'],
    use: 'An extra attack, an extra Arrival, a free sacrifice and a Last Breath, all from one card.',
    risk: 'Needs something worth copying and a free slot.',
  }),
  creature('Mirror Shade', 4, 3, 3, 'Phantom', 'Arrival: You may turn this into a copy of another creature.', {
    play: [choose(anyone({ other: true }), 'best', 'Copy which creature?', { opt: true }), become('self', 't')],
    roles: ['copy', 'transform'], also: ['dragon', 'neutral'],
    use: 'Always as good as the best creature in play, buffs and all.',
    risk: 'Copied Arrivals do not trigger. Weak on an empty board.',
  }),
  creature('Hollow Mimic', 3, 3, 4, 'Phantom', 'Arrival: Gain the keywords and abilities of another creature.', {
    play: [choose(anyone({ other: true }), 'best', 'Learn from which creature?', { opt: true }), grant('self', 't')],
    roles: ['copy', 'build-around'], also: ['machine', 'dragon', 'neutral'],
    use: 'Two engines of the same kind, or one body with several. Bolted-on parts are copied too.',
    risk: 'Only as interesting as its teacher.',
  }),
  creature('The Mimic King', 6, 4, 6, 'Phantom', 'The Arrival abilities of your other creatures trigger twice.', {
    statics: [{ k: 'flag', f: 'doubleArrival' }],
    legendary: true, aiValue: 3, roles: ['build-around', 'copy'], also: ['beast', 'dragon', 'neutral', 'ritual'],
    use: 'Every deck is full of Arrivals. Revive, bounce or evolve while he watches.',
    risk: 'Six energy and he does nothing on the turn he lands.',
  }),
  spell('Borrowed Face', 3, 'Take control of an enemy creature until end of turn. It gains Swift this turn.', [
    choose(foes(), 'harm', 'Borrow which creature?'), steal('t', true), pump('t', 0, 0, kw('swift')),
  ], {
    can: (g, p) => g.hasRoom(p),
    roles: ['disruption', 'extender', 'build-around'], also: ['ritual', 'blood', 'artifact', 'machine'],
    use: 'Swing with it, then sacrifice, fuse, evolve or devour it before it goes home.',
    risk: 'Without an outlet it is one attack for a whole card.',
  }),
  spell('Turncoat Mask', 7, 'Take control of an enemy creature.', [choose(foes(), 'harm', 'Take which creature?'), steal('t')], {
    can: (g, p) => g.hasRoom(p),
    roles: ['removal', 'finisher'], also: ['neutral'],
    use: 'The most satisfying answer to a legendary.',
    risk: 'Slow, and Veil stops it.',
  }),
  spell('Recurring Dream', 2, 'Shuffle 3 copies of a friendly creature (not a token) into your deck. Draw a card.', [
    choose(mine({ token: false }), 'best', 'Dream of which creature?'), copy('t', 'deck', 3), draw(1),
  ], {
    roles: ['copy', 'recycling', 'build-around'], also: ['neutral', 'dragon', 'spell'],
    use: 'More of your best creature, and three shuffle triggers for The Overdue Library. Copies are also evolution targets.',
    risk: 'Slow, and dilutes a combo deck.',
  }),
  creature('Dreamkeeper', 3, 2, 4, 'Phantom', 'At the end of your turn, your Fleeting creatures lose Fleeting instead of dying.', {
    statics: [{ k: 'flag', f: 'keepFleeting' }],
    legendary: true, aiValue: 1.5, roles: ['build-around'], also: ['undead', 'neutral'],
    use: 'Afterimages and Hall of Mirrors stop being temporary. The copies stay forever.',
    risk: 'Useless without temporary creatures.',
  }),
  field('Hall of Mirrors', 2, 'The first creature each player plays each turn also gives them a 1/1 Fleeting copy.', {
    triggers: [
      { on: 'play', who: 'me', is: { type: 'creature' }, max: 1, cond: (g, c) => g.i(c.ev!.i).zone === 'board' && g.players[c.ev!.p].bodies === 1, do: [as([copy('it', 'board', 1, { stats: [1, 1], kw: kw('fleeting') })])] },
      { on: 'play', who: 'opp', is: { type: 'creature' }, max: 1, cond: (g, c) => g.i(c.ev!.i).zone === 'board' && g.players[c.ev!.p].bodies === 1, do: [as([copy('it', 'board', 1, { stats: [1, 1], kw: kw('fleeting') })])] },
    ],
    aiValue: 3, roles: ['build-around', 'copy', 'tokens'], also: ['ritual', 'undead', 'neutral'],
    use: 'Doubles one Arrival per turn and hands you a free sacrifice each time.',
    risk: 'Your opponent gets the same. Take more from it than they do.',
  }),
  creature('Paper Decoy', 1, 0, 3, 'Phantom', 'Guard. Last Breath: Return this to your hand. It costs 1 more for the rest of the game.', {
    kw: kw('guard'), selfCost: (g, _, i) => g.i(i).memo,
    lastBreath: [run((g, c) => { g.i(c.src).memo++; }), toHand('self'), run((g, c) => {
      // A Mimic that learned this has no price of its own to raise.
      const x = g.i(c.src);
      if (x.zone === 'hand' && !x.def.selfCost) x.costMod += x.memo;
    })],
    roles: ['defense', 'recycling'], also: ['ritual', 'trap'],
    use: 'An endless wall early, and a sacrifice that always comes back.',
    risk: 'Every return is pricier. Copies made on the board don\'t come back.',
  }),
  spell('Identity Theft', 3, 'Turn a friendly creature into a copy of another creature.', [
    choose(mine(), 'fodder', 'Change which creature?', { as: 'who' }), choose(anyone({ fresh: true }), 'best', 'Into a copy of…', { as: 'like' }),
    become({ named: 'who' }, { named: 'like' }),
  ], {
    can: (g, p) => g.creatures(p).length > 0 && g.creatures(p).length + exposed(g, p) > 1,
    roles: ['transform', 'copy'], also: ['beast', 'machine', 'dragon'],
    use: 'A Mouse that was ready to attack is now a Worldscar Dragon that is ready to attack.',
    risk: 'Two creatures must be in play.',
  }),
  creature('Copycat Familiar', 3, 2, 4, ['Phantom', 'Beast'], 'When your opponent casts a spell, add a copy to your hand (once per turn).', {
    triggers: [{ on: 'spell', who: 'opp', max: 1, do: [copy('it', 'hand')] }],
    aiValue: 1, roles: ['copy', 'draw', 'tech'], also: ['spell'],
    use: 'Makes opponents pay for every spell twice, and fuels your own Surge.',
    risk: 'Blank against creature decks.',
  }),
  spell('Thousandfold', 7, 'Fill your board with copies of a friendly creature.', [choose(mine(), 'best', 'Copy which creature?'), copy('t', 'board', 5)], {
    needsRoom: true, legendary: true, aiWhen: (g, p) => g.creatures(p).length <= 3 && g.creatures(p).some((r) => g.i(r).def.cost >= 3),
    roles: ['finisher', 'copy', 'build-around'], also: ['dragon', 'beast', 'neutral'],
    use: 'Up to five extra Arrivals at once. The question is not whether to win, but with what.',
    risk: 'Seven energy and vulnerable to every board wipe.',
  }),
  spell('Inversion', 1, 'Swap a creature\'s Attack and Health.', [choose(anyone(), 'best', 'Invert which creature?'), swapStats('t')], {
    roles: ['tech', 'removal', 'buff'], also: ['spell', 'chaos', 'neutral'],
    use: 'Kills anything with 0 Attack, saves a wounded fighter, or turns a wall into a weapon.',
    risk: 'Situational by design.',
  }),
  creature('Dream Harvester', 3, 2, 4, 'Phantom', 'Whenever a friendly token dies, draw a card (twice per turn).', {
    triggers: [{ on: 'death', is: { token: true }, max: 2, do: [draw(1)] }],
    aiValue: 2, roles: ['draw', 'build-around', 'bridge'], also: ['beast', 'ritual', 'machine'],
    use: 'Fleeting copies, Mice and Coglings all pay out when they go. Pairs with any sacrifice outlet.',
    risk: 'A small body with a target on its back.',
  }),
  trap('False Opening', 2, 'When an enemy creature attacks: Summon a copy of it.', { on: 'attack', do: [copy('it', 'board')] }, {
    roles: ['copy', 'defense', 'bridge'], also: ['trap'],
    use: 'Their best attacker now has a twin on your side, ready for your turn.',
    risk: 'A Mouse can trigger it.',
  }),
]);

