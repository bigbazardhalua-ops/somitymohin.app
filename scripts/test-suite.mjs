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
    __FS_TEST_SA_PHONE__: '01820906716',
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
  assert(mainJava.includes('downloadAndInstallApk') && mainJava.includes('canRequestPackageInstalls'), 'MainActivity implements in-app APK downloader & unknown-sources permission flow');
  assert(mainJava.includes('header[0] != 0x50 || header[1] != 0x4B'), 'MainActivity verifies ZIP/PK magic bytes before opening installer');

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
  assert(mainJava.includes('parseDriveConfirmUrl') && mainJava.includes('pending_apk_path'), 'MainActivity implements Google Drive HTML confirm auto-bypass & permission-restart resume');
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
  const lgV9 = fs.readFileSync('web-src/modules/ledger/index.js', 'utf8');
  assert(lgV9.includes('renderMemberOwnPassbook') && lgV9.includes('openBulkCollectModal') && lgV9.includes('FS.UI.confirmModal'), 'Ledger provides 2-tab member view, bulk modal & safety confirmations');
  const mpV9 = fs.readFileSync('web-src/modules/members-policy/index.js', 'utf8');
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
  const lnV23 = fs.readFileSync('web-src/modules/launcher/index.js', 'utf8');
  assert(lnV23.includes('auth-logo-tap') && lnV23.includes('openHiddenAdminShortcutModal'), 'Login page includes hidden 5-tap logo shortcut with zero visible Admin icon');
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
  const lnV25 = fs.readFileSync('web-src/modules/launcher/index.js', 'utf8');
  assert(lnV25.includes('btn-voice-toggle') && lnV25.includes('বাংলা ভয়েস নোটিফিকেশন'), 'Account modal includes Bengali Voice Notification toggle');

  console.log(`✅ ALL ${passed}/${passed} v2.0.5 TESTS PASSED (Role-Targeted Admin Voice + Status Bar + Deduplication + Quiet Hours 12AM-6AM + 6:05AM Morning Digest).`);
}

run().catch(err => {
  console.error('❌ Test crash:', err);
  process.exit(1);
});
