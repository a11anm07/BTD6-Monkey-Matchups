import rawCatalog from './generated-catalog.json';
import type { HeroNode, TowerNode } from './types';

interface SynergyCounts {
  synergyCount: number;
  chimpsSynergyCount: number;
}

type CatalogHero = Omit<HeroNode, 'levels' | 'synergyHighlights'> & SynergyCounts;
type CatalogTower = Omit<TowerNode, 'upgrades' | 'keyPaths'> & SynergyCounts;
export type CatalogEntity = CatalogHero | CatalogTower;

export const GAME_VERSION = rawCatalog.gameVersion;
export const HEROES: readonly CatalogHero[] = rawCatalog.heroes as CatalogHero[];
export const TOWERS: readonly CatalogTower[] = rawCatalog.towers as CatalogTower[];

const entities = new Map<string, CatalogEntity>(
  [...HEROES, ...TOWERS].map((entity) => [entity.id, entity]),
);

export function getCatalogEntity(id: string) {
  return entities.get(id);
}
