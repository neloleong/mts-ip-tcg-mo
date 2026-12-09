"use strict";

// Run on the project owner's computer. Original images and existing source are preserved.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");

const hash = (s) => crypto.createHash("sha256").update(s).digest("hex");
const normalizedText = (s) => s.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
const IMAGE_KEY = /^(?:image|imageUrl|imageURL|image_url|imagePath|imageFile|localImageUrl|thumbnail|thumbnailUrl|thumbnail_url|cover|coverUrl|coverImage|banner|bannerUrl|cardImage|card_image)$/i;
const IMAGE_EXT = /\.(?:png|jpe?g|webp|gif|avif|svg)(?:[?#]|$)/i;
const VG_PATH = /^(?:card|vgcards)\/[a-zA-Z0-9._/-]+\.(?:png|jpe?g|webp|gif)$/i;

function readJson(file) { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); }
function atomicJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + ".tmp", JSON.stringify(data));
  fs.renameSync(file + ".tmp", file);
}
function safeFile(root, relative) {
  const dest = path.resolve(root, relative);
  const boundary = path.relative(root, dest);
  if (boundary.startsWith("..") || path.isAbsolute(boundary)) throw new Error("Unsafe path: " + relative);
  return dest;
}
function remoteUrl(value, base) {
  if (typeof value !== "string" || !value.trim()) return "";
  let text = value.trim().replace(/&amp;/g, "&");
  if (text.startsWith("assets/")) text = "https://" + text.slice(7);
  try {
    const url = new URL(text, base);
    if (!["https:", "http:"].includes(url.protocol)) return "";
    // Public image sources only; do not forward credentials to download hosts.
    const host = url.hostname.toLowerCase();
    if (url.username || url.password || host === "localhost" || host.endsWith(".local") ||
        /^[\d.]+$/.test(host) || host.includes(":")) return "";
    url.hash = "";
    return url.href;
  } catch { return ""; }
}
function fileList(root) {
  const result = [];
  if (!fs.existsSync(root)) return result;
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const file = path.join(root, entry.name);
    if (entry.isDirectory()) result.push(...fileList(file));
    else if (entry.isFile()) result.push(file);
  }
  return result;
}
function sourceCandidates(project, group, record) {
  const publicRoot = path.join(project, "public");
  const candidates = [];
  for (let value of [record.localImageUrl, record.imageFile, record.imagePath]) {
    if (typeof value !== "string" || !value || /^https?:|^\/\//i.test(value)) continue;
    value = value.replace(/\\/g, "/");
    if (value.startsWith("/")) candidates.push(safeFile(publicRoot, value.slice(1)));
    else if (value.startsWith("data/")) candidates.push(safeFile(publicRoot, value));
    else if (group === "vanguard" && VG_PATH.test(value)) candidates.push(safeFile(publicRoot, "vanguard-images/" + value));
    else if (group === "union-arena" || group === "one-piece") {
      const folder = group === "union-arena" ? "union-arena-jp" : "one-piece-tc";
      candidates.push(safeFile(publicRoot, `data/${folder}/${value}`));
      candidates.push(safeFile(publicRoot, `data/${folder}/images/${path.posix.basename(value)}`));
    }
  }
  return [...new Set(candidates)];
}
function loadEnvironment(project) {
  const env = {};
  for (const name of [".env", ".env.local", ".env.production", ".env.production.local"]) {
    const file = path.join(project, name);
    if (!fs.existsSync(file)) continue;
    for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
      const match = line.match(/^\s*(?:export\s+)?([\w]+)\s*=\s*(.*?)\s*$/);
      if (!match) continue;
      let value = match[2];
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
      else value = value.replace(/\s+#.*$/, "");
      env[match[1]] = value;
    }
  }
  return { ...env, ...process.env };
}

async function main(argv = process.argv.slice(2)) {
  const arg = (key, fallback) => { const i = argv.indexOf(key); return i < 0 ? fallback : argv[i + 1]; };
  const project = path.resolve(arg("--project", process.cwd()));
  const bundle = path.resolve(arg("--bundle", path.join(__dirname, "..")));
  const verifyOnly = argv.includes("--verify-only");
  const limit = Number(arg("--limit", "Infinity"));
  const groupFilter = arg("--group", "");
  const sharpRoot = arg("--tools", process.env.MTS_IMAGE_TOOL_ROOT || "");
  const sharp = sharpRoot ? require(path.join(sharpRoot, "node_modules", "sharp")) : require("sharp");
  sharp.concurrency(1);
  if (!fs.existsSync(path.join(project, "src", "App.jsx"))) throw new Error("Wrong project folder: " + project);
  const publicRoot = path.join(project, "public");
  const manifestFile = path.join(project, "src/data/selfHostedImages.json");
  const previous = fs.existsSync(manifestFile) ? readJson(manifestFile) : {};
  const receiptFile = path.join(project, "image-migration-backups", "verified-downloads-v2.json");
  const receipts = fs.existsSync(receiptFile) ? readJson(receiptFile) : {};
  const imageMap = {};
  const jobs = new Map();
  const noReference = [];
  const warnings = [];
  const backupRoot = path.join(project, "image-migration-backups", new Date().toISOString().replace(/[:.]/g, "-"));
  const reportFile = path.join(project, "image-migration-backups", "latest-report.json");
  const hasBundle = fs.existsSync(path.join(bundle, "patch-manifest.json"));
  const patches = hasBundle ? readJson(path.join(bundle, "patch-manifest.json")) : [];
  // Verify source versions before any downloads or source changes. Accept this package already installed.
  if (hasBundle && !verifyOnly && !Number.isFinite(limit) && !groupFilter) {
    for (const item of patches) {
      const current = path.join(project, item.path);
      if (!fs.existsSync(current)) throw new Error("Missing source: " + item.path);
      const digest = hash(normalizedText(fs.readFileSync(current, "utf8")));
      if (![item.beforeSha256, item.afterSha256].includes(digest)) throw new Error("Source changed since review; no source overwritten: " + item.path);
    }
  }

  function add(group, url, record = {}, aliases = [], local = []) {
    const validUrl = remoteUrl(url);
    if (!validUrl) return;
    const key = group + "|" + validUrl;
    let job = jobs.get(key);
    if (!job) {
      job = { group, url: validUrl, label: record.cardNo || record.number || record.name || record.id || validUrl,
        aliases: new Set([validUrl, url]), candidates: new Set(), own: "" };
      jobs.set(key, job);
    }
    for (const alias of aliases) if (typeof alias === "string" && alias) job.aliases.add(alias);
    for (const file of [...sourceCandidates(project, group, record), ...local]) job.candidates.add(file);
    const preferred = previous[validUrl] || previous[url];
    if (typeof preferred === "string" && preferred.startsWith("/") && !preferred.startsWith("//")) {
      job.candidates.add(safeFile(publicRoot, preferred.slice(1)));
      job.previous = preferred;
    }
    return job;
  }

  const zeroIds = new Set();
  let excludedZero = 0;
  function collect(value, group, parentKey = "", base = "") {
    if (Array.isArray(value)) { for (const row of value) collect(row, group, parentKey, base); return; }
    if (!value || typeof value !== "object") return;
    if (group === "vanguard" && (value.isZero === true || /ZERO/i.test(String(value.series || "")) || zeroIds.has(value.id))) {
      excludedZero++; return;
    }
    if (value.columns && value.rows) {
      for (const row of value.rows) {
        const card = Object.fromEntries(value.columns.map((key, i) => [key, row[i]]));
        if (/ZERO/i.test(String(card.series || ""))) { zeroIds.add(card.id); excludedZero++; continue; }
        collect(card, group, "cards", base);
      }
      return;
    }
    const record = value;
    const vgPath = group === "vanguard" && typeof record.imagePath === "string" && VG_PATH.test(record.imagePath) ? record.imagePath : "";
    const rawImages = Object.entries(record).filter(([key, image]) => typeof image === "string" && (IMAGE_KEY.test(key) || (key === "url" && (IMAGE_EXT.test(image) || /images/i.test(parentKey)))));
    const imageUrls = rawImages.map(([, image]) => remoteUrl(image)).filter(Boolean);
    if (vgPath) {
      const url = imageUrls[0] || `https://vg-assets.yimieji.com/data/${vgPath}`;
      const webp = safeFile(publicRoot, "vanguard-webp/" + vgPath + ".webp");
      const job = add(group, url, record, [vgPath, ...rawImages.map(([, v]) => v)], [webp]);
      job.vgPath = vgPath;
      job.webp = webp;
    } else if (!(group === "vanguard" && String(record.imagePath || "").startsWith("zpacks/"))) {
      for (const [key, image] of rawImages) {
        const absolute = remoteUrl(image);
        if (absolute) add(group, absolute, record, [image, record.localImageUrl].filter(Boolean));
      }
      if (((parentKey === "cards" && (record.number || record.id || record.cardNo)) || record.cardNo) && !imageUrls.length && !record.imagePath && !record.imageFile && !record.localImageUrl && group !== "harry-potter") {
        noReference.push({ group, number: record.number || record.cardNo || record.id, name: record.name });
      }
    }
    const pageBase = remoteUrl(record.sourceUrl) || base;
    for (const [key, child] of Object.entries(value)) {
      if (key === "html" && typeof child === "string") {
        for (const match of child.matchAll(/<img\b[^>]*?\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi)) {
          const src = match[1] || match[2] || match[3];
          const url = remoteUrl(src, pageBase);
          if (url) add(group, url, record, [src]);
        }
      } else if (child && typeof child === "object" && !zeroIds.has(key)) collect(child, group, key, pageBase);
    }
  }

  // Scan all saved game JSON, including products, summary and VG detail shards.
  for (const [folder, group] of [["union-arena-jp", "union-arena"], ["one-piece-tc", "one-piece"], ["vanguard", "vanguard"]]) {
    const directory = path.join(publicRoot, "data", folder);
    if (!fs.existsSync(directory)) { warnings.push("Missing game data directory: " + folder); continue; }
    const files = fileList(directory).filter((f) => f.endsWith(".json") && !/report|manifest|feedback/i.test(path.basename(f)));
    files.sort((a, b) => (path.basename(a) === "cards-index.json" ? -1 : path.basename(b) === "cards-index.json" ? 1 : a.localeCompare(b)));
    for (const file of files) collect(readJson(file), group);
  }

  // Local HP catalog uses pipe-separated source rows; each variant keeps its exact number.
  const hpNumbers = new Set();
  for (const file of fileList(path.join(project, "src/data/cardSeries")).filter((f) => f.endsWith(".js"))) {
    for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
      const number = line.split("|")[1];
      if (number && /^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/.test(number)) hpNumbers.add(number);
    }
  }
  for (const number of hpNumbers) {
    const local = `/cards/${number}.png`;
    add("harry-potter", `https://tcg.movic.jp/harrypotter/card-management/storage/cards/${encodeURIComponent(number)}`,
      { cardNo: number }, [local], [safeFile(publicRoot, local.slice(1)), safeFile(publicRoot, `cards/${number}.jpg`)]);
  }

  const env = loadEnvironment(project);
  let databaseStatus = "not-configured-locally; production-only environment cannot be inspected";
  if (env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY && !argv.includes("--no-db")) {
    const base = remoteUrl(env.VITE_SUPABASE_URL);
    if (!base) throw new Error("Invalid Supabase URL");
    let count = 0;
    try {
      for (let offset = 0; ; offset += 1000) {
        const url = new URL("rest/v1/hp_tcg_cards", base.replace(/\/$/, "") + "/");
        url.searchParams.set("select", "*"); url.searchParams.set("order", "id");
        const response = await fetch(url, { headers: { apikey: env.VITE_SUPABASE_ANON_KEY,
          Authorization: "Bearer " + env.VITE_SUPABASE_ANON_KEY, Range: `${offset}-${offset + 999}`, "Range-Unit": "items" }, signal: AbortSignal.timeout(30000) });
        if (!response.ok) throw new Error("HTTP " + response.status);
        const rows = await response.json();
        if (!Array.isArray(rows)) throw new Error("Unexpected database response");
        collect(rows, "harry-potter", "cards");
        for (const row of rows) {
          const n = row.card_no || row.cardNo;
          const u = row.image_url || row.imageUrl || row.image;
          if (n && remoteUrl(u)) add("harry-potter", u, row, [`/cards/${n}.png`], [safeFile(publicRoot, `cards/${n}.png`)]);
        }
        count += rows.length;
        if (rows.length < 1000) break;
      }
      databaseStatus = "checked: " + count + " HP records";
    } catch (error) { databaseStatus = "FAILED: " + error.message; warnings.push("HP database check failed: " + error.message); }
  }

  let selected = [...jobs.values()].filter((job) => !groupFilter || job.group === groupFilter).slice(0, limit);
  const counts = { total: selected.length, processed: 0, reused: 0, converted: 0, downloaded: 0, failed: 0 };
  const failures = [];
  const results = [];
  let cursor = 0;
  const validated = new Map();
  async function valid(file) {
    if (!validated.has(file)) validated.set(file, (async () => {
      try {
        const stat = fs.statSync(file);
        if (!stat.isFile() || stat.size < 16) return false;
        const info = await sharp(file).metadata();
        return Boolean(info.width && info.height && info.format);
      } catch { return false; }
    })());
    return validated.get(file);
  }
  function register(job, own, status) {
    for (const alias of job.aliases) imageMap[alias] = own;
    if (job.vgPath) imageMap[job.vgPath] = own;
    results.push({ group: job.group, number: job.label, source: job.url, local: own, status });
  }
  function checkpoint() {
    fs.mkdirSync(path.dirname(reportFile), { recursive: true });
    const report = { updated: new Date().toISOString(), scope: "all saved game image references; ZERO excluded by prior instruction", counts,
      databaseStatus, excludedZero, noReference, warnings, failures,
      complete: counts.processed === counts.total && counts.failed === 0 && noReference.length === 0 && warnings.length === 0 && !groupFilter && !Number.isFinite(limit),
      results };
    atomicJson(reportFile, report);
    // Save resumable progress separately; the app manifest changes only during installation.
    if (!verifyOnly) {
      atomicJson(path.join(project, "image-migration-backups", "progress-image-map.json"), imageMap);
      atomicJson(receiptFile, receipts);
    }
  }
  async function download(url, target) {
    let last;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 45000);
        try {
          const response = await fetch(url, { headers: { "User-Agent": "MTS-Card-Library-Image-Migration/1.0", Accept: "image/*" }, signal: controller.signal, redirect: "follow" });
          if (!response.ok) { const e = new Error("HTTP " + response.status); e.permanent = [404, 410].includes(response.status); throw e; }
          const chunks = []; let bytes = 0;
          if (Number(response.headers.get("content-length")) > 32 * 1024 * 1024) throw new Error("Image exceeds 32 MiB");
          for await (const chunk of response.body) {
            bytes += chunk.length;
            if (bytes > 32 * 1024 * 1024) { controller.abort(); throw new Error("Image exceeds 32 MiB"); }
            chunks.push(chunk);
          }
          const buffer = Buffer.concat(chunks);
          const meta = await sharp(buffer).metadata();
          if (!meta.width || !meta.height) throw new Error("Not a decodable image");
          fs.mkdirSync(path.dirname(target), { recursive: true });
          fs.writeFileSync(target + ".part", buffer);
          fs.renameSync(target + ".part", target);
          return;
        } finally { clearTimeout(timeout); }
      } catch (error) { last = error; if (error.permanent) break; if (attempt < 2) await delay(1500 * (attempt + 1)); }
    }
    throw last;
  }
  async function processJob(job) {
    const outputPath = `/site-images/${job.group}/${hash(job.url).slice(0, 32)}.webp`;
    const target = safeFile(publicRoot, outputPath.slice(1));
    // Legacy UA imageFile values collapse base/parallel artworks to the same filename.
    // Neither those originals nor v1 converted files prove which artwork was saved.
    // Trust a UA output only after a direct URL download with a matching v2 hash receipt.
    const strictVariant = job.group === "union-arena";
    if (strictVariant) {
      const receipt = receipts[job.url];
      if (receipt?.output === outputPath && await valid(target) && hash(fs.readFileSync(target)) === receipt.outputSha256) {
        counts.reused++; register(job, outputPath, "verified-url-download"); return;
      }
      if (verifyOnly) throw new Error("UA image has no matching verified URL-download receipt");
    }
    // Prefer deployed VG WebP and verified prior migration outputs.
    for (const [file, own] of (strictVariant ? [] : [[job.webp, job.webp && "/" + path.relative(publicRoot, job.webp).replace(/\\/g, "/")],
      [target, outputPath], [job.previous && safeFile(publicRoot, job.previous.slice(1)), job.previous]])) {
      if (file && await valid(file)) { counts.reused++; register(job, own, "reused"); return; }
    }
    let source;
    if (!strictVariant) for (const candidate of job.candidates) if (await valid(candidate)) { source = candidate; break; }
    if (verifyOnly) {
      if (source) { counts.reused++; register(job, "/" + path.relative(publicRoot, source).replace(/\\/g, "/"), "local-original"); return; }
      throw new Error("No valid local image");
    }
    if (!source) {
      source = path.join(project, "downloads/self-hosted-images", job.group, hash(job.url) + ".image");
      if (strictVariant || !(await valid(source))) { await download(job.url, source); counts.downloaded++; }
    }
    const original = await sharp(source).metadata();
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const temp = target + ".part";
    try {
      const info = await sharp(source).webp({ quality: 88, effort: 4 }).toFile(temp);
      if (info.width !== original.width || info.height !== original.height) throw new Error("Image dimensions changed");
      fs.renameSync(temp, target);
    } finally { if (fs.existsSync(temp)) fs.unlinkSync(temp); }
    counts.converted++;
    if (strictVariant) receipts[job.url] = { output: outputPath, outputSha256: hash(fs.readFileSync(target)),
      sourceSha256: hash(fs.readFileSync(source)), fetchedAt: new Date().toISOString() };
    register(job, outputPath, "converted");
  }
  async function worker() {
    while (cursor < selected.length) {
      const job = selected[cursor++];
      try { await processJob(job); }
      catch (error) { counts.failed++; failures.push({ group: job.group, number: job.label, url: job.url, error: error.message }); }
      counts.processed++;
      if (counts.processed % 50 === 0) { checkpoint(); console.log(`${counts.processed}/${counts.total} | reused=${counts.reused} | downloaded=${counts.downloaded} | failed=${counts.failed}`); }
    }
  }
  console.log("ZERO excluded. Original images are retained. No git push is performed.");
  console.log("Image references to check: " + selected.length);
  await Promise.all(Array.from({ length: 3 }, worker));
  checkpoint();

  if (hasBundle && !verifyOnly && !Number.isFinite(limit) && !groupFilter) {
    // Save complete original files before applying reviewed full-file replacements.
    const install = [...patches.map((item) => item.path), "src/utils/siteImages.js", "src/data/selfHostedImages.json", "scripts/self-host-images.cjs"];
    for (const relative of install) {
      const current = safeFile(project, relative);
      if (fs.existsSync(current)) {
        const backup = safeFile(backupRoot, relative); fs.mkdirSync(path.dirname(backup), { recursive: true }); fs.copyFileSync(current, backup);
      }
    }
    for (const item of patches) {
      const original = safeFile(project, item.path);
      const digest = hash(normalizedText(fs.readFileSync(original, "utf8")));
      if (![item.beforeSha256, item.afterSha256].includes(digest)) throw new Error("Source was edited during download; installation stopped: " + item.path);
    }
    for (const relative of [...patches.map((item) => item.path), "src/utils/siteImages.js"]) {
      const target = safeFile(project, relative); fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(safeFile(path.join(bundle, "payload"), relative), target);
    }
    fs.mkdirSync(path.join(project, "scripts"), { recursive: true });
    const installedScript = path.join(project, "scripts/self-host-images.cjs");
    if (path.resolve(__filename) !== path.resolve(installedScript)) fs.copyFileSync(__filename, installedScript);
    atomicJson(manifestFile, imageMap);
    console.log("Installed full source files; backup: " + backupRoot);
    console.log("External card-image fallbacks removed; external ad loader disabled.");
  } else if (!hasBundle && !verifyOnly && !Number.isFinite(limit) && !groupFilter) {
    atomicJson(manifestFile, imageMap);
    console.log("Refreshed the site image manifest. Existing source files were retained.");
  }
  console.log(JSON.stringify({ ...counts, noReference: noReference.length, databaseStatus, report: reportFile }, null, 2));
  if (counts.failed || noReference.length || warnings.length) {
    console.log("PARTIAL: missing/unavailable sources are listed in the report. Do not claim every image is complete.");
    process.exitCode = 2;
  }
  return { counts, imageMap, failures, noReference, databaseStatus };
}

module.exports = { main, safeFile, remoteUrl, sourceCandidates, normalizedText };
if (require.main === module) main().catch((error) => { console.error("STOPPED: " + error.message); process.exitCode = 1; });
