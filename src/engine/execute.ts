import { card } from './registry';
import { RULES, ctxFor, cloneCtx, other, type Game } from './game';
import { KW, heroRef, isHero, type Ctx, type Op, type PlayerId, type Ref } from './types';

/** Runs one effect primitive. New cards combine these; only genuinely new verbs need a new case. */
export function execute(g: Game, op: Op, c: Ctx): void {
  const p = c.p;
  const foe = other(p);
  const me = g.players[p];
  const sides = (who: 'me' | 'opp' | 'any'): PlayerId[] => (who === 'me' ? [p] : who === 'opp' ? [foe] : [p, foe]);
  const onBoard = (r: Ref) => !isHero(r) && r > 0 && g.i(r).zone === 'board';

  switch (op.op) {
    case 'draw': {
      const got: Ref[] = [];
      for (const q of sides(op.who)) got.push(...g.draw(q, g.num(op.n, c)));
      c.last = got;
      return;
    }
    case 'dmg': {
      const n = g.num(op.n, c);
      if (op.split) {
        for (let k = 0; k < n; k++) {
          const list = g.sel(op.to, c).filter((r) => isHero(r) || (onBoard(r) && g.hp(r) > 0));
          if (!list.length) return;
          g.damage(c.src, list[g.int(list.length)], 1);
        }
        return;
      }
      for (const r of g.sel(op.to, c)) g.damage(c.src, r, n);
      return;
    }
    case 'heal': {
      const n = g.num(op.n, c);
      for (const r of g.sel(op.to, c)) g.heal(r, n);
      return;
    }
    case 'lose':
      for (const q of sides(op.who)) g.loseHp(q, g.num(op.n, c));
      return;
    case 'buff': {
      const a = g.num(op.atk, c);
      const h = g.num(op.hp, c);
      for (const r of g.sel(op.to, c)) {
        if (!onBoard(r)) continue;
        const x = g.i(r);
        if (op.temp) {
          x.tAtk += a;
          x.tHp += h;
          x.tKw |= op.kw;
        } else {
          x.atkMod += a;
          x.hpMod += h;
          x.kw |= op.kw;
        }
        if (g.logs && (a || h)) g.note('effect', `${x.def.name} gets ${sign(a)}/${sign(h)}${op.temp ? ' this turn' : ''}.`, c.src, r);
      }
      return;
    }
    case 'setStats': {
      const a = g.num(op.atk, c);
      const h = g.num(op.hp, c);
      for (const r of g.sel(op.to, c)) {
        if (!onBoard(r)) continue;
        const x = g.i(r);
        x.setAtk = a;
        x.setHp = h;
        x.atkMod = x.hpMod = x.dmg = 0;
        if (g.logs) g.note('effect', `${x.def.name} becomes ${a}/${h}.`, c.src, r);
      }
      return;
    }
    case 'destroy': {
      const list = g.sel(op.to, c).filter((r) => !isHero(r));
      c.last = g.kill(list.filter(onBoard), false);
      for (const r of list) if (g.i(r).zone === 'support' || g.i(r).zone === 'field') {
        if (g.logs) g.note('death', `${g.name(r)} is destroyed.`, r);
        g.toZone(r, 'gy');
        c.last.push(r);
      }
      return;
    }
    case 'sac': {
      const list = g.sel(op.to, c).filter((r) => !isHero(r) && g.i(r).ctrl === p);
      c.last = g.kill(list.filter(onBoard), true);
      for (const r of list) if (g.i(r).zone === 'support') {
        if (g.logs) g.note('death', `${g.name(r)} is sacrificed.`, r);
        g.toZone(r, 'gy');
        g.emit('sacrifice', p, r, 1);
        c.last.push(r);
      }
      return;
    }
    case 'banish':
      c.last = g.sel(op.to, c).filter((r) => !isHero(r) && g.i(r).zone !== 'void' && g.i(r).zone !== 'banished');
      for (const r of c.last) {
        if (g.logs) g.note('effect', `${g.name(r)} is banished.`, r);
        g.toZone(r, 'banished');
      }
      return;
    case 'bounce':
      c.last = g.sel(op.to, c).filter((r) => !isHero(r) && ['board', 'support', 'field'].includes(g.i(r).zone));
      for (const r of c.last) {
        const x = g.i(r);
        if (g.logs) g.note('effect', `${x.def.name} returns to its owner's hand.`, r);
        // Board tokens dissolve rather than becoming cards.
        g.toZone(r, x.isToken ? 'gy' : 'hand');
        if (x.zone === 'hand') {
          if (op.temp) x.tCost += op.cost;
          else x.costMod += op.cost;
        }
      }
      return;
    case 'token': {
      const n = g.num(op.n, c);
      const made: Ref[] = [];
      for (const q of sides(op.who)) for (let k = 0; k < n; k++) {
        const r = g.token(card(typeof op.id === 'string' ? op.id : op.id(g, c)), q, op.row);
        if (!r) break;
        const x = g.i(r);
        x.kw |= op.kw;
        x.atkMod += g.num(op.atk, c);
        x.hpMod += g.num(op.hp, c);
        made.push(r);
      }
      c.last = made;
      return;
    }
    case 'put': {
      const made: Ref[] = [];
      for (const r of g.sel(op.from, c)) {
        const x = g.i(r);
        if (x.def.type !== 'creature' || x.zone === 'board' || x.zone === 'void' || x.zone === 'banished') continue;
        const from = x.zone;
        const slot = g.autoSlot(p, x.def);
        if (slot < 0) break;
        if (g.logs) g.note('summon', `${x.def.name} is summoned from ${from === 'gy' ? 'the graveyard' : `the ${from}`}.`, r);
        g.enter(r, p, slot, from);
        x.kw |= op.kw;
        x.atkMod += g.num(op.atk, c);
        x.hpMod += g.num(op.hp, c);
        made.push(r);
      }
      c.last = made;
      return;
    }
    case 'toHand':
      // What was banished stays banished, even if it left play as part of the same event.
      c.last = g.sel(op.from, c).filter((r) => !isHero(r) && !['void', 'hand', 'banished'].includes(g.i(r).zone));
      for (const r of c.last) {
        if (g.logs) g.note('draw', `${g.names[g.i(r).owner]} adds ${g.name(r)} to hand.`, r, undefined, undefined, g.i(r).zone === 'deck' ? foe : undefined);
        g.toZone(r, 'hand');
        if (g.i(r).zone === 'hand') g.i(r).costMod += op.cost;
      }
      return;
    case 'toDeck': {
      const list = g.sel(op.from, c).filter((r) => !isHero(r) && !['void', 'deck', 'banished'].includes(g.i(r).zone));
      const k = list.length;
      for (const r of list) {
        if (g.logs) g.note('effect', `${g.i(r).zone === 'hand' ? 'A card' : g.name(r)} is shuffled into ${g.names[g.i(r).owner]}'s deck.`);
        g.toZone(r, g.i(r).isToken && g.i(r).zone !== 'hand' ? 'gy' : 'deck');
      }
      if (k) {
        g.shuffleDeck(p);
        for (const r of list) g.emit('shuffle', p, r, 1);
      }
      c.last = list;
      return;
    }
    case 'mill': {
      const n = g.num(op.n, c);
      c.last = [];
      for (const q of sides(op.who)) for (let k = 0; k < n; k++) {
        const d = g.players[q].deck;
        const r = d[d.length - 1];
        if (!r) break;
        if (g.logs) g.note('effect', `${g.name(r)} goes from deck to graveyard.`, r);
        g.toZone(r, 'gy');
        c.last.push(r);
      }
      return;
    }
    case 'toGy':
      c.last = g.sel(op.from, c).filter((r) => !isHero(r) && g.i(r).zone !== 'gy' && g.i(r).zone !== 'void');
      for (const r of c.last) {
        if (g.logs) g.note('effect', `${g.name(r)} goes to the graveyard.`, r);
        g.toZone(r, 'gy');
      }
      return;
    case 'discard':
      c.last = g.sel(op.from, c).filter((r) => !isHero(r) && g.i(r).zone === 'hand');
      for (const r of c.last) {
        const q = g.i(r).owner;
        if (g.logs) g.note('effect', `${g.names[q]} discards ${g.name(r)}.`, r);
        g.toZone(r, 'gy');
        g.emit('discard', q, r, 1);
      }
      return;
    case 'create': {
      const made: Ref[] = [];
      for (const q of sides(op.who)) for (let k = 0, n = g.num(op.n, c); k < n; k++) {
        const id = typeof op.id === 'string' ? op.id : op.id(g, c);
        if (!id) continue;
        made.push(g.addCard(card(id), q, op.to, op.cost));
        if (g.logs) g.note('effect', op.to === 'hand' ? `${g.names[q]} receives ${card(id).name}.` : `${card(id).name} is shuffled into ${g.names[q]}'s deck.`);
      }
      if (op.to === 'deck' && made.length) {
        g.shuffleDeck(p);
        for (const r of made) g.emit('shuffle', p, r, 1);
      }
      c.last = made;
      return;
    }
    case 'copyCard': {
      const made: Ref[] = [];
      const n = g.num(op.n, c);
      for (const r of g.sel(op.from, c)) {
        if (isHero(r)) continue;
        const x = g.i(r);
        for (let k = 0; k < n; k++) {
          if (op.to === 'board') {
            const y = g.token(x.def, p);
            if (!y) break;
            const z = g.i(y);
            z.kw |= op.kw;
            if (op.asIs && x.zone === 'board') {
              z.atkMod = x.atkMod;
              z.hpMod = x.hpMod;
              z.setAtk = x.setAtk;
              z.setHp = x.setHp;
              z.kw = (x.kw & ~KW.fleeting) | op.kw;
              z.grants = x.grants;
              z.silenced = x.silenced;
            }
            if (op.stats) [z.setAtk, z.setHp] = op.stats;
            made.push(y);
          } else {
            made.push(g.addCard(x.def, p, op.to, op.cost));
            if (g.logs) g.note('effect', `A copy of ${x.def.name} goes to ${g.names[p]}'s ${op.to}.`);
          }
        }
      }
      if (op.to === 'deck' && made.length) {
        g.shuffleDeck(p);
        for (const r of made) g.emit('shuffle', p, r, 1);
      }
      c.last = made;
      return;
    }
    case 'transform':
      for (const r of g.sel(op.to, c)) {
        if (!onBoard(r)) continue;
        const id = typeof op.id === 'string' ? op.id : op.id(g, c, r);
        if (id) g.transform(r, card(id));
      }
      return;
    case 'become': {
      const like = g.sel(op.like, c)[0];
      if (!like || !onBoard(like)) return;
      const y = g.i(like);
      for (const r of g.sel(op.to, c)) {
        if (!onBoard(r) || r === like) continue;
        const x = g.i(r);
        const fleeting = (x.kw | x.tKw) & KW.fleeting;
        g.transform(r, y.def);
        x.atkMod = y.atkMod;
        x.hpMod = y.hpMod;
        x.setAtk = y.setAtk;
        x.setHp = y.setHp;
        x.kw = (y.kw & ~KW.fleeting) | fleeting;
        x.grants = y.grants;
      }
      return;
    }
    case 'evolve': {
      const made: Ref[] = [];
      for (const r of g.sel(op.to, c)) if (onBoard(r)) made.push(g.evolve(r, g.num(op.n, c)));
      c.last = made;
      return;
    }
    case 'energy': g.gain(p, g.num(op.n, c)); return;
    case 'store': {
      const n = g.num(op.n, c);
      me.stored += n;
      if (g.logs && n > 0) g.note('effect', `${g.names[p]} stores ${n} energy for next turn.`);
      return;
    }
    case 'cost':
      for (const r of g.sel(op.to, c)) {
        if (isHero(r)) continue;
        const x = g.i(r);
        const n = g.num(op.n, c);
        if (op.set) {
          x.costSet = n;
          x.costMod = 0;
        } else if (op.temp) x.tCost += n;
        else x.costMod += n;
      }
      return;
    case 'freeze':
      for (const r of g.sel(op.to, c)) {
        if (!onBoard(r)) continue;
        const x = g.i(r);
        x.frozen = x.ctrl === g.active ? g.turn + 2 : g.turn + 1;
        if (g.logs) g.note('effect', `${x.def.name} is Frozen.`, c.src, r);
        g.emit('freeze', x.ctrl, r, 1);
      }
      return;
    case 'silence':
      for (const r of g.sel(op.to, c)) {
        if (!onBoard(r)) continue;
        const x = g.i(r);
        x.silenced = true;
        x.kw = x.tKw = 0;
        x.atkMod = Math.min(0, x.atkMod);
        const hp = g.hp(r);
        x.hpMod = Math.min(0, x.hpMod);
        const max = (x.setHp >= 0 ? x.setHp : x.def.hp) + x.hpMod;
        x.dmg = max - Math.min(hp, max);
        x.grants = [];
        if (g.logs) g.note('effect', `${x.def.name} is Silenced.`, c.src, r);
      }
      return;
    case 'steal':
      for (const r of g.sel(op.to, c)) if (onBoard(r)) g.steal(r, p, op.temp);
      return;
    case 'setField': {
      const id = op.id(g, c);
      if (!id || (g.field && g.i(g.field).def.id === id)) return;
      const x = g.make(card(id), p, 'limbo', true);
      g.placeField(x.iid, p);
      return;
    }
    case 'choose': {
      let list = g.candidates(op.from, c).filter((r) => g.choosable(r, c));
      // Identical cards in a deck or graveyard are the same choice.
      const zone = op.from.zone;
      if (g.num(op.n, c) === 1 && (zone === 'deck' || zone === 'gy')) {
        const seen = new Set<string>();
        list = list.filter((r) => {
          const id = g.i(r).def.id + g.i(r).owner;
          return !seen.has(id) && !!seen.add(id);
        });
      }
      if (op.sample) list = g.sample(list, op.sample);
      // Searching must not give away the order of the deck.
      if (zone === 'deck' || zone === 'library') list.sort((a, b) => {
        const [x, y] = [g.i(a), g.i(b)];
        return Number(x.zone === 'deck') - Number(y.zone === 'deck') || x.def.cost - y.def.cost || (x.def.name < y.def.name ? -1 : x.def.name > y.def.name ? 1 : a - b);
      });
      c.t = [];
      const n = Math.min(g.num(op.n, c), list.length);
      if (n <= 0) {
        if (op.as) c.named[op.as] = [];
        return;
      }
      if (c.auto || g.active !== p || (!op.optional && list.length <= n)) {
        const auto = c.auto || g.active !== p;
        for (let k = 0; k < n; k++) {
          const r = auto ? g.autoPick(list, op.intent, p) : list[0];
          if (auto && op.optional && op.intent === 'fodder') break;
          c.t.push(r);
          list = list.filter((x) => x !== r);
        }
        if (op.as) c.named[op.as] = c.t.slice();
        return;
      }
      g.want = n;
      g.wantAs = op.as ?? '';
      g.pending = {
        p, prompt: op.prompt, kind: 'cards', options: list, labels: [], optional: op.optional,
        intent: op.intent, src: c.src, cancelable: g.effects === 0 && !op.sample,
      };
      return;
    }
    case 'discover': {
      const ids = g.sample([...new Set(op.pool(g, c))], op.n);
      if (!ids.length) {
        c.defs = [];
        return;
      }
      if (c.auto || g.active !== p) {
        c.defs = [ids[0]];
        return;
      }
      g.pending = {
        p, prompt: op.prompt, kind: 'defs', options: ids.map((_, k) => k), labels: ids, optional: false,
        intent: 'best', src: c.src, cancelable: false,
      };
      return;
    }
    case 'modes': {
      const options = op.opts.map((_, k) => k).filter((k) => !op.opts[k].when || op.opts[k].when!(g, c));
      if (!options.length) return;
      if (options.length === 1 || c.auto || g.active !== p) {
        g.queue.unshift({ ops: op.opts[options[0]].ops, pc: 0, c });
        return;
      }
      g.pending = {
        p, prompt: op.prompt, kind: 'modes', options, labels: op.opts.map((o) => o.label), optional: false,
        intent: 'best', src: c.src, cancelable: g.effects === 0,
      };
      return;
    }
    case 'if': {
      const ops = op.cond(g, c) ? op.then : op.else;
      if (ops?.length) g.queue.unshift({ ops, pc: 0, c });
      return;
    }
    case 'times': {
      const n = Math.min(12, g.num(op.n, c));
      for (let k = 0; k < n; k++) g.queue.unshift({ ops: op.ops, pc: 0, c });
      return;
    }
    case 'each': {
      const list = g.sel(op.of, c);
      const frames = list.map((r) => {
        const x = cloneCtx(c);
        x.each = r;
        return { ops: op.ops, pc: 0, c: x };
      });
      g.queue.unshift(...frames);
      return;
    }
    case 'counter':
      for (const r of g.sel(op.to, c)) if (r > 0) g.i(r).counters = Math.max(0, g.i(r).counters + g.num(op.n, c));
      return;
    case 'roll': {
      let n = 1 + g.int(6);
      const lucky = g.flag(p, 'luckyRolls');
      if (lucky) n = Math.max(n, 1 + g.int(6));
      c.vars.roll = n;
      if (g.logs) g.note('roll', `${g.names[p]} rolls a ${n}${lucky ? ' (best of two)' : ''}.`, c.src, undefined, n);
      g.emit('roll', p, c.src, n);
      return;
    }
    case 'later': g.delayed.push({ when: op.when, p, ops: op.ops, c: cloneCtx(c) }); return;
    case 'grant': {
      const fixed = typeof op.from === 'object' && 'id' in op.from ? card(op.from.id) : null;
      const from = fixed ? [] : g.sel(op.from as Exclude<typeof op.from, { id: string }>, c).filter((r) => !isHero(r) && !g.i(r).silenced);
      const defs = fixed ? [fixed] : from.flatMap((r) => [g.i(r).def, ...g.i(r).grants]);
      // Creatures in play teach the keywords they have now, including those they picked up.
      const words = fixed ? fixed.kw : from.reduce((k, r) => k | (g.i(r).zone === 'board' ? g.i(r).kw : g.i(r).def.kw), 0);
      for (const r of g.sel(op.to, c)) {
        if (!onBoard(r)) continue;
        const x = g.i(r);
        const fresh = defs.filter((d) => d.triggers.length || d.statics.length || d.lastBreath || d.active);
        x.grants = x.grants.concat(fresh).slice(0, 10);
        x.kw |= words & ~(KW.fleeting | KW.bolton);
      }
      return;
    }
    case 'negate': {
      const f = g.queue.find((q) => q.kind === 'spell' || q.kind === 'attack');
      if (!f) return;
      g.queue = g.queue.filter((q) => q.c !== f.c);
      if (f.kind === 'spell') {
        if (g.logs) g.note('trap', `${g.name(f.c.src)} is negated.`, f.c.src);
        g.toZone(f.c.src, 'gy');
      } else if (g.logs) g.note('trap', `The attack is stopped.`, f.c.src);
      return;
    }
    case 'endTurn':
      if (g.logs) g.note('effect', `${g.names[g.active]}'s turn ends.`);
      g.endTurn();
      return;
    case 'win': g.finish(p, g.name(c.src)); return;
    case 'ready':
      for (const r of g.sel(op.to, c)) if (onBoard(r)) {
        g.i(r).attacks = 0;
        g.i(r).since = 0;
      }
      return;
    case 'moveRow':
      for (const r of g.sel(op.to, c)) {
        if (!onBoard(r)) continue;
        const x = g.i(r);
        const to = g.freeSlot(x.ctrl, x.slot < 3 ? 1 : 0);
        if (to < 0) continue;
        g.players[x.ctrl].slots[x.slot] = 0;
        g.players[x.ctrl].slots[to] = r;
        x.slot = to;
        if (g.logs) g.note('move', `${x.def.name} is moved to the ${to < 3 ? 'Frontline' : 'Backline'}.`, r);
        g.emit('move', x.ctrl, r, 1);
      }
      return;
    case 'swapStats':
      for (const r of g.sel(op.to, c)) {
        if (!onBoard(r)) continue;
        const x = g.i(r);
        const [a, h] = [g.hp(r), g.atk(r)];
        x.setAtk = Math.max(0, a - x.aAtk);
        x.setHp = Math.max(0, h - x.aHp);
        x.atkMod = x.hpMod = x.tAtk = x.tHp = x.dmg = 0;
        if (g.logs) g.note('effect', `${x.def.name} is inverted to ${a}/${h}.`, c.src, r);
      }
      return;
    case 'fight': {
      const a = g.sel(op.a, c)[0];
      const b = g.sel(op.b, c)[0];
      if (!a || !b || a === b || !onBoard(a) || !onBoard(b)) return;
      const [x, y] = [g.atk(a), g.atk(b)];
      if (g.logs) g.note('attack', `${g.name(a)} fights ${g.name(b)}.`, a, b);
      g.damage(a, b, x);
      g.damage(b, a, y);
      return;
    }
    case 'setTrap':
      c.last = [];
      for (const r of g.sel(op.from, c)) {
        if (g.players[p].support.length >= RULES.support) break;
        g.toZone(r, 'support');
        if (g.logs) g.note('effect', `${g.names[p]} sets a card face-down.`);
        c.last.push(r);
      }
      return;
    case 'encore':
      // Never copies another Encore: two of them would copy each other forever.
      for (const id of me.spellIds.filter((s) => s !== 'encore').slice(-3)) {
        const x = ctxFor(c.src, p);
        x.auto = true;
        g.queue.push({ ops: card(id).play ?? [], pc: 0, c: x });
      }
      return;
    case 'as': {
      const x = cloneCtx(c);
      if (c.ev) x.p = c.ev.p;
      g.queue.unshift({ ops: op.ops, pc: 0, c: x });
      return;
    }
    case 'do': op.fn(g, c); return;

    // ---- turn and combat steps ----
    case '_spellStart': g.emit('spellDeclare', p, c.src, me.spells); return;
    case '_spellEnd': {
      const x = g.i(c.src);
      if (x.zone === 'limbo') g.toZone(c.src, 'gy');
      me.spellIds.push(x.def.id);
      g.emit('spell', p, c.src, me.spells);
      return;
    }
    case '_attackStart': g.emit('attack', p, c.src, 1, undefined, c.t[0]); return;
    case '_strike': strike(g, c); return;
    case '_emit':
      if (op.ev === 'turnEnd') {
        if (g.logs) g.note('turn', `${g.names[p]} ends the turn.`);
        flushDelayed(g, 'turnEnd', p);
        if (g.flag(p, 'twilight')) startTriggers(g, p);
      }
      if (op.ev === 'turnStart') flushDelayed(g, 'myTurnStart', p);
      g.emit(op.ev, p, 0, g.turn);
      return;
    case '_cleanup': cleanup(g); return;
    case '_nextTurn': {
      g.active = other(g.active);
      g.turn++;
      if (g.turn > RULES.turnCap) {
        const [a, b] = g.players;
        g.finish(a.hp === b.hp ? 'draw' : a.hp > b.hp ? 0 : 1, 'the final bell');
        return;
      }
      g.deathsThisTurn = 0;
      for (const pl of g.players) {
        pl.cards = pl.spells = pl.lost = pl.sacs = pl.nextCreatureDiscount = 0;
        pl.spellIds = [];
        pl.moved = pl.bodies = 0;
        pl.truce = false;
        pl.usedGyCreature = pl.usedHealth = false;
        for (const r of [...pl.slots, ...pl.support]) if (r) {
          const x = g.i(r);
          x.attacks = 0;
          x.usedActive = false;
          x.trig = x.trigBy = 0;
        }
      }
      if (g.field) g.i(g.field).trig = g.i(g.field).trigBy = 0;
      const pl = g.players[g.active];
      pl.maxEnergy = Math.min(RULES.maxEnergy, pl.maxEnergy + 1);
      pl.energy = Math.min(RULES.maxEnergy, pl.maxEnergy + pl.stored);
      pl.stored = 0;
      if (g.logs) g.note('turn', `Turn ${g.turn}: ${g.names[g.active]} has ${pl.energy} energy.`);
      return;
    }
    // Whoever goes first skips the first draw. With the second player's extra card and energy
    // this keeps the first-player win rate near 50% in simulation.
    case '_turnDraw': if (g.turn > 1) g.draw(g.active, 1); return;
  }
}

const sign = (n: number) => (n < 0 ? `${n}` : `+${n}`);

function flushDelayed(g: Game, when: 'myTurnStart' | 'turnEnd', p: PlayerId) {
  const due = g.delayed.filter((d) => d.when === when && (when === 'turnEnd' || d.p === p));
  if (!due.length) return;
  g.delayed = g.delayed.filter((d) => !due.includes(d));
  for (const d of due) g.queue.push({ ops: d.ops, pc: 0, c: d.c });
}

/** Twilight Hourglass: replays one player's own start-of-turn abilities. */
function startTriggers(g: Game, p: PlayerId) {
  for (const r of [...g.creatures(p), ...g.artifacts(p)]) {
    const x = g.i(r);
    if (x.silenced) continue;
    for (const d of [x.def, ...x.grants]) for (const t of d.byEvent.turnStart ?? []) {
      if (t.zone || (t.who ?? 'me') === 'opp') continue;
      const c = ctxFor(r, p);
      c.ev = { type: 'turnStart', p, i: 0, n: g.turn };
      if (t.cond && !t.cond(g, c)) continue;
      g.queue.push({ ops: t.do, pc: 0, c, kind: 'trigger' });
      if (x.def.type === 'artifact' && g.flag(p, 'doubleRelics', r)) g.queue.push({ ops: t.do, pc: 0, c: cloneCtx(c), kind: 'trigger' });
    }
  }
}

function strike(g: Game, c: Ctx) {
  const a = c.src;
  const t = c.t[0];
  const x = g.i(a);
  if (x.zone !== 'board' || x.ctrl !== c.p || x.frozen) return;
  const n = g.atk(a);
  if (isHero(t)) {
    g.damage(a, t, n);
    return;
  }
  const y = g.i(t);
  if (y.zone !== 'board' || y.ctrl === c.p) return;
  const back = g.atk(t);
  const spill = g.has(a, KW.overrun) && !g.has(t, KW.shield) ? n - g.hp(t) : 0;
  g.damage(a, t, spill > 0 ? n - spill : n);
  g.damage(t, a, back);
  if (spill > 0) g.damage(a, heroRef(y.ctrl), spill);
}

function cleanup(g: Game) {
  const fading: Ref[] = [];
  for (const p of [0, 1] as PlayerId[]) {
    const keep = g.flag(p, 'keepFleeting');
    for (const r of g.creatures(p)) {
      if (!g.has(r, KW.fleeting)) continue;
      if (keep) {
        g.i(r).kw &= ~KW.fleeting;
        g.i(r).tKw &= ~KW.fleeting;
      } else fading.push(r);
    }
  }
  if (fading.length) g.kill(fading, false);
  for (const p of [0, 1] as PlayerId[]) {
    for (const r of g.creatures(p)) {
      const x = g.i(r);
      x.tAtk = x.tHp = x.tKw = 0;
      if (x.frozen && x.frozen <= g.turn) x.frozen = 0;
      if (x.returnTo >= 0) {
        const home = x.returnTo as PlayerId;
        if (home !== x.ctrl) {
          if (g.hasRoom(home)) g.steal(r, home, false);
          else g.toZone(r, 'hand');
        }
        x.returnTo = -1;
      }
    }
    for (const r of g.players[p].hand) g.i(r).tCost = 0;
  }
}

