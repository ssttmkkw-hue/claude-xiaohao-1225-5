import {
  anyone, artifact, buff, choose, creature, destroy, dmg, draw, energy, eventN, field, foes, heal, iff, kw, lose, myTurn, others, pack, run, sac, spell, upTo, as, mine, aura, myHero,
} from './dsl';

/** Your health is a resource with exactly one point that matters: the last one. */
export const blood = pack('blood', [
  creature('Eager Imp', 1, 3, 1, 'Demon', 'Arrival: You lose 2 health.', {
    play: [lose(2)],
    roles: ['starter', 'high risk'], also: ['ritual'],
    use: 'The best attack for one energy, and the health loss is a trigger.',
    risk: 'Racing against aggressive decks gets dangerous.',
  }),
  spell('Blood Price', 1, 'Lose 3 health. Draw 2 cards.', [lose(3), draw(2)], {
    roles: ['draw', 'high risk'], also: ['spell', 'neutral', 'chaos'],
    use: 'Cheapest raw card draw in the game, and any deck can pay it.',
    risk: 'Three copies cost more than a third of your health.',
  }),
  spell('Crimson Tithe', 0, 'Lose 3 health. Gain 2 energy.', [lose(3), energy(2)], {
    aiWhen: (g, p) => g.players[p].hp > 8 && g.players[p].hand.some((r) => {
      const n = g.cost(r) - g.players[p].energy;
      return n > 0 && n <= 2;
    }),
    roles: ['extender', 'ramp', 'high risk'], also: ['spell', 'dragon', 'ritual'],
    use: 'Skips ahead two turns, once. It is also a free spell for Surge.',
    risk: 'Costs a card and health for pure tempo.',
  }),
  creature('Scarred Zealot', 2, 2, 2, ['Demon', 'Cultist'], 'Whenever you lose health on your turn, gain +1/+1 (twice per turn).', {
    triggers: [{ on: 'loseHp', cond: myTurn, max: 2, do: [buff('self', 1, 1)] }],
    aiValue: 1.5, roles: ['buff', 'build-around'],
    use: 'Turns every painful card into permanent stats.',
    risk: 'Bounces off a single hard removal.',
  }),
  creature('Sanguine Duelist', 5, 4, 2, 'Demon', 'Swift, Drain. Costs 2 less if you lost health this turn.', {
    kw: kw('swift', 'drain'), selfCost: (g, p) => (g.active === p && g.players[p].lost > 0 ? -2 : 0),
    roles: ['finisher', 'healing', 'cost control'], also: ['weather'],
    use: 'Wins back the health you just spent. Buff its Attack for swings of ten or more.',
    risk: 'Two health. Almost any attack or ping answers it.',
  }),
  artifact("Butcher's Altar", 2, 'Use (0): Sacrifice a creature. Draw a card and lose 1 health.', {
    active: { label: 'Sacrifice', cost: 0, do: [choose(mine(), 'fodder', 'Sacrifice which creature?'), sac('t'), draw(1), lose(1)] },
    aiValue: 1.5, roles: ['sac outlet', 'draw', 'build-around'], also: ['ritual', 'undead', 'artifact', 'beast'],
    use: 'A free outlet every turn. It also triggers anything that counts lost health.',
    risk: 'Once per turn and it eats your board.',
  }),
  spell('Dread Pact', 2, 'Destroy an enemy creature. Lose health equal to its cost.', [
    choose(foes(), 'harm', 'Destroy which creature?'), lose((g, c) => (c.t[0] ? g.i(c.t[0]).def.cost : 0)), destroy('t'),
  ], {
    roles: ['removal', 'high risk'], also: ['neutral'],
    use: 'The cheapest hard removal, if you can afford it.',
    risk: 'Killing an eight-cost creature hurts as much as being hit by it.',
  }),
  creature('Abyssal Broker', 4, 3, 5, 'Demon', 'The first card you play each turn costs health instead of energy.', {
    statics: [{ k: 'flag', f: 'healthForFirst' }],
    legendary: true, aiValue: 2.5, roles: ['build-around', 'ramp', 'high risk'], also: ['dragon', 'ritual', 'spell'],
    use: 'An eight-cost monster on turn five, plus your full energy for the rest of the turn.',
    risk: 'It isn\'t optional: the first card always costs health.',
  }),
  creature('Debt Collector', 4, 3, 3, 'Demon', 'Overrun. Has +1/+1 for every 5 health you are missing.', {
    kw: kw('overrun'), statics: [aura(undefined, { scope: 'self', atk: missing, hp: missing })],
    roles: ['finisher', 'buff'],
    use: 'At 10 health it is a 6/6 for 4. Healing makes it smaller, so decide.',
    risk: 'It asks you to stand at the edge.',
  }),
  creature('Phlebotomist', 3, 2, 4, ['Demon', 'Mage'], 'End of your turn: Lose 2 health and draw a card.', {
    triggers: [{ on: 'turnEnd', do: [lose(2), draw(1)] }],
    aiValue: 2, roles: ['draw', 'build-around', 'high risk'],
    use: 'A steady second draw and a reliable trigger for everything that likes pain.',
    risk: 'It doesn\'t stop when you want it to. Keep an outlet ready.',
  }),
  artifact('The Red Ledger', 3, 'The first time you lose health on each of your turns, your opponent loses that much too (up to 4).', {
    triggers: [{ on: 'loseHp', cond: (g, c) => g.active === c.p && g.players[c.p].lost === c.ev!.n, max: 1, do: [lose(upTo(4, eventN), 'opp')] }],
    aiValue: 2.5, roles: ['burn', 'build-around'], also: ['artifact', 'spell'],
    use: 'Every Blood Price is now a mutual one. Order matters: make the first loss the big one.',
    risk: 'You start the race behind.',
  }),
  spell('Exchange of Fates', 8, 'Swap health totals with your opponent.', [run((g, c) => {
    const [a, b] = [g.players[c.p], g.players[(1 - c.p) as 0 | 1]];
    [a.hp, b.hp] = [Math.min(a.maxHp, b.hp), Math.min(b.maxHp, a.hp)];
    if (g.logs) g.note('effect', `Health totals are swapped: ${a.hp} and ${b.hp}.`);
  })], {
    legendary: true, aiWhen: (g, p) => g.players[p].hp + 8 < g.players[1 - p].hp,
    roles: ['build-around', 'finisher', 'high risk'], also: ['chaos', 'neutral'],
    use: 'Spend your health like it is not yours, then make it theirs. One Ember may finish it.',
    risk: 'Eight energy, one copy, and you must survive at the brink until then.',
  }),
  creature('Gorging Fiend', 5, 4, 4, 'Demon', 'Arrival: You may sacrifice another creature to gain its Attack and Health, and Swift.', {
    play: [
      choose(others(), 'fodder', 'Devour a creature?', { opt: true }),
      iff((_, c) => c.t.length > 0, [
        run((g, c) => { c.vars.a = g.atk(c.t[0]); c.vars.h = g.hp(c.t[0]); }),
        sac('t'), buff('self', (_, c) => c.vars.a, (_, c) => c.vars.h, kw('swift')),
      ]),
    ],
    roles: ['sac outlet', 'finisher'], also: ['ritual', 'illusion', 'undead'],
    use: 'Eat the biggest thing you have, or the thing you just borrowed from your opponent.',
    risk: 'Two creatures become one target.',
  }),
  artifact('Second Heart', 4, 'If you would die, this is destroyed instead and your health becomes 6.', {
    statics: [{ k: 'flag', f: 'secondHeart' }],
    legendary: true, aiValue: 3, roles: ['defense', 'build-around'], also: ['artifact', 'neutral'],
    use: 'A licence for reckless turns. Pay health you don\'t have.',
    risk: 'Artifact removal at the right moment is fatal.',
  }),
  spell('Siphon Soul', 2, 'Deal 3 damage to a creature. Heal 3 health.', [choose(anyone(), 'harm', 'Deal 3 damage to…'), dmg(3, 't'), heal(3, myHero)], {
    roles: ['removal', 'healing'], also: ['weather', 'neutral', 'spell'],
    use: 'Buys time and triggers healing cards.',
    risk: 'Three damage stops being enough by mid-game.',
  }),
  field('Red Moon', 3, 'Arrival and start of each turn: That player loses 1 health and draws a card.', {
    play: [lose(1), draw(1)],
    triggers: [{ on: 'turnStart', who: 'any', do: [as([lose(1), draw(1)])] }],
    aiValue: 0.5, roles: ['draw', 'build-around'], also: ['chaos', 'neutral'],
    use: 'Everyone gets the same deal, but only your deck profits from the pain.',
    risk: 'Feeds your opponent cards.',
  }),
]);

function missing(g: import('../engine/game').Game, c: import('../engine/types').Ctx) {
  const pl = g.players[c.p];
  return Math.max(0, Math.floor((pl.maxHp - pl.hp) / 5));
}
