/**
 * FinanceGovService.gs - v1.4.0 Multi-Bank, Bank-Linked FDR, Investments & Land (Split Funding + Asset Sale),
 * Two-Way Loans & Guarantors, Fine Waivers, Meetings/AGM, Share Transfers, Committee, Exit NOC & Fiscal Year Lock
 */

function ensureFinanceGovTabs_(ss) {
  var schemas = {
    Bank_Accounts: ['bank_id', 'bank_name', 'branch', 'acct_last4', 'opening_balance', 'status', 'created_at', 'updated_at'],
    Bank_Txns: ['btx_id', 'bank_id', 'to_bank_id', 'tx_type', 'amount', 'tx_date', 'note', 'ref_id', 'created_by', 'created_at'],
    Investments_And_Land: ['asset_id', 'kind', 'sector', 'title', 'purchase_date', 'principal', 'paid_amount', 'expected_rate', 'actual_profit', 'market_value', 'bank_id', 'maturity_date', 'meta_json', 'status', 'created_at', 'updated_at'],
    Governance_Records: ['gov_id', 'kind', 'ref_no', 'title', 'record_date', 'status', 'meta_json', 'created_by', 'created_at', 'updated_at'],
    Loan_Requests: ['lreq_id', 'member_id', 'user_id', 'member_name', 'amount', 'emi_count', 'purpose', 'guarantor_member_id', 'guarantor_user_id', 'guarantor_name', 'guarantor_status', 'status', 'admin_note', 'reviewed_by', 'loan_id', 'created_at', 'updated_at']
  };
  Object.keys(schemas).forEach(function(tab) {
    var sh = ss.getSheetByName(tab);
    if (!sh) {
      sh = ss.insertSheet(tab);
      sh.appendRow(schemas[tab]);
      sh.setFrozenRows(1);
      try { sh.hideSheet(); } catch (e) {}
    }
  });
}

function ensureLoanMetaCol_(lnSh) {
  if (!lnSh) return;
  if (lnSh.getLastColumn() < 12 || String(lnSh.getRange(1, 12).getValue()) !== 'meta_json') {
    lnSh.getRange(1, 12).setValue('meta_json');
  }
}

function isPeriodLocked_(ss, periodStr) {
  var p = normalizePeriod_(periodStr || '');
  if (!p || p.length < 4) return false;
  var yr = p.slice(0, 4);
  var st = loadSomitySettings_(ss);
  var locked = Array.isArray(st.locked_years) ? st.locked_years : [];
  return locked.indexOf(yr) !== -1;
}

/* ==================== 1. MULTI-BANK ACCOUNTS & TRANSFERS ==================== */

function handleBankAccountSave_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, ['owner', 'admin', 'cashier']);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensureFinanceGovTabs_(ctx.ss);

  var bName = String(body.bank_name || '').trim();
  if (bName.length < 2) return { ok: false, error: 'ব্যাংকের নাম লিখুন' };

  var sh = ctx.ss.getSheetByName('Bank_Accounts');
  var bankId = String(body.bank_id || ('BNK_' + Date.now()));
  var branch = String(body.branch || '').trim().slice(0, 80);
  var last4 = String(body.acct_last4 || '').trim().slice(0, 30);
  var opening = Math.max(0, Number(body.opening_balance || 0));
  var status = String(body.status || 'active') === 'closed' ? 'closed' : 'active';
  var now = Date.now();

  var rowObj = findRowByCol_(sh, 0, bankId);
  if (rowObj) {
    sh.getRange(rowObj.rowIndex, 4).setNumberFormat('@');
    sh.getRange(rowObj.rowIndex, 1, 1, 8).setValues([[bankId, bName, branch, last4, opening, status, rowObj.values[6] || now, now]]);
  } else {
    appendPlainTextRow_(sh, [bankId, bName, branch, last4, opening, status, now, now], [3]);
  }
  appendAudit_(ctx.ss, user, 'BANK_ACCOUNT_SAVE', bankId, { bank_name: bName, opening: opening });
  return { ok: true, bank_id: bankId, message: 'ব্যাংক অ্যাকাউন্ট সংরক্ষিত হয়েছে ✓' };
}

function handleBankTxnAdd_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, ['owner', 'admin', 'cashier']);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensureFinanceGovTabs_(ctx.ss);

  var txType = String(body.tx_type || 'cash_to_bank');
  if (['cash_to_bank', 'bank_to_cash', 'bank_transfer'].indexOf(txType) === -1) {
    return { ok: false, error: 'অবৈধ ব্যাংক লেনদেনের ধরন' };
  }
  var amt = Number(body.amount || 0);
  if (amt <= 0) return { ok: false, error: 'সঠিক টাকার পরিমাণ দিন' };

  var bankId = String(body.bank_id || '');
  var toBankId = String(body.to_bank_id || '');
  if (!bankId) return { ok: false, error: 'ব্যাংক অ্যাকাউন্ট নির্বাচন করুন' };
  if (txType === 'bank_transfer' && (!toBankId || toBankId === bankId)) {
    return { ok: false, error: 'স্থানান্তরের জন্য ভিন্ন গন্তব্য ব্যাংক নির্বাচন করুন' };
  }

  var txDate = String(body.tx_date || Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM-dd'));
  var note = String(body.note || '').trim().slice(0, 200);
  var now = Date.now();
  var btxId = 'BTX_' + now;

  ctx.ss.getSheetByName('Bank_Txns').appendRow([
    btxId, bankId, toBankId, txType, amt, txDate, note, '', user.name, now
  ]);

  // Reflect cash <-> bank movement in Ledger wallets while keeping net total unchanged
  var lSh = ctx.ss.getSheetByName('Ledger');
  var per = normalizePeriod_(txDate.slice(0, 7));
  if (txType === 'cash_to_bank') {
    appendPlainTextRow_(lSh, ['TX_B1_' + now, 'B1_' + btxId, '', 'transfer_out', amt, 'cash', per, 'no', 'ব্যাংকে জমা: ' + note, user.name, 'no', user.user_id, now, now], [6]);
    appendPlainTextRow_(lSh, ['TX_B2_' + now, 'B2_' + btxId, '', 'transfer_in', amt, 'bank', per, 'no', 'ব্যাংকে জমা: ' + note, user.name, 'no', user.user_id, now, now], [6]);
    recalcAccountsSummary_(ctx.ss);
  } else if (txType === 'bank_to_cash') {
    appendPlainTextRow_(lSh, ['TX_B1_' + now, 'B1_' + btxId, '', 'transfer_out', amt, 'bank', per, 'no', 'ব্যাংক থেকে উত্তোলন: ' + note, user.name, 'no', user.user_id, now, now], [6]);
    appendPlainTextRow_(lSh, ['TX_B2_' + now, 'B2_' + btxId, '', 'transfer_in', amt, 'cash', per, 'no', 'ব্যাংক থেকে উত্তোলন: ' + note, user.name, 'no', user.user_id, now, now], [6]);
    recalcAccountsSummary_(ctx.ss);
  }

  appendAudit_(ctx.ss, user, 'BANK_TXN_ADD', btxId, { tx_type: txType, amount: amt, bank_id: bankId, to_bank_id: toBankId });
  return { ok: true, btx_id: btxId, message: 'ব্যাংক লেনদেন সংরক্ষিত হয়েছে ✓' };
}

/* ==================== 2. INVESTMENTS, LAND PARCELS & BANK-LINKED FDR ==================== */

function handleAssetSave_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, ['owner', 'admin', 'cashier']);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensureFinanceGovTabs_(ctx.ss);

  var kind = String(body.kind || 'investment'); // investment | land | bank_fdr
  if (['investment', 'land', 'bank_fdr'].indexOf(kind) === -1) return { ok: false, error: 'অবৈধ সম্পদের ধরন' };

  var title = String(body.title || '').trim();
  var principal = Number(body.principal || 0);
  if (!title || principal <= 0) return { ok: false, error: 'নাম ও সঠিক মূলধন/মূল্য দিন' };
  var mcLimA = Math.max(0, Number((loadSomitySettings_(ctx.ss) || {}).maker_checker_limit || 0));
  if (!body._mc_approved && perm.role !== 'owner' && mcLimA > 0 && principal >= mcLimA) {
    var mcA = queueMakerCheckerRecord_(ctx.ss, somityId, ctx.name, user, 'asset_save', principal, String(body.source_account || 'cash'), body);
    return { ok: true, pending_approval: true, gov_id: mcA.gov_id, message: '৳' + principal + ' বিনিয়োগে ২য় অনুমোদন (Maker-Checker) অনুরোধ পাঠানো হয়েছে ✓' };
  }

  var sh = ctx.ss.getSheetByName('Investments_And_Land');
  var assetId = String(body.asset_id || ('AST_' + Date.now()));
  var sector = String(body.sector || (kind === 'land' ? 'জমি' : (kind === 'bank_fdr' ? 'ব্যাংক FDR' : 'ব্যবসায়িক প্রকল্প'))).trim();
  var pDate = String(body.purchase_date || Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM-dd'));
  var expRate = Number(body.expected_rate || 0);
  var actualProfit = Number(body.actual_profit || 0);
  var marketVal = Number(body.market_value || principal);
  var bankId = String(body.bank_id || '');
  var matDate = String(body.maturity_date || '');
  var meta = body.meta || {};
  if (kind === 'land') {
    meta.reg_cost = Math.max(0, Number(meta.reg_cost || 0));
    meta.other_cost = Math.max(0, Number(meta.other_cost || 0));
    if (!Array.isArray(meta.payments)) meta.payments = [];
  }
  if (!Array.isArray(meta.sales)) meta.sales = [];

  // For land, paid_amount starts at 0 until Bayna/installment payments are recorded (no upfront full cash deduction!)
  var paidAmount = kind === 'land' ? Number(body.paid_amount || 0) : principal;
  var now = Date.now();
  var per = normalizePeriod_(pDate.slice(0, 7));

  sh.appendRow([
    assetId, kind, sector, title, pDate, principal, paidAmount,
    expRate, actualProfit, marketVal, bankId, matDate,
    JSON.stringify(meta), 'active', now, now
  ]);

  var lSh = ctx.ss.getSheetByName('Ledger');
  if (kind === 'bank_fdr') {
    // Bank-linked FDR: deduct from specific bank account so same money is NEVER double-counted!
    if (bankId) {
      ctx.ss.getSheetByName('Bank_Txns').appendRow([
        'BTX_FDR_' + now, bankId, '', 'fdr_debit', principal, pDate, 'ব্যাংক FDR খোলা: ' + title, assetId, user.name, now
      ]);
    }
    appendPlainTextRow_(lSh, ['TX_FDR_' + now, 'FDR_' + assetId, '', 'asset_invest', principal, 'bank', per, 'no', 'ব্যাংক FDR: ' + title, user.name, 'no', user.user_id, now, now], [6]);
    recalcAccountsSummary_(ctx.ss);
  } else if (kind === 'investment') {
    var srcAcc = ['cash', 'bkash', 'nagad', 'bank'].indexOf(String(body.source_account || 'cash')) !== -1 ? String(body.source_account || 'cash') : 'cash';
    if (srcAcc === 'bank' && bankId) {
      ctx.ss.getSheetByName('Bank_Txns').appendRow([
        'BTX_INV_' + now, bankId, '', 'fdr_debit', principal, pDate, 'বিনিয়োগ: ' + title, assetId, user.name, now
      ]);
    }
    appendPlainTextRow_(lSh, ['TX_INV_' + now, 'INV_' + assetId, '', 'asset_invest', principal, srcAcc, per, 'no', 'বিনিয়োগ (' + sector + '): ' + title, user.name, 'no', user.user_id, now, now], [6]);
    if (actualProfit > 0) {
      appendPlainTextRow_(lSh, ['TX_IPF_' + now, 'IPF_' + assetId, '', 'invest_profit', actualProfit, srcAcc, per, 'no', 'বিনিয়োগ লাভ: ' + title, user.name, 'no', user.user_id, now, now], [6]);
    } else if (actualProfit < 0) {
      appendPlainTextRow_(lSh, ['TX_ILS_' + now, 'ILS_' + assetId, '', 'invest_loss', Math.abs(actualProfit), srcAcc, per, 'no', 'বিনিয়োগ ক্ষতি: ' + title, user.name, 'no', user.user_id, now, now], [6]);
    }
    recalcAccountsSummary_(ctx.ss);
  }

  appendAudit_(ctx.ss, user, 'ASSET_SAVE', assetId, { kind: kind, title: title, principal: principal });
  markHumanSheetsDirty_(somityId);
  return { ok: true, asset_id: assetId, message: (kind === 'land' ? 'জমি রেকর্ড' : (kind === 'bank_fdr' ? 'ব্যাংক FDR' : 'বিনিয়োগ')) + ' সংরক্ষিত হয়েছে ✓' };
}

function handleLandPaymentAdd_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, ['owner', 'admin', 'cashier']);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensureFinanceGovTabs_(ctx.ss);

  var aSh = ctx.ss.getSheetByName('Investments_And_Land');
  var rowObj = findRowByCol_(aSh, 0, String(body.asset_id || ''));
  if (!rowObj || String(rowObj.values[1]) !== 'land') return { ok: false, error: 'জমি পাওয়া যায়নি' };

  var ownAmt = Math.max(0, Number(body.own_amount || 0));
  var borrowAmt = Math.max(0, Number(body.borrow_amount || 0));
  var totalPay = ownAmt + borrowAmt;
  if (totalPay <= 0) return { ok: false, error: 'নিজস্ব টাকা বা ধারের টাকার অঙ্ক দিন' };

  var payType = String(body.pay_type || 'বায়না');
  var pDate = String(body.pay_date || Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM-dd'));
  var srcAcc = ['cash', 'bkash', 'nagad', 'bank'].indexOf(String(body.source_account || 'cash')) !== -1 ? String(body.source_account || 'cash') : 'cash';
  var bankId = String(body.bank_id || '');
  var creditor = String(body.creditor || '').trim();
  var note = String(body.note || '').trim().slice(0, 200);
  var now = Date.now();
  var per = normalizePeriod_(pDate.slice(0, 7));

  var meta = {};
  try { meta = JSON.parse(String(rowObj.values[12] || '{}')); } catch (e) {}
  if (!Array.isArray(meta.payments)) meta.payments = [];

  var payId = 'LP_' + now;
  meta.payments.push({
    pay_id: payId, pay_type: payType, date: pDate, total: totalPay,
    own_amount: ownAmt, borrow_amount: borrowAmt, creditor: creditor,
    source: srcAcc, bank_id: bankId, note: note
  });

  var newPaid = Number(rowObj.values[6] || 0) + totalPay;
  aSh.getRange(rowObj.rowIndex, 7).setValue(newPaid);
  aSh.getRange(rowObj.rowIndex, 13).setValue(JSON.stringify(meta));
  aSh.getRange(rowObj.rowIndex, 16).setValue(now);

  // Capital Expenditure from Somity's own money (reduces cash/bank, NEVER deducted from Net Profit!)
  var lSh = ctx.ss.getSheetByName('Ledger');
  var landTitle = String(rowObj.values[3] || 'জমি');
  if (ownAmt > 0) {
    if (srcAcc === 'bank' && bankId) {
      ctx.ss.getSheetByName('Bank_Txns').appendRow([
        'BTX_LND_' + now, bankId, '', 'land_debit', ownAmt, pDate, 'জমি ' + payType + ': ' + landTitle, payId, user.name, now
      ]);
    }
    appendPlainTextRow_(lSh, [
      'TX_LND_' + now, 'LND_' + payId, '', 'asset_invest', ownAmt, srcAcc, per, 'no',
      'জমি ' + payType + ' (' + landTitle + ')' + (note ? ' • ' + note : ''), user.name, 'no', user.user_id, now, now
    ], [6]);
    recalcAccountsSummary_(ctx.ss);
  }

  // Split Funding: Borrowed portion automatically creates a Somity Payable Loan!
  if (borrowAmt > 0) {
    var lnSh = ctx.ss.getSheetByName('Loans');
    ensureLoanMetaCol_(lnSh);
    var lnMeta = {
      direction: 'taken',
      party_type: 'external',
      party_name: creditor || ('জমি ধার (' + landTitle + ')'),
      source_account: 'land_direct',
      guarantors: [],
      principal_paid: 0,
      interest_paid: 0,
      emi_marks: [],
      note: 'জমি ' + payType + ' বাবদ স্প্লিট ফান্ডিং ধার (' + landTitle + ')'
    };
    lnSh.appendRow([
      'LN_LND_' + now, 'LNLND_' + payId, '', borrowAmt, 0, 1, 0, 'active', 10, now, now, JSON.stringify(lnMeta)
    ]);
  }

  appendAudit_(ctx.ss, user, 'LAND_PAYMENT', String(rowObj.values[0]), { pay_type: payType, own: ownAmt, borrow: borrowAmt });
  markHumanSheetsDirty_(somityId);
  return { ok: true, pay_id: payId, paid_amount: newPaid, message: 'জমির পেমেন্ট সংরক্ষিত হয়েছে' + (borrowAmt > 0 ? ' (ধারের অংশ অটো দেনায় যুক্ত ✓)' : ' ✓') };
}

function handleAssetSell_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, ['owner', 'admin', 'cashier']);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensureFinanceGovTabs_(ctx.ss);

  var aSh = ctx.ss.getSheetByName('Investments_And_Land');
  var rowObj = findRowByCol_(aSh, 0, String(body.asset_id || ''));
  if (!rowObj) return { ok: false, error: 'সম্পদ পাওয়া যায়নি' };

  var soldPrin = Number(body.sold_principal || 0);
  var proceeds = Number(body.proceeds || 0);
  if (soldPrin <= 0 || proceeds < 0) return { ok: false, error: 'সঠিক মূলধন ও প্রাপ্ত টাকা দিন' };

  var curPaid = Number(rowObj.values[6] || rowObj.values[5] || 0);
  if (soldPrin > curPaid) soldPrin = curPaid;

  var profitLoss = proceeds - soldPrin;
  var destAcc = ['cash', 'bkash', 'nagad', 'bank'].indexOf(String(body.dest_account || 'cash')) !== -1 ? String(body.dest_account || 'cash') : 'cash';
  var bankId = String(body.bank_id || rowObj.values[10] || '');
  var sDate = String(body.sale_date || Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM-dd'));
  var note = String(body.note || '').trim().slice(0, 200);
  var now = Date.now();
  var per = normalizePeriod_(sDate.slice(0, 7));

  var meta = {};
  try { meta = JSON.parse(String(rowObj.values[12] || '{}')); } catch (e) {}
  if (!Array.isArray(meta.sales)) meta.sales = [];
  var saleId = 'SL_' + now;
  meta.sales.push({ sale_id: saleId, date: sDate, sold_principal: soldPrin, proceeds: proceeds, profit_loss: profitLoss, dest: destAcc, bank_id: bankId, note: note });

  var remPrin = Math.max(0, Number(rowObj.values[5] || 0) - soldPrin);
  var remPaid = Math.max(0, curPaid - soldPrin);
  var newActualProfit = Number(rowObj.values[8] || 0) + profitLoss;
  var newStatus = remPaid <= 0 ? 'sold' : 'active';

  aSh.getRange(rowObj.rowIndex, 6, 1, 4).setValues([[remPrin, remPaid, rowObj.values[7], newActualProfit]]);
  aSh.getRange(rowObj.rowIndex, 13, 1, 2).setValues([[JSON.stringify(meta), newStatus]]);
  aSh.getRange(rowObj.rowIndex, 16).setValue(now);

  // Return principal + book profit/loss cleanly for Double-Entry reconciliation
  var lSh = ctx.ss.getSheetByName('Ledger');
  var title = String(rowObj.values[3] || 'সম্পদ');
  var finalDest = (String(rowObj.values[1]) === 'bank_fdr' && bankId) ? 'bank' : destAcc;

  if (finalDest === 'bank' && bankId) {
    ctx.ss.getSheetByName('Bank_Txns').appendRow([
      'BTX_SL_' + now, bankId, '', 'sale_credit', proceeds, sDate, 'বিক্রয়/ভাঙানো: ' + title, saleId, user.name, now
    ]);
  }
  appendPlainTextRow_(lSh, ['TX_RET_' + now, 'RET_' + saleId, '', 'asset_return', soldPrin, finalDest, per, 'no', 'মূলধন ফেরত (' + title + ')', user.name, 'no', user.user_id, now, now], [6]);
  if (profitLoss > 0) {
    appendPlainTextRow_(lSh, ['TX_SPF_' + now, 'SPF_' + saleId, '', 'invest_profit', profitLoss, finalDest, per, 'no', 'সম্পদ বিক্রয়/FDR লাভ (' + title + ')', user.name, 'no', user.user_id, now, now], [6]);
  } else if (profitLoss < 0) {
    appendPlainTextRow_(lSh, ['TX_SLS_' + now, 'SLS_' + saleId, '', 'invest_loss', Math.abs(profitLoss), finalDest, per, 'no', 'সম্পদ বিক্রয় ক্ষতি (' + title + ')', user.name, 'no', user.user_id, now, now], [6]);
  }
  recalcAccountsSummary_(ctx.ss);

  appendAudit_(ctx.ss, user, 'ASSET_SELL', String(rowObj.values[0]), { sold_principal: soldPrin, proceeds: proceeds, profit_loss: profitLoss });
  markHumanSheetsDirty_(somityId);
  return { ok: true, sale_id: saleId, profit_loss: profitLoss, message: 'সম্পদ বিক্রয়/ভাঙানো সম্পন্ন (লাভ/ক্ষতি: ৳' + profitLoss + ') ✓' };
}

/* ==================== 3. TWO-WAY LOANS, GUARANTORS & EMI CHECKLIST ==================== */

function handleLoanAdvancedCreate_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, null);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  var myPerms = resolveMemberPerms_(ctx.ss, user.user_id, perm.role);
  if (!myPerms.can_manage_loans) return { ok: false, error: 'ঋণ পরিচালনার অনুমতি আপনার নেই' };

  var prin = Number(body.principal || 0);
  if (prin <= 0) return { ok: false, error: 'সঠিক ঋণের পরিমাণ দিন' };

  var direction = String(body.direction || 'given') === 'taken' ? 'taken' : 'given';
  var mcLimL = Math.max(0, Number((loadSomitySettings_(ctx.ss) || {}).maker_checker_limit || 0));
  if (!body._mc_approved && direction === 'given' && perm.role !== 'owner' && mcLimL > 0 && prin >= mcLimL) {
    var mcL = queueMakerCheckerRecord_(ctx.ss, somityId, ctx.name, user, 'loan_advanced_create', prin, String(body.account_type || 'cash'), body);
    return { ok: true, pending_approval: true, gov_id: mcL.gov_id, message: '৳' + prin + ' ঋণ বিতরণে ২য় অনুমোদন (Maker-Checker) অনুরোধ পাঠানো হয়েছে ✓' };
  }
  var partyType = String(body.party_type || 'member') === 'external' ? 'external' : 'member';
  var memberId = partyType === 'member' ? String(body.member_id || '') : '';
  var partyName = String(body.party_name || '').trim();
  var rate = Math.max(0, Number(body.profit_rate || 0));
  var emiCount = Math.max(1, Number(body.emi_count || 10));
  var acc = ['cash', 'bkash', 'nagad', 'bank'].indexOf(String(body.account_type || 'cash')) !== -1 ? String(body.account_type || 'cash') : 'cash';
  var guarantors = Array.isArray(body.guarantors) ? body.guarantors.slice(0, 3) : [];
  var dueDate = String(body.due_date || '');
  var note = String(body.note || '').trim().slice(0, 200);

  var now = Date.now();
  var loanId = 'LN_' + now;
  var lnSh = ctx.ss.getSheetByName('Loans');
  ensureLoanMetaCol_(lnSh);

  var meta = {
    direction: direction,
    party_type: partyType,
    party_name: partyName,
    source_account: acc,
    guarantors: guarantors,
    principal_paid: 0,
    interest_paid: 0,
    due_date: dueDate,
    emi_marks: [],
    note: note
  };

  lnSh.appendRow([
    loanId, 'ADV_' + loanId, memberId, prin, rate, emiCount, 0, 'active',
    Math.max(1, Math.min(28, Number(body.due_day || 10))), now, now, JSON.stringify(meta)
  ]);

  var lSh = ctx.ss.getSheetByName('Ledger');
  var per = Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM');
  var txType = direction === 'taken' ? 'loan_taken' : 'loan_disburse';
  var txNote = (direction === 'taken' ? 'সমিতি ঋণ গ্রহণ: ' : 'ঋণ/হাওলাত প্রদান: ') + (partyName || memberId) + (note ? ' • ' + note : '');

  appendPlainTextRow_(lSh, ['TX_' + loanId, 'TX_' + loanId, memberId, txType, prin, acc, per, 'no', txNote, user.name, 'no', user.user_id, now, now], [6]);
  recalcAccountsSummary_(ctx.ss);
  appendAudit_(ctx.ss, user, direction === 'taken' ? 'LOAN_TAKEN' : 'LOAN_GIVEN', loanId, { principal: prin, party: partyName || memberId, guarantors: guarantors });
  pushAdminPingEvent_('som_' + somityId, loanId, 'loan_event', user.user_id, somityId, ctx.name);
  return { ok: true, loan_id: loanId, message: (direction === 'taken' ? 'সমিতির ঋণ গ্রহণ (দেনা)' : 'ঋণ/হাওলাত বিতরণ') + ' সংরক্ষিত হয়েছে ✓' };
}

function handleLoanAdvancedRepay_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, null);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  var myPerms = resolveMemberPerms_(ctx.ss, user.user_id, perm.role);
  if (!myPerms.can_collect) return { ok: false, error: 'কিস্তি আদায়ের অনুমতি নেই' };

  var lnSh = ctx.ss.getSheetByName('Loans');
  ensureLoanMetaCol_(lnSh);
  var rObj = findRowByCol_(lnSh, 0, String(body.loan_id || ''));
  if (!rObj) return { ok: false, error: 'ঋণ পাওয়া যায়নি' };

  var prinPay = Math.max(0, Number(body.principal_amount || 0));
  var intPay = Math.max(0, Number(body.interest_amount || 0));
  if (prinPay + intPay <= 0) return { ok: false, error: 'আসল বা সুদের অঙ্ক দিন' };

  var meta = {};
  try { meta = JSON.parse(String(rObj.values[11] || '{}')); } catch (e) {}
  var direction = meta.direction === 'taken' ? 'taken' : 'given';
  meta.principal_paid = Number(meta.principal_paid || 0) + prinPay;
  meta.interest_paid = Number(meta.interest_paid || 0) + intPay;
  if (!Array.isArray(meta.emi_marks)) meta.emi_marks = [];
  if (body.emi_index && meta.emi_marks.indexOf(Number(body.emi_index)) === -1) {
    meta.emi_marks.push(Number(body.emi_index));
  }

  var newPaid = Number(rObj.values[6] || 0) + prinPay + intPay;
  var totalDue = Number(rObj.values[3] || 0) * (1 + Number(rObj.values[4] || 0) / 100);
  var isClosed = meta.principal_paid >= Number(rObj.values[3] || 0) || newPaid >= totalDue;
  var nextStatus = isClosed ? 'closed' : 'active';
  var now = Date.now();

  lnSh.getRange(rObj.rowIndex, 7, 1, 2).setValues([[newPaid, nextStatus]]);
  lnSh.getRange(rObj.rowIndex, 11, 1, 2).setValues([[now, JSON.stringify(meta)]]);

  var lSh = ctx.ss.getSheetByName('Ledger');
  var acc = ['cash', 'bkash', 'nagad', 'bank'].indexOf(String(body.account_type || 'cash')) !== -1 ? String(body.account_type || 'cash') : 'cash';
  var per = Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM');
  var mid = String(rObj.values[2] || '');
  var pName = meta.party_name || mid;

  if (direction === 'given') {
    if (prinPay > 0) {
      appendPlainTextRow_(lSh, ['TX_LRP_' + now, 'LRP_' + now, mid, 'loan_repay', prinPay, acc, per, 'no', 'ঋণের আসল ফেরত (' + pName + ')', user.name, 'no', user.user_id, now, now], [6]);
    }
    if (intPay > 0) {
      appendPlainTextRow_(lSh, ['TX_LRI_' + now, 'LRI_' + now, mid, 'office_income', intPay, acc, per, 'no', 'ঋণের সুদ/মুনাফা আয় (' + pName + ')', user.name, 'no', user.user_id, now, now], [6]);
    }
  } else {
    if (prinPay > 0) {
      appendPlainTextRow_(lSh, ['TX_LTP_' + now, 'LTP_' + now, mid, 'loan_taken_repay', prinPay, acc, per, 'no', 'সমিতির দেনা পরিশোধ (' + pName + ')', user.name, 'no', user.user_id, now, now], [6]);
    }
    if (intPay > 0) {
      appendPlainTextRow_(lSh, ['TX_LTI_' + now, 'LTI_' + now, mid, 'office_expense', intPay, acc, per, 'no', 'গৃহীত ঋণের সুদ ব্যয় (' + pName + ')', user.name, 'no', user.user_id, now, now], [6]);
    }
  }

  recalcAccountsSummary_(ctx.ss);
  appendAudit_(ctx.ss, user, 'LOAN_REPAY', String(rObj.values[0]), { direction: direction, principal: prinPay, interest: intPay, closed: isClosed });
  return { ok: true, status: nextStatus, message: 'ঋণ পরিশোধ রেকর্ড সম্পন্ন ✓' };
}

/* ==================== 4. GOVERNANCE: FINE WAIVERS, MEETINGS, SHARE TRANSFERS, COMMITTEE, EXIT NOC & FISCAL CLOSE ==================== */

function handleFineWaiverAdd_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, ['owner', 'admin']);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensureFinanceGovTabs_(ctx.ss);

  var memberId = String(body.member_id || '');
  var period = normalizePeriod_(body.period || Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM'));
  var reason = String(body.reason || '').trim().slice(0, 200);
  if (!memberId || !reason) return { ok: false, error: 'সদস্য ও মওকুফের কারণ লিখুন' };

  var now = Date.now();
  var govId = 'FW_' + now;
  ctx.ss.getSheetByName('Governance_Records').appendRow([
    govId, 'fine_waiver', period, String(body.member_name || memberId),
    Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM-dd'), 'approved',
    JSON.stringify({ member_id: memberId, member_name: String(body.member_name || memberId), period: period, reason: reason }),
    user.name, now, now
  ]);
  appendAudit_(ctx.ss, user, 'FINE_WAIVER', memberId, { period: period, reason: reason });
  return { ok: true, gov_id: govId, message: 'জরিমানা মওকুফ রেকর্ড হয়েছে ✓' };
}

function handleMeetingSave_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, ['owner', 'admin']);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensureFinanceGovTabs_(ctx.ss);

  var refNo = String(body.meet_no || ('MT-' + Date.now().toString().slice(-3))).trim();
  var status = ['আসন্ন', 'খসড়া', 'অনুমোদিত', 'প্রত্যাখ্যাত'].indexOf(String(body.status || 'অনুমোদিত')) !== -1 ? String(body.status) : 'অনুমোদিত';
  var decision = String(body.decision || '').trim();
  var agenda = String(body.agenda || '').trim().slice(0, 400);
  if (status !== 'আসন্ন' && !decision) return { ok: false, error: 'সভার গৃহীত সিদ্ধান্ত লিখুন' };
  if (status === 'আসন্ন' && !agenda && !decision) agenda = 'নিয়মিত মাসিক আলোচনা ও হিসাব পর্যালোচনা';

  var now = Date.now();
  var govId = String(body.gov_id || ('MT_' + now));
  var meta = {
    meet_type: String(body.meet_type || 'মাসিক'),
    meet_time: String(body.meet_time || '').trim().slice(0, 40),
    venue: String(body.venue || '').trim().slice(0, 140),
    agenda: agenda,
    attendance: Math.max(0, Number(body.attendance || 0)),
    proposer: String(body.proposer || '').trim(),
    decision: decision,
    rsvps: {},
    questions: []
  };

  ctx.ss.getSheetByName('Governance_Records').appendRow([
    govId, 'meeting', refNo, meta.meet_type + ' সভা (' + refNo + ')',
    String(body.meet_date || Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM-dd')),
    status, JSON.stringify(meta), user.name, now, now
  ]);
  if (status === 'আসন্ন') {
    updatePingCache_(somityId, 'notice', user.name, '', user.user_id, 'notice', '');
  }
  appendAudit_(ctx.ss, user, 'MEETING_SAVE', refNo, { status: status, attendance: meta.attendance });
  return { ok: true, gov_id: govId, message: status === 'আসন্ন' ? 'আগামী মিটিং শিডিউল প্রকাশিত হয়েছে (সদস্যরা এখন RSVP ও প্রশ্ন করতে পারবেন) ✓' : 'সভার রেজোলিউশন সংরক্ষিত হয়েছে ✓' };
}

function handleMeetingRsvp_(user, body) {
  var somityId = String(body.somity_id || '');
  var govId = String(body.gov_id || '').trim();
  var rsvpStatus = String(body.rsvp_status || '').trim(); // 'yes' | 'no'
  var reason = String(body.reason || '').trim().slice(0, 260);
  if (!somityId || !govId || (rsvpStatus !== 'yes' && rsvpStatus !== 'no')) {
    return { ok: false, error: 'সঠিক উপস্থিতি অপশন নির্বাচন করুন' };
  }
  if (rsvpStatus === 'no' && reason.length < 2) {
    return { ok: false, error: 'উপস্থিত থাকতে না পারার কারণ লিখুন' };
  }
  var perm = requireRole_(user.user_id, somityId, null);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensureFinanceGovTabs_(ctx.ss);

  var gSh = ctx.ss.getSheetByName('Governance_Records');
  var rowObj = findRowByCol_(gSh, 0, govId);
  if (!rowObj || String(rowObj.values[1]) !== 'meeting') {
    return { ok: false, error: 'মিটিং রেকর্ড পাওয়া যায়নি' };
  }

  var meta = safeJson_(rowObj.values[6], {});
  if (!meta.rsvps || typeof meta.rsvps !== 'object' || Array.isArray(meta.rsvps)) meta.rsvps = {};
  var now = Date.now();
  meta.rsvps[user.user_id] = {
    user_id: user.user_id,
    name: user.name,
    status: rsvpStatus,
    reason: rsvpStatus === 'no' ? reason : '',
    updated_at: now
  };
  var yesCount = 0;
  Object.keys(meta.rsvps).forEach(function(k) {
    if (meta.rsvps[k] && meta.rsvps[k].status === 'yes') yesCount++;
  });
  if (String(rowObj.values[5]) === 'আসন্ন') meta.attendance = yesCount;

  gSh.getRange(rowObj.rowIndex, 7).setValue(JSON.stringify(meta));
  gSh.getRange(rowObj.rowIndex, 10).setValue(now);
  return {
    ok: true,
    gov_id: govId,
    rsvp_status: rsvpStatus,
    yes_count: yesCount,
    message: rsvpStatus === 'yes' ? 'আপনার উপস্থিতি সম্মতি (হ্যাঁ ✓) সংরক্ষিত হয়েছে' : 'অনুপস্থিতির কারণসহ আপনার বার্তা সংরক্ষিত হয়েছে ✓'
  };
}

function handleMeetingQuestionAdd_(user, body) {
  var somityId = String(body.somity_id || '');
  var govId = String(body.gov_id || '').trim();
  if (!somityId || !govId) return { ok: false, error: 'মিটিং আইডি পাওয়া যায়নি' };
  var perm = requireRole_(user.user_id, somityId, null);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensureFinanceGovTabs_(ctx.ss);

  var gSh = ctx.ss.getSheetByName('Governance_Records');
  var rowObj = findRowByCol_(gSh, 0, govId);
  if (!rowObj || String(rowObj.values[1]) !== 'meeting') {
    return { ok: false, error: 'মিটিং রেকর্ড পাওয়া যায়নি' };
  }

  var meta = safeJson_(rowObj.values[6], {});
  if (!Array.isArray(meta.questions)) meta.questions = [];
  var now = Date.now();

  // Admin answering an existing member question
  var replyQid = String(body.q_id || '').trim();
  if (replyQid && body.answer !== undefined) {
    if (['owner', 'admin'].indexOf(perm.role) === -1) {
      return { ok: false, error: 'শুধু Owner বা Admin প্রশ্নের উত্তর দিতে পারবেন' };
    }
    var ans = String(body.answer || '').trim().slice(0, 400);
    var found = false;
    meta.questions.forEach(function(q) {
      if (q && q.q_id === replyQid) {
        q.answer = ans;
        q.answered_by = user.name;
        q.answered_at = now;
        found = true;
      }
    });
    if (!found) return { ok: false, error: 'প্রশ্নটি পাওয়া যায়নি' };
    gSh.getRange(rowObj.rowIndex, 7).setValue(JSON.stringify(meta));
    gSh.getRange(rowObj.rowIndex, 10).setValue(now);
    return { ok: true, message: 'প্রশ্নের উত্তর সংরক্ষিত হয়েছে ✓' };
  }

  var qTxt = String(body.question || '').trim().slice(0, 320);
  if (qTxt.length < 3) return { ok: false, error: 'আপনার প্রশ্ন বা আলোচ্য প্রস্তাবনা সংক্ষেপে লিখুন' };

  var qId = 'MQ_' + now;
  meta.questions.push({
    q_id: qId,
    user_id: user.user_id,
    name: user.name,
    question: qTxt,
    answer: '',
    answered_by: '',
    created_at: now
  });
  if (meta.questions.length > 60) meta.questions = meta.questions.slice(meta.questions.length - 60);

  gSh.getRange(rowObj.rowIndex, 7).setValue(JSON.stringify(meta));
  gSh.getRange(rowObj.rowIndex, 10).setValue(now);
  return { ok: true, q_id: qId, message: 'আপনার প্রশ্ন / প্রস্তাবনা মিটিং তালিকায় যুক্ত হয়েছে ✓' };
}

function handleShareTransferSave_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, ['owner', 'admin']);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensureFinanceGovTabs_(ctx.ss);

  var fromId = String(body.from_member_id || '');
  var toId = String(body.to_member_id || '');
  var qty = Number(body.share_qty || 0);
  var unitVal = Math.max(0, Number(body.share_value || 0));
  if (!fromId || qty <= 0) return { ok: false, error: 'দাতা সদস্য ও সঠিক শেয়ার সংখ্যা দিন' };

  var mSh = ctx.ss.getSheetByName('Members');
  var fromRow = findRowByCol_(mSh, 0, fromId);
  if (!fromRow) return { ok: false, error: 'দাতা সদস্য পাওয়া যায়নি' };
  var toRow = toId ? findRowByCol_(mSh, 0, toId) : null;

  var status = ['খসড়া', 'অনুমোদিত', 'সম্পন্ন', 'বাতিল'].indexOf(String(body.status || 'খসড়া')) !== -1 ? String(body.status) : 'খসড়া';
  var now = Date.now();
  var govId = 'ST_' + now;
  var meta = {
    from_member_id: fromId,
    from_name: String(fromRow.values[3]),
    to_member_id: toId,
    to_name: toRow ? String(toRow.values[3]) : String(body.external_to_name || 'বহিরাগত'),
    share_qty: qty,
    share_value: unitVal,
    total_value: Math.round(qty * unitVal),
    note: String(body.note || '').trim().slice(0, 200)
  };

  // Update actual Member shares ONLY when status === 'সম্পন্ন' (approval-safe!)
  if (status === 'সম্পন্ন') {
    var curFromSh = Number(fromRow.values[5] || 0);
    if (curFromSh < qty) return { ok: false, error: 'দাতা সদস্যের পর্যাপ্ত শেয়ার নেই (' + curFromSh + ')' };
    mSh.getRange(fromRow.rowIndex, 6).setValue(Math.max(0, Number((curFromSh - qty).toFixed(4))));
    mSh.getRange(fromRow.rowIndex, 13).setValue(now);
    if (toRow) {
      var curToSh = Number(toRow.values[5] || 0);
      mSh.getRange(toRow.rowIndex, 6).setValue(Number((curToSh + qty).toFixed(4)));
      mSh.getRange(toRow.rowIndex, 13).setValue(now);
    }
  }

  ctx.ss.getSheetByName('Governance_Records').appendRow([
    govId, 'share_transfer', String(body.resolution_no || ('ST-' + String(now).slice(-4))),
    meta.from_name + ' → ' + meta.to_name,
    String(body.transfer_date || Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM-dd')),
    status, JSON.stringify(meta), user.name, now, now
  ]);
  appendAudit_(ctx.ss, user, 'SHARE_TRANSFER', govId, meta);
  return { ok: true, gov_id: govId, message: 'শেয়ার হস্তান্তর রেকর্ড (' + status + ') সংরক্ষিত হয়েছে ✓' };
}

function handleCommitteeSave_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, ['owner', 'admin']);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  var cur = loadSomitySettings_(ctx.ss);
  cur.committee = Array.isArray(body.committee) ? body.committee.slice(0, 12) : [];
  if (body.opening_cash !== undefined) cur.opening_cash = Math.max(0, Number(body.opening_cash || 0));
  if (body.fine_policy && typeof body.fine_policy === 'object') cur.fine_policy = body.fine_policy;
  saveSomitySettings_(ctx.ss, cur, user.user_id);
  appendAudit_(ctx.ss, user, 'COMMITTEE_FIN_SETTINGS', somityId, { committee_count: cur.committee.length });
  return { ok: true, settings: cur, message: 'কমিটি ও আর্থিক নীতিমালা সংরক্ষিত হয়েছে ✓' };
}

function handleExitSettlementExecute_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, ['owner']);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensureFinanceGovTabs_(ctx.ss);

  var memberId = String(body.member_id || '');
  var mSh = ctx.ss.getSheetByName('Members');
  var mRow = findRowByCol_(mSh, 0, memberId);
  if (!mRow) return { ok: false, error: 'সদস্য পাওয়া যায়নি' };
  if (String(mRow.values[6]) === 'owner') return { ok: false, error: 'প্রতিষ্ঠাতা (Owner)-এর বিদায় সেটেলমেন্ট করার আগে Owner হস্তান্তর করুন।' };

  var principal = Math.max(0, Number(body.principal || 0));
  var dividend = Math.max(0, Number(body.dividend || 0));
  var loanDeduct = Math.max(0, Number(body.loan_deduct || 0));
  var fineDeduct = Math.max(0, Number(body.fine_deduct || 0));
  var netPayable = Math.max(0, Math.round(principal + dividend - loanDeduct - fineDeduct));
  var acc = ['cash', 'bkash', 'nagad', 'bank'].indexOf(String(body.account_type || 'cash')) !== -1 ? String(body.account_type || 'cash') : 'cash';
  var note = String(body.note || 'সদস্য বিদায় চূড়ান্ত নিষ্পত্তি (NOC)').slice(0, 200);
  var now = Date.now();
  var nocNo = 'NOC-' + padMemberNo_(mRow.values[4]) + '-' + String(now).slice(-4);
  var per = Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM');

  // 1. Mark member status = 'left' (soft-delete preserves all history!)
  mSh.getRange(mRow.rowIndex, 8).setValue('left');
  mSh.getRange(mRow.rowIndex, 13).setValue(now);
  updateMasterMembership_(getMasterSS_(), normalizePhone_(mRow.values[2]), somityId, String(mRow.values[1]), String(mRow.values[6]), 'left');

  // 2. Record withdrawal payout if netPayable > 0
  if (netPayable > 0) {
    appendPlainTextRow_(ctx.ss.getSheetByName('Ledger'), [
      'TX_EXIT_' + now, 'EXIT_' + memberId + '_' + now, memberId, 'withdraw', netPayable,
      acc, per, 'no', nocNo + ' • ' + note, user.name, 'no', user.user_id, now, now
    ], [6]);
    recalcAccountsSummary_(ctx.ss);
  }

  // 3. Store formal Exit Settlement + NOC record in Governance_Records
  var nocPayload = {
    noc_no: nocNo, member_id: memberId, member_name: String(mRow.values[3]),
    member_no: padMemberNo_(mRow.values[4]), principal: principal, dividend: dividend,
    loan_deduct: loanDeduct, fine_deduct: fineDeduct, net_payable: netPayable,
    account_type: acc, note: note, settled_by: user.name, settled_at: now
  };
  ctx.ss.getSheetByName('Governance_Records').appendRow([
    'EX_' + now, 'exit_settlement', nocNo, String(mRow.values[3]) + ' — চূড়ান্ত নিষ্পত্তি',
    Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM-dd'), 'সম্পন্ন',
    JSON.stringify(nocPayload), user.name, now, now
  ]);

  appendAudit_(ctx.ss, user, 'EXIT_SETTLEMENT', memberId, nocPayload);
  try { rebuildHumanSheets_(ctx.ss, somityId); } catch (e) {}
  return { ok: true, noc: nocPayload, message: 'সদস্য বিদায় নিষ্পত্তি সম্পন্ন ও ডিজিটাল NOC প্রস্তুত ✓' };
}

function handleFiscalYearClose_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, ['owner']);
  if (!perm.ok) return perm;

  var yr = String(body.fiscal_year || '').replace(/[^0-9]/g, '').slice(0, 4);
  if (yr.length !== 4) return { ok: false, error: 'সঠিক ৪ ডিজিটের অর্থবছর দিন (যেমন: 2026)' };

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensureFinanceGovTabs_(ctx.ss);

  var cur = loadSomitySettings_(ctx.ss);
  if (!Array.isArray(cur.locked_years)) cur.locked_years = [];
  var unlock = !!body.unlock;
  if (unlock) {
    cur.locked_years = cur.locked_years.filter(function(y) { return String(y) !== yr; });
  } else if (cur.locked_years.indexOf(yr) === -1) {
    cur.locked_years.push(yr);
  }
  saveSomitySettings_(ctx.ss, cur, user.user_id);

  var now = Date.now();
  var archiveSummary = null;
  var archiveFileId = '';
  if (!unlock) {
    var allLed = sheetToObjects_(ctx.ss.getSheetByName('Ledger'), 0);
    var yrRows = allLed.filter(function(tx) {
      return String(tx.is_voided) !== 'yes' && normalizePeriod_(tx.period).slice(0, 4) === yr;
    });
    var savIn = 0, wdrOut = 0, incTot = 0, expTot = 0, lnOut = 0, lnIn = 0;
    yrRows.forEach(function(tx) {
      var a = Number(tx.amount || 0);
      var t = String(tx.type || '');
      if (t === 'installment' || t === 'deposit' || t === 'onetime_capital' || t === 'dividend_reinvest') savIn += a;
      else if (t === 'withdraw') wdrOut += a;
      else if (t === 'fine' || t === 'office_income' || t === 'invest_profit' || t === 'welfare_in') incTot += a;
      else if (t === 'office_expense' || t === 'invest_loss' || t === 'dividend' || t === 'dividend_cash' || t === 'welfare_out') expTot += a;
      else if (t === 'loan_disburse') lnOut += a;
      else if (t === 'loan_repay') lnIn += a;
    });
    archiveSummary = {
      fiscal_year: yr,
      entry_count: yrRows.length,
      savings_in: Math.round(savIn),
      withdraw_out: Math.round(wdrOut),
      income_total: Math.round(incTot),
      expense_total: Math.round(expTot),
      loan_disbursed: Math.round(lnOut),
      loan_repaid: Math.round(lnIn),
      closing_balance: Number(body.closing_balance || 0),
      archived_at: now
    };
    try {
      var bkFolder = getSomityBackupFolder_(ctx);
      var archJson = JSON.stringify({
        schema_version: FS_VERSION_,
        somity_id: somityId,
        somity_name: ctx.name,
        summary: archiveSummary,
        ledger: yrRows
      });
      var af = upsertDriveJsonFile_(bkFolder, 'Ledger_Archive_' + yr + '.json', archJson);
      archiveFileId = af.getId();
    } catch (e) {}
  }

  ctx.ss.getSheetByName('Governance_Records').appendRow([
    'FY_' + now, 'fiscal_close', yr, 'অর্থবছর ' + yr + (unlock ? ' আনলক' : ' ক্লোজ ও আর্কাইভ'),
    Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM-dd'), unlock ? 'আনলক' : 'আর্কাইভড ও লকড',
    JSON.stringify({
      fiscal_year: yr,
      closing_balance: Number(body.closing_balance || 0),
      unlock: unlock,
      archive_summary: archiveSummary,
      archive_file_id: archiveFileId
    }),
    user.name, now, now
  ]);

  appendAudit_(ctx.ss, user, unlock ? 'FISCAL_UNLOCK' : 'FISCAL_LOCK', yr, { closing_balance: Number(body.closing_balance || 0), archive_entries: archiveSummary ? archiveSummary.entry_count : 0 });
  return {
    ok: true,
    locked_years: cur.locked_years,
    archive_summary: archiveSummary,
    archive_file_id: archiveFileId,
    message: 'অর্থবছর ' + yr + (unlock ? ' আনলক হয়েছে' : (' সফলভাবে ক্লোজ, আর্কাইভ (' + (archiveSummary ? archiveSummary.entry_count : 0) + ' এন্ট্রি) ও লক হয়েছে ✓'))
  };
}

/* ==================== 7. MEMBER LOAN REQUESTS & GUARANTOR CONSENT (v2.0.8) ==================== */

function handleLoanReqSubmit_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, null);
  if (!perm.ok) return perm;

  var amt = Number(body.amount || 0);
  if (amt <= 0) return { ok: false, error: 'ঋণের সঠিক পরিমাণ (৳) দিন' };
  var emiCount = Math.max(1, Math.min(60, Number(body.emi_count || 10)));
  var purpose = String(body.purpose || '').trim().slice(0, 220);
  if (purpose.length < 3) return { ok: false, error: 'ঋণের কারণ সংক্ষেপে লিখুন' };

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensureFinanceGovTabs_(ctx.ss);

  var mSh = ctx.ss.getSheetByName('Members');
  var mRow = findRowByCol_(mSh, 1, user.user_id);
  if (!mRow || String(mRow.values[7]) !== 'active') return { ok: false, error: 'আপনি এই সমিতির সক্রিয় সদস্য নন' };
  var memberId = String(mRow.values[0]);
  var memberName = String(mRow.values[3] || user.name);

  var gMid = String(body.guarantor_member_id || '').trim();
  var gUid = '';
  var gName = '';
  var gStatus = 'none';
  var reqStatus = 'pending';

  if (gMid) {
    if (gMid === memberId) return { ok: false, error: 'আপনি নিজেই নিজের জামিনদার হতে পারবেন না' };
    var gRow = findRowByCol_(mSh, 0, gMid);
    if (!gRow || String(gRow.values[7]) !== 'active') return { ok: false, error: 'নির্বাচিত জামিনদার সক্রিয় সদস্য নন' };
    gUid = String(gRow.values[1] || '');
    gName = String(gRow.values[3] || '');
    if (gUid) {
      gStatus = 'pending';
      reqStatus = 'awaiting_guarantor';
    } else {
      gStatus = 'offline_named';
      reqStatus = 'pending';
    }
  }

  var lrSh = ctx.ss.getSheetByName('Loan_Requests');
  var existing = lrSh.getDataRange().getValues();
  for (var i = 1; i < existing.length; i++) {
    if (String(existing[i][1]) === memberId && (String(existing[i][11]) === 'pending' || String(existing[i][11]) === 'awaiting_guarantor')) {
      return { ok: false, error: 'আপনার একটি ঋণ আবেদন ইতিমধ্যেই প্রক্রিয়াধীন আছে।' };
    }
  }

  var lreqId = 'LRQ_' + Date.now();
  var now = Date.now();
  lrSh.appendRow([
    lreqId, memberId, user.user_id, memberName, amt, emiCount, purpose,
    gMid, gUid, gName, gStatus, reqStatus, '', '', '', now, now
  ]);

  if (reqStatus === 'awaiting_guarantor' && gUid) {
    pushAdminPingEvent_('usr_' + gUid, lreqId, 'guarantor_req', user.user_id, somityId, ctx.name);
  } else {
    pushAdminPingEvent_('som_' + somityId, lreqId, 'loan_req', user.user_id, somityId, ctx.name);
  }
  appendAudit_(ctx.ss, user, 'LOAN_REQ_SUBMIT', lreqId, { amount: amt, emi: emiCount, guarantor: gName || 'নেই' });

  return {
    ok: true,
    lreq_id: lreqId,
    status: reqStatus,
    message: reqStatus === 'awaiting_guarantor'
      ? ('ঋণ আবেদন জমা হয়েছে। জামিনদার (' + gName + ') সম্মতি দিলেই অ্যাডমিনের কাছে যাবে ✓')
      : 'ঋণ আবেদন অ্যাডমিনের কাছে পাঠানো হয়েছে ✓'
  };
}

function handleLoanReqGuarantorRespond_(user, body) {
  var somityId = String(body.somity_id || '');
  var lreqId = String(body.lreq_id || '').trim();
  var decision = String(body.decision || '').trim();
  if (!somityId || !lreqId || (decision !== 'accept' && decision !== 'decline')) {
    return { ok: false, error: 'সঠিক সিদ্ধান্ত নির্বাচন করুন' };
  }
  var perm = requireRole_(user.user_id, somityId, null);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensureFinanceGovTabs_(ctx.ss);

  var lrSh = ctx.ss.getSheetByName('Loan_Requests');
  var rObj = findRowByCol_(lrSh, 0, lreqId);
  if (!rObj) return { ok: false, error: 'ঋণ আবেদন পাওয়া যায়নি' };

  var r = rObj.values;
  if (String(r[8]) !== user.user_id) return { ok: false, error: 'আপনি এই আবেদনের মনোনীত জামিনদার নন' };
  if (String(r[10]) !== 'pending' || String(r[11]) !== 'awaiting_guarantor') {
    return { ok: false, error: 'এই অনুরোধটি ইতিমধ্যেই প্রসেস করা হয়েছে' };
  }

  var now = Date.now();
  if (decision === 'decline') {
    lrSh.getRange(rObj.rowIndex, 11, 1, 7).setValues([['declined', 'rejected', 'জামিনদার সম্মতি দেননি', user.name, '', r[15], now]]);
    appendAudit_(ctx.ss, user, 'LOAN_GUARANTOR_DECLINE', lreqId, { applicant: String(r[3]) });
    return { ok: true, status: 'rejected', message: 'জামিনদারের অনুরোধ বাতিল করা হয়েছে।' };
  }

  lrSh.getRange(rObj.rowIndex, 11, 1, 2).setValues([['accepted', 'pending']]);
  lrSh.getRange(rObj.rowIndex, 17).setValue(now);
  pushAdminPingEvent_('som_' + somityId, lreqId + '_G', 'loan_req', String(r[2]), somityId, ctx.name);
  appendAudit_(ctx.ss, user, 'LOAN_GUARANTOR_ACCEPT', lreqId, { applicant: String(r[3]) });
  return { ok: true, status: 'pending', message: 'জামিনদার হিসেবে সম্মতি দেওয়া হয়েছে — আবেদনটি এখন অ্যাডমিনের কাছে পাঠানো হলো ✓' };
}

function handleLoanReqReview_(user, body) {
  var somityId = String(body.somity_id || '');
  var lreqId = String(body.lreq_id || '').trim();
  var decision = String(body.decision || 'approve');
  var perm = requireRole_(user.user_id, somityId, null);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  var myPerms = resolveMemberPerms_(ctx.ss, user.user_id, perm.role);
  if (!myPerms.can_manage_loans) return { ok: false, error: 'ঋণ অনুমোদনের অনুমতি আপনার নেই' };

  ensureFinanceGovTabs_(ctx.ss);
  var lrSh = ctx.ss.getSheetByName('Loan_Requests');
  var rObj = findRowByCol_(lrSh, 0, lreqId);
  if (!rObj) return { ok: false, error: 'ঋণ আবেদন পাওয়া যায়নি' };

  var r = rObj.values;
  var curSt = String(r[11] || '');
  if (curSt !== 'pending' && curSt !== 'awaiting_guarantor') {
    return { ok: false, error: 'এই ঋণ আবেদনটি ইতিমধ্যেই প্রসেস করা হয়েছে' };
  }
  if (String(r[2]) === user.user_id && perm.role !== 'owner') {
    return { ok: false, error: 'নিজের ঋণের আবেদন নিজে অনুমোদন করা যাবে না' };
  }

  var now = Date.now();
  var adminNote = String(body.admin_note || '').trim().slice(0, 220);
  if (decision === 'reject') {
    lrSh.getRange(rObj.rowIndex, 12, 1, 6).setValues([['rejected', adminNote || 'অ্যাডমিন কর্তৃক বাতিল', user.name, '', r[15], now]]);
    appendAudit_(ctx.ss, user, 'LOAN_REQ_REJECT', lreqId, { applicant: String(r[3]), note: adminNote });
    return { ok: true, status: 'rejected', message: 'ঋণের আবেদন বাতিল করা হয়েছে।' };
  }

  if (curSt === 'awaiting_guarantor') {
    return { ok: false, error: 'জামিনদার এখনো সম্মতি দেননি — জামিনদার সম্মতি দিলে অনুমোদন করুন' };
  }

  // Reuse handleLoanAdvancedCreate_ directly -> ZERO duplicated loan/ledger disbursement code!
  var guarArr = String(r[7] || '') ? [String(r[7])] : [];
  var disbRes = handleLoanAdvancedCreate_(user, {
    somity_id: somityId,
    direction: 'given',
    party_type: 'member',
    member_id: String(r[1]),
    party_name: String(r[3]),
    principal: Number(body.principal || r[4]),
    profit_rate: Number(body.profit_rate !== undefined ? body.profit_rate : 10),
    emi_count: Number(body.emi_count || r[5] || 10),
    account_type: String(body.account_type || 'cash'),
    guarantors: guarArr,
    note: String(r[6] || '') + (adminNote ? (' • ' + adminNote) : '')
  });
  if (!disbRes || !disbRes.ok) return disbRes || { ok: false, error: 'ঋণ বিতরণে ব্যর্থ' };

  lrSh.getRange(rObj.rowIndex, 12, 1, 6).setValues([['approved', adminNote || 'অনুমোদিত ও বিতরণকৃত', user.name, String(disbRes.loan_id || ''), r[15], now]]);
  return { ok: true, status: 'approved', loan_id: disbRes.loan_id, message: String(r[3]) + '-এর ঋণ অনুমোদন ও বিতরণ সম্পন্ন ✓' };
}

function handleLoanReqCancel_(user, body) {
  var somityId = String(body.somity_id || '');
  var lreqId = String(body.lreq_id || '').trim();
  if (!somityId || !lreqId) return { ok: false, error: 'ঋণ আবেদন আইডি দেওয়া হয়নি' };
  var perm = requireRole_(user.user_id, somityId, null);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensureFinanceGovTabs_(ctx.ss);

  var lrSh = ctx.ss.getSheetByName('Loan_Requests');
  var rObj = findRowByCol_(lrSh, 0, lreqId);
  if (!rObj) return { ok: false, error: 'ঋণ আবেদন পাওয়া যায়নি' };

  var r = rObj.values;
  if (String(r[2]) !== user.user_id) {
    return { ok: false, error: 'আপনি শুধু নিজের ঋণের আবেদন বাতিল করতে পারবেন' };
  }
  var curSt = String(r[11] || '');
  if (curSt !== 'pending' && curSt !== 'awaiting_guarantor') {
    return { ok: false, error: 'শুধু পেন্ডিং ঋণ আবেদন বাতিল করা যায় (' + curSt + ')' };
  }

  var now = Date.now();
  lrSh.getRange(rObj.rowIndex, 12, 1, 6).setValues([['cancelled', 'সদস্য নিজে বাতিল করেছেন', user.name, '', r[15], now]]);
  appendAudit_(ctx.ss, user, 'LOAN_REQ_CANCEL', lreqId, { amount: r[4] });
  return { ok: true, status: 'cancelled', message: 'আপনার ঋণের আবেদন বাতিল করা হয়েছে ✓' };
}

/* ==================== 8. MAKER-CHECKER (2-PERSON APPROVAL) & DOCUMENT VAULT (v2.1.7) ==================== */

function queueMakerCheckerRecord_(ss, somityId, somityName, user, actionKind, amount, accountType, payloadObj) {
  ensureFinanceGovTabs_(ss);
  var now = Date.now();
  var govId = 'MC_' + now + '_' + Math.floor(Math.random() * 90 + 10);
  var refNo = 'MC-' + String(now).slice(-5);
  var cleanPayload = Object.assign({}, payloadObj || {});
  delete cleanPayload.session_token;
  delete cleanPayload.user_id;
  delete cleanPayload.action;
  var titleMap = {
    ledger_add: (cleanPayload.type === 'withdraw' ? 'সঞ্চয় উত্তোলন' : (cleanPayload.type === 'welfare_out' ? 'কল্যাণ তহবিল সাহায্য' : 'অফিস ব্যয়')),
    loan_advanced_create: 'বড় অঙ্কের ঋণ বিতরণ',
    asset_save: 'বিনিয়োগ / FDR / জমি এন্ট্রি'
  };
  var title = (titleMap[actionKind] || actionKind) + ' — ৳' + Math.round(Number(amount || 0));
  var meta = {
    action_kind: actionKind,
    amount: Math.round(Number(amount || 0)),
    account_type: String(accountType || 'cash'),
    payload: cleanPayload,
    maker_id: user.user_id,
    maker_name: user.name,
    checker_id: '',
    checker_name: '',
    admin_note: '',
    executed_ref: ''
  };
  ss.getSheetByName('Governance_Records').appendRow([
    govId, 'maker_checker', refNo, title,
    Utilities.formatDate(new Date(now), 'Asia/Dhaka', 'yyyy-MM-dd'), 'pending',
    JSON.stringify(meta), user.name, now, now
  ]);
  pushAdminPingEvent_('som_' + somityId, govId, 'maker_checker_req', user.user_id, somityId, somityName || 'সমিতি');
  appendAudit_(ss, user, 'MAKER_CHECKER_SUBMIT', govId, { action_kind: actionKind, amount: meta.amount });
  return { gov_id: govId, ref_no: refNo, meta: meta };
}

function handleMakerCheckerSubmit_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, null);
  if (!perm.ok) return perm;
  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  var myPerms = resolveMemberPerms_(ctx.ss, user.user_id, perm.role);
  if (!myPerms.can_collect && !myPerms.can_manage_loans) {
    return { ok: false, error: 'এই অনুরোধ পাঠানোর অনুমতি আপনার নেই' };
  }
  var actKind = String(body.action_kind || 'ledger_add');
  var amt = Math.max(0, Number(body.amount || 0));
  if (amt <= 0) return { ok: false, error: 'সঠিক টাকার পরিমাণ দিন' };
  var q = queueMakerCheckerRecord_(ctx.ss, somityId, ctx.name, user, actKind, amt, body.account_type || 'cash', body.payload || {});
  return { ok: true, pending_approval: true, gov_id: q.gov_id, message: 'বড় লেনদেনটি ২য় অনুমোদনের (Maker-Checker) জন্য পাঠানো হয়েছে ✓' };
}

function handleMakerCheckerReview_(user, body) {
  var somityId = String(body.somity_id || '');
  var govId = String(body.gov_id || '').trim();
  var decision = String(body.decision || 'approve');
  var perm = requireRole_(user.user_id, somityId, ['owner', 'admin']);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensureFinanceGovTabs_(ctx.ss);

  var gSh = ctx.ss.getSheetByName('Governance_Records');
  var rowObj = findRowByCol_(gSh, 0, govId);
  if (!rowObj || String(rowObj.values[1]) !== 'maker_checker') {
    return { ok: false, error: 'অনুমোদন অনুরোধ পাওয়া যায়নি' };
  }
  if (String(rowObj.values[5]) !== 'pending') {
    return { ok: false, error: 'এই অনুরোধটি ইতিমধ্যেই প্রসেস করা হয়েছে' };
  }

  var meta = safeJson_(rowObj.values[6], {});
  if (String(meta.maker_id || '') === user.user_id) {
    return { ok: false, error: 'Maker-Checker নীতি অনুযায়ী নিজের পাঠানো এন্ট্রি নিজে অনুমোদন করা যাবে না — Owner বা অন্য অ্যাডমিন অনুমোদন করবেন।' };
  }

  var now = Date.now();
  var adminNote = String(body.admin_note || '').trim().slice(0, 220);
  meta.checker_id = user.user_id;
  meta.checker_name = user.name;
  meta.admin_note = adminNote;

  if (decision === 'reject') {
    gSh.getRange(rowObj.rowIndex, 6, 1, 2).setValues([['rejected', JSON.stringify(meta)]]);
    gSh.getRange(rowObj.rowIndex, 10).setValue(now);
    appendAudit_(ctx.ss, user, 'MAKER_CHECKER_REJECT', govId, { maker: meta.maker_name, amount: meta.amount, note: adminNote });
    return { ok: true, status: 'rejected', message: 'বড় লেনদেন অনুরোধটি বাতিল করা হয়েছে।' };
  }

  var p = Object.assign({}, meta.payload || {}, { somity_id: somityId, _mc_approved: true });
  var execRef = '';
  if (meta.action_kind === 'loan_advanced_create') {
    var lr = handleLoanAdvancedCreate_(user, p);
    if (!lr || !lr.ok) return lr || { ok: false, error: 'ঋণ বিতরণে ব্যর্থ' };
    execRef = String(lr.loan_id || '');
  } else if (meta.action_kind === 'asset_save') {
    var ar = handleAssetSave_(user, p);
    if (!ar || !ar.ok) return ar || { ok: false, error: 'বিনিয়োগ সেভে ব্যর্থ' };
    execRef = String(ar.asset_id || '');
  } else {
    var lSh = ctx.ss.getSheetByName('Ledger');
    var acc = ['cash', 'bkash', 'nagad', 'bank'].indexOf(String(p.account_type || 'cash')) !== -1 ? String(p.account_type || 'cash') : 'cash';
    var txId = 'TX_MC_' + now;
    var txType = String(p.type || 'office_expense');
    var txAmt = Math.max(0, Number(p.amount || meta.amount || 0));
    appendPlainTextRow_(lSh, [
      txId, 'MC_' + govId, String(p.member_id || ''), txType, txAmt, acc,
      normalizePeriod_(p.period || Utilities.formatDate(new Date(now), 'Asia/Dhaka', 'yyyy-MM')),
      'no', ('[২য় অনুমোদিত] ' + String(p.note || '')).slice(0, 200),
      String(meta.maker_name || user.name), 'no', user.user_id, now, now
    ], [6]);
    var mcBankId = String(p.bank_id || '').trim();
    if (acc === 'bank' && mcBankId) {
      try {
        var btxMcSh = ctx.ss.getSheetByName('Bank_Txns');
        var isOutMcBk = ['withdraw', 'office_expense', 'loan_disburse', 'loan_taken_repay', 'invest_loss', 'asset_invest', 'welfare_out', 'dividend_cash'].indexOf(txType) !== -1;
        if (btxMcSh) {
          btxMcSh.appendRow([
            'BTX_MC_' + now, mcBankId, '', isOutMcBk ? 'direct_withdraw' : 'direct_deposit',
            txAmt, Utilities.formatDate(new Date(now), 'Asia/Dhaka', 'yyyy-MM-dd'),
            ('[২য় অনুমোদিত] ' + String(p.note || txType)).slice(0, 160), txId, user.name, now
          ]);
        }
      } catch (eMcBk) {}
    }
    recalcAccountsSummary_(ctx.ss);
    markHumanSheetsDirty_(somityId);
    execRef = txId;
  }

  meta.executed_ref = execRef;
  gSh.getRange(rowObj.rowIndex, 6, 1, 2).setValues([['approved', JSON.stringify(meta)]]);
  gSh.getRange(rowObj.rowIndex, 10).setValue(now);
  appendAudit_(ctx.ss, user, 'MAKER_CHECKER_APPROVE', govId, { maker: meta.maker_name, amount: meta.amount, ref: execRef });
  return { ok: true, status: 'approved', executed_ref: execRef, message: '২য় অনুমোদন সম্পন্ন ও লেনদেন চূড়ান্তভাবে যুক্ত হয়েছে ✓' };
}

function handleDocVaultSave_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, ['owner', 'admin']);
  if (!perm.ok) return perm;

  var title = String(body.title || '').trim().slice(0, 140);
  if (title.length < 2) return { ok: false, error: 'দলিল বা ডকুমেন্টের শিরোনাম দিন' };

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensureFinanceGovTabs_(ctx.ss);

  var category = String(body.category || 'জমির দলিল').slice(0, 60);
  var refNo = String(body.ref_no || ('DOC-' + String(Date.now()).slice(-4))).slice(0, 60);
  var docDate = String(body.doc_date || Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM-dd')).slice(0, 20);
  var visibility = String(body.visibility || 'members') === 'committee' ? 'committee' : 'members';
  var docUrl = String(body.doc_url || '').trim().slice(0, 500);
  if (docUrl && docUrl.indexOf('https://') !== 0 && docUrl.indexOf('http://') !== 0) {
    return { ok: false, error: 'ড্রাইভ বা PDF লিংকটি অবশ্যই https:// দিয়ে শুরু হতে হবে' };
  }
  var imageUrl = String(body.image_url || '').slice(0, 44000);
  var note = String(body.note || '').trim().slice(0, 300);

  var now = Date.now();
  var govId = 'DOC_' + now;
  var meta = {
    category: category,
    doc_url: docUrl,
    image_url: imageUrl,
    note: note,
    visibility: visibility
  };
  ctx.ss.getSheetByName('Governance_Records').appendRow([
    govId, 'doc_vault', refNo, title, docDate, 'active', JSON.stringify(meta), user.name, now, now
  ]);
  appendAudit_(ctx.ss, user, 'DOC_VAULT_SAVE', govId, { title: title, category: category, visibility: visibility });
  return { ok: true, gov_id: govId, message: 'ডকুমেন্ট / দলিল নিরাপদে ভল্টে সংরক্ষিত হয়েছে ✓' };
}

function handleDocVaultDelete_(user, body) {
  var somityId = String(body.somity_id || '');
  var govId = String(body.gov_id || '').trim();
  var perm = requireRole_(user.user_id, somityId, ['owner', 'admin']);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensureFinanceGovTabs_(ctx.ss);

  var gSh = ctx.ss.getSheetByName('Governance_Records');
  var rowObj = findRowByCol_(gSh, 0, govId);
  if (!rowObj || String(rowObj.values[1]) !== 'doc_vault') return { ok: false, error: 'ডকুমেন্ট পাওয়া যায়নি' };

  gSh.getRange(rowObj.rowIndex, 6).setValue('deleted');
  gSh.getRange(rowObj.rowIndex, 10).setValue(Date.now());
  appendAudit_(ctx.ss, user, 'DOC_VAULT_DELETE', govId, { title: String(rowObj.values[3] || '') });
  return { ok: true, message: 'ডকুমেন্ট ভল্ট থেকে মুছে ফেলা হয়েছে ✓' };
}
