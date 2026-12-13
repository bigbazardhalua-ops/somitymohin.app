/**
 * TenantManager.gs - Sharded Somity Provisioning, RBAC, Members, Shadow Auto-Link & Policy Engine
 */

function generateUniqueInviteCode_(master) {
  var sh = master.getSheetByName('Somities');
  for (var attempt = 0; attempt < 12; attempt++) {
    var code = 'FS-' + Math.floor(1000 + Math.random() * 9000);
    if (!findRowByCol_(sh, 2, code)) return code;
  }
  return 'FS-' + String(Date.now()).slice(-5);
}

function handleCreateSomity_(user, body) {
  var name = String(body.name || '').trim();
  if (name.length < 2) return { ok: false, error: 'সমিতির নাম কমপক্ষে ২ অক্ষরের হতে হবে' };

  var props = PropertiesService.getScriptProperties();
  var rootFolder = DriveApp.getFolderById(props.getProperty('FS_ROOT_FOLDER_ID'));
  var master = getMasterSS_();
  var gCfg = ensureGlobalAppConfig_(master);
  if (!isAppAdmin_(user) && gCfg.feature_flags && gCfg.feature_flags.allow_somity_create === false) {
    return { ok: false, error: 'নতুন সমিতি তৈরি সাময়িকভাবে বন্ধ রাখা হয়েছে। অ্যাপ অ্যাডমিনের সাথে যোগাযোগ করুন।' };
  }
  var quota = computeUserSomityQuota_(master, user);
  if (!quota.can_create) {
    return {
      ok: false,
      code: 'QUOTA_LIMIT',
      somity_quota: quota,
      error: 'আপনি ইতিমধ্যেই আপনার অনুমোদিত সীমা (' + quota.allowed + 'টি সমিতি) পূর্ণ করেছেন। নতুন সমিতি খুলতে অ্যাপ অ্যাডমিনের অনুমতি নিন।'
    };
  }
  var somityId = 'SM_' + Utilities.getUuid().slice(0, 8).toUpperCase();
  var inviteCode = generateUniqueInviteCode_(master);

  var somFolder = rootFolder.createFolder(somityId + '_' + name.slice(0, 24));
  var ss = SpreadsheetApp.create('SomityDB_' + somityId);
  var ssFile = DriveApp.getFileById(ss.getId());
  try { ssFile.moveTo(somFolder); } catch (e) { somFolder.addFile(ssFile); try { DriveApp.getRootFolder().removeFile(ssFile); } catch (e2) {} }

  var tabs = {
    Meta_Settings: ['key', 'value_json', 'updated_at', 'updated_by'],
    Policies: ['version', 'rules_json', 'clauses_bn', 'updated_by', 'updated_at'],
    Policy_Acks: ['ack_id', 'member_id', 'user_id', 'policy_version', 'acked_at'],
    Members: ['member_id', 'user_id', 'phone', 'name', 'member_no', 'shares', 'role', 'status', 'area', 'nominee_json', 'photo_url', 'joined_at', 'updated_at', 'perms_json', 'kyc_json', 'config_json'],
    Ledger: ['tx_id', 'client_uuid', 'member_id', 'type', 'amount', 'account_type', 'period', 'is_advance', 'note', 'collected_by', 'is_voided', 'created_by', 'created_at', 'updated_at'],
    Loans: ['loan_id', 'client_uuid', 'member_id', 'principal', 'profit_rate', 'emi_count', 'paid_amount', 'status', 'due_day', 'disbursed_at', 'updated_at', 'meta_json'],
    Accounts_Summary: ['account_type', 'balance', 'updated_at'],
    Schemes_And_Tan: ['item_id', 'kind', 'title', 'member_id', 'amount', 'meta_json', 'status', 'created_at', 'updated_at'],
    Chat_Messages: ['msg_id', 'client_uuid', 'channel', 'sender_id', 'sender_name', 'text', 'reply_to', 'poll_json', 'is_pinned', 'created_at', 'updated_at'],
    Audit_Log: ['audit_id', 'actor_id', 'actor_name', 'action', 'target_id', 'detail_json', 'created_at']
  };

  Object.keys(tabs).forEach(function(t) {
    var sh = ss.getSheetByName(t) || ss.insertSheet(t);
    sh.appendRow(tabs[t]);
    sh.setFrozenRows(1);
  });
  var def = ss.getSheetByName('Sheet1');
  if (def && ss.getSheets().length > 1) { try { ss.deleteSheet(def); } catch (e) {} }

  var iconData = body.icon_data_url ? String(body.icon_data_url).slice(0, 45000) : '';
  var now = Date.now();

  var settings = {
    somity_id: somityId,
    name: name,
    invite_code: inviteCode,
    somity_type: String(body.somity_type || 'monthly_savings'),
    start_month: normalizePeriod_(body.start_month || Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM')),
    initial_deposit_per_share: Math.max(0, Number(body.initial_deposit_per_share || 0)),
    installment_amount: Math.max(10, Number(body.installment_amount || 500)),
    due_day: Math.max(1, Math.min(28, Number(body.due_day || 10))),
    late_fine: Math.max(0, Number(body.late_fine || 50)),
    max_loan_multiplier: Math.max(1, Number(body.max_loan_multiplier || 3)),
    icon_data_url: iconData,
    seal_data_url: '',
    signature_data_url: '',
    modules: {
      tan_somity: !!(body.modules && body.modules.tan_somity),
      dps_fdr: !!(body.modules && body.modules.dps_fdr),
      officer_mode: !!(body.modules && body.modules.officer_mode),
      office_finance: !(body.modules && body.modules.office_finance === false)
    }
  };
  saveSomitySettings_(ss, settings, user.user_id);

  var clauses = Array.isArray(body.clauses_bn) && body.clauses_bn.length ? body.clauses_bn : [
    '১. প্রতি মাসের নির্ধারিত তারিখের মধ্যে নিয়মিত কিস্তি পরিশোধ করতে হবে।',
    '২. নির্ধারিত সময়ের পর কিস্তি দিলে নীতিমালা অনুযায়ী বিলম্ব ফি প্রযোজ্য হবে।',
    '৩. ঋণ গ্রহণের জন্য ন্যূনতম ৩ মাস নিয়মিত সঞ্চয় থাকা বাধ্যতামূলক।',
    '৪. সমিতির সব আর্থিক সিদ্ধান্ত সংখ্যাগরিষ্ঠ সদস্যের ভোটে গৃহীত হবে।'
  ];
  ss.getSheetByName('Policies').appendRow([
    1,
    JSON.stringify({ installment: settings.installment_amount, due_day: settings.due_day, fine: settings.late_fine }),
    JSON.stringify(clauses),
    user.name,
    now
  ]);

  var ownerMemberId = 'M_001';
  var ownerShares = (body.owner_shares !== undefined && Number(body.owner_shares) >= 0) ? Number(body.owner_shares) : 1;
  appendPlainTextRow_(ss.getSheetByName('Members'), [ownerMemberId, user.user_id, user.phone, user.name, '001', ownerShares, 'owner', 'active', 'মূল শাখা', '{}', '', now, now, '{}', '{}', '{}'], [2, 4]);
  ss.getSheetByName('Policy_Acks').appendRow(['ACK_' + now, ownerMemberId, user.user_id, 1, now]);
  ['cash', 'bkash', 'nagad', 'bank'].forEach(function(acc) {
    ss.getSheetByName('Accounts_Summary').appendRow([acc, 0, now]);
  });

  ss.getSheetByName('Chat_Messages').appendRow([
    'MSG_' + now, 'init_' + somityId, 'announcements', user.user_id, user.name,
    'স্বাগতম! "' + name + '" সফলভাবে চালু হয়েছে। ইনভাইট কোড: ' + inviteCode,
    '', '', 'yes', now, now
  ]);
  appendAudit_(ss, user, 'SOMITY_CREATE', somityId, { invite_code: inviteCode });

  var initStatus = (!isAppAdmin_(user) && gCfg.feature_flags && gCfg.feature_flags.require_somity_approval) ? 'pending' : 'active';
  master.getSheetByName('Somities').appendRow([somityId, name, inviteCode, ss.getId(), somFolder.getId(), iconData.slice(0, 45000), user.user_id, initStatus, now]);
  appendPlainTextRow_(master.getSheetByName('Memberships'), ['MAP_' + now, user.phone, user.user_id, somityId, 'owner', 'active', now], [1]);

  try { rebuildHumanSheets_(ss, somityId); } catch (e) {}
  updatePingCache_(somityId, 'notice', user.name, '', user.user_id, 'notice', '');
  clearAdminOverviewCache_();
  if (initStatus === 'pending') pushAdminPingEvent_('app_admin', 'SOM_' + somityId, 'somity_approval', user.user_id, somityId, name);

  return { ok: true, somity: settings, somities: listUserSomities_(master, user.user_id), somity_quota: computeUserSomityQuota_(master, user) };
}

function handleUpdateSomitySettings_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, null);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  var myPerms = resolveMemberPerms_(ctx.ss, user.user_id, perm.role);
  if (!myPerms.can_manage_settings) return { ok: false, error: 'সমিতির সেটিংস পরিবর্তনের অনুমতি আপনার নেই' };

  var cur = loadSomitySettings_(ctx.ss);
  var patch = body.settings || {};

  var allowedKeys = ['name', 'somity_type', 'start_month', 'initial_deposit_per_share', 'installment_amount', 'due_day', 'late_fine', 'max_loan_multiplier', 'auto_decimal_shares', 'share_unit_value', 'opening_cash', 'fine_policy', 'committee', 'locked_years', 'icon_data_url', 'seal_data_url', 'signature_data_url', 'modules'];
  allowedKeys.forEach(function(k) {
    if (patch[k] !== undefined) {
      if (k.indexOf('_data_url') !== -1) cur[k] = String(patch[k]).slice(0, 45000);
      else cur[k] = patch[k];
    }
  });
  saveSomitySettings_(ctx.ss, cur, user.user_id);

  // Sync name & icon to Master_DB.Somities
  if (patch.name !== undefined || patch.icon_data_url !== undefined) {
    var master = getMasterSS_();
    var sSh = master.getSheetByName('Somities');
    var sRow = findRowByCol_(sSh, 0, somityId);
    if (sRow) {
      if (patch.name !== undefined) sSh.getRange(sRow.rowIndex, 2).setValue(String(cur.name));
      if (patch.icon_data_url !== undefined) sSh.getRange(sRow.rowIndex, 6).setValue(String(cur.icon_data_url).slice(0, 45000));
    }
  }

  appendAudit_(ctx.ss, user, 'SETTINGS_UPDATE', somityId, { keys: Object.keys(patch) });
  return { ok: true, settings: cur, somities: listUserSomities_(getMasterSS_(), user.user_id) };
}

function handleJoinByCode_(user, body) {
  var code = String(body.invite_code || '').trim().toUpperCase();
  var note = String(body.note || '').trim().slice(0, 120);
  var master = getMasterSS_();
  var sRow = findRowByCol_(master.getSheetByName('Somities'), 2, code);
  if (!sRow) return { ok: false, error: 'ভুল ইনভাইট কোড! কোডটি যাচাই করুন' };

  var somityId = String(sRow.values[0]);
  var somName = String(sRow.values[1]);
  if (requireRole_(user.user_id, somityId, null).ok) {
    return { ok: false, error: 'আপনি ইতিমধ্যেই "' + somName + '"-এর সক্রিয় সদস্য' };
  }

  var reqSh = master.getSheetByName('Join_Requests');
  var rData = reqSh.getDataRange().getValues();
  for (var i = 1; i < rData.length; i++) {
    if (String(rData[i][1]) === somityId && String(rData[i][2]) === user.user_id && String(rData[i][6]) === 'pending') {
      return { ok: false, error: 'আপনার আবেদন ইতিমধ্যেই পেন্ডিং আছে, এডমিনের অনুমোদনের অপেক্ষা করুন' };
    }
  }

  var jReqId = 'REQ_' + Date.now();
  reqSh.appendRow([jReqId, somityId, user.user_id, user.phone, user.name, note, 'pending', Date.now()]);
  updatePingCache_(somityId, 'join_request', user.name, '', user.user_id, 'notice', '');
  pushAdminPingEvent_('som_' + somityId, jReqId, 'join_req', user.user_id, somityId, somName);
  return { ok: true, somity_name: somName, message: 'আবেদন পাঠানো হয়েছে। এডমিন অ্যাপ্রুভ করলে যুক্ত হবেন।' };
}

function handleReviewJoinRequest_(user, body) {
  var reqId = String(body.req_id || '');
  var decision = String(body.decision || '');
  var master = getMasterSS_();
  var reqSh = master.getSheetByName('Join_Requests');
  var rObj = findRowByCol_(reqSh, 0, reqId);
  if (!rObj) return { ok: false, error: 'আবেদন পাওয়া যায়নি' };

  var somityId = String(rObj.values[1]);
  var perm = requireRole_(user.user_id, somityId, null);
  if (!perm.ok) return perm;
  var ctxChk = openSomityById_(somityId);
  if (!ctxChk || !resolveMemberPerms_(ctxChk.ss, user.user_id, perm.role).can_approve_members) {
    return { ok: false, error: 'সদস্য আবেদন অনুমোদনের অনুমতি আপনার নেই' };
  }

  var now = Date.now();
  reqSh.getRange(rObj.rowIndex, 7).setValue(decision === 'approve' ? 'approved' : 'rejected');

  if (decision === 'approve') {
    var tUid = String(rObj.values[2]);
    var tPhone = String(rObj.values[3]);
    var tName = String(rObj.values[4]);
    var ctx = openSomityById_(somityId);
    var mSh = ctx.ss.getSheetByName('Members');
    var existingShadow = findRowByCol_(mSh, 2, tPhone);
    var memId;

    if (existingShadow) {
      // Link existing shadow member instead of creating a duplicate
      memId = String(existingShadow.values[0]);
      mSh.getRange(existingShadow.rowIndex, 2).setValue(tUid);
      mSh.getRange(existingShadow.rowIndex, 8).setValue('active');
      mSh.getRange(existingShadow.rowIndex, 13).setValue(now);
      updateMasterMembership_(master, tPhone, somityId, tUid, String(existingShadow.values[6]), 'active');
    } else {
      var nextNo = String(mSh.getLastRow()).padStart(3, '0');
      memId = 'M_' + nextNo;
      ensureMemberExtraCols_(mSh);
      appendPlainTextRow_(mSh, [memId, tUid, tPhone, tName, nextNo, 1, 'member', 'active', 'সাধারণ', '{}', '', now, now, '{}', '{}', '{}'], [2, 4]);
      appendPlainTextRow_(master.getSheetByName('Memberships'), ['MAP_' + now, tPhone, tUid, somityId, 'member', 'active', now], [1]);
    }
    try { rebuildHumanSheets_(ctx.ss, somityId); } catch (e) {}
    appendAudit_(ctx.ss, user, 'MEMBER_APPROVE', memId, { name: tName, phone: tPhone });
    updatePingCache_(somityId, 'notice', user.name, '', user.user_id, 'notice', '');
  }
  return { ok: true };
}

function handleAddShadowMember_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, null);
  if (!perm.ok) return perm;

  var phone = normalizePhone_(body.phone);
  var name = String(body.name || '').trim();
  if (!name || !phone || phone.length < 10) return { ok: false, error: 'সদস্যের নাম ও সঠিক মোবাইল নম্বর দিন' };

  var master = getMasterSS_();
  var ctx = openSomityById_(somityId);
  if (!resolveMemberPerms_(ctx.ss, user.user_id, perm.role).can_approve_members) return { ok: false, error: 'নতুন সদস্য যোগ করার অনুমতি আপনার নেই' };
  var mSh = ctx.ss.getSheetByName('Members');
  if (findRowByCol_(mSh, 2, phone)) return { ok: false, error: 'এই নম্বরের সদস্য ইতিমধ্যেই যুক্ত আছেন' };

  var existingUser = findRowByCol_(master.getSheetByName('Users'), 1, phone);
  var linkedUid = existingUser ? String(existingUser.values[0]) : '';
  var now = Date.now();
  var nextNo = String(mSh.getLastRow()).padStart(3, '0');
  var memId = 'M_' + nextNo;
  var role = String(body.role || 'member');
  if (['member', 'auditor', 'officer', 'cashier', 'admin'].indexOf(role) === -1) role = 'member';
  if (role === 'admin' && perm.role !== 'owner') role = 'member';
  var area = String(body.area || 'সাধারণ').trim();
  var shares = (body.shares !== undefined && body.shares !== '') ? Math.max(0, Number(body.shares)) : 1;
  var nominee = JSON.stringify(body.nominee || {});
  var photo = String(body.photo_url || '').slice(0, 45000);
  var permsJson = JSON.stringify(body.perms || {});

  var kycJson = JSON.stringify(body.kyc || {});
  var cfgObj = body.config || {};
  var cfgJson = JSON.stringify({
    legacy_deposit: Math.max(0, Number(cfgObj.legacy_deposit || 0)),
    initial_onetime: Math.max(0, Number(cfgObj.initial_onetime || 0)),
    start_month: cfgObj.start_month ? normalizePeriod_(cfgObj.start_month) : Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM'),
    monthly_rate: Number(cfgObj.monthly_rate || 0),
    rate_history: Array.isArray(cfgObj.rate_history) ? cfgObj.rate_history : []
  });
  ensureMemberExtraCols_(mSh);
  appendPlainTextRow_(mSh, [memId, linkedUid, phone, name, nextNo, shares, role, 'active', area, nominee, photo, now, now, permsJson, kycJson, cfgJson], [2, 4]);
  appendPlainTextRow_(master.getSheetByName('Memberships'), ['MAP_' + now, phone, linkedUid, somityId, role, 'active', now], [1]);
  if (Number(cfgObj.initial_onetime || 0) > 0) {
    var initAmt = Number(cfgObj.initial_onetime);
    var initPeriod = Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM');
    appendPlainTextRow_(ctx.ss.getSheetByName('Ledger'), [
      'TX_INIT_' + now, 'INIT_' + memId + '_' + now, memId, 'onetime_capital', initAmt, 'cash', initPeriod, 'no',
      'প্রাথমিক এককালীন মূলধন জমা', user.name, 'no', user.user_id, now, now
    ], [6]);
    recalcAccountsSummary_(ctx.ss);
  }
  try { rebuildHumanSheets_(ctx.ss, somityId); } catch (e) {}
  appendAudit_(ctx.ss, user, 'MEMBER_ADD_SHADOW', memId, { name: name, phone: phone, auto_linked: !!linkedUid });
  return { ok: true, member_id: memId, auto_linked: !!linkedUid };
}

function handleUpdateMember_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, ['owner', 'admin']);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  var mSh = ctx.ss.getSheetByName('Members');
  var rObj = findRowByCol_(mSh, 0, body.member_id);
  if (!rObj) return { ok: false, error: 'সদস্য পাওয়া যায়নি' };

  ensureMemberExtraCols_(mSh);
  var vals = rObj.values.slice();
  while (vals.length < 16) vals.push('');
  if (String(vals[6]) === 'owner' && perm.role !== 'owner') {
    return { ok: false, error: 'প্রতিষ্ঠাতা (Owner)-এর তথ্য অন্য কেউ পরিবর্তন করতে পারবেন না।' };
  }
  if (String(vals[6]) === 'owner' && body.status && body.status !== 'active') {
    return { ok: false, error: 'প্রতিষ্ঠাতা (Owner)-কে বাদ দেওয়া যাবে না। আগে Owner হস্তান্তর করুন।' };
  }
  var oldName = String(vals[3] || '');
  var oldShares = Number(vals[5] || 1);
  vals[2] = normalizePhone_(vals[2]);
  vals[4] = padMemberNo_(vals[4]);
  if (body.name) vals[3] = String(body.name).trim();
  if (body.shares !== undefined) vals[5] = Math.max(0, Number(body.shares));
  if (body.role && perm.role === 'owner' && String(vals[6]) !== 'owner' && ['member', 'auditor', 'officer', 'cashier', 'admin'].indexOf(body.role) !== -1) {
    vals[6] = String(body.role);
  }
  if (body.perms !== undefined && perm.role === 'owner' && String(vals[6]) !== 'owner') {
    vals[13] = JSON.stringify(body.perms || {});
  }
  if (body.status && ['active', 'suspended', 'left'].indexOf(body.status) !== -1) {
    vals[7] = String(body.status);
  }
  if (body.area !== undefined) vals[8] = String(body.area);
  if (body.nominee !== undefined) vals[9] = JSON.stringify(body.nominee);
  if (body.photo_url !== undefined) vals[10] = String(body.photo_url).slice(0, 45000);
  vals[12] = Date.now();
  mSh.getRange(rObj.rowIndex, 3).setNumberFormat('@');
  mSh.getRange(rObj.rowIndex, 5).setNumberFormat('@');
  mSh.getRange(rObj.rowIndex, 1, 1, 16).setValues([vals.slice(0, 16)]);

  var master = getMasterSS_();
  updateMasterMembership_(master, String(vals[2]), somityId, String(vals[1]), String(vals[6]), String(vals[7]));
  if (String(vals[3]) !== oldName || Number(vals[5]) !== oldShares) {
    try { rebuildHumanSheets_(ctx.ss, somityId); } catch (e) {}
  }
  appendAudit_(ctx.ss, user, 'MEMBER_UPDATE', String(vals[0]), { role: vals[6], status: vals[7], shares: vals[5] });
  return { ok: true };
}

function handleTransferOwner_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, ['owner']);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  var mSh = ctx.ss.getSheetByName('Members');
  var targetRow = findRowByCol_(mSh, 0, body.target_member_id);
  if (!targetRow || String(targetRow.values[7]) !== 'active' || !String(targetRow.values[1])) {
    return { ok: false, error: 'নতুন প্রতিষ্ঠাতা হিসেবে শুধু অ্যাপে যুক্ত সক্রিয় সদস্যকে নির্বাচন করা যাবে' };
  }

  var curOwnerRow = findRowByCol_(mSh, 1, user.user_id);
  var now = Date.now();
  var newOwnerUid = String(targetRow.values[1]);
  var newOwnerPhone = String(targetRow.values[2]);

  mSh.getRange(targetRow.rowIndex, 7).setValue('owner');
  mSh.getRange(targetRow.rowIndex, 13).setValue(now);
  if (curOwnerRow) {
    mSh.getRange(curOwnerRow.rowIndex, 7).setValue('admin');
    mSh.getRange(curOwnerRow.rowIndex, 13).setValue(now);
  }

  var master = getMasterSS_();
  var sRow = findRowByCol_(master.getSheetByName('Somities'), 0, somityId);
  if (sRow) master.getSheetByName('Somities').getRange(sRow.rowIndex, 7).setValue(newOwnerUid);
  updateMasterMembership_(master, newOwnerPhone, somityId, newOwnerUid, 'owner', 'active');
  updateMasterMembership_(master, user.phone, somityId, user.user_id, 'admin', 'active');

  appendAudit_(ctx.ss, user, 'OWNER_TRANSFER', String(targetRow.values[0]), { new_owner: String(targetRow.values[3]) });
  return { ok: true, message: 'প্রতিষ্ঠাতার দায়িত্ব সফলভাবে হস্তান্তর হয়েছে' };
}

function handleUpdatePolicy_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, null);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!resolveMemberPerms_(ctx.ss, user.user_id, perm.role).can_manage_policy) {
    return { ok: false, error: 'নীতিমালা পরিবর্তনের অনুমতি আপনার নেই' };
  }
  var pSh = ctx.ss.getSheetByName('Policies');
  var pRows = pSh.getDataRange().getValues();
  var maxVer = 0;
  for (var pi = 1; pi < pRows.length; pi++) {
    maxVer = Math.max(maxVer, Number(pRows[pi][0] || 0));
  }
  var nextVer = maxVer + 1;
  var now = Date.now();
  var rules = body.rules || {};
  pSh.appendRow([nextVer, JSON.stringify(rules), JSON.stringify(body.clauses_bn || []), user.name, now]);

  // Keep Meta_Settings financial rules in sync with latest Policy
  var curSt = loadSomitySettings_(ctx.ss);
  if (rules.installment) curSt.installment_amount = Math.max(10, Number(rules.installment));
  if (rules.due_day) curSt.due_day = Math.max(1, Math.min(28, Number(rules.due_day)));
  if (rules.fine !== undefined) curSt.late_fine = Math.max(0, Number(rules.fine));
  if (rules.max_loan_multiplier) curSt.max_loan_multiplier = Math.max(1, Number(rules.max_loan_multiplier));
  saveSomitySettings_(ctx.ss, curSt, user.user_id);

  ctx.ss.getSheetByName('Chat_Messages').appendRow([
    'MSG_' + now, 'pol_' + nextVer + '_' + now, 'announcements', user.user_id, user.name,
    'নীতিমালা ভার্সন ' + nextVer + ' আপডেট করা হয়েছে। অনুগ্রহ করে পড়ে "আমি একমত" বাটনে ট্যাপ করুন।',
    '', '', 'yes', now, now
  ]);
  updatePingCache_(somityId, 'policy', user.name, '', user.user_id, 'notice', '');
  appendAudit_(ctx.ss, user, 'POLICY_UPDATE', 'v' + nextVer, {});
  return { ok: true, version: nextVer };
}

function handleAckPolicy_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, null);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  var ver = Number(body.version || 1);
  var ackSh = ctx.ss.getSheetByName('Policy_Acks');
  var rows = ackSh.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][2]) === user.user_id && Number(rows[i][3]) === ver) {
      return { ok: true, already_acked: true };
    }
  }
  var now = Date.now();
  ackSh.appendRow(['ACK_' + now, String(body.member_id || ''), user.user_id, ver, now]);
  return { ok: true };
}

function updateMasterMembership_(master, phone, somityId, userId, role, status) {
  var memSh = master.getSheetByName('Memberships');
  var rows = memSh.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][1]) === phone && String(rows[i][3]) === somityId) {
      memSh.getRange(i + 1, 3, 1, 4).setValues([[userId, somityId, role, status]]);
      return;
    }
  }
  memSh.appendRow(['MAP_' + Date.now(), phone, userId, somityId, role, status, Date.now()]);
}

function appendAudit_(ss, user, action, targetId, detailObj) {
  ss.getSheetByName('Audit_Log').appendRow([
    'AUD_' + Date.now(), user.user_id, user.name, action, String(targetId || ''), JSON.stringify(detailObj || {}), Date.now()
  ]);
}

var MEDIA_SETTING_KEYS_ = ['icon_data_url', 'seal_data_url', 'signature_data_url'];

function loadSomitySettings_(ss) {
  var sh = ss.getSheetByName('Meta_Settings');
  if (!sh || sh.getLastRow() < 2) return {};
  var rows = sh.getDataRange().getValues();
  var map = {};
  for (var i = 1; i < rows.length; i++) {
    map[String(rows[i][0])] = String(rows[i][1] || '');
  }
  var cur = {};
  try { cur = map.settings ? JSON.parse(map.settings) : {}; } catch (e) { cur = {}; }
  MEDIA_SETTING_KEYS_.forEach(function(mk) {
    if (map[mk]) cur[mk] = map[mk];
    else if (!cur[mk]) cur[mk] = '';
  });
  return cur;
}

function saveSomitySettings_(ss, settingsObj, userId) {
  var sh = ss.getSheetByName('Meta_Settings');
  var now = Date.now();
  var clean = Object.assign({}, settingsObj || {});
  var mediaVals = {};
  MEDIA_SETTING_KEYS_.forEach(function(mk) {
    mediaVals[mk] = String(clean[mk] || '').slice(0, 45000);
    clean[mk] = '';
  });
  upsertMetaRow_(sh, 'settings', JSON.stringify(clean), now, userId);
  MEDIA_SETTING_KEYS_.forEach(function(mk) {
    upsertMetaRow_(sh, mk, mediaVals[mk], now, userId);
  });
}

function upsertMetaRow_(sh, key, valStr, now, userId) {
  var row = findRowByCol_(sh, 0, key);
  if (row) sh.getRange(row.rowIndex, 2, 1, 3).setValues([[valStr, now, userId]]);
  else sh.appendRow([key, valStr, now, userId]);
}

function ensureMemberPermsCol_(mSh) {
  if (!mSh) return;
  if (mSh.getLastColumn() < 14 || String(mSh.getRange(1, 14).getValue()) !== 'perms_json') {
    mSh.getRange(1, 14).setValue('perms_json');
  }
}

function handleMemberSelfProfileSave_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, null);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };

  var mSh = ctx.ss.getSheetByName('Members');
  var rObj = findRowByCol_(mSh, 1, user.user_id);
  if (!rObj) return { ok: false, error: 'আপনার সদস্য প্রোফাইল পাওয়া যায়নি' };

  ensureMemberExtraCols_(mSh);
  var vals = rObj.values.slice();
  while (vals.length < 16) vals.push('');

  // Strictly restrict self-edit to area/address and profile photo ONLY (name, phone, shares, role, status remain locked!)
  if (body.area !== undefined) vals[8] = String(body.area || '').trim().slice(0, 100) || 'সাধারণ';
  if (body.photo_url !== undefined) vals[10] = String(body.photo_url || '').slice(0, 45000);
  vals[12] = Date.now();

  mSh.getRange(rObj.rowIndex, 3).setNumberFormat('@');
  mSh.getRange(rObj.rowIndex, 5).setNumberFormat('@');
  mSh.getRange(rObj.rowIndex, 1, 1, 16).setValues([vals.slice(0, 16)]);

  appendAudit_(ctx.ss, user, 'MEMBER_SELF_PROFILE', String(vals[0]), { area: vals[8], photo_updated: body.photo_url !== undefined });
  return { ok: true, area: vals[8], message: 'আপনার প্রোফাইল (ছবি ও ঠিকানা) আপডেট হয়েছে ✓' };
}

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
