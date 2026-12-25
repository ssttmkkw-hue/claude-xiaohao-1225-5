import type { CardDef, EvType, Trigger } from './types';

const byId = new Map<string, CardDef>();

export function register(def: CardDef): CardDef {
  if (byId.has(def.id)) throw new Error(`Duplicate card id ${def.id}`);
  const ev: Partial<Record<EvType, Trigger[]>> = {};
  for (const t of def.triggers) (ev[t.on] ??= []).push(t);
  def.byEvent = ev;
  byId.set(def.id, def);
  return def;
}

export function card(id: string): CardDef {
  const d = byId.get(id);
  if (!d) throw new Error(`Unknown card "${id}"`);
  return d;
}
export const hasCard = (id: string) => byId.has(id);
export const allDefs = () => [...byId.values()];
/** Every card a player can put in a deck. */
export const collectible = () => allDefs().filter((d) => !d.token);
