import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { allDefs, collectible } from '../src/cards';
import { slug } from '../src/cards/dsl';
import type { Op } from '../src/engine/types';

const source = ['cards-a', 'cards-b'].map((f) => readFileSync(new URL(`./${f}.test.ts`, import.meta.url), 'utf8')).join('\n');

describe('card pool', () => {
  it('has a behaviour test for every collectible card', () => {
    const missing = collectible().filter((d) => !source.includes(`t('${d.id}'`)).map((d) => d.id);
    expect(missing).toEqual([]);
  });
  it('meets the acceptance targets', () => {
    const pool = collectible();
    expect(pool.length).toBeGreaterThanOrEqual(180);
    expect(new Set(pool.map((d) => d.arch)).size).toBeGreaterThanOrEqual(13);
    expect(pool.filter((d) => d.roles.includes('build-around')).length).toBeGreaterThanOrEqual(20);
  });
  it('has complete, unique and printable card data', () => {
    const pool = collectible();
    expect(new Set(pool.map((d) => d.name)).size).toBe(pool.length);
    for (const d of pool) {
      expect(d.id).toBe(slug(d.name));
      expect(d.text.length, d.name).toBeGreaterThan(5);
      expect(d.text.length, d.name).toBeLessThanOrEqual(150);
      expect(d.use.length, d.name).toBeGreaterThan(20);
      expect(d.risk.length, d.name).toBeGreaterThan(10);
      expect(d.roles.length, d.name).toBeGreaterThan(0);
      if (d.type === 'creature') expect(d.tribes.length, d.name).toBeGreaterThan(0);
      // Nothing may be a card without rules behind its text.
      const live = d.play?.length || d.lastBreath?.length || d.triggers.length || d.trap || d.active || d.statics.length || d.selfCost || d.echo !== undefined || d.kw;
      expect(Boolean(live) || ['the-shapeless', 'twofold-acolyte'].includes(d.id), d.name).toBe(true);
    }
  });
  it('only refers to tokens that exist', () => {
    const known = new Set(allDefs().map((d) => d.id));
    const walk = (ops: Op[] | undefined) => ops?.forEach((o) => {
      if ((o.op === 'token' || o.op === 'create' || o.op === 'transform') && typeof o.id === 'string') expect(known.has(o.id), o.id).toBe(true);
      if (o.op === 'if') { walk(o.then); walk(o.else); }
      if (o.op === 'times' || o.op === 'each' || o.op === 'later' || o.op === 'as') walk(o.ops);
      if (o.op === 'modes') o.opts.forEach((x) => walk(x.ops));
    });
    for (const d of allDefs()) {
      walk(d.play); walk(d.lastBreath); walk(d.trap?.do); walk(d.active?.do);
      d.triggers.forEach((t) => walk(t.do));
    }
  });
});
