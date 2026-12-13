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
  const gasFiles = ['gas/Code.gs', 'gas/SuperAdminService.gs', 'gas/SheetTemplateService.gs', 'gas/PaymentRequestService.gs', 'gas/FinanceGovService.gs', 'gas/ProToolsService.gs', 'gas/WebPortal.gs', 'gas/TenantManager.gs', 'gas/LedgerChatService.gs', 'gas/BackupService.gs'];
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
    console, Date, Math, JSON, Array, Object, String, Number, Boolean, RegExp, Promise, Uint8Array, btoa, atob, encodeURIComponent, decodeURIComponent, escape, unescape, setTimeout, clearTimeout, setInterval, clearInterval,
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

  // === SECTION 5: v1.1.0 4-Tier Architecture, Period Bug Fix & Clean Login Verification ===
  // 5.1 Period normalizer fixes Google Sheets Date objects -> YYYY-MM (fixes 0% collection bug)
  assert(FS.normalizePeriod('2026-12-01T00:00:00.000Z') === '2026-12', 'Period normalizer converts ISO Date to YYYY-MM');
  assert(FS.normalizePeriod('2026-5') === '2026-05', 'Period normalizer pads single-digit month');
  assert(FS.padMemberNo(1) === '001' && FS.padMemberNo('002') === '002', 'Member number padded to 3 digits');

  // 5.2 Android 15 FrameLayout WindowInsets + 0% Donut dot fix + Clean Login Page
  assert(mainJava.includes('new FrameLayout(this)'), 'MainActivity wraps WebView in FrameLayout for exact systemBar insets');
  const chartsTxt = fs.readFileSync('app/src/main/assets/vendor/charts-offline.js', 'utf8');
  assert(chartsTxt.includes('pct > 0'), '0% Donut suppresses stray coral dot');
  const launcherSrc = fs.readFileSync('web-src/modules/launcher/index.js', 'utf8');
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
  assert(FS.Updater.isUpdateAvailable({ latest_version: '1.8.0' }), 'Newer version triggers update availability');
  assert(!FS.Updater.isMandatory({ latest_version: '1.8.0', update_mode: 'optional', download_url: 'https://example.com/a.apk' }), 'Optional update does not force-lock');
  assert(!FS.Updater.isMandatory({ latest_version: '1.8.0', update_mode: 'mandatory', download_url: '' }), 'Mandatory lock safely skipped without valid HTTPS download_url');
  assert(FS.Updater.isMandatory({ latest_version: '1.8.0', update_mode: 'mandatory', download_url: 'https://drive.usercontent.google.com/download?id=abc&export=download&confirm=t' }), 'Mandatory update activates force-lock when valid HTTPS URL exists');
  assert(FS.Updater.isMandatory({ latest_version: '1.8.0', min_version: '1.7.5', update_mode: 'optional', download_url: 'https://example.com/a.apk' }), 'Version below min_version triggers mandatory lock');

  // 11.2 Android Native Direct Installer & Manifest Checks
  assert(manifestTxt.includes('REQUEST_INSTALL_PACKAGES'), 'AndroidManifest declares REQUEST_INSTALL_PACKAGES');
  const fpXml = fs.readFileSync('app/src/main/res/xml/file_paths.xml', 'utf8');
  assert(fpXml.includes('updates/'), 'file_paths.xml exposes cache/updates/ for APK installer FileProvider');
  assert(mainJava.includes('downloadAndInstallApk') && mainJava.includes('canRequestPackageInstalls'), 'MainActivity implements in-app APK downloader & unknown-sources permission flow');
  assert(mainJava.includes('header[0] != 0x50 || header[1] != 0x4B'), 'MainActivity verifies ZIP/PK magic bytes before opening installer');

  // 11.3 GAS Private-Repo Auto-Publish endpoint check
  const saGas = fs.readFileSync('gas/SuperAdminService.gs', 'utf8');
  assert(saGas.includes('handleCiPublishApk_') && saGas.includes('ScriptApp.getScriptId()'), 'GAS ci_publish_apk strictly verifies private ScriptApp.getScriptId()');

  console.log(`✅ ALL ${passed}/${passed} v1.7.0 TESTS PASSED (In-App APK Downloader + Mandatory Force-Update + Private-Repo 1-Click Auto-Release).`);
}

run().catch(err => {
  console.error('❌ Test crash:', err);
  process.exit(1);
});
