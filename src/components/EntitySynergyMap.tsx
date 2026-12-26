import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ExternalLink,
  Network,
} from 'lucide-react';
import { getNodeById } from '../data';
import type { AnyNode, HeroNode, NodeType, SynergyEdge, TowerNode } from '../data/types';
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

const nodeLabels: Record<NodeType, string> = {
  hero: 'Heroes',
  tower: 'Monkeys',
  mk: 'Monkey Knowledge',
};
const types = Object.keys(nodeLabels) as NodeType[];

function EdgeTitle({ edge }: { edge: SynergyEdge }) {
  return (
    <span className="edge-title">
      <StrengthBadge strength={edge.strength} />
      <strong>{edge.title}</strong>
      <KindBadge kind={edge.kind} />
    </span>
  );
}

function PartnerLink({ node, onOpen }: { node: AnyNode; onOpen: (id: string) => void }) {
  return node.nodeType === 'mk' ? (
    <a className="link" href={node.wikiUrl} target="_blank" rel="noreferrer">
      <EntityBadge node={node} />
      <ExternalLink size={14} />
    </a>
  ) : (
    <button className="link" onClick={() => onOpen(node.id)}>
      <EntityBadge node={node} />
      <ArrowRight size={15} />
    </button>
  );
}

export function EntitySynergyMap({
  entity,
  chimpsMode,
  onToggleChimps,
  onNavigateEntity,
}: EntitySynergyMapProps) {
  const inspector = useRef<HTMLElement>(null);
  const [enabled, setEnabled] = useState(types);
  const [includeClassWideMk, setIncludeClassWideMk] = useState(false);
  const [selection, setSelection] = useState<string | null>(null);
  const [allOpen, setAllOpen] = useState(false);
  const [knowledgeOpen, setKnowledgeOpen] = useState(false);

  const graph = useMemo(
    () =>
      getEntityHubGraph(entity.id, {
        chimpsMode,
        includeClassWideMk,
        neighborTypes: enabled,
      }),
    [entity.id, chimpsMode, includeClassWideMk, enabled],
  );

  if (!graph) return null;
  const { nodes, edges, applicableClassAndGlobalMks: knowledge } = graph;
  const selectedNode = nodes.find((node) => node.id === selection);
  const selectedEdge = edges.find((edge) => edge.id === selection);
  const partner = (edge: SynergyEdge) =>
    getNodeById(edge.sourceId === entity.id ? edge.targetId : edge.sourceId);
  const activePartner = selectedEdge ? partner(selectedEdge) : selectedNode;
  const inspecting = activePartner && activePartner.id !== entity.id;
  const visibleEdges = inspecting
    ? edges.filter((edge) => partner(edge)?.id === activePartner.id)
    : edges;

  function inspect(id: string | null) {
    setSelection(id);
    if (!inspector.current) return;
    inspector.current.scrollTop = 0;
    inspector.current.focus({ preventScroll: true });
    inspector.current.scrollIntoView?.({ block: 'nearest' });
  }

  function reset() {
    setEnabled(types);
    setIncludeClassWideMk(false);
    setSelection(null);
  }

  return (
    <section
      tabIndex={-1}
      id="map"
      aria-labelledby="synergy-map-heading"
      data-testid="entity-synergy-map-section"
      className="panel"
    >
      <div className="spread panel-title">
        <h2 id="synergy-map-heading">Synergy map</h2>
        <span data-testid="entity-hub-counts">
          {edges.length} synergies · {nodes.length - 1} partners
        </span>
      </div>
      <div className="row map-filters">
        {types.map((type) => {
          const active = enabled.includes(type);
          const disabled = chimpsMode && type === 'mk';
          return (
            <button
              key={type}
              className="chip"
              disabled={disabled}
              aria-pressed={active && !disabled}
              onClick={() => {
                setEnabled(active ? enabled.filter((t) => t !== type) : [...enabled, type]);
                setSelection(null);
              }}
            >
              {active && !disabled && <Check size={14} />}
              {nodeLabels[type]}
              {active && !disabled && (
                <span>{nodes.filter((n) => n.id !== entity.id && n.nodeType === type).length}</span>
              )}
            </button>
          );
        })}
        {!chimpsMode && graph.classWideMkCount > 0 && (
          <label>
            <input
              id="toggle-class-wide-mk"
              name="toggle-class-wide-mk"
              type="checkbox"
              disabled={!enabled.includes('mk')}
              checked={includeClassWideMk && enabled.includes('mk')}
              onChange={(e) => setIncludeClassWideMk(e.target.checked)}
            />
            Class-wide knowledge (+{graph.classWideMkCount})
          </label>
        )}
      </div>

      <div className="map-layout">
        <div className="map-canvas">
          <SynergyGraph
            nodes={nodes}
            edges={edges}
            filterState={graph.filterState}
            selectedNodeId={selectedNode?.id ?? null}
            selectedEdgeId={selectedEdge?.id ?? null}
            centerRequest={null}
            requireModifierForWheelZoom
            onSelectNode={inspect}
            onSelectEdge={inspect}
            onClearSelection={() => setSelection(null)}
            onResetFilters={reset}
            onApplyPreset={reset}
            onToggleChimps={onToggleChimps}
          />
        </div>
        <aside
          className="inspector"
          data-testid="hub-inspector-card"
          ref={inspector}
          tabIndex={-1}
          aria-label="Synergy details"
        >
          {selectedEdge || inspecting ? (
            <button className="link" onClick={() => inspect(null)}>
              <ArrowLeft size={16} />
              Direct synergies
            </button>
          ) : (
            <>
              <h3>Direct synergies</h3>
              <p>Select a partner or connection to see how it works.</p>
            </>
          )}
          {selectedEdge && (
            <>
              <EdgeTitle edge={selectedEdge} />
              <small>
                {DIRECTION_LABELS[selectedEdge.direction]} ·{' '}
                {selectedEdge.chimpsLegal ? 'CHIMPS legal' : 'Unavailable in CHIMPS'}
              </small>
              <p>{selectedEdge.mechanism}</p>
              <dl>
                <dt>Source</dt>
                <dd>{selectedEdge.sourceDetail}</dd>
                <dt>Target</dt>
                <dd>{selectedEdge.targetDetail}</dd>
              </dl>
            </>
          )}
          {inspecting && (
            <>
              <PartnerLink node={activePartner} onOpen={onNavigateEntity} />
              <p>
                {activePartner.nodeType === 'mk'
                  ? activePartner.description
                  : activePartner.summary}
              </p>
            </>
          )}
          {!selectedEdge &&
            visibleEdges.map((edge) => {
              const node = partner(edge);
              return (
                <button key={edge.id} className="edge" onClick={() => inspect(edge.id)}>
                  <EdgeTitle edge={edge} />
                  {!inspecting && node && <EntityBadge node={node} />}
                  {inspecting && <span>{edge.mechanism}</span>}
                </button>
              );
            })}
          {!edges.length && (
            <div>
              <p>No connections match these filters.</p>
              <button className="link" onClick={reset}>
                Reset filters
              </button>
            </div>
          )}
        </aside>
      </div>

      <button className="disclosure" aria-expanded={allOpen} onClick={() => setAllOpen(!allOpen)}>
        <Network size={19} />
        All Direct Synergies ({edges.length})<ChevronDown size={18} />
      </button>
      {allOpen && (
        <div className="reference-grid panel-body">
          {!edges.length && <p>No matching synergies.</p>}
          {edges.map((edge) => {
            const node = partner(edge);
            return (
              <div key={edge.id} className="reference">
                <button onClick={() => inspect(edge.id)}>
                  <EdgeTitle edge={edge} />
                </button>
                <p>{edge.mechanism}</p>
                {node && <PartnerLink node={node} onOpen={onNavigateEntity} />}
                {edge.isClassWideMk && <small>Class-wide knowledge</small>}
              </div>
            );
          })}
        </div>
      )}
      {!chimpsMode && knowledge.length > 0 && (
        <>
          <button
            className="disclosure"
            aria-expanded={knowledgeOpen}
            onClick={() => setKnowledgeOpen(!knowledgeOpen)}
          >
            <BookOpen size={19} />
            Class-wide &amp; global Monkey Knowledge ({knowledge.length})<ChevronDown size={18} />
          </button>
          {knowledgeOpen && (
            <div className="reference-grid panel-body">
              {knowledge.map((mk) => (
                <div key={mk.id} className="reference">
                  <div className="spread">
                    <PartnerLink node={mk} onOpen={onNavigateEntity} />
                    <small>{MK_SCOPE_LABELS[mk.scope]}</small>
                  </div>
                  <p>{mk.description}</p>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
