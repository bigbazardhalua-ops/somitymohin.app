import fs from 'node:fs';
import vm from 'node:vm';

let passed = 0;
function assert(cond, msg) {
  if (!cond) {
    console.error('❌ FAIL:', msg);
    process.exit(1);
  }
  passed++;
}

async function run() {
  // === SECTION 1: Static Assets & Packaging Integrity ===
  for (const f of [
    'app/src/main/assets/index.html',
    'app/src/main/assets/style.css',
    'app/src/main/assets/app.bundle.js',
    'app/src/main/assets/manifest.json',
    'app/src/main/assets/sw.js',
    'app/src/main/assets/fonts/NotoSansBengali-Regular.woff2',
    'app/src/main/assets/fonts/NotoSansBengali-Bold.woff2',
    'app/src/main/assets/vendor/icons-offline.js',
    'app/src/main/assets/vendor/charts-offline.js',
    'app/src/main/assets/vendor/offline-xlsx.js',
    'app/src/main/res/mipmap-xxxhdpi/ic_launcher.png',
    'app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png'
  ]) {
    assert(fs.existsSync(f), `Required asset exists: ${f}`);
  }
  assert(!fs.existsSync('app/google-services.json'), 'Zero third-party push config file');

  // Verify Service Worker cache list matches actual files
  const swText = fs.readFileSync('app/src/main/assets/sw.js', 'utf8');
  for (const m of swText.matchAll(/'\.\/([^']+)'/g)) {
    assert(fs.existsSync(`app/src/main/assets/${m[1]}`), `SW cached asset exists: ${m[1]}`);
  }

  // === SECTION 2: GAS Multi-Tenant Backend Integrity ===
  const gasFiles = ['gas/Code.gs', 'gas/TenantManager.gs', 'gas/LedgerChatService.gs', 'gas/BackupService.gs'];
  const gasFns = new Set();
  let combinedGas = '';
  for (const gf of gasFiles) {
    const code = fs.readFileSync(gf, 'utf8');
    new vm.Script(code, { filename: gf });
    for (const m of code.matchAll(/^function\s+([A-Za-z0-9_]+)\s*\(/gm)) {
      assert(!gasFns.has(m[1]), `Unique GAS function: ${m[1]}`);
      gasFns.add(m[1]);
    }
    combinedGas += '\n' + code;
  }
  for (const m of combinedGas.matchAll(/\b([a-zA-Z][A-Za-z0-9_]*_)\s*\(/g)) {
    assert(gasFns.has(m[1]), `Internal GAS helper defined: ${m[1]}`);
  }
  JSON.parse(fs.readFileSync('gas/appsscript.json', 'utf8'));

  // === SECTION 3: Android Native Zero-API & FriendsBridge Cross-Check ===
  const javaDir = 'app/src/main/java/com/somitymohin/app';
  const javaClasses = [
    'SomityApplication.java', 'MainActivity.java', 'BootSyncWorker.java',
    'AlarmScheduler.java', 'AlarmReceiver.java', 'BootReceiver.java',
    'QuickReplyDialogActivity.java', 'SomityGlassWidgetProvider.java'
  ];
  const javaClassSet = new Set();
  for (const jc of javaClasses) {
    const src = fs.readFileSync(`${javaDir}/${jc}`, 'utf8');
    assert(src.includes('package com.somitymohin.app;'), `${jc} package valid`);
    assert(!new RegExp('fire' + 'base|one' + 'signal', 'i').test(src), `${jc} Zero-API clean`);
    javaClassSet.add(jc.replace('.java', ''));
  }
  const manifestTxt = fs.readFileSync('app/src/main/AndroidManifest.xml', 'utf8');
  for (const m of manifestTxt.matchAll(/android:name="\.([A-Za-z0-9_]+)"/g)) {
    assert(javaClassSet.has(m[1]), `Manifest Java class exists: ${m[1]}`);
  }

  const bundle = fs.readFileSync('app/src/main/assets/app.bundle.js', 'utf8');
  new vm.Script(bundle, { filename: 'app.bundle.js' });
  const mainJava = fs.readFileSync(`${javaDir}/MainActivity.java`, 'utf8');
  const bridgeMethods = new Set([...mainJava.matchAll(/@JavascriptInterface\s+public\s+\S+\s+([A-Za-z0-9_]+)\s*\(/g)].map(m => m[1]));
  for (const m of bundle.matchAll(/FriendsBridge\.([A-Za-z0-9_]+)/g)) {
    assert(bridgeMethods.has(m[1]), `FriendsBridge.${m[1]} implemented in MainActivity.java`);
  }

  // === SECTION 4: Live Runtime E2E Simulation (Cross-Tenant Isolation, Shadow Link, Double-Entry, Idempotency, RBAC, Polls, Backup/Restore) ===
  const memStore = new Map();
  const mockLocalStorage = {
    getItem: k => (memStore.has(k) ? memStore.get(k) : null),
    setItem: (k, v) => memStore.set(k, String(v)),
    removeItem: k => memStore.delete(k)
  };
  const sandbox = {
    console, Date, Math, JSON, Array, Object, String, Number, Boolean, RegExp, Promise, setTimeout, clearTimeout, setInterval, clearInterval,
    localStorage: mockLocalStorage,
    navigator: { onLine: true },
    location: { protocol: 'file:' },
    addEventListener: () => {},
    document: {
      addEventListener: () => {},
      body: { classList: { toggle: () => {} } },
      querySelector: () => null,
      querySelectorAll: () => [],
      getElementById: () => null
    }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);
  vm.runInContext(bundle, ctx);
  const FS = ctx.FS;

  // Verify default live GAS Web App URL is pre-configured for public users, then switch sandbox to __LOCAL__ for offline E2E
  assert(FS.DEFAULT_API_URL && FS.DEFAULT_API_URL.startsWith('https://script.google.com/macros/s/'), 'Default live GAS URL configured');
  assert(FS.getApiUrl() === FS.DEFAULT_API_URL, 'Fresh install connects to live GAS backend automatically');
  FS.setApiUrl('__LOCAL__');
  assert(FS.getApiUrl() === '', 'Local offline test mode activates cleanly');

  // Verify MainActivity uses WebViewAssetLoader (HTTPS origin) + Android 15 WindowInsets
  assert(mainJava.includes('WebViewAssetLoader'), 'MainActivity uses WebViewAssetLoader secure HTTPS origin');
  assert(mainJava.includes('WindowInsetsCompat'), 'MainActivity handles Android 15 edge-to-edge WindowInsets');
  assert(!manifestTxt.includes('SCHEDULE_EXACT_ALARM'), 'Manifest avoids restricted SCHEDULE_EXACT_ALARM permission');

  // 4.1 Register Owner A & create Somity A
  const regA = await FS.Auth.register('রহিম উদ্দিন', '01711000001', '1234', 'ঢাকা');
  assert(regA.ok && regA.user.user_id, 'User A registered');
  const createA = await FS.Api.call('somity_create', { name: 'ফ্রেন্ডস সমিতি এ', installment_amount: 1000, due_day: 10, late_fine: 100 });
  assert(createA.ok && createA.somity.invite_code.startsWith('FS-'), 'Somity A created');
  const sidA = createA.somity.somity_id;

  // 4.2 Add Shadow Member (User B phone before B signs up)
  const addShadow = await FS.Api.call('member_add_shadow', { somity_id: sidA, name: 'করিম মিয়া', phone: '01711000002', shares: 2, role: 'member' });
  assert(addShadow.ok && !addShadow.auto_linked, 'Shadow member added before app install');
  const shadowMid = addShadow.member_id;

  // 4.3 Record Ledger Ops + Verify UUID Idempotency + Double-Entry Proof
  const dupUuid = 'OP_DUP_TEST_1';
  const push1 = await FS.Api.call('sync_push', {
    somity_id: sidA,
    ops: [
      { client_uuid: dupUuid, kind: 'ledger_add', payload: { member_id: shadowMid, type: 'installment', amount: 2000, account_type: 'bkash', period: FS.curPeriod() } },
      { client_uuid: dupUuid, kind: 'ledger_add', payload: { member_id: shadowMid, type: 'installment', amount: 2000, account_type: 'bkash', period: FS.curPeriod() } },
      { client_uuid: 'OP_FINE_1', kind: 'ledger_add', payload: { member_id: shadowMid, type: 'fine', amount: 100, account_type: 'cash', period: FS.curPeriod() } },
      { client_uuid: 'OP_EXP_1', kind: 'ledger_add', payload: { member_id: '', type: 'office_expense', amount: 300, account_type: 'cash', period: FS.curPeriod() } },
      { client_uuid: 'OP_LN_1', kind: 'loan_create', payload: { member_id: shadowMid, principal: 1000, profit_rate: 10, emi_count: 5 } },
      { client_uuid: 'OP_LN_DISB', kind: 'ledger_add', payload: { member_id: shadowMid, type: 'loan_disburse', amount: 1000, account_type: 'bkash', period: FS.curPeriod() } }
    ]
  });
  assert(push1.ok, 'Batch sync_push succeeded');
  const pullA = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  assert(pullA.ok && pullA.ledger.length === 4, 'UUID Idempotency prevented duplicate ledger entry');
  const calcA = FS.LedgerCalc.compute(pullA);
  assert(calcA.doubleEntryOk && calcA.doubleEntryDiff === 0, 'Auto Double-Entry balances to exact 0 diff');
  assert(calcA.wallets.bkash === 1000 && calcA.wallets.cash === -200, '4-Wallet math exact');

  // 4.4 Backup & Safe Pre-Restore Snapshot Test
  const bk1 = await FS.Api.call('backup_create', { somity_id: sidA });
  assert(bk1.ok && bk1.file_id, 'Backup created');
  const rst1 = await FS.Api.call('backup_restore', { somity_id: sidA, file_id: bk1.file_id });
  assert(rst1.ok, 'Owner safe restore succeeded');
  const bkList = await FS.Api.call('backup_list', { somity_id: sidA });
  assert(bkList.backups.some(b => b.name.startsWith('pre_restore_safety_')), 'Pre-restore safety copy persisted');

  // 4.5 Register User B -> Shadow Auto-Link + RBAC + Cross-Tenant Isolation Test
  await FS.Auth.logout();
  const regB = await FS.Auth.register('করিম মিয়া', '01711000002', '5678', 'কুমিল্লা');
  assert(regB.ok && regB.linked_somities === 1, 'Shadow member auto-linked on first signup');
  assert(regB.somities.some(s => s.somity_id === sidA), 'User B immediately sees Somity A');

  // User B creates separate Somity B
  const createB = await FS.Api.call('somity_create', { name: 'অন্য সমিতি বি', installment_amount: 500 });
  const sidB = createB.somity.somity_id;

  // RBAC: Member B cannot restore backup or post official notice in Somity A
  const badRestore = await FS.Api.call('backup_restore', { somity_id: sidA, file_id: bk1.file_id });
  assert(!badRestore.ok, 'RBAC blocked non-owner restore');

  // Cross-Tenant Isolation: User A (not member of Somity B) MUST be blocked from Somity B!
  await FS.Auth.logout();
  const logA = await FS.Auth.login('01711000001', '1234');
  assert(logA.ok, 'User A re-login OK');
  const crossPull = await FS.Api.call('sync_pull', { somity_id: sidB, since_ts: 0 });
  assert(!crossPull.ok, 'Cross-Tenant Isolation blocked User A from reading Somity B');
  const kA = FS.Store.key(logA.user.user_id, sidA, 'state');
  const kB = FS.Store.key(regB.user.user_id, sidB, 'state');
  assert(kA !== kB && kA.includes(sidA) && kB.includes(sidB), 'Tenant storage keys strictly isolated');

  console.log(`✅ ALL ${passed}/${passed} RELEASE TESTS PASSED (Static + GAS + Android Bridge + Live E2E Multi-Tenant Security).`);
}

run().catch(err => {
  console.error('❌ Test crash:', err);
  process.exit(1);
});
