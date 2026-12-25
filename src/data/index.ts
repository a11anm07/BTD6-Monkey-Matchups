import rawDataset from './generated.json';
import type {
  AnyNode,
  CompiledDataset,
  CoverageKey,
  HeroNode,
  MkTree,
  MonkeyKnowledgeNode,
  NodeType,
  SynergyEdge,
  SynergyKind,
  SynergyStrength,
  TowerCategory,
  TowerNode,
} from './types';

export type {
  AnyNode,
  CompiledDataset,
  CoverageKey,
  CoverageMap,
  DatasetMeta,
  DifficultyCosts,
  HeroLevel,
  HeroNode,
  HeroSynergyHighlight,
  MkScope,
  MkTree,
  MonkeyKnowledgeNode,
  NodeType,
  Placement,
  SynergyDirection,
  SynergyEdge,
  SynergyKind,
  SynergyStrength,
  TowerCategory,
  TowerKeyPath,
  TowerNode,
  TowerParagonUpgrade,
  TowerUpgrade,
  TowerUpgradePaths,
} from './types';

export const DATASET: CompiledDataset = rawDataset as CompiledDataset;

export const TOWERS: readonly TowerNode[] = DATASET.towers;
export const HEROES: readonly HeroNode[] = DATASET.heroes;
export const MONKEY_KNOWLEDGE: readonly MonkeyKnowledgeNode[] = DATASET.monkeyKnowledge;
export const ALL_NODES: readonly AnyNode[] = [
  ...DATASET.towers,
  ...DATASET.heroes,
  ...DATASET.monkeyKnowledge,
];
export const SYNERGIES: readonly SynergyEdge[] = DATASET.synergies;

export const NODE_BY_ID: ReadonlyMap<string, AnyNode> = new Map(
  ALL_NODES.map((node) => [node.id, node]),
);

export const SYNERGY_BY_ID: ReadonlyMap<string, SynergyEdge> = new Map(
  SYNERGIES.map((edge) => [edge.id, edge]),
);

export function getNodeById(id: string): AnyNode | undefined {
  return NODE_BY_ID.get(id);
}

export const NODE_TYPES: readonly NodeType[] = ['tower', 'hero', 'mk'];

export const TOWER_CATEGORIES: readonly TowerCategory[] = [
  'Primary',
  'Military',
  'Magic',
  'Support',
];

export const MK_TREES: readonly MkTree[] = [
  'Primary',
  'Military',
  'Magic',
  'Support',
  'Heroes',
  'Powers',
];

export const SYNERGY_KINDS: readonly SynergyKind[] = [
  'buff',
  'debuff',
  'economy',
  'utility',
  'combo',
  'mk-upgrade',
  'paragon',
];

export const SYNERGY_STRENGTHS: readonly SynergyStrength[] = ['S', 'A', 'B'];

export const COVERAGE_KEYS: readonly CoverageKey[] = [
  'camo',
  'lead',
  'purple',
  'ddt',
  'moab',
  'economy',
  'buff',
  'debuff',
  'cooldown',
];
