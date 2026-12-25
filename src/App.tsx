import { useCallback, useMemo, useState } from 'react';
import { SYNERGY_BY_ID, getNodeById } from './data';
import type { AnyNode } from './data/types';
import {
  DEFAULT_FILTER_STATE,
  applyPreset,
  filterGraph,
  type GraphFilterState,
  type GraphPreset,
} from './engine/synergyEngine';
import { FilterSidebar } from './components/FilterSidebar';
import { InspectorDrawer } from './components/InspectorDrawer';
import { SquadBuilder, type SquadState } from './components/SquadBuilder';
import { SynergyGraph } from './components/SynergyGraph';
import { SynergyMatrix } from './components/SynergyMatrix';
import { TopBar, type ActiveView } from './components/TopBar';

type SelectionState =
  | { type: 'node'; id: string }
  | { type: 'edge'; id: string }
  | null;

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('graph');
  const [filterState, setFilterState] = useState<GraphFilterState>(
    DEFAULT_FILTER_STATE,
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [selection, setSelection] = useState<SelectionState>(null);
  const [centerRequest, setCenterRequest] = useState<{
    nodeId: string;
    nonce: number;
  } | null>(null);
  const [squad, setSquad] = useState<SquadState>({
    heroId: null,
    towerIds: [],
    enabledMkIds: [],
  });

  const filteredGraph = useMemo(() => filterGraph(filterState), [filterState]);

  const visibleCounts = useMemo(() => {
    let towers = 0;
    let heroes = 0;
    let mks = 0;
    for (const node of filteredGraph.nodes) {
      if (node.nodeType === 'tower') towers += 1;
      else if (node.nodeType === 'hero') heroes += 1;
      else mks += 1;
    }
    return { towers, heroes, mks };
  }, [filteredGraph.nodes]);

  const handleToggleChimps = useCallback(() => {
    setFilterState((prev) => {
      const nextChimps = !prev.chimpsMode;
      const nextFocus =
        nextChimps && prev.focusNodeId?.startsWith('mk:')
          ? null
          : prev.focusNodeId;
      return {
        ...prev,
        chimpsMode: nextChimps,
        focusNodeId: nextFocus,
      };
    });

    setSelection((prev) => {
      if (!prev) return null;
      const nextChimps = !filterState.chimpsMode;
      if (!nextChimps) return prev;
      if (prev.type === 'node' && prev.id.startsWith('mk:')) {
        return null;
      }
      if (prev.type === 'edge') {
        const edge = SYNERGY_BY_ID.get(prev.id);
        if (
          !edge ||
          !edge.chimpsLegal ||
          edge.sourceId.startsWith('mk:') ||
          edge.targetId.startsWith('mk:')
        ) {
          return null;
        }
      }
      return prev;
    });
  }, [filterState.chimpsMode]);

  const handleApplyPreset = useCallback((preset: GraphPreset) => {
    setFilterState((prev) => applyPreset(preset, prev));
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilterState((prev) => ({
      ...DEFAULT_FILTER_STATE,
      chimpsMode: prev.chimpsMode,
    }));
  }, []);

  const handleSelectNodeFromSearch = useCallback(
    (nodeId: string) => {
      setSelection({ type: 'node', id: nodeId });
      if (activeView === 'graph') {
        setCenterRequest((prev) => ({
          nodeId,
          nonce: (prev?.nonce ?? 0) + 1,
        }));
      }
    },
    [activeView],
  );

  const handleSelectNode = useCallback((nodeId: string) => {
    setSelection({ type: 'node', id: nodeId });
  }, []);

  const handleSelectEdge = useCallback((edgeId: string) => {
    setSelection({ type: 'edge', id: edgeId });
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelection(null);
  }, []);

  const handleIsolateNode = useCallback((nodeId: string, hopDepth: 1 | 2) => {
    const node = getNodeById(nodeId);
    if (!node) return;
    setFilterState((prev) => ({
      ...prev,
      preset: 'all',
      nodeTypes: ['tower', 'hero', 'mk'],
      focusNodeId: nodeId,
      hopDepth,
    }));
    setSelection({ type: 'node', id: nodeId });
    setActiveView('graph');
  }, []);

  const handleToggleSquadEntity = useCallback((node: AnyNode) => {
    setSquad((prev) => {
      if (node.nodeType === 'hero') {
        return {
          ...prev,
          heroId: prev.heroId === node.id ? null : node.id,
        };
      }
      if (node.nodeType === 'tower') {
        if (prev.towerIds.includes(node.id)) {
          return {
            ...prev,
            towerIds: prev.towerIds.filter((id) => id !== node.id),
          };
        }
        if (prev.towerIds.length >= 6) return prev;
        return {
          ...prev,
          towerIds: [...prev.towerIds, node.id],
        };
      }
      if (prev.enabledMkIds.includes(node.id)) {
        return {
          ...prev,
          enabledMkIds: prev.enabledMkIds.filter((id) => id !== node.id),
        };
      }
      return {
        ...prev,
        enabledMkIds: [...prev.enabledMkIds, node.id],
      };
    });
  }, []);

  const selectedNodeId = selection?.type === 'node' ? selection.id : null;
  const selectedEdgeId = selection?.type === 'edge' ? selection.id : null;

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-[#0B1120] text-slate-100">
      <TopBar
        activeView={activeView}
        activePreset={filterState.preset}
        onViewChange={setActiveView}
        chimpsMode={filterState.chimpsMode}
        onToggleChimps={handleToggleChimps}
        visibleEdgeCount={filteredGraph.edges.length}
        visibleTowerCount={visibleCounts.towers}
        visibleHeroCount={visibleCounts.heroes}
        visibleMkCount={visibleCounts.mks}
        onSelectNode={handleSelectNodeFromSearch}
      />

      <div className="flex-1 min-h-0 flex overflow-hidden">
        {activeView !== 'squad' && (
          <FilterSidebar
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
            filterState={filterState}
            onApplyPreset={handleApplyPreset}
            onUpdateFilters={setFilterState}
            onResetFilters={handleResetFilters}
            visibleNodeCount={filteredGraph.nodes.length}
            visibleEdgeCount={filteredGraph.edges.length}
          />
        )}

        <main className="flex-1 min-w-0 h-full flex overflow-hidden">
          {activeView === 'graph' && (
            <SynergyGraph
              nodes={filteredGraph.nodes}
              edges={filteredGraph.edges}
              filterState={filterState}
              selectedNodeId={selectedNodeId}
              selectedEdgeId={selectedEdgeId}
              centerRequest={centerRequest}
              onSelectNode={handleSelectNode}
              onSelectEdge={handleSelectEdge}
              onClearSelection={handleClearSelection}
              onResetFilters={handleResetFilters}
              onApplyPreset={handleApplyPreset}
              onToggleChimps={handleToggleChimps}
            />
          )}

          {activeView === 'matrix' && (
            <SynergyMatrix
              filterState={filterState}
              selectedEdgeId={selectedEdgeId}
              onSelectEdge={handleSelectEdge}
              onSelectNode={handleSelectNode}
            />
          )}

          {activeView === 'squad' && (
            <SquadBuilder
              squad={squad}
              chimpsMode={filterState.chimpsMode}
              onChangeSquad={setSquad}
              onSelectNode={handleSelectNode}
              onSelectEdge={handleSelectEdge}
            />
          )}
        </main>

        <InspectorDrawer
          selectedNodeId={selectedNodeId}
          selectedEdgeId={selectedEdgeId}
          chimpsMode={filterState.chimpsMode}
          squadHeroId={squad.heroId}
          squadTowerIds={squad.towerIds}
          squadMkIds={squad.enabledMkIds}
          onClose={() => setSelection(null)}
          onSelectNode={handleSelectNode}
          onSelectEdge={handleSelectEdge}
          onIsolateNode={handleIsolateNode}
          onToggleSquadEntity={handleToggleSquadEntity}
        />
      </div>
    </div>
  );
}
