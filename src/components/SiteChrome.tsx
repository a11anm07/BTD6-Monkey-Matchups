import { memo, useRef } from 'react';
import { CircleHelp, Heart, ShieldCheck, X } from 'lucide-react';
import { GAME_VERSION } from '../data/catalog';
import { catalogHref, isPlainLinkClick } from '../navigation';

interface SiteHeaderProps {
  chimpsMode: boolean;
  onToggleChimps: () => void;
  onBrandClick: () => void;
  favoritesOnly: boolean;
  onFavorites: () => void;
}

export const SiteHeader = memo(function SiteHeader({
  chimpsMode,
  onToggleChimps,
  onBrandClick,
  favoritesOnly,
  onFavorites,
}: SiteHeaderProps) {
  const help = useRef<HTMLDialogElement>(null);
  return (
    <header className="site-header">
      <div className="wrap header-inner">
        <a
          className="brand"
          href={catalogHref}
          onClick={(event) => {
            if (!isPlainLinkClick(event)) return;
            event.preventDefault();
            onBrandClick();
          }}
        >
          <img src="/atlas.svg" width="42" height="42" alt="" />
          <span>
            Monkey <span>Matchups</span>
          </span>
        </a>
        <span className="version">v{GAME_VERSION}</span>
        <div className="header-actions">
          <button
            className="favorites"
            aria-label="Favorites"
            aria-pressed={favoritesOnly}
            onClick={onFavorites}
          >
            <Heart size={19} fill={favoritesOnly ? 'currentColor' : 'none'} />
            <span>Favorites</span>
          </button>
          <button
            className="chimps"
            aria-label="CHIMPS Mode"
            aria-pressed={chimpsMode}
            title="Hide Monkey Knowledge and synergies unavailable in CHIMPS"
            onClick={onToggleChimps}
          >
            <ShieldCheck size={20} />
            <span>
              CHIMPS<span> Mode</span>
            </span>
            <span className="switch" />
          </button>
          <button
            className="icon-button"
            aria-label="How to use the atlas"
            onClick={() => help.current?.showModal()}
          >
            <CircleHelp size={21} />
          </button>
        </div>
      </div>
      <dialog ref={help} aria-labelledby="help-title">
        <button
          className="icon-button"
          aria-label="Close help"
          onClick={() => help.current?.close()}
        >
          <X />
        </button>
        <h2 id="help-title">Using the atlas</h2>
        <p>
          In the catalog, press <kbd>Alt + /</kbd> to search by name, role, or Paragon.
          Select a heart to save a favorite on this device.
        </p>
        <p>
          Open a hero or monkey and select a partner in Synergy Links to see how the pair
          works. S, A, and B rank synergies from strongest to most situational.
        </p>
        <p>
          <strong>CHIMPS Mode</strong> hides Monkey Knowledge and incompatible synergies. Catalog
          prices use Medium difficulty. You can change difficulty in the crosspath builder.
        </p>
      </dialog>
    </header>
  );
});

export const SiteFooter = memo(function SiteFooter() {
  return (
    <footer className="wrap">
      <span>Monkey Matchups · v{GAME_VERSION}</span>
      <span>Unofficial fan guide · Bloons TD 6 artwork © Ninja Kiwi</span>
    </footer>
  );
});
