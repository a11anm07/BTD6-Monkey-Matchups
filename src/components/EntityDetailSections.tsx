import { Layers, Network } from 'lucide-react';
import { memo } from 'react';
import type { EntityDetails } from '../data/details';
import { EntitySynergyLinks } from './EntitySynergyLinks';
import { HeroLevelsSection } from './HeroLevelsSection';
import { TowerUpgradesSection } from './TowerUpgradesSection';

function jumpTo(id: string) {
  const section = document.getElementById(id);
  section?.focus({ preventScroll: true });
  section?.scrollIntoView();
}

export const EntityDetailSections = memo(function EntityDetailSections({
  details,
  chimpsMode,
  onNavigateEntity,
}: {
  details: EntityDetails;
  chimpsMode: boolean;
  onNavigateEntity: (entityId: string) => void;
}) {
  const { entity } = details;
  const hero = entity.nodeType === 'hero';

  return (
    <>
      <nav className="row jumps" aria-label="On this page">
        <button className="link" onClick={() => jumpTo('synergy-links')}>
          <Network size={17} />
          Synergy Links
        </button>
        <button className="link" onClick={() => jumpTo('progression')}>
          <Layers size={17} />
          {hero ? 'Hero levels' : 'Upgrades & crosspaths'}
        </button>
      </nav>
      <EntitySynergyLinks details={details} chimpsMode={chimpsMode} onNavigateEntity={onNavigateEntity} />
      {hero ? <HeroLevelsSection hero={entity} /> : <TowerUpgradesSection tower={entity} chimpsMode={chimpsMode} />}
    </>
  );
});
