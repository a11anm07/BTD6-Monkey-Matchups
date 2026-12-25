import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { getNodeById } from '../data';
import type { HeroNode, NodeType, SynergyEdge, TowerNode } from '../data/types';
import { getEntityHubGraph } from '../engine/synergyEngine';
import { EntityBadge, KindBadge, StrengthBadge } from './EntityBadge';
import { SynergyGraph } from './SynergyGraph';
import { DIRECTION_LABELS, MK_SCOPE_LABELS } from './theme';

interface EntitySynergyMapProps {
  entity: HeroNode | TowerNode;
  chimpsMode: boolean;
  onToggleChimps: () => void;
  onNavigateEntity: (entityId: string) => void;
}

const NEIGHBOR_FILTER_OPTIONS: Array<{
  type: NodeType;
  label: string;
  activeClass: string;
}> = [
  {
    type: 'hero',
    label: 'Heroes',
    activeClass: 'border-rose-400/60 bg-rose-500/20 text-rose-100',
  },
  {
    type: 'tower',
    label: 'Monkeys',
    activeClass: 'border-blue-400/60 bg-blue-500/20 text-blue-100',
  },
  {
    type: 'mk',
    label: 'Monkey Knowledge',
    activeClass: 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100',
  },
];

export function EntitySynergyMap({
  entity,
  chimpsMode,
  onToggleChimps,
  onNavigateEntity,
}: EntitySynergyMapProps) {
  const [enabledTypes, setEnabledTypes] = useState<NodeType[]>([
    'hero',
    'tower',
    'mk',
  ]);
  const [includeClassWideMk, setIncludeClassWideMk] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [showGlobalMks, setShowGlobalMks] = useState(false);

  const hubGraph = useMemo(
    () =>
      getEntityHubGraph(entity.id, {
        chimpsMode,
        includeClassWideMk,
        neighborTypes: enabledTypes,
      }),
    [entity.id, chimpsMode, includeClassWideMk, enabledTypes],
  );

  const counts = useMemo(() => {
    if (!hubGraph) return { heroes: 0, towers: 0, mks: 0 };
    let heroes = 0;
    let towers = 0;
    let mks = 0;
    for (const node of hubGraph.nodes) {
      if (node.id === entity.id) continue;
      if (node.nodeType === 'hero') heroes += 1;
      else if (node.nodeType === 'tower') towers += 1;
      else mks += 1;
    }
    return { heroes, towers, mks };
  }, [hubGraph, entity.id]);

  const toggleType = (type: NodeType) => {
    setEnabledTypes((prev) => {
      if (prev.includes(type)) {
        const next = prev.filter((t) => t !== type);
        return next.length === 0 ? prev : next;
      }
      return [...prev, type];
    });
  };

  const selectedEdge: SynergyEdge | null = useMemo(() => {
    if (!hubGraph || !selectedEdgeId) return null;
    return hubGraph.edges.find((e) => e.id === selectedEdgeId) ?? null;
  }, [hubGraph, selectedEdgeId]);

  const selectedPartnerNode = useMemo(() => {
    if (!selectedNodeId || selectedNodeId === entity.id) return null;
    return getNodeById(selectedNodeId) ?? null;
  }, [selectedNodeId, entity.id]);

  const selectedPartnerEdges = useMemo(() => {
    if (!hubGraph || !selectedPartnerNode) return [];
    return hubGraph.edges.filter(
      (e) =>
        e.sourceId === selectedPartnerNode.id ||
        e.targetId === selectedPartnerNode.id,
    );
  }, [hubGraph, selectedPartnerNode]);

  const getPartnerForEdge = (edge: SynergyEdge) => {
    const partnerId = edge.sourceId === entity.id ? edge.targetId : edge.sourceId;
    return getNodeById(partnerId) ?? null;
  };

  if (!hubGraph) {
    return null;
  }

  return (
    <section
      aria-labelledby="synergy-map-heading"
      data-testid="entity-synergy-map-section"
      className="space-y-4"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h2
            id="synergy-map-heading"
            className="text-xl font-bold tracking-tight text-slate-50"
          >
            Synergy Map
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            Centered on <span className="font-semibold text-slate-200">{entity.name}</span>
            {' · '}Showing only direct synergies sprouting from this{' '}
            {entity.nodeType === 'hero' ? 'hero' : 'tower'}.
          </p>
        </div>

        <div
          data-testid="entity-hub-counts"
          className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[#334155] bg-[#111827] px-3 py-1 text-[11px] font-medium tabular-nums"
        >
          <span className="text-emerald-300">
            {hubGraph.edges.length} synergies
          </span>
          <span className="text-slate-600">·</span>
          <span className="text-rose-300">{counts.heroes} Heroes</span>
          <span className="text-slate-600">·</span>
          <span className="text-blue-300">{counts.towers} Monkeys</span>
          <span className="text-slate-600">·</span>
          <span className={chimpsMode ? 'text-slate-500 line-through' : 'text-cyan-300'}>
            {chimpsMode ? 0 : counts.mks} MK
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#334155] bg-[#111827] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {NEIGHBOR_FILTER_OPTIONS.map((opt) => {
            const disabled = chimpsMode && opt.type === 'mk';
            const active = !disabled && enabledTypes.includes(opt.type);
            return (
              <button
                key={opt.type}
                type="button"
                disabled={disabled}
                aria-pressed={active}
                onClick={() => toggleType(opt.type)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  active
                    ? opt.activeClass
                    : 'border-[#334155] bg-[#0B1120] text-slate-400 hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!chimpsMode && hubGraph.classWideMkCount > 0 && (
            <label
              htmlFor="toggle-class-wide-mk"
              className="inline-flex items-center gap-2 rounded-lg border border-[#334155] bg-[#0B1120] px-2.5 py-1 text-xs text-slate-200 cursor-pointer select-none hover:border-cyan-500/50"
            >
              <input
                id="toggle-class-wide-mk"
                name="toggle-class-wide-mk"
                type="checkbox"
                checked={includeClassWideMk}
                onChange={(e) => setIncludeClassWideMk(e.target.checked)}
                className="accent-cyan-400"
              />
              <span>
                Class-Wide MK (+{hubGraph.classWideMkCount})
              </span>
            </label>
          )}
        </div>
      </div>

      {/* Centered Graph + Side Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        <div className="lg:col-span-2 h-[480px] sm:h-[540px] rounded-2xl border border-[#334155] overflow-hidden bg-[#0B1120]">
          <SynergyGraph
            nodes={hubGraph.nodes}
            edges={hubGraph.edges}
            filterState={hubGraph.filterState}
            selectedNodeId={selectedNodeId}
            selectedEdgeId={selectedEdgeId}
            centerRequest={null}
            requireModifierForWheelZoom={true}
            onSelectNode={(id) => {
              setSelectedEdgeId(null);
              setSelectedNodeId(id);
            }}
            onSelectEdge={(id) => {
              setSelectedNodeId(null);
              setSelectedEdgeId(id);
            }}
            onClearSelection={() => {
              setSelectedNodeId(null);
              setSelectedEdgeId(null);
            }}
            onResetFilters={() => {
              setEnabledTypes(['hero', 'tower', 'mk']);
              setIncludeClassWideMk(false);
            }}
            onApplyPreset={() => {}}
            onToggleChimps={onToggleChimps}
          />
        </div>

        {/* Selected Synergy / Partner Card */}
        <div
          data-testid="hub-inspector-card"
          className="rounded-2xl border border-[#334155] bg-[#111827] p-4 flex flex-col gap-3 max-h-[540px] overflow-y-auto"
        >
          {selectedEdge ? (
            (() => {
              const partner = getPartnerForEdge(selectedEdge);
              return (
                <>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StrengthBadge strength={selectedEdge.strength} />
                    <KindBadge kind={selectedEdge.kind} />
                    <span
                      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                        selectedEdge.chimpsLegal
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                          : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {selectedEdge.chimpsLegal ? (
                        <>
                          <ShieldCheck className="w-3 h-3" />
                          CHIMPS Legal
                        </>
                      ) : (
                        <>
                          <ShieldAlert className="w-3 h-3" />
                          Non-CHIMPS
                        </>
                      )}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-50 leading-snug">
                    {selectedEdge.title}
                  </h3>
                  <div className="text-[11px] font-medium text-cyan-300">
                    {DIRECTION_LABELS[selectedEdge.direction]}
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {selectedEdge.mechanism}
                  </p>
                  <div className="rounded-xl border border-[#334155] bg-[#0B1120] p-3 space-y-1.5 text-[11px]">
                    <div className="text-slate-300">
                      <span className="font-semibold text-slate-400">Source: </span>
                      {selectedEdge.sourceDetail}
                    </div>
                    <div className="text-slate-300">
                      <span className="font-semibold text-slate-400">Target: </span>
                      {selectedEdge.targetDetail}
                    </div>
                  </div>
                  {partner && (
                    <div className="mt-auto pt-2 border-t border-[#1E293B] space-y-2">
                      {partner.nodeType === 'mk' ? (
                        <div className="space-y-1.5">
                          <EntityBadge node={partner} size="md" showCategory />
                          <p className="text-[11px] text-slate-300 leading-relaxed">
                            {partner.description}
                          </p>
                          <a
                            href={partner.wikiUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
                          >
                            <span>Wiki</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onNavigateEntity(partner.id)}
                          className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-500/50 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/25 cursor-pointer"
                        >
                          <span>Open {partner.name} Page</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </>
              );
            })()
          ) : selectedPartnerNode ? (
            <>
              <div className="space-y-2">
                <EntityBadge
                  node={selectedPartnerNode}
                  size="md"
                  showCategory
                />
                <p className="text-xs text-slate-300 leading-relaxed">
                  {selectedPartnerNode.nodeType === 'mk'
                    ? selectedPartnerNode.description
                    : selectedPartnerNode.summary}
                </p>
              </div>
              <div className="space-y-2 pt-2 border-t border-[#1E293B]">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Synergies with {entity.name} ({selectedPartnerEdges.length})
                </div>
                {selectedPartnerEdges.map((edge) => (
                  <button
                    key={edge.id}
                    type="button"
                    onClick={() => {
                      setSelectedNodeId(null);
                      setSelectedEdgeId(edge.id);
                    }}
                    className="w-full text-left rounded-xl border border-[#334155] bg-[#0B1120] p-2.5 hover:border-cyan-400/60 transition-colors cursor-pointer space-y-1"
                  >
                    <div className="flex items-center gap-1.5">
                      <StrengthBadge strength={edge.strength} size="xs" />
                      <span className="text-xs font-bold text-slate-100">
                        {edge.title}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 line-clamp-2">
                      {edge.mechanism}
                    </p>
                  </button>
                ))}
              </div>
              {selectedPartnerNode.nodeType !== 'mk' ? (
                <button
                  type="button"
                  onClick={() => onNavigateEntity(selectedPartnerNode.id)}
                  className="mt-auto w-full inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-500/50 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/25 cursor-pointer"
                >
                  <span>Open {selectedPartnerNode.name} Page</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <a
                  href={selectedPartnerNode.wikiUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
                >
                  <span>Bloons Wiki</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-100">
                  Direct Synergies
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Click any node or spoke line on the map to inspect details, or
                  pick a synergy below.
                </p>
              </div>
              <div className="space-y-2">
                {hubGraph.edges.slice(0, 8).map((edge) => {
                  const partner = getPartnerForEdge(edge);
                  return (
                    <button
                      key={edge.id}
                      type="button"
                      onClick={() => setSelectedEdgeId(edge.id)}
                      className="w-full text-left rounded-xl border border-[#334155] bg-[#0B1120] p-2.5 hover:border-cyan-400/55 transition-colors cursor-pointer space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <StrengthBadge strength={edge.strength} size="xs" />
                          <span className="text-xs font-semibold text-slate-100 truncate">
                            {edge.title}
                          </span>
                        </div>
                        <KindBadge kind={edge.kind} size="xs" />
                      </div>
                      {partner && (
                        <div className="text-[11px] text-slate-400 truncate">
                          {partner.name}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Full Scannable Direct Synergies List */}
      <div className="rounded-2xl border border-[#334155] bg-[#111827] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-100">
            All Direct Synergies ({hubGraph.edges.length})
          </h3>
        </div>
        {hubGraph.edges.length === 0 ? (
          <p className="text-xs text-slate-400">
            No matching synergies with the current filter settings.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {hubGraph.edges.map((edge) => {
              const partner = getPartnerForEdge(edge);
              const isSelected = selectedEdgeId === edge.id;
              return (
                <div
                  key={edge.id}
                  className={`rounded-xl border p-3 space-y-2 transition-colors ${
                    isSelected
                      ? 'border-cyan-400/70 bg-cyan-500/10'
                      : 'border-[#334155] bg-[#0B1120]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedNodeId(null);
                        setSelectedEdgeId(edge.id);
                      }}
                      className="text-left flex items-center gap-1.5 min-w-0 cursor-pointer hover:text-cyan-200"
                    >
                      <StrengthBadge strength={edge.strength} size="xs" />
                      <span className="text-xs font-bold text-slate-100 truncate">
                        {edge.title}
                      </span>
                    </button>
                    <KindBadge kind={edge.kind} size="xs" />
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {edge.mechanism}
                  </p>
                  {partner && (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <EntityBadge
                        node={partner}
                        size="xs"
                        showCategory
                        onClick={
                          partner.nodeType !== 'mk'
                            ? () => onNavigateEntity(partner.id)
                            : () => {
                                setSelectedEdgeId(null);
                                setSelectedNodeId(partner.id);
                              }
                        }
                      />
                      {edge.isClassWideMk && (
                        <span className="text-[10px] font-medium text-cyan-300">
                          Class-Wide MK
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Applicable Class-Wide & Global Monkey Knowledge */}
      {!chimpsMode && hubGraph.applicableClassAndGlobalMks.length > 0 && (
        <div className="rounded-2xl border border-cyan-500/35 bg-[#111827] overflow-hidden">
          <button
            type="button"
            onClick={() => setShowGlobalMks((v) => !v)}
            aria-expanded={showGlobalMks}
            className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-[#151f33] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-cyan-200">
              <BookOpen className="w-4 h-4 text-cyan-400" />
              <span>
                Class-Wide & Global Monkey Knowledge (
                {hubGraph.applicableClassAndGlobalMks.length})
              </span>
            </div>
            {showGlobalMks ? (
              <ChevronUp className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            )}
          </button>

          {showGlobalMks && (
            <div className="border-t border-[#334155] p-4 grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {hubGraph.applicableClassAndGlobalMks.map((mk) => (
                <div
                  key={mk.id}
                  className="rounded-xl border border-[#334155] bg-[#0B1120] p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-cyan-200">
                      {mk.name}
                    </span>
                    <span className="rounded border border-cyan-500/40 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-medium text-cyan-300">
                      {MK_SCOPE_LABELS[mk.scope]}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {mk.description}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
