import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Crown } from 'lucide-react';
import type { TowerNode } from '../data/types';
import {
  applyCrosspathStep,
  computeCrosspathSummary,
  getAllValidCrosspaths,
  getBaseCostForDifficulty,
  getTier5Crosspaths,
  getUpgradeCostForDifficulty,
  roundBtd6Cost,
  getDifficultyMultiplier,
  type CrosspathTuple,
  type DifficultyKey,
  type UpgradePathKey,
} from '../engine/crosspaths';
import { formatCash } from './theme';

const DIFFICULTIES: Array<{ id: DifficultyKey; label: string }> = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
  { id: 'impoppable', label: 'Impoppable' },
];

const PATH_META: Array<{
  key: UpgradePathKey;
  index: 0 | 1 | 2;
  label: string;
  badgeClass: string;
  activeClass: string;
  ringClass: string;
}> = [
  {
    key: 'top',
    index: 0,
    label: 'Path 1 (Top)',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200',
    activeClass: 'border-emerald-400/70 bg-emerald-500/15 text-emerald-100',
    ringClass: 'ring-1 ring-emerald-400/60 border-emerald-400/70 bg-[#162330]',
  },
  {
    key: 'middle',
    index: 1,
    label: 'Path 2 (Middle)',
    badgeClass: 'border-sky-500/40 bg-sky-500/15 text-sky-200',
    activeClass: 'border-sky-400/70 bg-sky-500/15 text-sky-100',
    ringClass: 'ring-1 ring-sky-400/60 border-sky-400/70 bg-[#132032]',
  },
  {
    key: 'bottom',
    index: 2,
    label: 'Path 3 (Bottom)',
    badgeClass: 'border-amber-500/40 bg-amber-500/15 text-amber-200',
    activeClass: 'border-amber-400/70 bg-amber-500/15 text-amber-100',
    ringClass: 'ring-1 ring-amber-400/60 border-amber-400/70 bg-[#231e19]',
  },
];

interface TowerUpgradesSectionProps {
  tower: TowerNode;
}

export function TowerUpgradesSection({ tower }: TowerUpgradesSectionProps) {
  const [difficulty, setDifficulty] = useState<DifficultyKey>('medium');
  const [crosspath, setCrosspath] = useState<CrosspathTuple>([0, 0, 0]);
  const [allTableOpen, setAllTableOpen] = useState(false);
  const [tablePathFilter, setTablePathFilter] = useState<'all' | UpgradePathKey>(
    'all',
  );

  const hasUpgrades =
    tower.upgrades.top.length > 0 ||
    tower.upgrades.middle.length > 0 ||
    tower.upgrades.bottom.length > 0;

  const activeSummary = useMemo(
    () => computeCrosspathSummary(tower, crosspath, difficulty),
    [tower, crosspath, difficulty],
  );

  const tier5Builds = useMemo(
    () => getTier5Crosspaths(tower, difficulty),
    [tower, difficulty],
  );

  const allCrosspaths = useMemo(
    () => getAllValidCrosspaths(tower, difficulty),
    [tower, difficulty],
  );

  const visibleCrosspaths = useMemo(() => {
    if (tablePathFilter === 'all') return allCrosspaths;
    return allCrosspaths.filter((cp) => cp.primaryPath === tablePathFilter);
  }, [allCrosspaths, tablePathFilter]);

  const paragonCost = useMemo(() => {
    const p = tower.upgrades.paragon;
    if (!p) return null;
    const exact = p.costs?.[difficulty];
    if (exact !== undefined) return exact;
    if (p.cost === null) return null;
    if (difficulty === 'medium') return p.cost;
    return roundBtd6Cost(p.cost * getDifficultyMultiplier(difficulty));
  }, [tower.upgrades.paragon, difficulty]);

  const handleSelectTier = (pathIndex: 0 | 1 | 2, tier: number) => {
    setCrosspath((prev) => applyCrosspathStep(prev, pathIndex, tier));
  };

  if (!hasUpgrades) {
    return (
      <section
        aria-labelledby="upgrades-heading"
        data-testid="tower-upgrades-section"
        className="space-y-4"
      >
        <h2
          id="upgrades-heading"
          className="text-xl font-bold tracking-tight text-slate-50"
        >
          Upgrades & Crosspaths
        </h2>
        <div className="rounded-2xl border border-[#334155] bg-[#111827] p-6 text-sm text-slate-400">
          Detailed upgrade data has not been loaded for {tower.name} yet.
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="upgrades-heading"
      data-testid="tower-upgrades-section"
      className="space-y-8"
    >
      {/* Header & Difficulty Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2
            id="upgrades-heading"
            className="text-xl font-bold tracking-tight text-slate-50"
          >
            Upgrades & Crosspaths
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            Base price ({difficulty}):{' '}
            <span className="font-semibold text-amber-300 tabular-nums">
              {formatCash(getBaseCostForDifficulty(tower, difficulty))}
            </span>
            {' · '}Click any upgrade to load it into the crosspath builder below.
          </p>
        </div>

        <div
          className="inline-flex items-center rounded-xl border border-[#334155] bg-[#111827] p-1"
          role="group"
          aria-label="Pricing difficulty"
        >
          {DIFFICULTIES.map((diff) => {
            const active = difficulty === diff.id;
            return (
              <button
                key={diff.id}
                type="button"
                aria-pressed={active}
                onClick={() => setDifficulty(diff.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/50'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {diff.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* All 3 Upgrade Paths x 5 Tiers */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {PATH_META.map((meta) => {
          const pathUpgrades = tower.upgrades[meta.key];
          const activeTier = crosspath[meta.index];
          return (
            <div
              key={meta.key}
              data-testid={`upgrade-path-${meta.key}`}
              className="rounded-2xl border border-[#334155] bg-[#111827] p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-100">{meta.label}</h3>
                <span
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold tabular-nums ${meta.badgeClass}`}
                >
                  Tier {activeTier}/5
                </span>
              </div>

              <div className="space-y-2">
                {pathUpgrades.map((upg) => {
                  const selected = activeTier >= upg.tier;
                  const tierCode =
                    meta.index === 0
                      ? `${upg.tier}-0-0`
                      : meta.index === 1
                        ? `0-${upg.tier}-0`
                        : `0-0-${upg.tier}`;
                  const cost = getUpgradeCostForDifficulty(upg, difficulty);

                  return (
                    <button
                      key={`${meta.key}-${upg.tier}`}
                      type="button"
                      data-testid={`upgrade-${meta.key}-${upg.tier}`}
                      aria-pressed={selected}
                      onClick={() =>
                        handleSelectTier(
                          meta.index,
                          activeTier === upg.tier ? upg.tier - 1 : upg.tier,
                        )
                      }
                      className={`w-full text-left rounded-xl border p-3 transition-all cursor-pointer space-y-1.5 ${
                        selected
                          ? meta.ringClass
                          : 'border-[#334155]/80 bg-[#0B1120]/70 hover:border-slate-500 hover:bg-[#141e33]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${meta.badgeClass}`}
                          >
                            {tierCode}
                          </span>
                          <span className="text-xs sm:text-[13px] font-bold text-slate-100 leading-snug">
                            {upg.name}
                          </span>
                        </div>
                        <span className="shrink-0 text-xs font-bold text-amber-300 tabular-nums">
                          {formatCash(cost)}
                        </span>
                      </div>
                      <p className="text-[11px] sm:text-xs text-slate-300 leading-relaxed">
                        {upg.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Paragon Card */}
      {tower.upgrades.paragon && (
        <div
          data-testid="paragon-card"
          className="rounded-2xl border border-yellow-500/45 bg-gradient-to-br from-yellow-500/10 via-[#111827] to-[#111827] p-5 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1 rounded-md border border-yellow-400/60 bg-yellow-500/20 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-yellow-200">
                <Crown className="w-3.5 h-3.5" />
                Paragon
              </span>
              <h3 className="text-lg font-bold text-yellow-100">
                {tower.upgrades.paragon.name}
              </h3>
            </div>
            {paragonCost !== null && (
              <span className="rounded-lg border border-yellow-400/50 bg-yellow-500/15 px-3 py-1 text-sm font-bold text-yellow-200 tabular-nums">
                {formatCash(paragonCost)}
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
            {tower.upgrades.paragon.description}
          </p>
        </div>
      )}

      {/* Interactive Crosspath Explorer */}
      <div
        data-testid="crosspath-explorer"
        className="rounded-2xl border border-[#334155] bg-[#111827] p-5 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-50">
              Crosspath Builder
            </h3>
            <p className="text-xs text-slate-400">
              Follows BTD6 rules: max 2 active paths, max 1 path past Tier 2.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              data-testid="active-crosspath-code"
              className="rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3 py-1.5 text-sm font-bold text-cyan-200 tabular-nums"
            >
              {activeSummary.code}
            </span>
            <span
              data-testid="active-crosspath-total"
              className="rounded-lg border border-amber-500/45 bg-amber-500/15 px-3 py-1.5 text-sm font-bold text-amber-200 tabular-nums"
            >
              {formatCash(activeSummary.totalCost)}
            </span>
            {(crosspath[0] > 0 || crosspath[1] > 0 || crosspath[2] > 0) && (
              <button
                type="button"
                onClick={() => setCrosspath([0, 0, 0])}
                className="rounded-lg border border-[#334155] bg-[#1E293B] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="space-y-2.5">
          {PATH_META.map((meta) => (
            <div
              key={meta.key}
              className="flex flex-wrap items-center gap-2"
            >
              <span className="w-32 shrink-0 text-xs font-semibold text-slate-300">
                {meta.label}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {[0, 1, 2, 3, 4, 5].map((tier) => {
                  const active = crosspath[meta.index] === tier;
                  return (
                    <button
                      key={tier}
                      type="button"
                      aria-label={`${meta.label} tier ${tier}`}
                      aria-pressed={active}
                      onClick={() => handleSelectTier(meta.index, tier)}
                      className={`w-9 h-8 rounded-lg border text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                        active
                          ? meta.activeClass
                          : 'border-[#334155] bg-[#0B1120] text-slate-400 hover:border-slate-500 hover:text-slate-100'
                      }`}
                    >
                      {tier}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-[#334155] bg-[#0B1120] p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 tabular-nums">
            <span>
              Base tower: {formatCash(activeSummary.baseCost)} + Upgrades:{' '}
              {formatCash(activeSummary.upgradeCost)}
            </span>
            <span className="font-semibold text-amber-300">
              Total ({difficulty}): {formatCash(activeSummary.totalCost)}
            </span>
          </div>
          {activeSummary.upgrades.length === 0 ? (
            <p className="text-xs text-slate-400">
              Base {tower.name} (0-0-0). Select tiers above or pick a Tier-5 crosspath below.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {activeSummary.upgrades.map(({ path, upgrade }) => {
                const badgeClass =
                  PATH_META.find((p) => p.key === path)?.badgeClass ?? '';
                return (
                  <span
                    key={`${path}-${upgrade.tier}`}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium ${badgeClass}`}
                  >
                    <span className="font-bold">T{upgrade.tier}</span>
                    <span>{upgrade.name}</span>
                    <span className="opacity-80 tabular-nums">
                      {formatCash(getUpgradeCostForDifficulty(upgrade, difficulty))}
                    </span>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* All 6 Tier-5 Crosspath Builds */}
      <div className="space-y-3">
        <h3 className="text-base font-bold text-slate-50">
          Tier-5 Crosspath Builds
        </h3>
        <div
          data-testid="tier5-crosspaths-grid"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
        >
          {tier5Builds.map((build) => {
            const isSelected = build.code === activeSummary.code;
            const mainUpgrade = build.upgrades.find(
              (u) => u.upgrade.tier === 5,
            );
            const secondaryUpgrades = build.upgrades.filter(
              (u) => u.path === build.secondaryPath,
            );
            const secondaryLabel =
              secondaryUpgrades.length > 0
                ? secondaryUpgrades[secondaryUpgrades.length - 1].upgrade.name
                : '';

            return (
              <button
                key={build.code}
                type="button"
                data-testid={`tier5-build-${build.code}`}
                onClick={() => setCrosspath(build.tuple)}
                className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer space-y-2 ${
                  isSelected
                    ? 'border-cyan-400/70 bg-cyan-500/10 ring-1 ring-cyan-400/50'
                    : 'border-[#334155] bg-[#111827] hover:border-slate-500 hover:bg-[#151f33]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md border border-cyan-500/45 bg-cyan-500/15 px-2 py-0.5 text-xs font-bold text-cyan-200 tabular-nums">
                    {build.code}
                  </span>
                  <span className="text-sm font-bold text-amber-300 tabular-nums">
                    {formatCash(build.totalCost)}
                  </span>
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-slate-100">
                    {mainUpgrade?.upgrade.name}
                  </div>
                  {secondaryLabel && (
                    <div className="text-[11px] text-slate-400">
                      + {secondaryLabel}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Collapsible All 63 Valid Crosspaths Table */}
      <div className="rounded-2xl border border-[#334155] bg-[#111827] overflow-hidden">
        <button
          type="button"
          onClick={() => setAllTableOpen((v) => !v)}
          aria-expanded={allTableOpen}
          className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#151f33] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-bold text-slate-100">
              All {allCrosspaths.length} Valid Crosspaths
            </span>
            <span className="rounded-full border border-[#334155] bg-[#0B1120] px-2 py-0.5 text-[11px] font-medium text-slate-400 tabular-nums">
              {difficulty}
            </span>
          </div>
          {allTableOpen ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>

        {allTableOpen && (
          <div className="border-t border-[#334155] p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'All Paths' },
                  { id: 'top', label: 'Top Main' },
                  { id: 'middle', label: 'Middle Main' },
                  { id: 'bottom', label: 'Bottom Main' },
                ] as const
              ).map((tab) => {
                const active = tablePathFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTablePathFilter(tab.id)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                      active
                        ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100'
                        : 'border-[#334155] bg-[#0B1120] text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="overflow-x-auto max-h-96 overflow-y-auto rounded-xl border border-[#334155]">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[#1E293B] text-slate-300 border-b border-[#334155]">
                  <tr>
                    <th className="px-3 py-2 font-semibold whitespace-nowrap">
                      Crosspath
                    </th>
                    <th className="px-3 py-2 font-semibold">Upgrades</th>
                    <th className="px-3 py-2 font-semibold text-right whitespace-nowrap">
                      Total Cost
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E293B] bg-[#0B1120]">
                  {visibleCrosspaths.map((cp) => {
                    const isCurrent = cp.code === activeSummary.code;
                    const primaryUpg = cp.upgrades.filter(
                      (u) => u.path === cp.primaryPath,
                    );
                    const secondaryUpg = cp.upgrades.filter(
                      (u) => u.path === cp.secondaryPath,
                    );
                    const primaryName =
                      primaryUpg[primaryUpg.length - 1]?.upgrade.name ?? '';
                    const secondaryName =
                      secondaryUpg[secondaryUpg.length - 1]?.upgrade.name ?? '';

                    return (
                      <tr
                        key={cp.code}
                        onClick={() => setCrosspath(cp.tuple)}
                        className={`cursor-pointer transition-colors ${
                          isCurrent
                            ? 'bg-cyan-500/15'
                            : 'hover:bg-[#151f33]'
                        }`}
                      >
                        <td className="px-3 py-2 font-bold text-cyan-200 tabular-nums whitespace-nowrap">
                          {cp.code}
                        </td>
                        <td className="px-3 py-2 text-slate-200">
                          {primaryName}
                          {secondaryName && (
                            <span className="text-slate-400">
                              {' + '}
                              {secondaryName}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-amber-300 tabular-nums whitespace-nowrap">
                          {formatCash(cp.totalCost)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
