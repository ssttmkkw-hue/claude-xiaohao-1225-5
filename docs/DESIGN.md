# Design notes

What the game is trying to do, the rules it settled on, how the code is laid out, and what the simulations changed.

## The goal

After a duel you should want to build another deck. Everything else serves that: all cards are unlocked, no family restricts another, the result screen suggests cards the deck hasn't tried, and the laboratory lets you check an idea in seconds.

## Borrowed ideas

| From | Idea | How it shows up here |
|---|---|---|
| Yu-Gi-Oh! | Starters, extenders, finishers | Every card carries roles, and the ready-made decks are built from about half cheap openers |
| Yu-Gi-Oh! | The graveyard as a resource, special summoning | Echo, Mill, revival, sacrifice, evolving straight from the deck |
| Yu-Gi-Oh! | Traps and interruption | Traps spring by themselves on the opponent's turn. Nobody has to answer "respond?" prompts |
| Hearthstone | Energy that grows by one, damage that stays, hero attacks | Same, with 25 health and 30 cards |
| Gwent | Rows and weather | Frontline and Backline, and Fields that hit both sides |

The reading behind this was limited to search results and summaries of articles on lenticular design, deck ratios, data-driven balancing and AI for hidden-information games. The full articles were not studied, so treat these as working principles, not citations:

- A card should be readable at first sight and reveal a second use later.
- Around half a deck wants to be playable early; situational cards belong in ones and twos.
- Usage rate and win rate together say more than either alone.
- An AI that must not cheat can guess the hidden cards several times and prefer plans that survive most guesses.

## Rules

- 25 health, 30-card decks, up to 3 copies (1 of a Legendary), 5 opening cards with one mulligan.
- Energy refills and grows by 1 each turn, up to 10. Draw 1 per turn.
- The first player skips the first draw. The second player gets one more card and 1 extra energy on their first turn.
- Six creature slots: three Frontline, three Backline. Only the Frontline attacks; the Backline is protected while anyone stands in front. Reach attacks from behind.
- Five support slots shared by Artifacts and Traps. One Field, shared by both players.
- Creatures can't attack on the turn they arrive without Swift. One creature may move per turn.
- Drawing from an empty deck costs 1 health, then 2, then 3.
- Other ways to win exist on a few Legendary cards. They are meant to be seen coming: The Unsealed God needs four different Seals in the graveyard, The Long Siege needs turns without losing health, Lady Sixfold needs four sixes, and the Keeper of the Last Page and The Complete Catalogue normally have to survive a turn first.

## Keeping combos exciting and finite

- One card's abilities trigger at most 8 times per turn. This is the visible guard against loops.
- One action resolves at most 900 steps. This is the invisible one.
- Energy never exceeds 10, hands hold 10, and tokens need free slots.
- Strong engines have a "twice per turn" printed on them instead of being weak.
- A duel that reaches turn 80 is a draw.

## Code

```
cards (data) ─► engine (queue, rules, seeded dice) ─► ai ─► sim ─► tools, Test page
                        │                                      
                        └────────► ui (table, lab, watch) ◄── store
```

**Engine.** An action adds frames to one queue, and the queue runs in order until it is empty or needs a choice. After every step the engine recomputes auras, buries the dead and checks for a winner. The state is plain data and clones cheaply, which is what makes the AI and undo possible. Same seed and same actions give the same duel, so a saved duel is only its setup and its list of actions.

**Cards.** A card is data: cost, stats, keywords, text, and lists of operations such as `draw`, `choose`, `evolve`, `if`. A handful of cards use a small function for something unique.

**Computer player.** It plays through the same list of legal actions as a person. Before it thinks, a copy of the game is made in which your hand, your deck, your face-down cards, the order of its own deck and the dice are replaced by unknowns. It only ever searches that copy.

| Difficulty | Search |
|---|---|
| Casual | Best-looking single action, with noise |
| Standard | Narrow search, up to 5 actions ahead |
| Expert | Compares 8 lines up to 12 actions deep, then plays the best 8 against 5 guesses of your hidden cards |

Temperaments change what it values: aggressive, defensive, combo, resourceful, gravekeeper, unpredictable, balanced.

**Synergy finder.** Cards are matched by what they provide and what they reward (deaths, tokens, spells cast, moving, healing and so on), read from their definitions. It suggests; it never restricts.

## Balance

A round robin of all 23 ready-made decks at Standard level, 2,024 duels, each deck in 176 of them. Give or take about 7 points per deck.

| Deck | Wins |
|---|---|
| The Eleventh Draft | 66% |
| The Fourth Seal | 64% |
| Short Swords Only | 63% |
| One Reed, Unbent | 61% |
| Some Assembly Required | 59% |
| Second Impressions | 56% |
| Emberline Ascent | 56% |
| Four Kinds of Sky | 55% |
| Paid in Red | 55% |
| Candlelight Procession | 54% |
| Down by the River | 53% |
| Every Mouse Counts | 51% |
| Locked Doors | 49% |
| Nothing Personal | 49% |
| Not Quite You | 45% |
| What the Graves Return | 44% |
| Twice Before Breakfast | 41% |
| The Last Page | 41% |
| One Step at a Time | 40% |
| Thirty Strangers | 39% |
| Nine Different Prices | 39% |
| House of Sixes | 37% |
| The Quiet Machine | 33% |

- Going first wins 54% of these duels.
- Duels last 15.7 turns on average, both players counted. Half end by turn 15, nine in ten by turn 21.
- 130 of the 2,024 duels were won by something other than damage.
- The fastest win seen in 60 Expert duels came on turn 8, the winner's fourth turn.
- Difficulty matters: with decks swapped evenly, Standard beats Casual in 74% and Expert beats Standard in 70% of 120 duels each.

What changed because of the numbers:

- Decks with too many situational cards lost to anything with a curve. The ready-made lists were rebuilt around cheap openers, which lifted "Down by the River" from 13% to about half its duels.
- Combo decks were weak partly because the computer did not see the payoff coming. It now looks further into lines that leave strong cards castable.
- Three strategies had parts but no reward: moving creatures, springing traps and healing at full health. Each got a payoff (Maestro of Small Steps, Judge of Small Errors, The Overflowing Cup).
- Slow Artifacts did nothing on the turn they arrived. Several now pay a little immediately.
- The strongest cheap creatures lost one health.

A separate review then compared every card's text with its behaviour. It found 27 confirmed problems, among them bonuses that showed up one action late, two Encores that could copy each other until the opponent was dead, and a rare win on the very first turn with the Keeper of the Last Page. Each was fixed in the code or in the printed text, and `tests/audit.test.ts` keeps most of them from returning.

## Known limits

- The numbers come from computer duels. They show what the computer can pilot, and it is weaker with long combos than with solid creatures. Combo decks are probably better in human hands than the table says.
- Match length in minutes has not been measured with people. Computer duels last about 16 turns, counting both players.
- Randomly generated decks still show weak cards when they land in the wrong list, mainly Artifact payoffs. They are meant to be built around.
