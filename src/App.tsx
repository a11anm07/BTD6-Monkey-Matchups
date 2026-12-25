import { useCallback, useEffect, useState } from 'react';
import { getNodeById } from './data';
import { CatalogPage } from './components/CatalogPage';
import { EntityDetailPage } from './components/EntityDetailPage';

function parseEntityIdFromHash(hash: string): string | null {
  const match = hash.match(/^#\/entity\/(.+)$/);
  if (!match) return null;
  const decoded = decodeURIComponent(match[1]);
  const node = getNodeById(decoded);
  if (!node || node.nodeType === 'mk') return null;
  return node.id;
}

export default function App() {
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(() =>
    typeof window !== 'undefined'
      ? parseEntityIdFromHash(window.location.hash)
      : null,
  );
  const [chimpsMode, setChimpsMode] = useState(false);

  useEffect(() => {
    const handleHashChange = () => {
      setSelectedEntityId(parseEntityIdFromHash(window.location.hash));
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateToEntity = useCallback((entityId: string) => {
    const node = getNodeById(entityId);
    if (!node || node.nodeType === 'mk') return;
    const targetHash = `#/entity/${encodeURIComponent(entityId)}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    setSelectedEntityId(entityId);
    window.scrollTo({ top: 0 });
  }, []);

  const navigateToCatalog = useCallback(() => {
    if (window.location.hash && window.location.hash !== '#/') {
      window.location.hash = '#/';
    }
    setSelectedEntityId(null);
    window.scrollTo({ top: 0 });
  }, []);

  const handleToggleChimps = useCallback(() => {
    setChimpsMode((prev) => !prev);
  }, []);

  const selectedEntity = selectedEntityId
    ? getNodeById(selectedEntityId)
    : undefined;

  if (selectedEntity && selectedEntity.nodeType !== 'mk') {
    return (
      <EntityDetailPage
        entity={selectedEntity}
        chimpsMode={chimpsMode}
        onToggleChimps={handleToggleChimps}
        onBack={navigateToCatalog}
        onNavigateEntity={navigateToEntity}
      />
    );
  }

  return (
    <CatalogPage
      chimpsMode={chimpsMode}
      onToggleChimps={handleToggleChimps}
      onSelectEntity={navigateToEntity}
    />
  );
}
