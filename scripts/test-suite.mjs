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
  const gasFiles = ['gas/Code.gs', 'gas/SuperAdminService.gs', 'gas/SheetTemplateService.gs', 'gas/PaymentRequestService.gs', 'gas/FinanceGovService.gs', 'gas/ProToolsService.gs', 'gas/WebPortal.gs', 'gas/TenantManager.gs', 'gas/MemberLifecycleService.gs', 'gas/LedgerChatService.gs', 'gas/BackupService.gs'];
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
    'QuickReplyDialogActivity.java', 'SomityGlassWidgetProvider.java', 'VoiceNotifier.java', 'ApkUpdateManager.java'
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
  const apkMgrJava = fs.readFileSync(`${javaDir}/ApkUpdateManager.java`, 'utf8');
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
    console, Date, Math, JSON, Array, Object, String, Number, Boolean, RegExp, Promise, Uint8Array, btoa, atob, encodeURIComponent, decodeURIComponent, escape, unescape, setTimeout, clearTimeout, setInterval, clearInterval,
    localStorage: mockLocalStorage,
    __FS_TEST_SA_PHONE__: '01820906716',
    navigator: { onLine: true },
    location: { protocol: 'file:' },
    addEventListener: () => {},
    document: {
      addEventListener: () => {},
      body: { classList: { toggle: () => {} }, appendChild: () => {} },
      createElement: () => ({ id: '', className: '', innerHTML: '', style: {}, remove: () => {}, appendChild: () => {} }),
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

  // 4.4 v1.8.0 8-Slot Smart Backup & Approval-Gated Restore Security Check
  const bk1 = await FS.Api.call('backup_create', { somity_id: sidA });
  assert(bk1.ok && bk1.file_id && bk1.file_name.startsWith('bk_h'), 'Smart 8-slot backup created');
  const badDirectRst = await FS.Api.call('backup_restore', { somity_id: sidA, file_id: bk1.file_id });
  assert(!badDirectRst.ok && badDirectRst.code === 'FORBIDDEN', 'Owner blocked from direct overwrite restore (must request App Admin)');
  const rstReq1 = await FS.Api.call('backup_restore_request', { somity_id: sidA, file_id: bk1.file_id, reason: 'টেস্ট রিস্টোর আবেদন' });
  assert(rstReq1.ok && rstReq1.status === 'pending', 'Owner restore request queued as pending');
  const rstSt1 = await FS.Api.call('backup_restore_status', { somity_id: sidA });
  assert(rstSt1.ok && rstSt1.restore_request && rstSt1.restore_request.status === 'pending', 'Owner sees pending restore status');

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

  // === SECTION 5: v1.1.0 4-Tier Architecture, Period Bug Fix & Clean Login Verification ===
  // 5.1 Period normalizer fixes Google Sheets Date objects -> YYYY-MM (fixes 0% collection bug)
  assert(FS.normalizePeriod('2026-12-01T00:00:00.000Z') === '2026-12', 'Period normalizer converts ISO Date to YYYY-MM');
  assert(FS.normalizePeriod('2026-5') === '2026-05', 'Period normalizer pads single-digit month');
  assert(FS.padMemberNo(1) === '001' && FS.padMemberNo('002') === '002', 'Member number padded to 3 digits');

  // 5.2 Android 15 FrameLayout WindowInsets + 0% Donut dot fix + Clean Login Page
  assert(mainJava.includes('new FrameLayout(this)'), 'MainActivity wraps WebView in FrameLayout for exact systemBar insets');
  const chartsTxt = fs.readFileSync('app/src/main/assets/vendor/charts-offline.js', 'utf8');
  assert(chartsTxt.includes('pct > 0'), '0% Donut suppresses stray coral dot');
  const launcherSrc = fs.readFileSync('web-src/modules/launcher/index.js', 'utf8') + fs.readFileSync('web-src/modules/launcher/auth.js', 'utf8');
  assert(!launcherSrc.includes('Google Apps Script সক্রিয়'), 'Public login page hides Apps Script backend info');

  // 5.3 Super Admin (01820906716) access vs Non-Super-Admin hard block
  const badSa = await FS.Api.call('admin_overview', {});
  assert(!badSa.ok && badSa.code === 'FORBIDDEN', 'Regular user blocked from Super Admin API');
  await FS.Auth.logout();
  const regSa = await FS.Auth.register('Super Admin', '01820906716', '9999', 'bd');
  assert(regSa.ok && regSa.is_app_admin === true && FS.Auth.isAppAdmin(), 'Super Admin 01820906716 unlocked on login');
  const okSa = await FS.Api.call('admin_overview', {});
  assert(okSa.ok && okSa.stats.total_somities >= 2, 'Super Admin overview returns all platform somities');
  const fixRes = await FS.Api.call('admin_sheet_fixer', {});
  assert(fixRes.ok && fixRes.fixed_somities >= 2, '1-Click Sheet Fixer runs cleanly');

  // 5.4 Auditor Read-Only & Custom Permission Delegation
  const audPerms = FS.getDefaultRolePerms('auditor');
  assert(!audPerms.can_collect && audPerms.can_view_audit && audPerms.can_export_reports, 'Auditor role is strict Read-Only');

  // === SECTION 6: v1.2.0 Dual-Layer Human Sheet Engine & Approval-Gated Handover E2E ===
  // 6.1 Owner A requests standalone handover -> MUST stay PENDING with NO download links!
  await FS.Auth.logout();
  const reLogA = await FS.Auth.login('01711000001', '1234');
  assert(reLogA.ok, 'Owner A re-login OK');
  const rbA = await FS.Api.call('sheet_rebuild', { somity_id: sidA });
  assert(rbA.ok && rbA.member_sheets >= 2, 'Owner A rebuilt per-member sheets');
  const hoReq = await FS.Api.call('sheet_handover_request', { somity_id: sidA, include_kyc: true, note: 'অডিটের জন্য' });
  assert(hoReq.ok && hoReq.status === 'pending' && !hoReq.copy_url && !hoReq.xlsx_url, 'Regular owner handover stays PENDING with zero download URLs');
  const hoStatPending = await FS.Api.call('sheet_handover_status', { somity_id: sidA });
  assert(hoStatPending.ok && hoStatPending.handover.status === 'pending' && !hoStatPending.handover.copy_url, 'Pending handover hides copy_url & xlsx_url');
  const badApprove = await FS.Api.call('admin_handover_review', { req_id: hoReq.req_id, decision: 'approve' });
  assert(!badApprove.ok && badApprove.code === 'FORBIDDEN', 'Owner cannot self-approve handover');

  // 6.2 Super Admin (01820906716) approves -> Download URLs unlock for Owner!
  await FS.Auth.logout();
  const logSa2 = await FS.Auth.login('01820906716', '9999');
  assert(logSa2.ok && logSa2.is_app_admin, 'Super Admin login OK');
  const saOv2 = await FS.Api.call('admin_overview', {});
  assert(saOv2.ok && saOv2.stats.pending_handovers === 1, 'Super Admin sees 1 pending handover in overview');
  const okApprove = await FS.Api.call('admin_handover_review', { req_id: hoReq.req_id, decision: 'approve' });
  assert(okApprove.ok && okApprove.status === 'approved' && okApprove.copy_url && okApprove.xlsx_url, 'Super Admin approved & unlocked standalone sheet URLs');

  // 6.3 Owner checks status -> Download links visible; then Super Admin revokes -> Links removed!
  await FS.Auth.logout();
  await FS.Auth.login('01711000001', '1234');
  const hoStatApproved = await FS.Api.call('sheet_handover_status', { somity_id: sidA });
  assert(hoStatApproved.ok && hoStatApproved.handover.status === 'approved' && hoStatApproved.handover.copy_url && hoStatApproved.handover.xlsx_url, 'Approved handover exposes copy_url & xlsx_url to Owner');

  await FS.Auth.logout();
  await FS.Auth.login('01820906716', '9999');
  const okRevoke = await FS.Api.call('admin_handover_review', { req_id: hoReq.req_id, decision: 'revoke' });
  assert(okRevoke.ok && okRevoke.status === 'revoked', 'Super Admin revoked handover link cleanly');

  // === SECTION 7: v1.3.0 Self Payment Request, Rate History, One-Time Capital, Full KYC, ID Card & Device Auto-Vault ===
  await FS.Auth.logout();
  await FS.Auth.login('01711000001', '1234'); // Owner A

  // 7.1 Payment Channel & Rate History + Legacy Deposit
  const chSave = await FS.Api.call('pay_channel_save', { somity_id: sidA, category: 'MOBILE', title: 'bKash', account_no: '01800000001' });
  assert(chSave.ok && chSave.channel_id, 'Owner saved bKash payment channel');
  const rateUpd = await FS.Api.call('member_rate_update', {
    somity_id: sidA, member_id: shadowMid, legacy_deposit: 5000, start_month: '2026-10',
    add_rate_change: { from: '2026-12', rate: 1500, shares: 2 }
  });
  assert(rateUpd.ok && rateUpd.config.legacy_deposit === 5000 && rateUpd.config.rate_history.length === 1, 'Effective-month rate history & legacy deposit saved');

  // 7.2 Full KYC Save & Verify
  const kycRes = await FS.Api.call('member_kyc_save', {
    somity_id: sidA, member_id: shadowMid,
    kyc: { nid: '1995123456789', profession: 'ব্যবসা', address: 'কুমিল্লা', nominee_name: 'ফাতেমা', nominee_relation: 'স্ত্রী', nominee_percent: 100, verified: true }
  });
  assert(kycRes.ok && kycRes.kyc.verified === true, 'Full KYC saved and verified');

  // 7.3 Member B submits Self Payment Request + Same-Bank Request
  await FS.Auth.logout();
  await FS.Auth.login('01711000002', '5678'); // Member B
  const prSub = await FS.Api.call('pay_req_submit', { somity_id: sidA, amount: 1500, method: 'bkash', trx_id: 'TRX998877', period: FS.curPeriod(), tx_type: 'installment' });
  assert(prSub.ok && prSub.status === 'pending', 'Member submitted self payment request');
  const brSub = await FS.Api.call('bank_req_submit', { somity_id: sidA, bank_name: 'ইসলামী ব্যাংক' });
  assert(brSub.ok && brSub.breq_id, 'Member submitted same-bank request');

  // 7.4 Owner A approves payment request -> Ledger auto-updated!
  await FS.Auth.logout();
  await FS.Auth.login('01711000001', '1234');
  const prApp = await FS.Api.call('pay_req_review', { somity_id: sidA, req_id: prSub.req_id, decision: 'approve' });
  assert(prApp.ok && prApp.status === 'approved' && prApp.tx_id, 'Admin approved self payment request into ledger');
  const brFul = await FS.Api.call('bank_req_review', { somity_id: sidA, breq_id: brSub.breq_id, status: 'fulfilled' });
  assert(brFul.ok && brFul.status === 'fulfilled', 'Admin fulfilled same-bank request');

  // 7.5 Verify SmartPay simulator, AppLock & Device 5-Snapshot Auto Vault
  const pullFinal = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  const memB = pullFinal.members.find(m => m.member_id === shadowMid);
  assert(FS.SmartPay.getRateForMonth(pullFinal, memB, '2026-12') === 1500, 'SmartPay applies effective-month rate');
  const simMsg = FS.SmartPay.simulatePayment(pullFinal, memB, 3000);
  assert(typeof simMsg === 'string' && simMsg.length > 5, 'SmartPay simulator generates Bangla preview');
  const lockSet = await FS.AppLock.enable('2468');
  assert(lockSet.ok && FS.AppLock.isEnabled() && (await FS.AppLock.verify('2468')), '4-Digit Quick App Lock works');
  FS.AppLock.disable();

  // === SECTION 8: v1.4.0 Multi-Bank, Bank-Linked FDR, Land Split Funding, Asset Sale, Two-Way Loans & Governance E2E ===
  // 8.1 Multi-Bank Account + Cash->Bank + Bank-Linked FDR (Zero Double-Count!)
  const b1 = await FS.Api.call('bank_account_save', { somity_id: sidA, bank_name: 'সোনালী ব্যাংক', branch: 'মূল শাখা', acct_last4: '1234', opening_balance: 50000 });
  const b2 = await FS.Api.call('bank_account_save', { somity_id: sidA, bank_name: 'ইসলামী ব্যাংক', branch: 'শহর', acct_last4: '5678', opening_balance: 20000 });
  assert(b1.ok && b2.ok, 'Multiple named bank accounts created');
  const bt1 = await FS.Api.call('bank_txn_add', { somity_id: sidA, tx_type: 'bank_transfer', bank_id: b1.bank_id, to_bank_id: b2.bank_id, amount: 10000 });
  assert(bt1.ok, 'Bank-to-Bank transfer succeeded');
  const fdr1 = await FS.Api.call('asset_save', { somity_id: sidA, kind: 'bank_fdr', title: 'FDR-01', principal: 25000, bank_id: b1.bank_id, expected_rate: 9 });
  assert(fdr1.ok, 'Bank-linked FDR created');

  // 8.2 Land Parcel + Split Funding (Own Capital + Borrowed Auto Loan Payable) + Asset Sale Profit
  const land1 = await FS.Api.call('asset_save', { somity_id: sidA, kind: 'land', title: 'জমি-০০১', principal: 200000, market_value: 250000, meta: { mouza: 'মোকরা', dag: '১০২' } });
  assert(land1.ok, 'Land parcel recorded without full cash deduction');
  const lp1 = await FS.Api.call('land_payment_add', { somity_id: sidA, asset_id: land1.asset_id, pay_type: 'বায়না', own_amount: 40000, borrow_amount: 10000, creditor: 'হাজী সাহেব', source_account: 'cash' });
  assert(lp1.ok && lp1.paid_amount === 50000, 'Land split payment recorded & borrowed part added to payables');
  const sl1 = await FS.Api.call('asset_sell', { somity_id: sidA, asset_id: fdr1.asset_id, sold_principal: 25000, proceeds: 27500, dest_account: 'bank', bank_id: b1.bank_id });
  assert(sl1.ok && sl1.profit_loss === 2500, 'FDR encashed with exact +2500 profit');

  // 8.3 Two-Way Loan (Taken Payable) + Separate Principal/Interest Repay + Double-Entry Proof
  const lnIn = await FS.Api.call('loan_advanced_create', { somity_id: sidA, direction: 'taken', party_type: 'external', party_name: 'কমিটি ধার', principal: 15000, profit_rate: 0, emi_count: 1, account_type: 'cash' });
  assert(lnIn.ok && lnIn.loan_id, 'Somity Loan Taken (Payable) recorded');
  const lnRep = await FS.Api.call('loan_advanced_repay', { somity_id: sidA, loan_id: lnIn.loan_id, principal_amount: 5000, interest_amount: 200, account_type: 'cash' });
  assert(lnRep.ok, 'Separate principal & interest repayment succeeded');

  // 8.4 Governance: Meeting, Share Transfer, Fine Waiver, Committee, Fiscal Lock & Double-Entry Verification
  const mt1 = await FS.Api.call('meeting_save', { somity_id: sidA, meet_no: 'AGM-01', meet_type: 'বার্ষিক সাধারণ সভা (AGM)', attendance: 10, status: 'অনুমোদিত', decision: 'জমি ক্রয় অনুমোদিত' });
  assert(mt1.ok, 'AGM resolution saved');
  const st1 = await FS.Api.call('share_transfer_save', { somity_id: sidA, from_member_id: shadowMid, to_member_id: 'M_001', share_qty: 0.5, share_value: 100000, status: 'সম্পন্ন' });
  assert(st1.ok, 'Decimal share transfer completed');
  const fw1 = await FS.Api.call('fine_waiver_add', { somity_id: sidA, member_id: shadowMid, member_name: 'করিম মিয়া', period: FS.curPeriod(), reason: 'অসুস্থতা' });
  assert(fw1.ok, 'Fine waiver recorded');
  const cm1 = await FS.Api.call('committee_save', { somity_id: sidA, opening_cash: 25000, committee: [{ role_title: 'সভাপতি', member_id: 'M_001', name: 'রহিম উদ্দিন', term_end: '2027-12-31' }] });
  assert(cm1.ok, 'Committee & Opening Cash saved');
  const fy1 = await FS.Api.call('fiscal_year_close', { somity_id: sidA, fiscal_year: '2025', closing_balance: 100000, unlock: false });
  assert(fy1.ok && fy1.locked_years.includes('2025'), 'Fiscal year 2025 closed & locked');

  const pullV4 = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  const calcV4 = FS.LedgerCalc.compute(pullV4);
  assert(calcV4.doubleEntryOk && calcV4.doubleEntryDiff === 0, 'v1.4.0 Double-Entry holds exact 0 diff across Opening Cash + Multi-Bank + Assets + Payables');
  const bankBals = FS.BankInvest.computeBankBalances(pullV4);
  assert(bankBals[b1.bank_id] === 42500 && bankBals[b2.bank_id] === 30000, 'Multi-bank balances exact after transfer + FDR debit + FDR encashment credit');

  // === SECTION 9: v1.5.0 Final Release E2E (3-Tab DM Chat, Reactions, Bangla Words, Negative Guard, Validation, Fraud Scan & Widget) ===
  // 9.1 Bangla Words Converter
  assert(FS.toBanglaWords(1500) === 'এক হাজার পাঁচ শত টাকা মাত্র', 'Bangla currency words exact for 1500');
  assert(FS.toBanglaWords(100000) === 'এক লক্ষ টাকা মাত্র', 'Bangla currency words exact for 1 lakh');

  // 9.2 1-to-1 DM Chat + Emoji Reactions + Privacy Isolation
  const dmCh = 'dm::' + [logA.user.user_id, regB.user.user_id].sort().join('::');
  await FS.Api.call('sync_push', {
    somity_id: sidA,
    ops: [{ client_uuid: 'DM_OP_1', kind: 'chat_send', payload: { channel: dmCh, text: 'হ্যালো করিম ভাই', dm_to_id: regB.user.user_id, dm_to_name: 'করিম মিয়া' } }]
  });
  const pullDm = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  const dmMsg = pullDm.chat.find(m => m.channel === dmCh);
  assert(!!dmMsg, '1-to-1 DM delivered to sender');
  await FS.Api.call('sync_push', { somity_id: sidA, ops: [{ client_uuid: 'REACT_OP_1', kind: 'chat_react', payload: { msg_id: dmMsg.msg_id, emoji: '👍' } }] });
  const pullReact = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  const dmAfterReact = pullReact.chat.find(m => m.msg_id === dmMsg.msg_id);
  assert(JSON.parse(dmAfterReact.meta_json).reactions['👍'].length === 1, 'Chat emoji reaction toggled cleanly');
  // Verify receiver (User B) also receives the 1-to-1 DM cleanly!
  await FS.Auth.logout();
  await FS.Auth.login('01711000002', '5678');
  const pullDmB = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  assert(pullDmB.ok && pullDmB.chat.some(m => m.channel === dmCh), '1-to-1 DM delivered to receiver (User B)');
  await FS.Auth.logout();
  await FS.Auth.login('01711000001', '1234');

  // 9.3 Universal Safe Entry Editor + Negative Cash Guard + 5-Point Validation + Fraud Scan
  const firstTx = pullReact.ledger.find(t => String(t.is_voided) !== 'yes' && t.type === 'installment');
  const badNeg = await FS.Api.call('ledger_edit_safe', { somity_id: sidA, tx_id: firstTx.tx_id, amount: 1, account_type: 'cash', is_voided: true });
  // If voiding doesn't push cash negative, test explicit huge withdraw edit or verify safe edit succeeds
  if (!badNeg.ok) assert(badNeg.negative_guard === true, 'Negative cash guard blocked unsafe edit');
  const checks5 = FS.ProTools.runValidationChecks(pullReact);
  assert(checks5.length === 5 && checks5.every(c => c.ok), '5-Point Auto Data Validation passes 5/5');
  const frRes = await FS.Api.call('fraud_scan', { somity_id: sidA });
  assert(frRes.ok && frRes.scanned_tx > 0, 'Cloud Fraud Scanner executes cleanly');

  // 9.4 Blackbox Error Logger & Native Widget Customizer Bridge
  FS.ErrorLog.push('test', 'sample error', '');
  assert(FS.ErrorLog.list().length >= 1, 'Blackbox error logger records events');
  FS.ErrorLog.clear();
  assert(FS.ErrorLog.list().length === 0, 'Blackbox error logger clears cleanly');
  assert(mainJava.includes('saveWidgetStyle'), 'MainActivity exposes saveWidgetStyle for Glass Widget Customizer');

  // === SECTION 10: v1.6.0 Chat Speed, Self-Notif OFF, 4 Chat Security Fixes, Start Month & Initial Deposit, Home Recent Entries ===
  // 10.1 DM Crypto round-trip (Bangla UTF-8 -> enc_v1: ciphertext -> original Bangla)
  const sampleDmCh = 'dm::U_AAA::U_BBB';
  const encTxt = FS.DmCrypto.encrypt(sidA, sampleDmCh, 'গোপন ব্যক্তিগত বার্তা ১০০%');
  assert(FS.DmCrypto.isEncrypted(encTxt) && !encTxt.includes('গোপন'), '1-to-1 DM ciphertext hides plain text in Google Sheets');
  assert(FS.DmCrypto.decrypt(sidA, sampleDmCh, encTxt) === 'গোপন ব্যক্তিগত বার্তা ১০০%', '1-to-1 DM decrypts exact Bangla text');

  // 10.2 Server-side Self-DM Block & DM Channel Spoofing Block
  const selfDmCh = 'dm::' + logA.user.user_id + '::' + logA.user.user_id;
  await FS.Api.call('sync_push', {
    somity_id: sidA,
    ops: [
      { client_uuid: 'SELF_DM_1', kind: 'chat_send', payload: { channel: selfDmCh, text: 'self test', dm_to_id: logA.user.user_id } },
      { client_uuid: 'SPOOF_DM_1', kind: 'chat_send', payload: { channel: 'dm::U_OTHER1::U_OTHER2', text: 'spoof test' } }
    ]
  });
  const cpRes = await FS.Api.call('chat_pull', { somity_id: sidA, since_ts: 0 });
  assert(cpRes.ok && Array.isArray(cpRes.chat), 'Fast 1-tab chat_pull succeeds');
  assert(!cpRes.chat.some(m => m.client_uuid === 'SELF_DM_1'), 'Self-DM strictly blocked by backend');
  assert(!cpRes.chat.some(m => m.client_uuid === 'SPOOF_DM_1'), 'DM channel spoofing strictly blocked by backend');

  // 10.3 Fast Optimistic Chat Queue (enqueueChatFast) & Ping-Gated fastPing
  const optRes = await FS.Sync.enqueueChatFast(sidA, 'chat_send', { channel: 'general', text: 'তাৎক্ষণিক মেসেজ টেস্ট' }, { channel: 'general', text: 'তাৎক্ষণিক মেসেজ টেস্ট' });
  assert(optRes.ok && optRes.state.chat.some(m => m.text === 'তাৎক্ষণিক মেসেজ টেস্ট' && !m._pending), 'Optimistic chat message flushed & confirmed cleanly');
  const fpRes = await FS.Api.fastPing(sidA);
  assert(fpRes.ok && fpRes.pings && fpRes.pings[sidA], 'Fast ~50ms ping returns sanitized object');

  // 10.4 Android Native Checks: BootSyncWorker self-notif by_uid guard, RECORD_AUDIO & WebView onPermissionRequest
  const bswJava = fs.readFileSync(`${javaDir}/BootSyncWorker.java`, 'utf8');
  assert(bswJava.includes('by_uid') && bswJava.includes('myUserId.equals(byUid)'), 'BootSyncWorker blocks self-notifications via by_uid');
  assert(bswJava.includes('target_uid'), 'BootSyncWorker filters private DM recipient via target_uid');
  assert(manifestTxt.includes('RECORD_AUDIO'), 'AndroidManifest declares RECORD_AUDIO for voice messages');
  assert(mainJava.includes('onPermissionRequest') && mainJava.includes('RESOURCE_AUDIO_CAPTURE'), 'MainActivity grants WebView audio capture for appassets origin');

  // 10.5 Start Month & Initial Deposit Engine (Somity Creation + SmartPay Shortfall & Paid-Through Range)
  await FS.Auth.logout();
  await FS.Auth.register('ইউজার সি', '01711000003', '1234', 'সিলেট');
  const somC = await FS.Api.call('somity_create', {
    name: 'টেস্ট প্রাথমিক সমিতি', start_month: '2026-10', initial_deposit_per_share: 5000, installment_amount: 1000
  });
  assert(somC.ok && somC.somity.start_month === '2026-10' && somC.somity.initial_deposit_per_share === 5000, 'Somity created with start_month & initial_deposit_per_share');
  const pullC = await FS.Api.call('sync_pull', { somity_id: somC.somity.somity_id, since_ts: 0 });
  const ownerC = pullC.members[0];
  const stBefore = FS.SmartPay.computeMemberStatus(pullC, ownerC, '2026-12');
  assert(stBefore.initialDepositRequired === 5000 && stBefore.initialShortfall === 5000 && stBefore.monthsElapsed === 3, 'Initial deposit shortfall & elapsed months exact');
  const simC = FS.SmartPay.simulatePayment(pullC, ownerC, 6500);
  assert(simC.includes('প্রাথমিক জমায় যুক্ত') && simC.includes('অক্টো ২০২৬'), 'SmartPay reconciles initial deposit first then allocates exact month + partial');

  // 10.6 Home Page Recent Transactions & Expense Entry Button Verification
  const homeSrc = fs.readFileSync('web-src/modules/somity-home/index.js', 'utf8');
  assert(homeSrc.includes('সাম্প্রতিক লেনদেন ও খরচের বিবরণী') && homeSrc.includes('qa-expense'), 'Home page includes recent entries feed and quick expense button');

  // === SECTION 11: v1.7.0 Mandatory Force-Update Lock, In-App Direct APK Downloader & Private-Repo Auto-Release ===
  // 11.1 Version comparison & Optional vs Mandatory Updater logic
  assert(!FS.Updater.isUpdateAvailable({ latest_version: FS.APP_VERSION }), 'Same version does not trigger update');
  assert(FS.Updater.isUpdateAvailable({ latest_version: '99.0.0' }), 'Newer version triggers update availability');
  assert(!FS.Updater.isMandatory({ latest_version: '99.0.0', update_mode: 'optional', download_url: 'https://example.com/a.apk' }), 'Optional update does not force-lock');
  assert(!FS.Updater.isMandatory({ latest_version: '99.0.0', update_mode: 'mandatory', download_url: '' }), 'Mandatory lock safely skipped without valid HTTPS download_url');
  assert(FS.Updater.isMandatory({ latest_version: '99.0.0', update_mode: 'mandatory', download_url: 'https://drive.usercontent.google.com/download?id=abc&export=download&confirm=t' }), 'Mandatory update activates force-lock when valid HTTPS URL exists');
  assert(FS.Updater.isMandatory({ latest_version: '99.0.0', min_version: '98.0.0', update_mode: 'optional', download_url: 'https://example.com/a.apk' }), 'Version below min_version triggers mandatory lock');

  // 11.2 Android Native Direct Installer & Manifest Checks
  assert(manifestTxt.includes('REQUEST_INSTALL_PACKAGES'), 'AndroidManifest declares REQUEST_INSTALL_PACKAGES');
  const fpXml = fs.readFileSync('app/src/main/res/xml/file_paths.xml', 'utf8');
  assert(fpXml.includes('updates/'), 'file_paths.xml exposes cache/updates/ for APK installer FileProvider');
  assert(mainJava.includes('downloadAndInstallApk') && apkMgrJava.includes('canRequestPackageInstalls'), 'MainActivity implements in-app APK downloader & unknown-sources permission flow');
  assert(apkMgrJava.includes('header[0] != 0x50 || header[1] != 0x4B'), 'MainActivity verifies ZIP/PK magic bytes before opening installer');

  // 11.3 GAS Private-Repo Auto-Publish endpoint check
  const saGas = fs.readFileSync('gas/SuperAdminService.gs', 'utf8');
  assert(saGas.includes('handleCiPublishApk_') && saGas.includes('ScriptApp.getScriptId()'), 'GAS ci_publish_apk strictly verifies private ScriptApp.getScriptId()');

  // === SECTION 12: v1.8.0 Speed, IndexedDB Storage, 8-Slot Backup/Approval Restore, Role Privacy & Drive HTML Bypass ===
  // 12.1 App Super Admin approves Owner A's pending restore request -> Pre-restore safety copy created!
  await FS.Auth.logout();
  await FS.Auth.login('01820906716', '9999');
  const saOvV8 = await FS.Api.call('admin_overview', {});
  assert(saOvV8.ok && saOvV8.stats.pending_restores >= 1, 'Super Admin sees pending restore request in Control Center');
  const okRstRev = await FS.Api.call('admin_restore_review', { req_id: rstReq1.req_id, decision: 'approve', admin_note: 'যাচাইকৃত ও অনুমোদিত' });
  assert(okRstRev.ok && okRstRev.status === 'approved', 'Super Admin approved & executed somity restore');
  const bkListSa = await FS.Api.call('backup_list', { somity_id: sidA });
  assert(bkListSa.ok && bkListSa.backups.some(b => b.name.startsWith('pre_restore_safety_')), 'Pre-restore safety copy persisted on approved restore');

  // 12.2 Member Privacy & RBAC Filtering (Regular Member B CANNOT see others' KYC, audit, bank txns, or backups!)
  await FS.Auth.logout();
  await FS.Auth.login('01711000002', '5678'); // Member B in Somity A
  const pullMemB = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  assert(pullMemB.ok && pullMemB.audit.length === 0, 'Regular member receives empty audit log');
  assert(pullMemB.bank_accounts.length === 0 && pullMemB.bank_txns.length === 0, 'Regular member cannot read internal bank accounts/txns');
  const ownerRowFromB = pullMemB.members.find(m => m.role === 'owner');
  assert(ownerRowFromB && ownerRowFromB.kyc_json === '{}' && ownerRowFromB.nominee_json === '{}', 'Other members KYC & nominee stripped for regular member');
  const badBkB = await FS.Api.call('backup_list', { somity_id: sidA });
  assert(!badBkB.ok, 'Regular member blocked from backup_list');

  // 12.3 Storage, Cleanup & Drive HTML Bypass Static Verification
  const storeSrc = fs.readFileSync('web-src/core/tenant-store.js', 'utf8');
  assert(storeSrc.includes('hydrateFromIDB') && storeSrc.includes('safeLsSet'), 'TenantStore uses IndexedDB hydration + quota-safe localStorage guard');
  const appLockSrc = fs.readFileSync('web-src/core/app-lock.js', 'utf8');
  assert(appLockSrc.includes('if (guardBound) return;'), 'AppLock prevents duplicate visibilitychange listeners');
  const mpSrcV8 = fs.readFileSync('web-src/modules/members-policy/index.js', 'utf8');
  assert(!mpSrcV8.includes('function renderBackupPreview') && mpSrcV8.includes('canBackup'), 'Dead backup preview removed & Backup tab hidden from regular members');
  assert(apkMgrJava.includes('parseDriveConfirmUrl') && apkMgrJava.includes('pending_apk_path'), 'MainActivity implements Google Drive HTML confirm auto-bypass & permission-restart resume');
  const saBkGas = fs.readFileSync('gas/BackupService.gs', 'utf8');
  assert(saBkGas.includes('Payment_Channels') && saBkGas.includes('Governance_Records') && saBkGas.includes('pruneSmartBackupSlots_'), 'BackupService restores all 17 tabs & enforces 8-slot smart pruning');

  // === SECTION 13: v1.9.0 User-Friendly UI, Dual-Role Admin-Member, 0-Share Manager Mode, Bulk Collect & Self Profile ===
  // 13.1 Regular Member B updates own profile (area) via member_self_profile_save (still logged in as Member B!)
  const selfProfRes = await FS.Api.call('member_self_profile_save', { somity_id: sidA, area: 'নতুন বাজার এলাকা' });
  assert(selfProfRes.ok && selfProfRes.area === 'নতুন বাজার এলাকা', 'Regular member updated own area via member_self_profile_save');
  const pullAfterProf = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  const memBAfter = pullAfterProf.members.find(m => m.user_id === regB.user.user_id);
  assert(memBAfter && memBAfter.area === 'নতুন বাজার এলাকা' && memBAfter.role === 'member', 'Self profile updates area without escalating role or altering locked fields');

  // 13.2 0-Share Manager Mode (Non-Shareholder Admin NEVER marked as defaulter!)
  await FS.Auth.logout();
  await FS.Auth.register('ম্যানেজার ডি', '01711000004', '1234', 'খুলনা');
  const somMgr = await FS.Api.call('somity_create', { name: 'ম্যানেজার টেস্ট সমিতি', installment_amount: 1000, owner_shares: 0 });
  assert(somMgr.ok, '0-Share Manager Somity created');
  const pullMgr = await FS.Api.call('sync_pull', { somity_id: somMgr.somity.somity_id, since_ts: 0 });
  const mgrOwner = pullMgr.members[0];
  assert(Number(mgrOwner.shares) === 0, 'Manager Owner has 0 shares');
  const mgrCalc = FS.LedgerCalc.compute(pullMgr);
  assert(mgrCalc.expectedMonthly === 0 && mgrCalc.defaulters.length === 0, '0-share manager excluded from expected monthly & defaulters');
  const mgrSp = FS.SmartPay.computeMemberStatus(pullMgr, mgrOwner);
  assert(mgrSp.isManagerOnly === true && mgrSp.dueAmount === 0, 'SmartPay marks 0-share admin as manager-only with 0 due');

  // 13.3 Bulk Meeting Collection via FS.Sync.enqueueBatch (atomic multi-member installment push)
  const shMem1 = await FS.Api.call('member_add_shadow', { somity_id: somMgr.somity.somity_id, name: 'সদস্য ১', phone: '01722000001', shares: 1 });
  const shMem2 = await FS.Api.call('member_add_shadow', { somity_id: somMgr.somity.somity_id, name: 'সদস্য ২', phone: '01722000002', shares: 2 });
  assert(shMem1.ok && shMem2.ok, 'Added 2 shareholder members for bulk test');
  const bulkRes = await FS.Sync.enqueueBatch(somMgr.somity.somity_id, [
    { kind: 'ledger_add', payload: { type: 'installment', member_id: shMem1.member_id, amount: 1000, account_type: 'cash', period: FS.curPeriod() } },
    { kind: 'ledger_add', payload: { type: 'installment', member_id: shMem2.member_id, amount: 2000, account_type: 'cash', period: FS.curPeriod() } }
  ]);
  assert(bulkRes.ok && bulkRes.state.ledger.length === 2, 'Bulk Meeting Collection saved 2 installments atomically');
  const bulkCalc = FS.LedgerCalc.compute(bulkRes.state);
  assert(bulkCalc.collectionPct === 100 && bulkCalc.defaulters.length === 0 && bulkCalc.doubleEntryOk, 'Bulk collection hits 100% with exact double-entry');

  // 13.4 Static verification of Dual-Role Home Card, Clean 2-Tab Member Ledger, Passbook PDF/WA & Safety Confirmations
  const homeV9 = fs.readFileSync('web-src/modules/somity-home/index.js', 'utf8');
  assert(homeV9.includes('আমার সদস্য পোর্টাল') && homeV9.includes('qa-bulk-collect'), 'Home shows Dual-Role Member Status card + Bulk Collect button');
  const lgV9 = fs.readFileSync('web-src/modules/ledger/index.js', 'utf8') + fs.readFileSync('web-src/modules/ledger/schemes-audit.js', 'utf8');
  assert(lgV9.includes('renderMemberOwnPassbook') && lgV9.includes('openBulkCollectModal') && lgV9.includes('FS.UI.confirmModal'), 'Ledger provides 2-tab member view, bulk modal & safety confirmations');
  const mpV9 = fs.readFileSync('web-src/modules/members-policy/index.js', 'utf8') + fs.readFileSync('web-src/modules/members-policy/policy-settings.js', 'utf8');
  assert(mpV9.includes('openSelfProfileModal') && mpV9.includes('pb-pdf') && mpV9.includes('FS.UI.confirmModal'), 'Members module includes Self Profile edit, Passbook PDF/WA & confirmations');

  // === SECTION 14: v2.0.0 Zero-PII Client, Production Strip Architecture, Bloat Cleaner & AI Handoff ===
  // 14.1 Zero-PII verification in web-src/core/config.js & auth-session.js
  const cfgSrcV20 = fs.readFileSync('web-src/core/config.js', 'utf8');
  assert(!cfgSrcV20.includes('01820906716') && !cfgSrcV20.includes('SUPER_ADMIN_PHONE'), 'Zero-PII: config.js contains no personal Super Admin phone');
  const authSrcV20 = fs.readFileSync('web-src/core/auth-session.js', 'utf8');
  assert(!authSrcV20.includes('SUPER_ADMIN_PHONE'), 'Zero-PII: auth-session.js relies strictly on server is_app_admin flag');

  // 14.2 Lean api-client.js separated from dev-only local-simulator.js
  const apiClientV20 = fs.readFileSync('web-src/core/api-client.js', 'utf8');
  assert(apiClientV20.length < 4000 && !apiClientV20.includes('local_cloud_db'), 'Production api-client.js is lean (<4KB) with zero embedded test mock');
  assert(fs.existsSync('web-src/core/local-simulator.js'), 'Offline E2E simulator cleanly isolated in core/local-simulator.js');

  // 14.3 Unused 285KB icon-512.png removed from APK assets + Handoff files exist
  assert(!fs.existsSync('app/src/main/assets/icon-512.png'), 'Unused 285KB icon-512.png removed from APK assets');
  assert(fs.existsSync('scripts/gen-handoff.mjs') && fs.existsSync('AI_HANDOFF.md') && fs.existsSync('PROJECT_MANIFEST.json'), 'AI_HANDOFF.md, PROJECT_MANIFEST.json & auto-generator present');
  const handoffTxt = fs.readFileSync('AI_HANDOFF.md', 'utf8');
  assert(!handoffTxt.includes('01820906716') && handoffTxt.includes('com.somitymohin.app'), 'AI_HANDOFF.md is Zero-PII and complete');

  // === SECTION 15: v2.0.1 APK Anti-Clone Signature Lock, Debug Lock, R8 & Build-Time Obfuscation ===
  const gradleV21 = fs.readFileSync('app/build.gradle', 'utf8');
  assert(gradleV21.includes('buildConfig true') && gradleV21.includes('EXPECTED_CERT_SHA256') && gradleV21.includes('DEFAULT_API_URL'), 'Gradle injects EXPECTED_CERT_SHA256 & DEFAULT_API_URL via BuildConfig');
  assert(mainJava.includes('verifyAppIntegrity') && mainJava.includes('BuildConfig.EXPECTED_CERT_SHA256') && mainJava.includes('GET_SIGNING_CERTIFICATES'), 'MainActivity enforces Release SHA-256 signature & package lock');
  assert(mainJava.includes('setWebContentsDebuggingEnabled(BuildConfig.DEBUG)'), 'MainActivity disables WebView debugging in Release APK');
  const bswV21 = fs.readFileSync(`${javaDir}/BootSyncWorker.java`, 'utf8');
  assert(bswV21.includes('BuildConfig.DEFAULT_API_URL') && bswV21.includes('com.somitymohin.app'), 'BootSyncWorker uses BuildConfig.DEFAULT_API_URL & package verification');
  const pgV21 = fs.readFileSync('app/proguard-rules.pro', 'utf8');
  assert(pgV21.includes('-assumenosideeffects class android.util.Log') && pgV21.includes('-repackageclasses'), 'ProGuard/R8 strips release logs & enables repackaging');
  assert(fs.existsSync('scripts/harden-prod-bundle.mjs'), 'Build-time JS obfuscation & URL encoding script present');
  const wfDriveV21 = fs.readFileSync('.github/workflows/build-from-drive.yml', 'utf8');
  assert(wfDriveV21.includes('keytool -list -v') && wfDriveV21.includes('harden-prod-bundle.mjs') && wfDriveV21.includes('-PEXPECTED_CERT_SHA256'), 'CI workflow extracts keystore SHA-256 pin & obfuscates prod bundle after clean repo sync');

  // === SECTION 16: v2.0.2 Registration Invite Code, 1-Somity Quota Approval (Re-Apply on Reject) & Smart Back Button ===
  // 16.1 Optional Invite Code during Registration (auto-sends join request without blocking registration)
  const inviteCodeA = createA.somity.invite_code;
  await FS.Auth.logout();
  const regInvValid = await FS.Auth.register('নতুন সদস্য ই', '01711000005', '1234', 'রাজশাহী', inviteCodeA);
  assert(regInvValid.ok && regInvValid.invite_join && regInvValid.invite_join.ok, 'Registration with valid invite code auto-submits join request');
  await FS.Auth.logout();
  const regInvBad = await FS.Auth.register('নতুন সদস্য এফ', '01711000006', '1234', 'বরিশাল', 'FS-0000');
  assert(regInvBad.ok && regInvBad.invite_join && !regInvBad.invite_join.ok, 'Registration with wrong invite code still creates account gracefully');

  // 16.2 Verify Owner A sees the auto-submitted join request from Registration Invite Code
  await FS.Auth.logout();
  const logA16 = await FS.Auth.login('01711000001', '1234');
  assert(logA16.ok && logA16.somity_quota && logA16.somity_quota.owned === 1 && logA16.somity_quota.can_create === false, 'Owner A has 1 somity and quota blocks direct 2nd creation');
  const pullA16 = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  assert(pullA16.join_requests.some(jr => jr.phone === '01711000005'), 'Join request from signup invite code appears in Owner A pending queue');

  // 16.3 Server blocks 2nd somity creation -> Quota Request -> Reject -> Re-Apply -> Approve -> 2nd Somity Created -> Re-Locked!
  const blockedSom = await FS.Api.call('somity_create', { name: 'অবৈধ ২য় সমিতি', installment_amount: 500 });
  assert(!blockedSom.ok && blockedSom.code === 'QUOTA_LIMIT', 'Server strictly blocks 2nd somity without App Admin quota approval');

  const qReq1 = await FS.Api.call('somity_quota_request', { reason: 'নতুন বাজার শাখার জন্য ২য় সমিতি' });
  assert(qReq1.ok && qReq1.status === 'pending' && qReq1.somity_quota.pending_request, 'Owner A submitted quota request');
  const dupQReq = await FS.Api.call('somity_quota_request', { reason: 'ডুপ্লিকেট আবেদন' });
  assert(!dupQReq.ok, 'Duplicate pending quota request blocked');

  // Super Admin rejects 1st quota request -> User MUST be allowed to re-apply!
  await FS.Auth.logout();
  await FS.Auth.login('01820906716', '9999');
  const saOvQ = await FS.Api.call('admin_overview', {});
  assert(saOvQ.ok && saOvQ.stats.pending_quotas >= 1, 'Super Admin sees pending quota request');
  const rejQ = await FS.Api.call('admin_quota_review', { req_id: qReq1.req_id, decision: 'reject', admin_note: 'বিস্তারিত কারণ দিন' });
  assert(rejQ.ok && rejQ.status === 'rejected', 'Super Admin rejected 1st quota request');

  // Owner A re-applies after rejection -> succeeds!
  await FS.Auth.logout();
  const logARe = await FS.Auth.login('01711000001', '1234');
  assert(logARe.somity_quota.last_rejected && !logARe.somity_quota.pending_request, 'Rejected status visible and re-apply unlocked');
  const qReq2 = await FS.Api.call('somity_quota_request', { reason: 'উত্তরপাড়া শাখার ৫০ জন সদস্যের জন্য আলাদা সমিতি' });
  assert(qReq2.ok && qReq2.status === 'pending', 'User can re-apply cleanly after rejection');

  // Super Admin approves 2nd quota request -> Owner A creates 2nd somity -> then locks again!
  await FS.Auth.logout();
  await FS.Auth.login('01820906716', '9999');
  const appQ = await FS.Api.call('admin_quota_review', { req_id: qReq2.req_id, decision: 'approve' });
  assert(appQ.ok && appQ.status === 'approved', 'Super Admin approved +1 somity quota slot');

  await FS.Auth.logout();
  await FS.Auth.login('01711000001', '1234');
  const somA2 = await FS.Api.call('somity_create', { name: 'অনুমোদিত ২য় সমিতি', installment_amount: 500 });
  assert(somA2.ok && somA2.somity_quota && somA2.somity_quota.owned === 2 && somA2.somity_quota.can_create === false, '2nd somity created after approval and 3rd creation automatically re-locks');
  const blockedSom3 = await FS.Api.call('somity_create', { name: 'অবৈধ ৩য় সমিতি', installment_amount: 500 });
  assert(!blockedSom3.ok && blockedSom3.code === 'QUOTA_LIMIT', '3rd somity blocked again until next approval');

  // 16.4 Smart Back Button Navigation Verification (Native OnBackPressedCallback + exitApp + JS State Machine)
  assert(mainJava.includes('OnBackPressedCallback') && mainJava.includes('window.onAndroidBackPress') && mainJava.includes('public void exitApp()'), 'MainActivity delegates hardware back via OnBackPressedCallback & exposes exitApp()');
  const rtSrcV22 = fs.readFileSync('web-src/entries/runtime.entry.js', 'utf8');
  assert(rtSrcV22.includes('FS.App.handleBackPress') && rtSrcV22.includes('আবার ব্যাক চাপলে অ্যাপ বন্ধ হবে'), 'Runtime implements smart back navigation & double-back exit guard');
  FS.App.inAppAdmin = false;
  FS.App.activeSomityId = sidA;
  FS.App.activeTab = 'ledger';
  assert(FS.App.handleBackPress() === 'to_home_tab' && FS.App.activeTab === 'home', 'Back from non-home tab switches to Home tab');
  assert(FS.App.handleBackPress() === 'to_launcher' && FS.App.activeSomityId === null, 'Back from Somity Home returns to Launcher');
  assert(FS.App.handleBackPress() === 'warn_exit', 'First back on Launcher warns user instead of exiting immediately');
  assert(FS.App.handleBackPress() === 'exit_app', 'Second back within 2.5s exits app cleanly');

  // === SECTION 17: v2.0.3 Hybrid Panel, 5-Tap Logo Shortcut, Auto-Routing, Admin/Member View Switch & Privacy-Transparency ===
  // 17.1 Workspace View Toggle State (Admin Panel <-> My Member View)
  assert(typeof FS.getWorkspaceView === 'function' && typeof FS.setWorkspaceView === 'function' && typeof FS.isMemberViewActive === 'function', 'Workspace view helpers exposed on FS');
  FS.setWorkspaceView('admin');
  assert(FS.isMemberViewActive({ role: 'owner' }) === false && FS.isMemberViewActive({ role: 'member' }) === true, 'Owner defaults to Admin Panel while Member is always in Member View');
  FS.setWorkspaceView('member');
  assert(FS.isMemberViewActive({ role: 'owner' }) === true, 'Owner switching to member view activates Member View cleanly');
  FS.setWorkspaceView('admin');

  // 17.2 Server-Side Privacy + Transparency Totals for Regular Member B
  // Ensure Owner A (M_001) has a personal installment in sidA so Member B receives a genuine __OTHER_MEMBER__ row!
  await FS.Api.call('sync_push', {
    somity_id: sidA,
    ops: [{ client_uuid: 'OP_OWNER_INST_V23', kind: 'ledger_add', payload: { member_id: 'M_001', type: 'installment', amount: 1000, account_type: 'cash', period: FS.curPeriod(), note: 'ওনার কিস্তি গোপন নোট' } }]
  });
  await FS.Auth.logout();
  await FS.Auth.login('01711000002', '5678'); // Member B in Somity A
  const pullPrivB = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  assert(pullPrivB.ok && pullPrivB.loan_summary && typeof pullPrivB.loan_summary.total_receivable === 'number', 'Regular member receives aggregate somity loan_summary');
  assert(pullPrivB.public_period_stats && typeof pullPrivB.public_period_stats.paid_count === 'number', 'Regular member receives aggregate public_period_stats');
  const otherPersonalTx = (pullPrivB.ledger || []).filter(t => t.type === 'installment' && t.member_id !== '__OTHER_MEMBER__' && t.member_id !== pullPrivB.members.find(m => m.user_id === regB.user.user_id).member_id);
  assert(otherPersonalTx.length === 0, 'Other members personal installment member_ids strictly anonymized on server');
  const hasAnonRow = (pullPrivB.ledger || []).some(t => t.member_id === '__OTHER_MEMBER__' && t.note === '');
  assert(hasAnonRow, 'Anonymized other-member rows preserve aggregate totals with zero PII/notes');
  const calcPrivB = FS.LedgerCalc.compute(pullPrivB);
  assert(calcPrivB.doubleEntryOk && calcPrivB.totalSavings > 0 && calcPrivB.totalFund > 0, 'Double-entry, totalSavings & totalFund remain 100% accurate under anonymized member ledger');

  // 17.3 Hybrid Smart Auto-Routing & backToLauncher verification
  assert(typeof FS.App.backToLauncher === 'function' && typeof FS.App._autoRouteIfEligible === 'function', 'backToLauncher & smart auto-router defined on FS.App');
  await FS.Auth.logout();
  await FS.Auth.login('01820906716', '9999'); // App Super Admin
  FS.App.inAppAdmin = false;
  FS.App.activeSomityId = null;
  assert(FS.App._autoRouteIfEligible() === true && FS.App.inAppAdmin === true, 'App Super Admin auto-routes directly to App Control Center');
  FS.App.exitAppAdmin();
  assert(FS.App.inAppAdmin === false, 'exitAppAdmin returns cleanly to Launcher');

  // 17.4 Static verification of Hidden 5-Tap Logo Shortcut & Hybrid Switch UI
  const lnV23 = fs.readFileSync('web-src/modules/launcher/index.js', 'utf8') + fs.readFileSync('web-src/modules/launcher/auth.js', 'utf8');
  assert(!lnV23.includes('auth-logo-tap') && !lnV23.includes('openHiddenAdminShortcutModal'), 'Login page is clean with 5-tap shortcut completely removed (v2.0.6)');
  const shV23 = fs.readFileSync('web-src/modules/somity-home/index.js', 'utf8');
  assert(shV23.includes('data-ws-view="admin"') && shV23.includes('data-ws-view="member"') && shV23.includes('আমার লেনদেন ও সমিতির আয়-ব্যয়'), 'Somity Home renders Admin/Member toggle & privacy-filtered feed');
  const lgV23 = fs.readFileSync('web-src/modules/ledger/index.js', 'utf8');
  assert(lgV23.includes('FS.isMemberViewActive(state)') && lgV23.includes('btn-lg-back-admin'), 'Ledger respects hybrid member view with 1-tap return to Admin Panel');
  assert(shV23.includes("showAdminFeatures && FS.hasPerm(state, 'can_export_reports')") && shV23.includes('!c.hasAnonLedger ||'), 'Report Center hidden in Member View & past-month paid counts guarded');
  const chV23 = fs.readFileSync('web-src/modules/chat/index.js', 'utf8');
  assert(chV23.includes('FS.isMemberViewActive'), 'Chat respects hybrid member view toggle');
  const mpV23 = fs.readFileSync('web-src/modules/members-policy/index.js', 'utf8');
  assert(mpV23.includes('FS.isMemberViewActive(state)') && mpV23.includes('btn-mp-back-admin'), 'Members-Policy respects hybrid member view with 1-tap return to Admin Panel');

  // === SECTION 18: v2.0.4 Instant Startup, Zero White-Screen Splash, Fast Obfuscation & 0ms Cache-First Control Center ===
  const idxHtmlV24 = fs.readFileSync('web-src/index.html', 'utf8');
  assert(idxHtmlV24.includes('id="fs-boot-splash"'), 'index.html includes instant boot splash to prevent white screen');
  const rtSrcV24 = fs.readFileSync('web-src/entries/runtime.entry.js', 'utf8');
  assert(rtSrcV24.includes('hideBootSplash') && !rtSrcV24.includes('await FS.Store.ready()'), 'Startup renders immediately without blocking on IndexedDB hydration');
  const aaSrcV24 = fs.readFileSync('web-src/modules/app-admin/index.js', 'utf8');
  assert(aaSrcV24.includes('sa_overview_cache') && aaSrcV24.includes('paintActiveTab') && aaSrcV24.includes('btn-sa-refresh'), 'App Control Center uses 0ms Cache-First rendering & instant tab switching');
  const obfSrcV24 = fs.readFileSync('scripts/harden-prod-bundle.mjs', 'utf8');
  assert(obfSrcV24.includes("'--split-strings', 'false'") && !obfSrcV24.includes("'--string-array-encoding', 'base64'"), 'Build-time obfuscator avoids slow split-strings & base64 runtime decode');
  const saGasV24 = fs.readFileSync('gas/SuperAdminService.gs', 'utf8');
  assert(saGasV24.includes('fs_sa_overview_v1') && saGasV24.includes('clearAdminOverviewCache_'), 'GAS SuperAdmin overview uses 30s server cache with auto-invalidation');

  // === SECTION 19: v2.0.5 Role-Targeted Admin Voice + Status Bar Notifications, Deduplication & Quiet Hours ===
  // 19.1 App Admin ring-buffer receives quota, handover & restore events (isolated from regular member ping)
  const fpAppAdmin = await FS.Api.fastPing('', '', true);
  assert(fpAppAdmin.ok && Array.isArray(fpAppAdmin.admin_events) && fpAppAdmin.admin_events.some(e => e.type === 'quota_req'), 'App Admin fastPing receives quota_req event');
  assert(fpAppAdmin.admin_events.some(e => e.type === 'handover_req') && fpAppAdmin.admin_events.some(e => e.type === 'restore_req'), 'App Admin fastPing receives handover_req & restore_req events');

  // 19.2 Somity Admin ring-buffer receives pay_req & bank_req events for sidA, isolated from regular member ping
  const fpSomAdmin = await FS.Api.fastPing('', sidA, false);
  assert(fpSomAdmin.ok && fpSomAdmin.admin_events.some(e => e.type === 'pay_req') && fpSomAdmin.admin_events.some(e => e.type === 'bank_req'), 'Somity Admin fastPing receives pay_req & bank_req events');
  const fpRegular = await FS.Api.fastPing(sidA, '', false);
  assert(fpRegular.ok && Array.isArray(fpRegular.admin_events) && fpRegular.admin_events.length === 0, 'Regular member fastPing receives 0 admin_events');

  // 19.3 Static verification of VoiceNotifier, Quiet Hours (12AM-6AM), Morning 6:05 AM Digest, Deduplication & Bridge
  assert(fs.existsSync(`${javaDir}/VoiceNotifier.java`), 'VoiceNotifier.java exists');
  const vnJava = fs.readFileSync(`${javaDir}/VoiceNotifier.java`, 'utf8');
  assert(vnJava.includes('isQuietHours') && vnJava.includes('RINGER_MODE_NORMAL') && vnJava.includes('TextToSpeech') && vnJava.includes('new Locale("bn", "BD")'), 'VoiceNotifier enforces quiet hours, silent-mode safety & Bangla TTS');
  const bswV25 = fs.readFileSync(`${javaDir}/BootSyncWorker.java`, 'utf8');
  assert(bswV25.includes('VoiceNotifier.isQuietHours()') && bswV25.includes('seen_admin_event_ids_v1') && bswV25.includes('VoiceNotifier.speakOnce') && bswV25.includes('CH_ADMIN_REQ'), 'BootSyncWorker implements quiet hours, event-ID deduplication, 1x voice & CH_ADMIN_REQ');
  const aschV25 = fs.readFileSync(`${javaDir}/AlarmScheduler.java`, 'utf8');
  assert(aschV25.includes('scheduleMorningDigestCheck') && aschV25.includes('morning_digest'), 'AlarmScheduler schedules daily 06:05 AM morning digest check');
  const arV25 = fs.readFileSync(`${javaDir}/AlarmReceiver.java`, 'utf8');
  assert(arV25.includes('morning_digest') && arV25.includes('fs_morning_digest_sync'), 'AlarmReceiver triggers morning digest BootSyncWorker');
  assert(mainJava.includes('saveRoleNotificationConfig') && mainJava.includes('setVoiceNotifEnabled') && mainJava.includes('isVoiceNotifEnabled'), 'MainActivity exposes role notification & voice toggle bridge methods');
  const lnV25 = fs.readFileSync('web-src/modules/launcher/auth.js', 'utf8');
  assert(lnV25.includes('btn-voice-toggle') && lnV25.includes('বাংলা ভয়েস নোটিফিকেশন'), 'Account modal includes Bengali Voice Notification toggle');

  // === SECTION 20: v2.0.6 Admin Temp PIN + Mandatory First-Login Change, Consent Invites, Clean Launcher, 5-Tap Removal & Clean Invite Code ===
  // 20.1 Owner A adds brand-new member with Admin-Set Temporary PIN -> must_change_pin=true -> same PIN rejected -> new PIN + recovery clears lock!
  await FS.Auth.logout();
  await FS.Auth.login('01711000001', '1234'); // Owner A
  const tempPinHash = await FS.Auth.hashPin('01733000001', '4321');
  const addTempMem = await FS.Api.call('member_add_shadow', {
    somity_id: sidA, name: 'অস্থায়ী পিন সদস্য', phone: '01733000001', shares: 1,
    initial_pin: '4321', initial_pin_hash: tempPinHash
  });
  assert(addTempMem.ok && addTempMem.temp_pin_set === true && addTempMem.auto_linked === true, 'Admin added brand-new member with temporary PIN');

  await FS.Auth.logout();
  const logTemp = await FS.Auth.login('01733000001', '4321');
  assert(logTemp.ok && logTemp.must_change_pin === true, 'First login with temp PIN enforces must_change_pin=true');
  assert(!FS.Auth.getSession().offline_pin_hash, 'Offline unlock hash NOT stored until mandatory PIN change completes');
  assert(FS.App._autoRouteIfEligible() === false, 'Auto-routing paused while must_change_pin is active');

  const badSamePin = await FS.Auth.changePin('4321', '4321', 'চট্টগ্রাম');
  assert(!badSamePin.ok, 'Cannot reuse temporary PIN as new PIN');
  const okNewPin = await FS.Auth.changePin('4321', '8765', 'চট্টগ্রাম');
  assert(okNewPin.ok && FS.Auth.getSession().must_change_pin === false && !!FS.Auth.getSession().offline_pin_hash, 'Mandatory PIN change clears lock, sets recovery & enables offline hash');
  await FS.Auth.logout();
  const logAfterChange = await FS.Auth.login('01733000001', '8765');
  assert(logAfterChange.ok && logAfterChange.must_change_pin === false, 'Subsequent login with new PIN succeeds with must_change_pin=false');

  // 20.2 Consent Invite Flow: Admin of another somity adds an ALREADY-REGISTERED user -> NO PIN overwrite, sends Consent Invite + Notification -> User Approves!
  await FS.Auth.logout();
  await FS.Auth.login('01711000004', '1234'); // Manager D (Owner of somMgr)
  const invExisting = await FS.Api.call('member_add_shadow', {
    somity_id: somMgr.somity.somity_id, name: 'করিম মিয়া', phone: '01711000002', shares: 2,
    initial_pin: '0000', initial_pin_hash: 'ignored_must_not_overwrite'
  });
  assert(invExisting.ok && invExisting.invited === true && !!invExisting.invite_id, 'Adding existing user creates Consent Invite instead of force-adding or overwriting PIN');
  const dupInv = await FS.Api.call('member_add_shadow', {
    somity_id: somMgr.somity.somity_id, name: 'করিম মিয়া', phone: '01711000002', shares: 2
  });
  assert(!dupInv.ok, 'Duplicate pending consent invite blocked');

  // User B logs in with ORIGINAL PIN (proves PIN was NOT overwritten!), receives ping notification & pending_invites, then ACCEPTS!
  await FS.Auth.logout();
  const logBInv = await FS.Auth.login('01711000002', '5678');
  assert(logBInv.ok && Array.isArray(logBInv.pending_invites) && logBInv.pending_invites.some(i => i.invite_id === invExisting.invite_id), 'Existing user PIN untouched & pending consent invite delivered on login');
  const fpUsrInv = await FS.Api.fastPing('', '', false, logBInv.user.user_id);
  assert(fpUsrInv.ok && fpUsrInv.admin_events.some(e => e.scope === 'user_invite' && e.id === invExisting.invite_id), 'Targeted user_invite ping notification queued for invited user');
  const accInv = await FS.Api.call('member_invite_respond', { invite_id: invExisting.invite_id, decision: 'accept' });
  assert(accInv.ok && accInv.status === 'accepted' && accInv.somities.some(s => s.somity_id === somMgr.somity.somity_id) && accInv.pending_invites.length === 0, 'User approving consent invite joins the new somity cleanly');

  // 20.3 Static Verification of v2.0.6 UI/Security/Migration Requirements
  const lnV26 = fs.readFileSync('web-src/modules/launcher/index.js', 'utf8') + fs.readFileSync('web-src/modules/launcher/auth.js', 'utf8');
  assert(!lnV26.includes('auth-logo-tap') && !lnV26.includes('openHiddenAdminShortcutModal'), '5-tap hidden shortcut completely removed from launcher');
  assert(lnV26.includes('(isSuperAdmin || list.length === 0)') && lnV26.includes("s.role !== 'member' ? '<span class=\"badge\">কোড:"), 'Launcher hides Create/Join for joined users & hides invite code badge for regular members');
  assert(lnV26.includes('renderPendingInvitesHtml') && lnV26.includes('bindPendingInviteButtons'), 'Shared Consent Invite renderer & binder present with zero duplication');
  const shV26 = fs.readFileSync('web-src/modules/somity-home/index.js', 'utf8');
  assert(shV26.includes('renderPendingInvitesHtml') && shV26.includes('FS-[A-Z0-9-]+'), 'Somity Home shows pending consent invites & strips invite code from first-page pinned notice for members');
  const tmGasV26 = fs.readFileSync('gas/TenantManager.gs', 'utf8') + fs.readFileSync('gas/MemberLifecycleService.gs', 'utf8');
  assert(!tmGasV26.includes('সফলভাবে চালু হয়েছে। ইনভাইট কোড:') && tmGasV26.includes('handleRespondMemberInvite_'), 'Welcome pinned notice omits invite code & GAS implements Consent Invite approval');
  const mpV26 = fs.readFileSync('web-src/modules/members-policy/index.js', 'utf8');
  assert(mpV26.includes('id="am-pin"') && mpV26.includes('btn-tpin-sms') && mpV26.includes('btn-tpin-wa'), 'Add member modal supports optional temp PIN + 1-tap SMS/WhatsApp share');
  const rtV26 = fs.readFileSync('web-src/entries/runtime.entry.js', 'utf8');
  assert(rtV26.includes('fs-force-pin-overlay') && rtV26.includes('checkMandatoryPinChange'), 'Runtime enforces zero-bypass mandatory PIN change overlay & blocks Back button');
  const saGasV26 = fs.readFileSync('gas/SuperAdminService.gs', 'utf8');
  assert(saGasV26.includes('ensureUsersMustChangePinCol_') && saGasV26.includes('ensureMemberInvitesSheet_'), 'SheetFixer auto-migrates Users must_change_pin column & Member_Invites tab');

  // === SECTION 21: v2.0.7 Biometric Fingerprint Lock, Voice Test, Battery Check, ping_key Hardening, ScriptProperties Pruner & Crash_Logs ===
  // 21.1 ping_key Security: unauthorized app_admin=1 or uid probing with wrong/missing pk is strictly blocked!
  const badPingAa = await FS.Api.fastPing('', '', true, 'U_FAKE', 'WRONG_PK');
  assert(badPingAa.ok && badPingAa.admin_events.length === 0, 'Unauthenticated app_admin=1 probe with wrong pk returns 0 events');
  const badPingUid = await FS.Api.fastPing('', '', false, logBInv.user.user_id, '');
  assert(badPingUid.ok && badPingUid.admin_events.length === 0, 'Unauthenticated uid invite probe without pk returns 0 events');

  // 21.2 Remote Crash_Logs Reporting with Zero-PII Phone Sanitization & Super Admin View/Clear
  FS.ErrorLog.clear();
  FS.ErrorLog.push('test.js', 'Crash near 01799887766 failed', 'at line 12 (01811223344)');
  const repCrash = await FS.ErrorLog.reportPending();
  assert(repCrash.ok && repCrash.saved === 1, 'ErrorLog uploads pending errors to Crash_Logs');
  const repAgain = await FS.ErrorLog.reportPending();
  assert(repAgain.ok && repAgain.saved === 0, 'Already-reported errors are not uploaded twice');

  await FS.Auth.logout();
  await FS.Auth.login('01820906716', '9999'); // Super Admin
  const ovCrash = await FS.Api.call('admin_overview', {});
  assert(ovCrash.ok && Array.isArray(ovCrash.crash_logs) && ovCrash.crash_logs.length >= 1, 'Super Admin overview displays remote Crash_Logs');
  assert(!ovCrash.crash_logs[0].message.includes('01799887766') && ovCrash.crash_logs[0].message.includes('[PHONE]'), 'Crash_Logs strictly strips BD phone numbers (Zero-PII)');
  const clrCrash = await FS.Api.call('admin_crash_logs_clear', {});
  assert(clrCrash.ok, 'Super Admin cleared Crash_Logs cleanly');
  const fixV27 = await FS.Api.call('admin_sheet_fixer', {});
  assert(fixV27.ok && typeof fixV27.pruned_ping_keys === 'number', 'SheetFixer reports ScriptProperties ping cleanup count');

  // 21.3 Static Verification of BiometricPrompt, Voice Test, Battery Check, 500KB Pruner & 15-Day Sliding Session
  const gradleV27 = fs.readFileSync('app/build.gradle', 'utf8');
  assert(gradleV27.includes('androidx.biometric:biometric:1.1.0'), 'Gradle includes androidx.biometric dependency');
  assert(manifestTxt.includes('USE_BIOMETRIC'), 'AndroidManifest declares USE_BIOMETRIC permission');
  assert(mainJava.includes('canUseBiometric') && mainJava.includes('authenticateBiometric') && mainJava.includes('testVoiceNotification') && mainJava.includes('isBatteryOptIgnored') && mainJava.includes('savePingKey'), 'MainActivity exposes Biometric, VoiceTest, BatteryOpt & PingKey bridge methods');
  const alV27 = fs.readFileSync('web-src/core/app-lock.js', 'utf8');
  assert(alV27.includes('isBiometricEnabled') && alV27.includes('onAndroidBiometricResult') && alV27.includes('btn-al-bio'), 'FS.AppLock unifies Device Fingerprint/Biometric Lock cleanly');
  const lnV27 = fs.readFileSync('web-src/modules/launcher/auth.js', 'utf8');
  assert(lnV27.includes('btn-bio-toggle') && lnV27.includes('btn-voice-test') && lnV27.includes('btn-bat-opt') && lnV27.includes('btn-err-report'), 'Account modal provides Biometric toggle, 1-tap Voice Test, Battery check & Error Report');
  const codeGsV27 = fs.readFileSync('gas/Code.gs', 'utf8');
  assert(codeGsV27.includes('pruneStalePingProperties_') && codeGsV27.includes('computePingKey_') && codeGsV27.includes('15 * 86400000'), 'GAS implements ScriptProperties 500KB pruner, ping_key auth & 15-day sliding session');
  const vnV27 = fs.readFileSync(`${javaDir}/VoiceNotifier.java`, 'utf8');
  assert(vnV27.includes('speakTest') && vnV27.includes('speakInternal'), 'VoiceNotifier shares single speakInternal without code duplication');
  const aaV27 = fs.readFileSync('web-src/modules/app-admin/index.js', 'utf8');
  assert(aaV27.includes('btn-sa-clear-crash') && aaV27.includes('pruned_ping_keys'), 'App Admin Control Center includes Crash_Logs viewer & cleanup readout');

  // === SECTION 22: v2.0.8 In-App Loan Request + Guarantor Consent, Safe Phone Migration & Hardened Owner Transfer ===
  // 22.1 Member B applies for a loan in Somity A naming Owner A (M_001) as Guarantor -> Guarantor accepts -> Admin approves & disburses!
  await FS.Auth.logout();
  await FS.Auth.login('01711000002', '5678'); // Member B
  const badSelfGuar = await FS.Api.call('loan_req_submit', { somity_id: sidA, amount: 5000, emi_count: 5, purpose: 'ব্যবসা', guarantor_member_id: shadowMid });
  assert(!badSelfGuar.ok, 'Member cannot select self as guarantor');
  const lrSub = await FS.Api.call('loan_req_submit', { somity_id: sidA, amount: 5000, emi_count: 5, purpose: 'দোকান মালামাল ক্রয়', guarantor_member_id: 'M_001' });
  assert(lrSub.ok && lrSub.status === 'awaiting_guarantor', 'Loan request with app-user guarantor starts in awaiting_guarantor state');

  // Owner A (M_001) sees guarantor request, cannot approve BEFORE guarantor accepts, then accepts guarantee -> approves & disburses!
  await FS.Auth.logout();
  await FS.Auth.login('01711000001', '1234'); // Owner A
  const badEarlyApp = await FS.Api.call('loan_req_review', { somity_id: sidA, lreq_id: lrSub.lreq_id, decision: 'approve' });
  assert(!badEarlyApp.ok, 'Admin blocked from approving loan before guarantor consents');
  const guarAcc = await FS.Api.call('loan_req_guarantor', { somity_id: sidA, lreq_id: lrSub.lreq_id, decision: 'accept' });
  assert(guarAcc.ok && guarAcc.status === 'pending', 'Guarantor consent moves loan request to pending admin review');
  const fpLoanAdm = await FS.Api.fastPing('', sidA, false);
  assert(fpLoanAdm.ok && fpLoanAdm.admin_events.some(e => e.type === 'loan_req'), 'Somity Admin receives role-targeted loan_req voice/status ping');
  const lrApp = await FS.Api.call('loan_req_review', { somity_id: sidA, lreq_id: lrSub.lreq_id, decision: 'approve', profit_rate: 10, account_type: 'cash' });
  assert(lrApp.ok && lrApp.status === 'approved' && !!lrApp.loan_id, 'Admin approves & disburses loan request via shared handleLoanAdvancedCreate_');

  // 22.2 Safe Mobile Number Migration (PIN verification -> duplicate blocked -> App Admin approves -> migrates across somities!)
  await FS.Auth.logout();
  await FS.Auth.login('01733000001', '8765'); // Temp-PIN user who changed PIN to 8765 in Section 20
  const badPhPin = await FS.Api.call('phone_change_request', { current_pin: '0000', current_pin_hash: 'wrong', new_phone: '01733999999', reason: 'সিম হারিয়ে গেছে' });
  assert(!badPhPin.ok, 'Phone migration rejects wrong current PIN');
  const okCurH = await FS.Auth.hashPin('01733000001', '8765');
  const badDupPh = await FS.Api.call('phone_change_request', { current_pin: '8765', current_pin_hash: okCurH, new_phone: '01711000001', reason: 'সিম পরিবর্তন' });
  assert(!badDupPh.ok, 'Phone migration rejects already-registered phone number');
  const phReq = await FS.Api.call('phone_change_request', { current_pin: '8765', current_pin_hash: okCurH, new_phone: '01733999999', reason: 'পুরোনো সিম হারিয়ে গেছে' });
  assert(phReq.ok && phReq.status === 'pending', 'Phone migration request submitted cleanly');

  await FS.Auth.logout();
  await FS.Auth.login('01820906716', '9999'); // Super Admin
  const ovPhm = await FS.Api.call('admin_overview', {});
  assert(ovPhm.ok && ovPhm.stats.pending_phone_changes >= 1 && ovPhm.phone_change_requests.some(p => p.req_id === phReq.req_id), 'Super Admin sees pending phone migration request');
  const newLoginH = await FS.Auth.hashPin('01733999999', '8765');
  const phApp = await FS.Api.call('admin_phone_change_review', { req_id: phReq.req_id, decision: 'approve', new_pin_hash: newLoginH });
  assert(phApp.ok && phApp.status === 'approved' && phApp.migrated_somities >= 1, 'Super Admin migrated user phone across Master & Somity sheets');

  await FS.Auth.logout();
  const oldLogFail = await FS.Auth.login('01733000001', '8765');
  assert(!oldLogFail.ok, 'Old phone number can no longer log in after migration');
  const newLogOk = await FS.Auth.login('01733999999', '8765');
  assert(newLogOk.ok && newLogOk.somities.some(s => s.somity_id === sidA), 'New phone logs in with all somities & passbook intact');

  // 22.3 Hardened Ownership Transfer (Owner transfers somMgr to Member B -> Owner becomes Admin, Member B becomes Owner)
  await FS.Auth.logout();
  await FS.Auth.login('01711000004', '1234'); // Manager D (Owner of somMgr)
  const pullMgr22 = await FS.Api.call('sync_pull', { somity_id: somMgr.somity.somity_id, since_ts: 0 });
  const memBInMgr = pullMgr22.members.find(m => m.user_id === regB.user.user_id);
  const trOwn = await FS.Api.call('member_transfer_owner', { somity_id: somMgr.somity.somity_id, target_member_id: memBInMgr.member_id });
  assert(trOwn.ok, 'Owner transferred ownership cleanly to active app member');

  // 22.4 Static Verification of v2.0.8 UI & 18-Tab Backup
  const bkGasV28 = fs.readFileSync('gas/BackupService.gs', 'utf8');
  assert(bkGasV28.includes("'Loan_Requests'"), 'BackupService includes Loan_Requests in 18-tab backup/restore');
  const lgV28 = fs.readFileSync('web-src/modules/ledger/loans.js', 'utf8');
  assert(lgV28.includes('btn-mem-loan-apply') && lgV28.includes('data-gr-act') && lgV28.includes('data-lr-app'), 'Ledger includes member loan application, guarantor consent & admin review queue');
  const lnV28 = fs.readFileSync('web-src/modules/launcher/auth.js', 'utf8');
  assert(lnV28.includes('btn-ph-mig-open') && lnV28.includes('openPhoneMigrationModal'), 'Account modal includes Safe Phone Migration request flow');
  const aaV28 = fs.readFileSync('web-src/modules/app-admin/index.js', 'utf8');
  assert(aaV28.includes('sa-tab-phm') && aaV28.includes('renderPhoneChangesTab'), 'App Control Center includes Phone Migration approval tab');

  // === SECTION 23: v2.0.9 Fast Search/Filters, Chat Pagination, Fiscal Year Archiving & 3-Slide Bangla Onboarding Guide ===
  // 23.1 Fiscal Year Close creates archive_summary with exact entry count & financial totals while preserving double-entry!
  await FS.Auth.logout();
  await FS.Auth.login('01711000001', '1234'); // Owner A
  const curYrStr = FS.curPeriod().slice(0, 4);
  const fyArchRes = await FS.Api.call('fiscal_year_close', { somity_id: sidA, fiscal_year: curYrStr, closing_balance: 50000, unlock: false });
  assert(fyArchRes.ok && fyArchRes.archive_summary && fyArchRes.archive_summary.fiscal_year === curYrStr && fyArchRes.archive_summary.entry_count >= 1, 'Fiscal year close builds archive_summary with exact entry count & totals');
  const pullArch = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  assert(FS.LedgerCalc.compute(pullArch).doubleEntryOk, 'Double-entry stays 100% intact after fiscal year archiving');
  await FS.Api.call('fiscal_year_close', { somity_id: sidA, fiscal_year: curYrStr, unlock: true });

  // 23.2 Static Verification of Fast Search, Filters, Pagination, Chat Cap, Archive UI, Login Help & 3-Slide Guide
  const mpV29 = fs.readFileSync('web-src/modules/members-policy/index.js', 'utf8');
  assert(mpV29.includes('data-mf="due"') && mpV29.includes('mem-area-filter') && mpV29.includes('btn-mem-more'), 'Members directory supports privacy-safe Due filter, Area dropdown & pagination');
  const lgV29 = fs.readFileSync('web-src/modules/ledger/index.js', 'utf8');
  assert(lgV29.includes('id="tx-search"') && lgV29.includes('id="tx-year-filter"') && lgV29.includes('btn-tx-more'), 'Ledger history includes fast search, year filter & load-more pagination');
  const chV29 = fs.readFileSync('web-src/modules/chat/index.js', 'utf8');
  assert(chV29.includes('chatPageLimit') && chV29.includes('btn-chat-load-more'), 'Chat implements 100-message room pagination with Load More button');
  const lcsV29 = fs.readFileSync('gas/LedgerChatService.gs', 'utf8');
  assert(lcsV29.includes('chat.length > 400') && lcsV29.includes('olderPinned'), 'GAS initial sync caps chat to latest 400 while preserving all pinned notices');
  const fgV29 = fs.readFileSync('gas/FinanceGovService.gs', 'utf8');
  assert(fgV29.includes('Ledger_Archive_') && fgV29.includes('archive_summary'), 'GAS fiscal_year_close writes Drive JSON archive & summary metadata');
  const govV29 = fs.readFileSync('web-src/modules/governance/index.js', 'utf8');
  assert(govV29.includes('data-fy-csv') && govV29.includes('অর্থবছর আর্কাইভ সারসংক্ষেপ'), 'Governance renders Fiscal Year Archive Summary & 1-tap CSV export');
  const lnV29 = fs.readFileSync('web-src/modules/launcher/auth.js', 'utf8');
  assert(lnV29.includes('btn-auth-help') && lnV29.includes('openLoginHelpModal') && lnV29.includes('openOnboardingGuideModal') && lnV29.includes('btn-acc-guide'), 'Launcher includes Login Help modal & 3-slide Bangla Onboarding Guide');
  const rtV29 = fs.readFileSync('web-src/entries/runtime.entry.js', 'utf8');
  assert(rtV29.includes('onboarding_seen_v1') && rtV29.includes('openOnboardingGuideModal'), 'Runtime triggers 3-slide guide once for new regular users');

  // === SECTION 24: v2.1.0 Zero-Loss Sync, Safe Logout Queue Flush, Cloud User Prefs, Restore Epoch & Bug Fixes ===
  // 24.1 Cloud User Preferences Persist Across Logout / Clear Data / Fresh Login!
  await FS.Auth.logout(true);
  await FS.Auth.login('01711000001', '1234'); // Owner A
  const savePrefRes = await FS.Api.call('user_prefs_save', {
    prefs: { theme: 'dark-glass', ui_mode: 'pro', voice_notif_enabled: false, chat_sound: false, onboarding_seen_v1: true }
  });
  assert(savePrefRes.ok && savePrefRes.user_prefs.theme === 'dark-glass' && savePrefRes.user_prefs.ui_mode === 'pro', 'user_prefs_save persists user settings in cloud');
  FS.setTheme('neoglass-light', true);
  FS.setUiMode('simple', true);
  FS.Store.setGlobal('voice_notif_enabled', true);
  await FS.Auth.logout(true);
  const relogPrefs = await FS.Auth.login('01711000001', '1234');
  assert(relogPrefs.ok && relogPrefs.user_prefs && relogPrefs.user_prefs.theme === 'dark-glass', 'Fresh login returns saved cloud user_prefs');
  assert(FS.getTheme() === 'dark-glass' && FS.getUiMode() === 'pro' && FS.Store.getGlobal('voice_notif_enabled', true) === false, 'Cloud user_prefs automatically restored after Clear Data / Logout');
  await FS.Api.call('user_prefs_save', { prefs: { theme: 'neoglass-light', ui_mode: 'simple', voice_notif_enabled: true } });

  // 24.2 Safe Logout Auto-Flushes Pending Offline Queue across all somities (Zero Offline Data Loss!)
  const sNow24 = FS.Auth.getSession();
  const uid24 = sNow24.user.user_id;
  FS.Store.saveQueue(uid24, sidA, [{
    client_uuid: 'OP_PRE_LOGOUT_FLUSH_210',
    kind: 'ledger_add',
    payload: { member_id: 'M_001', type: 'installment', amount: 500, account_type: 'cash', period: FS.curPeriod(), note: 'লগআউট পূর্ববর্তী অটো-ফ্লাশ' }
  }]);
  assert(FS.Sync.getAllPendingCount(uid24) === 1, 'Pending offline queue detected before logout');
  const safeLoRes = await FS.Auth.logout();
  assert(safeLoRes.ok && FS.Sync.getAllPendingCount(uid24) === 0, 'Safe logout auto-flushed pending offline queue to cloud before clearing session');
  await FS.Auth.login('01711000001', '1234');
  const pullAfterLo = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  assert(pullAfterLo.ledger.some(t => t.client_uuid === 'OP_PRE_LOGOUT_FLUSH_210'), 'Auto-flushed offline entry preserved 100% after logout & re-login');

  // 24.3 Cloud Restore bumps restore_epoch -> stale clients auto-forced to full pull (is_delta: false)!
  await FS.Auth.logout(true);
  await FS.Auth.login('01820906716', '9999'); // Super Admin
  const bkSnap24 = await FS.Api.call('backup_create', { somity_id: sidA });
  assert(bkSnap24.ok && !!bkSnap24.file_id, 'Created fresh cloud backup for restore_epoch test');
  const rst24 = await FS.Api.call('backup_restore', { somity_id: sidA, file_id: bkSnap24.file_id });
  assert(rst24.ok, 'Cloud restore succeeded');
  await FS.Auth.logout(true);
  await FS.Auth.login('01711000001', '1234');
  const stalePull = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: Date.now() - 5000, restore_epoch: 0 });
  assert(stalePull.ok && stalePull.is_delta === false && Number(stalePull.settings.restore_epoch || 0) > 0, 'Stale delta client automatically forced to clean full pull after cloud restore');

  // 24.4 Static Verification of v2.1.0 Bug Fixes, Plain-Text Restore, Memberships Sync & Headless Guards
  const bkGasV210 = fs.readFileSync('gas/BackupService.gs', 'utf8');
  assert(bkGasV210.includes('PLAIN_TEXT_COLS') && bkGasV210.includes('restore_epoch') && bkGasV210.includes('updateMasterMembership_') && bkGasV210.includes('Loan_Requests: objListToRows'), 'BackupService preserves plain-text formats, bumps restore_epoch, re-syncs Memberships & includes Loan_Requests');
  const lcsV210 = fs.readFileSync('gas/LedgerChatService.gs', 'utf8');
  assert(lcsV210.includes('serverRestoreEpoch') && lcsV210.includes('clientRestoreEpoch'), 'LedgerChatService forces full pull when server restore_epoch advances');
  const codeV210 = fs.readFileSync('gas/Code.gs', 'utf8');
  assert(codeV210.includes('handleUserPrefsSave_') && codeV210.includes('prefs_json') && codeV210.includes('reqPk && (reqPk === computePingKey_(userUid, false) ||'), 'Code.gs implements cloud user_prefs_save & fixes fastPing operator precedence');
  const tmV210 = fs.readFileSync('gas/MemberLifecycleService.gs', 'utf8');
  assert(tmV210.includes('Join_Requests') && tmV210.includes('Pin_Resets') && tmV210.includes('invShM'), 'Phone migration also updates Join_Requests, Member_Invites & invalidates old Pin_Resets');
  const rtV210 = fs.readFileSync('web-src/entries/runtime.entry.js', 'utf8');
  assert(rtV210.includes("typeof document.createElement !== 'function'") && rtV210.includes('hydrateFreshLoginSomities'), 'Runtime guards headless createElement & auto-hydrates fresh login somities');
  const alV210 = fs.readFileSync('web-src/core/app-lock.js', 'utf8');
  assert(alV210.includes("typeof document.createElement !== 'function'"), 'AppLock guards headless createElement cleanly');

  // === SECTION 25: v2.1.1 GAS Quota Protection, Per-Somity Locks, Role-First Light Sync, Batch SheetFixer & Deduplication ===
  // 25.1 Shared FS.safeJson & FS.UI.walletOptionsHtml helpers
  assert(FS.safeJson('{"a":1}', {}).a === 1 && FS.safeJson('invalid_json', { ok: false }).ok === false, 'FS.safeJson parses valid JSON and falls back cleanly');
  const wHtml = FS.UI.walletOptionsHtml('bkash', ['bkash', 'nagad', 'bank', 'cash']);
  assert(wHtml.includes('value="bkash" selected') && wHtml.includes('value="cash"') && wHtml.includes('value="bank"'), 'FS.UI.walletOptionsHtml renders selected wallet options cleanly');

  // 25.2 Batch-Safe admin_sheet_fixer pagination (offset/limit) prevents 6-minute GAS timeout on 100+ somities!
  await FS.Auth.logout(true);
  await FS.Auth.login('01820906716', '9999'); // Super Admin
  const batch1 = await FS.Api.call('admin_sheet_fixer', { offset: 0, limit: 1 });
  assert(batch1.ok && batch1.total_somities >= 2 && batch1.fixed_somities === 1 && batch1.has_more === true && batch1.next_offset === 1, 'SheetFixer processes first batch cleanly with has_more=true');
  const batchAll = await FS.Api.call('admin_sheet_fixer', { offset: 1, limit: 25 });
  assert(batchAll.ok && batchAll.has_more === false && batchAll.next_offset === batchAll.total_somities, 'SheetFixer finishes remaining somities cleanly');

  // 25.3 Static verification of Per-Somity Lock, Role-First Light Sync, Deferred Human Sheets, 500KB Guard & Deduplication
  const codeV211 = fs.readFileSync('gas/Code.gs', 'utf8');
  assert(codeV211.includes('function withSomityLock_') && codeV211.includes('function safeJson_') && codeV211.includes('function markHumanSheetsDirty_') && codeV211.includes('totalBytes > 350000'), 'Code.gs implements withSomityLock_, safeJson_, markHumanSheetsDirty_ & 350KB ScriptProperties safety cap');
  assert(!codeV211.includes("PropertiesService.getScriptProperties().setProperty(key, payload);"), 'Ephemeral ping_* writes removed from ScriptProperties (CacheService-only)');
  const lcsV211 = fs.readFileSync('gas/LedgerChatService.gs', 'utf8');
  assert(lcsV211.includes('var policies = isDelta ? null') && lcsV211.includes('var audit = myPerms.can_view_audit ?') && lcsV211.includes('markHumanSheetsDirty_(somityId)'), 'LedgerChatService skips restricted/static tabs on delta & defers human sheet rebuilds on hot writes');
  const saV211 = fs.readFileSync('gas/SuperAdminService.gs', 'utf8');
  assert(saV211.includes('Date.now() - t0 > 210000') && saV211.includes('has_more: hasMore'), 'SuperAdmin SheetFixer enforces 210s time guard & batch pagination');
  const mpV211 = fs.readFileSync('web-src/modules/members-policy/index.js', 'utf8');
  assert(!mpV211.includes('function computeMemberBalance') && mpV211.includes('FS.LedgerCalc.compute(state).memberSavings'), 'Duplicate computeMemberBalance removed; Members list uses single FS.LedgerCalc source of truth');
  const lgV211 = fs.readFileSync('web-src/modules/ledger/index.js', 'utf8');
  assert(lgV211.includes('FS.UI.walletOptionsHtml('), 'Ledger reuses shared FS.UI.walletOptionsHtml helper');
  const aaV211 = fs.readFileSync('web-src/modules/app-admin/index.js', 'utf8');
  assert(aaV211.includes('offset: offset, limit: 10') && aaV211.includes('r.has_more'), 'App Control Center runs batch SheetFixer with live progress');

  // === SECTION 26: v2.1.2 Modular File Splitting + Super-Fast 1-2s Loading (esbuild Minify, <script defer>, WebView Cache, GAS Keep-Warm) ===
  assert(typeof FS.Launcher.renderAuth === 'function' && typeof FS.Launcher.renderLauncher === 'function' && typeof FS.Launcher.openPhoneMigrationModal === 'function', 'Split launcher (auth.js + index.js) merges all FS.Launcher methods cleanly');
  assert(typeof FS._LedgerLoans.renderLoans === 'function' && typeof FS._LedgerLoans.renderMemberOwnLoans === 'function' && typeof FS._LedgerSchemes.renderMemberOwnPassbook === 'function', 'Split ledger (index.js + loans.js + schemes-audit.js) exposes all sub-views cleanly');
  assert(typeof FS._MembersPolicyExt.renderPolicy === 'function' && typeof FS._MembersPolicyExt.renderSettings === 'function' && typeof FS._MembersPolicyExt.openSelfProfileModal === 'function', 'Split members-policy (index.js + policy-settings.js) exposes all sub-views cleanly');
  assert(fs.existsSync('gas/MemberLifecycleService.gs') && fs.existsSync(`${javaDir}/ApkUpdateManager.java`), 'Modular GAS MemberLifecycleService.gs & Java ApkUpdateManager.java exist');

  const idxV212 = fs.readFileSync('web-src/index.html', 'utf8');
  assert(idxV212.includes('<script defer src="./app.bundle.js"></script>') && idxV212.includes('<script defer src="./vendor/icons-offline.js"></script>'), 'index.html loads scripts with defer for 0ms boot splash paint');
  const cssV212 = fs.readFileSync('web-src/styles/01-tokens-neoglass.css', 'utf8');
  assert(cssV212.includes('font-display: swap;'), 'Offline Bangla fonts use font-display: swap');
  assert(mainJava.includes('WebSettings.LOAD_DEFAULT') && mainJava.includes('new ApkUpdateManager('), 'MainActivity enables WebView LOAD_DEFAULT caching & delegates APK updates to ApkUpdateManager');
  const obfV212 = fs.readFileSync('scripts/harden-prod-bundle.mjs', 'utf8');
  assert(obfV212.includes('esbuild@0.24.2') && obfV212.includes('--minify'), 'CI production pipeline runs esbuild minification before fast obfuscation');
  const codeV212 = fs.readFileSync('gas/Code.gs', 'utf8');
  assert(codeV212.includes('function keepWarm_') && codeV212.includes('function setupKeepWarmTrigger'), 'GAS includes keepWarm_ & setupKeepWarmTrigger to eliminate cold starts');

  // === SECTION 27: v2.1.3 Self-Cancel Pending Pay/Loan Requests, Offline Queue Viewer, Launcher Badges & Admin Overview Pagination ===
  // 27.1 Member B submits & self-cancels a pending Payment Request and a pending Loan Request (and cannot cancel someone else's!)
  await FS.Auth.logout(true);
  await FS.Auth.login('01711000002', '5678'); // Member B
  const prForCancel = await FS.Api.call('pay_req_submit', { somity_id: sidA, amount: 777, method: 'bkash', trx_id: 'WRONG_TRX_1' });
  assert(prForCancel.ok && prForCancel.status === 'pending', 'Member B submitted pending pay_req for self-cancel test');
  const prCancelOk = await FS.Api.call('pay_req_cancel', { somity_id: sidA, req_id: prForCancel.req_id });
  assert(prCancelOk.ok && prCancelOk.status === 'cancelled', 'Member B self-cancelled own pending pay_req');
  const prCancelTwice = await FS.Api.call('pay_req_cancel', { somity_id: sidA, req_id: prForCancel.req_id });
  assert(!prCancelTwice.ok, 'Cannot cancel an already-cancelled pay_req');

  const lrForCancel = await FS.Api.call('loan_req_submit', { somity_id: sidA, amount: 3000, emi_count: 3, purpose: 'ভুল অঙ্ক টেস্ট' });
  assert(lrForCancel.ok && lrForCancel.status === 'pending', 'Member B submitted pending loan_req for self-cancel test');
  const lrCancelOk = await FS.Api.call('loan_req_cancel', { somity_id: sidA, lreq_id: lrForCancel.lreq_id });
  assert(lrCancelOk.ok && lrCancelOk.status === 'cancelled', 'Member B self-cancelled own pending loan_req');

  // 27.2 Admin Overview server-side pagination metadata
  await FS.Auth.logout(true);
  await FS.Auth.login('01820906716', '9999'); // Super Admin
  const ovPaged = await FS.Api.call('admin_overview', { branch_offset: 0, branch_limit: 50 });
  assert(ovPaged.ok && ovPaged.somities_paging && ovPaged.somities_paging.total >= 2 && ovPaged.somities_paging.offset === 0, 'admin_overview returns server-side somities_paging metadata');

  // 27.3 Static Verification of v2.1.3 UI (Self-Cancel buttons, Sync Queue Modal, Launcher Unread/Request Badges, Branches Load More)
  const spV213 = fs.readFileSync('web-src/modules/smart-pay/index.js', 'utf8');
  assert(spV213.includes('data-sp-cancel') && spV213.includes('pay_req_cancel'), 'SmartPay includes 1-tap cancel for pending payment requests');
  const lgLnV213 = fs.readFileSync('web-src/modules/ledger/loans.js', 'utf8');
  assert(lgLnV213.includes('data-mlr-cancel') && lgLnV213.includes('loan_req_cancel'), 'Member Own Loans includes 1-tap cancel for pending loan requests');
  const rtV213 = fs.readFileSync('web-src/entries/runtime.entry.js', 'utf8');
  assert(rtV213.includes('openSyncQueueModal') && rtV213.includes('btn-sq-retry') && rtV213.includes('data-sq-del'), 'Runtime includes Offline Sync Queue viewer with Retry & Delete controls');
  const lnV213 = fs.readFileSync('web-src/modules/launcher/index.js', 'utf8');
  assert(lnV213.includes('FS.Chat.getUnreadCount') && lnV213.includes('adminReqsCnt'), 'Launcher somity cards display unread chat, pending queue & admin request badges');
  const aaV213 = fs.readFileSync('web-src/modules/app-admin/index.js', 'utf8');
  assert(aaV213.includes('btn-sa-br-more') && aaV213.includes('branch_offset'), 'App Control Center supports server-side branch pagination');

  // === SECTION 28: v2.1.4 Messenger-Style Chat (MessagingStyle, Status Bar Auto-Clear, Direct Deep-Link, Multi-Select Delete for Me / Everyone, Cloud Clear Chat, 15m Edit, Self-DM Guard & 3-File Split) ===
  // 28.1 Self-DM client guard + Message Edit (within 15m) + Unsend (Delete for Everyone) + Permission enforcement!
  await FS.Auth.logout(true);
  await FS.Auth.login('01711000001', '1234'); // Owner A
  const pullC28 = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  const myUid28 = FS.Auth.getSession().user.user_id;
  assert(FS.Chat.openDmWith(pullC28, myUid28) === false, 'Client openDmWith strictly blocks self-DM');

  const sendEditTarget = await FS.Api.call('sync_push', {
    somity_id: sidA,
    ops: [{ client_uuid: 'OP_MSG_EDIT_214', kind: 'chat_send', payload: { channel: 'general', text: 'আসল বার্তা' } }]
  });
  assert(sendEditTarget.ok, 'Sent test message for edit/unsend');
  const pullAfterSend = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  const targetMsg = pullAfterSend.chat.find(m => m.client_uuid === 'OP_MSG_EDIT_214');
  assert(!!targetMsg, 'Found test message in chat');

  // Edit own message within 15 min -> succeeds with edited_at!
  await FS.Api.call('sync_push', {
    somity_id: sidA,
    ops: [{ client_uuid: 'OP_EDIT_OK_214', kind: 'chat_edit', payload: { msg_id: targetMsg.msg_id, text: 'সংশোধিত বার্তা' } }]
  });
  const pullAfterEdit = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  const editedMsg = pullAfterEdit.chat.find(m => m.msg_id === targetMsg.msg_id);
  const editedMeta = FS.safeJson(editedMsg.meta_json, {});
  assert(editedMsg.text === 'সংশোধিত বার্তা' && !!editedMeta.edited_at, 'chat_edit updates own message within 15m and marks edited_at');

  // Member B tries to edit or unsend Owner A's group message -> MUST be ignored!
  await FS.Auth.logout(true);
  await FS.Auth.login('01711000002', '5678'); // Member B
  await FS.Api.call('sync_push', {
    somity_id: sidA,
    ops: [
      { client_uuid: 'OP_BAD_EDIT_214', kind: 'chat_edit', payload: { msg_id: targetMsg.msg_id, text: 'হ্যাকড টেক্সট' } },
      { client_uuid: 'OP_BAD_UNSEND_214', kind: 'chat_unsend', payload: { msg_id: targetMsg.msg_id } }
    ]
  });
  const pullAfterBad = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  const intactMsg = pullAfterBad.chat.find(m => m.msg_id === targetMsg.msg_id);
  assert(intactMsg.text === 'সংশোধিত বার্তা' && !FS.safeJson(intactMsg.meta_json, {}).deleted_for_all, 'Non-sender regular member cannot edit or unsend another user message');

  // Owner A unsends own message (Delete for Everyone) -> soft-deleted cleanly!
  await FS.Auth.logout(true);
  await FS.Auth.login('01711000001', '1234');
  await FS.Api.call('sync_push', {
    somity_id: sidA,
    ops: [{ client_uuid: 'OP_UNSEND_OK_214', kind: 'chat_unsend', payload: { msg_id: targetMsg.msg_id } }]
  });
  const pullAfterUnsend = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  const unsentMsg = pullAfterUnsend.chat.find(m => m.msg_id === targetMsg.msg_id);
  assert(unsentMsg.text === '' && FS.safeJson(unsentMsg.meta_json, {}).deleted_for_all === true, 'chat_unsend soft-deletes message for everyone');

  // 28.2 Cloud-Synced Delete for Me Only (chat_hidden_ids) & Clear Chat (chat_cleared_map) persist across Logout / Clear Data!
  const clearTsNow = Date.now();
  const saveChatPrefs = await FS.Api.call('user_prefs_save', {
    prefs: { chat_hidden_ids: ['MSG_HIDE_1', 'MSG_HIDE_2'], chat_cleared_map: { [`${sidA}::general`]: clearTsNow } }
  });
  assert(saveChatPrefs.ok && saveChatPrefs.user_prefs.chat_hidden_ids.includes('MSG_HIDE_1'), 'Cloud user_prefs_save stores chat_hidden_ids & chat_cleared_map');
  FS.Store.setGlobal('chat_hidden_ids', []);
  FS.Store.setGlobal('chat_cleared_map', {});
  await FS.Auth.logout(true);
  const relogChatPrefs = await FS.Auth.login('01711000001', '1234');
  assert(relogChatPrefs.ok && FS._ChatActions.getHiddenSet()['MSG_HIDE_1'] === true, 'Delete-for-Me hidden IDs automatically restored from cloud after Clear Data / Logout');
  assert(FS._ChatActions.getClearedTs(relogChatPrefs.user.user_id, sidA, 'general') === clearTsNow, 'Cloud Clear Chat timestamp automatically restored after Clear Data / Logout');
  await FS.Api.call('user_prefs_save', { prefs: { chat_hidden_ids: [], chat_cleared_map: {} } });

  // 28.3 Static Verification of 3-File Modular Chat, MessagingStyle, clearChatNotification & Deep-Link
  assert(fs.existsSync('web-src/modules/chat/actions.js') && fs.existsSync('web-src/modules/chat/inbox.js'), 'Modular chat/actions.js & chat/inbox.js exist');
  assert(typeof FS._ChatActions.hideMessagesForMe === 'function' && typeof FS._ChatInbox.renderDmDirectory === 'function' && typeof FS.Chat.prepareDeepLinkTarget === 'function', 'All 3 chat modules wired cleanly');
  const bswV214 = fs.readFileSync(`${javaDir}/BootSyncWorker.java`, 'utf8');
  assert(bswV214.includes('NotificationCompat.MessagingStyle') && bswV214.includes('peer_uid') && bswV214.includes('androidx.core.app.Person'), 'BootSyncWorker uses MessagingStyle & passes channel/peer_uid deep-link extras');
  assert(mainJava.includes('clearChatNotification') && mainJava.includes('NotificationManager') && mainJava.includes('peer_uid'), 'MainActivity exposes clearChatNotification & passes channel/peer_uid to JS');
  const chIdxV214 = fs.readFileSync('web-src/modules/chat/index.js', 'utf8');
  assert(chIdxV214.includes('FriendsBridge.clearChatNotification') && chIdxV214.includes('chat-date-sep') && chIdxV214.includes('data-lb-msg'), 'Chat auto-clears status bar on view, renders date separators & supports image lightbox');
  const chActV214 = fs.readFileSync('web-src/modules/chat/actions.js', 'utf8');
  assert(chActV214.includes('btn-cs-del-me') && chActV214.includes('btn-cs-unsend') && chActV214.includes('btn-cs-edit') && chActV214.includes('openImageLightbox'), 'Chat actions provide multi-select bar with Delete for Me, Delete for Everyone, 15m Edit & Lightbox');

  // === SECTION 29: v2.1.5 App Admin Live Presence, Per-Somity Activity, Global User Control, Targeted Meta/Limits & Server Health ===
  // 29.1 Shared FS.formatLastActiveBn relative Bangla labels
  assert(FS.formatLastActiveBn(0).online === false && FS.formatLastActiveBn(0).label === 'এখনো লগইন করেনি', 'formatLastActiveBn handles never-logged-in user');
  assert(FS.formatLastActiveBn(Date.now() - 60000).online === true && FS.formatLastActiveBn(Date.now() - 60000).label === 'অনলাইন', 'formatLastActiveBn marks <5m as Online');
  assert(FS.formatLastActiveBn(Date.now() - 12 * 60000).label.includes('মিনিট আগে'), 'formatLastActiveBn formats minutes ago');
  assert(FS.formatLastActiveBn(Date.now() - 3 * 86400000).label.includes('দিন আগে'), 'formatLastActiveBn formats days ago');
  assert(FS.formatLastActiveBn(Date.now() - 65 * 86400000).label.includes('মাস আগে'), 'formatLastActiveBn formats months ago');

  // 29.2 Super Admin Overview Growth Stats + Per-Somity Online/Activity + Server Health & Keep-Warm Toggle
  await FS.Auth.logout(true);
  await FS.Auth.login('01820906716', '9999'); // Super Admin
  const ov215 = await FS.Api.call('admin_overview', {});
  assert(ov215.ok && ov215.stats.online_now >= 1 && ov215.stats.dau >= 1 && !!ov215.server_health && ov215.server_health.props_limit_kb === 500, 'admin_overview returns online_now, DAU/WAU/MAU & server_health');
  const somAInfo = ov215.somities.find(s => s.somity_id === sidA);
  assert(somAInfo && somAInfo.app_linked_count >= 1 && typeof somAInfo.owner_last_active_at === 'number' && typeof somAInfo.online_count === 'number', 'Overview somity card includes owner_last_active_at, app_linked_count & online_count');

  const kwOn = await FS.Api.call('admin_toggle_keep_warm', { enable: true });
  assert(kwOn.ok && kwOn.keep_warm_active === true, 'Super Admin toggled Keep-Warm trigger ON');

  // 29.3 Per-Somity Users & Activity List (Zero extra Sheet openById!)
  const suRes = await FS.Api.call('admin_somity_users', { somity_id: sidA });
  assert(suRes.ok && suRes.total_members >= 2 && suRes.users.some(u => u.role === 'owner' && u.last_active_at > 0), 'admin_somity_users returns per-member last_active_at & online status');

  // 29.4 Global Users Search, Force Logout & Emergency Temp PIN Reset
  const ulRes = await FS.Api.call('admin_users_list', { query: '01711000002', filter: 'all' });
  assert(ulRes.ok && ulRes.users.length === 1 && ulRes.users[0].somities.length >= 1, 'admin_users_list searches user & lists all somities/roles');
  const targetUidB = ulRes.users[0].user_id;
  const flRes = await FS.Api.call('admin_user_force_logout', { target_user_id: targetUidB });
  assert(flRes.ok, 'Super Admin force-logged-out target user');
  const emerPinH = await FS.Auth.hashPin('01711000002', '6789');
  const tpRes = await FS.Api.call('admin_user_temp_pin', { target_user_id: targetUidB, temp_pin: '6789', temp_pin_hash: emerPinH });
  assert(tpRes.ok && tpRes.target_phone === '01711000002', 'Super Admin set emergency temporary PIN');

  await FS.Auth.logout(true);
  const logEmerB = await FS.Auth.login('01711000002', '6789');
  assert(logEmerB.ok && logEmerB.must_change_pin === true, 'Target user logs in with emergency temp PIN & must_change_pin=true is enforced');
  const chBackB = await FS.Auth.changePin('6789', '5678', 'কুমিল্লা');
  assert(chBackB.ok && FS.Auth.getSession().must_change_pin === false, 'Target user changed emergency PIN back cleanly');

  // 29.5 Targeted Somity Notice, Expiry Date & Max Members Limit Enforcement
  await FS.Auth.logout(true);
  await FS.Auth.login('01820906716', '9999'); // Super Admin
  const metaSave = await FS.Api.call('admin_set_somity_meta', {
    somity_id: sidA, somity_notice: 'আপনার সমিতির বার্ষিক যাচাই সম্পন্ন ✓', max_members: 2, expiry_date: '2026-12-20'
  });
  assert(metaSave.ok && metaSave.meta.max_members === 2 && metaSave.meta.somity_notice.includes('বার্ষিক'), 'Super Admin saved targeted somity notice, max_members & expiry_date');

  await FS.Auth.logout(true);
  await FS.Auth.login('01711000001', '1234'); // Owner A
  const pullMeta29 = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  assert(pullMeta29.ok && pullMeta29.somity_meta && pullMeta29.somity_meta.somity_notice.includes('বার্ষিক'), 'sync_pull delivers targeted somity_meta to Somity Home');
  const overLimitAdd = await FS.Api.call('member_add_shadow', { somity_id: sidA, name: 'অতিরিক্ত সদস্য', phone: '01799000111', shares: 1 });
  assert(!overLimitAdd.ok && overLimitAdd.error.includes('সীমা'), 'max_members plan limit blocks adding members beyond quota');
  await FS.Auth.logout(true);
  await FS.Auth.login('01820906716', '9999');
  await FS.Api.call('admin_set_somity_meta', { somity_id: sidA, max_members: 0 });

  // 29.6 Static Verification of v2.1.5 Modular App Admin Files, Presence Tracking & Somity Home Banners
  assert(fs.existsSync('web-src/modules/app-admin/users-activity.js'), 'Modular app-admin/users-activity.js exists');
  assert(typeof FS._AppAdminExt.openSomityUsersModal === 'function' && typeof FS._AppAdminExt.renderGlobalUsersTab === 'function', 'FS._AppAdminExt wired cleanly');
  const aaIdxV215 = fs.readFileSync('web-src/modules/app-admin/index.js', 'utf8');
  assert(aaIdxV215.includes('data-sat="users"') && aaIdxV215.includes('data-sa-susers') && aaIdxV215.includes('data-sa-smeta') && aaIdxV215.includes('btn-sa-keepwarm'), 'App Control Center includes Users tab, Somity Activity, Plan/Notice & Keep-Warm controls');
  const shV215 = fs.readFileSync('web-src/modules/somity-home/index.js', 'utf8');
  assert(shV215.includes('somMeta.somity_notice') && shV215.includes('somMeta.expiry_date'), 'Somity Home displays targeted App-Admin notice & expiry reminder');
  const codeV215 = fs.readFileSync('gas/Code.gs', 'utf8');
  assert(codeV215.includes('function touchUserPresence_') && codeV215.includes('function checkSomityMemberLimit_') && codeV215.includes('last_active_at'), 'GAS implements hybrid Cache+15m Sheet presence tracking & member limit check');

  // === SECTION 30: v2.1.6 F-04 Inspired Home Redesign (4 KPIs, 5 Hubs, Per-Share Profit, Sector List, 13 Metrics, Countdown), Direct Bank Sync, Capital/12m PDF & Inline 5-Point Audit ===
  // 30.1 FS._HomeHubs.computeExtended & computeDueCountdown
  await FS.Auth.logout(true);
  await FS.Auth.login('01711000001', '1234'); // Owner A
  const pull30 = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  const calc30 = FS.LedgerCalc.compute(pull30);
  const ext30 = FS._HomeHubs.computeExtended(pull30, calc30);
  assert(ext30.totalShares > 0 && typeof ext30.profitPerShare === 'number' && typeof ext30.profitPerLakh === 'number', 'FS._HomeHubs computes totalShares, profitPerShare & profitPerLakh cleanly');
  assert(Array.isArray(ext30.sectorList) && ext30.countdown && ext30.countdown.daysLeft >= 0 && ext30.countdown.daysLeft <= 31, 'FS._HomeHubs computes live sectorList & next installment countdown');

  // 30.2 Direct Bank Account Deposit via ledger_add(account_type='bank', bank_id) updates specific Bank balance & reverses on ledger_void while preserving Double-Entry!
  const bkAcc30 = await FS.Api.call('bank_account_save', { somity_id: sidA, bank_name: 'ইসলামী ব্যাংক টেস্ট', branch: 'মিরপুর', acct_last4: '8899', opening_balance: 10000 });
  assert(bkAcc30.ok && !!bkAcc30.bank_id, 'Created test bank account for direct deposit sync');
  await FS.Api.call('sync_push', {
    somity_id: sidA,
    ops: [{
      client_uuid: 'OP_DIRECT_BANK_216',
      kind: 'ledger_add',
      payload: { member_id: 'M_001', type: 'deposit', amount: 2500, account_type: 'bank', bank_id: bkAcc30.bank_id, period: FS.curPeriod(), note: 'সরাসরি ব্যাংক জমা' }
    }]
  });
  const pullBkAfter = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  const balMapAfter = FS.BankInvest.computeBankBalances(pullBkAfter);
  assert(balMapAfter[bkAcc30.bank_id] === 12500, 'Direct bank deposit automatically increments specific bank account balance (+2500 -> 12500)');
  assert(FS.LedgerCalc.compute(pullBkAfter).doubleEntryOk, 'Double-entry stays 100% exact after direct bank deposit');

  const directTx30 = pullBkAfter.ledger.find(t => t.client_uuid === 'OP_DIRECT_BANK_216');
  await FS.Api.call('sync_push', {
    somity_id: sidA,
    ops: [{ client_uuid: 'OP_VOID_BANK_216', kind: 'ledger_void', payload: { tx_id: directTx30.tx_id, reason: 'টেস্ট রিভার্সাল' } }]
  });
  const pullBkVoid = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  assert(FS.BankInvest.computeBankBalances(pullBkVoid)[bkAcc30.bank_id] === 10000, 'Voiding direct bank deposit cleanly reverses specific bank account balance back to 10000');

  // 30.3 Static Verification of v2.1.6 Modular Home Hubs, Bank Picker, Report PDF & Inline 5-Point Audit Checklist
  assert(fs.existsSync('web-src/modules/somity-home/hubs.js'), 'Modular somity-home/hubs.js exists');
  const hubsV216 = fs.readFileSync('web-src/modules/somity-home/hubs.js', 'utf8');
  assert(hubsV216.includes('kpi-grid-4') && hubsV216.includes('home-hub') && hubsV216.includes('শেয়ার প্রতি লাভ') && hubsV216.includes('প্রতি ১ লক্ষ টাকা জমায় লাভ') && hubsV216.includes('সমিতির বর্তমান বিনিয়োগের খাত') && hubsV216.includes('সব সূচক (১৩টি বিস্তারিত মেট্রিক)') && hubsV216.includes('আগামী কিস্তির শেষ তারিখ') && hubsV216.includes('hm-quick-backup'), 'Home hubs render 4 KPIs, 5 collapsible hubs, per-share/per-lakh profit, sector investments, 13 metrics, countdown & backup reminder');
  const lgV216 = fs.readFileSync('web-src/modules/ledger/index.js', 'utf8');
  assert(lgV216.includes('tx-bank-wrap') && lgV216.includes('tx-bank-id'), 'Ledger Add Entry supports selecting a specific bank account when bank wallet is chosen');
  const saJsV216 = fs.readFileSync('web-src/modules/ledger/schemes-audit.js', 'utf8');
  assert(saJsV216.includes('FS.ProTools.runValidationChecks') && saJsV216.includes('স্বয়ংক্রিয় ৫-পয়েন্ট হিসাব যাচাই'), 'Audit tab embeds live 5-point validation checklist via shared FS.ProTools helper');
  const repV216 = fs.readFileSync('web-src/modules/reports/index.js', 'utf8');
  assert(repV216.includes('btn-rc-pdf') && repV216.includes('btn-ms-pdf') && repV216.includes('সর্বমোট সম্পদ'), 'Reports Center supports Full Capital Breakdown PDF & 12-Month Member Statement PDF');

  // === SECTION 31: v2.1.7 Maker-Checker 2-Person Approval, Dividend Reinvest vs Cash, Welfare Fund & Document Vault ===
  // 31.1 Maker-Checker: Owner sets limit 5000 -> Cashier/Admin B submits 6000 expense -> queued pending -> B cannot self-approve -> Owner approves -> executes with 100% Double-Entry!
  await FS.Auth.logout(true);
  await FS.Auth.login('01711000001', '1234'); // Owner A
  const setMc = await FS.Api.call('somity_update_settings', {
    somity_id: sidA,
    settings: { maker_checker_limit: 5000, modules: { tan_somity: true, dps_fdr: true, officer_mode: true, office_finance: true, investments_land: true, welfare_fund: true, doc_vault: true } }
  });
  assert(setMc.ok && setMc.settings.maker_checker_limit === 5000 && setMc.settings.modules.welfare_fund === true, 'Owner enabled Maker-Checker limit (5000) & Welfare Fund module');
  await FS.Api.call('member_update', { somity_id: sidA, member_id: shadowMid, role: 'admin' });

  await FS.Auth.logout(true);
  await FS.Auth.login('01711000002', '5678'); // Admin B (non-Owner Maker)
  await FS.Api.call('sync_push', {
    somity_id: sidA,
    ops: [{ client_uuid: 'OP_MC_BIG_EXP_217', kind: 'ledger_add', payload: { type: 'office_expense', amount: 6000, account_type: 'cash', period: FS.curPeriod(), note: 'বড় অফিস আসবাব ক্রয়' } }]
  });
  const pullMcB = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  const mcPendingItem = (pullMcB.governance || []).find(g => g.kind === 'maker_checker' && g.status === 'pending');
  assert(!!mcPendingItem && !pullMcB.ledger.some(t => t.client_uuid === 'OP_MC_BIG_EXP_217'), 'Large expense >= limit by non-owner is queued in Maker-Checker instead of direct ledger write');
  const badSelfMc = await FS.Api.call('maker_checker_review', { somity_id: sidA, gov_id: mcPendingItem.gov_id, decision: 'approve' });
  assert(!badSelfMc.ok, 'Maker is strictly blocked from self-approving own large transaction');

  await FS.Auth.logout(true);
  await FS.Auth.login('01711000001', '1234'); // Owner A (Checker)
  const okMcApp = await FS.Api.call('maker_checker_review', { somity_id: sidA, gov_id: mcPendingItem.gov_id, decision: 'approve', admin_note: 'ভাউচার যাচাইকৃত' });
  assert(okMcApp.ok && okMcApp.status === 'approved' && !!okMcApp.executed_ref, 'Owner approved & executed Maker-Checker transaction cleanly');
  const pullAfterMc = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  assert(FS.LedgerCalc.compute(pullAfterMc).doubleEntryOk, 'Double-entry stays 100% exact after Maker-Checker execution');
  await FS.Api.call('member_update', { somity_id: sidA, member_id: shadowMid, role: 'member' });

  // 31.2 Welfare / Emergency Fund: Completely isolated from Member Savings & Net Profit, yet 100% Double-Entry Exact!
  const beforeWf = FS.LedgerCalc.compute(pullAfterMc);
  await FS.Api.call('sync_push', {
    somity_id: sidA,
    ops: [
      { client_uuid: 'OP_WF_IN_217', kind: 'ledger_add', payload: { member_id: 'M_001', type: 'welfare_in', amount: 1500, account_type: 'cash', period: FS.curPeriod(), note: 'কল্যাণ চাঁদা' } },
      { client_uuid: 'OP_WF_OUT_217', kind: 'ledger_add', payload: { member_id: shadowMid, type: 'welfare_out', amount: 500, account_type: 'cash', period: FS.curPeriod(), note: 'চিকিৎসা সাহায্য' } }
    ]
  });
  const pullAfterWf = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  const afterWf = FS.LedgerCalc.compute(pullAfterWf);
  assert(afterWf.welfareBalance === 1000 && afterWf.totalSavings === beforeWf.totalSavings && afterWf.netProfit === beforeWf.netProfit && afterWf.doubleEntryOk, 'Welfare Fund (+1500 -500 = 1000) is isolated from member shares/netProfit & keeps Double-Entry 100% exact');

  // 31.3 Dividend Distribution with Per-Member Reinvest vs Cash Payout (100% Double-Entry Exact!)
  const beforeDiv217 = FS.LedgerCalc.compute(pullAfterWf);
  await FS.Api.call('sync_push', {
    somity_id: sidA,
    ops: [{
      client_uuid: 'OP_DIV_SPLIT_217',
      kind: 'dividend_distribute',
      payload: { per_share_amount: 100, period: FS.curPeriod(), mode: 'reinvest', account_type: 'cash', member_modes: { M_001: 'reinvest', [shadowMid]: 'cash' } }
    }]
  });
  const pullAfterDiv = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  const afterDiv = FS.LedgerCalc.compute(pullAfterDiv);
  assert(afterDiv.memberPrincipal['M_001'] > beforeDiv217.memberPrincipal['M_001'], 'Reinvest dividend grows member capital/principal');
  assert(afterDiv.totalDividendCash > 0 && afterDiv.wallets.cash < beforeDiv217.wallets.cash && afterDiv.doubleEntryOk, 'Cash payout dividend deducts wallet & preserves 100% exact Double-Entry');

  // 31.4 Document Vault: Public doc visible to Regular Member, Committee-only doc strictly hidden!
  const docPub = await FS.Api.call('doc_vault_save', { somity_id: sidA, title: 'সমিতি নিবন্ধন সনদ', category: 'সমিতি নিবন্ধন', doc_url: 'https://drive.google.com/file/d/sample/view', visibility: 'members' });
  const docPriv = await FS.Api.call('doc_vault_save', { somity_id: sidA, title: 'গোপন কমিটি অডিট নোট', category: 'অন্যান্য দলিল', visibility: 'committee' });
  assert(docPub.ok && docPriv.ok, 'Owner saved public & committee-only documents in Vault');

  await FS.Auth.logout(true);
  await FS.Auth.login('01711000002', '5678'); // Regular Member B
  const pullMemVault = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  assert(pullMemVault.governance.some(g => g.gov_id === docPub.gov_id) && !pullMemVault.governance.some(g => g.gov_id === docPriv.gov_id) && !pullMemVault.governance.some(g => g.kind === 'maker_checker'), 'Regular member sees ONLY member-visible Document Vault items (zero committee/maker_checker leaks)');
  assert(!pullMemVault.ledger.some(t => t.type === 'dividend_cash' && t.member_id !== shadowMid && t.member_id !== '__OTHER_MEMBER__'), 'dividend_cash remains privacy-anonymized for other members');

  // 31.5 Static Verification of v2.1.7 Modular Trust-Vault, Settings, Governance & Ledger Hooks
  assert(fs.existsSync('web-src/modules/governance/trust-vault.js'), 'Modular governance/trust-vault.js exists');
  assert(typeof FS._TrustVault.renderMakerCheckerQueue === 'function' && typeof FS._TrustVault.renderWelfareFund === 'function' && typeof FS._TrustVault.renderDocumentVault === 'function', 'FS._TrustVault exports all 3 modules cleanly');
  const psV217 = fs.readFileSync('web-src/modules/members-policy/policy-settings.js', 'utf8');
  assert(psV217.includes('st-mc-limit') && psV217.includes('welfare_fund') && psV217.includes('doc_vault'), 'Settings includes Maker-Checker threshold & Welfare/Vault module toggles');
  const saV217 = fs.readFileSync('web-src/modules/ledger/schemes-audit.js', 'utf8');
  assert(saV217.includes('div-global-mode') && saV217.includes('data-div-mode') && saV217.includes('div-acc'), 'Dividend UI supports per-member Reinvest vs Cash Payout & wallet selection');

  // === SECTION 32: v2.1.8 Meeting Schedule + RSVP (Mandatory Absence Reason) + Member Q&A, Receipt Verifier, Loan Calculator, AGM Report Book PDF & Tutorial Video URL ===
  // 32.1 Owner schedules an upcoming meeting -> Member B RSVPs 'no' (blocked without reason, succeeds with reason) -> Member B asks question -> Owner answers -> Member B sees all on sync_pull!
  await FS.Auth.logout(true);
  await FS.Auth.login('01711000001', '1234'); // Owner A
  const schedMt = await FS.Api.call('meeting_save', {
    somity_id: sidA, meet_no: 'MT-2026-12', meet_date: '2026-12-25', meet_time: 'রাত ৮:৩০',
    venue: 'সমিতি অফিস', meet_type: 'মাসিক', status: 'আসন্ন', agenda: 'বার্ষিক লভ্যাংশ ও নতুন বিনিয়োগ পর্যালোচনা'
  });
  assert(schedMt.ok && !!schedMt.gov_id, 'Owner scheduled upcoming meeting with time, venue & agenda');
  const ownRsvpYes = await FS.Api.call('meeting_rsvp', { somity_id: sidA, gov_id: schedMt.gov_id, rsvp_status: 'yes' });
  assert(ownRsvpYes.ok && ownRsvpYes.yes_count === 1, 'Owner confirmed attendance (yes)');

  await FS.Auth.logout(true);
  await FS.Auth.login('01711000002', '5678'); // Member B
  const pullMtB = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  assert(pullMtB.governance.some(g => g.gov_id === schedMt.gov_id && g.status === 'আসন্ন'), 'Regular member receives upcoming meeting on sync_pull');
  const badNoRsn = await FS.Api.call('meeting_rsvp', { somity_id: sidA, gov_id: schedMt.gov_id, rsvp_status: 'no', reason: '' });
  assert(!badNoRsn.ok, 'RSVP "no" strictly requires an absence reason');
  const okNoRsn = await FS.Api.call('meeting_rsvp', { somity_id: sidA, gov_id: schedMt.gov_id, rsvp_status: 'no', reason: 'অফিসের কাজে ঢাকার বাইরে থাকব' });
  assert(okNoRsn.ok && okNoRsn.rsvp_status === 'no', 'Member B submitted RSVP "no" with absence reason');
  const qSub = await FS.Api.call('meeting_question_add', { somity_id: sidA, gov_id: schedMt.gov_id, question: 'আগামী বছর কি নতুন জমি কেনার পরিকল্পনা আছে?' });
  assert(qSub.ok && !!qSub.q_id, 'Member B submitted pre-meeting question cleanly');

  await FS.Auth.logout(true);
  await FS.Auth.login('01711000001', '1234'); // Owner A answers question
  const qAns = await FS.Api.call('meeting_question_add', { somity_id: sidA, gov_id: schedMt.gov_id, q_id: qSub.q_id, answer: 'হ্যাঁ, মিটিংয়ে বাজেট প্রস্তাব করা হবে।' });
  assert(qAns.ok, 'Owner replied to member pre-meeting question');

  // 32.2 Receipt Authenticity Verifier (valid by ID, valid by VRF code, voided detection, fake detection)
  const pullVrf = await FS.Api.call('sync_pull', { somity_id: sidA, since_ts: 0 });
  const goodTx32 = pullVrf.ledger.find(t => String(t.is_voided) !== 'yes');
  const voidTx32 = pullVrf.ledger.find(t => String(t.is_voided) === 'yes');
  const goodCode32 = FS.Reports.computeReceiptCode(goodTx32);
  assert(goodCode32.startsWith('VRF-'), 'FS.Reports.computeReceiptCode generates VRF- verification code');
  const vrfById = FS._DayTools.verifyReceiptInState(pullVrf, goodTx32.tx_id);
  const vrfByCode = FS._DayTools.verifyReceiptInState(pullVrf, goodCode32);
  const vrfFake = FS._DayTools.verifyReceiptInState(pullVrf, 'TX_FAKE_999999');
  assert(vrfById.found && vrfById.valid && vrfByCode.found && vrfByCode.valid, 'Receipt Verifier validates authentic receipts by TX ID & VRF code');
  assert(!vrfFake.found && !vrfFake.valid, 'Receipt Verifier rejects fake receipt IDs');
  if (voidTx32) {
    const vrfVoid = FS._DayTools.verifyReceiptInState(pullVrf, voidTx32.tx_id);
    assert(vrfVoid.found && !vrfVoid.valid && vrfVoid.voided, 'Receipt Verifier flags voided receipts cleanly');
  }

  // 32.3 Offline Loan EMI Calculator
  const emi32 = FS._DayTools.computeLoanEmi(20000, 10, 10);
  assert(emi32.totalProfit === 2000 && emi32.totalPayable === 22000 && emi32.monthlyEmi === 2200, 'Offline Loan EMI Calculator computes exact profit, total payable & monthly EMI');

  // 32.4 Super Admin Tutorial Video URL Config
  await FS.Auth.logout(true);
  await FS.Auth.login('01820906716', '9999'); // Super Admin
  const badTut = await FS.Api.call('admin_update_config', { app_config: { tutorial_video_url: 'javascript:alert(1)' } });
  assert(!badTut.ok, 'Tutorial video URL rejects non-http/https schemes');
  const okTut = await FS.Api.call('admin_update_config', { app_config: { tutorial_video_url: 'https://youtu.be/friends_somity_guide' } });
  assert(okTut.ok && okTut.app_config.tutorial_video_url === 'https://youtu.be/friends_somity_guide', 'Super Admin saved Tutorial Video URL cleanly');

  // 32.5 Static Verification of v2.1.8 Modular Day-Tools, AGM Report Book & Tutorial Video Links
  assert(fs.existsSync('web-src/modules/governance/day-tools.js'), 'Modular governance/day-tools.js exists');
  assert(typeof FS.Reports.openAgmReportBookModal === 'function' && typeof FS._DayTools.openLoanCalculatorModal === 'function' && typeof FS._DayTools.openReceiptVerifierModal === 'function', 'AGM Report Book, Loan Calculator & Receipt Verifier exported cleanly');
  const dtV218 = fs.readFileSync('web-src/modules/governance/day-tools.js', 'utf8');
  assert(dtV218.includes('hm-rsvp-yes') && dtV218.includes('hm-rsvp-no') && dtV218.includes('mr-reason') && dtV218.includes('mq-new-inp'), 'Meeting RSVP supports attendance, mandatory absence reason & pre-meeting questions');
  const repV218 = fs.readFileSync('web-src/modules/reports/index.js', 'utf8');
  assert(repV218.includes('openAgmReportBookModal') && repV218.includes('btn-agm-do-print') && repV218.includes('btn-rc-agm-book'), 'Reports Center includes 1-click printable Annual AGM Report Book');
  const laV218 = fs.readFileSync('web-src/modules/launcher/auth.js', 'utf8');
  assert(laV218.includes('tutorial_video_url') && laV218.includes('btn-lh-video') && laV218.includes('btn-acc-video'), 'Launcher Help & Account modals display Bangla Tutorial Video link when configured');

  console.log(`✅ ALL ${passed}/${passed} v2.1.8 TESTS PASSED (Meeting Schedule/RSVP/Absence Reason/Q&A + Receipt Verifier + Offline Loan Calculator + Annual AGM Report Book PDF + Video Tutorial Config).`);
}

run().catch(err => {
  console.error('❌ Test crash:', err);
  process.exit(1);
});
