(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  async function sha256(text) {
    if (global.crypto && crypto.subtle) {
      var buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text)));
      return Array.from(new Uint8Array(buf)).map(function(b) { return b.toString(16).padStart(2, '0'); }).join('');
    }
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
    }
    return ('00000000' + (h >>> 0).toString(16)).slice(-8);
  }

  var prefsSyncTimer = null;
  var pendingPrefsPatch = {};

  FS.Auth = {
    applyCloudPrefs: function(prefs) {
      if (!prefs || typeof prefs !== 'object') return;
      if (prefs.theme && typeof FS.setTheme === 'function') FS.setTheme(prefs.theme, true);
      if (prefs.ui_mode && typeof FS.setUiMode === 'function') FS.setUiMode(prefs.ui_mode, true);
      if (prefs.ws_view && typeof FS.setWorkspaceView === 'function') FS.setWorkspaceView(prefs.ws_view, true);
      if (prefs.chat_sound !== undefined && typeof FS.setChatSound === 'function') FS.setChatSound(!!prefs.chat_sound, true);
      if (prefs.voice_notif_enabled !== undefined && FS.Store) {
        var vOn = prefs.voice_notif_enabled !== false;
        FS.Store.setGlobal('voice_notif_enabled', vOn);
        if (global.FriendsBridge && typeof global.FriendsBridge.setVoiceNotifEnabled === 'function') {
          global.FriendsBridge.setVoiceNotifEnabled(vOn);
        }
      }
      if (prefs.onboarding_seen_v1 !== undefined && FS.Store) {
        FS.Store.setGlobal('onboarding_seen_v1', !!prefs.onboarding_seen_v1);
      }
      if (Array.isArray(prefs.chat_hidden_ids) && FS.Store) {
        FS.Store.setGlobal('chat_hidden_ids', prefs.chat_hidden_ids.slice(-200));
      }
      if (prefs.chat_cleared_map && typeof prefs.chat_cleared_map === 'object' && FS.Store) {
        FS.Store.setGlobal('chat_cleared_map', prefs.chat_cleared_map);
      }
      if (FS.App && typeof FS.App.updateHeader === 'function') FS.App.updateHeader();
    },

    syncCloudPrefs: function(patch) {
      var s = FS.Auth.getSession();
      if (!s || !s.user || !patch || typeof patch !== 'object') return;
      Object.assign(pendingPrefsPatch, patch);
      if (prefsSyncTimer) clearTimeout(prefsSyncTimer);
      prefsSyncTimer = setTimeout(function() {
        var toSend = Object.assign({}, pendingPrefsPatch);
        pendingPrefsPatch = {};
        prefsSyncTimer = null;
        if (FS.Api && FS.Auth.getSession()) {
          FS.Api.call('user_prefs_save', { prefs: toSend }).catch(function() {});
        }
      }, 350);
    },

    hashPin: function(phone, pin) {
      return sha256(FS.normalizePhone(phone) + '::fs_pin_v1::' + String(pin || ''));
    },
    getSession: function() {
      return FS.Store.getGlobal('session', null);
    },
    isAppAdmin: function() {
      var s = FS.Auth.getSession();
      return !!(s && s.user && s.is_app_admin === true);
    },
    getAppConfig: function() {
      var s = FS.Auth.getSession();
      return (s && s.app_config) || { feature_flags: {}, broadcast_notice: '', apk_update: {} };
    },
    saveSession: function(data) {
      FS.Store.setGlobal('session', data);
      var somList = data && Array.isArray(data.somities) ? data.somities : [];
      if (global.FriendsBridge && typeof global.FriendsBridge.saveUserSession === 'function') {
        var ids = somList.map(function(s) { return s.somity_id; }).join(',');
        global.FriendsBridge.saveUserSession(data && data.user ? data.user.user_id : '', ids);
      }
      if (global.FriendsBridge && typeof global.FriendsBridge.saveRoleNotificationConfig === 'function') {
        var adminIds = somList.filter(function(s) {
          return ['owner', 'admin', 'cashier', 'officer'].indexOf(s.role) !== -1;
        }).map(function(s) { return s.somity_id; }).join(',');
        global.FriendsBridge.saveRoleNotificationConfig(!!(data && data.is_app_admin), adminIds);
      }
      if (global.FriendsBridge && typeof global.FriendsBridge.savePingKey === 'function') {
        global.FriendsBridge.savePingKey((data && data.ping_key) || '');
      }
    },
    clearSession: function() {
      FS.Store.removeGlobal('session');
      if (global.FriendsBridge && typeof global.FriendsBridge.saveUserSession === 'function') {
        global.FriendsBridge.saveUserSession('', '');
      }
      if (global.FriendsBridge && typeof global.FriendsBridge.saveRoleNotificationConfig === 'function') {
        global.FriendsBridge.saveRoleNotificationConfig(false, '');
      }
      if (global.FriendsBridge && typeof global.FriendsBridge.savePingKey === 'function') {
        global.FriendsBridge.savePingKey('');
      }
    },
    register: async function(name, phone, pin, recovery, inviteCode) {
      var ph = FS.normalizePhone(phone);
      var pinHash = await FS.Auth.hashPin(ph, pin);
      var res = await FS.Api.call('register', {
        name: String(name || '').trim(),
        phone: ph,
        pin: String(pin || '').trim(),
        pin_hash: pinHash,
        recovery_answer: String(recovery || '').trim(),
        invite_code: String(inviteCode || '').trim().toUpperCase()
      });
      if (res.ok) {
        FS.Auth.saveSession({
          user: res.user,
          is_app_admin: !!res.is_app_admin,
          ping_key: res.ping_key || '',
          must_change_pin: !!res.must_change_pin,
          app_config: res.app_config || {},
          somity_quota: res.somity_quota || null,
          pending_invites: Array.isArray(res.pending_invites) ? res.pending_invites : [],
          phone_change_status: res.phone_change_status || null,
          session_token: res.session_token,
          offline_pin_hash: res.must_change_pin ? '' : pinHash,
          somities: res.somities || [],
          last_login_at: Date.now()
        });
        if (res.user_prefs) FS.Auth.applyCloudPrefs(res.user_prefs);
      }
      return res;
    },
    login: async function(phone, pin) {
      var ph = FS.normalizePhone(phone);
      var pinHash = await FS.Auth.hashPin(ph, pin);
      var res = await FS.Api.call('login', { phone: ph, pin: String(pin || '').trim(), pin_hash: pinHash });
      if (res.ok) {
        FS.Auth.saveSession({
          user: res.user,
          is_app_admin: !!res.is_app_admin,
          ping_key: res.ping_key || '',
          must_change_pin: !!res.must_change_pin,
          app_config: res.app_config || {},
          somity_quota: res.somity_quota || null,
          pending_invites: Array.isArray(res.pending_invites) ? res.pending_invites : [],
          phone_change_status: res.phone_change_status || null,
          session_token: res.session_token,
          offline_pin_hash: res.must_change_pin ? '' : pinHash,
          somities: res.somities || [],
          last_login_at: Date.now()
        });
        if (res.user_prefs) FS.Auth.applyCloudPrefs(res.user_prefs);
        return res;
      }
      var cached = FS.Store.getGlobal('last_offline_auth', null);
      if (res.offline && cached && cached.user && cached.user.phone === ph && cached.offline_pin_hash === pinHash) {
        FS.Auth.saveSession(cached);
        return { ok: true, offline_unlock: true, user: cached.user, is_app_admin: !!cached.is_app_admin, somities: cached.somities || [] };
      }
      return res;
    },
    changePin: async function(oldPin, newPin, recoveryAnswer) {
      var s = FS.Auth.getSession();
      if (!s || !s.user) return { ok: false, error: 'লগইন নেই' };
      var oldH = await FS.Auth.hashPin(s.user.phone, oldPin);
      var newH = await FS.Auth.hashPin(s.user.phone, newPin);
      var payload = { old_pin: oldPin, old_pin_hash: oldH, new_pin: newPin, new_pin_hash: newH };
      if (recoveryAnswer !== undefined && String(recoveryAnswer).trim()) {
        payload.recovery_answer = String(recoveryAnswer).trim();
      }
      var res = await FS.Api.call('change_pin', payload);
      if (res.ok) {
        s.must_change_pin = false;
        s.offline_pin_hash = newH;
        FS.Auth.saveSession(s);
      }
      return res;
    },
    logout: async function(forceEvenIfPending) {
      var s = FS.Auth.getSession();
      if (s && s.user && FS.Sync && typeof FS.Sync.flushAllPending === 'function') {
        var fl = await FS.Sync.flushAllPending(s.user.user_id);
        if (!forceEvenIfPending && fl && fl.remaining > 0) {
          return { ok: false, has_pending: true, pending_count: fl.remaining, error: FS.toBn(fl.remaining) + 'টি অফলাইন এন্ট্রি এখনো সার্ভারে সিঙ্ক হয়নি।' };
        }
      }
      if (s && !s.must_change_pin) {
        FS.Store.setGlobal('last_offline_auth', s);
      } else {
        FS.Store.removeGlobal('last_offline_auth');
      }
      try { await FS.Api.call('logout', {}); } catch (e) {}
      FS.Auth.clearSession();
      return { ok: true };
    }
  };
})(window);
