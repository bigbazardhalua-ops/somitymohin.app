/**
 * SuperAdminService.gs - Tier 1 App Super Admin Control Center (Server-Side Configured)
 */

function defaultGlobalAppConfig_() {
  return {
    feature_flags: {
      allow_somity_create: true,
      require_somity_approval: false,
      enable_chat: true,
      enable_tan_somity: true,
      enable_dps_fdr: true,
      enable_officer_mode: true,
      enable_investments: true,
      maintenance_mode: false
    },
    broadcast_notice: '',
    apk_update: {
      latest_version: FS_VERSION_,
      min_version: '1.0.0',
      update_mode: 'optional',
      download_url: '',
      changelog: ''
    }
  };
}

function ensureGlobalAppConfig_(master) {
  var sh = master.getSheetByName('App_Config');
  if (!sh) {
    sh = master.insertSheet('App_Config');
    sh.appendRow(['key', 'value_json', 'updated_at', 'updated_by']);
    sh.setFrozenRows(1);
  }
  var row = findRowByCol_(sh, 0, 'global_config');
  if (!row) {
    var def = defaultGlobalAppConfig_();
    sh.appendRow(['global_config', JSON.stringify(def), Date.now(), 'system']);
    return def;
  }
  try {
    var parsed = JSON.parse(String(row.values[1] || '{}'));
    var base = defaultGlobalAppConfig_();
    return {
      feature_flags: Object.assign(base.feature_flags, parsed.feature_flags || {}),
      broadcast_notice: String(parsed.broadcast_notice || ''),
      apk_update: Object.assign(base.apk_update, parsed.apk_update || {})
    };
  } catch (e) {
    return defaultGlobalAppConfig_();
  }
}

function getPublicAppConfig_(master) {
  var cache = CacheService.getScriptCache();
  try {
    var hit = cache.get('fs_pub_app_cfg');
    if (hit) return JSON.parse(hit);
  } catch (e) {}
  var cfg = ensureGlobalAppConfig_(master);
  var out = {
    feature_flags: cfg.feature_flags,
    broadcast_notice: cfg.broadcast_notice,
    apk_update: cfg.apk_update
  };
  try { cache.put('fs_pub_app_cfg', JSON.stringify(out), 60); } catch (e) {}
  return out;
}

function clearAdminOverviewCache_() {
  try { CacheService.getScriptCache().remove('fs_sa_overview_v1'); } catch (e) {}
}

function handleAppAdminOverview_(user, body) {
  var gate = requireAppAdmin_(user);
  if (!gate.ok) return gate;

  var bOffset = Math.max(0, Number((body && body.branch_offset) || 0));
  var bLimit = Math.max(10, Math.min(100, Number((body && body.branch_limit) || 50)));
  var cache = CacheService.getScriptCache();
  if (bOffset === 0 && bLimit === 50) {
    try {
      var hit = cache.get('fs_sa_overview_v1');
      if (hit) return JSON.parse(hit);
    } catch (e) {}
  }

  var master = getMasterSS_();
  var uRows = master.getSheetByName('Users').getDataRange().getValues();
  var sRows = master.getSheetByName('Somities').getDataRange().getValues();
  var mRows = master.getSheetByName('Memberships').getDataRange().getValues();

  var ownerNameMap = {};
  for (var u = 1; u < uRows.length; u++) {
    ownerNameMap[String(uRows[u][0])] = String(uRows[u][2]) + ' (' + normalizePhone_(uRows[u][1]) + ')';
  }
  var memCountBySom = {};
  for (var m = 1; m < mRows.length; m++) {
    if (String(mRows[m][5]) === 'active') {
      var sid = String(mRows[m][3]);
      memCountBySom[sid] = (memCountBySom[sid] || 0) + 1;
    }
  }

  var somities = [];
  var activeCount = 0, pendingCount = 0, suspendedCount = 0;
  for (var i = 1; i < sRows.length; i++) {
    var st = String(sRows[i][7] || 'active');
    if (st === 'active') activeCount++;
    else if (st === 'pending') pendingCount++;
    else if (st === 'suspended') suspendedCount++;
    var id = String(sRows[i][0]);
    somities.push({
      somity_id: id,
      name: String(sRows[i][1]),
      invite_code: String(sRows[i][2]),
      owner_id: String(sRows[i][6]),
      owner_label: ownerNameMap[String(sRows[i][6])] || String(sRows[i][6]),
      member_count: memCountBySom[id] || 0,
      status: st,
      created_at: Number(sRows[i][8] || 0)
    });
  }

  var handovers = listAllHandoverRequests_(master);
  var pendingHo = handovers.filter(function(h) { return h.status === 'pending'; }).length;
  var restores = listAllRestoreRequests_(master);
  var pendingRst = restores.filter(function(r) { return r.status === 'pending'; }).length;
  var quotas = listAllQuotaRequests_(master);
  var pendingQta = quotas.filter(function(q) { return q.status === 'pending'; }).length;
  var phoneReqs = listAllPhoneChangeRequests_(master);
  var pendingPh = phoneReqs.filter(function(p) { return p.status === 'pending'; }).length;
  var crashLogs = listRecentCrashLogs_(master, 25);

  var payload = {
    ok: true,
    version: FS_VERSION_,
    stats: {
      total_users: Math.max(0, uRows.length - 1),
      total_somities: somities.length,
      active_somities: activeCount,
      pending_somities: pendingCount,
      suspended_somities: suspendedCount,
      pending_handovers: pendingHo,
      pending_restores: pendingRst,
      pending_quotas: pendingQta,
      pending_phone_changes: pendingPh,
      crash_logs_count: crashLogs.length
    },
    app_config: ensureGlobalAppConfig_(master),
    somities: somities.slice(bOffset, bOffset + bLimit),
    somities_paging: {
      offset: bOffset,
      limit: bLimit,
      total: somities.length,
      has_more: (bOffset + bLimit) < somities.length
    },
    handover_requests: handovers,
    restore_requests: restores,
    quota_requests: quotas,
    phone_change_requests: phoneReqs,
    crash_logs: crashLogs
  };
  if (bOffset === 0 && bLimit === 50) {
    try {
      var jsonStr = JSON.stringify(payload);
      if (jsonStr.length < 95000) cache.put('fs_sa_overview_v1', jsonStr, 30);
    } catch (e) {}
  }
  return payload;
}

function handleAppAdminUpdateConfig_(user, body) {
  var gate = requireAppAdmin_(user);
  if (!gate.ok) return gate;

  var master = getMasterSS_();
  var cur = ensureGlobalAppConfig_(master);
  var patch = body.app_config || {};

  if (patch.feature_flags && typeof patch.feature_flags === 'object') {
    cur.feature_flags = Object.assign(cur.feature_flags, patch.feature_flags);
  }
  if (patch.broadcast_notice !== undefined) {
    cur.broadcast_notice = String(patch.broadcast_notice || '').slice(0, 500);
  }
  if (patch.apk_update && typeof patch.apk_update === 'object') {
    cur.apk_update = Object.assign(cur.apk_update, {
      latest_version: String(patch.apk_update.latest_version || cur.apk_update.latest_version).trim(),
      min_version: String(patch.apk_update.min_version || cur.apk_update.min_version).trim(),
      update_mode: patch.apk_update.update_mode === 'mandatory' ? 'mandatory' : 'optional',
      download_url: String(patch.apk_update.download_url || '').trim(),
      changelog: String(patch.apk_update.changelog || '').slice(0, 400)
    });
  }

  var sh = master.getSheetByName('App_Config');
  var row = findRowByCol_(sh, 0, 'global_config');
  var now = Date.now();
  if (row) sh.getRange(row.rowIndex, 2, 1, 3).setValues([[JSON.stringify(cur), now, user.user_id]]);
  else sh.appendRow(['global_config', JSON.stringify(cur), now, user.user_id]);

  try { CacheService.getScriptCache().remove('fs_pub_app_cfg'); } catch (e) {}
  clearAdminOverviewCache_();
  return { ok: true, app_config: cur, message: 'গ্লোবাল অ্যাপ কনফিগারেশন সেভ হয়েছে ✓' };
}

function handleAppAdminSetSomityStatus_(user, body) {
  var gate = requireAppAdmin_(user);
  if (!gate.ok) return gate;

  var somityId = String(body.somity_id || '');
  var nextStatus = String(body.status || 'active');
  if (['active', 'pending', 'suspended'].indexOf(nextStatus) === -1) {
    return { ok: false, error: 'অবৈধ স্ট্যাটাস' };
  }
  var master = getMasterSS_();
  var sSh = master.getSheetByName('Somities');
  var row = findRowByCol_(sSh, 0, somityId);
  if (!row) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  sSh.getRange(row.rowIndex, 8).setValue(nextStatus);
  clearAdminOverviewCache_();
  return { ok: true, somity_id: somityId, status: nextStatus, message: 'সমিতির স্ট্যাটাস আপডেট হয়েছে (' + nextStatus + ')' };
}

function handleAppAdminSheetFixer_(user, body) {
  var gate = requireAppAdmin_(user);
  if (!gate.ok) return gate;

  var t0 = Date.now();
  var offset = Math.max(0, Number((body && body.offset) || 0));
  var limit = Math.max(1, Math.min(25, Number((body && body.limit) || 10)));
  var master = getMasterSS_();

  var fixedSomities = 0;
  var fixedLedgerCells = 0;
  var fixedMemberCells = 0;
  var pruneRes = { pruned: 0, bytes: 0 };

  // Run master-level migrations & ScriptProperties cleanup only on the first batch (offset === 0)
  if (offset === 0) {
    ensureGlobalAppConfig_(master);
    ensureMemberInvitesSheet_(master);
    ensureCrashLogsSheet_(master);
    ensurePhoneChangeReqSheet_(master);
    var uSh = master.getSheetByName('Users');
    if (uSh) ensureUsersMustChangePinCol_(uSh);
    if (uSh && uSh.getLastRow() >= 2) {
      var uVals = uSh.getRange(2, 2, uSh.getLastRow() - 1, 1).getValues();
      uSh.getRange(2, 2, uVals.length, 1).setNumberFormat('@');
      var fixedPhones = uVals.map(function(r) { return [normalizePhone_(r[0])]; });
      uSh.getRange(2, 2, fixedPhones.length, 1).setValues(fixedPhones);
    }
    pruneRes = pruneStalePingProperties_(true);
  }

  var sRows = master.getSheetByName('Somities').getDataRange().getValues();
  var totalSomities = Math.max(0, sRows.length - 1);
  var startIdx = 1 + offset;
  var endIdx = Math.min(sRows.length, startIdx + limit);
  var processed = 0;

  for (var i = startIdx; i < endIdx; i++) {
    // Hard 210s time guard -> NEVER hits GAS 6-minute execution timeout even on 200+ somities!
    if (Date.now() - t0 > 210000) break;
    processed++;
    var sheetId = String(sRows[i][3] || '');
    if (!sheetId) continue;
    try {
      var ss = SpreadsheetApp.openById(sheetId);
      ensureFinanceGovTabs_(ss);

      var mSh = ss.getSheetByName('Members');
      if (mSh && mSh.getLastRow() >= 1) {
        if (mSh.getLastColumn() < 14 || String(mSh.getRange(1, 14).getValue()) !== 'perms_json') {
          mSh.getRange(1, 14).setValue('perms_json');
        }
        if (mSh.getLastRow() >= 2) {
          var mCount = mSh.getLastRow() - 1;
          mSh.getRange(2, 3, mCount, 1).setNumberFormat('@');
          mSh.getRange(2, 5, mCount, 1).setNumberFormat('@');
          var phones = mSh.getRange(2, 3, mCount, 1).getValues();
          var mNos = mSh.getRange(2, 5, mCount, 1).getValues();
          mSh.getRange(2, 3, mCount, 1).setValues(phones.map(function(r) { return [normalizePhone_(r[0])]; }));
          mSh.getRange(2, 5, mCount, 1).setValues(mNos.map(function(r) { fixedMemberCells++; return [padMemberNo_(r[0])]; }));
        }
      }

      var lSh = ss.getSheetByName('Ledger');
      if (lSh && lSh.getLastRow() >= 2) {
        var lCount = lSh.getLastRow() - 1;
        var pRange = lSh.getRange(2, 7, lCount, 1);
        var pVals = pRange.getValues();
        pRange.setNumberFormat('@');
        var outPeriods = pVals.map(function(r) {
          var norm = normalizePeriod_(r[0]);
          if (norm !== String(r[0])) fixedLedgerCells++;
          return [norm];
        });
        pRange.setValues(outPeriods);
      }

      fixedSomities++;
    } catch (e) {}
  }

  var nextOffset = offset + processed;
  var hasMore = nextOffset < totalSomities;
  if (!hasMore) clearAdminOverviewCache_();

  return {
    ok: true,
    offset: offset,
    next_offset: nextOffset,
    total_somities: totalSomities,
    has_more: hasMore,
    pruned_ping_keys: pruneRes.pruned,
    ping_storage_kb: Math.round((pruneRes.bytes || 0) / 1024),
    fixed_somities: fixedSomities,
    fixed_ledger_periods: fixedLedgerCells,
    fixed_member_nos: fixedMemberCells,
    message: hasMore
      ? ('ব্যাচ সম্পন্ন (' + nextOffset + '/' + totalSomities + 'টি সমিতি)...')
      : ('শিট ফিক্সার সম্পন্ন: ' + totalSomities + 'টি সমিতির শিট যাচাই ও ফরম্যাট ঠিক করা হয়েছে ✓')
  };
}

function handleAppAdminGlobalBackup_(user, body) {
  var gate = requireAppAdmin_(user);
  if (!gate.ok) return gate;

  if (body && body.somity_id) {
    var ctx = openSomityById_(String(body.somity_id));
    if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
    var somFolder = DriveApp.getFolderById(ctx.folder_id);
    var sbIter = somFolder.getFoldersByName('Backups');
    var sbFolder = sbIter.hasNext() ? sbIter.next() : somFolder.createFolder('Backups');
    var sSnap = buildSnapshotObject_(ctx.ss, ctx.somity_id, user);
    var sStamp = Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyyMMdd_HHmmss');
    var sFileName = 'admin_backup_' + sStamp + '.json';
    var sFile = sbFolder.createFile(sFileName, JSON.stringify(sSnap), MimeType.PLAIN_TEXT);
    return { ok: true, file_id: sFile.getId(), file_name: sFileName, message: 'সমিতি ব্যাকআপ সেভ হয়েছে: ' + sFileName };
  }

  var master = getMasterSS_();
  var rootId = PropertiesService.getScriptProperties().getProperty('FS_ROOT_FOLDER_ID');
  var rootFolder = DriveApp.getFolderById(rootId);
  var bkIter = rootFolder.getFoldersByName('Master_Backups');
  var bkFolder = bkIter.hasNext() ? bkIter.next() : rootFolder.createFolder('Master_Backups');

  var snap = { version: FS_VERSION_, exported_at: Date.now(), exported_by: user.name, tabs: {} };
  ['Users', 'Somities', 'Memberships', 'Join_Requests', 'App_Config'].forEach(function(t) {
    var sh = master.getSheetByName(t);
    snap.tabs[t] = sh ? sh.getDataRange().getValues() : [];
  });

  var stamp = Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyyMMdd_HHmmss');
  var fileName = 'master_backup_' + stamp + '.json';
  var file = bkFolder.createFile(fileName, JSON.stringify(snap), MimeType.PLAIN_TEXT);

  var files = [];
  var it = bkFolder.getFiles();
  while (it.hasNext()) {
    var f = it.next();
    if (f.getName().indexOf('master_backup_') === 0) files.push(f);
  }
  files.sort(function(a, b) { return b.getDateCreated().getTime() - a.getDateCreated().getTime(); });
  for (var k = 7; k < files.length; k++) {
    try { files[k].setTrashed(true); } catch (e) {}
  }

  return { ok: true, file_id: file.getId(), file_name: fileName, message: 'মাস্টার ডাটাবেস ব্যাকআপ সেভ হয়েছে: ' + fileName };
}

function handleCiPublishApk_(body) {
  // Strictly authenticated via private GAS Script ID (never exposed in client app or Web App URL)
  var reqScriptId = String(body.script_id || '').trim();
  var actualScriptId = '';
  try { actualScriptId = ScriptApp.getScriptId(); } catch (e) {}
  if (!actualScriptId || reqScriptId !== actualScriptId) {
    return { ok: false, error: 'Unauthorized CI publish request', code: 'FORBIDDEN' };
  }

  var props = PropertiesService.getScriptProperties();
  var extraSecret = props.getProperty('FS_CI_SECRET');
  if (extraSecret && String(body.ci_secret || '') !== extraSecret) {
    return { ok: false, error: 'Invalid CI publish secret', code: 'FORBIDDEN' };
  }

  var b64 = String(body.apk_base64 || '').replace(/\s+/g, '');
  if (!b64 || b64.length < 1000) {
    return { ok: false, error: 'Missing or invalid APK payload' };
  }
  var bytes = Utilities.base64Decode(b64);
  if (!bytes || bytes.length < 50000 || bytes[0] !== 80 || bytes[1] !== 75) {
    return { ok: false, error: 'Invalid APK signature (expected ZIP/PK header)' };
  }

  var rawVer = String(body.version || FS_VERSION_).replace(/^v/i, '').trim() || FS_VERSION_;
  var updateMode = String(body.update_mode || 'optional') === 'mandatory' ? 'mandatory' : 'optional';
  var changelog = String(body.changelog || '').trim().slice(0, 400);

  var rootId = props.getProperty('FS_ROOT_FOLDER_ID');
  var rootFolder = rootId ? DriveApp.getFolderById(rootId) : DriveApp.getRootFolder();
  var relIter = rootFolder.getFoldersByName('APK_Releases');
  var relFolder = relIter.hasNext() ? relIter.next() : rootFolder.createFolder('APK_Releases');

  var fileName = 'Friends_Somity_v' + rawVer + '.apk';
  var blob = Utilities.newBlob(bytes, 'application/vnd.android.package-archive', fileName);
  var apkFile = relFolder.createFile(blob);
  try {
    apkFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {}

  // Storage-safe rotation: keep only the latest 3 APK releases in Drive
  var apkFiles = [];
  var fIt = relFolder.getFiles();
  while (fIt.hasNext()) {
    var f = fIt.next();
    if (f.getName().indexOf('.apk') !== -1) apkFiles.push(f);
  }
  apkFiles.sort(function(a, b) { return b.getDateCreated().getTime() - a.getDateCreated().getTime(); });
  for (var k = 3; k < apkFiles.length; k++) {
    try { apkFiles[k].setTrashed(true); } catch (e) {}
  }

  var directUrl = 'https://drive.usercontent.google.com/download?id=' + apkFile.getId() + '&export=download&confirm=t';
  var master = getMasterSS_();
  var cur = ensureGlobalAppConfig_(master);
  cur.apk_update = Object.assign(cur.apk_update || {}, {
    latest_version: rawVer,
    min_version: updateMode === 'mandatory' ? rawVer : (cur.apk_update && cur.apk_update.min_version ? cur.apk_update.min_version : '1.0.0'),
    update_mode: updateMode,
    download_url: directUrl,
    changelog: changelog || ('নতুন ভার্সন v' + rawVer + ' — পারফরম্যান্স উন্নতি ও বাগ ফিক্স'),
    size_bytes: bytes.length,
    published_at: Date.now()
  });

  var sh = master.getSheetByName('App_Config');
  var row = findRowByCol_(sh, 0, 'global_config');
  var now = Date.now();
  if (row) sh.getRange(row.rowIndex, 2, 1, 3).setValues([[JSON.stringify(cur), now, 'ci_release_bot']]);
  else sh.appendRow(['global_config', JSON.stringify(cur), now, 'ci_release_bot']);

  try { CacheService.getScriptCache().remove('fs_pub_app_cfg'); } catch (e) {}
  clearAdminOverviewCache_();
  return {
    ok: true,
    version: rawVer,
    update_mode: updateMode,
    size_bytes: bytes.length,
    download_url: directUrl,
    file_name: fileName,
    message: 'v' + rawVer + ' APK ড্রাইভে পাবলিশ ও ইন-অ্যাপ আপডেট সক্রিয় হয়েছে ✓'
  };
}

/* ==================== REMOTE CRASH & ERROR LOGGING (v2.0.7) ==================== */

function ensureCrashLogsSheet_(master) {
  var sh = master.getSheetByName('Crash_Logs');
  if (!sh) {
    sh = master.insertSheet('Crash_Logs');
    sh.appendRow(['log_id', 'ts', 'user_id', 'app_version', 'source', 'message', 'stack']);
    sh.setFrozenRows(1);
  }
  return sh;
}

function listRecentCrashLogs_(master, limit) {
  var sh = ensureCrashLogsSheet_(master);
  var rows = sh.getDataRange().getValues();
  var out = [];
  var maxN = Math.max(1, Number(limit || 25));
  for (var i = rows.length - 1; i >= 1 && out.length < maxN; i--) {
    out.push({
      log_id: String(rows[i][0] || ''),
      ts: Number(rows[i][1] || 0),
      user_id: String(rows[i][2] || ''),
      app_version: String(rows[i][3] || ''),
      source: String(rows[i][4] || 'runtime'),
      message: String(rows[i][5] || ''),
      stack: String(rows[i][6] || '')
    });
  }
  return out;
}

function handleClientErrorReport_(user, body) {
  var cache = CacheService.getScriptCache();
  var rKey = 'err_rl_' + user.user_id;
  var sent = Number(cache.get(rKey) || 0);
  if (sent >= 15) return { ok: false, error: 'অতিরিক্ত রিপোর্ট সীমা পূর্ণ হয়েছে, পরে চেষ্টা করুন' };
  cache.put(rKey, String(sent + 1), 3600);

  var items = Array.isArray(body.logs) ? body.logs.slice(0, 10) : [{
    source: body.source || 'runtime',
    message: body.message || 'Unknown error',
    stack: body.stack || '',
    ts: Date.now()
  }];
  var master = getMasterSS_();
  var sh = ensureCrashLogsSheet_(master);
  var appVer = String(body.app_version || FS_VERSION_).slice(0, 20);
  var added = 0;
  items.forEach(function(it) {
    if (!it || !it.message) return;
    // Zero-PII sanitization: strip 11-digit BD phone numbers from error traces
    var safeMsg = String(it.message || '').replace(/01[3-9]\d{8}/g, '[PHONE]').slice(0, 260);
    var safeStack = String(it.stack || '').replace(/01[3-9]\d{8}/g, '[PHONE]').slice(0, 360);
    sh.appendRow([
      'CL_' + Date.now() + '_' + added,
      Number(it.ts || Date.now()),
      user.user_id,
      appVer,
      String(it.source || 'runtime').slice(0, 50),
      safeMsg,
      safeStack
    ]);
    added++;
  });
  if (sh.getLastRow() > 501) {
    sh.deleteRows(2, sh.getLastRow() - 501);
  }
  clearAdminOverviewCache_();
  return { ok: true, saved: added, message: added + 'টি এরর লগ সার্ভারে পাঠানো হয়েছে ✓' };
}

function handleAdminClearCrashLogs_(user) {
  var gate = requireAppAdmin_(user);
  if (!gate.ok) return gate;
  var master = getMasterSS_();
  var sh = ensureCrashLogsSheet_(master);
  if (sh.getLastRow() > 1) {
    sh.deleteRows(2, sh.getLastRow() - 1);
  }
  clearAdminOverviewCache_();
  return { ok: true, message: 'সব ক্র্যাশ লগ পরিষ্কার করা হয়েছে ✓' };
}
