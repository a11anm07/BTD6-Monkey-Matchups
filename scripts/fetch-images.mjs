import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const RESEARCH_DIR = path.join(ROOT, 'research');
const PUBLIC_DIR = path.join(ROOT, 'public');
const HEROES_OUT_DIR = path.join(PUBLIC_DIR, 'images', 'heroes');
const TOWERS_OUT_DIR = path.join(PUBLIC_DIR, 'images', 'towers');
const IMAGES_JSON_PATH = path.join(RESEARCH_DIR, 'images.json');

const API_BASE = 'https://www.bloonswiki.com/api.php';
const USER_AGENT = 'btd6Map-image-fetcher/1.0 (https://github.com/local/btd6Map)';
const BATCH_SIZE = 15;
const MIN_BYTES = 1024;
const REQUEST_DELAY_MS = 150;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function detectImageFormat(buf) {
  if (!buf || buf.length < 12) return null;
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return 'png';
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpg';
  }
  // WebP: RIFF....WEBP
  if (
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function extractWikiTitle(wikiUrl) {
  const prefix = 'https://www.bloonswiki.com/';
  if (!wikiUrl || !wikiUrl.startsWith(prefix)) {
    throw new Error(`Unexpected wikiUrl: ${wikiUrl}`);
  }
  const raw = wikiUrl.slice(prefix.length).split('#')[0].split('?')[0];
  return decodeURIComponent(raw);
}

function parseEntityId(id) {
  const colonIdx = id.indexOf(':');
  if (colonIdx === -1) throw new Error(`Invalid entity id: ${id}`);
  return {
    type: id.slice(0, colonIdx),
    slug: id.slice(colonIdx + 1),
  };
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.json();
}

function buildTitleLookup(queryData, originalTitles) {
  const normMap = new Map();
  for (const item of queryData.normalized || []) {
    normMap.set(item.from, item.to);
  }
  const redirMap = new Map();
  for (const item of queryData.redirects || []) {
    redirMap.set(item.from, item.to);
  }
  const pagesByTitle = new Map();
  for (const page of Object.values(queryData.pages || {})) {
    pagesByTitle.set(page.title, page);
  }

  const resolved = new Map();
  for (const orig of originalTitles) {
    let cur = orig;
    const seen = new Set();
    while (!seen.has(cur)) {
      seen.add(cur);
      if (normMap.has(cur)) {
        cur = normMap.get(cur);
        continue;
      }
      if (redirMap.has(cur)) {
        cur = redirMap.get(cur);
        continue;
      }
      break;
    }
    resolved.set(orig, pagesByTitle.get(cur) || null);
  }
  return resolved;
}

async function fetchPageImagesBatch(titles) {
  const params = new URLSearchParams({
    action: 'query',
    titles: titles.join('|'),
    prop: 'pageimages',
    pithumbsize: '512',
    format: 'json',
    redirects: '1',
  });
  const data = await fetchJson(`${API_BASE}?${params.toString()}`);
  return buildTitleLookup(data.query || {}, titles);
}

function scoreFallbackImage(fileTitle, entityName, type) {
  const lower = fileTitle.toLowerCase();
  // Exclude icons, badges, UI, audio, svg, etc.
  if (
    /\.(svg|ogg|mp3|wav|gif)$/.test(lower) ||
    /icon|button|badge|logo|banner|cursor|medal|sticker|avatar|pet|trophy|emoji|emote/.test(lower)
  ) {
    return -1000;
  }
  if (!/\.(png|jpe?g|webp)$/.test(lower)) {
    return -1000;
  }

  const compactName = entityName.toLowerCase().replace(/[^a-z0-9]/g, '');
  const compactFile = fileTitle.toLowerCase().replace(/[^a-z0-9]/g, '');

  let score = 0;
  if (type === 'tower' && /btd6[ _]000-/.test(lower)) score += 100;
  if (type === 'hero' && /btd6[ _].*portrait/.test(lower)) score += 100;
  if (/portrait/.test(lower)) score += 50;
  if (/^file:btd6[ _]/.test(lower)) score += 25;
  if (compactFile.includes(compactName)) score += 30;
  if (/skin|lvl|level|ability|projectile|upgrade|001|002|010|020|100|200/.test(lower)) score -= 40;
  if (/000/.test(lower)) score += 20;
  return score;
}

async function fetchFallbackImageUrl(title, entityName, type) {
  const params = new URLSearchParams({
    action: 'query',
    titles: title,
    prop: 'images',
    imlimit: '50',
    format: 'json',
    redirects: '1',
  });
  const data = await fetchJson(`${API_BASE}?${params.toString()}`);
  const lookup = buildTitleLookup(data.query || {}, [title]);
  const page = lookup.get(title);
  const images = page?.images || [];
  if (images.length === 0) return { url: null, reason: 'no images listed on wiki page' };

  const ranked = images
    .map((img) => ({
      title: img.title,
      score: scoreFallbackImage(img.title, entityName, type),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  if (ranked.length === 0) {
    return { url: null, reason: 'no suitable portrait candidate in prop=images' };
  }

  const chosen = ranked[0].title;
  await sleep(REQUEST_DELAY_MS);
  const infoParams = new URLSearchParams({
    action: 'query',
    titles: chosen,
    prop: 'imageinfo',
    iiprop: 'url',
    iiurlwidth: '512',
    format: 'json',
  });
  const infoData = await fetchJson(`${API_BASE}?${infoParams.toString()}`);
  const pages = Object.values(infoData.query?.pages || {});
  const info = pages[0]?.imageinfo?.[0];
  const url = info?.thumburl || info?.url || null;
  if (!url) return { url: null, reason: `imageinfo returned no URL for ${chosen}` };
  return { url, fileTitle: chosen };
}

async function downloadAndValidate(url, destDir, slug) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'image/png,image/webp,image/jpeg,image/*;q=0.8',
    },
  });
  if (!res.ok) {
    return { ok: false, reason: `HTTP ${res.status} downloading ${url}` };
  }
  const arrayBuf = await res.arrayBuffer();
  const buf = Buffer.from(arrayBuf);
  if (buf.length <= MIN_BYTES) {
    return { ok: false, reason: `file too small (${buf.length} bytes) from ${url}` };
  }
  const ext = detectImageFormat(buf);
  if (!ext) {
    const preview = buf.subarray(0, 32).toString('hex');
    return { ok: false, reason: `invalid image magic bytes (${preview}) from ${url}` };
  }

  // Remove any previous file for this slug with a different extension
  for (const oldExt of ['png', 'jpg', 'jpeg', 'webp']) {
    if (oldExt === ext) continue;
    const oldPath = path.join(destDir, `${slug}.${oldExt}`);
    await fs.rm(oldPath, { force: true });
  }

  const filename = `${slug}.${ext}`;
  const fullPath = path.join(destDir, filename);
  await fs.writeFile(fullPath, buf);
  return { ok: true, filename, fullPath, bytes: buf.length, ext };
}

async function verifyFileOnDisk(fullPath) {
  try {
    const stat = await fs.stat(fullPath);
    if (!stat.isFile() || stat.size <= MIN_BYTES) {
      return { ok: false, reason: `size ${stat.size} <= ${MIN_BYTES}` };
    }
    const buf = await fs.readFile(fullPath);
    const ext = detectImageFormat(buf);
    if (!ext) {
      return { ok: false, reason: 'invalid magic bytes on disk' };
    }
    return { ok: true, bytes: stat.size, ext };
  } catch (err) {
    return { ok: false, reason: err.message };
  }
}

async function main() {
  await fs.mkdir(HEROES_OUT_DIR, { recursive: true });
  await fs.mkdir(TOWERS_OUT_DIR, { recursive: true });

  const [towersRaw, heroesRaw] = await Promise.all([
    fs.readFile(path.join(RESEARCH_DIR, 'towers.json'), 'utf8'),
    fs.readFile(path.join(RESEARCH_DIR, 'heroes.json'), 'utf8'),
  ]);
  const towers = JSON.parse(towersRaw);
  const heroes = JSON.parse(heroesRaw);
  const entities = [...towers, ...heroes].map((e) => {
    const { type, slug } = parseEntityId(e.id);
    return {
      id: e.id,
      name: e.name,
      type,
      slug,
      wikiUrl: e.wikiUrl,
      wikiTitle: extractWikiTitle(e.wikiUrl),
    };
  });

  console.log(`Loaded ${towers.length} towers and ${heroes.length} heroes (${entities.length} total).`);

  // Step 1: Query pageimages in batches
  const pageById = new Map();
  for (let i = 0; i < entities.length; i += BATCH_SIZE) {
    const batch = entities.slice(i, i + BATCH_SIZE);
    const titles = batch.map((e) => e.wikiTitle);
    console.log(`Querying pageimages batch ${Math.floor(i / BATCH_SIZE) + 1} (${titles.length} titles)...`);
    const lookup = await fetchPageImagesBatch(titles);
    for (const e of batch) {
      pageById.set(e.id, lookup.get(e.wikiTitle) || null);
    }
    if (i + BATCH_SIZE < entities.length) await sleep(REQUEST_DELAY_MS);
  }

  // Step 2: Download (with fallback for missing thumbnails)
  const imageMap = {};
  const failures = [];
  const details = [];

  for (const e of entities) {
    const page = pageById.get(e.id);
    let sourceUrl = page?.thumbnail?.source || null;
    let sourceKind = sourceUrl ? `pageimages (${page.pageimage || 'thumbnail'})` : null;

    if (!sourceUrl) {
      console.log(`No pageimages thumbnail for ${e.id} ("${e.wikiTitle}"), trying fallback...`);
      try {
        await sleep(REQUEST_DELAY_MS);
        const fb = await fetchFallbackImageUrl(e.wikiTitle, e.name, e.type);
        if (fb.url) {
          sourceUrl = fb.url;
          sourceKind = `fallback (${fb.fileTitle})`;
        } else {
          imageMap[e.id] = null;
          failures.push({ id: e.id, reason: fb.reason });
          continue;
        }
      } catch (err) {
        imageMap[e.id] = null;
        failures.push({ id: e.id, reason: `fallback error: ${err.message}` });
        continue;
      }
    }

    const destDir = e.type === 'hero' ? HEROES_OUT_DIR : TOWERS_OUT_DIR;
    const webPrefix = e.type === 'hero' ? '/images/heroes' : '/images/towers';

    try {
      await sleep(REQUEST_DELAY_MS);
      let result = await downloadAndValidate(sourceUrl, destDir, e.slug);
      // If a thumb URL failed and we have a fallback option, try fallback once
      if (!result.ok && sourceKind?.startsWith('pageimages')) {
        console.log(`Download failed for ${e.id}: ${result.reason}; trying fallback...`);
        await sleep(REQUEST_DELAY_MS);
        const fb = await fetchFallbackImageUrl(e.wikiTitle, e.name, e.type);
        if (fb.url && fb.url !== sourceUrl) {
          sourceKind = `fallback (${fb.fileTitle})`;
          result = await downloadAndValidate(fb.url, destDir, e.slug);
        }
      }

      if (result.ok) {
        imageMap[e.id] = `${webPrefix}/${result.filename}`;
        details.push({ id: e.id, path: imageMap[e.id], bytes: result.bytes, ext: result.ext, sourceKind });
        console.log(`  OK ${e.id} -> ${imageMap[e.id]} (${result.bytes} bytes, ${sourceKind})`);
      } else {
        imageMap[e.id] = null;
        failures.push({ id: e.id, reason: result.reason });
        console.warn(`  FAIL ${e.id}: ${result.reason}`);
      }
    } catch (err) {
      imageMap[e.id] = null;
      failures.push({ id: e.id, reason: err.message });
      console.warn(`  ERROR ${e.id}: ${err.message}`);
    }
  }

  // Step 3: Sort keys and verify every non-null entry on disk
  const sortedIds = Object.keys(imageMap).sort();
  const sortedMap = {};
  for (const id of sortedIds) {
    const val = imageMap[id];
    if (val === null) {
      sortedMap[id] = null;
      continue;
    }
    const diskPath = path.join(PUBLIC_DIR, val.replace(/^\//, ''));
    const check = await verifyFileOnDisk(diskPath);
    if (check.ok) {
      sortedMap[id] = val;
    } else {
      await fs.rm(diskPath, { force: true });
      sortedMap[id] = null;
      failures.push({ id, reason: `post-download verification failed: ${check.reason}` });
    }
  }

  await fs.writeFile(IMAGES_JSON_PATH, `${JSON.stringify(sortedMap, null, 2)}\n`, 'utf8');

  const towerIds = sortedIds.filter((id) => id.startsWith('tower:'));
  const heroIds = sortedIds.filter((id) => id.startsWith('hero:'));
  const towerOk = towerIds.filter((id) => sortedMap[id] !== null).length;
  const heroOk = heroIds.filter((id) => sortedMap[id] !== null).length;

  console.log('\n=== SUMMARY ===');
  console.log(`Towers: ${towerOk}/${towerIds.length} downloaded, ${towerIds.length - towerOk} null`);
  console.log(`Heroes: ${heroOk}/${heroIds.length} downloaded, ${heroIds.length - heroOk} null`);
  console.log(`Wrote ${IMAGES_JSON_PATH}`);
  if (failures.length > 0) {
    console.log('\nFailures:');
    for (const f of failures) {
      console.log(`  - ${f.id}: ${f.reason}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
