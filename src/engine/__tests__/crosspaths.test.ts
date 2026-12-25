import { describe, expect, it } from 'vitest';
import { getNodeById } from '../../data';
import type { TowerNode } from '../../data/types';
import {
  applyCrosspathStep,
  computeCrosspathSummary,
  getAllValidCrosspaths,
  getTier5Crosspaths,
  isValidCrosspath,
} from '../crosspaths';

describe('crosspaths engine', () => {
  const dartMonkey = getNodeById('tower:dart-monkey') as TowerNode;

  it('validates BTD6 crosspath rules strictly', () => {
    expect(isValidCrosspath(0, 0, 0)).toBe(true);
    expect(isValidCrosspath(5, 2, 0)).toBe(true);
    expect(isValidCrosspath(2, 0, 5)).toBe(true);
    expect(isValidCrosspath(2, 2, 0)).toBe(true);

    expect(isValidCrosspath(1, 1, 1)).toBe(false); // 3 active paths
    expect(isValidCrosspath(3, 3, 0)).toBe(false); // 2 paths above tier 2
    expect(isValidCrosspath(6, 0, 0)).toBe(false); // tier > 5
    expect(isValidCrosspath(-1, 0, 0)).toBe(false); // tier < 0
  });

  it('applies BTD6 5-2-0 locking rules cleanly when updating tiers', () => {
    expect(applyCrosspathStep([5, 2, 0], 2, 1)).toEqual([5, 0, 1]);
    expect(applyCrosspathStep([5, 2, 0], 1, 4)).toEqual([2, 4, 0]);
    expect(applyCrosspathStep([0, 3, 2], 0, 5)).toEqual([5, 2, 0]);
    expect(applyCrosspathStep([4, 2, 0], 0, 0)).toEqual([0, 2, 0]);
  });

  it('computes exact Medium cost totals for Dart Monkey 5-2-0', () => {
    const summary = computeCrosspathSummary(dartMonkey, [5, 2, 0], 'medium');
    expect(summary.code).toBe('5-2-0');
    expect(summary.upgrades).toHaveLength(7);
    const expectedUpgradeSum =
      dartMonkey.upgrades.top.reduce((s, u) => s + u.cost, 0) +
      dartMonkey.upgrades.middle.slice(0, 2).reduce((s, u) => s + u.cost, 0);
    expect(summary.baseCost).toBe(dartMonkey.baseCost);
    expect(summary.upgradeCost).toBe(expectedUpgradeSum);
    expect(summary.totalCost).toBe(dartMonkey.baseCost + expectedUpgradeSum);
  });

  it('generates all 6 Tier-5 crosspaths and all 63 non-zero valid BTD6 crosspaths', () => {
    const tier5 = getTier5Crosspaths(dartMonkey, 'medium');
    expect(tier5.map((t) => t.code)).toEqual([
      '5-2-0',
      '5-0-2',
      '2-5-0',
      '0-5-2',
      '2-0-5',
      '0-2-5',
    ]);

    const allValid = getAllValidCrosspaths(dartMonkey, 'medium');
    // 3 pure paths * 5 tiers (15) + 6 ordered pairs * (3 tiers above 2 * 2 secondary + 2 tiers <= 2 * 2 secondary)? Wait:
    // Actually: 3 single-path (5 each = 15) + 3 unordered pairs * (2*2 + 2*3*2) = 15 + 3*(4 + 12) = 63!
    expect(allValid).toHaveLength(63);
    for (const cp of allValid) {
      expect(isValidCrosspath(cp.tuple[0], cp.tuple[1], cp.tuple[2])).toBe(true);
      expect(cp.totalCost).toBeGreaterThanOrEqual(dartMonkey.baseCost);
    }
  });
});
