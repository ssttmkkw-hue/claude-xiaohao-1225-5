import { card, collectible } from '../engine/registry';
import { Rng } from '../engine/rng';
import { RULES } from '../engine/game';
import { KW, type CardDef, type Tribe } from '../engine/types';
import { TRIBES } from '../cards/tokens';
import { maxCopies, size } from './deck';

/** A resource one card produces and another card is happy to consume. */
export interface Link {
  key: string;
  label: string;
  gives: (d: CardDef) => boolean;
  wants: (d: CardDef) => boolean;
  /** "{a}" gives, "{b}" wants. */
  why: string;
  weight: number;
}
const says = (r: RegExp) => (d: CardDef) => r.test(d.text);
const makesTokens = says(/[Ss]ummon (a|two|three) \d\/\d|copies of a friendly|Last Breath: Summon|Summon a 2\/2/);
const tribeLink = (t: Tribe): Link => ({
  key: `type-${t.toLowerCase()}`, label: `${t} type`, weight: 1.2,
  gives: (d) => d.type === 'creature' && d.tribes.includes(t) && d.id !== 'the-shapeless',
  wants: (d) => new RegExp(`(a|other|your|Your|another|each) ${t}s?\\b`).test(d.text) && !/Summon a|summon a/.test(d.text.match(new RegExp(`.{0,24}${t}`))?.[0] ?? ''),
  why: `{b} looks for a ${t}, and {a} is one.`,
});

export const LINKS: Link[] = [
  { key: 'fodder', label: 'Bodies to sacrifice', weight: 1.6,
    gives: (d) => makesTokens(d) || (d.type === 'creature' && d.lastBreath !== undefined && d.cost <= 4) || d.id === 'twofold-acolyte' || (d.kw & KW.fleeting) !== 0 || /Fleeting (copy|creatures)|1\/1 Fleeting/.test(d.text),
    wants: says(/[Ss]acrifice (a creature|a creature or|another|2 creatures|any number)/), why: '{a} leaves bodies behind that {b} can sacrifice.' },
  { key: 'sacrifice', label: 'Sacrifice outlets', weight: 1.8,
    gives: says(/[Ss]acrifice (a creature|another|2 creatures|any number)/),
    wants: says(/[Ww]henever you sacrifice|was sacrificed|you sacrifice each turn|when sacrificed|sacrifices a creature/), why: '{b} pays you back every time {a} asks for a sacrifice.' },
  { key: 'death', label: 'Things that die on purpose', weight: 1.4,
    gives: says(/[Ss]acrifice (a creature|another|2 creatures|any number)|Destroy all creatures|damage to all creatures|damage to all Frontline|Fleeting copy/),
    wants: says(/Last Breath|creature dies|token dies|creatures died|died this turn|loses each turn/), why: '{a} kills your own creatures at the right moment, and {b} profits from it.' },
  { key: 'graveyard', label: 'A full graveyard', weight: 1.6,
    gives: says(/Mill|into your graveyard|Discard your hand|[Ss]acrifice (a creature|2 creatures|any number)/),
    wants: says(/(from|in) your graveyard|your graveyard holds|leaves your graveyard|Echo|from any graveyards/), why: '{a} fills the graveyard that {b} feeds on.' },
  { key: 'revival', label: 'Coming back from the graveyard', weight: 1.7,
    gives: says(/graveyard to your hand|creature.* from your graveyard|return it to your hand|Echo|returns? to play/),
    wants: (d) => (d.type === 'creature' && d.play !== undefined && d.cost >= 4) || /leaves your graveyard/.test(d.text) || (d.type === 'creature' && d.cost >= 7), why: '{a} brings {b} back for another round.' },
  { key: 'spells', label: 'Cheap spells', weight: 1.2,
    gives: (d) => (d.type === 'spell' && d.cost <= 2) || /Add an Ember|spells that cost/.test(d.text),
    wants: says(/Surge|cast a spell|spells? you cast|second spell|cast 5 spells|third spell|different spell|other spells/), why: '{a} is a cheap way to trigger {b}.' },
  { key: 'weather', label: 'Changing the Weather', weight: 2,
    gives: (d) => d.sub === 'Weather' || /Weather of your choice|Choose a Weather|Weather changes/.test(d.text),
    wants: says(/Field change|by Weather|Weather gives|any Weather|during (Deep|Scorching)/), why: '{a} controls the sky that {b} depends on.' },
  { key: 'fields', label: 'New Fields', weight: 1.1,
    gives: (d) => d.type === 'field', wants: says(/Field change/), why: 'Playing {a} counts as a Field change for {b}.' },
  { key: 'blood', label: 'Paying health', weight: 1.7,
    gives: says(/[Ll]oses? \d health|costs health|Lose health/),
    wants: says(/lost health|lose health on|missing|Swap health|time you lose/), why: 'The health {a} costs you is exactly what {b} wants.' },
  { key: 'healing', label: 'Healing', weight: 1,
    gives: (d) => /[Hh]eals? \d|gain 1 health/.test(d.text) || (d.kw & KW.drain) !== 0,
    wants: (d) => /creatures heal|[Hh]ealing beyond/.test(d.text) || /^(You )?[Ll]ose [23] health|costs health/.test(d.text) || d.id === 'phlebotomist', why: '{a} heals, which keeps {b} going.' },
  { key: 'artifacts', label: 'Artifacts', weight: 1.4,
    gives: (d) => d.type === 'artifact',
    wants: says(/Artifacts? you control|play an Artifact|other Artifacts|your Artifacts|Sacrifice an Artifact|creature or Artifact|another Artifact in play|Machine or Artifact|more Artifacts|Artifact that costs/), why: '{b} counts, finds or reuses Artifacts such as {a}.' },
  { key: 'bolts', label: 'Bolt-Ons', weight: 1.7,
    gives: (d) => (d.kw & KW.bolton) !== 0 || /Spare Part/.test(d.text),
    wants: (d) => /bolt something|Bolt-Ons from|this creature's keywords|keywords and abilities/.test(d.text) || (d.type === 'creature' && (d.kw & (KW.twinstrike | KW.swift)) !== 0) || /Twinstrike/.test(d.text), why: 'Attach {a} and {b} makes far more of it.' },
  { key: 'evolving', label: 'Evolving', weight: 1.7,
    gives: says(/Evolve \d/), wants: says(/evolves?\b|evolved/), why: '{a} evolves creatures, which is what {b} is waiting for.' },
  { key: 'traps', label: 'Traps', weight: 1.6,
    gives: (d) => d.type === 'trap', wants: says(/your Traps|face-down\.|a Trap from/), why: '{b} rewards setting Traps such as {a}.' },
  { key: 'arrival', label: 'Repeating Arrivals', weight: 1.5,
    gives: says(/cop(y|ies) of (a|another) (friendly )?creature|friendly creatures? to your hand|Arrival abilities of|[Cc]opies of a friendly|creature each player (plays|loses)/),
    wants: (d) => d.type === 'creature' && d.play !== undefined && d.arch !== 'illusion', why: '{a} lets you use the Arrival of {b} again.' },
  { key: 'dice', label: 'Dice', weight: 2,
    gives: says(/[Rr]oll (a die|two dice)|rolls a die/), wants: says(/[Ww]henever you roll/), why: 'Every die {a} rolls also counts for {b}.' },
  { key: 'seals', label: 'Seals and Rituals', weight: 2,
    gives: (d) => d.sub === 'Seal' || d.sub === 'Ritual', wants: says(/four Seals|Ritual or Seal|each Seal|another Seal/), why: '{a} is one of the pieces {b} needs.' },
  { key: 'wide', label: 'A wide board', weight: 1.4,
    gives: (d) => makesTokens(d) || d.id === 'burrow-mouse',
    wants: says(/for each (other )?(creature you|Beast you)|for each other creature|Your (creatures get|tokens|other creatures have)|friendly token|each creature you control|number of creatures/), why: '{a} fills the board and {b} counts heads.' },
  { key: 'cheat', label: 'Skipping the cost', weight: 1.7,
    gives: says(/Summon (any|a) creature (from your (graveyard|hand)|that costs|costing)|summon a creature costing|Summon a creature from your hand|creature from your graveyard\.|random (creature|ones) that costs? 2 more/),
    wants: (d) => d.type === 'creature' && d.cost >= 7 && d.id !== 'the-unsealed-god', why: '{a} puts {b} into play without paying for it.' },
  { key: 'energy', label: 'Extra energy', weight: 1,
    gives: says(/[Gg]ain (\d )?energy|[Gg]ain \d energy|energy per coin|store \d energy|costs? \d less(?! for each)/),
    wants: (d) => d.cost >= 7 || /Use \(1\)/.test(d.text), why: '{a} pays for {b} ahead of time.' },
  { key: 'draws', label: 'Emptying the deck', weight: 1.2,
    gives: says(/[Dd]raw 2|Mill|Draw that many|Draw a card for each/), wants: says(/deck is empty/), why: '{a} shortens the road to {b}.' },
  { key: 'shuffles', label: 'Shuffling cards in', weight: 2,
    gives: says(/[Ss]huffle (3|a card)/), wants: says(/shuffled into/), why: 'Everything {a} shuffles away triggers {b}.' },
  { key: 'stall', label: 'Buying time', weight: 0.9,
    gives: (d) => (d.kw & KW.guard) !== 0 || d.type === 'trap' || d.id === 'law-of-small-blades' || d.id === 'deep-frost' || d.id === 'reset-the-table',
    wants: (d) => d.roles.includes('alt win'), why: '{a} buys the turns {b} needs.' },
  { key: 'breath', label: 'Last Breath', weight: 1.9,
    gives: (d) => d.lastBreath !== undefined, wants: says(/Last Breath abilities/), why: '{b} doubles the Last Breath of {a}.' },
  { key: 'fleeting', label: 'Fleeting creatures', weight: 2,
    gives: says(/Fleeting copy/), wants: says(/lose Fleeting/), why: '{b} makes the copy from {a} permanent.' },
  { key: 'turnstart', label: 'Start-of-turn engines', weight: 1.5,
    gives: says(/[Ss]tart of your turn/), wants: says(/start-of-turn abilities|abilities of your other Artifacts/), why: '{b} runs {a} twice as often.' },
  { key: 'attack', label: 'More Attack', weight: 1,
    gives: says(/\+\d Attack (this|and Reach)|has \+2\/\+1|creatures have \+2/), wants: (d) => (d.kw & (KW.overrun | KW.drain | KW.reach)) !== 0 || /Twinstrike|6 or more Attack|equal to its Attack/.test(d.text), why: '{a} adds Attack that {b} turns into something better.' },
  { key: 'variety', label: 'Different creature types', weight: 1.3,
    gives: (d) => d.type === 'creature' && d.tribes.length >= 2, wants: says(/different creature type/), why: '{a} counts as several types for {b}.' },
  { key: 'random', label: 'Random transformations', weight: 0.9,
    gives: says(/[Tt]ransform (a friendly|your)/), wants: (d) => makesTokens(d), why: 'A token from {b} is the best thing to transform with {a}.' },
  { key: 'ladder', label: 'Evolution targets', weight: 1.1,
    gives: says(/Evolve \d/), wants: (d) => d.type === 'creature' && d.cost >= 4 && (d.kw & KW.guard) === 0 && !d.roles.includes('alt win') && (d.tribes.includes('Dragon') || d.tribes.includes('Elemental') || d.tribes.includes('Beast')), why: '{a} can pull {b} straight out of your deck as the next form.' },
  { key: 'theft', label: 'Borrowed creatures', weight: 1.6,
    gives: says(/control of an enemy creature until/), wants: says(/[Ss]acrifice (a creature|another|2 creatures|any number)/), why: 'Take an enemy creature with {a}, then sacrifice it to {b} instead of giving it back.' },
  { key: 'lopsided', label: 'All Health, no Attack', weight: 1.1,
    gives: (d) => d.type === 'creature' && d.hp - d.atk >= 3, wants: (d) => d.id === 'inversion', why: 'Swap the Attack and Health of {a} with {b} and it hits like a finisher.' },
  { key: 'selfharm', label: 'Hurting your own side', weight: 1.4,
    gives: says(/damage to all (creatures|Frontline)/), wants: says(/takes damage/), why: '{a} damages your own {b}, which is the point.' },
  { key: 'emptyhand', label: 'An empty hand', weight: 1.3,
    gives: (d) => /Discard your hand|from your hand into|costs health/.test(d.text) || (d.cost <= 1 && d.type === 'creature'), wants: says(/hand is empty/), why: '{a} helps you run out of cards, and {b} rewards that.' },
  { key: 'backline', label: 'A dangerous Backline', weight: 1,
    gives: (d) => d.type === 'creature' && d.atk >= 4 && d.hp <= 4 && (d.kw & KW.reach) === 0, wants: says(/Backline creatures have Reach|creature in front of this/), why: '{a} would rather fight from behind, and {b} lets it.' },
  { key: 'chains', label: 'Many cards in one turn', weight: 1.1,
    gives: (d) => d.cost <= 1 && d.type !== 'trap', wants: says(/play another card|first card each player plays|play an? (card|Artifact), (roll|draw)/), why: '{a} is cheap enough to play alongside everything else, which {b} rewards.' },
  { key: 'stolen', label: 'Cards from their deck', weight: 1,
    gives: says(/opponent's (deck|hand)|a copy to your hand|whole collection/), wants: says(/cost health|hand gets a random cost|shuffled into your deck|shuffle a card from your hand/), why: '{a} brings in cards your deck was never built for, and {b} makes them usable.' },
  { key: 'moving', label: 'Moving around', weight: 1.4,
    gives: says(/move twice/), wants: says(/in front of this|behind this|Frontline: has|Backline creatures/), why: '{a} puts everyone where {b} needs them.' },
  { key: 'exposed', label: 'Exposing the Backline', weight: 1.3,
    gives: says(/opponent's Frontline with/), wants: says(/enemy Frontline|all Frontline|Frontline creatures have/), why: '{a} drags the right creatures into the Frontline before {b} hits it.' },
  ...TRIBES.map(tribeLink),
];

export interface Partner {
  d: CardDef;
  score: number;
  reasons: string[];
  /** Whether the other card feeds this one, is fed by it, or both. */
  dir: 'feeds' | 'fed' | 'both';
}
interface Sides { gives: Set<string>; wants: Set<string> }
let memo: Map<string, Sides> | null = null;
function sides(id: string): Sides {
  if (!memo) {
    memo = new Map();
    for (const d of collectible()) memo.set(d.id, { gives: new Set(LINKS.filter((l) => l.gives(d)).map((l) => l.key)), wants: new Set(LINKS.filter((l) => l.wants(d)).map((l) => l.key)) });
  }
  return memo.get(id) ?? { gives: new Set(), wants: new Set() };
}
/** Rare connections say more than common ones. */
let rarity: Map<string, number> | null = null;
function weightOf(key: string): number {
  if (!rarity) {
    rarity = new Map();
    for (const l of LINKS) {
      const g = collectible().filter((d) => sides(d.id).gives.has(l.key)).length;
      const w = collectible().filter((d) => sides(d.id).wants.has(l.key)).length;
      rarity.set(l.key, l.weight * (1 + 3 / Math.sqrt(Math.max(1, Math.min(g, w)) * 2)));
    }
  }
  return rarity.get(key) ?? 0;
}

export const themesOf = (d: CardDef) => ({
  gives: LINKS.filter((l) => sides(d.id).gives.has(l.key)),
  wants: LINKS.filter((l) => sides(d.id).wants.has(l.key)),
});

export function link(a: CardDef, b: CardDef): Partner {
  const [x, y] = [sides(a.id), sides(b.id)];
  const reasons: { t: string; w: number }[] = [];
  let score = 0;
  let feeds = false;
  let fed = false;
  for (const l of LINKS) {
    const w = weightOf(l.key);
    if (y.gives.has(l.key) && x.wants.has(l.key) && a !== b) {
      score += w;
      feeds = true;
      reasons.push({ w, t: l.why.replace('{a}', b.name).replace('{b}', a.name) });
    }
    if (x.gives.has(l.key) && y.wants.has(l.key) && a !== b) {
      score += w;
      fed = true;
      reasons.push({ w, t: l.why.replace('{a}', a.name).replace('{b}', b.name) });
    }
  }
  reasons.sort((p, q) => q.w - p.w);
  return { d: b, score, reasons: reasons.slice(0, 2).map((r) => r.t), dir: feeds && fed ? 'both' : feeds ? 'feeds' : 'fed' };
}

const scores = new Map<string, Map<string, number>>();
/** Just the number, remembered: deck completion asks for the same pairs thousands of times. */
function strength(a: string, b: string): number {
  let row = scores.get(a);
  if (!row) scores.set(a, (row = new Map()));
  let v = row.get(b);
  if (v === undefined) row.set(b, (v = link(card(a), card(b)).score));
  return v;
}

/** Cards that work with this one, best first. Partners from other families get a small push: they are easier to miss. */
export function partners(d: CardDef, n = 12): Partner[] {
  return collectible()
    .filter((o) => o.id !== d.id)
    .map((o) => {
      const p = link(d, o);
      return { ...p, score: p.score && o.arch !== d.arch ? p.score * 1.15 : p.score };
    })
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score || a.d.cost - b.d.cost)
    .slice(0, n);
}

/** What a deck is about, and where a plan lacks support. */
export interface Theme { link: Link; gives: number; wants: number }
export function themes(cards: Record<string, number>): Theme[] {
  return LINKS.map((l) => {
    let g = 0;
    let w = 0;
    for (const [id, n] of Object.entries(cards)) {
      if (sides(id).gives.has(l.key)) g += n;
      if (sides(id).wants.has(l.key)) w += n;
    }
    return { link: l, gives: g, wants: w };
  }).filter((t) => t.wants > 0 && t.gives + t.wants >= 3).sort((a, b) => Math.min(b.gives, b.wants * 2) * weightOf(b.link.key) - Math.min(a.gives, a.wants * 2) * weightOf(a.link.key));
}

let hubs: Map<string, number> | null = null;
/** Some cards connect to nearly everything. Dividing by that keeps them from ending up in every generated deck. */
function hub(id: string): number {
  if (!hubs) {
    const raw = new Map(collectible().map((d) => [d.id, collectible().reduce((s, o) => s + (o.id === d.id ? 0 : strength(d.id, o.id)), 0)]));
    const mean = [...raw.values()].reduce((a, b) => a + b, 0) / raw.size;
    hubs = new Map([...raw].map(([k, v]) => [k, Math.sqrt(0.35 + v / mean)]));
  }
  return hubs.get(id) ?? 1;
}

/** How well a card fits a list, including what the list still lacks. */
export function fit(d: CardDef, cards: Record<string, number>): number {
  let s = 0;
  let n = 0;
  for (const [id, k] of Object.entries(cards)) {
    if (id === d.id) continue;
    s += strength(d.id, id) * Math.sqrt(k);
    n += k;
  }
  return n ? s / Math.sqrt(n) / hub(d.id) : 0;
}

export function suggestions(cards: Record<string, number>, n = 8): Partner[] {
  const ids = Object.keys(cards);
  if (!ids.length) return [];
  return collectible()
    .filter((d) => (cards[d.id] ?? 0) === 0)
    .map((d) => {
      const best = ids.map((id) => link(card(id), d)).filter((p) => p.score > 0).sort((a, b) => b.score - a.score);
      return { d, score: fit(d, cards), reasons: best.slice(0, 2).flatMap((p) => p.reasons.slice(0, 1)), dir: 'both' as const };
    })
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, n);
}

const CURVE: Record<number, number> = { 0: 1, 1: 5, 2: 8, 3: 7, 4: 5, 5: 3, 6: 2, 7: 2 };
/** Completes any list to 30 cards: synergy first, then a playable curve and enough creatures. */
export function complete(start: Record<string, number>, seed: number): Record<string, number> {
  const rng = new Rng(seed);
  const cards = { ...start };
  if (!Object.keys(cards).length) {
    const cores = collectible().filter((d) => d.roles.includes('build-around'));
    const core = cores[rng.int(cores.length)];
    cards[core.id] = core.legendary ? 1 : 2;
  }
  const slot = (d: CardDef) => Math.min(7, Math.max(0, d.cost));
  while (size(cards) < RULES.deck) {
    const have = Object.entries(cards);
    const curve = new Map<number, number>();
    let bodies = 0;
    for (const [id, n] of have) {
      curve.set(slot(card(id)), (curve.get(slot(card(id))) ?? 0) + n);
      if (card(id).type === 'creature') bodies += n;
    }
    const total = size(cards);
    let best: CardDef | null = null;
    let top = -Infinity;
    for (const d of collectible()) {
      const n = cards[d.id] ?? 0;
      if (n >= maxCopies(d)) continue;
      let s = Math.min(9, fit(d, cards)) + rng.next() * 3.2;
      const room = CURVE[slot(d)] - (curve.get(slot(d)) ?? 0);
      s += room > 0 ? Math.min(3, room) : room * 2.2;
      if (n) s += 2.4;
      if (d.type === 'creature' && bodies < total * 0.55 + 1) s += 2.2;
      if (d.roles.includes('starter') || d.roles.includes('search')) s += 0.8;
      if (d.roles.includes('alt win') && !start[d.id]) s -= 5;
      if (s > top) {
        top = s;
        best = d;
      }
    }
    if (!best) break;
    const add = Math.min(maxCopies(best) - (cards[best.id] ?? 0), RULES.deck - size(cards), best.legendary || best.cost >= 6 ? 1 : 2);
    cards[best.id] = (cards[best.id] ?? 0) + Math.max(1, add);
  }
  return cards;
}
