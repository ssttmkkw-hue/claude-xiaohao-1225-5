import type { Game } from '../engine/game';
import { KW, type CardDef, type PlayerId, type Ref } from '../engine/types';
import type { Weights } from './types';

/** What a deck cares about, worked out once from its own list. */
export interface Profile {
  /** 0..1.5: how much creatures in the graveyard are worth to this deck. */
  gy: number;
  /** 0..1.5: how much spare bodies are worth. */
  fodder: number;
  progress: boolean;
}

export function profile(defs: CardDef[]): Profile {
  const n = Math.max(1, defs.length);
  const has = (f: (d: CardDef) => boolean) => defs.filter(f).length / n;
  return {
    gy: Math.min(1.5, has((d) => d.roles.includes('revival') || d.roles.includes('recycling') || d.id === 'ossuary-titan' || d.id === 'lich-of-the-ledger' || d.id === 'muster-the-forgotten') * 6),
    fodder: Math.min(1.5, has((d) => d.roles.includes('sac outlet') || d.sub === 'Ritual') * 7),
    progress: defs.some((d) => d.aiProgress),
  };
}

const heroValue = (hp: number) => (hp <= 0 ? -100 : 10 * Math.sqrt(hp));

function creature(g: Game, r: Ref, w: Weights, atEnd: boolean): number {
  const x = g.i(r);
  const a = g.atk(r);
  const h = g.hp(r);
  const k = g.kws(r);
  const back = x.slot >= 3;
  const reach = (k & KW.reach) !== 0;
  let v = a * (back && !reach ? 0.62 : 1) * w.atk + h * w.hp;
  if (k & KW.guard) v += (0.5 + h * 0.15) * w.guard;
  if (k & KW.shield) v += 1 + a * 0.2;
  if (k & KW.drain) v += 0.4 + a * 0.35;
  if (k & KW.venom) v += 2;
  if (k & KW.overrun) v += a * 0.15;
  if (k & KW.veil) v += 0.8;
  if (k & KW.twinstrike) v += a * 0.7;
  if (reach) v += 0.4;
  if (!x.silenced) {
    let e = x.def.aiValue ?? 0;
    for (const d of x.grants) e += d.aiValue ?? 0.4;
    if (x.def.lastBreath) e += 0.7;
    // Engines belong behind the line.
    if (e >= 1.5 && !back && a < 4) e -= 0.7;
    v += e * w.engine;
  }
  if (x.frozen) v -= a * 0.45;
  if (k & KW.fleeting && atEnd && !g.flag(x.ctrl, 'keepFleeting')) v *= 0.12;
  // A body always blocks a slot worth something, even a 0/1.
  return v + 0.3;
}

function side(g: Game, p: PlayerId, me: PlayerId, w: Weights, prof: Profile): number {
  const pl = g.players[p];
  const mine = p === me;
  let v = 0;
  for (const r of pl.slots) {
    if (!r) continue;
    const x = g.i(r);
    const val = creature(g, r, w, g.active === p) * w.board;
    if (x.returnTo >= 0 && x.returnTo !== p) v -= val;
    else v += val;
  }
  for (const r of pl.support) {
    const x = g.i(r);
    if (x.def.type === 'trap') v += w.trap + (mine ? x.def.cost * 0.7 + (x.def.aiValue ?? 0) : 1.2);
    else v += (x.def.cost * 0.65 + (x.def.aiValue ?? 0) + Math.min(6, x.counters) * 0.55) * w.engine;
  }
  const n = pl.hand.length;
  v += (Math.min(n, 7) * w.hand + Math.max(0, n - 7) * 0.6) * w.cards;
  if (mine) {
    for (const r of pl.hand) {
      const x = g.i(r);
      v += Math.min(6, x.def.cost) * 0.12;
      const saved = x.def.cost - (x.costSet >= 0 ? x.costSet : x.def.cost) - x.costMod;
      v += Math.max(-2, Math.min(5, saved)) * 0.45;
      if (x.isToken) v -= 1.1;
    }
    if (prof.gy > 0) {
      let best = 0;
      let sum = 0;
      for (const r of pl.gy) {
        const d = g.i(r).def;
        if (d.type === 'creature') {
          sum += 0.25;
          best = Math.max(best, d.cost);
        }
        if (d.echo !== undefined) sum += 0.8;
      }
      v += (Math.min(3.5, sum) + best * 0.18) * prof.gy * w.graveyard;
    }
    if (prof.fodder > 0) v += Math.min(4, g.creatures(p).length) * 0.35 * prof.fodder;
  }
  v += pl.stored * 0.9;
  if (pl.deck.length < 4 && !g.flag(p, 'emptyDeckWins')) v -= (4 - pl.deck.length) * 1.4 + pl.fatigue;
  return v;
}

/** Damage the attacker could send at the hero on its next turn with what is in play. */
export function threat(g: Game, from: PlayerId): number {
  const foe = (1 - from) as PlayerId;
  const s = g.players[foe].slots;
  const front = s.slice(0, 3).some(Boolean);
  for (let k = front ? 0 : 3; k < (front ? 3 : 6); k++) if (s[k] && g.has(s[k], KW.guard)) return 0;
  const allReach = g.flag(from, 'allReach');
  let sum = 0;
  for (const r of g.players[from].slots) {
    if (!r) continue;
    const x = g.i(r);
    if (x.frozen > g.turn + 1 || (x.slot >= 3 && !g.has(r, KW.reach) && !allReach)) continue;
    const a = g.atk(r);
    if (a >= 5 && g.flag(from, 'smallBlades')) continue;
    sum += a * (g.has(r, KW.twinstrike) ? 2 : 1);
  }
  return sum;
}

/** Score of a position for `me`. Only public information and the player's own cards are read. */
export function evaluate(g: Game, me: PlayerId, w: Weights, prof: Profile): number {
  if (g.winner !== null) return g.winner === me ? 1e6 - g.turn : g.winner === 'draw' ? -2e3 : -1e6;
  const foe = (1 - me) as PlayerId;
  const [a, b] = [g.players[me], g.players[foe]];
  let v = heroValue(a.hp) * w.self - heroValue(b.hp) * w.face;
  v += side(g, me, me, w, prof) - side(g, foe, me, w, prof);
  const incoming = threat(g, foe);
  if (incoming >= a.hp) v -= 45 * w.self;
  else v -= (incoming / a.hp) * w.fear * w.self;
  const outgoing = threat(g, me);
  if (outgoing >= b.hp) v += 11 * w.face;
  else v += (outgoing / b.hp) * w.hope * w.face;
  if (g.field) v += (g.i(g.field).ctrl === me ? 1 : -1) * (g.i(g.field).def.aiValue ?? 0) * w.engine;
  if (prof.progress) {
    const seen = new Set<string>();
    for (const list of [a.hand, a.deck, a.slots, a.support]) for (const r of list) {
      if (!r) continue;
      const d = g.i(r).def;
      if (!d.aiProgress || seen.has(d.id)) continue;
      seen.add(d.id);
      v += Math.min(1, d.aiProgress(g, me)) ** 1.5 * 16 * w.progress;
    }
  }
  return v;
}
