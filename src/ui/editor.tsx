import { useMemo, useState } from 'preact/hooks';
import { maxCopies, parseDeck, problems, size, toJson, toText } from '../decks/deck';
import { openings, sampleOpening } from '../decks/odds';
import { PREMADE } from '../decks/premade';
import { complete, suggestions, themes } from '../decks/synergy';
import { card, collectible } from '../engine/registry';
import { Rng } from '../engine/rng';
import { KW, type Archetype, type CardDef, type CardType, type Keyword, type Role } from '../engine/types';
import { addDeck, changeCard, findDeck, patchDeck, removeDeck, renameDeck, saved, set, setPrefs, useStore } from '../store/store';
import { go } from './app';
import { Face, Glyph } from './card';
import { Curve, Stripe, TypeSplit } from './deckview';
import { Counter, Explorer } from './explorer';
import { startDuel } from './play';
import { Dialog } from './table';
import { FAMILIES, FAMILY, KEYWORDS, ROLES, TYPES, roleName } from './theme';

interface Filters {
  text: string;
  costs: number[];
  family: Archetype | '';
  type: CardType | '';
  kw: Keyword | '';
  role: Role | '';
  only: '' | 'in' | 'unused' | 'legend';
  sort: 'cost' | 'name' | 'family';
}
const NONE: Filters = { text: '', costs: [], family: '', type: '', kw: '', role: '', only: '', sort: 'cost' };
// Kept outside the component so that a duel in between doesn't reset the search.
let kept: Filters = NONE;

/** Card texts name keywords they grant, so a keyword filter looks at both. */
const haystack = new Map<string, string>();
function search(d: CardDef): string {
  let s = haystack.get(d.id);
  if (!s) haystack.set(d.id, (s = [d.name, d.text, d.tribes.join(' '), d.sub ?? '', TYPES[d.type].name, FAMILY[d.arch].name, d.roles.map(roleName).join(' '), d.legendary ? 'legendary' : ''].join(' ').toLowerCase()));
  return s;
}

function useFiltered(f: Filters, cards: Record<string, number>, used: Set<string>): CardDef[] {
  return useMemo(() => {
    const words = f.text.toLowerCase().split(/\s+/).filter(Boolean);
    const list = collectible().filter((d) =>
      words.every((w) => search(d).includes(w))
      && (!f.costs.length || f.costs.includes(Math.min(8, d.cost)))
      && (!f.family || d.arch === f.family || d.also.includes(f.family))
      && (!f.type || d.type === f.type)
      && (!f.kw || (d.kw & KW[f.kw]) !== 0 || new RegExp(`\\b${KEYWORDS[f.kw].name}\\b`).test(d.text))
      && (!f.role || d.roles.includes(f.role))
      && (f.only !== 'in' || cards[d.id]) && (f.only !== 'unused' || !used.has(d.id)) && (f.only !== 'legend' || d.legendary));
    const own = (d: CardDef) => (f.family && d.arch !== f.family ? 1 : 0);
    return list.sort((a, b) => own(a) - own(b)
      || (f.sort === 'name' ? 0 : f.sort === 'family' ? FAMILIES.indexOf(a.arch) - FAMILIES.indexOf(b.arch) || a.cost - b.cost : a.cost - b.cost) || a.name.localeCompare(b.name));
  }, [f, f.only === 'in' ? cards : null, f.only === 'unused' ? used.size : 0]);
}

export function EditorPage() {
  const s = useStore();
  const deck = findDeck(s.current);
  const [f, setF] = useState<Filters>(kept);
  const [open, setOpen] = useState('');
  const [sheet, setSheet] = useState(false);
  const [ideas, setIdeas] = useState(false);
  const used = useMemo(() => new Set(s.decks.flatMap((d) => Object.keys(d.cards))), [s.decks]);
  const list = useFiltered(f, deck.cards, used);
  const put = (p: Partial<Filters>) => setF((kept = { ...f, ...p }));
  const dirty = f.text || f.costs.length || f.family || f.type || f.kw || f.role || f.only;
  const n = size(deck.cards);

  return (
    <main class={`editor ${sheet ? 'show-deck' : ''}`}>
      <section class="browser" aria-label="Card collection">
        <div class="filters">
          <input id="card-search" type="search" placeholder="Search names, effects, roles" aria-label="Search cards" value={f.text} onInput={(e) => put({ text: e.currentTarget.value })} />
          <div class="chips" role="group" aria-label="Energy cost">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((c) => (
              <button key={c} class={`round ${f.costs.includes(c) ? 'on' : ''}`} aria-pressed={f.costs.includes(c)} onClick={() => put({ costs: f.costs.includes(c) ? f.costs.filter((x) => x !== c) : [...f.costs, c] })}>{c === 8 ? '8+' : c}</button>
            ))}
          </div>
          <div class="chips families" role="group" aria-label="Family">
            {FAMILIES.map((a) => (
              <button key={a} class={f.family === a ? 'on' : ''} style={{ '--ink': FAMILY[a].ink }} aria-pressed={f.family === a} onClick={() => put({ family: f.family === a ? '' : a })}><Glyph arch={a} size={16} /> {FAMILY[a].name}</button>
            ))}
          </div>
          <div class="selects">
            <select id="f-type" aria-label="Card type" value={f.type} onChange={(e) => put({ type: e.currentTarget.value as CardType })}>
              <option value="">Any type</option>
              {(Object.keys(TYPES) as CardType[]).map((t) => <option key={t} value={t}>{TYPES[t].plural}</option>)}
            </select>
            <select id="f-role" aria-label="Strategic function" value={f.role} onChange={(e) => put({ role: e.currentTarget.value as Role })}>
              <option value="">Any function</option>
              {ROLES.map((r) => <option key={r} value={r}>{roleName(r)}</option>)}
            </select>
            <select id="f-kw" aria-label="Keyword" value={f.kw} onChange={(e) => put({ kw: e.currentTarget.value as Keyword })}>
              <option value="">Any keyword</option>
              {(Object.keys(KEYWORDS) as Keyword[]).map((k) => <option key={k} value={k}>{KEYWORDS[k].name}</option>)}
            </select>
            <select id="f-only" aria-label="Show" value={f.only} onChange={(e) => put({ only: e.currentTarget.value as Filters['only'] })}>
              <option value="">All cards</option>
              <option value="in">In this deck</option>
              <option value="unused">Never used in my decks</option>
              <option value="legend">Legendary</option>
            </select>
            <select id="f-sort" aria-label="Sort by" value={f.sort} onChange={(e) => put({ sort: e.currentTarget.value as Filters['sort'] })}>
              <option value="cost">Sort by cost</option>
              <option value="family">Sort by family</option>
              <option value="name">Sort by name</option>
            </select>
          </div>
          <p class="soft filter-line">
            {list.length} card{list.length === 1 ? '' : 's'}{f.family ? `. ${FAMILY[f.family].pitch}` : ''}
            {dirty && <button class="quiet" onClick={() => put(NONE)}>Clear filters</button>}
          </p>
        </div>
        <div class="grid">
          {list.map((d) => {
            const have = deck.cards[d.id] ?? 0;
            return (
              <div key={d.id} class={`cell ${have ? 'in' : ''}`}>
                <button class="cell-card" onClick={() => setOpen(d.id)} aria-label={`${d.name}: details and partners`}><Face d={d} /></button>
                <Counter id={d.id} deckId={deck.id} />
              </div>
            );
          })}
          {!list.length && <p class="soft">Nothing matches all of these filters.</p>}
        </div>
      </section>
      <DeckPanel onCard={setOpen} onIdeas={() => setIdeas(true)} />
      <button class="deck-bar" onClick={() => setSheet(!sheet)}>
        <Stripe cards={deck.cards} />
        <b>{sheet ? 'Back to the cards' : deck.name}</b>
        <span class={n === 30 ? 'ok' : ''}>{n}/30</span>
      </button>
      {open && <Explorer key={open} id={open} deckId={deck.id} onClose={() => setOpen('')} />}
      {ideas && <Sparks onClose={() => setIdeas(false)} onOpen={setOpen} />}
    </main>
  );
}

function DeckPanel({ onCard, onIdeas }: { onCard: (id: string) => void; onIdeas: () => void }) {
  const s = useStore();
  const deck = findDeck(s.current);
  const [tab, setTab] = useState<'cards' | 'numbers' | 'ideas'>('cards');
  const [share, setShare] = useState(false);
  const [sure, setSure] = useState(false);
  const wrong = problems(deck.cards);
  const n = size(deck.cards);
  const rows = Object.entries(deck.cards).map(([id, k]) => ({ d: card(id), k })).sort((a, b) => a.d.cost - b.d.cost || a.d.name.localeCompare(b.d.name));
  const r = s.record[deck.id];
  return (
    <section class="deck" aria-label="Current deck">
      <div class="deck-head">
        <label class="field" for="deck-pick"><span>Deck</span>
          <select id="deck-pick" value={deck.id} onChange={(e) => { setSure(false); set({ current: e.currentTarget.value }); }}>
            {s.decks.map((d) => <option key={d.id} value={d.id}>{d.name} ({size(d.cards)}/30)</option>)}
          </select>
        </label>
        <div class="deck-actions">
          <button onClick={() => addDeck('New deck', {})}>New</button>
          <button onClick={() => addDeck(`${deck.name} copy`, deck.cards)}>Duplicate</button>
          <button onClick={() => setShare(true)}>Import or export</button>
          {sure ? <><button class="danger" onClick={() => { removeDeck(deck.id); setSure(false); }}>Delete for good</button><button onClick={() => setSure(false)}>Keep</button></>
            : <button onClick={() => setSure(true)}>Delete</button>}
        </div>
        <label class="field" for="deck-name"><span>Name</span>
          <input id="deck-name" key={deck.id} defaultValue={deck.name} maxLength={60} onChange={(e) => { renameDeck(deck.id, e.currentTarget.value); }} />
        </label>
      </div>
      <div class="deck-state">
        <b class={n === 30 && !wrong.length ? 'ok' : 'bad'}>{n}/30</b>
        <span>{wrong.length ? wrong.join(' ') : r ? `Ready. ${r.wins} won, ${r.losses} lost.` : 'Ready to duel.'}</span>
        <button class="primary" disabled={wrong.length > 0} onClick={() => { setPrefs({ playDeck: deck.id }); startDuel(deck.id, 'random'); }}>Battle</button>
      </div>
      <div class="deck-state second">
        <button disabled={wrong.length > 0} onClick={() => { setPrefs({ playDeck: deck.id }); go('play'); }}>Choose opponent</button>
        <button disabled={wrong.length > 0} onClick={() => { setPrefs({ testDeck: deck.id }); go('test'); }}>Test it</button>
        <button onClick={onIdeas}>Start from an idea</button>
      </div>
      {!saved && <p class="note bad">This browser blocks storage, so decks disappear when you close the page. Export the ones you like.</p>}
      <div class="tabs" role="tablist">
        {([['cards', 'Cards'], ['numbers', 'Numbers'], ['ideas', 'Ideas']] as const).map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} class={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>)}
      </div>
      {tab === 'cards' && (
        <>
          <Curve cards={deck.cards} />
          {rows.length ? (
            <ul class="list">
              {rows.map(({ d, k }) => (
                <li key={d.id} style={{ '--ink': FAMILY[d.arch].ink }}>
                  <button class="list-main" onClick={() => onCard(d.id)}><span class="cost">{d.cost}</span><span class="list-name">{d.name}</span>{d.legendary && <span class="star">Legendary</span>}</button>
                  <button class="step" onClick={() => changeCard(deck.id, d.id, -1, 3)} aria-label={`Remove one ${d.name}`}>−</button>
                  <b>{k}</b>
                  <button class="step" disabled={k >= maxCopies(d)} onClick={() => changeCard(deck.id, d.id, 1, maxCopies(d))} aria-label={`Add one ${d.name}`}>+</button>
                </li>
              ))}
            </ul>
          ) : <p class="soft">An empty deck. Add cards with +, or let an idea choose the first one for you.</p>}
        </>
      )}
      {tab === 'numbers' && <Numbers cards={deck.cards} />}
      {tab === 'ideas' && <Ideas deckId={deck.id} onCard={onCard} />}
      {share && <Share deckId={deck.id} onClose={() => setShare(false)} />}
    </section>
  );
}

const pct = (v: number) => `${Math.round(v * 100)}%`;
function Numbers({ cards }: { cards: Record<string, number> }) {
  const [seed, setSeed] = useState(1);
  const n = size(cards);
  const odds = useMemo(() => (n >= 12 ? openings(cards) : null), [cards]);
  const hand = useMemo(() => (n >= 12 ? sampleOpening(cards, new Rng(seed * 7919), seed % 2 === 0) : null), [cards, seed]);
  return (
    <div class="numbers">
      <h3>Energy curve</h3>
      <Curve cards={cards} />
      <h3>Card types</h3>
      <TypeSplit cards={cards} />
      {hand && odds ? (
        <>
          <h3>Sample hand</h3>
          <ol class="sample">
            {hand.hand.map((id, k) => <li key={k} style={{ '--ink': FAMILY[card(id).arch].ink }}><span class="cost">{card(id).cost}</span>{card(id).name}</li>)}
          </ol>
          <p class="soft">Then you draw {hand.next.map((id) => card(id).name).join(', ')}.</p>
          <button onClick={() => setSeed(seed + 1)}>Deal another</button>
          <h3>Opening consistency</h3>
          <p class="soft">From {odds.runs.toLocaleString('en')} practice openings with a sensible mulligan. Card draw is ignored, so real duels run a little better.</p>
          <div class="split">
            {odds.turn.map((v, k) => <div key={k} class="split-row"><span>Play on turn {k + 1}</span><span class="bar"><i style={{ width: pct(v) }} /></span><b>{pct(v)}</b></div>)}
          </div>
          <ul class="facts">
            <li><b>{pct(odds.spent)}</b> of your energy is used over the first five turns.</li>
            <li><b>{pct(odds.slow)}</b> of openings do nothing before turn 3.</li>
            <li><b>{pct(odds.heavy)}</b> start with three or more cards that cost 6 or more.</li>
          </ul>
          <h3>Drawn by turn 4</h3>
          <div class="split">
            {odds.jobs.map((j) => <div key={j.name} class="split-row"><span>{j.name}</span><span class="bar"><i style={{ width: pct(j.p) }} /></span><b>{pct(j.p)}</b></div>)}
          </div>
        </>
      ) : <p class="soft">Sample hands and consistency appear once the deck has 12 cards.</p>}
    </div>
  );
}

function Ideas({ deckId, onCard }: { deckId: string; onCard: (id: string) => void }) {
  const deck = findDeck(deckId);
  const [before, setBefore] = useState<Record<string, number> | null>(null);
  const what = useMemo(() => themes(deck.cards).slice(0, 5), [deck.cards]);
  const list = useMemo(() => suggestions(deck.cards, 10), [deck.cards]);
  const n = size(deck.cards);
  if (!n) return <p class="soft">Add a card or two first. Suggestions grow from what is already in the deck.</p>;
  return (
    <div class="numbers">
      {what.length > 0 && (
        <>
          <h3>What it's trying to do</h3>
          <ul class="facts">
            {what.map((t) => (
              <li key={t.link.key}><b>{t.link.label}.</b> {t.wants} card{t.wants === 1 ? ' wants' : 's want'} it, {t.gives} provide{t.gives === 1 ? 's' : ''} it{t.gives < t.wants ? '. A few more would help.' : '.'}</li>
            ))}
          </ul>
        </>
      )}
      {n < 30 && <button onClick={() => { setBefore(deck.cards); patchDeck(deckId, { cards: complete(deck.cards, Date.now() & 0xffff) }); }}>Fill up to 30 for me</button>}
      {before && n === 30 && <button onClick={() => { patchDeck(deckId, { cards: before }); setBefore(null); }}>Undo the filling</button>}
      <h3>Cards that would fit</h3>
      <div class="partners">
        {list.map((p) => (
          <div key={p.d.id} class="partner" style={{ '--ink': FAMILY[p.d.arch].ink }}>
            <button class="partner-main" onClick={() => onCard(p.d.id)}><b><span class="cost">{p.d.cost}</span> {p.d.name}</b><span>{p.reasons[0]}</span></button>
            <Counter id={p.d.id} deckId={deckId} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Three build-around cards with a pitch each: the quickest way from "no idea" to "I have to try that". */
function Sparks({ onClose, onOpen }: { onClose: () => void; onOpen: (id: string) => void }) {
  const [seed, setSeed] = useState(() => Date.now() & 0xffffff);
  const three = useMemo(() => {
    const rng = new Rng(seed);
    const pool = rng.shuffle(collectible().filter((d) => d.roles.includes('build-around')));
    const out: CardDef[] = [];
    for (const d of pool) if (out.length < 3 && !out.some((o) => o.arch === d.arch)) out.push(d);
    return out;
  }, [seed]);
  const begin = (d: CardDef, fill: boolean) => {
    const start = { [d.id]: maxCopies(d) };
    addDeck(d.name, fill ? complete(start, seed) : start);
    onClose();
    if (!fill) onOpen(d.id);
  };
  return (
    <Dialog wide title="Start from an idea" onClose={onClose}>
      <p class="soft">Each of these could carry a deck. Take one and build around it, or let the workshop draft a first version for you to improve.</p>
      <div class="pile">
        {three.map((d) => (
          <div key={d.id} class="idea">
            <Face d={d} />
            <p>{d.use}</p>
            <button class="primary" onClick={() => begin(d, false)}>Build around it</button>
            <button onClick={() => begin(d, true)}>Draft a full deck</button>
          </div>
        ))}
      </div>
      <div class="dialog-end"><button onClick={() => setSeed(seed + 101)}>Three others</button></div>
    </Dialog>
  );
}

function Share({ deckId, onClose }: { deckId: string; onClose: () => void }) {
  const deck = findDeck(deckId);
  const [json, setJson] = useState(false);
  const [text, setText] = useState('');
  const [said, setSaid] = useState('');
  const [bad, setBad] = useState<string[]>([]);
  const out = json ? toJson(deck) : toText(deck);
  const copyOut = async () => {
    try {
      await navigator.clipboard.writeText(out);
      setSaid('Copied.');
    } catch {
      (document.getElementById('share-out') as HTMLTextAreaElement | null)?.select();
      setSaid('Copying is blocked here. The text is selected, so you can copy it yourself.');
    }
  };
  const take = () => {
    const r = parseDeck(text);
    if (r.errors.length && !Object.keys(r.cards).length) return setBad(r.errors);
    addDeck(r.name, r.cards);
    if (r.errors.length) return setBad([`Imported what was readable as "${r.name}".`, ...r.errors]);
    onClose();
  };
  return (
    <Dialog wide title="Import or export" onClose={onClose}>
      <div class="share">
        <div>
          <h3>Export {deck.name}</h3>
          <div class="chips"><button class={json ? '' : 'on'} onClick={() => setJson(false)}>Text</button><button class={json ? 'on' : ''} onClick={() => setJson(true)}>JSON</button></div>
          <textarea id="share-out" aria-label="Exported deck" readOnly rows={12} value={out} />
          <button class="primary" onClick={copyOut}>Copy</button> <span class="soft" role="status">{said}</span>
        </div>
        <div>
          <h3>Import a deck</h3>
          <textarea id="share-in" aria-label="Deck to import" rows={12} placeholder={'# My deck\n3x Clutch Egg\n1x The Shapeless'} value={text} onInput={(e) => { setText(e.currentTarget.value); setBad([]); }} />
          <button class="primary" disabled={!text.trim()} onClick={take}>Import as a new deck</button>
          {bad.length > 0 && <ul class="note bad">{bad.slice(0, 8).map((b) => <li key={b}>{b}</li>)}</ul>}
          <h3>Or copy a ready-made deck</h3>
          <select id="share-pre" aria-label="Ready-made deck" value="" onChange={(e) => { const d = PREMADE.find((x) => x.id === e.currentTarget.value); if (d) { addDeck(d.name, d.cards); onClose(); } }}>
            <option value="">Choose…</option>
            {PREMADE.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
      </div>
    </Dialog>
  );
}
