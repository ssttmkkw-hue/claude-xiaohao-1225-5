import type { Scenario } from '../engine/scenario';

export interface Experiment { name: string; hint: string; s: Scenario }
const deck = (s: string) => s.split(' ');
const FILL = deck('burrow-mouse pack-howler thornback-boar arc-bolt quick-study skybreak siphon-soul tin-pup hoardfire-drake elder-grove-stag');

/** Ready-made laboratory setups. Each shows one interaction that is easy to miss when reading cards. */
export const EXPERIMENTS: Experiment[] = [
  { name: 'Thank you, we will keep it', hint: 'Take their dragon for a turn, hit them with it, and make sure they never get it back.',
    s: { me: { energy: 5, hand: deck('borrowed-face cull-the-weak arc-bolt'), board: ['burrow-mouse'], deck: FILL }, foe: { hp: 18, board: ['worldscar-dragon'], hand: FILL.slice(0, 3), deck: FILL } } },
  { name: 'The egg that hatches tonight', hint: 'An Egg hatches at the start of your turn. With the Hourglass it hatches before your opponent even gets to look at it.',
    s: { me: { energy: 6, hand: deck('clutch-egg twilight-hourglass molt'), board: ['thermal-drake', '', '', 'genealogist-of-flame'], deck: deck('thermal-drake hoardfire-drake gravewing ashen-matriarch twinhead-regent worldscar-dragon brood-tender') }, foe: { board: deck('pack-howler thornback-boar'), hand: FILL.slice(0, 3), deck: FILL } } },
  { name: 'One very large Colossus', hint: 'Bolt parts onto something, then let Gestalt Prime eat all of it.',
    s: { me: { energy: 10, hand: deck('gestalt-prime arc-cannon siphon-coil'), board: deck('tin-pup bulwark-plating cogling-press'), support: ['blueprint-wall'], deck: FILL }, foe: { hp: 25, board: deck('old-gatekeeper thornback-boar'), hand: FILL.slice(0, 3), deck: FILL } } },
  { name: 'Everyone arrives twice', hint: 'With the Mimic King in play, look for the Arrival you most want to repeat.',
    s: { me: { energy: 9, hand: deck('elder-grove-stag hoardfire-drake high-roller great-migration'), board: deck('the-mimic-king burrow-mouse thermal-drake'), deck: deck('thornback-boar alpha-tusker gravewing hoardfire-drake ashen-matriarch warren-mother pack-howler') }, foe: { board: deck('skitterqueen pack-howler alpha-tusker'), hand: FILL.slice(0, 3), deck: FILL } } },
  { name: 'Clear the table, keep your seat', hint: 'Destroy everything, then un-destroy only your half. You are one energy short. Blood can help with that.',
    s: { me: { energy: 10, hand: deck('reset-the-table second-dawn crimson-tithe tin-pup'), board: deck('nesting-ghoul banshee-choir willing-victim'), deck: FILL }, foe: { board: deck('alpha-tusker skitterqueen warren-mother den-matron'), hand: FILL.slice(0, 3), deck: FILL } } },
  { name: 'One long sentence', hint: 'Order matters. Encore repeats the last three spells, and the Magus counts every one.',
    s: { me: { energy: 8, hand: deck('borrowed-spark arc-bolt quick-study encore ruinous-thesis'), board: deck('kindlestorm-magus professor-loophole'), gy: deck('arc-bolt pages-aflame molt'), deck: deck('arc-bolt spark-scribe borrowed-spark skybreak rune-recall inversion') }, foe: { hp: 19, board: deck('thornback-boar old-gatekeeper'), hand: FILL.slice(0, 3), deck: FILL } } },
  { name: 'Which way is forward?', hint: 'Their engines hide behind a wall. Turn the whole formation around, then set off the Choir.',
    s: { me: { energy: 5, hand: deck('about-face cull-the-weak arc-bolt'), board: deck('banshee-choir alpha-tusker'), deck: FILL }, foe: { hp: 14, board: deck('old-gatekeeper patient-sentinel old-gatekeeper kindlestorm-magus warren-mother index-owl'), hand: FILL.slice(0, 3), deck: FILL } } },
  { name: 'Dancing lesson', hint: 'When two creatures trade places, both of them have moved. The Maestro pays for every step.',
    s: { me: { energy: 6, hand: deck('maestro-of-small-steps vanguard-drummer'), board: ['thermal-drake', 'burrow-mouse', '', 'arc-cannon', 'thornback-boar'], deck: FILL }, foe: { hp: 16, board: deck('thornback-boar pack-howler'), hand: FILL.slice(0, 3), deck: FILL } } },
  { name: 'Four small Seals', hint: 'Three Seals are down. Find the fourth and win on the spot, this turn.',
    s: { me: { hp: 6, energy: 10, hand: deck('the-unsealed-god cull-the-weak'), board: ['seal-of-bone'], gy: deck('seal-of-flame seal-of-brass seal-of-night'), deck: FILL }, foe: { hp: 25, board: deck('worldscar-dragon alpha-tusker elder-grove-stag'), hand: FILL.slice(0, 3), deck: FILL } } },
  { name: 'Dress for the weather', hint: 'Every new sky feeds the Stormcaller, evolves the Drake and changes who gets hurt.',
    s: { me: { energy: 9, hand: deck('deep-frost scorching-sun call-the-winds rimeback-colossus'), board: deck('stormcaller stormfront-drake'), support: ['barometer'], deck: deck('avatar-of-four-winds elder-grove-stag gravewing sunflare-phoenix twinhead-regent') }, foe: { hp: 20, board: deck('alpha-tusker thornback-boar pack-howler'), hand: FILL.slice(0, 3), deck: FILL } } },
];
