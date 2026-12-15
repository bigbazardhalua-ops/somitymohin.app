/**
 * ProToolsService.gs - v1.5.0 Safe Universal Entry Editor (Negative Cash Guard) & Cloud Fraud Scanner
 */

function computeWalletsFromLedgerRows_(rows, openingCash) {
  var w = { cash: Math.max(0, Number(openingCash || 0)), bkash: 0, nagad: 0, bank: 0 };
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][10]) === 'yes') continue;
    var t = String(rows[i][3]);
    var amt = Number(rows[i][4] || 0);
    var acc = w.hasOwnProperty(String(rows[i][5])) ? String(rows[i][5]) : 'cash';
    if (['installment', 'deposit', 'onetime_capital', 'fine', 'office_income', 'loan_repay', 'loan_taken', 'transfer_in', 'asset_return', 'invest_profit', 'welfare_in'].indexOf(t) !== -1) {
      w[acc] += amt;
    } else if (['withdraw', 'office_expense', 'loan_disburse', 'loan_taken_repay', 'transfer_out', 'asset_invest', 'invest_loss', 'welfare_out', 'dividend_cash'].indexOf(t) !== -1) {
      w[acc] -= amt;
    }
  }
  return w;
}

function handleLedgerEditSafe_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, ['owner', 'admin']);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };

  var lSh = ctx.ss.getSheetByName('Ledger');
  var rObj = findRowByCol_(lSh, 0, String(body.tx_id || ''));
  if (!rObj) return { ok: false, error: 'লেনদেন পাওয়া যায়নি' };

  var oldPeriod = normalizePeriod_(rObj.values[6]);
  var newPeriod = body.period ? normalizePeriod_(body.period) : oldPeriod;
  if (isPeriodLocked_(ctx.ss, oldPeriod) || isPeriodLocked_(ctx.ss, newPeriod)) {
    return { ok: false, error: 'এই অর্থবছরটি লক করা আছে — কোনো পরিবর্তন করা যাবে না।' };
  }

  var newAmt = body.amount !== undefined ? Number(body.amount) : Number(rObj.values[4]);
  if (newAmt <= 0) return { ok: false, error: 'টাকার অঙ্ক অবশ্যই শূন্যের বেশি হতে হবে' };
  var newAcc = ['cash', 'bkash', 'nagad', 'bank'].indexOf(String(body.account_type || rObj.values[5])) !== -1
    ? String(body.account_type || rObj.values[5])
    : String(rObj.values[5]);
  var newNote = body.note !== undefined ? String(body.note).trim().slice(0, 200) : String(rObj.values[8] || '');
  var setVoid = body.is_voided !== undefined ? (body.is_voided ? 'yes' : 'no') : String(rObj.values[10] || 'no');

  // Negative Cash/Bank Guard: simulate all rows with this edit before committing!
  var allRows = lSh.getDataRange().getValues();
  var simRows = allRows.map(function(row) { return row.slice(); });
  var targetIdx = rObj.rowIndex - 1;
  simRows[targetIdx][4] = newAmt;
  simRows[targetIdx][5] = newAcc;
  simRows[targetIdx][6] = newPeriod;
  simRows[targetIdx][8] = newNote;
  simRows[targetIdx][10] = setVoid;

  var st = loadSomitySettings_(ctx.ss);
  var simWallets = computeWalletsFromLedgerRows_(simRows, st.opening_cash || 0);
  if (!body.force_allow_negative) {
    var negKeys = ['cash', 'bkash', 'nagad', 'bank'].filter(function(k) { return simWallets[k] < 0; });
    if (negKeys.length > 0) {
      return {
        ok: false,
        negative_guard: true,
        error: 'নেগেটিভ ব্যালেন্স গার্ড: এই পরিবর্তন করলে ' + negKeys.join(', ') + ' ওয়ালেট ঋণাত্মক (' + simWallets[negKeys[0]] + ') হয়ে যাবে! পরিবর্তন বাতিল করা হয়েছে।'
      };
    }
  }

  var now = Date.now();
  var oldSnap = { amount: rObj.values[4], account: rObj.values[5], period: oldPeriod, voided: rObj.values[10] };
  lSh.getRange(rObj.rowIndex, 7).setNumberFormat('@');
  lSh.getRange(rObj.rowIndex, 5, 1, 3).setValues([[newAmt, newAcc, newPeriod]]);
  lSh.getRange(rObj.rowIndex, 9).setValue(newNote);
  lSh.getRange(rObj.rowIndex, 11).setValue(setVoid);
  lSh.getRange(rObj.rowIndex, 14).setValue(now);

  recalcAccountsSummary_(ctx.ss);
  appendAudit_(ctx.ss, user, 'LEDGER_EDIT_SAFE', String(rObj.values[0]), {
    old: oldSnap,
    next: { amount: newAmt, account: newAcc, period: newPeriod, voided: setVoid },
    reason: String(body.reason || 'অ্যাডমিন সংশোধন')
  });
  markHumanSheetsDirty_(somityId);

  return { ok: true, wallets: simWallets, message: 'এন্ট্রি নিরাপদে সংশোধন ও ব্যালেন্স যাচাই সম্পন্ন ✓' };
}

function handleRunFraudScan_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, ['owner', 'admin', 'auditor']);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };

  var ledger = sheetToObjects_(ctx.ss.getSheetByName('Ledger'), 0);
  var members = sheetToObjects_(ctx.ss.getSheetByName('Members'), 0);
  var payReqs = ctx.ss.getSheetByName('Payment_Requests') ? sheetToObjects_(ctx.ss.getSheetByName('Payment_Requests'), 0) : [];

  var alerts = [];
  var activeTx = ledger.filter(function(t) { return String(t.is_voided) !== 'yes'; });
  var voidTx = ledger.filter(function(t) { return String(t.is_voided) === 'yes'; });

  // 1. High void ratio alert
  if (voidTx.length >= 3 && ledger.length > 0 && (voidTx.length / ledger.length) > 0.2) {
    alerts.push({ severity: 'high', code: 'HIGH_VOID_RATE', title: 'অস্বাভাবিক বেশি বাতিল (Void) এন্ট্রি', detail: 'মোট ' + voidTx.length + 'টি লেনদেন বাতিল করা হয়েছে।' });
  }

  // 2. Duplicate TrxID in payment requests
  var trxSeen = {};
  payReqs.forEach(function(pr) {
    var trx = String(pr.trx_id || '').trim().toUpperCase();
    if (!trx || trx.length < 4) return;
    if (trxSeen[trx]) {
      alerts.push({ severity: 'high', code: 'DUP_TRX_ID', title: 'ডুপ্লিকেট TrxID পাওয়া গেছে', detail: 'TrxID ' + trx + ' একাধিক রিকোয়েস্টে ব্যবহৃত হয়েছে।' });
    }
    trxSeen[trx] = true;
  });

  // 3. Unusually large single transaction (> 5x average deposit)
  var depAmts = activeTx.filter(function(t) { return t.type === 'installment' || t.type === 'deposit'; }).map(function(t) { return Number(t.amount || 0); });
  var avgDep = depAmts.length ? (depAmts.reduce(function(a, b) { return a + b; }, 0) / depAmts.length) : 0;
  if (avgDep > 0) {
    activeTx.forEach(function(t) {
      if ((t.type === 'withdraw' || t.type === 'office_expense') && Number(t.amount || 0) > avgDep * 8) {
        alerts.push({ severity: 'medium', code: 'LARGE_OUTFLOW', title: 'অস্বাভাবিক বড় উত্তোলন/খরচ', detail: t.tx_id + ' — ৳' + t.amount + ' (' + (t.note || t.type) + ')' });
      }
    });
  }

  // 4. Orphan member ID check in ledger
  var mSet = {};
  members.forEach(function(m) { mSet[String(m.member_id)] = true; });
  var orphans = activeTx.filter(function(t) { return t.member_id && !mSet[String(t.member_id)]; });
  if (orphans.length > 0) {
    alerts.push({ severity: 'medium', code: 'ORPHAN_MEMBER', title: 'অজানা সদস্য আইডি', detail: orphans.length + 'টি লেজার এন্ট্রির সদস্য আইডি মেলেনি।' });
  }

  return {
    ok: true,
    scanned_tx: ledger.length,
    scanned_payreqs: payReqs.length,
    alerts: alerts,
    clean: alerts.length === 0,
    scanned_at: Date.now()
  };
}
