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

  var settings = loadSomitySettings_(ss);

  var policies = sheetToObjects_(ss.getSheetByName('Policies'), 0);
  var acks = sheetToObjects_(ss.getSheetByName('Policy_Acks'), 0);
  var accountsSummary = sheetToObjects_(ss.getSheetByName('Accounts_Summary'), 0);
  var members = sheetToObjects_(ss.getSheetByName('Members'), since, 'updated_at');
  var ledger = sheetToObjects_(ss.getSheetByName('Ledger'), since, 'updated_at');
  var loans = sheetToObjects_(ss.getSheetByName('Loans'), since, 'updated_at');
  var schemes = sheetToObjects_(ss.getSheetByName('Schemes_And_Tan'), since, 'updated_at');
  var chat = sheetToObjects_(ss.getSheetByName('Chat_Messages'), since, 'updated_at');
  var audit = sheetToObjects_(ss.getSheetByName('Audit_Log'), since, 'created_at');

  // Filter admin_room messages for non-staff
  var isCommittee = ['owner', 'admin', 'cashier'].indexOf(perm.role) !== -1;
  if (!isCommittee) {
    chat = chat.filter(function(m) { return String(m.channel) !== 'admin_room'; });
  }

  var joinReqs = [];
  if (perm.role === 'owner' || perm.role === 'admin') {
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
    settings: settings,
    policies: policies,
    policy_acks: acks,
    accounts_summary: accountsSummary,
    members: members,
    ledger: ledger,
    loans: loans,
    schemes: schemes,
    chat: chat,
    audit: audit,
    join_requests: joinReqs,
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
  var applied = [];
  var ledgerTouched = false;

  for (var i = 0; i < ops.length; i++) {
    var op = ops[i] || {};
    var uuid = String(op.client_uuid || '');
    var kind = String(op.kind || '');
    var p = op.payload || {};
    var now = Date.now();

    if (kind === 'ledger_add') {
      if (['owner', 'admin', 'cashier', 'officer'].indexOf(perm.role) === -1) continue;
      var amt = Number(p.amount || 0);
      if (amt <= 0) { applied.push(uuid); continue; }
      var lSh = ss.getSheetByName('Ledger');
      if (uuid && findRowByCol_(lSh, 1, uuid)) { applied.push(uuid); continue; }
      var acc = ['cash', 'bkash', 'nagad', 'bank'].indexOf(p.account_type) !== -1 ? p.account_type : 'cash';
      var txId = 'TX_' + now + '_' + i;
      lSh.appendRow([
        txId, uuid, String(p.member_id || ''), String(p.type || 'installment'),
        amt, acc, String(p.period || ''), p.is_advance ? 'yes' : 'no',
        String(p.note || '').slice(0, 200), String(p.collected_by || user.name),
        'no', user.user_id, now, now
      ]);
      ledgerTouched = true;
      applied.push(uuid);

    } else if (kind === 'ledger_void') {
      if (['owner', 'admin'].indexOf(perm.role) === -1) continue;
      var lSh2 = ss.getSheetByName('Ledger');
      var found = findRowByCol_(lSh2, 0, p.tx_id);
      if (found && String(found.values[10]) !== 'yes') {
        lSh2.getRange(found.rowIndex, 11).setValue('yes');
        lSh2.getRange(found.rowIndex, 14).setValue(now);
        appendAudit_(ss, user, 'LEDGER_VOID', p.tx_id, { reason: p.reason || '', amount: found.values[4] });
        ledgerTouched = true;
      }
      applied.push(uuid);

    } else if (kind === 'loan_create') {
      if (['owner', 'admin', 'cashier'].indexOf(perm.role) === -1) continue;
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
      if (['owner', 'admin', 'cashier', 'officer'].indexOf(perm.role) === -1) continue;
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
      if (perShare > 0) {
        var mRows = ss.getSheetByName('Members').getDataRange().getValues();
        var lSh3 = ss.getSheetByName('Ledger');
        var batchRows = [];
        for (var mIdx = 1; mIdx < mRows.length; mIdx++) {
          if (String(mRows[mIdx][7]) !== 'active') continue;
          var shCnt = Math.max(1, Number(mRows[mIdx][5] || 1));
          batchRows.push([
            'DIV_' + now + '_' + mIdx, uuid + '_' + mIdx, String(mRows[mIdx][0]), 'dividend',
            perShare * shCnt, 'cash', String(p.period || ''), 'no',
            'বার্ষিক শেয়ার লভ্যাংশ (' + shCnt + ' শেয়ার)', user.name, 'no', user.user_id, now, now
          ]);
        }
        if (batchRows.length) {
          lSh3.getRange(lSh3.getLastRow() + 1, 1, batchRows.length, batchRows[0].length).setValues(batchRows);
          appendAudit_(ss, user, 'DIVIDEND_DISTRIBUTE', String(p.period || ''), { per_share: perShare, members: batchRows.length });
        }
      }
      applied.push(uuid);

    } else if (kind === 'scheme_upsert') {
      if (['owner', 'admin', 'cashier', 'officer'].indexOf(perm.role) === -1) continue;
      var scSh = ss.getSheetByName('Schemes_And_Tan');
      scSh.appendRow([
        String(p.item_id || ('SC_' + now + '_' + i)), String(p.kind || 'dps'), String(p.title || ''),
        String(p.member_id || ''), Number(p.amount || 0), JSON.stringify(p.meta || {}),
        String(p.status || 'active'), now, now
      ]);
      applied.push(uuid);

    } else if (kind === 'chat_send') {
      var ch = String(p.channel || 'general');
      if (ch === 'announcements' && ['owner', 'admin'].indexOf(perm.role) === -1) continue;
      if (ch === 'admin_room' && ['owner', 'admin', 'cashier'].indexOf(perm.role) === -1) continue;
      var cSh = ss.getSheetByName('Chat_Messages');
      if (uuid && findRowByCol_(cSh, 1, uuid)) { applied.push(uuid); continue; }
      cSh.appendRow([
        'MSG_' + now + '_' + i, uuid, ch, user.user_id, user.name,
        String(p.text || '').slice(0, 1200), String(p.reply_to || ''),
        p.poll ? JSON.stringify(p.poll) : '', p.is_pinned ? 'yes' : 'no', now, now
      ]);
      updatePingCache_(somityId, ch === 'announcements' ? 'notice' : 'chat', user.name, String(p.text || 'নতুন বার্তা'));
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

    if (t === 'installment' || t === 'deposit' || t === 'fine' || t === 'office_income' || t === 'loan_repay') {
      wallets[acc] += amt;
    } else if (t === 'withdraw' || t === 'office_expense' || t === 'loan_disburse') {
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
      obj[headers[c]] = data[i][c];
    }
    out.push(obj);
  }
  return out;
}
