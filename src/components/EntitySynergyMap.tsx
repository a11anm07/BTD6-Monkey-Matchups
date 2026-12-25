import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ExternalLink,
  Network,
  Plus,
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
  dotColor: string;
}> = [
  { type: 'hero', label: 'Heroes', dotColor: '#f76c5e' },
  { type: 'tower', label: 'Monkeys', dotColor: '#586ba4' },
  { type: 'mk', label: 'Monkey Knowledge', dotColor: '#e6eaf6' },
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
  const [showAllSynergies, setShowAllSynergies] = useState(false);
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
      className="yt-sheet"
    >
      {/* Sheet Header */}
      <div className="px-5 py-5 sm:px-7 sm:py-6 border-b-2 border-[#1b2442] bg-[#fffdf7] flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h2
            id="synergy-map-heading"
            className="font-display text-[24px] sm:text-[28px] text-[#1b2442]"
          >
            Synergy Map
          </h2>
          <p className="text-xs sm:text-sm font-medium text-[#586ba4]">
            Centered on{' '}
            <span className="font-bold text-[#1b2442]">{entity.name}</span>
            {' · '}Direct synergies sprouting from this{' '}
            {entity.nodeType === 'hero' ? 'hero' : 'tower'}.
          </p>
        </div>

        <div
          data-testid="entity-hub-counts"
          className="inline-flex flex-wrap items-center gap-1.5 rounded-full border-2 border-[#1b2442] bg-[#fdf6e3] px-3 py-1 text-[11px] font-bold text-[#1b2442] tabular-nums"
        >
          <span className="text-[#324376]">
            {hubGraph.edges.length} synergies
          </span>
          <span className="text-[#324376]/30">·</span>
          <span className="text-[#d9483b]">{counts.heroes} Heroes</span>
          <span className="text-[#324376]/30">·</span>
          <span className="text-[#586ba4]">{counts.towers} Monkeys</span>
          <span className="text-[#324376]/30">·</span>
          <span
            className={
              chimpsMode ? 'text-[#586ba4]/60 line-through' : 'text-[#586ba4]'
            }
          >
            {chimpsMode ? 0 : counts.mks} MK
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="px-5 py-3 sm:px-7 border-b-2 border-[#1b2442] bg-[#fdf6e3] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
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
                className={`yt-filter-pill inline-flex items-center gap-1.5 px-3 py-1 text-xs font-extrabold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  active
                    ? 'bg-[#324376] text-[#fffdf7]'
                    : 'bg-[#fffbf0] text-[#1b2442]'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-[#1b2442] shrink-0"
                  style={{ backgroundColor: active ? '#fffdf7' : opt.dotColor }}
                  aria-hidden="true"
                />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!chimpsMode && hubGraph.classWideMkCount > 0 && (
            <label
              htmlFor="toggle-class-wide-mk"
              className="inline-flex items-center gap-2 rounded-full border-2 border-[#1b2442] bg-[#fffbf0] px-3 py-1 text-xs font-bold text-[#1b2442] cursor-pointer select-none hover:bg-[#fbf0c8] transition-colors"
            >
              <input
                id="toggle-class-wide-mk"
                name="toggle-class-wide-mk"
                type="checkbox"
                checked={includeClassWideMk}
                onChange={(e) => setIncludeClassWideMk(e.target.checked)}
                className="accent-[#324376] w-3.5 h-3.5"
              />
              <span>Class-Wide MK (+{hubGraph.classWideMkCount})</span>
            </label>
          )}
        </div>
      </div>

      {/* Centered Graph + Side Inspector Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 items-stretch">
        <div className="lg:col-span-2 h-[440px] sm:h-[520px] bg-[#fffdf7]">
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
          className="border-t-2 lg:border-t-0 lg:border-l-2 border-[#1b2442] bg-[#fdf6e3]/75 p-4 sm:p-5 flex flex-col gap-3 max-h-[520px] overflow-y-auto"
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
                      className={`inline-flex items-center gap-1 rounded-full border-[1.5px] border-[#1b2442] px-2 py-0.5 text-[10px] font-bold text-[#1b2442] ${
                        selectedEdge.chimpsLegal
                          ? 'bg-[#f5dd90]'
                          : 'bg-[#f76c5e]'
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
                  <h3 className="font-display text-xl text-[#1b2442] leading-snug">
                    {selectedEdge.title}
                  </h3>
                  <div className="text-[11px] font-extrabold text-[#586ba4]">
                    {DIRECTION_LABELS[selectedEdge.direction]}
                  </div>
                  <p className="text-xs font-medium text-[#1b2442] leading-relaxed">
                    {selectedEdge.mechanism}
                  </p>
                  <div className="rounded-xl border-2 border-[#1b2442] bg-[#fffdf7] p-3 space-y-1.5 text-[11px]">
                    <div className="text-[#1b2442]">
                      <span className="font-extrabold">Source: </span>
                      {selectedEdge.sourceDetail}
                    </div>
                    <div className="text-[#1b2442]">
                      <span className="font-extrabold">Target: </span>
                      {selectedEdge.targetDetail}
                    </div>
                  </div>
                  {partner && (
                    <div className="mt-auto pt-3 border-t-2 border-dashed border-[#324376]/20 space-y-2">
                      {partner.nodeType === 'mk' ? (
                        <div className="space-y-1.5">
                          <EntityBadge node={partner} size="md" showCategory />
                          <p className="text-[11px] font-medium text-[#1b2442] leading-relaxed">
                            {partner.description}
                          </p>
                          <a
                            href={partner.wikiUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#324376] underline underline-offset-4 hover:text-[#1b2442]"
                          >
                            <span>Wiki</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onNavigateEntity(partner.id)}
                          className="yt-btn w-full inline-flex items-center justify-center gap-2 bg-[#f5dd90] px-4 py-2 text-xs font-extrabold text-[#1b2442] cursor-pointer"
                        >
                          <span>Open {partner.name} Page</span>
                          <ArrowRight className="w-3.5 h-3.5" strokeWidth={2.4} />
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
                <p className="text-xs font-medium text-[#1b2442] leading-relaxed">
                  {selectedPartnerNode.nodeType === 'mk'
                    ? selectedPartnerNode.description
                    : selectedPartnerNode.summary}
                </p>
              </div>
              <div className="space-y-2 pt-2 border-t-2 border-dashed border-[#324376]/20">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#586ba4]">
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
                    className="w-full text-left rounded-xl border-2 border-[#1b2442] bg-[#fffdf7] p-2.5 hover:bg-[#fbf0c8] transition-colors cursor-pointer space-y-1"
                  >
                    <div className="flex items-center gap-1.5">
                      <StrengthBadge strength={edge.strength} size="xs" />
                      <span className="text-xs font-extrabold text-[#1b2442]">
                        {edge.title}
                      </span>
                    </div>
                    <p className="text-[11px] font-medium text-[#586ba4] line-clamp-2">
                      {edge.mechanism}
                    </p>
                  </button>
                ))}
              </div>
              {selectedPartnerNode.nodeType !== 'mk' ? (
                <button
                  type="button"
                  onClick={() => onNavigateEntity(selectedPartnerNode.id)}
                  className="yt-btn mt-auto w-full inline-flex items-center justify-center gap-2 bg-[#f5dd90] px-4 py-2 text-xs font-extrabold text-[#1b2442] cursor-pointer"
                >
                  <span>Open {selectedPartnerNode.name} Page</span>
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={2.4} />
                </button>
              ) : (
                <a
                  href={selectedPartnerNode.wikiUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="yt-btn mt-auto inline-flex items-center justify-center gap-1.5 bg-[#fffdf7] px-4 py-2 text-xs font-extrabold text-[#1b2442]"
                >
                  <span>Bloons Wiki</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-[#1b2442]">
                  Direct Synergies
                </h3>
                <p className="text-xs font-medium text-[#586ba4] leading-relaxed">
                  Click any node or arrow trail on the map to inspect details, or pick a
                  synergy below.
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
                      className="w-full text-left rounded-xl border-2 border-[#324376]/25 bg-[#fffdf7] p-2.5 hover:border-[#1b2442] hover:bg-[#fbf0c8] transition-colors cursor-pointer space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <StrengthBadge strength={edge.strength} size="xs" />
                          <span className="text-xs font-extrabold text-[#1b2442] truncate">
                            {edge.title}
                          </span>
                        </div>
                        <KindBadge kind={edge.kind} size="xs" />
                      </div>
                      {partner && (
                        <div className="text-[11px] font-semibold text-[#586ba4] truncate">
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

      {/* Collapsible Accordion: All Direct Synergies */}
      <div className="border-t-2 border-[#1b2442]">
        <button
          type="button"
          onClick={() => setShowAllSynergies((v) => !v)}
          aria-expanded={showAllSynergies}
          className={`yt-accordion-trigger w-full px-5 sm:px-7 py-4 flex items-center gap-3.5 text-left text-[17px] sm:text-[19px] font-extrabold text-[#1b2442] transition-colors cursor-pointer hover:bg-[#fbf0c8] ${
            showAllSynergies ? 'bg-[#fbf0c8]' : 'bg-[#fffdf7]'
          }`}
        >
          <Network className="w-5 h-5 shrink-0 text-[#1b2442]" strokeWidth={2.2} />
          <span>All Direct Synergies ({hubGraph.edges.length})</span>
          <Plus
            className={`w-5 h-5 ml-auto shrink-0 text-[#1b2442] transition-transform duration-150 ${
              showAllSynergies ? 'rotate-45' : ''
            }`}
            strokeWidth={2.4}
          />
        </button>

        {showAllSynergies && (
          <div className="border-t-2 border-[#324376]/15 bg-[#fffdf7] px-5 sm:px-7 py-5">
            {hubGraph.edges.length === 0 ? (
              <p className="text-sm font-medium text-[#586ba4]">
                No matching synergies with the current filter settings.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {hubGraph.edges.map((edge) => {
                  const partner = getPartnerForEdge(edge);
                  const isSelected = selectedEdgeId === edge.id;
                  return (
                    <div
                      key={edge.id}
                      className={`rounded-xl border-2 p-3.5 space-y-2 transition-colors ${
                        isSelected
                          ? 'border-[#1b2442] bg-[#fbf0c8] shadow-[2px_3px_0_#1b2442]'
                          : 'border-[#324376]/25 bg-[#fdf6e3]/70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedNodeId(null);
                            setSelectedEdgeId(edge.id);
                          }}
                          className="text-left flex items-center gap-1.5 min-w-0 cursor-pointer hover:underline underline-offset-2"
                        >
                          <StrengthBadge strength={edge.strength} size="xs" />
                          <span className="text-xs font-extrabold text-[#1b2442] truncate">
                            {edge.title}
                          </span>
                        </button>
                        <KindBadge kind={edge.kind} size="xs" />
                      </div>
                      <p className="text-xs font-medium text-[#1b2442]/90 leading-relaxed">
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
                            <span className="text-[10px] font-bold text-[#586ba4]">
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
        )}
      </div>

      {/* Collapsible Accordion: Applicable Class-Wide & Global Monkey Knowledge */}
      {!chimpsMode && hubGraph.applicableClassAndGlobalMks.length > 0 && (
        <div className="border-t-2 border-[#1b2442]">
          <button
            type="button"
            onClick={() => setShowGlobalMks((v) => !v)}
            aria-expanded={showGlobalMks}
            className={`yt-accordion-trigger w-full px-5 sm:px-7 py-4 flex items-center gap-3.5 text-left text-[17px] sm:text-[19px] font-extrabold text-[#1b2442] transition-colors cursor-pointer hover:bg-[#fbf0c8] ${
              showGlobalMks ? 'bg-[#fbf0c8]' : 'bg-[#fffdf7]'
            }`}
          >
            <BookOpen className="w-5 h-5 shrink-0 text-[#1b2442]" strokeWidth={2.2} />
            <span>
              Class-Wide &amp; Global Monkey Knowledge (
              {hubGraph.applicableClassAndGlobalMks.length})
            </span>
            <Plus
              className={`w-5 h-5 ml-auto shrink-0 text-[#1b2442] transition-transform duration-150 ${
                showGlobalMks ? 'rotate-45' : ''
              }`}
              strokeWidth={2.4}
            />
          </button>

          {showGlobalMks && (
            <div className="border-t-2 border-[#324376]/15 bg-[#fffdf7] px-5 sm:px-7 py-5 grid grid-cols-1 md:grid-cols-2 gap-3">
              {hubGraph.applicableClassAndGlobalMks.map((mk) => (
                <div
                  key={mk.id}
                  className="rounded-xl border-2 border-[#324376]/25 bg-[#e6eaf6]/65 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#1b2442]">
                      {mk.name}
                    </span>
                    <span className="rounded-full border-[1.5px] border-[#1b2442] bg-[#fffbf0] px-2 py-0.5 text-[10px] font-bold text-[#1b2442] shrink-0">
                      {MK_SCOPE_LABELS[mk.scope]}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[#1b2442]/85 leading-relaxed">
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
