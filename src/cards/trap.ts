import {
  artifact, aura, banish, choose, costs, count, creature, destroy, dmg, draw, endTurn, field, foes, freeze, iff, kw, lose, negate, pack, q, run,
  setTrap, spell, toHand, token, trap, win,
} from './dsl';
import { isHero } from '../engine/types';

/** Traps spring by themselves on the opponent's turn. The mind game is what the face-down card might be. */
export const traps = pack('trap', [
  creature('Snare Apprentice', 2, 1, 3, 'Warden', 'Arrival: Add a Trap from your deck to your hand.', {
    play: [choose(q('deck', 'me', { type: 'trap' }), 'best', 'Add which Trap?'), toHand('t')],
    roles: ['starter', 'search'], also: ['ritual'],
    use: 'Fetches the right answer for the matchup, or Seal of Night for a ritual.',
    risk: 'A slow body that needs a varied Trap package to be worth it.',
  }),
  trap('Snarewire', 1, 'When an enemy creature attacks: Stop the attack and Freeze the attacker.', { on: 'attack', do: [negate, freeze('it')] }, {
    roles: ['defense', 'disruption'], also: ['weather'],
    use: 'Buys nearly two turns from a single big attacker.',
    risk: 'The smallest attacker can trip it on purpose.',
  }),
  trap('Pitfall', 3, 'When your opponent summons a creature with 4 or more Attack: Destroy it.', {
    on: 'summon', is: { fn: (g, i) => g.i(i).zone === 'board' && g.atk(i) >= 4 }, do: [destroy('it')],
  }, {
    roles: ['removal', 'disruption'],
    use: 'Catches revived and evolved giants just as well as played ones.',
    risk: 'Its Arrival has already happened. Swarms walk right over it.',
  }),
  trap('Counterscript', 2, 'When your opponent casts a spell: Negate it.', { on: 'spellDeclare', do: [negate] }, {
    roles: ['disruption', 'control'],
    use: 'Wrecks decks that lean on one key spell.',
    risk: 'A free Ember or Spare Part baits it out.',
  }),
  trap('Mirrored Ward', 3, 'When an enemy attacks your hero: Stop the attack and deal the attacker\'s Attack to all enemy Frontline creatures.', {
    on: 'attack', cond: (_, c) => isHero(c.ev!.tgt!), do: [run((g, c) => { c.vars.a = g.atk(c.ev!.i); }), negate, dmg((_, c) => c.vars.a, foes({ row: 0 }))],
  }, {
    roles: ['defense', 'removal', 'control'],
    use: 'The bigger their threat, the bigger your board wipe.',
    risk: 'A 1-Attack scout wastes it.',
  }),
  trap('Border Patrol', 1, 'When your opponent summons a creature from a graveyard or deck: Banish it.', {
    on: 'summon', is: { token: false }, cond: (_, c) => c.ev!.from === 'gy' || c.ev!.from === 'deck', do: [banish('it')],
  }, {
    roles: ['tech', 'disruption'],
    use: 'The clean answer to revival, evolution and rituals.',
    risk: 'Sits there doing nothing against fair decks.',
  }),
  trap('Curfew', 2, 'After your opponent plays their fourth card in a turn: End their turn.', {
    on: 'play', cond: (g, c) => g.players[c.ev!.p].cards >= 4, do: [endTurn],
  }, {
    roles: ['tech', 'disruption'],
    use: 'Stops spell chains and migration turns before the payoff.',
    risk: 'Opponents who notice simply play three cards per turn.',
  }),
  trap('Sealed Letter', 1, 'At the end of your opponent\'s turn: Draw 2 cards.', { on: 'turnEnd', do: [draw(2)] }, {
    aiValue: 2.5, roles: ['draw', 'bridge'], also: ['neutral'],
    use: 'Looks exactly like danger. Triggers everything that cares about Traps springing, every time.',
    risk: 'Slow, and Nullblade Courier can intercept it.',
  }),
  trap('Ambush Den', 3, 'When an enemy creature attacks: Summon two 2/2 Den Wolves with Guard.', { on: 'attack', do: [token('den-wolf', 2, { row: 0 })] }, {
    roles: ['defense', 'tokens', 'bridge'], also: ['beast'],
    use: 'Four power for three energy, ready to attack on your next turn.',
    risk: 'The triggering attack still connects.',
  }),
  creature('Patient Sentinel', 3, 1, 5, 'Warden', 'Guard. Has +1 Attack for each card you have set face-down.', {
    kw: kw('guard'), statics: [aura(undefined, { scope: 'self', atk: count(q('traps', 'me')) })],
    roles: ['defense', 'buff'],
    use: 'Holds the Frontline while your Traps do the work.',
    risk: 'Mostly a wall.',
  }),
  creature('Judge of Small Errors', 3, 2, 4, 'Warden', 'Whenever one of your Traps springs, your opponent loses 3 health.', {
    triggers: [{ on: 'trapSprung', do: [lose(3, 'opp')] }],
    aiValue: 2, roles: ['burn', 'build-around', 'finisher'], also: ['blood'],
    use: 'Gives a patient deck a way to end the game. Even a one-energy Trap is now a threat.',
    risk: 'A careful opponent removes the Judge first and triggers the Traps afterwards.',
  }),
  artifact("Trapsmith's Ledger", 2, 'Whenever one of your Traps springs, draw a card and heal 2 health.', {
    triggers: [{ on: 'trapSprung', do: [draw(1), { op: 'heal', n: 2, to: q('hero', 'me') }] }],
    aiValue: 2, roles: ['draw', 'build-around'], also: ['artifact'],
    use: 'Turns one-for-one answers into card advantage.',
    risk: 'Takes one of five support slots your Traps also need.',
  }),
  creature('Ysolde, Keeper of Keys', 5, 3, 6, 'Warden', 'When one of your Traps springs, set a different Trap from your deck (once per turn).', {
    triggers: [{ on: 'trapSprung', max: 1, do: [setTrap(q('deck', 'me', { type: 'trap', fn: (g, i, c) => g.i(i).def.id !== g.i(c.ev!.i).def.id }, { pick: 'random', n: 1 }))] }],
    legendary: true, aiValue: 3, roles: ['build-around', 'search'],
    use: 'A Trap deck that never runs out. More different Traps means more surprises.',
    risk: 'She has to survive your opponent\'s turn.',
  }),
  field('Law of Small Blades', 2, 'Creatures with 5 or more Attack can\'t attack.', {
    statics: [{ k: 'flag', f: 'smallBlades', who: 'any' }],
    aiValue: 1.5, roles: ['control', 'build-around', 'tech'], also: ['beast', 'machine', 'neutral'],
    use: 'Build with many small attackers and watch dragons sulk. The Whelp army\'s revenge.',
    risk: 'Any other Field replaces it.',
  }),
  artifact('Oubliette', 3, 'Arrival: Banish an enemy creature until this leaves play.', {
    play: [choose(foes(), 'harm', 'Lock away which creature?'), run((g, c) => { for (const r of c.t) if (g.i(r).zone === 'board' && !g.i(r).isToken) g.i(r).jail = c.src; }), banish('t')],
    can: (g, p) => g.creatures((1 - p) as 0 | 1).length > 0,
    roles: ['removal', 'bridge'], also: ['artifact', 'neutral'],
    use: 'Clean removal that dodges Last Breath and also counts as an Artifact.',
    risk: 'Destroy the Artifact and the creature returns, Arrival and all.',
  }),
  spell('Vigil', 2, 'Draw 2 cards. Your creatures can\'t attack this turn.', [draw(2), run((g, c) => { for (const r of g.creatures(c.p)) g.i(r).attacks = 9; })], {
    roles: ['draw'], also: ['neutral', 'spell'],
    use: 'Free value for decks that attack rarely. Attack first in decks that do, then cast it.',
    risk: 'Creatures you play afterwards can still attack, but only if they have Swift.',
  }),
  artifact('The Long Siege', 5, 'End of your turn: If you lost no health since your last turn ended, add a mark. At 4 marks, you win.', {
    triggers: [
      { on: 'loseHp', do: [run((g, c) => { g.i(c.src).memo = 1; })] },
      { on: 'turnEnd', do: [
        iff((g, c) => g.i(c.src).memo === 0, [{ op: 'counter', to: 'self', n: 1 }]),
        run((g, c) => { g.i(c.src).memo = 0; }),
        iff((g, c) => g.i(c.src).counters >= 4, [win]),
      ] },
    ],
    legendary: true, aiValue: 3, aiProgress: (g, p) => Math.max(0, ...g.artifacts(p).filter((r) => g.i(r).def.id === 'the-long-siege').map((r) => g.i(r).counters / 4)),
    roles: ['alt win', 'build-around', 'control'], also: ['artifact', 'neutral'],
    use: 'Win by perfect defense: Guards, healing doesn\'t matter, only the wall does.',
    risk: 'A single point of damage each turn stalls it. Any Artifact removal ends it.',
  }),
  creature('Tollkeeper', 4, 3, 5, 'Warden', 'After your opponent plays a card in a turn, their other cards cost 1 more that turn.', {
    statics: [costs(undefined, 1, 'opp', (g, c) => g.players[g.i(c.each).owner].cards >= 1)],
    aiValue: 1.5, roles: ['disruption', 'control'], also: ['neutral'],
    use: 'Slows chains without stopping fair play.',
    risk: 'Barely matters against one big card per turn.',
  }),
]);

