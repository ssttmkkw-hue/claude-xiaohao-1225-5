import { FAMILIES, FAMILY, KEYWORDS, TERMS } from './theme';
import { Glyph } from './card';

export function RulesPage() {
  return (
    <main class="page rules">
      <h1>Rules in four minutes</h1>
      <div class="rules-cols">
        <section>
          <h2>Goal</h2>
          <p>Bring your opponent from 25 health to 0 with a deck of 30 cards. A few cards offer other ways to win, and they say so.</p>
          <h2>Your turn</h2>
          <ol>
            <li>Your energy refills and grows by one, up to 10. You draw a card.</li>
            <li>Play cards, attack and use abilities in any order.</li>
            <li>You may move one creature to another slot, once per turn.</li>
            <li>End your turn.</li>
          </ol>
          <p>Whoever goes first skips the first draw. Whoever goes second starts with one more card and has one extra energy on their first turn. An empty deck costs you 1 health, then 2, then 3 for each card you can't draw.</p>
          <h2>Combat</h2>
          <p>A creature can attack once per turn, starting the turn after it arrives. Both creatures deal their Attack to each other, and damage stays.</p>
          <ul>
            <li>Only the <b>Frontline</b> attacks. Backline creatures need Reach.</li>
            <li>While anyone stands in the Frontline, the <b>Backline</b> can't be attacked.</li>
            <li>The enemy hero can always be attacked, unless a creature with <b>Guard</b> is in the way.</li>
          </ul>
        </section>
        <section>
          <div class="diagram" role="img" aria-label="The board: the enemy Backline, the enemy Frontline, your Frontline, your Backline, three slots each">
            {['Enemy Backline: protected', 'Enemy Frontline: takes the hits', 'Your Frontline: fights', 'Your Backline: safe engines, Reach'].map((t, k) => (
              <div key={t} class={k > 1 ? 'yours' : ''}><span /><span /><span /><b>{t}</b></div>
            ))}
          </div>
          <h2>Card types</h2>
          <ul>
            <li><b>Creatures</b> take one of six slots.</li>
            <li><b>Spells</b> happen once and go to the graveyard.</li>
            <li><b>Artifacts</b> stay and keep working. You have five support slots, shared with Traps.</li>
            <li><b>Traps</b> are set face-down and spring by themselves on your opponent's turn. Nobody ever has to click "no response".</li>
            <li><b>Fields</b> affect both players. A new Field replaces the old one.</li>
          </ul>
          <h2>Decks</h2>
          <p>Exactly 30 cards from any families. Up to three copies of a card, one of each Legendary. Everything is unlocked.</p>
        </section>
      </div>
      <h2>Words on cards</h2>
      <dl class="glossary wide">
        {TERMS.map(([n, t]) => <div key={n}><dt>{n}</dt><dd>{t}</dd></div>)}
        {Object.values(KEYWORDS).map((k) => <div key={k.name}><dt>{k.name}</dt><dd>{k.text}</dd></div>)}
      </dl>
      <h2>Families</h2>
      <p>Families are only a way to browse. The best decks usually mix two or three.</p>
      <ul class="family-list">
        {FAMILIES.map((a) => <li key={a} style={{ '--ink': FAMILY[a].ink }}><span class="badge"><Glyph arch={a} size={20} /></span><b>{FAMILY[a].name}</b> {FAMILY[a].pitch}</li>)}
      </ul>
      <h2>Fine print</h2>
      <p>One card's abilities can trigger at most 8 times per turn, so no loop runs forever. You can hold 10 cards; more are discarded. Random effects and dice come from a seeded generator, and the opponent plays by the same rules as you: it never sees your hand, your deck or your face-down cards.</p>
    </main>
  );
}
