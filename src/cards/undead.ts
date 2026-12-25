import { artifact, banish, buff, choose, creature, dmg, field, foes, kw, lose, mill, pack, put, q, run, spell, toGy, toHand, token } from './dsl';
import type { Tribe } from '../engine/types';

const gyCreatures = (max: number) => q('gy', 'me', { type: 'creature', maxCost: max });

/** The graveyard is a second hand. Filling it is easy; the interesting question is what leaves it, and when. */
export const undead = pack('undead', [
  creature('Grave Tender', 1, 1, 2, 'Undead', 'Arrival: Mill 2.', {
    play: [mill(2)],
    roles: ['starter', 'graveyard filler'], also: ['ritual', 'spell'],
    use: 'Turns the top of your deck into graveyard options. Echo cards and Seals love being milled.',
    risk: 'Blind. It may bury the card you needed in hand.',
  }),
  creature('Restless Bones', 1, 2, 1, 'Undead', 'Echo 2.', {
    echo: 2, roles: ['starter', 'extender'], also: ['ritual', 'blood'],
    use: 'Two bodies in one card for sacrifice outlets, and a fine discard.',
    risk: 'Tiny body that trades with tokens.',
  }),
  creature('Corpse Cartographer', 2, 2, 2, 'Undead', 'Arrival: Put a creature from your deck into your graveyard.', {
    play: [choose(q('deck', 'me', { type: 'creature' }), 'best', 'Send which creature to the graveyard?'), toGy('t')],
    roles: ['starter', 'search', 'graveyard filler'], also: ['dragon', 'ritual'],
    use: 'Half a tutor: a creature in the graveyard is a creature in reach. Pick by what revives it.',
    risk: 'The other half of the combo still has to show up. Graveyard hate punishes it.',
  }),
  spell('Shallow Grave', 2, 'Summon a creature that costs 3 or less from your graveyard.', [
    choose(gyCreatures(3), 'best', 'Bring back which creature?'), put('t'),
  ], {
    needsRoom: true, roles: ['revival', 'extender'], also: ['spell', 'machine'],
    use: 'Arrivals trigger again. Great with creatures whose value is the entrance rather than the body.',
    risk: 'Dead early if nothing has died yet.',
  }),
  spell('Open the Barrow', 5, 'Summon any creature from your graveyard. Lose health equal to its cost.', [
    choose(q('gy', 'me', { type: 'creature' }), 'best', 'Bring back which creature?'), put('t'), lose((g, c) => (c.t[0] ? g.i(c.t[0]).def.cost : 0)),
  ], {
    needsRoom: true, roles: ['revival', 'finisher', 'high risk'], also: ['blood', 'dragon', 'ritual'],
    use: 'Turn five giants. Blood decks even want the health loss.',
    risk: 'A ten-cost creature takes ten health with it. Answered by any removal or Border Patrol.',
  }),
  creature('Marrow Collector', 3, 2, 4, 'Undead', 'Whenever another friendly creature dies, your next creature this turn costs 1 less (4 times per turn).', {
    triggers: [{ on: 'death', other: true, max: 4, cond: (g, c) => g.active === c.p, do: [run((g, c) => { g.players[c.p].nextCreatureDiscount++; })] }],
    aiValue: 1.5, roles: ['extender', 'cost control', 'build-around'], also: ['ritual', 'machine', 'beast'],
    use: 'Sacrifice three tokens, then drop something enormous. The discount stacks until you play a creature.',
    risk: 'Only works on your own turn and vanishes when it ends.',
  }),
  creature('Barrow Architect', 4, 3, 4, ['Undead', 'Machine'], 'Whenever a card leaves your graveyard, summon a 1/1 Cogling (3 times per turn).', {
    triggers: [{ on: 'leaveGy', max: 3, do: [token('cogling')] }],
    legendary: true, aiValue: 2, roles: ['build-around', 'tokens', 'bridge'], also: ['machine', 'spell'],
    use: 'Echo, revival, recall and even banishing your own graveyard all count. The Coglings are Machines, so bolt something on.',
    risk: 'Three slots of Frontline fill up fast.',
  }),
  creature('Lich of the Ledger', 6, 4, 6, ['Undead', 'Mage'], 'Once each turn you may play a creature from your graveyard. It is banished when it leaves play.', {
    statics: [{ k: 'flag', f: 'gyCreatures' }],
    legendary: true, aiValue: 4, roles: ['build-around', 'recycling'], also: ['spell', 'ritual'],
    use: 'Your graveyard becomes a second hand you pay normal costs for. Self-mill turns into card advantage.',
    risk: 'Costs a full turn to set up and each creature only returns once.',
  }),
  creature('Banshee Choir', 3, 3, 2, 'Undead', 'Last Breath: Deal 2 damage to all enemy Frontline creatures.', {
    lastBreath: [dmg(2, foes({ row: 0 }))],
    aiValue: 1, roles: ['removal', 'control'], also: ['ritual'],
    use: 'A bomb you can detonate on demand with any sacrifice outlet.',
    risk: 'Opponents can simply ignore it or hide in the Backline.',
  }),
  artifact('Twin-Toll Bell', 3, 'Your Last Breath abilities trigger twice.', {
    statics: [{ k: 'flag', f: 'doubleLastBreath' }],
    legendary: true, aiValue: 2.5, roles: ['build-around'], also: ['artifact', 'ritual', 'illusion'],
    use: 'Makes death the most profitable thing your creatures do. Fleeting copies ring it too.',
    risk: 'No effect on its own.',
  }),
  creature('Nesting Ghoul', 4, 3, 3, 'Undead', 'Last Breath: Summon the most expensive creature that costs 3 or less from your graveyard.', {
    lastBreath: [put(q('gy', 'me', { type: 'creature', maxCost: 3 }, { pick: 'maxCost' }))],
    aiValue: 1.5, roles: ['revival', 'extender'], also: ['ritual', 'machine'],
    use: 'Dolls within dolls. Kill the Ghoul yourself and choose what your graveyard holds beforehand.',
    risk: 'Automatic choice: keep junk out of the graveyard or it digs up junk.',
  }),
  spell('Muster the Forgotten', 6, 'Summon a 2/2 Revenant for each different creature type in your graveyard.', [
    token('revenant', (g, c) => {
      const kinds = new Set<Tribe>();
      for (const r of g.players[c.p].gy) for (const t of g.i(r).def.tribes) kinds.add(t);
      return Math.min(6, kinds.size);
    }),
  ], {
    needsRoom: true, roles: ['build-around', 'tokens', 'finisher'], also: ['neutral', 'beast', 'ritual'],
    use: 'Rewards the least focused deck imaginable. Two-type creatures count twice; The Shapeless counts for all.',
    risk: 'Terrible in a deck with one creature type, slow without self-mill.',
  }),
  creature('Grave Glutton', 3, 2, 3, ['Beast', 'Undead'], 'Arrival: Banish up to 3 cards from any graveyards. Gain +1/+1 for each.', {
    play: [choose(q('gy', 'any'), 'fodder', 'Banish up to 3 cards', { n: 3, opt: true }), banish('t'), buff('self', (_, c) => c.last.length, (_, c) => c.last.length)],
    roles: ['tech', 'disruption', 'buff'], also: ['beast'],
    use: 'Eats the enemy\'s revival targets, or your own cards to feed Barrow Architect.',
    risk: 'A plain 2/3 on turn three.',
  }),
  field('River of Return', 2, 'Arrival: Return a creature from your graveyard to your hand. The first non-token creature each player loses each turn returns to its owner\'s hand.', {
    play: [choose(q('gy', 'me', { type: 'creature' }), 'best', 'Fish out which creature?'), toHand('t')],
    triggers: [
      { on: 'death', who: 'me', max: 1, is: { token: false }, do: [toHand('it')] },
      { on: 'death', who: 'opp', max: 1, is: { token: false }, do: [toHand('it')] },
    ],
    aiValue: 1, roles: ['recycling', 'build-around'], also: ['ritual', 'blood', 'beast'],
    use: 'Symmetrical on paper. You are the one sacrificing creatures with strong Arrivals every turn.',
    risk: 'Hands your opponent their best creature back too.',
  }),
  spell('Second Dawn', 3, 'Summon every friendly creature that died this turn from your graveyard.', [
    put(q('gy', 'me', { type: 'creature', fn: (g, i) => g.i(i).diedOn === g.turn })),
  ], {
    needsRoom: true, can: (g, p) => g.players[p].gy.some((i) => g.i(i).def.type === 'creature' && g.i(i).diedOn === g.turn),
    roles: ['revival', 'build-around'], also: ['ritual', 'machine', 'neutral'],
    use: 'Pay for a ritual with real creatures, then take them all back. Also turns Reset the Table one-sided.',
    risk: 'Unplayable unless something of yours died on your own turn.',
  }),
  creature('Ossuary Titan', 9, 8, 8, 'Undead', 'Guard. Costs 1 less for each creature in your graveyard.', {
    selfCost: (g, p) => -g.players[p].gy.filter((r) => g.i(r).def.type === 'creature').length,
    kw: kw('guard'), roles: ['finisher', 'cost control'], also: ['ritual'],
    use: 'Often costs 2 or 3 in a deck that mills. Reviving the dead makes it more expensive, so choose.',
    risk: 'Graveyard banishing strands it in hand.',
  }),
]);

