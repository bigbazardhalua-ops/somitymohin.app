/**
 * LedgerChatService.gs - Delta Sync, UUID Idempotent Queue, Double-Entry Wallets, Loans, Dividend, Tan/DPS/FDR & Chat
 */

function handleSyncPull_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, null);
  if (!perm.ok) return perm;

  var since = Number(body.since_ts || 0);
  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  var ss = ctx.ss;

  var tabCache = CacheService.getScriptCache();
  var tabsReadyKey = 'tabs_ready_' + somityId;
  if (!tabCache.get(tabsReadyKey)) {
    ensurePaymentTabs_(ss);
    ensureFinanceGovTabs_(ss);
    try { tabCache.put(tabsReadyKey, '1', 21600); } catch (e) {}
  }
  var settings = loadSomitySettings_(ss);
  var serverRestoreEpoch = Number(settings.restore_epoch || 0);
  var clientRestoreEpoch = Number(body.restore_epoch || 0);
  if (since > 0 && serverRestoreEpoch > 0 && serverRestoreEpoch > clientRestoreEpoch) {
    since = 0; // Cloud restore occurred since client's last sync -> force clean full pull!
  }

  // Resolve role permissions FIRST so regular members skip reading restricted sheets (~35% fewer sheet reads!)
  var myPerms = resolveMemberPerms_(ss, user.user_id, perm.role);
  var publicConfig = getPublicAppConfig_(getMasterSS_());
  var isCommittee = ['owner', 'admin', 'cashier', 'auditor'].indexOf(perm.role) !== -1 || myPerms.can_view_audit;
  var isDelta = since > 0;

  // On delta pulls, skip static tabs (client retains cached copies cleanly)
  var policies = isDelta ? null : sheetToObjects_(ss.getSheetByName('Policies'), 0);
  var acks = isDelta ? null : sheetToObjects_(ss.getSheetByName('Policy_Acks'), 0);
  var payChannels = isDelta ? null : sheetToObjects_(ss.getSheetByName('Payment_Channels'), 0);

  var accountsSummary = sheetToObjects_(ss.getSheetByName('Accounts_Summary'), 0);
  var members = sheetToObjects_(ss.getSheetByName('Members'), since, 'updated_at');
  var ledger = sheetToObjects_(ss.getSheetByName('Ledger'), since, 'updated_at');
  var loans = sheetToObjects_(ss.getSheetByName('Loans'), since, 'updated_at');
  var schemes = sheetToObjects_(ss.getSheetByName('Schemes_And_Tan'), since, 'updated_at');
  var safeChatSince = isDelta ? Math.max(0, since - 3000) : 0;
  var chat = sheetToObjects_(ss.getSheetByName('Chat_Messages'), safeChatSince, 'updated_at');
  var audit = myPerms.can_view_audit ? sheetToObjects_(ss.getSheetByName('Audit_Log'), since, 'created_at') : [];
  var payReqs = sheetToObjects_(ss.getSheetByName('Payment_Requests'), 0);
  var bankReqs = sheetToObjects_(ss.getSheetByName('Bank_Requests'), 0);
  var bankAccounts = isCommittee ? sheetToObjects_(ss.getSheetByName('Bank_Accounts'), 0) : [];
  var bankTxns = isCommittee ? sheetToObjects_(ss.getSheetByName('Bank_Txns'), 0) : [];
  var assets = sheetToObjects_(ss.getSheetByName('Investments_And_Land'), 0);
  var rawGov = sheetToObjects_(ss.getSheetByName('Governance_Records'), 0);
  var governance = isCommittee ? rawGov : rawGov.filter(function(g) {
    var k = String(g.kind || '');
    if (k === 'meeting') return String(g.status || '') !== 'খসড়া';
    if (k === 'doc_vault' && String(g.status) !== 'deleted') {
      var gm = safeJson_(g.meta_json, {});
      return gm.visibility !== 'committee';
    }
    return false;
  });
  var loanReqs = sheetToObjects_(ss.getSheetByName('Loan_Requests'), 0);
  chat = chat.filter(function(m) {
    var chName = String(m.channel || 'general');
    if (chName === 'admin_room' && !isCommittee) return false;
    if (chName.indexOf('dm::') === 0 || chName.indexOf('dm_') === 0) {
      // Strictly isolate 1-to-1 DMs to the two participants ONLY (handles U_XXXX user IDs safely)
      var parts = chName.indexOf('dm::') === 0 ? chName.split('::') : [];
      var inPair = parts.length === 3
        ? (parts[1] === user.user_id || parts[2] === user.user_id)
        : (chName.indexOf(user.user_id) !== -1);
      if (!inPair && String(m.sender_id) !== user.user_id) return false;
    }
    return true;
  });
  // Keep initial full pull fast for multi-year somities: retain latest 400 messages + all pinned notices
  if (since === 0 && chat.length > 400) {
    var recentChat = chat.slice(chat.length - 400);
    var recentIds = {};
    recentChat.forEach(function(m) { recentIds[String(m.msg_id)] = true; });
    var olderPinned = chat.slice(0, chat.length - 400).filter(function(m) {
      return String(m.is_pinned) === 'yes' && !recentIds[String(m.msg_id)];
    });
    chat = olderPinned.concat(recentChat);
  }
  var myMemRec = members.filter(function(m) { return String(m.user_id) === user.user_id; })[0];
  var myMemberId = myMemRec ? String(myMemRec.member_id) : '';
  if (!myMemberId) {
    var mRowSelf = findRowByCol_(ss.getSheetByName('Members'), 1, user.user_id);
    if (mRowSelf) myMemberId = String(mRowSelf.values[0]);
  }

  // Compute aggregate somity-wide loan_summary & public_period_stats BEFORE role privacy filtering
  var allLoansFull = since > 0 ? sheetToObjects_(ss.getSheetByName('Loans'), 0) : loans;
  var loanSummary = { active_count: 0, total_receivable: 0, total_payable: 0 };
  allLoansFull.forEach(function(ln) {
    if (String(ln.status) !== 'active') return;
    var lm = safeJson_(ln.meta_json, {});
    var totalDue = Number(ln.principal || 0) * (1 + Number(ln.profit_rate || 0) / 100);
    var rem = Math.max(0, totalDue - Number(ln.paid_amount || 0));
    if (lm.direction === 'taken') loanSummary.total_payable += rem;
    else { loanSummary.active_count++; loanSummary.total_receivable += rem; }
  });
  loanSummary.total_receivable = Math.round(loanSummary.total_receivable);
  loanSummary.total_payable = Math.round(loanSummary.total_payable);

  var curPeriodStr = Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM');
  var allMembersFull = since > 0 ? sheetToObjects_(ss.getSheetByName('Members'), 0) : members;
  var allLedgerFull = since > 0 ? sheetToObjects_(ss.getSheetByName('Ledger'), 0) : ledger;
  var periodPaidMap = {};
  allLedgerFull.forEach(function(tx) {
    if (String(tx.is_voided) === 'yes') return;
    var t = String(tx.type || 'installment');
    if ((t === 'installment' || t === 'deposit') && tx.member_id && normalizePeriod_(tx.period) === curPeriodStr) {
      periodPaidMap[String(tx.member_id)] = (periodPaidMap[String(tx.member_id)] || 0) + (Number(tx.amount) || 0);
    }
  });
  var instAmtPub = Number(settings.installment_amount || 500);
  var paidCntPub = 0, unpaidCntPub = 0, shCntPub = 0;
  allMembersFull.forEach(function(m) {
    if (String(m.status) !== 'active') return;
    var sh = (m.shares !== undefined && m.shares !== '') ? Math.max(0, Number(m.shares)) : 1;
    if (sh === 0) return;
    shCntPub++;
    var mCfg = safeJson_(m.config_json, {});
    var req = (mCfg.monthly_rate && Number(mCfg.monthly_rate) > 0) ? Number(mCfg.monthly_rate) : (sh * instAmtPub);
    if ((periodPaidMap[String(m.member_id)] || 0) >= req) paidCntPub++;
    else unpaidCntPub++;
  });
  var publicPeriodStats = {
    period: curPeriodStr,
    paid_count: paidCntPub,
    unpaid_count: unpaidCntPub,
    shareholder_count: shCntPub
  };

  var isStaffViewer = ['owner', 'admin', 'cashier', 'officer', 'auditor'].indexOf(perm.role) !== -1 || myPerms.can_collect || myPerms.can_manage_loans || myPerms.can_view_audit;
  var canSeeAllKyc = ['owner', 'admin', 'auditor'].indexOf(perm.role) !== -1 || myPerms.can_approve_members || myPerms.can_view_audit;
  if (!canSeeAllKyc) {
    members = members.map(function(m) {
      if (String(m.user_id) === user.user_id) return m;
      var safeM = Object.assign({}, m);
      safeM.kyc_json = '{}';
      safeM.nominee_json = '{}';
      safeM.perms_json = '{}';
      safeM.config_json = '{}';
      return safeM;
    });
  }
  if (!isStaffViewer) {
    var ORG_PUBLIC_TYPES = {
      office_income: true, office_expense: true,
      asset_invest: true, asset_return: true,
      invest_profit: true, invest_loss: true,
      loan_taken: true, loan_taken_repay: true,
      transfer_in: true, transfer_out: true,
      welfare_out: true
    };
    ledger = ledger.map(function(tx) {
      var t = String(tx.type || 'installment');
      if (ORG_PUBLIC_TYPES[t]) return tx;
      if (myMemberId && String(tx.member_id) === myMemberId) return tx;
      var anonTx = Object.assign({}, tx);
      anonTx.member_id = '__OTHER_MEMBER__';
      anonTx.note = '';
      anonTx.collected_by = '';
      anonTx.created_by = '';
      return anonTx;
    });
  }
  if (!myPerms.can_view_audit) {
    audit = [];
  }
  if (!myPerms.can_manage_loans && !myPerms.can_view_audit && !myPerms.can_collect) {
    loans = loans.filter(function(ln) { return myMemberId && String(ln.member_id) === myMemberId; });
  }
  if (!myPerms.can_manage_loans && !myPerms.can_view_audit) {
    loanReqs = loanReqs.filter(function(lr) { return String(lr.user_id) === user.user_id || String(lr.guarantor_user_id) === user.user_id; });
  }
  if (!isCommittee) {
    bankAccounts = [];
    bankTxns = [];
  }
  if (!myPerms.can_collect) {
    payReqs = payReqs.filter(function(pr) { return String(pr.user_id) === user.user_id; });
    bankReqs = bankReqs.filter(function(br) { return String(br.member_name) === user.name; });
  }

  var joinReqs = [];
  if (myPerms.can_approve_members) {
    var jrRows = getMasterSS_().getSheetByName('Join_Requests').getDataRange().getValues();
    for (var i = 1; i < jrRows.length; i++) {
      if (String(jrRows[i][1]) === somityId && String(jrRows[i][6]) === 'pending') {
        joinReqs.push({
          req_id: String(jrRows[i][0]), user_id: String(jrRows[i][2]),
          phone: String(jrRows[i][3]), name: String(jrRows[i][4]),
          note: String(jrRows[i][5]), created_at: Number(jrRows[i][7])
        });
      }
    }
  }

  return {
    ok: true,
    server_ts: Date.now(),
    role: perm.role,
    my_perms: myPerms,
    app_config: publicConfig,
    somity_meta: perm.somity_meta || {},
    settings: settings,
    policies: policies,
    policy_acks: acks,
    accounts_summary: accountsSummary,
    loan_summary: loanSummary,
    public_period_stats: publicPeriodStats,
    members: members,
    ledger: ledger,
    loans: loans,
    schemes: schemes,
    chat: chat,
    audit: audit,
    payment_channels: payChannels,
    payment_requests: payReqs,
    bank_requests: bankReqs,
    loan_requests: loanReqs,
    bank_accounts: bankAccounts,
    bank_txns: bankTxns,
    assets: assets,
    governance: governance,
    join_requests: joinReqs,
    pending_invites: listUserPendingInvites_(getMasterSS_(), user.user_id),
    is_delta: since > 0
  };
}

function handleChatFastPull_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, null);
  if (!perm.ok) return perm;

  var since = Number(body.since_ts || 0);
  var safeSince = since > 0 ? Math.max(0, since - 3000) : 0;
  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  var ss = ctx.ss;

  var myPerms = resolveMemberPerms_(ss, user.user_id, perm.role);
  var isCommittee = ['owner', 'admin', 'cashier', 'auditor'].indexOf(perm.role) !== -1 || myPerms.can_view_audit;
  var chat = sheetToObjects_(ss.getSheetByName('Chat_Messages'), safeSince, 'updated_at');

  chat = chat.filter(function(m) {
    var chName = String(m.channel || 'general');
    if (chName === 'admin_room' && !isCommittee) return false;
    if (chName.indexOf('dm::') === 0 || chName.indexOf('dm_') === 0) {
      var parts = chName.indexOf('dm::') === 0 ? chName.split('::') : [];
      var inPair = parts.length === 3
        ? (parts[1] === user.user_id || parts[2] === user.user_id)
        : (chName.indexOf(user.user_id) !== -1);
      if (!inPair && String(m.sender_id) !== user.user_id) return false;
    }
    return true;
  });

  return {
    ok: true,
    server_ts: Date.now(),
    chat: chat,
    is_delta: since > 0
  };
}

function handleSyncPushQueue_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, null);
  if (!perm.ok) return perm;

  var ops = Array.isArray(body.ops) ? body.ops : [];
  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  var ss = ctx.ss;
  var myPerms = resolveMemberPerms_(ss, user.user_id, perm.role);
  var applied = [];
  var ledgerTouched = false;

  for (var i = 0; i < ops.length; i++) {
    var op = ops[i] || {};
    var uuid = String(op.client_uuid || '');
    var kind = String(op.kind || '');
    var p = op.payload || {};
    var now = Date.now();

    if (kind === 'ledger_add') {
      if (!myPerms.can_collect) continue;
      var amt = Number(p.amount || 0);
      if (amt <= 0) { applied.push(uuid); continue; }
      if (isPeriodLocked_(ss, p.period || '')) { applied.push(uuid); continue; }
      var lSh = ss.getSheetByName('Ledger');
      if (uuid && findRowByCol_(lSh, 1, uuid)) { applied.push(uuid); continue; }
      var acc = ['cash', 'bkash', 'nagad', 'bank'].indexOf(p.account_type) !== -1 ? p.account_type : 'cash';
      var chkType = String(p.type || 'installment');
      var mcLimit = Math.max(0, Number((loadSomitySettings_(ss) || {}).maker_checker_limit || 0));
      if (!p._mc_approved && perm.role !== 'owner' && mcLimit > 0 && amt >= mcLimit && ['office_expense', 'withdraw', 'welfare_out'].indexOf(chkType) !== -1) {
        queueMakerCheckerRecord_(ss, somityId, ctx.name, user, 'ledger_add', amt, acc, p);
        applied.push(uuid);
        continue;
      }
      var txId = 'TX_' + now + '_' + i;
      appendPlainTextRow_(lSh, [
        txId, uuid, String(p.member_id || ''), String(p.type || 'installment'),
        amt, acc, normalizePeriod_(p.period || ''), p.is_advance ? 'yes' : 'no',
        String(p.note || '').slice(0, 200), String(p.collected_by || user.name),
        'no', user.user_id, now, now
      ], [6]);
      var txTypeStr = String(p.type || 'installment');
      var targetBankId = String(p.bank_id || '').trim();
      if (acc === 'bank' && targetBankId) {
        try {
          ensureFinanceGovTabs_(ss);
          var isOutBank = ['withdraw', 'office_expense', 'loan_disburse', 'loan_taken_repay', 'invest_loss', 'asset_invest'].indexOf(txTypeStr) !== -1;
          var btxSh = ss.getSheetByName('Bank_Txns');
          if (btxSh) {
            btxSh.appendRow([
              'BTX_' + now + '_' + i, targetBankId, '', isOutBank ? 'direct_withdraw' : 'direct_deposit',
              amt, Utilities.formatDate(new Date(now), 'Asia/Dhaka', 'yyyy-MM-dd'),
              (String(p.note || '') || txTypeStr).slice(0, 160), txId, user.name, now
            ]);
          }
        } catch (eBk) {}
      }
      try { appendTxToMemberSheet_(ss, String(p.member_id || ''), { tx_id: txId, type: txTypeStr, amount: amt, account_type: acc, period: normalizePeriod_(p.period || ''), note: String(p.note || ''), created_at: now }); } catch (e) {}
      ledgerTouched = true;
      applied.push(uuid);

    } else if (kind === 'ledger_void') {
      if (!myPerms.can_void_ledger) continue;
      var lSh2 = ss.getSheetByName('Ledger');
      var found = findRowByCol_(lSh2, 0, p.tx_id);
      if (found && String(found.values[10]) !== 'yes' && !isPeriodLocked_(ss, found.values[6])) {
        lSh2.getRange(found.rowIndex, 11).setValue('yes');
        lSh2.getRange(found.rowIndex, 14).setValue(now);
        try {
          var btxShV = ss.getSheetByName('Bank_Txns');
          if (btxShV) {
            var btxMatch = findRowByCol_(btxShV, 7, p.tx_id);
            if (btxMatch) {
              var revType = String(btxMatch.values[3]) === 'direct_deposit' ? 'direct_withdraw' : 'direct_deposit';
              btxShV.appendRow([
                'BTX_REV_' + now + '_' + i, String(btxMatch.values[1]), '', revType,
                Number(btxMatch.values[4] || 0), Utilities.formatDate(new Date(now), 'Asia/Dhaka', 'yyyy-MM-dd'),
                'বাতিল (Void): ' + String(p.tx_id), 'REV_' + p.tx_id, user.name, now
              ]);
            }
          }
        } catch (eBv) {}
        appendAudit_(ss, user, 'LEDGER_VOID', p.tx_id, { reason: p.reason || '', amount: found.values[4] });
        markHumanSheetsDirty_(somityId);
        ledgerTouched = true;
      }
      applied.push(uuid);

    } else if (kind === 'loan_create') {
      if (!myPerms.can_manage_loans) continue;
      var lnSh = ss.getSheetByName('Loans');
      if (uuid && findRowByCol_(lnSh, 1, uuid)) { applied.push(uuid); continue; }
      lnSh.appendRow([
        'LN_' + now + '_' + i, uuid, String(p.member_id || ''), Number(p.principal || 0),
        Number(p.profit_rate || 0), Math.max(1, Number(p.emi_count || 12)), 0, 'active',
        Math.max(1, Math.min(28, Number(p.due_day || 10))), now, now
      ]);
      appendAudit_(ss, user, 'LOAN_CREATE', String(p.member_id || ''), { principal: Number(p.principal || 0) });
      applied.push(uuid);

    } else if (kind === 'loan_repay') {
      if (!myPerms.can_collect) continue;
      var lnSh2 = ss.getSheetByName('Loans');
      var lRow = findRowByCol_(lnSh2, 0, p.loan_id);
      if (lRow) {
        var newPaid = Number(lRow.values[6] || 0) + Number(p.amount || 0);
        var totalDue = Number(lRow.values[3] || 0) * (1 + Number(lRow.values[4] || 0) / 100);
        var st = newPaid >= totalDue ? 'closed' : 'active';
        lnSh2.getRange(lRow.rowIndex, 7, 1, 2).setValues([[newPaid, st]]);
        lnSh2.getRange(lRow.rowIndex, 11).setValue(now);
      }
      applied.push(uuid);

    } else if (kind === 'dividend_distribute') {
      if (['owner', 'admin'].indexOf(perm.role) === -1) continue;
      var perShare = Number(p.per_share_amount || 0);
      var defMode = String(p.mode || 'ledger'); // 'reinvest' | 'cash' | 'ledger'
      var memModes = (p.member_modes && typeof p.member_modes === 'object') ? p.member_modes : {};
      var divAcc = ['cash', 'bkash', 'nagad', 'bank'].indexOf(String(p.account_type || 'cash')) !== -1 ? String(p.account_type || 'cash') : 'cash';
      if (perShare > 0) {
        var mRows = ss.getSheetByName('Members').getDataRange().getValues();
        var lSh3 = ss.getSheetByName('Ledger');
        var batchRows = [];
        var cashPaidCount = 0, reinvestCount = 0;
        for (var mIdx = 1; mIdx < mRows.length; mIdx++) {
          if (String(mRows[mIdx][7]) !== 'active') continue;
          var mIdStr = String(mRows[mIdx][0]);
          var rawSh = mRows[mIdx][5];
          if (rawSh !== '' && rawSh !== null && rawSh !== undefined && Number(rawSh) === 0) continue;
          var shCnt = Math.max(0.0001, Number(rawSh || 1));
          var mMode = String(memModes[mIdStr] || defMode);
          var txTypeDiv = mMode === 'reinvest' ? 'dividend_reinvest' : (mMode === 'cash' ? 'dividend_cash' : 'dividend');
          var noteDiv = mMode === 'reinvest'
            ? ('লভ্যাংশ → মূলধনে যোগ (' + shCnt + ' শেয়ার)')
            : (mMode === 'cash' ? ('লভ্যাংশ নগদ উত্তোলন (' + shCnt + ' শেয়ার)') : ('বার্ষিক শেয়ার লভ্যাংশ (' + shCnt + ' শেয়ার)'));
          if (mMode === 'cash') cashPaidCount++;
          if (mMode === 'reinvest') reinvestCount++;
          batchRows.push([
            'DIV_' + now + '_' + mIdx, uuid + '_' + mIdx, mIdStr, txTypeDiv,
            Math.round(perShare * shCnt), divAcc, normalizePeriod_(p.period || ''), 'no',
            noteDiv, user.name, 'no', user.user_id, now, now
          ]);
        }
        if (batchRows.length) {
          lSh3.getRange(lSh3.getLastRow() + 1, 1, batchRows.length, batchRows[0].length).setValues(batchRows);
          if (cashPaidCount > 0) ledgerTouched = true;
          appendAudit_(ss, user, 'DIVIDEND_DISTRIBUTE', String(p.period || ''), { per_share: perShare, members: batchRows.length, reinvest: reinvestCount, cash: cashPaidCount });
        }
      }
      applied.push(uuid);

    } else if (kind === 'scheme_upsert') {
      if (!myPerms.can_collect) continue;
      var scSh = ss.getSheetByName('Schemes_And_Tan');
      scSh.appendRow([
        String(p.item_id || ('SC_' + now + '_' + i)), String(p.kind || 'dps'), String(p.title || ''),
        String(p.member_id || ''), Number(p.amount || 0), JSON.stringify(p.meta || {}),
        String(p.status || 'active'), now, now
      ]);
      applied.push(uuid);

    } else if (kind === 'chat_send') {
      var ch = String(p.channel || 'general');
      if (ch === 'announcements' && !myPerms.can_post_notice) continue;
      if (ch === 'admin_room' && ['owner', 'admin', 'cashier', 'auditor'].indexOf(perm.role) === -1 && !myPerms.can_view_audit) continue;

      // Strict DM Spoofing & Self-DM Server Guard
      var dmTargetUid = '';
      if (ch.indexOf('dm::') === 0 || ch.indexOf('dm_') === 0) {
        var dmParts = ch.indexOf('dm::') === 0 ? ch.split('::') : [];
        if (dmParts.length !== 3 || !dmParts[1] || !dmParts[2]) { applied.push(uuid); continue; }
        if (dmParts[1] === dmParts[2]) { applied.push(uuid); continue; } // Block self-DM!
        if (dmParts[1] !== user.user_id && dmParts[2] !== user.user_id) { applied.push(uuid); continue; } // Block spoofing!
        dmTargetUid = dmParts[1] === user.user_id ? dmParts[2] : dmParts[1];
        if (p.dm_to_id && String(p.dm_to_id) === user.user_id) { applied.push(uuid); continue; }
      }

      var cSh = ss.getSheetByName('Chat_Messages');
      if (cSh.getLastColumn() < 12 || String(cSh.getRange(1, 12).getValue()) !== 'meta_json') {
        cSh.getRange(1, 12).setValue('meta_json');
      }
      if (uuid && findRowByCol_(cSh, 1, uuid)) { applied.push(uuid); continue; }
      var cMeta = {};
      if (p.media_type && p.media_url) {
        cMeta.media_type = String(p.media_type);
        cMeta.media_url = String(p.media_url).slice(0, 44000);
      }
      if (dmTargetUid) {
        cMeta.dm_to_id = dmTargetUid;
        cMeta.dm_to_name = String(p.dm_to_name || '');
      }
      if (p.encrypted) cMeta.encrypted = true;
      cMeta.reactions = {};
      cSh.appendRow([
        'MSG_' + now + '_' + i, uuid, ch, user.user_id, user.name,
        String(p.text || '').slice(0, 2400), String(p.reply_to || ''),
        p.poll ? JSON.stringify(p.poll) : '', p.is_pinned ? 'yes' : 'no', now, now, JSON.stringify(cMeta)
      ]);
      var pChType = dmTargetUid ? 'dm' : (ch === 'admin_room' ? 'admin_room' : (ch === 'announcements' ? 'notice' : 'chat'));
      updatePingCache_(somityId, pChType === 'notice' ? 'notice' : 'chat', user.name, '', user.user_id, pChType, dmTargetUid);
      applied.push(uuid);

    } else if (kind === 'chat_react') {
      var cShR = ss.getSheetByName('Chat_Messages');
      if (cShR.getLastColumn() < 12 || String(cShR.getRange(1, 12).getValue()) !== 'meta_json') {
        cShR.getRange(1, 12).setValue('meta_json');
      }
      var rRow = findRowByCol_(cShR, 0, p.msg_id);
      if (rRow) {
        var rMeta = {};
        try { rMeta = JSON.parse(String(rRow.values[11] || '{}')); } catch (e) {}
        rMeta.reactions = rMeta.reactions || {};
        var emo = String(p.emoji || '👍').slice(0, 8);
        var arr = Array.isArray(rMeta.reactions[emo]) ? rMeta.reactions[emo] : [];
        var eIdx = arr.indexOf(user.user_id);
        if (eIdx === -1) arr.push(user.user_id);
        else arr.splice(eIdx, 1);
        if (arr.length) rMeta.reactions[emo] = arr;
        else delete rMeta.reactions[emo];
        cShR.getRange(rRow.rowIndex, 11, 1, 2).setValues([[now, JSON.stringify(rMeta)]]);
        updatePingCache_(somityId, 'chat', user.name, '', user.user_id, 'chat', '');
      }
      applied.push(uuid);

    } else if (kind === 'chat_pin') {
      if (['owner', 'admin'].indexOf(perm.role) === -1) continue;
      var cShPin = ss.getSheetByName('Chat_Messages');
      var pinRow = findRowByCol_(cShPin, 0, p.msg_id);
      if (pinRow) {
        cShPin.getRange(pinRow.rowIndex, 9).setValue(p.is_pinned ? 'yes' : 'no');
        cShPin.getRange(pinRow.rowIndex, 11).setValue(now);
      }
      applied.push(uuid);

    } else if (kind === 'chat_unsend') {
      var cShU = ss.getSheetByName('Chat_Messages');
      if (cShU.getLastColumn() < 12 || String(cShU.getRange(1, 12).getValue()) !== 'meta_json') {
        cShU.getRange(1, 12).setValue('meta_json');
      }
      var uRow = findRowByCol_(cShU, 0, p.msg_id);
      if (uRow) {
        var uCh = String(uRow.values[2] || 'general');
        var isDmMsg = uCh.indexOf('dm::') === 0 || uCh.indexOf('dm_') === 0;
        var isOwnerOrAdmin = ['owner', 'admin'].indexOf(perm.role) !== -1;
        var isSender = String(uRow.values[3]) === user.user_id;
        if (isSender || (!isDmMsg && isOwnerOrAdmin)) {
          var uMeta = safeJson_(uRow.values[11], {});
          delete uMeta.media_type;
          delete uMeta.media_url;
          uMeta.deleted_for_all = true;
          uMeta.deleted_by = user.name;
          uMeta.deleted_at = now;
          cShU.getRange(uRow.rowIndex, 6).setValue('');
          cShU.getRange(uRow.rowIndex, 8).setValue('');
          cShU.getRange(uRow.rowIndex, 9).setValue('no');
          cShU.getRange(uRow.rowIndex, 11, 1, 2).setValues([[now, JSON.stringify(uMeta)]]);
        }
      }
      applied.push(uuid);

    } else if (kind === 'chat_edit') {
      var cShE = ss.getSheetByName('Chat_Messages');
      if (cShE.getLastColumn() < 12 || String(cShE.getRange(1, 12).getValue()) !== 'meta_json') {
        cShE.getRange(1, 12).setValue('meta_json');
      }
      var eRow = findRowByCol_(cShE, 0, p.msg_id);
      if (eRow && String(eRow.values[3]) === user.user_id) {
        var createdTs = Number(eRow.values[9] || 0);
        var eMeta = safeJson_(eRow.values[11], {});
        var nextText = String(p.text || '').trim().slice(0, 2400);
        if (!eMeta.deleted_for_all && nextText && (now - createdTs) <= 900000) {
          eMeta.edited_at = now;
          if (p.encrypted !== undefined) eMeta.encrypted = !!p.encrypted;
          cShE.getRange(eRow.rowIndex, 6).setValue(nextText);
          cShE.getRange(eRow.rowIndex, 11, 1, 2).setValues([[now, JSON.stringify(eMeta)]]);
        }
      }
      applied.push(uuid);

    } else if (kind === 'poll_vote') {
      var cSh2 = ss.getSheetByName('Chat_Messages');
      var mRow = findRowByCol_(cSh2, 0, p.msg_id);
      if (mRow && mRow.values[7]) {
        var poll = JSON.parse(String(mRow.values[7]));
        poll.votes = poll.votes || {};
        poll.votes[user.user_id] = Number(p.option_index || 0);
        cSh2.getRange(mRow.rowIndex, 8).setValue(JSON.stringify(poll));
        cSh2.getRange(mRow.rowIndex, 11).setValue(now);
      }
      applied.push(uuid);
    }
  }

  if (ledgerTouched) {
    recalcAccountsSummary_(ss);
  }
  return { ok: true, applied_uuids: applied, server_ts: Date.now() };
}

/* ==================== AUTO DOUBLE-ENTRY WALLET RECONCILIATION ==================== */
function recalcAccountsSummary_(ss) {
  var wallets = { cash: 0, bkash: 0, nagad: 0, bank: 0 };
  var rows = ss.getSheetByName('Ledger').getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][10]) === 'yes') continue; // skip voided
    var t = String(rows[i][3]);
    var amt = Number(rows[i][4] || 0);
    var acc = wallets.hasOwnProperty(String(rows[i][5])) ? String(rows[i][5]) : 'cash';

    if (['installment', 'deposit', 'onetime_capital', 'fine', 'office_income', 'loan_repay', 'loan_taken', 'transfer_in', 'asset_return', 'invest_profit', 'welfare_in'].indexOf(t) !== -1) {
      wallets[acc] += amt;
    } else if (['withdraw', 'office_expense', 'loan_disburse', 'loan_taken_repay', 'transfer_out', 'asset_invest', 'invest_loss', 'welfare_out', 'dividend_cash'].indexOf(t) !== -1) {
      wallets[acc] -= amt;
    }
  }
  var now = Date.now();
  var outRows = [
    ['account_type', 'balance', 'updated_at'],
    ['cash', wallets.cash, now],
    ['bkash', wallets.bkash, now],
    ['nagad', wallets.nagad, now],
    ['bank', wallets.bank, now]
  ];
  var accSh = ss.getSheetByName('Accounts_Summary');
  accSh.clearContents();
  accSh.getRange(1, 1, outRows.length, 3).setValues(outRows);
}

function sheetToObjects_(sheet, sinceTs, tsColName) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  var data = sheet.getDataRange().getValues();
  var headers = data[0].map(function(h) { return String(h); });
  var tsIdx = tsColName ? headers.indexOf(tsColName) : -1;
  var out = [];
  for (var i = 1; i < data.length; i++) {
    if (sinceTs > 0 && tsIdx !== -1 && Number(data[i][tsIdx] || 0) <= sinceTs) continue;
    var obj = {};
    for (var c = 0; c < headers.length; c++) {
      var hName = headers[c];
      var cellVal = data[i][c];
      if (hName === 'period') obj[hName] = normalizePeriod_(cellVal);
      else if (hName === 'member_no') obj[hName] = padMemberNo_(cellVal);
      else if (hName === 'phone') obj[hName] = normalizePhone_(cellVal);
      else obj[hName] = cellVal;
    }
    out.push(obj);
  }
  return out;
}
