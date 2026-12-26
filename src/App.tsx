import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getNodeById } from './data';
import { CatalogPage, defaultOptions } from './components/CatalogPage';
import { EntityDetailPage } from './components/EntityDetailPage';
import { SiteFooter, SiteHeader } from './components/SiteChrome';

function currentEntity() {
  const id = window.location.hash.match(/^#\/entity\/(.+)$/)?.[1];
  if (!id) return;
  try {
    const node = getNodeById(decodeURIComponent(id));
    if (node && node.nodeType !== 'mk') return node;
  } catch {
    // Malformed links open the catalog.
  }
}

const storageKey = 'atlas.favorites';
function readFavorites(): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    if (Array.isArray(ids)) return ids.filter((id) => typeof id === 'string' && getNodeById(id));
  } catch {
    // The catalog also works with storage disabled.
  }
  return [];
}

export default function App() {
  const [entity, setEntity] = useState(currentEntity);
  const [chimpsMode, setChimpsMode] = useState(false);
  const [options, setOptions] = useState(defaultOptions);
  const [favorites, setFavorites] = useState(readFavorites);
  const catalogScroll = useRef(0);

  useEffect(() => {
    const sync = () => setEntity(currentEntity());
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  useLayoutEffect(() => {
    document.title = entity ? entity.name + ' · BTD6 Synergy Atlas' : 'BTD6 Synergy Atlas';
    window.scrollTo({ top: entity ? 0 : catalogScroll.current });
  }, [entity]);

  function openEntity(id: string) {
    if (!entity) catalogScroll.current = window.scrollY;
    window.location.hash = '#/entity/' + encodeURIComponent(id);
    setEntity(currentEntity());
  }

  function browse() {
    if (entity) window.location.hash = '#/';
    setEntity(undefined);
  }

  function showCatalog(favoritesOnly: boolean) {
    catalogScroll.current = 0;
    setOptions({ ...options, query: '', category: 'all', favoritesOnly });
    browse();
    window.scrollTo({ top: 0 });
  }

  function toggleFavorite(id: string) {
    const next = favorites.includes(id)
      ? favorites.filter((item) => item !== id)
      : [...favorites, id];
    setFavorites(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Keep favorites in memory for this session.
    }
  }

  const toggleChimps = () => setChimpsMode((value) => !value);

  return (
    <>
      <SiteHeader
        chimpsMode={chimpsMode}
        onToggleChimps={toggleChimps}
        onBrandClick={() => showCatalog(false)}
        favoritesOnly={!entity && options.favoritesOnly}
        onFavorites={() => showCatalog(!!entity || !options.favoritesOnly)}
      />
      {entity ? (
        <EntityDetailPage
          key={entity.id}
          entity={entity}
          chimpsMode={chimpsMode}
          onToggleChimps={toggleChimps}
          onBack={browse}
          onNavigateEntity={openEntity}
          favorite={favorites.includes(entity.id)}
          onFavorite={() => toggleFavorite(entity.id)}
        />
      ) : (
        <CatalogPage
          options={options}
          onChange={setOptions}
          favorites={favorites}
          onFavorite={toggleFavorite}
          chimpsMode={chimpsMode}
          onSelectEntity={openEntity}
        />
      )}
      <SiteFooter />
    </>
  );
}
