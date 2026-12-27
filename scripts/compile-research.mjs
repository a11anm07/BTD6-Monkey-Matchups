#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const RESEARCH_DIR = path.join(ROOT_DIR, 'research');
const OUTPUT_PATH = path.join(ROOT_DIR, 'src', 'data', 'generated.json');
const CATALOG_PATH = path.join(ROOT_DIR, 'src', 'data', 'generated-catalog.json');

const TOWER_CATEGORIES = ['Primary', 'Military', 'Magic', 'Support'];
const MK_TREES = ['Primary', 'Military', 'Magic', 'Support', 'Heroes', 'Powers'];

function readJson(filename) {
  const fullPath = path.join(RESEARCH_DIR, filename);
  return JSON.parse(fs.readFileSync(fullPath, 'utf8'));
}

function readOptionalJson(filename, fallback) {
  const fullPath = path.join(RESEARCH_DIR, filename);
  if (!fs.existsSync(fullPath)) {
    return fallback;
  }
  return JSON.parse(fs.readFileSync(fullPath, 'utf8'));
}

function normalizeUpgradeArray(rawList, towerId, pathName, errors) {
  if (!Array.isArray(rawList)) {
    if (rawList !== undefined) {
      errors.push(`Tower ${towerId} upgrades.${pathName} must be an array`);
    }
    return [];
  }
  const normalized = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') {
      errors.push(`Tower ${towerId} upgrades.${pathName} contains invalid entry`);
      continue;
    }
    const tier = Number(item.tier);
    const cost = Number(item.cost);
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    const description =
      typeof item.description === 'string' ? item.description.trim() : '';
    if (!Number.isInteger(tier) || tier < 1 || tier > 5) {
      errors.push(`Tower ${towerId} upgrades.${pathName} has invalid tier: ${item.tier}`);
      continue;
    }
    if (!name) {
      errors.push(`Tower ${towerId} upgrades.${pathName} tier ${tier} missing name`);
      continue;
    }
    if (!Number.isFinite(cost) || cost < 0) {
      errors.push(
        `Tower ${towerId} upgrades.${pathName} tier ${tier} has invalid cost: ${item.cost}`,
      );
      continue;
    }
    if (!description) {
      errors.push(
        `Tower ${towerId} upgrades.${pathName} tier ${tier} missing description`,
      );
      continue;
    }
    const entry = {
      tier,
      name,
      cost: Math.round(cost),
      description,
    };
    if (item.costs && typeof item.costs === 'object') {
      const costs = {};
      for (const key of ['easy', 'medium', 'hard', 'impoppable']) {
        if (item.costs[key] !== undefined && item.costs[key] !== null) {
          const val = Number(item.costs[key]);
          if (Number.isFinite(val) && val >= 0) {
            costs[key] = Math.round(val);
          }
        }
      }
      if (costs.medium !== undefined) {
        entry.costs = costs;
      }
    }
    normalized.push(entry);
  }
  return normalized.sort((a, b) => a.tier - b.tier);
}

function normalizeParagon(rawParagon, towerId, errors) {
  if (rawParagon === null || rawParagon === undefined) {
    return null;
  }
  if (typeof rawParagon !== 'object') {
    errors.push(`Tower ${towerId} upgrades.paragon must be an object or null`);
    return null;
  }
  const name = typeof rawParagon.name === 'string' ? rawParagon.name.trim() : '';
  const description =
    typeof rawParagon.description === 'string' ? rawParagon.description.trim() : '';
  if (!name) {
    errors.push(`Tower ${towerId} upgrades.paragon missing name`);
    return null;
  }
  if (!description) {
    errors.push(`Tower ${towerId} upgrades.paragon missing description`);
    return null;
  }
  const cost =
    rawParagon.cost === null || rawParagon.cost === undefined
      ? null
      : Number(rawParagon.cost);
  if (cost !== null && (!Number.isFinite(cost) || cost < 0)) {
    errors.push(`Tower ${towerId} upgrades.paragon has invalid cost: ${rawParagon.cost}`);
    return null;
  }
  const result = {
    name,
    cost: cost === null ? null : Math.round(cost),
    description,
  };
  if (rawParagon.costs && typeof rawParagon.costs === 'object') {
    const costs = {};
    for (const key of ['easy', 'medium', 'hard', 'impoppable']) {
      if (rawParagon.costs[key] !== undefined && rawParagon.costs[key] !== null) {
        const val = Number(rawParagon.costs[key]);
        if (Number.isFinite(val) && val >= 0) {
          costs[key] = Math.round(val);
        }
      }
    }
    if (costs.medium !== undefined) {
      result.costs = costs;
    }
  }
  return result;
}

function compareById(a, b) {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function pairKey(a, b) {
  return a < b ? `${a}||${b}` : `${b}||${a}`;
}

function main() {
  const rawTowers = readJson('towers.json');
  const rawHeroes = readJson('heroes.json');
  const rawMks = readJson('monkey-knowledge.json');
  const rawTowerSynergies = readJson('tower-synergies.json');
  const rawHeroSynergies = readJson('hero-synergies.json');
  const rawMkSynergies = readJson('mk-synergies.json');
  const rawImages = readOptionalJson('images.json', {});
  const rawTowerUpgrades = readOptionalJson('tower-upgrades.json', {});
  const rawHeroLevels = readOptionalJson('hero-levels.json', {});

  const towers = rawTowers
    .map((t) => ({
      ...t,
      nodeType: 'tower',
      imagePath: null,
      upgrades: { top: [], middle: [], bottom: [], paragon: null },
    }))
    .sort(compareById);
  const heroes = rawHeroes
    .map((h) => ({
      ...h,
      nodeType: 'hero',
      imagePath: null,
      levels: [],
    }))
    .sort(compareById);
  const monkeyKnowledge = rawMks.map((m) => ({ ...m, nodeType: 'mk' })).sort(compareById);

  const errors = [];

  // 1. Validate unique node IDs across all entity collections
  const nodeById = new Map();
  for (const node of [...towers, ...heroes, ...monkeyKnowledge]) {
    if (!node.id || typeof node.id !== 'string') {
      errors.push(`Node missing valid string id: ${JSON.stringify(node)}`);
      continue;
    }
    if (nodeById.has(node.id)) {
      errors.push(`Duplicate node ID detected: ${node.id}`);
      continue;
    }
    nodeById.set(node.id, node);
  }

  // 2. Validate MK references (prerequisites & affectedEntityIds)
  for (const mk of monkeyKnowledge) {
    if (!MK_TREES.includes(mk.tree)) {
      errors.push(`MK ${mk.id} has unknown tree "${mk.tree}"`);
    }
    for (const prereqId of mk.prerequisites ?? []) {
      if (!nodeById.has(prereqId)) {
        errors.push(`MK ${mk.id} has dangling prerequisite ID: ${prereqId}`);
      }
    }
    for (const entityId of mk.affectedEntityIds ?? []) {
      if (!nodeById.has(entityId)) {
        errors.push(`MK ${mk.id} has dangling affectedEntityId: ${entityId}`);
      }
    }
    for (const cat of mk.affectedCategories ?? []) {
      if (!MK_TREES.includes(cat)) {
        errors.push(`MK ${mk.id} has unknown affectedCategory "${cat}"`);
      }
    }
  }

  // Validate tower categories
  for (const tower of towers) {
    if (!TOWER_CATEGORIES.includes(tower.category)) {
      errors.push(`Tower ${tower.id} has unknown category "${tower.category}"`);
    }
  }

  // Validate and attach images.json
  for (const [entityId, imagePath] of Object.entries(rawImages)) {
    const node = nodeById.get(entityId);
    if (!node) {
      errors.push(`images.json has unknown entity ID: ${entityId}`);
      continue;
    }
    if (imagePath === null) {
      continue;
    }
    if (typeof imagePath !== 'string' || !imagePath.startsWith('/images/')) {
      errors.push(
        `images.json entry for ${entityId} must be null or start with /images/: ${imagePath}`,
      );
      continue;
    }
    const diskPath = path.join(ROOT_DIR, 'public', imagePath.slice(1));
    if (!fs.existsSync(diskPath)) {
      errors.push(`images.json file missing on disk for ${entityId}: ${diskPath}`);
      continue;
    }
    node.imagePath = imagePath;
  }

  // Validate and attach tower-upgrades.json
  for (const [towerId, rawPaths] of Object.entries(rawTowerUpgrades)) {
    const tower = nodeById.get(towerId);
    if (!tower || tower.nodeType !== 'tower') {
      errors.push(`tower-upgrades.json has invalid tower ID: ${towerId}`);
      continue;
    }
    if (!rawPaths || typeof rawPaths !== 'object') {
      errors.push(`tower-upgrades.json entry for ${towerId} must be an object`);
      continue;
    }
    tower.upgrades = {
      top: normalizeUpgradeArray(rawPaths.top, towerId, 'top', errors),
      middle: normalizeUpgradeArray(rawPaths.middle, towerId, 'middle', errors),
      bottom: normalizeUpgradeArray(rawPaths.bottom, towerId, 'bottom', errors),
      paragon: normalizeParagon(rawPaths.paragon, towerId, errors),
    };
  }

  // Validate and attach hero-levels.json
  for (const [heroId, rawLevels] of Object.entries(rawHeroLevels)) {
    const hero = nodeById.get(heroId);
    if (!hero || hero.nodeType !== 'hero') {
      errors.push(`hero-levels.json has invalid hero ID: ${heroId}`);
      continue;
    }
    if (!Array.isArray(rawLevels)) {
      errors.push(`hero-levels.json entry for ${heroId} must be an array`);
      continue;
    }
    const normalizedLevels = [];
    for (const item of rawLevels) {
      if (!item || typeof item !== 'object') {
        errors.push(`hero-levels.json entry for ${heroId} has invalid level item`);
        continue;
      }
      const level = Number(item.level);
      const description =
        typeof item.description === 'string' ? item.description.trim() : '';
      if (!Number.isInteger(level) || level < 1 || level > 20) {
        errors.push(`Hero ${heroId} has invalid level number: ${item.level}`);
        continue;
      }
      if (!description) {
        errors.push(`Hero ${heroId} level ${level} missing description`);
        continue;
      }
      normalizedLevels.push({ level, description });
    }
    hero.levels = normalizedLevels.sort((a, b) => a.level - b.level);
  }

  // 3. Validate and normalize curated synergies
  const rawCurated = [...rawTowerSynergies, ...rawHeroSynergies, ...rawMkSynergies];
  const edgeIds = new Set();
  const existingPairs = new Set();
  const curatedSynergies = [];

  for (const edge of rawCurated) {
    if (!edge.id || typeof edge.id !== 'string') {
      errors.push(`Synergy edge missing valid string id: ${JSON.stringify(edge)}`);
      continue;
    }
    if (edgeIds.has(edge.id)) {
      errors.push(`Duplicate synergy edge ID detected: ${edge.id}`);
      continue;
    }
    edgeIds.add(edge.id);

    if (!nodeById.has(edge.sourceId)) {
      errors.push(`Synergy ${edge.id} has dangling sourceId: ${edge.sourceId}`);
    }
    if (!nodeById.has(edge.targetId)) {
      errors.push(`Synergy ${edge.id} has dangling targetId: ${edge.targetId}`);
    }

    const involvesMk =
      typeof edge.sourceId === 'string' &&
      typeof edge.targetId === 'string' &&
      (edge.sourceId.startsWith('mk:') || edge.targetId.startsWith('mk:'));

    const normalizedEdge = {
      ...edge,
      chimpsLegal: involvesMk ? false : Boolean(edge.chimpsLegal),
    };

    curatedSynergies.push(normalizedEdge);
    existingPairs.add(pairKey(edge.sourceId, edge.targetId));
  }

  if (errors.length > 0) {
    console.error(`Research compilation failed with ${errors.length} error(s):`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  // 4. Synthesize deterministic direct edges for specific-tower & specific-hero MKs
  const autoGeneratedEdges = [];
  for (const mk of monkeyKnowledge) {
    if (mk.scope !== 'specific-tower' && mk.scope !== 'specific-hero') {
      continue;
    }
    for (const entityId of mk.affectedEntityIds) {
      const key = pairKey(mk.id, entityId);
      if (existingPairs.has(key)) {
        continue;
      }
      const target = nodeById.get(entityId);
      const id = `syn:auto__${mk.id.slice(3)}__${entityId.replace(':', '-')}`;
      if (edgeIds.has(id)) {
        console.error(`Duplicate auto-generated edge ID collision: ${id}`);
        process.exit(1);
      }
      edgeIds.add(id);
      existingPairs.add(key);

      autoGeneratedEdges.push({
        id,
        sourceId: mk.id,
        targetId: entityId,
        direction: 'source-buffs-target',
        kind: 'mk-upgrade',
        strength: 'B',
        title: mk.name,
        mechanism: mk.description,
        sourceDetail: `${mk.name} (${mk.tree} MK)`,
        targetDetail: target.name,
        chimpsLegal: false,
        tags: Array.from(new Set([...mk.tags, 'direct-mk'])),
        autoGenerated: true,
      });
    }
  }

  const synergies = [...curatedSynergies, ...autoGeneratedEdges].sort(compareById);

  // 5. Build deterministic metadata counts
  const mkTrees = Object.fromEntries(MK_TREES.map((tree) => [tree, 0]));
  for (const mk of monkeyKnowledge) {
    mkTrees[mk.tree] += 1;
  }

  const towerCategories = Object.fromEntries(TOWER_CATEGORIES.map((cat) => [cat, 0]));
  for (const tower of towers) {
    towerCategories[tower.category] += 1;
  }

  const dataset = {
    meta: {
      gameVersion: '58.1',
      towerCount: towers.length,
      heroCount: heroes.length,
      mkCount: monkeyKnowledge.length,
      curatedSynergyCount: curatedSynergies.length,
      autoGeneratedMkEdgeCount: autoGeneratedEdges.length,
      totalSynergyCount: synergies.length,
      mkTrees,
      towerCategories,
    },
    towers,
    heroes,
    monkeyKnowledge,
    synergies,
  };

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(dataset, null, 2)}\n`, 'utf8');

  const counts = new Map([...towers, ...heroes].map(({ id }) => [
    id, { synergyCount: 0, chimpsSynergyCount: 0 },
  ]));
  for (const edge of synergies) {
    // CHIMPS legality has already been normalized, and self-synergies count once.
    for (const id of new Set([edge.sourceId, edge.targetId])) {
      const count = counts.get(id);
      if (!count) continue;
      count.synergyCount += 1;
      if (edge.chimpsLegal) count.chimpsSynergyCount += 1;
    }
  }
  const catalog = {
    gameVersion: dataset.meta.gameVersion,
    towers: towers.map(({ upgrades, keyPaths, ...tower }) => ({
      ...tower, ...counts.get(tower.id),
    })),
    heroes: heroes.map(({ levels, synergyHighlights, ...hero }) => ({
      ...hero, ...counts.get(hero.id),
    })),
  };
  fs.writeFileSync(CATALOG_PATH, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');

  console.log(
    `Compiled BTD6 v${dataset.meta.gameVersion} dataset -> ${path.relative(ROOT_DIR, OUTPUT_PATH)} ` +
      `(${towers.length} towers, ${heroes.length} heroes, ${monkeyKnowledge.length} MKs, ` +
      `${curatedSynergies.length} curated + ${autoGeneratedEdges.length} auto MK = ${synergies.length} synergies)`,
  );
}

main();
