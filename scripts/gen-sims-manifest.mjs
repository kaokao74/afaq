// ===========================================================
// بيبني lib/sims/manifest.generated.js من ملفات public/sim-assets.
// بيتشغّل لوحده قبل npm run build (prebuild) وأقدر أشغّله بإيدي:
//   node scripts/gen-sims-manifest.mjs
// إضافة محاكاة جديدة = حط ملف الـHTML (ومعاه JSON لو عايز درس/وصف) وبس.
// ===========================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { simFromFile, sortSims } from '../lib/sims/parse.js';

const root = process.cwd();
const assetsDir = path.join(root, 'public', 'sim-assets');
const outFile = path.join(root, 'lib', 'sims', 'manifest.generated.js');

export function readSims(dir = assetsDir) {
  if (!fs.existsSync(dir)) return [];
  const files = fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.html'));
  const sims = files.map((file) => {
    const stem = file.replace(/\.html$/i, '');
    const metaFile = path.join(dir, `${stem}.json`);
    let meta = {};
    if (fs.existsSync(metaFile)) {
      try { meta = JSON.parse(fs.readFileSync(metaFile, 'utf8')); } catch { meta = {}; }
    }
    return simFromFile(stem, fs.readFileSync(path.join(dir, file), 'utf8'), meta);
  });
  return sortSims(sims);
}

export function renderModule(sims) {
  const body = JSON.stringify(sims, null, 1);
  return `// مولَّد آليًا من ملفات public/sim-assets — متعدّلش الملف ده بإيدك.
// بيتولّد بـ npm run sims:manifest (وبيشتغل لوحده قبل npm run build).
// إضافة محاكاة: حط ملف الـHTML في public/sim-assets، خلاص.
export const GENERATED_SIMS = ${body};
`;
}

export function writeManifest(dir = assetsDir, out = outFile) {
  const sims = readSims(dir);
  fs.writeFileSync(out, renderModule(sims), 'utf8');
  return sims;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const sims = writeManifest();
  console.log(`[afaq] sims manifest: ${sims.length} simulation(s) -> lib/sims/manifest.generated.js`);
}
