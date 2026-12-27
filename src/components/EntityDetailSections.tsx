import { Layers, Network } from 'lucide-react';
import { getNodeById } from '../data';
import { EntitySynergyLinks } from './EntitySynergyLinks';
import { HeroLevelsSection } from './HeroLevelsSection';
import { TowerUpgradesSection } from './TowerUpgradesSection';

function jumpTo(id: string) {
  const section = document.getElementById(id);
  section?.focus({ preventScroll: true });
  section?.scrollIntoView();
}

export function EntityDetailSections({
  entityId,
  chimpsMode,
  onNavigateEntity,
}: {
  entityId: string;
  chimpsMode: boolean;
  onNavigateEntity: (entityId: string) => void;
}) {
  const entity = getNodeById(entityId);
  if (!entity || entity.nodeType === 'mk') return <p role="status">Synergies and progression are unavailable.</p>;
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
      <EntitySynergyLinks entity={entity} chimpsMode={chimpsMode} onNavigateEntity={onNavigateEntity} />
      {hero ? <HeroLevelsSection hero={entity} /> : <TowerUpgradesSection tower={entity} />}
    </>
  );
}
