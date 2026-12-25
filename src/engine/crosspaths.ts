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
  const vals = [top, middle, bottom];
  let nonZeroCount = 0;
  let aboveTwoCount = 0;
  for (const v of vals) {
    if (!Number.isInteger(v) || v < 0 || v > 5) return false;
    if (v > 0) nonZeroCount += 1;
    if (v > 2) aboveTwoCount += 1;
  }
  return nonZeroCount <= 2 && aboveTwoCount <= 1;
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

  const otherIndices: Array<0 | 1 | 2> = (
    [0, 1, 2] as Array<0 | 1 | 2>
  ).filter((i) => i !== pathIndex);

  // If all 3 paths would be non-zero, zero out the weakest other path
  const nonZeroOthers = otherIndices.filter((i) => next[i] > 0);
  if (nonZeroOthers.length === 2) {
    const [a, b] = nonZeroOthers;
    if (next[a] < next[b]) {
      next[a] = 0;
    } else if (next[b] < next[a]) {
      next[b] = 0;
    } else {
      next[b] = 0;
    }
  }

  // If target path is now > 2, clamp any other path > 2 down to 2
  if (clamped > 2) {
    for (const i of otherIndices) {
      if (next[i] > 2) {
        next[i] = 2;
      }
    }
  }

  return next;
}

export function computeCrosspathSummary(
  tower: TowerNode,
  tuple: CrosspathTuple,
  difficulty: DifficultyKey = 'medium',
): CrosspathSummary {
  const activeUpgrades: Array<{ path: UpgradePathKey; upgrade: TowerUpgrade }> =
    [];
  let upgradeCost = 0;

  for (let i = 0; i < 3; i += 1) {
    const tierLimit = tuple[i];
    if (tierLimit <= 0) continue;
    const pathKey = PATH_KEYS[i];
    const pathList = tower.upgrades[pathKey];
    for (const upg of pathList) {
      if (upg.tier <= tierLimit) {
        activeUpgrades.push({ path: pathKey, upgrade: upg });
        upgradeCost += getUpgradeCostForDifficulty(upg, difficulty);
      }
    }
  }

  const ranked = ([0, 1, 2] as const)
    .filter((i) => tuple[i] > 0)
    .sort((a, b) => tuple[b] - tuple[a] || a - b);

  const primaryPath = ranked.length > 0 ? PATH_KEYS[ranked[0]] : null;
  const secondaryPath = ranked.length > 1 ? PATH_KEYS[ranked[1]] : null;
  const baseCost = getBaseCostForDifficulty(tower, difficulty);

  return {
    tuple,
    code: formatCrosspathCode(tuple),
    upgrades: activeUpgrades,
    baseCost,
    upgradeCost,
    totalCost: baseCost + upgradeCost,
    primaryPath,
    secondaryPath,
  };
}

export function getTier5Crosspaths(
  tower: TowerNode,
  difficulty: DifficultyKey = 'medium',
): CrosspathSummary[] {
  const tuples: CrosspathTuple[] = [
    [5, 2, 0],
    [5, 0, 2],
    [2, 5, 0],
    [0, 5, 2],
    [2, 0, 5],
    [0, 2, 5],
  ];
  return tuples.map((t) => computeCrosspathSummary(tower, t, difficulty));
}

export function getAllValidCrosspaths(
  tower: TowerNode,
  difficulty: DifficultyKey = 'medium',
): CrosspathSummary[] {
  const tuples: CrosspathTuple[] = [];
  for (let top = 0; top <= 5; top += 1) {
    for (let middle = 0; middle <= 5; middle += 1) {
      for (let bottom = 0; bottom <= 5; bottom += 1) {
        if (top === 0 && middle === 0 && bottom === 0) continue;
        if (isValidCrosspath(top, middle, bottom)) {
          tuples.push([top, middle, bottom]);
        }
      }
    }
  }

  const summaries = tuples.map((t) =>
    computeCrosspathSummary(tower, t, difficulty),
  );

  const pathOrder: Record<UpgradePathKey, number> = {
    top: 0,
    middle: 1,
    bottom: 2,
  };

  summaries.sort((a, b) => {
    const pA = a.primaryPath ? pathOrder[a.primaryPath] : 9;
    const pB = b.primaryPath ? pathOrder[b.primaryPath] : 9;
    if (pA !== pB) return pA - pB;
    const maxA = Math.max(...a.tuple);
    const maxB = Math.max(...b.tuple);
    if (maxA !== maxB) return maxB - maxA;
    const secA = a.tuple.reduce((sum, v) => sum + v, 0) - maxA;
    const secB = b.tuple.reduce((sum, v) => sum + v, 0) - maxB;
    if (secA !== secB) return secB - secA;
    return a.code.localeCompare(b.code);
  });

  return summaries;
}
