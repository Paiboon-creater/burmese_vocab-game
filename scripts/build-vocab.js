const fs = require("fs");
const path = require("path");

const rawDir = path.join(__dirname, "..", "data", "raw");
const outJs = path.join(__dirname, "..", "data", "vocab-2000.js");
const outJson = path.join(__dirname, "..", "data", "vocab-2000.json");

const files = fs
  .readdirSync(rawDir)
  .filter((f) => f.endsWith(".json"))
  .sort();

const myanmarRegex = /[\u1000-\u109F]/;
const thaiRegex = /[\u0E00-\u0E7F]/;

const seenMm = new Set();
const buckets = [];
const perFileStats = [];

for (const file of files) {
  const fullPath = path.join(rawDir, file);
  const raw = JSON.parse(fs.readFileSync(fullPath, "utf8"));
  const list = [];
  let skippedDup = 0;
  let skippedInvalid = 0;

  for (const item of raw) {
    if (!item || typeof item !== "object") {
      skippedInvalid++;
      continue;
    }
    const mm = String(item.mm || "").trim();
    const th = String(item.th || "").trim();
    const pron = String(item.pron || "").trim();
    const cat = String(item.cat || "คำศัพท์ทั่วไป").trim();

    if (!myanmarRegex.test(mm) || !thaiRegex.test(th)) {
      skippedInvalid++;
      continue;
    }
    if (seenMm.has(mm)) {
      skippedDup++;
      continue;
    }
    seenMm.add(mm);
    list.push({ mm, th, pron: pron || "-", cat });
  }

  buckets.push(list);
  perFileStats.push({ file, raw: raw.length, kept: list.length, skippedDup, skippedInvalid });
}

// Balance 200 words per world (10 worlds x 10 levels x 20 words = 2,000 words)
const perWorldTarget = 200;
const worldBuckets = buckets.map((b) => b.slice(0, perWorldTarget));
const extras = buckets.flatMap((b) => b.slice(perWorldTarget));

let extraIdx = 0;
for (let w = 0; w < worldBuckets.length; w++) {
  while (worldBuckets[w].length < perWorldTarget && extraIdx < extras.length) {
    worldBuckets[w].push(extras[extraIdx++]);
  }
}

const balanced = worldBuckets.flat().slice(0, 2000).map((item, idx) => ({
  id: idx + 1,
  level: Math.floor(idx / 10) + 1,
  mm: item.mm,
  th: item.th,
  pron: item.pron,
  cat: item.cat,
}));

// Verify uniqueness of final 2,000
const finalUnique = new Set(balanced.map((x) => x.mm)).size;

fs.writeFileSync(outJson, JSON.stringify(balanced, null, 2), "utf8");
fs.writeFileSync(
  outJs,
  `// Auto-generated verified Burmese everyday vocabulary (${balanced.length} words, ${Math.ceil(balanced.length / 10)} levels)\nwindow.BURMESE_VOCAB_2000 = ${JSON.stringify(balanced)};\n`,
  "utf8"
);

console.table(perFileStats);
console.log(`Final balanced count: ${balanced.length} | Unique Burmese words: ${finalUnique}`);
console.log("Sample Lv 1:", balanced[0]);
console.log("Sample Lv 50:", balanced[980]);
console.log("Sample Lv 100:", balanced[1999]);
