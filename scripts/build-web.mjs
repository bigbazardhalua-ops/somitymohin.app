import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'web-src');
const OUT_DIR = path.join(ROOT, 'app/src/main/assets');

const JS_ORDER = [
  'core/config.js',
  'core/tenant-store.js',
  'core/api-client.js',
  'core/auth-session.js',
  'core/sync-queue.js',
  'core/ui-dialogs.js',
  'core/app-lock.js',
  'core/error-logger.js',
  'core/app-updater.js',
  'modules/launcher/index.js',
  'modules/app-admin/index.js',
  'modules/admin-hub/index.js',
  'modules/somity-home/index.js',
  'modules/smart-pay/index.js',
  'modules/kyc-idcard/index.js',
  'modules/members-policy/index.js',
  'modules/bank-invest/index.js',
  'modules/governance/index.js',
  'modules/ledger/index.js',
  'modules/chat/index.js',
  'modules/reports/index.js',
  'modules/pro-tools/index.js',
  'entries/runtime.entry.js'
];

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const staticFile of ['index.html', 'manifest.json', 'sw.js']) {
  const sp = path.join(SRC_DIR, staticFile);
  if (fs.existsSync(sp)) fs.copyFileSync(sp, path.join(OUT_DIR, staticFile));
}

const cssDir = path.join(SRC_DIR, 'styles');
let cssBundle = '/* Friends Somity Neo-Glass + Liquid Glass CSS Bundle */\n';
for (const f of fs.readdirSync(cssDir).filter(x => x.endsWith('.css')).sort()) {
  cssBundle += `\n/* === ${f} === */\n` + fs.readFileSync(path.join(cssDir, f), 'utf8');
}
fs.writeFileSync(path.join(OUT_DIR, 'style.css'), cssBundle.trim() + '\n', 'utf8');

let jsBundle = '/* Friends Somity Modular Bundle */\n"use strict";\n';
let included = 0;
for (const rel of JS_ORDER) {
  const full = path.join(SRC_DIR, rel);
  if (!fs.existsSync(full)) continue;
  const code = fs.readFileSync(full, 'utf8');
  new vm.Script(code, { filename: rel });
  jsBundle += `\n/* === MODULE: ${rel} === */\n${code}\n`;
  included++;
}
fs.writeFileSync(path.join(OUT_DIR, 'app.bundle.js'), jsBundle, 'utf8');
console.log(`Web Build OK: ${included} JS modules + CSS bundled to app/src/main/assets/`);
