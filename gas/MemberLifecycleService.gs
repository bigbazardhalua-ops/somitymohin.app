/**
 * MemberLifecycleService.gs - Somity Quota Approvals, Consent Member Invites & Safe Mobile Number Migration
 * Split cleanly from TenantManager.gs in v2.1.2 for modular readability (zero duplicated functions).
 */

/* ==================== SOMITY CREATION QUOTA & APP-ADMIN APPROVAL (v2.0.2) ==================== */

function ensureQuotaReqSheet_(master) {
  var sh = master.getSheetByName('Somity_Quota_Requests');
  if (!sh) {
    sh = master.insertSheet('Somity_Quota_Requests');
    sh.appendRow([
      'req_id', 'user_id', 'phone', 'name', 'owned_count', 'reason',
      'status', 'admin_note', 'reviewed_by', 'created_at', 'updated_at'
    ]);
    sh.setFrozenRows(1);
  }
  return sh;
}

function computeUserSomityQuota_(master, user) {
  var uid = String((user && user.user_id) || '');
  var isSuper = isAppAdmin_(user);
  var sRows = master.getSheetByName('Somities').getDataRange().getValues();
  var owned = 0;
  for (var i = 1; i < sRows.length; i++) {
    if (String(sRows[i][6]) === uid) owned++;
  }

  var qSh = ensureQuotaReqSheet_(master);
  var qRows = qSh.getDataRange().getValues();
  var approvedSlots = 0;
  var pendingReq = null;
  var lastRejected = null;
  for (var j = 1; j < qRows.length; j++) {
    if (String(qRows[j][1]) !== uid) continue;
    var st = String(qRows[j][6] || '');
    var obj = {
      req_id: String(qRows[j][0]),
      reason: String(qRows[j][5] || ''),
      status: st,
      admin_note: String(qRows[j][7] || ''),
      reviewed_by: String(qRows[j][8] || ''),
      created_at: Number(qRows[j][9] || 0),
      updated_at: Number(qRows[j][10] || 0)
    };
    if (st === 'approved') approvedSlots++;
    else if (st === 'pending') pendingReq = obj;
    else if (st === 'rejected') lastRejected = obj;
  }

  var allowed = isSuper ? 9999 : (1 + approvedSlots);
  var remaining = Math.max(0, allowed - owned);
  return {
    owned: owned,
    allowed: allowed,
    remaining: remaining,
    can_create: isSuper || owned < allowed,
    pending_request: pendingReq,
    last_rejected: pendingReq ? null : lastRejected
  };
}

function listAllQuotaRequests_(master) {
  var qSh = ensureQuotaReqSheet_(master);
  var rows = qSh.getDataRange().getValues();
  var out = [];
  for (var i = rows.length - 1; i >= 1; i--) {
    out.push({
      req_id: String(rows[i][0]),
      user_id: String(rows[i][1]),
      phone: normalizePhone_(rows[i][2]),
      name: String(rows[i][3] || ''),
      owned_count: Number(rows[i][4] || 0),
      reason: String(rows[i][5] || ''),
      status: String(rows[i][6] || 'pending'),
      admin_note: String(rows[i][7] || ''),
      reviewed_by: String(rows[i][8] || ''),
      created_at: Number(rows[i][9] || 0),
      updated_at: Number(rows[i][10] || 0)
    });
  }
  return out;
}

function handleSomityQuotaRequest_(user, body) {
  var master = getMasterSS_();
  var quota = computeUserSomityQuota_(master, user);
  if (quota.can_create) {
    return { ok: false, error: 'আপনার ইতিমধ্যেই নতুন সমিতি খোলার অনুমতি চালু আছে। সরাসরি নতুন সমিতি খুলতে পারবেন।', somity_quota: quota };
  }
  if (quota.pending_request) {
    return { ok: false, error: 'আপনার একটি আবেদন ইতিমধ্যেই অ্যাপ অ্যাডমিনের অনুমোদনের অপেক্ষায় আছে।', somity_quota: quota };
  }
  var reason = String(body.reason || '').trim().slice(0, 240);
  if (reason.length < 4) {
    return { ok: false, error: 'নতুন সমিতি খোলার কারণ সংক্ষেপে লিখুন (কমপক্ষে ৪ অক্ষর)' };
  }

  var qSh = ensureQuotaReqSheet_(master);
  var reqId = 'QTA_' + Date.now();
  var now = Date.now();
  appendPlainTextRow_(qSh, [
    reqId, user.user_id, user.phone, user.name, quota.owned, reason,
    'pending', '', '', now, now
  ], [2]);
  clearAdminOverviewCache_();
  pushAdminPingEvent_('app_admin', reqId, 'quota_req', user.user_id, '', user.name);

  return {
    ok: true,
    req_id: reqId,
    status: 'pending',
    somity_quota: computeUserSomityQuota_(master, user),
    message: 'নতুন সমিতি খোলার আবেদন অ্যাপ অ্যাডমিনের কাছে পাঠানো হয়েছে ✓'
  };
}

function handleAdminQuotaReview_(user, body) {
  var gate = requireAppAdmin_(user);
  if (!gate.ok) return gate;

  var reqId = String(body.req_id || '');
  var decision = String(body.decision || 'approve');
  var adminNote = String(body.admin_note || '').trim().slice(0, 240);

  var master = getMasterSS_();
  var qSh = ensureQuotaReqSheet_(master);
  var rowObj = findRowByCol_(qSh, 0, reqId);
  if (!rowObj) return { ok: false, error: 'আবেদন পাওয়া যায়নি' };

  var r = rowObj.values;
  if (String(r[6]) !== 'pending') {
    return { ok: false, error: 'এই আবেদনটি ইতিমধ্যেই প্রসেস করা হয়েছে (' + r[6] + ')' };
  }

  var now = Date.now();
  if (decision === 'reject') {
    qSh.getRange(rowObj.rowIndex, 7, 1, 5).setValues([['rejected', adminNote || 'অ্যাপ অ্যাডমিন বাতিল করেছেন — প্রয়োজনে পুনরায় আবেদন করুন', user.name, r[9], now]]);
    clearAdminOverviewCache_();
    return { ok: true, status: 'rejected', message: 'সমিতি খোলার আবেদন বাতিল করা হয়েছে (ইউজার প্রয়োজনে আবার আবেদন করতে পারবেন)।' };
  }

  qSh.getRange(rowObj.rowIndex, 7, 1, 5).setValues([['approved', adminNote || '+১ নতুন সমিতি খোলার অনুমতি দেওয়া হলো', user.name, r[9], now]]);
  clearAdminOverviewCache_();
  return { ok: true, status: 'approved', message: String(r[3] || 'ইউজার') + '-এর জন্য +১ নতুন সমিতি খোলার ট্যাব ওপেন করা হয়েছে ✓' };
}

/* ==================== CONSENT MEMBER INVITES FOR EXISTING USERS (v2.0.6) ==================== */

function ensureMemberInvitesSheet_(master) {
  var sh = master.getSheetByName('Member_Invites');
  if (!sh) {
    sh = master.insertSheet('Member_Invites');
    sh.appendRow([
      'invite_id', 'somity_id', 'somity_name', 'target_user_id', 'target_phone', 'target_name',
      'role', 'shares', 'area', 'invited_by_id', 'invited_by_name', 'config_json',
      'status', 'created_at', 'updated_at'
    ]);
    sh.setFrozenRows(1);
  }
  return sh;
}

function listUserPendingInvites_(master, userId) {
  var uid = String(userId || '');
  if (!uid) return [];
  var sh = ensureMemberInvitesSheet_(master);
  var rows = sh.getDataRange().getValues();
  var out = [];
  for (var i = rows.length - 1; i >= 1; i--) {
    if (String(rows[i][3]) === uid && String(rows[i][12]) === 'pending') {
      out.push({
        invite_id: String(rows[i][0]),
        somity_id: String(rows[i][1]),
        somity_name: String(rows[i][2] || 'সমিতি'),
        role: String(rows[i][6] || 'member'),
        shares: Number(rows[i][7] || 1),
        area: String(rows[i][8] || 'সাধারণ'),
        invited_by_name: String(rows[i][10] || 'অ্যাডমিন'),
        created_at: Number(rows[i][13] || 0)
      });
    }
  }
  return out;
}

function handleRespondMemberInvite_(user, body) {
  var inviteId = String(body.invite_id || '').trim();
  var decision = String(body.decision || '').trim();
  if (!inviteId || (decision !== 'accept' && decision !== 'decline')) {
    return { ok: false, error: 'সঠিক সিদ্ধান্ত (অনুমোদন বা বাতিল) নির্বাচন করুন' };
  }

  var master = getMasterSS_();
  var invSh = ensureMemberInvitesSheet_(master);
  var rObj = findRowByCol_(invSh, 0, inviteId);
  if (!rObj) return { ok: false, error: 'আমন্ত্রণ পাওয়া যায়নি' };

  var r = rObj.values;
  if (String(r[3]) !== user.user_id) {
    return { ok: false, error: 'এই আমন্ত্রণটি আপনার অ্যাকাউন্টের জন্য নয়' };
  }
  if (String(r[12]) !== 'pending') {
    return { ok: false, error: 'এই আমন্ত্রণটি ইতিমধ্যেই প্রসেস করা হয়েছে' };
  }

  var now = Date.now();
  if (decision === 'decline') {
    invSh.getRange(rObj.rowIndex, 13, 1, 3).setValues([['declined', r[13], now]]);
    return {
      ok: true,
      status: 'declined',
      pending_invites: listUserPendingInvites_(master, user.user_id),
      somities: listUserSomities_(master, user.user_id),
      message: 'সমিতিতে যোগদানের আমন্ত্রণ বাতিল করা হয়েছে।'
    };
  }

  var somityId = String(r[1]);
  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতিটি আর সক্রিয় নেই' };

  var limChkInv = checkSomityMemberLimit_(master, somityId);
  if (!limChkInv.ok) return limChkInv;
  var mSh = ctx.ss.getSheetByName('Members');
  var already = findRowByCol_(mSh, 1, user.user_id) || findRowByCol_(mSh, 2, user.phone);
  if (!already) {
    var nextNo = String(mSh.getLastRow()).padStart(3, '0');
    var memId = 'M_' + nextNo;
    var role = String(r[6] || 'member');
    var shares = Math.max(0, Number(r[7] === '' ? 1 : r[7]));
    var area = String(r[8] || 'সাধারণ');
    var cfgJson = String(r[11] || '{}');
    ensureMemberExtraCols_(mSh);
    appendPlainTextRow_(mSh, [
      memId, user.user_id, user.phone, user.name, nextNo, shares, role, 'active',
      area, '{}', '', now, now, '{}', '{}', cfgJson
    ], [2, 4]);
    appendPlainTextRow_(master.getSheetByName('Memberships'), [
      'MAP_' + now, user.phone, user.user_id, somityId, role, 'active', now
    ], [1]);
    markHumanSheetsDirty_(somityId);
    appendAudit_(ctx.ss, user, 'MEMBER_INVITE_ACCEPTED', memId, { invite_id: inviteId, role: role });
    updatePingCache_(somityId, 'notice', user.name, '', user.user_id, 'notice', '');
  }

  invSh.getRange(rObj.rowIndex, 13, 1, 3).setValues([['accepted', r[13], now]]);
  return {
    ok: true,
    status: 'accepted',
    somity_id: somityId,
    somity_name: ctx.name,
    pending_invites: listUserPendingInvites_(master, user.user_id),
    somities: listUserSomities_(master, user.user_id),
    message: '"' + ctx.name + '"-এ সফলভাবে যুক্ত হয়েছেন ✓'
  };
}

/* ==================== SAFE MOBILE NUMBER MIGRATION (v2.0.8) ==================== */

function ensurePhoneChangeReqSheet_(master) {
  var sh = master.getSheetByName('Phone_Change_Requests');
  if (!sh) {
    sh = master.insertSheet('Phone_Change_Requests');
    sh.appendRow([
      'req_id', 'user_id', 'user_name', 'old_phone', 'new_phone', 'reason',
      'status', 'admin_note', 'reviewed_by', 'created_at', 'updated_at'
    ]);
    sh.setFrozenRows(1);
  }
  return sh;
}

function listAllPhoneChangeRequests_(master) {
  var sh = ensurePhoneChangeReqSheet_(master);
  var rows = sh.getDataRange().getValues();
  var out = [];
  for (var i = rows.length - 1; i >= 1; i--) {
    out.push({
      req_id: String(rows[i][0] || ''),
      user_id: String(rows[i][1] || ''),
      user_name: String(rows[i][2] || ''),
      old_phone: normalizePhone_(rows[i][3]),
      new_phone: normalizePhone_(rows[i][4]),
      reason: String(rows[i][5] || ''),
      status: String(rows[i][6] || 'pending'),
      admin_note: String(rows[i][7] || ''),
      reviewed_by: String(rows[i][8] || ''),
      created_at: Number(rows[i][9] || 0),
      updated_at: Number(rows[i][10] || 0)
    });
  }
  return out;
}

function getUserPhoneChangeStatus_(master, userId) {
  var uid = String(userId || '');
  if (!uid) return null;
  var all = listAllPhoneChangeRequests_(master);
  for (var i = 0; i < all.length; i++) {
    if (all[i].user_id === uid) return all[i];
  }
  return null;
}

function handlePhoneChangeRequest_(user, body) {
  var curPin = String(body.current_pin || '').trim();
  var newPhone = normalizePhone_(body.new_phone);
  var reason = String(body.reason || '').trim().slice(0, 220);

  if (!curPin || curPin.length < 4) return { ok: false, error: 'যাচাইয়ের জন্য আপনার বর্তমান PIN দিন' };
  if (!newPhone || newPhone.length < 10) return { ok: false, error: 'সঠিক নতুন মোবাইল নম্বর দিন (১১ ডিজিট)' };
  if (newPhone === normalizePhone_(user.phone)) return { ok: false, error: 'নতুন নম্বরটি বর্তমান নম্বরের চেয়ে আলাদা হতে হবে' };
  if (reason.length < 3) return { ok: false, error: 'নম্বর পরিবর্তনের সংক্ষিপ্ত কারণ লিখুন' };

  var master = getMasterSS_();
  var usersSh = master.getSheetByName('Users');
  var uRow = findRowByCol_(usersSh, 0, user.user_id);
  if (!uRow) return { ok: false, error: 'ইউজার পাওয়া যায়নি' };
  var r = uRow.values;
  if (sha256Hex_(curPin + ':' + r[4] + ':' + getPepper_()) !== String(r[3])) {
    return { ok: false, error: 'বর্তমান PIN সঠিক নয়' };
  }
  if (findRowByCol_(usersSh, 1, newPhone)) {
    return { ok: false, error: 'এই নতুন নম্বরে ইতিমধ্যেই অন্য একটি অ্যাকাউন্ট নিবন্ধিত আছে' };
  }

  var pSh = ensurePhoneChangeReqSheet_(master);
  var existing = pSh.getDataRange().getValues();
  for (var i = 1; i < existing.length; i++) {
    if (String(existing[i][1]) === user.user_id && String(existing[i][6]) === 'pending') {
      return { ok: false, error: 'আপনার একটি নম্বর পরিবর্তনের আবেদন ইতিমধ্যেই পেন্ডিং আছে।' };
    }
  }

  var reqId = 'PHM_' + Date.now();
  var now = Date.now();
  appendPlainTextRow_(pSh, [
    reqId, user.user_id, user.name, normalizePhone_(user.phone), newPhone, reason,
    'pending', '', '', now, now
  ], [3, 4]);

  clearAdminOverviewCache_();
  pushAdminPingEvent_('app_admin', reqId, 'phone_change_req', user.user_id, '', user.name);
  return {
    ok: true,
    req_id: reqId,
    status: 'pending',
    phone_change_status: getUserPhoneChangeStatus_(master, user.user_id),
    message: 'মোবাইল নম্বর পরিবর্তনের আবেদন অ্যাপ অ্যাডমিনের কাছে পাঠানো হয়েছে ✓'
  };
}

function handleAdminPhoneChangeReview_(user, body) {
  var gate = requireAppAdmin_(user);
  if (!gate.ok) return gate;

  var reqId = String(body.req_id || '').trim();
  var decision = String(body.decision || 'approve');
  var adminNote = String(body.admin_note || '').trim().slice(0, 220);

  var master = getMasterSS_();
  var pSh = ensurePhoneChangeReqSheet_(master);
  var rObj = findRowByCol_(pSh, 0, reqId);
  if (!rObj) return { ok: false, error: 'আবেদন পাওয়া যায়নি' };

  var r = rObj.values;
  if (String(r[6]) !== 'pending') return { ok: false, error: 'আবেদনটি ইতিমধ্যেই প্রসেস করা হয়েছে' };

  var now = Date.now();
  if (decision === 'reject') {
    pSh.getRange(rObj.rowIndex, 7, 1, 5).setValues([['rejected', adminNote || 'অ্যাপ অ্যাডমিন বাতিল করেছেন', user.name, r[9], now]]);
    clearAdminOverviewCache_();
    return { ok: true, status: 'rejected', message: 'নম্বর পরিবর্তনের আবেদন বাতিল করা হয়েছে।' };
  }

  var targetUid = String(r[1]);
  var oldPhone = normalizePhone_(r[3]);
  var newPhone = normalizePhone_(r[4]);
  var usersSh = master.getSheetByName('Users');
  var conflict = findRowByCol_(usersSh, 1, newPhone);
  if (conflict && String(conflict.values[0]) !== targetUid) {
    return { ok: false, error: 'নতুন নম্বরটি ইতিমধ্যেই অন্য অ্যাকাউন্টে ব্যবহৃত হচ্ছে' };
  }
  var uRow = findRowByCol_(usersSh, 0, targetUid);
  if (!uRow) return { ok: false, error: 'মূল অ্যাকাউন্ট পাওয়া যায়নি' };

  // 1. Update Master Users phone (plain text) & invalidate active session token so user re-logs in cleanly with new number
  var phoneCell = usersSh.getRange(uRow.rowIndex, 2);
  phoneCell.setNumberFormat('@');
  phoneCell.setValue(newPhone);
  usersSh.getRange(uRow.rowIndex, 7, 1, 2).setValues([['', 0]]);

  // 2. Update Master Memberships & collect all somities where user is a member
  var memSh = master.getSheetByName('Memberships');
  var mRows = memSh.getDataRange().getValues();
  var somIds = [];
  for (var mi = 1; mi < mRows.length; mi++) {
    if (String(mRows[mi][2]) === targetUid) {
      var mc = memSh.getRange(mi + 1, 2);
      mc.setNumberFormat('@');
      mc.setValue(newPhone);
      var sid = String(mRows[mi][3] || '');
      if (sid && somIds.indexOf(sid) === -1) somIds.push(sid);
    }
  }

  // 3. Migrate phone inside EVERY Somity's Members sheet (preserving savings, ledger, loans, passbook 100%!)
  var migratedSomities = 0;
  somIds.forEach(function(sid) {
    try {
      var ctx = openSomityById_(sid);
      if (!ctx || !ctx.ss) return;
      var smSh = ctx.ss.getSheetByName('Members');
      var smRow = findRowByCol_(smSh, 1, targetUid) || findRowByCol_(smSh, 2, oldPhone);
      if (smRow) {
        var spc = smSh.getRange(smRow.rowIndex, 3);
        spc.setNumberFormat('@');
        spc.setValue(newPhone);
        smSh.getRange(smRow.rowIndex, 13).setValue(now);
        appendAudit_(ctx.ss, user, 'PHONE_MIGRATED', String(smRow.values[0]), { old_phone: oldPhone, new_phone: newPhone });
        migratedSomities++;
      }
    } catch (e) {}
  });

  // 4. Also migrate phone in pending Join_Requests, Member_Invites & Pin_Resets so no orphaned requests remain!
  try {
    var jrShM = master.getSheetByName('Join_Requests');
    if (jrShM && jrShM.getLastRow() >= 2) {
      var jrRowsM = jrShM.getDataRange().getValues();
      for (var ji = 1; ji < jrRowsM.length; ji++) {
        if (String(jrRowsM[ji][2]) === targetUid || normalizePhone_(jrRowsM[ji][3]) === oldPhone) {
          var jc = jrShM.getRange(ji + 1, 4); jc.setNumberFormat('@'); jc.setValue(newPhone);
        }
      }
    }
    var invShM = ensureMemberInvitesSheet_(master);
    if (invShM && invShM.getLastRow() >= 2) {
      var invRowsM = invShM.getDataRange().getValues();
      for (var ii2 = 1; ii2 < invRowsM.length; ii2++) {
        if (String(invRowsM[ii2][3]) === targetUid || normalizePhone_(invRowsM[ii2][4]) === oldPhone) {
          var ic = invShM.getRange(ii2 + 1, 5); ic.setNumberFormat('@'); ic.setValue(newPhone);
        }
      }
    }
    var prShM = master.getSheetByName('Pin_Resets');
    if (prShM && prShM.getLastRow() >= 2) {
      var prRowsM = prShM.getDataRange().getValues();
      for (var pi2 = 1; pi2 < prRowsM.length; pi2++) {
        if (normalizePhone_(prRowsM[pi2][1]) === oldPhone && String(prRowsM[pi2][6]) === 'no') {
          prShM.getRange(pi2 + 1, 7).setValue('yes');
        }
      }
    }
  } catch (e) {}

  pSh.getRange(rObj.rowIndex, 7, 1, 5).setValues([['approved', adminNote || ('সফলভাবে ' + migratedSomities + 'টি সমিতিতে মাইগ্রেট হয়েছে'), user.name, r[9], now]]);
  clearAdminOverviewCache_();
  return {
    ok: true,
    status: 'approved',
    migrated_somities: migratedSomities,
    message: String(r[2]) + '-এর নম্বর ' + newPhone + '-এ নিরাপদে মাইগ্রেট সম্পন্ন (' + migratedSomities + 'টি সমিতি) ✓'
  };
}
