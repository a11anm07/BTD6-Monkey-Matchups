import { memo, useEffect, useState } from 'react';
import { ArrowLeft, Check, ExternalLink, Minus } from 'lucide-react';
import type { CatalogEntity } from '../data/catalog';
import { getLoadedDetails, loadDetails } from '../data/loadDetails';
import { COVERAGE_KEYS } from '../data/types';
import { catalogHref, isPlainLinkClick } from '../navigation';
import { EntityPortrait } from './EntityPortrait';
import { FavoriteButton } from './TowerCard';
import { COVERAGE_META, PLACEMENT_META, formatCash, getNodeCategoryLabel } from './theme';

interface EntityDetailPageProps {
  entity: CatalogEntity;
  chimpsMode: boolean;
  favorite: boolean;
  onFavorite: () => void;
  onBack: () => void;
  onNavigateEntity: (entityId: string) => void;
}

export function EntityDetailPage({
  entity,
  chimpsMode,
  favorite,
  onFavorite,
  onBack,
  onNavigateEntity,
}: EntityDetailPageProps) {
  const [page, setPage] = useState(() => getLoadedDetails(entity.id));
  const [loadFailed, setLoadFailed] = useState(false);
  useEffect(() => {
    if (page) return;
    let active = true;
    loadDetails(entity.id).then(
      result => { if (active) setPage(result); },
      () => { if (active) setLoadFailed(true); },
    );
    return () => { active = false; };
  }, [entity.id, page]);

  const hero = entity.nodeType === 'hero';
  return (
    <main className="wrap detail">
      <div className="spread breadcrumbs">
        <a className="link" href={catalogHref} onClick={(event) => {
          if (!isPlainLinkClick(event)) return;
          event.preventDefault();
          onBack();
        }}>
          <ArrowLeft size={18} />
          All Towers &amp; Heroes
        </a>
        <a className="link" href={entity.wikiUrl} target="_blank" rel="noreferrer">
          Bloons Wiki <ExternalLink size={15} />
        </a>
      </div>
      <section className="panel overview">
        <EntityPortrait entity={entity} />
        <div className="overview-copy">
          <div className="spread">
            <h1 id="page-heading" tabIndex={-1}>{entity.name}</h1>
            <FavoriteButton name={entity.name} favorite={favorite} onClick={onFavorite} />
          </div>
          <div className="row stats">
            <b>{formatCash(entity.baseCost)}</b>
            <span>{getNodeCategoryLabel(entity)}</span>
            <span>{PLACEMENT_META[entity.placement].label}</span>
            {hero ? (
              <span>{entity.xpSpeed} XP</span>
            ) : (
              entity.paragonName && <span>{entity.paragonName}</span>
            )}
          </div>
          <p>{entity.summary}</p>
          <div className="row roles">
            {entity.roles.map((role) => (
              <span key={role}>{role.replaceAll('-', ' ')}</span>
            ))}
          </div>
        </div>
        <Coverage entity={entity} />
      </section>
      {page ? (
        <page.Sections details={page.details} chimpsMode={chimpsMode} onNavigateEntity={onNavigateEntity} />
      ) : (
        <div className="row jumps">
          <p role="status">{loadFailed ? 'Couldn’t load synergies and progression.' : 'Loading synergies and progression…'}</p>
          {loadFailed && (
            <button className="link" onClick={() => window.location.reload()}>Reload page</button>
          )}
        </div>
      )}
    </main>
  );
}

const Coverage = memo(function Coverage({ entity }: { entity: CatalogEntity }) {
  return (
    <div className="coverage">
      {COVERAGE_KEYS.map((key) => {
        const covered = entity.coverage[key];
        const Icon = covered ? Check : Minus;
        const meta = COVERAGE_META[key];
        return (
          <span key={key} title={meta.description} data-covered={covered}>
            <Icon size={15} />
            <span className="sr-only">{covered ? 'Covers ' : 'No '}</span>
            {meta.label}
          </span>
        );
      })}
    </div>
  );
});
