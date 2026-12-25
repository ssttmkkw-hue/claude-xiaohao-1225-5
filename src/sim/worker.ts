import '../cards';
import { playMatch } from './match';
import type { Job } from './batch';

const ctx = self as unknown as { onmessage: (e: MessageEvent<Job[]>) => void; postMessage: (v: unknown) => void };
ctx.onmessage = (e) => {
  for (const j of e.data) {
    try {
      ctx.postMessage({ k: j.k, r: playMatch(j.seats, j.seed, j.first) });
    } catch (err) {
      ctx.postMessage({ k: j.k, error: (err as Error).message });
    }
  }
};
