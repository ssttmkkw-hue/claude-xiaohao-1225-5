import type { ComponentChildren } from 'preact';
import { memo } from 'preact/compat';
import type { Game } from '../engine/game';
import { KW, type CardDef, type Ref } from '../engine/types';
import { FAMILY, KEYWORDS, TERMS, TYPES, keywordList, roleName } from './theme';

const hash = (s: string) => {
  let h = 2166136261;
  for (let k = 0; k < s.length; k++) h = Math.imul(h ^ s.charCodeAt(k), 16777619);
  return h >>> 0;
};

export function Glyph({ arch, size = 18 }: { arch: CardDef['arch']; size?: number }) {
  return (
    <svg class="glyph" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d={FAMILY[arch].glyph} fill="currentColor" fill-rule="evenodd" />
    </svg>
  );
}

/** Every card gets its own little print: the family stamp over a few shapes picked by the card's name. */
export const Art = memo(({ d }: { d: CardDef }) => {
  const h = hash(d.id);
  const bit = (n: number, m: number) => (h >>> n) % m;
  const x = 30 + bit(0, 60);
  const r = 22 + bit(5, 26);
  const turn = bit(9, 50) - 25;
  const kind = bit(14, 5);
  const gx = 88 + bit(3, 40);
  return (
    <svg class="art" viewBox="0 0 200 64" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="#fff">
        {kind === 0 && [0, 1, 2].map((k) => <circle key={k} cx={x} cy={52} r={r + k * 18} fill-opacity={0.13} />)}
        {kind === 1 && [0, 1, 2, 3].map((k) => <rect key={k} x={-20 + k * 34 + bit(7, 20)} y={-30} width={15} height={130} fill-opacity={0.12} transform={`rotate(${turn} 100 32)`} />)}
        {kind === 2 && [0, 1, 2].map((k) => <path key={k} d={`M${x - 50 + k * 34} 64l${r}-${40 + k * 9} ${r} ${40 + k * 9}Z`} fill-opacity={0.12 + k * 0.04} />)}
        {kind === 3 && <path d={`M0 ${40 + bit(6, 12)}C40 ${10 + bit(8, 20)} 80 70 130 ${26 + bit(4, 14)}S190 20 200 30V64H0Z`} fill-opacity={0.17} />}
        {kind === 4 && [0, 1, 2, 3, 4, 5].map((k) => <circle key={k} cx={12 + ((h >>> k) % 11) * 11} cy={8 + ((h >>> (k + 6)) % 7) * 8} r={3 + ((h >>> (k + 3)) % 8)} fill-opacity={0.16} />)}
      </g>
      <g transform={`translate(${gx} ${-4 + bit(11, 6)}) rotate(${turn / 2} 32 32) scale(${2.6 + bit(12, 5) / 10})`} fill="#fff" fill-opacity="0.92">
        <path d={FAMILY[d.arch].glyph} fill-rule="evenodd" />
      </g>
    </svg>
  );
});

const BOLD = new RegExp(`(${[
  'Start of (?:your|each) turn', 'End of (?:your|each) turn', 'Arrival and start of (?:your|each) turn', 'Use(?: \\(\\d\\))?(?=:)', 'Evolve \\d', 'Echo \\d', 'Mill \\d',
  'Arrival', 'Last Breath', 'Surge', 'Weather', 'Ritual', 'Seals?(?= |\\.)', 'Freezes?', 'Banish(?:ed)?', 'Transform',
  ...Object.values(KEYWORDS).map((k) => k.name),
].join('|')})`, 'g');
export function CardText({ text }: { text: string }) {
  return <>{text.split(BOLD).map((s, k) => (k % 2 ? <b key={k}>{s}</b> : s))}</>;
}

const KEYWORD_LIST = new RegExp(`^(?:(?:${Object.values(KEYWORDS).map((k) => k.name).join('|')})(?:, |\\. ?|$))+`, 'i');
/** Card text without the leading keywords, which the table already lists. */
export const abilityText = (d: CardDef) => d.text.replace(KEYWORD_LIST, '');

export const typeLine = (d: CardDef) =>
  d.type === 'creature' ? (d.tribes.length > 3 ? 'Every type' : d.tribes.join(' ')) : `${TYPES[d.type].name}${d.sub ? `, ${d.sub}` : ''}`;

interface FaceProps {
  d: CardDef;
  cost?: number;
  atk?: number;
  hp?: number;
  class?: string;
  children?: ComponentChildren;
}
/** The full printed card. */
export const Face = memo(({ d, cost = d.cost, atk = d.atk, hp = d.hp, class: cls = '', children }: FaceProps) => (
  <div class={`face ${d.legendary ? 'legend' : ''} ${cls}`} style={{ '--ink': FAMILY[d.arch].ink }}>
    <div class="face-top">
      <span class={`cost ${cost < d.cost ? 'down' : cost > d.cost ? 'up' : ''}`}>{cost}</span>
      <span class="face-name">{d.name}</span>
    </div>
    <Art d={d} />
    <div class="face-type">
      <span>{typeLine(d)}</span>
      {d.legendary && <span class="star" title="Legendary: one copy per deck">Legendary</span>}
    </div>
    <p class="face-text"><CardText text={d.text} /></p>
    {d.type === 'creature' && (
      <div class="face-stats">
        <span class="atk" title="Attack">{atk}</span>
        <span class="hp" title="Health">{hp}</span>
      </div>
    )}
    {children}
  </div>
));

/** Longer explanation: rules of every term on the card, plus design notes. */
export function Glossary({ d, kws = d.kw }: { d: CardDef; kws?: number }) {
  const words = keywordList(kws).map((k) => [KEYWORDS[k].name, KEYWORDS[k].text] as [string, string]);
  for (const [t, text] of TERMS) {
    const stem = t.replace(/ N$/, '');
    if (!new RegExp(`\\b${stem}`).test(d.text) && !(t === 'Trap' && d.type === 'trap')) continue;
    // "Evolve N" is explained with the number printed on this very card.
    const n = t.endsWith(' N') ? d.text.match(new RegExp(`\\b${stem} (\\d)`))?.[1] : undefined;
    words.push(n ? [t.replace(/N$/, n), text.replace(/\bN\b/g, n)] : [t, text]);
  }
  for (const k of Object.values(KEYWORDS)) if (new RegExp(`\\b${k.name}\\b`).test(d.text) && !words.some(([n]) => n === k.name)) words.push([k.name, k.text]);
  if (!words.length) return null;
  return (
    <dl class="glossary">
      {words.map(([n, t]) => (
        <div key={n}>
          <dt>{n}</dt>
          <dd>{t}</dd>
        </div>
      ))}
    </dl>
  );
}
export const roles = (d: CardDef) => d.roles.map(roleName).join(', ');

/** Everything unusual about a creature in play, in words. */
export function status(g: Game, r: Ref): string[] {
  const x = g.i(r);
  const out: string[] = [];
  if (x.zone !== 'board') return x.counters > 0 ? [`${x.counters} on it`] : [];
  const k = g.kws(r) & ~KW.bolton;
  for (const n of keywordList(k)) out.push(KEYWORDS[n].name);
  if (x.frozen) out.push('Frozen');
  if (x.silenced) out.push('Silenced');
  if (x.grants.length) out.push(x.grants.length === 1 ? `+ ${x.grants[0].name}` : `+ ${x.grants.length} parts`);
  if (x.counters > 0) out.push(x.def.id === 'lady-sixfold' ? `${x.counters} of 4 stars` : `${x.counters} counters`);
  if (x.returnTo >= 0) out.push('Borrowed');
  return out;
}
