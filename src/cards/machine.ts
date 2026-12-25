import {
  artifact, banish, buff, cheaper, choose, count, create, creature, dmg, draw, energy, enemyHero, grant, kw, others, pack, q, run, sac,
  spell, toHand, token, upTo,
} from './dsl';
import { KW } from '../engine/types';

/** Machines are modular. Bolt-Ons go to the graveyard once attached, which is where the big frames look for them. */
export const machine = pack('machine', [
  creature('Tin Pup', 1, 1, 2, ['Machine', 'Beast'], 'Bolt-On. Last Breath: Add a Spare Part to your hand.', {
    kw: kw('bolton'), lastBreath: [create('spare-part')],
    roles: ['starter', 'bridge'], also: ['beast', 'spell'],
    use: 'A body, an upgrade, or a future free spell. Spare Parts cost 0 and count for Surge.',
    risk: 'Low impact by itself.',
  }),
  creature('Arc Cannon', 2, 2, 1, 'Machine', 'Bolt-On, Reach. When this attacks, deal 1 damage to the enemy hero.', {
    kw: kw('bolton', 'reach'), triggers: [{ on: 'attack', self: true, do: [dmg(1, enemyHero)] }],
    roles: ['extender', 'burn'],
    use: 'Bolt several onto one Machine: the pings stack, and Reach lets it fire from safety.',
    risk: 'Everything rides on one creature.',
  }),
  creature('Bulwark Plating', 2, 0, 3, 'Machine', 'Bolt-On, Guard, Shield.', {
    kw: kw('bolton', 'guard', 'shield'), roles: ['defense', 'extender'], also: ['trap'],
    use: 'Protects a fragile engine, or makes your biggest Machine a wall with a free hit.',
    risk: 'Zero Attack. Inversion turns it into nothing.',
  }),
  creature('Siphon Coil', 3, 1, 3, 'Machine', 'Bolt-On, Drain.', {
    kw: kw('bolton', 'drain'), roles: ['healing', 'extender'], also: ['blood', 'weather'],
    use: 'Drain scales with whatever it is bolted to. Heals trigger Rainsinger.',
    risk: 'Slow as a creature.',
  }),
  creature('Overclocker', 3, 2, 3, 'Machine', 'Arrival: Gain 1 energy for each other Machine you control (up to 3).', {
    play: [energy(upTo(3, count(others({ tribe: 'Machine' }))))],
    roles: ['extender', 'ramp'], also: ['artifact', 'illusion'],
    use: 'Free, or better than free, on a built-up board. Bounce it or copy it for burst energy.',
    risk: 'Useless first card on the board.',
  }),
  creature('Static Dynamo', 3, 0, 4, 'Machine', 'Arrival and start of your turn: Gain 1 energy.', {
    play: [energy(1)], triggers: [{ on: 'turnStart', do: [energy(1)] }],
    aiValue: 3.5, roles: ['ramp', 'starter'], also: ['artifact', 'dragon', 'ritual'],
    use: 'Any expensive deck wants this in the Backline. Bolt-Ons turn the battery into a fighter later.',
    risk: 'No Attack, no pressure. Opponents who race ignore it.',
  }),
  artifact('Blueprint Wall', 2, 'When you bolt something on, draw a card (twice per turn).', {
    triggers: [{ on: 'bolt', max: 2, do: [draw(1)] }],
    aiValue: 1.5, roles: ['draw', 'build-around'], also: ['artifact'],
    use: 'Keeps the parts flowing. Bolt-Ons become cantrips.',
    risk: 'Dead without Machines on board to bolt to.',
  }),
  creature('Junkyard Crane', 3, 3, 2, 'Machine', 'Arrival: Return a Machine or Artifact from your graveyard to your hand.', {
    play: [choose(q('gy', 'me', { fn: (g, i) => g.i(i).def.type === 'artifact' || g.i(i).def.tribes.includes('Machine') }), 'best', 'Return which card?'), toHand('t')],
    roles: ['recycling', 'extender'], also: ['artifact', 'undead'],
    use: 'Used Bolt-Ons, spent Hoards and fallen frames all come back.',
    risk: 'Just a 3/2 if played on curve.',
  }),
  creature('Colossus Frame', 6, 4, 6, 'Machine', 'Guard. Arrival: Banish up to 2 Bolt-Ons from your graveyard and attach them to this.', {
    kw: kw('guard'),
    play: [
      choose(q('gy', 'me', { kw: 'bolton' }), 'best', 'Attach up to 2 Bolt-Ons', { n: 2, opt: true }),
      banish('t'), run((g, c) => { for (const r of c.t) if (g.i(c.src).zone === 'board') g.attach(c.src, g.i(r).def); }),
    ],
    roles: ['finisher', 'build-around'], also: ['undead'],
    use: 'Mill or use up your parts first, then assemble them all at once with no energy cost.',
    risk: 'All parts are gone for good if the Colossus is answered.',
  }),
  spell('Strip for Parts', 1, 'Sacrifice a creature or Artifact. Draw a card and add 2 Spare Parts to your hand.', [
    choose(q('permanents', 'me'), 'fodder', 'Sacrifice…'), sac('t'), draw(1), create('spare-part', 2),
  ], {
    roles: ['sac outlet', 'extender', 'bridge'], also: ['spell', 'artifact', 'ritual', 'undead'],
    use: 'Three cards out of one body, two of them free spells. Loves anything with a Last Breath.',
    risk: 'You must have something worth less than three small cards.',
  }),
  creature('Boiler Foreman', 4, 3, 4, 'Machine', 'Whenever you sacrifice something, gain 1 energy (3 times per turn).', {
    triggers: [{ on: 'sacrifice', max: 3, do: [energy((_, c) => c.ev!.n)] }],
    aiValue: 1.5, roles: ['ramp', 'build-around', 'bridge'], also: ['ritual', 'undead', 'blood'],
    use: 'Turns rituals and altars into free actions. The bridge between Machines and anything that burns creatures.',
    risk: 'Needs both fodder and an outlet.',
  }),
  creature('Cogling Press', 5, 3, 5, 'Machine', 'End of your turn: Summon a 1/1 Cogling with this creature\'s keywords.', {
    triggers: [{ on: 'turnEnd', do: [token('cogling'), run((g, c) => {
      for (const r of c.last) if (g.i(c.src).zone === 'board') g.addKw(r, g.kws(c.src) & ~(KW.bolton | KW.fleeting));
    })] }],
    aiValue: 3, roles: ['tokens', 'build-around'], also: ['beast', 'ritual'],
    use: 'Bolt on Plating and every Cogling arrives with Guard and Shield. Bolt on a Cannon and they all have Reach.',
    risk: 'Slow and very killable.',
  }),
  creature('Gestalt Prime', 5, 2, 2, 'Machine', 'Arrival: Sacrifice any number of your other Machines. Gain their Attack, Health, keywords and abilities.', {
    legendary: true,
    play: [
      choose(others({ tribe: 'Machine' }), 'fodder', 'Fuse which Machines?', { n: 5, opt: true }),
      run((g, c) => {
        c.vars.a = c.t.reduce((s, r) => s + g.atk(r), 0);
        c.vars.h = c.t.reduce((s, r) => s + g.hp(r), 0);
      }),
      grant('self', 't'), sac('t'), buff('self', (_, c) => c.vars.a, (_, c) => c.vars.h),
    ],
    roles: ['finisher', 'build-around', 'sac outlet', 'high risk'], also: ['ritual'],
    use: 'Fuses a board into one titan, and still pays out every sacrifice and Last Breath trigger on the way.',
    risk: 'All eggs, one basket: a single Toadstool Hex undoes everything.',
  }),
  creature('Scrap Magnet', 4, 3, 3, 'Machine', 'Arrival: If you have a free support slot, take control of an enemy Artifact.', {
    play: [choose(q('artifacts', 'opp'), 'harm', 'Steal which Artifact?'), run((g, c) => {
      const r = c.t[0];
      if (!r || g.i(r).zone !== 'support') return;
      const me = g.players[c.p];
      if (me.support.length >= 5) return;
      const from = g.players[g.i(r).ctrl];
      from.support = from.support.filter((x) => x !== r);
      g.i(r).ctrl = c.p;
      me.support.push(r);
      if (g.logs) g.note('effect', `${g.names[c.p]} takes ${g.name(r)}.`, r);
    })],
    roles: ['tech', 'disruption'], also: ['artifact', 'illusion'],
    use: 'Best answer to Artifact engines: keep the engine.',
    risk: 'A small body against decks without Artifacts.',
  }),
  spell('Rush Order', 3, 'Summon two 1/1 Coglings. Machines in your hand cost 1 less.', [
    token('cogling', 2), cheaper(q('hand', 'me', { tribe: 'Machine' }), -1),
  ], {
    roles: ['tokens', 'cost control', 'extender'], also: ['beast', 'spell'],
    use: 'Hosts for your Bolt-Ons and a permanent discount on everything Machine you are holding.',
    risk: 'Low tempo if your hand is empty.',
  }),
]);

