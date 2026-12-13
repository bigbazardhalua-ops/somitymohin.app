/**
 * BackupService.gs - Automated 7-Day Rotating Drive Snapshots & Safe Owner Restore
 */

var BACKUP_TABS_ = [
  'Meta_Settings', 'Policies', 'Policy_Acks', 'Members', 'Ledger',
  'Loans', 'Accounts_Summary', 'Schemes_And_Tan', 'Chat_Messages', 'Audit_Log',
  'Payment_Channels', 'Payment_Requests', 'Bank_Requests',
  'Bank_Accounts', 'Bank_Txns', 'Investments_And_Land', 'Governance_Records'
];

function handleBackupCreate_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, ['owner', 'admin']);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };

  var folder = DriveApp.getFolderById(ctx.folder_id);
  var snapshot = buildSnapshotObject_(ctx.ss, somityId, user);
  var stamp = Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyyMMdd_HHmmss');
  var prefix = String(body.prefix || 'backup_');
  var fname = prefix + stamp + '.json';
  var file = folder.createFile(fname, JSON.stringify(snapshot), MimeType.PLAIN_TEXT);

  // Rotate: keep latest 7 automatic backups
  if (prefix === 'backup_') {
    var files = [];
    var iter = folder.getFiles();
    while (iter.hasNext()) {
      var f = iter.next();
      if (f.getName().indexOf('backup_') === 0) files.push(f);
    }
    files.sort(function(a, b) { return b.getDateCreated().getTime() - a.getDateCreated().getTime(); });
    for (var i = 7; i < files.length; i++) {
      try { files[i].setTrashed(true); } catch (e) {}
    }
  }

  return { ok: true, file_id: file.getId(), file_name: fname, created_at: Date.now() };
}

function handleBackupList_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, ['owner', 'admin']);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };

  var folder = DriveApp.getFolderById(ctx.folder_id);
  var list = [];
  var iter = folder.getFiles();
  while (iter.hasNext()) {
    var f = iter.next();
    if (f.getName().indexOf('.json') !== -1) {
      list.push({
        file_id: f.getId(),
        name: f.getName(),
        size: f.getSize(),
        created_at: f.getDateCreated().getTime()
      });
    }
  }
  list.sort(function(a, b) { return b.created_at - a.created_at; });
  return { ok: true, backups: list.slice(0, 15) };
}

function handleBackupRestore_(user, body) {
  var somityId = String(body.somity_id || '');
  var perm = requireRole_(user.user_id, somityId, ['owner']);
  if (!perm.ok) return perm;

  var ctx = openSomityById_(somityId);
  if (!ctx) return { ok: false, error: 'সমিতি পাওয়া যায়নি' };

  // Mandatory Pre-Restore Safety Snapshot
  handleBackupCreate_(user, { somity_id: somityId, prefix: 'pre_restore_safety_' });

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

  BACKUP_TABS_.forEach(function(tabName) {
    var rows = tabsData[tabName];
    if (!Array.isArray(rows) || rows.length === 0) return;
    var sh = ctx.ss.getSheetByName(tabName) || ctx.ss.insertSheet(tabName);
    sh.clearContents();
    sh.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  });

  recalcAccountsSummary_(ctx.ss);
  appendAudit_(ctx.ss, user, 'CLOUD_RESTORE', somityId, { source: body.file_id || 'local_upload' });
  return { ok: true, message: 'ব্যাকআপ সফলভাবে রিস্টোর হয়েছে (আগের অবস্থার সেফটি কপি ড্রাইভে সংরক্ষিত আছে)' };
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
    Loans: objListToRows(['loan_id', 'client_uuid', 'member_id', 'principal', 'profit_rate', 'emi_count', 'paid_amount', 'status', 'due_day', 'disbursed_at', 'updated_at'], st.loans),
    Schemes_And_Tan: objListToRows(['item_id', 'kind', 'title', 'member_id', 'amount', 'meta_json', 'status', 'created_at', 'updated_at'], st.schemes),
    Chat_Messages: objListToRows(['msg_id', 'client_uuid', 'channel', 'sender_id', 'sender_name', 'text', 'reply_to', 'poll_json', 'is_pinned', 'created_at', 'updated_at'], st.chat),
    Audit_Log: objListToRows(['audit_id', 'actor_id', 'actor_name', 'action', 'target_id', 'detail_json', 'created_at'], st.audit)
  };
}
