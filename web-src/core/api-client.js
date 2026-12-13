(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  FS.Api = {
    isCloudMode: function() { return !!FS.getApiUrl(); },

    fastPing: async function(somityIdsCsv, adminIdsCsv, isAppAdmin, userUid, overridePingKey) {
      var ids = String(somityIdsCsv || '').trim();
      var aIds = String(adminIdsCsv || '').trim();
      var wantAa = !!isAppAdmin;
      var s = FS.Auth ? FS.Auth.getSession() : null;
      var uUid = String(userUid || (wantAa && s && s.user ? s.user.user_id : '') || '').trim();
      var pk = overridePingKey !== undefined ? String(overridePingKey || '').trim() : String((s && s.ping_key) || '').trim();
      if (!ids && !aIds && !wantAa && !uUid) return { ok: true, pings: {}, admin_events: [], server_ts: Date.now() };
      var url = FS.getApiUrl();
      if (!url) {
        if (typeof FS._localFastPing === 'function') return FS._localFastPing(ids, aIds, wantAa, uUid, pk);
        return { ok: false, offline: true };
      }
      try {
        var pingUrl = url + (url.indexOf('?') === -1 ? '?' : '&') + 'a=ping';
        if (ids) pingUrl += '&ids=' + encodeURIComponent(ids);
        if (aIds) pingUrl += '&admin_ids=' + encodeURIComponent(aIds);
        if (wantAa) pingUrl += '&app_admin=1';
        if (uUid) pingUrl += '&uid=' + encodeURIComponent(uUid);
        if (pk) pingUrl += '&pk=' + encodeURIComponent(pk);
        var res = await fetch(pingUrl, { method: 'GET', redirect: 'follow' });
        var txt = await res.text();
        return JSON.parse(txt);
      } catch (e) {
        return { ok: false, offline: true };
      }
    },

    testCloudUrl: async function(testUrl) {
      var u = String(testUrl || '').trim();
      if (!u) return { ok: false, error: 'URL দিন' };
      try {
        var sep = u.indexOf('?') === -1 ? '?' : '&';
        var res = await fetch(u + sep + 'a=health', { method: 'GET' });
        return await res.json();
      } catch (e) {
        return { ok: false, error: 'সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি' };
      }
    },

    call: async function(action, payload) {
      var session = FS.Auth ? FS.Auth.getSession() : null;
      var body = Object.assign({ action: action }, payload || {});
      if (session && session.user) {
        body.user_id = session.user.user_id;
        body.session_token = session.session_token;
      }
      var url = FS.getApiUrl();
      if (!url) {
        if (typeof FS._localDispatch === 'function') return FS._localDispatch(action, body);
        return { ok: false, offline: true, error: 'সার্ভার URL কনফিগার করা নেই' };
      }
      try {
        var res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(body)
        });
        return await res.json();
      } catch (err) {
        return { ok: false, offline: true, error: 'ইন্টারনেট সংযোগ নেই (অফলাইন মোড)' };
      }
    }
  };
})(window);
