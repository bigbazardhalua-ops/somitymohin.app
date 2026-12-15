/**
 * BackupService.gs - v1.8.0 8-Slot Smart Drive Backups (Last Month 1 + Current Month Days 7/15/21 + Today 6-Hour x4)
 * & App Super Admin Approval-Gated Restore (All 17 Tabs Intact)
 */

var BACKUP_TABS_ = [
  'Meta_Settings', 'Policies', 'Policy_Acks', 'Members', 'Ledger',
  'Loans', 'Accounts_Summary', 'Schemes_And_Tan', 'Chat_Messages', 'Audit_Log',
  'Payment_Channels', 'Payment_Requests', 'Bank_Requests',
  'Bank_Accounts', 'Bank_Txns', 'Investments_And_Land', 'Governance_Records', 'Loan_Requests'
];

function getSomityBackupFolder_(ctx) {
  var somFolder = DriveApp.getFolderById(ctx.folder_id);
  var iter = somFolder.getFoldersByName('Backups');
  return iter.hasNext() ? iter.next() : somFolder.createFolder('Backups');
}

function getDhakaParts_(dateObj) {
  var d = dateObj || new Date();
  var ym = Utilities.formatDate(d, 'Asia/Dhaka', 'yyyy-MM');
  var ymd = Utilities.formatDate(d, 'Asia/Dhaka', 'yyyyMMdd');
  var day = Number(Utilities.formatDate(d, 'Asia/Dhaka', 'dd'));
  var hour = Number(Utilities.formatDate(d, 'Asia/Dhaka', 'HH'));
  var slotHour = Math.floor(hour / 6) * 6;
  var slotStr = (slotHour < 10 ? '0' : '') + slotHour;

  var y = Number(ym.slice(0, 4));
  var m = Number(ym.slice(5, 7));
  var prevY = m === 1 ? (y - 1) : y;
  var prevM = m === 1 ? 12 : (m - 1);
  var prevYm = prevY + '-' + (prevM < 10 ? '0' : '') + prevM;

  return { ym: ym, prevYm: prevYm, ymd: ymd, day: day, slotStr: slotStr };
}

function upsertDriveJsonFile_(folder, fileName, jsonStr) {
  var it = folder.getFilesByName(fileName);
  var kept = null;
  while (it.hasNext()) {
    var f = it.next();
    if (!kept) {
      f.setContent(jsonStr);
      kept = f;
    } else {
      try { f.setTrashed(true); } catch (e) {}
    }
  }
  if (!kept) {
    kept = folder.createFile(fileName, jsonStr, MimeType.PLAIN_TEXT);
  }
  return kept;
}

function classifyBackupName_(name) {
  var s = String(name || '');
  if (s.indexOf('bk_h') === 0) return { slot_type: 'today_6h', slot_label: 'আজকের ৬-ঘণ্টা ব্যাকআপ' };
  if (s.indexOf('bk_m07_') === 0) return { slot_type: 'month_day', slot_label: 'চলতি মাস (৭ তারিখ)' };
  if (s.indexOf('bk_m15_') === 0) return { slot_type: 'month_day', slot_label: 'চলতি মাস (১৫ তারিখ)' };
  if (s.indexOf('bk_m21_') === 0) return { slot_type: 'month_day', slot_label: 'চলতি মাস (২১ তারিখ)' };
  if (s.indexOf('bk_last_month_') === 0) return { slot_type: 'last_month', slot_label: 'গত মাসের ব্যাকআপ' };
  if (s.indexOf('pre_restore_safety_') === 0) return { slot_type: 'safety', slot_label: 'রিস্টোর পূর্ববর্তী সেফটি' };
  return { slot_type: 'legacy', slot_label: 'আর্কাইভ ব্যাকআপ' };
}

function saveSmart8SlotBackup_(ctx, user, explicitPrefix) {
  var bkFolder = getSomityBackupFolder_(ctx);
  var snapshot = buildSnapshotObject_(ctx.ss, ctx.somity_id, user);
  var jsonStr = JSON.stringify(snapshot);
  var p = getDhakaParts_(new Date());

  if (explicitPrefix && explicitPrefix !== 'backup_') {
    var stamp = Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyyMMdd_HHmmss');
    var sName = explicitPrefix + stamp + '.json';
    var sFile = bkFolder.createFile(sName, jsonStr, MimeType.PLAIN_TEXT);
    rotatePrefixFiles_(bkFolder, explicitPrefix, 2);
    return { ok: true, file_id: sFile.getId(), file_name: sName, slot_type: 'safety', created_at: Date.now() };
  }

  var todaySlotName = 'bk_h' + p.slotStr + '_' + p.ymd + '.json';
  var primaryFile = upsertDriveJsonFile_(bkFolder, todaySlotName, jsonStr);

  if (p.day === 7 || p.day === 15 || p.day === 21) {
    var dPad = p.day < 10 ? ('0' + p.day) : String(p.day);
    var mName = 'bk_m' + dPad + '_' + p.ym + '.json';
    upsertDriveJsonFile_(bkFolder, mName, jsonStr);
  }

  var lastMoName = 'bk_last_month_' + p.prevYm + '.json';
  if (!bkFolder.getFilesByName(lastMoName).hasNext()) {
    var prevFiles = [];
    var itPrev = bkFolder.getFiles();
    while (itPrev.hasNext()) {
      var pf = itPrev.next();
      if (pf.getName().indexOf(p.prevYm) !== -1 && pf.getName().indexOf('bk_m') === 0) prevFiles.push(pf);
    }
    if (prevFiles.length) {
      prevFiles.sort(function(a, b) { return b.getDateCreated().getTime() - a.getDateCreated().getTime(); });
      try {
        bkFolder.createFile(lastMoName, prevFiles[0].getBlob().getDataAsString(), MimeType.PLAIN_TEXT);
      } catch (e) {}
    } else if (p.day <= 3) {
      upsertDriveJsonFile_(bkFolder, lastMoName, jsonStr);
    }
  }

  pruneSmartBackupSlots_(bkFolder, p);

  var bkTs = Date.now();
  try { patchSomityMeta_(getMasterSS_(), ctx.somity_id, { last_backup_at: bkTs }); clearAdminOverviewCache_(); } catch (eB) {}
  return {
    ok: true,
    file_id: primaryFile.getId(),
    file_name: todaySlotName,
    slot_type: 'today_6h',
    created_at: bkTs,
    message: 'স্মার্ট ব্যাকআপ সংরক্ষিত হয়েছে (' + todaySlotName + ') ✓'
  };
}

function pruneSmartBackupSlots_(bkFolder, p) {
  var it = bkFolder.getFiles();
  var keepLastMo = [];
  var safetyFiles = [];
  while (it.hasNext()) {
    var f = it.next();
    var nm = f.getName();
    if (nm.indexOf('.json') === -1) continue;

    if (nm.indexOf('bk_h') === 0) {
      if (nm.indexOf('_' + p.ymd + '.json') === -1) {
        try { f.setTrashed(true); } catch (e) {}
      }
      continue;
    }
    if (nm.indexOf('bk_m07_') === 0 || nm.indexOf('bk_m15_') === 0 || nm.indexOf('bk_m21_') === 0) {
      if (nm.indexOf('_' + p.ym + '.json') === -1) {
        try { f.setTrashed(true); } catch (e) {}
      }
      continue;
    }
    if (nm.indexOf('bk_last_month_') === 0) {
      keepLastMo.push(f);
      continue;
    }
    if (nm.indexOf('pre_restore_safety_') === 0) {
      safetyFiles.push(f);
      continue;
    }
    if (nm.indexOf('backup_') === 0) {
      try { f.setTrashed(true); } catch (e) {}
    }
  }

  keepLastMo.sort(function(a, b) { return b.getDateCreated().getTime() - a.getDateCreated().getTime(); });
  for (var i = 1; i < keepLastMo.length; i++) { try { keepLastMo[i].setTrashed(true); } catch (e) {} }

  safetyFiles.sort(function(a, b) { return b.getDateCreated().getTime() - a.getDateCreated().getTime(); });
  for (var j = 2; j < safetyFiles.length; j++) { try { safetyFiles[j].setTrashed(true); } catch (e) {} }
}

function rotatePrefixFiles_(folder, prefix, keepMax) {
  var arr = [];
  var it = folder.getFiles();
  while (it.hasNext()) {
    var f = it.next();
    if (f.getName().indexOf(prefix) === 0) arr.push(f);
  }
  arr.sort(function(a, b) { return b.getDateCreated().getTime() - a.getDateCreated().getTime(); });
  for (var i = keepMax; i < arr.length; i++) {
    try { arr[i].setTrashed(true); } catch (e) {}
  }
}

function runScheduledSmartBackups() {
  var master = getMasterSS_();
  var sRows = master.getSheetByName('Somities').getDataRange().getValues();
  var sysUser = { user_id: 'system_cron', name: 'অটো-ব্যাকআপ' };
  var count = 0;
  for (var i = 1; i < sRows.length; i++) {
    if (String(sRows[i][7]) !== 'active') continue;
    try {
      var ctx = openSomityById_(String(sRows[i][0]));
      if (ctx) {
        saveSmart8SlotBackup_(ctx, sysUser, '');
        count++;
      }
    } catch (e) {}
  }
  Logger.log('Scheduled 8-Slot Smart Backups completed for ' + count + ' somities.');
  return { ok: true, count: count };
}

function handleBackupCreate_(user, body) {
  var somityId = String(body.somity_id || '');
  if (!isAppAdmin_(user)) {
    var perm = requireRole_(user.user_id, somityId, ['owner']);
    if (!perm.ok) return perm;
  }
  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };
  return saveSmart8SlotBackup_(ctx, user, String(body.prefix || ''));
}

function handleBackupList_(user, body) {
  var somityId = String(body.somity_id || '');
  if (!isAppAdmin_(user)) {
    var perm = requireRole_(user.user_id, somityId, ['owner']);
    if (!perm.ok) return perm;
  }
  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };

  var list = [];
  var foldersToScan = [getSomityBackupFolder_(ctx), DriveApp.getFolderById(ctx.folder_id)];
  var seenIds = {};
  foldersToScan.forEach(function(folder) {
    var iter = folder.getFiles();
    while (iter.hasNext()) {
      var f = iter.next();
      var fid = f.getId();
      if (seenIds[fid] || f.getName().indexOf('.json') === -1) continue;
      seenIds[fid] = true;
      var meta = classifyBackupName_(f.getName());
      list.push({
        file_id: fid,
        name: f.getName(),
        slot_type: meta.slot_type,
        slot_label: meta.slot_label,
        size: f.getSize(),
        created_at: f.getLastUpdated ? f.getLastUpdated().getTime() : f.getDateCreated().getTime()
      });
    }
  });
  list.sort(function(a, b) { return b.created_at - a.created_at; });
  return { ok: true, backups: list.slice(0, 15) };
}

function ensureRestoreReqSheet_(master) {
  var sh = master.getSheetByName('Backup_Restores');
  if (!sh) {
    sh = master.insertSheet('Backup_Restores');
    sh.appendRow([
      'req_id', 'somity_id', 'somity_name', 'requester_id', 'requester_name',
      'requester_phone', 'file_id', 'file_name', 'reason', 'status',
      'admin_note', 'reviewed_by', 'created_at', 'updated_at'
    ]);
    sh.setFrozenRows(1);
  }
  return sh;
}

function handleBackupRestoreRequest_(user, body) {
  var somityId = String(body.somity_id || '');
  var isSuper = isAppAdmin_(user);
  if (!isSuper) {
    var perm = requireRole_(user.user_id, somityId, ['owner']);
    if (!perm.ok) return perm;
  }
  var fileId = String(body.file_id || '').trim();
  if (!fileId) return { ok: false, error: 'রিস্টোর করার জন্য একটি ব্যাকআপ স্লট নির্বাচন করুন' };

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };

  var fileName = String(body.file_name || '');
  try {
    var f = DriveApp.getFileById(fileId);
    fileName = f.getName();
  } catch (e) {
    return { ok: false, error: 'নির্বাচিত ব্যাকআপ ফাইলটি ড্রাইভে পাওয়া যায়নি' };
  }

  var master = getMasterSS_();
  var rSh = ensureRestoreReqSheet_(master);
  var rows = rSh.getDataRange().getValues();
  for (var i = rows.length - 1; i >= 1; i--) {
    if (String(rows[i][1]) === somityId && String(rows[i][9]) === 'pending') {
      return { ok: false, error: 'এই সমিতির একটি রিস্টোর আবেদন ইতিমধ্যেই অ্যাপ অ্যাডমিনের অনুমোদনের অপেক্ষায় (Pending) আছে।' };
    }
  }

  var reqId = 'BRQ_' + Date.now();
  var reason = String(body.reason || 'ডাটা পুনরুদ্ধারের প্রয়োজন').trim().slice(0, 240);
  var now = Date.now();

  appendPlainTextRow_(rSh, [
    reqId, somityId, ctx.name, user.user_id, user.name,
    user.phone, fileId, fileName, reason, 'pending',
    '', '', now, now
  ], [5]);

  if (isSuper) {
    return handleAdminRestoreReview_(user, { req_id: reqId, decision: 'approve', admin_note: 'Super Admin সরাসরি অনুমোদিত' });
  }

  appendAudit_(ctx.ss, user, 'RESTORE_REQUEST', reqId, { file_name: fileName, reason: reason });
  clearAdminOverviewCache_();
  pushAdminPingEvent_('app_admin', reqId, 'restore_req', user.user_id, somityId, ctx.name);
  return {
    ok: true,
    req_id: reqId,
    status: 'pending',
    message: 'রিস্টোর আবেদন অ্যাপ অ্যাডমিনের কাছে পাঠানো হয়েছে। অনুমোদন দিলেই ব্যাকআপ রিস্টোর সম্পন্ন হবে ✓'
  };
}

function handleBackupRestoreStatus_(user, body) {
  var somityId = String(body.somity_id || '');
  if (!isAppAdmin_(user)) {
    var perm = requireRole_(user.user_id, somityId, ['owner']);
    if (!perm.ok) return perm;
  }
  var master = getMasterSS_();
  var rSh = ensureRestoreReqSheet_(master);
  var rows = rSh.getDataRange().getValues();
  var latest = null;
  for (var i = rows.length - 1; i >= 1; i--) {
    if (String(rows[i][1]) === somityId) {
      latest = {
        req_id: String(rows[i][0]),
        somity_id: String(rows[i][1]),
        somity_name: String(rows[i][2]),
        file_id: String(rows[i][6]),
        file_name: String(rows[i][7]),
        reason: String(rows[i][8]),
        status: String(rows[i][9] || 'pending'),
        admin_note: String(rows[i][10] || ''),
        reviewed_by: String(rows[i][11] || ''),
        created_at: Number(rows[i][12] || 0),
        updated_at: Number(rows[i][13] || 0)
      };
      break;
    }
  }
  return { ok: true, restore_request: latest };
}

function listAllRestoreRequests_(master) {
  var rSh = ensureRestoreReqSheet_(master);
  var rows = rSh.getDataRange().getValues();
  var out = [];
  for (var i = rows.length - 1; i >= 1; i--) {
    out.push({
      req_id: String(rows[i][0]),
      somity_id: String(rows[i][1]),
      somity_name: String(rows[i][2]),
      requester_name: String(rows[i][4]),
      requester_phone: normalizePhone_(rows[i][5]),
      file_id: String(rows[i][6]),
      file_name: String(rows[i][7]),
      reason: String(rows[i][8]),
      status: String(rows[i][9] || 'pending'),
      admin_note: String(rows[i][10] || ''),
      reviewed_by: String(rows[i][11] || ''),
      created_at: Number(rows[i][12] || 0),
      updated_at: Number(rows[i][13] || 0)
    });
  }
  return out;
}

function handleAdminRestoreReview_(user, body) {
  var gate = requireAppAdmin_(user);
  if (!gate.ok) return gate;

  var reqId = String(body.req_id || '');
  var decision = String(body.decision || 'approve');
  var adminNote = String(body.admin_note || '').trim().slice(0, 240);

  var master = getMasterSS_();
  var rSh = ensureRestoreReqSheet_(master);
  var rowObj = findRowByCol_(rSh, 0, reqId);
  if (!rowObj) return { ok: false, error: 'রিস্টোর আবেদন পাওয়া যায়নি' };

  var r = rowObj.values;
  if (String(r[9]) !== 'pending') {
    return { ok: false, error: 'এই রিস্টোর আবেদনটি ইতিমধ্যেই প্রসেস করা হয়েছে (' + r[9] + ')' };
  }

  var somityId = String(r[1]);
  var fileId = String(r[6]);
  var now = Date.now();

  if (decision === 'reject') {
    rSh.getRange(rowObj.rowIndex, 10, 1, 5).setValues([['rejected', adminNote || 'অ্যাপ অ্যাডমিন বাতিল করেছেন', user.name, r[12], now]]);
    return { ok: true, status: 'rejected', message: 'রিস্টোর আবেদন বাতিল করা হয়েছে।' };
  }

  var rst = executeSomityRestoreInternal_(user, somityId, { file_id: fileId });
  if (!rst.ok) return rst;

  rSh.getRange(rowObj.rowIndex, 10, 1, 5).setValues([['approved', adminNote || 'অ্যাপ অ্যাডমিন কর্তৃক রিস্টোর সম্পন্ন', user.name, r[12], now]]);
  updatePingCache_(somityId, 'notice', user.name, '', user.user_id, 'notice', '');
  return { ok: true, status: 'approved', message: rst.message };
}

function handleBackupRestore_(user, body) {
  var gate = requireAppAdmin_(user);
  if (!gate.ok) return { ok: false, error: 'সরাসরি রিস্টোর শুধু অ্যাপ অ্যাডমিন করতে পারবেন। সমিতি অ্যাডমিন রিস্টোর আবেদন পাঠান।', code: 'FORBIDDEN' };
  return executeSomityRestoreInternal_(user, String(body.somity_id || ''), body);
}

function executeSomityRestoreInternal_(user, somityId, body) {
  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };

  saveSmart8SlotBackup_(ctx, user, 'pre_restore_safety_');

  var snapshot = null;
  if (body.file_id) {
    snapshot = JSON.parse(DriveApp.getFileById(String(body.file_id)).getBlob().getDataAsString());
  } else if (body.snapshot_json) {
    snapshot = typeof body.snapshot_json === 'string' ? JSON.parse(body.snapshot_json) : body.snapshot_json;
  } else {
    return { ok: false, error: 'রিস্টোর ফাইল পাওয়া যায়নি' };
  }

  if (!snapshot) return { ok: false, error: 'ব্যাকআপ ফরম্যাট সঠিক নয়' };
  if (snapshot.somity_id && String(snapshot.somity_id) !== somityId && !body.allow_cross_import) {
    return { ok: false, error: 'এই ব্যাকআপ ফাইলটি অন্য সমিতির (' + snapshot.somity_id + ')' };
  }

  var tabsData = snapshot.tabs || convertClientStateToTabs_(snapshot, user);
  if (!tabsData) return { ok: false, error: 'ব্যাকআপ ফরম্যাট সঠিক নয়' };

  ensurePaymentTabs_(ctx.ss);
  ensureFinanceGovTabs_(ctx.ss);

  var PLAIN_TEXT_COLS = {
    Members: [3, 5],
    Ledger: [7],
    Payment_Requests: [5, 9, 10]
  };
  BACKUP_TABS_.forEach(function(tabName) {
    var rows = tabsData[tabName];
    if (!Array.isArray(rows) || rows.length === 0) return;
    var sh = ctx.ss.getSheetByName(tabName) || ctx.ss.insertSheet(tabName);
    sh.clearContents();
    var numCols = rows[0].length;
    var txtCols = PLAIN_TEXT_COLS[tabName] || [];
    txtCols.forEach(function(colIdx) {
      if (colIdx <= numCols) {
        sh.getRange(1, colIdx, rows.length, 1).setNumberFormat('@');
      }
    });
    var normRows = rows.map(function(row, rIdx) {
      if (rIdx === 0) return row;
      var copy = row.slice();
      if (tabName === 'Members') {
        if (copy.length >= 3) copy[2] = normalizePhone_(copy[2]);
        if (copy.length >= 5) copy[4] = padMemberNo_(copy[4]);
      } else if (tabName === 'Ledger') {
        if (copy.length >= 7 && copy[6]) copy[6] = normalizePeriod_(copy[6]);
      } else if (tabName === 'Payment_Requests') {
        if (copy.length >= 5 && copy[4]) copy[4] = padMemberNo_(copy[4]);
        if (copy.length >= 10 && copy[9]) copy[9] = normalizePeriod_(copy[9]);
      }
      return copy;
    });
    sh.getRange(1, 1, normRows.length, numCols).setValues(normRows);
  });

  // Bump restore_epoch so all devices force a clean full-pull instead of merging stale delta caches!
  var restoreEpoch = Date.now();
  try {
    var rstSettings = loadSomitySettings_(ctx.ss);
    rstSettings.restore_epoch = restoreEpoch;
    saveSomitySettings_(ctx.ss, rstSettings, user.user_id);
  } catch (e) {}

  // Re-sync restored Members roles/statuses back into Master Memberships so restored members never lose access!
  try {
    var master = getMasterSS_();
    var mRowsR = ctx.ss.getSheetByName('Members').getDataRange().getValues();
    for (var ri = 1; ri < mRowsR.length; ri++) {
      var mUid = String(mRowsR[ri][1] || '');
      var mPh = normalizePhone_(mRowsR[ri][2]);
      var mRole = String(mRowsR[ri][6] || 'member');
      var mSt = String(mRowsR[ri][7] || 'active');
      if (mPh) updateMasterMembership_(master, mPh, somityId, mUid, mRole, mSt);
    }
  } catch (e) {}

  recalcAccountsSummary_(ctx.ss);
  try { rebuildHumanSheets_(ctx.ss, somityId); } catch (e) {}
  updatePingCache_(somityId, 'notice', user.name, '', user.user_id, 'notice', '');
  appendAudit_(ctx.ss, user, 'CLOUD_RESTORE', somityId, { source: body.file_id || 'snapshot_json', restore_epoch: restoreEpoch });
  return { ok: true, restore_epoch: restoreEpoch, message: 'ব্যাকআপ সফলভাবে রিস্টোর হয়েছে (আগের অবস্থার সেফটি কপি ড্রাইভে সংরক্ষিত আছে) ✓' };
}

function buildSnapshotObject_(ss, somityId, user) {
  var tabs = {};
  BACKUP_TABS_.forEach(function(t) {
    var sh = ss.getSheetByName(t);
    tabs[t] = (sh && sh.getLastRow() > 0) ? sh.getDataRange().getValues() : [];
  });
  return {
    version: FS_VERSION_,
    somity_id: somityId,
    created_by: user.user_id,
    created_at: Date.now(),
    tabs: tabs
  };
}

function convertClientStateToTabs_(st, user) {
  if (!st || !st.settings || !Array.isArray(st.members)) return null;
  var now = Date.now();
  function objListToRows(headers, list) {
    var out = [headers];
    (list || []).forEach(function(item) {
      out.push(headers.map(function(h) { return item[h] !== undefined && item[h] !== null ? item[h] : ''; }));
    });
    return out;
  }
  var cleanSet = Object.assign({}, st.settings);
  var iconU = String(cleanSet.icon_data_url || '').slice(0, 45000);
  var sealU = String(cleanSet.seal_data_url || '').slice(0, 45000);
  var sigU = String(cleanSet.signature_data_url || '').slice(0, 45000);
  cleanSet.icon_data_url = ''; cleanSet.seal_data_url = ''; cleanSet.signature_data_url = '';

  return {
    Meta_Settings: [
      ['key', 'value_json', 'updated_at', 'updated_by'],
      ['settings', JSON.stringify(cleanSet), now, user.user_id],
      ['icon_data_url', iconU, now, user.user_id],
      ['seal_data_url', sealU, now, user.user_id],
      ['signature_data_url', sigU, now, user.user_id]
    ],
    Policies: objListToRows(['version', 'rules_json', 'clauses_bn', 'updated_by', 'updated_at'], st.policies),
    Policy_Acks: objListToRows(['ack_id', 'member_id', 'user_id', 'policy_version', 'acked_at'], st.policy_acks),
    Members: objListToRows(['member_id', 'user_id', 'phone', 'name', 'member_no', 'shares', 'role', 'status', 'area', 'nominee_json', 'photo_url', 'joined_at', 'updated_at', 'perms_json', 'kyc_json', 'config_json'], st.members),
    Ledger: objListToRows(['tx_id', 'client_uuid', 'member_id', 'type', 'amount', 'account_type', 'period', 'is_advance', 'note', 'collected_by', 'is_voided', 'created_by', 'created_at', 'updated_at'], st.ledger),
    Loans: objListToRows(['loan_id', 'client_uuid', 'member_id', 'principal', 'profit_rate', 'emi_count', 'paid_amount', 'status', 'due_day', 'disbursed_at', 'updated_at', 'meta_json'], st.loans),
    Schemes_And_Tan: objListToRows(['item_id', 'kind', 'title', 'member_id', 'amount', 'meta_json', 'status', 'created_at', 'updated_at'], st.schemes),
    Chat_Messages: objListToRows(['msg_id', 'client_uuid', 'channel', 'sender_id', 'sender_name', 'text', 'reply_to', 'poll_json', 'is_pinned', 'created_at', 'updated_at', 'meta_json'], st.chat),
    Audit_Log: objListToRows(['audit_id', 'actor_id', 'actor_name', 'action', 'target_id', 'detail_json', 'created_at'], st.audit),
    Payment_Channels: objListToRows(['channel_id', 'category', 'title', 'account_no', 'account_type', 'holder_name', 'branch', 'routing_no', 'status', 'updated_at'], st.payment_channels),
    Payment_Requests: objListToRows(['req_id', 'member_id', 'user_id', 'member_name', 'member_no', 'amount', 'method', 'channel_id', 'trx_id', 'period', 'tx_type', 'screenshot_url', 'note', 'status', 'admin_note', 'reviewed_by', 'tx_id', 'created_at', 'updated_at'], st.payment_requests),
    Bank_Requests: objListToRows(['breq_id', 'member_id', 'member_name', 'bank_name', 'note', 'status', 'admin_note', 'created_at', 'updated_at'], st.bank_requests),
    Bank_Accounts: objListToRows(['bank_id', 'bank_name', 'branch', 'acct_last4', 'opening_balance', 'status', 'created_at', 'updated_at'], st.bank_accounts),
    Bank_Txns: objListToRows(['btx_id', 'bank_id', 'to_bank_id', 'tx_type', 'amount', 'tx_date', 'note', 'ref_id', 'created_by', 'created_at'], st.bank_txns),
    Investments_And_Land: objListToRows(['asset_id', 'kind', 'sector', 'title', 'purchase_date', 'principal', 'paid_amount', 'expected_rate', 'actual_profit', 'market_value', 'bank_id', 'maturity_date', 'meta_json', 'status', 'created_at', 'updated_at'], st.assets),
    Governance_Records: objListToRows(['gov_id', 'kind', 'ref_no', 'title', 'record_date', 'status', 'meta_json', 'created_by', 'created_at', 'updated_at'], st.governance),
    Loan_Requests: objListToRows(['lreq_id', 'member_id', 'user_id', 'member_name', 'amount', 'emi_count', 'purpose', 'guarantor_member_id', 'guarantor_user_id', 'guarantor_name', 'guarantor_status', 'status', 'admin_note', 'reviewed_by', 'loan_id', 'created_at', 'updated_at'], st.loan_requests)
  };
}
