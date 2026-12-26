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
    <ul className="sr-only focus-within:not-sr-only absolute top-0 left-0 z-30 bg-white max-h-full overflow-auto" aria-label="Visible graph entities">
      {nodes.map((node) => (
        <li key={node.id}>
          <button
            type="button"
            className="px-4 py-2 font-bold focus-visible:bg-teal-100"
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
        className="pointer-events-none absolute top-0 left-0 z-30 max-w-xs rounded-xl border-2 border-[#1b2442] bg-[#fffdf7] px-3 py-2.5 shadow-[3px_4px_0_#1b2442] space-y-1.5"
        style={{
          transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
          willChange: 'transform',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <EntityBadge node={hoveredNode} size="sm" />
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#586ba4]">
            {getNodeCategoryLabel(hoveredNode)}
          </span>
        </div>
        <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-[11px] font-semibold text-[#1b2442] tabular-nums">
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
                <span className="text-[#9a7817] font-extrabold">★ Paragon</span>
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
          <span className="text-[#324376] font-extrabold">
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
      className="pointer-events-none absolute top-0 left-0 z-30 max-w-xs rounded-xl border-2 border-[#1b2442] bg-[#fffdf7] px-3 py-2 shadow-[3px_4px_0_#1b2442] space-y-1"
      style={{
        transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
        willChange: 'transform',
      }}
    >
      <div className="flex items-center gap-1.5">
        <StrengthBadge strength={hoveredEdge.strength} size="xs" />
        <span className="text-xs font-extrabold text-[#1b2442] truncate">
          {hoveredEdge.title}
        </span>
      </div>
      <p className="text-[11px] font-medium text-[#586ba4] line-clamp-2">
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
  const portraitsRef = useRef(new Map<string, HTMLImageElement>());
  const edgeCacheRef = useRef<EdgeCache | null>(null);
  const rafRef = useRef<number | null>(null);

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
      portraits: portraitsRef.current,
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

  useEffect(() => {
    const portraits = new Map<string, HTMLImageElement>();
    portraitsRef.current = portraits;
    const pending: HTMLImageElement[] = [];
    for (const node of nodes) {
      if (node.nodeType === 'mk' || !node.imagePath) continue;
      const image = new Image();
      image.onload = () => {
        portraits.set(node.id, image);
        scheduleDraw();
      };
      image.src = node.imagePath;
      pending.push(image);
    }
    return () => {
      for (const image of pending) image.onload = null;
    };
  }, [nodes, scheduleDraw]);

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

      if (nextW !== prevW || nextH !== prevH) {
        transformRef.current = computeFitTransform(
          preparedGraphRef.current.layout.bounds,
          nextW,
          nextH,
        );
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
    preparedGraph,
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
      <div className="relative flex-1 h-full flex items-center justify-center bg-[#fffdf7] p-6">
        <div className="max-w-md w-full rounded-2xl border-2 border-[#1b2442] bg-[#fdf6e3] p-6 text-center space-y-3 shadow-[3px_4px_0_#1b2442]">
          <div className="text-sm font-extrabold text-[#1b2442]">
            No entities match the current filters
          </div>
          <p className="text-xs font-medium text-[#586ba4] leading-relaxed">
            {filterState.chimpsMode
              ? 'CHIMPS Mode hides all Monkey Knowledge nodes and non-CHIMPS synergies. Try switching presets or enabling Heroes/Monkeys.'
              : 'Adjust the sidebar filters or reset all filters to view the full BTD6 Synergy Atlas.'}
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="yt-btn inline-flex items-center gap-1.5 bg-[#f5dd90] px-4 py-1.5 text-xs font-extrabold text-[#1b2442] cursor-pointer"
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
      className="relative flex-1 h-full overflow-hidden bg-[#f6f1e4] select-none"
    >
      {/* Subtle warm dot grid on neutral stone-parchment canvas */}
      <div
        className="pointer-events-none absolute inset-0 opacity-50"
        style={{
          backgroundImage:
            'radial-gradient(rgba(92, 72, 44, 0.14) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      />

      <canvas
        ref={canvasRef}
        className="relative block w-full h-full cursor-grab"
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
        <div className="pointer-events-none absolute top-3 left-3 z-20 rounded-full border-2 border-[#1b2442] bg-[#fffdf7] px-3 py-1 text-[10px] font-bold text-[#1b2442] shadow-[2px_2px_0_#1b2442]">
          Drag to pan · Ctrl+Scroll or +/- to zoom
        </div>
      )}

      {/* Floating Banner Pill when CHIMPS Mode leaves MK-only preset with 0 edges */}
      {showChimpsMkBanner && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-4">
          <div
            data-testid="chimps-mk-preset-banner"
            className="pointer-events-auto max-w-md w-full rounded-2xl border-2 border-[#1b2442] bg-[#fdf6e3] px-4 py-3.5 shadow-[4px_5px_0_#1b2442] text-center space-y-2.5"
          >
            <div className="inline-flex items-center justify-center gap-1.5 text-xs font-extrabold text-[#1b2442]">
              <ShieldAlert className="w-4 h-4 text-[#f76c5e] shrink-0" />
              <span>Monkey Knowledge is disabled in CHIMPS Mode</span>
            </div>
            <p className="text-[11px] font-medium text-[#586ba4] leading-relaxed">
              The <span className="font-bold text-[#1b2442]">{activePresetLabel}</span>{' '}
              lens has 0 active synergies while CHIMPS Mode hides Monkey Knowledge.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => onApplyPreset('heroes-towers')}
                className="rounded-full border-2 border-[#1b2442] bg-[#586ba4] px-3 py-1 text-[11px] font-bold text-[#fffdf7] hover:bg-[#324376] transition-colors cursor-pointer"
              >
                Heroes ↔ Monkeys
              </button>
              <button
                type="button"
                onClick={() => onApplyPreset('all')}
                className="rounded-full border-2 border-[#1b2442] bg-[#fffdf7] px-3 py-1 text-[11px] font-bold text-[#1b2442] hover:bg-[#fbf0c8] transition-colors cursor-pointer"
              >
                All Entities
              </button>
              <button
                type="button"
                onClick={onToggleChimps}
                className="rounded-full border-2 border-[#1b2442] bg-[#f5dd90] px-3 py-1 text-[11px] font-bold text-[#1b2442] hover:bg-[#fbf0c8] transition-colors cursor-pointer"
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
      <div className="map-legend absolute bottom-3.5 left-3.5 z-20">
        <div className="rounded-2xl border-2 border-[#1b2442] bg-[#fffdf7] shadow-[3px_4px_0_#1b2442] overflow-hidden">
          <button
            type="button"
            onClick={() => setLegendOpen((v) => !v)}
            aria-expanded={legendOpen}
            className="w-full flex items-center justify-between gap-2 px-3 py-1.5 text-[11px] font-extrabold text-[#1b2442] hover:bg-[#fbf0c8] transition-colors cursor-pointer"
          >
            <span>Atlas Legend</span>
            {legendOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-[#1b2442]" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5 text-[#1b2442]" />
            )}
          </button>
          {legendOpen && (
            <div className="px-3 pb-2.5 pt-2 border-t-2 border-[#1b2442] space-y-2.5 text-[11px] max-w-xs bg-[#fffdf7]">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#586ba4] mb-1">
                  Node Rings
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-semibold text-[#1b2442]">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rotate-45 inline-block border-[1.5px] border-[#1b2442] bg-[#f76c5e]" />
                    Heroes
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full inline-block border-[1.5px] border-[#1b2442] bg-[#586ba4]" />
                    Primary
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full inline-block border-[1.5px] border-[#1b2442] bg-[#324376]" />
                    Military
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full inline-block border-[1.5px] border-[#1b2442] bg-[#f68e5f]" />
                    Magic
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full inline-block border-[1.5px] border-[#1b2442] bg-[#f5dd90]" />
                    Support
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm inline-block border-[1.5px] border-[#1b2442] bg-[#e6eaf6]" />
                    Monkey Knowledge
                  </span>
                </div>
              </div>
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#586ba4] mb-1">
                  Synergy Track Arrows
                </div>
                <div className="space-y-1.5 font-semibold text-[#1b2442]">
                  <span className="flex items-center gap-2">
                    <svg width="26" height="14" viewBox="0 0 26 14" aria-hidden="true" className="shrink-0">
                      <path
                        d="M9.5 5.4 Q12.5 7 9.5 8.6 Q5.5 12.2 2.2 12 Q0.5 11.4 1.5 9.2 Q3 7.6 4.2 7 Q3 6.4 1.5 4.8 Q0.5 2.6 2.2 2 Q5.5 1.8 9.5 5.4 Z"
                        fill="#67eb6f"
                        stroke="#2a662f"
                        strokeWidth="1.2"
                        opacity="0.72"
                      />
                      <path
                        d="M21.5 5.4 Q24.5 7 21.5 8.6 Q17.5 12.2 14.2 12 Q12.5 11.4 13.5 9.2 Q15 7.6 16.2 7 Q15 6.4 13.5 4.8 Q12.5 2.6 14.2 2 Q17.5 1.8 21.5 5.4 Z"
                        fill="#3ce846"
                        stroke="#16451a"
                        strokeWidth="1.2"
                      />
                    </svg>
                    <span>Incoming (Buffs unit)</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <svg width="26" height="14" viewBox="0 0 26 14" aria-hidden="true" className="shrink-0">
                      <path
                        d="M9.5 5.4 Q12.5 7 9.5 8.6 Q5.5 12.2 2.2 12 Q0.5 11.4 1.5 9.2 Q3 7.6 4.2 7 Q3 6.4 1.5 4.8 Q0.5 2.6 2.2 2 Q5.5 1.8 9.5 5.4 Z"
                        fill="#f0873b"
                        stroke="#663115"
                        strokeWidth="1.2"
                        opacity="0.82"
                      />
                      <path
                        d="M21.5 5.4 Q24.5 7 21.5 8.6 Q17.5 12.2 14.2 12 Q12.5 11.4 13.5 9.2 Q15 7.6 16.2 7 Q15 6.4 13.5 4.8 Q12.5 2.6 14.2 2 Q17.5 1.8 21.5 5.4 Z"
                        fill="#e33b24"
                        stroke="#40120b"
                        strokeWidth="1.2"
                      />
                    </svg>
                    <span>Outgoing (Buffs partner)</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <svg width="30" height="14" viewBox="0 0 30 14" aria-hidden="true" className="shrink-0">
                      <path
                        d="M4.5 5.4 Q1.5 7 4.5 8.6 Q8.5 12.2 11.8 12 Q13.5 11.4 12.5 9.2 Q11 7.6 9.8 7 Q11 6.4 12.5 4.8 Q13.5 2.6 11.8 2 Q8.5 1.8 4.5 5.4 Z"
                        fill="#3ce846"
                        stroke="#16451a"
                        strokeWidth="1.2"
                      />
                      <path
                        d="M25.5 5.4 Q28.5 7 25.5 8.6 Q21.5 12.2 18.2 12 Q16.5 11.4 17.5 9.2 Q19 7.6 20.2 7 Q19 6.4 17.5 4.8 Q16.5 2.6 18.2 2 Q21.5 1.8 25.5 5.4 Z"
                        fill="#e33b24"
                        stroke="#40120b"
                        strokeWidth="1.2"
                      />
                    </svg>
                    <span>Mutual / Combo</span>
                  </span>
                  <div className="pt-0.5 text-[10px] font-medium text-[#586ba4]">
                    Lighter trail = Class-Wide MK
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom-Right Floating Zoom & Viewport Controls */}
      <div className="map-zoom absolute bottom-3.5 right-3.5 z-20 flex items-center gap-1 rounded-full border-2 border-[#1b2442] bg-[#fffdf7] p-1 shadow-[3px_4px_0_#1b2442]">
        <button
          type="button"
          onClick={() => zoomBy(1.25)}
          aria-label="Zoom in"
          title="Zoom in"
          className="w-7 h-7 rounded-full text-[#1b2442] hover:bg-[#fbf0c8] flex items-center justify-center transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
        </button>
        <button
          type="button"
          onClick={() => zoomBy(0.8)}
          aria-label="Zoom out"
          title="Zoom out"
          className="w-7 h-7 rounded-full text-[#1b2442] hover:bg-[#fbf0c8] flex items-center justify-center transition-colors cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" strokeWidth={2.5} />
        </button>
        <div className="w-px h-4 bg-[#324376]/25 mx-0.5" />
        <button
          type="button"
          onClick={fitView}
          aria-label="Fit view"
          title="Fit graph to view"
          className="inline-flex items-center gap-1 rounded-full px-2.5 h-7 text-[11px] font-bold text-[#1b2442] hover:bg-[#fbf0c8] transition-colors cursor-pointer"
        >
          <Maximize2 className="w-3 h-3" strokeWidth={2.4} />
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
          className="inline-flex items-center gap-1 rounded-full px-2.5 h-7 text-[11px] font-bold text-[#1b2442] hover:bg-[#fbf0c8] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <Crosshair className="w-3 h-3" strokeWidth={2.4} />
          <span className="hidden sm:inline">Center Selected</span>
        </button>
      </div>
    </div>
  );
}
