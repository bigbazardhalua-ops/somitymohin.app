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

  FS.Auth = {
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
    },
    clearSession: function() {
      FS.Store.removeGlobal('session');
      if (global.FriendsBridge && typeof global.FriendsBridge.saveUserSession === 'function') {
        global.FriendsBridge.saveUserSession('', '');
      }
      if (global.FriendsBridge && typeof global.FriendsBridge.saveRoleNotificationConfig === 'function') {
        global.FriendsBridge.saveRoleNotificationConfig(false, '');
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
          app_config: res.app_config || {},
          somity_quota: res.somity_quota || null,
          session_token: res.session_token,
          offline_pin_hash: pinHash,
          somities: res.somities || [],
          last_login_at: Date.now()
        });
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
          app_config: res.app_config || {},
          somity_quota: res.somity_quota || null,
          session_token: res.session_token,
          offline_pin_hash: pinHash,
          somities: res.somities || [],
          last_login_at: Date.now()
        });
        return res;
      }
      var cached = FS.Store.getGlobal('last_offline_auth', null);
      if (res.offline && cached && cached.user && cached.user.phone === ph && cached.offline_pin_hash === pinHash) {
        FS.Auth.saveSession(cached);
        return { ok: true, offline_unlock: true, user: cached.user, is_app_admin: !!cached.is_app_admin, somities: cached.somities || [] };
      }
      return res;
    },
    changePin: async function(oldPin, newPin) {
      var s = FS.Auth.getSession();
      if (!s || !s.user) return { ok: false, error: 'লগইন নেই' };
      var oldH = await FS.Auth.hashPin(s.user.phone, oldPin);
      var newH = await FS.Auth.hashPin(s.user.phone, newPin);
      var res = await FS.Api.call('change_pin', { old_pin: oldPin, old_pin_hash: oldH, new_pin: newPin, new_pin_hash: newH });
      if (res.ok) {
        s.offline_pin_hash = newH;
        FS.Auth.saveSession(s);
      }
      return res;
    },
    logout: async function() {
      var s = FS.Auth.getSession();
      if (s) FS.Store.setGlobal('last_offline_auth', s);
      try { await FS.Api.call('logout', {}); } catch (e) {}
      FS.Auth.clearSession();
    }
  };
})(window);
