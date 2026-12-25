import { KW, type Archetype, type CardType, type Keyword, type Role } from '../engine/types';

/** Name, printing ink and a one-line pitch for every family. Inks are dark enough for white text. */
export const FAMILY: Record<Archetype, { name: string; ink: string; pitch: string; glyph: string }> = {
  dragon: { name: 'Dragon', ink: '#b3261e', pitch: 'Evolve small dragons into enormous ones, straight from the deck.', glyph: 'M3 20C5 9 12 3 21 3c-2 3-2 5-1 8-3-1-5 0-6 2 2 0 3 1 3 3-3-1-5 0-6 2-2 2-5 2-8 2Z' },
  undead: { name: 'Undead', ink: '#4a5a3c', pitch: 'The graveyard is a second hand.', glyph: 'M12 2c5 0 8 3.4 8 8 0 3-1.4 5-3 6v4h-3v-3h-1v3h-2v-3h-1v3H7v-4c-1.600-1-3-3-3-6 0-4.600 3-8 8-8ZM8.500 9a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm7 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z' },
  machine: { name: 'Machine', ink: '#54616b', pitch: 'Bolt parts together, take them apart, build something worse.', glyph: 'M10 2h4l.6 3 2.300 1 2.600-1.700 2.800 2.800L20.600 9.700l1 2.300v0L22 14l-3 .6-1 2.300 1.700 2.600-2.800 2.800-2.600-1.700-2.300 1L10 22l-.6-3-2.300-1-2.600 1.700-2.800-2.800L3.400 14.300l-1-2.300L2 10l3-.6 1-2.300L4.300 4.500l2.800-2.800L9.700 3.400ZM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z' },
  spell: { name: 'Spell', ink: '#2456a6', pitch: 'Chain cheap spells until the turn refuses to end.', glyph: 'M12 1l2.600 7.400L22 11l-7.400 2.600L12 21l-2.600-7.400L2 11l7.400-2.600Zm7 15 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z' },
  beast: { name: 'Beast', ink: '#9a5a12', pitch: 'Many small bodies, one loud howl.', glyph: 'M12 11c3.500 0 7 4 7 7.500 0 2-1.500 3-3.300 3-1.400 0-2.300-.8-3.700-.8s-2.300.8-3.700.8C6.500 21.500 5 20.500 5 18.500 5 15 8.500 11 12 11ZM4.500 8A2.200 3 0 1 0 4.500 14 2.200 3 0 0 0 4.500 8Zm15 0a2.200 3 0 1 0 0 6 2.200 3 0 0 0 0-6ZM8.800 2.500a2.300 3.200 0 1 0 0 6.400 2.300 3.200 0 0 0 0-6.400Zm6.400 0a2.300 3.200 0 1 0 0 6.400 2.300 3.200 0 0 0 0-6.400Z' },
  trap: { name: 'Trap', ink: '#5b3f78', pitch: 'Set cards face-down and let them guess.', glyph: 'M7 10V7a5 5 0 0 1 10 0v3h2v12H5V10Zm3 0h4V7a2 2 0 0 0-4 0Zm2 4a2 2 0 0 0-1 3.700V20h2v-2.300A2 2 0 0 0 12 14Z' },
  weather: { name: 'Weather', ink: '#0b7285', pitch: 'Change the sky, then thrive in it.', glyph: 'M13 2 5 13h5l-2 9 9-12h-5l3-8Zm6 1a6 6 0 0 1 0 12 9 9 0 0 0 0-12Z' },
  blood: { name: 'Blood', ink: '#8c1140', pitch: 'Spend your health as if it were money.', glyph: 'M12 1c4 6 7 9.500 7 14a7 7 0 0 1-14 0C5 10.500 8 7 12 1Zm-3.500 14c0 2.500 1.500 4 3.500 4.300v-2c-1-.2-1.600-1-1.600-2.300Z' },
  illusion: { name: 'Illusion', ink: '#a03a94', pitch: 'Copy it, borrow it, become it.', glyph: 'M2 4c3 1.500 6 1.500 8 0v9c0 4-2 6-4 7-2-1-4-3-4-7Zm12 0c2 1.500 5 1.500 8 0v9c0 4-2 6-4 7-2-1-4-3-4-7ZM4 9v2h3V9Zm13 0v2h3V9Z' },
  artifact: { name: 'Artifact', ink: '#7a6200', pitch: 'Engines that hum quietly until they roar.', glyph: 'M5 2h14v3l-5 7 5 7v3H5v-3l5-7-5-7Zm4 3 3 4.300L15 5Zm3 9.500L8.800 19h6.400Z' },
  chaos: { name: 'Chaos', ink: '#c2410c', pitch: 'Load the dice, then call it luck.', glyph: 'M4 3h16v18H4Zm4 3a1.800 1.800 0 1 0 0 3.600A1.800 1.800 0 0 0 8 6Zm8 0a1.800 1.800 0 1 0 0 3.600A1.800 1.800 0 0 0 16 6Zm-4 4.200a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600Zm-4 4.200A1.800 1.800 0 1 0 8 18a1.800 1.800 0 0 0 0-3.600Zm8 0a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600Z' },
  ritual: { name: 'Ritual', ink: '#3d2b56', pitch: 'Sacrifice small things to summon large ones.', glyph: 'M12 1c2 2.500 3 4 3 5.500a3 3 0 0 1-6 0C9 5 10 3.500 12 1Zm-3 10h6v9h4v3H5v-3h4Z' },
  neutral: { name: 'Neutral', ink: '#3f4a45', pitch: 'Tools that fit wherever you put them.', glyph: 'M12 2l9 5v10l-9 5-9-5V7Zm0 4L7 9v6l5 3 5-3V9Z' },
};
export const FAMILIES = Object.keys(FAMILY) as Archetype[];

export const KEYWORDS: Record<Keyword, { name: string; text: string }> = {
  swift: { name: 'Swift', text: 'Can attack on the turn it arrives.' },
  guard: { name: 'Guard', text: 'Enemies must attack creatures with Guard first.' },
  reach: { name: 'Reach', text: 'Can attack from the Backline.' },
  shield: { name: 'Shield', text: 'Ignores the first damage it takes.' },
  drain: { name: 'Drain', text: 'Damage it deals heals you by the same amount.' },
  venom: { name: 'Venom', text: 'Destroys any creature it damages.' },
  overrun: { name: 'Overrun', text: 'Extra damage beyond a creature\'s Health hits the enemy hero.' },
  veil: { name: 'Veil', text: 'Can\'t be chosen by enemy effects.' },
  fleeting: { name: 'Fleeting', text: 'Dies at the end of the turn.' },
  twinstrike: { name: 'Twinstrike', text: 'Can attack twice each turn.' },
  bolton: { name: 'Bolt-On', text: 'Play it as a creature, or attach it to a friendly Machine to add its Attack, Health, keywords and abilities.' },
};
export const TERMS: [string, string][] = [
  ['Arrival', 'Happens when the card enters play, however it got there.'],
  ['Last Breath', 'Happens when the creature dies.'],
  ['Evolve N', 'Replace the creature with one of the same type from your deck that costs up to N more. If there is none, it gets +N/+N.'],
  ['Surge', 'A bonus if you already cast another spell this turn.'],
  ['Echo N', 'You can play the card from your graveyard for N energy. It is banished afterwards.'],
  ['Mill N', 'Put the top N cards of your deck into your graveyard.'],
  ['Freeze', 'The creature misses its next attack.'],
  ['Banish', 'Remove from the duel completely. No Last Breath, no graveyard.'],
  ['Transform', 'Become a different card. Arrival and Last Breath do not trigger.'],
  ['Use', 'Pay the energy in brackets for this effect. Once per turn.'],
  ['Token', 'A creature or card made by another card. It ceases to exist when it leaves play.'],
  ['Trap', 'Set face-down. It springs by itself on your opponent\'s turn, the first time its condition is met.'],
  ['Weather', 'A Field that affects both sides. It never affects Elementals.'],
  ['Seal', 'Four different cards. Together in your graveyard, they matter to The Unsealed God.'],
];
export const TYPES: Record<CardType, { name: string; plural: string }> = {
  creature: { name: 'Creature', plural: 'Creatures' },
  spell: { name: 'Spell', plural: 'Spells' },
  trap: { name: 'Trap', plural: 'Traps' },
  artifact: { name: 'Artifact', plural: 'Artifacts' },
  field: { name: 'Field', plural: 'Fields' },
};
export const ROLES: Role[] = [
  'starter', 'extender', 'finisher', 'build-around', 'search', 'draw', 'ramp', 'cost control', 'tokens', 'buff', 'healing', 'burn', 'removal',
  'disruption', 'defense', 'control', 'sac outlet', 'graveyard filler', 'revival', 'recycling', 'copy', 'transform', 'bridge', 'tech', 'high risk', 'alt win',
];
export const roleName = (r: Role) => (r === 'sac outlet' ? 'Sacrifice outlet' : r === 'alt win' ? 'Alternative win' : r[0].toUpperCase() + r.slice(1));
export const keywordList = (k: number) => (Object.keys(KW) as Keyword[]).filter((n) => k & KW[n]);
