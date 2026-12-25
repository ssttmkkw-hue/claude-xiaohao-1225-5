/**
 * Balance runs from the command line.
 *   npm run sim                       round robin of every preconstructed deck
 *   npm run sim -- games=6 ai=expert  more games per pairing, stronger pilots
 *   npm run sim -- ladder             does a higher difficulty actually win more?
 *   npm run sim -- random             freshly generated decks around every single card
 *   npm run sim -- cards              adds a per-card table
 */
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import '../src/cards';
import type { Difficulty } from '../src/ai/types';
import { listOf } from '../src/decks/deck';
import { PREMADE as REAL, type Premade } from '../src/decks/premade';
import { complete } from '../src/decks/synergy';
import { card, collectible } from '../src/engine/registry';
import type { PlayerId } from '../src/engine/types';
import { playMatch } from '../src/sim/match';
import { emptyTally, merge, record, type Tally } from '../src/sim/tally';

interface Job { a: number; b: number; seed: number; first: PlayerId; da: Difficulty; db: Difficulty }
interface Out { decks: Record<number, Tally>; pairs: Record<string, [number, number]>; ladder: Record<string, [number, number]>; errors: string[] }
const args = process.argv.slice(2);
const opt = (k: string, d: string) => args.find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1) ?? d;
const flag = (k: string) => args.includes(k);
const games = Number(opt('games', '4'));
const ai = opt('ai', 'standard') as Difficulty;
const base = Number(opt('seed', '1'));
const only = opt('deck', '');

/** One generated deck per card, so that every card gets a fair chance in a list that suits it. */
const PREMADE: Premade[] = flag('random')
  ? collectible().map((d, k) => ({ id: d.id, name: d.name, arch: [d.arch], blurb: '', personality: d.roles.includes('alt win') ? 'combo' : 'balanced', cards: complete({ [d.id]: d.legendary ? 1 : 3 }, base * 977 + k) }))
  : REAL;

function jobs(): Job[] {
  const out: Job[] = [];
  let s = base * 100003;
  if (flag('ladder')) {
    for (const [hi, lo] of [['standard', 'casual'], ['expert', 'standard']] as [Difficulty, Difficulty][]) for (let k = 0; k < games * 20; k++) {
      const a = k % PREMADE.length;
      const b = (a + 1 + ((k * 5) % (PREMADE.length - 1))) % PREMADE.length;
      s++;
      // Each pairing is played twice with swapped pilots, so deck strength cancels out.
      out.push({ a, b, seed: s, first: (k % 2) as PlayerId, da: hi, db: lo }, { a: b, b: a, seed: s, first: (k % 2) as PlayerId, da: hi, db: lo });
    }
    return out;
  }
  if (flag('random')) {
    for (let a = 0; a < PREMADE.length; a++) for (let k = 0; k < games; k++) out.push({ a, b: (a + 1 + k * 37) % PREMADE.length, seed: ++s, first: (k % 2) as PlayerId, da: ai, db: ai });
    return out;
  }
  for (let a = 0; a < PREMADE.length; a++) for (let b = a + 1; b < PREMADE.length; b++) {
    if (only && !PREMADE[a].id.includes(only) && !PREMADE[b].id.includes(only)) continue;
    for (let k = 0; k < games; k++) out.push({ a, b, seed: ++s, first: (k % 2) as PlayerId, da: ai, db: ai });
  }
  return out;
}

function work(list: Job[]): Out {
  const o: Out = { decks: {}, pairs: {}, ladder: {}, errors: [] };
  for (const j of list) {
    const [x, y] = [PREMADE[j.a], PREMADE[j.b]];
    try {
      const r = playMatch([{ cards: listOf(x.cards), difficulty: j.da, personality: x.personality }, { cards: listOf(y.cards), difficulty: j.db, personality: y.personality }], j.seed, j.first);
      record((o.decks[j.a] ??= emptyTally()), r, 0);
      record((o.decks[j.b] ??= emptyTally()), r, 1);
      const p = (o.pairs[`${j.a}-${j.b}`] ??= [0, 0]);
      if (r.winner !== 'draw') p[r.winner]++;
      const l = (o.ladder[`${j.da}>${j.db}`] ??= [0, 0]);
      if (r.winner !== 'draw') l[r.winner]++;
    } catch (e) {
      o.errors.push(`${x.name} vs ${y.name} seed ${j.seed} first ${j.first}: ${(e as Error).message}`);
    }
  }
  return o;
}

if (process.send && opt('shard', '')) {
  const [k, n] = opt('shard', '0/1').split('/').map(Number);
  process.send(work(jobs().filter((_, i) => i % n === k)), undefined, undefined, () => process.disconnect?.());
} else {
  const n = Math.max(1, availableParallelism());
  const t0 = performance.now();
  const outs = await Promise.all(Array.from({ length: n }, (_, k) => new Promise<Out>((ok, bad) => {
    const c = fork(fileURLToPath(import.meta.url), [...args, `shard=${k}/${n}`], { execArgv: process.execArgv });
    let got: Out | null = null;
    c.on('message', (m) => (got = m as Out));
    c.on('exit', (code) => (got ? ok(got) : bad(new Error(`shard ${k} exited with ${code}`))));
  })));
  const decks = new Map<number, Tally>();
  const pairs: Out['pairs'] = {};
  const ladder: Out['ladder'] = {};
  const errors: string[] = [];
  for (const o of outs) {
    for (const [k, t] of Object.entries(o.decks)) decks.set(+k, merge(decks.get(+k) ?? emptyTally(), t));
    for (const [from, to] of [[o.pairs, pairs], [o.ladder, ladder]] as const) for (const [k, [x, y]] of Object.entries(from)) {
      const p = (to[k] ??= [0, 0]);
      p[0] += x;
      p[1] += y;
    }
    errors.push(...o.errors);
  }
  const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(0)}%` : '–').padStart(4);
  const all = [...decks.values()].reduce((a, t) => merge(a, structuredClone(t)), emptyTally());
  console.log(`${all.games / 2} duels in ${((performance.now() - t0) / 1000).toFixed(1)} s, ${errors.length} errors`);
  for (const e of errors.slice(0, 5)) console.log('  ', e);
  if (flag('ladder')) for (const [k, [x, y]] of Object.entries(ladder)) console.log(k.padEnd(20), pct(x, x + y), `(${x}-${y})`);
  else {
    const sorted = all.lengths.sort((a, b) => a - b);
    const q = (f: number) => sorted[Math.floor(f * (sorted.length - 1))];
    console.log(`first player wins ${pct(all.firstWins, all.firstGames)}   turns: mean ${(all.turns / all.games).toFixed(1)}, p10 ${q(0.1)}, median ${q(0.5)}, p90 ${q(0.9)}, max ${q(1)}`);
    console.log('win reasons:', Object.entries(all.reasons).sort((a, b) => b[1] - a[1]).map(([r, c]) => `${r} ${c}`).join(', '));
    if (!flag('random')) console.log('\nDeck'.padEnd(27), 'win  1st  turns idle  best / worst pairing');
    if (!flag('random')) for (const [i, t] of [...decks].sort((a, b) => b[1].wins / b[1].games - a[1].wins / a[1].games)) {
      const vs = [...decks.keys()].filter((j) => j !== i).map((j) => {
        const p = i < j ? pairs[`${i}-${j}`] : pairs[`${j}-${i}`]?.slice().reverse();
        return { j, w: p ? p[0] / Math.max(1, p[0] + p[1]) : 0.5 };
      }).sort((a, b) => b.w - a.w);
      console.log(PREMADE[i].name.padEnd(26), pct(t.wins, t.games), pct(t.firstWins, t.firstGames), (t.turns / t.games).toFixed(1).padStart(5), pct(t.idle, t.ownTurns), ` ${PREMADE[vs[0].j].name} ${pct(vs[0].w, 1)} / ${PREMADE[vs.at(-1)!.j].name} ${pct(vs.at(-1)!.w, 1)}`);
    }
    if (flag('cards')) {
      console.log('\nCard'.padEnd(31), 'seen used  win  stranded per game seen');
      const rows = Object.entries(all.cards).filter(([id]) => !card(id).token);
      for (const [id, c] of rows.sort((a, b) => b[1].won / Math.max(1, b[1].used) - a[1].won / Math.max(1, a[1].used)))
        console.log(card(id).name.padEnd(30), String(c.seen).padStart(4), pct(c.used, c.seen), pct(c.won, c.used), (c.stranded / Math.max(1, c.seen)).toFixed(2));
      const inDecks = new Set(REAL.flatMap((d) => Object.keys(d.cards)));
      console.log('\nIn no preconstructed deck:', collectible().filter((d) => !inDecks.has(d.id)).map((d) => d.name).join(', '));
    }
  }
}
