import { useEffect, useState } from 'preact/hooks';
import { EditorPage } from './editor';
import { LabPage } from './lab';
import { DuelPage, PlayPage, current } from './play';
import { RulesPage } from './rules';
import { TestPage } from './testing';
import { WatchPage } from './watch';

const PAGES = { decks: ['Decks', EditorPage], play: ['Play', PlayPage], lab: ['Laboratory', LabPage], watch: ['Watch', WatchPage], test: ['Test', TestPage], rules: ['Rules', RulesPage], duel: ['Duel', DuelPage] } as const;
export type Page = keyof typeof PAGES;
const here = (): Page => {
  const h = location.hash.slice(1);
  return h in PAGES ? (h as Page) : 'decks';
};
export const go = (p: Page) => {
  if (here() === p) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = p;
};

export function App() {
  const [page, setPage] = useState<Page>(here);
  const [, bump] = useState(0);
  useEffect(() => {
    const on = () => {
      setPage(here());
      bump((n) => n + 1);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const View = PAGES[page][1];
  const duel = current();
  return (
    <div class={`app on-${page}`}>
      <header class="top">
        <a class="logo" href="#decks">Deckwright</a>
        <nav aria-label="Main">
          {(['decks', 'play', 'lab', 'watch', 'test', 'rules'] as Page[]).map((p) => (
            <a key={p} href={`#${p === 'play' && duel ? 'duel' : p}`} class={page === p || (p === 'play' && page === 'duel') ? 'on' : ''} aria-current={page === p ? 'page' : undefined}>{PAGES[p][0]}{p === 'play' && duel && page !== 'duel' ? <i title="Duel in progress" /> : null}</a>
          ))}
        </nav>
      </header>
      <View />
    </div>
  );
}
