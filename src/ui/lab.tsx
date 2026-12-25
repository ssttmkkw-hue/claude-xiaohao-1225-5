import { useState } from 'preact/hooks';
import { DIFFICULTIES, type Difficulty } from '../ai/types';
import { listOf } from '../decks/deck';
import { EXPERIMENTS } from '../decks/experiments';
import { RULES } from '../engine/game';
import { card } from '../engine/registry';
import type { Scenario, Side } from '../engine/scenario';
import { findDeck, newId, set, useStore } from '../store/store';
import { Match } from './match';
import { Picker } from './picker';
import { PACE } from './play';
import { Table, useAutoplay, useMatch } from './table';
import { FAMILY } from './theme';

type Zone = 'hand' | 'board' | 'support' | 'gy';
interface Draft { s: Scenario; foe: 'idle' | Difficulty; seed: number }
let draft: Draft = { s: EXPERIMENTS[0].s, foe: 'idle', seed: 1 };
let live: Match | null = null;

const FITS: Record<Zone, (id: string) => boolean> = {
  hand: () => true,
  gy: () => true,
  board: (id) => card(id).type === 'creature',
  support: (id) => card(id).type === 'artifact' || card(id).type === 'trap',
};
const LIMIT: Record<Zone, number> = { hand: RULES.maxHand, board: 6, support: RULES.support, gy: 30 };
const TITLE: Record<Zone, string> = { hand: 'Hand', board: 'Battlefield', support: 'Artifacts and Traps', gy: 'Graveyard' };

export function LabPage() {
  const [, bump] = useState(0);
  const start = () => {
    live = new Match({ mode: 'lab', seed: draft.seed, names: ['You', 'Opponent'], scenario: draft.s, seats: [{ kind: 'human' }, draft.foe === 'idle' ? { kind: 'idle' } : { kind: 'ai', difficulty: draft.foe, personality: 'balanced' }] });
    bump((n) => n + 1);
  };
  return live
    ? <Running key={live.setup.seed} m={live} onEdit={() => { live = null; bump((n) => n + 1); }} />
    : <Setup onStart={start} />;
}

function Running({ m, onEdit }: { m: Match; onEdit: () => void }) {
  useMatch(m);
  const { prefs } = useStore();
  const [give, setGive] = useState(false);
  useAutoplay(m, PACE[prefs.pace]);
  const on = m.humanTurn && !m.g.pending;
  const tools = (
    <div class="tools">
      <button class="primary" onClick={() => m.replay([])}>Reset</button>
      <button onClick={() => m.undo()} disabled={!m.actions.length}>Undo</button>
      <button onClick={onEdit}>Edit setup</button>
      <button onClick={() => setGive(true)} disabled={!on}>Add card to hand</button>
      <button onClick={() => m.act({ t: 'drawOne' })} disabled={!on}>Draw</button>
      <button onClick={() => m.act({ t: 'refill' })} disabled={!on}>Refill energy</button>
      <button onClick={() => m.act({ t: 'wake' })} disabled={!on}>Ready all</button>
    </div>
  );
  return (
    <>
      <Table m={m} open tools={tools} />
      {m.g.winner !== null && (
        <p class="note lab-over">{m.g.winner === 0 ? 'You win' : m.g.winner === 1 ? 'Opponent wins' : 'A draw'}{m.g.winReason === 'damage' ? '' : `: ${m.g.winReason}`}. <button class="primary" onClick={() => m.replay([])}>Reset</button> <button onClick={() => m.undo()}>Undo</button></p>
      )}
      {give && <Picker title="Add cards to your hand" stay onPick={(id) => m.act({ t: 'give', p: 0, id })} onClose={() => setGive(false)} />}
    </>
  );
}

function Setup({ onStart }: { onStart: () => void }) {
  const { labs, decks } = useStore();
  const [d, setD] = useState<Draft>(draft);
  const [pick, setPick] = useState<{ side: 'me' | 'foe'; zone: Zone | 'field'; slot?: number } | null>(null);
  const [name, setName] = useState('');
  const put = (p: Partial<Draft>) => setD((draft = { ...draft, ...p }));
  const side = (k: 'me' | 'foe', p: Partial<Side>) => put({ s: { ...draft.s, [k]: { ...draft.s[k], ...p } } });
  const add = (id: string) => {
    if (!pick) return;
    if (pick.zone === 'field') return put({ s: { ...draft.s, field: id } });
    const list = [...(draft.s[pick.side][pick.zone] ?? [])];
    if (pick.zone === 'board') {
      while (list.length < 6) list.push('');
      list[pick.slot ?? Math.max(0, list.indexOf(''))] = id;
    } else if (list.length < LIMIT[pick.zone]) list.push(id);
    side(pick.side, { [pick.zone]: list });
  };
  const chip = (k: 'me' | 'foe', zone: Zone, id: string, at: number) => (
    <button key={at} class="chip" style={{ '--ink': FAMILY[card(id).arch].ink }} title="Tap to remove"
      onClick={() => side(k, { [zone]: zone === 'board' ? draft.s[k].board!.map((x, i) => (i === at ? '' : x)) : draft.s[k][zone]!.filter((_, i) => i !== at) })}>
      <span>{card(id).name}</span> <b aria-hidden="true">×</b><span class="sr">Remove</span>
    </button>
  );
  const column = (k: 'me' | 'foe', title: string) => {
    const x = d.s[k];
    const board = [...(x.board ?? []), '', '', '', '', '', ''].slice(0, 6);
    const order = k === 'foe' ? [3, 4, 5, 0, 1, 2] : [0, 1, 2, 3, 4, 5];
    return (
      <section class="lab-side">
        <h2>{title}</h2>
        <div class="setup">
          <label class="field" for={`${k}-hp`}><span>Health</span><input id={`${k}-hp`} type="number" min={1} max={99} value={x.hp ?? RULES.hp} onChange={(e) => side(k, { hp: clamp(+e.currentTarget.value, 1, 99, RULES.hp) })} /></label>
          <label class="field" for={`${k}-energy`}><span>Energy</span><input id={`${k}-energy`} type="number" min={0} max={10} value={x.energy ?? 10} onChange={(e) => side(k, { energy: clamp(+e.currentTarget.value, 0, 10, 10) })} /></label>
          <label class="field" for={`${k}-deck`}><span>Deck ({x.deck?.length ?? 0} cards)</span>
            <select id={`${k}-deck`} value="" onChange={(e) => e.currentTarget.value && side(k, { deck: e.currentTarget.value === 'none' ? [] : listOf(findDeck(e.currentTarget.value).cards) })}>
              <option value="">Replace with…</option>
              {decks.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              <option value="none">An empty deck</option>
            </select>
          </label>
        </div>
        <h3>{TITLE.board}</h3>
        <div class="lab-board">
          {order.map((s) => (board[s]
            ? chip(k, 'board', board[s], s)
            : <button key={s} class="chip empty" onClick={() => setPick({ side: k, zone: 'board', slot: s })}>+ {s < 3 ? 'Frontline' : 'Backline'}</button>))}
        </div>
        {(['hand', 'support', 'gy'] as Zone[]).map((z) => (
          <div key={z}>
            <h3>{TITLE[z]}</h3>
            <div class="chips">
              {(x[z] ?? []).map((id, i) => chip(k, z, id, i))}
              {(x[z]?.length ?? 0) < LIMIT[z] && <button class="chip empty" onClick={() => setPick({ side: k, zone: z })}>+ Add</button>}
            </div>
          </div>
        ))}
      </section>
    );
  };
  return (
    <main class="page">
      <h1>Laboratory</h1>
      <p>Set up any position, try the combo, reset, change one card, try again. Nothing here counts.</p>
      <h2>Experiments to steal from</h2>
      <div class="foes">
        {EXPERIMENTS.map((e) => <button key={e.name} class="foe" onClick={() => { put({ s: e.s }); onStart(); }}><b>{e.name}</b><span>{e.hint}</span></button>)}
      </div>
      {labs.length > 0 && (
        <>
          <h2>Your saved setups</h2>
          <div class="chips">
            {labs.map((l) => (
              <span key={l.id} class="saved">
                <button onClick={() => put({ s: l.s })}>{l.name}</button>
                <button class="quiet" aria-label={`Delete ${l.name}`} onClick={() => set((s) => ({ labs: s.labs.filter((o) => o.id !== l.id) }))}>×</button>
              </span>
            ))}
          </div>
        </>
      )}
      <h2>Your own setup</h2>
      <div class="lab-top">
        <label class="field" for="lab-foe"><span>The opponent</span>
          <select id="lab-foe" value={d.foe} onChange={(e) => put({ foe: e.currentTarget.value as Draft['foe'] })}>
            <option value="idle">does nothing</option>
            {(Object.keys(DIFFICULTIES) as Difficulty[]).map((k) => <option key={k} value={k}>plays: {DIFFICULTIES[k].name}</option>)}
          </select>
        </label>
        <label class="field" for="lab-seed"><span>Luck number</span><input id="lab-seed" type="number" min={1} value={d.seed} onChange={(e) => put({ seed: clamp(+e.currentTarget.value, 1, 1e9, 1) })} /><small>Same number, same dice.</small></label>
        <div class="field"><span>Field</span>
          {d.s.field ? <button class="chip" onClick={() => put({ s: { ...draft.s, field: undefined } })}><span>{card(d.s.field).name}</span> <b>×</b></button> : <button class="chip empty" onClick={() => setPick({ side: 'me', zone: 'field' })}>+ Field</button>}
        </div>
        <button class="primary big" onClick={onStart}>Start</button>
        <button onClick={() => put({ s: { me: { deck: d.s.me.deck }, foe: { deck: d.s.foe.deck } } })}>Clear everything</button>
      </div>
      <div class="lab-sides">{column('me', 'You')}{column('foe', 'Opponent')}</div>
      <form class="lab-top" onSubmit={(e) => { e.preventDefault(); set((s) => ({ labs: [...s.labs, { id: newId('lab'), name: name.trim() || `Setup ${s.labs.length + 1}`, s: d.s }] })); setName(''); }}>
        <label class="field" for="lab-name"><span>Keep this setup as</span><input id="lab-name" value={name} maxLength={50} onInput={(e) => setName(e.currentTarget.value)} /></label>
        <button type="submit">Save setup</button>
      </form>
      {pick && <Picker title={pick.zone === 'field' ? 'Choose a Field' : `Add to ${TITLE[pick.zone].toLowerCase()}`} stay={pick.zone !== 'board' && pick.zone !== 'field'}
        filter={(c) => (pick.zone === 'field' ? c.type === 'field' : FITS[pick.zone](c.id))} onPick={add} onClose={() => setPick(null)} />}
    </main>
  );
}
const clamp = (v: number, lo: number, hi: number, d: number) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d);
