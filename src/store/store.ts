import { useEffect, useState } from 'preact/hooks';
import type { Difficulty, Personality } from '../ai/types';
import { PREMADE } from '../decks/premade';
import type { Deck } from '../decks/deck';
import type { Scenario } from '../engine/scenario';

export type Pace = 'slow' | 'normal' | 'fast';
export interface Prefs {
  pace: Pace;
  difficulty: Difficulty;
  personality: Personality | 'own';
  playDeck: string;
  watchA: string;
  watchB: string;
  testDeck: string;
  coach: boolean;
}
export interface SavedScenario {
  id: string;
  name: string;
  s: Scenario;
}
export interface DeckRecord { wins: number; losses: number }
interface Data {
  v: 1;
  decks: Deck[];
  current: string;
  prefs: Prefs;
  labs: SavedScenario[];
  record: Record<string, DeckRecord>;
}

const KEY = 'deckwright.v1';
let uid = 0;
export const newId = (kind = 'deck') => `${kind}-${Date.now().toString(36)}-${(uid++).toString(36)}`;

const starter = (k: number): Deck => ({ id: `mine-${k}`, name: PREMADE[k].name, cards: { ...PREMADE[k].cards } });
const fresh = (): Data => ({
  v: 1,
  decks: [starter(0), starter(2), starter(4)],
  current: 'mine-0',
  prefs: { pace: 'normal', difficulty: 'standard', personality: 'own', playDeck: 'mine-0', watchA: PREMADE[3].id, watchB: PREMADE[7].id, testDeck: 'mine-0', coach: true },
  labs: [], record: {},
});

// Storage can be unavailable (private windows, sandboxed frames). The game then simply forgets on reload.
export const persist = {
  read<T>(key: string): T | null {
    try {
      const s = localStorage.getItem(key);
      return s ? (JSON.parse(s) as T) : null;
    } catch {
      return null;
    }
  },
  write(key: string, v: unknown): boolean {
    try {
      if (v === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  },
};

function load(): Data {
  const base = fresh();
  const d = persist.read<Partial<Data>>(KEY);
  if (!d || d.v !== 1 || !Array.isArray(d.decks)) return base;
  const decks = d.decks.filter((x) => x && typeof x.id === 'string' && typeof x.name === 'string' && x.cards && typeof x.cards === 'object');
  return {
    ...base, ...d, v: 1,
    decks: decks.length ? decks : base.decks,
    prefs: { ...base.prefs, ...(d.prefs ?? {}) },
    labs: Array.isArray(d.labs) ? d.labs : [],
    record: d.record ?? {},
  };
}

let data = load();
if (!data.decks.some((x) => x.id === data.current)) data.current = data.decks[0].id;
const listeners = new Set<() => void>();
export let saved = true;

export const get = () => data;
export function set(patch: Partial<Data> | ((d: Data) => Partial<Data>)) {
  data = { ...data, ...(typeof patch === 'function' ? patch(data) : patch) };
  saved = persist.write(KEY, data);
  for (const l of [...listeners]) l();
}
export const setPrefs = (p: Partial<Prefs>) => set((d) => ({ prefs: { ...d.prefs, ...p } }));

export function useStore(): Data {
  const [, bump] = useState(0);
  useEffect(() => {
    const l = () => bump((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  return data;
}

// ---------- decks ----------
export const allDecks = () => [...data.decks, ...PREMADE];
export const findDeck = (id: string): Deck => allDecks().find((d) => d.id === id) ?? data.decks[0] ?? PREMADE[0];
export const isMine = (id: string) => data.decks.some((d) => d.id === id);

function unique(name: string, except = ''): string {
  const taken = new Set(data.decks.filter((d) => d.id !== except).map((d) => d.name));
  if (!taken.has(name)) return name;
  for (let k = 2; ; k++) if (!taken.has(`${name} ${k}`)) return `${name} ${k}`;
}
export function addDeck(name: string, cards: Record<string, number>, open = true): Deck {
  const d: Deck = { id: newId(), name: unique(name.trim() || 'New deck'), cards: { ...cards } };
  set((s) => ({ decks: [...s.decks, d], current: open ? d.id : s.current }));
  return d;
}
export const patchDeck = (id: string, p: Partial<Deck>) => set((s) => ({ decks: s.decks.map((d) => (d.id === id ? { ...d, ...p } : d)) }));
export const renameDeck = (id: string, name: string) => patchDeck(id, { name: unique(name.trim() || 'Untitled deck', id) });
export function removeDeck(id: string) {
  set((s) => {
    const k = s.decks.findIndex((d) => d.id === id);
    const decks = s.decks.filter((d) => d.id !== id);
    if (!decks.length) decks.push({ id: newId(), name: 'New deck', cards: {} });
    return { decks, current: s.current === id ? decks[Math.min(k, decks.length - 1)].id : s.current };
  });
}
export function changeCard(deckId: string, cardId: string, delta: number, max: number) {
  const d = data.decks.find((x) => x.id === deckId);
  if (!d) return;
  const n = Math.max(0, Math.min(max, (d.cards[cardId] ?? 0) + delta));
  const cards = { ...d.cards };
  if (n) cards[cardId] = n;
  else delete cards[cardId];
  patchDeck(deckId, { cards });
}
export function noteResult(deckId: string, won: boolean) {
  set((s) => {
    const r = s.record[deckId] ?? { wins: 0, losses: 0 };
    return { record: { ...s.record, [deckId]: { wins: r.wins + (won ? 1 : 0), losses: r.losses + (won ? 0 : 1) } } };
  });
}
