(function(global) {
  'use strict';
  var FS = global.FS = global.FS || {};

  // Strict Tenant Isolation Pattern: fs_v1::{user_id}::{somity_id}::{collection}
  function makeKey(userId, somityId, col) {
    return 'fs_v1::' + (userId || 'anon') + '::' + (somityId || 'global') + '::' + col;
  }

  var idbPromise = null;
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

  FS.Store = {
    key: makeKey,
    getGlobal: function(col, fallback) {
      try {
        var raw = localStorage.getItem(makeKey('global', 'app', col));
        return raw ? JSON.parse(raw) : fallback;
      } catch (e) { return fallback; }
    },
    setGlobal: function(col, value) {
      var k = makeKey('global', 'app', col);
      localStorage.setItem(k, JSON.stringify(value));
      idbPut(k, value);
    },
    removeGlobal: function(col) {
      var k = makeKey('global', 'app', col);
      localStorage.removeItem(k);
      idbRemove(k);
    },
    getTenant: function(userId, somityId, col, fallback) {
      try {
        var raw = localStorage.getItem(makeKey(userId, somityId, col));
        return raw ? JSON.parse(raw) : fallback;
      } catch (e) { return fallback; }
    },
    setTenant: function(userId, somityId, col, value) {
      var k = makeKey(userId, somityId, col);
      localStorage.setItem(k, JSON.stringify(value));
      idbPut(k, value);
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
