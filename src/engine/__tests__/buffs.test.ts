import { expect, it } from 'vitest';
import data from '../../data/buffAttacks.json';
import { attackFor, buffOptions, calculateBuffs } from '../buffs';
import { isValidCrosspath } from '../crosspaths';

const dart = { id: 'tower:dart-monkey', category: 'Primary' } as const;
const base = { damage: 1, pierce: 2, interval: 0.95, range: 32 };
const options = buffOptions(dart, [0, 0, 0], false);

it('uses the selected attack and only stores legal, positive presets', () => {
  expect(attackFor(dart.id, [0, 2, 5])).toEqual(['bolt', 11, 12, 0.1072, 76]);
  for (const tower of Object.values(data)) {
    for (const [code, attack] of Object.entries(tower.attacks)) {
      const [a, b, c] = code.split('').map(Number);
      expect(isValidCrosspath(a, b, c)).toBe(true);
      expect(attack.slice(1).every((n) => n === null || Number(n) > 0)).toBe(true);
    }
  }
});

it('replaces competing buffs and applies distinct groups once', () => {
  const { effective, active } = calculateBuffs(base, options, 12);
  expect(active).toHaveLength(6);
  expect(effective.damage).toBe(3);
  expect(effective.pierce).toBe(8);
  expect(effective.interval).toBeCloseTo(0.95 * 0.85 * 0.85 * 0.6 * 0.6);
  expect(effective.range).toBeCloseTo(32 * 1.15 * 1.1 * 1.1);
  expect(calculateBuffs(base, [], 2).effective.interval).toBeCloseTo(0.95 * 0.92);
});

it('excludes blocked sources and preserves unknown range', () => {
  const alch = buffOptions({ id: 'tower:alchemist', category: 'Magic' }, [0, 0, 0], false);
  const blocked = alch.filter((b) => b.blocked);
  expect(blocked).toHaveLength(4);
  expect(calculateBuffs(base, blocked, -1).effective).toEqual(base);
  expect(calculateBuffs({ ...base, range: null }, options, 0).effective.range).toBeNull();
});
