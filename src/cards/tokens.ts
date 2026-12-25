import { anything, buff, choose, creature, dmg, kw, mine, spell, T, tokens } from './dsl';
import type { Tribe } from '../engine/types';

/** Cards that only effects can create. They cost 1-3 so that "costs N or less" text treats them sensibly. */
const vanilla = (name: string, cost: number, a: number, h: number, tribe: Tribe | Tribe[], k = 0, text = '') =>
  creature(name, cost, a, h, tribe, text, { ...T, kw: k });

export const TRIBES: Tribe[] = ['Dragon', 'Undead', 'Machine', 'Beast', 'Elemental', 'Demon', 'Phantom', 'Mage', 'Warden', 'Fey', 'Cultist'];

tokens('dragon', [vanilla('Whelp', 1, 1, 1, 'Dragon')]);
tokens('spell', [
  spell('Ember', 0, 'Deal 1 damage to any target.', [choose(anything, 'harm', 'Deal 1 damage to…'), dmg(1, 't')], T),
  vanilla('Inkwyrm', 7, 7, 7, ['Dragon', 'Mage'], kw('veil'), 'Veil'),
]);
tokens('undead', [vanilla('Revenant', 2, 2, 2, 'Undead')]);
tokens('machine', [
  vanilla('Cogling', 1, 1, 1, 'Machine'),
  spell('Spare Part', 0, 'Give a friendly creature +1/+1.', [choose(mine(), 'help', 'Give +1/+1 to…'), buff('t', 1, 1)], T),
]);
tokens('beast', [vanilla('Mouse', 1, 1, 1, 'Beast'), vanilla('Den Wolf', 2, 2, 2, 'Beast', kw('guard'), 'Guard')]);
tokens('artifact', [vanilla('Clay Golem', 2, 2, 2, 'Machine'), vanilla('Living Relic', 2, 0, 0, 'Machine')]);
tokens('weather', [vanilla('Gale Spirit', 2, 2, 2, 'Elemental')]);
tokens('chaos', [vanilla('Toad', 1, 1, 1, 'Beast')]);
tokens('ritual', [vanilla('Candlebearer', 1, 1, 1, 'Cultist')]);

