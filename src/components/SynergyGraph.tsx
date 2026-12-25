import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';
import {
  ChevronDown,
  ChevronUp,
  Crosshair,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { SYNERGY_KINDS } from '../data';
import type { AnyNode, SynergyEdge } from '../data/types';
import type { GraphFilterState, GraphPreset } from '../engine/synergyEngine';
import { EntityBadge, StrengthBadge } from './EntityBadge';
import {
  computeCenterOnNodeTransform,
  computeFitTransform,
  computeZoomTransform,
  createEdgeCache,
  disposeEdgeCache,
  hitTestGraph,
  prepareGraphData,
  renderGraphFrame,
  wheelDeltaToZoomFactor,
  type EdgeCache,
  type HitTestResult,
  type PreparedGraphData,
  type ViewportTransform,
} from './graphRenderer';
import {
  formatCash,
  getNodeCategoryLabel,
  PRESET_META,
  SYNERGY_KIND_META,
} from './theme';

interface SynergyGraphProps {
  nodes: AnyNode[];
  edges: SynergyEdge[];
  filterState: GraphFilterState;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  centerRequest: { nodeId: string; nonce: number } | null;
  onSelectNode: (nodeId: string) => void;
  onSelectEdge: (edgeId: string) => void;
  onClearSelection: () => void;
  onResetFilters: () => void;
  onApplyPreset: (preset: GraphPreset) => void;
  onToggleChimps: () => void;
  requireModifierForWheelZoom?: boolean;
}

const SemanticNodeList = memo(function SemanticNodeList({
  nodes,
  onSelectNode,
}: {
  nodes: AnyNode[];
  onSelectNode: (nodeId: string) => void;
}) {
  return (
    <ul className="sr-only" aria-label="Visible graph entities">
      {nodes.map((node) => (
        <li key={node.id}>
          <button
            type="button"
            data-node-id={node.id}
            data-node-type={node.nodeType}
            onClick={() => onSelectNode(node.id)}
          >
            {node.name}
          </button>
        </li>
      ))}
    </ul>
  );
});

function clampTooltipPosition(
  localX: number,
  localY: number,
  viewportWidth: number,
  viewportHeight: number,
  isNode: boolean,
): { x: number; y: number } {
  const maxW = isNode ? 260 : 270;
  const maxH = isNode ? 130 : 110;
  return {
    x: Math.min(viewportWidth - maxW, Math.max(12, localX + 16)),
    y: Math.min(viewportHeight - maxH, Math.max(12, localY + 16)),
  };
}

const HoverTooltip = memo(function HoverTooltip({
  target,
  preparedGraph,
  initialPos,
  viewportWidth,
  viewportHeight,
  tooltipElRef,
}: {
  target: NonNullable<HitTestResult>;
  preparedGraph: PreparedGraphData;
  initialPos: { x: number; y: number };
  viewportWidth: number;
  viewportHeight: number;
  tooltipElRef: RefObject<HTMLDivElement | null>;
}) {
  const pos = clampTooltipPosition(
    initialPos.x,
    initialPos.y,
    viewportWidth,
    viewportHeight,
    target.type === 'node',
  );

  if (target.type === 'node') {
    const hoveredNode = preparedGraph.nodeById.get(target.id)?.node;
    if (!hoveredNode) return null;

    return (
      <div
        ref={tooltipElRef}
        className="pointer-events-none absolute top-0 left-0 z-30 max-w-xs rounded-lg border border-[#334155] bg-[#111827]/95 px-3 py-2.5 shadow-2xl space-y-1.5"
        style={{
          transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
          willChange: 'transform',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <EntityBadge node={hoveredNode} size="sm" />
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            {getNodeCategoryLabel(hoveredNode)}
          </span>
        </div>
        <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-300 tabular-nums">
          {hoveredNode.nodeType === 'hero' && (
            <>
              <span>Cost: {formatCash(hoveredNode.baseCost)}</span>
              <span>XP: {hoveredNode.xpSpeed}</span>
            </>
          )}
          {hoveredNode.nodeType === 'tower' && (
            <>
              <span>Cost: {formatCash(hoveredNode.baseCost)}</span>
              {hoveredNode.paragonName && (
                <span className="text-yellow-300 font-medium">★ Paragon</span>
              )}
            </>
          )}
          {hoveredNode.nodeType === 'mk' && (
            <>
              <span>{hoveredNode.mkPointsCost} MK pt</span>
              {hoveredNode.monkeyMoneyCost > 0 && (
                <span>{hoveredNode.monkeyMoneyCost} MM</span>
              )}
            </>
          )}
          <span className="text-emerald-300 font-semibold">
            {preparedGraph.degreeMap.get(hoveredNode.id) ?? 0} visible synergies
          </span>
        </div>
      </div>
    );
  }

  const hoveredEdge = preparedGraph.edgeById.get(target.id)?.edge;
  if (!hoveredEdge) return null;

  return (
    <div
      ref={tooltipElRef}
      className="pointer-events-none absolute top-0 left-0 z-30 max-w-xs rounded-lg border border-[#334155] bg-[#111827]/95 px-3 py-2 shadow-2xl space-y-1"
      style={{
        transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
        willChange: 'transform',
      }}
    >
      <div className="flex items-center gap-1.5">
        <StrengthBadge strength={hoveredEdge.strength} size="xs" />
        <span className="text-xs font-semibold text-slate-100 truncate">
          {hoveredEdge.title}
        </span>
      </div>
      <p className="text-[11px] text-slate-400 line-clamp-2">
        {hoveredEdge.mechanism}
      </p>
    </div>
  );
});

export function SynergyGraph({
  nodes,
  edges,
  filterState,
  selectedNodeId,
  selectedEdgeId,
  centerRequest,
  onSelectNode,
  onSelectEdge,
  onClearSelection,
  onResetFilters,
  onApplyPreset,
  onToggleChimps,
  requireModifierForWheelZoom = false,
}: SynergyGraphProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tooltipElRef = useRef<HTMLDivElement>(null);

  const viewportRef = useRef({ width: 1000, height: 700 });
  const rectRef = useRef<{ left: number; top: number; initialized: boolean }>({
    left: 0,
    top: 0,
    initialized: false,
  });
  const dprRef = useRef(1);
  const transformRef = useRef<ViewportTransform>({ x: 500, y: 350, scale: 0.45 });
  const hoverRef = useRef<{ nodeId: string | null; edgeId: string | null }>({
    nodeId: null,
    edgeId: null,
  });
  const selectionRef = useRef<{ nodeId: string | null; edgeId: string | null }>({
    nodeId: selectedNodeId,
    edgeId: selectedEdgeId,
  });
  const pointerPosRef = useRef({ x: 0, y: 0 });
  const edgeCacheRef = useRef<EdgeCache | null>(null);
  const rafRef = useRef<number | null>(null);
  const hasMeasuredViewportRef = useRef(false);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    moved: false,
  });

  const [hoveredTarget, setHoveredTarget] = useState<HitTestResult>(null);
  const [legendOpen, setLegendOpen] = useState(false);

  const hasNodes = nodes.length > 0;

  const preparedGraph = useMemo(
    () => prepareGraphData(nodes, edges, filterState),
    [nodes, edges, filterState],
  );
  const preparedGraphRef = useRef(preparedGraph);
  preparedGraphRef.current = preparedGraph;

  const forceShowMkLabels =
    nodes.length <= 65 ||
    filterState.focusNodeId !== null ||
    filterState.preset === 'heroes-mk' ||
    filterState.preset === 'paragons';
  const forceShowMkLabelsRef = useRef(forceShowMkLabels);
  forceShowMkLabelsRef.current = forceShowMkLabels;

  const drawNow = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderGraphFrame(ctx, {
      data: preparedGraphRef.current,
      edgeCache: edgeCacheRef.current,
      transform: transformRef.current,
      viewportWidth: viewportRef.current.width,
      viewportHeight: viewportRef.current.height,
      dpr: dprRef.current,
      selectedNodeId: selectionRef.current.nodeId,
      selectedEdgeId: selectionRef.current.edgeId,
      hoveredNodeId: hoverRef.current.nodeId,
      hoveredEdgeId: hoverRef.current.edgeId,
      forceShowMkLabels: forceShowMkLabelsRef.current,
    });
  }, []);

  const scheduleDraw = useCallback(() => {
    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      drawNow();
      return;
    }
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      drawNow();
    });
  }, [drawNow]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  // Build offscreen bitmap cache for edges whenever prepared graph changes
  useEffect(() => {
    const nextCache = createEdgeCache(preparedGraph);
    edgeCacheRef.current = nextCache;
    scheduleDraw();
    return () => {
      disposeEdgeCache(nextCache);
      if (edgeCacheRef.current === nextCache) {
        edgeCacheRef.current = null;
      }
    };
  }, [preparedGraph, scheduleDraw]);

  // Sync external selection prop into ref & redraw
  useEffect(() => {
    selectionRef.current = { nodeId: selectedNodeId, edgeId: selectedEdgeId };
    scheduleDraw();
  }, [selectedNodeId, selectedEdgeId, scheduleDraw]);

  const refreshRect = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    rectRef.current = { left: rect.left, top: rect.top, initialized: true };
  }, []);

  const fitView = useCallback(() => {
    transformRef.current = computeFitTransform(
      preparedGraphRef.current.layout.bounds,
      viewportRef.current.width,
      viewportRef.current.height,
    );
    scheduleDraw();
  }, [scheduleDraw]);

  const centerOnNode = useCallback(
    (nodeId: string, targetScale?: number) => {
      const pos = preparedGraphRef.current.nodeById.get(nodeId);
      if (!pos) return;
      transformRef.current = computeCenterOnNodeTransform(
        pos,
        transformRef.current.scale,
        viewportRef.current.width,
        viewportRef.current.height,
        targetScale,
      );
      scheduleDraw();
    },
    [scheduleDraw],
  );

  const zoomBy = useCallback(
    (factor: number) => {
      const cx = viewportRef.current.width / 2;
      const cy = viewportRef.current.height / 2;
      transformRef.current = computeZoomTransform(transformRef.current, cx, cy, factor);
      scheduleDraw();
    },
    [scheduleDraw],
  );

  // Measure container & resize canvas backing store cleanly
  useEffect(() => {
    if (!hasNodes) {
      hasMeasuredViewportRef.current = false;
      rectRef.current.initialized = false;
      return undefined;
    }

    const el = containerRef.current;
    const canvas = canvasRef.current;
    if (!el || !canvas) return undefined;

    const applySize = () => {
      const rect = el.getBoundingClientRect();
      rectRef.current = { left: rect.left, top: rect.top, initialized: true };

      const prevW = viewportRef.current.width;
      const prevH = viewportRef.current.height;
      const nextW = rect.width > 0 ? rect.width : prevW;
      const nextH = rect.height > 0 ? rect.height : prevH;
      const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);

      dprRef.current = dpr;
      viewportRef.current = { width: nextW, height: nextH };

      const targetW = Math.max(1, Math.round(nextW * dpr));
      const targetH = Math.max(1, Math.round(nextH * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const hasRealRect = rect.width > 0 && rect.height > 0;
      if (!hasMeasuredViewportRef.current) {
        if (hasRealRect) {
          hasMeasuredViewportRef.current = true;
        }
        transformRef.current = computeFitTransform(
          preparedGraphRef.current.layout.bounds,
          nextW,
          nextH,
        );
      } else if (nextW !== prevW || nextH !== prevH) {
        transformRef.current = {
          scale: transformRef.current.scale,
          x: transformRef.current.x + (nextW - prevW) / 2,
          y: transformRef.current.y + (nextH - prevH) / 2,
        };
      }

      drawNow();
    };

    applySize();

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(applySize);
      observer.observe(el);
    }

    const handleWindowChange = () => refreshRect();
    window.addEventListener('resize', handleWindowChange, { passive: true });
    window.addEventListener('scroll', handleWindowChange, { passive: true });

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', handleWindowChange);
      window.removeEventListener('scroll', handleWindowChange);
    };
  }, [hasNodes, drawNow, refreshRect]);

  // Auto-fit when major structural parameters change
  useEffect(() => {
    if (!hasNodes) return;
    hoverRef.current = { nodeId: null, edgeId: null };
    setHoveredTarget(null);
    fitView();
  }, [
    hasNodes,
    fitView,
    filterState.preset,
    filterState.focusNodeId,
    filterState.hopDepth,
    filterState.chimpsMode,
  ]);

  // Center when TopBar search requests centering on a node
  useEffect(() => {
    if (centerRequest) {
      centerOnNode(centerRequest.nodeId, 1.15);
    }
  }, [centerRequest, centerOnNode]);

  // Native non-passive wheel listener for smooth zero-re-render zoom
  useEffect(() => {
    if (!hasNodes) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const handleWheel = (e: WheelEvent) => {
      if (requireModifierForWheelZoom && !(e.ctrlKey || e.metaKey)) {
        return;
      }
      e.preventDefault();
      if (!rectRef.current.initialized) {
        refreshRect();
      }
      const pointerX = e.clientX - rectRef.current.left;
      const pointerY = e.clientY - rectRef.current.top;
      const factor = wheelDeltaToZoomFactor(e.deltaY, e.deltaMode);
      transformRef.current = computeZoomTransform(
        transformRef.current,
        pointerX,
        pointerY,
        factor,
      );
      scheduleDraw();
    };

    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      canvas.removeEventListener('wheel', handleWheel);
    };
  }, [hasNodes, refreshRect, scheduleDraw, requireModifierForWheelZoom]);

  const handlePointerEnter = () => {
    refreshRect();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    refreshRect();
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: transformRef.current.x,
      originY: transformRef.current.y,
      moved: false,
    };
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer IDs
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!rectRef.current.initialized) {
      refreshRect();
    }
    const localX = e.clientX - rectRef.current.left;
    const localY = e.clientY - rectRef.current.top;
    pointerPosRef.current = { x: localX, y: localY };

    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (!dragRef.current.moved && dx * dx + dy * dy > 16) {
        dragRef.current.moved = true;
        e.currentTarget.style.cursor = 'grabbing';
        if (hoverRef.current.nodeId !== null || hoverRef.current.edgeId !== null) {
          hoverRef.current = { nodeId: null, edgeId: null };
          setHoveredTarget(null);
        }
      }
      if (dragRef.current.moved) {
        transformRef.current = {
          scale: transformRef.current.scale,
          x: dragRef.current.originX + dx,
          y: dragRef.current.originY + dy,
        };
        scheduleDraw();
      }
      return;
    }

    // Move already-mounted tooltip imperatively without re-rendering React
    const tooltipEl = tooltipElRef.current;
    if (tooltipEl) {
      const isNode = hoverRef.current.nodeId !== null;
      const pos = clampTooltipPosition(
        localX,
        localY,
        viewportRef.current.width,
        viewportRef.current.height,
        isNode,
      );
      tooltipEl.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
    }

    const hit = hitTestGraph(
      preparedGraphRef.current,
      transformRef.current,
      localX,
      localY,
    );
    const nextNodeId = hit?.type === 'node' ? hit.id : null;
    const nextEdgeId = hit?.type === 'edge' ? hit.id : null;

    if (
      nextNodeId !== hoverRef.current.nodeId ||
      nextEdgeId !== hoverRef.current.edgeId
    ) {
      hoverRef.current = { nodeId: nextNodeId, edgeId: nextEdgeId };
      e.currentTarget.style.cursor = hit ? 'pointer' : 'grab';
      setHoveredTarget(hit);
      scheduleDraw();
    }
  };

  const endDrag = (e: React.PointerEvent<HTMLCanvasElement>) => {
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture
    }
    dragRef.current.active = false;
    e.currentTarget.style.cursor =
      hoverRef.current.nodeId !== null || hoverRef.current.edgeId !== null
        ? 'pointer'
        : 'grab';
  };

  const handlePointerLeave = () => {
    if (dragRef.current.active) return;
    if (hoverRef.current.nodeId !== null || hoverRef.current.edgeId !== null) {
      hoverRef.current = { nodeId: null, edgeId: null };
      setHoveredTarget(null);
      scheduleDraw();
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragRef.current.moved) {
      dragRef.current.moved = false;
      return;
    }
    const rect = containerRef.current?.getBoundingClientRect();
    const localX = rect ? e.clientX - rect.left : e.clientX - rectRef.current.left;
    const localY = rect ? e.clientY - rect.top : e.clientY - rectRef.current.top;

    const hit = hitTestGraph(
      preparedGraphRef.current,
      transformRef.current,
      localX,
      localY,
    );
    if (hit?.type === 'node') {
      onSelectNode(hit.id);
    } else if (hit?.type === 'edge') {
      onSelectEdge(hit.id);
    } else {
      onClearSelection();
    }
  };

  const showChimpsMkBanner =
    filterState.chimpsMode &&
    edges.length === 0 &&
    (filterState.preset === 'heroes-mk' || filterState.preset === 'towers-mk');

  const activePresetLabel =
    PRESET_META.find((p) => p.id === filterState.preset)?.label ?? 'All Entities';

  if (!hasNodes) {
    return (
      <div className="relative flex-1 h-full flex items-center justify-center bg-[#0B1120] p-6">
        <div className="max-w-md w-full rounded-xl border border-[#334155] bg-[#111827] p-6 text-center space-y-3 shadow-xl">
          <div className="text-sm font-semibold text-slate-100">
            No entities match the current filters
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            {filterState.chimpsMode
              ? 'CHIMPS Mode hides all Monkey Knowledge nodes and non-CHIMPS synergies. Try switching presets or enabling Heroes/Monkeys.'
              : 'Adjust the sidebar filters or reset all filters to view the full BTD6 Synergy Atlas.'}
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1.5 rounded-md border border-cyan-500/50 bg-cyan-500/15 px-3.5 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-testid="synergy-graph-canvas"
      data-preset={filterState.preset}
      className="relative flex-1 h-full overflow-hidden bg-[#0B1120] select-none"
    >
      {/* Subtle tactical background radial glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(30,41,59,0.42) 0%, rgba(11,17,32,0) 70%)',
        }}
      />

      <canvas
        ref={canvasRef}
        className="block w-full h-full cursor-grab"
        style={{ touchAction: 'none' }}
        onPointerEnter={handlePointerEnter}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={handlePointerLeave}
        onClick={handleClick}
        role="img"
        aria-label="BTD6 Synergy Network Graph"
      />

      <SemanticNodeList nodes={nodes} onSelectNode={onSelectNode} />

      {requireModifierForWheelZoom && (
        <div className="pointer-events-none absolute top-3 left-3 z-20 rounded-md border border-[#334155] bg-[#111827]/90 px-2.5 py-1 text-[10px] font-medium text-slate-300 shadow">
          Drag to pan · Ctrl+Scroll or +/- to zoom
        </div>
      )}

      {/* Floating Banner Pill when CHIMPS Mode leaves MK-only preset with 0 edges */}
      {showChimpsMkBanner && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-4">
          <div
            data-testid="chimps-mk-preset-banner"
            className="pointer-events-auto max-w-md w-full rounded-xl border border-amber-500/45 bg-[#111827]/95 px-4 py-3.5 shadow-2xl text-center space-y-2.5"
          >
            <div className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-amber-200">
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Monkey Knowledge is disabled in CHIMPS Mode</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              The <span className="font-semibold text-slate-100">{activePresetLabel}</span>{' '}
              lens has 0 active synergies while CHIMPS Mode hides Monkey Knowledge.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => onApplyPreset('heroes-towers')}
                className="rounded-md border border-cyan-500/55 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-100 hover:bg-cyan-500/25 transition-colors cursor-pointer"
              >
                Heroes ↔ Monkeys
              </button>
              <button
                type="button"
                onClick={() => onApplyPreset('all')}
                className="rounded-md border border-[#334155] bg-[#1E293B] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-slate-500 hover:text-white transition-colors cursor-pointer"
              >
                All Entities
              </button>
              <button
                type="button"
                onClick={onToggleChimps}
                className="rounded-md border border-rose-500/50 bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25 transition-colors cursor-pointer"
              >
                Turn Off CHIMPS
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Node / Edge Hover Tooltip (imperatively positioned on move) */}
      {hoveredTarget && (
        <HoverTooltip
          target={hoveredTarget}
          preparedGraph={preparedGraph}
          initialPos={pointerPosRef.current}
          viewportWidth={viewportRef.current.width}
          viewportHeight={viewportRef.current.height}
          tooltipElRef={tooltipElRef}
        />
      )}

      {/* Bottom-Left Collapsible Legend Pill */}
      <div className="absolute bottom-3.5 left-3.5 z-20">
        <div className="rounded-lg border border-[#334155] bg-[#111827]/95 shadow-xl overflow-hidden">
          <button
            type="button"
            onClick={() => setLegendOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-2 px-3 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-[#1E293B] transition-colors cursor-pointer"
          >
            <span>Atlas Legend</span>
            {legendOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>
          {legendOpen && (
            <div className="px-3 pb-2.5 pt-1 border-t border-[#334155] space-y-2.5 text-[11px] max-w-xs">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Node Rings
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rotate-45 inline-block border border-rose-500 bg-rose-500/30" />
                    Heroes
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full inline-block bg-blue-500" />
                    Primary
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full inline-block bg-green-500" />
                    Military
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full inline-block bg-purple-500" />
                    Magic
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full inline-block bg-amber-500" />
                    Support
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm inline-block border border-cyan-400 bg-cyan-500/30" />
                    Monkey Knowledge
                  </span>
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Synergy Edges
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-slate-300">
                  {SYNERGY_KINDS.map((kind) => (
                    <span key={kind} className="flex items-center gap-1.5">
                      <span
                        className="w-3 h-0.5 inline-block rounded-full"
                        style={{ backgroundColor: SYNERGY_KIND_META[kind].hex }}
                      />
                      {SYNERGY_KIND_META[kind].label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom-Right Floating Zoom & Viewport Controls */}
      <div className="absolute bottom-3.5 right-3.5 z-20 flex items-center gap-1 rounded-lg border border-[#334155] bg-[#111827]/95 p-1 shadow-xl">
        <button
          type="button"
          onClick={() => zoomBy(1.25)}
          aria-label="Zoom in"
          title="Zoom in"
          className="w-7 h-7 rounded border border-transparent hover:border-[#334155] hover:bg-[#1E293B] text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => zoomBy(0.8)}
          aria-label="Zoom out"
          title="Zoom out"
          className="w-7 h-7 rounded border border-transparent hover:border-[#334155] hover:bg-[#1E293B] text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <div className="w-px h-4 bg-[#334155] mx-0.5" />
        <button
          type="button"
          onClick={fitView}
          aria-label="Fit view"
          title="Fit graph to view"
          className="inline-flex items-center gap-1 rounded px-2 h-7 text-[11px] font-medium text-slate-300 hover:text-white hover:bg-[#1E293B] transition-colors cursor-pointer"
        >
          <Maximize2 className="w-3 h-3" />
          <span>Fit View</span>
        </button>
        <button
          type="button"
          disabled={!selectedNodeId || !preparedGraph.nodeById.has(selectedNodeId)}
          onClick={() => {
            if (selectedNodeId) centerOnNode(selectedNodeId, 1.2);
          }}
          aria-label="Center selected"
          title="Center on selected entity"
          className="inline-flex items-center gap-1 rounded px-2 h-7 text-[11px] font-medium text-slate-300 hover:text-white hover:bg-[#1E293B] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <Crosshair className="w-3 h-3" />
          <span>Center Selected</span>
        </button>
      </div>
    </div>
  );
}
