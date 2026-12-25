import { describe, expect, it } from 'vitest';
import { ALL_NODES, HEROES, SYNERGIES, TOWERS } from '../../data';
import {
  DEFAULT_FILTER_STATE,
  analyzeSquad,
  applyPreset,
  filterGraph,
  findShortestSynergyPath,
  getAffectedEntitiesForMk,
  getApplicableMksForNode,
  getAutoRecommendedMkIds,
  getEntityHubGraph,
  getNodeById,
  getNodeSynergies,
  synthesizeClassWideMkEdges,
} from '../synergyEngine';

describe('synergyEngine', () => {
  describe('filterGraph & presets', () => {
    it('returns full atlas for default/all preset', () => {
      const result = filterGraph(DEFAULT_FILTER_STATE);
      expect(result.nodes).toHaveLength(ALL_NODES.length);
      expect(result.edges).toHaveLength(SYNERGIES.length);
      expect(result.totalNodes).toBe(190);
      expect(result.totalEdges).toBe(SYNERGIES.length);
    });

    it('filters cleanly across all 6 presets', () => {
      // heroes-mk
      const heroesMk = filterGraph(applyPreset('heroes-mk'));
      expect(heroesMk.nodes.filter((n) => n.nodeType === 'hero')).toHaveLength(18);
      expect(heroesMk.nodes.every((n) => n.nodeType !== 'tower')).toBe(true);
      expect(heroesMk.edges.length).toBeGreaterThan(0);
      for (const edge of heroesMk.edges) {
        const src = getNodeById(edge.sourceId)!;
        const tgt = getNodeById(edge.targetId)!;
        expect(
          (src.nodeType === 'hero' && tgt.nodeType === 'mk') ||
            (src.nodeType === 'mk' && tgt.nodeType === 'hero'),
        ).toBe(true);
      }

      // heroes-towers
      const heroesTowers = filterGraph(applyPreset('heroes-towers'));
      expect(heroesTowers.nodes.filter((n) => n.nodeType === 'hero')).toHaveLength(18);
      expect(heroesTowers.nodes.filter((n) => n.nodeType === 'tower')).toHaveLength(27);
      expect(heroesTowers.nodes.every((n) => n.nodeType !== 'mk')).toBe(true);
      expect(heroesTowers.edges.length).toBeGreaterThan(0);
      for (const edge of heroesTowers.edges) {
        const src = getNodeById(edge.sourceId)!;
        const tgt = getNodeById(edge.targetId)!;
        expect(
          (src.nodeType === 'hero' && tgt.nodeType === 'tower') ||
            (src.nodeType === 'tower' && tgt.nodeType === 'hero'),
        ).toBe(true);
      }

      // towers-mk
      const towersMk = filterGraph(applyPreset('towers-mk'));
      expect(towersMk.nodes.filter((n) => n.nodeType === 'tower')).toHaveLength(27);
      expect(towersMk.nodes.every((n) => n.nodeType !== 'hero')).toBe(true);
      expect(towersMk.edges.length).toBeGreaterThan(0);
      for (const edge of towersMk.edges) {
        const src = getNodeById(edge.sourceId)!;
        const tgt = getNodeById(edge.targetId)!;
        expect(
          (src.nodeType === 'tower' && tgt.nodeType === 'mk') ||
            (src.nodeType === 'mk' && tgt.nodeType === 'tower'),
        ).toBe(true);
      }

      // tower-combos
      const towerCombos = filterGraph(applyPreset('tower-combos'));
      expect(towerCombos.nodes).toHaveLength(27);
      expect(towerCombos.nodes.every((n) => n.nodeType === 'tower')).toBe(true);
      expect(towerCombos.edges.length).toBeGreaterThan(100);
      for (const edge of towerCombos.edges) {
        expect(edge.sourceId.startsWith('tower:')).toBe(true);
        expect(edge.targetId.startsWith('tower:')).toBe(true);
      }

      // paragons
      const paragons = filterGraph(applyPreset('paragons'));
      const paragonNodeIds = new Set(paragons.nodes.map((n) => n.id));
      expect(paragonNodeIds.has('mk:paragon-of-power')).toBe(true);
      expect(paragonNodeIds.has('mk:degrees-of-insight')).toBe(true);
      expect(paragonNodeIds.has('mk:master-double-cross')).toBe(true);
      for (const tower of TOWERS.filter((t) => Boolean(t.paragonName))) {
        expect(paragonNodeIds.has(tower.id)).toBe(true);
      }
      expect(paragons.edges.length).toBeGreaterThan(20);
    });

    it('strictly removes all MK nodes and non-CHIMPS edges in CHIMPS mode', () => {
      const chimpsAll = filterGraph({
        ...DEFAULT_FILTER_STATE,
        chimpsMode: true,
        includeClassWideMkEdges: true,
      });

      expect(chimpsAll.nodes.filter((n) => n.nodeType === 'mk')).toHaveLength(0);
      expect(chimpsAll.nodes).toHaveLength(TOWERS.length + HEROES.length);
      expect(chimpsAll.edges.every((e) => e.chimpsLegal)).toBe(true);
      expect(
        chimpsAll.edges.every(
          (e) => !e.sourceId.startsWith('mk:') && !e.targetId.startsWith('mk:'),
        ),
      ).toBe(true);

      // applyPreset preserves chimpsMode and includeClassWideMkEdges
      const switched = applyPreset('heroes-towers', {
        ...DEFAULT_FILTER_STATE,
        chimpsMode: true,
        includeClassWideMkEdges: true,
      });
      expect(switched.chimpsMode).toBe(true);
      expect(switched.includeClassWideMkEdges).toBe(true);
    });

    it('synthesizes class-wide MK edges when includeClassWideMkEdges is enabled', () => {
      const synthetic = synthesizeClassWideMkEdges(false);
      expect(synthetic.length).toBeGreaterThan(50);
      expect(synthetic.every((e) => e.isClassWideMk === true)).toBe(true);
      expect(synthetic.every((e) => e.autoGenerated === true)).toBe(true);
      expect(synthetic.every((e) => e.chimpsLegal === false)).toBe(true);
      expect(synthesizeClassWideMkEdges(true)).toHaveLength(0);

      const withoutClassWide = filterGraph(DEFAULT_FILTER_STATE);
      const withClassWide = filterGraph({
        ...DEFAULT_FILTER_STATE,
        includeClassWideMkEdges: true,
      });

      expect(withClassWide.edges.length).toBe(
        withoutClassWide.edges.length + synthetic.length,
      );
      expect(withClassWide.edges.some((e) => e.isClassWideMk)).toBe(true);
    });

    it('isolates 1-hop and 2-hop ego neighborhoods around focusNodeId', () => {
      const oneHop = filterGraph({
        ...DEFAULT_FILTER_STATE,
        focusNodeId: 'hero:adora',
        hopDepth: 1,
      });
      const twoHop = filterGraph({
        ...DEFAULT_FILTER_STATE,
        focusNodeId: 'hero:adora',
        hopDepth: 2,
      });

      const oneHopIds = new Set(oneHop.nodes.map((n) => n.id));
      expect(oneHopIds.has('hero:adora')).toBe(true);
      expect(oneHopIds.has('mk:there-can-be-only-one')).toBe(true);
      expect(oneHopIds.has('tower:super-monkey')).toBe(true);
      expect(twoHop.nodes.length).toBeGreaterThan(oneHop.nodes.length);

      // Every 1-hop node is also in 2-hop
      const twoHopIds = new Set(twoHop.nodes.map((n) => n.id));
      for (const id of oneHopIds) {
        expect(twoHopIds.has(id)).toBe(true);
      }

      // Focusing an MK in CHIMPS mode returns empty
      const blockedFocus = filterGraph({
        ...DEFAULT_FILTER_STATE,
        chimpsMode: true,
        focusNodeId: 'mk:there-can-be-only-one',
        hopDepth: 1,
      });
      expect(blockedFocus.nodes).toHaveLength(0);
      expect(blockedFocus.edges).toHaveLength(0);
    });

    it('supports case-insensitive searchQuery across names, categories, and tags', () => {
      const searchAdora = filterGraph({
        ...DEFAULT_FILTER_STATE,
        searchQuery: 'adora',
      });
      expect(searchAdora.nodes.some((n) => n.id === 'hero:adora')).toBe(true);
      expect(searchAdora.nodes.length).toBeLessThan(20);
    });
  });

  describe('node synergy lookups & MK applicability', () => {
    it('resolves Adora synergies including Vengeful Adora MK and hides MKs in CHIMPS', () => {
      const adora = getNodeSynergies('hero:adora');
      expect(
        adora.allDirect.some(
          (e) =>
            e.sourceId === 'mk:there-can-be-only-one' ||
            e.targetId === 'mk:there-can-be-only-one',
        ),
      ).toBe(true);
      expect(adora.applicableClassAndGlobalMks.length).toBeGreaterThan(0);

      // No duplicates between direct edges and applicableClassAndGlobalMks
      const directMkIds = new Set(
        adora.allDirect.flatMap((e) =>
          [e.sourceId, e.targetId].filter((id) => id.startsWith('mk:')),
        ),
      );
      for (const mk of adora.applicableClassAndGlobalMks) {
        expect(directMkIds.has(mk.id)).toBe(false);
      }

      const adoraChimps = getNodeSynergies('hero:adora', { chimpsMode: true });
      expect(adoraChimps.allDirect.every((e) => e.chimpsLegal)).toBe(true);
      expect(adoraChimps.applicableClassAndGlobalMks).toHaveLength(0);
    });

    it('resolves synergies for Obyn Greenfoot, Silas, Dan D\'Monke, and There Can Be Only One', () => {
      const obyn = getNodeSynergies('hero:obyn-greenfoot');
      expect(obyn.allDirect.some((e) => e.targetId === 'tower:druid')).toBe(true);
      expect(obyn.allDirect.some((e) => e.targetId === 'tower:mermonkey')).toBe(true);

      const silas = getNodeSynergies('hero:silas');
      expect(silas.allDirect.some((e) => e.targetId === 'tower:ice-monkey')).toBe(true);
      expect(silas.allDirect.length).toBeGreaterThanOrEqual(5);

      const dan = getNodeSynergies('hero:dan-d-monke');
      expect(dan.allDirect.some((e) => e.targetId === 'tower:desperado')).toBe(true);
      expect(dan.allDirect.some((e) => e.targetId === 'tower:bomb-shooter')).toBe(true);

      const tcb = getNodeSynergies('mk:there-can-be-only-one');
      expect(tcb.allDirect.some((e) => e.targetId === 'hero:adora')).toBe(true);
      expect(tcb.allDirect.some((e) => e.targetId === 'tower:super-monkey')).toBe(true);
      expect(tcb.affectedEntities.some((n) => n.id === 'tower:super-monkey')).toBe(true);

      // Inverse lookup consistency for universal / all-heroes MKs
      const heroFavorsTargets = getAffectedEntitiesForMk('mk:hero-favors');
      expect(heroFavorsTargets).toHaveLength(18);
      expect(
        getApplicableMksForNode('hero:quincy').some((m) => m.id === 'mk:hero-favors'),
      ).toBe(true);
      expect(getApplicableMksForNode('hero:quincy', { chimpsMode: true })).toHaveLength(0);
    });
  });

  describe('analyzeSquad & getAutoRecommendedMkIds', () => {
    it('computes score, active edges, coverage, MK points, and recommendations', () => {
      const analysis = analyzeSquad({
        heroId: 'hero:adora',
        towerIds: [
          'tower:super-monkey',
          'tower:alchemist',
          'tower:monkey-village',
          'tower:super-monkey', // duplicate should be deduplicated
        ],
        enabledMkIds: [
          'mk:there-can-be-only-one',
          'mk:more-cash',
          'mk:empowered-heroes',
          'mk:hero-favors',
        ],
        chimpsMode: false,
      });

      expect(analysis.hero?.id).toBe('hero:adora');
      expect(analysis.towers).toHaveLength(3);
      expect(analysis.activeEdges.length).toBeGreaterThan(3);
      expect(
        analysis.activeEdges.some(
          (e) =>
            e.sourceId === 'mk:there-can-be-only-one' &&
            e.targetId === 'hero:adora',
        ),
      ).toBe(true);
      expect(analysis.synergyScore).toBeGreaterThan(30);
      expect(analysis.mkPointsUsed).toBeGreaterThanOrEqual(4);
      expect(analysis.coverage.camo).toBe(true);
      expect(analysis.coverage.lead).toBe(true);
      expect(analysis.coverage.buff).toBe(true);
      expect(analysis.coverage.economy).toBe(true); // from mk:more-cash
      expect(analysis.recommendedHeroes).toHaveLength(5);
      expect(analysis.recommendedTowers).toHaveLength(8);
      expect(analysis.recommendedMks).toHaveLength(12);
    });

    it('enforces max 6 towers and disables all MKs in CHIMPS mode', () => {
      const analysis = analyzeSquad({
        heroId: 'hero:obyn-greenfoot',
        towerIds: [
          'tower:druid',
          'tower:alchemist',
          'tower:monkey-village',
          'tower:ninja-monkey',
          'tower:wizard-monkey',
          'tower:super-monkey',
          'tower:ice-monkey', // 7th tower should be dropped
        ],
        enabledMkIds: ['mk:more-cash', 'mk:empowered-heroes', 'mk:mana-shield'],
        chimpsMode: true,
      });

      expect(analysis.towers).toHaveLength(6);
      expect(analysis.enabledMks).toHaveLength(0);
      expect(analysis.applicableActiveMks).toHaveLength(0);
      expect(analysis.mkPointsUsed).toBe(0);
      expect(analysis.recommendedMks).toHaveLength(0);
      expect(analysis.activeEdges.every((e) => e.chimpsLegal)).toBe(true);
    });

    it('recommends relevant MKs via getAutoRecommendedMkIds', () => {
      const recs = getAutoRecommendedMkIds('hero:adora', [
        'tower:super-monkey',
        'tower:dart-monkey',
      ]);
      expect(recs).toHaveLength(15);
      expect(new Set(recs).size).toBe(15);
      expect(recs).toContain('mk:there-can-be-only-one');
    });
  });

  describe('findShortestSynergyPath', () => {
    it('finds shortest path between connected entities and handles same-node queries', () => {
      const same = findShortestSynergyPath('hero:adora', 'hero:adora');
      expect(same).toEqual({ nodeIds: ['hero:adora'], edges: [] });

      const direct = findShortestSynergyPath('hero:adora', 'tower:super-monkey');
      expect(direct).not.toBeNull();
      expect(direct!.nodeIds).toEqual(['hero:adora', 'tower:super-monkey']);
      expect(direct!.edges).toHaveLength(1);

      const multiHop = findShortestSynergyPath('hero:quincy', 'hero:silas');
      expect(multiHop).not.toBeNull();
      expect(multiHop!.nodeIds[0]).toBe('hero:quincy');
      expect(multiHop!.nodeIds[multiHop!.nodeIds.length - 1]).toBe('hero:silas');
      expect(multiHop!.edges.length).toBe(multiHop!.nodeIds.length - 1);
    });

    it('blocks MK nodes and non-CHIMPS edges in CHIMPS mode', () => {
      const mkPathNormal = findShortestSynergyPath(
        'mk:there-can-be-only-one',
        'hero:adora',
      );
      expect(mkPathNormal).not.toBeNull();
      expect(mkPathNormal!.edges).toHaveLength(1);

      const mkPathChimps = findShortestSynergyPath(
        'mk:there-can-be-only-one',
        'hero:adora',
        { chimpsMode: true },
      );
      expect(mkPathChimps).toBeNull();

      // Path between two heroes in CHIMPS mode must only traverse CHIMPS-legal edges
      const heroPathChimps = findShortestSynergyPath(
        'hero:quincy',
        'hero:silas',
        { chimpsMode: true },
      );
      expect(heroPathChimps).not.toBeNull();
      expect(heroPathChimps!.edges.every((e) => e.chimpsLegal)).toBe(true);
      expect(
        heroPathChimps!.nodeIds.every((id) => !id.startsWith('mk:')),
      ).toBe(true);

      // MK/non-CHIMPS shortcut between Admiral Brickell and Benjamin is available normally
      // but blocked when CHIMPS mode disables non-CHIMPS/MK edges
      const brickellBenNormal = findShortestSynergyPath(
        'hero:admiral-brickell',
        'hero:benjamin',
      );
      expect(brickellBenNormal).not.toBeNull();
      expect(brickellBenNormal!.edges).toHaveLength(2);
      const brickellBenChimps = findShortestSynergyPath(
        'hero:admiral-brickell',
        'hero:benjamin',
        { chimpsMode: true },
      );
      expect(brickellBenChimps).toBeNull();

      // Unknown IDs return null
      expect(findShortestSynergyPath('hero:adora', 'tower:nonexistent')).toBeNull();
    });
  });

  describe('getEntityHubGraph', () => {
    it('centers on entity and includes strictly incident edges with zero neighbor-to-neighbor chords', () => {
      const hub = getEntityHubGraph('tower:dart-monkey');
      expect(hub).not.toBeNull();
      expect(hub!.centerNode.id).toBe('tower:dart-monkey');
      expect(hub!.nodes[0].id).toBe('tower:dart-monkey');
      expect(hub!.edges.length).toBeGreaterThan(0);

      for (const edge of hub!.edges) {
        expect(
          edge.sourceId === 'tower:dart-monkey' ||
            edge.targetId === 'tower:dart-monkey',
        ).toBe(true);
      }

      const nodeTypes = new Set(
        hub!.nodes.filter((n) => n.id !== 'tower:dart-monkey').map((n) => n.nodeType),
      );
      expect(nodeTypes.has('mk')).toBe(true);
      expect(nodeTypes.has('tower')).toBe(true);
      expect(hub!.directMkCount).toBeGreaterThan(0);
    });

    it('filters out MK nodes and non-CHIMPS edges in CHIMPS mode', () => {
      const hub = getEntityHubGraph('hero:adora', { chimpsMode: true });
      expect(hub).not.toBeNull();
      expect(hub!.directMkCount).toBe(0);
      expect(hub!.nodes.every((n) => n.nodeType !== 'mk')).toBe(true);
      expect(hub!.edges.every((e) => e.chimpsLegal)).toBe(true);
      expect(hub!.applicableClassAndGlobalMks).toHaveLength(0);
    });

    it('adds class-wide MK edges when includeClassWideMk is enabled', () => {
      const base = getEntityHubGraph('tower:dart-monkey', {
        includeClassWideMk: false,
      })!;
      const expanded = getEntityHubGraph('tower:dart-monkey', {
        includeClassWideMk: true,
      })!;
      expect(expanded.classWideMkCount).toBeGreaterThan(0);
      expect(expanded.edges.length).toBe(
        base.edges.length + expanded.classWideMkCount,
      );
      expect(
        expanded.edges.every(
          (e) =>
            e.sourceId === 'tower:dart-monkey' ||
            e.targetId === 'tower:dart-monkey',
        ),
      ).toBe(true);
    });
  });
});
