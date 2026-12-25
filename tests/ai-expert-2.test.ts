import { expect, it } from 'vitest';
import '../src/cards';
import { listOf } from '../src/decks/deck';
import { PREMADE } from '../src/decks/premade';
import { playMatch } from '../src/sim/match';

// Split over two files so that both halves run at the same time.
for (let k = 1; k < PREMADE.length; k += 2) {
  const [a, b] = [PREMADE[k], PREMADE[(k + 5) % PREMADE.length]];
  it(`expert finishes ${a.name} vs ${b.name} with only legal actions`, { timeout: 20000 }, () => {
    const r = playMatch([
      { cards: listOf(a.cards), difficulty: 'expert', personality: a.personality },
      { cards: listOf(b.cards), difficulty: 'expert', personality: b.personality },
    ], 900 + k);
    expect(r.reason).not.toBe('step limit');
  });
}
