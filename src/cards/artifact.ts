import { anything, artifact, choose, creature, dmg, draw, energy, iff, kw, lose, mine, pack, put, q, run, sac, spell, toHand, token, win } from './dsl';
import { card } from '../engine/registry';

const gyCosts = (g: import('../engine/game').Game, p: 0 | 1) => new Set(g.players[p].gy.map((r) => g.i(r).def.cost)).size;

/** Artifacts are slow on their own and absurd together. Five support slots force you to choose your engine. */
export const artifacts = pack('artifact', [
  creature("Tinker's Apprentice", 2, 2, 2, 'Mage', 'Arrival: Add an Artifact that costs 3 or less from your deck to your hand.', {
    play: [choose(q('deck', 'me', { type: 'artifact', maxCost: 3 }), 'best', 'Add which Artifact?'), toHand('t')],
    roles: ['starter', 'search'], also: ['machine', 'neutral'],
    use: 'Most build-around Artifacts cost 3 or less. This makes three copies feel like six.',
    risk: 'No target means a vanilla 2/2.',
  }),
  artifact('Grand Orrery', 3, 'Arrival and start of your turn: If you control another Artifact, draw a card and gain 1 energy.', {
    play: [iff((g, c) => g.artifacts(c.p).length >= 2, [draw(1), energy(1)])],
    triggers: [{ on: 'turnStart', cond: (g, c) => g.artifacts(c.p).length >= 2, do: [draw(1), energy(1)] }],
    aiValue: 2.5, roles: ['draw', 'ramp', 'build-around'],
    use: 'The heartbeat of the engine deck.',
    risk: 'Nothing at all without company, and it paints a target on the rest of the engine.',
  }),
  artifact('Clay Kiln', 2, 'Use (1): Summon a 2/2 Clay Golem with Guard.', {
    active: { label: 'Fire a golem', cost: 1, cond: (g, c) => g.hasRoom(c.p), do: [token('clay-golem', 1, { kw: kw('guard') })] },
    aiValue: 2.5, roles: ['tokens', 'build-around'], also: ['machine', 'ritual', 'beast'],
    use: 'A wall each turn for one energy, and also a Bolt-On host, a sacrifice, or a Banner carrier.',
    risk: 'Slow to pay off against rush decks.',
  }),
  artifact('Resonance Chamber', 4, 'Uses and triggered abilities of your other Artifacts happen twice. Arrivals do not.', {
    statics: [{ k: 'flag', f: 'doubleRelics' }],
    legendary: true, aiValue: 3, roles: ['build-around', 'copy'],
    use: 'Two golems, two draws, two sacrifices for the price of one.',
    risk: 'Does nothing alone and takes a support slot. Sacrifice-this abilities are not doubled.',
  }),
  spell('Wake the Workshop', 4, 'For each Artifact you control, summon a Machine with Attack and Health equal to its cost.', [
    run((g, c) => {
      for (const r of g.artifacts(c.p)) {
        const n = g.i(r).def.cost;
        const made = n ? g.token(card('living-relic'), c.p) : 0;
        if (made) {
          g.i(made).atkMod = n;
          g.i(made).hpMod = n;
        }
      }
    }),
  ], {
    needsRoom: true, aiWhen: (g, p) => g.artifacts(p).length >= 2,
    roles: ['finisher', 'tokens', 'build-around'], also: ['machine'],
    use: 'Your support row stands up and walks. The Artifacts stay in play.',
    risk: 'Needs three or more Artifacts to be worth a turn.',
  }),
  creature('Relic Golem', 6, 5, 6, 'Machine', 'Guard. Costs 1 less for each Artifact you control.', {
    kw: kw('guard'), selfCost: (g, p) => -g.artifacts(p).length,
    roles: ['defense', 'cost control', 'bridge'], also: ['machine'],
    use: 'Protects you while the engine warms up. A fine Bolt-On host.',
    risk: 'Overpriced if your Artifacts get destroyed.',
  }),
  artifact('The Complete Catalogue', 4, 'Start of your turn: If your graveyard holds cards of 9 different costs, you win.', {
    triggers: [{ on: 'turnStart', cond: (g, c) => gyCosts(g, c.p) >= 9, do: [win] }],
    legendary: true, aiValue: 1, aiProgress: (g, p) => (g.artifacts(p).some((r) => g.i(r).def.id === 'the-complete-catalogue') ? 1 : 0.4) * (gyCosts(g, p) / 9),
    roles: ['alt win', 'build-around'], also: ['undead', 'neutral', 'chaos'],
    use: 'Changes how you read every card in the game: what matters is the number in the corner.',
    risk: 'Your opponent gets a full turn to break the Artifact or banish your graveyard.',
  }),
  artifact('Cursed Idol', 2, 'Arrival: Your opponent takes control of this. Start of its controller\'s turn: They lose 1 health.', {
    play: [run((g, c) => {
      const foe = (1 - c.p) as 0 | 1;
      if (g.players[foe].support.length >= 5 || g.i(c.src).zone !== 'support') return;
      g.players[c.p].support = g.players[c.p].support.filter((r) => r !== c.src);
      g.players[foe].support.push(c.src);
      g.i(c.src).ctrl = foe;
      if (g.logs) g.note('effect', `${g.names[foe]} is stuck with the Cursed Idol.`, c.src);
    })],
    can: (g, p) => g.players[(1 - p) as 0 | 1].support.length < 5,
    triggers: [{ on: 'turnStart', do: [lose(1)] }],
    aiValue: -2, roles: ['burn', 'disruption'], also: ['blood', 'chaos'],
    use: 'Slow damage that also clogs a support slot. Three of them strangle a Trap deck.',
    risk: 'Your opponent can sacrifice it or profit from the health loss.',
  }),
  artifact('Twilight Hourglass', 3, 'Your start-of-turn abilities also trigger at the end of your turn.', {
    statics: [{ k: 'flag', f: 'twilight' }],
    legendary: true, aiValue: 2.5, roles: ['build-around', 'copy'], also: ['dragon', 'machine', 'beast', 'chaos'],
    use: 'A Clutch Egg hatches the turn you play it. Hoards, Wheels, Orreries and Warrens all run double shifts.',
    risk: 'Energy gained at end of turn is mostly wasted. Pick triggers that make things.',
  }),
  creature('Automaton Librarian', 3, 2, 4, 'Machine', 'After you play an Artifact, draw a card (twice per turn).', {
    triggers: [{ on: 'play', is: { type: 'artifact' }, max: 2, do: [draw(1)] }],
    aiValue: 1.5, roles: ['draw', 'build-around'], also: ['machine'],
    use: 'Artifacts replace themselves, so the engine assembles much faster.',
    risk: 'Must land before the Artifacts do.',
  }),
  spell('Melt Down', 1, 'Sacrifice an Artifact. Gain energy equal to its cost and draw a card.', [
    choose(q('artifacts', 'me'), 'fodder', 'Melt which Artifact?'),
    run((g, c) => { c.vars.n = c.t[0] ? g.i(c.t[0]).def.cost : 0; }), sac('t'), energy((_, c) => c.vars.n), draw(1),
  ], {
    aiWhen: (g, p) => g.players[p].hand.some((r) => g.cost(r) > g.players[p].energy),
    roles: ['extender', 'ramp', 'sac outlet'], also: ['spell', 'ritual', 'machine'],
    use: 'Turn a used-up Artifact into a burst turn, then bring it back with Junkyard Crane.',
    risk: 'You lose a permanent for a single turn.',
  }),
  artifact('Blank Relic', 2, 'Arrival: Become a copy of another Artifact in play.', {
    play: [choose(q('artifacts', 'any', { other: true }), 'best', 'Copy which Artifact?'), run((g, c) => {
      if (!c.t[0] || g.i(c.src).zone !== 'support') return;
      g.i(c.src).def = g.i(c.t[0]).def;
      if (g.logs) g.note('effect', `Blank Relic becomes ${g.name(c.t[0])}.`, c.src);
    })],
    can: (g) => g.artifacts(0).length + g.artifacts(1).length > 0,
    roles: ['copy', 'extender'], also: ['illusion'],
    use: 'A second copy of a legendary for 2 energy, even your opponent\'s.',
    risk: 'Unplayable first. Flags such as "trigger twice" don\'t stack.',
  }),
  creature('Warranty Clerk', 4, 3, 4, 'Warden', 'When one of your Artifacts goes from play to the graveyard, return it to your hand (once per turn).', {
    triggers: [{ on: 'toGy', is: { type: 'artifact' }, max: 1, cond: (_, c) => c.ev!.from === 'support', do: [toHand('it')] }],
    aiValue: 1.5, roles: ['recycling', 'build-around'], also: ['ritual', 'machine'],
    use: 'Spend a Hoard, Melt Down an Oubliette, destroy a Censer: everything is under warranty.',
    risk: 'Enemy removal simply aims at the Clerk first.',
  }),
  artifact('Stair of Ages', 3, 'Use (0): Sacrifice a creature. Summon a creature that costs exactly 1 more from your deck.', {
    active: { label: 'Climb', cost: 0, do: [
      choose(mine(), 'fodder', 'Sacrifice which creature?'), run((g, c) => { c.vars.n = c.t[0] ? g.i(c.t[0]).def.cost + 1 : -1; }), sac('t'),
      choose(q('deck', 'me', { type: 'creature', cost: (_, c) => c.vars.n }), 'best', 'Summon which creature?'), put('t'),
    ] },
    legendary: true, aiValue: 3, roles: ['build-around', 'search', 'sac outlet'], also: ['dragon', 'undead', 'ritual', 'neutral'],
    use: 'The purest deckbuilding puzzle here: one well-chosen creature per cost, each arriving on the next step.',
    risk: 'Once per turn, one copy, and a missing step wastes the sacrifice.',
  }),
  artifact('Slingshot Tower', 3, 'Use (1): Sacrifice a creature. Deal damage equal to its Attack to any target.', {
    active: { label: 'Launch', cost: 1, do: [
      choose(mine(), 'fodder', 'Launch which creature?', { as: 'ammo' }), run((g, c) => { const r = c.named.ammo[0]; c.vars.a = r ? g.atk(r) : 0; }), sac({ named: 'ammo' }),
      choose(anything, 'harm', 'Hit which target?'), dmg((_, c) => c.vars.a, 't'),
    ] },
    aiValue: 2, roles: ['sac outlet', 'burn', 'finisher', 'build-around'], also: ['ritual', 'illusion', 'blood', 'beast'],
    use: 'Fires tokens, Fleeting copies, stolen creatures and one enormous final boss.',
    risk: 'One shot per turn and it costs a body.',
  }),
]);

