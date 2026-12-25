import type { PlayerId } from '../engine/types';
import { playMatch, type MatchResult, type Seat } from './match';
import SimWorker from './worker?worker&inline';

export interface Job {
  k: number;
  seats: [Seat, Seat];
  seed: number;
  first: PlayerId;
}
type Reply = { k: number; r?: MatchResult; error?: string };

/** Runs duels on background threads. Where workers are blocked, it takes short turns on the page instead. */
export function runBatch(jobs: Job[], onResult: (job: Job, r: MatchResult) => void, onDone: (failed: number) => void): () => void {
  const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1, jobs.length));
  let stopped = false;
  let left = jobs.length;
  let failed = 0;
  const workers: Worker[] = [];
  const stop = () => {
    stopped = true;
    for (const w of workers) w.terminate();
  };
  const seen = new Set<number>();
  const take = (m: Reply) => {
    if (stopped || seen.has(m.k)) return;
    seen.add(m.k);
    if (m.r) onResult(jobs[m.k], m.r);
    else failed++;
    if (--left === 0) {
      stop();
      onDone(failed);
    }
  };
  const inline = () => {
    const rest = jobs.filter((j) => !seen.has(j.k));
    const next = () => {
      const t = performance.now();
      while (!stopped && rest.length && performance.now() - t < 40) {
        const j = rest.shift()!;
        try {
          take({ k: j.k, r: playMatch(j.seats, j.seed, j.first) });
        } catch (e) {
          take({ k: j.k, error: (e as Error).message });
        }
      }
      if (!stopped && rest.length) setTimeout(next, 0);
    };
    next();
  };
  if (!jobs.length) {
    onDone(0);
    return stop;
  }
  let fell = false;
  const fallBack = () => {
    if (fell || stopped) return;
    fell = true;
    for (const w of workers) w.terminate();
    inline();
  };
  try {
    for (let k = 0; k < n; k++) {
      const w = new SimWorker();
      w.onmessage = (e: MessageEvent<Reply>) => take(e.data);
      w.onerror = fallBack;
      workers.push(w);
      w.postMessage(jobs.filter((_, i) => i % n === k));
    }
  } catch {
    fallBack();
  }
  return stop;
}
