(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};
  var LOG_KEY = 'fs_v1::global::blackbox_errors';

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
        stack: String(stack || '').slice(0, 400)
      });
      writeLogs(logs);
    },
    list: function() { return readLogs(); },
    clear: function() { writeLogs([]); },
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
