(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  function makeKey(userId, somityId, col) {
    return 'fs_v1::' + (userId || 'anon') + '::' + (somityId || 'global') + '::' + col;
  }

  var HEAVY_COLS = { state: true, device_auto_snapshots: true, local_backups: true };
  var memMirror = {};
  var idbPromise = null;
  var hydratedPromise = null;

  function openIDB() {
    if (idbPromise) return idbPromise;
    idbPromise = new Promise(function(resolve) {
      if (!global.indexedDB) return resolve(null);
      try {
        var req = indexedDB.open('FriendsSomityStoreV1', 1);
        req.onupgradeneeded = function(e) {
          var db = e.target.result;
          if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
        };
        req.onsuccess = function() { resolve(req.result); };
        req.onerror = function() { resolve(null); };
      } catch (e) { resolve(null); }
    });
    return idbPromise;
  }

  function hydrateFromIDB() {
    if (hydratedPromise) return hydratedPromise;
    hydratedPromise = openIDB().then(function(db) {
      if (!db) return true;
      return new Promise(function(resolve) {
        try {
          var tx = db.transaction('kv', 'readonly');
          var store = tx.objectStore('kv');
          if (typeof store.getAllKeys === 'function' && typeof store.getAll === 'function') {
            var kReq = store.getAllKeys();
            var vReq = store.getAll();
            tx.oncomplete = function() {
              var keys = kReq.result || [];
              var vals = vReq.result || [];
              for (var i = 0; i < keys.length; i++) {
                memMirror[String(keys[i])] = vals[i];
              }
              resolve(true);
            };
            tx.onerror = function() { resolve(true); };
          } else {
            var cur = store.openCursor();
            cur.onsuccess = function(ev) {
              var c = ev.target.result;
              if (c) { memMirror[String(c.key)] = c.value; c.continue(); }
              else resolve(true);
            };
            cur.onerror = function() { resolve(true); };
          }
        } catch (e) { resolve(true); }
      });
    });
    return hydratedPromise;
  }

  function idbPut(key, val) {
    openIDB().then(function(db) {
      if (!db) return;
      try {
        var tx = db.transaction('kv', 'readwrite');
        tx.objectStore('kv').put(val, key);
      } catch (e) {}
    });
  }

  function idbRemove(key) {
    openIDB().then(function(db) {
      if (!db) return;
      try {
        var tx = db.transaction('kv', 'readwrite');
        tx.objectStore('kv').delete(key);
      } catch (e) {}
    });
  }

  function safeLsSet(key, jsonStr, isHeavy) {
    try {
      if (isHeavy && global.indexedDB && jsonStr.length > 350000) {
        try { localStorage.removeItem(key); } catch (e0) {}
        return;
      }
      localStorage.setItem(key, jsonStr);
    } catch (e) {
      try {
        for (var i = localStorage.length - 1; i >= 0; i--) {
          var k = localStorage.key(i);
          if (k && (k.indexOf('::device_auto_snapshots') !== -1 || k.indexOf('::local_backups') !== -1)) {
            localStorage.removeItem(k);
          }
        }
        if (!isHeavy || !global.indexedDB) localStorage.setItem(key, jsonStr);
      } catch (e2) {}
    }
  }

  function readKey(key, fallback) {
    if (Object.prototype.hasOwnProperty.call(memMirror, key)) {
      return memMirror[key];
    }
    try {
      var raw = localStorage.getItem(key);
      if (raw !== null && raw !== undefined) {
        var parsed = JSON.parse(raw);
        memMirror[key] = parsed;
        return parsed;
      }
    } catch (e) {}
    return fallback;
  }

  function writeKey(key, value, col) {
    memMirror[key] = value;
    idbPut(key, value);
    var isHeavy = !!HEAVY_COLS[col];
    try {
      var str = JSON.stringify(value);
      if (col === 'device_auto_snapshots' && global.indexedDB) {
        try { localStorage.removeItem(key); } catch (e0) {}
        return;
      }
      safeLsSet(key, str, isHeavy);
    } catch (e) {}
  }

  FS.Store = {
    key: makeKey,
    ready: hydrateFromIDB,
    getGlobal: function(col, fallback) {
      return readKey(makeKey('global', 'app', col), fallback);
    },
    setGlobal: function(col, value) {
      writeKey(makeKey('global', 'app', col), value, col);
    },
    removeGlobal: function(col) {
      var k = makeKey('global', 'app', col);
      delete memMirror[k];
      try { localStorage.removeItem(k); } catch (e) {}
      idbRemove(k);
    },
    getTenant: function(userId, somityId, col, fallback) {
      return readKey(makeKey(userId, somityId, col), fallback);
    },
    setTenant: function(userId, somityId, col, value) {
      writeKey(makeKey(userId, somityId, col), value, col);
    },
    getSomityState: function(userId, somityId) {
      return FS.Store.getTenant(userId, somityId, 'state', {
        role: 'member',
        settings: {},
        policies: [],
        policy_acks: [],
        accounts_summary: [],
        members: [],
        ledger: [],
        loans: [],
        schemes: [],
        chat: [],
        audit: [],
        join_requests: [],
        last_sync_ts: 0
      });
    },
    saveSomityState: function(userId, somityId, state) {
      FS.Store.setTenant(userId, somityId, 'state', state);
    },
    getQueue: function(userId, somityId) {
      return FS.Store.getTenant(userId, somityId, 'pending_queue', []);
    },
    saveQueue: function(userId, somityId, list) {
      FS.Store.setTenant(userId, somityId, 'pending_queue', list);
    }
  };
})(window);
