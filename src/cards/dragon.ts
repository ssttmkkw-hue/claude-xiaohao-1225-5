import {
  artifact, aura, choose, count, creature, dmg, draw, energy, evolve, foes, kw, mine, others, pack, sac, spell, store, toHand, token,
  counter, q,
} from './dsl';

/** Dragons climb a ladder made of the deck itself: every Evolve pulls the next rung out of your library. */
export const dragon = pack('dragon', [
  creature('Clutch Egg', 1, 0, 1, 'Dragon', 'Start of your turn: Evolve 2.', {
    triggers: [{ on: 'turnStart', do: [evolve('self', 2)] }],
    aiValue: 3, roles: ['starter', 'transform'],
    use: 'Hide it in the Backline on turn one and it becomes your best 3-cost Dragon for free. Your deck list decides what hatches.',
    risk: 'One health and a full turn of warning. Any ping, Ember or Reach creature breaks it.',
  }),
  creature('Brood Tender', 2, 1, 3, 'Dragon', 'Arrival: Add a Dragon that costs 5 or more from your deck to your hand.', {
    play: [choose(q('deck', 'me', { tribe: 'Dragon', minCost: 5 }), 'best', 'Add a Dragon to your hand'), toHand('t')],
    roles: ['starter', 'search'], also: ['spell', 'undead'],
    use: 'Finds the top end you want. Also a legal evolution for Clutch Egg, so a hatched Tender searches again.',
    risk: 'Tempo-poor body. Searching expensive cards early can clog your hand.',
  }),
  creature('Thermal Drake', 3, 3, 3, 'Dragon', 'Frontline: has Guard. Backline: has Reach but -1 Attack.', {
    statics: [
      aura(undefined, { scope: 'self', kw: kw('guard'), cond: (g, c) => g.i(c.src).slot < 3 }),
      aura(undefined, { scope: 'self', kw: kw('reach'), atk: -1, cond: (g, c) => g.i(c.src).slot >= 3 }),
    ],
    aiValue: 1, roles: ['defense', 'bridge'],
    use: 'Two creatures in one card. Your free move each turn switches its job.',
    risk: 'Average stats in either row. It pays for flexibility.',
  }),
  spell('Molt', 2, 'Evolve 2 a friendly creature.', [choose(mine(), 'help', 'Evolve 2 which creature?'), evolve('t', 2)], {
    roles: ['extender', 'transform'], also: ['beast', 'machine', 'undead', 'spell'],
    use: 'Works on every creature type, tokens included: a 1/1 Cogling becomes a real 3-cost Machine from your deck. Also a cheap spell for Surge.',
    risk: 'Needs a board and a matching creature left in the deck, otherwise it is only +2/+2.',
  }),
  creature('Genealogist of Flame', 3, 2, 4, 'Mage', 'Whenever a friendly creature evolves, draw a card (twice per turn).', {
    triggers: [{ on: 'evolve', max: 2, do: [draw(1)] }],
    aiValue: 2, roles: ['draw', 'build-around'], also: ['beast', 'spell'],
    use: 'Replaces every card you spend on evolving. Pairs with Elder Grove Stag and cheap tokens.',
    risk: 'Does nothing the turn it lands unless you hold another Evolve.',
  }),
  creature('Hoardfire Drake', 4, 3, 3, 'Dragon', 'Arrival: Deal 1 damage to an enemy creature for each Dragon you control.', {
    play: [choose(foes(), 'harm', 'Scorch which creature?'), dmg(count(mine({ tribe: 'Dragon' })), 't')],
    roles: ['removal'],
    use: 'Counts itself, Whelp tokens and anything that is part Dragon. Arrival also works when something evolves into it.',
    risk: 'One damage on an empty board.',
  }),
  creature('Ashen Matriarch', 5, 3, 6, 'Dragon', 'End of your turn: Summon a 1/1 Whelp.', {
    triggers: [{ on: 'turnEnd', do: [token('whelp')] }],
    aiValue: 3, roles: ['tokens', 'build-around'], also: ['beast', 'ritual'],
    use: 'Whelps are Dragons, so each one can Molt into a 3-cost, feed a ritual, or fuel Hoardfire Drake.',
    risk: 'Slow. Loses to single-target removal like every engine.',
  }),
  creature('Gravewing', 5, 4, 4, ['Dragon', 'Undead'], 'While in your graveyard: when a friendly creature evolves, return this to your hand.', {
    triggers: [{ on: 'evolve', zone: 'gy', max: 1, do: [toHand('self')] }],
    roles: ['recycling', 'bridge'], also: ['undead'],
    use: 'Mill it, discard it or evolve past it: the next Evolve brings it home. An ideal sacrifice that keeps coming back.',
    risk: 'You still pay 5 every time.',
  }),
  artifact('Ember Reliquary', 2, 'After you play a creature that costs 5 or more, store 2 energy for next turn.', {
    triggers: [{ on: 'play', is: { type: 'creature', minCost: 5 }, do: [store(2)] }],
    aiValue: 2, roles: ['ramp'], also: ['artifact', 'undead', 'ritual'],
    use: 'Looks at printed cost, so discounted giants still pay out. Chains one big turn into the next.',
    risk: 'Nothing happens until turn five or so. Dead in low-curve decks.',
  }),
  artifact("Dragon's Hoard", 2, 'Arrival and start of your turn: Add a coin. Use: Sacrifice this and gain 1 energy per coin, plus 1.', {
    play: [counter(1)],
    triggers: [{ on: 'turnStart', do: [counter(1)] }],
    active: { label: 'Spend the hoard', cost: 0, oneShot: true, cond: (g, c) => g.i(c.src).counters > 0, do: [
      { op: 'do', fn: (g, c) => { c.vars.coins = g.i(c.src).counters; } }, sac('self'), energy((_, c) => c.vars.coins + 1),
    ] },
    aiValue: 1, roles: ['ramp', 'extender'], also: ['artifact', 'ritual', 'spell'],
    use: 'Save it for one enormous turn. Doubling artifact triggers doubles the savings.',
    risk: 'Artifact removal takes the whole investment. Energy never exceeds 10.',
  }),
  spell('Wingshadow', 4, 'Deal 2 damage to all enemy creatures. If you control a creature with 6 or more Attack, deal 4 instead.', [
    dmg((g, c) => (g.creatures(c.p).some((r) => g.atk(r) >= 6) ? 4 : 2), foes()),
  ], {
    roles: ['removal', 'control'], also: ['machine', 'spell'],
    use: 'Any 6-Attack creature counts: a bolted-together Machine or a swollen Demon works as well as a Dragon.',
    risk: 'Two damage is thin at 4 energy when you are behind.',
  }),
  creature('Keeper of Old Skins', 6, 4, 6, 'Dragon', 'When your creatures evolve, the new form also gains the old form\'s Attack and Health.', {
    statics: [{ k: 'flag', f: 'evolveInherit' }],
    legendary: true, aiValue: 3, roles: ['build-around', 'buff'], also: ['beast', 'machine'],
    use: 'Stack buffs, bolts or swarm bonuses on something small, then evolve it and keep everything.',
    risk: 'Needs a second card and a surviving target.',
  }),
  creature('Runescale Wyrm', 7, 6, 6, 'Dragon', 'Costs 1 less for each spell you cast this turn.', {
    selfCost: (g, p) => -g.players[p].spells,
    roles: ['finisher', 'cost control', 'bridge'], also: ['spell'],
    use: 'Three cheap spells make it a 4-cost 6/6. Brood Tender finds it for spell decks.',
    risk: 'Full price without a chain, and the chain costs cards.',
  }),
  creature('Twinhead Regent', 7, 5, 5, 'Dragon', 'Arrival: Evolve 2 each of your other Dragons.', {
    play: [evolve(others({ tribe: 'Dragon' }), 2)],
    roles: ['finisher', 'transform', 'build-around'], also: ['illusion'],
    use: 'Every Whelp becomes a mid-size Dragon with its own Arrival. Copies of the Regent do it again.',
    risk: 'Weak on an empty board, and it empties your deck of Dragons quickly.',
  }),
  creature('Worldscar Dragon', 8, 7, 7, 'Dragon', 'Overrun. Last Breath: Summon a Clutch Egg.', {
    kw: kw('overrun'), lastBreath: [token('clutch-egg')],
    roles: ['finisher'], also: ['undead'],
    use: 'Death only resets the cycle. Extra Last Breath triggers fill the nest.',
    risk: 'Eight energy with no immediate impact.',
  }),
  creature('Vharoth, the First Flame', 10, 8, 8, 'Dragon', 'Swift, Overrun. Costs 1 less for each time a friendly creature evolved this game.', {
    kw: kw('swift', 'overrun'), legendary: true, selfCost: (g, p) => -g.players[p].evolved,
    roles: ['finisher', 'build-around', 'cost control'], also: ['beast'],
    use: 'Any evolutions count, including tokens and Molt on a lone Mouse. The reward for committing to the ladder.',
    risk: 'Uncastable for most of the game if you never evolve anything.',
  }),
]);

