import type { TowerNode, TowerUpgrade } from '../data/types';

export type CrosspathTuple = [number, number, number];
export type DifficultyKey = 'easy' | 'medium' | 'hard' | 'impoppable';
export type UpgradePathKey = 'top' | 'middle' | 'bottom';

export interface CrosspathSummary {
  tuple: CrosspathTuple;
  code: string;
  upgrades: Array<{ path: UpgradePathKey; upgrade: TowerUpgrade }>;
  baseCost: number;
  upgradeCost: number;
  totalCost: number;
  primaryPath: UpgradePathKey | null;
  secondaryPath: UpgradePathKey | null;
}

interface CrosspathTemplate {
  readonly tuple: CrosspathTuple;
  readonly code: string;
  readonly primaryPath: UpgradePathKey | null;
  readonly secondaryPath: UpgradePathKey | null;
}

interface TowerDifficultyCache {
  readonly baseCost: number;
  readonly topPrefixCost: Int32Array;
  readonly midPrefixCost: Int32Array;
  readonly botPrefixCost: Int32Array;
  readonly topUpgSlices: Array<Array<{ path: UpgradePathKey; upgrade: TowerUpgrade }>>;
  readonly midUpgSlices: Array<Array<{ path: UpgradePathKey; upgrade: TowerUpgrade }>>;
  readonly botUpgSlices: Array<Array<{ path: UpgradePathKey; upgrade: TowerUpgrade }>>;
  tier5: CrosspathSummary[] | null;
  allValid: CrosspathSummary[] | null;
}

const PATH_KEYS: readonly UpgradePathKey[] = ['top', 'middle', 'bottom'];

export function getDifficultyMultiplier(difficulty: DifficultyKey): number {
  switch (difficulty) {
    case 'easy':
      return 0.85;
    case 'medium':
      return 1;
    case 'hard':
      return 1.08;
    case 'impoppable':
      return 1.2;
  }
}

export function roundBtd6Cost(amount: number): number {
  return Math.round(amount / 5) * 5;
}

export function getBaseCostForDifficulty(
  tower: TowerNode,
  difficulty: DifficultyKey,
): number {
  if (difficulty === 'medium') return tower.baseCost;
  return roundBtd6Cost(tower.baseCost * getDifficultyMultiplier(difficulty));
}

export function getUpgradeCostForDifficulty(
  upgrade: TowerUpgrade,
  difficulty: DifficultyKey,
): number {
  const exact = upgrade.costs?.[difficulty];
  if (exact !== undefined) return exact;
  if (difficulty === 'medium') return upgrade.cost;
  return roundBtd6Cost(upgrade.cost * getDifficultyMultiplier(difficulty));
}

export function formatCrosspathCode(tuple: CrosspathTuple): string {
  return `${tuple[0]}-${tuple[1]}-${tuple[2]}`;
}

/**
 * Enforces BTD6 crosspath rules:
 * - Each path tier is an integer from 0 to 5
 * - At most 2 paths can have tier > 0
 * - At most 1 path can have tier > 2
 */
export function isValidCrosspath(
  top: number,
  middle: number,
  bottom: number,
): boolean {
  if (
    !Number.isInteger(top) ||
    top < 0 ||
    top > 5 ||
    !Number.isInteger(middle) ||
    middle < 0 ||
    middle > 5 ||
    !Number.isInteger(bottom) ||
    bottom < 0 ||
    bottom > 5
  ) {
    return false;
  }
  const nonZeroCount = (top > 0 ? 1 : 0) + (middle > 0 ? 1 : 0) + (bottom > 0 ? 1 : 0);
  if (nonZeroCount > 2) return false;
  const aboveTwoCount = (top > 2 ? 1 : 0) + (middle > 2 ? 1 : 0) + (bottom > 2 ? 1 : 0);
  return aboveTwoCount <= 1;
}

function getPrimaryAndSecondary(
  t0: number,
  t1: number,
  t2: number,
): { primaryPath: UpgradePathKey | null; secondaryPath: UpgradePathKey | null } {
  // Rank active paths by tier descending, tie-break by path index ascending
  let p0 = -1;
  let p1 = -1;
  let v0 = 0;
  let v1 = 0;

  if (t0 > 0) {
    p0 = 0;
    v0 = t0;
  }
  if (t1 > 0) {
    if (t1 > v0) {
      p1 = p0;
      v1 = v0;
      p0 = 1;
      v0 = t1;
    } else {
      p1 = 1;
      v1 = t1;
    }
  }
  if (t2 > 0) {
    if (t2 > v0) {
      p1 = p0;
      v1 = v0;
      p0 = 2;
      v0 = t2;
    } else if (t2 > v1) {
      p1 = 2;
      v1 = t2;
    }
  }

  return {
    primaryPath: p0 >= 0 ? PATH_KEYS[p0] : null,
    secondaryPath: p1 >= 0 ? PATH_KEYS[p1] : null,
  };
}

// Precompute canonical sorted templates for all 63 valid non-zero BTD6 crosspaths once
const ALL_VALID_TEMPLATES: readonly CrosspathTemplate[] = (() => {
  const list: CrosspathTemplate[] = [];
  for (let top = 0; top <= 5; top += 1) {
    for (let middle = 0; middle <= 5; middle += 1) {
      for (let bottom = 0; bottom <= 5; bottom += 1) {
        if (top === 0 && middle === 0 && bottom === 0) continue;
        if (!isValidCrosspath(top, middle, bottom)) continue;
        const { primaryPath, secondaryPath } = getPrimaryAndSecondary(top, middle, bottom);
        list.push({
          tuple: [top, middle, bottom],
          code: `${top}-${middle}-${bottom}`,
          primaryPath,
          secondaryPath,
        });
      }
    }
  }

  const pathOrder: Record<UpgradePathKey, number> = {
    top: 0,
    middle: 1,
    bottom: 2,
  };

  list.sort((a, b) => {
    const pA = a.primaryPath ? pathOrder[a.primaryPath] : 9;
    const pB = b.primaryPath ? pathOrder[b.primaryPath] : 9;
    if (pA !== pB) return pA - pB;
    const maxA = Math.max(a.tuple[0], a.tuple[1], a.tuple[2]);
    const maxB = Math.max(b.tuple[0], b.tuple[1], b.tuple[2]);
    if (maxA !== maxB) return maxB - maxA;
    const secA = a.tuple[0] + a.tuple[1] + a.tuple[2] - maxA;
    const secB = b.tuple[0] + b.tuple[1] + b.tuple[2] - maxB;
    if (secA !== secB) return secB - secA;
    return a.code.localeCompare(b.code);
  });

  return list;
})();

const TIER5_TEMPLATES: readonly CrosspathTemplate[] = (
  [
    [5, 2, 0],
    [5, 0, 2],
    [2, 5, 0],
    [0, 5, 2],
    [2, 0, 5],
    [0, 2, 5],
  ] as CrosspathTuple[]
).map((tuple) => {
  const { primaryPath, secondaryPath } = getPrimaryAndSecondary(tuple[0], tuple[1], tuple[2]);
  return {
    tuple,
    code: `${tuple[0]}-${tuple[1]}-${tuple[2]}`,
    primaryPath,
    secondaryPath,
  };
});

export const VALID_CROSSPATH_COUNT = ALL_VALID_TEMPLATES.length;

const towerCacheMap = new WeakMap<
  TowerNode,
  Partial<Record<DifficultyKey, TowerDifficultyCache>>
>();

function buildPathPrefix(
  pathList: TowerUpgrade[],
  pathKey: UpgradePathKey,
  difficulty: DifficultyKey,
): {
  costs: Int32Array;
  slices: Array<Array<{ path: UpgradePathKey; upgrade: TowerUpgrade }>>;
} {
  const costs = new Int32Array(6);
  const slices: Array<Array<{ path: UpgradePathKey; upgrade: TowerUpgrade }>> = new Array(6);
  slices[0] = [];
  for (let tier = 1; tier <= 5; tier += 1) {
    let sum = 0;
    const items: Array<{ path: UpgradePathKey; upgrade: TowerUpgrade }> = [];
    for (let i = 0; i < pathList.length; i += 1) {
      const upg = pathList[i];
      if (upg.tier <= tier) {
        items.push({ path: pathKey, upgrade: upg });
        sum += getUpgradeCostForDifficulty(upg, difficulty);
      }
    }
    costs[tier] = sum;
    slices[tier] = items;
  }
  return { costs, slices };
}

function getTowerDifficultyCache(
  tower: TowerNode,
  difficulty: DifficultyKey,
): TowerDifficultyCache {
  let byDiff = towerCacheMap.get(tower);
  if (!byDiff) {
    byDiff = {};
    towerCacheMap.set(tower, byDiff);
  }
  let cache = byDiff[difficulty];
  if (!cache) {
    const top = buildPathPrefix(tower.upgrades.top, 'top', difficulty);
    const mid = buildPathPrefix(tower.upgrades.middle, 'middle', difficulty);
    const bot = buildPathPrefix(tower.upgrades.bottom, 'bottom', difficulty);
    cache = {
      baseCost: getBaseCostForDifficulty(tower, difficulty),
      topPrefixCost: top.costs,
      midPrefixCost: mid.costs,
      botPrefixCost: bot.costs,
      topUpgSlices: top.slices,
      midUpgSlices: mid.slices,
      botUpgSlices: bot.slices,
      tier5: null,
      allValid: null,
    };
    byDiff[difficulty] = cache;
  }
  return cache;
}

function buildSummaryFromTemplate(
  cache: TowerDifficultyCache,
  tmpl: CrosspathTemplate,
): CrosspathSummary {
  const [t0, t1, t2] = tmpl.tuple;
  const upgradeCost =
    cache.topPrefixCost[t0] + cache.midPrefixCost[t1] + cache.botPrefixCost[t2];

  let upgrades: Array<{ path: UpgradePathKey; upgrade: TowerUpgrade }>;
  if (t0 > 0 && t1 === 0 && t2 === 0) {
    upgrades = cache.topUpgSlices[t0];
  } else if (t1 > 0 && t0 === 0 && t2 === 0) {
    upgrades = cache.midUpgSlices[t1];
  } else if (t2 > 0 && t0 === 0 && t1 === 0) {
    upgrades = cache.botUpgSlices[t2];
  } else {
    upgrades = [];
    if (t0 > 0) {
      const s = cache.topUpgSlices[t0];
      for (let i = 0; i < s.length; i += 1) upgrades.push(s[i]);
    }
    if (t1 > 0) {
      const s = cache.midUpgSlices[t1];
      for (let i = 0; i < s.length; i += 1) upgrades.push(s[i]);
    }
    if (t2 > 0) {
      const s = cache.botUpgSlices[t2];
      for (let i = 0; i < s.length; i += 1) upgrades.push(s[i]);
    }
  }

  return {
    tuple: tmpl.tuple,
    code: tmpl.code,
    upgrades,
    baseCost: cache.baseCost,
    upgradeCost,
    totalCost: cache.baseCost + upgradeCost,
    primaryPath: tmpl.primaryPath,
    secondaryPath: tmpl.secondaryPath,
  };
}

/**
 * Updates one path tier on a crosspath tuple while enforcing BTD6's 5-2-0 locking rules.
 * - Raising a 3rd path from 0 resets the lower of the other two paths to 0 (ties break toward later index).
 * - Raising a path above 2 clamps any other path above 2 down to 2.
 */
export function applyCrosspathStep(
  current: CrosspathTuple,
  pathIndex: 0 | 1 | 2,
  targetTier: number,
): CrosspathTuple {
  const clamped = Math.max(0, Math.min(5, Math.round(targetTier)));
  const next: CrosspathTuple = [current[0], current[1], current[2]];
  next[pathIndex] = clamped;

  if (clamped === 0) {
    return next;
  }

  const a: 0 | 1 | 2 = pathIndex === 0 ? 1 : 0;
  const b: 0 | 1 | 2 = pathIndex === 2 ? 1 : 2;

  // If all 3 paths would be non-zero, zero out the weakest other path (ties break toward later index b)
  if (next[a] > 0 && next[b] > 0) {
    if (next[a] < next[b]) {
      next[a] = 0;
    } else {
      next[b] = 0;
    }
  }

  // If target path is now > 2, clamp any other path > 2 down to 2
  if (clamped > 2) {
    if (next[a] > 2) next[a] = 2;
    if (next[b] > 2) next[b] = 2;
  }

  return next;
}

export function computeCrosspathSummary(
  tower: TowerNode,
  tuple: CrosspathTuple,
  difficulty: DifficultyKey = 'medium',
): CrosspathSummary {
  const cache = getTowerDifficultyCache(tower, difficulty);
  const t0 = tuple[0];
  const t1 = tuple[1];
  const t2 = tuple[2];
  const upgradeCost =
    (t0 > 0 ? cache.topPrefixCost[t0] : 0) +
    (t1 > 0 ? cache.midPrefixCost[t1] : 0) +
    (t2 > 0 ? cache.botPrefixCost[t2] : 0);

  const activeUpgrades: Array<{ path: UpgradePathKey; upgrade: TowerUpgrade }> = [];
  if (t0 > 0) {
    const s = cache.topUpgSlices[t0];
    for (let i = 0; i < s.length; i += 1) activeUpgrades.push(s[i]);
  }
  if (t1 > 0) {
    const s = cache.midUpgSlices[t1];
    for (let i = 0; i < s.length; i += 1) activeUpgrades.push(s[i]);
  }
  if (t2 > 0) {
    const s = cache.botUpgSlices[t2];
    for (let i = 0; i < s.length; i += 1) activeUpgrades.push(s[i]);
  }

  const { primaryPath, secondaryPath } = getPrimaryAndSecondary(t0, t1, t2);

  return {
    tuple,
    code: `${t0}-${t1}-${t2}`,
    upgrades: activeUpgrades,
    baseCost: cache.baseCost,
    upgradeCost,
    totalCost: cache.baseCost + upgradeCost,
    primaryPath,
    secondaryPath,
  };
}

export function getTier5Crosspaths(
  tower: TowerNode,
  difficulty: DifficultyKey = 'medium',
): CrosspathSummary[] {
  const cache = getTowerDifficultyCache(tower, difficulty);
  if (cache.tier5 === null) {
    const result: CrosspathSummary[] = new Array(TIER5_TEMPLATES.length);
    for (let i = 0; i < TIER5_TEMPLATES.length; i += 1) {
      result[i] = buildSummaryFromTemplate(cache, TIER5_TEMPLATES[i]);
    }
    cache.tier5 = result;
  }
  return cache.tier5;
}

export function getAllValidCrosspaths(
  tower: TowerNode,
  difficulty: DifficultyKey = 'medium',
): CrosspathSummary[] {
  const cache = getTowerDifficultyCache(tower, difficulty);
  if (cache.allValid === null) {
    const result: CrosspathSummary[] = new Array(ALL_VALID_TEMPLATES.length);
    for (let i = 0; i < ALL_VALID_TEMPLATES.length; i += 1) {
      result[i] = buildSummaryFromTemplate(cache, ALL_VALID_TEMPLATES[i]);
    }
    cache.allValid = result;
  }
  return cache.allValid;
}
