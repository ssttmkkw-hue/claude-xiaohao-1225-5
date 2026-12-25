export type Personality = 'balanced' | 'aggressive' | 'defensive' | 'combo' | 'resource' | 'graveyard' | 'unpredictable';
export type Difficulty = 'casual' | 'standard' | 'expert';

export interface Weights {
  /** Value of the opponent's health and of my own. */
  face: number;
  self: number;
  board: number;
  cards: number;
  /** Persistent engines: abilities, Artifacts, stored energy. */
  engine: number;
  graveyard: number;
  /** Alternative win conditions. */
  progress: number;
  guard: number;
  noise: number;
  /** Worth of a card in hand, of a set Trap on top of its cost, of Attack, of Health on the board. */
  hand: number;
  trap: number;
  atk: number;
  hp: number;
  /** Fear of the enemy's next attack and hope for my own. */
  fear: number;
  hope: number;
  /** How strongly castable cards steer the search within a turn. */
  plan: number;
}

const base: Weights = { face: 1, self: 1, board: 1, cards: 1, engine: 1, graveyard: 1, progress: 1, guard: 1, noise: 0, hand: 2.3, trap: 2.2, atk: 1, hp: 0.85, fear: 7, hope: 4, plan: 1 };

export const PERSONALITIES: Record<Personality, { name: string; blurb: string; w: Weights }> = {
  balanced: { name: 'Balanced', blurb: 'Weighs board, cards and health evenly.', w: base },
  aggressive: { name: 'Aggressive', blurb: 'Goes for your health and accepts bad trades to get there.', w: { ...base, face: 1.55, self: 0.7, cards: 0.8, guard: 0.6 } },
  defensive: { name: 'Defensive', blurb: 'Protects its own health, values Guards and clears your board.', w: { ...base, face: 0.65, self: 1.35, board: 1.1, guard: 1.8 } },
  combo: { name: 'Combo', blurb: 'Collects pieces, protects engines and goes for its win condition.', w: { ...base, face: 0.85, cards: 1.25, engine: 1.5, progress: 1.7, graveyard: 1.3 } },
  resource: { name: 'Resourceful', blurb: 'Plays for card advantage and long-term value.', w: { ...base, face: 0.8, cards: 1.45, engine: 1.3 } },
  graveyard: { name: 'Gravekeeper', blurb: 'Treats its graveyard as a second hand.', w: { ...base, cards: 0.95, graveyard: 2.4, engine: 1.2 } },
  unpredictable: { name: 'Unpredictable', blurb: 'Sound ideas, odd priorities. Even it doesn\'t know what comes next.', w: { ...base, noise: 3.5 } },
};

export const DIFFICULTIES: Record<Difficulty, { name: string; blurb: string }> = {
  casual: { name: 'Casual', blurb: 'Plays the best-looking single move and makes mistakes.' },
  standard: { name: 'Standard', blurb: 'Plans a few actions ahead and recognizes basic synergies.' },
  expert: { name: 'Expert', blurb: 'Compares whole-turn plans, imagines your reply and respects face-down cards.' },
};
