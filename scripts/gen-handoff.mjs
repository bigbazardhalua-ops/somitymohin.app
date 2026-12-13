import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const IGNORE = new Set(['.git', 'node_modules', 'build', '.gradle']);

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function listFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listFiles(full));
    else out.push(path.relative(ROOT, full).replace(/\\/g, '/'));
  }
  return out.sort();
}

const gradle = read('app/build.gradle');
const verName = (gradle.match(/versionName\s+"([^"]+)"/) || [])[1] || '2.0.3';
const verCode = Number((gradle.match(/versionCode\s+(\d+)/) || [])[1] || 1);

const gasFiles = listFiles(path.join(ROOT, 'gas')).filter(f => f.endsWith('.gs'));
const webCore = listFiles(path.join(ROOT, 'web-src/core')).filter(f => f.endsWith('.js'));
const webMods = listFiles(path.join(ROOT, 'web-src/modules')).filter(f => f.endsWith('.js'));
const webStyles = listFiles(path.join(ROOT, 'web-src/styles')).filter(f => f.endsWith('.css'));
const javaFiles = listFiles(path.join(ROOT, 'app/src/main/java')).filter(f => f.endsWith('.java'));

const codeGs = read('gas/Code.gs');
const ledgerGs = read('gas/LedgerChatService.gs');
const backupGs = read('gas/BackupService.gs');
const mainJava = read('app/src/main/java/com/somitymohin/app/MainActivity.java');

const apiActions = [...new Set([...codeGs.matchAll(/(?:action\s*===\s*|case\s+)'([a-z0-9_]+)'/g)].map(m => m[1]))].sort();
const syncOps = [...new Set([...ledgerGs.matchAll(/kind\s*===\s*'([a-z0-9_]+)'/g)].map(m => m[1]))].sort();
const sheetTabs = [...new Set([...backupGs.matchAll(/'([A-Z][A-Za-z_]+)'/g)].map(m => m[1]))];
const bridgeMethods = [...new Set([...mainJava.matchAll(/@JavascriptInterface\s+public\s+\S+\s+([A-Za-z0-9_]+)\s*\(/g)].map(m => m[1]))].sort();

let gasFnCount = 0;
const gasInventory = gasFiles.map(f => {
  const txt = read(f);
  const fns = [...txt.matchAll(/^function\s+([A-Za-z0-9_]+)\s*\(/gm)].map(m => m[1]);
  gasFnCount += fns.length;
  return { file: f, lines: txt.split('\n').length, functions: fns.length };
});

const bundlePath = path.join(ROOT, 'app/src/main/assets/app.bundle.js');
const bundleBytes = fs.existsSync(bundlePath) ? fs.statSync(bundlePath).size : 0;

const manifest = {
  project: 'Friends Somity (ফ্রেন্ডস সমবায় সমিতি)',
  application_id: 'com.somitymohin.app',
  version_name: verName,
  version_code: verCode,
  architecture: {
    frontend: 'Android WebViewAssetLoader (https://appassets.androidplatform.net/assets/index.html) + IndexedDB TenantStore + Hybrid Smart Auto-Routing + Admin/Member View Toggle + Smart Back Dispatcher + Neo-Glass UI',
    backend: 'Google Apps Script (GAS) Multi-Tenant Sharded Google Sheets + Member Privacy-Transparency Filter + Quota/Restore/Handover Approvals + Drive Backups',
    notifications: 'Zero-API ~50ms Role-Targeted Ring-Buffer Ping + Android WorkManager (BootSyncWorker) + Offline Bangla TTS (VoiceNotifier) + 12AM-6AM Quiet Hours & 6:05AM Morning Digest',
    anti_clone_security: 'Release Keystore SHA-256 Signature Lock + Package Name Lock + WebView Debug Lock + R8 Log Strip/Repackage + Build-Time JS Obfuscation & Base64 URL Encoding',
    build_pipeline: 'GitHub Actions Private Repo -> npm run check -> Sync Clean Repo -> keytool SHA-256 Pin + harden-prod-bundle.mjs -> Gradle Release APK -> Drive Auto-Publish (ci_publish_apk)'
  },
  counts: {
    gas_files: gasFiles.length,
    gas_functions: gasFnCount,
    web_core_files: webCore.length,
    web_modules: webMods.length,
    web_styles: webStyles.length,
    java_classes: javaFiles.length,
    api_actions: apiActions.length,
    sync_ops: syncOps.length,
    sheet_tabs: sheetTabs.length,
    bridge_methods: bridgeMethods.length,
    prod_bundle_bytes: bundleBytes
  },
  api_actions: apiActions,
  sync_ops: syncOps,
  sheet_tabs: sheetTabs,
  bridge_methods: bridgeMethods,
  inventory: {
    gas: gasInventory,
    web_core: webCore,
    web_modules: webMods,
    java: javaFiles
  },
  hard_rules: [
    'Zero dummy or placeholder data in fresh installs',
    'Zero PII (no personal phone numbers, tokens, keys, or sheet URLs) inside web-src/, app/src/main/assets/, or handoff docs',
    'Keep local-simulator.js strictly dev/test only — stripped automatically in --prod APK builds',
    'Keep source ZIP clean & readable; apply build-time JS obfuscation & keystore SHA-256 pinning ONLY during CI Release APK assembly after clean repo sync',
    'Maintain 100% parity between gas/Code.gs, web-src/core/local-simulator.js, and client FS.Api.call() actions',
    'Always run npm run check before packaging any release ZIP'
  ]
};

fs.writeFileSync(path.join(ROOT, 'PROJECT_MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

const handoffMd = `# AI HANDOFF — Friends Somity (\`com.somitymohin.app\`)

> **Read this file FIRST in any new AI chat.** It is auto-generated by \`npm run handoff\` and reflects the exact live codebase.

## 1. Snapshot & Stack
- **App:** ফ্রেন্ডস সমবায় সমিতি (\`com.somitymohin.app\`) — **v${verName}** (\`versionCode ${verCode}\`)
- **Frontend:** Android WebView (\`https://appassets.androidplatform.net/assets/index.html\`), Vanilla modular JS (\`web-src/\`), IndexedDB-backed \`TenantStore\`, Hybrid Smart Auto-Routing + 5-Tap Hidden Logo Shortcut + Admin/Member View Toggle, Smart Back Button navigation (\`OnBackPressedCallback\` -> \`FS.App.handleBackPress\`), Neo-Glass CSS, offline Bangla fonts/charts/icons/XLSX.
- **Backend:** Multi-tenant sharded Google Apps Script (\`gas/*.gs\`, ${gasFiles.length} files, ${gasFnCount} functions) + Google Sheets (${sheetTabs.length} tabs per Somity) + Google Drive 8-slot smart backups + 1-Somity Default Quota (\`Somity_Quota_Requests\`) + Server-side Member Privacy-Transparency Filter (\`loan_summary\`, \`public_period_stats\`, anonymized \`__OTHER_MEMBER__\` ledger rows).
- **Production Bundle:** \`app/src/main/assets/app.bundle.js\` (${Math.round(bundleBytes / 1024)} KB, \`local-simulator.js\` stripped in \`--prod\`, obfuscated at CI build time).

## 2. Role Hierarchy & Hybrid Panel Architecture
1. **Clean Unified Login:** Single phone + PIN login screen with zero visible Admin icons; rapid 5-tap on the login logo opens the hidden Admin/Server shortcut modal.
2. **App Super Admin (Server-side configured in \`gas/Code.gs\`):** Auto-routes directly into App Control Center after login; manages feature flags, somity approvals, somity creation quota approvals (\`কোটা\`), handover approvals, backup restore approvals, 1-click sheet fixer, APK updates.
3. **Somity Owner & Delegated Staff:** Inside a somity, use the top **\`অ্যাডমিন প্যানেল\` ↔ \`আমার সদস্য ভিউ\`** switch (\`FS.getWorkspaceView()\`/\`FS.setWorkspaceView()\`) to separate administration from personal member view across Home, Ledger, Chat, and Members tabs.
4. **Auditor:** Strict 100% Read-Only (audit logs, fraud scan, 5-point checks, reports).
5. **Regular Member:** 1-somity auto-open after login; Home shows own Member Portal + somity-wide aggregate transparency totals (\`মোট সঞ্চয়\`, \`মোট ঋণ\`, \`বিনিয়োগ\`, \`আয়-ব্যয়\`, \`নিট মুনাফা\`, \`পরিশোধিত/বাকি সংখ্যা\`) + own transactions & general org income/expense/investment only. Other members' personal dues, ledger rows (\`__OTHER_MEMBER__\`), KYC/nominees, \`Audit_Log\`, bank txns, and others' loans are stripped on the server.

## 3. Core Directory & Module Map
- **Core (\`web-src/core/\`):** ${webCore.map(f => '\`' + path.basename(f) + '\`').join(', ')}
- **Feature Modules (\`web-src/modules/\`):** ${webMods.map(f => '\`' + f.replace('web-src/modules/', '').replace('/index.js', '') + '\`').join(', ')}
- **GAS Backend (\`gas/\`):** ${gasFiles.map(f => '\`' + path.basename(f) + '\`').join(', ')}
- **Android Native (\`app/src/main/java/com/somitymohin/app/\`):** ${javaFiles.map(f => '\`' + path.basename(f) + '\`').join(', ')}

## 4. Contract Summary
- **API Actions (${apiActions.length}):** \`${apiActions.join('`, `')}\`
- **Offline Sync Queue Ops (${syncOps.length}):** \`${syncOps.join('`, `')}\`
- **Per-Somity Sheet Tabs (${sheetTabs.length}):** \`${sheetTabs.join('`, `')}\`
- **Android \`FriendsBridge\` Methods (${bridgeMethods.length}):** \`${bridgeMethods.join('`, `')}\`

## 5. Build, Anti-Clone Lock & Deploy Rules (Private Repo)
- **Single verification command:** \`npm run check\` runs:
  1. \`npm run audit\` (Zero-leak, Zero-PII client, unused assets, duplicate CSS)
  2. \`npm run test\` (Dev build + full E2E test suite in \`scripts/test-suite.mjs\`)
  3. \`npm run build:prod\` (Strips \`core/local-simulator.js\` from APK bundle)
  4. \`node scripts/audit-project.mjs --prod\` (Verifies zero test code in prod bundle)
  5. \`npm run handoff\` (Refreshes \`AI_HANDOFF.md\` & \`PROJECT_MANIFEST.json\`)
- **Anti-Clone & APK Lock (v2.0.1+):** Release builds auto-extract SHA-256 cert fingerprint from \`KEYSTORE_B64\` via \`keytool\`, enforce signature & package lock + \`WebView.setWebContentsDebuggingEnabled(false)\` in \`MainActivity.java\`, strip logs via R8, and run \`scripts/harden-prod-bundle.mjs\` (build-time JS obfuscation + Base64 URL encoding) AFTER clean repo sync.
- **GitHub Actions (\`.github/workflows/build-from-drive.yml\`):**
  - \`testing\`: builds private test APK only (does not touch live GAS or alert users).
  - \`public\`: deploys \`gas/\` via \`clasp\`, builds signed & locked Release APK, auto-publishes APK to Drive \`APK_Releases\` via \`ci_publish_apk\`, and triggers 100% in-app APK updater (with Drive HTML confirm auto-bypass in \`MainActivity.java\`).

## 6. Developer Working Agreements
- Never add dummy/placeholder data.
- Make surgical updates on top of the current release; never rewrite or drop existing features.
- Keep client code Zero-PII and strip obsolete/duplicate code on every release.
- Update \`scripts/test-suite.mjs\` whenever adding new API actions, sync ops, or UI security rules.
`;

fs.writeFileSync(path.join(ROOT, 'AI_HANDOFF.md'), handoffMd, 'utf8');
console.log(`Generated AI_HANDOFF.md & PROJECT_MANIFEST.json for v${verName} (${apiActions.length} actions, ${gasFnCount} GAS fns).`);
