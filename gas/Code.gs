/**
 * Friends Somity (com.somitymohin.app) - v1.1.0 Multi-Tenant Zero-API Backend Gateway
 * 4-Tier Architecture: App Super Admin -> Somity Owner -> Delegated Staff -> General Member
 * Security: Zero hardcoded Sheet/Folder IDs or tokens. Run setupMasterDatabase() once.
 */

var FS_VERSION_ = '2.1.8';
var DEFAULT_SUPER_ADMIN_PHONE_ = '01820906716';
var SESSION_TTL_MS_ = 30 * 86400000;
var SESSION_REFRESH_THRESHOLD_MS_ = 15 * 86400000;

function setupMasterDatabase() {
  var props = PropertiesService.getScriptProperties();
  var rootFolderId = props.getProperty('FS_ROOT_FOLDER_ID');
  var rootFolder = null;
  if (rootFolderId) {
    try { rootFolder = DriveApp.getFolderById(rootFolderId); } catch (e) { rootFolder = null; }
  }
  if (!rootFolder) {
    rootFolder = DriveApp.createFolder('Friends_Somity_Cloud_Root');
    props.setProperty('FS_ROOT_FOLDER_ID', rootFolder.getId());
  }

  var masterId = props.getProperty('FS_MASTER_SHEET_ID');
  var ss = null;
  if (masterId) {
    try { ss = SpreadsheetApp.openById(masterId); } catch (e) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create('Friends_Somity_Master_DB');
    var file = DriveApp.getFileById(ss.getId());
    try { file.moveTo(rootFolder); } catch (e) { rootFolder.addFile(file); try { DriveApp.getRootFolder().removeFile(file); } catch (e2) {} }
    props.setProperty('FS_MASTER_SHEET_ID', ss.getId());
  }

  var schema = {
    Users: ['user_id', 'phone', 'name', 'pass_hash', 'salt', 'recovery_hash', 'token_hash', 'token_exp', 'created_at', 'must_change_pin', 'prefs_json', 'last_active_at'],
    Somities: ['somity_id', 'name', 'invite_code', 'sheet_id', 'folder_id', 'icon_url', 'owner_id', 'status', 'created_at', 'meta_json'],
    Memberships: ['map_id', 'phone', 'user_id', 'somity_id', 'role', 'status', 'joined_at'],
    Join_Requests: ['req_id', 'somity_id', 'user_id', 'phone', 'name', 'note', 'status', 'created_at'],
    Pin_Resets: ['reset_id', 'phone', 'somity_id', 'code_hash', 'issued_by', 'expires_at', 'used'],
    App_Config: ['key', 'value_json', 'updated_at', 'updated_by'],
    Sheet_Handovers: ['req_id', 'somity_id', 'somity_name', 'requester_id', 'requester_name', 'requester_phone', 'include_kyc', 'note', 'status', 'copy_url', 'xlsx_url', 'file_id', 'admin_note', 'reviewed_by', 'created_at', 'updated_at'],
    Backup_Restores: ['req_id', 'somity_id', 'somity_name', 'requester_id', 'requester_name', 'requester_phone', 'file_id', 'file_name', 'reason', 'status', 'admin_note', 'reviewed_by', 'created_at', 'updated_at'],
    Somity_Quota_Requests: ['req_id', 'user_id', 'phone', 'name', 'owned_count', 'reason', 'status', 'admin_note', 'reviewed_by', 'created_at', 'updated_at'],
    Member_Invites: ['invite_id', 'somity_id', 'somity_name', 'target_user_id', 'target_phone', 'target_name', 'role', 'shares', 'area', 'invited_by_id', 'invited_by_name', 'config_json', 'status', 'created_at', 'updated_at'],
    Crash_Logs: ['log_id', 'ts', 'user_id', 'app_version', 'source', 'message', 'stack'],
    Phone_Change_Requests: ['req_id', 'user_id', 'user_name', 'old_phone', 'new_phone', 'reason', 'status', 'admin_note', 'reviewed_by', 'created_at', 'updated_at']
  };

  Object.keys(schema).forEach(function(tabName) {
    var sh = ss.getSheetByName(tabName) || ss.insertSheet(tabName);
    if (sh.getLastRow() === 0) {
      sh.appendRow(schema[tabName]);
      sh.setFrozenRows(1);
    }
  });
  var defSh = ss.getSheetByName('Sheet1');
  if (defSh && ss.getSheets().length > 1) {
    try { ss.deleteSheet(defSh); } catch (e) {}
  }

  if (!props.getProperty('FS_PEPPER')) {
    props.setProperty('FS_PEPPER', Utilities.getUuid() + '_' + Date.now());
  }
  if (!props.getProperty('FS_SUPER_ADMIN_PHONE')) {
    props.setProperty('FS_SUPER_ADMIN_PHONE', DEFAULT_SUPER_ADMIN_PHONE_);
  }

  ensureGlobalAppConfig_(ss);
  Logger.log('Friends Somity Master DB Ready v' + FS_VERSION_ + ' | Sheet: ' + ss.getId());
  return { ok: true, version: FS_VERSION_, master_id: ss.getId(), root_folder_id: rootFolder.getId() };
}

function verifyGasHealth() {
  var props = PropertiesService.getScriptProperties();
  var configured = !!props.getProperty('FS_MASTER_SHEET_ID') && !!props.getProperty('FS_ROOT_FOLDER_ID');
  var status = { ok: true, version: FS_VERSION_, configured: configured, ts: Date.now() };
  Logger.log(JSON.stringify(status));
  return status;
}

function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var action = String(params.a || params.action || 'health');

    if (action === 'ping') {
      return jsonOut_(handleFastPing_(params));
    }
    if (action === 'portal') {
      return renderReadOnlyWebPortal_(params);
    }
    if (action === 'health') {
      var configured = !!PropertiesService.getScriptProperties().getProperty('FS_MASTER_SHEET_ID');
      return jsonOut_({ ok: true, service: 'FriendsSomityGateway', version: FS_VERSION_, configured: configured, ts: Date.now() });
    }
    return jsonOut_({ ok: false, error: 'Use POST for authenticated actions' });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body = JSON.parse(raw);
    var action = String(body.action || '');

    if (action === 'ping') return jsonOut_(handleFastPing_(body));
    if (action === 'health') return jsonOut_(verifyGasHealth());
    if (action === 'register') return jsonOut_(withLock_(function() { return handleRegister_(body); }));
    if (action === 'login') return jsonOut_(handleLogin_(body));
    if (action === 'reset_pin_confirm') return jsonOut_(withLock_(function() { return handleConfirmPinReset_(body); }));
    if (action === 'ci_publish_apk') return jsonOut_(withLock_(function() { return handleCiPublishApk_(body); }));

    var auth = requireAuth_(body);
    if (!auth.ok) return jsonOut_(auth);
    var user = auth.user;

    switch (action) {
      case 'me':
        return jsonOut_(handleMe_(user));
      case 'logout':
        return jsonOut_(withLock_(function() { return handleLogout_(user); }));
      case 'change_pin':
        return jsonOut_(withLock_(function() { return handleChangePin_(user, body); }));
      case 'user_prefs_save':
        return jsonOut_(withLock_(function() { return handleUserPrefsSave_(user, body); }));
      case 'somity_create':
        return jsonOut_(withLock_(function() { return handleCreateSomity_(user, body); }));
      case 'somity_update_settings':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleUpdateSomitySettings_(user, body); }));
      case 'somity_join_code':
        return jsonOut_(withLock_(function() { return handleJoinByCode_(user, body); }));
      case 'join_review':
        return jsonOut_(withLock_(function() { return handleReviewJoinRequest_(user, body); }));
      case 'member_add_shadow':
        return jsonOut_(withLock_(function() { return handleAddShadowMember_(user, body); }));
      case 'member_invite_respond':
        return jsonOut_(withLock_(function() { return handleRespondMemberInvite_(user, body); }));
      case 'member_update':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleUpdateMember_(user, body); }));
      case 'member_self_profile_save':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleMemberSelfProfileSave_(user, body); }));
      case 'member_transfer_owner':
        return jsonOut_(withLock_(function() { return handleTransferOwner_(user, body); }));
      case 'policy_update':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleUpdatePolicy_(user, body); }));
      case 'policy_ack':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleAckPolicy_(user, body); }));
      case 'issue_pin_reset':
        return jsonOut_(withLock_(function() { return handleIssuePinReset_(user, body); }));
      case 'sync_pull':
        return jsonOut_(handleSyncPull_(user, body));
      case 'chat_pull':
        return jsonOut_(handleChatFastPull_(user, body));
      case 'sync_push':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleSyncPushQueue_(user, body); }));
      case 'backup_create':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleBackupCreate_(user, body); }));
      case 'backup_list':
        return jsonOut_(handleBackupList_(user, body));
      case 'backup_restore':
        return jsonOut_(withLock_(function() { return handleBackupRestore_(user, body); }));
      case 'backup_restore_request':
        return jsonOut_(withLock_(function() { return handleBackupRestoreRequest_(user, body); }));
      case 'backup_restore_status':
        return jsonOut_(handleBackupRestoreStatus_(user, body));
      case 'admin_restore_review':
        return jsonOut_(withLock_(function() { return handleAdminRestoreReview_(user, body); }));
      case 'somity_quota_request':
        return jsonOut_(withLock_(function() { return handleSomityQuotaRequest_(user, body); }));
      case 'admin_quota_review':
        return jsonOut_(withLock_(function() { return handleAdminQuotaReview_(user, body); }));
      case 'admin_overview':
        return jsonOut_(handleAppAdminOverview_(user, body));
      case 'admin_update_config':
        return jsonOut_(withLock_(function() { return handleAppAdminUpdateConfig_(user, body); }));
      case 'admin_set_somity_status':
        return jsonOut_(withLock_(function() { return handleAppAdminSetSomityStatus_(user, body); }));
      case 'admin_sheet_fixer':
        return jsonOut_(withLock_(function() { return handleAppAdminSheetFixer_(user, body); }));
      case 'admin_global_backup':
        return jsonOut_(withLock_(function() { return handleAppAdminGlobalBackup_(user, body); }));
      case 'client_error_report':
        return jsonOut_(withLock_(function() { return handleClientErrorReport_(user, body); }));
      case 'admin_crash_logs_clear':
        return jsonOut_(withLock_(function() { return handleAdminClearCrashLogs_(user); }));
      case 'admin_somity_users':
        return jsonOut_(handleAppAdminSomityUsers_(user, body));
      case 'admin_users_list':
        return jsonOut_(handleAppAdminUsersList_(user, body));
      case 'admin_user_force_logout':
        return jsonOut_(withLock_(function() { return handleAppAdminForceLogout_(user, body); }));
      case 'admin_user_temp_pin':
        return jsonOut_(withLock_(function() { return handleAppAdminSetTempPin_(user, body); }));
      case 'admin_set_somity_meta':
        return jsonOut_(withLock_(function() { return handleAppAdminSetSomityMeta_(user, body); }));
      case 'admin_toggle_keep_warm':
        return jsonOut_(withLock_(function() { return handleAppAdminToggleKeepWarm_(user, body); }));
      case 'sheet_rebuild':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleSheetRebuild_(user, body); }));
      case 'sheet_handover_request':
        return jsonOut_(withLock_(function() { return handleSheetHandoverRequest_(user, body); }));
      case 'sheet_handover_status':
        return jsonOut_(handleSheetHandoverStatus_(user, body));
      case 'admin_handover_review':
        return jsonOut_(withLock_(function() { return handleAdminHandoverReview_(user, body); }));
      case 'pay_channel_save':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handlePayChannelSave_(user, body); }));
      case 'pay_channel_delete':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handlePayChannelDelete_(user, body); }));
      case 'pay_req_submit':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handlePayReqSubmit_(user, body); }));
      case 'pay_req_review':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handlePayReqReview_(user, body); }));
      case 'pay_req_cancel':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handlePayReqCancel_(user, body); }));
      case 'bank_req_submit':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleBankReqSubmit_(user, body); }));
      case 'bank_req_review':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleBankReqReview_(user, body); }));
      case 'member_rate_update':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleMemberRateUpdate_(user, body); }));
      case 'member_kyc_save':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleMemberKycSave_(user, body); }));
      case 'bank_account_save':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleBankAccountSave_(user, body); }));
      case 'bank_txn_add':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleBankTxnAdd_(user, body); }));
      case 'asset_save':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleAssetSave_(user, body); }));
      case 'land_payment_add':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleLandPaymentAdd_(user, body); }));
      case 'asset_sell':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleAssetSell_(user, body); }));
      case 'loan_advanced_create':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleLoanAdvancedCreate_(user, body); }));
      case 'loan_advanced_repay':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleLoanAdvancedRepay_(user, body); }));
      case 'loan_req_submit':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleLoanReqSubmit_(user, body); }));
      case 'loan_req_guarantor':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleLoanReqGuarantorRespond_(user, body); }));
      case 'loan_req_review':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleLoanReqReview_(user, body); }));
      case 'loan_req_cancel':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleLoanReqCancel_(user, body); }));
      case 'phone_change_request':
        return jsonOut_(withLock_(function() { return handlePhoneChangeRequest_(user, body); }));
      case 'admin_phone_change_review':
        return jsonOut_(withLock_(function() { return handleAdminPhoneChangeReview_(user, body); }));
      case 'fine_waiver_add':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleFineWaiverAdd_(user, body); }));
      case 'meeting_save':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleMeetingSave_(user, body); }));
      case 'meeting_rsvp':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleMeetingRsvp_(user, body); }));
      case 'meeting_question_add':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleMeetingQuestionAdd_(user, body); }));
      case 'share_transfer_save':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleShareTransferSave_(user, body); }));
      case 'committee_save':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleCommitteeSave_(user, body); }));
      case 'exit_settlement_execute':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleExitSettlementExecute_(user, body); }));
      case 'fiscal_year_close':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleFiscalYearClose_(user, body); }));
      case 'maker_checker_submit':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleMakerCheckerSubmit_(user, body); }));
      case 'maker_checker_review':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleMakerCheckerReview_(user, body); }));
      case 'doc_vault_save':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleDocVaultSave_(user, body); }));
      case 'doc_vault_delete':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleDocVaultDelete_(user, body); }));
      case 'ledger_edit_safe':
        return jsonOut_(withSomityLock_(body.somity_id, function() { return handleLedgerEditSafe_(user, body); }));
      case 'fraud_scan':
        return jsonOut_(handleRunFraudScan_(user, body));
      default:
        return jsonOut_({ ok: false, error: 'অজানা অ্যাকশন: ' + action });
    }
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function formatAdminPingEvent_(ev, scope) {
  var t = String(ev.type || 'notice');
  var sname = String(ev.sname || 'সমিতি').slice(0, 40);
  if (scope === 'user_invite') {
    var isGuar = t === 'guarantor_req';
    return {
      id: String(ev.id || ''),
      type: t,
      scope: 'user_invite',
      ts: Number(ev.ts || 0),
      by_uid: String(ev.by_uid || ''),
      somity_id: String(ev.sid || ''),
      title: isGuar ? (sname + ' — জামিনদার সম্মতি অনুরোধ') : 'সমিতিতে যোগদানের আমন্ত্রণ',
      body: isGuar
        ? 'একজন সদস্য ঋণের আবেদনে আপনাকে জামিনদার হিসেবে মনোনীত করেছেন। সম্মতি দিতে ট্যাপ করুন।'
        : ('"' + sname + '"-এর অ্যাডমিন আপনাকে যুক্ত হওয়ার আমন্ত্রণ পাঠিয়েছেন। অনুমোদন করতে ট্যাপ করুন।'),
      voice_bn: ''
    };
  }
  var table = scope === 'app_admin' ? {
    somity_approval: ['নতুন সমিতি অনুমোদন আবেদন', '"' + sname + '" অনুমোদনের অপেক্ষায় আছে', 'নতুন সমিতি খোলার অনুমোদন আবেদন এসেছে। অনুগ্রহ করে অ্যাপ কন্ট্রোল সেন্টার দেখুন।'],
    quota_req: ['নতুন সমিতি কোটা আবেদন', 'একজন অ্যাডমিন নতুন সমিতি খোলার অনুমতি চেয়েছেন', 'নতুন সমিতি কোটা আবেদন এসেছে। অনুগ্রহ করে অ্যাপ কন্ট্রোল সেন্টার দেখুন।'],
    handover_req: ['শিট হ্যান্ডওভার আবেদন', '"' + sname + '" স্ট্যান্ডঅ্যালোন শিট অনুমোদন চেয়েছে', 'নতুন শিট হ্যান্ডওভার আবেদন এসেছে। অনুগ্রহ করে অ্যাপ কন্ট্রোল সেন্টার দেখুন।'],
    restore_req: ['ব্যাকআপ রিস্টোর আবেদন', '"' + sname + '" ব্যাকআপ রিস্টোরের অনুমোদন চেয়েছে', 'নতুন ব্যাকআপ রিস্টোর আবেদন এসেছে। অনুগ্রহ করে অ্যাপ কন্ট্রোল সেন্টার দেখুন।'],
    phone_change_req: ['মোবাইল নম্বর পরিবর্তনের আবেদন', sname + ' মোবাইল নম্বর পরিবর্তনের অনুমোদন চেয়েছেন', 'নতুন মোবাইল নম্বর পরিবর্তনের আবেদন এসেছে। অনুগ্রহ করে অ্যাপ কন্ট্রোল সেন্টার দেখুন।']
  } : {
    pay_req: [sname + ' — কিস্তি রিকোয়েস্ট', 'একজন সদস্য নতুন কিস্তি বা জমা রিকোয়েস্ট পাঠিয়েছেন', 'আপনার সমিতিতে নতুন কিস্তি রিকোয়েস্ট এসেছে।'],
    loan_pay_req: [sname + ' — ঋণের কিস্তি রিকোয়েস্ট', 'একজন সদস্য ঋণের কিস্তি পেমেন্ট রিকোয়েস্ট পাঠিয়েছেন', 'আপনার সমিতিতে নতুন ঋণের কিস্তি রিকোয়েস্ট এসেছে।'],
    join_req: [sname + ' — নতুন সদস্য আবেদন', 'একজন নতুন সদস্য যোগদানের আবেদন করেছেন', 'আপনার সমিতিতে নতুন সদস্য যোগদানের আবেদন এসেছে।'],
    bank_req: [sname + ' — ব্যাংক রিকোয়েস্ট', 'একজন সদস্য নতুন ব্যাংক অ্যাকাউন্ট রিকোয়েস্ট পাঠিয়েছেন', 'আপনার সমিতিতে নতুন ব্যাংক রিকোয়েস্ট এসেছে।'],
    loan_event: [sname + ' — ঋণ আপডেট', 'সমিতিতে নতুন ঋণ বা হাওলাত এন্ট্রি করা হয়েছে', 'আপনার সমিতিতে নতুন ঋণ এন্ট্রি হয়েছে।'],
    loan_req: [sname + ' — নতুন ঋণ আবেদন', 'একজন সদস্য নতুন ঋণের জন্য আবেদন করেছেন', 'আপনার সমিতিতে নতুন ঋণের আবেদন এসেছে।'],
    maker_checker_req: [sname + ' — বড় লেনদেন অনুমোদন', 'বড় অঙ্কের লেনদেনে ২য় অনুমোদন (Maker-Checker) প্রয়োজন', 'আপনার সমিতিতে বড় লেনদেনের অনুমোদন অনুরোধ এসেছে।']
  };
  var meta = table[t] || ['অ্যাডমিন নোটিশ', 'নতুন রিকোয়েস্ট এসেছে', 'নতুন রিকোয়েস্ট এসেছে। অনুগ্রহ করে অ্যাপ দেখুন।'];
  return {
    id: String(ev.id || ''),
    type: t,
    scope: scope,
    ts: Number(ev.ts || 0),
    by_uid: String(ev.by_uid || ''),
    somity_id: String(ev.sid || ''),
    title: meta[0],
    body: meta[1],
    voice_bn: meta[2]
  };
}

function pushAdminPingEvent_(channelKey, eventId, eventType, byUid, somityId, somityName) {
  if (!channelKey || !eventId) return;
  var key = 'aping_' + String(channelKey);
  var cache = CacheService.getScriptCache();
  var props = PropertiesService.getScriptProperties();
  var list = [];
  try {
    var raw = cache.get(key) || props.getProperty(key);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    }
  } catch (e) {}

  var idStr = String(eventId);
  list = list.filter(function(x) { return x && String(x.id) !== idStr; });
  list.push({
    id: idStr,
    type: String(eventType || 'notice'),
    ts: Date.now(),
    by_uid: String(byUid || ''),
    sid: String(somityId || ''),
    sname: String(somityName || '').slice(0, 40)
  });
  if (list.length > 10) list = list.slice(list.length - 10);

  var serialized = JSON.stringify(list);
  try { cache.put(key, serialized, 21600); } catch (e) {}
  // Persist admin/invite ring buffer for 6 AM quiet-hours catch-up with 500KB quota guard
  try {
    props.setProperty(key, serialized);
    pruneStalePingProperties_(false);
  } catch (e) {
    try { pruneStalePingProperties_(true); props.setProperty(key, serialized); } catch (e2) {}
  }
}

function handleFastPing_(params) {
  var idsRaw = String(params.ids || '');
  var adminIdsRaw = String(params.admin_ids || '');
  var wantAppAdmin = String(params.app_admin || '') === '1';
  var userUid = String(params.uid || '').trim();

  var ids = idsRaw ? idsRaw.split(',').map(function(s) { return s.trim(); }).filter(Boolean).slice(0, 30) : [];
  var adminIds = adminIdsRaw ? adminIdsRaw.split(',').map(function(s) { return s.trim(); }).filter(Boolean).slice(0, 30) : [];

  if (!ids.length && !adminIds.length && !wantAppAdmin && !userUid) {
    return { ok: true, pings: {}, admin_events: [], server_ts: Date.now() };
  }

  var cache = CacheService.getScriptCache();
  var props = PropertiesService.getScriptProperties();
  var keys = ids.map(function(id) { return 'ping_' + id; });
  adminIds.forEach(function(id) { keys.push('aping_som_' + id); });
  if (wantAppAdmin) keys.push('aping_app_admin');
  if (userUid) keys.push('aping_usr_' + userUid);

  var cached = keys.length ? cache.getAll(keys) : {};
  var result = {};

  ids.forEach(function(id) {
    var k = 'ping_' + id;
    var val = cached[k] || props.getProperty(k);
    if (val) {
      try {
        var parsed = JSON.parse(val);
        var chT = String(parsed.ch_type || parsed.type || 'chat');
        var safeLabel = chT === 'dm'
          ? 'নতুন ব্যক্তিগত বার্তা এসেছে'
          : (chT === 'admin_room'
            ? 'কমিটি রুমে নতুন বার্তা এসেছে'
            : (chT === 'notice' ? 'নতুন অফিশিয়াল নোটিশ বা আপডেট এসেছে' : 'সমিতি চ্যাটে নতুন বার্তা এসেছে'));
        result[id] = {
          ts: Number(parsed.ts || 0),
          type: String(parsed.type || 'chat'),
          ch_type: chT,
          by_uid: String(parsed.by_uid || ''),
          target_uid: String(parsed.target_uid || ''),
          title: chT === 'dm' ? 'ব্যক্তিগত বার্তা' : (chT === 'admin_room' ? 'কমিটি রুম' : 'ফ্রেন্ডস সমবায় সমিতি'),
          label: safeLabel
        };
      } catch (e) {}
      if (!cached[k]) {
        try { cache.put(k, val, 21600); } catch (e) {}
      }
    }
  });

  var adminEvents = [];
  function readRing(key, scope) {
    var raw = cached[key] || props.getProperty(key);
    if (!raw) return;
    try {
      var arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        arr.forEach(function(ev) {
          if (ev && ev.id) adminEvents.push(formatAdminPingEvent_(ev, scope));
        });
      }
    } catch (e) {}
    if (!cached[key]) {
      try { cache.put(key, raw, 21600); } catch (e) {}
    }
  }
  var reqPk = String(params.pk || '').trim();
  if (wantAppAdmin) {
    if (reqPk && reqPk === computePingKey_(userUid || '', true)) {
      readRing('aping_app_admin', 'app_admin');
    }
  }
  adminIds.forEach(function(aid) { readRing('aping_som_' + aid, 'somity_admin'); });
  if (userUid) {
    if (reqPk && (reqPk === computePingKey_(userUid, false) || (wantAppAdmin && reqPk === computePingKey_(userUid, true)))) {
      try { cache.put('seen_' + userUid, String(Date.now()), 21600); } catch (eP) {}
      readRing('aping_usr_' + userUid, 'user_invite');
    }
  }
  adminEvents.sort(function(a, b) { return a.ts - b.ts; });

  return { ok: true, pings: result, admin_events: adminEvents, server_ts: Date.now() };
}

function computePingKey_(userId, isSuperAdmin) {
  var tag = isSuperAdmin ? ('sa:' + String(userId || '')) : ('u:' + String(userId || ''));
  return sha256Hex_(tag + ':ping_v1:' + getPepper_()).slice(0, 16);
}

function pruneStalePingProperties_(force) {
  var cache = CacheService.getScriptCache();
  if (!force && cache.get('fs_ping_pruned_24h')) return { pruned: 0, remaining: -1, bytes: 0 };
  var props = PropertiesService.getScriptProperties();
  var all = props.getProperties();
  var cutoff = Date.now() - (7 * 86400000);
  var pruned = 0;
  var kept = [];
  var totalBytes = 0;
  Object.keys(all).forEach(function(k) {
    if (k.indexOf('ping_') === 0) {
      // Ephemeral chat pings now live strictly in CacheService -> reclaim all legacy ping_* ScriptProperties!
      try { props.deleteProperty(k); pruned++; } catch (e0) {}
      return;
    }
    if (k.indexOf('aping_') !== 0) return;
    var val = String(all[k] || '');
    var latestTs = 0;
    var parsed = safeJson_(val, null);
    if (Array.isArray(parsed)) {
      parsed.forEach(function(ev) { if (ev && Number(ev.ts || 0) > latestTs) latestTs = Number(ev.ts || 0); });
    } else if (parsed && parsed.ts) {
      latestTs = Number(parsed.ts || 0);
    }
    if (latestTs > 0 && latestTs < cutoff) {
      try { props.deleteProperty(k); pruned++; } catch (e2) {}
    } else {
      var sz = k.length + val.length;
      totalBytes += sz;
      kept.push({ key: k, ts: latestTs, size: sz });
    }
  });
  // Hard 350 KB safety cap well below GAS 500 KB ScriptProperties limit
  if (totalBytes > 350000) {
    kept.sort(function(a, b) { return a.ts - b.ts; });
    for (var i = 0; i < kept.length && totalBytes > 300000; i++) {
      if (kept[i].key === 'aping_app_admin') continue;
      try { props.deleteProperty(kept[i].key); totalBytes -= kept[i].size; pruned++; } catch (e3) {}
    }
  }
  try { cache.put('fs_ping_pruned_24h', '1', 21600); } catch (e4) {}
  return { pruned: pruned, remaining: kept.length, bytes: Math.max(0, totalBytes) };
}

function updatePingCache_(somityId, type, byName, summaryText, byUid, chType, targetUid) {
  var resolvedChType = String(chType || type || 'chat');
  var payload = JSON.stringify({
    ts: Date.now(),
    type: String(type || 'chat'),
    ch_type: resolvedChType,
    by_uid: String(byUid || ''),
    target_uid: String(targetUid || '')
  });
  var key = 'ping_' + somityId;
  // Ephemeral chat/notice pings stored strictly in CacheService (6h TTL) -> zero ScriptProperties 500KB bloat!
  try { CacheService.getScriptCache().put(key, payload, 21600); } catch (e) {}
}

function checkLoginThrottle_(phone) {
  var cache = CacheService.getScriptCache();
  var tries = Number(cache.get('lfail_' + phone) || 0);
  if (tries >= 10) {
    return { ok: false, error: 'অতিরিক্ত ভুল চেষ্টার কারণে ১৫ মিনিটের জন্য লক করা হয়েছে। পরে চেষ্টা করুন।' };
  }
  return { ok: true };
}

function recordLoginFailure_(phone) {
  var cache = CacheService.getScriptCache();
  var key = 'lfail_' + phone;
  var tries = Number(cache.get(key) || 0) + 1;
  cache.put(key, String(tries), 900);
}

function clearLoginFailure_(phone) {
  CacheService.getScriptCache().remove('lfail_' + phone);
}

function handleRegister_(body) {
  var phone = normalizePhone_(body.phone);
  var name = String(body.name || '').trim();
  var pin = String(body.pin || '').trim();
  var recovery = String(body.recovery_answer || '').trim().toLowerCase();

  if (!phone || phone.length < 10) return { ok: false, error: 'সঠিক মোবাইল নম্বর দিন (১১ ডিজিট)' };
  if (name.length < 2) return { ok: false, error: 'আপনার পূর্ণ নাম দিন' };
  if (pin.length < 4) return { ok: false, error: 'কমপক্ষে ৪ ডিজিটের PIN/পাসওয়ার্ড দিন' };

  var master = getMasterSS_();
  var usersSh = master.getSheetByName('Users');
  if (findRowByCol_(usersSh, 1, phone)) {
    return { ok: false, error: 'এই নম্বরে ইতিমধ্যেই অ্যাকাউন্ট আছে। অনুগ্রহ করে লগইন করুন।' };
  }

  var userId = 'U_' + Utilities.getUuid().slice(0, 8).toUpperCase();
  var salt = Utilities.getUuid().slice(0, 12);
  var passHash = sha256Hex_(pin + ':' + salt + ':' + getPepper_());
  var recHash = recovery ? sha256Hex_(recovery + ':' + salt + ':' + getPepper_()) : '';
  var rawToken = Utilities.getUuid() + Utilities.getUuid();
  var tokenHash = sha256Hex_(rawToken);
  var now = Date.now();
  var tokenExp = now + SESSION_TTL_MS_;

  ensureUsersMustChangePinCol_(usersSh);
  appendPlainTextRow_(usersSh, [userId, phone, name, passHash, salt, recHash, tokenHash, tokenExp, now, 'no', '{}', now], [1]);
  try { CacheService.getScriptCache().put('seen_' + userId, String(now), 21600); } catch (eP0) {}

  var linkedCount = autoLinkShadowMembers_(master, phone, userId);
  var userObj = { user_id: userId, phone: phone, name: name };

  var inviteJoin = null;
  var regInvCode = String(body.invite_code || '').trim().toUpperCase();
  if (regInvCode) {
    inviteJoin = handleJoinByCode_(userObj, {
      invite_code: regInvCode,
      note: 'নতুন রেজিস্ট্রেশনের সময় ইনভাইট কোড দিয়ে আবেদন'
    });
  }

  return {
    ok: true,
    user: userObj,
    is_app_admin: isAppAdmin_(userObj),
    ping_key: computePingKey_(userId, isAppAdmin_(userObj)),
    app_config: getPublicAppConfig_(master),
    somity_quota: computeUserSomityQuota_(master, userObj),
    session_token: rawToken,
    linked_somities: linkedCount,
    must_change_pin: false,
    user_prefs: {},
    invite_join: inviteJoin,
    pending_invites: listUserPendingInvites_(master, userId),
    somities: listUserSomities_(master, userId)
  };
}

function handleLogin_(body) {
  var phone = normalizePhone_(body.phone);
  var pin = String(body.pin || '').trim();
  if (!phone || !pin) return { ok: false, error: 'মোবাইল নম্বর এবং PIN দিন' };

  var throttle = checkLoginThrottle_(phone);
  if (!throttle.ok) return throttle;

  var master = getMasterSS_();
  var usersSh = master.getSheetByName('Users');
  var rowObj = findRowByCol_(usersSh, 1, phone);
  if (!rowObj) {
    recordLoginFailure_(phone);
    return { ok: false, error: 'অ্যাকাউন্ট পাওয়া যায়নি' };
  }

  var r = rowObj.values;
  var expected = sha256Hex_(pin + ':' + r[4] + ':' + getPepper_());
  if (expected !== String(r[3])) {
    recordLoginFailure_(phone);
    return { ok: false, error: 'ভুল PIN/পাসওয়ার্ড' };
  }

  clearLoginFailure_(phone);
  var rawToken = Utilities.getUuid() + Utilities.getUuid();
  var tokenHash = sha256Hex_(rawToken);
  var tokenExp = Date.now() + SESSION_TTL_MS_;
  usersSh.getRange(rowObj.rowIndex, 7, 1, 2).setValues([[tokenHash, tokenExp]]);
  touchUserPresence_(String(r[0]), usersSh, rowObj.rowIndex, 0);

  var uid = String(r[0]);
  var normPh = normalizePhone_(r[1]);
  autoLinkShadowMembers_(master, normPh, uid);
  var userObj = { user_id: uid, phone: normPh, name: String(r[2]) };

  var mustChangePin = String(r[9] || '') === 'yes';
  var userPrefs = parseUserPrefs_(r[10]);
  return {
    ok: true,
    user: userObj,
    is_app_admin: isAppAdmin_(userObj),
    ping_key: computePingKey_(uid, isAppAdmin_(userObj)),
    must_change_pin: mustChangePin,
    user_prefs: userPrefs,
    app_config: getPublicAppConfig_(master),
    somity_quota: computeUserSomityQuota_(master, userObj),
    pending_invites: listUserPendingInvites_(master, uid),
    phone_change_status: getUserPhoneChangeStatus_(master, uid),
    session_token: rawToken,
    somities: listUserSomities_(master, uid)
  };
}

function ensureUsersMustChangePinCol_(usersSh) {
  if (!usersSh) return;
  if (usersSh.getLastColumn() < 10 || String(usersSh.getRange(1, 10).getValue()) !== 'must_change_pin') {
    usersSh.getRange(1, 10).setValue('must_change_pin');
  }
  if (usersSh.getLastColumn() < 11 || String(usersSh.getRange(1, 11).getValue()) !== 'prefs_json') {
    usersSh.getRange(1, 11).setValue('prefs_json');
  }
  if (usersSh.getLastColumn() < 12 || String(usersSh.getRange(1, 12).getValue()) !== 'last_active_at') {
    usersSh.getRange(1, 12).setValue('last_active_at');
  }
}

function ensureSomitiesMetaCol_(somSh) {
  if (!somSh) return;
  if (somSh.getLastColumn() < 10 || String(somSh.getRange(1, 10).getValue()) !== 'meta_json') {
    somSh.getRange(1, 10).setValue('meta_json');
  }
}

function getSomityMetaByRow_(rowVals) {
  var m = safeJson_(rowVals && rowVals.length >= 10 ? rowVals[9] : '', {});
  if (!m || typeof m !== 'object' || Array.isArray(m)) m = {};
  return {
    somity_notice: String(m.somity_notice || ''),
    suspend_reason: String(m.suspend_reason || ''),
    max_members: Math.max(0, Number(m.max_members || 0)),
    expiry_date: String(m.expiry_date || ''),
    last_backup_at: Number(m.last_backup_at || 0)
  };
}

function patchSomityMeta_(master, somityId, patch) {
  if (!master || !somityId || !patch) return null;
  var sSh = master.getSheetByName('Somities');
  ensureSomitiesMetaCol_(sSh);
  var sRow = findRowByCol_(sSh, 0, somityId);
  if (!sRow) return null;
  var cur = getSomityMetaByRow_(sRow.values);
  if (patch.somity_notice !== undefined) cur.somity_notice = String(patch.somity_notice || '').trim().slice(0, 400);
  if (patch.suspend_reason !== undefined) cur.suspend_reason = String(patch.suspend_reason || '').trim().slice(0, 300);
  if (patch.max_members !== undefined) cur.max_members = Math.max(0, Math.min(100000, Number(patch.max_members || 0)));
  if (patch.expiry_date !== undefined) cur.expiry_date = String(patch.expiry_date || '').trim().slice(0, 20);
  if (patch.last_backup_at !== undefined) cur.last_backup_at = Number(patch.last_backup_at || 0);
  sSh.getRange(sRow.rowIndex, 10).setValue(JSON.stringify(cur));
  return cur;
}

function checkSomityMemberLimit_(master, somityId) {
  var sRow = findRowByCol_(master.getSheetByName('Somities'), 0, somityId);
  if (!sRow) return { ok: true };
  var meta = getSomityMetaByRow_(sRow.values);
  if (!meta.max_members || meta.max_members <= 0) return { ok: true };
  var mRows = master.getSheetByName('Memberships').getDataRange().getValues();
  var activeCnt = 0;
  for (var i = 1; i < mRows.length; i++) {
    if (String(mRows[i][3]) === somityId && String(mRows[i][5]) === 'active') activeCnt++;
  }
  if (activeCnt >= meta.max_members) {
    return { ok: false, error: 'এই সমিতির সর্বোচ্চ সদস্য সীমা (' + meta.max_members + ' জন) পূর্ণ হয়েছে। সীমা বাড়াতে অ্যাপ অ্যাডমিনের সাথে যোগাযোগ করুন।' };
  }
  return { ok: true };
}

function touchUserPresence_(userId, usersSh, rowIndex, prevSheetTs) {
  var uid = String(userId || '').trim();
  if (!uid) return;
  var now = Date.now();
  try { CacheService.getScriptCache().put('seen_' + uid, String(now), 21600); } catch (e) {}
  // Throttled Sheet Write: persist to Users col 12 at most once every 15 minutes (zero sheet bloat!)
  if (usersSh && rowIndex && (now - Number(prevSheetTs || 0) >= 900000)) {
    try {
      ensureUsersMustChangePinCol_(usersSh);
      usersSh.getRange(rowIndex, 12).setValue(now);
    } catch (e2) {}
  }
}

function parseUserPrefs_(raw) {
  var obj = safeJson_(raw, {});
  return (obj && typeof obj === 'object' && !Array.isArray(obj)) ? obj : {};
}

function handleUserPrefsSave_(user, body) {
  var patch = (body && body.prefs && typeof body.prefs === 'object') ? body.prefs : {};
  var master = getMasterSS_();
  var usersSh = master.getSheetByName('Users');
  ensureUsersMustChangePinCol_(usersSh);
  var uRow = findRowByCol_(usersSh, 0, user.user_id);
  if (!uRow) return { ok: false, error: 'ইউজার পাওয়া যায়নি' };

  var cur = parseUserPrefs_(uRow.values[10]);
  var allowed = ['theme', 'ui_mode', 'ws_view', 'voice_notif_enabled', 'chat_sound', 'onboarding_seen_v1', 'chat_hidden_ids', 'chat_cleared_map'];
  allowed.forEach(function(k) {
    if (patch[k] === undefined) return;
    if (k === 'chat_hidden_ids' && Array.isArray(patch[k])) {
      cur[k] = patch[k].map(function(x) { return String(x || ''); }).filter(Boolean).slice(-200);
    } else if (k === 'chat_cleared_map' && patch[k] && typeof patch[k] === 'object' && !Array.isArray(patch[k])) {
      var cleanMap = {};
      Object.keys(patch[k]).slice(-80).forEach(function(ck) {
        var v = Number(patch[k][ck] || 0);
        if (v > 0) cleanMap[String(ck).slice(0, 80)] = v;
      });
      cur[k] = cleanMap;
    } else {
      cur[k] = patch[k];
    }
  });
  var serialized = JSON.stringify(cur).slice(0, 12000);
  usersSh.getRange(uRow.rowIndex, 11).setValue(serialized);
  return { ok: true, user_prefs: cur };
}

function handleMe_(user) {
  var master = getMasterSS_();
  var uRow = findRowByCol_(master.getSheetByName('Users'), 0, user.user_id);
  var mustChangePin = !!(uRow && String(uRow.values[9] || '') === 'yes');
  var userPrefs = uRow ? parseUserPrefs_(uRow.values[10]) : {};
  return {
    ok: true,
    user: { user_id: user.user_id, phone: user.phone, name: user.name },
    is_app_admin: isAppAdmin_(user),
    ping_key: computePingKey_(user.user_id, isAppAdmin_(user)),
    must_change_pin: mustChangePin,
    user_prefs: userPrefs,
    app_config: getPublicAppConfig_(master),
    somity_quota: computeUserSomityQuota_(master, user),
    pending_invites: listUserPendingInvites_(master, user.user_id),
    phone_change_status: getUserPhoneChangeStatus_(master, user.user_id),
    somities: listUserSomities_(master, user.user_id)
  };
}

function handleLogout_(user) {
  var master = getMasterSS_();
  var usersSh = master.getSheetByName('Users');
  var rowObj = findRowByCol_(usersSh, 0, user.user_id);
  if (rowObj) usersSh.getRange(rowObj.rowIndex, 7, 1, 2).setValues([['', 0]]);
  return { ok: true };
}

function handleChangePin_(user, body) {
  var oldPin = String(body.old_pin || '').trim();
  var newPin = String(body.new_pin || '').trim();
  var recovery = String(body.recovery_answer || '').trim().toLowerCase();
  if (newPin.length < 4) return { ok: false, error: 'নতুন PIN কমপক্ষে ৪ ডিজিটের দিন' };
  if (newPin === oldPin) return { ok: false, error: 'নতুন PIN অবশ্যই বর্তমান/অস্থায়ী PIN থেকে আলাদা হতে হবে' };

  var master = getMasterSS_();
  var usersSh = master.getSheetByName('Users');
  ensureUsersMustChangePinCol_(usersSh);
  var rowObj = findRowByCol_(usersSh, 0, user.user_id);
  if (!rowObj) return { ok: false, error: 'ইউজার পাওয়া যায়নি' };

  var r = rowObj.values;
  if (sha256Hex_(oldPin + ':' + r[4] + ':' + getPepper_()) !== String(r[3])) {
    return { ok: false, error: 'বর্তমান PIN সঠিক নয়' };
  }
  var newHash = sha256Hex_(newPin + ':' + r[4] + ':' + getPepper_());
  usersSh.getRange(rowObj.rowIndex, 4).setValue(newHash);
  if (recovery) {
    usersSh.getRange(rowObj.rowIndex, 6).setValue(sha256Hex_(recovery + ':' + r[4] + ':' + getPepper_()));
  }
  usersSh.getRange(rowObj.rowIndex, 10).setValue('no');
  return { ok: true, must_change_pin: false, message: 'PIN সফলভাবে পরিবর্তন হয়েছে ✓' };
}

function handleIssuePinReset_(adminUser, body) {
  var somityId = String(body.somity_id || '');
  var targetPhone = normalizePhone_(body.target_phone);
  var perm = requireRole_(adminUser.user_id, somityId, ['owner', 'admin']);
  if (!perm.ok) return perm;

  var code = String(Math.floor(100000 + Math.random() * 900000));
  var codeHash = sha256Hex_(code + ':' + targetPhone + ':' + getPepper_());
  var master = getMasterSS_();
  appendPlainTextRow_(master.getSheetByName('Pin_Resets'), [
    'RST_' + Date.now(), targetPhone, somityId, codeHash, adminUser.user_id, Date.now() + 3600000, 'no'
  ], [1]);

  return { ok: true, reset_code: code, expires_in_min: 60 };
}

function handleConfirmPinReset_(body) {
  var phone = normalizePhone_(body.phone);
  var newPin = String(body.new_pin || '').trim();
  var recoveryAnswer = String(body.recovery_answer || '').trim().toLowerCase();
  var resetCode = String(body.reset_code || '').trim();

  if (!phone || newPin.length < 4) return { ok: false, error: 'সঠিক নম্বর ও নতুন PIN দিন' };
  var throttle = checkLoginThrottle_(phone);
  if (!throttle.ok) return throttle;

  var master = getMasterSS_();
  var usersSh = master.getSheetByName('Users');
  var uRow = findRowByCol_(usersSh, 1, phone);
  if (!uRow) return { ok: false, error: 'অ্যাকাউন্ট পাওয়া যায়নি' };

  var r = uRow.values;
  var verified = false;
  if (recoveryAnswer && String(r[5])) {
    if (sha256Hex_(recoveryAnswer + ':' + r[4] + ':' + getPepper_()) === String(r[5])) {
      verified = true;
    }
  }
  if (!verified && resetCode) {
    var rstSh = master.getSheetByName('Pin_Resets');
    var rows = rstSh.getDataRange().getValues();
    var targetHash = sha256Hex_(resetCode + ':' + phone + ':' + getPepper_());
    var now = Date.now();
    for (var i = rows.length - 1; i >= 1; i--) {
      if (normalizePhone_(rows[i][1]) === phone && String(rows[i][6]) === 'no' && Number(rows[i][5]) > now && String(rows[i][3]) === targetHash) {
        rstSh.getRange(i + 1, 7).setValue('yes');
        verified = true;
        break;
      }
    }
  }

  if (!verified) { recordLoginFailure_(phone); return { ok: false, error: 'রিকভারি উত্তর বা এডমিন রিসেট কোড মেলেনি' }; }
  clearLoginFailure_(phone);
  var newHash = sha256Hex_(newPin + ':' + r[4] + ':' + getPepper_());
  ensureUsersMustChangePinCol_(usersSh);
  usersSh.getRange(uRow.rowIndex, 4).setValue(newHash);
  usersSh.getRange(uRow.rowIndex, 10).setValue('no');
  return { ok: true, message: 'PIN সফলভাবে রিসেট হয়েছে। এখন লগইন করুন।' };
}

function autoLinkShadowMembers_(master, phone, userId) {
  var memSh = master.getSheetByName('Memberships');
  var rows = memSh.getDataRange().getValues();
  var linked = 0;
  for (var i = 1; i < rows.length; i++) {
    if (normalizePhone_(rows[i][1]) === phone && !String(rows[i][2])) {
      var somityId = String(rows[i][3]);
      memSh.getRange(i + 1, 3).setValue(userId);
      try {
        var ctx = openSomityById_(somityId);
        if (ctx && ctx.ss) {
          var mSh = ctx.ss.getSheetByName('Members');
          var mRow = findRowByCol_(mSh, 2, phone);
          if (mRow && !String(mRow.values[1])) {
            mSh.getRange(mRow.rowIndex, 2).setValue(userId);
            mSh.getRange(mRow.rowIndex, 13).setValue(Date.now());
          }
        }
      } catch (e) {}
      linked++;
    }
  }
  return linked;
}

function getMasterSS_() {
  var id = PropertiesService.getScriptProperties().getProperty('FS_MASTER_SHEET_ID');
  if (!id) throw new Error('Master DB সেটআপ করা হয়নি। GAS এডিটরে setupMasterDatabase() রান করুন।');
  return SpreadsheetApp.openById(id);
}

function getPepper_() {
  return PropertiesService.getScriptProperties().getProperty('FS_PEPPER') || 'fs_default_pepper';
}

function getSuperAdminPhone_() {
  return normalizePhone_(PropertiesService.getScriptProperties().getProperty('FS_SUPER_ADMIN_PHONE') || DEFAULT_SUPER_ADMIN_PHONE_);
}

function isAppAdmin_(user) {
  if (!user || !user.phone) return false;
  return normalizePhone_(user.phone) === getSuperAdminPhone_();
}

function requireAppAdmin_(user) {
  if (!isAppAdmin_(user)) {
    return { ok: false, error: 'শুধু অ্যাপ অ্যাডমিন (Super Admin) এই অপারেশন চালাতে পারবেন।', code: 'FORBIDDEN' };
  }
  return { ok: true };
}

function requireAuth_(body) {
  var userId = String(body.user_id || '');
  var token = String(body.session_token || '');
  if (!userId || !token) return { ok: false, error: 'লগইন সেশন পাওয়া যায়নি', code: 'UNAUTH' };

  var master = getMasterSS_();
  var usersSh = master.getSheetByName('Users');
  var rowObj = findRowByCol_(usersSh, 0, userId);
  if (!rowObj) return { ok: false, error: 'অবৈধ সেশন', code: 'UNAUTH' };

  var r = rowObj.values;
  var now = Date.now();
  if (sha256Hex_(token) !== String(r[6]) || Number(r[7]) < now) {
    return { ok: false, error: 'সেশনের মেয়াদ শেষ হয়েছে, আবার লগইন করুন', code: 'UNAUTH' };
  }
  if (Number(r[7]) - now < SESSION_REFRESH_THRESHOLD_MS_) {
    usersSh.getRange(rowObj.rowIndex, 8).setValue(now + SESSION_TTL_MS_);
  }
  touchUserPresence_(String(r[0]), usersSh, rowObj.rowIndex, r.length >= 12 ? r[11] : 0);
  return {
    ok: true,
    user: { user_id: String(r[0]), phone: normalizePhone_(r[1]), name: String(r[2]) }
  };
}

function requireRole_(userId, somityId, allowedRoles) {
  if (!somityId) return { ok: false, error: 'সমিতি আইডি দেওয়া হয়নি' };
  var master = getMasterSS_();
  var somRow = findRowByCol_(master.getSheetByName('Somities'), 0, somityId);
  if (!somRow) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  var somStatus = String(somRow.values[7] || 'active');
  var somMeta = getSomityMetaByRow_(somRow.values);
  if (somStatus === 'suspended') {
    var suspMsg = 'এই সমিতিটি সাময়িকভাবে স্থগিত করা হয়েছে।' + (somMeta.suspend_reason ? (' কারণ: ' + somMeta.suspend_reason) : ' অ্যাপ অ্যাডমিনের সাথে যোগাযোগ করুন।');
    return { ok: false, error: suspMsg };
  }

  var rows = master.getSheetByName('Memberships').getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][2]) === userId && String(rows[i][3]) === somityId && String(rows[i][5]) === 'active') {
      var role = String(rows[i][4]);
      if (!allowedRoles || allowedRoles.indexOf(role) !== -1) {
        return { ok: true, role: role, somity_status: somStatus, somity_meta: somMeta };
      }
      return { ok: false, error: 'এই কাজের জন্য আপনার অনুমতি নেই (' + role + ')' };
    }
  }
  return { ok: false, error: 'আপনি এই সমিতির সক্রিয় সদস্য নন' };
}

function getDefaultRolePerms_(role) {
  var r = String(role || 'member');
  if (r === 'owner') {
    return { can_collect: true, can_approve_members: true, can_manage_loans: true, can_post_notice: true, can_manage_policy: true, can_view_audit: true, can_export_reports: true, can_manage_settings: true, can_void_ledger: true };
  }
  if (r === 'admin') {
    return { can_collect: true, can_approve_members: true, can_manage_loans: true, can_post_notice: true, can_manage_policy: true, can_view_audit: true, can_export_reports: true, can_manage_settings: true, can_void_ledger: true };
  }
  if (r === 'cashier') {
    return { can_collect: true, can_approve_members: false, can_manage_loans: true, can_post_notice: false, can_manage_policy: false, can_view_audit: true, can_export_reports: true, can_manage_settings: false, can_void_ledger: false };
  }
  if (r === 'officer') {
    return { can_collect: true, can_approve_members: false, can_manage_loans: false, can_post_notice: false, can_manage_policy: false, can_view_audit: false, can_export_reports: false, can_manage_settings: false, can_void_ledger: false };
  }
  if (r === 'auditor') {
    return { can_collect: false, can_approve_members: false, can_manage_loans: false, can_post_notice: false, can_manage_policy: false, can_view_audit: true, can_export_reports: true, can_manage_settings: false, can_void_ledger: false };
  }
  return { can_collect: false, can_approve_members: false, can_manage_loans: false, can_post_notice: false, can_manage_policy: false, can_view_audit: false, can_export_reports: false, can_manage_settings: false, can_void_ledger: false };
}

function resolveMemberPerms_(ss, userId, role) {
  var base = getDefaultRolePerms_(role);
  if (role === 'owner' || role === 'auditor') return base;
  try {
    var mSh = ss.getSheetByName('Members');
    var row = findRowByCol_(mSh, 1, userId);
    if (row && row.values.length >= 14 && row.values[13]) {
      var custom = JSON.parse(String(row.values[13]) || '{}');
      Object.keys(base).forEach(function(k) {
        if (typeof custom[k] === 'boolean') base[k] = custom[k];
      });
    }
  } catch (e) {}
  return base;
}

function openSomityById_(somityId) {
  var master = getMasterSS_();
  var rowObj = findRowByCol_(master.getSheetByName('Somities'), 0, somityId);
  if (!rowObj) return null;
  var r = rowObj.values;
  return {
    somity_id: String(r[0]),
    name: String(r[1]),
    invite_code: String(r[2]),
    sheet_id: String(r[3]),
    folder_id: String(r[4]),
    icon_url: String(r[5]),
    owner_id: String(r[6]),
    status: String(r[7]),
    ss: SpreadsheetApp.openById(String(r[3]))
  };
}

function listUserSomities_(master, userId) {
  var memRows = master.getSheetByName('Memberships').getDataRange().getValues();
  var somRows = master.getSheetByName('Somities').getDataRange().getValues();
  var somMap = {};
  for (var i = 1; i < somRows.length; i++) {
    somMap[String(somRows[i][0])] = {
      somity_id: String(somRows[i][0]),
      name: String(somRows[i][1]),
      invite_code: String(somRows[i][2]),
      icon_url: String(somRows[i][5]),
      owner_id: String(somRows[i][6]),
      status: String(somRows[i][7])
    };
  }
  var out = [];
  for (var j = 1; j < memRows.length; j++) {
    if (String(memRows[j][2]) === userId && String(memRows[j][5]) === 'active') {
      var s = somMap[String(memRows[j][3])];
      if (s && s.status !== 'deleted') {
        out.push({
          somity_id: s.somity_id,
          name: s.name,
          invite_code: s.invite_code,
          icon_url: s.icon_url,
          role: String(memRows[j][4]),
          status: s.status,
          joined_at: Number(memRows[j][6] || 0)
        });
      }
    }
  }
  return out;
}

function findRowByCol_(sheet, colIdx, value) {
  var data = sheet.getDataRange().getValues();
  var target = String(value);
  var normTarget = normalizePhone_(target);
  for (var i = 1; i < data.length; i++) {
    var cell = String(data[i][colIdx]);
    if (cell === target) {
      return { rowIndex: i + 1, values: data[i] };
    }
    if (normTarget.length >= 10 && normalizePhone_(cell) === normTarget) {
      return { rowIndex: i + 1, values: data[i] };
    }
  }
  return null;
}

function appendPlainTextRow_(sheet, rowValues, textColIndices) {
  var nextRow = sheet.getLastRow() + 1;
  var range = sheet.getRange(nextRow, 1, 1, rowValues.length);
  if (Array.isArray(textColIndices) && textColIndices.length) {
    textColIndices.forEach(function(idx) {
      if (idx >= 0 && idx < rowValues.length) {
        sheet.getRange(nextRow, idx + 1).setNumberFormat('@');
      }
    });
  }
  range.setValues([rowValues]);
}

function normalizePeriod_(val) {
  if (val === null || val === undefined || val === '') return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, 'Asia/Dhaka', 'yyyy-MM');
  }
  var s = String(val).trim().replace(/^'/, '');
  var m = s.match(/^(\d{4})-(\d{1,2})/);
  if (m) return m[1] + '-' + String(Number(m[2])).padStart(2, '0');
  var d = new Date(s);
  if (!isNaN(d.getTime())) {
    return Utilities.formatDate(d, 'Asia/Dhaka', 'yyyy-MM');
  }
  return s;
}

function padMemberNo_(val) {
  var raw = String(val === null || val === undefined ? '' : val).trim().replace(/^'/, '');
  if (!raw) return '001';
  if (/^\d+$/.test(raw)) return raw.padStart(3, '0');
  return raw;
}

function normalizePhone_(p) {
  var d = String(p || '').replace(/[^0-9]/g, '');
  if (d.length === 13 && d.indexOf('880') === 0) d = '0' + d.slice(3);
  if (d.length === 10 && d.indexOf('1') === 0) d = '0' + d;
  return d;
}

function sha256Hex_(input) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(input), Utilities.Charset.UTF_8);
  return bytes.map(function(b) {
    var v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function safeJson_(raw, fallback) {
  if (raw === null || raw === undefined || raw === '') return fallback;
  if (typeof raw === 'object') return raw;
  try {
    var parsed = JSON.parse(String(raw));
    return parsed === null || parsed === undefined ? fallback : parsed;
  } catch (e) {
    return fallback;
  }
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function withSomityLock_(somityId, fn) {
  var sid = String(somityId || '').trim();
  if (!sid) return withLock_(fn);
  var cache = CacheService.getScriptCache();
  var key = 'slock_' + sid;
  var token = Utilities.getUuid();
  var deadline = Date.now() + 12000;
  var acquired = false;
  while (Date.now() < deadline) {
    if (!cache.get(key)) {
      try { cache.put(key, token, 25); } catch (e) {}
      if (cache.get(key) === token) { acquired = true; break; }
    }
    Utilities.sleep(150);
  }
  if (!acquired) return withLock_(fn);
  try {
    return fn();
  } finally {
    try { if (cache.get(key) === token) cache.remove(key); } catch (e2) {}
  }
}

function markHumanSheetsDirty_(somityId) {
  var sid = String(somityId || '').trim();
  if (!sid) return;
  try { CacheService.getScriptCache().put('hs_dirty_' + sid, '1', 21600); } catch (e) {}
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function keepWarm_() {
  try {
    CacheService.getScriptCache().put('fs_warm_ts', String(Date.now()), 900);
  } catch (e) {}
}

function setupKeepWarmTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'keepWarm_') {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  ScriptApp.newTrigger('keepWarm_').timeBased().everyMinutes(10).create();
  return { ok: true, message: 'GAS Keep-Warm 10-min trigger activated' };
}
