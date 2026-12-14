/**
 * PaymentRequestService.gs - v1.3.0 Self Payment Requests, Secure Payment Channels,
 * Same-Bank Requests, Member Rate History, Legacy/Initial Capital & Full KYC Backend
 */

function ensurePaymentTabs_(ss) {
  var schemas = {
    Payment_Channels: ['channel_id', 'category', 'title', 'account_no', 'account_type', 'holder_name', 'branch', 'routing_no', 'status', 'updated_at'],
    Payment_Requests: ['req_id', 'member_id', 'user_id', 'member_name', 'member_no', 'amount', 'method', 'channel_id', 'trx_id', 'period', 'tx_type', 'screenshot_url', 'note', 'status', 'admin_note', 'reviewed_by', 'tx_id', 'created_at', 'updated_at'],
    Bank_Requests: ['breq_id', 'member_id', 'member_name', 'bank_name', 'note', 'status', 'admin_note', 'created_at', 'updated_at']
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

function ensureMemberExtraCols_(mSh) {
  if (!mSh) return;
  if (mSh.getLastColumn() < 14 || String(mSh.getRange(1, 14).getValue()) !== 'perms_json') {
    mSh.getRange(1, 14).setValue('perms_json');
  }
  if (mSh.getLastColumn() < 15 || String(mSh.getRange(1, 15).getValue()) !== 'kyc_json') {
    mSh.getRange(1, 15).setValue('kyc_json');
  }
  if (mSh.getLastColumn() < 16 || String(mSh.getRange(1, 16).getValue()) !== 'config_json') {
    mSh.getRange(1, 16).setValue('config_json');
  }
}

function handlePayChannelSave_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, ['owner', 'admin', 'cashier']);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensurePaymentTabs_(ctx.ss);

  var title = String(body.title || '').trim();
  var accNo = String(body.account_no || '').trim();
  if (!title || !accNo) return { ok: false, error: 'চ্যানেলের নাম ও অ্যাকাউন্ট নম্বর দিন' };

  var chSh = ctx.ss.getSheetByName('Payment_Channels');
  var chId = String(body.channel_id || ('CH_' + Date.now()));
  var category = String(body.category || 'MOBILE').toUpperCase() === 'BANK' ? 'BANK' : 'MOBILE';
  var accType = String(body.account_type || (category === 'BANK' ? 'Bank Transfer' : 'Personal (Send Money)')).trim();
  var holder = String(body.holder_name || '').trim();
  var branch = String(body.branch || '').trim();
  var routing = String(body.routing_no || '').trim();
  var status = String(body.status || 'active') === 'disabled' ? 'disabled' : 'active';
  var now = Date.now();

  var rowObj = findRowByCol_(chSh, 0, chId);
  var vals = [chId, category, title, accNo, accType, holder, branch, routing, status, now];
  if (rowObj) {
    chSh.getRange(rowObj.rowIndex, 4).setNumberFormat('@');
    chSh.getRange(rowObj.rowIndex, 8).setNumberFormat('@');
    chSh.getRange(rowObj.rowIndex, 1, 1, 10).setValues([vals]);
  } else {
    appendPlainTextRow_(chSh, vals, [3, 7]);
  }

  appendAudit_(ctx.ss, user, 'PAY_CHANNEL_SAVE', chId, { title: title, category: category, status: status });
  return { ok: true, channel_id: chId, message: 'পেমেন্ট চ্যানেল সেভ হয়েছে ✓' };
}

function handlePayChannelDelete_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, ['owner', 'admin']);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensurePaymentTabs_(ctx.ss);

  var chSh = ctx.ss.getSheetByName('Payment_Channels');
  var rowObj = findRowByCol_(chSh, 0, String(body.channel_id || ''));
  if (!rowObj) return { ok: false, error: 'চ্যানেল পাওয়া যায়নি' };
  chSh.deleteRow(rowObj.rowIndex);
  appendAudit_(ctx.ss, user, 'PAY_CHANNEL_DELETE', String(body.channel_id || ''), {});
  return { ok: true, message: 'পেমেন্ট চ্যানেল মুছে ফেলা হয়েছে' };
}

function handlePayReqSubmit_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, null);
  if (!perm.ok) return perm;

  var amt = Number(body.amount || 0);
  if (amt <= 0) return { ok: false, error: 'সঠিক টাকার পরিমাণ দিন' };

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensurePaymentTabs_(ctx.ss);

  var mSh = ctx.ss.getSheetByName('Members');
  var mRow = findRowByCol_(mSh, 1, user.user_id);
  if (!mRow) return { ok: false, error: 'আপনার সদস্য প্রোফাইল পাওয়া যায়নি' };

  var memberId = String(mRow.values[0]);
  var memberName = String(mRow.values[3] || user.name);
  var memberNo = padMemberNo_(mRow.values[4]);
  var method = ['cash', 'bkash', 'nagad', 'bank'].indexOf(String(body.method || 'bkash')) !== -1 ? String(body.method) : 'bkash';
  var txType = ['installment', 'deposit', 'onetime_capital', 'loan_repay', 'fine'].indexOf(String(body.tx_type || 'installment')) !== -1 ? String(body.tx_type) : 'installment';
  var trxId = String(body.trx_id || '').trim().slice(0, 80);
  var period = normalizePeriod_(body.period || Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM'));
  var screenshot = String(body.screenshot_url || '').slice(0, 44000);
  var note = String(body.note || '').trim().slice(0, 220);
  var reqId = 'PR_' + Date.now();
  var now = Date.now();

  var prSh = ctx.ss.getSheetByName('Payment_Requests');
  appendPlainTextRow_(prSh, [
    reqId, memberId, user.user_id, memberName, memberNo, amt, method,
    String(body.channel_id || ''), trxId, period, txType, screenshot, note,
    'pending', '', '', '', now, now
  ], [4, 8, 9]);

  updatePingCache_(somityId, 'notice', memberName, '', user.user_id, 'notice', '');
  pushAdminPingEvent_('som_' + somityId, reqId, txType === 'loan_repay' ? 'loan_pay_req' : 'pay_req', user.user_id, somityId, ctx.name);
  return { ok: true, req_id: reqId, status: 'pending', message: 'পেমেন্ট রিকোয়েস্ট পাঠানো হয়েছে। অ্যাডমিন অ্যাপ্রুভ করলেই আপনার হিসাবে যুক্ত হবে ✓' };
}

function handlePayReqReview_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, null);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  var myPerms = resolveMemberPerms_(ctx.ss, user.user_id, perm.role);
  if (!myPerms.can_collect) return { ok: false, error: 'পেমেন্ট রিকোয়েস্ট অনুমোদনের অনুমতি আপনার নেই' };

  ensurePaymentTabs_(ctx.ss);
  var prSh = ctx.ss.getSheetByName('Payment_Requests');
  var rowObj = findRowByCol_(prSh, 0, String(body.req_id || ''));
  if (!rowObj) return { ok: false, error: 'পেমেন্ট রিকোয়েস্ট পাওয়া যায়নি' };

  var r = rowObj.values;
  if (String(r[13]) !== 'pending') {
    return { ok: false, error: 'এই রিকোয়েস্টটি ইতিমধ্যেই প্রসেস করা হয়েছে (' + r[13] + ')' };
  }
  var isSelfReq = String(r[2]) === user.user_id;
  if (isSelfReq && perm.role !== 'owner' && String(body.decision || 'approve') === 'approve') {
    return { ok: false, error: 'নিজের পেমেন্ট রিকোয়েস্ট নিজে অনুমোদন করা যাবে না। অনুগ্রহ করে Owner বা অন্য অ্যাডমিনের মাধ্যমে অনুমোদন নিন।' };
  }

  var decision = String(body.decision || 'approve');
  var adminNote = String(body.admin_note || '').trim().slice(0, 200);
  var now = Date.now();

  if (decision === 'reject') {
    prSh.getRange(rowObj.rowIndex, 14, 1, 6).setValues([['rejected', adminNote || 'যাচাইয়ে মেলেনি', user.name, '', r[17], now]]);
    appendAudit_(ctx.ss, user, 'PAY_REQ_REJECT', String(r[0]), { member: r[3], amount: r[5], reason: adminNote });
    updatePingCache_(somityId, 'notice', user.name, String(r[3]) + '-এর পেমেন্ট রিকোয়েস্ট বাতিল করা হয়েছে');
    return { ok: true, status: 'rejected', message: 'পেমেন্ট রিকোয়েস্ট বাতিল করা হয়েছে' };
  }

  // APPROVE -> Idempotent Ledger Insert + Per-Member Sheet Update + Wallet Recalc
  var reqId = String(r[0]);
  var memberId = String(r[1]);
  var memberName = String(r[3]);
  var amt = Number(r[5] || 0);
  var method = ['cash', 'bkash', 'nagad', 'bank'].indexOf(String(r[6])) !== -1 ? String(r[6]) : 'bkash';
  var trxId = String(r[8] || '');
  var period = normalizePeriod_(r[9] || '');
  var txType = String(r[10] || 'installment');
  var userNote = String(r[12] || '');
  var fullNote = ('সেল্ফ পে' + (trxId ? (' TrxID: ' + trxId) : '') + (userNote ? (' • ' + userNote) : '')).slice(0, 200);
  var clientUuid = 'PAYREQ_' + reqId;

  var lSh = ctx.ss.getSheetByName('Ledger');
  var txId = 'TX_' + now;
  if (!findRowByCol_(lSh, 1, clientUuid)) {
    appendPlainTextRow_(lSh, [
      txId, clientUuid, memberId, txType, amt, method, period, 'no',
      fullNote, user.name, 'no', user.user_id, now, now
    ], [6]);
    try {
      appendTxToMemberSheet_(ctx.ss, memberId, {
        tx_id: txId, type: txType, amount: amt, account_type: method,
        period: period, note: fullNote, created_at: now
      });
    } catch (e) {}
    recalcAccountsSummary_(ctx.ss);
  }

  prSh.getRange(rowObj.rowIndex, 14, 1, 6).setValues([['approved', adminNote || 'অনুমোদিত', user.name, txId, r[17], now]]);
  appendAudit_(ctx.ss, user, isSelfReq ? 'OWNER_SELF_APPROVE' : 'PAY_REQ_APPROVE', reqId, { member: memberName, amount: amt, method: method, tx_id: txId, self_approved: isSelfReq });
  updatePingCache_(somityId, 'notice', user.name, '', user.user_id, 'notice', '');

  return { ok: true, status: 'approved', tx_id: txId, message: 'পেমেন্ট অনুমোদিত ও লেজারে যুক্ত হয়েছে ✓' };
}

function handleBankReqSubmit_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, null);
  if (!perm.ok) return perm;

  var bankName = String(body.bank_name || '').trim();
  if (bankName.length < 2) return { ok: false, error: 'ব্যাংকের নাম লিখুন' };

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensurePaymentTabs_(ctx.ss);

  var mRow = findRowByCol_(ctx.ss.getSheetByName('Members'), 1, user.user_id);
  var memberId = mRow ? String(mRow.values[0]) : '';
  var memberName = mRow ? String(mRow.values[3]) : user.name;
  var breqId = 'BR_' + Date.now();
  var now = Date.now();

  ctx.ss.getSheetByName('Bank_Requests').appendRow([
    breqId, memberId, memberName, bankName.slice(0, 80), String(body.note || '').slice(0, 200),
    'pending', '', now, now
  ]);
  updatePingCache_(somityId, 'notice', memberName, '', user.user_id, 'notice', '');
  pushAdminPingEvent_('som_' + somityId, breqId, 'bank_req', user.user_id, somityId, ctx.name);
  return { ok: true, breq_id: breqId, message: 'সেম-ব্যাংক রিকোয়েস্ট অ্যাডমিনের কাছে পাঠানো হয়েছে ✓' };
}

function handleBankReqReview_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, ['owner', 'admin', 'cashier']);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensurePaymentTabs_(ctx.ss);

  var bSh = ctx.ss.getSheetByName('Bank_Requests');
  var rowObj = findRowByCol_(bSh, 0, String(body.breq_id || ''));
  if (!rowObj) return { ok: false, error: 'ব্যাংক রিকোয়েস্ট পাওয়া যায়নি' };

  var st = String(body.status || 'fulfilled') === 'rejected' ? 'rejected' : 'fulfilled';
  var note = String(body.admin_note || '').slice(0, 200);
  bSh.getRange(rowObj.rowIndex, 6, 1, 4).setValues([[st, note, rowObj.values[7], Date.now()]]);
  return { ok: true, status: st, message: 'ব্যাংক রিকোয়েস্ট আপডেট হয়েছে ✓' };
}

function handleMemberRateUpdate_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, ['owner', 'admin']);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  var mSh = ctx.ss.getSheetByName('Members');
  ensureMemberExtraCols_(mSh);

  var rObj = findRowByCol_(mSh, 0, String(body.member_id || ''));
  if (!rObj) return { ok: false, error: 'সদস্য পাওয়া যায়নি' };

  var curCfg = {};
  try { curCfg = JSON.parse(String(rObj.values[15] || '{}')); } catch (e) {}
  if (!Array.isArray(curCfg.rate_history)) curCfg.rate_history = [];

  if (body.legacy_deposit !== undefined) curCfg.legacy_deposit = Math.max(0, Number(body.legacy_deposit || 0));
  if (body.initial_onetime !== undefined) curCfg.initial_onetime = Math.max(0, Number(body.initial_onetime || 0));
  if (body.start_month) curCfg.start_month = normalizePeriod_(body.start_month);
  if (body.monthly_rate !== undefined && Number(body.monthly_rate) > 0) {
    curCfg.monthly_rate = Number(body.monthly_rate);
  }
  if (body.add_rate_change && body.add_rate_change.from && Number(body.add_rate_change.rate) > 0) {
    var effFrom = normalizePeriod_(body.add_rate_change.from);
    var newRate = Number(body.add_rate_change.rate);
    var newShares = Math.max(1, Number(body.add_rate_change.shares || rObj.values[5] || 1));
    curCfg.rate_history = curCfg.rate_history.filter(function(x) { return normalizePeriod_(x.from) !== effFrom; });
    curCfg.rate_history.push({ id: 'RC_' + Date.now(), from: effFrom, rate: newRate, shares: newShares, updated_at: Date.now() });
    curCfg.rate_history.sort(function(a, b) { return String(a.from).localeCompare(String(b.from)); });
    curCfg.monthly_rate = newRate;
  }

  mSh.getRange(rObj.rowIndex, 16).setValue(JSON.stringify(curCfg));
  mSh.getRange(rObj.rowIndex, 13).setValue(Date.now());
  appendAudit_(ctx.ss, user, 'MEMBER_RATE_UPDATE', String(rObj.values[0]), curCfg);
  markHumanSheetsDirty_(somityId);
  return { ok: true, config: curCfg, message: 'সদস্যের চাঁদার হার ও সাবেক জমা আপডেট হয়েছে ✓' };
}

function handleMemberKycSave_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, null);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  var mSh = ctx.ss.getSheetByName('Members');
  ensureMemberExtraCols_(mSh);

  var rObj = findRowByCol_(mSh, 0, String(body.member_id || ''));
  if (!rObj) return { ok: false, error: 'সদস্য পাওয়া যায়নি' };

  var isOwnerOrAdmin = ['owner', 'admin'].indexOf(perm.role) !== -1;
  var isSelf = String(rObj.values[1]) === user.user_id;
  if (!isOwnerOrAdmin && !isSelf) {
    return { ok: false, error: 'অন্য সদস্যের KYC পরিবর্তনের অনুমতি আপনার নেই' };
  }

  var k = body.kyc || {};
  var cleanKyc = {
    nid: String(k.nid || '').trim().slice(0, 32),
    father_name: String(k.father_name || '').trim().slice(0, 80),
    dob: String(k.dob || '').trim().slice(0, 20),
    profession: String(k.profession || '').trim().slice(0, 80),
    address: String(k.address || '').trim().slice(0, 180),
    nominee_name: String(k.nominee_name || '').trim().slice(0, 80),
    nominee_relation: String(k.nominee_relation || '').trim().slice(0, 40),
    nominee_nid: String(k.nominee_nid || '').trim().slice(0, 32),
    nominee_phone: normalizePhone_(k.nominee_phone || ''),
    nominee_percent: Math.max(0, Math.min(100, Number(k.nominee_percent === undefined ? 100 : k.nominee_percent))),
    verified: isOwnerOrAdmin ? !!k.verified : false,
    updated_at: Date.now()
  };

  var basicNominee = {
    name: cleanKyc.nominee_name,
    relation: cleanKyc.nominee_relation,
    phone: cleanKyc.nominee_phone
  };

  mSh.getRange(rObj.rowIndex, 10).setValue(JSON.stringify(basicNominee));
  mSh.getRange(rObj.rowIndex, 15).setValue(JSON.stringify(cleanKyc));
  mSh.getRange(rObj.rowIndex, 13).setValue(Date.now());
  appendAudit_(ctx.ss, user, 'MEMBER_KYC_SAVE', String(rObj.values[0]), { verified: cleanKyc.verified });
  markHumanSheetsDirty_(somityId);
  return { ok: true, kyc: cleanKyc, message: 'সদস্যের KYC ও নমিনি তথ্য সংরক্ষিত হয়েছে ✓' };
}

function handlePayReqCancel_(user, body) {
  var somityId = String(body.somity_id || '');
  var reqId = String(body.req_id || '').trim();
  if (!somityId || !reqId) return { ok: false, error: 'রিকোয়েস্ট আইডি দেওয়া হয়নি' };
  var perm = requireRole_(user.user_id, somityId, null);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  ensurePaymentTabs_(ctx.ss);

  var prSh = ctx.ss.getSheetByName('Payment_Requests');
  var rowObj = findRowByCol_(prSh, 0, reqId);
  if (!rowObj) return { ok: false, error: 'পেমেন্ট রিকোয়েস্ট পাওয়া যায়নি' };

  var r = rowObj.values;
  if (String(r[2]) !== user.user_id) {
    return { ok: false, error: 'আপনি শুধু নিজের পাঠানো রিকোয়েস্ট বাতিল করতে পারবেন' };
  }
  if (String(r[13]) !== 'pending') {
    return { ok: false, error: 'শুধু পেন্ডিং রিকোয়েস্ট বাতিল করা যায় (' + r[13] + ')' };
  }

  var now = Date.now();
  prSh.getRange(rowObj.rowIndex, 14, 1, 6).setValues([['cancelled', 'সদস্য নিজে বাতিল করেছেন', user.name, '', r[17], now]]);
  appendAudit_(ctx.ss, user, 'PAY_REQ_CANCEL', reqId, { amount: r[5] });
  return { ok: true, status: 'cancelled', message: 'আপনার পেমেন্ট রিকোয়েস্ট বাতিল করা হয়েছে ✓' };
}
