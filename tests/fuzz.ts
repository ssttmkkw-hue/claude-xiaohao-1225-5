import { expect, it } from 'vitest';
import { collectible } from '../src/cards';
import { Game, RULES } from '../src/engine/game';
import { Rng } from '../src/engine/rng';
import type { PlayerId, Zone } from '../src/engine/types';

const pool = collectible().map((d) => d.id);
const N = Number(process.env.FUZZ ?? 400);

function check(g: Game) {
  const seen = new Map<number, Zone>();
  const put = (r: number, z: Zone) => {
    if (seen.has(r)) throw new Error(`${g.name(r)} is in ${seen.get(r)} and ${z}`);
    seen.set(r, z);
  };
  for (const p of [0, 1] as PlayerId[]) {
    const pl = g.players[p];
    pl.deck.forEach((r) => put(r, 'deck'));
    pl.hand.forEach((r) => put(r, 'hand'));
    pl.gy.forEach((r) => put(r, 'gy'));
    pl.banished.forEach((r) => put(r, 'banished'));
    pl.support.forEach((r) => put(r, 'support'));
    pl.slots.forEach((r, k) => {
      if (!r) return;
      put(r, 'board');
      if (g.i(r).slot !== k || g.i(r).ctrl !== p) throw new Error(`slot mismatch for ${g.name(r)}`);
      if (g.winner === null && g.hp(r) <= 0) throw new Error(`${g.name(r)} should be dead`);
    });
    if (pl.hand.length > RULES.maxHand || pl.support.length > RULES.support) throw new Error('zone overflow');
    if (pl.energy < 0 || pl.energy > RULES.maxEnergy) throw new Error(`energy ${pl.energy}`);
    if (pl.hp > pl.maxHp) throw new Error('overhealed');
    for (const r of [...pl.hand, ...pl.gy, ...pl.deck, ...pl.banished]) if (g.i(r).owner !== p) throw new Error(`${g.name(r)} is in the wrong player's ${g.i(r).zone}`);
  }
  if (g.field) put(g.field, 'field');
  for (let r = 1; r < g.insts.length; r++) {
    const z = g.i(r).zone;
    if (z === 'void') continue;
    if (z === 'limbo') {
      if (!g.pending && g.winner === null) throw new Error(`${g.name(r)} is stuck in limbo`);
    } else if (seen.get(r) !== z) throw new Error(`${g.name(r)} says ${z}, found in ${seen.get(r)}`);
  }
}

/** Shards run in separate test files so that they use separate processes. */
export function fuzz(shard: number, shards = 4) {
  it(`survives random duels with random decks (shard ${shard + 1}/${shards})`, () => {
    let duels = 0;
    for (let seed = 1 + shard; seed <= N; seed += shards) {
      const rng = new Rng(seed);
      const deck = () => Array.from({ length: 30 }, () => pool[rng.int(pool.length)]);
      const g = Game.create({ decks: [deck(), deck()], seed, log: seed % 10 === 0 });
      let steps = 0;
      try {
        while (g.winner === null) {
          const acts = g.legal();
          // Prefer doing something over ending the turn, to reach crowded boards.
          let a = acts[rng.int(acts.length)];
          if (a.t === 'end' && acts.length > 1 && rng.next() < 0.7) a = acts[rng.int(acts.length)];
          const twin = seed % 5 === 0 ? g.clone().apply(a) : null;
          g.apply(a);
          if (twin) {
            const sum = (x: Game) => JSON.stringify([x.players, x.rng, x.field, x.turn, x.winner, x.insts.map((i) => i && [i.zone, i.dmg, i.atkMod, i.def.id])]);
            if (sum(twin) !== sum(g)) throw new Error('clone diverged');
          }
          check(g);
          if (++steps > 3000) throw new Error('duel does not end');
        }
      } catch (e) {
        throw new Error(`seed ${seed}, turn ${g.turn}: ${(e as Error).message}\n${(e as Error).stack}`);
      }
      duels++;
    }
    expect(duels).toBe(Math.floor((N - 1 - shard) / shards) + 1);
  }, 120000);
}
