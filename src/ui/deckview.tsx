import { size } from '../decks/deck';
import { card } from '../engine/registry';
import type { CardType } from '../engine/types';
import { FAMILY, TYPES } from './theme';

/** Family colours of a deck as one thin bar: a deck's fingerprint in every list. */
export function Stripe({ cards }: { cards: Record<string, number> }) {
  const n = new Map<string, number>();
  for (const [id, k] of Object.entries(cards)) n.set(card(id).arch, (n.get(card(id).arch) ?? 0) + k);
  const parts = [...n].sort((a, b) => b[1] - a[1]);
  return <span class="stripe" aria-hidden="true">{parts.map(([a, k]) => <i key={a} style={{ flexGrow: k, background: FAMILY[a as 'dragon'].ink }} />)}</span>;
}

export function Curve({ cards }: { cards: Record<string, number> }) {
  const n = Array(9).fill(0) as number[];
  for (const [id, k] of Object.entries(cards)) n[Math.min(8, card(id).cost)] += k;
  const top = Math.max(6, ...n);
  return (
    <div class="curve" role="img" aria-label={`Energy curve: ${n.map((v, k) => `${v} at cost ${k}${k === 8 ? ' or more' : ''}`).join(', ')}`}>
      {n.map((v, k) => (
        <span key={k} class="curve-col">
          <small>{v || ''}</small>
          <i style={{ height: `${(v / top) * 64}px` }} />
          <b>{k === 8 ? '8+' : k}</b>
        </span>
      ))}
    </div>
  );
}

export function TypeSplit({ cards }: { cards: Record<string, number> }) {
  const n = new Map<CardType, number>();
  for (const [id, k] of Object.entries(cards)) n.set(card(id).type, (n.get(card(id).type) ?? 0) + k);
  const total = Math.max(1, size(cards));
  return (
    <div class="split">
      {(Object.keys(TYPES) as CardType[]).map((t) => (
        <div key={t} class="split-row">
          <span>{TYPES[t].plural}</span>
          <span class="bar"><i style={{ width: `${(100 * (n.get(t) ?? 0)) / total}%` }} /></span>
          <b>{n.get(t) ?? 0}</b>
        </div>
      ))}
    </div>
  );
}
