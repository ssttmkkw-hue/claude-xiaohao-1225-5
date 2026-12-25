import { describe, expect, it } from 'vitest';
import '../src/cards';
import { listOf } from '../src/decks/deck';
import { openings, chance } from '../src/decks/odds';
import { PREMADE } from '../src/decks/premade';
import { problems, parseDeck, toJson, toText } from '../src/decks/deck';
import { speak } from '../src/ui/grammar';
import { Match, type MatchSetup } from '../src/ui/match';

const duel = (seed: number): MatchSetup => ({
  mode: 'duel', seed, names: ['You', 'Not Quite You'], decks: [listOf(PREMADE[0].cards), listOf(PREMADE[8].cards)], deckIds: ['a', 'b'],
  seats: [{ kind: 'human' }, { kind: 'ai', difficulty: 'standard', personality: 'balanced' }],
});
const snap = (m: Match) => JSON.stringify([m.g.turn, m.g.active, m.g.players.map((p) => [p.hp, p.energy, p.hand, p.deck, p.slots, p.gy])]);
/** Plays the human seat with the first sensible legal action. */
function advance(m: Match, steps: number) {
  for (let k = 0; k < steps && m.g.winner === null; k++) {
    if (!m.humanTurn) m.step();
    else m.act(m.g.legal()[0]);
  }
}

describe('match controller', () => {
  it('rebuilds a duel exactly from its history', () => {
    const m = new Match(duel(42));
    advance(m, 90);
    expect(snap(new Match(m.setup, JSON.parse(JSON.stringify(m.actions))))).toBe(snap(m));
  });
  it('replays, undoes and adjusts laboratory runs', () => {
    const m = new Match({ mode: 'lab', seed: 3, names: ['You', 'Opponent'], seats: [{ kind: 'human' }, { kind: 'idle' }], scenario: { me: { energy: 2, hand: ['arc-bolt'], deck: ['molt', 'molt'] }, foe: { board: ['thornback-boar'], deck: ['molt', 'molt'] } } });
    const start = snap(m);
    m.act({ t: 'give', p: 0, id: 'vharoth-the-first-flame' });
    m.act({ t: 'refill' });
    m.act({ t: 'drawOne' });
    expect([m.g.players[0].hand.length, m.g.players[0].energy]).toEqual([3, 10]);
    m.undo();
    expect(m.g.players[0].hand.length).toBe(2);
    m.replay([]);
    expect(snap(m)).toBe(start);
  });
});

describe('wording', () => {
  const n: [string, string] = ['You', 'Not Quite You'];
  it.each([
    ['You takes 2 damage.', 'You take 2 damage.'],
    ['Turn 4: You has 2 energy.', 'Turn 4: You have 2 energy.'],
    ['You ends the turn.', 'You end your turn.'],
    ['Restless Bones attacks You.', 'Restless Bones attacks you.'],
    ['You\'s trap springs: Pitfall!', 'Your trap springs: Pitfall!'],
    ['Molt goes to You\'s deck.', 'Molt goes to your deck.'],
    ['You has no cards left and loses 2 health.', 'You have no cards left and lose 2 health.'],
    ['Not Quite You draws a card.', 'Not Quite You draws a card.'],
  ])('%s', (a, b) => expect(speak(a, n)).toBe(b));
});

describe('decks', () => {
  it('ships only legal, distinct decks', () => {
    expect(PREMADE.length).toBeGreaterThanOrEqual(12);
    expect(new Set(PREMADE.map((d) => d.id)).size).toBe(PREMADE.length);
    for (const d of PREMADE) expect(problems(d.cards), d.name).toEqual([]);
  });
  it('survives a round trip through text and JSON', () => {
    for (const d of PREMADE) for (const s of [toText(d), toJson(d)]) expect(parseDeck(s).cards).toEqual(d.cards);
  });
  it('computes believable opening odds', () => {
    expect(chance(3, 5, 30)).toBeCloseTo(0.433, 2);
    const o = openings(PREMADE[0].cards, 400);
    expect(o.slow).toBeLessThan(0.2);
    expect(o.spent).toBeGreaterThan(0.6);
  });
});
