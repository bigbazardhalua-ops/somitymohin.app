import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const BUNDLE_PATH = path.join(ROOT, 'app/src/main/assets/app.bundle.js');

if (!fs.existsSync(BUNDLE_PATH)) {
  console.error('❌ Production app.bundle.js not found. Run npm run build:prod first.');
  process.exit(1);
}

let code = fs.readFileSync(BUNDLE_PATH, 'utf8');

// 1. Inject & base64-encode live GAS_DEPLOYMENT_ID if provided by CI Secrets
const deployId = String(process.env.GAS_DEPLOYMENT_ID || '').trim();
if (deployId) {
  const liveUrl = `https://script.google.com/macros/s/${deployId}/exec`;
  const b64Url = Buffer.from(liveUrl, 'utf8').toString('base64');
  code = code.replace(
    /FS\.DEFAULT_API_URL\s*=\s*'[^']*';/,
    `FS.DEFAULT_API_URL = atob('${b64Url}');`
  );
  console.log('✅ Injected & Base64-encoded live GAS_DEPLOYMENT_ID into production bundle.');
} else {
  code = code.replace(
    /FS\.DEFAULT_API_URL\s*=\s*'(https:\/\/script\.google\.com\/macros\/s\/[^']+)';/,
    (_, u) => `FS.DEFAULT_API_URL = atob('${Buffer.from(u, 'utf8').toString('base64')}');`
  );
}

fs.writeFileSync(BUNDLE_PATH, code, 'utf8');

// 2. Real JS Minification via esbuild with --charset=utf8 (preserves compact Bangla UTF-8 -> ~380 KB instead of \uXXXX bloat!)
const tmpMin = path.join(ROOT, 'app/src/main/assets/app.bundle.min.js');
try {
  execFileSync('npx', [
    '--yes',
    'esbuild@0.24.2',
    BUNDLE_PATH,
    '--minify',
    '--charset=utf8',
    '--target=es2018',
    '--outfile=' + tmpMin
  ], { stdio: 'inherit', timeout: 60000 });
  const minCode = fs.readFileSync(tmpMin, 'utf8');
  new vm.Script(minCode, { filename: 'app.bundle.min.js' });
  fs.renameSync(tmpMin, BUNDLE_PATH);
  code = minCode;
  console.log(`✅ Production JS bundle minified via esbuild UTF-8 (${minCode.length} bytes).`);
} catch (err) {
  try { if (fs.existsSync(tmpMin)) fs.unlinkSync(tmpMin); } catch (e) {}
  console.warn('⚠️ esbuild minification skipped (offline/registry fallback) — proceeding with compacted bundle.');
}

// 3. Fast WebView-Optimized Build-Time JS Obfuscation (exact javascript-obfuscator@4.1.1 CLI flags!)
const tmpOut = path.join(ROOT, 'app/src/main/assets/app.bundle.obf.js');
try {
  execFileSync('npx', [
    '--yes',
    'javascript-obfuscator@4.1.1',
    BUNDLE_PATH,
    '--output', tmpOut,
    '--compact', 'true',
    '--identifier-names-generator', 'hexadecimal',
    '--rename-globals', 'false',
    '--string-array', 'true',
    '--string-array-threshold', '0.25',
    '--string-array-rotate', 'true',
    '--string-array-shuffle', 'false',
    '--split-strings', 'false',
    '--control-flow-flattening', 'false',
    '--dead-code-injection', 'false',
    '--self-defending', 'false',
    '--target', 'browser'
  ], { stdio: 'inherit', timeout: 120000 });

  const obfCode = fs.readFileSync(tmpOut, 'utf8');
  new vm.Script(obfCode, { filename: 'app.bundle.obf.js' });
  fs.renameSync(tmpOut, BUNDLE_PATH);
  console.log(`✅ Production JS bundle fast-obfuscated & syntax-verified (${obfCode.length} bytes).`);
} catch (err) {
  try { if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut); } catch (e) {}
  new vm.Script(code, { filename: 'app.bundle.js' });
  console.warn('⚠️ javascript-obfuscator skipped (offline/registry fallback) — URL-encoded minified prod bundle verified.');
}
