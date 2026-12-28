import { BuffCalculator } from './BuffCalculator';
import { memo, useMemo, useState } from 'react';
import { Crown, ListTree, ChevronDown } from 'lucide-react';
import type { TowerNode } from '../data/types';
import {
  VALID_CROSSPATH_COUNT,
  applyCrosspathStep,
  computeCrosspathSummary,
  getAllValidCrosspaths,
  getDifficultyMultiplier,
  getTier5Crosspaths,
  getUpgradeCostForDifficulty,
  roundBtd6Cost,
  type CrosspathSummary,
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

const paths = [
  { key: 'top', index: 0, label: 'Top path' },
  { key: 'middle', index: 1, label: 'Middle path' },
  { key: 'bottom', index: 2, label: 'Bottom path' },
] as const;

interface TowerUpgradesSectionProps {
  tower: TowerNode;
  chimpsMode: boolean;
}

export const TowerUpgradesSection = memo(function TowerUpgradesSection({ tower, chimpsMode }: TowerUpgradesSectionProps) {
  const [difficulty, setDifficulty] = useState<DifficultyKey>('medium');
  const [crosspath, setCrosspath] = useState<CrosspathTuple>([0, 0, 0]);
  const [allTableOpen, setAllTableOpen] = useState(false);
  const [tablePathFilter, setTablePathFilter] = useState<'all' | UpgradePathKey>('all');

  const hasUpgrades =
    tower.upgrades.top.length > 0 ||
    tower.upgrades.middle.length > 0 ||
    tower.upgrades.bottom.length > 0;

  const activeSummary = useMemo(
    () => computeCrosspathSummary(tower, crosspath, difficulty),
    [tower, crosspath, difficulty],
  );

  const tier5Builds = useMemo(() => getTier5Crosspaths(tower, difficulty), [tower, difficulty]);

  const allCrosspaths = useMemo(
    () => (allTableOpen ? getAllValidCrosspaths(tower, difficulty) : []),
    [tower, difficulty, allTableOpen],
  );

  const visibleCrosspaths = useMemo(() => {
    if (!allTableOpen) return [];
    if (tablePathFilter === 'all') return allCrosspaths;
    return allCrosspaths.filter((cp) => cp.primaryPath === tablePathFilter);
  }, [allCrosspaths, tablePathFilter, allTableOpen]);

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

  return (
    <section
      tabIndex={-1}
      id="progression"
      className="panel"
      aria-labelledby="upgrades-heading"
      data-testid="tower-upgrades-section"
    >
      <div className="spread panel-title">
        <h2 id="upgrades-heading">Upgrades &amp; crosspaths</h2>
        <div className="row" role="group" aria-label="Pricing difficulty">
          {DIFFICULTIES.map((diff) => (
            <button
              key={diff.id}
              className="chip"
              aria-pressed={difficulty === diff.id}
              onClick={() => setDifficulty(diff.id)}
            >
              {diff.label}
            </button>
          ))}
        </div>
      </div>
      {!hasUpgrades ? (
        <p className="panel-body">Upgrade details are unavailable for {tower.name}.</p>
      ) : (
        <div className="panel-body upgrades">
          <div className="builder" data-testid="crosspath-explorer">
            <div className="spread">
              <h3>Crosspath builder</h3>
              <div className="row" aria-live="polite">
                <b className="code" data-testid="active-crosspath-code">
                  {activeSummary.code}
                </b>
                <strong data-testid="active-crosspath-total">
                  {formatCash(activeSummary.totalCost)}
                </strong>
                <button
                  className="link"
                  onClick={() => setCrosspath([0, 0, 0])}
                  disabled={!activeSummary.upgrades.length}
                >
                  Reset
                </button>
              </div>
            </div>
            <p>Choose up to two paths. Only one can go above tier 2.</p>
            <div className="three-cols">
              {paths.map(({ key, index, label }) => (
                <div key={key}>
                  <strong>{label}</strong>
                  <div className="tiers">
                    {[0, 1, 2, 3, 4, 5].map((tier) => (
                      <button
                        key={tier}
                        aria-label={`${label} tier ${tier}`}
                        aria-pressed={crosspath[index] === tier}
                        onClick={() => handleSelectTier(index, tier)}
                      >
                        {tier}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div>
              Base {formatCash(activeSummary.baseCost)} + upgrades{' '}
              {formatCash(activeSummary.upgradeCost)}
            </div>
            {activeSummary.upgrades.length > 0 && (
              <div className="row">
                {activeSummary.upgrades.map(({ path, upgrade }) => (
                  <span className="kind" key={path + upgrade.tier}>
                    {upgrade.name} · {formatCash(getUpgradeCostForDifficulty(upgrade, difficulty))}
                  </span>
                ))}
              </div>
            )}
          </div>
          <BuffCalculator key={tower.id} tower={tower} path={crosspath} chimps={chimpsMode} />
          <div className="three-cols">
            {paths.map(({ key, index, label }) => (
              <div key={key} data-testid={'upgrade-path-' + key} className={'path ' + key}>
                <h3 className="spread">
                  {label}
                  <small>Tier {crosspath[index]}/5</small>
                </h3>
                {tower.upgrades[key].map((upgrade) => {
                  const { tier } = upgrade;
                  const code = [0, 0, 0];
                  code[index] = tier;
                  return (
                    <button
                      key={tier}
                      data-testid={`upgrade-${key}-${tier}`}
                      aria-pressed={crosspath[index] >= tier}
                      onClick={() =>
                        handleSelectTier(index, crosspath[index] === tier ? tier - 1 : tier)
                      }
                    >
                      <span className="spread">
                        <b className="code">{code.join('-')}</b>
                        <strong>{upgrade.name}</strong>
                        <b className="cash">
                          {formatCash(getUpgradeCostForDifficulty(upgrade, difficulty))}
                        </b>
                      </span>
                      {upgrade.description}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          {tower.upgrades.paragon && (
            <div className="paragon" data-testid="paragon-card">
              <div className="spread">
                <h3>
                  <Crown size={20} />
                  Paragon · {tower.upgrades.paragon.name}
                </h3>
                {paragonCost !== null && <b>{formatCash(paragonCost)}</b>}
              </div>
              <p>{tower.upgrades.paragon.description}</p>
            </div>
          )}
          <div>
            <h3 className="spread">
              Tier-5 builds{' '}
              <small>
                Selected {activeSummary.code} · {formatCash(activeSummary.totalCost)}
              </small>
            </h3>
            <div className="three-cols" data-testid="tier5-crosspaths-grid">
              {tier5Builds.map((build) => (
                <button
                  className="build"
                  key={build.code}
                  data-testid={'tier5-build-' + build.code}
                  aria-pressed={activeSummary.code === build.code}
                  onClick={() => setCrosspath(build.tuple)}
                >
                  <span className="spread">
                    <b className="code">{build.code}</b>
                    <b className="cash">{formatCash(build.totalCost)}</b>
                  </span>
                  {buildName(tower, build)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {hasUpgrades && (
        <>
          <button
            className="disclosure"
            aria-expanded={allTableOpen}
            onClick={() => setAllTableOpen(!allTableOpen)}
          >
            <ListTree size={20} />
            All {VALID_CROSSPATH_COUNT} Valid Crosspaths
            <ChevronDown size={18} />
          </button>
          {allTableOpen && (
            <div className="panel-body">
              <div className="row" role="group" aria-label="Primary path">
                <button
                  className="chip"
                  aria-pressed={tablePathFilter === 'all'}
                  onClick={() => setTablePathFilter('all')}
                >
                  All paths
                </button>
                {paths.map((path) => (
                  <button
                    key={path.key}
                    className="chip"
                    aria-pressed={tablePathFilter === path.key}
                    onClick={() => setTablePathFilter(path.key)}
                  >
                    {path.label}
                  </button>
                ))}
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Crosspath</th>
                    <th>Upgrades</th>
                    <th>Total cost</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleCrosspaths.map((build) => (
                    <CrosspathRow
                      key={build.code}
                      build={build}
                      active={build.code === activeSummary.code}
                      tower={tower}
                      setCrosspath={setCrosspath}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
});

function buildName(tower: TowerNode, build: CrosspathSummary) {
  const primary = build.primaryPath;
  if (!primary) return tower.name;
  const pIdx = primary === 'top' ? 0 : primary === 'middle' ? 1 : 2;
  const pName = tower.upgrades[primary][build.tuple[pIdx] - 1]?.name;
  const secondary = build.secondaryPath;
  if (!secondary) return pName || tower.name;
  const sIdx = secondary === 'top' ? 0 : secondary === 'middle' ? 1 : 2;
  const sName = tower.upgrades[secondary][build.tuple[sIdx] - 1]?.name;
  if (pName && sName) return `${pName} + ${sName}`;
  return pName || sName || tower.name;
}

const CrosspathRow = memo(function CrosspathRow({
  build, active, tower, setCrosspath,
}: {
  build: CrosspathSummary;
  active: boolean;
  tower: TowerNode;
  setCrosspath: (tuple: CrosspathTuple) => void;
}) {
  return (
    <tr
      data-active={active}
      onClick={() => setCrosspath(build.tuple)}
    >
      <td>
        <button className="code" aria-pressed={active}>
          {build.code}
        </button>
      </td>
      <td>{buildName(tower, build)}</td>
      <td>{formatCash(build.totalCost)}</td>
    </tr>
  );
});
