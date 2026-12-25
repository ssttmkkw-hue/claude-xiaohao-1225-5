import {
  anyone, artifact, as, buff, cheaper, choose, counter, create, creature, discard, discover, dmg, draw, energy, field, foes, iff, lose, mine,
  pack, q, roll, rolled, run, setCost, setStats, spell, token, transform, win,
} from './dsl';
import { collectible } from '../engine/registry';
import type { Game } from '../engine/game';
import type { Ref } from '../engine/types';

/** A random collectible creature of an exact cost, stepping toward the middle when none exists. */
const randomCreature = (g: Game, cost: number): string => {
  for (let d = 0; d < 11; d++) {
    for (const n of [cost - d, cost + d]) {
      const pool = collectible().filter((x) => x.type === 'creature' && x.cost === n);
      if (pool.length) return pool[g.int(pool.length)].id;
    }
  }
  return 'mouse';
};
const shifted = (delta: number) => (g: Game, _c: unknown, i: Ref) => randomCreature(g, Math.max(1, g.i(i).def.cost + delta));

const shakeTheHat = [run((g, c) => {
  const hand = g.players[c.p].hand.slice().sort((a, b) => g.cost(b) - g.cost(a));
  if (hand.length) {
    c.t = [hand[0]];
    c.vars.n = g.int(g.cost(hand[0]) + 1);
  }
}), iff((_, c) => c.t.length > 0, [setCost('t', (_, c) => c.vars.n)])];

/** Dice are fun when you can lean on them: every roll here can be weighted, repeated or profited from. */
export const chaos = pack('chaos', [
  creature('Gremlin Bookmaker', 1, 1, 2, 'Fey', 'Arrival: Roll a die. On 4 or more, draw a card.', {
    play: [roll, iff((g, c) => rolled(g, c) >= 4, [draw(1)])],
    roles: ['starter', 'draw'], also: ['neutral'],
    use: 'Three times out of four with Loaded Dice.',
    risk: 'A 1/2 for one when the dice are cold.',
  }),
  creature('Dicebound Gremlin', 2, 1, 2, 'Fey', 'Arrival: Roll a die. Gain +1/+1 for every 2 rolled.', {
    play: [roll, buff('self', (g, c) => Math.floor(rolled(g, c) / 2), (g, c) => Math.floor(rolled(g, c) / 2))],
    roles: ['starter', 'buff'],
    use: 'Between 1/2 and 4/5. Bounce it if you don\'t like the result.',
    risk: 'You decide what to attack only after you know what you got.',
  }),
  creature('High Roller', 4, 3, 3, 'Fey', 'Arrival: Roll a die and deal that much damage to an enemy creature. On 5 or more, draw a card.', {
    play: [choose(foes(), 'harm', 'Bet against which creature?'), roll, dmg(rolled, 't'), iff((g, c) => rolled(g, c) >= 5, [draw(1)])],
    roles: ['removal', 'draw'],
    use: 'Removal and a card on a good day. Two Arrivals, two rolls.',
    risk: 'You choose the target before the roll.',
  }),
  artifact('Loaded Dice', 2, 'Whenever you roll a die, roll two and keep the higher.', {
    statics: [{ k: 'flag', f: 'luckyRolls' }],
    aiValue: 1.5, roles: ['build-around'], also: ['artifact'],
    use: 'Raises the average roll from 3.5 to 4.5 and makes sixes nearly twice as common.',
    risk: 'Nothing without dice cards.',
  }),
  artifact('Wheel of Oddities', 3, 'Start of your turn: Roll a die. 1: Lose 3 health. 2-3: Summon a 2/2 Den Wolf with Guard. 4-5: Draw a card. 6: Gain 3 energy.', {
    triggers: [{ on: 'turnStart', do: [roll, run((g, c) => {
      const n = c.vars.roll;
      const ops = n === 1 ? [lose(3)] : n <= 3 ? [token('den-wolf')] : n <= 5 ? [draw(1)] : [energy(3)];
      g.queue.unshift({ ops, pc: 0, c });
    })] }],
    aiValue: 2.5, roles: ['build-around', 'draw', 'tokens'], also: ['artifact', 'blood', 'beast'],
    use: 'Something happens every turn. Even the 1 is useful in a blood deck.',
    risk: 'You can\'t plan around it.',
  }),
  spell('Wild Mutation', 2, 'Transform a friendly creature into a random creature that costs 2 more.', [
    choose(mine(), 'fodder', 'Mutate which creature?'), transform('t', shifted(2)),
  ], {
    roles: ['transform', 'extender'], also: ['beast', 'machine', 'neutral'],
    use: 'Use it on something wounded, spent or silenced, and get a fresh body from the entire card pool.',
    risk: 'Random creature, and its Arrival does not trigger.',
  }),
  spell('Toadstool Hex', 3, 'Transform an enemy creature into a 1/1 Toad.', [choose(foes(), 'harm', 'Hex which creature?'), transform('t', 'toad')], {
    roles: ['removal', 'disruption', 'transform'], also: ['neutral', 'spell'],
    use: 'Ignores Last Breath and leaves nothing useful in the graveyard.',
    risk: 'Leaves a body behind.',
  }),
  spell('Carnival of Masks', 6, 'Transform your creatures into random ones that cost 2 more, and enemy creatures into random ones that cost 2 less.', [
    transform(mine(), shifted(2)), transform(foes(), shifted(-2)),
  ], {
    legendary: true, aiWhen: (g, p) => g.creatures(p).length + g.creatures((1 - p) as 0 | 1).length >= 4,
    roles: ['transform', 'finisher', 'high risk'], also: ['beast', 'neutral'],
    use: 'Token swarms gain most: every 1/1 becomes a 3-cost creature.',
    risk: 'Your best creature may turn into a clown.',
  }),
  spell('Reckless Gamble', 2, 'Discard your hand. Draw that many cards, plus 1.', [
    run((g, c) => { c.vars.n = g.players[c.p].hand.length + 1; }), discard(q('hand', 'me')), draw((_, c) => Math.min(8, c.vars.n)),
  ], {
    aiWhen: (g, p) => g.players[p].hand.length >= 2 && g.players[p].hand.length <= 6,
    roles: ['draw', 'graveyard filler', 'high risk'], also: ['undead', 'spell'],
    use: 'A new hand and a stocked graveyard in one card. Echo cards don\'t mind being discarded.',
    risk: 'You may throw away exactly what you needed.',
  }),
  artifact('Topsy-Turvy Hat', 3, 'Arrival and start of your turn: The most expensive card in your hand gets a random cost from 0 to its cost.', {
    play: shakeTheHat, triggers: [{ on: 'turnStart', do: shakeTheHat }],
    aiValue: 2.5, roles: ['cost control', 'build-around'], also: ['artifact', 'dragon', 'ritual'],
    use: 'Fill your deck with absurdly expensive cards and let the hat sort it out.',
    risk: 'Sometimes it rolls exactly the printed cost.',
  }),
  creature('Lady Sixfold', 5, 3, 6, 'Fey', 'Whenever you roll a 6, draw a card and give her a star. At 4 stars, you win.', {
    triggers: [{ on: 'roll', cond: (_, c) => c.ev!.n === 6, do: [counter(1), draw(1), iff((g, c) => g.i(c.src).counters >= 4 && g.i(c.src).def.id === 'lady-sixfold', [win])] }],
    legendary: true, aiValue: 2.5, aiProgress: (g, p) => Math.max(0, ...g.creatures(p).filter((r) => g.i(r).def.id === 'lady-sixfold').map((r) => g.i(r).counters / 4)),
    roles: ['alt win', 'build-around', 'draw'], also: ['neutral'],
    use: 'Roll as often as you can with dice as loaded as possible.',
    risk: 'Stars vanish if she leaves play, so guard her well.',
  }),
  spell('Unfair Trade', 1, 'Swap a card in your hand with a random card from your opponent\'s hand. The card you get costs 2 less.', [
    choose(q('hand', 'me', { fn: (_, i, c) => i !== c.src }), 'fodder', 'Give away which card?'),
    run((g, c) => {
      const foe = (1 - c.p) as 0 | 1;
      const give = c.t[0];
      const theirs = g.players[foe].hand;
      if (!give || !theirs.length) return;
      const get = theirs[g.int(theirs.length)];
      const swap = (r: Ref, from: 0 | 1, to: 0 | 1) => {
        g.players[from].hand = g.players[from].hand.filter((x) => x !== r);
        g.players[to].hand.push(r);
        g.i(r).owner = g.i(r).ctrl = to;
      };
      swap(give, c.p, foe);
      swap(get, foe, c.p);
      c.t = [get];
      if (g.logs) g.note('effect', `${g.names[c.p]} trades a card and gets ${g.name(get)}.`, get, undefined, undefined, foe);
    }), cheaper('t', -2),
  ], {
    can: (g, p) => g.players[1 - p].hand.length > 0,
    roles: ['disruption', 'cost control'], also: ['illusion', 'spell'],
    use: 'Hand them your worst card or a Cursed Idol. Every combo piece they lose is a small victory.',
    risk: 'You give up a card you chose to play, for one you didn\'t.',
  }),
  creature('Fickle Muse', 3, 2, 4, 'Fey', 'After you play another card, roll a die. On 5 or more, gain 1 energy (3 times per turn).', {
    triggers: [{ on: 'play', other: true, max: 3, do: [roll, iff((g, c) => rolled(g, c) >= 5, [energy(1)])] }],
    aiValue: 1.5, roles: ['extender', 'build-around'], also: ['spell', 'machine'],
    use: 'The steadiest source of rolls, so she and Lady Sixfold are close friends.',
    risk: 'One time in three, on average.',
  }),
  field('Wishing Well', 2, 'Arrival and start of each turn: That player rolls a die. On 4 or more, they draw a card.', {
    play: [roll, iff((g, c) => rolled(g, c) >= 4, [draw(1)])],
    triggers: [{ on: 'turnStart', who: 'any', do: [as([roll, iff((g, c) => rolled(g, c) >= 4, [draw(1)])])] }],
    aiValue: 0.5, roles: ['draw', 'build-around'], also: ['neutral'],
    use: 'Even for both players, unless your dice are loaded.',
    risk: 'Lucky opponents exist.',
  }),
  spell('Mystery Parcel', 1, 'Choose one of 3 random cards from the whole collection. Add it to your hand. It costs 1 less.', [
    discover(() => collectible().map((d) => d.id), 'Open the parcel'), create((_, c) => c.defs[0] ?? null, 1, { cost: -1 }),
  ], {
    roles: ['draw', 'extender'], also: ['spell', 'neutral'],
    use: 'The easiest way to be surprised by a card you never considered. Good filler for Surge.',
    risk: 'Random cards rarely fit a precise plan.',
  }),
  spell('Rewrite Fate', 2, 'Roll two dice. A creature\'s Attack becomes the first result and its Health the second.', [
    choose(anyone(), 'best', 'Rewrite which creature?'), roll, run((_, c) => { c.vars.a = c.vars.roll; }), roll, setStats('t', (_, c) => c.vars.a, rolled),
  ], {
    roles: ['removal', 'buff', 'bridge'], also: ['beast', 'neutral'],
    use: 'Ruins a giant or promotes a token. Also simply two rolls for 2 energy.',
    risk: 'Now and then it does the opposite of what you meant.',
  }),
]);

