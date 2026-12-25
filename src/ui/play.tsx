import { useState } from 'preact/hooks';
import { DIFFICULTIES, PERSONALITIES, type Difficulty, type Personality } from '../ai/types';
import { listOf, problems, size, type Deck } from '../decks/deck';
import { PREMADE, type Premade } from '../decks/premade';
import { suggestions } from '../decks/synergy';
import { card } from '../engine/registry';
import { findDeck, get, isMine, noteResult, set, setPrefs, useStore, type Pace } from '../store/store';
import { go } from './app';
import { Face } from './card';
import { Stripe } from './deckview';
import { Match, freshSeed } from './match';
import { Mulligan, Table, useAutoplay, useMatch } from './table';
import { FAMILY } from './theme';

export const PACE: Record<Pace, number> = { slow: 1500, normal: 850, fast: 320 };

/** The duel survives leaving the page: one live match, kept outside the component tree. */
let live: Match | null = null;
let looked = false;
export function current(): Match | null {
  if (!looked) {
    looked = true;
    live = Match.resume();
  }
  return live;
}

export function personalityOf(deck: Deck): Personality {
  return (deck as Premade).personality ?? 'balanced';
}
export function startDuel(deckId: string, foeId: string) {
  const { prefs } = get();
  const mine = findDeck(deckId);
  const foe = foeId === 'random' ? PREMADE[Math.floor(Math.random() * PREMADE.length)] : findDeck(foeId);
  if (problems(mine.cards).length || problems(foe.cards).length) return;
  live = new Match({
    mode: 'duel', seed: freshSeed(), names: ['You', foe.name],
    seats: [{ kind: 'human' }, { kind: 'ai', difficulty: prefs.difficulty, personality: prefs.personality === 'own' ? personalityOf(foe) : prefs.personality }],
    decks: [listOf(mine.cards), listOf(foe.cards)], deckIds: [mine.id, foe.id],
  });
  go('duel');
}

export function DeckPicker({ id, label, value, onChange, random }: { id: string; label: string; value: string; onChange: (id: string) => void; random?: boolean }) {
  const { decks } = useStore();
  return (
    <label class="field" for={id}>
      <span>{label}</span>
      <select id={id} value={value} onChange={(e) => onChange(e.currentTarget.value)}>
        {random && <option value="random">Surprise me</option>}
        <optgroup label="Your decks">
          {decks.map((d) => <option key={d.id} value={d.id} disabled={problems(d.cards).length > 0}>{d.name}{size(d.cards) !== 30 ? ` (${size(d.cards)}/30)` : ''}</option>)}
        </optgroup>
        <optgroup label="Ready-made decks">
          {PREMADE.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </optgroup>
      </select>
    </label>
  );
}

export function PlayPage() {
  const { prefs, record } = useStore();
  const on = current();
  const mine = findDeck(prefs.playDeck);
  const wrong = problems(mine.cards);
  const r = record[mine.id];
  return (
    <main class="page">
      <h1>Pick a fight</h1>
      {on && (
        <p class="note">You left a duel against {on.setup.names[1]} on turn {on.g.turn}. <button class="primary" onClick={() => go('duel')}>Continue it</button></p>
      )}
      <div class="setup">
        <DeckPicker id="play-deck" label="Your deck" value={mine.id} onChange={(playDeck) => setPrefs({ playDeck })} />
        <label class="field" for="play-level">
          <span>Difficulty</span>
          <select id="play-level" value={prefs.difficulty} onChange={(e) => setPrefs({ difficulty: e.currentTarget.value as Difficulty })}>
            {(Object.keys(DIFFICULTIES) as Difficulty[]).map((d) => <option key={d} value={d}>{DIFFICULTIES[d].name}</option>)}
          </select>
          <small>{DIFFICULTIES[prefs.difficulty].blurb}</small>
        </label>
        <label class="field" for="play-mind">
          <span>Opponent's temper</span>
          <select id="play-mind" value={prefs.personality} onChange={(e) => setPrefs({ personality: e.currentTarget.value as Personality | 'own' })}>
            <option value="own">What suits its deck</option>
            {(Object.keys(PERSONALITIES) as Personality[]).map((p) => <option key={p} value={p}>{PERSONALITIES[p].name}</option>)}
          </select>
          <small>{prefs.personality === 'own' ? 'Each deck comes with a matching style.' : PERSONALITIES[prefs.personality].blurb}</small>
        </label>
      </div>
      {wrong.length > 0 && <p class="note bad">{mine.name} isn't ready: {wrong.join(' ')} <button onClick={() => { if (isMine(mine.id)) set({ current: mine.id }); go('decks'); }}>Open it</button></p>}
      {r && <p class="soft">{mine.name}: {r.wins} won, {r.losses} lost.</p>}
      <h2>Opponents</h2>
      <div class="foes">
        <button class="foe any" disabled={wrong.length > 0} onClick={() => startDuel(mine.id, 'random')}>
          <b>Surprise me</b>
          <span>A random deck. You find out what it does when it does it.</span>
        </button>
        {PREMADE.map((d) => (
          <button key={d.id} class="foe" disabled={wrong.length > 0} onClick={() => startDuel(mine.id, d.id)}>
            <Stripe cards={d.cards} />
            <b>{d.name}</b>
            <span>{d.blurb}</span>
            <small>{d.arch.map((a) => FAMILY[a].name).join(', ')} · {PERSONALITIES[d.personality].name}</small>
          </button>
        ))}
      </div>
      <MyFoes disabled={wrong.length > 0} mine={mine.id} />
    </main>
  );
}
function MyFoes({ disabled, mine }: { disabled: boolean; mine: string }) {
  const { decks } = useStore();
  const ok = decks.filter((d) => !problems(d.cards).length);
  if (!ok.length) return null;
  return (
    <>
      <h2>Or face one of your own decks</h2>
      <div class="foes">
        {ok.map((d) => (
          <button key={d.id} class="foe" disabled={disabled} onClick={() => startDuel(mine, d.id)}><Stripe cards={d.cards} /><b>{d.name}</b></button>
        ))}
      </div>
    </>
  );
}

export function DuelPage() {
  const [, bump] = useState(0);
  const m = current();
  if (!m) return <main class="page"><h1>No duel running</h1><button class="primary" onClick={() => go('play')}>Choose an opponent</button></main>;
  return <Duel key={m.setup.seed} m={m} again={() => { startDuel(m.setup.deckIds![0], m.setup.deckIds![1]); bump((n) => n + 1); }} />;
}
function Duel({ m, again }: { m: Match; again: () => void }) {
  useMatch(m);
  const { prefs } = useStore();
  const [quit, setQuit] = useState(false);
  const [review, setReview] = useState(false);
  useAutoplay(m, PACE[prefs.pace]);
  const over = m.g.winner !== null;
  if (over && !(m as { counted?: boolean }).counted) {
    (m as { counted?: boolean }).counted = true;
    const won = m.g.winner === 0;
    queueMicrotask(() => m.g.winner !== 'draw' && noteResult(m.setup.deckIds![0], won));
  }
  const tools = (
    <div class="tools">
      <label class="field inline" for="pace"><span>Pace</span>
        <select id="pace" value={prefs.pace} onChange={(e) => setPrefs({ pace: e.currentTarget.value as Pace })}>
          <option value="slow">Slow</option><option value="normal">Normal</option><option value="fast">Fast</option>
        </select>
      </label>
      {over ? <button class="primary" onClick={() => setReview(false)}>Show result</button>
        : quit ? <><button class="danger" onClick={() => m.act({ t: 'concede' })} disabled={!m.humanTurn}>Really concede</button><button onClick={() => setQuit(false)}>Keep playing</button></>
          : <button onClick={() => setQuit(true)} disabled={!m.humanTurn}>Concede</button>}
    </div>
  );
  return (
    <>
      <Table m={m} tools={tools} coach={prefs.coach} />
      {m.humanTurn && m.g.inMulligan() && <Mulligan m={m} seat={0} />}
      {over && !review && <Result m={m} again={again} look={() => setReview(true)} />}
    </>
  );
}

function Result({ m, again, look }: { m: Match; again: () => void; look: () => void }) {
  const g = m.g;
  const won = g.winner === 0;
  const deckId = m.setup.deckIds![0];
  const deck = findDeck(deckId);
  const plays = new Map<string, number>();
  let chain = 0;
  let now = 0;
  for (const e of m.logs) {
    if (e.kind === 'turn') now = 0;
    if (e.kind !== 'play' || e.p !== 0 || !e.src) continue;
    const id = g.i(e.src).def.id;
    plays.set(id, (plays.get(id) ?? 0) + 1);
    chain = Math.max(chain, ++now);
  }
  const best = [...plays].filter(([id]) => !card(id).token).sort((a, b) => b[1] * (2 + card(b[0]).cost) - a[1] * (2 + card(a[0]).cost)).slice(0, 3);
  const stuck = g.players[0].hand.map((r) => g.i(r).def).filter((d) => !d.token);
  const ideas = suggestions(deck.cards, 14).filter((_, k) => k % 3 === g.turn % 3).slice(0, 3);
  const leave = (to: 'decks' | 'play') => {
    live = null;
    Match.forget();
    go(to);
  };
  const edit = () => {
    if (isMine(deckId)) set({ current: deckId });
    leave('decks');
  };
  return (
    <div class="veil">
      <div class={`dialog wide result ${won ? 'won' : ''}`} role="dialog" aria-modal="true" aria-label="Result">
        <h2>{g.winner === 'draw' ? 'A draw' : won ? 'You win' : `${m.setup.names[1]} wins`}</h2>
        <p class="soft">{g.winReason === 'damage' ? 'Decided by damage' : `Decided by ${g.winReason}`} on turn {g.turn}. You dealt {g.players[0].dealt} and took {g.players[1].dealt}. Your busiest turn had {chain} card{chain === 1 ? '' : 's'}.</p>
        <div class="result-cols">
          {best.length > 0 && <div><h3>Did the work</h3><ul>{best.map(([id, n]) => <li key={id}>{card(id).name}{n > 1 ? `, ${n} times` : ''}</li>)}</ul></div>}
          {stuck.length > 0 && <div><h3>Stuck in hand</h3><ul>{stuck.slice(0, 5).map((d, k) => <li key={k}>{d.name}</li>)}</ul></div>}
        </div>
        {ideas.length > 0 && (
          <>
            <h3>Cards this deck hasn't tried</h3>
            <div class="pile small">{ideas.map((p) => <div key={p.d.id} class="idea"><Face d={p.d} /><p class="soft">{p.reasons[0]}</p></div>)}</div>
          </>
        )}
        <div class="dialog-end">
          <button class="primary" onClick={edit}>Change my deck</button>
          <button onClick={again}>Rematch</button>
          <button onClick={() => leave('play')}>Other opponent</button>
          <button class="quiet" onClick={look}>Look at the board</button>
        </div>
      </div>
    </div>
  );
}
