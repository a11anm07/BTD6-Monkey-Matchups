import { Profiler } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_FILTER_STATE,
  filterGraph,
  getEntityHubGraph,
} from '../../engine/synergyEngine';
import {
  MAX_SCALE,
  MIN_SCALE,
  computeFitTransform,
  computeZoomTransform,
  hitTestGraph,
  prepareGraphData,
  renderGraphFrame,
  wheelDeltaToZoomFactor,
} from '../graphRenderer';
import { SynergyGraph } from '../SynergyGraph';

interface TransformRecord {
  tx: number;
  ty: number;
  sx: number;
  sy: number;
}

function createMockContext2D(onTransform?: (rec: TransformRecord) => void) {
  let lastTx = 0;
  let lastTy = 0;
  let lastSx = 1;
  let lastSy = 1;
  let drawImageCount = 0;
  let strokeCount = 0;
  let fillTextCount = 0;
  let clearRectCount = 0;

  const ctx = {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    font: '12px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    setTransform: vi.fn(),
    clearRect: vi.fn(() => {
      clearRectCount += 1;
    }),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn((x: number, y: number) => {
      lastTx = x;
      lastTy = y;
    }),
    scale: vi.fn((sx: number, sy: number) => {
      lastSx = sx;
      lastSy = sy;
      onTransform?.({ tx: lastTx, ty: lastTy, sx: lastSx, sy: lastSy });
    }),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    arcTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    setLineDash: vi.fn(),
    stroke: vi.fn(() => {
      strokeCount += 1;
    }),
    fill: vi.fn(),
    strokeText: vi.fn(),
    fillText: vi.fn(() => {
      fillTextCount += 1;
    }),
    drawImage: vi.fn(() => {
      drawImageCount += 1;
    }),
  };

  return {
    ctx: ctx as unknown as CanvasRenderingContext2D,
    getStats: () => ({
      lastTx,
      lastTy,
      lastSx,
      lastSy,
      drawImageCount,
      strokeCount,
      fillTextCount,
      clearRectCount,
    }),
    resetStats: () => {
      drawImageCount = 0;
      strokeCount = 0;
      fillTextCount = 0;
      clearRectCount = 0;
    },
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('graphRenderer pure geometry & hit-testing', () => {
  it('prepares valid finite geometry, AABBs, buckets, adjacency, and degreeMap for default & class-wide datasets', () => {
    for (const includeClassWideMkEdges of [false, true]) {
      const filterState = {
        ...DEFAULT_FILTER_STATE,
        includeClassWideMkEdges,
      };
      const graph = filterGraph(filterState);
      const prepared = prepareGraphData(graph.nodes, graph.edges, filterState);

      expect(prepared.nodes).toHaveLength(190);
      expect(prepared.edges).toHaveLength(graph.edges.length);
      if (includeClassWideMkEdges) {
        expect(prepared.edges.length).toBeGreaterThan(421);
      } else {
        expect(prepared.edges).toHaveLength(421);
      }
      expect(prepared.edgeBuckets.length).toBeGreaterThan(0);

      for (const node of prepared.nodes) {
        expect(Number.isFinite(node.x)).toBe(true);
        expect(Number.isFinite(node.y)).toBe(true);
        expect(Number.isFinite(node.labelX)).toBe(true);
        expect(Number.isFinite(node.labelY)).toBe(true);
      }

      let bucketEdgeTotal = 0;
      for (const bucket of prepared.edgeBuckets) {
        bucketEdgeTotal += bucket.edges.length;
      }
      expect(bucketEdgeTotal).toBe(prepared.edges.length);

      for (const e of prepared.edges) {
        expect(Number.isFinite(e.cx)).toBe(true);
        expect(Number.isFinite(e.cy)).toBe(true);
        expect(e.minX).toBeLessThanOrEqual(e.maxX);
        expect(e.minY).toBeLessThanOrEqual(e.maxY);
        expect(prepared.adjacency.get(e.edge.sourceId)?.has(e.edge.targetId)).toBe(true);
        expect(prepared.adjacency.get(e.edge.targetId)?.has(e.edge.sourceId)).toBe(true);
      }

      for (const [nodeId, degree] of prepared.degreeMap.entries()) {
        const incidentDistinct = prepared.edges.filter(
          (e) => e.edge.sourceId === nodeId || e.edge.targetId === nodeId,
        ).length;
        const selfLoops = prepared.edges.filter(
          (e) => e.edge.sourceId === nodeId && e.edge.targetId === nodeId,
        ).length;
        expect(prepared.edgesByNodeId.get(nodeId)?.length ?? 0).toBe(incidentDistinct);
        expect(degree).toBe(incidentDistinct + selfLoops);
      }
    }
  });

  it('hit-tests nodes, curved Bézier edge apexes, and empty space accurately across pan/zoom transforms', () => {
    const graph = filterGraph(DEFAULT_FILTER_STATE);
    const prepared = prepareGraphData(graph.nodes, graph.edges, DEFAULT_FILTER_STATE);

    const transforms = [
      { x: 500, y: 350, scale: 0.4 },
      { x: 320, y: 180, scale: 2.5 },
    ];

    const sampleNode = prepared.nodeById.get('hero:adora')!;
    const sampleEdge = prepared.edges.find((e) => {
      // Pick an edge whose midpoint (t=0.5) is far from every node
      const mx = 0.25 * e.srcX + 0.5 * e.cx + 0.25 * e.tgtX;
      const my = 0.25 * e.srcY + 0.5 * e.cy + 0.25 * e.tgtY;
      return prepared.nodes.every(
        (n) => Math.hypot(mx - n.x, my - n.y) > n.r + 25,
      );
    })!;
    expect(sampleEdge).toBeDefined();

    const apexWorldX = 0.25 * sampleEdge.srcX + 0.5 * sampleEdge.cx + 0.25 * sampleEdge.tgtX;
    const apexWorldY = 0.25 * sampleEdge.srcY + 0.5 * sampleEdge.cy + 0.25 * sampleEdge.tgtY;

    for (const t of transforms) {
      // Node center
      const nodeScreenX = sampleNode.x * t.scale + t.x;
      const nodeScreenY = sampleNode.y * t.scale + t.y;
      expect(hitTestGraph(prepared, t, nodeScreenX, nodeScreenY)).toEqual({
        type: 'node',
        id: sampleNode.id,
      });

      // Marker rim — node must take priority over incident edges
      const rimOffsetPx = (sampleNode.r + 1) * t.scale;
      expect(hitTestGraph(prepared, t, nodeScreenX + rimOffsetPx, nodeScreenY)).toEqual({
        type: 'node',
        id: sampleNode.id,
      });

      // Edge curved apex
      const apexScreenX = apexWorldX * t.scale + t.x;
      const apexScreenY = apexWorldY * t.scale + t.y;
      const edgeHit = hitTestGraph(prepared, t, apexScreenX, apexScreenY);
      expect(edgeHit).not.toBeNull();
      expect(edgeHit!.type).toBe('edge');

      // Far empty space
      expect(hitTestGraph(prepared, t, -50000, -50000)).toBeNull();
    }
  });

  it('keeps the world point under cursor invariant during zoom and clamps scale bounds', () => {
    const start = { x: 240, y: 180, scale: 0.9 };
    const pointerX = 612;
    const pointerY = 347;
    const worldBeforeX = (pointerX - start.x) / start.scale;
    const worldBeforeY = (pointerY - start.y) / start.scale;

    const zoomed = computeZoomTransform(start, pointerX, pointerY, 1.35);
    const worldAfterX = (pointerX - zoomed.x) / zoomed.scale;
    const worldAfterY = (pointerY - zoomed.y) / zoomed.scale;

    expect(worldAfterX).toBeCloseTo(worldBeforeX, 6);
    expect(worldAfterY).toBeCloseTo(worldBeforeY, 6);

    expect(computeZoomTransform(start, 0, 0, 1000).scale).toBe(MAX_SCALE);
    expect(computeZoomTransform(start, 0, 0, 0.0001).scale).toBe(MIN_SCALE);
  });

  it('converts wheel delta values smoothly across mouse and trackpad modes', () => {
    const zoomInMouse = wheelDeltaToZoomFactor(-100, 0);
    const zoomOutMouse = wheelDeltaToZoomFactor(100, 0);
    const zoomInTrackpad = wheelDeltaToZoomFactor(-4, 0);
    const zoomInLineMode = wheelDeltaToZoomFactor(-3, 1);

    expect(zoomInMouse).toBeGreaterThan(1);
    expect(zoomOutMouse).toBeLessThan(1);
    expect(zoomInTrackpad).toBeGreaterThan(1);
    expect(zoomInTrackpad).toBeLessThan(zoomInMouse);
    expect(zoomInLineMode).toBeGreaterThan(1);
    expect(wheelDeltaToZoomFactor(0, 0)).toBe(1);
  });

  it('renders and hit-tests 200 pan iterations on worst-case 190-node / 718-edge graph under 150ms', () => {
    const filterState = {
      ...DEFAULT_FILTER_STATE,
      includeClassWideMkEdges: true,
    };
    const graph = filterGraph(filterState);
    const prepared = prepareGraphData(graph.nodes, graph.edges, filterState);
    let clearRectCount = 0;
    const noop = () => {};
    const fastCtx = {
      fillStyle: '#000',
      strokeStyle: '#000',
      lineWidth: 1,
      lineCap: 'butt',
      lineJoin: 'miter',
      globalAlpha: 1,
      font: '12px sans-serif',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      setTransform: noop,
      clearRect: () => {
        clearRectCount += 1;
      },
      save: noop,
      restore: noop,
      translate: noop,
      scale: noop,
      beginPath: noop,
      closePath: noop,
      moveTo: noop,
      lineTo: noop,
      arc: noop,
      arcTo: noop,
      quadraticCurveTo: noop,
      setLineDash: noop,
      stroke: noop,
      fill: noop,
      strokeText: noop,
      fillText: noop,
      drawImage: noop,
    } as unknown as CanvasRenderingContext2D;

    const base = computeFitTransform(prepared.layout.bounds, 1280, 800);
    const startMs = performance.now();

    for (let i = 0; i < 200; i += 1) {
      const transform = {
        scale: base.scale,
        x: base.x + i * 2,
        y: base.y - i * 1.5,
      };
      hitTestGraph(prepared, transform, 640, 400);
      renderGraphFrame(fastCtx, {
        data: prepared,
        edgeCache: null,
        transform,
        viewportWidth: 1280,
        viewportHeight: 800,
        dpr: 1,
        selectedNodeId: null,
        selectedEdgeId: null,
        hoveredNodeId: null,
        hoveredEdgeId: null,
        forceShowMkLabels: false,
      });
    }

    const elapsedMs = performance.now() - startMs;
    expect(clearRectCount).toBe(200);
    expect(elapsedMs).toBeLessThan(150);
  });

  it('builds finite green/red BTD6 track chevrons on ego-hub edges by direction', () => {
    const hub = getEntityHubGraph('tower:alchemist');
    expect(hub).not.toBeNull();
    const prepared = prepareGraphData(hub!.nodes, hub!.edges, hub!.filterState);

    expect(prepared.chevronBuckets.length).toBeGreaterThan(0);

    let sawIncomingGreen = false;
    let sawOutgoingRed = false;
    let sawMutualBoth = false;

    for (const e of prepared.edges) {
      if (e.edge.sourceId === e.edge.targetId) continue;
      expect(e.chevrons.length).toBeGreaterThan(0);

      let hasGreen = false;
      let hasRed = false;
      for (const ch of e.chevrons) {
        expect(Number.isFinite(ch.x)).toBe(true);
        expect(Number.isFinite(ch.y)).toBe(true);
        expect(Number.isFinite(ch.ux)).toBe(true);
        expect(Number.isFinite(ch.uy)).toBe(true);
        expect(Number.isFinite(ch.size)).toBe(true);
        expect(ch.size).toBeGreaterThan(0);
        if (ch.tone === 'green') hasGreen = true;
        if (ch.tone === 'red') hasRed = true;
      }

      if (e.edge.direction === 'source-buffs-target') {
        if (e.edge.targetId === 'tower:alchemist') {
          expect(hasGreen).toBe(true);
          expect(hasRed).toBe(false);
          sawIncomingGreen = true;
        } else if (e.edge.sourceId === 'tower:alchemist') {
          expect(hasRed).toBe(true);
          expect(hasGreen).toBe(false);
          sawOutgoingRed = true;
        }
      } else {
        expect(hasGreen).toBe(true);
        expect(hasRed).toBe(true);
        sawMutualBoth = true;
      }
    }

    expect(sawIncomingGreen).toBe(true);
    expect(sawOutgoingRed).toBe(true);
    expect(sawMutualBoth).toBe(true);
  });
});

function dispatchPointer(
  target: Element,
  type: 'pointerdown' | 'pointermove' | 'pointerup',
  init: { button?: number; pointerId?: number; clientX: number; clientY: number },
) {
  // jsdom lacks PointerEvent so fireEvent.pointer* drops button/clientX/clientY
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    button: init.button ?? 0,
    clientX: init.clientX,
    clientY: init.clientY,
  });
  Object.defineProperty(event, 'pointerId', { value: init.pointerId ?? 1 });
  target.dispatchEvent(event);
}

describe('SynergyGraph Canvas component interactions & zero-re-render guarantees', () => {
  function setupCanvasEnvironment() {
    const transforms: TransformRecord[] = [];
    const mainMock = createMockContext2D((rec) => transforms.push(rec));
    const offscreenMock = createMockContext2D();
    let mainCanvasEl: HTMLCanvasElement | null = null;

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      function (this: HTMLCanvasElement, contextId: string) {
        if (contextId !== '2d') return null;
        if (this === mainCanvasEl || (mainCanvasEl === null && this.isConnected)) {
          mainCanvasEl = this;
          return mainMock.ctx;
        }
        return offscreenMock.ctx;
      } as typeof HTMLCanvasElement.prototype.getContext,
    );

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 1000,
      bottom: 700,
      width: 1000,
      height: 700,
      toJSON: () => ({}),
    });

    const rafQueue: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafQueue.push(cb);
      return rafQueue.length;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {
      rafQueue.length = 0;
    });

    const flushRaf = () => {
      while (rafQueue.length > 0) {
        const batch = rafQueue.splice(0, rafQueue.length);
        for (const cb of batch) cb(performance.now());
      }
    };

    return { mainMock, transforms, flushRaf };
  }

  it('produces zero React commits during pointermove, drag-panning, wheel zoom, and zoom buttons', () => {
    const { mainMock, transforms, flushRaf } = setupCanvasEnvironment();
    const graph = filterGraph(DEFAULT_FILTER_STATE);
    const onSelectNode = vi.fn();
    const onSelectEdge = vi.fn();
    const onClearSelection = vi.fn();
    const onProfilerRender = vi.fn();

    render(
      <Profiler id="SynergyGraph" onRender={onProfilerRender}>
        <SynergyGraph
          nodes={graph.nodes}
          edges={graph.edges}
          filterState={DEFAULT_FILTER_STATE}
          selectedNodeId={null}
          selectedEdgeId={null}
          centerRequest={null}
          onSelectNode={onSelectNode}
          onSelectEdge={onSelectEdge}
          onClearSelection={onClearSelection}
          onResetFilters={vi.fn()}
          onApplyPreset={vi.fn()}
          onToggleChimps={vi.fn()}
        />
      </Profiler>,
    );

    flushRaf();
    const initialCommits = onProfilerRender.mock.calls.length;
    const initialTransform = transforms[transforms.length - 1];
    expect(initialTransform).toBeDefined();

    const canvas = screen.getByRole('img', { name: /BTD6 Synergy Network Graph/i });

    // 1. 60 pointermove events across empty corner space (far from nodes/edges)
    for (let i = 0; i < 60; i += 1) {
      dispatchPointer(canvas, 'pointermove', { clientX: 5 + (i % 4), clientY: 5 + (i % 4) });
    }
    flushRaf();
    expect(onProfilerRender.mock.calls.length).toBe(initialCommits);

    // 2. Drag-panning across 60 pointermove events
    dispatchPointer(canvas, 'pointerdown', { button: 0, pointerId: 1, clientX: 100, clientY: 100 });
    for (let i = 1; i <= 60; i += 1) {
      dispatchPointer(canvas, 'pointermove', {
        button: 0,
        pointerId: 1,
        clientX: 100 + i * 2,
        clientY: 100 + i,
      });
    }
    dispatchPointer(canvas, 'pointerup', { button: 0, pointerId: 1, clientX: 220, clientY: 160 });
    fireEvent.click(canvas, { clientX: 220, clientY: 160 });
    flushRaf();

    const afterPan = transforms[transforms.length - 1];
    expect(afterPan.tx).toBeCloseTo(initialTransform.tx + 120, 4);
    expect(afterPan.ty).toBeCloseTo(initialTransform.ty + 60, 4);
    expect(onClearSelection).not.toHaveBeenCalled();
    expect(onProfilerRender.mock.calls.length).toBe(initialCommits);

    // 3. 30 native wheel events (non-passive preventDefault)
    const beforeWheelScale = mainMock.getStats().lastSx;
    for (let i = 0; i < 30; i += 1) {
      const wheelEvent = new WheelEvent('wheel', {
        bubbles: true,
        cancelable: true,
        deltaY: -40,
        clientX: 500,
        clientY: 350,
      });
      canvas.dispatchEvent(wheelEvent);
      expect(wheelEvent.defaultPrevented).toBe(true);
    }
    flushRaf();

    expect(mainMock.getStats().lastSx).toBeGreaterThan(beforeWheelScale);
    expect(onProfilerRender.mock.calls.length).toBe(initialCommits);

    // 4. Zoom in, Zoom out, Fit view buttons -> 0 React commits
    const afterWheelScale = mainMock.getStats().lastSx;
    fireEvent.click(screen.getByRole('button', { name: /Zoom in/i }));
    flushRaf();
    expect(mainMock.getStats().lastSx).toBeGreaterThan(afterWheelScale);

    const afterZoomInScale = mainMock.getStats().lastSx;
    fireEvent.click(screen.getByRole('button', { name: /Zoom out/i }));
    flushRaf();
    expect(mainMock.getStats().lastSx).toBeLessThan(afterZoomInScale);

    fireEvent.click(screen.getByRole('button', { name: /Fit view/i }));
    flushRaf();
    expect(mainMock.getStats().lastSx).toBeCloseTo(initialTransform.sx, 4);
    expect(mainMock.getStats().lastTx).toBeCloseTo(initialTransform.tx, 4);
    expect(mainMock.getStats().lastTy).toBeCloseTo(initialTransform.ty, 4);
    expect(onProfilerRender.mock.calls.length).toBe(initialCommits);
  });

  it('selects nodes, edges, and clears selection when clicking the canvas', () => {
    const { transforms, flushRaf } = setupCanvasEnvironment();
    const graph = filterGraph(DEFAULT_FILTER_STATE);
    const prepared = prepareGraphData(graph.nodes, graph.edges, DEFAULT_FILTER_STATE);
    const onSelectNode = vi.fn();
    const onSelectEdge = vi.fn();
    const onClearSelection = vi.fn();

    render(
      <SynergyGraph
        nodes={graph.nodes}
        edges={graph.edges}
        filterState={DEFAULT_FILTER_STATE}
        selectedNodeId={null}
        selectedEdgeId={null}
        centerRequest={null}
        onSelectNode={onSelectNode}
        onSelectEdge={onSelectEdge}
        onClearSelection={onClearSelection}
        onResetFilters={vi.fn()}
        onApplyPreset={vi.fn()}
        onToggleChimps={vi.fn()}
      />,
    );

    flushRaf();
    const t = transforms[transforms.length - 1];
    const canvas = screen.getByRole('img', { name: /BTD6 Synergy Network Graph/i });

    // Click Adora node
    const adora = prepared.nodeById.get('hero:adora')!;
    fireEvent.click(canvas, {
      clientX: adora.x * t.sx + t.tx,
      clientY: adora.y * t.sy + t.ty,
    });
    expect(onSelectNode).toHaveBeenCalledWith('hero:adora');

    // Click an edge apex far from nodes
    const sampleEdge = prepared.edges.find((e) => {
      const mx = 0.25 * e.srcX + 0.5 * e.cx + 0.25 * e.tgtX;
      const my = 0.25 * e.srcY + 0.5 * e.cy + 0.25 * e.tgtY;
      return prepared.nodes.every((n) => Math.hypot(mx - n.x, my - n.y) > n.r + 30);
    })!;
    const apexX = 0.25 * sampleEdge.srcX + 0.5 * sampleEdge.cx + 0.25 * sampleEdge.tgtX;
    const apexY = 0.25 * sampleEdge.srcY + 0.5 * sampleEdge.cy + 0.25 * sampleEdge.tgtY;
    fireEvent.click(canvas, {
      clientX: apexX * t.sx + t.tx,
      clientY: apexY * t.sy + t.ty,
    });
    expect(onSelectEdge).toHaveBeenCalledTimes(1);

    // Click far empty corner
    fireEvent.click(canvas, { clientX: 5, clientY: 5 });
    expect(onClearSelection).toHaveBeenCalledTimes(1);
  });
});
