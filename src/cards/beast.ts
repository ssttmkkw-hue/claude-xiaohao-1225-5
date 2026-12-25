import {
  artifact, aura, bounce, choose, copy, count, creature, dmg, draw, evolve, enemyHero, kw, mine, others, pack, pump, put, sac, spell, token, upTo,
} from './dsl';

/** Beasts turn one card into many bodies, then look for ways to make "many" matter. */
export const beast = pack('beast', [
  creature('Burrow Mouse', 1, 1, 1, 'Beast', 'Arrival: Summon a 1/1 Mouse.', {
    play: [token('mouse')],
    roles: ['starter', 'tokens'], also: ['ritual', 'illusion'],
    use: 'Two bodies for one energy. Every revival, copy or bounce makes another.',
    risk: 'Swept away by any area damage.',
  }),
  creature('Pack Howler', 2, 2, 2, 'Beast', 'Arrival: Your other creatures have +1 Attack this turn.', {
    play: [pump(others(), 1, 0)],
    roles: ['buff', 'extender'],
    use: 'Best played after several creatures are ready. Copies and bounces howl again.',
    risk: 'A plain 2/2 on an empty board.',
  }),
  creature('Warren Mother', 3, 1, 4, 'Beast', 'Start of your turn: Summon a 1/1 Mouse.', {
    triggers: [{ on: 'turnStart', do: [token('mouse')] }],
    aiValue: 3, roles: ['tokens', 'build-around'], also: ['ritual', 'undead', 'machine'],
    use: 'One free body per turn, forever. That is a sacrifice, a Molt target or a wider howl every turn.',
    risk: 'Your board has six slots, and Mice fill them.',
  }),
  creature('Alpha Tusker', 4, 3, 4, 'Beast', 'Overrun. Has +1 Attack for each other Beast you control.', {
    kw: kw('overrun'), statics: [aura(undefined, { scope: 'self', atk: count(others({ tribe: 'Beast' })) })],
    aiValue: 1, roles: ['finisher', 'buff'],
    use: 'Turns Mice into spill-over damage.',
    risk: 'Four health. Kill the pack and it shrinks.',
  }),
  creature("Rat-King's Shadow", 2, 1, 1, ['Beast', 'Phantom'], 'Has +1/+1 for each other creature you control.', {
    statics: [aura(undefined, { scope: 'self', atk: count(others()), hp: count(others()) })],
    aiValue: 0.5, roles: ['buff', 'build-around'], also: ['illusion', 'machine', 'ritual'],
    use: 'Counts any creature type. A 6/6 for 2 on a full board.',
    risk: 'Area damage hits it twice: the damage, and the shrinking.',
  }),
  creature('Skitterqueen', 5, 3, 5, 'Beast', 'Whenever another friendly creature dies, summon a 1/1 Mouse (3 times per turn).', {
    triggers: [{ on: 'death', other: true, max: 3, do: [token('mouse')] }],
    legendary: true, aiValue: 3, roles: ['build-around', 'tokens', 'defense'], also: ['ritual', 'undead', 'illusion'],
    use: 'Sacrifices replace themselves. Trades and board wipes leave a board behind.',
    risk: 'Dies with everything else to Reset the Table.',
  }),
  spell('Stampede', 5, 'Your creatures get +2 Attack and Reach this turn.', [pump(mine(), 2, 0, kw('reach'))], {
    aiWhen: (g, p) => g.creatures(p).filter((r) => g.i(r).since < g.turn).length >= 3,
    roles: ['finisher', 'buff'], also: ['machine', 'illusion', 'ritual'],
    use: 'The whole Backline joins the attack. Six 1/1 tokens become 18 damage.',
    risk: 'Creatures summoned this turn still have to wait. A Guard ruins the plan.',
  }),
  spell('Cull the Weak', 1, 'Sacrifice a creature. Draw 2 cards.', [choose(mine(), 'fodder', 'Sacrifice which creature?'), sac('t'), draw(2)], {
    roles: ['sac outlet', 'draw'], also: ['undead', 'ritual', 'blood', 'spell'],
    use: 'The most efficient card draw in the game if you have a spare body, or a stolen one.',
    risk: 'Costs a creature, so it is dead when you are losing the board.',
  }),
  spell('Litter', 3, 'Summon two 1/1 copies of a friendly creature that costs 3 or less.', [
    choose(mine({ maxCost: 3 }), 'help', 'Copy which creature?'), copy('t', 'board', 2, { stats: [1, 1] }),
  ], {
    needsRoom: true, roles: ['tokens', 'copy', 'extender'], also: ['illusion', 'undead', 'machine'],
    use: 'Copies keep all abilities and their Arrivals trigger. Try it on engines rather than fighters.',
    risk: 'Fragile copies and a small target must survive first.',
  }),
  artifact('Banner of the Nameless', 3, 'Your tokens have +1/+1.', {
    statics: [aura({ token: true }, { atk: 1, hp: 1 })],
    aiValue: 2, roles: ['buff', 'build-around'], also: ['machine', 'illusion', 'artifact', 'ritual', 'undead'],
    use: 'Covers every token in the game: Mice, Coglings, Revenants, Fleeting copies.',
    risk: 'Zero effect until you have a token maker going.',
  }),
  spell('Great Migration', 2, 'Return up to 3 of your own creatures (not tokens) to your hand. They cost 2 less this turn.', [
    choose(mine({ token: false, fn: (g, i) => g.i(i).owner === g.i(i).ctrl }), 'best', 'Return up to 3 creatures', { n: 3, opt: true }), bounce('t', -2, true),
  ], {
    can: (g, p) => g.creatures(p).some((r) => !g.i(r).isToken && g.i(r).owner === p),
    aiWhen: (g, p) => g.creatures(p).filter((r) => !g.i(r).isToken && g.i(r).def.play).length >= 2,
    roles: ['extender', 'recycling', 'build-around'], also: ['illusion', 'spell', 'machine'],
    use: 'Replay a hand full of Arrivals for almost nothing. Cheap creatures become free.',
    risk: 'Costs a card and leaves you exposed if you can\'t replay everything.',
  }),
  creature('Carrion Flock', 4, 4, 3, ['Beast', 'Undead'], 'Reach. While in your graveyard: at the end of any turn in which 3 or more creatures died, summon this.', {
    kw: kw('reach'), triggers: [{ on: 'dusk', who: 'any', zone: 'gy', cond: (g) => g.deathsThisTurn >= 3, do: [put('self')] }],
    roles: ['revival', 'bridge', 'build-around'], also: ['undead', 'ritual', 'illusion'],
    use: 'Tokens and enemy creatures count. Board wipes and rituals feed the birds for free.',
    risk: 'Needs a massacre. Banish it and it is gone.',
  }),
  creature('Elder Grove Stag', 6, 4, 6, 'Beast', 'Arrival: Evolve 1 up to 3 of your other creatures.', {
    play: [choose(others(), 'help', 'Evolve 1 up to 3 creatures', { n: 3, opt: true }), evolve('t', 1)],
    roles: ['transform', 'finisher', 'bridge'], also: ['dragon', 'machine', 'undead'],
    use: 'A board of 1-cost tokens becomes three real 2-cost creatures of the same types, Arrivals included.',
    risk: 'Your deck must contain the next step up for each type.',
  }),
  creature('Den Matron', 4, 3, 4, 'Beast', 'Your Backline creatures have Reach.', {
    statics: [aura({ row: 1 }, { kw: kw('reach') })],
    aiValue: 1.5, roles: ['buff', 'build-around'], also: ['machine', 'weather', 'undead'],
    use: 'Doubles how many creatures can attack, and keeps them out of retaliation. Laughs at Frontline weather.',
    risk: 'The turn she dies, your formation is wrong.',
  }),
  spell('Wild Communion', 4, 'Draw a card for each creature you control (up to 4).', [draw(upTo(4, count(mine())))], {
    aiWhen: (g, p) => g.creatures(p).length >= 3,
    roles: ['draw'], also: ['machine', 'ritual', 'illusion'],
    use: 'Refills the hand of any deck that goes wide.',
    risk: 'Reads "draw nothing" after a board wipe.',
  }),
  creature('Thornback Boar', 3, 3, 3, 'Beast', 'Whenever this takes damage, deal 2 damage to the enemy hero.', {
    triggers: [{ on: 'damaged', self: true, do: [dmg(2, enemyHero)] }],
    aiValue: 1, roles: ['burn', 'bridge'], also: ['weather', 'spell', 'blood'],
    use: 'Hurt it on purpose: Scorching Sun, Pages Aflame and one-damage pings all count.',
    risk: 'Three health runs out quickly.',
  }),
]);
