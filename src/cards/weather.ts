import {
  aura, anyone, artifact, create, creature, discover, dmg, draw, energy, enemies, evolve, field, foes, freeze, heal, iff, kw, modes, pack,
  put, setField, spell, token, weatherIs, as, myHero,
} from './dsl';
import type { Filter } from '../engine/types';

export const WEATHERS = ['scorching-sun', 'deep-frost', 'thunderhead', 'gentle-rain'];
/** Elementals are at home in any weather, so every Weather skips them. */
const exposed: Filter = { fn: (g, i) => !g.i(i).def.tribes.includes('Elemental') };
const front: Filter = { row: 0, fn: exposed.fn };
const setWeather = (id: string) => setField(() => id);

/** One Field is active for both players. The deck wins by being the only one dressed for it. */
export const weather = pack('weather', [
  field('Scorching Sun', 2, 'Weather. End of each turn: Deal 1 damage to all Frontline creatures. (Weather never affects Elementals.)', {
    sub: 'Weather', triggers: [{ on: 'turnEnd', who: 'any', do: [dmg(1, anyone(front))] }],
    aiValue: 0.5, roles: ['control', 'removal'], also: ['beast', 'neutral'],
    use: 'Wipes out tokens in two turns and wakes the Sunflare Phoenix.',
    risk: 'Burns your own Frontline as well.',
  }),
  field('Deep Frost', 2, 'Weather. Frontline creatures have -2 Attack.', {
    sub: 'Weather', statics: [aura(front, { who: 'any', atk: -2 })],
    aiValue: 0.5, roles: ['control', 'defense'], also: ['trap', 'neutral'],
    use: 'Stalls ground attackers. Reach creatures in the Backline don\'t notice.',
    risk: 'Your own Frontline freezes too.',
  }),
  field('Thunderhead', 2, 'Weather. End of each turn: Deal 2 damage to the creature with the highest Attack.', {
    sub: 'Weather', triggers: [{ on: 'turnEnd', who: 'any', do: [dmg(2, anyone(exposed, { pick: 'maxAtk', n: 1 }))] }],
    aiValue: 0.5, roles: ['control', 'removal'], also: ['neutral'],
    use: 'Wears down whichever side has the tallest creature. Go wide and let it strike theirs.',
    risk: 'It strikes you if you have the biggest creature.',
  }),
  field('Gentle Rain', 1, 'Weather. Start of each turn: That player heals 2 health.', {
    sub: 'Weather', triggers: [{ on: 'turnStart', who: 'any', do: [as([heal(2)])] }],
    aiValue: 0.5, roles: ['healing'], also: ['blood', 'neutral'],
    use: 'Pays for self-damage and triggers Rainsinger every turn.',
    risk: 'Your opponent heals as well, unless they are already healthy.',
  }),
  creature('Weathervane Sprite', 2, 2, 2, 'Elemental', 'Arrival: Choose a Weather and add it to your hand.', {
    play: [discover(() => WEATHERS, 'Add which Weather to your hand?', 4), create((_, c) => c.defs[0] ?? null)],
    roles: ['starter', 'search'], also: ['neutral'],
    use: 'You never need to put a Weather in your deck to have the right one.',
    risk: 'The Weather still costs energy.',
  }),
  creature('Stormcaller', 3, 2, 4, ['Elemental', 'Mage'], 'Whenever the Field changes, deal 2 damage to a random enemy.', {
    triggers: [{ on: 'fieldChange', who: 'any', do: [dmg(2, { ...enemies, pick: 'random', n: 1 })] }],
    aiValue: 2, roles: ['build-around', 'burn'], also: ['artifact'],
    use: 'Your opponent\'s Fields trigger it too. Barometer changes the sky every turn.',
    risk: 'Random targets.',
  }),
  creature('Rimeback Colossus', 6, 5, 7, 'Elemental', 'Guard. Costs 2 less during Deep Frost.', {
    kw: kw('guard'), selfCost: (g) => (g.weather() === 'deep-frost' ? -2 : 0),
    roles: ['defense', 'cost control'], also: ['trap'],
    use: 'A turn-four wall if the cold comes early, and unaffected by it.',
    risk: 'Average without Frost.',
  }),
  creature('Sunflare Phoenix', 5, 4, 3, 'Elemental', 'Swift. While in your graveyard: at the start of your turn during Scorching Sun, summon this.', {
    kw: kw('swift'), triggers: [{ on: 'turnStart', zone: 'gy', cond: weatherIs('scorching-sun'), do: [put('self')] }],
    roles: ['revival', 'finisher', 'bridge'], also: ['undead', 'ritual'],
    use: 'Free sacrifice fodder or four damage every turn while the Sun holds. Mill it for a discount.',
    risk: 'Change the Weather, or banish it, and it stays dead.',
  }),
  creature('Rainsinger', 3, 2, 4, 'Elemental', 'Whenever you or your creatures heal, draw a card (once per turn).', {
    triggers: [{ on: 'heal', max: 1, do: [draw(1)] }],
    aiValue: 2, roles: ['draw', 'build-around', 'bridge'], also: ['blood', 'machine'],
    use: 'Drain, Gentle Rain and every small heal become cards. It works on both players\' turns.',
    risk: 'You must be hurt before you can heal.',
  }),
  creature('The Wandering Storm', 4, 3, 5, 'Elemental', 'Whenever a creature dies, the Weather changes at random (3 times per turn).', {
    triggers: [{ on: 'death', who: 'any', max: 3, do: [setField((g) => {
      const now = g.weather();
      const pool = WEATHERS.filter((w) => w !== now);
      return pool[g.int(pool.length)];
    })] }],
    legendary: true, aiValue: 1.5, roles: ['build-around', 'bridge'], also: ['ritual', 'beast', 'undead'],
    use: 'Sacrifice engines become weather machines, and Stormcaller turns the chaos into damage.',
    risk: 'You don\'t choose which Weather comes.',
  }),
  artifact('Barometer', 3, 'Use (1): Set the Weather of your choice.', {
    active: { label: 'Set the Weather', cost: 1, do: [modes('Which Weather?', [
      { label: 'Scorching Sun', ops: [setWeather('scorching-sun')], when: (g) => g.weather() !== 'scorching-sun' },
      { label: 'Deep Frost', ops: [setWeather('deep-frost')], when: (g) => g.weather() !== 'deep-frost' },
      { label: 'Thunderhead', ops: [setWeather('thunderhead')], when: (g) => g.weather() !== 'thunderhead' },
      { label: 'Gentle Rain', ops: [setWeather('gentle-rain')], when: (g) => g.weather() !== 'gentle-rain' },
    ])] },
    aiValue: 2, roles: ['build-around', 'control'], also: ['artifact'],
    use: 'Control the sky: Frost on defense, Sun for the Phoenix, and a Stormcaller strike each time.',
    risk: 'One energy every turn adds up.',
  }),
  spell('Eye of the Storm', 4, 'Deal 1 damage to all enemy creatures for each time the Field changed this game (up to 5).', [
    dmg((g) => Math.min(5, g.fieldChanges), foes()),
  ], {
    aiWhen: (g) => g.fieldChanges >= 2,
    roles: ['removal', 'control', 'build-around'],
    use: 'Late in the game this is a one-sided board wipe.',
    risk: 'Harmless until the sky has moved a few times.',
  }),
  creature('Avatar of Four Winds', 7, 6, 6, 'Elemental', 'Arrival, by Weather: Sun – deal 3 damage to all enemies. Frost – Freeze all enemy creatures. Thunder – draw 3 cards. Rain – heal 10 health.', {
    play: [
      iff(weatherIs('scorching-sun'), [dmg(3, enemies)]), iff(weatherIs('deep-frost'), [freeze(foes())]),
      iff(weatherIs('thunderhead'), [draw(3)]), iff(weatherIs('gentle-rain'), [heal(10, myHero)]),
    ],
    legendary: true, roles: ['finisher', 'build-around'], also: ['illusion'],
    use: 'Four cards in one. Set the sky first, then ask for what you need.',
    risk: 'Only a 6/6 under a clear sky.',
  }),
  spell('Call the Winds', 3, 'Summon two 2/2 Gale Spirits. Weather gives them: Sun – Swift. Frost – Guard. Thunder – Reach. Rain – Drain.', [
    token('gale-spirit', 2),
    iff(weatherIs('scorching-sun'), [{ op: 'buff', to: 'last', atk: 0, hp: 0, kw: kw('swift'), temp: false }]),
    iff(weatherIs('deep-frost'), [{ op: 'buff', to: 'last', atk: 0, hp: 0, kw: kw('guard'), temp: false }]),
    iff(weatherIs('thunderhead'), [{ op: 'buff', to: 'last', atk: 0, hp: 0, kw: kw('reach'), temp: false }]),
    iff(weatherIs('gentle-rain'), [{ op: 'buff', to: 'last', atk: 0, hp: 0, kw: kw('drain'), temp: false }]),
  ], {
    needsRoom: true, roles: ['tokens', 'extender'], also: ['beast', 'spell'],
    use: 'Weather-proof tokens with a keyword you choose by choosing the sky.',
    risk: 'Fair value and no more in clear weather.',
  }),
  creature('Stormfront Drake', 4, 3, 4, ['Dragon', 'Elemental'], 'When the Field changes, Evolve 2 this (once per turn).', {
    triggers: [{ on: 'fieldChange', who: 'any', max: 1, do: [evolve('self', 2)] }],
    aiValue: 1.5, roles: ['transform', 'bridge', 'build-around'], also: ['dragon'],
    use: 'Any Field card is a free jump to a 6-cost Dragon or Elemental.',
    risk: 'Once it evolves, the ability is gone.',
  }),
  creature('Skywell Monk', 2, 1, 3, 'Elemental', 'Start of your turn: If there is any Weather, gain 1 energy.', {
    triggers: [{ on: 'turnStart', cond: (g) => g.weather() !== null, do: [energy(1)] }],
    aiValue: 1.5, roles: ['ramp', 'starter'], also: ['dragon', 'artifact'],
    use: 'Ramps you toward the Avatar as long as any sky is overhead, even the enemy\'s.',
    risk: 'Nothing under a clear sky.',
  }),
]);

