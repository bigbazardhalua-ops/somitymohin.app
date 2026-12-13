(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};
  var LOG_KEY = 'fs_v1::global::blackbox_errors';
  var isReporting = false;

  function readLogs() {
    try {
      var raw = localStorage.getItem(LOG_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
  }

  function writeLogs(arr) {
    try { localStorage.setItem(LOG_KEY, JSON.stringify((arr || []).slice(0, 60))); } catch (e) {}
  }

  FS.ErrorLog = {
    push: function(source, message, stack) {
      var logs = readLogs();
      logs.unshift({
        id: 'ERR_' + Date.now().toString(36),
        ts: Date.now(),
        source: String(source || 'runtime').slice(0, 60),
        message: String(message || 'Unknown error').slice(0, 300),
        stack: String(stack || '').slice(0, 400),
        reported: false
      });
      writeLogs(logs);
    },
    list: function() { return readLogs(); },
    clear: function() { writeLogs([]); },
    reportPending: async function() {
      if (isReporting || !FS.Api || !FS.Auth || !FS.Auth.getSession()) return { ok: false, skipped: true };
      var logs = readLogs();
      var unsent = logs.filter(function(x) { return x && !x.reported; }).slice(0, 10);
      if (!unsent.length) return { ok: true, saved: 0, message: 'কোনো নতুন এরর লগ নেই' };
      isReporting = true;
      try {
        var res = await FS.Api.call('client_error_report', {
          app_version: FS.APP_VERSION || '2.0.7',
          logs: unsent
        });
        if (res && res.ok) {
          var sentIds = unsent.map(function(u) { return u.id; });
          logs.forEach(function(l) {
            if (l && sentIds.indexOf(l.id) !== -1) l.reported = true;
          });
          writeLogs(logs);
        }
        return res || { ok: false };
      } catch (e) {
        return { ok: false };
      } finally {
        isReporting = false;
      }
    },
    init: function() {
      if (global.addEventListener) {
        global.addEventListener('error', function(ev) {
          FS.ErrorLog.push(ev.filename ? ev.filename.split('/').pop() : 'window', ev.message || 'Script error', ev.error && ev.error.stack ? ev.error.stack : '');
        });
        global.addEventListener('unhandledrejection', function(ev) {
          var reason = ev && ev.reason;
          FS.ErrorLog.push('promise', reason && reason.message ? reason.message : String(reason || 'Promise rejected'), reason && reason.stack ? reason.stack : '');
        });
      }
    }
  };
  FS.ErrorLog.init();
})(window);
