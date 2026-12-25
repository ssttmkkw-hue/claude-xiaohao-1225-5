/**
 * AI weight experiments. A pilot with changed weights plays the default pilot; each pairing is replayed with
 * swapped decks and swapped first turns, so only the pilots differ.
 *   npx tsx tools/tune.ts '{"greedy":{"hand":3}}' 512 standard
 */
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import type { Difficulty, Weights } from '../src/ai/types';
import '../src/cards';
import { listOf } from '../src/decks/deck';
import { PREMADE } from '../src/decks/premade';
import type { PlayerId } from '../src/engine/types';
import { playMatch } from '../src/sim/match';

type Score = Record<string, [number, number]>;
const [, , json, count = '320', level = 'standard', shard] = process.argv;
const variants = JSON.parse(json) as Record<string, Partial<Weights>>;
const games = Number(count);
const difficulty = level as Difficulty;

function work(k: number, n: number): Score {
  const out: Score = {};
  for (const [name, tweak] of Object.entries(variants)) {
    const s: [number, number] = [0, 0];
    for (let j = k; j < games; j += n) {
      const pair = j >> 2;
      const a = pair % PREMADE.length;
      const b = (a + 1 + ((pair * 5 + (pair >> 4)) % (PREMADE.length - 1))) % PREMADE.length;
      const swap = j & 1;
      const [x, y] = swap ? [b, a] : [a, b];
      const first = (((j >> 1) & 1) ^ swap) as PlayerId;
      const r = playMatch([
        { cards: listOf(PREMADE[x].cards), difficulty, personality: 'balanced', tweak },
        { cards: listOf(PREMADE[y].cards), difficulty, personality: 'balanced' },
      ], 5000 + pair, first);
      if (r.winner === 'draw') continue;
      s[1]++;
      if (r.winner === 0) s[0]++;
    }
    out[name] = s;
  }
  return out;
}

if (process.send && shard) {
  const [k, n] = shard.split('/').map(Number);
  process.send(work(k, n), undefined, undefined, () => process.disconnect?.());
} else {
  const total: Score = {};
  await Promise.all([0, 1, 2, 3].map((k) => new Promise<void>((ok) => {
    const c = fork(fileURLToPath(import.meta.url), [json, count, level, `${k}/4`], { execArgv: process.execArgv });
    c.on('message', (m) => {
      for (const [name, [w, t]] of Object.entries(m as Score)) {
        const s = (total[name] ??= [0, 0]);
        s[0] += w;
        s[1] += t;
      }
    });
    c.on('exit', () => ok());
  })));
  for (const [name, [w, t]] of Object.entries(total)) console.log(name.padEnd(16), `${((100 * w) / t).toFixed(1)}%`, `±${(50 / Math.sqrt(t)).toFixed(1)}`);
}
