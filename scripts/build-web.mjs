import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'web-src');
const OUT_DIR = path.join(ROOT, 'app/src/main/assets');
const IS_PROD = process.argv.includes('--prod');

const JS_ORDER = [
  'core/config.js',
  'core/tenant-store.js',
  'core/api-client.js',
  'core/local-simulator.js',
  'core/auth-session.js',
  'core/sync-queue.js',
  'core/ui-dialogs.js',
  'core/app-lock.js',
  'core/error-logger.js',
  'core/app-updater.js',
  'modules/launcher/auth.js',
  'modules/launcher/index.js',
  'modules/app-admin/users-activity.js',
  'modules/app-admin/index.js',
  'modules/admin-hub/index.js',
  'modules/somity-home/hubs.js',
  'modules/somity-home/index.js',
  'modules/smart-pay/index.js',
  'modules/kyc-idcard/index.js',
  'modules/members-policy/policy-settings.js',
  'modules/members-policy/index.js',
  'modules/bank-invest/index.js',
  'modules/governance/trust-vault.js',
  'modules/governance/day-tools.js',
  'modules/governance/index.js',
  'modules/ledger/loans.js',
  'modules/ledger/schemes-audit.js',
  'modules/ledger/index.js',
  'modules/chat/actions.js',
  'modules/chat/inbox.js',
  'modules/chat/index.js',
  'modules/reports/index.js',
  'modules/pro-tools/index.js',
  'entries/runtime.entry.js'
];

const DEV_ONLY_MODULES = new Set(['core/local-simulator.js']);

function compactCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s*([{};:,])\s*/g, '$1')
    .replace(/\n+/g, '')
    .trim();
}

function compactJsSafe(code) {
  return code
    .split('\n')
    .map(ln => {
      const t = ln.trim();
      if (!t || t.startsWith('//')) return '';
      return t;
    })
    .filter(Boolean)
    .join('\n');
}

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const staticFile of ['index.html', 'manifest.json', 'sw.js']) {
  const sp = path.join(SRC_DIR, staticFile);
  if (fs.existsSync(sp)) fs.copyFileSync(sp, path.join(OUT_DIR, staticFile));
}

const cssDir = path.join(SRC_DIR, 'styles');
let cssBundle = '';
for (const f of fs.readdirSync(cssDir).filter(x => x.endsWith('.css')).sort()) {
  cssBundle += '\n' + fs.readFileSync(path.join(cssDir, f), 'utf8');
}
fs.writeFileSync(path.join(OUT_DIR, 'style.css'), '/* Friends Somity v2.1.8 */\n' + compactCss(cssBundle) + '\n', 'utf8');

const modeLabel = IS_PROD ? 'PRODUCTION (Stripped)' : 'DEV/TEST (With Local Simulator)';
let jsBundle = `/* Friends Somity v2.1.8 ${modeLabel} */\n"use strict";\n`;
let included = 0;
for (const rel of JS_ORDER) {
  if (IS_PROD && DEV_ONLY_MODULES.has(rel)) continue;
  const full = path.join(SRC_DIR, rel);
  if (!fs.existsSync(full)) continue;
  const raw = fs.readFileSync(full, 'utf8');
  jsBundle += compactJsSafe(raw) + '\n';
  included++;
}

new vm.Script(jsBundle, { filename: 'app.bundle.js' });
fs.writeFileSync(path.join(OUT_DIR, 'app.bundle.js'), jsBundle, 'utf8');
console.log(`Built ${included} JS modules [${modeLabel}] (${jsBundle.length} bytes) & minified CSS -> app/src/main/assets/`);
