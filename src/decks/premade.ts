import type { Archetype } from '../engine/types';
import type { Personality } from '../ai/types';
import type { Deck } from './deck';

export interface Premade extends Deck {
  arch: Archetype[];
  personality: Personality;
  blurb: string;
}
const deck = (name: string, arch: Archetype[], personality: Personality, blurb: string, list: string): Premade => ({
  id: `pre-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, name, arch, personality, blurb,
  cards: Object.fromEntries(list.trim().split(/\s*,\s*/).map((s) => {
    const [n, id] = s.trim().split(/\s+/);
    return [id, Number(n)];
  })),
});

/** Opponents and starting points. Each mixes at least two families on purpose. */
export const PREMADE: Premade[] = [
  deck('Emberline Ascent', ['dragon', 'weather'], 'balanced', 'Eggs become drakes, drakes become legends. Every evolution pulls the next step out of the deck.', `
    3 clutch-egg, 3 molt, 3 brood-tender, 3 thermal-drake, 2 genealogist-of-flame, 3 hoardfire-drake, 2 stormfront-drake, 2 ashen-matriarch,
    2 gravewing, 1 keeper-of-old-skins, 2 twinhead-regent, 2 worldscar-dragon, 1 vharoth-the-first-flame, 1 the-shapeless`),
  deck('What the Graves Return', ['undead', 'blood'], 'graveyard', 'Buries giants on purpose and digs them up on turn five.', `
    3 grave-tender, 3 restless-bones, 3 corpse-cartographer, 3 shallow-grave, 3 open-the-barrow, 2 banshee-choir, 3 nesting-ghoul,
    1 lich-of-the-ledger, 1 barrow-architect, 1 azhkar-the-maw-beneath, 2 worldscar-dragon, 2 ossuary-titan, 2 cull-the-weak, 1 travelling-apothecary`),
  deck('Some Assembly Required', ['machine', 'artifact'], 'combo', 'Bolts everything to everything, then rebuilds it all as one Colossus.', `
    3 tin-pup, 3 arc-cannon, 3 bulwark-plating, 2 siphon-coil, 2 blueprint-wall, 2 static-dynamo, 1 overclocker, 3 junkyard-crane,
    2 strip-for-parts, 2 cogling-press, 2 colossus-frame, 1 gestalt-prime, 1 the-shapeless, 1 boiler-foreman, 1 scrap-magnet, 1 rush-order`),
  deck('The Eleventh Draft', ['spell', 'chaos'], 'combo', 'Free spells, second verses and one very long sentence that ends in fire.', `
    3 spark-scribe, 3 arc-bolt, 3 quick-study, 2 borrowed-spark, 2 rune-recall, 2 adept-of-the-second-verse, 3 kindlestorm-magus,
    1 professor-loophole, 2 unwritten-dragon, 2 index-owl, 1 encore, 1 echoing-loom, 2 runescale-wyrm, 1 skybreak, 2 rune-fed-toad`),
  deck('Every Mouse Counts', ['beast', 'illusion'], 'aggressive', 'Fills the board with nobodies and then shouts at them until they win.', `
    3 burrow-mouse, 3 pack-howler, 3 rat-kings-shadow, 3 warren-mother, 2 banner-of-the-nameless, 3 alpha-tusker, 2 den-matron, 1 skitterqueen,
    2 stampede, 2 litter, 2 procession-of-candles, 1 wild-communion, 1 the-shapeless, 1 elder-grove-stag, 1 dream-harvester`),
  deck('Locked Doors', ['trap', 'neutral'], 'defensive', 'Five face-down cards and a polite smile.', `
    3 snare-apprentice, 3 snarewire, 2 pitfall, 1 counterscript, 2 mirrored-ward, 3 sealed-letter, 3 ambush-den, 2 patient-sentinel, 1 trapsmiths-ledger,
    1 ysolde-keeper-of-keys, 3 judge-of-small-errors, 2 siphon-soul, 1 the-long-siege, 1 tollkeeper, 1 false-opening, 1 curfew`),
  deck('Four Kinds of Sky', ['weather', 'blood'], 'balanced', 'Changes the Weather until only one side is dressed for it.', `
    3 weathervane-sprite, 3 skywell-monk, 3 stormcaller, 2 rainsinger, 2 call-the-winds, 2 stormfront-drake, 1 the-wandering-storm, 3 rimeback-colossus,
    2 sunflare-phoenix, 1 avatar-of-four-winds, 1 barometer, 2 deep-frost, 1 scorching-sun, 1 thunderhead, 1 gentle-rain, 1 siphon-soul, 1 eye-of-the-storm`),
  deck('Paid in Red', ['blood', 'spell'], 'aggressive', 'Spends its own health faster than you can take it.', `
    3 eager-imp, 3 blood-price, 2 crimson-tithe, 3 scarred-zealot, 2 phlebotomist, 1 the-red-ledger, 3 sanguine-duelist, 3 debt-collector,
    2 gorging-fiend, 1 abyssal-broker, 2 dread-pact, 1 siphon-soul, 1 exchange-of-fates, 1 second-heart, 2 red-moon`),
  deck('Not Quite You', ['illusion', 'beast'], 'unpredictable', 'Borrows your creatures, your cards and occasionally your plan.', `
    3 pickpocket-wisp, 2 paper-decoy, 3 burrow-mouse, 2 hollow-mimic, 1 dreamkeeper, 2 afterimage, 3 mirror-shade, 1 the-mimic-king, 2 litter,
    2 copycat-familiar, 2 elder-grove-stag, 2 banshee-choir, 2 siphon-soul, 1 thousandfold, 2 high-roller`),
  deck('The Quiet Machine', ['artifact', 'machine'], 'resource', 'Slow, slow, slow, then every Artifact in the room stands up.', `
    3 tinkers-apprentice, 3 clay-kiln, 2 grand-orrery, 3 oubliette, 3 relic-golem, 1 wake-the-workshop, 1 resonance-chamber, 3 automaton-librarian,
    3 siphon-soul, 2 static-dynamo, 1 warranty-clerk, 1 censer-of-quiet, 1 blank-relic, 1 melt-down, 2 old-gatekeeper`),
  deck('House of Sixes', ['chaos', 'neutral'], 'unpredictable', 'The dice are loaded. The dice have always been loaded.', `
    3 gremlin-bookmaker, 3 dicebound-gremlin, 3 loaded-dice, 3 high-roller, 1 wheel-of-oddities, 3 fickle-muse, 1 lady-sixfold, 2 wild-mutation,
    2 toadstool-hex, 1 carnival-of-masks, 2 mystery-parcel, 2 wishing-well, 2 rewrite-fate, 1 unfair-trade, 1 cursed-idol`),
  deck('The Fourth Seal', ['ritual', 'undead'], 'combo', 'Four small Seals, one large consequence.', `
    3 herald-of-the-rite, 3 seal-of-bone, 3 seal-of-flame, 2 seal-of-brass, 2 seal-of-night, 1 the-unsealed-god, 2 the-black-invocation, 2 twofold-acolyte,
    2 grave-tender, 2 corpse-cartographer, 2 willing-victim, 2 cull-the-weak, 2 choir-of-open-mouths, 2 rite-of-unmaking`),
  deck('Candlelight Procession', ['ritual', 'beast'], 'graveyard', 'Everyone is invited. Nobody leaves.', `
    2 twofold-acolyte, 3 willing-victim, 3 procession-of-candles, 3 choir-of-open-mouths, 1 butchers-altar, 2 cull-the-weak, 1 high-priestess-ninurai,
    2 final-sermon, 3 the-black-invocation, 1 azhkar-the-maw-beneath, 1 skitterqueen, 3 burrow-mouse, 2 rite-of-unmaking, 2 banshee-choir, 1 ossuary-titan`),
  deck('Thirty Strangers', ['neutral', 'dragon', 'undead', 'machine'], 'resource', 'No card twice. The Singular Sage approves.', `
    1 singular-sage, 1 the-shapeless, 1 motley-captain, 1 muster-the-forgotten, 1 tin-pup, 1 clutch-egg, 1 grave-tender, 1 burrow-mouse, 1 corpse-cartographer, 1 brood-tender,
    1 weathervane-sprite, 1 scarred-zealot, 1 pickpocket-wisp, 1 snare-apprentice, 1 snarewire, 1 night-smuggler, 1 wandering-cartographer, 1 maestro-of-small-steps, 1 thornback-boar, 1 stormcaller,
    1 toadstool-hex, 1 hoardfire-drake, 1 nesting-ghoul, 1 grave-glutton, 1 high-roller, 1 ashen-matriarch, 1 alpha-tusker, 1 sanguine-duelist, 1 elder-grove-stag, 1 worldscar-dragon`),
  deck('One Step at a Time', ['artifact', 'dragon', 'undead'], 'combo', 'A single Stair, one creature per step, and a very tall top floor.', `
    1 stair-of-ages, 3 tinkers-apprentice, 3 burrow-mouse, 2 clutch-egg, 2 molt, 2 willing-victim, 2 brood-tender, 2 thornback-boar, 3 thermal-drake, 2 nesting-ghoul,
    2 hoardfire-drake, 1 skitterqueen, 1 ashen-matriarch, 1 elder-grove-stag, 1 twinhead-regent, 1 worldscar-dragon, 1 the-hungry-chalice`),
  deck('The Last Page', ['spell', 'undead', 'neutral'], 'combo', 'Reads its whole library as fast as it can, because the ending is the point.', `
    1 keeper-of-the-last-page, 3 grave-tender, 3 quick-study, 3 blood-price, 2 vigil, 3 reckless-gamble, 2 cull-the-weak, 3 restless-bones, 2 siphon-soul, 2 wandering-cartographer,
    2 old-gatekeeper, 2 pages-aflame, 2 ruinous-thesis`),
  deck('Twice Before Breakfast', ['artifact', 'dragon', 'beast'], 'resource', 'Whatever happens in the morning happens again in the evening.', `
    1 twilight-hourglass, 2 tinkers-apprentice, 3 clutch-egg, 3 warren-mother, 2 static-dynamo, 2 dragons-hoard, 1 ember-reliquary, 1 topsy-turvy-hat, 3 thermal-drake,
    3 hoardfire-drake, 2 molt, 1 wingshadow, 1 ashen-matriarch, 2 twinhead-regent, 1 vharoth-the-first-flame, 2 worldscar-dragon`),
  deck('Nothing Personal', ['illusion', 'ritual', 'blood'], 'combo', 'Borrows your best creature and returns the bones.', `
    3 borrowed-face, 1 turncoat-mask, 2 butchers-altar, 1 the-hungry-chalice, 3 cull-the-weak, 1 slingshot-tower, 2 gorging-fiend, 3 rite-of-unmaking, 1 identity-theft,
    3 choir-of-open-mouths, 3 willing-victim, 1 moonlit-altar, 2 paper-decoy, 2 burrow-mouse, 1 azhkar-the-maw-beneath, 1 high-priestess-ninurai`),
  deck('Nine Different Prices', ['artifact', 'undead', 'chaos'], 'combo', 'Collects one card of every cost and files them all under G for graveyard.', `
    1 the-complete-catalogue, 3 grave-tender, 3 reckless-gamble, 3 corpse-cartographer, 3 wandering-cartographer, 2 crimson-tithe, 2 restless-bones, 3 open-the-barrow,
    2 siphon-soul, 2 old-gatekeeper, 1 skybreak, 1 elder-grove-stag, 1 avatar-of-four-winds, 1 worldscar-dragon, 1 azhkar-the-maw-beneath, 1 vharoth-the-first-flame`),
  deck('Down by the River', ['undead', 'ritual', 'neutral'], 'graveyard', 'Loses its whole board on purpose, usually more than once.', `
    3 grave-tender, 3 willing-victim, 3 cull-the-weak, 2 river-of-return, 1 twin-toll-bell, 2 marrow-collector, 3 banshee-choir, 3 nesting-ghoul, 2 carrion-flock,
    2 choir-of-open-mouths, 1 skitterqueen, 2 ossuary-titan, 1 rite-of-unmaking, 1 reset-the-table, 1 second-dawn`),
  deck('Short Swords Only', ['trap', 'beast', 'blood'], 'aggressive', 'Declares large weapons illegal, then arrives with thirty small ones.', `
    2 law-of-small-blades, 2 vacant-crown, 3 vanguard-drummer, 3 eager-imp, 3 burrow-mouse, 3 pack-howler, 2 nullblade-courier, 1 inversion, 3 restless-bones,
    3 thornback-boar, 2 stampede, 2 arc-bolt, 1 maestro-of-small-steps`),
  deck('Second Impressions', ['illusion', 'beast', 'chaos'], 'unpredictable', 'Every entrance deserves an encore. So does every exit.', `
    1 great-migration, 2 hall-of-mirrors, 1 the-overdue-library, 1 recurring-dream, 2 night-smuggler, 3 burrow-mouse, 3 high-roller, 1 the-mimic-king, 3 elder-grove-stag,
    1 motley-captain, 2 dicebound-gremlin, 3 hoardfire-drake, 2 pack-howler, 3 pickpocket-wisp, 1 dreamkeeper, 1 afterimage`),
  deck('One Reed, Unbent', ['neutral', 'trap', 'weather'], 'defensive', 'A single hero, twenty-seven excuses and a cup that is always too full.', `
    3 the-lone-reed, 1 the-overflowing-cup, 3 siphon-soul, 2 verdict, 2 skybreak, 3 snarewire, 2 pitfall, 1 mirrored-ward, 3 sealed-letter, 1 curfew, 1 border-patrol,
    2 oubliette, 2 gentle-rain, 1 about-face, 1 open-market, 2 vigil`),
];
