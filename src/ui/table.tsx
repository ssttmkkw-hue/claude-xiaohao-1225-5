import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { RULES, other } from '../engine/game';
import { card } from '../engine/registry';
import { KW, heroRef, isHero, type Action, type LogEntry, type PlayerId, type Ref } from '../engine/types';
import { CardText, Face, Glossary, Glyph, abilityText, status, typeLine } from './card';
import { speak } from './grammar';
import type { Match } from './match';
import { FAMILY, TYPES } from './theme';

/** Re-renders whenever the match changes. */
export function useMatch(m: Match): Match {
  const [, bump] = useState(0);
  useEffect(() => {
    m.onChange = () => bump((n) => n + 1);
    bump((n) => n + 1);
    return () => void (m.onChange = () => {});
  }, [m]);
  return m;
}

/** Lets computer players act, one readable step at a time. */
export function useAutoplay(m: Match, delay: number, paused = false) {
  const version = m.version;
  useEffect(() => {
    if (paused || m.g.winner !== null || m.humanTurn) return;
    const quick = m.g.pending || m.g.inMulligan();
    const spot = m.fx.spot ? delay * 0.9 : 0;
    const t = setTimeout(() => m.step(), quick ? Math.min(150, delay) : delay + spot);
    return () => clearTimeout(t);
  }, [m, version, delay, paused]);
}

export function Dialog({ title, onClose, children, wide }: { title: string; onClose?: () => void; children: ComponentChildren; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const last = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    return () => last?.focus?.();
  }, []);
  return (
    <div class="veil" onClick={(e) => e.target === e.currentTarget && onClose?.()} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), onClose?.())}>
      <div class={`dialog ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <div class="dialog-top">
          <h2>{title}</h2>
          {onClose && <button class="quiet" onClick={onClose}>Close</button>}
        </div>
        {children}
      </div>
    </div>
  );
}

function Tile({ m, r, cls, onTap, onPeek, down }: { m: Match; r: Ref; cls: string; onTap: () => void; onPeek: (r: Ref) => void; down?: boolean }) {
  const g = m.g;
  const x = g.i(r);
  const d = x.def;
  const hp = g.hp(r);
  const max = g.maxHp(r);
  const atk = g.atk(r);
  const words = status(g, r);
  const hit = m.fx.hits.get(r);
  const shield = g.has(r, KW.shield);
  const guard = g.has(r, KW.guard);
  return (
    <button
      class={`tile ${cls} ${shield ? 'shielded' : ''} ${guard ? 'guards' : ''} ${x.frozen ? 'frozen' : ''} ${down ? 'spent' : ''} ${d.legendary ? 'legend' : ''}`}
      style={{ '--ink': FAMILY[d.arch].ink }} onClick={onTap} onPointerEnter={(e) => e.pointerType === 'mouse' && onPeek(r)} onFocus={() => onPeek(r)}
      aria-label={`${d.name}, ${atk} attack, ${hp} health${words.length ? `, ${words.join(', ')}` : ''}`}
    >
      <span class="tile-name">{d.name}</span>
      {words.length > 0 && <span class="tile-words">{words.join(' · ')}</span>}
      {!x.silenced && <span class="tile-text"><CardText text={abilityText(d)} /></span>}
      <span class="tile-glyph"><Glyph arch={d.arch} size={44} /></span>
      <span class={`atk ${atk > d.atk ? 'up' : atk < d.atk ? 'low' : ''}`}>{atk}</span>
      <span class={`hp ${hp < max ? 'low' : max > d.hp ? 'up' : ''}`}>{hp}</span>
      {hit !== undefined && <span key={m.fx.key} class={`float ${hit < 0 ? 'hurt' : 'healed'}`}>{hit > 0 ? `+${hit}` : hit}</span>}
    </button>
  );
}

function Support({ m, p, hidden, cls, onTap, onPeek }: { m: Match; p: PlayerId; hidden: boolean; cls: (r: Ref) => string; onTap: (r: Ref) => void; onPeek: (r: Ref) => void }) {
  const list = m.g.players[p].support;
  return (
    <div class="support" aria-label="Artifacts and Traps">
      {Array.from({ length: RULES.support }, (_, k) => {
        const r = list[k];
        if (!r) return <span key={k} class="chip empty" />;
        const x = m.g.i(r);
        const secret = x.def.type === 'trap' && hidden;
        return (
          <button key={r} class={`chip ${secret || x.def.type === 'trap' ? 'trap' : ''} ${cls(r)}`} style={{ '--ink': secret ? '#5b3f78' : FAMILY[x.def.arch].ink }}
            onClick={() => onTap(r)} onPointerEnter={(e) => e.pointerType === 'mouse' && onPeek(r)}>
            <Glyph arch={secret ? 'trap' : x.def.arch} size={15} />
            <span>{secret ? 'Face-down card' : x.def.name}</span>
            {x.counters > 0 && <b>{x.counters}</b>}
          </button>
        );
      })}
    </div>
  );
}

export interface TableProps {
  m: Match;
  /** Player shown at the bottom. */
  seat?: PlayerId;
  /** Show both hands and all Traps. */
  open?: boolean;
  tools?: ComponentChildren;
  onLeave?: ComponentChildren;
  coach?: boolean;
  thinking?: string;
}

/** The whole playing surface. It never decides rules: every highlight and refusal comes from the engine. */
export function Table({ m, seat = 0, open = false, tools, coach, thinking }: TableProps) {
  const g = m.g;
  const me = seat;
  const foe = other(seat);
  const [sel, setSel] = useState<Ref>(0);
  const [peek, setPeek] = useState<Ref>(0);
  const [swap, setSwap] = useState(false);
  const [pile, setPile] = useState<{ p: PlayerId; zone: 'gy' | 'deck' | 'banished' } | null>(null);
  const [showLog, setShowLog] = useState(false);
  const mine = m.humanTurn && g.actor() === me && !g.inMulligan();
  const pd = mine ? g.pending : null;

  // Forget a selection that no longer makes sense.
  useEffect(() => {
    setSwap(false);
    if (sel && (!mine || g.pending || !(['hand', 'board', 'support', 'gy'] as string[]).includes(g.i(sel)?.zone))) setSel(0);
  }, [m.version]);
  useEffect(() => setPeek(0), [g.turn]);

  const act = (a: Action) => {
    setSel(0);
    setSwap(false);
    setPeek(0);
    m.act(a);
  };
  const x = sel && g.i(sel) ? g.i(sel) : null;
  const fromHand = !!x && (x.zone === 'hand' || x.zone === 'gy');
  const why = fromHand && mine ? g.whyNot(sel) : null;
  const onBoard = !!x && x.zone === 'board' && x.ctrl === me;

  const playable = useMemo(() => {
    const s = new Set<Ref>();
    if (mine && !g.pending) for (const r of [...g.players[me].hand, ...g.players[me].gy]) if (g.whyNot(r) === null) s.add(r);
    return s;
  }, [m.version, mine]);
  const echoes = g.players[me].gy.filter((r) => playable.has(r));
  const fighters = mine && !g.pending ? g.creatures(me).filter((r) => g.canAttack(r) && g.attackTargets(r).length) : [];
  const usable = mine && !g.pending ? [...g.creatures(me), ...g.players[me].support].filter((r) => g.canUse(r)) : [];

  const targets = new Set<Ref>();
  const slots = new Set<number>();
  if (pd?.kind === 'cards') for (const r of pd.options) targets.add(r);
  else if (mine && !g.pending && x) {
    if (fromHand && !why && x.def.type === 'creature') {
      g.players[me].slots.forEach((r, k) => !r && slots.add(k));
      for (const r of g.boltTargets(sel)) targets.add(r);
    } else if (onBoard) {
      if (!swap && g.canAttack(sel)) for (const r of g.attackTargets(sel)) targets.add(r);
      if (g.movesLeft(me) > 0) g.players[me].slots.forEach((r, k) => k !== x.slot && (!r || swap) && slots.add(k));
    }
  }
  const visible = (r: Ref) => isHero(r) || ['board', 'support', 'field'].includes(g.i(r).zone);
  const inPlace = pd?.kind === 'cards' && pd.options.every(visible);

  const tap = (r: Ref) => {
    if (pd) {
      if (pd.kind === 'cards' && pd.options.includes(r)) act({ t: 'pick', v: r });
      else if (!isHero(r)) setPeek(r);
      return;
    }
    if (isHero(r)) {
      if (targets.has(r) && onBoard) act({ t: 'attack', i: sel, tgt: r });
      return;
    }
    if (mine && x) {
      if (swap && g.i(r).ctrl === me && g.i(r).zone === 'board' && r !== sel) return act({ t: 'move', i: sel, slot: g.i(r).slot });
      if (targets.has(r)) return act(fromHand ? { t: 'play', i: sel, bolt: r } : { t: 'attack', i: sel, tgt: r });
      if (r === sel && fromHand && !why) return act({ t: 'play', i: sel });
    }
    setSwap(false);
    setPeek(r);
    setSel(r === sel ? 0 : r);
  };
  const tapSlot = (k: number) => {
    if (!slots.has(k)) return;
    act(fromHand ? { t: 'play', i: sel, slot: k } : { t: 'move', i: sel, slot: k });
  };
  const end = () => mine && !g.pending && act({ t: 'end' });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input, textarea, select, [role=dialog]')) return;
      if (e.key === 'Escape') {
        if (m.canCancel) m.cancel();
        else setSel(0);
      } else if (e.key === 'e' || e.key === 'E') end();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const tileClass = (r: Ref) => [
    r === sel ? 'chosen' : '', targets.has(r) ? (pd ? `target ${pd.intent}` : onBoard ? 'target harm' : 'target help') : '',
    !sel && !pd && fighters.includes(r) ? 'ready' : '', !sel && !pd && usable.includes(r) ? 'usable' : '',
    m.fx.attack?.includes(r) ? 'clash' : '',
  ].join(' ');

  // Plain render helpers rather than components, so that nothing remounts between updates.
  const rowOf = (p: PlayerId, row: 0 | 1) => (
    <div class={`row ${row ? 'back' : 'front'}`}>
      {[0, 1, 2].map((c) => {
        const k = row * 3 + c;
        const r = g.players[p].slots[k];
        const live = p === me && slots.has(k);
        if (r) {
          const tired = p === g.active && g.winner === null && !g.canAttack(r);
          return <Tile key={r} m={m} r={r} cls={`${tileClass(r)} ${live && swap ? 'swap' : ''}`} down={tired} onTap={() => tap(r)} onPeek={(q) => !sel && setPeek(q)} />;
        }
        return live ? (
          <button key={`s${k}`} class="slot open" onClick={() => tapSlot(k)}>{row ? 'Backline' : 'Frontline'}</button>
        ) : (
          <span key={`s${k}`} class="slot">{row ? 'Backline' : 'Frontline'}</span>
        );
      })}
    </div>
  );

  const heroOf = (p: PlayerId) => {
    const pl = g.players[p];
    const ref = heroRef(p);
    const hit = m.fx.hits.get(ref);
    const max = Math.max(pl.maxEnergy, pl.energy);
    return (
      <div class={`hero ${p === g.active && g.winner === null ? 'active' : ''}`}>
        <button class={`hero-face ${targets.has(ref) ? `target ${pd ? pd.intent : 'harm'}` : ''} ${m.fx.attack?.includes(ref) ? 'clash' : ''}`} onClick={() => tap(ref)} tabIndex={targets.has(ref) ? 0 : -1}
          aria-label={`${g.names[p]}, ${pl.hp} health`}>
          <span class="hero-hp">{Math.max(0, pl.hp)}</span>
          <span class="hero-name">{g.names[p]}</span>
          {hit !== undefined && <span key={m.fx.key} class={`float ${hit < 0 ? 'hurt' : 'healed'}`}>{hit > 0 ? `+${hit}` : hit}</span>}
        </button>
        <span class="energy" title={`${pl.energy} energy, ${pl.maxEnergy} per turn`} aria-label={`${pl.energy} of ${pl.maxEnergy} energy`}>
          <b>{pl.energy}</b>
          <span class="pips">{Array.from({ length: max }, (_, k) => <i key={k} class={k < pl.energy ? 'on' : ''} />)}</span>
          {pl.stored > 0 && <small>+{pl.stored} next</small>}
        </span>
        <span class="counts">
          {p !== me && !open && <span title="Cards in hand">Hand {pl.hand.length}</span>}
          <button class="quiet" onClick={() => setPile({ p, zone: 'deck' })} disabled={p !== me && !open}>Deck {pl.deck.length}</button>
          <button class={`quiet ${p === me && echoes.length ? 'lit' : ''}`} onClick={() => setPile({ p, zone: 'gy' })}>Graveyard {pl.gy.length}</button>
        </span>
      </div>
    );
  };

  const look = peek && g.i(peek) ? peek : sel;
  const lx = look && g.i(look) ? g.i(look) : null;
  const secret = lx && !open && lx.owner !== me && (lx.zone === 'hand' || (lx.zone === 'support' && lx.def.type === 'trap'));
  const field = g.field ? g.i(g.field) : null;
  const left = playable.size + fighters.length + usable.length;

  const say = g.winner !== null ? 'The duel is over.'
    : pd ? pd.prompt
      : !mine ? thinking ?? `${g.names[g.active]} is thinking…`
        : x && fromHand ? why ?? (x.def.type === 'creature' ? (targets.size ? 'Pick a slot, or a Machine to bolt it onto.' : 'Pick a slot. Tap the card again to place it automatically.') : 'Tap the card again to play it.')
          : x && onBoard ? (swap ? 'Pick any slot. The two creatures trade places.' : g.canAttack(sel) ? 'Pick what to attack.' : whyIdle(m, sel))
            : left ? [playable.size && `${playable.size} playable`, fighters.length && `${fighters.length} can attack`, usable.length && `${usable.length} abilit${usable.length > 1 ? 'ies' : 'y'} ready`].filter(Boolean).join(' · ')
              : 'Nothing left to do. End your turn.';

  const handOf = (p: PlayerId) => (
    <div class={`hand ${p === me ? '' : 'far'}`} aria-label={`${g.names[p]}: hand`}>
      {g.players[p].hand.map((r) => {
        const c = g.i(r);
        const cost = g.cost(r);
        const ok = playable.has(r);
        return (
          <button key={r} class={`held ${ok ? 'ready' : ''} ${r === sel ? 'chosen' : ''} ${pd?.options.includes(r) ? 'target help' : ''}`} style={{ '--ink': FAMILY[c.def.arch].ink }}
            onClick={() => tap(r)} onPointerEnter={(e) => e.pointerType === 'mouse' && !sel && setPeek(r)} aria-label={`${c.def.name}, costs ${cost}. ${c.def.text}`}>
            <span class={`cost ${cost < c.def.cost ? 'down' : cost > c.def.cost ? 'up' : ''}`}>{cost}</span>
            <span class="held-name">{c.def.name}</span>
            <span class="held-text"><CardText text={c.def.text} /></span>
            {c.def.type === 'creature' ? <span class="held-stats"><span class="atk">{c.def.atk}</span><span class="hp">{c.def.hp}</span></span> : <span class="held-type">{TYPES[c.def.type].name}</span>}
          </button>
        );
      })}
      {!g.players[p].hand.length && <p class="none">No cards in hand.</p>}
    </div>
  );

  return (
    <div class="play">
      <div class="felt">
        {heroOf(foe)}
        {open && handOf(foe)}
        <div class="side far">
          <Support m={m} p={foe} hidden={!open} cls={tileClass} onTap={tap} onPeek={(q) => !sel && setPeek(q)} />
          <div class="rows">
            {rowOf(foe, 1)}
            {rowOf(foe, 0)}
          </div>
        </div>
        <div class={`mid ${pd ? 'asking' : ''}`}>
          {field ? (
            <button class="field-card" style={{ '--ink': FAMILY[field.def.arch].ink }} onClick={() => setPeek(g.field)} onPointerEnter={(e) => e.pointerType === 'mouse' && !sel && setPeek(g.field)}>
              <Glyph arch={field.def.arch} size={15} /> {field.def.name}
            </button>
          ) : <span class="field-card none">No Field</span>}
          <span class="say" role="status">{say}</span>
          {pd ? (
            <span class="mid-buttons">
              {pd.optional && inPlace && <button onClick={() => act({ t: 'pick', v: 0 })}>{pd.options.length && g.queue[0]?.c.t.length ? 'Done' : 'Skip'}</button>}
              {m.canCancel && <button onClick={() => m.cancel()}>Take back</button>}
            </span>
          ) : (
            <button class={`end ${mine && !left ? 'primary' : ''}`} onClick={end} disabled={!mine} title="Keyboard: E">End turn</button>
          )}
        </div>
        <div class="side near">
          <Support m={m} p={me} hidden={false} cls={tileClass} onTap={tap} onPeek={(q) => !sel && setPeek(q)} />
          <div class="rows">
            {rowOf(me, 0)}
            {rowOf(me, 1)}
          </div>
        </div>
        {heroOf(me)}
        {echoes.length > 0 && (
          <div class="echoes">
            <span>From your graveyard:</span>
            {echoes.map((r) => (
              <button key={r} class={r === sel ? 'chosen' : ''} onClick={() => tap(r)}>{g.i(r).def.name} ({g.cost(r)})</button>
            ))}
          </div>
        )}
        <div class={`inspect ${lx ? '' : 'blank'}`}>
          {lx && secret && <p>A face-down card. It could be any Trap.</p>}
          {lx && !secret && (
            <>
              <div class="inspect-line" style={{ '--ink': FAMILY[lx.def.arch].ink }}>
                <b>{lx.def.name}</b> <span>{typeLine(lx.def)}</span>
                <p><CardText text={lx.def.text} /></p>
              </div>
              {buttons()}
            </>
          )}
          {!lx && coach && mine && <p class="coach">Tap a card to read it. Tap it again, or a glowing slot, to play it.</p>}
        </div>
        {handOf(me)}
      </div>

      <aside class="rail">
        {tools}
        <div class="rail-card">
          {lx && !secret ? (
            <>
              <Face d={lx.def} cost={['hand', 'gy'].includes(lx.zone) ? g.cost(look) : lx.def.cost} atk={g.atk(look)} hp={lx.zone === 'board' ? g.hp(look) : lx.def.hp} />
              <div class="rail-notes">
                {status(g, look).length > 0 && <p class="now">{status(g, look).join(' · ')}</p>}
                {lx.grants.map((d, k) => <p key={k}><b>{d.name}:</b> {d.text}</p>)}
                <Glossary d={lx.def} kws={g.kws(look) | lx.def.kw} />
              </div>
            </>
          ) : <p class="rail-hint">{secret ? 'A face-down card. It could be any Trap.' : 'Point at any card to read it here.'}</p>}
        </div>
        <Log m={m} me={open ? null : me} onPeek={setPeek} />
        <button class="log-open" onClick={() => setShowLog(true)}>Battle log</button>
      </aside>

      {m.fx.spot > 0 && <div class="spot" key={m.fx.key} aria-hidden="true"><Face d={g.i(m.fx.spot).def} /></div>}
      {pile && (
        <Dialog wide title={`${g.names[pile.p]}: ${pile.zone === 'gy' ? 'graveyard' : pile.zone === 'deck' ? 'cards left in the deck' : 'banished'}`} onClose={() => setPile(null)}>
          {pile.zone === 'deck' && <p class="soft">Sorted by cost, not in drawing order.</p>}
          <Pile m={m} list={pile.zone === 'deck' ? g.players[pile.p].deck.slice().sort((a, b) => g.i(a).def.cost - g.i(b).def.cost || g.i(a).def.name.localeCompare(g.i(b).def.name)) : g.players[pile.p][pile.zone].slice().reverse()}
            onPick={(r) => {
              if (playable.has(r)) {
                setPile(null);
                setSel(r);
                setPeek(r);
              }
            }} lit={playable} />
          {pile.zone === 'gy' && g.players[pile.p].banished.length > 0 && <button onClick={() => setPile({ p: pile.p, zone: 'banished' })}>Show {g.players[pile.p].banished.length} banished</button>}
        </Dialog>
      )}
      {showLog && <Dialog title="Battle log" onClose={() => setShowLog(false)}><Log m={m} me={open ? null : me} onPeek={() => {}} full /></Dialog>}
      {pd && !inPlace && <Choice m={m} act={act} />}
    </div>
  );

  function buttons() {
    if (!mine || pd || !x || look !== sel) return null;
    const ab = g.ability(sel);
    return (
      <div class="inspect-buttons">
        {fromHand && <button class="primary" disabled={!!why} onClick={() => act({ t: 'play', i: sel })}>{x.def.type === 'trap' ? 'Set face-down' : 'Play'} ({g.cost(sel)})</button>}
        {ab && ['board', 'support'].includes(x.zone) && x.ctrl === me && <button class="primary" disabled={!g.canUse(sel)} onClick={() => act({ t: 'use', i: sel })}>{ab.label} ({ab.cost})</button>}
        {onBoard && g.movesLeft(me) > 0 && <button class={swap ? 'chosen' : ''} onClick={() => setSwap(!swap)}>Move</button>}
      </div>
    );
  }
}

function whyIdle(m: Match, r: Ref): string {
  const g = m.g;
  const x = g.i(r);
  if (x.frozen) return 'Frozen. It can\'t attack this turn.';
  if (x.since >= g.turn) return 'It arrived this turn and can attack next turn.';
  if (x.attacks) return 'It has already attacked.';
  if (g.atk(r) <= 0) return 'It has no Attack.';
  if (x.slot >= 3 && !g.has(r, KW.reach)) return 'Backline creatures need Reach to attack. You can move it forward.';
  return 'It can\'t attack right now.';
}

function Pile({ m, list, onPick, lit }: { m: Match; list: Ref[]; onPick?: (r: Ref) => void; lit?: Set<Ref> }) {
  if (!list.length) return <p class="soft">Empty.</p>;
  return (
    <div class="pile">
      {list.map((r) => (
        <button key={r} class={`pick ${lit?.has(r) ? 'lit' : ''}`} onClick={() => onPick?.(r)}><Face d={m.g.i(r).def} cost={m.g.cost(r)} /></button>
      ))}
    </div>
  );
}

/** Choices among cards that are not on the table: decks, hands, graveyards, modes. */
function Choice({ m, act }: { m: Match; act: (a: Action) => void }) {
  const g = m.g;
  const pd = g.pending!;
  const from = pd.kind === 'cards' && pd.options.length ? { hand: 'your hand', deck: 'your deck', gy: 'the graveyard' }[g.i(pd.options[0]).zone as 'hand'] : '';
  return (
    <Dialog wide={pd.kind !== 'modes'} title={pd.prompt}>
      {from && <p class="soft">From {from}.</p>}
      {pd.kind === 'modes' ? (
        <div class="modes">{pd.options.map((v) => <button key={v} onClick={() => act({ t: 'pick', v })}>{pd.labels[v]}</button>)}</div>
      ) : (
        <div class="pile">
          {pd.options.map((v) => {
            const r = pd.kind === 'cards' ? g.i(v) : null;
            if (pd.kind === 'cards' && isHero(v)) return <button key={v} onClick={() => act({ t: 'pick', v })}>{g.name(v)}</button>;
            const d = r ? r.def : card(pd.labels[v]);
            return <button key={v} class="pick lit" onClick={() => act({ t: 'pick', v })}><Face d={d} cost={r && r.zone !== 'board' && r.zone !== 'support' ? g.cost(v) : d.cost} /></button>;
          })}
        </div>
      )}
      <div class="dialog-end">
        {pd.optional && <button onClick={() => act({ t: 'pick', v: 0 })}>{g.queue[0]?.c.t.length ? 'Done' : 'Choose nothing'}</button>}
        {m.canCancel && <button onClick={() => m.cancel()}>Take back</button>}
      </div>
    </Dialog>
  );
}

function Log({ m, me, full, onPeek }: { m: Match; me: PlayerId | null; full?: boolean; onPeek: (r: Ref) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [all, setAll] = useState(true);
  const list = m.logs.filter((e) => (me === null || e.secret !== me) && (all || ['turn', 'play', 'attack', 'trap', 'win'].includes(e.kind)));
  useEffect(() => {
    const b = box.current;
    if (b) b.scrollTop = b.scrollHeight;
  }, [list.length]);
  const shown = full ? list : list.slice(-120);
  return (
    <div class={`log ${full ? 'full' : ''}`}>
      <div class="log-top">
        <b>Battle log</b>
        <label><input type="checkbox" checked={all} onChange={() => setAll(!all)} /> Every effect</label>
      </div>
      <div class="log-list" ref={box}>
        {shown.map((e: LogEntry, k) => (
          <p key={list.length - shown.length + k} class={`l-${e.kind}`} onPointerEnter={() => e.src && e.src > 0 && canName(m, e, me) && onPeek(e.src)}>{speak(e.text, m.g.names)}</p>
        ))}
      </div>
    </div>
  );
}
/** Face-down cards stay face-down when their log line is hovered. */
const canName = (m: Match, e: LogEntry, me: PlayerId | null) => {
  const x = m.g.i(e.src!);
  return me === null || x.owner === me || !((x.zone === 'support' && x.def.type === 'trap') || x.zone === 'hand' || x.zone === 'deck');
};

export function Mulligan({ m, seat }: { m: Match; seat: PlayerId }) {
  const g = m.g;
  const [out, setOut] = useState<Ref[]>([]);
  return (
    <Dialog wide title="Your opening hand">
      <p class="soft">{g.first === seat ? 'You go first, and skip your first draw.' : 'You go second, with one more card and one extra energy on your first turn.'} Tap the cards you want to replace.</p>
      <div class="pile">
        {g.players[seat].hand.map((r) => (
          <button key={r} class={`pick ${out.includes(r) ? 'out' : ''}`} aria-pressed={out.includes(r)} onClick={() => setOut(out.includes(r) ? out.filter((q) => q !== r) : [...out, r])}>
            <Face d={g.i(r).def} />
            {out.includes(r) && <span class="stamp">Replace</span>}
          </button>
        ))}
      </div>
      <div class="dialog-end"><button class="primary" onClick={() => m.act({ t: 'mulligan', ids: out })}>{out.length ? `Replace ${out.length} and start` : 'Keep this hand'}</button></div>
    </Dialog>
  );
}
