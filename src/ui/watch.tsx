import { useState } from 'preact/hooks';
import { DIFFICULTIES, type Difficulty } from '../ai/types';
import { listOf, problems } from '../decks/deck';
import { PREMADE } from '../decks/premade';
import { findDeck, setPrefs, useStore } from '../store/store';
import { Match, freshSeed } from './match';
import { DeckPicker, personalityOf } from './play';
import { Table, useAutoplay, useMatch } from './table';

const SPEEDS: [string, number][] = [['Slow', 1800], ['Normal', 900], ['Fast', 350], ['Very fast', 60]];
let live: Match | null = null;
let level: Difficulty = 'standard';

export function WatchPage() {
  const { prefs } = useStore();
  const [, bump] = useState(0);
  const again = () => bump((n) => n + 1);
  const [a, b] = [findDeck(prefs.watchA), findDeck(prefs.watchB)];
  const bad = [a, b].some((d) => problems(d.cards).length > 0);
  const start = () => {
    const [x, y] = [findDeck(prefs.watchA), findDeck(prefs.watchB)];
    live = new Match({
      mode: 'watch', seed: freshSeed(), names: [x.name, y.name === x.name ? `${y.name} (2)` : y.name], decks: [listOf(x.cards), listOf(y.cards)],
      seats: [{ kind: 'ai', difficulty: level, personality: personalityOf(x) }, { kind: 'ai', difficulty: level, personality: personalityOf(y) }],
    });
    again();
  };
  if (live) return <Watching key={live.setup.seed} m={live} again={start} stop={() => { live = null; again(); }} />;
  return (
    <main class="page">
      <h1>Watch two decks fight</h1>
      <p>Both hands lie open. Pause whenever something interesting happens and step through it.</p>
      <div class="setup">
        <DeckPicker id="watch-a" label="Bottom deck" value={a.id} onChange={(watchA) => setPrefs({ watchA })} />
        <DeckPicker id="watch-b" label="Top deck" value={b.id} onChange={(watchB) => setPrefs({ watchB })} />
        <label class="field" for="watch-level"><span>Both play at</span>
          <select id="watch-level" value={level} onChange={(e) => { level = e.currentTarget.value as Difficulty; again(); }}>
            {(Object.keys(DIFFICULTIES) as Difficulty[]).map((d) => <option key={d} value={d}>{DIFFICULTIES[d].name}</option>)}
          </select>
        </label>
      </div>
      {bad && <p class="note bad">One of these decks isn't legal yet.</p>}
      <div class="chips">
        <button class="primary big" disabled={bad} onClick={start}>Start the duel</button>
        <button onClick={() => { const n = PREMADE.length; const i = Math.floor(Math.random() * n); setPrefs({ watchA: PREMADE[i].id, watchB: PREMADE[(i + 1 + Math.floor(Math.random() * (n - 1))) % n].id }); }}>Pick two at random</button>
      </div>
    </main>
  );
}

function Watching({ m, again, stop }: { m: Match; again: () => void; stop: () => void }) {
  useMatch(m);
  const [speed, setSpeed] = useState(900);
  const [paused, setPaused] = useState(false);
  useAutoplay(m, speed, paused);
  const over = m.g.winner !== null;
  const finish = () => {
    for (let k = 0; k < 4000 && m.g.winner === null; k++) m.step();
  };
  const tools = (
    <div class="tools">
      <button class="primary" onClick={() => setPaused(!paused)} disabled={over}>{paused ? 'Play' : 'Pause'}</button>
      <button onClick={() => m.step()} disabled={!paused || over}>Step</button>
      <label class="field inline" for="watch-speed"><span>Speed</span>
        <select id="watch-speed" value={speed} onChange={(e) => setSpeed(+e.currentTarget.value)}>{SPEEDS.map(([n, v]) => <option key={v} value={v}>{n}</option>)}</select>
      </label>
      <button onClick={finish} disabled={over}>Skip to the end</button>
      <button onClick={stop}>Other decks</button>
    </div>
  );
  return (
    <>
      <Table m={m} open tools={tools} />
      {over && (
        <p class="note lab-over">{m.g.winner === 'draw' ? 'A draw' : `${m.setup.names[m.g.winner as 0]} wins`}{m.g.winReason === 'damage' ? '' : ` by ${m.g.winReason}`} on turn {m.g.turn}. <button class="primary" onClick={again}>Again</button> <button onClick={stop}>Other decks</button></p>
      )}
    </>
  );
}
