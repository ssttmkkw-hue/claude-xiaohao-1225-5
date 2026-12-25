import { card, collectible, hasCard } from '../engine/registry';
import { RULES } from '../engine/game';
import type { CardDef } from '../engine/types';

export interface Deck {
  id: string;
  name: string;
  /** Card id → number of copies. */
  cards: Record<string, number>;
  notes?: string;
}
export const maxCopies = (d: CardDef) => (d.legendary ? 1 : 3);
export const size = (cards: Record<string, number>) => Object.values(cards).reduce((a, b) => a + b, 0);
export const listOf = (cards: Record<string, number>): string[] => Object.entries(cards).flatMap(([id, n]) => Array<string>(n).fill(id));
export const defsOf = (cards: Record<string, number>) => listOf(cards).map(card);

/** Everything that stops a deck from entering a duel. Empty means legal. */
export function problems(cards: Record<string, number>): string[] {
  const out: string[] = [];
  const n = size(cards);
  if (n < RULES.deck) out.push(`Add ${RULES.deck - n} more card${RULES.deck - n > 1 ? 's' : ''}.`);
  if (n > RULES.deck) out.push(`Remove ${n - RULES.deck} card${n - RULES.deck > 1 ? 's' : ''}.`);
  for (const [id, k] of Object.entries(cards)) {
    if (!hasCard(id) || card(id).token) out.push(`Unknown card "${id}".`);
    else if (k > maxCopies(card(id))) out.push(`${card(id).name}: at most ${maxCopies(card(id))}.`);
  }
  return out;
}

export function toText(d: Pick<Deck, 'name' | 'cards'>): string {
  const lines = Object.entries(d.cards)
    .map(([id, n]) => ({ d: card(id), n }))
    .sort((a, b) => a.d.cost - b.d.cost || a.d.name.localeCompare(b.d.name))
    .map(({ d: c, n }) => `${n}x ${c.name}`);
  return [`# ${d.name}`, ...lines].join('\n');
}
export const toJson = (d: Pick<Deck, 'name' | 'cards'>) => JSON.stringify({ name: d.name, cards: d.cards }, null, 2);

/** Reads either export format. Unknown lines are reported, never silently dropped. */
export function parseDeck(text: string): { name: string; cards: Record<string, number>; errors: string[] } {
  const errors: string[] = [];
  const cards: Record<string, number> = {};
  let name = 'Imported deck';
  const byName = new Map(collectible().map((d) => [d.name.toLowerCase().replace(/’/g, "'"), d]));
  const add = (key: string, n: number) => {
    const d = byName.get(key.trim().toLowerCase().replace(/’/g, "'")) ?? (hasCard(key.trim()) && !card(key.trim()).token ? card(key.trim()) : undefined);
    if (!d) errors.push(`Unknown card: ${key.trim()}`);
    else if (!Number.isInteger(n) || n < 1) errors.push(`Bad count for ${d.name}`);
    else {
      const sum = (cards[d.id] ?? 0) + n;
      if (sum > maxCopies(d)) errors.push(`${d.name}: only ${maxCopies(d)} allowed`);
      cards[d.id] = Math.min(sum, maxCopies(d));
    }
  };
  const src = text.trim();
  if (src.startsWith('{')) {
    try {
      const j = JSON.parse(src) as { name?: unknown; cards?: Record<string, unknown> };
      if (typeof j.name === 'string') name = j.name.slice(0, 60);
      if (!j.cards || typeof j.cards !== 'object') errors.push('The JSON has no "cards" object.');
      else for (const [k, n] of Object.entries(j.cards)) add(k, Number(n));
    } catch {
      errors.push('That is not valid JSON.');
    }
    return { name, cards, errors };
  }
  for (const line of src.split(/\r?\n/)) {
    const s = line.trim();
    if (!s) continue;
    if (s.startsWith('#')) {
      name = s.slice(1).trim().slice(0, 60) || name;
      continue;
    }
    const m = /^(\d+)\s*x?\s+(.+)$/i.exec(s) ?? /^(.+?)\s+x\s*(\d+)$/i.exec(s);
    if (!m) add(s, 1);
    else if (/^\d+$/.test(m[1])) add(m[2], Number(m[1]));
    else add(m[1], Number(m[2]));
  }
  if (!Object.keys(cards).length && !errors.length) errors.push('Nothing to import.');
  return { name, cards, errors };
}
