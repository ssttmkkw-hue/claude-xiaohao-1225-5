# Deckwright

A browser card game about inventing decks. 214 cards, all unlocked, any combination allowed. You build something odd, play it against the computer, see what went wrong, and change it.

It runs entirely in the browser. There is no server, no account and no external API; decks and preferences are saved in the browser's local storage.

## Run it

```bash
npm install
```

```bash
npm run dev
```

`npm run build` writes the whole game into a single file, `dist/index.html`, which opens by double-clicking it.

## What's in it

- **Decks**: search by name, effect or role, filter by cost, family, type, keyword and strategic function. Energy curve, type split, sample hands, opening odds, text and JSON import and export. Tap a card to see its partners and why they fit.
- **Play**: 23 opponents, three difficulties, seven temperaments. Your own saved decks can be opponents too. A duel survives a reload.
- **Laboratory**: set up any position, try the combo, undo, reset, repeat. Ten ready-made experiments.
- **Watch**: two computer players at adjustable speed, with pause and single steps.
- **Test**: plays your deck dozens of times and reports win rate, match length, damage, and which cards did nothing.
- **Rules**: one page.

## Commands

| Command | What it does |
|---|---|
| `npm test` | Rules, every card, fuzzed duels, AI fairness, interface controller |
| `npm run sim` | Round robin between all ready-made decks. Options: `games=6`, `ai=expert`, `seed=2`, `cards`, `random`, `ladder` |
| `npm run docs` | Regenerates `docs/CARDS.md` and `docs/DECKS.md` from the card data |
| `npm run typecheck` | Types only |

## Where things are

| Folder | Contents |
|---|---|
| `src/engine` | Rules, effect queue, seeded randomness. Knows nothing about the interface |
| `src/cards` | The cards, one file per family, written with the small vocabulary in `dsl.ts` |
| `src/ai` | Computer player: search, evaluation, temperaments |
| `src/decks` | Deck rules, import and export, synergy finder, opening odds, ready-made decks, lab experiments |
| `src/sim` | Batches of computer duels, in web workers when available |
| `src/store` | Local storage |
| `src/ui` | Interface (Preact) |

More: [design notes](docs/DESIGN.md), [every card](docs/CARDS.md), [ready-made decks](docs/DECKS.md).

## Adding a card

Add an entry to a file in `src/cards`:

```ts
creature('Example Fox', 2, 2, 2, 'Beast', 'Arrival: Draw a card.', {
  play: [draw(1)],
  roles: ['starter', 'draw'],
  use: 'Why someone would build with it.',
  risk: 'What keeps it honest.',
}),
```

The editor, the computer player, the synergy finder and the simulator pick it up by themselves. `tests/coverage.test.ts` fails until the card has a test.

The typeface is Archivo, under the SIL Open Font License (`src/ui/fonts/OFL.txt`).
