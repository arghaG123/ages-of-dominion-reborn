import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const outPath = path.join(root, 'src', 'data', 'adventure-layouts.json');

// Ensure stub exists before importing navigation.js if running from a clean tree.
if (!(await fs.stat(outPath).catch(() => null))) {
  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, JSON.stringify({ schema: 1, inputDigest: '', layoutCount: 20, worlds: {} }, null, 2) + '\n');
}

const contract = JSON.parse(await fs.readFile(path.join(root, 'src', 'data', 'implementation-contract.json'), 'utf8'));
const adventureWorlds = JSON.parse(await fs.readFile(path.join(root, 'src', 'data', 'adventure-worlds.json'), 'utf8'));
const adventureRegions = JSON.parse(await fs.readFile(path.join(root, 'src', 'data', 'adventure-regions.json'), 'utf8'));
const { computeAdventureInputDigest, computeWorldLayoutsLive } = await import('../src/core/navigation.js');

const started = Date.now();
const canonicalPayload = JSON.stringify({
  adventure: contract.geometry.adventure,
  worlds: adventureWorlds,
  regions: adventureRegions,
});
const inputDigest = crypto.createHash('sha256').update(canonicalPayload).digest('hex');
const jsDigest = computeAdventureInputDigest(contract.geometry.adventure, adventureWorlds, adventureRegions);
if (inputDigest !== jsDigest) {
  throw new Error(`Input digest mismatch between node:crypto (${inputDigest}) and navigation.js (${jsDigest})`);
}

const worlds = {};
let totalLayouts = 0;

for (const world of adventureWorlds) {
  const { merged, layouts } = computeWorldLayoutsLive(contract.geometry.adventure, world, { bypassCache: true });
  const plainSites = (merged.sites ?? []).map(site => ({
    ...site,
    approach: Array.isArray(site.approach) ? [...site.approach] : site.approach,
  }));
  const plainAnchors = Object.fromEntries(
    Object.entries(merged.anchors ?? {}).map(([id, cell]) => [id, [...cell]])
  );
  const layoutRecords = layouts.map((anchors, index) => ({
    layoutIndex: index,
    layoutId: `${world.id}-layout-${index + 1}`,
    anchors: Object.fromEntries(
      Object.entries(anchors).map(([id, cell]) => [id, [...cell]])
    ),
  }));
  totalLayouts += layoutRecords.length;
  worlds[world.id] = {
    worldId: world.id,
    version: world.geometry?.version ?? contract.geometry.adventure.version ?? 1,
    sourceSha256: world.geometry?.sourceSha256 ?? contract.geometry.adventure.sourceSha256 ?? '',
    blocked: (merged.blocked ?? []).map(cell => [...cell]),
    exitSeal: (merged.exitSeal ?? []).map(cell => [...cell]),
    fixedAnchorIds: [...(merged.fixedAnchorIds ?? [])],
    roads: (merged.roads ?? []).map(road => road.map(point => [...point])),
    anchors: plainAnchors,
    sites: plainSites,
    layouts: layoutRecords,
  };
}

const output = {
  schema: 1,
  inputDigest,
  layoutCount: 20,
  worldCount: Object.keys(worlds).length,
  totalLayouts,
  worlds,
};

await fs.writeFile(outPath, JSON.stringify(output, null, 2) + '\n', 'utf8');
console.log(
  `Precomputed ${totalLayouts} layouts across ${Object.keys(worlds).length} worlds `
  + `(digest=${inputDigest.slice(0, 12)}...) in ${Date.now() - started} ms.`
);
