import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const CHECK_PROD = process.argv.includes('--prod');
const IGNORE_DIRS = new Set(['.git', 'node_modules', 'build', '.gradle', 'assets-raw']);
const TEXT_EXT = new Set(['.js', '.mjs', '.gs', '.html', '.css', '.json', '.xml', '.java', '.gradle', '.yml', '.md']);

const FORBIDDEN = [
  { name: 'Legacy project token', re: /dhalua/i },
  { name: 'Firebase API key', re: /AIzaSy[0-9A-Za-z_-]{33}/ },
  { name: 'OneSignal legacy ref', re: /onesignal/i },
  { name: 'Legacy personal image asset', re: /admin_signature_mohin|official_seal_dhalua/i },
  { name: 'Hardcoded Google Sheet URL', re: /docs\.google\.com\/spreadsheets\/d\/[a-zA-Z0-9_-]{25,}/ },
  { name: 'Google OAuth refresh token leak', re: /1\/\/0[a-zA-Z0-9_-]{30,}/ },
  { name: 'Google OAuth access token leak', re: /ya29\.[a-zA-Z0-9._-]{30,}/ }
];

const CLIENT_ZERO_PII = [
  { name: 'Client Super Admin phone PII', re: /01820906716/ },
  { name: 'Client SUPER_ADMIN_PHONE constant', re: /SUPER_ADMIN_PHONE/ }
];

const errors = [];
function walk(dir, cb) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { walk(full, cb); continue; }
    cb(full, path.relative(ROOT, full).replace(/\\/g, '/'), entry.name);
  }
}

// Gate 1: Secret & Legacy Leaks + Gate 2: Zero-PII Client & Docs
walk(ROOT, (full, rel, fname) => {
  if (rel === 'scripts/audit-project.mjs') return;
  if (fname === 'google-services.json' || fname === '.clasprc.json' || fname.endsWith('.jks')) {
    errors.push(`[LEAK] Forbidden secret file present: ${rel}`);
    return;
  }
  if (!TEXT_EXT.has(path.extname(fname))) return;
  const text = fs.readFileSync(full, 'utf8');
  for (const rule of FORBIDDEN) {
    if (rule.re.test(text)) errors.push(`[LEAK] ${rule.name} found in ${rel}`);
  }
  if (rel.startsWith('web-src/') || rel.startsWith('app/src/main/assets/') || rel === 'AI_HANDOFF.md' || rel === 'PROJECT_MANIFEST.json') {
    for (const rule of CLIENT_ZERO_PII) {
      if (rule.re.test(text)) errors.push(`[ZERO-PII] ${rule.name} found in ${rel}`);
    }
  }
});

// Gate 3: Unused Asset Detector inside app/src/main/assets/
const assetsDir = path.join(ROOT, 'app/src/main/assets');
if (fs.existsSync(assetsDir)) {
  const refCorpus = [];
  for (const f of ['web-src/index.html', 'web-src/manifest.json', 'web-src/sw.js']) {
    if (fs.existsSync(path.join(ROOT, f))) refCorpus.push(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  }
  walk(path.join(ROOT, 'web-src'), (full, rel) => {
    if (rel.endsWith('.js') || rel.endsWith('.css')) refCorpus.push(fs.readFileSync(full, 'utf8'));
  });
  const combinedRefs = refCorpus.join('\n');
  const ENTRY_FILES = new Set(['index.html', 'style.css', 'app.bundle.js', 'manifest.json', 'sw.js']);

  walk(assetsDir, (full, rel) => {
    const sub = rel.replace('app/src/main/assets/', '');
    if (ENTRY_FILES.has(sub)) return;
    if (!combinedRefs.includes(sub) && !combinedRefs.includes(path.basename(sub))) {
      errors.push(`[BLOAT] Unused APK asset detected: ${rel}`);
    }
  });
}

// Gate 4: Duplicate Top-Level CSS Selectors across web-src/styles/
const cssDir = path.join(ROOT, 'web-src/styles');
if (fs.existsSync(cssDir)) {
  const selMap = new Map();
  for (const f of fs.readdirSync(cssDir).filter(x => x.endsWith('.css')).sort()) {
    const txt = fs.readFileSync(path.join(cssDir, f), 'utf8');
    for (const m of txt.matchAll(/^\s*([.#][a-zA-Z0-9_-]+)\s*\{/gm)) {
      const sel = m[1];
      if (!selMap.has(sel)) selMap.set(sel, []);
      if (!selMap.get(sel).includes(f)) selMap.get(sel).push(f);
    }
  }
  for (const [sel, flist] of selMap.entries()) {
    if (flist.length > 1) errors.push(`[DUPLICATE-CSS] Selector ${sel} defined across multiple files: ${flist.join(', ')}`);
  }
}

// Gate 5: Production Bundle Strip Verification (when run with --prod)
if (CHECK_PROD) {
  const prodBundle = fs.readFileSync(path.join(ROOT, 'app/src/main/assets/app.bundle.js'), 'utf8');
  if (prodBundle.includes('local_cloud_db') || prodBundle.includes('function localDispatch')) {
    errors.push('[PROD-STRIP] Test simulator code leaked into production app.bundle.js!');
  }
}

if (errors.length) {
  console.error('Project Security & Bloat Audit FAILED:');
  errors.forEach(e => console.error(' -', e));
  process.exit(1);
}
console.log(`Security & Bloat Audit PASSED (${CHECK_PROD ? 'PROD-STRIPPED' : 'SOURCE'}): 0 leaks, 0 PII in client, 0 unused assets, 0 duplicate CSS.`);
