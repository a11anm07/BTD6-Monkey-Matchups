import { memo, useCallback } from 'react';
import type { MouseEvent, MouseEventHandler } from 'react';
import { Heart, Network } from 'lucide-react';
import type { CatalogEntity } from '../data/catalog';
import { preloadDetails } from '../data/loadDetails';
import { COVERAGE_KEYS } from '../data/types';
import type { CoverageKey } from '../data/types';
import { entityHref, isPlainLinkClick } from '../navigation';
import { EntityPortrait } from './EntityPortrait';
import { COVERAGE_META, formatCash, getNodeCategoryLabel } from './theme';

interface TowerCardProps {
  entity: CatalogEntity;
  synergyCount: number;
  favorite: boolean;
  onFavorite: (id: string, button: HTMLButtonElement) => void;
  onSelect: (id: string) => void;
}

const coveredKeysCache = new WeakMap<CatalogEntity, CoverageKey[]>();
function getCoveredKeys(entity: CatalogEntity): CoverageKey[] {
  let keys = coveredKeysCache.get(entity);
  if (!keys) {
    keys = COVERAGE_KEYS.filter((key) => entity.coverage[key]);
    coveredKeysCache.set(entity, keys);
  }
  return keys;
}

export const FavoriteButton = memo(function FavoriteButton({
  name,
  favorite,
  onClick,
}: {
  name: string;
  favorite: boolean;
  onClick: MouseEventHandler<HTMLButtonElement>;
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
});

export const TowerCard = memo(function TowerCard({
  entity,
  synergyCount,
  favorite,
  onFavorite,
  onSelect,
}: TowerCardProps) {
  const handleSelect = useCallback((event: MouseEvent<HTMLAnchorElement>) => {
    if (!isPlainLinkClick(event)) return;
    event.preventDefault();
    onSelect(entity.id);
  }, [onSelect, entity.id]);
  const handleFavorite = useCallback((event: MouseEvent<HTMLButtonElement>) => {
    onFavorite(entity.id, event.currentTarget);
  }, [onFavorite, entity.id]);
  const coveredKeys = getCoveredKeys(entity);

  return (
    <article className="entity-card" data-entity-type={entity.nodeType}>
      <a
        className="card-link"
        id={`catalog-card-${entity.id}`}
        href={entityHref(entity.id)}
        data-testid={`entity-card-${entity.id}`}
        onPointerDown={event => {
          // A touch press often starts a scroll through the catalog.
          if (event.pointerType === 'mouse' && isPlainLinkClick(event)) preloadDetails(entity.id);
        }}
        onClick={handleSelect}
      >
        <EntityPortrait entity={entity} compact />
        <span className="card-info">
          <strong>{entity.name}</strong>
          <span className="card-type">
            {getNodeCategoryLabel(entity)}
            {entity.nodeType === 'hero'
              ? ` · ${entity.xpSpeed} XP`
              : entity.paragonName && ' · Paragon'}
          </span>
          <span className="card-coverage">
            {coveredKeys.map((key) => (
              <span key={key} title={COVERAGE_META[key].description}>
                {COVERAGE_META[key].label}
              </span>
            ))}
          </span>
        </span>
        <span className="card-meta">
          <span className="price" data-testid={`entity-price-${entity.id}`}>
            {formatCash(entity.baseCost)}
          </span>
          <span className="card-count">
            <Network size={14} />
            {synergyCount} {synergyCount === 1 ? 'synergy' : 'synergies'}
          </span>
        </span>
      </a>
      <FavoriteButton
        name={entity.name}
        favorite={favorite}
        onClick={handleFavorite}
      />
    </article>
  );
});
