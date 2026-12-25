import {
  anything, artifact, aura, banish, buff, choose, cheaper, costs, counter, creature, destroy, dmg, draw, eventN, field, foes, heal, iff, kw, pack, q, run, sac, spell,
  toDeck, toHand, anyone,
} from './dsl';
import { TRIBES } from './tokens';
import type { Tribe } from '../engine/types';

/** The toolbox: cards that ask a question about your deck rather than joining a family. */
export const neutral = pack('neutral', [
  creature('Old Gatekeeper', 2, 1, 4, 'Warden', 'Guard. The creature behind this has Veil. (Veil: can\'t be chosen by enemy effects.)', {
    kw: kw('guard'), statics: [aura(undefined, { scope: 'behind', kw: kw('veil') })],
    roles: ['defense', 'starter'], also: ['trap'],
    use: 'Put your engine directly behind it and removal can\'t touch it.',
    risk: 'Only one creature is covered, and area damage ignores Veil.',
  }),
  creature('Wandering Cartographer', 3, 2, 3, 'Fey', 'Arrival: Look at 3 cards from your deck and add one to your hand.', {
    play: [choose(q('deck', 'me'), 'best', 'Take which card?', { sample: 3 }), toHand('t')],
    roles: ['search', 'draw'], also: ['spell', 'ritual', 'artifact'],
    use: 'Smooths out any combo deck without caring what the combo is.',
    risk: 'Honest stats, honest price.',
  }),
  creature('Night Smuggler', 2, 2, 3, 'Fey', 'Arrival: You may shuffle a card from your hand into your deck. If you do, draw a card.', {
    play: [choose(q('hand', 'me'), 'fodder', 'Smuggle which card back?', { opt: true }), iff((_, c) => c.t.length > 0, [toDeck('t'), draw(1)])],
    roles: ['starter', 'draw'], also: ['ritual', 'chaos', 'illusion'],
    use: 'Puts a creature you wanted to summon from the deck back where it belongs. Also a shuffle trigger.',
    risk: 'Doesn\'t gain a card by itself.',
  }),
  artifact('The Overdue Library', 3, 'Arrival: Shuffle up to 2 cards from your hand into your deck. Whenever a card is shuffled into it, draw one that costs 1 less (twice per turn).', {
    play: [choose(q('hand', 'me'), 'fodder', 'Return up to 2 cards to the library', { n: 2, opt: true }), toDeck('t')],
    triggers: [{ on: 'shuffle', max: 2, do: [draw(1), cheaper('last', -1)] }],
    legendary: true, aiValue: 1.5, roles: ['build-around', 'draw', 'cost control'], also: ['artifact', 'illusion'],
    use: 'Trades two bad cards for two cheaper ones at once. Recurring Dream and Night Smuggler keep it open.',
    risk: 'After the first exchange it only works in a deck that keeps shuffling.',
  }),
  artifact('Vacant Crown', 3, 'While your hand is empty, your creatures have +2/+1.', {
    statics: [aura(undefined, { atk: 2, hp: 1, cond: (g, c) => g.players[c.p].hand.length === 0 })],
    aiValue: 1.5, roles: ['build-around', 'buff'], also: ['blood', 'beast', 'artifact', 'machine'],
    use: 'Play everything, hold nothing. Tokens, Embers and Spare Parts help you empty your hand.',
    risk: 'Drawing a card you can\'t play switches it off, and health drops with it.',
  }),
  creature('Motley Captain', 4, 3, 4, 'Fey', 'Arrival: Draw a card for each different creature type among your other creatures (up to 3).', {
    play: [draw((g, c) => {
      const kinds = new Set<Tribe>();
      for (const r of g.creatures(c.p)) if (r !== c.src) for (const t of g.i(r).def.tribes) kinds.add(t);
      return Math.min(3, kinds.size);
    })],
    roles: ['draw', 'build-around'], also: ['illusion', 'ritual', 'chaos'],
    use: 'Rewards a crew with nothing in common. One two-type creature already counts for two.',
    risk: 'Weak in a deck with one family.',
  }),
  creature('The Shapeless', 2, 2, 2, TRIBES.slice(), 'Counts as every creature type.', {
    roles: ['bridge', 'build-around'], also: ['dragon', 'machine', 'beast', 'undead', 'weather', 'ritual'],
    use: 'Evolves into anything, bolts like a Machine, howls like a Beast, ignores Weather and feeds Muster the Forgotten.',
    risk: 'No text of its own beyond that.',
  }),
  creature('Nullblade Courier', 3, 3, 3, 'Phantom', 'Arrival: Destroy an enemy Artifact or face-down card.', {
    play: [choose(q('support', 'opp'), 'harm', 'Destroy which card?'), destroy('t')],
    roles: ['tech', 'disruption'], also: ['illusion'],
    use: 'Breaks engines, alternative win conditions and nerves.',
    risk: 'Only a plain 3/3 if there is nothing to break.',
  }),
  artifact('Censer of Quiet', 1, 'Use (0): Sacrifice this. Banish your opponent\'s graveyard and draw a card.', {
    active: { label: 'Light the censer', cost: 0, oneShot: true, do: [sac('self'), banish(q('gy', 'opp')), draw(1)] },
    roles: ['tech', 'disruption'], also: ['artifact'],
    use: 'Sits there as a threat to every graveyard deck, then replaces itself.',
    risk: 'Announces its plan a turn early.',
  }),
  spell('Skybreak', 4, 'Deal 5 damage to any target.', [choose(anything, 'harm', 'Deal 5 damage to…'), dmg(5, 't')], {
    roles: ['removal', 'burn'], also: ['spell'],
    use: 'Reliable. Every pool needs one honest card to measure the dishonest ones against.',
    risk: 'Pays full price for simplicity.',
  }),
  spell('Reset the Table', 7, 'Destroy all creatures.', [destroy(anyone())], {
    aiWhen: (g, p) => {
      const sum = (q: 0 | 1) => g.creatures(q).reduce((s, r) => s + g.worth(r), 0);
      const back = g.players[p].hand.some((r) => g.i(r).def.id === 'second-dawn');
      return sum((1 - p) as 0 | 1) > (back ? 4 : sum(p) + 8);
    },
    roles: ['removal', 'control', 'build-around'], also: ['undead', 'beast', 'trap'],
    use: 'Creatures with Last Breath, Second Dawn or a graveyard plan make it one-sided.',
    risk: 'Costs your whole turn, so the opponent rebuilds first.',
  }),
  creature('Singular Sage', 6, 4, 6, 'Mage', 'Arrival: If your deck holds no two copies of the same card, draw 3 cards.', {
    play: [iff((g, c) => {
      const ids = g.players[c.p].deck.map((r) => g.i(r).def.id);
      return new Set(ids).size === ids.length;
    }, [draw(3)])],
    legendary: true, roles: ['build-around', 'draw'],
    use: 'Thirty different cards, thirty small surprises. Tutors make a one-of deck consistent.',
    risk: 'Two copies of anything left in the deck switches it off.',
  }),
  spell('Verdict', 4, 'Destroy an enemy creature. Your opponent draws a card.', [choose(foes(), 'harm', 'Destroy which creature?'), destroy('t'), draw(1, 'opp')], {
    roles: ['removal', 'control'], also: ['trap', 'spell'],
    use: 'Answers anything without Veil, no matter its size.',
    risk: 'You fall a card behind each time.',
  }),
  creature('Keeper of the Last Page', 4, 2, 6, 'Mage', 'If this was in play when the turn began and you would draw from an empty deck, you win instead.', {
    statics: [{ k: 'flag', f: 'emptyDeckWins', settled: true }],
    legendary: true, aiValue: 1,
    aiWhen: (g, p) => g.players[p].deck.length <= 6,
    aiProgress: (g, p) => (g.creatures(p).some((r) => g.i(r).def.id === 'keeper-of-the-last-page') ? 0.9 : 0.25) * (1 - g.players[p].deck.length / 30) ** 2,
    roles: ['alt win', 'build-around'], also: ['undead', 'spell', 'blood', 'chaos'],
    use: 'Mill, draw and tutor through all thirty cards. Your deck is the clock.',
    risk: 'Your opponent always gets a turn to remove it. If the Keeper dies while your deck is empty, the clock is yours.',
  }),
  creature('Travelling Apothecary', 2, 2, 2, 'Fey', 'Arrival: Heal 4 health to you or a friendly creature.', {
    play: [choose(q('chars', 'me'), 'help', 'Heal whom?'), heal(4, 't')],
    roles: ['healing', 'defense'], also: ['weather', 'blood'],
    use: 'Undoes a Blood Price and triggers Rainsinger.',
    risk: 'Wasted at full health.',
  }),
  creature('Maestro of Small Steps', 4, 3, 4, 'Fey', 'You may move twice each turn. Whenever a friendly creature moves, it gains +1/+1 (3 times per turn).', {
    statics: [{ k: 'flag', f: 'secondMove' }], triggers: [{ on: 'move', max: 3, do: [buff('it', 1, 1)] }],
    legendary: true, aiValue: 2.5, roles: ['build-around', 'buff'], also: ['beast', 'machine', 'trap'],
    use: 'Turns the formation into a resource. Trading places counts for both dancers, and position cards get two chances to be right.',
    risk: 'Spread the bonus and it looks harmless; stack it and one removal takes it all.',
  }),
  spell('About Face', 2, 'Swap your opponent\'s Frontline with their Backline.', [run((g, c) => g.flipRows((1 - c.p) as 0 | 1))], {
    can: (g, p) => g.creatures((1 - p) as 0 | 1).length > 0,
    roles: ['disruption', 'control', 'build-around'], also: ['weather', 'undead', 'trap'],
    use: 'Drags the hidden engine into the open and sends the wall to the back. Frontline damage and Weather suddenly hit the right creatures.',
    risk: 'Does nothing about the creatures themselves, and Reach attackers barely notice.',
  }),
  artifact('The Overflowing Cup', 3, 'Healing beyond your starting health collects here. Use (1): Spend it all to deal that much damage to any target.', {
    triggers: [{ on: 'overheal', do: [counter(eventN)] }],
    active: { label: 'Pour it out', cost: 1, cond: (g, c) => g.i(c.src).counters > 0, do: [
      choose(anything, 'harm', 'Pour it over which target?'), run((g, c) => { c.vars.n = g.i(c.src).counters; g.i(c.src).counters = 0; }), dmg((_, c) => c.vars.n, 't'),
    ] },
    legendary: true, aiValue: 1, roles: ['build-around', 'finisher', 'healing'], also: ['weather', 'blood', 'trap', 'artifact'],
    use: 'Every wasted point of healing becomes a weapon. Gentle Rain fills it by itself, Drain and Siphon Soul do the rest.',
    risk: 'Useless while you are actually losing.',
  }),
  creature('Vanguard Drummer', 2, 1, 3, 'Warden', 'The creature in front of this has +2/+1.', {
    statics: [aura(undefined, { scope: 'ahead', atk: 2, hp: 1 })],
    aiValue: 1.5, roles: ['buff'], also: ['beast', 'machine', 'trap'],
    use: 'Cheap power that hides behind what it empowers. Best with Overrun, Drain or Twinstrike in front.',
    risk: 'Formation matters: move either one and the bonus is gone.',
  }),
  creature('The Lone Reed', 3, 2, 3, 'Warden', 'While this is your only creature, it has +3/+3 and Twinstrike. (Twinstrike: attacks twice.)', {
    statics: [aura(undefined, { scope: 'self', atk: 3, hp: 3, kw: kw('twinstrike'), cond: (g, c) => g.creatures(c.p).length === 1 })],
    aiValue: 0.5, roles: ['build-around', 'finisher'], also: ['trap', 'artifact', 'spell'],
    use: 'Build a deck of spells, Traps and Artifacts with a single hero on the field.',
    risk: 'One removal and you start again from nothing.',
  }),
  field('Open Market', 2, 'Arrival: Draw a card. The first card each player plays each turn costs 1 less.', {
    play: [draw(1)],
    statics: [costs(undefined, -1, 'any', (g, c) => g.players[g.i(c.each).owner].cards === 0)],
    aiValue: 0.5, roles: ['cost control', 'draw'], also: ['spell', 'machine', 'blood'],
    use: 'Smooth turns for everyone. You benefit first because you planned for it.',
    risk: 'Perfectly fair, which is a problem if you are behind.',
  }),
]);

