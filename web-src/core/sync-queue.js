(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  function mergeById(existing, incoming, idKey) {
    if (!incoming || !incoming.length) return existing || [];
    var map = {};
    (existing || []).forEach(function(item) { map[item[idKey]] = item; });
    incoming.forEach(function(item) { map[item[idKey]] = item; });
    return Object.keys(map).map(function(k) { return map[k]; });
  }

  FS.Sync = {
    isFlushing: false,

    getPendingCount: function(userId, somityId) {
      if (!userId || !somityId) return 0;
      return (FS.Store.getQueue(userId, somityId) || []).length;
    },

    enqueue: async function(somityId, kind, payload) {
      var s = FS.Auth.getSession();
      if (!s || !s.user) return { ok: false, error: 'লগইন নেই' };
      var uid = s.user.user_id;
      var q = FS.Store.getQueue(uid, somityId);
      q.push({
        client_uuid: FS.uuid('OP'),
        kind: kind,
        payload: payload,
        queued_at: Date.now()
      });
      FS.Store.saveQueue(uid, somityId, q);
      if (FS.App && typeof FS.App.updateSyncIndicator === 'function') FS.App.updateSyncIndicator();
      return FS.Sync.flushAndPull(somityId, false);
    },

    flushAndPull: async function(somityId, fullPull) {
      var s = FS.Auth.getSession();
      if (!s || !s.user || !somityId) return { ok: false };
      if (FS.Sync.isFlushing && !fullPull) return { ok: false, busy: true };
      FS.Sync.isFlushing = true;

      try {
        var uid = s.user.user_id;
        var q = FS.Store.getQueue(uid, somityId);

        if (q.length > 0) {
          var pushRes = await FS.Api.call('sync_push', { somity_id: somityId, ops: q });
          if (pushRes.ok) {
            var applied = pushRes.applied_uuids || [];
            q = q.filter(function(op) { return applied.indexOf(op.client_uuid) === -1; });
            FS.Store.saveQueue(uid, somityId, q);
          }
        }

        var cur = FS.Store.getSomityState(uid, somityId);
        var pullRes = await FS.Api.call('sync_pull', {
          somity_id: somityId,
          since_ts: fullPull ? 0 : (cur.last_sync_ts || 0)
        });
        if (!pullRes.ok) return pullRes;

        if (pullRes.app_config) {
          s.app_config = pullRes.app_config;
          FS.Auth.saveSession(s);
        }
        var next = {
          role: pullRes.role || cur.role,
          my_perms: pullRes.my_perms || cur.my_perms || FS.getDefaultRolePerms(pullRes.role || cur.role),
          settings: pullRes.settings || cur.settings,
          policies: pullRes.policies && pullRes.policies.length ? pullRes.policies : cur.policies,
          policy_acks: pullRes.policy_acks || cur.policy_acks,
          accounts_summary: pullRes.accounts_summary || cur.accounts_summary || [],
          members: pullRes.is_delta ? mergeById(cur.members, pullRes.members, 'member_id') : (pullRes.members || []),
          ledger: pullRes.is_delta ? mergeById(cur.ledger, pullRes.ledger, 'tx_id') : (pullRes.ledger || []),
          loans: pullRes.is_delta ? mergeById(cur.loans, pullRes.loans, 'loan_id') : (pullRes.loans || []),
          schemes: pullRes.is_delta ? mergeById(cur.schemes, pullRes.schemes, 'item_id') : (pullRes.schemes || []),
          chat: pullRes.is_delta ? mergeById(cur.chat, pullRes.chat, 'msg_id') : (pullRes.chat || []),
          audit: pullRes.is_delta ? mergeById(cur.audit, pullRes.audit, 'audit_id') : (pullRes.audit || []),
          payment_channels: pullRes.payment_channels || cur.payment_channels || [],
          payment_requests: pullRes.payment_requests || cur.payment_requests || [],
          bank_requests: pullRes.bank_requests || cur.bank_requests || [],
          bank_accounts: pullRes.bank_accounts || cur.bank_accounts || [],
          bank_txns: pullRes.bank_txns || cur.bank_txns || [],
          assets: pullRes.assets || cur.assets || [],
          governance: pullRes.governance || cur.governance || [],
          join_requests: pullRes.join_requests || [],
          last_sync_ts: pullRes.server_ts || Date.now()
        };
        FS.Store.saveSomityState(uid, somityId, next);
        FS.Sync.autoLocalSnapshotDaily(uid, somityId, next);
        FS.Sync.syncNativeBridge(somityId, next);
        if (FS.App && typeof FS.App.updateSyncIndicator === 'function') FS.App.updateSyncIndicator();

        return { ok: true, state: next, pending: q.length };
      } finally {
        FS.Sync.isFlushing = false;
      }
    },

    syncNativeBridge: function(somityId, state) {
      if (!global.FriendsBridge || !state) return;
      try {
        var session = FS.Auth.getSession();
        var uid = session && session.user ? session.user.user_id : '';
        var calc = FS.LedgerCalc ? FS.LedgerCalc.compute(state) : { totalFund: 0, activeMembers: [] };
        var unread = (FS.Chat && uid) ? FS.Chat.getUnreadCount(uid, somityId, state) : 0;
        var st = state.settings || {};

        if (typeof global.FriendsBridge.updateWidgetSummary === 'function') {
          global.FriendsBridge.updateWidgetSummary(
            st.name || 'ফ্রেন্ডস সমবায় সমিতি',
            'মোট তহবিল: ' + FS.taka(calc.totalFund),
            'সদস্য: ' + FS.toBn((calc.activeMembers || []).length) + ' জন • মাসিক আদায় ' + FS.toBn(calc.collectionPct || 0) + '%',
            unread
          );
        }
        if (typeof global.FriendsBridge.scheduleInstallmentAlarm === 'function' && st.due_day) {
          global.FriendsBridge.scheduleInstallmentAlarm(
            somityId,
            st.name || 'সমিতি',
            Number(st.due_day || 10),
            Number(st.installment_amount || 500)
          );
        }
      } catch (e) {}
    },

    saveLocalSnapshot: function(uid, somityId, state, label) {
      if (!uid || !somityId || !state) return null;
      var list = FS.Store.getTenant(uid, somityId, 'device_auto_snapshots', []);
      var snap = {
        snap_id: FS.uuid('DSNAP'),
        label: String(label || 'স্বয়ংক্রিয় স্ন্যাপশট'),
        created_at: Date.now(),
        size: JSON.stringify(state).length,
        state: JSON.parse(JSON.stringify(state))
      };
      list.unshift(snap);
      FS.Store.setTenant(uid, somityId, 'device_auto_snapshots', list.slice(0, 5));
      return snap;
    },

    getLocalSnapshots: function(uid, somityId) {
      if (!uid || !somityId) return [];
      return FS.Store.getTenant(uid, somityId, 'device_auto_snapshots', []);
    },

    autoLocalSnapshotDaily: function(uid, somityId, state) {
      var today = new Date().toISOString().slice(0, 10);
      var last = FS.Store.getTenant(uid, somityId, 'last_device_snap_day', '');
      if (last === today) return;
      FS.Sync.saveLocalSnapshot(uid, somityId, state, 'দৈনিক অটো ব্যাকআপ (' + FS.toBn(today) + ')');
      FS.Store.setTenant(uid, somityId, 'last_device_snap_day', today);
    },

    autoBackupDaily: async function(somityId) {
      var s = FS.Auth.getSession();
      if (!s || !s.user || !somityId) return;
      var st = FS.Store.getSomityState(s.user.user_id, somityId);
      if (st.role !== 'owner' && st.role !== 'admin') return;
      var today = new Date().toISOString().slice(0, 10);
      var lastDay = FS.Store.getTenant(s.user.user_id, somityId, 'last_auto_backup_day', '');
      if (lastDay === today) return;
      var res = await FS.Api.call('backup_create', { somity_id: somityId });
      if (res && res.ok) {
        FS.Store.setTenant(s.user.user_id, somityId, 'last_auto_backup_day', today);
      }
    }
  };

  // Auto-flush offline queue as soon as internet reconnects
  global.addEventListener('online', function() {
    if (FS.App && FS.App.activeSomityId) {
      FS.Sync.flushAndPull(FS.App.activeSomityId, false).then(function(r) {
        if (r && r.ok) {
          FS.UI.toast('ইন্টারনেট ফিরেছে — অফলাইন ডেটা সিঙ্ক সম্পন্ন ✓');
          FS.App.renderCurrentTab();
        }
      });
    }
  });

  // Hook called by Android MainActivity.onPause() / onStop()
  global.onAndroidAppBackground = function() {
    if (FS.App && FS.App.activeSomityId) {
      FS.Sync.flushAndPull(FS.App.activeSomityId, false);
      FS.Sync.autoBackupDaily(FS.App.activeSomityId);
    }
  };

  // Hook called by Android QuickReplyDialogActivity
  global.onAndroidQuickReply = async function(somityId, text) {
    if (!somityId || !text) return;
    await FS.Sync.enqueue(somityId, 'chat_send', { channel: 'general', text: String(text).trim() });
    if (FS.App) FS.App.openSomity(somityId, 'chat');
  };
})(window);
