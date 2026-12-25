import { useMemo, useState } from 'react';
import { Crown, ListTree, Plus } from 'lucide-react';
import type { TowerNode } from '../data/types';
import {
  applyCrosspathStep,
  computeCrosspathSummary,
  getAllValidCrosspaths,
  getBaseCostForDifficulty,
  getDifficultyMultiplier,
  getTier5Crosspaths,
  getUpgradeCostForDifficulty,
  roundBtd6Cost,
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
  headerBg: string;
  headerText: string;
  badgeClass: string;
  selectedBtnClass: string;
}> = [
  {
    key: 'top',
    index: 0,
    label: 'Path 1 (Top)',
    headerBg: '#586ba4',
    headerText: '#fffdf7',
    badgeClass: 'border-[#1b2442] bg-[#586ba4] text-[#fffdf7]',
    selectedBtnClass:
      'border-[#1b2442] bg-[#fbf0c8] shadow-[2px_3px_0_#1b2442]',
  },
  {
    key: 'middle',
    index: 1,
    label: 'Path 2 (Middle)',
    headerBg: '#f68e5f',
    headerText: '#1b2442',
    badgeClass: 'border-[#1b2442] bg-[#f68e5f] text-[#1b2442]',
    selectedBtnClass:
      'border-[#1b2442] bg-[#fbf0c8] shadow-[2px_3px_0_#1b2442]',
  },
  {
    key: 'bottom',
    index: 2,
    label: 'Path 3 (Bottom)',
    headerBg: '#f5dd90',
    headerText: '#1b2442',
    badgeClass: 'border-[#1b2442] bg-[#f5dd90] text-[#1b2442]',
    selectedBtnClass:
      'border-[#1b2442] bg-[#fbf0c8] shadow-[2px_3px_0_#1b2442]',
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
        className="yt-sheet"
      >
        <div className="px-5 py-5 sm:px-7 sm:py-6 border-b-2 border-[#1b2442] bg-[#fffdf7]">
          <h2
            id="upgrades-heading"
            className="font-display text-[24px] sm:text-[28px] text-[#1b2442]"
          >
            Upgrades &amp; Crosspaths
          </h2>
        </div>
        <div className="p-6 text-sm font-medium text-[#586ba4]">
          Detailed upgrade data has not been loaded for {tower.name} yet.
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="upgrades-heading"
      data-testid="tower-upgrades-section"
      className="yt-sheet"
    >
      {/* Sheet Header & Difficulty Switch */}
      <div className="px-5 py-5 sm:px-7 sm:py-6 border-b-2 border-[#1b2442] bg-[#fffdf7] flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2
            id="upgrades-heading"
            className="font-display text-[24px] sm:text-[28px] text-[#1b2442]"
          >
            Upgrades &amp; Crosspaths
          </h2>
          <p className="text-xs sm:text-sm font-medium text-[#586ba4]">
            Base price ({difficulty}):{' '}
            <span className="font-extrabold text-[#1b2442] tabular-nums">
              {formatCash(getBaseCostForDifficulty(tower, difficulty))}
            </span>
            {' · '}Click any upgrade to load it into the crosspath builder.
          </p>
        </div>

        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-full border-2 border-[#1b2442] bg-[#fdf6e3] p-1"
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
                className={`rounded-full px-3 py-1 text-xs font-extrabold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#324376] text-[#fffdf7]'
                    : 'text-[#1b2442] hover:bg-[#fbf0c8]'
                }`}
              >
                {diff.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Sheet Content */}
      <div className="p-5 sm:p-7 space-y-8 bg-[#fffdf7]">
        {/* All 3 Upgrade Paths x 5 Tiers */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {PATH_META.map((meta) => {
            const pathUpgrades = tower.upgrades[meta.key];
            const activeTier = crosspath[meta.index];
            return (
              <div
                key={meta.key}
                data-testid={`upgrade-path-${meta.key}`}
                className="rounded-2xl border-2 border-[#1b2442] bg-[#fdf6e3] overflow-hidden flex flex-col"
              >
                <div
                  className="px-4 py-3 border-b-2 border-[#1b2442] flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: meta.headerBg,
                    color: meta.headerText,
                  }}
                >
                  <h3 className="text-sm font-extrabold">{meta.label}</h3>
                  <span className="rounded-full border-[1.5px] border-[#1b2442] bg-[#fffdf7] px-2.5 py-0.5 text-[10px] font-extrabold text-[#1b2442] tabular-nums">
                    Tier {activeTier}/5
                  </span>
                </div>

                <div className="p-3 space-y-2">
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
                        className={`w-full text-left rounded-xl border-2 p-3 transition-all cursor-pointer space-y-1.5 ${
                          selected
                            ? meta.selectedBtnClass
                            : 'border-[#324376]/20 bg-[#fffdf7] hover:border-[#1b2442] hover:bg-[#fbf0c8]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`shrink-0 rounded-full border-[1.5px] px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${meta.badgeClass}`}
                            >
                              {tierCode}
                            </span>
                            <span className="text-xs sm:text-[13px] font-extrabold text-[#1b2442] leading-snug">
                              {upg.name}
                            </span>
                          </div>
                          <span className="shrink-0 text-xs font-extrabold text-[#1b2442] tabular-nums">
                            {formatCash(cost)}
                          </span>
                        </div>
                        <p className="text-[11px] sm:text-xs font-medium text-[#586ba4] leading-relaxed">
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
            className="rounded-2xl border-[2.5px] border-[#1b2442] bg-[#f5dd90] shadow-[3px_4px_0_#1b2442] p-5 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#324376] px-3 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#fffdf7]">
                  <Crown className="w-3.5 h-3.5" />
                  Paragon
                </span>
                <h3 className="font-display text-xl sm:text-2xl text-[#1b2442]">
                  {tower.upgrades.paragon.name}
                </h3>
              </div>
              {paragonCost !== null && (
                <span className="rounded-full border-2 border-[#1b2442] bg-[#fffdf7] px-3.5 py-1 text-sm font-extrabold text-[#1b2442] tabular-nums">
                  {formatCash(paragonCost)}
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm font-medium text-[#1b2442] leading-relaxed">
              {tower.upgrades.paragon.description}
            </p>
          </div>
        )}

        {/* Interactive Crosspath Explorer */}
        <div
          data-testid="crosspath-explorer"
          className="rounded-2xl border-2 border-[#1b2442] bg-[#fdf6e3] p-5 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-xl text-[#1b2442]">
                Crosspath Builder
              </h3>
              <p className="text-xs font-medium text-[#586ba4]">
                Follows BTD6 rules: max 2 active paths, max 1 path past Tier 2.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                data-testid="active-crosspath-code"
                className="rounded-full border-2 border-[#1b2442] bg-[#586ba4] px-3.5 py-1 text-sm font-extrabold text-[#fffdf7] tabular-nums"
              >
                {activeSummary.code}
              </span>
              <span
                data-testid="active-crosspath-total"
                className="rounded-full border-2 border-[#1b2442] bg-[#f5dd90] px-3.5 py-1 text-sm font-extrabold text-[#1b2442] tabular-nums"
              >
                {formatCash(activeSummary.totalCost)}
              </span>
              {(crosspath[0] > 0 || crosspath[1] > 0 || crosspath[2] > 0) && (
                <button
                  type="button"
                  onClick={() => setCrosspath([0, 0, 0])}
                  className="yt-filter-pill bg-[#fffdf7] px-3 py-1 text-xs font-extrabold text-[#1b2442] cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            {PATH_META.map((meta) => (
              <div key={meta.key} className="flex flex-wrap items-center gap-2">
                <span className="w-32 shrink-0 text-xs font-extrabold text-[#1b2442]">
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
                        className={`w-9 h-8 rounded-full border-2 text-xs font-extrabold tabular-nums transition-colors cursor-pointer ${
                          active
                            ? 'border-[#1b2442] bg-[#324376] text-[#fffdf7]'
                            : 'border-[#324376]/40 bg-[#fffdf7] text-[#1b2442] hover:border-[#1b2442] hover:bg-[#fbf0c8]'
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

          <div className="rounded-xl border-2 border-[#1b2442] bg-[#fffdf7] p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#586ba4] tabular-nums">
              <span>
                Base tower: {formatCash(activeSummary.baseCost)} + Upgrades:{' '}
                {formatCash(activeSummary.upgradeCost)}
              </span>
              <span className="font-extrabold text-[#1b2442]">
                Total ({difficulty}): {formatCash(activeSummary.totalCost)}
              </span>
            </div>
            {activeSummary.upgrades.length === 0 ? (
              <p className="text-xs font-medium text-[#586ba4]">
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
                      className={`inline-flex items-center gap-1.5 rounded-full border-[1.5px] px-2.5 py-0.5 text-[11px] font-bold ${badgeClass}`}
                    >
                      <span className="font-extrabold">T{upgrade.tier}</span>
                      <span>{upgrade.name}</span>
                      <span className="opacity-85 tabular-nums">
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
          <h3 className="font-display text-xl text-[#1b2442]">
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
                  className={`text-left rounded-2xl border-2 p-3.5 transition-all cursor-pointer space-y-2 ${
                    isSelected
                      ? 'border-[#1b2442] bg-[#fbf0c8] shadow-[3px_4px_0_#1b2442]'
                      : 'border-[#324376]/25 bg-[#fffdf7] hover:border-[#1b2442] hover:bg-[#fbf0c8]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full border-[1.5px] border-[#1b2442] bg-[#586ba4] px-2.5 py-0.5 text-xs font-extrabold text-[#fffdf7] tabular-nums">
                      {build.code}
                    </span>
                    <span className="text-sm font-extrabold text-[#1b2442] tabular-nums">
                      {formatCash(build.totalCost)}
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-xs font-extrabold text-[#1b2442]">
                      {mainUpgrade?.upgrade.name}
                    </div>
                    {secondaryLabel && (
                      <div className="text-[11px] font-medium text-[#586ba4]">
                        + {secondaryLabel}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Collapsible All 63 Valid Crosspaths Accordion */}
      <div className="border-t-2 border-[#1b2442]">
        <button
          type="button"
          onClick={() => setAllTableOpen((v) => !v)}
          aria-expanded={allTableOpen}
          className={`yt-accordion-trigger w-full px-5 sm:px-7 py-4 flex items-center gap-3.5 text-left text-[17px] sm:text-[19px] font-extrabold text-[#1b2442] transition-colors cursor-pointer hover:bg-[#fbf0c8] ${
            allTableOpen ? 'bg-[#fbf0c8]' : 'bg-[#fffdf7]'
          }`}
        >
          <ListTree className="w-5 h-5 shrink-0 text-[#1b2442]" strokeWidth={2.2} />
          <span>All {allCrosspaths.length} Valid Crosspaths</span>
          <span className="rounded-full border-[1.5px] border-[#1b2442] bg-[#fffbf0] px-2.5 py-0.5 text-[11px] font-bold text-[#1b2442] capitalize">
            {difficulty}
          </span>
          <Plus
            className={`w-5 h-5 ml-auto shrink-0 text-[#1b2442] transition-transform duration-150 ${
              allTableOpen ? 'rotate-45' : ''
            }`}
            strokeWidth={2.4}
          />
        </button>

        {allTableOpen && (
          <div className="border-t-2 border-[#324376]/15 bg-[#fffdf7] p-5 sm:p-7 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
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
                    className={`yt-filter-pill px-3 py-1 text-xs font-extrabold cursor-pointer ${
                      active
                        ? 'bg-[#324376] text-[#fffdf7]'
                        : 'bg-[#fffbf0] text-[#1b2442]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="overflow-x-auto max-h-96 overflow-y-auto rounded-2xl border-2 border-[#1b2442]">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[#fdf6e3] text-[#1b2442] border-b-2 border-[#1b2442]">
                  <tr>
                    <th className="px-4 py-2.5 font-extrabold whitespace-nowrap">
                      Crosspath
                    </th>
                    <th className="px-4 py-2.5 font-extrabold">Upgrades</th>
                    <th className="px-4 py-2.5 font-extrabold text-right whitespace-nowrap">
                      Total Cost
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#324376]/15 bg-[#fffdf7]">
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
                            ? 'bg-[#fbf0c8]'
                            : 'hover:bg-[#f5dd90]/55'
                        }`}
                      >
                        <td className="px-4 py-2.5 font-extrabold text-[#1b2442] tabular-nums whitespace-nowrap">
                          {cp.code}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-[#1b2442]">
                          {primaryName}
                          {secondaryName && (
                            <span className="font-medium text-[#586ba4]">
                              {' + '}
                              {secondaryName}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right font-extrabold text-[#1b2442] tabular-nums whitespace-nowrap">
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
