import { useState } from 'preact/hooks';
import { maxCopies } from '../decks/deck';
import { chance } from '../decks/odds';
import { partners, themesOf } from '../decks/synergy';
import { card } from '../engine/registry';
import { changeCard, findDeck, useStore } from '../store/store';
import { Face, Glossary, roles } from './card';
import { Dialog } from './table';
import { FAMILY } from './theme';

export function Counter({ id, deckId }: { id: string; deckId: string }) {
  useStore();
  const d = card(id);
  const n = findDeck(deckId).cards[id] ?? 0;
  const max = maxCopies(d);
  return (
    <span class="counter">
      <button onClick={() => changeCard(deckId, id, -1, max)} disabled={!n} aria-label={`Remove one ${d.name}`}>−</button>
      <b class={n ? 'has' : ''}>{n}<small>/{max}</small></b>
      <button onClick={() => changeCard(deckId, id, 1, max)} disabled={n >= max} aria-label={`Add one ${d.name}`}>+</button>
    </span>
  );
}

/** Synergy explorer. Every partner opens its own page, so curiosity is one tap away. */
export function Explorer({ id, deckId, onClose }: { id: string; deckId: string; onClose: () => void }) {
  const [trail, setTrail] = useState([id]);
  const [all, setAll] = useState(false);
  const d = card(trail[trail.length - 1]);
  const list = partners(d, all ? 30 : 9);
  const t = themesOf(d);
  const n = findDeck(deckId).cards[d.id] ?? 0;
  const visit = (next: string) => {
    setAll(false);
    setTrail([...trail, next]);
    document.querySelector('.dialog')?.scrollTo(0, 0);
  };
  return (
    <Dialog wide title={d.name} onClose={onClose}>
      {trail.length > 1 && <button class="quiet" onClick={() => setTrail(trail.slice(0, -1))}>Back to {card(trail[trail.length - 2]).name}</button>}
      <div class="explore">
        <div class="explore-card">
          <Face d={d} />
          <Counter id={d.id} deckId={deckId} />
          {n > 0 && <p class="soft">With {n} in 30 cards, you hold one by turn 5 in {Math.round(100 * chance(n, 10))}% of duels.</p>}
        </div>
        <div>
          <h3>Why play it</h3>
          <p>{d.use}</p>
          <h3>What to watch for</h3>
          <p>{d.risk}</p>
          <p class="soft">{FAMILY[d.arch].name}{d.also.length ? `, also at home with ${d.also.map((a) => FAMILY[a].name).join(', ')}` : ''}. {roles(d)}.</p>
          {(t.gives.length > 0 || t.wants.length > 0) && (
            <p class="soft">
              {t.gives.length > 0 && <>Provides: {t.gives.map((l) => l.label.toLowerCase()).join(', ')}. </>}
              {t.wants.length > 0 && <>Looks for: {t.wants.map((l) => l.label.toLowerCase()).join(', ')}.</>}
            </p>
          )}
          <Glossary d={d} />
        </div>
      </div>
      <h3>Works with</h3>
      {list.length ? (
        <div class="partners">
          {list.map((p) => (
            <div key={p.d.id} class="partner" style={{ '--ink': FAMILY[p.d.arch].ink }}>
              <button class="partner-main" onClick={() => visit(p.d.id)}>
                <b><span class="cost">{p.d.cost}</span> {p.d.name}</b>
                <span>{p.reasons[0]}</span>
              </button>
              <Counter id={p.d.id} deckId={deckId} />
            </div>
          ))}
        </div>
      ) : <p class="soft">A staple rather than a combo piece: it fits almost any deck.</p>}
      {!all && list.length === 9 && <button onClick={() => setAll(true)}>Show more partners</button>}
    </Dialog>
  );
}
