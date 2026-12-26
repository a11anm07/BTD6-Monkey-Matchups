import { ArrowLeft, Check, ExternalLink, Layers, Minus, Network } from 'lucide-react';
import { COVERAGE_KEYS } from '../data';
import type { HeroNode, TowerNode } from '../data/types';
import { EntityPortrait } from './EntityPortrait';
import { EntitySynergyMap } from './EntitySynergyMap';
import { HeroLevelsSection } from './HeroLevelsSection';
import { FavoriteButton } from './TowerCard';
import { TowerUpgradesSection } from './TowerUpgradesSection';
import { COVERAGE_META, PLACEMENT_META, formatCash, getNodeCategoryLabel } from './theme';

interface EntityDetailPageProps {
  entity: HeroNode | TowerNode;
  chimpsMode: boolean;
  favorite: boolean;
  onFavorite: () => void;
  onToggleChimps: () => void;
  onBack: () => void;
  onNavigateEntity: (entityId: string) => void;
}

export function EntityDetailPage({
  entity,
  chimpsMode,
  favorite,
  onFavorite,
  onToggleChimps,
  onBack,
  onNavigateEntity,
}: EntityDetailPageProps) {
  function jumpTo(id: string) {
    const section = document.getElementById(id);
    section?.focus({ preventScroll: true });
    section?.scrollIntoView();
  }
  const hero = entity.nodeType === 'hero';
  return (
    <main className="wrap detail">
      <div className="spread breadcrumbs">
        <button className="link" onClick={onBack}>
          <ArrowLeft size={18} />
          All Towers &amp; Heroes
        </button>
        <a className="link" href={entity.wikiUrl} target="_blank" rel="noreferrer">
          Bloons Wiki <ExternalLink size={15} />
        </a>
      </div>
      <section className="panel overview">
        <EntityPortrait entity={entity} />
        <div className="overview-copy">
          <div className="spread">
            <h1>{entity.name}</h1>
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
      </section>
      <nav className="row jumps" aria-label="On this page">
        <button className="link" onClick={() => jumpTo('map')}>
          <Network size={17} />
          Synergy map
        </button>
        <button className="link" onClick={() => jumpTo('progression')}>
          <Layers size={17} />
          {hero ? 'Hero levels' : 'Upgrades & crosspaths'}
        </button>
      </nav>
      <EntitySynergyMap
        entity={entity}
        chimpsMode={chimpsMode}
        onToggleChimps={onToggleChimps}
        onNavigateEntity={onNavigateEntity}
      />
      {hero ? <HeroLevelsSection hero={entity} /> : <TowerUpgradesSection tower={entity} />}
    </main>
  );
}
