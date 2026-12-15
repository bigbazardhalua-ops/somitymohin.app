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

  function mergeChatMessages(existing, incoming, isDelta) {
    var base = isDelta ? (existing || []).slice() : [];
    if (!isDelta) {
      (existing || []).forEach(function(m) {
        if (m && m._pending) base.push(m);
      });
    }
    var byKey = {};
    var uuidToKey = {};
    base.forEach(function(m) {
      if (!m) return;
      var k = m.msg_id || m.client_uuid;
      byKey[k] = m;
      if (m.client_uuid) uuidToKey[m.client_uuid] = k;
    });
    (incoming || []).forEach(function(m) {
      if (!m) return;
      if (m.client_uuid && uuidToKey[m.client_uuid] && uuidToKey[m.client_uuid] !== m.msg_id) {
        delete byKey[uuidToKey[m.client_uuid]];
      }
      var clean = Object.assign({}, m);
      delete clean._pending;
      byKey[clean.msg_id] = clean;
      if (clean.client_uuid) uuidToKey[clean.client_uuid] = clean.msg_id;
    });
    return Object.keys(byKey).map(function(k) { return byKey[k]; }).sort(function(a, b) {
      return Number(a.created_at || 0) - Number(b.created_at || 0);
    });
  }

  function getMaxChatUpdatedTs(chatArr) {
    return (chatArr || []).reduce(function(acc, m) {
      return Math.max(acc, Number((m && (m.updated_at || m.created_at)) || 0));
    }, 0);
  }

  FS.Sync = {
    isFlushing: false,
    flushPendingAgain: false,
    isChatPulling: false,

    getPendingCount: function(userId, somityId) {
      if (!userId || !somityId) return 0;
      return (FS.Store.getQueue(userId, somityId) || []).length;
    },

    getAllPendingCount: function(uid) {
      var s = FS.Auth ? FS.Auth.getSession() : null;
      var targetUid = uid || (s && s.user ? s.user.user_id : '');
      if (!targetUid) return 0;
      var list = (s && Array.isArray(s.somities)) ? s.somities : [];
      var total = 0;
      list.forEach(function(item) {
        if (item && item.somity_id) total += (FS.Store.getQueue(targetUid, item.somity_id) || []).length;
      });
      return total;
    },

    flushAllPending: async function(uid) {
      var s = FS.Auth ? FS.Auth.getSession() : null;
      var targetUid = uid || (s && s.user ? s.user.user_id : '');
      if (!targetUid) return { ok: true, remaining: 0, flushed: 0 };
      var list = (s && Array.isArray(s.somities)) ? s.somities : [];
      var flushed = 0;
      var remaining = 0;
      for (var i = 0; i < list.length; i++) {
        var sid = list[i] && list[i].somity_id;
        if (!sid) continue;
        var q = FS.Store.getQueue(targetUid, sid) || [];
        if (!q.length) continue;
        try {
          var pushRes = await FS.Api.call('sync_push', { somity_id: sid, ops: q });
          if (pushRes && pushRes.ok) {
            var applied = pushRes.applied_uuids || [];
            var left = q.filter(function(op) { return applied.indexOf(op.client_uuid) === -1; });
            flushed += (q.length - left.length);
            FS.Store.saveQueue(targetUid, sid, left);
            remaining += left.length;
          } else {
            remaining += q.length;
          }
        } catch (e) {
          remaining += q.length;
        }
      }
      if (FS.App && typeof FS.App.updateSyncIndicator === 'function') FS.App.updateSyncIndicator();
      return { ok: remaining === 0, remaining: remaining, flushed: flushed };
    },

    hydrateFreshLoginSomities: async function() {
      var s = FS.Auth ? FS.Auth.getSession() : null;
      if (!s || !s.user || !Array.isArray(s.somities) || !s.somities.length) return;
      var uid = s.user.user_id;
      for (var i = 0; i < s.somities.length && i < 5; i++) {
        var sid = s.somities[i] && s.somities[i].somity_id;
        if (!sid) continue;
        var cur = FS.Store.getSomityState(uid, sid);
        if (!cur || !Number(cur.last_sync_ts || 0)) {
          try { await FS.Sync.flushAndPull(sid, true); } catch (e) {}
        }
      }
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

    enqueueBatch: async function(somityId, opsList) {
      var s = FS.Auth.getSession();
      if (!s || !s.user) return { ok: false, error: 'লগইন নেই' };
      if (!Array.isArray(opsList) || !opsList.length) return { ok: false, error: 'কোনো আইটেম নির্বাচিত নেই' };
      var uid = s.user.user_id;
      var q = FS.Store.getQueue(uid, somityId);
      var baseTs = Date.now();
      opsList.forEach(function(item, idx) {
        q.push({
          client_uuid: FS.uuid('BOP') + '_' + idx,
          kind: item.kind,
          payload: item.payload,
          queued_at: baseTs + idx
        });
      });
      FS.Store.saveQueue(uid, somityId, q);
      if (FS.App && typeof FS.App.updateSyncIndicator === 'function') FS.App.updateSyncIndicator();
      return FS.Sync.flushAndPull(somityId, false);
    },

    enqueueChatFast: async function(somityId, kind, payload, optimisticMsg) {
      var s = FS.Auth.getSession();
      if (!s || !s.user) return { ok: false, error: 'লগইন নেই' };
      var uid = s.user.user_id;
      var opUuid = FS.uuid('OP');
      var now = Date.now();

      if (optimisticMsg) {
        var cur = FS.Store.getSomityState(uid, somityId);
        var opt = Object.assign({
          msg_id: 'LOCAL_' + opUuid,
          client_uuid: opUuid,
          sender_id: uid,
          sender_name: s.user.name,
          created_at: now,
          updated_at: now,
          _pending: true
        }, optimisticMsg);
        cur.chat = mergeChatMessages(cur.chat || [], [opt], true);
        var inserted = cur.chat.find(function(x) { return x.client_uuid === opUuid; });
        if (inserted) inserted._pending = true;
        FS.Store.saveSomityState(uid, somityId, cur);
        if (FS.Chat && typeof FS.Chat.updateMessagesInPlace === 'function') {
          FS.Chat.updateMessagesInPlace(cur);
        }
      }

      var q = FS.Store.getQueue(uid, somityId);
      q.push({ client_uuid: opUuid, kind: kind, payload: payload, queued_at: now });
      FS.Store.saveQueue(uid, somityId, q);
      if (FS.App && typeof FS.App.updateSyncIndicator === 'function') FS.App.updateSyncIndicator();

      return FS.Sync.flushChatFast(somityId);
    },

    flushChatFast: async function(somityId) {
      var s = FS.Auth.getSession();
      if (!s || !s.user || !somityId) return { ok: false };
      if (FS.Sync.isFlushing) {
        FS.Sync.flushPendingAgain = true;
        return { ok: true, queued: true };
      }
      FS.Sync.isFlushing = true;
      var rerun = false;
      try {
        var uid = s.user.user_id;
        var q = FS.Store.getQueue(uid, somityId);
        if (q.length > 0) {
          var pushRes = await FS.Api.call('sync_push', { somity_id: somityId, ops: q });
          if (pushRes && pushRes.ok) {
            var applied = pushRes.applied_uuids || [];
            q = q.filter(function(op) { return applied.indexOf(op.client_uuid) === -1; });
            FS.Store.saveQueue(uid, somityId, q);
          }
        }
        var pullRes = await FS.Sync.pullChatFast(somityId, true);
        if (FS.App && typeof FS.App.updateSyncIndicator === 'function') FS.App.updateSyncIndicator();
        return pullRes;
      } finally {
        FS.Sync.isFlushing = false;
        if (FS.Sync.flushPendingAgain) {
          FS.Sync.flushPendingAgain = false;
          rerun = true;
        }
        if (rerun) {
          setTimeout(function() { FS.Sync.flushChatFast(somityId); }, 60);
        }
      }
    },

    pullChatFast: async function(somityId, skipBusyCheck) {
      var s = FS.Auth.getSession();
      if (!s || !s.user || !somityId) return { ok: false };
      if (FS.Sync.isChatPulling && !skipBusyCheck) return { ok: false, busy: true };
      FS.Sync.isChatPulling = true;
      try {
        var uid = s.user.user_id;
        var cur = FS.Store.getSomityState(uid, somityId);
        var prevLen = (cur.chat || []).length;
        var prevMaxUpd = getMaxChatUpdatedTs(cur.chat || []);
        var since = Number(cur.last_chat_sync_ts || cur.last_sync_ts || 0);

        var res = await FS.Api.call('chat_pull', { somity_id: somityId, since_ts: since });
        if (!res || !res.ok) return res || { ok: false };

        var merged = mergeChatMessages(cur.chat || [], res.chat || [], res.is_delta);
        var nextMaxUpd = getMaxChatUpdatedTs(merged);
        var changed = (merged.length !== prevLen) || (nextMaxUpd !== prevMaxUpd) || (res.chat && res.chat.length > 0);

        cur.chat = merged;
        cur.last_chat_sync_ts = res.server_ts || Date.now();
        FS.Store.saveSomityState(uid, somityId, cur);

        if (changed && FS.App && FS.App.activeTab === 'chat' && FS.Chat && typeof FS.Chat.updateMessagesInPlace === 'function') {
          FS.Chat.updateMessagesInPlace(cur);
        }
        return { ok: true, state: cur, changed: changed, prevLen: prevLen, newLen: merged.length };
      } finally {
        FS.Sync.isChatPulling = false;
      }
    },

    flushAndPull: async function(somityId, fullPull) {
      var s = FS.Auth.getSession();
      if (!s || !s.user || !somityId) return { ok: false };
      if (FS.Sync.isFlushing && !fullPull) {
        FS.Sync.flushPendingAgain = true;
        return { ok: false, busy: true };
      }
      FS.Sync.isFlushing = true;
      var rerun = false;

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
          since_ts: fullPull ? 0 : (cur.last_sync_ts || 0),
          restore_epoch: Number((cur.settings && cur.settings.restore_epoch) || 0)
        });
        if (!pullRes.ok) return pullRes;

        if (pullRes.app_config || Array.isArray(pullRes.pending_invites)) {
          if (pullRes.app_config) s.app_config = pullRes.app_config;
          if (Array.isArray(pullRes.pending_invites)) s.pending_invites = pullRes.pending_invites;
          FS.Auth.saveSession(s);
          if (FS.Updater && pullRes.app_config && pullRes.app_config.apk_update) FS.Updater.checkAndEnforce(pullRes.app_config.apk_update);
        }
        var next = {
          role: pullRes.role || cur.role,
          my_perms: pullRes.my_perms || cur.my_perms || FS.getDefaultRolePerms(pullRes.role || cur.role),
          settings: pullRes.settings || cur.settings,
          somity_meta: pullRes.somity_meta || cur.somity_meta || {},
          policies: pullRes.policies && pullRes.policies.length ? pullRes.policies : cur.policies,
          policy_acks: pullRes.policy_acks || cur.policy_acks,
          accounts_summary: pullRes.accounts_summary || cur.accounts_summary || [],
          loan_summary: pullRes.loan_summary || cur.loan_summary || null,
          public_period_stats: pullRes.public_period_stats || cur.public_period_stats || null,
          members: pullRes.is_delta ? mergeById(cur.members, pullRes.members, 'member_id') : (pullRes.members || []),
          ledger: pullRes.is_delta ? mergeById(cur.ledger, pullRes.ledger, 'tx_id') : (pullRes.ledger || []),
          loans: pullRes.is_delta ? mergeById(cur.loans, pullRes.loans, 'loan_id') : (pullRes.loans || []),
          schemes: pullRes.is_delta ? mergeById(cur.schemes, pullRes.schemes, 'item_id') : (pullRes.schemes || []),
          chat: mergeChatMessages(cur.chat || [], pullRes.chat || [], pullRes.is_delta),
          audit: pullRes.is_delta ? mergeById(cur.audit, pullRes.audit, 'audit_id') : (pullRes.audit || []),
          payment_channels: pullRes.payment_channels || cur.payment_channels || [],
          payment_requests: pullRes.payment_requests || cur.payment_requests || [],
          bank_requests: pullRes.bank_requests || cur.bank_requests || [],
          loan_requests: pullRes.loan_requests || cur.loan_requests || [],
          bank_accounts: pullRes.bank_accounts || cur.bank_accounts || [],
          bank_txns: pullRes.bank_txns || cur.bank_txns || [],
          assets: pullRes.assets || cur.assets || [],
          governance: pullRes.governance || cur.governance || [],
          join_requests: pullRes.join_requests || [],
          last_sync_ts: pullRes.server_ts || Date.now(),
          last_chat_sync_ts: pullRes.server_ts || Date.now()
        };
        FS.Store.saveSomityState(uid, somityId, next);
        if (next.role === 'owner' || FS.Auth.isAppAdmin()) FS.Sync.autoLocalSnapshotDaily(uid, somityId, next);
        FS.Sync.syncNativeBridge(somityId, next);
        if (FS.App && typeof FS.App.updateSyncIndicator === 'function') FS.App.updateSyncIndicator();

        return { ok: true, state: next, pending: q.length };
      } finally {
        FS.Sync.isFlushing = false;
        if (FS.Sync.flushPendingAgain) {
          FS.Sync.flushPendingAgain = false;
          rerun = true;
        }
        if (rerun) {
          setTimeout(function() { FS.Sync.flushAndPull(somityId, false); }, 80);
        }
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
      if (st.role !== 'owner' && !FS.Auth.isAppAdmin()) return;
      var d = new Date();
      var slotKey = d.toISOString().slice(0, 10) + '_h' + String(Math.floor(d.getHours() / 6) * 6);
      var lastSlot = FS.Store.getTenant(s.user.user_id, somityId, 'last_auto_backup_slot', '');
      if (lastSlot === slotKey) return;
      var res = await FS.Api.call('backup_create', { somity_id: somityId });
      if (res && res.ok) {
        FS.Store.setTenant(s.user.user_id, somityId, 'last_auto_backup_slot', slotKey);
      }
    }
  };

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

  global.onAndroidAppBackground = function() {
    if (FS.App && FS.App.activeSomityId) {
      FS.Sync.flushAndPull(FS.App.activeSomityId, false);
      FS.Sync.autoBackupDaily(FS.App.activeSomityId);
    }
  };

  global.onAndroidQuickReply = async function(somityId, text) {
    if (!somityId || !text) return;
    await FS.Sync.enqueueChatFast(somityId, 'chat_send', { channel: 'general', text: String(text).trim() }, { channel: 'general', text: String(text).trim() });
    if (FS.App) FS.App.openSomity(somityId, 'chat');
  };
})(window);
