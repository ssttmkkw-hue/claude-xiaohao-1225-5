import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { DIFFICULTIES, type Difficulty } from '../ai/types';
import { listOf, problems } from '../decks/deck';
import { openings } from '../decks/odds';
import { PREMADE } from '../decks/premade';
import { card } from '../engine/registry';
import type { PlayerId } from '../engine/types';
import { runBatch, type Job } from '../sim/batch';
import { emptyTally, record, type Tally } from '../sim/tally';
import { findDeck, isMine, set, setPrefs, useStore } from '../store/store';
import { go } from './app';
import { DeckPicker, personalityOf } from './play';

interface Run { deckId: string; name: string; total: Tally; by: Map<string, Tally>; done: number; of: number; failed: number; level: Difficulty; finished: boolean }
// The last report survives switching pages, so you can go and change the deck with the numbers in mind.
let last: Run | null = null;
let before: { name: string; rate: number } | null = null;

const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : '–');

export function TestPage() {
  const { prefs, decks } = useStore();
  const [, bump] = useState(0);
  const [games, setGames] = useState(6);
  const [level, setLevel] = useState<Difficulty>('standard');
  const [foe, setFoe] = useState('all');
  const stop = useRef<(() => void) | null>(null);
  const deck = findDeck(prefs.testDeck);
  const wrong = problems(deck.cards);
  useEffect(() => () => {
    stop.current?.();
    if (last) last.finished = true;
  }, []);

  const start = () => {
    stop.current?.();
    const foes = foe === 'all' ? PREMADE.filter((d) => d.id !== deck.id) : [findDeck(foe)];
    const each = foe === 'all' ? games : games * 10;
    const seed = Math.floor(Math.random() * 1e8);
    const jobs: Job[] = [];
    const whom: string[] = [];
    // Interleaved, so that partial results already cover every opponent.
    for (let k = 0; k < each; k++) for (const f of foes) {
      whom.push(f.name);
      jobs.push({
        k: jobs.length, seed: seed + jobs.length, first: (k % 2) as PlayerId,
        seats: [{ cards: listOf(deck.cards), difficulty: level, personality: personalityOf(deck) }, { cards: listOf(f.cards), difficulty: level, personality: personalityOf(f) }],
      });
    }
    if (last?.finished && last.total.games && last.deckId === deck.id) before = { name: last.name, rate: last.total.wins / last.total.games };
    else before = null;
    const run: Run = { deckId: deck.id, name: deck.name, total: emptyTally(), by: new Map(), done: 0, of: jobs.length, failed: 0, level, finished: false };
    last = run;
    let shown = 0;
    stop.current = runBatch(jobs, (j, r) => {
      record(run.total, r, 0);
      const name = whom[j.k];
      run.by.set(name, record(run.by.get(name) ?? emptyTally(), r, 0));
      run.done++;
      if (performance.now() - shown > 200) {
        shown = performance.now();
        bump((n) => n + 1);
      }
    }, (failed) => {
      run.failed = failed;
      run.finished = true;
      stop.current = null;
      bump((n) => n + 1);
    });
    bump((n) => n + 1);
  };
  const r = last;
  const busy = !!r && !r.finished;
  return (
    <main class="page">
      <h1>Test a deck</h1>
      <p>The computer plays your deck against others many times over and tells you what worked. It plays competently, not like you: treat the numbers as hints.</p>
      <div class="setup">
        <DeckPicker id="test-deck" label="Deck to test" value={deck.id} onChange={(testDeck) => setPrefs({ testDeck })} />
        <label class="field" for="test-foe"><span>Against</span>
          <select id="test-foe" value={foe} onChange={(e) => setFoe(e.currentTarget.value)}>
            <option value="all">All ready-made decks</option>
            <optgroup label="Ready-made decks">{PREMADE.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</optgroup>
            <optgroup label="Your decks">{decks.filter((d) => !problems(d.cards).length).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</optgroup>
          </select>
        </label>
        <label class="field" for="test-games"><span>Duels</span>
          <select id="test-games" value={games} onChange={(e) => setGames(+e.currentTarget.value)}>
            {[2, 6, 14, 30].map((n) => <option key={n} value={n}>{foe === 'all' ? `${n} per opponent` : `${n * 10}`}</option>)}
          </select>
        </label>
        <label class="field" for="test-level"><span>Both play at</span>
          <select id="test-level" value={level} onChange={(e) => setLevel(e.currentTarget.value as Difficulty)}>
            {(Object.keys(DIFFICULTIES) as Difficulty[]).map((d) => <option key={d} value={d}>{DIFFICULTIES[d].name}</option>)}
          </select>
        </label>
      </div>
      {wrong.length > 0 && <p class="note bad">{deck.name} isn't legal yet: {wrong.join(' ')}</p>}
      <div class="chips">
        <button class="primary big" disabled={wrong.length > 0 || busy} onClick={start}>{busy ? 'Running…' : 'Run the test'}</button>
        {busy && <button onClick={() => { stop.current?.(); stop.current = null; if (r) r.finished = true; bump((n) => n + 1); }}>Stop here</button>}
      </div>
      {r && (
        <>
          <div class="progress" role="progressbar" aria-valuemin={0} aria-valuemax={r.of} aria-valuenow={r.done}><i style={{ width: `${(100 * r.done) / r.of}%` }} /></div>
          {r.total.games > 0 && <Report r={r} />}
        </>
      )}
    </main>
  );
}

function Report({ r }: { r: Run }) {
  const t = r.total;
  const [sort, setSort] = useState<'plays' | 'win' | 'stuck'>('plays');
  const deck = findDeck(r.deckId);
  const rate = t.wins / t.games;
  const margin = Math.round(100 * 0.98 * Math.sqrt(Math.max(0.02, rate * (1 - rate)) / t.games) * 2);
  const lengths = [...t.lengths].sort((a, b) => a - b);
  const q = (f: number) => lengths[Math.floor(f * (lengths.length - 1))];
  const odds = useMemo(() => openings(deck.cards, 1500), [deck.cards]);
  const rows = Object.keys(deck.cards).map((id) => ({ d: card(id), c: t.cards[id] ?? { seen: 0, used: 0, won: 0, plays: 0, stranded: 0 } }));
  const idle = rows.filter(({ c }) => c.seen >= Math.min(8, t.games / 3) && c.used / c.seen < 0.45).sort((a, b) => a.c.used / a.c.seen - b.c.used / b.c.seen);
  const share = (x: (typeof rows)[0]) => (sort === 'win' ? (x.c.used ? x.c.won / x.c.used : -1) : sort === 'stuck' ? x.c.stranded / Math.max(1, x.c.seen) : x.c.used / Math.max(1, x.c.seen));
  rows.sort((a, b) => share(b) - share(a));
  const foes = [...r.by].sort((a, b) => b[1].wins / b[1].games - a[1].wins / a[1].games);
  return (
    <div class="report">
      <p class="headline"><b>{pct(t.wins, t.games)}</b> {r.name} won {t.wins} of {t.games} duels at {DIFFICULTIES[r.level].name} level, give or take {margin} points.
        {before && ` The previous run won ${Math.round(before.rate * 100)}%.`}</p>
      <div class="report-cols">
        <section>
          <h2>By opponent</h2>
          <div class="split">
            {foes.map(([name, x]) => <div key={name} class="split-row" title={`${x.wins} of ${x.games}`}><span>{name}</span><span class="bar half"><i style={{ width: pct(x.wins, x.games) }} /></span><b>{pct(x.wins, x.games)}</b></div>)}
          </div>
          <p class="soft">The line marks an even match-up.</p>
        </section>
        <section>
          <h2>How the duels went</h2>
          <ul class="facts">
            <li><b>{(t.turns / t.games).toFixed(1)}</b> turns on average, both players counted. Most ended between turn {q(0.1)} and {q(0.9)}.</li>
            <li><b>{(t.dealt / t.games).toFixed(1)}</b> damage dealt per duel, <b>{(t.taken / t.games).toFixed(1)}</b> taken.</li>
            <li>Won <b>{pct(t.firstWins, t.firstGames)}</b> going first, <b>{pct(t.wins - t.firstWins, t.games - t.firstGames)}</b> going second.</li>
            {Object.keys(t.reasons).some((k) => k !== 'damage') && <li>Wins by {Object.entries(t.reasons).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} (${n})`).join(', ')}.</li>}
          </ul>
          <h2>Consistency</h2>
          <ul class="facts">
            <li><b>{pct(t.idle, t.ownTurns)}</b> of its turns passed without playing anything.</li>
            <li><b>{Math.round(odds.slow * 100)}%</b> of openings do nothing before turn 3.</li>
            <li><b>{Math.round(odds.spent * 100)}%</b> of early energy gets used.</li>
          </ul>
        </section>
      </div>
      {idle.length > 0 && (
        <section>
          <h2>Often left unused</h2>
          <p>These were in reach but rarely saw play. They may be too expensive, too situational, or waiting for a partner that seldom comes.</p>
          <div class="split narrow">
            {idle.slice(0, 6).map(({ d, c }) => <div key={d.id} class="split-row" title={`Used in ${c.used} of ${c.seen} duels`}><span>{d.name}</span><span class="bar"><i style={{ width: pct(c.used, c.seen) }} /></span><b>{pct(c.used, c.seen)}</b></div>)}
          </div>
        </section>
      )}
      <section>
        <h2>Card by card</h2>
        <div class="chips" role="group" aria-label="Sort by">
          {([['plays', 'Most used'], ['win', 'Best results'], ['stuck', 'Most stuck']] as const).map(([k, n]) => <button key={k} class={sort === k ? 'on' : ''} onClick={() => setSort(k)}>{n}</button>)}
        </div>
        <div class="scroll">
          <table>
            <thead><tr><th>Card</th><th>Drawn</th><th>Used</th><th>Won</th><th>Stuck</th></tr></thead>
            <tbody>
              {rows.map(({ d, c }) => <tr key={d.id}><td>{d.name}</td><td>{pct(c.seen, t.games)}</td><td>{pct(c.used, c.seen)}</td><td>{pct(c.won, c.used)}</td><td>{(c.stranded / Math.max(1, c.seen)).toFixed(1)}</td></tr>)}
            </tbody>
          </table>
        </div>
        <p class="soft">Drawn: share of duels in which it was seen. Used: share of those duels in which it was played or entered play some other way. Won: win rate when used, which flatters finishers. Stuck: copies left in hand at the end.</p>
      </section>
      <div class="chips"><button class="primary" onClick={() => { if (isMine(r.deckId)) set({ current: r.deckId }); go('decks'); }}>Change this deck</button></div>
    </div>
  );
}
