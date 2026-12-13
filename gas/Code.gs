/**
 * Friends Somity (com.somitymohin.app) - Step 2 Multi-Tenant Zero-API Backend Gateway
 * Security: Zero hardcoded Sheet/Folder IDs or secrets. Run setupMasterDatabase() once.
 */

var FS_VERSION_ = '1.0.1';
var SESSION_TTL_MS_ = 30 * 86400000;
var SESSION_REFRESH_THRESHOLD_MS_ = 7 * 86400000;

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
    Users: ['user_id', 'phone', 'name', 'pass_hash', 'salt', 'recovery_hash', 'token_hash', 'token_exp', 'created_at'],
    Somities: ['somity_id', 'name', 'invite_code', 'sheet_id', 'folder_id', 'icon_url', 'owner_id', 'status', 'created_at'],
    Memberships: ['map_id', 'phone', 'user_id', 'somity_id', 'role', 'status', 'joined_at'],
    Join_Requests: ['req_id', 'somity_id', 'user_id', 'phone', 'name', 'note', 'status', 'created_at'],
    Pin_Resets: ['reset_id', 'phone', 'somity_id', 'code_hash', 'issued_by', 'expires_at', 'used']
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

  Logger.log('Friends Somity Master DB Ready | Sheet: ' + ss.getId() + ' | Root Folder: ' + rootFolder.getId());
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

    // Ultra-fast ~50ms Zero-API Batch Ping (Reads CacheService/PropertiesService ONLY - Never opens Sheets)
    if (action === 'ping') {
      return jsonOut_(handleFastPing_(params));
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

    // Public endpoints (no session required)
    if (action === 'ping') return jsonOut_(handleFastPing_(body));
    if (action === 'health') return jsonOut_(verifyGasHealth());
    if (action === 'register') return jsonOut_(withLock_(function() { return handleRegister_(body); }));
    if (action === 'login') return jsonOut_(handleLogin_(body));
    if (action === 'reset_pin_confirm') return jsonOut_(withLock_(function() { return handleConfirmPinReset_(body); }));

    // Authenticated endpoints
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
      case 'somity_create':
        return jsonOut_(withLock_(function() { return handleCreateSomity_(user, body); }));
      case 'somity_update_settings':
        return jsonOut_(withLock_(function() { return handleUpdateSomitySettings_(user, body); }));
      case 'somity_join_code':
        return jsonOut_(withLock_(function() { return handleJoinByCode_(user, body); }));
      case 'join_review':
        return jsonOut_(withLock_(function() { return handleReviewJoinRequest_(user, body); }));
      case 'member_add_shadow':
        return jsonOut_(withLock_(function() { return handleAddShadowMember_(user, body); }));
      case 'member_update':
        return jsonOut_(withLock_(function() { return handleUpdateMember_(user, body); }));
      case 'member_transfer_owner':
        return jsonOut_(withLock_(function() { return handleTransferOwner_(user, body); }));
      case 'policy_update':
        return jsonOut_(withLock_(function() { return handleUpdatePolicy_(user, body); }));
      case 'policy_ack':
        return jsonOut_(withLock_(function() { return handleAckPolicy_(user, body); }));
      case 'issue_pin_reset':
        return jsonOut_(withLock_(function() { return handleIssuePinReset_(user, body); }));
      case 'sync_pull':
        return jsonOut_(handleSyncPull_(user, body));
      case 'sync_push':
        return jsonOut_(withLock_(function() { return handleSyncPushQueue_(user, body); }));
      case 'backup_create':
        return jsonOut_(withLock_(function() { return handleBackupCreate_(user, body); }));
      case 'backup_list':
        return jsonOut_(handleBackupList_(user, body));
      case 'backup_restore':
        return jsonOut_(withLock_(function() { return handleBackupRestore_(user, body); }));
      default:
        return jsonOut_({ ok: false, error: 'অজানা অ্যাকশন: ' + action });
    }
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

/* ==================== 50ms ZERO-API BATCH PING ENGINE ==================== */
function handleFastPing_(params) {
  var idsRaw = String(params.ids || '');
  if (!idsRaw) return { ok: true, pings: {}, server_ts: Date.now() };
  var ids = idsRaw.split(',').map(function(x) { return x.trim(); }).filter(Boolean).slice(0, 25);
  var cache = CacheService.getScriptCache();
  var keys = ids.map(function(id) { return 'ping_' + id; });
  var cached = cache.getAll(keys);
  var props = PropertiesService.getScriptProperties();
  var result = {};

  ids.forEach(function(id) {
    var k = 'ping_' + id;
    var val = cached[k] || props.getProperty(k);
    if (val) {
      if (!cached[k]) {
        try { cache.put(k, val, 21600); } catch (e) {}
      }
      try { result[id] = JSON.parse(val); } catch (e) {}
    }
  });
  return { ok: true, pings: result, server_ts: Date.now() };
}

function updatePingCache_(somityId, type, byName, summaryText) {
  var payload = JSON.stringify({
    ts: Date.now(),
    type: String(type || 'update'),
    by: String(byName || '').slice(0, 40),
    msg: String(summaryText || '').slice(0, 120)
  });
  var key = 'ping_' + somityId;
  try { CacheService.getScriptCache().put(key, payload, 21600); } catch (e) {}
  try { PropertiesService.getScriptProperties().setProperty(key, payload); } catch (e) {}
}

/* ==================== GLOBAL AUTH, RATE LIMIT & SHADOW AUTO-LINK ==================== */
function checkLoginThrottle_(phone) {
  var cache = CacheService.getScriptCache();
  var key = 'fail_' + phone;
  var tries = Number(cache.get(key) || 0);
  if (tries >= 10) return { ok: false, error: 'অনেকবার ভুল চেষ্টা হয়েছে। ১৫ মিনিট পর আবার চেষ্টা করুন।' };
  return { ok: true, tries: tries, key: key };
}

function recordLoginFailure_(phone) {
  var cache = CacheService.getScriptCache();
  var key = 'fail_' + phone;
  var next = Number(cache.get(key) || 0) + 1;
  cache.put(key, String(next), 900);
}

function clearLoginFailure_(phone) {
  try { CacheService.getScriptCache().remove('fail_' + phone); } catch (e) {}
}

function handleRegister_(body) {
  var phone = normalizePhone_(body.phone);
  var name = String(body.name || '').trim();
  var pin = String(body.pin || '').trim();
  var recovery = String(body.recovery_answer || '').trim().toLowerCase();

  if (!phone || phone.length < 10 || phone.length > 15) return { ok: false, error: 'সঠিক মোবাইল নম্বর দিন' };
  if (name.length < 2) return { ok: false, error: 'আপনার পূর্ণ নাম দিন' };
  if (pin.length < 4) return { ok: false, error: 'কমপক্ষে ৪ ডিজিটের PIN/পাসওয়ার্ড দিন' };

  var master = getMasterSS_();
  var usersSh = master.getSheetByName('Users');
  if (findRowByCol_(usersSh, 1, phone)) {
    return { ok: false, error: 'এই নম্বরে ইতিমধ্যেই অ্যাকাউন্ট আছে, অনুগ্রহ করে লগইন করুন' };
  }

  var userId = 'U_' + Utilities.getUuid().slice(0, 8).toUpperCase();
  var salt = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  var passHash = sha256Hex_(pin + ':' + salt + ':' + getPepper_());
  var recHash = recovery ? sha256Hex_(recovery + ':' + salt + ':' + getPepper_()) : '';
  var rawToken = Utilities.getUuid() + Utilities.getUuid();
  var tokenHash = sha256Hex_(rawToken);
  var now = Date.now();
  var tokenExp = now + SESSION_TTL_MS_;

  usersSh.appendRow([userId, phone, name, passHash, salt, recHash, tokenHash, tokenExp, now]);

  // Auto-Link any Shadow / Offline Member entries matching this phone number across all somities
  var linkedCount = autoLinkShadowMembers_(master, phone, userId);

  return {
    ok: true,
    user: { user_id: userId, phone: phone, name: name },
    session_token: rawToken,
    linked_somities: linkedCount,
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

  var uid = String(r[0]);
  autoLinkShadowMembers_(master, phone, uid);

  return {
    ok: true,
    user: { user_id: uid, phone: String(r[1]), name: String(r[2]) },
    session_token: rawToken,
    somities: listUserSomities_(master, uid)
  };
}

function handleMe_(user) {
  var master = getMasterSS_();
  return {
    ok: true,
    user: { user_id: user.user_id, phone: user.phone, name: user.name },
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
  if (newPin.length < 4) return { ok: false, error: 'নতুন PIN কমপক্ষে ৪ ডিজিটের হতে হবে' };

  var master = getMasterSS_();
  var usersSh = master.getSheetByName('Users');
  var rowObj = findRowByCol_(usersSh, 0, user.user_id);
  if (!rowObj) return { ok: false, error: 'ইউজার পাওয়া যায়নি' };

  var r = rowObj.values;
  if (sha256Hex_(oldPin + ':' + r[4] + ':' + getPepper_()) !== String(r[3])) {
    return { ok: false, error: 'বর্তমান PIN সঠিক নয়' };
  }
  var newSalt = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  var newHash = sha256Hex_(newPin + ':' + newSalt + ':' + getPepper_());
  usersSh.getRange(rowObj.rowIndex, 4, 1, 2).setValues([[newHash, newSalt]]);
  return { ok: true, message: 'PIN সফলভাবে পরিবর্তন হয়েছে' };
}

function handleIssuePinReset_(adminUser, body) {
  var somityId = String(body.somity_id || '');
  var targetPhone = normalizePhone_(body.target_phone);
  if (!targetPhone) return { ok: false, error: 'সঠিক মোবাইল নম্বর দিন' };

  var perm = requireRole_(adminUser.user_id, somityId, ['owner', 'admin']);
  if (!perm.ok) return perm;

  var code = String(Math.floor(100000 + Math.random() * 900000));
  var master = getMasterSS_();
  master.getSheetByName('Pin_Resets').appendRow([
    'RST_' + Date.now(),
    targetPhone,
    somityId,
    sha256Hex_(code + ':' + getPepper_()),
    adminUser.user_id,
    Date.now() + 3600000,
    'no'
  ]);
  return { ok: true, reset_code: code, expires_in_min: 60 };
}

function handleConfirmPinReset_(body) {
  var phone = normalizePhone_(body.phone);
  var newPin = String(body.new_pin || '').trim();
  var resetCode = String(body.reset_code || '').trim();
  var recoveryAns = String(body.recovery_answer || '').trim().toLowerCase();
  if (!phone || newPin.length < 4) return { ok: false, error: 'সঠিক নম্বর ও নতুন PIN দিন' };
  var throttle = checkLoginThrottle_(phone);
  if (!throttle.ok) return throttle;

  var master = getMasterSS_();
  var usersSh = master.getSheetByName('Users');
  var userRow = findRowByCol_(usersSh, 1, phone);
  if (!userRow) return { ok: false, error: 'অ্যাকাউন্ট পাওয়া যায়নি' };

  var verified = false;
  if (recoveryAns && userRow.values[5]) {
    var recCheck = sha256Hex_(recoveryAns + ':' + userRow.values[4] + ':' + getPepper_());
    if (recCheck === String(userRow.values[5])) verified = true;
  }
  if (!verified && resetCode) {
    var rstSh = master.getSheetByName('Pin_Resets');
    var data = rstSh.getDataRange().getValues();
    var targetHash = sha256Hex_(resetCode + ':' + getPepper_());
    for (var i = data.length - 1; i >= 1; i--) {
      if (String(data[i][1]) === phone && String(data[i][3]) === targetHash && String(data[i][6]) === 'no' && Number(data[i][5]) > Date.now()) {
        rstSh.getRange(i + 1, 7).setValue('yes');
        verified = true;
        break;
      }
    }
  }
  if (!verified) { recordLoginFailure_(phone); return { ok: false, error: 'রিকভারি উত্তর বা এডমিন রিসেট কোড মেলেনি' }; }

  var newSalt = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  var newHash = sha256Hex_(newPin + ':' + newSalt + ':' + getPepper_());
  usersSh.getRange(userRow.rowIndex, 4, 1, 2).setValues([[newHash, newSalt]]);
  clearLoginFailure_(phone);
  return { ok: true, message: 'PIN সফলভাবে রিসেট হয়েছে। এখন নতুন PIN দিয়ে লগইন করুন।' };
}

function autoLinkShadowMembers_(master, phone, userId) {
  var memSh = master.getSheetByName('Memberships');
  var data = memSh.getDataRange().getValues();
  var count = 0;
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][1]) === phone && !String(data[i][2])) {
      memSh.getRange(i + 1, 3).setValue(userId);
      var somityId = String(data[i][3]);
      try {
        var sCtx = openSomityById_(somityId);
        if (sCtx) {
          var mSh = sCtx.ss.getSheetByName('Members');
          var mRows = mSh.getDataRange().getValues();
          for (var j = 1; j < mRows.length; j++) {
            if (String(mRows[j][2]) === phone && !String(mRows[j][1])) {
              mSh.getRange(j + 1, 2).setValue(userId);
              mSh.getRange(j + 1, 13).setValue(Date.now());
            }
          }
        }
      } catch (e) {}
      count++;
    }
  }
  return count;
}

/* ==================== SHARED INFRASTRUCTURE HELPERS ==================== */
function getMasterSS_() {
  var id = PropertiesService.getScriptProperties().getProperty('FS_MASTER_SHEET_ID');
  if (!id) throw new Error('Master DB not initialized. Run setupMasterDatabase() once in Apps Script.');
  return SpreadsheetApp.openById(id);
}

function getPepper_() {
  return PropertiesService.getScriptProperties().getProperty('FS_PEPPER') || 'fs_fallback_pepper';
}

function requireAuth_(body) {
  var userId = String(body.user_id || '');
  var token = String(body.session_token || '');
  if (!userId || !token) return { ok: false, error: 'লগইন সেশন পাওয়া যায়নি', code: 'UNAUTH' };

  var master = getMasterSS_();
  var usersSh = master.getSheetByName('Users');
  var rowObj = findRowByCol_(usersSh, 0, userId);
  if (!rowObj) return { ok: false, error: 'ইউজার পাওয়া যায়নি', code: 'UNAUTH' };

  var r = rowObj.values;
  var now = Date.now();
  if (sha256Hex_(token) !== String(r[6]) || Number(r[7]) < now) {
    return { ok: false, error: 'সেশনের মেয়াদ শেষ, পুনরায় লগইন করুন', code: 'UNAUTH' };
  }
  // Sliding session refresh if expiring within 7 days
  if (Number(r[7]) - now < SESSION_REFRESH_THRESHOLD_MS_) {
    try { usersSh.getRange(rowObj.rowIndex, 8).setValue(now + SESSION_TTL_MS_); } catch (e) {}
  }
  return { ok: true, user: { user_id: String(r[0]), phone: String(r[1]), name: String(r[2]) } };
}

function requireRole_(userId, somityId, allowedRoles) {
  if (!somityId) return { ok: false, error: 'সমিতি আইডি দেওয়া হয়নি' };
  var master = getMasterSS_();
  var rows = master.getSheetByName('Memberships').getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][2]) === userId && String(rows[i][3]) === somityId && String(rows[i][5]) === 'active') {
      var role = String(rows[i][4]);
      if (!allowedRoles || allowedRoles.indexOf(role) !== -1) {
        return { ok: true, role: role };
      }
      return { ok: false, error: 'এই কাজের জন্য আপনার অনুমতি নেই (' + role + ')' };
    }
  }
  return { ok: false, error: 'আপনি এই সমিতির সক্রিয় সদস্য নন' };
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
      if (s && s.status === 'active') {
        out.push({
          somity_id: s.somity_id,
          name: s.name,
          invite_code: s.invite_code,
          icon_url: s.icon_url,
          role: String(memRows[j][4]),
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
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][colIdx]) === target) {
      return { rowIndex: i + 1, values: data[i] };
    }
  }
  return null;
}

function normalizePhone_(p) {
  var d = String(p || '').replace(/[^0-9]/g, '');
  if (d.length === 13 && d.indexOf('880') === 0) d = '0' + d.slice(3);
  return d;
}

function sha256Hex_(input) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(input), Utilities.Charset.UTF_8);
  return bytes.map(function(b) {
    var v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
