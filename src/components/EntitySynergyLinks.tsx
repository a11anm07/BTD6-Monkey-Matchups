import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Network,
  Search,
} from 'lucide-react';
import type { NodeType } from '../data/types';
import { filterDetails, type EntityDetails, type Partner, type DetailEdge } from '../data/details';
import { entityHref, isPlainLinkClick } from '../navigation';
import { EntityBadge, KindBadge, StrengthBadge } from './EntityBadge';
import { MK_SCOPE_LABELS } from './theme';

interface EntitySynergyLinksProps {
  details: EntityDetails;
  chimpsMode: boolean;
  onNavigateEntity: (entityId: string) => void;
}

const nodeLabels: Record<NodeType, string> = {
  hero: 'Heroes',
  tower: 'Monkeys',
  mk: 'Monkey Knowledge',
};
const types = Object.keys(nodeLabels) as NodeType[];

const directions = ['Incoming', 'Outgoing', 'Mutual', 'Combo'] as const;

function directionFrom(edge: DetailEdge, entityId: string): (typeof directions)[number] {
  if (edge.direction === 'bidirectional') return 'Mutual';
  if (edge.direction === 'combo') return 'Combo';
  return edge.sourceId === entityId ? 'Outgoing' : 'Incoming';
}

function connectionLabel(edge: DetailEdge, nodes: Map<string, Partner>) {
  const source = nodes.get(edge.sourceId)?.name;
  const target = nodes.get(edge.targetId)?.name;
  if (edge.sourceId === edge.targetId) return `${source} + ${source}`;
  if (edge.direction === 'combo') return `Combo · ${source} + ${target}`;
  if (edge.direction === 'bidirectional') return `Mutual · ${source} + ${target}`;
  return `${source} → ${target}`;
}

function EdgeTitle({ edge }: { edge: DetailEdge }) {
  return (
    <span className="edge-title">
      <StrengthBadge strength={edge.strength} />
      <strong>{edge.title}</strong>
      <KindBadge kind={edge.kind} />
    </span>
  );
}

function PartnerLink({ node, onOpen }: { node: Partner; onOpen: (id: string) => void }) {
  return node.nodeType === 'mk' ? (
    <a className="link" href={node.wikiUrl} target="_blank" rel="noreferrer">
      <EntityBadge node={node} />
      <ExternalLink size={14} />
    </a>
  ) : (
    <a className="link" href={entityHref(node.id)} onClick={(event) => {
      if (!isPlainLinkClick(event)) return;
      event.preventDefault();
      onOpen(node.id);
    }}>
      <EntityBadge node={node} />
      <ArrowRight size={15} />
    </a>
  );
}

export function EntitySynergyLinks({
  details,
  chimpsMode,
  onNavigateEntity,
}: EntitySynergyLinksProps) {
  const inspector = useRef<HTMLElement>(null);
  const partnerHeading = useRef<HTMLHeadingElement>(null);
  const [enabled, setEnabled] = useState(types);
  const [includeClassWideMk, setIncludeClassWideMk] = useState(false);
  const [selection, setSelection] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [allOpen, setAllOpen] = useState(false);
  const [knowledgeOpen, setKnowledgeOpen] = useState(false);

  const { entity } = details;
  const graph = useMemo(
    () => filterDetails(details, chimpsMode, includeClassWideMk, enabled),
    [details, chimpsMode, includeClassWideMk, enabled],
  );

  const indexed = useMemo(() => {
    const { nodes, edges } = graph;
    const partnerEdges = new Map<string, DetailEdge[]>();
    const edgeById = new Map<string, DetailEdge>();
    for (let i = 0; i < edges.length; i += 1) {
      const edge = edges[i];
      edgeById.set(edge.id, edge);
      const id = edge.sourceId === entity.id ? edge.targetId : edge.sourceId;
      const group = partnerEdges.get(id);
      if (group) group.push(edge);
      else partnerEdges.set(id, [edge]);
    }
    const nodeById = new Map<string, Partner>();
    const typeCounts: Record<NodeType, number> = { hero: 0, tower: 0, mk: 0 };
    const partnerDirs = new Map<string, Array<(typeof directions)[number]>>();
    const searchByNodeId = new Map<string, string>();
    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i];
      nodeById.set(node.id, node);
      if (node.id !== entity.id) typeCounts[node.nodeType] += 1;
      const conns = partnerEdges.get(node.id);
      if (conns) {
        const labelSet = new Set<(typeof directions)[number]>();
        let searchStr = node.name;
        for (let j = 0; j < conns.length; j += 1) {
          labelSet.add(directionFrom(conns[j], entity.id));
          searchStr += '\0' + conns[j].title;
        }
        partnerDirs.set(
          node.id,
          directions.filter((d) => labelSet.has(d)),
        );
        searchByNodeId.set(node.id, searchStr.toLowerCase());
      }
    }
    return { partnerEdges, edgeById, nodeById, typeCounts, partnerDirs, searchByNodeId };
  }, [graph, entity.id]);

  const normalizedQuery = query.trim().toLowerCase();

  const groupedPartners = useMemo(() => {
    const { nodes } = graph;
    const { partnerEdges, searchByNodeId } = indexed;
    const sameTower: Partner[] = [];
    const byType: Record<NodeType, Partner[]> = { hero: [], tower: [], mk: [] };
    let totalMatching = 0;

    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i];
      if (!partnerEdges.has(node.id)) continue;
      if (
        normalizedQuery.length > 0 &&
        !(searchByNodeId.get(node.id)?.includes(normalizedQuery) ?? false)
      ) {
        continue;
      }
      totalMatching += 1;
      if (node.id === entity.id) sameTower.push(node);
      else byType[node.nodeType].push(node);
    }

    return { sameTower, byType, totalMatching };
  }, [graph, indexed, normalizedQuery, entity.id]);

  const { nodes, edges, applicableClassAndGlobalMks: knowledge } = graph;
  const { partnerEdges, edgeById, nodeById, typeCounts, partnerDirs } = indexed;
  const partnerId = (edge: DetailEdge) =>
    edge.sourceId === entity.id ? edge.targetId : edge.sourceId;
  const selectedEdge = selection ? edgeById.get(selection) : undefined;
  const activePartnerId = selectedEdge ? partnerId(selectedEdge) : selection;
  const activePartner = activePartnerId ? nodeById.get(activePartnerId) : undefined;
  const activeEdges = activePartner ? partnerEdges.get(activePartner.id) : undefined;

  function partnerGroup(label: string, partners: Partner[]) {
    if (!partners.length) return null;
    return (
      <div key={label} className="partner-group">
        <h4>{label}</h4>
        <ul>
          {partners.map((node) => {
            const connections = partnerEdges.get(node.id) ?? [];
            const dirList = partnerDirs.get(node.id) ?? [];
            return (
              <PartnerOption
                key={node.id}
                node={node}
                self={node.id === entity.id}
                active={node.id === activePartner?.id}
                count={connections.length}
                dirList={dirList}
                inspect={inspect}
              />
            );
          })}
        </ul>
      </div>
    );
  }

  const inspect = useCallback((id: string | null) => {
    // On mobile the destination is hidden until the selected pane changes.
    flushSync(() => setSelection(id));
    if (inspector.current) inspector.current.scrollTop = 0;
    const destination = id ? inspector.current : partnerHeading.current;
    destination?.focus({ preventScroll: true });
    destination?.scrollIntoView?.({ block: 'nearest' });
  }, []);

  function reset() {
    setEnabled(types);
    setIncludeClassWideMk(false);
    setSelection(null);
    setQuery('');
  }

  return (
    <section
      tabIndex={-1}
      id="synergy-links"
      aria-labelledby="synergy-links-heading"
      className="panel"
    >
      <div className="spread panel-title">
        <h2 id="synergy-links-heading">Synergy Links</h2>
        <span data-testid="entity-hub-counts">
          {edges.length} synergies · {nodes.length - 1} partners
        </span>
      </div>
      <div className="row synergy-links-filters">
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
                <span>{typeCounts[type]}</span>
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
              onChange={(e) => {
                setIncludeClassWideMk(e.target.checked);
                setSelection(null);
              }}
            />
            Class-wide knowledge (+{graph.classWideMkCount})
          </label>
        )}
      </div>

      <div className="synergy-links-layout" data-inspecting={!!activeEdges}>
        <div className="partner-directory" data-testid="synergy-partners">
          <div className="partner-directory-header">
            <h3 ref={partnerHeading} tabIndex={-1}>Connections for {entity.name}</h3>
            <p>Incoming and outgoing are shown from {entity.name}’s perspective.</p>
            <label className="partner-search">
              <Search size={17} aria-hidden="true" />
              <span className="sr-only">Find a partner or synergy</span>
              <input
                id="synergy-partner-search"
                name="synergy-partner-search"
                type="search"
                placeholder="Find a partner or synergy"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setSelection(null);
                }}
              />
            </label>
          </div>
          <div className="partner-groups">
            {partnerGroup('Same tower', groupedPartners.sameTower)}
            {types.map((type) => partnerGroup(nodeLabels[type], groupedPartners.byType[type]))}
            {!groupedPartners.totalMatching && (
              <div className="partner-empty" role="status">
                <p>{edges.length ? 'No partners match your search.' : 'No connections match these filters.'}</p>
                <button className="link" onClick={edges.length ? () => setQuery('') : reset}>
                  {edges.length ? 'Clear search' : 'Reset filters'}
                </button>
              </div>
            )}
          </div>
        </div>
        <aside
          className="inspector"
          data-testid="hub-inspector-card"
          ref={inspector}
          tabIndex={-1}
          aria-label="Synergy details"
        >
          {activePartner && activeEdges ? (
            <>
              <button
                className="link"
                onClick={() => inspect(selectedEdge ? activePartner.id : null)}
              >
                <ArrowLeft size={16} />
                {selectedEdge ? 'Back to connection' : 'Back to partners'}
              </button>
              <h3>
                {activePartner.id === entity.id ? 'Same-tower synergies' : (
                  <>{entity.name} + {activePartner.name}</>
                )}
              </h3>
              {activePartner.id !== entity.id && (
                <PartnerLink node={activePartner} onOpen={onNavigateEntity} />
              )}
              {selectedEdge ? (
                <div className="connection-detail">
                  <EdgeTitle edge={selectedEdge} />
                  <small>
                    {connectionLabel(selectedEdge, nodeById)} ·{' '}
                    {selectedEdge.chimpsLegal ? 'CHIMPS legal' : 'Unavailable in CHIMPS'}
                  </small>
                  <p>{selectedEdge.mechanism}</p>
                  <dl>
                    <dt>Source</dt>
                    <dd>{selectedEdge.sourceDetail}</dd>
                    <dt>Target</dt>
                    <dd>{selectedEdge.targetDetail}</dd>
                  </dl>
                </div>
              ) : (
                <div className="connection-list">
                  {activeEdges.map((edge) => (
                    <button key={edge.id} className="edge" onClick={() => inspect(edge.id)}>
                      <EdgeTitle edge={edge} />
                      <small>{connectionLabel(edge, nodeById)}</small>
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="inspector-empty">
              <h3>Synergy details</h3>
              <p>Select a partner to see how each synergy works.</p>
            </div>
          )}
        </aside>
      </div>

      <button className="disclosure" aria-expanded={allOpen} onClick={() => setAllOpen(!allOpen)}>
        <Network size={19} />
        All Direct Synergies ({edges.length})<ChevronDown size={18} />
      </button>
      {allOpen && (
        <DirectSynergies
          edges={edges}
          nodeById={nodeById}
          entityId={entity.id}
          inspect={inspect}
          onNavigateEntity={onNavigateEntity}
        />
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
            <KnowledgeList knowledge={knowledge} onNavigateEntity={onNavigateEntity} />
          )}
        </>
      )}
    </section>
  );
}

const PartnerOption = memo(function PartnerOption({
  node, self, active, count, dirList, inspect,
}: {
  node: Partner;
  self: boolean;
  active: boolean;
  count: number;
  dirList: readonly string[];
  inspect: (id: string) => void;
}) {
  return (
    <li>
      <button
        className="partner-option"
        data-node-id={node.id}
        data-node-type={node.nodeType}
        aria-pressed={active}
        onClick={() => inspect(node.id)}
      >
        <EntityBadge node={node} />
        <span className="partner-count">
          {count} {count === 1 ? 'synergy' : 'synergies'}
        </span>
        <ChevronRight size={16} aria-hidden="true" />
        {!self && (
          <span className="partner-directions">
            {dirList.map((direction) => (
              <span key={direction} data-direction={direction}>{direction}</span>
            ))}
          </span>
        )}
      </button>
    </li>
  );
});

const DirectSynergies = memo(function DirectSynergies({
  edges, nodeById, entityId, inspect, onNavigateEntity,
}: {
  edges: DetailEdge[];
  nodeById: Map<string, Partner>;
  entityId: string;
  inspect: (id: string) => void;
  onNavigateEntity: (id: string) => void;
}) {
  return (
    <div className="reference-grid panel-body">
      {!edges.length && <p>No matching synergies.</p>}
      {edges.map((edge) => {
        const node = nodeById.get(edge.sourceId === entityId ? edge.targetId : edge.sourceId);
        return (
          <div key={edge.id} className="reference">
            <button onClick={() => inspect(edge.id)}>
              <EdgeTitle edge={edge} />
            </button>
            <p>{edge.mechanism}</p>
            {node && node.id !== entityId && (
              <PartnerLink node={node} onOpen={onNavigateEntity} />
            )}
            {edge.isClassWideMk && <small>Class-wide knowledge</small>}
          </div>
        );
      })}
    </div>
  );
});

const KnowledgeList = memo(function KnowledgeList({
  knowledge, onNavigateEntity,
}: {
  knowledge: EntityDetails['knowledge'];
  onNavigateEntity: (id: string) => void;
}) {
  return (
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
  );
});
