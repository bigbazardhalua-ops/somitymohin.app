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
  // Even without env override, encode existing DEFAULT_API_URL so plain URL grep does not expose it trivially
  code = code.replace(
    /FS\.DEFAULT_API_URL\s*=\s*'(https:\/\/script\.google\.com\/macros\/s\/[^']+)';/,
    (_, u) => `FS.DEFAULT_API_URL = atob('${Buffer.from(u, 'utf8').toString('base64')}');`
  );
}

fs.writeFileSync(BUNDLE_PATH, code, 'utf8');

// 2. Apply WebView-safe Build-Time JS Obfuscation (keeps globals like FS, FriendsBridge & callbacks 100% intact)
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
    '--string-array-encoding', 'base64',
    '--string-array-threshold', '0.75',
    '--rotate-string-array', 'true',
    '--shuffle-string-array', 'true',
    '--split-strings', 'true',
    '--split-strings-chunk-length', '12',
    '--control-flow-flattening', 'false',
    '--dead-code-injection', 'false',
    '--self-defending', 'false',
    '--target', 'browser'
  ], { stdio: 'inherit', timeout: 120000 });

  const obfCode = fs.readFileSync(tmpOut, 'utf8');
  // Syntax-verify obfuscated output before swapping in!
  new vm.Script(obfCode, { filename: 'app.bundle.obf.js' });
  fs.renameSync(tmpOut, BUNDLE_PATH);
  console.log(`✅ Production JS bundle obfuscated & syntax-verified (${obfCode.length} bytes).`);
} catch (err) {
  try { if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut); } catch (e) {}
  // Syntax-verify URL-encoded compacted fallback so CI build never fails on transient npm registry outages
  new vm.Script(code, { filename: 'app.bundle.js' });
  console.warn('⚠️ javascript-obfuscator skipped (offline/registry fallback) — URL-encoded compacted prod bundle verified.');
}
