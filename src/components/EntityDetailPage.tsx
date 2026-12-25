import {
  ArrowLeft,
  Crown,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { COVERAGE_KEYS } from '../data';
import type { HeroNode, TowerNode } from '../data/types';
import { EntityPortrait } from './EntityPortrait';
import { EntitySynergyMap } from './EntitySynergyMap';
import { HeroLevelsSection } from './HeroLevelsSection';
import { TowerUpgradesSection } from './TowerUpgradesSection';
import {
  COVERAGE_META,
  PLACEMENT_META,
  formatCash,
  getNodeAccentColor,
  getNodeBadgeClasses,
  getNodeCategoryLabel,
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
  const accent = getNodeAccentColor(entity);
  const placement = PLACEMENT_META[entity.placement];

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100">
      <header className="sticky top-0 z-30 border-b border-[#334155] bg-[#111827]/95 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#334155] bg-[#1E293B] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-400/60 hover:text-white transition-colors shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Towers & Heroes</span>
            </button>
            <span className="hidden sm:inline text-slate-600">/</span>
            <span className="hidden sm:inline text-sm font-semibold text-slate-200 truncate">
              {entity.name}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleChimps}
            aria-pressed={chimpsMode}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all shrink-0 cursor-pointer ${
              chimpsMode
                ? 'border-rose-500/80 bg-rose-500/20 text-rose-100'
                : 'border-[#334155] bg-[#1E293B] text-slate-200 hover:border-amber-500/60 hover:text-amber-200'
            }`}
          >
            {chimpsMode ? (
              <ShieldAlert className="w-3.5 h-3.5 text-amber-300" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
            )}
            <span>CHIMPS Mode</span>
            {chimpsMode && (
              <span className="rounded bg-amber-500/25 border border-amber-400/60 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-200">
                No MK
              </span>
            )}
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-10">
        {/* Overview Hero Banner */}
        <section
          className="rounded-2xl border border-[#334155] bg-[#111827] p-5 sm:p-6 space-y-5"
          style={{ borderTop: `3px solid ${accent}` }}
        >
          <div className="flex flex-col sm:flex-row sm:items-start gap-5">
            <EntityPortrait
              imagePath={entity.imagePath}
              name={entity.name}
              size="hero"
              accentColor={accent}
            />

            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-50">
                    {entity.name}
                  </h1>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${getNodeBadgeClasses(entity)}`}
                    >
                      {getNodeCategoryLabel(entity)}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${placement.badgeClass}`}
                    >
                      {placement.label}
                    </span>
                    {entity.nodeType === 'hero' && (
                      <span className="inline-flex items-center rounded-md border border-[#334155] bg-[#0B1120] px-2 py-0.5 text-xs font-medium text-slate-300">
                        XP Speed: {entity.xpSpeed}
                      </span>
                    )}
                    {entity.nodeType === 'tower' && entity.paragonName && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-yellow-500/45 bg-yellow-500/15 px-2 py-0.5 text-xs font-semibold text-yellow-200">
                        <Crown className="w-3 h-3" />
                        {entity.paragonName}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-1.5 text-lg font-extrabold text-amber-300 tabular-nums">
                    {formatCash(entity.baseCost)}
                  </span>
                  <a
                    href={entity.wikiUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#334155] bg-[#1E293B] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/60 hover:text-cyan-200 transition-colors"
                  >
                    <span>Wiki</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              <p className="text-sm text-slate-200 leading-relaxed max-w-3xl">
                {entity.summary}
              </p>

              {entity.roles.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {entity.roles.map((role) => (
                    <span
                      key={role}
                      className="rounded-md border border-[#334155] bg-[#0B1120] px-2 py-0.5 text-[11px] font-medium text-slate-300"
                    >
                      {role}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 9-badge Coverage Grid */}
          <div className="pt-4 border-t border-[#1E293B]">
            <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
              {COVERAGE_KEYS.map((key) => {
                const covered = entity.coverage[key];
                const meta = COVERAGE_META[key];
                return (
                  <div
                    key={key}
                    title={meta.description}
                    data-covered={covered}
                    className={`rounded-lg border px-2 py-1.5 text-center text-[11px] font-semibold ${
                      covered
                        ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200'
                        : 'border-[#1E293B] bg-[#0B1120]/60 text-slate-500'
                    }`}
                  >
                    {meta.label}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Centered Synergy Map */}
        <EntitySynergyMap
          entity={entity}
          chimpsMode={chimpsMode}
          onToggleChimps={onToggleChimps}
          onNavigateEntity={onNavigateEntity}
        />

        {/* Upgrades & Crosspaths OR Hero Levels 1-20 */}
        {entity.nodeType === 'tower' ? (
          <TowerUpgradesSection tower={entity} />
        ) : (
          <HeroLevelsSection hero={entity} />
        )}
      </main>
    </div>
  );
}
