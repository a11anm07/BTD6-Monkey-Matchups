import type { TowerNode } from '../data/types';
import attacks from '../data/buffAttacks.json';
import type { CrosspathTuple } from './crosspaths';

type Target = Pick<TowerNode, 'id' | 'category'>;
type Attack = [string, number, number, number, number | null];
const presets = attacks as unknown as Record<string, { attacks: Record<string, Attack> }>;
export function attackFor(id: string, tuple: CrosspathTuple): Attack | undefined {
  return presets[id]?.attacks[tuple.join('')];
}

export interface Stats {
  damage: number | null;
  pierce: number | null;
  interval: number | null;
  range: number | null;
}

interface Buff {
  name: string;
  group: string;
  damage?: number;
  pierce?: number;
  interval?: number;
  range?: number;
  blocked?: string;
}

// Within an exclusive group the last eligible selection wins.
export function buffOptions(
  { id, category }: Target,
  path: CrosspathTuple,
  chimps: boolean,
): Buff[] {
  const brew = id === 'tower:alchemist' ? 'Alchemists cannot receive brew' : undefined;
  const options: Buff[] = [
    {
      group: 'Alchemist',
      name: 'Berserker Brew',
      damage: 1,
      pierce: 2,
      interval: 0.9,
      range: 1.1,
      blocked: brew,
    },
    {
      group: 'Alchemist',
      name: 'Stronger Stimulant',
      damage: 1,
      pierce: 3,
      interval: 0.85,
      range: 1.15,
      blocked: brew,
    },
    {
      group: 'Alchemist',
      name: 'Permanent Brew',
      damage: 1,
      pierce: 3,
      interval: 0.85,
      range: 1.15,
      blocked: brew,
    },
    { group: 'Village', name: 'Monkey Village', range: 1.1 },
    { group: 'Village', name: 'Jungle Drums', range: 1.1, interval: 0.85 },
    {
      group: 'Village',
      name: 'Primary Training',
      range: 1.1 * 1.1,
      interval: 0.85,
      pierce: 1,
      blocked: category !== 'Primary' ? 'Primary towers only' : undefined,
    },
    { group: 'Hero', name: 'Pat · Rallying Roar (Lv 3)', damage: 1 },
    { group: 'Hero', name: 'Pat · Rallying Roar (Lv 14)', damage: 3 },
    { group: 'Hero', name: 'Gwen · Heat It Up (Lv 17)', damage: 1, pierce: 1 },
    {
      group: 'Engineer',
      name: 'Overclock',
      interval: 0.6,
      range: id === 'tower:monkey-village' ? 1.1 : undefined,
    },
  ];
  const knowledge =
    id === 'tower:dart-monkey'
      ? 'Extra Dart Pops'
      : ['tower:monkey-sub', 'tower:monkey-buccaneer'].includes(id)
        ? 'Naval Upgrades'
        : ['tower:monkey-ace', 'tower:heli-pilot'].includes(id)
          ? 'Airforce Upgrades'
          : null;
  if (knowledge)
    options.push({
      group: 'Monkey Knowledge',
      name: knowledge,
      pierce: 1,
      blocked: chimps
        ? 'Disabled in CHIMPS'
        : knowledge === 'Airforce Upgrades' && Math.max(...path) < 3
          ? 'Requires tier 3+'
          : undefined,
    });
  return options;
}

export function calculateBuffs(base: Stats, selected: Buff[], stacks: number, village = false) {
  const active = new Map<string, Buff>();
  for (const buff of selected) if (!buff.blocked) active.set(buff.group, buff);
  const count = Number.isFinite(stacks) ? Math.min(10, Math.max(0, Math.trunc(stacks))) : 0;
  if (count)
    active.set('Ultraboost', {
      group: 'Ultraboost',
      name: `Ultraboost ×${count}`,
      interval: 1 - count * 0.04,
      range: village ? 1 + count * 0.015 : undefined,
    });
  const effective = { ...base };
  for (const buff of active.values()) {
    if (effective.damage !== null) effective.damage += buff.damage ?? 0;
    if (effective.pierce !== null) effective.pierce += buff.pierce ?? 0;
    if (effective.interval !== null) effective.interval *= buff.interval ?? 1;
    if (effective.range !== null) effective.range *= buff.range ?? 1;
  }
  return { effective, active: [...active.values()] };
}
