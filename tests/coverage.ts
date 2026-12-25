import { it } from 'vitest';
/** One behaviour test per card. The id is the test name, which tests/coverage.test.ts checks against the pool. */
export const t = (id: string, fn: () => void) => it(id, fn);
