import {
  anything, artifact, as, choose, counter, creature, destroy, dmg, draw, enemyHero, exposed, field, foes, heal, iff, inGy, kw, later, mine, pack,
  plus, pump, put, q, run, sac, spell, toHand, token, trap, win,
} from './dsl';
import type { Game } from '../engine/game';
import type { Op, PlayerId } from '../engine/types';

const SEALS = ['seal-of-bone', 'seal-of-flame', 'seal-of-brass', 'seal-of-night'];
export const sealsIn = (g: Game, p: PlayerId) => SEALS.filter((id) => g.players[p].gy.some((r) => g.i(r).def.id === id)).length;
const isAcolyte = (g: Game, r: number) => g.i(r).def.id === 'twofold-acolyte';

/** Sacrifice two creatures, adding up their costs. The Twofold Acolyte pays for both. */
const offerTwo: Op[] = [
  choose(mine(), 'fodder', 'Offer the first creature'),
  run((g, c) => {
    c.vars.sum = c.t[0] ? g.i(c.t[0]).def.cost : 0;
    c.vars.two = c.t[0] && isAcolyte(g, c.t[0]) ? 1 : 0;
    c.named.offer = c.t.slice();
  }),
  iff((_, c) => c.vars.two === 0, [
    { op: 'choose', from: mine({ fresh: true }), n: 1, optional: false, prompt: 'Offer the second creature', as: 'second', intent: 'fodder' },
  ], [
    { op: 'choose', from: mine({ fresh: true }), n: 1, optional: true, prompt: 'The Acolyte is enough. Offer another creature anyway?', as: 'second', intent: 'fodder' },
  ]),
  run((g, c) => {
    for (const r of c.named.second) c.vars.sum += g.i(r).def.cost;
    c.named.offer = [...c.named.offer, ...c.named.second];
  }),
];
const canOfferTwo = (g: Game, p: PlayerId) => {
  const list = g.creatures(p);
  return list.length >= 2 || list.some((r) => isAcolyte(g, r));
};

/** Rituals ask for an awkward shopping list and pay it back with something nobody else can do. */
export const ritual = pack('ritual', [
  creature('Twofold Acolyte', 1, 1, 1, 'Cultist', 'Counts as two creatures when sacrificed.', {
    roles: ['starter', 'extender'], also: ['blood', 'undead'],
    use: 'Pays a two-creature ritual alone and fills The Hungry Chalice twice as fast.',
    risk: 'Nothing but a 1/1 anywhere else.',
  }),
  creature('Willing Victim', 2, 1, 2, 'Cultist', 'Last Breath: If this was sacrificed, draw 2 cards.', {
    lastBreath: [iff((_, c) => c.vars.sac === 1, [draw(2)])],
    aiValue: 0.5, roles: ['extender', 'draw'], also: ['blood', 'undead', 'machine'],
    use: 'Makes any sacrifice outlet card-positive. With Twin-Toll Bell it draws four.',
    risk: 'If the enemy kills it, you get nothing.',
  }),
  spell('The Black Invocation', 3, 'Ritual. Sacrifice 2 creatures. Summon a creature from your hand or deck that costs up to 3 more than both together.', [
    ...offerTwo, sac({ named: 'offer' }),
    choose(q('library', 'me', { type: 'creature', maxCost: (_, c) => c.vars.sum + 3 }), 'best', 'Summon which creature?'), put('t'),
  ], {
    sub: 'Ritual', can: canOfferTwo,
    roles: ['build-around', 'finisher', 'search'], also: ['dragon', 'undead', 'beast', 'machine'],
    use: 'Two tokens bring a 5-cost, two 3-costs bring a 9-cost. Works with any giant in the game.',
    risk: 'Three cards for one creature, and Border Patrol exists.',
  }),
  spell('Rite of Unmaking', 4, 'Ritual. Sacrifice a creature. Destroy up to 2 enemy creatures.', [
    choose(mine(), 'fodder', 'Offer which creature?'), sac('t'), choose(foes(), 'harm', 'Destroy up to 2 creatures', { n: 2, opt: true }), destroy('t'),
  ], {
    sub: 'Ritual', can: (g, p) => g.creatures(p).length > 0 && exposed(g, p) > 0,
    roles: ['removal', 'sac outlet', 'control'], also: ['beast', 'machine', 'undead'],
    use: 'A Mouse for their two best creatures is a fair trade. Fair to you.',
    risk: 'Worthless with an empty board, so protect your fodder.',
  }),
  artifact('The Hungry Chalice', 2, 'Whenever you sacrifice a creature, add a counter. Use (0): Spend all counters to summon a creature costing that much or less from your hand.', {
    triggers: [{ on: 'sacrifice', is: { type: 'creature' }, do: [counter((_, c) => c.ev!.n)] }],
    active: { label: 'Pour it out', cost: 0, cond: (g, c) => g.hasRoom(c.p) && g.players[c.p].hand.some((r) => g.i(r).def.type === 'creature' && g.i(r).def.cost <= g.i(c.src).counters), do: [
      choose(q('hand', 'me', { type: 'creature', maxCost: (g, c) => g.i(c.src).counters }), 'best', 'Summon which creature?'),
      run((g, c) => { g.i(c.src).counters = 0; }), put('t'),
    ] },
    aiValue: 2, roles: ['build-around', 'ramp', 'finisher'], also: ['artifact', 'undead', 'blood'],
    use: 'Every other sacrifice card is secretly paying for a second giant.',
    risk: 'Slow to fill and sits in plain sight.',
  }),
  creature('Herald of the Rite', 2, 2, 2, 'Cultist', 'Arrival: Add a Ritual or Seal from your deck to your hand.', {
    play: [choose(q('deck', 'me', { fn: (g, i) => g.i(i).def.sub === 'Ritual' || g.i(i).def.sub === 'Seal' }), 'best', 'Add which card?'), toHand('t')],
    roles: ['starter', 'search'],
    use: 'Finds the ritual, then volunteers as the offering.',
    risk: 'Average body.',
  }),
  creature('Seal of Bone', 2, 2, 2, ['Undead', 'Cultist'], 'Seal. Last Breath: Deal 1 damage to the enemy hero for each Seal in your graveyard.', {
    sub: 'Seal', lastBreath: [dmg(inGy({ sub: 'Seal' }), enemyHero)],
    roles: ['extender', 'burn', 'bridge'], also: ['undead'],
    use: 'Counts itself once it is in the graveyard. The easiest Seal to break.',
    risk: 'Ordinary stats until the others are down there.',
  }),
  spell('Seal of Flame', 2, 'Seal. Deal 2 damage to any target, plus 1 for each Seal in your graveyard.', [
    choose(anything, 'harm', 'Burn which target?'), dmg(plus(2, inGy({ sub: 'Seal' })), 't'),
  ], {
    sub: 'Seal', roles: ['removal', 'burn', 'bridge'], also: ['spell'],
    use: 'A respectable burn spell even in decks that never meet the god.',
    risk: 'Two damage early on.',
  }),
  artifact('Seal of Brass', 1, 'Seal. Use (1): Sacrifice this. Draw a card, plus 1 more if you have another Seal in your graveyard.', {
    sub: 'Seal', active: { label: 'Break the Seal', cost: 1, oneShot: true, do: [
      run((g, c) => { c.vars.n = sealsIn(g, c.p) > 0 ? 2 : 1; }), sac('self'), draw((_, c) => c.vars.n),
    ] },
    aiValue: -0.5, roles: ['draw', 'bridge'], also: ['artifact'],
    use: 'Replaces itself and counts as an Artifact and a sacrifice along the way.',
    risk: 'Slow: two energy in total for a card or two.',
  }),
  trap('Seal of Night', 1, 'Seal. When an enemy creature attacks: It has -3 Attack this turn. Draw a card.', { on: 'attack', do: [pump('it', -3, 0), draw(1)] }, {
    sub: 'Seal', roles: ['defense', 'draw', 'bridge'], also: ['trap'],
    use: 'Snare Apprentice can fetch it. A cheap Trap that always replaces itself.',
    risk: 'Needs the opponent to attack.',
  }),
  creature('The Unsealed God', 8, 7, 7, ['Demon', 'Cultist'], 'Arrival: If all four Seals are in your graveyard, you win the game.', {
    play: [iff((g, c) => sealsIn(g, c.p) === 4, [win])],
    legendary: true, aiWhen: (g, p) => sealsIn(g, p) === 4 || g.players[p].energy >= 10,
    aiProgress: (g, p) => sealsIn(g, p) / 5,
    roles: ['alt win', 'build-around', 'finisher'], also: ['undead'],
    use: 'Seals can be played, milled, discarded or sacrificed. The Black Invocation can summon the god straight from your deck.',
    risk: 'Five specific cards. Banish one Seal and the prophecy fails.',
  }),
  field('Moonlit Altar', 2, 'Arrival: Summon a 1/1 Candlebearer. The first time each player sacrifices a creature each turn, they draw a card.', {
    play: [token('candlebearer')],
    triggers: [
      { on: 'sacrifice', who: 'me', is: { type: 'creature' }, max: 1, do: [draw(1)] },
      { on: 'sacrifice', who: 'opp', is: { type: 'creature' }, max: 1, do: [as([draw(1)])] },
    ],
    aiValue: 1.5, roles: ['draw', 'build-around'], also: ['undead', 'blood', 'machine'],
    use: 'Symmetrical, but most opponents never sacrifice anything.',
    risk: 'Mirror matches, and any other Field.',
  }),
  creature('High Priestess Ninurai', 5, 3, 5, 'Cultist', 'At the end of each turn, the first other creature of your own that you sacrificed that turn returns to play.', {
    triggers: [{ on: 'sacrifice', other: true, max: 1, is: { type: 'creature', token: false }, cond: (g, c) => g.i(c.ev!.i).zone === 'gy' && g.i(c.ev!.i).owner === c.p, do: [
      later('turnEnd', [run((g, c) => { if (g.i(c.ev!.i).zone !== 'gy' || g.i(c.src).zone !== 'board') c.ev = undefined; }), put('it')]),
    ] }],
    legendary: true, aiValue: 3, roles: ['build-around', 'revival', 'recycling'], also: ['undead', 'machine', 'illusion'],
    use: 'Sacrifice the same creature every turn. Last Breath now, Arrival later. Borrowed creatures stay in their owner\'s graveyard.',
    risk: 'Tokens don\'t return, and she must survive each turn.',
  }),
  creature('Azhkar, the Maw Beneath', 9, 8, 8, 'Demon', 'Overrun. Arrival: Destroy all enemy creatures that cost 4 or less.', {
    kw: kw('overrun'), play: [destroy(foes({ maxCost: 4 }))],
    legendary: true, roles: ['finisher'], also: ['undead', 'blood', 'chaos'],
    use: 'Hardly anyone pays nine. Revive it, invoke it, pour it from the Chalice or pay in blood.',
    risk: 'A dead card if the shortcut never comes.',
  }),
  spell('Procession of Candles', 3, 'Summon three 1/1 Candlebearers.', [token('candlebearer', 3)], {
    needsRoom: true, roles: ['tokens', 'starter'], also: ['beast', 'illusion', 'machine'],
    use: 'Three offerings, or three bodies for a Banner. Cultists also count as a creature type.',
    risk: 'Low impact by itself.',
  }),
  spell('Final Sermon', 4, 'Ritual. Sacrifice any number of creatures. Deal 2 damage to the enemy hero for each, plus 1.', [
    choose(mine(), 'fodder', 'Offer how many creatures?', { n: 6, opt: true }),
    run((g, c) => { c.vars.n = c.t.reduce((s, r) => s + (isAcolyte(g, r) ? 2 : 1), 0); }), sac('t'),
    iff((_, c) => c.vars.n > 0, [dmg((_, c) => c.vars.n * 2 + 1, enemyHero)]),
  ], {
    sub: 'Ritual', can: (g, p) => g.creatures(p).length > 0,
    aiWhen: (g, p) => g.creatures(p).length * 2 + 1 >= g.players[1 - p].hp || g.creatures(p).length >= 5,
    roles: ['finisher', 'burn', 'sac outlet'], also: ['beast', 'undead', 'machine'],
    use: 'Guards don\'t stop a sermon. Every sacrifice and death trigger fires on the way out.',
    risk: 'Leaves you with an empty board if it doesn\'t finish the job.',
  }),
  creature('Choir of Open Mouths', 3, 2, 4, 'Cultist', 'Whenever you sacrifice a creature, deal 1 damage to the enemy hero and heal 1 health.', {
    triggers: [{ on: 'sacrifice', is: { type: 'creature' }, do: [dmg((_, c) => c.ev!.n, enemyHero), heal((_, c) => c.ev!.n)] }],
    aiValue: 2, roles: ['burn', 'healing', 'build-around'], also: ['undead', 'blood', 'weather'],
    use: 'Turns fodder into inevitability. Healing also wakes Rainsinger.',
    risk: 'Small numbers that need many sacrifices.',
  }),
]);

