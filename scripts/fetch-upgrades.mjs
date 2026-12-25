import { readFile, writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const API_BASE = "https://www.bloonswiki.com/api.php";
const USER_AGENT =
  "btd6Map-research/1.0 (https://github.com/local/btd6Map; upgrade-scraper)";

const NAMED_ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  mdash: "—",
  ndash: "–",
  minus: "−",
  hellip: "…",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  times: "×",
  plusmn: "±",
  deg: "°",
  frac12: "½",
  frac14: "¼",
  frac34: "¾",
  aacute: "á",
  eacute: "é",
  iacute: "í",
  oacute: "ó",
  uacute: "ú",
  agrave: "à",
  egrave: "è",
  ccedil: "ç",
  ntilde: "ñ",
  auml: "ä",
  ouml: "ö",
  uuml: "ü",
  ecirc: "ê",
  ocirc: "ô",
  ucirc: "û",
  acirc: "â",
  icirc: "î",
  copy: "©",
  reg: "®",
  trade: "™",
  bull: "•",
  middot: "·",
  prime: "′",
  Prime: "″",
  thinsp: " ",
  ensp: " ",
  emsp: " ",
  zwj: "",
  zwnj: "",
};

function decodeEntities(str) {
  return str
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCodePoint(parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_, dec) =>
      String.fromCodePoint(parseInt(dec, 10))
    )
    .replace(/&([a-zA-Z0-9]+);/g, (match, name) =>
      Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, name)
        ? NAMED_ENTITIES[name]
        : match
    );
}

function stripTagsAndClean(html) {
  let s = html;
  s = s.replace(/<!--[\s\S]*?-->/g, "");
  s = s.replace(/<style[\s\S]*?<\/style>/gi, "");
  s = s.replace(/<script[\s\S]*?<\/script>/gi, "");
  s = s.replace(/<sup[^>]*class="[^"]*reference[^"]*"[^>]*>[\s\S]*?<\/sup>/gi, "");
  s = s.replace(/<br\s*\/?>/gi, " ");
  s = s.replace(/<\/(?:p|div|li|tr)>/gi, " ");
  s = s.replace(/<[^>]+>/g, "");
  s = decodeEntities(s);
  s = s.replace(/\s+/g, " ").trim();
  return s;
}

function extractTitleFromUrl(wikiUrl) {
  const url = new URL(wikiUrl);
  const path = url.pathname.replace(/^\/+/, "");
  return decodeURIComponent(path);
}

async function fetchJson(params, retries = 3) {
  const qs = new URLSearchParams({ ...params, format: "json" }).toString();
  const url = `${API_BASE}?${qs}`;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "application/json",
        },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} for ${url}`);
      }
      const data = await res.json();
      if (data.error) {
        throw new Error(`API error for ${url}: ${data.error.info}`);
      }
      return data;
    } catch (err) {
      if (attempt === retries) throw err;
      await sleep(500 * attempt);
    }
  }
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function getSections(title) {
  const data = await fetchJson({
    action: "parse",
    page: title,
    prop: "sections",
  });
  return data.parse?.sections ?? [];
}

async function getSectionHtml(title, sectionIndex) {
  const data = await fetchJson({
    action: "parse",
    page: title,
    prop: "text",
    section: String(sectionIndex),
  });
  return data.parse?.text?.["*"] ?? "";
}

/**
 * Find matching closing tag for an opening tag starting at `startIdx`.
 * Returns { openEnd, closeStart, closeEnd } or null.
 */
function findBalancedElement(html, tagName, startIdx) {
  const openTagEnd = html.indexOf(">", startIdx);
  if (openTagEnd === -1) return null;
  if (html[openTagEnd - 1] === "/") {
    return { openEnd: openTagEnd + 1, closeStart: openTagEnd + 1, closeEnd: openTagEnd + 1 };
  }
  const regex = new RegExp(`<\\/?${tagName}\\b[^>]*>`, "gi");
  regex.lastIndex = openTagEnd + 1;
  let depth = 1;
  let m;
  while ((m = regex.exec(html)) !== null) {
    const tag = m[0];
    if (tag.startsWith("</")) {
      depth--;
      if (depth === 0) {
        return {
          openEnd: openTagEnd + 1,
          closeStart: m.index,
          closeEnd: m.index + tag.length,
        };
      }
    } else if (!tag.endsWith("/>")) {
      depth++;
    }
  }
  return null;
}

/**
 * Find all elements matching a class token inside `html`.
 */
function extractElementsByClass(html, tagName, className) {
  const results = [];
  const openRegex = new RegExp(`<${tagName}\\b[^>]*\\bclass="[^"]*\\b${className}\\b[^"]*"[^>]*>`, "gi");
  let m;
  while ((m = openRegex.exec(html)) !== null) {
    const bounds = findBalancedElement(html, tagName, m.index);
    if (!bounds) continue;
    results.push({
      start: m.index,
      end: bounds.closeEnd,
      innerHtml: html.slice(bounds.openEnd, bounds.closeStart),
      outerHtml: html.slice(m.index, bounds.closeEnd),
    });
    openRegex.lastIndex = bounds.closeEnd;
  }
  return results;
}

function parsePrices(htmlBlock) {
  const costs = {};
  const cleaned = decodeEntities(htmlBlock.replace(/<[^>]+>/g, " "));
  const patterns = [
    ["easy", /\$\s*([\d,]+)\s*(?:—|–|-)\s*Easy\b/i],
    ["medium", /\$\s*([\d,]+)\s*(?:—|–|-)\s*Medium\b/i],
    ["hard", /\$\s*([\d,]+)\s*(?:—|–|-)\s*Hard\b/i],
    ["impoppable", /\$\s*([\d,]+)\s*(?:—|–|-)\s*Impoppable\b/i],
  ];
  for (const [key, re] of patterns) {
    const m = cleaned.match(re);
    if (m) {
      costs[key] = parseInt(m[1].replace(/,/g, ""), 10);
    }
  }
  if (Object.keys(costs).length === 0) {
    // Handle difficulty-independent pricing (e.g. Monkeyopolis: "$5,000*" per farm)
    const priceDivMatch = htmlBlock.match(
      /<div[^>]*style="[^"]*column-width[^"]*"[^>]*>([\s\S]*?)<\/div>/i
    );
    if (priceDivMatch) {
      const flatText = stripTagsAndClean(priceDivMatch[1]);
      const flatMatch = flatText.match(/^\$\s*([\d,]+)\s*\*?\s*$/);
      if (flatMatch) {
        const val = parseInt(flatMatch[1].replace(/,/g, ""), 10);
        costs.easy = val;
        costs.medium = val;
        costs.hard = val;
        costs.impoppable = val;
        costs._flatPerFarmNote = flatText;
      }
    }
  }
  return costs;
}

function parseUrWrapper(wrapperInner, isParagon, contextLabel, warnings) {
  const headEls = extractElementsByClass(wrapperInner, "div", "ur-head");
  if (headEls.length === 0) {
    warnings.push(`${contextLabel}: missing .ur-head`);
    return null;
  }
  let headHtml = headEls[0].innerHtml;
  // Remove right-floated XP block
  headHtml = headHtml.replace(
    /<div[^>]*style="[^"]*float\s*:\s*right[^"]*"[^>]*>[\s\S]*?<\/div>/gi,
    ""
  );
  const headText = stripTagsAndClean(headHtml);

  let tier = null;
  let name = headText;
  if (!isParagon) {
    const tm = headText.match(/^(.*?)\s*(?:—|–|-)\s*Tier\s+(\d+)\s*$/i);
    if (tm) {
      name = tm[1].trim();
      tier = parseInt(tm[2], 10);
    } else {
      warnings.push(`${contextLabel}: unexpected .ur-head format: "${headText}"`);
    }
  } else {
    name = headText.replace(/\s*(?:—|–|-)\s*Paragon\s*$/i, "").trim();
  }

  const dataEls = extractElementsByClass(wrapperInner, "div", "ur-upgrade-data");
  if (dataEls.length === 0) {
    warnings.push(`${contextLabel} (${name}): missing .ur-upgrade-data`);
    return null;
  }
  const dataHtml = dataEls[0].innerHtml;

  // Extract prices from anywhere inside .ur-upgrade-data
  const costs = parsePrices(dataHtml);
  const flatNote = costs._flatPerFarmNote ?? null;
  delete costs._flatPerFarmNote;
  if (flatNote) {
    warnings.push(
      `${contextLabel} (${name}): flat difficulty-independent price "${flatNote}" applied to all difficulties`
    );
  }

  // Extract description: remove icon wrapper span and price divs
  let descHtml = dataHtml;
  // If .flex-left-icon-wrapper exists, take its inner content after the icon span
  const iconWrapEls = extractElementsByClass(dataHtml, "div", "flex-left-icon-wrapper");
  if (iconWrapEls.length > 0) {
    descHtml = iconWrapEls[0].innerHtml;
  }
  // Remove leading icon span/img (mw:File)
  descHtml = descHtml.replace(/<span[^>]*typeof="mw:File"[^>]*>[\s\S]*?<\/span>/gi, "");
  descHtml = descHtml.replace(/<img[^>]*>/gi, "");

  // Remove column-width price div(s) carefully using balanced element removal
  const priceDivRegex = /<div[^>]*style="[^"]*column-width[^"]*"[^>]*>/gi;
  let pm;
  while ((pm = priceDivRegex.exec(descHtml)) !== null) {
    const b = findBalancedElement(descHtml, "div", pm.index);
    if (b) {
      descHtml = descHtml.slice(0, pm.index) + descHtml.slice(b.closeEnd);
      priceDivRegex.lastIndex = pm.index;
    }
  }

  let description = stripTagsAndClean(descHtml);
  // Fallback strip any leftover price lines like "$120 — Easy $140 — Medium ..."
  description = description
    .replace(/\$\s*[\d,]+\s*(?:—|–|-)\s*(?:Easy|Medium|Hard|Impoppable)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  if (Object.keys(costs).length === 0) {
    warnings.push(`${contextLabel} (${name}): no difficulty costs found`);
  } else if (costs.medium == null) {
    warnings.push(`${contextLabel} (${name}): missing Medium cost (found: ${JSON.stringify(costs)})`);
  } else if (Object.keys(costs).length < 4) {
    warnings.push(`${contextLabel} (${name}): partial costs (${Object.keys(costs).join(",")})`);
  }

  if (!description) {
    warnings.push(`${contextLabel} (${name}): empty description`);
  }

  if (isParagon) {
    const result = {
      name,
      cost: costs.medium ?? null,
    };
    if (Object.keys(costs).length > 0) {
      result.costs = costs;
    }
    result.description = description;
    return result;
  }

  const result = {
    tier,
    name,
    cost: costs.medium ?? null,
    costs,
    description,
  };
  return result;
}

function splitUpgradeSections(html) {
  const markers = [
    { key: "top", re: /<h[234][^>]*\bid="Path_1"[^>]*>[\s\S]*?<\/h[234]>/i },
    { key: "middle", re: /<h[234][^>]*\bid="Path_2"[^>]*>[\s\S]*?<\/h[234]>/i },
    { key: "bottom", re: /<h[234][^>]*\bid="Path_3"[^>]*>[\s\S]*?<\/h[234]>/i },
    { key: "paragon", re: /<h[234][^>]*\bid="Paragon"[^>]*>[\s\S]*?<\/h[234]>/i },
  ];
  const found = [];
  for (const mk of markers) {
    const m = html.match(mk.re);
    if (m) {
      found.push({ key: mk.key, start: m.index, contentStart: m.index + m[0].length });
    }
  }
  found.sort((a, b) => a.start - b.start);
  const slices = {};
  for (let i = 0; i < found.length; i++) {
    const end = i + 1 < found.length ? found[i + 1].start : html.length;
    slices[found[i].key] = html.slice(found[i].contentStart, end);
  }
  return slices;
}

/**
 * Parse an HTML table into a 2D array resolving rowspan and colspan.
 * Each cell entry is { tag: "th"|"td", html, text, colspan, rowspan }.
 */
function parseHtmlTable(tableHtml) {
  const rows = [];
  const rowRegex = /<tr\b[^>]*>/gi;
  let rm;
  while ((rm = rowRegex.exec(tableHtml)) !== null) {
    const bounds = findBalancedElement(tableHtml, "tr", rm.index);
    if (!bounds) continue;
    const rowInner = tableHtml.slice(bounds.openEnd, bounds.closeStart);
    rows.push(rowInner);
    rowRegex.lastIndex = bounds.closeEnd;
  }

  const grid = [];
  for (let r = 0; r < rows.length; r++) {
    if (!grid[r]) grid[r] = [];
    const rowHtml = rows[r];
    let col = 0;
    const cellRegex = /<(th|td)\b([^>]*)>/gi;
    let cm;
    while ((cm = cellRegex.exec(rowHtml)) !== null) {
      while (grid[r][col] !== undefined) col++;
      const tag = cm[1].toLowerCase();
      const attrs = cm[2];
      const bounds = findBalancedElement(rowHtml, tag, cm.index);
      if (!bounds) continue;
      const innerHtml = rowHtml.slice(bounds.openEnd, bounds.closeStart);
      const colspanMatch = attrs.match(/\bcolspan\s*=\s*["']?(\d+)/i);
      const rowspanMatch = attrs.match(/\browspan\s*=\s*["']?(\d+)/i);
      const colspan = colspanMatch ? parseInt(colspanMatch[1], 10) : 1;
      const rowspan = rowspanMatch ? parseInt(rowspanMatch[1], 10) : 1;
      const cell = {
        tag,
        html: innerHtml,
        text: stripTagsAndClean(innerHtml),
        colspan,
        rowspan,
        originRow: r,
        originCol: col,
      };
      for (let dr = 0; dr < rowspan; dr++) {
        if (!grid[r + dr]) grid[r + dr] = [];
        for (let dc = 0; dc < colspan; dc++) {
          grid[r + dr][col + dc] = cell;
        }
      }
      col += colspan;
      cellRegex.lastIndex = bounds.closeEnd;
    }
  }
  return grid;
}

function parseHeroLevels(html, hero, warnings) {
  // Cut before XP_requirements heading if present
  const xpIdx = html.search(/<h[234][^>]*\bid="XP_requirements"/i);
  const scopedHtml = xpIdx !== -1 ? html.slice(0, xpIdx) : html;

  const tables = extractElementsByClass(scopedHtml, "table", "wikitable");
  if (tables.length === 0) {
    warnings.push(`${hero.id}: no wikitable found in Levels section`);
    return null;
  }

  const grid = parseHtmlTable(tables[0].outerHtml);
  if (grid.length < 2) {
    warnings.push(`${hero.id}: levels table too short (${grid.length} rows)`);
    return null;
  }

  // Detect header rows (rows whose first cell is non-numeric and/or all th)
  let dataStartRow = 0;
  while (dataStartRow < grid.length) {
    const firstCell = grid[dataStartRow]?.[0];
    if (firstCell && /^\d+$/.test(firstCell.text)) {
      break;
    }
    dataStartRow++;
  }

  if (dataStartRow === 0 || dataStartRow >= grid.length) {
    warnings.push(`${hero.id}: could not locate level data rows (dataStartRow=${dataStartRow})`);
    return null;
  }

  const numCols = Math.max(...grid.slice(0, dataStartRow).map((r) => r.length));
  // Build column labels for description columns (cols 1..numCols-1)
  const colLabels = [];
  for (let c = 1; c < numCols; c++) {
    const leaf = grid[dataStartRow - 1]?.[c];
    colLabels.push(leaf ? leaf.text : `Column ${c}`);
  }

  if (numCols > 2) {
    warnings.push(
      `${hero.id}: multi-column level table detected (${numCols} cols: ${colLabels.join(" | ")})`
    );
  }

  const levels = [];
  const seenLevels = new Set();
  for (let r = dataStartRow; r < grid.length; r++) {
    const row = grid[r];
    if (!row || !row[0]) continue;
    const lvlMatch = row[0].text.match(/^(\d+)$/);
    if (!lvlMatch) continue;
    const level = parseInt(lvlMatch[1], 10);
    if (seenLevels.has(level)) continue;
    seenLevels.add(level);

    let description = "";
    if (numCols === 2) {
      description = row[1]?.text ?? "";
    } else {
      // Multi-column table (e.g., dual-form hero like Dan D'Monke)
      const uniqueCells = [];
      const seenOrigin = new Set();
      for (let c = 1; c < numCols; c++) {
        const cell = row[c];
        if (!cell) continue;
        const key = `${cell.originRow}:${cell.originCol}`;
        if (seenOrigin.has(key)) continue;
        seenOrigin.add(key);
        uniqueCells.push({ col: c, cell });
      }
      if (uniqueCells.length === 1 && uniqueCells[0].cell.colspan >= numCols - 1) {
        description = uniqueCells[0].cell.text;
      } else {
        const parts = uniqueCells
          .filter(({ cell }) => cell.text)
          .map(({ col, cell }) => {
            const label = colLabels[col - 1] || `Form ${col}`;
            return `${label}: ${cell.text}`;
          });
        description = parts.join(" | ");
      }
    }

    if (!description) {
      warnings.push(`${hero.id} Lv.${level}: empty description`);
    }
    levels.push({ level, description });
  }

  levels.sort((a, b) => a.level - b.level);
  return levels;
}

async function scrapeTower(tower, warnings) {
  const title = extractTitleFromUrl(tower.wikiUrl);
  const sections = await getSections(title);
  const upgSection = sections.find(
    (s) =>
      s.anchor === "Upgrades" ||
      stripTagsAndClean(s.line).toLowerCase() === "upgrades"
  );
  if (!upgSection) {
    warnings.push(`${tower.id}: Upgrades section not found on ${title}`);
    return null;
  }

  const html = await getSectionHtml(title, upgSection.index);
  const slices = splitUpgradeSections(html);

  const entry = { top: [], middle: [], bottom: [], paragon: null };
  for (const pathKey of ["top", "middle", "bottom"]) {
    const slice = slices[pathKey];
    if (!slice) {
      warnings.push(`${tower.id}: missing ${pathKey} path heading`);
      continue;
    }
    const wrappers = extractElementsByClass(slice, "div", "ur-wrapper");
    if (wrappers.length !== 5) {
      warnings.push(
        `${tower.id} ${pathKey}: expected 5 .ur-wrapper blocks, found ${wrappers.length}`
      );
    }
    for (let i = 0; i < wrappers.length; i++) {
      const parsed = parseUrWrapper(
        wrappers[i].innerHtml,
        false,
        `${tower.id} ${pathKey}#${i + 1}`,
        warnings
      );
      if (parsed) {
        if (parsed.tier == null) parsed.tier = i + 1;
        entry[pathKey].push(parsed);
      }
    }
    entry[pathKey].sort((a, b) => a.tier - b.tier);
  }

  if (slices.paragon) {
    const wrappers = extractElementsByClass(slices.paragon, "div", "ur-wrapper");
    if (wrappers.length === 0) {
      warnings.push(`${tower.id} paragon: #Paragon heading found but no .ur-wrapper`);
    } else {
      entry.paragon = parseUrWrapper(
        wrappers[0].innerHtml,
        true,
        `${tower.id} paragon`,
        warnings
      );
    }
  } else if (tower.paragonName) {
    warnings.push(
      `${tower.id}: tower.paragonName is "${tower.paragonName}" but no #Paragon section found`
    );
  }

  return entry;
}

async function scrapeHero(hero, warnings) {
  const title = extractTitleFromUrl(hero.wikiUrl);
  const sections = await getSections(title);
  const lvlSection = sections.find(
    (s) =>
      s.anchor === "Levels" ||
      stripTagsAndClean(s.line).toLowerCase() === "levels"
  );
  if (!lvlSection) {
    warnings.push(`${hero.id}: Levels section not found on ${title}`);
    return null;
  }

  const html = await getSectionHtml(title, lvlSection.index);
  return parseHeroLevels(html, hero, warnings);
}

async function runPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (true) {
      const i = idx++;
      if (i >= items.length) return;
      results[i] = await fn(items[i], i);
      await sleep(100);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return results;
}

function sortObjectKeys(obj) {
  const out = {};
  for (const k of Object.keys(obj).sort()) {
    out[k] = obj[k];
  }
  return out;
}

async function main() {
  const towers = JSON.parse(
    await readFile(resolve(ROOT, "research/towers.json"), "utf8")
  );
  const heroes = JSON.parse(
    await readFile(resolve(ROOT, "research/heroes.json"), "utf8")
  );

  const warnings = [];

  console.log(`Scraping ${towers.length} towers...`);
  const towerResults = await runPool(towers, 3, async (tower) => {
    const data = await scrapeTower(tower, warnings);
    return { id: tower.id, data };
  });

  const towerUpgrades = {};
  for (const { id, data } of towerResults) {
    towerUpgrades[id] = data;
  }

  console.log(`Scraping ${heroes.length} heroes...`);
  const heroResults = await runPool(heroes, 3, async (hero) => {
    const data = await scrapeHero(hero, warnings);
    return { id: hero.id, data };
  });

  const heroLevels = {};
  for (const { id, data } of heroResults) {
    heroLevels[id] = data;
  }

  const sortedTowers = sortObjectKeys(towerUpgrades);
  const sortedHeroes = sortObjectKeys(heroLevels);

  await writeFile(
    resolve(ROOT, "research/tower-upgrades.json"),
    JSON.stringify(sortedTowers, null, 2) + "\n",
    "utf8"
  );
  await writeFile(
    resolve(ROOT, "research/hero-levels.json"),
    JSON.stringify(sortedHeroes, null, 2) + "\n",
    "utf8"
  );

  console.log(`\nWrote research/tower-upgrades.json (${Object.keys(sortedTowers).length} towers)`);
  console.log(`Wrote research/hero-levels.json (${Object.keys(sortedHeroes).length} heroes)`);

  if (warnings.length > 0) {
    console.log(`\nWarnings (${warnings.length}):`);
    for (const w of warnings) {
      console.log(`  - ${w}`);
    }
  } else {
    console.log("\nNo warnings.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
