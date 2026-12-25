import { ArrowLeft, Crown, ExternalLink } from 'lucide-react';
import { COVERAGE_KEYS } from '../data';
import type { HeroNode, TowerNode } from '../data/types';
import { EntityPortrait } from './EntityPortrait';
import { EntitySynergyMap } from './EntitySynergyMap';
import { HeroLevelsSection } from './HeroLevelsSection';
import { SiteFooter, SiteHeader } from './SiteChrome';
import { TowerUpgradesSection } from './TowerUpgradesSection';
import {
  COVERAGE_META,
  PLACEMENT_META,
  formatCash,
  getNodeCardBackground,
  getNodeCategoryLabel,
  isNodeCardDark,
} from './theme';

interface EntityDetailPageProps {
  entity: HeroNode | TowerNode;
  chimpsMode: boolean;
  onToggleChimps: () => void;
  onBack: () => void;
  onNavigateEntity: (entityId: string) => void;
}

export function EntityDetailPage({
  entity,
  chimpsMode,
  onToggleChimps,
  onBack,
  onNavigateEntity,
}: EntityDetailPageProps) {
  const bannerBg = getNodeCardBackground(entity);
  const dark = isNodeCardDark(entity);
  const placement = PLACEMENT_META[entity.placement];

  return (
    <div className="min-h-screen text-[#1b2442] flex flex-col">
      <SiteHeader
        chimpsMode={chimpsMode}
        onToggleChimps={onToggleChimps}
        onBrandClick={onBack}
      />

      <main className="flex-1 w-[min(980px,92%)] mx-auto pt-3 sm:pt-5 pb-4 space-y-8 sm:space-y-10">
        {/* Toolbar */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="group inline-flex items-center gap-2.5 text-sm sm:text-base font-extrabold text-[#1b2442] hover:underline underline-offset-4 cursor-pointer"
          >
            <span className="btd-glossy-btn grid place-items-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-b from-[#38beff] to-[#1279d8] text-white shrink-0">
              <ArrowLeft
                className="relative z-10 w-4 h-4 sm:w-5 sm:h-5 drop-shadow-[0_1px_1px_rgba(0,0,0,0.4)]"
                strokeWidth={3}
              />
            </span>
            <span>All Towers &amp; Heroes</span>
          </button>

          <a
            href={entity.wikiUrl}
            target="_blank"
            rel="noreferrer"
            className="yt-btn inline-flex items-center gap-1.5 bg-[#fffdf7] px-4 min-h-[40px] text-xs sm:text-sm font-extrabold text-[#1b2442]"
          >
            <span>Wiki</span>
            <ExternalLink className="w-3.5 h-3.5" strokeWidth={2.3} />
          </a>
        </div>

        {/* Overview Sheet */}
        <section className="yt-sheet">
          <div
            className="px-5 py-6 sm:px-8 sm:py-7 border-b-[2.5px] border-[#1b2442] flex flex-col sm:flex-row sm:items-center justify-between gap-5"
            style={{ backgroundColor: bannerBg }}
          >
            <div className="min-w-0 flex-1 space-y-3">
              <h1
                className={`font-display text-[34px] sm:text-[50px] leading-[1.06] tracking-[-0.03em] break-words ${
                  dark ? 'text-[#fffdf7]' : 'text-[#1b2442]'
                }`}
              >
                {entity.name}
              </h1>

              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full border-2 border-[#1b2442] bg-[#fffdf7] px-3 py-0.5 text-sm font-extrabold text-[#1b2442] tabular-nums">
                  {formatCash(entity.baseCost)}
                </span>
                <span
                  className={`inline-flex items-center rounded-full border-2 border-[#1b2442] px-3 py-0.5 text-xs font-extrabold ${
                    dark
                      ? 'bg-[#f5dd90] text-[#1b2442]'
                      : 'bg-[#324376] text-[#fffdf7]'
                  }`}
                >
                  {getNodeCategoryLabel(entity)}
                </span>
                <span
                  className={`inline-flex items-center rounded-full border-2 px-3 py-0.5 text-xs font-bold ${placement.badgeClass}`}
                >
                  {placement.label}
                </span>
                {entity.nodeType === 'hero' && (
                  <span className="inline-flex items-center rounded-full border-2 border-[#1b2442] bg-[#fffdf7] px-3 py-0.5 text-xs font-bold text-[#1b2442]">
                    XP Speed: {entity.xpSpeed}
                  </span>
                )}
                {entity.nodeType === 'tower' && entity.paragonName && (
                  <span className="inline-flex items-center gap-1 rounded-full border-2 border-[#1b2442] bg-[#f5dd90] px-3 py-0.5 text-xs font-extrabold text-[#1b2442]">
                    <Crown className="w-3.5 h-3.5" strokeWidth={2.3} />
                    {entity.paragonName}
                  </span>
                )}
              </div>
            </div>

            {entity.imagePath && (
              <div className="self-center sm:self-auto">
                <EntityPortrait
                  imagePath={entity.imagePath}
                  name={entity.name}
                  size="hero"
                />
              </div>
            )}
          </div>

          <div className="px-5 py-6 sm:px-8 sm:py-7 bg-[#fffdf7] space-y-5">
            <p className="text-[15px] sm:text-[18px] font-medium text-[#1b2442] leading-relaxed max-w-3xl">
              {entity.summary}
            </p>

            {entity.roles.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {entity.roles.map((role) => (
                  <span
                    key={role}
                    className="rounded-full border-[1.5px] border-[#1b2442] bg-[#fffbf0] px-3 py-0.5 text-xs font-bold text-[#1b2442]"
                  >
                    {role}
                  </span>
                ))}
              </div>
            )}

            <div className="pt-4 border-t-2 border-dashed border-[#324376]/20">
              <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
                {COVERAGE_KEYS.map((key) => {
                  const covered = entity.coverage[key];
                  const meta = COVERAGE_META[key];
                  return (
                    <div
                      key={key}
                      title={meta.description}
                      data-covered={covered}
                      className={`rounded-xl px-2 py-1.5 text-center text-[11px] font-extrabold ${
                        covered
                          ? 'border-2 border-[#1b2442] bg-[#f5dd90] text-[#1b2442]'
                          : 'border border-[#324376]/20 bg-[#fdf6e3] text-[#586ba4]'
                      }`}
                    >
                      {meta.label}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Centered Synergy Map Sheet */}
        <EntitySynergyMap
          entity={entity}
          chimpsMode={chimpsMode}
          onToggleChimps={onToggleChimps}
          onNavigateEntity={onNavigateEntity}
        />

        {/* Upgrades & Crosspaths OR Hero Levels 1-20 Sheet */}
        {entity.nodeType === 'tower' ? (
          <TowerUpgradesSection tower={entity} />
        ) : (
          <HeroLevelsSection hero={entity} />
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
