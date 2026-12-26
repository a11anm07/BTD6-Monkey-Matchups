import { Heart, Network } from 'lucide-react';
import { COVERAGE_KEYS } from '../data';
import type { HeroNode, TowerNode } from '../data/types';
import { EntityPortrait } from './EntityPortrait';
import { COVERAGE_META, formatCash, getNodeCategoryLabel } from './theme';

interface TowerCardProps {
  entity: HeroNode | TowerNode;
  synergyCount: number;
  favorite: boolean;
  onFavorite: (id: string) => void;
  onSelect: (id: string) => void;
}

export function FavoriteButton({
  name,
  favorite,
  onClick,
}: {
  name: string;
  favorite: boolean;
  onClick: () => void;
}) {
  const action = favorite ? `Remove ${name} from favorites` : `Add ${name} to favorites`;
  return (
    <button
      className="favorite"
      aria-label={action}
      title={action}
      aria-pressed={favorite}
      onClick={onClick}
    >
      <Heart size={17} fill={favorite ? 'currentColor' : 'none'} />
    </button>
  );
}

export function TowerCard({
  entity,
  synergyCount,
  favorite,
  onFavorite,
  onSelect,
}: TowerCardProps) {
  return (
    <article className="entity-card" data-entity-type={entity.nodeType}>
      <button
        className="card-link"
        data-testid={`entity-card-${entity.id}`}
        onClick={() => onSelect(entity.id)}
      >
        <EntityPortrait entity={entity} />
        <span className="card-info">
          <strong>{entity.name}</strong>
          <span className="card-type">
            {getNodeCategoryLabel(entity)}
            {entity.nodeType === 'hero'
              ? ` · ${entity.xpSpeed} XP`
              : entity.paragonName && ' · Paragon'}
          </span>
          <span className="card-coverage">
            {COVERAGE_KEYS.filter((key) => entity.coverage[key]).map((key) => (
              <span key={key} title={COVERAGE_META[key].description}>
                {COVERAGE_META[key].label}
              </span>
            ))}
          </span>
          <span className="card-count">
            <Network size={15} />
            {synergyCount} {synergyCount === 1 ? 'synergy' : 'synergies'}
          </span>
        </span>
        <span className="price" data-testid={`entity-price-${entity.id}`}>
          {formatCash(entity.baseCost)}
        </span>
      </button>
      <FavoriteButton
        name={entity.name}
        favorite={favorite}
        onClick={() => onFavorite(entity.id)}
      />
    </article>
  );
}
